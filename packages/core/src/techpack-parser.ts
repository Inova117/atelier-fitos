import { SIZE_ORDER } from './fit-mechanics.js';
import { parseRawSizeRows, type PartialMeasure } from './techpack-rows.js';
import type {
  FabricConstruction,
  GarmentCategory,
  GarmentSpec,
  SeasonTag,
  SilhouetteBlock,
  SizeCode,
  SizeMeasurements,
} from './types.js';

export interface TechPackMetadataInput {
  sku?: string;
  name: string;
  house: string;
  category: GarmentCategory;
  silhouette: SilhouetteBlock;
  priceEur: number;
  colorName: string;
  colorHex: string;
  composition: string;
  construction: FabricConstruction;
  gsm: number;
  weftStretchPct: number;
  warpStretchPct?: number;
  sensorySoftness?: number;
  flatlockSeams?: boolean;
  magneticOrAdaptiveClosure?: boolean;
  formality?: 1 | 2 | 3 | 4 | 5;
  seasons?: SeasonTag[];
  garmentImageUrl?: string;
  editorialNote?: string;
  unit?: 'auto' | 'cm' | 'in';
}

export interface TechPackParseResult {
  garment: GarmentSpec;
  formatDetected: 'json' | 'markdown' | 'csv';
  unitDetected: 'cm' | 'in';
  parsedSizes: SizeCode[];
  interpolatedSizes: SizeCode[];
  warnings: string[];
}

function defaultCroquisForCategory(category: GarmentCategory): GarmentSpec['croquisType'] {
  switch (category) {
    case 'outerwear':
      return 'blazer';
    case 'adaptive':
      return 'adaptive-jacket';
    case 'top':
      return 'shirt';
    case 'knitwear':
      return 'knit';
    case 'trouser':
      return 'trouser';
    case 'dress':
      return 'dress';
  }
}

/**
 * Parse a brand's CSV, Markdown, or JSON garment tech-pack size chart into a full,
 * inclusive XXS–4XL graded `GarmentSpec` ready for 3D WebGL & anisotropic fit physics.
 */
