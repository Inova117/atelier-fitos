import { scoreGarmentSkinHarmony } from './colorimetry.js';
import {
  FIT_PREF_OFFSET_CM,
  SIZE_ORDER,
  TARGET_EASE_BANDS,
  TROUSER_WAIST_EASE_BANDS,
  applyLengthVariant,
  computeCrossBrandMatrix,
  computeEffectiveBodyDimensions,
  evaluateSensoryScore,
  evaluateZone,
  recommendLengthVariant,
  scoreZones,
} from './fit-mechanics.js';
import type {
  AnthropometricProfile,
  FitSimulationResult,
  GarmentSpec,
  LengthVariant,
  PostureMode,
  SizeCode,
  ZoneFitAnalysis,
} from './types.js';

export {
  SIZE_ORDER,
  classifyIsoBodyChartSize,
  computeCrossBrandMatrix,
  computeEffectiveBodyDimensions,
  evaluateSensoryScore,
  recommendLengthVariant,
} from './fit-mechanics.js';

function simulateSingleSize(
  garment: GarmentSpec,
  profile: AnthropometricProfile,
  size: SizeCode,
  lengthVariant: LengthVariant,
  postureOverride?: PostureMode,
): {
  overallFitScore: number;
  zones: ZoneFitAnalysis[];
  adaptiveNotes: string[];
  posture: PostureMode;
} {
  const effective = computeEffectiveBodyDimensions(profile, postureOverride);
  const garmentDims = applyLengthVariant(garment.grading[size], lengthVariant);
  const bands = TARGET_EASE_BANDS[garment.silhouette];
  const prefOffset = FIT_PREF_OFFSET_CM[profile.fitPreference];

  const sleeveRange: [number, number] = [-1.5, 2.5];
  const lengthRef =
    garment.category === 'trouser'
      ? profile.inseamCm + 24
      : garment.category === 'dress'
        ? profile.heightCm * 0.68
        : garment.category === 'outerwear'
          ? effective.lengthTargetCm +
            (garment.croquisType === 'trench' || garment.croquisType === 'coat' ? 36 : 4)
          : effective.lengthTargetCm - 6;

  const lengthRange: [number, number] =
    effective.posture === 'seated' && garment.category !== 'trouser' ? [-6, 3] : [-4, 6];

  const allZones: ZoneFitAnalysis[] = [];

  if (garment.category !== 'trouser') {
    allZones.push(
      evaluateZone('shoulder', effective.shoulderCm, garmentDims.shoulderCm, bands.shoulder, garment, prefOffset * 0.35),
      evaluateZone('chest', effective.chestCm, garmentDims.chestCm, bands.chest, garment, prefOffset),
    );
  }

  const waistBand = garment.category === 'trouser' ? TROUSER_WAIST_EASE_BANDS[garment.silhouette] : bands.waist;
  allZones.push(
    evaluateZone('waist', effective.waistCm, garmentDims.waistCm, waistBand, garment, prefOffset),
    evaluateZone('hip', effective.hipCm, garmentDims.hipCm, bands.hip, garment, prefOffset),
  );

  if (garment.category !== 'trouser' && garmentDims.sleeveCm > 0) {
    allZones.push(
      evaluateZone('sleeve', effective.sleeveTargetCm, garmentDims.sleeveCm, sleeveRange, garment, 0),
    );
  }

  allZones.push(
    evaluateZone('length', Number(lengthRef.toFixed(1)), garmentDims.lengthCm, lengthRange, garment, 0),
  );

  const overallFitScore = scoreZones(allZones, garment.category);
  const adaptiveNotes = [...effective.adaptiveAdjustments];

  if (effective.posture === 'seated' && garment.fabric.magneticOrAdaptiveClosure) {
    adaptiveNotes.push('Adaptive closure verified: low-dexterity / one-handed dressing supported.');
  }
  if (effective.posture === 'seated' && garment.category === 'outerwear' && garmentDims.lengthCm > 85) {
    adaptiveNotes.push(
      `Longline coat (${garmentDims.lengthCm} cm) will drape past seat cushion; double-vent or Petite block recommended for wheelchair clearance.`,
    );
  }
  if (profile.sensorySensitivity === 'high') {
    adaptiveNotes.push(
      garment.fabric.sensorySoftness >= 78
        ? `Sensory-approved textile (${garment.fabric.sensorySoftness}/100 softness, ${garment.fabric.flatlockSeams ? 'flatlock' : 'clean bound'} seams).`
        : `Sensory advisory: ${garment.fabric.composition} has structured hand-feel (${garment.fabric.sensorySoftness}/100 softness). Recommend silk/modal base layer.`,
    );
  }

  return { overallFitScore, zones: allZones, adaptiveNotes, posture: effective.posture };
}

