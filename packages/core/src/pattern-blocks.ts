import { applyLengthVariant, computeEffectiveBodyDimensions } from './fit-mechanics.js';
import {
  offsetClosedPolyline,
  polygonAreaCm2,
  sampleCubicBezier,
  type PatternBlueprint,
  type PatternDart,
  type PatternPiece,
  type Point2D,
} from './pattern-geometry.js';
import type {
  AnthropometricProfile,
  GarmentSpec,
  LengthVariant,
  PostureMode,
  SizeCode,
} from './types.js';

export type {
  PatternBlueprint,
  PatternCallout,
  PatternDart,
  PatternPiece,
  Point2D,
} from './pattern-geometry.js';
export { offsetClosedPolyline, polygonAreaCm2, sampleCubicBezier } from './pattern-geometry.js';

function buildBodicePiece(params: {
  id: string;
  title: string;
  isFront: boolean;
  halfShoulder: number;
  quarterChest: number;
  quarterWaist: number;
  quarterHip: number;
  lengthCm: number;
  seamAllowanceCm: number;
  grainAngleDeg: number;
  seatedMode: boolean;
}): PatternPiece {
  const {
    id,
    title,
    isFront,
    halfShoulder,
    quarterChest,
    quarterWaist,
    quarterHip,
    lengthCm,
    seamAllowanceCm,
    grainAngleDeg,
    seatedMode,
  } = params;

  const neckW = Number((halfShoulder * 0.36).toFixed(2));
  const neckDrop = isFront ? 8.2 : 2.6;
  const shoulderDrop = 2.8;
  const armscyeY = Number(Math.min(lengthCm * 0.36, 22.5).toFixed(2));
  const waistY = Number((lengthCm * 0.57).toFixed(2));
  const hemY = Number(
    (isFront && seatedMode ? Math.max(46, lengthCm - 4.5) : !isFront && seatedMode ? lengthCm + 3.0 : lengthCm).toFixed(2),
  );

  const pNeckCF: Point2D = { x: 0, y: neckDrop };
  const pNeckSh: Point2D = { x: neckW, y: 0 };
  const pShoulderTip: Point2D = { x: halfShoulder, y: shoulderDrop };
  const pUnderarm: Point2D = { x: quarterChest, y: armscyeY };
  const pWaistSide: Point2D = { x: quarterWaist + 2.2, y: waistY }; // +2.2cm dart intake
  const pHemSide: Point2D = { x: quarterHip, y: hemY };
  const pHemCF: Point2D = { x: 0, y: hemY };

  const outline: Point2D[] = [
    pNeckCF,
    ...sampleCubicBezier(pNeckCF, { x: neckW * 0.58, y: neckDrop }, { x: neckW, y: neckDrop * 0.55 }, pNeckSh, 8),
    pShoulderTip,
    ...sampleCubicBezier(
      pShoulderTip,
      { x: halfShoulder - (isFront ? 1.8 : 0.8), y: armscyeY * 0.52 },
      { x: quarterChest - (isFront ? 3.4 : 2.2), y: armscyeY },
      pUnderarm,
      12,
    ),
    ...sampleCubicBezier(
      pUnderarm,
      { x: quarterChest - 0.6, y: (armscyeY + waistY) * 0.5 },
      { x: pWaistSide.x + 0.4, y: waistY - 4 },
      pWaistSide,
      8,
    ),
    ...sampleCubicBezier(
      pWaistSide,
      { x: quarterHip - 0.5, y: (waistY + hemY) * 0.45 },
      { x: quarterHip, y: hemY - 6 },
      pHemSide,
      8,
    ),
    pHemCF,
  ];

  const dartX = Number((quarterWaist * 0.46).toFixed(2));
  const darts: PatternDart[] = [
    {
      label: isFront ? 'FRONT WAIST DART (2.2 cm)' : 'BACK CONTOUR DART (2.0 cm)',
      leftLeg: { x: dartX - 1.1, y: waistY },
      apex: { x: dartX, y: armscyeY + 4.5 },
      rightLeg: { x: dartX + 1.1, y: waistY },
    },
  ];

  const maxW = Number(Math.max(quarterChest, quarterHip, halfShoulder).toFixed(1));
  const grainX = Number((maxW * 0.34).toFixed(1));

  return {
    id,
    title,
    cutQuantity: isFront ? 'CUT 2 (MIRRORED)' : 'CUT 1 ON FOLD',
    widthCm: maxW,
    heightCm: hemY,
    seamAllowanceCm,
    grainAngleDeg,
    grainline:
      grainAngleDeg === 45
        ? [
            { x: grainX - 4, y: armscyeY + 6 },
            { x: grainX + 10, y: armscyeY + 20 },
          ]
        : [
            { x: grainX, y: armscyeY + 4 },
            { x: grainX, y: hemY - 10 },
          ],
    seamOutline: outline,
    cutOutline: offsetClosedPolyline(outline, seamAllowanceCm),
    darts,
    notches: [
      { x: halfShoulder - 0.8, y: armscyeY * 0.65 },
      pWaistSide,
    ],
    callouts: [
      { label: `CH/4 ${quarterChest.toFixed(1)}cm`, x: quarterChest * 0.5, y: armscyeY + 2.5 },
      { label: `WA/4 ${quarterWaist.toFixed(1)}cm`, x: quarterWaist * 0.5, y: waistY - 1.5 },
      { label: `LEN ${hemY.toFixed(1)}cm`, x: 2.0, y: hemY - 3.0 },
    ],
    offsetX: 0,
    offsetY: 0,
  };
}

