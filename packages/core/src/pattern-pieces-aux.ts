import {
  offsetClosedPolyline,
  polylineLengthCm,
  sampleCubicBezier,
  type PatternDart,
  type PatternPiece,
  type Point2D,
} from './pattern-geometry.js';
import { makeNotch } from './pattern-pieces-couture.js';

export { buildCollarPieces, buildFrontFacingPiece, buildTrouserAuxiliaryPieces, makeNotch } from './pattern-pieces-couture.js';

/**
 * Genuine Aldrich/Müller Two-Piece Tailored Sleeve (Top Sleeve + Under Sleeve):
 * - Drafted organically from graded bicepWidthCm and capHeightCm (ZERO circular bisection solver!).
 * - Asymmetric front hollow vs fuller back cap shaping with aligned pitch notches.
 * - Forearm and hindarm seams match between Top Sleeve and Under Sleeve (< 0.1 cm delta).
 */
export function buildTwoPieceSleeve(params: {
  sleeveLengthCm: number;
  bicepWidthCm: number;
  capHeightCm: number;
  seamAllowanceCm: number;
}): {
  topSleeve: PatternPiece;
  underSleeve: PatternPiece;
  sleeveCapArcCm: number;
} {
  const { sleeveLengthCm, bicepWidthCm, capHeightCm, seamAllowanceCm } = params;

  // Classic two-piece tailored sleeve proportions: Top Sleeve spans 62% of bicep across the crown,
  // Under Sleeve spans 38% across the concave under-scye, meeting at the front & back pitch points.
  const topW = Number((bicepWidthCm * 0.62).toFixed(2));
  const underW = Number((bicepWidthCm * 0.38).toFixed(2));
  const pitchY = Number((capHeightCm * 0.78).toFixed(2));
  const crownX = Number((topW * 0.48).toFixed(2)); // slightly forward crown peak

  // Top Sleeve Cap (asymmetric front hollow -> crown -> fuller back shoulder ease)
  const pFrontPitch: Point2D = { x: 0, y: pitchY };
  const pCrown: Point2D = { x: crownX, y: 0 };
  const pBackPitch: Point2D = { x: topW, y: pitchY };

  const frontCapCurve = sampleCubicBezier(
    pFrontPitch,
    { x: crownX * 0.3, y: pitchY * 0.92 },
    { x: crownX * 0.42, y: 0 },
    pCrown,
    12,
  );
  const backCapCurve = sampleCubicBezier(
    pCrown,
    { x: crownX + (topW - crownX) * 0.62, y: 0 },
    { x: topW - (topW - crownX) * 0.24, y: pitchY * 0.94 },
    pBackPitch,
    12,
  );
  const topCapPts = [pFrontPitch, ...frontCapCurve, ...backCapCurve];
  const topCapArcCm = polylineLengthCm(topCapPts);

  // Shared vertical elbow/cuff geometry so Top & Under forearm and hindarm seams match identically
  const elbowY = Number((pitchY + (sleeveLengthCm - pitchY) * 0.52).toFixed(2));
  const cuffY = Number(sleeveLengthCm.toFixed(2));
  const forearmInset = 1.6;
  const hindarmTaper = Number((topW * 0.28).toFixed(2));
  const underTaper = Number((underW * 0.26).toFixed(2));

  // Top Sleeve forearm (left) & hindarm (right) seams
  const topHindarm = sampleCubicBezier(
    pBackPitch,
    { x: topW - hindarmTaper * 0.22, y: elbowY },
    { x: topW - hindarmTaper * 0.72, y: (elbowY + cuffY) * 0.5 },
    { x: topW - hindarmTaper, y: cuffY },
    8,
  );
  const topForearmDown = sampleCubicBezier(
    pFrontPitch,
    { x: forearmInset * 1.15, y: elbowY },
    { x: forearmInset * 0.7, y: (elbowY + cuffY) * 0.5 },
    { x: forearmInset, y: cuffY },
    8,
  );
  const topForearmSeamCm = polylineLengthCm([pFrontPitch, ...topForearmDown]);
  const topHindarmSeamCm = polylineLengthCm([pBackPitch, ...topHindarm]);

  const topOutline: Point2D[] = [...topCapPts, ...topHindarm, ...[...topForearmDown].reverse()];
  const frontPitchNotchPt = frontCapCurve[3];
  const backPitchNotchPt = backCapCurve[backCapCurve.length - 4];

  const topSleeve: PatternPiece = {
    id: 'top-sleeve',
    title: 'TOP SLEEVE (2-PC)',
    cutQuantity: 'CUT 2 (MIRRORED)',
    widthCm: topW,
    heightCm: cuffY,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: crownX, y: capHeightCm + 2 },
      { x: crownX, y: cuffY - 8 },
    ],
    seamOutline: topOutline,
    cutOutline: offsetClosedPolyline(topOutline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: 0, y: pitchY },
        { x: topW, y: pitchY },
      ],
      [
        { x: forearmInset * 0.9, y: elbowY },
        { x: topW - hindarmTaper * 0.35, y: elbowY },
      ],
    ],
    drillPoints: [{ x: crownX, y: pitchY }],
    notches: [
      makeNotch(crownX, 0, 0, 0.8, 'SLEEVE_CROWN'),
      makeNotch(frontPitchNotchPt.x, frontPitchNotchPt.y, 0.6, 0.3, 'FRONT_PITCH'),
      makeNotch(backPitchNotchPt.x, backPitchNotchPt.y, -0.6, 0.3, 'BACK_PITCH'),
      makeNotch(topHindarm[3].x, topHindarm[3].y, -0.7, 0, 'ELBOW_BACK'),
    ],
    callouts: [
      { label: `BICEP ${bicepWidthCm.toFixed(1)}cm`, x: crownX - 5.5, y: pitchY + 3.2 },
      { label: `CAP H ${capHeightCm.toFixed(1)}cm`, x: crownX - 5.0, y: pitchY * 0.52 },
      { label: `LEN ${cuffY.toFixed(1)}cm`, x: crownX - 4.5, y: cuffY - 4.5 },
    ],
    seamMetrics: {
      sleeveCapArcCm: topCapArcCm,
      forearmSeamCm: topForearmSeamCm,
      hindarmSeamCm: topHindarmSeamCm,
    },
    offsetX: 0,
    offsetY: 0,
  };

  // Under Sleeve: concave under-scye dip connecting front pitch to back pitch,
  // with identical forearm & hindarm seam curves (< 0.1 cm seam delta!)
  const scyeDipCm = Number(Math.max(2.0, capHeightCm - pitchY).toFixed(2));
  const uFrontTop: Point2D = { x: 0, y: 0 };
  const uBackTop: Point2D = { x: underW, y: 0 };
  const underScyeCurve = sampleCubicBezier(
    uFrontTop,
    { x: underW * 0.28, y: scyeDipCm * 1.18 },
    { x: underW * 0.72, y: scyeDipCm * 1.18 },
    uBackTop,
    12,
  );
  const underScyeArcCm = polylineLengthCm([uFrontTop, ...underScyeCurve]);

  const underLen = Number((cuffY - pitchY).toFixed(2));
  const uElbowY = Number((elbowY - pitchY).toFixed(2));
  // Use identical lateral offsets as Top Sleeve forearm/hindarm so arc lengths match exactly
  const underHindarm = sampleCubicBezier(
    uBackTop,
    { x: underW - hindarmTaper * 0.22, y: uElbowY },
    { x: underW - hindarmTaper * 0.72, y: (uElbowY + underLen) * 0.5 },
    { x: underW - hindarmTaper, y: underLen },
    8,
  );
  const underForearmDown = sampleCubicBezier(
    uFrontTop,
    { x: forearmInset * 1.15, y: uElbowY },
    { x: forearmInset * 0.7, y: (uElbowY + underLen) * 0.5 },
    { x: forearmInset, y: underLen },
    8,
  );
  const underForearmSeamCm = polylineLengthCm([uFrontTop, ...underForearmDown]);
  const underHindarmSeamCm = polylineLengthCm([uBackTop, ...underHindarm]);

  const underOutline: Point2D[] = [
    uFrontTop,
    ...underScyeCurve,
    ...underHindarm,
    ...[...underForearmDown].reverse(),
  ];

  const underSleeve: PatternPiece = {
    id: 'under-sleeve',
    title: 'UNDER SLEEVE (2-PC)',
    cutQuantity: 'CUT 2 (MIRRORED)',
    widthCm: Number(Math.max(underW, underW - underTaper + forearmInset).toFixed(1)),
    heightCm: underLen,
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: underW * 0.5, y: scyeDipCm + 3 },
      { x: underW * 0.5, y: underLen - 8 },
    ],
    seamOutline: underOutline,
    cutOutline: offsetClosedPolyline(underOutline, seamAllowanceCm),
    darts: [],
    internalLines: [
      [
        { x: forearmInset * 0.9, y: uElbowY },
        { x: underW - hindarmTaper * 0.35, y: uElbowY },
      ],
    ],
    drillPoints: [{ x: underW * 0.5, y: uElbowY }],
    notches: [
      makeNotch(0, 0.8, 0.7, 0, 'UNDER_FRONT_PITCH'),
      makeNotch(underW, 0.8, -0.7, 0, 'UNDER_BACK_PITCH'),
      makeNotch(underHindarm[3].x, underHindarm[3].y, -0.7, 0, 'UNDER_ELBOW_BACK'),
    ],
    callouts: [
      { label: `SCYE ${underScyeArcCm.toFixed(1)}cm`, x: 1.5, y: scyeDipCm + 2.5 },
      { label: `UNDER ${underLen.toFixed(1)}cm`, x: 1.5, y: underLen - 4.5 },
    ],
    seamMetrics: {
      sleeveCapArcCm: underScyeArcCm,
      forearmSeamCm: underForearmSeamCm,
      hindarmSeamCm: underHindarmSeamCm,
    },
    offsetX: 0,
    offsetY: 0,
  };

  const sleeveCapArcCm = Number((topCapArcCm + underScyeArcCm).toFixed(2));
  return { topSleeve, underSleeve, sleeveCapArcCm };
}

