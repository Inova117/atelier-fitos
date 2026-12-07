import type {
  AnatomicalZone,
  AnthropometricProfile,
  CrossBrandEquivalent,
  FitPreference,
  GarmentSpec,
  LengthVariant,
  PostureMode,
  SilhouetteBlock,
  SizeCode,
  SizeMeasurements,
  ZoneFitAnalysis,
  ZoneStatus,
} from './types.js';

export const SIZE_ORDER: SizeCode[] = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];

export const TARGET_EASE_BANDS: Record<
  SilhouetteBlock,
  Record<'shoulder' | 'chest' | 'waist' | 'hip', [number, number]>
> = {
  'second-skin': {
    shoulder: [-0.8, 1.0],
    chest: [-5.0, 2.5],
    waist: [-4.5, 2.5],
    hip: [-5.0, 2.5],
  },
  tailored: {
    shoulder: [0.4, 2.2],
    chest: [4.0, 9.5],
    waist: [2.5, 8.5],
    hip: [3.5, 9.0],
  },
  structured: {
    shoulder: [1.0, 3.4],
    chest: [6.5, 13.5],
    waist: [5.0, 14.0],
    hip: [5.0, 12.5],
  },
  relaxed: {
    shoulder: [2.0, 6.0],
    chest: [10.0, 19.0],
    waist: [8.0, 20.0],
    hip: [7.5, 17.5],
  },
  oversized: {
    shoulder: [4.0, 10.5],
    chest: [15.0, 28.0],
    waist: [14.0, 28.0],
    hip: [11.0, 24.0],
  },
};

export const TROUSER_WAIST_EASE_BANDS: Record<SilhouetteBlock, [number, number]> = {
  'second-skin': [-2.0, 2.0],
  tailored: [1.5, 4.0],
  structured: [2.0, 5.0],
  relaxed: [2.0, 6.5],
  oversized: [2.5, 8.0],
};

export const FIT_PREF_OFFSET_CM: Record<FitPreference, number> = {
  tailored: -1.8,
  balanced: 0,
  relaxed: 2.2,
};

const LENGTH_VARIANT_DELTA: Record<LengthVariant, { sleeve: number; length: number }> = {
  petite: { sleeve: -3.2, length: -5.5 },
  regular: { sleeve: 0, length: 0 },
  tall: { sleeve: 3.4, length: 5.5 },
};

export function recommendLengthVariant(profile: AnthropometricProfile): LengthVariant {
  if (profile.heightCm <= 162 || profile.inseamCm <= 73) return 'petite';
  if (profile.heightCm >= 180 || profile.inseamCm >= 84) return 'tall';
  return 'regular';
}

export function applyLengthVariant(base: SizeMeasurements, variant: LengthVariant): SizeMeasurements {
  const delta = LENGTH_VARIANT_DELTA[variant];
  return {
    ...base,
    sleeveCm: Number((base.sleeveCm + delta.sleeve).toFixed(1)),
    lengthCm: Number((base.lengthCm + delta.length).toFixed(1)),
  };
}

