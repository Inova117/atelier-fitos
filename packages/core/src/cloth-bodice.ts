import {
  anatomicalZOffset,
  type BodySdfSampler,
  type ClothComplianceSet,
  type XpbdConstraint,
} from './cloth-capsules.js';
import type { PatternPiece, Point2D } from './pattern-geometry.js';

/**
 * Computes the horizontal [xMin, xMax] span of a closed 2D PatternPiece.seamOutline
 * at scanline height yCm (in cm) by intersecting all polygon edges.
 */
export function samplePatternSpanAtY(outline: Point2D[], yCm: number): { xMin: number; xMax: number } {
  let xMin = Number.POSITIVE_INFINITY;
  let xMax = Number.NEGATIVE_INFINITY;
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % n];
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    if (yCm >= minY - 1e-4 && yCm <= maxY + 1e-4) {
      if (Math.abs(b.y - a.y) < 1e-5) {
        xMin = Math.min(xMin, a.x, b.x);
        xMax = Math.max(xMax, a.x, b.x);
      } else {
        const frac = Math.max(0, Math.min(1, (yCm - a.y) / (b.y - a.y)));
        const x = a.x + (b.x - a.x) * frac;
        xMin = Math.min(xMin, x);
        xMax = Math.max(xMax, x);
      }
    }
  }
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax)) {
    const fallbackX = outline.map((p) => p.x);
    return { xMin: Math.min(...fallbackX), xMax: Math.max(...fallbackX) };
  }
  return { xMin, xMax };
}

/**
 * Builds a 3D XPBD bodice cloth panel directly from a 2D PatternPiece.seamOutline:
 * - Samples the real 2D pattern outline contour (V-neck gorge, curved seated back hem, waist dart shaping).
 * - Tightly hugs the Stockman shoulder form (eliminating shoulder cape flare).
 * - Returns boundary edges (left, right, top shoulder) for real XPBD seam stitching.
 */
