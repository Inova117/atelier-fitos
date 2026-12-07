export interface BodySdfSample {
  rx: number;
  rz: number;
  asymX: number;
  tNorm: number;
}

export type BodySdfSampler = (y: number) => BodySdfSample;

export interface CapsuleSdf {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radiusA: number;
  radiusB: number;
}

export type ClothTopologyKind =
  | 'sleeved-torso'
  | 'bifurcated-trouser'
  | 'bias-dress'
  | 'torso-shell';

export interface XpbdConstraint {
  i: number;
  j: number;
  restLength: number;
  compliance: number;
  kind: 'weft' | 'warp' | 'shear' | 'bend' | 'seam';
}

export interface ClothComplianceSet {
  weft: number;
  warp: number;
  shear: number;
  bend: number;
  seam: number;
}

export function anatomicalZOffset(tNorm: number, sinT: number, bustScale: number): number {
  const bust = Math.exp(-(((tNorm - 0.71) / 0.13) ** 2)) * Math.max(0, sinT) ** 2.2 * bustScale;
  const lumbar = -Math.exp(-(((tNorm - 0.48) / 0.14) ** 2)) * Math.max(0, -sinT) ** 3 * 0.015;
  const glute = Math.exp(-(((tNorm - 0.2) / 0.13) ** 2)) * Math.max(0, -sinT) ** 2 * 0.019;
  return bust + lumbar + glute;
}

/**
 * Continuous tapered capsule SDF collision projection (for articulated arms & trouser legs).
 */
export function resolveCapsuleCollision(
  pos: Float32Array,
  i3: number,
  cap: CapsuleSdf,
  clearanceM: number,
): boolean {
  const px = pos[i3];
  const py = pos[i3 + 1];
  const pz = pos[i3 + 2];

  const abx = cap.bx - cap.ax;
  const aby = cap.by - cap.ay;
  const abz = cap.bz - cap.az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 1e-8) return false;

  const t = Math.max(
    0,
    Math.min(1, ((px - cap.ax) * abx + (py - cap.ay) * aby + (pz - cap.az) * abz) / abLenSq),
  );
  const cx = cap.ax + abx * t;
  const cy = cap.ay + aby * t;
  const cz = cap.az + abz * t;

  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const dist = Math.hypot(dx, dy, dz);
  const minR = cap.radiusA + (cap.radiusB - cap.radiusA) * t + clearanceM;

  if (dist < minR && dist > 1e-6) {
    const push = minR / dist;
    pos[i3] = cx + dx * push;
    pos[i3 + 1] = cy + dy * push;
    pos[i3 + 2] = cz + dz * push;
    return true;
  }
  return false;
}

export function appendTaperedTubePanel(params: {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radiusA: number;
  radiusB: number;
  radialSegs: number;
  lengthSegs: number;
  baseInvMass: number;
  pinTopRows: number;
  comp: ClothComplianceSet;
  weftScale: number;
  posOut: number[];
  invMassOut: number[];
  uvOut: number[];
  useTorsoOut: number[];
  triOut: number[];
  constraintsOut: XpbdConstraint[];
  useTorsoSdf: number;
}): { startVertex: number; topRingIndices: number[] } {
  const {
    ax,
    ay,
    az,
    bx,
    by,
    bz,
    radiusA,
    radiusB,
    radialSegs,
    lengthSegs,
    baseInvMass,
    pinTopRows,
    comp,
    weftScale,
    posOut,
    invMassOut,
    uvOut,
    useTorsoOut,
    triOut,
    constraintsOut,
    useTorsoSdf,
  } = params;

  const startVertex = posOut.length / 3;
  const dirX = bx - ax;
  const dirY = by - ay;
  const dirZ = bz - az;
  const len = Math.hypot(dirX, dirY, dirZ) || 1;
  const tx = dirX / len;
  const ty = dirY / len;
  const tz = dirZ / len;

  const refZ = Math.abs(tz) < 0.9 ? 1 : 0;
  const refX = refZ === 0 ? 1 : 0;
  let ux = ty * refZ;
  let uy = tz * refX - tx * refZ;
  let uz = -ty * refX;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = ty * uz - tz * uy;
  const vy = tz * ux - tx * uz;
  const vz = tx * uy - ty * ux;

  const topRingIndices: number[] = [];

  for (let il = 0; il <= lengthSegs; il++) {
    const s = il / lengthSegs;
    const cx = ax + dirX * s;
    const cy = ay + dirY * s;
    const cz = az + dirZ * s;
    // Flush tailored sleeve cap ring on row 0 so armscye join closes completely with zero daylight sliver
    const capTaper = il === 0 ? 1.02 : 1.0;
    const r = (radiusA + (radiusB - radiusA) * s) * capTaper;

    for (let ir = 0; ir < radialSegs; ir++) {
      const u = ir / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      const idx = startVertex + il * radialSegs + ir;
      posOut.push(
        cx + (ux * cT + vx * sT) * r,
        cy + (uy * cT + vy * sT) * r,
        cz + (uz * cT + vz * sT) * r,
      );
      uvOut.push(u, 1 - s);
      useTorsoOut.push(useTorsoSdf);
      invMassOut.push(il < pinTopRows ? 0 : baseInvMass);
      if (il === 0 || il === 1) topRingIndices.push(idx);
    }
  }

  for (let il = 0; il < lengthSegs; il++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const nextR = (ir + 1) % radialSegs;
      const a = startVertex + il * radialSegs + ir;
      const b = startVertex + (il + 1) * radialSegs + ir;
      const c = startVertex + (il + 1) * radialSegs + nextR;
      const d = startVertex + il * radialSegs + nextR;
      triOut.push(a, d, b, d, c, b);
    }
  }

  const addC = (i: number, j: number, compliance: number, kind: XpbdConstraint['kind'], rScale = 1) => {
    if (invMassOut[i] === 0 && invMassOut[j] === 0) return;
    const dist = Math.hypot(
      posOut[i * 3] - posOut[j * 3],
      posOut[i * 3 + 1] - posOut[j * 3 + 1],
      posOut[i * 3 + 2] - posOut[j * 3 + 2],
    );
    if (dist > 1e-5) constraintsOut.push({ i, j, restLength: dist * rScale, compliance, kind });
  };

  for (let il = 0; il <= lengthSegs; il++) {
    for (let ir = 0; ir < radialSegs; ir++) {
      const idx = startVertex + il * radialSegs + ir;
      addC(idx, startVertex + il * radialSegs + ((ir + 1) % radialSegs), comp.weft, 'weft', weftScale);
      if (il < lengthSegs) {
        addC(idx, startVertex + (il + 1) * radialSegs + ir, comp.warp, 'warp', 1);
        addC(idx, startVertex + (il + 1) * radialSegs + ((ir + 1) % radialSegs), comp.shear, 'shear', 1);
        addC(idx, startVertex + (il + 1) * radialSegs + ((ir - 1 + radialSegs) % radialSegs), comp.shear, 'shear', 1);
      }
      addC(idx, startVertex + il * radialSegs + ((ir + 2) % radialSegs), comp.bend, 'bend', 1);
      if (il + 2 <= lengthSegs) addC(idx, startVertex + (il + 2) * radialSegs + ir, comp.bend, 'bend', 1);
    }
  }

  return { startVertex, topRingIndices };
}