export function computeEffectiveBodyDimensions(
  profile: AnthropometricProfile,
  postureOverride?: PostureMode,
): {
  posture: PostureMode;
  shoulderCm: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  sleeveTargetCm: number;
  lengthTargetCm: number;
  seatedBackHemReductionCm: number;
  trouserBackRiseGainCm: number;
  adaptiveAdjustments: string[];
} {
  const posture = postureOverride ?? profile.postureMode;
  const asym = Math.max(0, profile.asymmetryOffsetCm);
  const adaptiveAdjustments: string[] = [];

  const torsoLenCm = profile.heightCm * 0.295;
  const thighLenCm = profile.inseamCm * 0.53;

  let shoulderCm = profile.shoulderWidthCm + asym * 0.65;
  const chestCm = profile.chestCm + asym * 0.4;
  let waistCm = profile.waistCm;
  let hipCm = profile.hipCm + asym * 0.5;
  let sleeveTargetCm = profile.armLengthCm;
  let lengthTargetCm = profile.heightCm * 0.425;
  let seatedBackHemReductionCm = 0;
  let trouserBackRiseGainCm = 0;

  if (asym >= 0.8) {
    adaptiveAdjustments.push(
      `Asymmetry compensation (+${asym.toFixed(1)} cm) applied across shoulder/hip balance envelope.`,
    );
  }

  if (posture === 'seated') {
    // Body-proportional wheelchair/seated biomechanics (90° hip flexion + scapular protraction)
    const hipSpreadCm = Number((profile.hipCm * 0.048 + thighLenCm * 0.015).toFixed(1));
    const waistExpansionCm = Number((profile.waistCm * 0.032).toFixed(1));
    const forwardReachCm = Number((profile.shoulderWidthCm * 0.031).toFixed(1));
    const pushRimClearanceCm = Number((profile.armLengthCm * 0.025).toFixed(1));
    // Wheelchair outerwear MUST shorten back hem (-4.0 to -6.0 cm) so wearer does not sit on bunched fabric
    seatedBackHemReductionCm = Number(Math.max(4.0, Math.min(6.0, torsoLenCm * 0.098)).toFixed(1));
    // Seated trousers require +4.0 to +4.8 cm higher posterior rise for 90° hip flexion
    trouserBackRiseGainCm = Number((3.8 + thighLenCm * 0.014).toFixed(1));

    shoulderCm += forwardReachCm;
    waistCm += waistExpansionCm;
    hipCm += hipSpreadCm;
    sleeveTargetCm -= pushRimClearanceCm;
    lengthTargetCm -= seatedBackHemReductionCm;
    adaptiveAdjustments.push(
      `Seated Biomechanics (proportional): +${hipSpreadCm} cm hip spread, +${waistExpansionCm} cm seated waist ease, +${forwardReachCm} cm push-rim reach, -${seatedBackHemReductionCm} cm shortened back hem (prevents seat bunching), -${pushRimClearanceCm} cm wrist clearance, +${trouserBackRiseGainCm} cm trouser back rise.`,
    );
  }

  return {
    posture,
    shoulderCm: Number(shoulderCm.toFixed(1)),
    chestCm: Number(chestCm.toFixed(1)),
    waistCm: Number(waistCm.toFixed(1)),
    hipCm: Number(hipCm.toFixed(1)),
    sleeveTargetCm: Number(sleeveTargetCm.toFixed(1)),
    lengthTargetCm: Number(lengthTargetCm.toFixed(1)),
    seatedBackHemReductionCm,
    trouserBackRiseGainCm,
    adaptiveAdjustments,
  };
}

