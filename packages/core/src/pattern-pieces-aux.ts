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

function sampleSleeveCapCurve(bicepW: number, capH: number): Point2D[] {
  const halfBicep = bicepW * 0.5;
  const pLeft: Point2D = { x: 0, y: capH };
  const pCrown: Point2D = { x: halfBicep, y: 0 };
  const pRight: Point2D = { x: bicepW, y: capH };
  return [
    pLeft,
    ...sampleCubicBezier(pLeft, { x: halfBicep * 0.36, y: capH }, { x: halfBicep * 0.46, y: 0 }, pCrown, 12),
    ...sampleCubicBezier(
      pCrown,
      { x: halfBicep * 1.54, y: 0 },
      { x: bicepW - halfBicep * 0.36, y: capH },
      pRight,
      12,
    ),
  ];
}

export function buildSleevePiece(
  sleeveLengthCm: number,
  bicepWidthCm: number,
  targetArmholeArcCm: number,
  seamAllowanceCm: number,
): { piece: PatternPiece; sleeveCapArcCm: number } {
  // Solve proportional sleeve cap height via bisection so cap ease is strictly 3.4 cm (within 2.5–4.5 cm standard)
  const targetCapArc = targetArmholeArcCm + 3.4;
  let lo = 9.0;
  let hi = 24.0;
  let capH = 14.5;
  for (let iter = 0; iter < 16; iter++) {
    capH = (lo + hi) * 0.5;
    const arc = polylineLengthCm(sampleSleeveCapCurve(bicepWidthCm, capH));
    if (arc < targetCapArc) lo = capH;
    else hi = capH;
  }
  capH = Number(capH.toFixed(2));

  const capCurve = sampleSleeveCapCurve(bicepWidthCm, capH);
  const sleeveCapArcCm = polylineLengthCm(capCurve);
  const halfBicep = Number((bicepWidthCm * 0.5).toFixed(2));
  const halfCuff = Number((bicepWidthCm * 0.34).toFixed(2));
  const pRightCuff: Point2D = { x: halfBicep + halfCuff, y: sleeveLengthCm };
  const pLeftCuff: Point2D = { x: halfBicep - halfCuff, y: sleeveLengthCm };

  const outline: Point2D[] = [...capCurve, pRightCuff, pLeftCuff];
  const frontNotch = capCurve[6];
  const backNotch = capCurve[capCurve.length - 7];

  const piece: PatternPiece = {
    id: 'sleeve',
    title: 'TWO-PIECE SLEEVE',
    cutQuantity: 'CUT 2 (UPPER/UNDER)',
    widthCm: bicepWidthCm,
    heightCm: sleeveLengthCm,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: halfBicep, y: capH + 4 },
      { x: halfBicep, y: sleeveLengthCm - 8 },
    ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: 0, y: capH },
        { x: bicepWidthCm, y: capH },
      ],
    ],
    drillPoints: [{ x: halfBicep, y: capH }],
    notches: [
      makeNotch(halfBicep, 0, 0, 0.8, 'SLEEVE_CROWN'),
      makeNotch(frontNotch.x, frontNotch.y, 0.6, 0.3, 'FRONT_SLEEVE'),
      makeNotch(backNotch.x, backNotch.y, -0.6, 0.3, 'BACK_SLEEVE'),
    ],
    callouts: [
      { label: `BICEP ${bicepWidthCm.toFixed(1)}cm`, x: halfBicep - 6, y: capH + 3 },
      { label: `CAP H ${capH.toFixed(1)}cm`, x: halfBicep - 5.5, y: capH * 0.52 },
      { label: `SLEEVE ${sleeveLengthCm.toFixed(1)}cm`, x: halfBicep - 7, y: sleeveLengthCm - 4 },
    ],
    offsetX: 0,
    offsetY: 0,
  };

  return { piece, sleeveCapArcCm };
}

export function buildCollarPiece(halfNeckArcCm: number, seamAllowanceCm: number): PatternPiece {
  const collarW = Number(Math.max(18, halfNeckArcCm).toFixed(1));
  const collarH = 7.4; // 3.0 cm stand + 4.4 cm fall
  const outline: Point2D[] = [
    { x: 0, y: 1.2 },
    { x: collarW * 0.5, y: 0.4 },
    { x: collarW, y: 0 },
    { x: collarW + 1.4, y: collarH },
    { x: collarW * 0.5, y: collarH - 0.5 },
    { x: 0, y: collarH - 0.8 },
  ];
  return {
    id: 'collar',
    title: 'TAILORED COLLAR',
    cutQuantity: 'CUT 2 ON FOLD',
    widthCm: Number((collarW + 1.4).toFixed(1)),
    heightCm: collarH,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: 2.0, y: collarH * 0.5 },
      { x: collarW - 2.0, y: collarH * 0.5 },
    ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: 0, y: 3.0 },
        { x: collarW + 0.6, y: 3.0 },
      ],
    ],
    drillPoints: [{ x: collarW * 0.5, y: 3.0 }],
    notches: [makeNotch(collarW * 0.5, 0.4, 0, 0.6, 'CB_COLLAR')],
    callouts: [{ label: `NECK ${collarW.toFixed(1)}cm`, x: 4, y: collarH - 1.5 }],
    offsetX: 0,
    offsetY: 0,
  };
}