function buildSeatedSummary(
  activeSize: SizeCode,
  bestSize: SizeCode,
  lengthVariant: LengthVariant,
  zones: ZoneFitAnalysis[],
  garment: GarmentSpec,
): string {
  const sh = zones.find((z) => z.zone === 'shoulder');
  const hip = zones.find((z) => z.zone === 'hip');
  const len = zones.find((z) => z.zone === 'length');

  const shText = sh
    ? `shoulder forward-reach ease ${sh.easeDeltaCm >= 0 ? '+' : ''}${sh.easeDeltaCm} cm`
    : 'seated upper clearance';
  const hipText = hip
    ? `hip spread ease ${hip.easeDeltaCm >= 0 ? '+' : ''}${hip.easeDeltaCm} cm`
    : 'seated hip balance';
  const hemText =
    len && garment.category !== 'trouser'
      ? len.easeDeltaCm > 2
        ? `hem sits +${len.easeDeltaCm} cm long over lap (Petite block reduces bunching)`
        : `clean lap-clearance hem (${len.easeDeltaCm >= 0 ? '+' : ''}${len.easeDeltaCm} cm)`
      : 'full seated leg drape';

  const shiftHint =
    activeSize !== bestSize ? ` Recommend Size ${bestSize} for optimal seated mobility.` : '';

  return `Seated biomechanics (${activeSize} ${lengthVariant}, proportional hip spread & shortened back hem): ${shText}, ${hipText}; ${hemText}.${shiftHint}`;
}

/**
 * Full Fit Physics Simulation for a garment & user profile.
 * Scans all sizes (XXS–4XL) to find the mathematically optimal size, then evaluates the active size in detail.
 */
