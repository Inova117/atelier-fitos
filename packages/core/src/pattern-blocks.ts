import { applyLengthVariant, computeEffectiveBodyDimensions } from './fit-mechanics.js';
import { buildBodicePiece } from './pattern-bodice.js';
import { polygonAreaCm2, type PatternBlueprint, type PatternPiece } from './pattern-geometry.js';
import {
  buildCollarPieces,
  buildFrontFacingPiece,
  buildTrouserAuxiliaryPieces,
  buildTrouserPanel,
  buildTwoPieceSleeve,
} from './pattern-pieces-aux.js';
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
  PatternSeamMetrics,
  Point2D,
} from './pattern-geometry.js';
export {
  offsetClosedPolyline,
  polygonAreaCm2,
  polylineLengthCm,
  sampleCubicBezier,
} from './pattern-geometry.js';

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
  let bicepWidthCm: number | null = null;
  let sleeveCapHeightCm: number | null = null;

  if (garment.category === 'trouser') {
    const qWaist = Math.max(gDims.waistCm, effBody.waistCm + 2) / 4;
    const qHip = Math.max(gDims.hipCm, effBody.hipCm + 6) / 4;
    const baseRiseCm = Number((23.5 + (gDims.hipCm - 88) * 0.14).toFixed(1));
    const frontTrouser = buildTrouserPanel({
      id: 'front-trouser',
      title: 'FRONT TROUSER (2 PLEATS)',
      isFront: true,
      quarterWaist: qWaist,
      quarterHip: qHip,
      baseRiseCm,
      trouserBackRiseGainCm: effBody.trouserBackRiseGainCm,
      outseamCm: gDims.lengthCm,
      seamAllowanceCm,
      seatedMode,
    });
    const backTrouser = buildTrouserPanel({
      id: 'back-trouser',
      title: 'BACK TROUSER PANEL',
      isFront: false,
      quarterWaist: qWaist,
      quarterHip: qHip,
      baseRiseCm,
      trouserBackRiseGainCm: effBody.trouserBackRiseGainCm,
      outseamCm: gDims.lengthCm,
      seamAllowanceCm,
      seatedMode,
    });
    const finishedWaistCircCm =
      2 * ((frontTrouser.seamMetrics.waistFinishedCm ?? qWaist) + (backTrouser.seamMetrics.waistFinishedCm ?? qWaist));
    pieces.push(frontTrouser, backTrouser, ...buildTrouserAuxiliaryPieces(finishedWaistCircCm, seamAllowanceCm));
  } else {
    const halfShoulder = Math.max(gDims.shoulderCm, effBody.shoulderCm) / 2;
    const qChest = gDims.chestCm / 4;
    const qWaist = gDims.waistCm / 4;
    const qHip = gDims.hipCm / 4;
    const armscyeDepthCm = Number(
      Math.max(21.2, Math.min(30.5, 24.4 + (gDims.chestCm - 104) * 0.155)).toFixed(2),
    );

    const front = buildBodicePiece({
      id: 'front-bodice',
      title: isTailoredLapel ? 'FRONT BODICE + LAPEL' : 'FRONT BODICE',
      isFront: true,
      isTailoredLapel,
      halfShoulder,
      quarterChest: qChest + 0.8,
      quarterWaist: qWaist + 0.8,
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
      quarterWaist: qWaist - 0.8,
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

    if (isTailoredLapel) {
      pieces.push(
        buildFrontFacingPiece({
          frontEdgeForFacing: front.frontEdgeForFacing,
          pNeckSh: front.pNeckSh,
          pBreak: front.pBreak,
          pRollTop: front.pRollTop,
          cfLineX: front.cfLineX,
          neckDrop: front.neckDrop,
          waistY: front.waistY,
          hemY: front.sideHemY,
          seamAllowanceCm,
        }),
      );
    }

    if (gDims.sleeveCm > 0 && garment.croquisType !== 'dress') {
      const rawBicep = 35.8 + (gDims.chestCm - 104) * 0.34;
      bicepWidthCm = Number(Math.max(30.2, rawBicep).toFixed(1));
      sleeveCapHeightCm = Number(Math.max(13.8, armscyeDepthCm * 0.642).toFixed(2));

      const sl = buildTwoPieceSleeve({
        sleeveLengthCm: gDims.sleeveCm,
        bicepWidthCm,
        capHeightCm: sleeveCapHeightCm,
        seamAllowanceCm,
      });
      sleeveCapArcCm = sl.sleeveCapArcCm;
      sleeveCapEaseCm = Number((sleeveCapArcCm - armholeArcCm).toFixed(2));
      pieces.push(sl.topSleeve, sl.underSleeve);
    }

    if (isTailoredLapel) {
      // Exact measured front + back neckline length drives both top & under collar (< 0.1 cm match!),
      // with CB notch at fold edge (x=0) and shoulder notch positioned at back.necklineArcCm!
      const measuredHalfNeckArcCm = Number((front.necklineArcCm + back.necklineArcCm).toFixed(2));
      pieces.push(...buildCollarPieces(measuredHalfNeckArcCm, back.necklineArcCm, seamAllowanceCm));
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
    cursorX += Math.max(p.widthCm, 18) + seamAllowanceCm * 2 + 11.5;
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
    bicepWidthCm,
    sleeveCapHeightCm,
    pieces,
  };
}
