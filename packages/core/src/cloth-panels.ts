import { appendPatternBodicePanel, samplePatternSpanAtY, stitchParallelSeam } from './cloth-bodice.js';
import {
  appendTaperedTubePanel,
  stitchSeamRingToHost,
  type BodySdfSampler,
  type CapsuleSdf,
  type ClothComplianceSet,
  type ClothTopologyKind,
  type XpbdConstraint,
} from './cloth-capsules.js';
import { buildPatternDrivenTrouserMesh } from './cloth-trouser.js';
import { generateGarmentPatternBlueprint, type PatternBlueprint } from './pattern-blocks.js';
import type { AnthropometricProfile, FitSimulationResult, GarmentSpec } from './types.js';

export {
  anatomicalZOffset,
  applyPostCollisionStrainLimit,
  resolveCapsuleCollision,
  type BodySdfSample,
  type BodySdfSampler,
  type CapsuleSdf,
  type ClothTopologyKind,
  type XpbdConstraint,
} from './cloth-capsules.js';

export interface MultiPanelMeshData {
  topology: ClothTopologyKind;
  patternDriven: boolean;
  blueprint: PatternBlueprint;
  patternPieceIds: string[];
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

  const activeSize = simulation?.size ?? 'M';
  const activeLength = simulation?.lengthVariant ?? 'regular';
  const activePosture = simulation?.postureMode ?? profile.postureMode;
  const isSeated = activePosture === 'seated';

  // Directly draft the garment's real 2D AAMA CAD pattern blocks so the 3D cloth panels
  // inherit every seamOutline contour, lapel break, curved seated hem, bicep width & rise!
  const blueprint = generateGarmentPatternBlueprint({
    garment,
    profile,
    size: activeSize,
    lengthVariant: activeLength,
    postureMode: activePosture,
  });

