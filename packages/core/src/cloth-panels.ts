import {
  anatomicalZOffset,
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
    return Math.max(skinOffsetM + 0.003, 0.011 + easeCm / (Math.PI * 200));
  };

  const approxArea = isTrouser ? 1.15 : hasSleeves ? 1.35 : 1.05;
  const estVerts = radialSegs * (heightSegs + 1) + (hasSleeves || isTrouser ? 420 : 0);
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
          : 0.09),
    bend: (massScale * 1.4) / Math.max(0.25, garment.fabric.drapeCoefficient * (garment.fabric.gsm / 220)),
    seam: massScale * 0.0012,
  };

  const pos: number[] = [];
  const invMass: number[] = [];
  const uvs: number[] = [];
  const useTorsoSdf: number[] = [];
  const indices: number[] = [];
  const constraints: XpbdConstraint[] = [];
  const capsules: CapsuleSdf[] = [];

  // 1. Primary Torso (or Trouser Pelvic Yoke) Panel
  const cols = radialSegs;
  const rows = heightSegs + 1;
  const effHemFlare = isDress ? Math.max(hemFlare, 0.072) : isTrouser ? 0.008 : hemFlare;

  for (let iy = 0; iy < rows; iy++) {
    const t = iy / heightSegs;
    const baseY = yStart + (yEnd - yStart) * t;
    const radialEase = easeOffsetM(t);
    const flare = (1 - t) ** 2.1 * effHemFlare;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / cols;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let y = baseY;
      if (!isTrouser && vNeckDepth > 0 && t > 0.76) {
        const topF = ((t - 0.76) / 0.24) ** 1.35;
        y -= vNeckDepth * topF * Math.max(0, sinT) ** 14;
      }

      const sdf = bodySdf(y);
      const zBio = anatomicalZOffset(sdf.tNorm, sinT, 0.022);
      const isPinned = isTrouser ? iy >= heightSegs - 1 : iy >= heightSegs - 2;
      const dropLiftY = isPinned ? 0 : (1 - t) * 0.012;
      const collarFade = !isTrouser && t > 0.88 ? 1 - (t - 0.88) / 0.12 : 1;
      const effEase = skinOffsetM + 0.004 + (radialEase - (skinOffsetM + 0.004)) * collarFade;

      pos.push(
        (sdf.rx + effEase + flare) * cosT + sdf.asymX,
        y + dropLiftY,
        (sdf.rz + effEase * 0.96 + flare * 0.85 + zBio) * sinT,
      );
      uvs.push(u, t);
      useTorsoSdf.push(1);
      invMass.push(isPinned ? 0 : baseInvMass);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const nextX = (ix + 1) % cols;
      const a = iy * cols + ix;
      const b = (iy + 1) * cols + ix;
      const c = (iy + 1) * cols + nextX;
      const d = iy * cols + nextX;
      indices.push(a, b, d, b, c, d);
    }
  }

  const addTorsoC = (i: number, j: number, compliance: number, kind: XpbdConstraint['kind'], rScale = 1) => {
    if (invMass[i] === 0 && invMass[j] === 0) return;
    const dist = Math.hypot(
      pos[i * 3] - pos[j * 3],
      pos[i * 3 + 1] - pos[j * 3 + 1],
      pos[i * 3 + 2] - pos[j * 3 + 2],
    );
    if (dist > 1e-5) constraints.push({ i, j, restLength: dist * rScale, compliance, kind });
  };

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

  for (let iy = 0; iy < rows; iy++) {
    const wScale = weftRestScale(iy);
    for (let ix = 0; ix < cols; ix++) {
      const idx = iy * cols + ix;
      addTorsoC(idx, iy * cols + ((ix + 1) % cols), comp.weft, 'weft', wScale);
      if (iy < heightSegs) {
        addTorsoC(idx, (iy + 1) * cols + ix, comp.warp, 'warp', 1);
        addTorsoC(idx, (iy + 1) * cols + ((ix + 1) % cols), comp.shear, 'shear', 1);
        addTorsoC(idx, (iy + 1) * cols + ((ix - 1 + cols) % cols), comp.shear, 'shear', 1);
      }
      addTorsoC(idx, iy * cols + ((ix + 2) % cols), comp.bend, 'bend', 1);
      if (iy + 2 < rows) addTorsoC(idx, (iy + 2) * cols + ix, comp.bend, 'bend', 1);
    }
  }

  let panelCount = 1;
  let seamConstraintCount = 0;

  // 2. Articulated Left & Right XPBD Sleeves stitched to armscye with arm capsule SDFs
  if (hasSleeves) {
    const shoulderY = yStart + (yEnd - yStart) * 0.86;
    const shoulderSdf = bodySdf(shoulderY);
    const armLenM = Math.max(0.46, Math.min(0.66, (profile.armLengthCm / 100) * 0.92));
    const sleeveEase = Math.max(0.014, easeOffsetM(0.76) * 0.85);
    const armscyeHost: number[] = [];
    for (let iy = Math.floor(heightSegs * 0.7); iy <= Math.min(heightSegs - 1, Math.floor(heightSegs * 0.92)); iy++) {
      for (let ix = 0; ix < cols; ix++) armscyeHost.push(iy * cols + ix);
    }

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
        hostCandidateIndices: armscyeHost,
        pos,
        invMass,
        seamCompliance: comp.seam,
        constraintsOut: constraints,
      });
      panelCount += 1;
    }
  }

  // 3. Bifurcated Independent XPBD Trouser Legs stitched to pelvic yoke with thigh/calf capsule SDFs
  if (isTrouser) {
    const hipSdf = bodySdf(yStart + 0.03);
    const legEase = Math.max(0.018, easeOffsetM(0.2) * 1.15);
    const inseamM = Math.max(0.56, Math.min(0.84, (profile.inseamCm / 100) * 0.78));
    const pelvicHost: number[] = [];
    for (let iy = 0; iy <= Math.min(3, heightSegs); iy++) {
      for (let ix = 0; ix < cols; ix++) pelvicHost.push(iy * cols + ix);
    }

    for (const side of [-1, 1]) {
      const ax = side * (hipSdf.rx * 0.52) + hipSdf.asymX;
      const ay = yStart + 0.03;
      const az = 0.0;
      const bx = ax + side * 0.022;
      const by = isSeated ? Math.max(0.2, ay - 0.14) : Math.max(0.08, ay - inseamM);
      const bz = isSeated ? 0.36 : 0.01;

      const thighR = Math.max(0.06, hipSdf.rx * 0.42);
      const ankleR = Math.max(0.044, thighR * 0.72);
      capsules.push({ ax, ay, az, bx, by, bz, radiusA: thighR, radiusB: ankleR });

      const { topRingIndices } = appendTaperedTubePanel({
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        radiusA: thighR + legEase,
        radiusB: ankleR + legEase * 1.18,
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