export function simulateGarmentFit(
  garment: GarmentSpec,
  profile: AnthropometricProfile,
  options?: {
    selectedSize?: SizeCode;
    lengthVariant?: LengthVariant;
    postureMode?: PostureMode;
  },
): FitSimulationResult {
  const recommendedLength = options?.lengthVariant ?? recommendLengthVariant(profile);
  const postureMode = options?.postureMode ?? profile.postureMode;

  let bestSize: SizeCode = 'M';
  let bestScore = -1;
  let secondBestScore = -1;

  for (const s of SIZE_ORDER) {
    const sim = simulateSingleSize(garment, profile, s, recommendedLength, postureMode);
    if (sim.overallFitScore > bestScore) {
      secondBestScore = bestScore;
      bestScore = sim.overallFitScore;
      bestSize = s;
    } else if (sim.overallFitScore > secondBestScore) {
      secondBestScore = sim.overallFitScore;
    }
  }

  const activeSize = options?.selectedSize ?? bestSize;
  const activeSim = simulateSingleSize(garment, profile, activeSize, recommendedLength, postureMode);

  const criticalZones = activeSim.zones.filter((z) => z.status === 'critical_tension');
  const excessZones = activeSim.zones.filter((z) => z.status === 'oversized_excess');

  const activeIdx = SIZE_ORDER.indexOf(activeSize);
  const bestIdx = SIZE_ORDER.indexOf(bestSize);

  let verdict: FitSimulationResult['verdict'] = 'ideal_fit';
  let summary = '';

  const maxZoneStrainPct = Math.max(0, ...activeSim.zones.map((z) => z.hoopStrainPct));

  if (postureMode === 'seated') {
    verdict =
      criticalZones.length > 0 && bestIdx > activeIdx
        ? 'size_up_recommended'
        : criticalZones.length > 0
          ? 'alteration_advised'
          : activeSize === bestSize && activeSim.overallFitScore >= 85 && excessZones.length === 0
            ? 'ideal_fit'
            : 'good_with_character';
    summary = buildSeatedSummary(activeSize, bestSize, recommendedLength, activeSim.zones, garment);
  } else if (
    activeSize === bestSize &&
    criticalZones.length === 0 &&
    excessZones.length === 0 &&
    activeSim.overallFitScore >= 86
  ) {
    verdict = 'ideal_fit';
    summary =
      maxZoneStrainPct > 0.1
        ? `Size ${activeSize} (${recommendedLength}) delivers architectural ${garment.silhouette} drape across all primary zones (${maxZoneStrainPct}% max elastic tension).`
        : `Size ${activeSize} (${recommendedLength}) delivers architectural ${garment.silhouette} drape across all primary zones with zero seam strain.`;
  } else if (
    activeSize === bestSize &&
    criticalZones.length === 0 &&
    excessZones.length > 0 &&
    activeSim.overallFitScore >= 80
  ) {
    verdict = 'ideal_fit';
    summary = `Size ${activeSize} (${recommendedLength}) is the closest fit overall, with generous surplus volume at ${excessZones.map((z) => z.zone).join(', ')} and no tight seam tension.`;
  } else if (criticalZones.length > 0 && bestIdx > activeIdx) {
    verdict = 'size_up_recommended';
    summary = `Size ${activeSize} triggers tensile strain at ${criticalZones.map((z) => z.zone).join(', ')}. Size ${bestSize} resolves seam pressure cleanly.`;
  } else if (excessZones.length >= 2 && bestIdx < activeIdx) {
    verdict = 'size_down_recommended';
    summary = `Size ${activeSize} carries excess volume at ${excessZones.map((z) => z.zone).join(', ')}. Size ${bestSize} preserves cleaner proportion.`;
  } else if (criticalZones.length > 0 && activeSize === bestSize) {
    verdict = 'alteration_advised';
    summary = `Size ${activeSize} is closest overall, but minor tailoring at ${criticalZones.map((z) => z.zone).join(', ')} will achieve bespoke fit.`;
  } else {
    verdict = 'good_with_character';
    summary = `Size ${activeSize} wears comfortably with intentional ${activeIdx > bestIdx ? 'relaxed' : 'closer'} silhouette character (optimal match: ${bestSize}).`;
  }

  const riskFlags: string[] = [];
  for (const z of activeSim.zones) {
    if (z.status === 'critical_tension') {
      riskFlags.push(`${z.zone.toUpperCase()}: ${z.biomechanicalNote}`);
    }
  }
  if (garment.fabric.shrinkageAllowancePct >= 2.0) {
    riskFlags.push(
      `FABRIC CARE: ${garment.fabric.shrinkageAllowancePct}% natural fiber shrinkage — cold wash or dry clean to preserve ease.`,
    );
  }

  const sensoryScore = evaluateSensoryScore(garment, { ...profile, postureMode });
  const colorHarmonyScore = scoreGarmentSkinHarmony(garment.colorHex, profile.skinHex);

  // Literature-backed Scenario Estimate (McKinsey/BoF & Returnly benchmarks: 18%–32% relative reduction
  // on well-matched sizes; poorly fitting sizes receive 0% reduction and an elevated return-risk warning).
  const baselineReturnRiskPct = garment.category === 'trouser' || garment.category === 'dress' ? 36 : 32;
  const maxAchievableRelDrop = 0.32;
  const isPoorFit =
    activeSim.overallFitScore < 65 ||
    criticalZones.length >= 2 ||
    (criticalZones.length >= 1 && activeSim.overallFitScore < 75) ||
    excessZones.length >= 3;

  let predictedReturnRiskPct: number;
  if (isPoorFit) {
    const poorFitPenalty = Math.min(26, criticalZones.length * 9 + excessZones.length * 3 + Math.max(0, 68 - activeSim.overallFitScore) * 0.4);
    predictedReturnRiskPct = Number(Math.min(64, baselineReturnRiskPct + poorFitPenalty).toFixed(1));
  } else {
    const fitQualityFrac = Math.max(0, Math.min(1, (activeSim.overallFitScore - 65) / 35));
    const tensionDrag = Math.min(0.2, criticalZones.length * 0.14 + excessZones.length * 0.03);
    const relReduction = Math.max(
      0,
      Math.min(maxAchievableRelDrop, fitQualityFrac * 0.29 + profile.calibrationConfidence * 0.04 - tensionDrag),
    );
    predictedReturnRiskPct = Number(
      Math.max(baselineReturnRiskPct * (1 - maxAchievableRelDrop), baselineReturnRiskPct * (1 - relReduction)).toFixed(1),
    );
  }
  const returnReductionPct = Number(
    Math.max(0, ((baselineReturnRiskPct - predictedReturnRiskPct) / baselineReturnRiskPct) * 100).toFixed(1),
  );

  // Honest Measurement Provenance Score derived from input source + calibration + size-margin clarity
  const sourceBase =
    profile.source === 'manual-tape' ? 82 : profile.source === 'hybrid' ? 75 : 62;
  const sourceScale =
    profile.source === 'manual-tape' ? 13 : profile.source === 'hybrid' ? 14 : 20;
  const scoreMargin = Math.max(0, bestScore - Math.max(0, secondBestScore));
  const marginPenalty = scoreMargin < 3 ? 5 : 0;
  const tensionPenalty = criticalZones.length > 0 ? 6 : 0;
  const confidenceScore = Math.max(
    45,
    Math.min(96, Math.round(sourceBase + profile.calibrationConfidence * sourceScale - marginPenalty - tensionPenalty)),
  );
  const measurementProvenanceLabel =
    profile.source === 'manual-tape'
      ? 'DIRECT TAPE / ANSUR'
      : profile.source === 'hybrid'
        ? 'HYBRID CV + TAPE'
        : 'LOCAL CV ESTIMATE';

  return {
    sku: garment.sku,
    size: activeSize,
    lengthVariant: recommendedLength,
    postureMode,
    overallFitScore: activeSim.overallFitScore,
    confidenceScore,
    measurementProvenanceLabel,
    recommendedSize: bestSize,
    recommendedLength,
    verdict,
    summary,
    zones: activeSim.zones,
    riskFlags,
    adaptiveNotes: activeSim.adaptiveNotes,
    sensoryScore,
    colorHarmonyScore,
    predictedReturnRiskPct,
    baselineReturnRiskPct,
    returnReductionPct,
    crossBrandMatrix: computeCrossBrandMatrix(garment, bestSize),
  };
}