export function evaluateZone(
  zone: AnatomicalZone,
  bodyEffectiveCm: number,
  garmentCm: number,
  targetRange: [number, number],
  garment: GarmentSpec,
  prefOffsetCm: number,
): ZoneFitAnalysis {
  const easeDeltaCm = Number((garmentCm - bodyEffectiveCm).toFixed(1));
  const adjustedMin = Number((targetRange[0] + prefOffsetCm).toFixed(1));
  const adjustedMax = Number((targetRange[1] + prefOffsetCm).toFixed(1));

  const isVertical = zone === 'sleeve' || zone === 'length';
  const maxStretchPct = isVertical ? garment.fabric.warpStretchPct : garment.fabric.weftStretchPct;
  const usableElasticPct = Math.max(0.5, maxStretchPct * garment.fabric.recoveryRate);

  const hoopStrainPct =
    easeDeltaCm < 0 ? Number(((Math.abs(easeDeltaCm) / Math.max(1, garmentCm)) * 100).toFixed(2)) : 0;
  const strainUtilization =
    hoopStrainPct > 0 ? Number((hoopStrainPct / usableElasticPct).toFixed(2)) : 0;

  let status: ZoneStatus = 'optimal_drape';
  let biomechanicalNote = '';

  if (isVertical) {
    if (easeDeltaCm < adjustedMin - 2.5) {
      status = 'critical_tension';
      biomechanicalNote = `${Math.abs(easeDeltaCm).toFixed(1)} cm short of ergonomic reach — consider Tall length block.`;
    } else if (easeDeltaCm < adjustedMin) {
      status = 'snug_stretch';
      biomechanicalNote = `Cropped by ${Math.abs(easeDeltaCm - adjustedMin).toFixed(1)} cm relative to ideal proportion.`;
    } else if (easeDeltaCm > adjustedMax + 3.5) {
      status = 'oversized_excess';
      biomechanicalNote = `+${(easeDeltaCm - adjustedMax).toFixed(1)} cm excess length — may pool or require hemming.`;
    } else {
      status = 'optimal_drape';
      biomechanicalNote = `Balanced vertical drape (${easeDeltaCm >= 0 ? '+' : ''}${easeDeltaCm.toFixed(1)} cm vs reference).`;
    }
  } else {
    const nonStretchRigid = maxStretchPct <= 2.5;
    const shoulderCriticalThreshold = maxStretchPct >= 15 ? -3.8 : -1.0;
    if (
      (easeDeltaCm < 0 && nonStretchRigid) ||
      strainUtilization > 0.85 ||
      (zone === 'shoulder' && easeDeltaCm < shoulderCriticalThreshold)
    ) {
      status = 'critical_tension';
      if (zone === 'shoulder') {
        biomechanicalNote = `Seam restriction (${easeDeltaCm.toFixed(1)} cm). Armhole lift & deltoid pulling predicted.`;
      } else if (zone === 'chest') {
        biomechanicalNote = `High tensile load (${hoopStrainPct}% hoop strain on ${maxStretchPct}% weft stretch) — placket gape risk.`;
      } else {
        biomechanicalNote = `Exceeds recoverable weft stretch (${hoopStrainPct}% strain, U=${strainUtilization}). Size up.`;
      }
    } else if (easeDeltaCm < adjustedMin) {
      status = 'snug_stretch';
      biomechanicalNote =
        hoopStrainPct > 0
          ? `Active elastic hold (${hoopStrainPct}% strain within ${maxStretchPct}% weft capacity).`
          : `Closer than ${garment.silhouette} block target (+${easeDeltaCm.toFixed(1)} cm ease).`;
    } else if (
      (garment.category === 'trouser' && zone === 'waist' && easeDeltaCm > 8.0) ||
      easeDeltaCm > adjustedMax + 3.0
    ) {
      status = 'oversized_excess';
      biomechanicalNote =
        garment.category === 'trouser' && zone === 'waist'
          ? `Relaxed / loose waistband (+${easeDeltaCm.toFixed(1)} cm ease > 8 cm cap) — belt, side-adjusters, or sizing down advised.`
          : `Generous surplus volume (+${easeDeltaCm.toFixed(1)} cm ease); fabric drape coefficient ${garment.fabric.drapeCoefficient.toFixed(2)}.`;
    } else {
      status = 'optimal_drape';
      biomechanicalNote =
        hoopStrainPct > 0.1
          ? `Target ${garment.silhouette} ease achieved (+${easeDeltaCm.toFixed(1)} cm clearance, ${hoopStrainPct}% elastic tension).`
          : `Target ${garment.silhouette} ease achieved (+${easeDeltaCm.toFixed(1)} cm clearance, 0% seam strain).`;
    }
  }

  return {
    zone,
    bodyEffectiveCm,
    garmentCm,
    easeDeltaCm,
    targetEaseRangeCm: [adjustedMin, adjustedMax],
    hoopStrainPct,
    strainUtilization,
    status,
    biomechanicalNote,
  };
}

