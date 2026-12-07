import {
  anatomicalZOffset,
  type BodySdfSampler,
  type CapsuleSdf,
  type ClothComplianceSet,
  type XpbdConstraint,
} from './cloth-capsules.js';
import { samplePatternSpanAtY, stitchParallelSeam } from './cloth-bodice.js';
import type { PatternPiece } from './pattern-geometry.js';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds seamless, pattern-driven 3D bifurcated wide-leg trousers directly from
 * `front-trouser.seamOutline` and `back-trouser.seamOutline` (4 continuous panels:
 * Front-L, Back-L, Front-R, Back-R) with ZERO hip seam gap!
 *
 * Each panel runs continuously from the waistband through the pelvis into its bifurcated
 * leg cylinder around the leg capsule SDF, stitched via XPBD along outseams, inseams,
 * center-front fly, and center-back rise.
 */
export function buildPatternDrivenTrouserMesh(params: {
  frontPiece: PatternPiece;
  backPiece: PatternPiece;
  yWaist: number;
  yHip: number;
  inseamM: number;
  isSeated: boolean;
  bodySdf: BodySdfSampler;
  easeOffsetM: (t: number) => number;
  skinOffsetM: number;
  baseInvMass: number;
  comp: ClothComplianceSet;
  pos: number[];
  invMass: number[];
  uvs: number[];
  useTorsoSdf: number[];
  indices: number[];
  constraints: XpbdConstraint[];
  capsules: CapsuleSdf[];
}): { panelCount: number; seamConstraintCount: number } {
  const {
    frontPiece,
    backPiece,
    yWaist,
    yHip,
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
  } = params;

  const hipSdf = bodySdf(yHip + 0.04);
  const uCols = 11;
  const vRows = 26;
  const riseFrac = 0.25; // Top 25% wraps pelvis; smoothly bifurcates into wide legs below crotch

  const thighR = Math.max(0.056, hipSdf.rx * 0.41);
  const ankleR = Math.max(0.052, thighR * 0.94);

  const panels: Record<
    string,
    { outerEdge: number[]; innerEdge: number[] }
  > = {};
  let panelCount = 0;
  let seamConstraintCount = 0;

  for (const side of [-1, 1] as const) {
    const legAx = side * (hipSdf.rx * 0.56) + hipSdf.asymX;
    const legAy = yHip + 0.01;
    const legAz = 0.0;
    const legBx = side * (hipSdf.rx * 0.72) + hipSdf.asymX;
    const legBy = isSeated ? Math.max(0.22, legAy - 0.14) : Math.max(0.08, legAy - inseamM);
    const legBz = isSeated ? 0.36 : 0.01;

    capsules.push({
      ax: legAx,
      ay: legAy,
      az: legAz,
      bx: legBx,
      by: legBy,
      bz: legBz,
      radiusA: thighR * 0.82,
      radiusB: ankleR * 0.76,
    });

    for (const isFront of [true, false]) {
      const piece = isFront ? frontPiece : backPiece;
      const pieceH = Math.max(1, piece.heightCm);
      const pieceW = Math.max(1, piece.widthCm);
      const startV = pos.length / 3;
      const cols = uCols + 1;
      const outerEdge: number[] = [];
      const innerEdge: number[] = [];

      for (let iv = 0; iv <= vRows; iv++) {
        const s = iv / vRows; // 0 = waist top, 1 = ankle hem
        const pyCm = s * pieceH;
        const span = samplePatternSpanAtY(piece.seamOutline, Math.max(0.5, Math.min(pieceH - 0.5, pyCm)));
        const spanW = Math.max(10, span.xMax - span.xMin);
        const legS = Math.max(0, Math.min(1, (s - riseFrac) / (1 - riseFrac)));
        const bifurcate = smoothstep(riseFrac - 0.04, riseFrac + 0.1, s);

        // Continuous Y coordinate from waist -> hip -> ankle hem
        const yPelvis = yWaist - (yWaist - legAy) * Math.min(1, s / riseFrac);
        const yLeg = legAy + (legBy - legAy) * legS;
        const y = s <= riseFrac ? yPelvis : yLeg;

        const sdf = bodySdf(Math.max(yHip, y));
        const ease = easeOffsetM(1 - s);

        // Leg radius directly informed by drafted pattern panel width at this vertical slice
        const patRadius = Math.max(0.054, Math.min(0.095, (spanW / 100) / Math.PI));
        const legR = thighR * (1 - legS) + ankleR * legS;
        const effLegR = legR * 0.65 + patRadius * 0.35 + 0.008;
        const cxLeg = legAx + (legBx - legAx) * legS;
        const czLeg = legAz + (legBz - legAz) * legS;

        for (let iu = 0; iu <= uCols; iu++) {
          const u = iu / uCols; // 0 = inner seam (CF/CB/inseam), 1 = outer side seam (outseam)
          // Pelvic angle: inner seam at PI/2 (front) or 3*PI/2 (back), outer seam at 0 (right) or PI (left)
          const pelvicTheta = isFront
            ? side === 1
              ? Math.PI * 0.5 * (1 - u)
              : Math.PI * 0.5 + Math.PI * 0.5 * u
            : side === 1
              ? Math.PI * 1.5 + Math.PI * 0.5 * u
              : Math.PI * 1.5 - Math.PI * 0.5 * u;

          const pCos = Math.cos(pelvicTheta);
          const pSin = Math.sin(pelvicTheta);
          const zBio = anatomicalZOffset(sdf.tNorm, pSin, 0.016);
          const pxPelvis = (sdf.rx + ease) * pCos + sdf.asymX;
          const pzPelvis = (sdf.rz + ease * 0.92 + zBio) * pSin;

          // Leg tube angle: inner seam faces inward (-side), outer seam faces outward (+side),
          // front faces +Z (sin > 0), back faces -Z (sin < 0)
          const legTheta = isFront
            ? side === 1
              ? Math.PI * (1 - u)
              : Math.PI * u
            : side === 1
              ? Math.PI + Math.PI * u
              : Math.PI * 2 - Math.PI * u;
          const pxLeg = cxLeg + effLegR * Math.cos(legTheta);
          const pzLeg = czLeg + effLegR * 0.96 * Math.sin(legTheta);

          // Seamless C1 Hermite blend from pelvis into bifurcated wide leg -> ZERO hip gap!
          const x = pxPelvis * (1 - bifurcate) + pxLeg * bifurcate;
          const z = pzPelvis * (1 - bifurcate) + pzLeg * bifurcate;

          const idx = startV + iv * cols + iu;
          pos.push(x, y, z);
          const pxCm = span.xMin + spanW * u;
          uvs.push(pxCm / pieceW, 1 - pyCm / pieceH);
          useTorsoSdf.push(s < riseFrac ? 1 : 0);
          invMass.push(iv <= 1 ? 0 : baseInvMass);

          if (iu === 0) innerEdge.push(idx);
          if (iu === uCols) outerEdge.push(idx);
        }
      }

      // Consistent outward-facing triangle winding for each of the 4 panels
      const flipWinding = (isFront && side === -1) || (!isFront && side === 1);
      for (let iv = 0; iv < vRows; iv++) {
        for (let iu = 0; iu < uCols; iu++) {
          const a = startV + iv * cols + iu;
          const b = startV + (iv + 1) * cols + iu;
          const c = startV + (iv + 1) * cols + iu + 1;
          const d = startV + iv * cols + iu + 1;
          if (flipWinding) {
            indices.push(a, d, b, b, d, c);
          } else {
            indices.push(a, b, d, b, c, d);
          }
        }
      }

      const addC = (i: number, j: number, compliance: number, kind: XpbdConstraint['kind']) => {
        if (invMass[i] === 0 && invMass[j] === 0) return;
        const dist = Math.hypot(
          pos[i * 3] - pos[j * 3],
          pos[i * 3 + 1] - pos[j * 3 + 1],
          pos[i * 3 + 2] - pos[j * 3 + 2],
        );
        if (dist > 1e-5) constraints.push({ i, j, restLength: dist, compliance, kind });
      };

      for (let iv = 0; iv <= vRows; iv++) {
        for (let iu = 0; iu <= uCols; iu++) {
          const idx = startV + iv * cols + iu;
          if (iu + 1 <= uCols) addC(idx, idx + 1, comp.weft, 'weft');
          if (iv < vRows) {
            addC(idx, idx + cols, comp.warp, 'warp');
            if (iu + 1 <= uCols) addC(idx, idx + cols + 1, comp.shear, 'shear');
            if (iu - 1 >= 0) addC(idx, idx + cols - 1, comp.shear, 'shear');
          }
          if (iu + 2 <= uCols) addC(idx, idx + 2, comp.bend, 'bend');
          if (iv + 2 <= vRows) addC(idx, idx + cols * 2, comp.bend, 'bend');
        }
      }

      panels[`${side}_${isFront ? 'F' : 'B'}`] = { outerEdge, innerEdge };
      panelCount += 1;
    }

    // Stitch full continuous Outseam (waist -> hem) and lower Inseam (once bifurcated -> hem) for this leg!
    const fPan = panels[`${side}_F`];
    const bPan = panels[`${side}_B`];
    seamConstraintCount += stitchParallelSeam(fPan.outerEdge, bPan.outerEdge, invMass, comp.seam, constraints, 1.0, 0.0);
    seamConstraintCount += stitchParallelSeam(
      fPan.innerEdge,
      bPan.innerEdge,
      invMass,
      comp.seam,
      constraints,
      1.0,
      riseFrac + 0.11,
    );
  }

  // Stitch Center-Front Fly Seam & Center-Back Rise Seam across left & right pelvic halves!
  seamConstraintCount += stitchParallelSeam(
    panels['-1_F'].innerEdge,
    panels['1_F'].innerEdge,
    invMass,
    comp.seam,
    constraints,
    riseFrac - 0.03,
    0.0,
  );
  seamConstraintCount += stitchParallelSeam(
    panels['-1_B'].innerEdge,
    panels['1_B'].innerEdge,
    invMass,
    comp.seam,
    constraints,
    riseFrac - 0.03,
    0.0,
  );

  // Add subtle cross-crotch stabilizer stitch between front and back rise centers
  const riseRow = Math.round(vRows * riseFrac);
  const fL = panels['-1_F'].innerEdge[riseRow];
  const bL = panels['-1_B'].innerEdge[riseRow];
  const fR = panels['1_F'].innerEdge[riseRow];
  const bR = panels['1_B'].innerEdge[riseRow];
  for (const [a, b] of [[fL, bL], [fR, bR]]) {
    const d = Math.max(skinOffsetM, Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]));
    constraints.push({ i: a, j: b, restLength: d, compliance: comp.seam * 2, kind: 'seam' });
    seamConstraintCount += 1;
  }

  return { panelCount, seamConstraintCount };
}
