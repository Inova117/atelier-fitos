import {
  offsetClosedPolyline,
  sampleCubicBezier,
  type PatternNotch,
  type PatternPiece,
  type Point2D,
} from './pattern-geometry.js';

export function makeNotch(x: number, y: number, ix: number, iy: number, label: string): PatternNotch {
  return {
    position: { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) },
    inwardTip: { x: Number((x + ix).toFixed(2)), y: Number((y + iy).toFixed(2)) },
    label,
  };
}

/**
 * Tailored Front Facing drafted directly from the front bodice CF/lapel/gorge/shoulder contour.
 */
export function buildFrontFacingPiece(params: {
  neckDrop: number;
  neckW: number;
  waistY: number;
  hemY: number;
  cfX: number;
  seamAllowanceCm: number;
}): PatternPiece {
  const { neckDrop, neckW, waistY, hemY, cfX, seamAllowanceCm } = params;
  const shInnerX = cfX + neckW + 4.8;
  const hemInnerX = cfX + 7.2;
  const pNeckSh: Point2D = { x: cfX + neckW, y: 0 };

  const frontEdge: Point2D[] = [
    { x: 0, y: waistY - 5.5 },
    { x: 0.35, y: neckDrop + 4.8 },
    { x: cfX + 1.8, y: neckDrop + 2.6 },
    { x: cfX + 0.3, y: neckDrop + 0.8 },
    ...sampleCubicBezier(
      { x: cfX + 0.3, y: neckDrop + 0.8 },
      { x: cfX + neckW * 0.58, y: neckDrop * 0.95 },
      { x: cfX + neckW, y: neckDrop * 0.5 },
      pNeckSh,
      8,
    ),
  ];

  const innerEdge = sampleCubicBezier(
    { x: shInnerX, y: 0.6 },
    { x: shInnerX - 0.8, y: waistY * 0.55 },
    { x: hemInnerX + 0.5, y: (waistY + hemY) * 0.5 },
    { x: hemInnerX, y: hemY },
    10,
  );

  const outline: Point2D[] = [
    ...frontEdge,
    { x: shInnerX, y: 0.6 },
    ...innerEdge,
    { x: 0, y: hemY },
  ];

  return {
    id: 'front-facing',
    title: 'FRONT FACING',
    cutQuantity: 'CUT 2 (FUSED INTERLINING)',
    widthCm: Number(Math.max(shInnerX, hemInnerX).toFixed(1)),
    heightCm: hemY,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: cfX + 2.8, y: neckDrop + 8 },
      { x: cfX + 2.8, y: hemY - 10 },
    ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: cfX + neckW - 1.5, y: 0.8 },
        { x: cfX, y: waistY - 5.5 },
      ],
    ],
    drillPoints: [{ x: cfX, y: waistY - 5.5 }],
    notches: [
      makeNotch(pNeckSh.x, pNeckSh.y, 0, 0.7, 'FACING_SHOULDER'),
      makeNotch(0, waistY - 5.5, 0.7, 0, 'LAPEL_BREAK'),
    ],
    callouts: [
      { label: `SH ${(shInnerX - cfX - neckW).toFixed(1)}cm`, x: cfX + 2.2, y: neckDrop + 5 },
      { label: `LEN ${hemY.toFixed(1)}cm`, x: cfX + 1.4, y: hemY - 3.5 },
    ],
    seamMetrics: {},
    offsetX: 0,
    offsetY: 0,
  };
}

/**
 * Tailored Top Collar (straight grain, +0.3 cm turn-of-cloth) and separate Under Collar (45° true bias).
 */