export function scoreZones(zones: ZoneFitAnalysis[], category: GarmentSpec['category']): number {
  const weights: Record<AnatomicalZone, number> =
    category === 'trouser'
      ? { shoulder: 0.0, chest: 0.0, waist: 0.42, hip: 0.4, sleeve: 0.0, length: 0.18 }
      : category === 'dress'
        ? { shoulder: 0.16, chest: 0.26, waist: 0.22, hip: 0.24, sleeve: 0.04, length: 0.08 }
        : { shoulder: 0.26, chest: 0.3, waist: 0.16, hip: 0.14, sleeve: 0.08, length: 0.06 };

  let totalWeight = 0;
  let weightedScore = 0;

  for (const z of zones) {
    const w = weights[z.zone];
    if (w <= 0) continue;
    totalWeight += w;

    const [minE, maxE] = z.targetEaseRangeCm;
    const midE = (minE + maxE) / 2;
    const halfSpan = Math.max(1.5, (maxE - minE) / 2);

    let zScore = 100;
    if (z.status === 'critical_tension') {
      const severity = Math.min(62, Math.abs(z.easeDeltaCm - minE) * 7.5 + z.strainUtilization * 18);
      zScore = Math.max(18, 68 - severity);
    } else if (z.status === 'snug_stretch') {
      zScore = Math.max(58, 88 - Math.abs(z.easeDeltaCm - minE) * 4.2);
    } else if (z.status === 'oversized_excess') {
      zScore = Math.max(52, 86 - Math.abs(z.easeDeltaCm - maxE) * 2.8);
    } else {
      zScore = Math.max(88, 100 - (Math.abs(z.easeDeltaCm - midE) / halfSpan) * 8);
    }
    weightedScore += w * zScore;
  }

  return Math.round(totalWeight > 0 ? weightedScore / totalWeight : 75);
}

export function evaluateSensoryScore(garment: GarmentSpec, profile: AnthropometricProfile): number {
  const { sensorySoftness, breathabilityIndex, flatlockSeams, magneticOrAdaptiveClosure } = garment.fabric;
  let score =
    sensorySoftness * 0.55 +
    breathabilityIndex * 0.3 +
    (flatlockSeams ? 10 : 0) +
    (magneticOrAdaptiveClosure ? 5 : 0);

  if (profile.sensorySensitivity === 'high') {
    if (sensorySoftness < 72) score -= 18;
    if (!flatlockSeams) score -= 8;
  }
  if (profile.postureMode === 'seated' && magneticOrAdaptiveClosure) {
    score += 6;
  }
  return Math.max(30, Math.min(100, Math.round(score)));
}

/**
 * Unified ASTM D5585 / ASTM D6240 / ISO 8559 Reference Body-Chart Table (cm).
 * Used consistently across both the cross-standard equivalence table and external ANSUR-II validation
 * (zero duplicate charts; Size M = 94 cm chest / 78 cm waist / 100 cm hip; EU 38 = UK 10).
 */
export const UNIFIED_ASTM_BODY_CHART: Record<
  SizeCode,
  { eu: string; us: string; uk: string; it: string; jp: string; chestCm: number; waistCm: number; hipCm: number }