  const isTrouser = garment.category === 'trouser';
  const isDress = garment.category === 'dress';
  const topSleevePiece = blueprint.pieces.find((p) => p.id === 'top-sleeve') ?? null;
  const underSleevePiece = blueprint.pieces.find((p) => p.id === 'under-sleeve') ?? null;
  const hasSleeves = !isTrouser && !isDress && topSleevePiece !== null;
  const isOpenTailoredFront =
    garment.croquisType === 'blazer' ||
    garment.croquisType === 'coat' ||
    garment.croquisType === 'trench' ||
    garment.croquisType === 'adaptive-jacket';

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
    const raw = 0.0085 + easeCm / (Math.PI * 240);
    return Math.max(skinOffsetM + 0.0025, Math.min(isTrouser ? 0.02 : 0.024, raw));
  };

  const approxArea = Math.max(0.8, blueprint.totalPatternAreaM2 * 0.65);
  const estVerts = radialSegs * (heightSegs + 1) + (hasSleeves || isTrouser ? 480 : 0);
  const fabricKgPerM2 = Math.max(0.08, garment.fabric.gsm / 1000);
  const vertexMassKg = Math.max(0.00025, fabricKgPerM2 * (approxArea / Math.max(1, estVerts)));
  const baseInvMass = 1 / vertexMassKg;

  const weftStretch = Math.max(0.8, garment.fabric.weftStretchPct);
  const warpStretch = Math.max(0.6, garment.fabric.warpStretchPct);
  const massScale = baseInvMass * 1e-6;
  const comp: ClothComplianceSet = {
    weft: massScale * 0.00045 * (weftStretch / 2.5) ** 1.3,
    warp: massScale * 0.00025 * (warpStretch / 2.0) ** 1.2,
    shear:
      massScale *
      (garment.fabric.construction === 'bias-cut'
        ? 0.85
        : garment.fabric.construction === 'knit'
          ? 0.42
          : 0.055),
    bend: (massScale * 1.4) / Math.max(0.25, garment.fabric.drapeCoefficient * (garment.fabric.gsm / 220)),
    seam: massScale * 0.0008,
  };

  const pos: number[] = [];
  const invMass: number[] = [];
  const uvs: number[] = [];
  const useTorsoSdf: number[] = [];
  const indices: number[] = [];
  const constraints: XpbdConstraint[] = [];
  const capsules: CapsuleSdf[] = [];

  let panelCount = 0;
  let seamConstraintCount = 0;
  const usedPieceIds: string[] = [];

  if (isTrouser) {
    const frontTrouser = blueprint.pieces.find((p) => p.id === 'front-trouser') ?? blueprint.pieces[0];
    const backTrouser = blueprint.pieces.find((p) => p.id === 'back-trouser') ?? blueprint.pieces[1];
    usedPieceIds.push(frontTrouser.id, backTrouser.id);

    const inseamM = Math.max(0.56, Math.min(0.84, (profile.inseamCm / 100) * 0.78));
    const trBuilt = buildPatternDrivenTrouserMesh({
      frontPiece: frontTrouser,
      backPiece: backTrouser,
      yWaist: yEnd,
      yHip: yStart,
      inseamM,
      isSeated,
      bodySdf,
      easeOffsetM,
      skinOffsetM,
      baseInvMass,
      comp,
      pos,
      invMass,
      uvs,
      useTorsoSdf,
      indices,
      constraints,
      capsules,
    });
    panelCount = trBuilt.panelCount;
    seamConstraintCount = trBuilt.seamConstraintCount;
  } else {
    const frontPiece = blueprint.pieces.find((p) => p.id === 'front-bodice') ?? blueprint.pieces[0];
    const backPiece = blueprint.pieces.find((p) => p.id === 'back-bodice') ?? blueprint.pieces[1];
    usedPieceIds.push(frontPiece.id, backPiece.id);

    const weftRestScale = (iy: number): number => {
      const t = iy / heightSegs;
      const zName = t > 0.78 ? 'shoulder' : t > 0.54 ? 'chest' : t > 0.32 ? 'waist' : 'hip';
      const z = zoneMap.get(zName);
      return !z || z.easeDeltaCm >= 0 ? 1.0 : Math.max(0.86, z.garmentCm / Math.max(1, z.bodyEffectiveCm));
    };

    const effHemFlare = isDress ? Math.max(hemFlare, 0.068) : isOpenTailoredFront ? -0.004 : Math.min(hemFlare, 0.006);
    const frontHalfCols = Math.max(8, Math.round(radialSegs * 0.25));
    const backCols = Math.max(14, Math.round(radialSegs * 0.5));
    const cfOverlapRad = isOpenTailoredFront ? 0.052 : 0.0;

    // 1. Front-Right, Front-Left & Back Panels built directly from PatternPiece.seamOutline
    const frontRight = appendPatternBodicePanel({
      piece: frontPiece,
      thetaStart: 0,
      thetaEnd: Math.PI * 0.5 + cfOverlapRad,
      mirrorPatternX: true,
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
      pos,
      invMass,
      uvs,
      useTorsoSdf,
      indices,
      constraints,
    });

    const frontLeft = appendPatternBodicePanel({
      piece: frontPiece,
      thetaStart: Math.PI * 0.5 - cfOverlapRad,
      thetaEnd: Math.PI,
      mirrorPatternX: false,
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
      pos,
      invMass,
      uvs,
      useTorsoSdf,
      indices,
      constraints,
    });

    const backPanel = appendPatternBodicePanel({
      piece: backPiece,
      thetaStart: Math.PI,
      thetaEnd: Math.PI * 2,
      mirrorPatternX: false,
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
      pos,
      invMass,
      uvs,
      useTorsoSdf,
      indices,
      constraints,
    });

    panelCount = 3;
    const torsoHost = [...frontRight.allIndices, ...frontLeft.allIndices, ...backPanel.allIndices];

    // XPBD Side-Seam & Center-Front Stitching
    seamConstraintCount += stitchParallelSeam(frontRight.leftEdge, backPanel.rightEdge, invMass, comp.seam, constraints);
    seamConstraintCount += stitchParallelSeam(frontLeft.rightEdge, backPanel.leftEdge, invMass, comp.seam, constraints);
    seamConstraintCount += stitchParallelSeam(
      frontRight.rightEdge,
      frontLeft.leftEdge,
      invMass,
      comp.seam,
      constraints,
      isOpenTailoredFront ? 0.54 : 1.0,
    );

    // 2. Pattern-Driven Two-Piece Tailored Sleeves (radius & length derived directly from top-sleeve + under-sleeve!)
    if (hasSleeves && topSleevePiece) {
      usedPieceIds.push(topSleevePiece.id);
      if (underSleevePiece) usedPieceIds.push(underSleevePiece.id);

      const topSpanBicep = samplePatternSpanAtY(topSleevePiece.seamOutline, topSleevePiece.heightCm * 0.25);
      const underSpanBicep = underSleevePiece
        ? samplePatternSpanAtY(underSleevePiece.seamOutline, underSleevePiece.heightCm * 0.25)
        : { xMin: 0, xMax: 12 };
      const topSpanCuff = samplePatternSpanAtY(topSleevePiece.seamOutline, topSleevePiece.heightCm * 0.96);
      const underSpanCuff = underSleevePiece
        ? samplePatternSpanAtY(underSleevePiece.seamOutline, underSleevePiece.heightCm * 0.96)
        : { xMin: 0, xMax: 9 };

      const bicepCircM = ((topSpanBicep.xMax - topSpanBicep.xMin) + (underSpanBicep.xMax - underSpanBicep.xMin)) / 100;
      const cuffCircM = ((topSpanCuff.xMax - topSpanCuff.xMin) + (underSpanCuff.xMax - underSpanCuff.xMin)) / 100;

      // Crisp tailored sleeve radius derived directly from drafted pattern circumference (tight shoulder cap, NO cape flare!)
      const sleeveRadiusA = Math.max(0.052, Math.min(0.068, bicepCircM / (2 * Math.PI)));
      const sleeveRadiusB = Math.max(0.036, Math.min(0.05, cuffCircM / (2 * Math.PI)));
      const armLenM = Math.max(0.48, Math.min(0.66, (topSleevePiece.heightCm / 100) * 0.88));

      const shoulderY = yStart + (yEnd - yStart) * 0.865;
      const shoulderSdf = bodySdf(shoulderY);
      const armscyeHost = torsoHost.filter((idx) => pos[idx * 3 + 1] >= shoulderY - 0.14);

      for (const side of [-1, 1]) {
        // Tuck sleeve head completely flush inside Stockman shoulder socket -> zero armhole light sliver!
        const ax = side * (shoulderSdf.rx - 0.03) + shoulderSdf.asymX;
        const ay = shoulderY + 0.006;
        const az = 0.002;
        const outAngle = isSeated ? 0.14 : 0.175;
        const fwdAngle = isSeated ? 0.34 : 0.04;
        const bx = ax + side * Math.sin(outAngle) * armLenM;
        const by = ay - Math.cos(outAngle) * Math.cos(fwdAngle) * armLenM;
        const bz = az + Math.sin(fwdAngle) * armLenM;

        capsules.push({ ax, ay: ay - 0.014, az, bx, by, bz, radiusA: sleeveRadiusA * 0.78, radiusB: sleeveRadiusB * 0.76 });
        const { topRingIndices } = appendTaperedTubePanel({
          ax,
          ay,
          az,
          bx,
          by,
          bz,
          radiusA: sleeveRadiusA,
          radiusB: sleeveRadiusB,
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
          hostCandidateIndices: armscyeHost.length > 0 ? armscyeHost : torsoHost,
          pos,
          invMass,
          seamCompliance: comp.seam * 12,
          constraintsOut: constraints,
        });
        panelCount += 1;
      }
    }
  }

  return {
    topology,
    patternDriven: true,
    blueprint,
    patternPieceIds: usedPieceIds,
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