export function buildCollarPieces(halfNeckArcCm: number, seamAllowanceCm: number): PatternPiece[] {
  const collarW = Number(Math.max(18.5, halfNeckArcCm).toFixed(1));
  const topH = 7.6; // 3.0 cm stand + 4.6 cm fall (with turn-of-cloth)
  const underH = 7.3; // -0.3 cm roll allowance so seam rolls underneath cleanly

  const topOutline: Point2D[] = [
    { x: 0, y: 1.2 },
    { x: collarW * 0.5, y: 0.4 },
    { x: collarW, y: 0 },
    { x: collarW + 1.5, y: topH },
    { x: collarW * 0.5, y: topH - 0.5 },
    { x: 0, y: topH - 0.8 },
  ];

  const underOutline: Point2D[] = [
    { x: 0, y: 1.1 },
    { x: collarW * 0.5, y: 0.35 },
    { x: collarW - 0.3, y: 0 },
    { x: collarW + 1.0, y: underH },
    { x: collarW * 0.5, y: underH - 0.45 },
    { x: 0, y: underH - 0.7 },
  ];

  const topCollar: PatternPiece = {
    id: 'top-collar',
    title: 'TOP COLLAR',
    cutQuantity: 'CUT 1 ON FOLD',
    widthCm: Number((collarW + 1.5).toFixed(1)),
    heightCm: topH,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: 2.0, y: topH * 0.5 },
      { x: collarW - 2.0, y: topH * 0.5 },
    ],
    seamOutline: topOutline,
    cutOutline: offsetClosedPolyline(topOutline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: 0, y: 3.0 },
        { x: collarW + 0.6, y: 3.0 },
      ],
    ],
    drillPoints: [{ x: collarW * 0.5, y: 3.0 }],
    notches: [makeNotch(collarW * 0.5, 0.4, 0, 0.6, 'CB_TOP_COLLAR')],
    callouts: [{ label: `NECK ${collarW.toFixed(1)}cm`, x: 4, y: topH - 1.5 }],
    seamMetrics: {},
    offsetX: 0,
    offsetY: 0,
  };

  const underCollar: PatternPiece = {
    id: 'under-collar',
    title: 'UNDER COLLAR (BIAS)',
    cutQuantity: 'CUT 2 ON 45° BIAS',
    widthCm: Number((collarW + 1.0).toFixed(1)),
    heightCm: underH,
    seamAllowanceCm,
    grainAngleDeg: 45,
    grainline: [
      { x: 3.5, y: 1.6 },
      { x: 8.5, y: 6.6 },
    ],
    seamOutline: underOutline,
    cutOutline: offsetClosedPolyline(underOutline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: 0, y: 2.9 },
        { x: collarW + 0.4, y: 2.9 },
      ],
    ],
    drillPoints: [{ x: collarW * 0.5, y: 2.9 }],
    notches: [makeNotch(collarW * 0.5, 0.35, 0, 0.6, 'CB_UNDER_COLLAR')],
    callouts: [{ label: `BIAS 45° · ${(collarW - 0.3).toFixed(1)}cm`, x: 3.5, y: underH - 1.5 }],
    seamMetrics: {},
    offsetX: 0,
    offsetY: 0,
  };

  return [topCollar, underCollar];
}

/**
 * Contoured Trouser Waistband + J-Fly Shield matching the exact stitched waist circumference.
 */
export function buildTrouserAuxiliaryPieces(
  finishedWaistCircCm: number,
  seamAllowanceCm: number,
): PatternPiece[] {
  const overlapCm = 3.5;
  const halfLen = Number((finishedWaistCircCm * 0.5 + overlapCm).toFixed(1));
  const bandH = 4.4;
  const wbOutline: Point2D[] = [
    { x: 0, y: 0 },
    { x: halfLen, y: 0 },
    { x: halfLen, y: bandH },
    { x: 0, y: bandH },
  ];

  const waistband: PatternPiece = {
    id: 'waistband',
    title: 'TROUSER WAISTBAND',
    cutQuantity: 'CUT 2 (MIRRORED · FUSED)',
    widthCm: halfLen,
    heightCm: bandH,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: 4, y: bandH * 0.5 },
      { x: halfLen - 4, y: bandH * 0.5 },
    ],
    seamOutline: wbOutline,
    cutOutline: offsetClosedPolyline(wbOutline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: halfLen - overlapCm, y: 0 },
        { x: halfLen - overlapCm, y: bandH },
      ],
    ],
    drillPoints: [{ x: halfLen - overlapCm * 0.5, y: bandH * 0.5 }],
    notches: [
      makeNotch(0, bandH, 0, -0.6, 'CB_WAISTBAND'),
      makeNotch(finishedWaistCircCm * 0.25, bandH, 0, -0.6, 'SIDE_SEAM_WB'),
      makeNotch(halfLen - overlapCm, bandH, 0, -0.6, 'CF_OVERLAP'),
    ],
    callouts: [
      { label: `CIRC ${finishedWaistCircCm.toFixed(1)}cm (+${overlapCm}cm TAB)`, x: 3, y: bandH - 1.2 },
    ],
    seamMetrics: {
      waistFinishedCm: Number(finishedWaistCircCm.toFixed(2)),
    },
    offsetX: 0,
    offsetY: 0,
  };

  const flyW = 5.5;
  const flyH = 18.5;
  const flyOutline: Point2D[] = [
    { x: 0, y: 0 },
    { x: flyW, y: 0 },
    { x: flyW, y: flyH - 4.2 },
    ...sampleCubicBezier(
      { x: flyW, y: flyH - 4.2 },
      { x: flyW, y: flyH },
      { x: 1.5, y: flyH },
      { x: 0, y: flyH },
      8,
    ),
  ];

  const flyShield: PatternPiece = {
    id: 'fly-shield',
    title: 'FLY SHIELD (J-FLY)',
    cutQuantity: 'CUT 1 ON FOLD',
    widthCm: flyW,
    heightCm: flyH,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: flyW * 0.5, y: 2.5 },
      { x: flyW * 0.5, y: flyH - 3.0 },
    ],
    seamOutline: flyOutline,
    cutOutline: offsetClosedPolyline(flyOutline, seamAllowanceCm),
    darts: [],
    internalLines: [],
    drillPoints: [{ x: flyW * 0.5, y: flyH - 3.5 }],
    notches: [makeNotch(0, 1.5, 0.7, 0, 'FLY_WAIST_TOP')],
    callouts: [{ label: `${flyW}×${flyH}cm`, x: 0.8, y: flyH * 0.52 }],
    seamMetrics: {},
    offsetX: 0,
    offsetY: 0,
  };

  return [waistband, flyShield];
}
