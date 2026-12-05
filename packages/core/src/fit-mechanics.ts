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
  adaptiveAdjustments: string[];
} {
  const posture = postureOverride ?? profile.postureMode;
  const asym = Math.max(0, profile.asymmetryOffsetCm);
  const adaptiveAdjustments: string[] = [];

  let shoulderCm = profile.shoulderWidthCm + asym * 0.65;
  const chestCm = profile.chestCm + asym * 0.4;
  let waistCm = profile.waistCm;
  let hipCm = profile.hipCm + asym * 0.5;
  const sleeveTargetCm = profile.armLengthCm;
  let lengthTargetCm = profile.heightCm * 0.425;

  if (asym >= 0.8) {
    adaptiveAdjustments.push(
      `Asymmetry compensation (+${asym.toFixed(1)} cm) applied across shoulder/hip balance envelope.`,
    );
  }

  if (posture === 'seated') {
    shoulderCm += 1.2;
    waistCm += 2.4;
    hipCm += 5.2;
    lengthTargetCm -= 4.5;
    adaptiveAdjustments.push(
      'Seated Kinematics Active: +5.2 cm hip spread, +2.4 cm abdominal ease, +1.2 cm forward-reach shoulder yoke, and -4.5 cm lap-clearance hem.',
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
    } else if (easeDeltaCm > adjustedMax + 3.0) {
      status = 'oversized_excess';
      biomechanicalNote = `Generous surplus volume (+${easeDeltaCm.toFixed(1)} cm ease); fabric drape coefficient ${garment.fabric.drapeCoefficient.toFixed(2)}.`;
    } else {
      status = 'optimal_drape';
      biomechanicalNote = `Target ${garment.silhouette} ease achieved (+${easeDeltaCm.toFixed(1)} cm clearance, 0% seam strain).`;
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

export function computeCrossBrandMatrix(
  garment: GarmentSpec,
  recommendedSize: SizeCode,
): CrossBrandEquivalent[] {
  const idx = SIZE_ORDER.indexOf(recommendedSize);
  const clampSize = (offset: number): SizeCode =>
    SIZE_ORDER[Math.max(0, Math.min(SIZE_ORDER.length - 1, idx + offset))];

  const euMap: Record<SizeCode, string> = {
    XXS: 'EU 32 / IT 38',
    XS: 'EU 34 / IT 40',
    S: 'EU 36 / IT 42',
    M: 'EU 38 / IT 44',
    L: 'EU 40 / IT 46',
    XL: 'EU 42 / IT 48',
    XXL: 'EU 44 / IT 50',
    '3XL': 'EU 46 / IT 52',
    '4XL': 'EU 48 / IT 54',
  };

  return [
    {
      brand: 'COS',
      size: clampSize(garment.silhouette === 'oversized' ? -1 : 0),
      shoulderDeltaCm: 0.6,
      chestDeltaCm: 1.8,
      note: 'COS runs +1.8 cm fuller in chest grading.',
    },
    {
      brand: 'Zara Studio',
      size: clampSize(1),
      shoulderDeltaCm: -1.1,
      chestDeltaCm: -3.2,
      note: 'Zara cuts narrower through shoulder yoke & armhole.',
    },
    {
      brand: 'Uniqlo U',
      size: recommendedSize,
      shoulderDeltaCm: 0.4,
      chestDeltaCm: 1.2,
      note: 'Closest block match in relaxed architectural ease.',
    },
    {
      brand: 'Maison Margiela',
      size: euMap[recommendedSize],
      shoulderDeltaCm: 1.4,
      chestDeltaCm: 2.5,
      note: 'Italian tailoring block with dropped shoulder architecture.',
    },
    {
      brand: 'Totême',
      size: clampSize(garment.silhouette === 'tailored' ? 0 : -1),
      shoulderDeltaCm: 1.0,
      chestDeltaCm: 2.2,
      note: 'Scandinavian elongated sleeve & generous torso ease.',
    },
  ];
}
