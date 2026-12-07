import {
  anatomicalZOffset,
  type BodySdfSampler,
  type ClothComplianceSet,
  type XpbdConstraint,
} from './cloth-capsules.js';

/**
 * Builds a flat 2D pattern panel mapped smoothly around an angular arc [thetaStart..thetaEnd]
 * of the Stockman dress form, returning boundary edge vertex indices for real XPBD seam stitching.
 */
export function appendSewnBodicePanel(params: {
  thetaStart: number;
  thetaEnd: number;
  uCols: number;
  heightSegs: number;
  yStart: number;
  yEnd: number;
  bodySdf: BodySdfSampler;
  easeOffsetM: (t: number) => number;
  weftRestScale: (iy: number) => number;
  effHemFlare: number;
  skinOffsetM: number;
  baseInvMass: number;
  comp: ClothComplianceSet;
  isFrontPanel: boolean;
  isOpenTailoredFront: boolean;
  frontSide: -1 | 0 | 1;
  vNeckDepth: number;
  isTrouser: boolean;
  pos: number[];
  invMass: number[];
  uvs: number[];
  useTorsoSdf: number[];
  indices: number[];
  constraints: XpbdConstraint[];
}): { leftEdge: number[]; rightEdge: number[]; allIndices: number[] } {
  const {
    thetaStart,
    thetaEnd,
    uCols,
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
    isFrontPanel,
    isOpenTailoredFront,
    frontSide,
    vNeckDepth,
    isTrouser,
    pos,
    invMass,
    uvs,
    useTorsoSdf,
    indices,
    constraints,
  } = params;

  const startV = pos.length / 3;
  const cols = uCols + 1;
  const rows = heightSegs + 1;
  const leftEdge: number[] = [];
  const rightEdge: number[] = [];
  const allIndices: number[] = [];

  for (let iy = 0; iy < rows; iy++) {
    const t = iy / heightSegs;
    const baseY = yStart + (yEnd - yStart) * t;
    const radialEase = easeOffsetM(t);
    const flare = (1 - t) ** 2.3 * effHemFlare;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / uCols;
      const theta = thetaStart + (thetaEnd - thetaStart) * u;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let y = baseY;
      if (!isTrouser && isFrontPanel && vNeckDepth > 0 && t > 0.52) {
        const cfProx = Math.max(0, sinT) ** 6.0;
        const vFactor = ((t - 0.52) / 0.48) ** 1.3;
        y -= vNeckDepth * vFactor * cfProx;
      }
      if (isOpenTailoredFront && isFrontPanel && t < 0.16) {
        const cfProx = Math.max(0, sinT) ** 7.0;
        y += 0.032 * (1 - t / 0.16) * cfProx;
      }

      const sdf = bodySdf(y);
      const zBio = anatomicalZOffset(sdf.tNorm, sinT, 0.022);
      const isPinned = isTrouser ? iy >= heightSegs - 1 : iy >= heightSegs - 2;
      const dropLiftY = isPinned ? 0 : (1 - t) * 0.01;
      const collarFade = !isTrouser && t > 0.87 ? 1 - (t - 0.87) / 0.13 : 1;
      const effEase = skinOffsetM + 0.004 + (radialEase - (skinOffsetM + 0.004)) * collarFade;
      const overlapZ =
        isOpenTailoredFront && isFrontPanel && t < 0.55 && Math.max(0, sinT) > 0.92
          ? frontSide * 0.0035
          : 0;

      const idx = startV + iy * cols + ix;
      pos.push(
        (sdf.rx + effEase + flare) * cosT + sdf.asymX,
        y + dropLiftY,
        (sdf.rz + effEase * 0.95 + flare * 0.8 + zBio) * sinT + overlapZ,
      );
      uvs.push(u, t);
      useTorsoSdf.push(1);
      invMass.push(isPinned ? 0 : baseInvMass);

      allIndices.push(idx);
      if (ix === 0) leftEdge.push(idx);
      if (ix === uCols) rightEdge.push(idx);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < uCols; ix++) {
      const a = startV + iy * cols + ix;
      const b = startV + (iy + 1) * cols + ix;
      const c = startV + (iy + 1) * cols + ix + 1;
      const d = startV + iy * cols + ix + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const addC = (i: number, j: number, compliance: number, kind: XpbdConstraint['kind'], rScale = 1) => {
    if (invMass[i] === 0 && invMass[j] === 0) return;
    const dist = Math.hypot(
      pos[i * 3] - pos[j * 3],
      pos[i * 3 + 1] - pos[j * 3 + 1],
      pos[i * 3 + 2] - pos[j * 3 + 2],
    );
    if (dist > 1e-5) constraints.push({ i, j, restLength: dist * rScale, compliance, kind });
  };

  for (let iy = 0; iy < rows; iy++) {
    const wScale = weftRestScale(iy);
    for (let ix = 0; ix < cols; ix++) {
      const idx = startV + iy * cols + ix;
      if (ix + 1 < cols) addC(idx, idx + 1, comp.weft, 'weft', wScale);
      if (iy < heightSegs) {
        addC(idx, idx + cols, comp.warp, 'warp', 1);
        if (ix + 1 < cols) addC(idx, idx + cols + 1, comp.shear, 'shear', 1);
        if (ix - 1 >= 0) addC(idx, idx + cols - 1, comp.shear, 'shear', 1);
      }
      if (ix + 2 < cols) addC(idx, idx + 2, comp.bend, 'bend', 1);
      if (iy + 2 < rows) addC(idx, idx + cols * 2, comp.bend, 'bend', 1);
    }
  }

  return { leftEdge, rightEdge, allIndices };
}

export function stitchParallelSeam(
  edgeA: number[],
  edgeB: number[],
  invMass: number[],
  seamCompliance: number,
  constraints: XpbdConstraint[],
  maxRowFrac = 1.0,
): number {
  const limit = Math.min(edgeA.length, edgeB.length, Math.floor(edgeA.length * maxRowFrac));
  let added = 0;
  for (let r = 0; r < limit; r++) {
    const a = edgeA[r];
    const b = edgeB[r];
    if (invMass[a] === 0 && invMass[b] === 0) continue;
    constraints.push({ i: a, j: b, restLength: 0.002, compliance: seamCompliance, kind: 'seam' });
    added += 1;
  }
  return added;
}
