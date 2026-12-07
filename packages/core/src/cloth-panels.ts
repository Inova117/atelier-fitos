import { appendSewnBodicePanel, stitchParallelSeam } from './cloth-bodice.js';
import {
  appendTaperedTubePanel,
  stitchSeamRingToHost,
  type BodySdfSampler,
  type CapsuleSdf,
  type ClothComplianceSet,
  type ClothTopologyKind,
  type XpbdConstraint,
} from './cloth-capsules.js';
import type { AnthropometricProfile, FitSimulationResult, GarmentSpec } from './types.js';

export {
  anatomicalZOffset,
  resolveCapsuleCollision,
  type BodySdfSample,
  type BodySdfSampler,
  type CapsuleSdf,
  type ClothTopologyKind,
  type XpbdConstraint,
} from './cloth-capsules.js';

export interface MultiPanelMeshData {
  topology: ClothTopologyKind;
  panelCount: number;
  seamConstraintCount: number;
  vertexCount: number;
  positions: Float32Array;
  invMass: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  constraints: XpbdConstraint[];
  capsules: CapsuleSdf[];
  useTorsoSdfForVertex: Uint8Array;
}

export function buildMultiPanelClothMesh(params: {
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  simulation: FitSimulationResult | null;
  yStart: number;
  yEnd: number;
  radialSegs: number;
  heightSegs: number;
  bodySdf: BodySdfSampler;
  vNeckDepth: number;
  hemFlare: number;
  skinOffsetM: number;
}): MultiPanelMeshData {
  const {
    garment,
    profile,
    simulation,
    yStart,
    yEnd,
    radialSegs,
    heightSegs,
    bodySdf,
    vNeckDepth,
    hemFlare,
    skinOffsetM,
  } = params;

  const isTrouser = garment.category === 'trouser';
  const isDress = garment.category === 'dress';
  const hasSleeves = !isTrouser && !isDress && garment.grading.M.sleeveCm > 0;
  const isOpenTailoredFront =
    garment.croquisType === 'blazer' ||
    garment.croquisType === 'coat' ||
    garment.croquisType === 'trench' ||
    garment.croquisType === 'adaptive-jacket';
  const isSeated = (simulation?.postureMode ?? profile.postureMode) === 'seated';

  const topology: ClothTopologyKind = isTrouser
    ? 'bifurcated-trouser'
    : hasSleeves
      ? 'sleeved-torso'
      : isDress
        ? 'bias-dress'
        : 'torso-shell';

  const zoneMap = new Map(simulation?.zones.map((z) => [z.zone, z]) ?? []);
  const easeOffsetM = (t: number): number => {
    const zName = isTrouser
      ? t > 0.55
        ? 'waist'
        : 'hip'
      : t > 0.78
        ? 'shoulder'
        : t > 0.54
          ? 'chest'
          : t > 0.32
            ? 'waist'
            : 'hip';
    const easeCm = zoneMap.get(zName)?.easeDeltaCm ?? 6;
    // Cap radial ease visually so tailored blazers hug the waist cleanly instead of ballooning
    const raw = 0.01 + easeCm / (Math.PI * 220);
    return Math.max(skinOffsetM + 0.003, Math.min(isTrouser ? 0.022 : 0.028, raw));
  };

  const approxArea = isTrouser ? 1.15 : hasSleeves ? 1.45 : 1.05;
  const estVerts = radialSegs * (heightSegs + 1) + (hasSleeves || isTrouser ? 460 : 0);
  const fabricKgPerM2 = Math.max(0.08, garment.fabric.gsm / 1000);
  const vertexMassKg = Math.max(0.00025, fabricKgPerM2 * (approxArea / Math.max(1, estVerts)));
  const baseInvMass = 1 / vertexMassKg;

  const weftStretch = Math.max(0.8, garment.fabric.weftStretchPct);
  const warpStretch = Math.max(0.6, garment.fabric.warpStretchPct);
  const massScale = baseInvMass * 1e-6;
  const comp: ClothComplianceSet = {
    weft: massScale * 0.004 * (weftStretch / 2.5) ** 1.35,
    warp: massScale * 0.002 * (warpStretch / 2.0) ** 1.25,
    shear:
      massScale *
      (garment.fabric.construction === 'bias-cut'
        ? 0.95
        : garment.fabric.construction === 'knit'
          ? 0.45
          : 0.085),
    bend: (massScale * 1.4) / Math.max(0.25, garment.fabric.drapeCoefficient * (garment.fabric.gsm / 220)),
    seam: massScale * 0.001,
  };

  const pos: number[] = [];
  const invMass: number[] = [];
  const uvs: number[] = [];
  const useTorsoSdf: number[] = [];
  const indices: number[] = [];
  const constraints: XpbdConstraint[] = [];
  const capsules: CapsuleSdf[] = [];

  const weftRestScale = (iy: number): number => {
    const t = iy / heightSegs;
    const zName = isTrouser
      ? t > 0.55
        ? 'waist'
        : 'hip'
      : t > 0.78
        ? 'shoulder'
        : t > 0.54
          ? 'chest'
          : t > 0.32
            ? 'waist'
            : 'hip';
    const z = zoneMap.get(zName);
    return !z || z.easeDeltaCm >= 0 ? 1.0 : Math.max(0.86, z.garmentCm / Math.max(1, z.bodyEffectiveCm));
  };

  const effHemFlare = isDress ? Math.max(hemFlare, 0.072) : isTrouser ? 0.002 : Math.min(hemFlare, 0.012);
  let panelCount = 0;
  let seamConstraintCount = 0;
  const torsoHost: number[] = [];

  // 1. Construct Sewn 2D Bodice Panels (Front-Right, Front-Left, Back) stitched at side seams + CF closure!
  const frontHalfCols = Math.max(8, Math.round(radialSegs * 0.25));
  const backCols = Math.max(14, Math.round(radialSegs * 0.5));
  const cfOverlapRad = isOpenTailoredFront ? 0.055 : 0.0;

  // Panel A: Front-Right Panel (theta: 0 [right side seam] -> PI/2 + overlap [center front])
  const frontRight = appendSewnBodicePanel({
    thetaStart: 0,
    thetaEnd: Math.PI * 0.5 + cfOverlapRad,
    uCols: frontHalfCols,
    heightSegs,
    yStart,
    yEnd,
    bodySdf,
    easeOffsetM,
    weftRestScale,
    effHemFlare,
    skinOffsetM,
    baseInvMass,
    comp,
    isFrontPanel: true,
    isOpenTailoredFront,
    frontSide: 1,
    vNeckDepth,
    isTrouser,
    pos,
    invMass,
    uvs,
    useTorsoSdf,
    indices,
    constraints,
  });

  // Panel B: Front-Left Panel (theta: PI/2 - overlap [center front] -> PI [left side seam])
  const frontLeft = appendSewnBodicePanel({
    thetaStart: Math.PI * 0.5 - cfOverlapRad,
    thetaEnd: Math.PI,
    uCols: frontHalfCols,
    heightSegs,
    yStart,
    yEnd,
    bodySdf,
    easeOffsetM,
    weftRestScale,
    effHemFlare,
    skinOffsetM,
    baseInvMass,
    comp,
    isFrontPanel: true,
    isOpenTailoredFront,
    frontSide: -1,
    vNeckDepth,
    isTrouser,
    pos,
    invMass,
    uvs,
    useTorsoSdf,
    indices,
    constraints,
  });

  // Panel C: Back Panel (theta: PI [left side seam] -> 2*PI [right side seam])
  const backPanel = appendSewnBodicePanel({
    thetaStart: Math.PI,
    thetaEnd: Math.PI * 2,
    uCols: backCols,
    heightSegs,
    yStart,
    yEnd,
    bodySdf,
    easeOffsetM,
    weftRestScale,
    effHemFlare,
    skinOffsetM,
    baseInvMass,
    comp,
    isFrontPanel: false,
    isOpenTailoredFront: false,
    frontSide: 0,
    vNeckDepth: 0,
    isTrouser,
    pos,
    invMass,
    uvs,
    useTorsoSdf,
    indices,
    constraints,
  });

  panelCount = 3;
  torsoHost.push(...frontRight.allIndices, ...frontLeft.allIndices, ...backPanel.allIndices);

  // Real XPBD Side-Seam Stitching (Front-Right <-> Back, Front-Left <-> Back)
  seamConstraintCount += stitchParallelSeam(frontRight.leftEdge, backPanel.rightEdge, invMass, comp.seam, constraints);
  seamConstraintCount += stitchParallelSeam(frontLeft.rightEdge, backPanel.leftEdge, invMass, comp.seam, constraints);
  // Center-Front Seam / Button-Closure Stitch (up to lapel break 0.56 on open blazers, 1.0 on closed tops/trousers)
  seamConstraintCount += stitchParallelSeam(
    frontRight.rightEdge,
    frontLeft.leftEdge,
    invMass,
    comp.seam,
    constraints,
    isOpenTailoredFront ? 0.54 : 1.0,
  );

  // 2. Articulated Two-Piece XPBD Sleeves stitched to armscye with arm capsule SDFs
  if (hasSleeves) {
    const shoulderY = yStart + (yEnd - yStart) * 0.86;
    const shoulderSdf = bodySdf(shoulderY);
    const armLenM = Math.max(0.46, Math.min(0.66, (profile.armLengthCm / 100) * 0.92));
    const sleeveEase = Math.max(0.014, easeOffsetM(0.76) * 0.85);

    for (const side of [-1, 1]) {
      const ax = side * (shoulderSdf.rx - 0.018) + shoulderSdf.asymX;
      const ay = shoulderY + 0.012;
      const az = 0.002;
      const outAngle = isSeated ? 0.16 : 0.21;
      const fwdAngle = isSeated ? 0.34 : 0.05;
      const bx = ax + side * Math.sin(outAngle) * armLenM;
      const by = ay - Math.cos(outAngle) * Math.cos(fwdAngle) * armLenM;
      const bz = az + Math.sin(fwdAngle) * armLenM;

      capsules.push({ ax, ay: ay - 0.015, az, bx, by, bz, radiusA: 0.044, radiusB: 0.031 });
      const { topRingIndices } = appendTaperedTubePanel({
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        radiusA: 0.064 + sleeveEase * 0.65,
        radiusB: 0.043 + sleeveEase * 0.5,
        radialSegs: 14,
        lengthSegs: 14,
        baseInvMass,
        pinTopRows: 1,
        comp,
        weftScale: 1,
        posOut: pos,
        invMassOut: invMass,
        uvOut: uvs,
        useTorsoOut: useTorsoSdf,
        triOut: indices,
        constraintsOut: constraints,
        useTorsoSdf: 0,
      });
      seamConstraintCount += stitchSeamRingToHost({
        ringIndices: topRingIndices,
        hostCandidateIndices: torsoHost,
        pos,
        invMass,
        seamCompliance: comp.seam,
        constraintsOut: constraints,
      });
      panelCount += 1;
    }
  }

  // 3. Clearly Separated Bifurcated Wide-Leg XPBD Trouser Panels (unmistakable daylight gap between legs!)
  if (isTrouser) {
    const hipSdf = bodySdf(yStart + 0.04);
    const inseamM = Math.max(0.56, Math.min(0.84, (profile.inseamCm / 100) * 0.78));
    const pelvicHost = torsoHost.filter((idx) => pos[idx * 3 + 1] <= yStart + 0.07);

    for (const side of [-1, 1]) {
      // Space legs clearly apart (0.60x hip radius at crotch widening to 0.76x at hem) with tailored leg radius
      const ax = side * (hipSdf.rx * 0.6) + hipSdf.asymX;
      const ay = yStart + 0.025;
      const az = 0.0;
      const bx = side * (hipSdf.rx * 0.76) + hipSdf.asymX;
      const by = isSeated ? Math.max(0.2, ay - 0.14) : Math.max(0.08, ay - inseamM);
      const bz = isSeated ? 0.36 : 0.012;

      const thighR = Math.max(0.056, hipSdf.rx * 0.38);
      const ankleR = Math.max(0.052, thighR * 0.92);
      capsules.push({ ax, ay, az, bx, by, bz, radiusA: thighR * 0.84, radiusB: ankleR * 0.78 });

      const { topRingIndices } = appendTaperedTubePanel({
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        radiusA: thighR + 0.012,
        radiusB: ankleR + 0.016,
        radialSegs: 16,
        lengthSegs: 16,
        baseInvMass,
        pinTopRows: 1,
        comp,
        weftScale: 1,
        posOut: pos,
        invMassOut: invMass,
        uvOut: uvs,
        useTorsoOut: useTorsoSdf,
        triOut: indices,
        constraintsOut: constraints,
        useTorsoSdf: 0,
      });
      seamConstraintCount += stitchSeamRingToHost({
        ringIndices: topRingIndices,
        hostCandidateIndices: pelvicHost,
        pos,
        invMass,
        seamCompliance: comp.seam,
        constraintsOut: constraints,
      });
      panelCount += 1;
    }
  }

  return {
    topology,
    panelCount,
    seamConstraintCount,
    vertexCount: pos.length / 3,
    positions: new Float32Array(pos),
    invMass: new Float32Array(invMass),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
    constraints,
    capsules,
    useTorsoSdfForVertex: new Uint8Array(useTorsoSdf),
  };
}