function buildSleevePiece(
  sleeveLengthCm: number,
  bicepWidthCm: number,
  seamAllowanceCm: number,
): PatternPiece {
  const halfBicep = Number((bicepWidthCm * 0.5).toFixed(2));
  const halfCuff = Number((bicepWidthCm * 0.34).toFixed(2));
  const capH = 14.5;

  const pLeftArm: Point2D = { x: 0, y: capH };
  const pCrown: Point2D = { x: halfBicep, y: 0 };
  const pRightArm: Point2D = { x: bicepWidthCm, y: capH };
  const pRightCuff: Point2D = { x: halfBicep + halfCuff, y: sleeveLengthCm };
  const pLeftCuff: Point2D = { x: halfBicep - halfCuff, y: sleeveLengthCm };

  const outline: Point2D[] = [
    pLeftArm,
    ...sampleCubicBezier(pLeftArm, { x: halfBicep * 0.35, y: capH }, { x: halfBicep * 0.45, y: 0 }, pCrown, 10),
    ...sampleCubicBezier(
      pCrown,
      { x: halfBicep * 1.55, y: 0 },
      { x: bicepWidthCm - halfBicep * 0.35, y: capH },
      pRightArm,
      10,
    ),
    pRightCuff,
    pLeftCuff,
  ];

  return {
    id: 'sleeve',
    title: 'TAILORED SLEEVE',
    cutQuantity: 'CUT 2 (L/R)',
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
    notches: [pCrown, { x: halfBicep * 0.4, y: capH * 0.6 }],
    callouts: [
      { label: `BICEP ${bicepWidthCm.toFixed(1)}cm`, x: halfBicep - 6, y: capH + 3 },
      { label: `SLEEVE ${sleeveLengthCm.toFixed(1)}cm`, x: halfBicep - 7, y: sleeveLengthCm - 4 },
    ],
    offsetX: 0,
    offsetY: 0,
  };
}

function buildTrouserPanel(params: {
  id: string;
  title: string;
  isFront: boolean;
  quarterWaist: number;
  quarterHip: number;
  outseamCm: number;
  seamAllowanceCm: number;
  seatedMode: boolean;
}): PatternPiece {
  const { id, title, isFront, quarterWaist, quarterHip, outseamCm, seamAllowanceCm, seatedMode } = params;
  const riseY = Number((isFront ? 27.5 : seatedMode ? 33.5 : 29.5).toFixed(1));
  const crotchExt = isFront ? 5.2 : 8.4;
  const waistW = quarterWaist + (isFront ? 3.5 : 2.5); // pleats / back dart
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
            apex: { x: crotchExt + waistW * 0.46, y: 13.5 },
            rightLeg: { x: crotchExt + waistW * 0.52, y: 0.8 },
          },
        ],
    notches: [pHipOuter, { x: pHemInner.x, y: riseY + (outseamCm - riseY) * 0.45 }],
    callouts: [
      { label: `RISE ${riseY}cm`, x: crotchExt + 2, y: riseY - 2 },
      { label: `OUTSEAM ${outseamCm.toFixed(1)}cm`, x: grainX - 8, y: outseamCm - 5 },
    ],
    offsetX: 0,
    offsetY: 0,
  };
}

