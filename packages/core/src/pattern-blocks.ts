import { applyLengthVariant, computeEffectiveBodyDimensions } from './fit-mechanics.js';
import {
  offsetClosedPolyline,
  polygonAreaCm2,
  polylineLengthCm,
  sampleCubicBezier,
  type PatternBlueprint,
  type PatternDart,
  type PatternPiece,
  type Point2D,
} from './pattern-geometry.js';
import { buildCollarPiece, buildSleevePiece, buildTrouserPanel, makeNotch } from './pattern-pieces-aux.js';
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
  PatternNotch,
  PatternPiece,
  Point2D,
} from './pattern-geometry.js';
export {
  offsetClosedPolyline,
  polygonAreaCm2,
  polylineLengthCm,
  sampleCubicBezier,
} from './pattern-geometry.js';

function buildBodicePiece(params: {
  id: string;
  title: string;
  isFront: boolean;
  isTailoredLapel: boolean;
  halfShoulder: number;
  quarterChest: number;
  quarterWaist: number;
  quarterHip: number;
  armscyeDepthCm: number;
  lengthCm: number;
  seamAllowanceCm: number;
  grainAngleDeg: number;
  seatedBackHemReductionCm: number;
  seatedMode: boolean;
}): { piece: PatternPiece; armholeArcCm: number } {
  const {
    id,
    title,
    isFront,
    isTailoredLapel,
    halfShoulder,
    quarterChest,
    quarterWaist,
    quarterHip,
    armscyeDepthCm,
    lengthCm,
    seamAllowanceCm,
    grainAngleDeg,
    seatedBackHemReductionCm,
    seatedMode,
  } = params;

  const cfX = isFront && isTailoredLapel ? 2.0 : 0.0;
  const neckW = Number((halfShoulder * 0.36).toFixed(2));
  const neckDrop = isFront ? 8.0 : 2.5;
  const shoulderDrop = 2.8;
  const armscyeY = Number(armscyeDepthCm.toFixed(2));
  const waistY = Number((lengthCm * 0.57).toFixed(2));
  // Seated wheelchair biomechanics: shorten back hem (-4 to -6 cm) so wearer never sits on bunched wool
  const hemY = Number(
    (
      seatedMode
        ? isFront
          ? Math.max(46, lengthCm - 3.5)
          : Math.max(45, lengthCm - seatedBackHemReductionCm)
        : lengthCm
    ).toFixed(2),
  );

  const pNeckSh: Point2D = { x: cfX + neckW, y: 0 };
  const pShoulderTip: Point2D = { x: cfX + halfShoulder, y: shoulderDrop };
  const pUnderarm: Point2D = { x: cfX + quarterChest, y: armscyeY };
  const pWaistSide: Point2D = { x: cfX + quarterWaist + 2.2, y: waistY };
  const pHemSide: Point2D = { x: cfX + quarterHip, y: hemY };
  const pHemEdge: Point2D = { x: 0, y: hemY };

  const armholeCurve = sampleCubicBezier(
    pShoulderTip,
    { x: cfX + halfShoulder - (isFront ? 1.8 : 0.9), y: armscyeY * 0.52 },
    { x: cfX + quarterChest - (isFront ? 3.2 : 2.1), y: armscyeY },
    pUnderarm,
    14,
  );
  const armholeArcCm = polylineLengthCm([pShoulderTip, ...armholeCurve]);

  const topFrontEdge: Point2D[] =
    isFront && isTailoredLapel
      ? [
          { x: 0, y: waistY - 5.5 },
          { x: 0.4, y: neckDrop + 4.8 },
          { x: cfX + 1.8, y: neckDrop + 2.6 },
          { x: cfX + 0.3, y: neckDrop + 0.8 },
          ...sampleCubicBezier(
            { x: cfX + 0.3, y: neckDrop + 0.8 },
            { x: cfX + neckW * 0.58, y: neckDrop * 0.95 },
            { x: cfX + neckW, y: neckDrop * 0.5 },
            pNeckSh,
            8,
          ),
        ]
      : [
          { x: 0, y: neckDrop },
          ...sampleCubicBezier(
            { x: 0, y: neckDrop },
            { x: neckW * 0.58, y: neckDrop },
            { x: neckW, y: neckDrop * 0.55 },
            pNeckSh,
            8,
          ),
        ];

  const outline: Point2D[] = [
    ...topFrontEdge,
    pShoulderTip,
    ...armholeCurve,
    ...sampleCubicBezier(
      pUnderarm,
      { x: cfX + quarterChest - 0.6, y: (armscyeY + waistY) * 0.5 },
      { x: pWaistSide.x + 0.4, y: waistY - 4 },
      pWaistSide,
      8,
    ),
    ...sampleCubicBezier(
      pWaistSide,
      { x: cfX + quarterHip - 0.5, y: (waistY + hemY) * 0.45 },
      { x: cfX + quarterHip, y: hemY - 6 },
      pHemSide,
      8,
    ),
    pHemEdge,
  ];

  const dartX = Number((cfX + quarterWaist * 0.46).toFixed(2));
  const dartApex: Point2D = { x: dartX, y: Number((armscyeY + 4.5).toFixed(2)) };
  const darts: PatternDart[] = [
    {
      label: isFront ? 'FRONT WAIST DART (2.2 cm)' : 'BACK CONTOUR DART (2.0 cm)',
      leftLeg: { x: dartX - 1.1, y: waistY },
      apex: dartApex,
      rightLeg: { x: dartX + 1.1, y: waistY },
    },
  ];

  const internalLines: Array<[Point2D, Point2D]> = [];
  const drillPoints: Point2D[] = [dartApex];
  if (isFront && isTailoredLapel) {
    internalLines.push(
      [
        { x: cfX, y: neckDrop + 1 },
        { x: cfX, y: hemY },
      ],
      [
        { x: cfX + neckW - 1.5, y: 0.8 },
        { x: cfX, y: waistY - 5.5 },
      ],
      [
        { x: cfX + quarterWaist * 0.28, y: waistY + 8.5 },
        { x: cfX + quarterWaist * 0.78, y: waistY + 8.5 },
      ],
    );
    drillPoints.push({ x: cfX, y: waistY - 5.5 }, { x: cfX, y: waistY + 2.5 });
  }

  const maxW = Number((cfX + Math.max(quarterChest, quarterHip, halfShoulder)).toFixed(1));
  const grainX = Number((cfX + (maxW - cfX) * 0.34).toFixed(1));
  const armNotchPt = armholeCurve[Math.floor(armholeCurve.length * 0.58)];

  const piece: PatternPiece = {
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
    internalLines,
    drillPoints,
    notches: [
      makeNotch(armNotchPt.x, armNotchPt.y, -0.7, 0.0, isFront ? 'FRONT_ARMSCYE' : 'BACK_ARMSCYE'),
      makeNotch(pWaistSide.x, pWaistSide.y, -0.7, 0.0, 'WAIST_BALANCE'),
      makeNotch(pNeckSh.x, pNeckSh.y, 0.0, 0.7, 'NECK_SHOULDER'),
    ],
    callouts: [
      { label: `CH/4 ${quarterChest.toFixed(1)}cm`, x: cfX + quarterChest * 0.44, y: armscyeY + 2.5 },
      { label: `WA/4 ${quarterWaist.toFixed(1)}cm`, x: cfX + quarterWaist * 0.44, y: waistY - 1.5 },
      { label: `LEN ${hemY.toFixed(1)}cm`, x: cfX + 1.5, y: hemY - 3.0 },
    ],
    offsetX: 0,
    offsetY: 0,
  };

  return { piece, armholeArcCm };
}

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
  const isTailoredLapel =
    garment.croquisType === 'blazer' || garment.croquisType === 'coat' || garment.croquisType === 'trench';

  const pieces: PatternPiece[] = [];
  let armholeArcCm: number | null = null;
  let sleeveCapArcCm: number | null = null;
  let sleeveCapEaseCm: number | null = null;

  if (garment.category === 'trouser') {
    const qWaist = Math.max(gDims.waistCm, effBody.waistCm + 2) / 4;
    const qHip = Math.max(gDims.hipCm, effBody.hipCm + 6) / 4;
    const baseRiseCm = Number((23.5 + (gDims.hipCm - 88) * 0.14).toFixed(1));
    pieces.push(
      buildTrouserPanel({
        id: 'front-trouser',
        title: 'FRONT TROUSER PANEL',
        isFront: true,
        quarterWaist: qWaist,
        quarterHip: qHip,
        baseRiseCm,
        trouserBackRiseGainCm: effBody.trouserBackRiseGainCm,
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
        baseRiseCm,
        trouserBackRiseGainCm: effBody.trouserBackRiseGainCm,
        outseamCm: gDims.lengthCm + (seatedMode ? effBody.trouserBackRiseGainCm : 1.0),
        seamAllowanceCm,
        seatedMode,
      }),
    );
  } else {
    const halfShoulder = Math.max(gDims.shoulderCm, effBody.shoulderCm) / 2;
    const qChest = gDims.chestCm / 4;
    const qWaist = gDims.waistCm / 4;
    const qHip = gDims.hipCm / 4;
    const armscyeDepthCm = Math.max(17.5, Math.min(26.5, 17.4 + (gDims.chestCm - 80) * 0.14));

    const front = buildBodicePiece({
      id: 'front-bodice',
      title: isTailoredLapel ? 'FRONT BODICE + LAPEL' : 'FRONT BODICE',
      isFront: true,
      isTailoredLapel,
      halfShoulder,
      quarterChest: qChest + 0.8,
      quarterWaist: qWaist + 0.6,
      quarterHip: qHip + 0.8,
      armscyeDepthCm,
      lengthCm: gDims.lengthCm,
      seamAllowanceCm,
      grainAngleDeg,
      seatedBackHemReductionCm: effBody.seatedBackHemReductionCm,
      seatedMode,
    });
    const back = buildBodicePiece({
      id: 'back-bodice',
      title: 'BACK BODICE',
      isFront: false,
      isTailoredLapel: false,
      halfShoulder,
      quarterChest: qChest - 0.8,
      quarterWaist: qWaist - 0.6,
      quarterHip: qHip - 0.8,
      armscyeDepthCm,
      lengthCm: gDims.lengthCm,
      seamAllowanceCm,
      grainAngleDeg,
      seatedBackHemReductionCm: effBody.seatedBackHemReductionCm,
      seatedMode,
    });

    pieces.push(front.piece, back.piece);
    armholeArcCm = Number((front.armholeArcCm + back.armholeArcCm).toFixed(2));

    if (gDims.sleeveCm > 0 && garment.croquisType !== 'dress') {
      // Proportional tailored bicep derived from armhole arc (Aldrich/Müller block ratio ~0.78× armhole)
      // guarantees realistic 2.5–4.5 cm sleeve cap ease across ALL graded sizes XXS–4XL
      const bicepWidthCm = Number(Math.max(28.5, armholeArcCm * 0.78).toFixed(1));
      const sl = buildSleevePiece(gDims.sleeveCm, bicepWidthCm, armholeArcCm, seamAllowanceCm);
      sleeveCapArcCm = sl.sleeveCapArcCm;
      sleeveCapEaseCm = Number((sleeveCapArcCm - armholeArcCm).toFixed(2));
      pieces.push(sl.piece);
    }

    if (isTailoredLapel) {
      pieces.push(buildCollarPiece(halfShoulder * 0.92, seamAllowanceCm));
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
    armholeArcCm,
    sleeveCapArcCm,
    sleeveCapEaseCm,
    pieces,
  };
}