export function parseTechPackSizeChart(
  rawTable: string,
  meta: TechPackMetadataInput,
): TechPackParseResult {
  const { format, headerIndicatesInches, rows } = parseRawSizeRows(rawTable);
  const warnings: string[] = [];

  let unitDetected: 'cm' | 'in' = 'cm';
  if (meta.unit === 'in') {
    unitDetected = 'in';
  } else if (meta.unit === 'cm') {
    unitDetected = 'cm';
  } else {
    const chestValues = [...rows.values()]
      .map((r) => r.chestCm)
      .filter((v): v is number => typeof v === 'number');
    const waistValues = [...rows.values()]
      .map((r) => r.waistCm)
      .filter((v): v is number => typeof v === 'number');
    const avgChest = chestValues.length
      ? chestValues.reduce((a, b) => a + b, 0) / chestValues.length
      : null;
    const avgWaist = waistValues.length
      ? waistValues.reduce((a, b) => a + b, 0) / waistValues.length
      : null;

    if (
      headerIndicatesInches ||
      (avgChest !== null && avgChest < 62) ||
      (avgChest === null && avgWaist !== null && avgWaist < 50)
    ) {
      unitDetected = 'in';
      warnings.push('Detected imperial measurements (inches) — converted automatically to cm (×2.54).');
    }
  }

  const mult = unitDetected === 'in' ? 2.54 : 1;
  const converted = new Map<SizeCode, PartialMeasure>();
  for (const [sz, m] of rows.entries()) {
    const next: PartialMeasure = {};
    for (const [k, v] of Object.entries(m) as Array<[keyof SizeMeasurements, number]>) {
      let val = Number((v * mult).toFixed(1));
      if ((k === 'chestCm' || k === 'waistCm' || k === 'hipCm') && val >= 28 && val <= 66) {
        val = Number((val * 2).toFixed(1));
        if (!warnings.some((w) => w.includes('flat half-measure'))) {
          warnings.push('Detected flat half-measure ("pit-to-pit" / half-waist) — doubled to full garment circumference.');
        }
      }
      next[k] = val;
    }
    converted.set(sz, next);
  }

  const defaultM: SizeMeasurements =
    meta.category === 'trouser'
      ? { shoulderCm: 0, chestCm: 0, waistCm: 80, hipCm: 106, sleeveCm: 0, lengthCm: 104 }
      : { shoulderCm: 43, chestCm: 102, waistCm: 92, hipCm: 104, sleeveCm: 62, lengthCm: 72 };

  const defaultSteps: SizeMeasurements = {
    shoulderCm: 1.5,
    chestCm: 5.5,
    waistCm: 5.5,
    hipCm: 5.5,
    sleeveCm: 1.0,
    lengthCm: 1.4,
  };

  const solveFieldGrading = (field: keyof SizeMeasurements): Record<SizeCode, number> => {
    const points: Array<{ idx: number; val: number }> = [];
    for (let i = 0; i < SIZE_ORDER.length; i++) {
      const v = converted.get(SIZE_ORDER[i])?.[field];
      if (typeof v === 'number' && v > 0) points.push({ idx: i, val: v });
    }

    const result = {} as Record<SizeCode, number>;
    if (points.length === 0) {
      if (meta.category === 'trouser' && (field === 'shoulderCm' || field === 'chestCm' || field === 'sleeveCm')) {
        for (const sz of SIZE_ORDER) result[sz] = 0;
        return result;
      }
      const mIdx = SIZE_ORDER.indexOf('M');
      for (let i = 0; i < SIZE_ORDER.length; i++) {
        result[SIZE_ORDER[i]] = Number((defaultM[field] + (i - mIdx) * defaultSteps[field]).toFixed(1));
      }
      warnings.push(`Column "${field.replace('Cm', '')}" omitted in tech-pack — inferred from category block.`);
      return result;
    }

    let slope = defaultSteps[field];
    let anchorIdx = points[0].idx;
    let anchorVal = points[0].val;

    if (points.length >= 2) {
      const meanX = points.reduce((s, p) => s + p.idx, 0) / points.length;
      const meanY = points.reduce((s, p) => s + p.val, 0) / points.length;
      const num = points.reduce((s, p) => s + (p.idx - meanX) * (p.val - meanY), 0);
      const den = points.reduce((s, p) => s + (p.idx - meanX) ** 2, 0);
      if (den > 0) slope = Math.max(0.3, Math.min(10, num / den));
      anchorIdx = meanX;
      anchorVal = meanY;
    }

    for (let i = 0; i < SIZE_ORDER.length; i++) {
      const sz = SIZE_ORDER[i];
      const exact = converted.get(sz)?.[field];
      result[sz] =
        typeof exact === 'number' && exact > 0
          ? exact
          : Number(Math.max(20, anchorVal + (i - anchorIdx) * slope).toFixed(1));
    }
    return result;
  };

  const shoulderMap = solveFieldGrading('shoulderCm');
  const chestMap = solveFieldGrading('chestCm');
  const waistMap = solveFieldGrading('waistCm');
  const hipMap = solveFieldGrading('hipCm');
  const sleeveMap = solveFieldGrading('sleeveCm');
  const lengthMap = solveFieldGrading('lengthCm');

  const grading = {} as Record<SizeCode, SizeMeasurements>;
  for (const sz of SIZE_ORDER) {
    grading[sz] = {
      shoulderCm: shoulderMap[sz],
      chestCm: chestMap[sz],
      waistCm: waistMap[sz],
      hipCm: hipMap[sz],
      sleeveCm: sleeveMap[sz],
      lengthCm: lengthMap[sz],
    };
  }

  const parsedSizes = SIZE_ORDER.filter((s) => converted.has(s));
  const interpolatedSizes = SIZE_ORDER.filter((s) => !converted.has(s));

  if (interpolatedSizes.length > 0) {
    warnings.push(
      `Extended inclusive grading interpolated for ${interpolatedSizes.join(', ')} via least-squares pattern regression.`,
    );
  }

  const sku = (meta.sku?.trim() || `IMP-${Date.now().toString(36).toUpperCase().slice(-5)}`).toUpperCase();
  const drapeByConstruction: Record<FabricConstruction, number> = {
    'bias-cut': 0.24,
    knit: 0.36,
    'technical-stretch': 0.48,
    woven: 0.62,
    'structured-tailoring': 0.76,
  };

  const garment: GarmentSpec = {
    sku,
    name: meta.name.trim(),
    house: meta.house.trim().toUpperCase(),
    seasonLabel: 'IMPORTED TECH-PACK',
    category: meta.category,
    silhouette: meta.silhouette,
    priceEur: meta.priceEur,
    colorName: meta.colorName.trim(),
    colorHex: meta.colorHex.toUpperCase(),
    formality: meta.formality ?? 3,
    seasons: meta.seasons && meta.seasons.length > 0 ? meta.seasons : ['spring', 'autumn', 'winter'],
    fabric: {
      composition: meta.composition.trim(),
      construction: meta.construction,
      gsm: meta.gsm,
      weftStretchPct: meta.weftStretchPct,
      warpStretchPct: meta.warpStretchPct ?? Number((meta.weftStretchPct * 0.45).toFixed(1)),
      recoveryRate: meta.weftStretchPct >= 10 ? 0.94 : 0.89,
      drapeCoefficient: drapeByConstruction[meta.construction],
      breathabilityIndex: meta.gsm > 350 ? 78 : 88,
      sensorySoftness: meta.sensorySoftness ?? 82,
      flatlockSeams: meta.flatlockSeams ?? meta.construction === 'knit',
      magneticOrAdaptiveClosure: meta.magneticOrAdaptiveClosure ?? meta.category === 'adaptive',
      shrinkageAllowancePct: meta.construction === 'knit' ? 2.0 : 1.0,
    },
    adaptiveHighlights: [
      `Imported brand tech-pack (${parsedSizes.length} measured sizes, ${interpolatedSizes.length} ASTM-interpolated)`,
      ...(meta.magneticOrAdaptiveClosure ? ['Adaptive closure enabled for low-dexterity dressing'] : []),
    ],
    editorialNote:
      meta.editorialNote?.trim() ||
      `Custom imported brand pattern spec (${meta.house}) parsed from ${format.toUpperCase()} tech-pack into full XXS–4XL anisotropic physics.`,
    grading,
    garmentImageUrl:
      meta.garmentImageUrl?.trim() ||
      'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85',
    croquisType: defaultCroquisForCategory(meta.category),
  };

  return {
    garment,
    formatDetected: format,
    unitDetected,
    parsedSizes,
    interpolatedSizes,
    warnings,
  };
}