export function stitchSeamRingToHost(params: {
  ringIndices: number[];
  hostCandidateIndices: number[];
  pos: number[];
  invMass: number[];
  seamCompliance: number;
  constraintsOut: XpbdConstraint[];
}): number {
  const { ringIndices, hostCandidateIndices, pos, invMass, seamCompliance, constraintsOut } = params;
  let added = 0;
  for (const rIdx of ringIndices) {
    const rx = pos[rIdx * 3];
    const ry = pos[rIdx * 3 + 1];
    const rz = pos[rIdx * 3 + 2];
    let bestIdx = -1;
    let bestD2 = Number.POSITIVE_INFINITY;
    for (const hIdx of hostCandidateIndices) {
      const dx = pos[hIdx * 3] - rx;
      const dy = pos[hIdx * 3 + 1] - ry;
      const dz = pos[hIdx * 3 + 2] - rz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = hIdx;
      }
    }
    if (bestIdx >= 0 && (invMass[rIdx] > 0 || invMass[bestIdx] > 0)) {
      const dist = Math.max(0.008, Math.sqrt(bestD2));
      constraintsOut.push({ i: rIdx, j: bestIdx, restLength: dist, compliance: seamCompliance, kind: 'seam' });
      added += 1;
    }
  }
  return added;
}

/**
 * Bridson / Macklin post-collision inextensible yarn strain-limiting pass (prevents non-physical overstretch).
 */
export function applyPostCollisionStrainLimit(
  positions: Float32Array,
  invMass: Float32Array,
  constraints: XpbdConstraint[],
  maxStretchFactor = 1.028,
): void {
  for (let cIdx = 0; cIdx < constraints.length; cIdx++) {
    const c = constraints[cIdx];
    if (c.kind !== 'weft' && c.kind !== 'warp') continue;
    const w1 = invMass[c.i];
    const w2 = invMass[c.j];
    const wSum = w1 + w2;
    if (wSum === 0) continue;

    const i3 = c.i * 3;
    const j3 = c.j * 3;
    const dx = positions[i3] - positions[j3];
    const dy = positions[i3 + 1] - positions[j3 + 1];
    const dz = positions[i3 + 2] - positions[j3 + 2];
    const len = Math.hypot(dx, dy, dz);
    const maxLen = c.restLength * maxStretchFactor;
    if (len > maxLen && len > 1e-6) {
      const excess = (len - maxLen) / len;
      if (w1 > 0) {
        const f1 = (w1 / wSum) * excess;
        positions[i3] -= dx * f1;
        positions[i3 + 1] -= dy * f1;
        positions[i3 + 2] -= dz * f1;
      }
      if (w2 > 0) {
        const f2 = (w2 / wSum) * excess;
        positions[j3] += dx * f2;
        positions[j3 + 1] += dy * f2;
        positions[j3 + 2] += dz * f2;
      }
    }
  }
}