> = {
  XXS: { eu: 'EU 32', us: 'US 0', uk: 'UK 4', it: 'IT 36', jp: 'JP 5', chestCm: 78, waistCm: 62, hipCm: 86 },
  XS: { eu: 'EU 34', us: 'US 2', uk: 'UK 6', it: 'IT 38', jp: 'JP 7', chestCm: 83, waistCm: 67, hipCm: 90 },
  S: { eu: 'EU 36', us: 'US 4–6', uk: 'UK 8', it: 'IT 40', jp: 'JP 9', chestCm: 88, waistCm: 72, hipCm: 95 },
  M: { eu: 'EU 38', us: 'US 8', uk: 'UK 10', it: 'IT 42', jp: 'JP 11', chestCm: 94, waistCm: 78, hipCm: 100 },
  L: { eu: 'EU 40', us: 'US 10–12', uk: 'UK 12', it: 'IT 44', jp: 'JP 13', chestCm: 100, waistCm: 84, hipCm: 106 },
  XL: { eu: 'EU 42', us: 'US 14', uk: 'UK 14', it: 'IT 46', jp: 'JP 15', chestCm: 107, waistCm: 91, hipCm: 113 },
  XXL: { eu: 'EU 44', us: 'US 16W', uk: 'UK 16', it: 'IT 48', jp: 'JP 17', chestCm: 115, waistCm: 99, hipCm: 120 },
  '3XL': { eu: 'EU 46', us: 'US 18W', uk: 'UK 18', it: 'IT 50', jp: 'JP 19', chestCm: 123, waistCm: 107, hipCm: 128 },
  '4XL': { eu: 'EU 48', us: 'US 20W', uk: 'UK 20', it: 'IT 52', jp: 'JP 21', chestCm: 131, waistCm: 115, hipCm: 136 },
};

/**
 * Independent external ASTM D5585 / ASTM D6240 body-chart size classifier
 * computed strictly from raw anthropometric body measurements (zero coupling to ATELIER ease engine).
 */
export function classifyIsoBodyChartSize(
  profile: Pick<AnthropometricProfile, 'chestCm' | 'waistCm' | 'hipCm'>,
  category: GarmentSpec['category'],
): SizeCode {
  let bestSize: SizeCode = 'M';
  let bestDist = Number.POSITIVE_INFINITY;

  for (const sz of SIZE_ORDER) {
    const ref = UNIFIED_ASTM_BODY_CHART[sz];
    const dist =
      category === 'trouser'
        ? Math.abs(profile.waistCm - ref.waistCm) * 0.55 + Math.abs(profile.hipCm - ref.hipCm) * 0.45
        : category === 'dress'
          ? Math.abs(profile.chestCm - ref.chestCm) * 0.4 +
            Math.abs(profile.waistCm - ref.waistCm) * 0.25 +
            Math.abs(profile.hipCm - ref.hipCm) * 0.35
          : Math.abs(profile.chestCm - ref.chestCm) * 0.72 + Math.abs(profile.waistCm - ref.waistCm) * 0.28;
    if (dist < bestDist) {
      bestDist = dist;
      bestSize = sz;
    }
  }
  return bestSize;
}

export function computeCrossBrandMatrix(
  garment: GarmentSpec,
  recommendedSize: SizeCode,
): CrossBrandEquivalent[] {
  const ref = UNIFIED_ASTM_BODY_CHART[recommendedSize];
  const easeVsStd = Number((garment.grading[recommendedSize].chestCm - ref.chestCm).toFixed(1));

  return [
    { brand: 'EN 13402 (EU)', size: ref.eu, shoulderDeltaCm: 0, chestDeltaCm: easeVsStd, note: `Unified ASTM D5585 / D6240 ref chest ${ref.chestCm} cm (EU equiv).` },
    { brand: 'ASTM D5585 (US)', size: ref.us, shoulderDeltaCm: 0, chestDeltaCm: easeVsStd, note: `ASTM D5585 / D6240 body interval (chest ${ref.chestCm} / waist ${ref.waistCm} cm).` },
    { brand: 'BS EN 13402 (UK)', size: ref.uk, shoulderDeltaCm: 0, chestDeltaCm: easeVsStd, note: 'UK BSI equivalent (EU 38 = UK 10).' },
    { brand: 'UNI (IT)', size: ref.it, shoulderDeltaCm: 0, chestDeltaCm: easeVsStd, note: 'Italian UNI tailoring size designation.' },
    { brand: 'JIS L 4005 (JP)', size: ref.jp, shoulderDeltaCm: 0, chestDeltaCm: easeVsStd, note: 'Japanese JIS L 4005 reference. Import any house CSV via Tech-Pack Importer.' },
  ];
}