/**
 * Generates an industrial flat 2D sewing pattern blueprint directly from anthropometric
 * measurements, garment grading, ease mechanics, and standing/seated posture mode.
 */
export function generateGarmentPatternBlueprint(params: {
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  size: SizeCode;
  lengthVariant: LengthVariant;
  postureMode?: PostureMode;
}): PatternBlueprint {
  const { garment, profile, size, lengthVariant } = params;
  const postureMode = params.postureMode ?? profile.postureMode;
  const seatedMode = postureMode === 'seated';
  const seamAllowanceCm = 1.5;

  const effBody = computeEffectiveBodyDimensions(profile, postureMode);
  const gDims = applyLengthVariant(garment.grading[size], lengthVariant);
  const grainAngleDeg = garment.fabric.construction === 'bias-cut' ? 45 : 0;

  const pieces: PatternPiece[] = [];
  if (garment.category === 'trouser') {
    const qWaist = Math.max(gDims.waistCm, effBody.waistCm + 2) / 4;
    const qHip = Math.max(gDims.hipCm, effBody.hipCm + 6) / 4;
    pieces.push(
      buildTrouserPanel({
        id: 'front-trouser',
        title: 'FRONT TROUSER PANEL',
        isFront: true,
        quarterWaist: qWaist,
        quarterHip: qHip,
        outseamCm: gDims.lengthCm,
        seamAllowanceCm,
        seatedMode,
      }),
      buildTrouserPanel({
        id: 'back-trouser',
        title: 'BACK TROUSER PANEL',
        isFront: false,
        quarterWaist: qWaist,
        quarterHip: qHip + 1.5,
        outseamCm: gDims.lengthCm + (seatedMode ? 3.5 : 1.0),
        seamAllowanceCm,
        seatedMode,
      }),
    );
  } else {
    const halfShoulder = Math.max(gDims.shoulderCm, effBody.shoulderCm) / 2;
    const qChest = gDims.chestCm / 4;
    const qWaist = gDims.waistCm / 4;
    const qHip = gDims.hipCm / 4;

    pieces.push(
      buildBodicePiece({
        id: 'front-bodice',
        title: 'FRONT BODICE',
        isFront: true,
        halfShoulder,
        quarterChest: qChest + 0.8,
        quarterWaist: qWaist + 0.6,
        quarterHip: qHip + 0.8,
        lengthCm: gDims.lengthCm,
        seamAllowanceCm,
        grainAngleDeg,
        seatedMode,
      }),
      buildBodicePiece({
        id: 'back-bodice',
        title: 'BACK BODICE',
        isFront: false,
        halfShoulder,
        quarterChest: qChest - 0.8,
        quarterWaist: qWaist - 0.6,
        quarterHip: qHip - 0.8,
        lengthCm: gDims.lengthCm,
        seamAllowanceCm,
        grainAngleDeg,
        seatedMode,
      }),
    );

    if (gDims.sleeveCm > 0 && garment.croquisType !== 'dress') {
      const bicepWidthCm = Number((effBody.chestCm * 0.36 + 5.5).toFixed(1));
      pieces.push(buildSleevePiece(gDims.sleeveCm, bicepWidthCm, seamAllowanceCm));
    }
  }

  const pad = 6;
  const topPad = 9.5;
  let cursorX = pad;
  let maxHeight = 0;
  let totalAreaCm2 = 0;

  for (const p of pieces) {
    p.offsetX = Number(cursorX.toFixed(1));
    p.offsetY = topPad;
    cursorX += p.widthCm + seamAllowanceCm * 2 + 9;
    maxHeight = Math.max(maxHeight, p.heightCm + seamAllowanceCm * 2);
    totalAreaCm2 += polygonAreaCm2(p.cutOutline) * 2;
  }

  const totalPatternAreaM2 = Number((totalAreaCm2 / 10000).toFixed(2));
  return {
    sku: garment.sku,
    garmentName: garment.name,
    house: garment.house,
    size,
    lengthVariant,
    postureMode,
    seamAllowanceCm,
    fabricComposition: garment.fabric.composition,
    sheetWidthCm: Number((cursorX + 4).toFixed(1)),
    sheetHeightCm: Number((maxHeight + topPad + pad + 6).toFixed(1)),
    totalPatternAreaM2,
    estimatedBoltMetersAt150Cm: Number((totalPatternAreaM2 / (1.5 * 0.82)).toFixed(2)),
    pieces,
  };
}