export function buildTrouserPanel(params: {
  id: string;
  title: string;
  isFront: boolean;
  quarterWaist: number;
  quarterHip: number;
  baseRiseCm: number;
  trouserBackRiseGainCm: number;
  outseamCm: number;
  seamAllowanceCm: number;
  seatedMode: boolean;
}): PatternPiece {
  const {
    id,
    title,
    isFront,
    quarterWaist,
    quarterHip,
    baseRiseCm,
    trouserBackRiseGainCm,
    outseamCm,
    seamAllowanceCm,
    seatedMode,
  } = params;

  const riseY = Number(
    (isFront ? baseRiseCm : baseRiseCm + 2.2 + (seatedMode ? trouserBackRiseGainCm : 0)).toFixed(1),
  );
  const crotchExt = Number((isFront ? quarterHip * 0.21 : quarterHip * 0.34).toFixed(1));
  const waistW = quarterWaist + (isFront ? 3.5 : 2.5);
  const totalW = Number((quarterHip + crotchExt).toFixed(1));
  const hemHalf = Number((quarterHip * 0.88).toFixed(1));

  const pWaistInner: Point2D = { x: crotchExt, y: isFront ? 1.5 : 0 };
  const pWaistOuter: Point2D = { x: crotchExt + waistW, y: 1.0 };
  const pHipOuter: Point2D = { x: totalW, y: riseY };
  const pHemOuter: Point2D = { x: crotchExt + hemHalf, y: outseamCm };
  const pHemInner: Point2D = { x: crotchExt * 0.55, y: outseamCm };
  const pCrotchTip: Point2D = { x: 0, y: riseY };

  const outline: Point2D[] = [
    pWaistInner,
    pWaistOuter,
    ...sampleCubicBezier(pWaistOuter, { x: totalW, y: riseY * 0.4 }, { x: totalW, y: riseY * 0.78 }, pHipOuter, 8),
    pHemOuter,
    pHemInner,
    ...sampleCubicBezier(
      pHemInner,
      { x: crotchExt * 0.35, y: (riseY + outseamCm) * 0.5 },
      { x: 0.4, y: riseY + 8 },
      pCrotchTip,
      10,
    ),
    ...sampleCubicBezier(pCrotchTip, { x: crotchExt * 0.88, y: riseY }, { x: crotchExt, y: riseY * 0.52 }, pWaistInner, 10),
  ];

  const grainX = Number((crotchExt + quarterHip * 0.45).toFixed(1));
  const kneeY = Number((riseY + (outseamCm - riseY) * 0.45).toFixed(1));
  const backDartApex: Point2D = { x: crotchExt + waistW * 0.46, y: 13.5 };

  return {
    id,
    title,
    cutQuantity: 'CUT 2 (MIRRORED)',
    widthCm: totalW,
    heightCm: outseamCm,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: grainX, y: riseY + 4 },
      { x: grainX, y: outseamCm - 12 },
    ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts: isFront
      ? []
      : [
          {
            label: 'BACK WAIST DART (2.5 cm)',
            leftLeg: { x: crotchExt + waistW * 0.42, y: 0.8 },
            apex: backDartApex,
            rightLeg: { x: crotchExt + waistW * 0.52, y: 0.8 },
          },
        ],
    internalLines: [
      [
        { x: crotchExt * 0.5, y: kneeY },
        { x: totalW - 1, y: kneeY },
      ],
    ],
    drillPoints: isFront ? [{ x: grainX, y: riseY }] : [backDartApex],
    notches: [
      makeNotch(pHipOuter.x, pHipOuter.y, -0.8, 0, 'HIP_LINE'),
      makeNotch(pHemInner.x, kneeY, 0.8, 0, 'KNEE_BALANCE'),
    ],
    callouts: [
      { label: `RISE ${riseY}cm`, x: crotchExt + 2, y: riseY - 2 },
      { label: `OUTSEAM ${outseamCm.toFixed(1)}cm`, x: grainX - 8, y: outseamCm - 5 },
    ],
    offsetX: 0,
    offsetY: 0,
  };
}
