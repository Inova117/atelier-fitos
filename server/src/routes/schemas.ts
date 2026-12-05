import { z } from 'zod';

export const sizeEnum = z.enum(['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL']);
export const lengthEnum = z.enum(['petite', 'regular', 'tall']);
export const postureEnum = z.enum(['standing', 'seated']);
export const fitPrefEnum = z.enum(['tailored', 'balanced', 'relaxed']);
export const sensoryEnum = z.enum(['standard', 'high']);

export const profileInputSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().min(1).max(80),
  heightCm: z.number().min(120).max(230),
  shoulderWidthCm: z.number().min(28).max(70),
  chestCm: z.number().min(60).max(170),
  waistCm: z.number().min(48).max(165),
  hipCm: z.number().min(65).max(185),
  inseamCm: z.number().min(50).max(110),
  armLengthCm: z.number().min(42).max(85),
  asymmetryOffsetCm: z.number().min(0).max(5).default(0),
  postureMode: postureEnum.default('standing'),
  fitPreference: fitPrefEnum.default('balanced'),
  sensorySensitivity: sensoryEnum.default('standard'),
  skinHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  source: z.enum(['cv-vision', 'manual-tape', 'hybrid']).default('manual-tape'),
  calibrationConfidence: z.number().min(0.4).max(1).default(0.92),
});

export const fitSimulateSchema = z.object({
  sku: z.string().min(1),
  profileId: z.string().optional(),
  profile: profileInputSchema.optional(),
  selectedSize: sizeEnum.optional(),
  lengthVariant: lengthEnum.optional(),
  postureMode: postureEnum.optional(),
});

export const tryOnRunSchema = z.object({
  sku: z.string().min(1),
  profileId: z.string().min(1),
  size: sizeEnum.optional(),
  lengthVariant: lengthEnum.optional(),
  postureMode: postureEnum.optional(),
  photoSource: z.string().min(1),
  consent: z.boolean(),
});

export const wardrobeItemSchema = z.object({
  name: z.string().min(2).max(100),
  brand: z.string().min(1).max(60),
  category: z.enum(['outerwear', 'top', 'knitwear', 'trouser', 'dress', 'adaptive']),
  silhouette: z.enum(['second-skin', 'tailored', 'structured', 'relaxed', 'oversized']),
  colorName: z.string().min(1).max(40),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  formality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  seasons: z.array(z.enum(['spring', 'summer', 'autumn', 'winter'])).min(1),
  priceEur: z.number().min(1).max(20000),
  wearCount: z.number().int().min(0).max(1000).default(0),
  fabricSummary: z.string().min(2).max(120),
});

export const techPackImportSchema = z.object({
  rawSizeChart: z.string().min(10).max(25000),
  meta: z.object({
    sku: z.string().max(32).optional(),
    name: z.string().min(2).max(100),
    house: z.string().min(1).max(60),
    category: z.enum(['outerwear', 'top', 'knitwear', 'trouser', 'dress', 'adaptive']),
    silhouette: z.enum(['second-skin', 'tailored', 'structured', 'relaxed', 'oversized']),
    priceEur: z.number().min(10).max(25000),
    colorName: z.string().min(1).max(40),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    composition: z.string().min(2).max(160),
    construction: z.enum(['woven', 'knit', 'bias-cut', 'structured-tailoring', 'technical-stretch']),
    gsm: z.number().min(50).max(900),
    weftStretchPct: z.number().min(0).max(60),
    warpStretchPct: z.number().min(0).max(40).optional(),
    sensorySoftness: z.number().min(20).max(100).optional(),
    flatlockSeams: z.boolean().optional(),
    magneticOrAdaptiveClosure: z.boolean().optional(),
    formality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
    seasons: z.array(z.enum(['spring', 'summer', 'autumn', 'winter'])).optional(),
    garmentImageUrl: z.string().url().optional().or(z.literal('')),
    editorialNote: z.string().max(400).optional(),
    unit: z.enum(['auto', 'cm', 'in']).optional(),
  }),
});

export const advisorConsultSchema = z.object({
  sku: z.string().min(1),
  profileId: z.string().optional(),
  selectedSize: sizeEnum.optional(),
  lengthVariant: lengthEnum.optional(),
  postureMode: postureEnum.optional(),
  occasion: z
    .enum(['boardroom', 'gallery-evening', 'travel-ergonomic', 'daily-studio', 'adaptive-all-day'])
    .default('daily-studio'),
  ambientTempC: z.number().min(-20).max(45).default(18),
  question: z.string().min(2).max(600),
  provider: z.enum(['deterministic', 'openai', 'anthropic', 'gemini']).optional(),
});

export const merchantEventSchema = z.object({
  merchantId: z.string().min(1).default('atelier-flagship'),
  sku: z.string().min(1),
  eventType: z.enum([
    'widget_open',
    'fit_simulated',
    'size_applied',
    'tryon_completed',
    'checkout_protected',
  ]),
  recommendedSize: sizeEnum.optional(),
  fitScore: z.number().int().min(0).max(100).optional(),
  returnRiskDropPct: z.number().min(0).max(100).optional(),
  co2AvoidedKg: z.number().min(0).max(50).optional(),
  marginSavedEur: z.number().min(0).max(500).optional(),
});

export const merchantRoiSchema = z.object({
  monthlyOrders: z.number().int().min(50).max(5_000_000),
  averageOrderValueEur: z.number().min(20).max(10_000),
  baselineReturnRatePct: z.number().min(5).max(75),
  fitReductionEfficiencyPct: z.number().min(10).max(65).optional(),
});