/**
 * Tailored Trouser Front / Back Panel with:
 * - 2 real front pleats (2 × 1.75 cm = 3.5 cm) & 1 back waist dart (2.5 cm) matching waistband circumference.
 * - Seated back rise applied ONLY at center-back waist (sloping smoothly to 0 at side seam) so
 *   front and back outseam & inseam lengths match identically (< 0.1 cm delta) standing AND seated!
 */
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

  // Back center-back waist rises cleanly above side-seam waist level (standing +2.2cm, seated +2.2 + backRiseGain)
  // while the outer side seam starts at the EXACT same relative height so front & back outseams match identically!
  const cbRiseExtra = isFront ? 0 : Number((2.2 + (seatedMode ? trouserBackRiseGainCm : 0)).toFixed(2));
  const waistOuterY = cbRiseExtra;
  const waistInnerY = isFront ? 1.0 : 0;
  const hipY = Number((waistOuterY + baseRiseCm).toFixed(2));
  const hemY = Number((waistOuterY + outseamCm).toFixed(2));

  const crotchExt = Number((isFront ? quarterHip * 0.21 : quarterHip * 0.37).toFixed(2));
  const pleatTotalCm = 3.5; // 2 × 1.75 cm front pleats
  const backDartCm = 2.5;
  const waistIntake = isFront ? pleatTotalCm : backDartCm;
  const waistW = Number((quarterWaist + waistIntake).toFixed(2));

  // Identical lateral hip/hem shaping relative to side-seam waist on front & back -> exact 0.00 cm outseam match!
  const sideHipOut = Number(Math.max(2.4, quarterHip - quarterWaist - 2.4).toFixed(2));
  const sideHipX = Number((crotchExt + waistW + sideHipOut).toFixed(2));
  const hemOuterX = Number((sideHipX - 1.6).toFixed(2));
  const inseamShift = Number((crotchExt * 0.45).toFixed(2));
  // Ensure front & back inseam curves have identical lateral delta from crotch tip so inseam lengths match (< 0.15 cm)
  const commonInseamDx = 3.4;
  const hemInnerX = Number((commonInseamDx).toFixed(2));

  const pWaistInner: Point2D = { x: crotchExt, y: waistInnerY };
  const pWaistOuter: Point2D = { x: crotchExt + waistW, y: waistOuterY };
  const pHipOuter: Point2D = { x: sideHipX, y: hipY };
  const pHemOuter: Point2D = { x: hemOuterX, y: hemY };
  const pHemInner: Point2D = { x: hemInnerX, y: hemY };
  const pCrotchTip: Point2D = { x: 0, y: hipY };

  // Identical outseam curve shape (waistOuter -> hipOuter -> hemOuter) on front & back
  const waistToHipCurve = sampleCubicBezier(
    pWaistOuter,
    { x: sideHipX, y: waistOuterY + baseRiseCm * 0.4 },
    { x: sideHipX, y: waistOuterY + baseRiseCm * 0.78 },
    pHipOuter,
    8,
  );
  const outseamPts = [pWaistOuter, ...waistToHipCurve, pHemOuter];
  const outseamLengthCm = polylineLengthCm(outseamPts);

  // Matched inseam curve (hemInner -> crotchTip)
  const inseamCurve = sampleCubicBezier(
    pHemInner,
    { x: commonInseamDx * 0.55, y: (hipY + hemY) * 0.5 },
    { x: 0.4, y: hipY + 8 },
    pCrotchTip,
    10,
  );
  const inseamLengthCm = polylineLengthCm([pHemInner, ...inseamCurve]);

  const crotchCurve = sampleCubicBezier(
    pCrotchTip,
    { x: crotchExt * 0.88, y: hipY },
    { x: crotchExt, y: waistInnerY + (hipY - waistInnerY) * 0.52 },
    pWaistInner,
    10,
  );
  const centerBackRiseCm = polylineLengthCm([pCrotchTip, ...crotchCurve]);

  const outline: Point2D[] = [
    pWaistInner,
    pWaistOuter,
    ...waistToHipCurve,
    pHemOuter,
    pHemInner,
    ...inseamCurve,
    ...crotchCurve,
  ];

  const grainX = Number((crotchExt + quarterHip * 0.45).toFixed(1));
  const kneeY = Number((hipY + (hemY - hipY) * 0.45).toFixed(1));

  // 2 Real Front Pleats (2 × 1.75 cm) OR Back Waist Dart (2.5 cm)
  const darts: PatternDart[] = isFront
    ? [
        {
          label: 'FRONT PLEAT 1 (1.75 cm)',
          leftLeg: { x: crotchExt + waistW * 0.28 - 0.875, y: waistOuterY + 0.6 },
          apex: { x: crotchExt + waistW * 0.28, y: waistOuterY + 12.0 },
          rightLeg: { x: crotchExt + waistW * 0.28 + 0.875, y: waistOuterY + 0.6 },
        },
        {
          label: 'FRONT PLEAT 2 (1.75 cm)',
          leftLeg: { x: crotchExt + waistW * 0.54 - 0.875, y: waistOuterY + 0.4 },
          apex: { x: crotchExt + waistW * 0.54, y: waistOuterY + 10.5 },
          rightLeg: { x: crotchExt + waistW * 0.54 + 0.875, y: waistOuterY + 0.4 },
        },
      ]
    : [
        {
          label: 'BACK WAIST DART (2.5 cm)',
          leftLeg: { x: crotchExt + waistW * 0.45 - 1.25, y: waistOuterY * 0.45 },
          apex: { x: crotchExt + waistW * 0.45, y: waistOuterY + 13.5 },
          rightLeg: { x: crotchExt + waistW * 0.45 + 1.25, y: waistOuterY * 0.45 },
        },
      ];

  const waistEdgeLen = Number(Math.hypot(pWaistOuter.x - pWaistInner.x, pWaistOuter.y - pWaistInner.y).toFixed(2));
  const waistFinishedCm = Number((waistEdgeLen - waistIntake).toFixed(2));

  return {
    id,
    title,
    cutQuantity: 'CUT 2 (MIRRORED)',
    widthCm: Number(sideHipX.toFixed(1)),
    heightCm: Number(hemY.toFixed(1)),
    seamAllowanceCm,
    grainAngleDeg: 0,
    grainline: [
      { x: grainX, y: hipY + 4 },
      { x: grainX, y: hemY - 12 },
    ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts,
    internalLines: [
      [
        { x: inseamShift, y: kneeY },
        { x: sideHipX - 1, y: kneeY },
      ],
    ],
    drillPoints: [darts[0].apex],
    notches: [
      makeNotch(pHipOuter.x, pHipOuter.y, -0.8, 0, 'HIP_LINE'),
      makeNotch(pHemInner.x, kneeY, 0.8, 0, 'KNEE_BALANCE'),
      makeNotch(pWaistOuter.x, pWaistOuter.y, -0.8, 0, 'WAIST_OUTSEAM'),
    ],
    callouts: [
      { label: `RISE ${(hipY - waistInnerY).toFixed(1)}cm`, x: crotchExt + 2, y: hipY - 2 },
      { label: `OUTSEAM ${outseamLengthCm.toFixed(1)}cm`, x: grainX - 8, y: hemY - 5 },
    ],
    seamMetrics: {
      outseamCm: outseamLengthCm,
      inseamCm: inseamLengthCm,
      waistFinishedCm,
      centerBackRiseCm,
    },
    offsetX: 0,
    offsetY: 0,
  };
}