export function appendPatternBodicePanel(params: {
  piece: PatternPiece;
  thetaStart: number;
  thetaEnd: number;
  mirrorPatternX: boolean;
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
  pos: number[];
  invMass: number[];
  uvs: number[];
  useTorsoSdf: number[];
  indices: number[];
  constraints: XpbdConstraint[];
}): { leftEdge: number[]; rightEdge: number[]; topEdge: number[]; allIndices: number[] } {
  const {
    piece,
    thetaStart,
    thetaEnd,
    mirrorPatternX,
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
  const topEdge: number[] = [];
  const allIndices: number[] = [];
  const patPts2D: Point2D[] = [];

  const outline = piece.seamOutline;
  const pieceH = Math.max(1, piece.heightCm);
  const pieceW = Math.max(1, piece.widthCm);
  const totalHeightM = yEnd - yStart;

  for (let iy = 0; iy < rows; iy++) {
    const t = iy / heightSegs;
    const pyCm = pieceH * (1 - t);
    const span = samplePatternSpanAtY(outline, Math.max(0.5, Math.min(pieceH - 0.5, pyCm)));
    const spanWidthFrac = Math.max(0.55, Math.min(1.06, (span.xMax - span.xMin) / pieceW));
    const radialEase = easeOffsetM(t);
    const flare = (1 - t) ** 2.3 * effHemFlare;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / uCols;
      const uPat = mirrorPatternX ? 1 - u : u;
      const pxCm = span.xMin + (span.xMax - span.xMin) * uPat;
      patPts2D.push({ x: pxCm, y: pyCm });

      // Map angular arc around torso, gently pulling inward when pattern narrows at waist/shoulder
      const theta = thetaStart + (thetaEnd - thetaStart) * u;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Respect drafted curved seated back hem directly from seamMetrics.centerBackLengthCm
      // (0 lift at side seams so front & back side seams align to 0.0 mm; smooth upward curve at CB!)
      const cbLenCm = piece.seamMetrics.centerBackLengthCm ?? pieceH;
      const cbCurveWeight = isFrontPanel ? 0 : Math.max(0, -sinT) ** 2;
      const hemLiftM = Math.max(0, (pieceH - cbLenCm) / 100) * cbCurveWeight;
      let y = yStart + hemLiftM * (1 - t) + totalHeightM * t;

      // Authentic V-neck lapel gorge derived directly from front bodice lapel break
      if (isFrontPanel && vNeckDepth > 0 && t > 0.52) {
        const cfProx = Math.max(0, sinT) ** 5.5;
        const vFactor = ((t - 0.52) / 0.48) ** 1.25;
        y -= vNeckDepth * vFactor * cfProx;
      }
      if (isOpenTailoredFront && isFrontPanel && t < 0.14) {
        const cfProx = Math.max(0, sinT) ** 7.0;
        y += 0.026 * (1 - t / 0.14) * cfProx;
      }

      const sdf = bodySdf(y);
      const zBio = anatomicalZOffset(sdf.tNorm, sinT, 0.02);
      const isPinned = iy >= heightSegs - 2;

      // Tight tailored shoulder hug above t=0.68 eliminates floating shoulder/cape halo!
      const shoulderHug = t > 0.68 ? 1 - ((t - 0.68) / 0.32) ** 0.85 : 1;
      const patternShaping = 0.88 + 0.12 * spanWidthFrac;
      const minClearance = skinOffsetM + 0.0025;
      const effEase = minClearance + Math.max(0, radialEase * patternShaping - minClearance) * shoulderHug;

      const overlapZ =
        isOpenTailoredFront && isFrontPanel && t < 0.55 && Math.max(0, sinT) > 0.92
          ? frontSide * 0.003
          : 0;

      const idx = startV + iy * cols + ix;
      pos.push(
        (sdf.rx + effEase + flare) * cosT + sdf.asymX,
        y,
        (sdf.rz + effEase * 0.92 + flare * 0.75 + zBio) * sinT + overlapZ,
      );
      uvs.push(pxCm / pieceW, 1 - pyCm / pieceH);
      useTorsoSdf.push(1);
      invMass.push(isPinned ? 0 : baseInvMass);

      allIndices.push(idx);
      if (ix === 0) leftEdge.push(idx);
      if (ix === uCols) rightEdge.push(idx);
      if (iy === heightSegs) topEdge.push(idx);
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

  const addC = (
    localA: number,
    localB: number,
    compliance: number,
    kind: XpbdConstraint['kind'],
    rScale = 1,
  ) => {
    const i = startV + localA;
    const j = startV + localB;
    if (invMass[i] === 0 && invMass[j] === 0) return;
    const dist3D = Math.hypot(
      pos[i * 3] - pos[j * 3],
      pos[i * 3 + 1] - pos[j * 3 + 1],
      pos[i * 3 + 2] - pos[j * 3 + 2],
    );
    const pA = patPts2D[localA];
    const pB = patPts2D[localB];
    const dist2D = Math.hypot(pA.x - pB.x, pA.y - pB.y) / 100;
    // Blend 2D drafted pattern metric with 3D wrap distance (clamped ±4% to preserve real pattern drape without pre-strain)
    const clamped2D = Math.max(dist3D * 0.96, Math.min(dist3D * 1.04, dist2D));
    const rest = (dist3D * 0.72 + clamped2D * 0.28) * rScale;
    if (rest > 1e-5) constraints.push({ i, j, restLength: rest, compliance, kind });
  };

  for (let iy = 0; iy < rows; iy++) {
    const wScale = weftRestScale(iy);
    for (let ix = 0; ix < cols; ix++) {
      const loc = iy * cols + ix;
      if (ix + 1 < cols) addC(loc, loc + 1, comp.weft, 'weft', wScale);
      if (iy < heightSegs) {
        addC(loc, loc + cols, comp.warp, 'warp', 1);
        if (ix + 1 < cols) addC(loc, loc + cols + 1, comp.shear, 'shear', 1);
        if (ix - 1 >= 0) addC(loc, loc + cols - 1, comp.shear, 'shear', 1);
      }
      if (ix + 2 < cols) addC(loc, loc + 2, comp.bend, 'bend', 1);
      if (iy + 2 < rows) addC(loc, loc + cols * 2, comp.bend, 'bend', 1);
    }
  }

  return { leftEdge, rightEdge, topEdge, allIndices };
}

export function stitchParallelSeam(
  edgeA: number[],
  edgeB: number[],
  invMass: number[],
  seamCompliance: number,
  constraints: XpbdConstraint[],
  maxRowFrac = 1.0,
  minRowFrac = 0.0,
): number {
  const n = Math.min(edgeA.length, edgeB.length);
  const startR = Math.max(0, Math.floor(n * minRowFrac));
  const limit = Math.min(n, Math.floor(n * maxRowFrac));
  let added = 0;
  for (let r = startR; r < limit; r++) {
    const a = edgeA[r];
    const b = edgeB[r];
    if (invMass[a] === 0 && invMass[b] === 0) continue;
    constraints.push({ i: a, j: b, restLength: 0.0018, compliance: seamCompliance, kind: 'seam' });
    added += 1;
  }
  return added;
}
