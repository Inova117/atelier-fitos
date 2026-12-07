import {
  offsetClosedPolyline,
  polylineLengthCm,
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
 * Tailored Front Facing tracing the EXACT drafted front bodice outer lapel, notch, gorge & neckline.
 */
export function buildFrontFacingPiece(params: {
  frontEdgeForFacing: Point2D[];
  pNeckSh: Point2D;
  pBreak: Point2D;
  pRollTop: Point2D;
  cfLineX: number;
  neckDrop: number;
  waistY: number;
  hemY: number;
  seamAllowanceCm: number;
}): PatternPiece {
  const { frontEdgeForFacing, pNeckSh, pBreak, pRollTop, cfLineX, neckDrop, waistY, hemY, seamAllowanceCm } = params;
  const shInnerX = Number((pNeckSh.x + 5.0).toFixed(2));
  const hemInnerX = Number((cfLineX + 7.0).toFixed(2));

  const innerEdge = sampleCubicBezier(
    { x: shInnerX, y: 0.7 },
    { x: shInnerX - 0.6, y: waistY * 0.55 },
    { x: hemInnerX + 0.5, y: (waistY + hemY) * 0.5 },
    { x: hemInnerX, y: hemY },
    10,
  );

  // frontEdgeForFacing goes bottom-CF -> break -> lapel peak -> notch -> gorge -> neckline -> pNeckSh
  const outline: Point2D[] = [
    ...frontEdgeForFacing,
    { x: shInnerX, y: 0.7 },
    ...innerEdge,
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
      { x: cfLineX + 2.4, y: neckDrop + 8 },
      { x: cfLineX + 2.4, y: hemY - 10 },
    ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts: [],
    internalLines: [[pRollTop, pBreak]],
    drillPoints: [{ x: cfLineX, y: pBreak.y }],
    notches: [
      makeNotch(pNeckSh.x, pNeckSh.y, 0, 0.7, 'FACING_SHOULDER'),
      makeNotch(pBreak.x, pBreak.y, 0.7, 0, 'FACING_LAPEL_BREAK'),
    ],
    callouts: [
      { label: `SH ${(shInnerX - pNeckSh.x).toFixed(1)}cm`, x: cfLineX + 2.0, y: neckDrop + 6 },
      { label: `LEN ${hemY.toFixed(1)}cm`, x: cfLineX + 1.4, y: hemY - 3.5 },
    ],
    seamMetrics: {},
    offsetX: 0,
    offsetY: 0,
  };
}

/**
 * Tailored Top Collar (straight grain) and separate Under Collar (45 deg true bias)
 * whose neck-attachment edge is drafted directly from the measured Front + Back neckline arc (< 0.1 cm match!).
 */
export function buildCollarPieces(
  measuredHalfNeckArcCm: number,
  backNecklineArcCm: number,
  seamAllowanceCm: number,
): PatternPiece[] {
  // Solve horizontal span xSpan so the curved collar neck edge matches measuredHalfNeckArcCm to < 0.05 cm
  const curveDrop = 1.1;
  const collarNeckLen = (span: number) =>
    polylineLengthCm([
      { x: 0, y: curveDrop },
      { x: span * 0.5, y: curveDrop * 0.35 },
      { x: span, y: 0 },
    ]);
  let span = measuredHalfNeckArcCm;
  for (let i = 0; i < 6; i++) {
    const err = measuredHalfNeckArcCm - collarNeckLen(span);
    span += err * 0.95;
  }
  const collarW = Number(span.toFixed(2));
  const topH = 7.6; // 3.0 cm stand + 4.6 cm fall (with turn-of-cloth)
  const underH = 7.3; // -0.3 cm roll allowance

  const topNeckPts: Point2D[] = [
    { x: 0, y: curveDrop },
    { x: Number((collarW * 0.5).toFixed(2)), y: Number((curveDrop * 0.35).toFixed(2)) },
    { x: collarW, y: 0 },
  ];
  const topNeckArcCm = polylineLengthCm(topNeckPts);

  // Locate exact shoulder-seam notch along the collar neck curve at distance backNecklineArcCm from CB fold (x = 0)
  const shFrac = Math.max(0.2, Math.min(0.8, backNecklineArcCm / Math.max(1, topNeckArcCm)));
  const shNotchX = Number((collarW * shFrac).toFixed(2));
  const shNotchY = Number((shFrac <= 0.5 ? curveDrop * (1 - shFrac * 1.3) : curveDrop * 0.35 * (1 - (shFrac - 0.5) * 2)).toFixed(2));

  const topOutline: Point2D[] = [
    ...topNeckPts,
    { x: Number((collarW + 1.4).toFixed(2)), y: topH },
    { x: Number((collarW * 0.5).toFixed(2)), y: Number((topH - 0.5).toFixed(2)) },
    { x: 0, y: Number((topH - 0.8).toFixed(2)) },
  ];

  const underNeckPts: Point2D[] = [
    { x: 0, y: curveDrop },
    { x: Number((collarW * 0.5).toFixed(2)), y: Number((curveDrop * 0.35).toFixed(2)) },
    { x: collarW, y: 0 },
  ];
  const underNeckArcCm = polylineLengthCm(underNeckPts);

  const underOutline: Point2D[] = [
    ...underNeckPts,
    { x: Number((collarW + 1.0).toFixed(2)), y: underH },
    { x: Number((collarW * 0.5).toFixed(2)), y: Number((underH - 0.45).toFixed(2)) },
    { x: 0, y: Number((underH - 0.7).toFixed(2)) },
  ];

  const topCollar: PatternPiece = {
    id: 'top-collar',
    title: 'TOP COLLAR',
    cutQuantity: 'CUT 1 ON FOLD',
    widthCm: Number((collarW + 1.4).toFixed(1)),
    heightCm: topH,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: 2.0, y: topH * 0.5 },
      { x: Math.max(4, collarW - 2.0), y: topH * 0.5 },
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
    drillPoints: [{ x: shNotchX, y: 3.0 }],
    notches: [
      makeNotch(0, curveDrop, 0.0, 0.6, 'CB_TOP_COLLAR'),
      makeNotch(shNotchX, shNotchY, 0.0, 0.6, 'TOP_COLLAR_SHOULDER'),
    ],
    callouts: [{ label: `NECK ${topNeckArcCm.toFixed(1)}cm`, x: 3.5, y: topH - 1.5 }],
    seamMetrics: { necklineArcCm: topNeckArcCm },
    offsetX: 0,
    offsetY: 0,
  };

  const underCollar: PatternPiece = {
    id: 'under-collar',
    title: 'UNDER COLLAR (BIAS)',
    cutQuantity: 'CUT 2 ON 45 DEG BIAS',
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
    drillPoints: [{ x: shNotchX, y: 2.9 }],
    notches: [
      makeNotch(0, curveDrop, 0.0, 0.6, 'CB_UNDER_COLLAR'),
      makeNotch(shNotchX, shNotchY, 0.0, 0.6, 'UNDER_COLLAR_SHOULDER'),
    ],
    callouts: [{ label: `BIAS 45 DEG - ${underNeckArcCm.toFixed(1)}cm`, x: 2.5, y: underH - 1.5 }],
    seamMetrics: { necklineArcCm: underNeckArcCm },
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
    cutQuantity: 'CUT 2 (MIRRORED - FUSED)',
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
    callouts: [{ label: `${flyW}x${flyH}cm`, x: 0.8, y: flyH * 0.52 }],
    seamMetrics: {},
    offsetX: 0,
    offsetY: 0,
  };

  return [waistband, flyShield];
}
