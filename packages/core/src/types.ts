export type SizeCode = 'XXS' | 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL' | '4XL';
export type LengthVariant = 'petite' | 'regular' | 'tall';
export type PostureMode = 'standing' | 'seated';
export type FitPreference = 'tailored' | 'balanced' | 'relaxed';
export type GarmentCategory = 'outerwear' | 'top' | 'knitwear' | 'trouser' | 'dress' | 'adaptive';
export type SilhouetteBlock = 'second-skin' | 'tailored' | 'structured' | 'relaxed' | 'oversized';
export type FabricConstruction = 'woven' | 'knit' | 'bias-cut' | 'structured-tailoring' | 'technical-stretch';
export type SeasonTag = 'spring' | 'summer' | 'autumn' | 'winter';
export type Undertone = 'warm' | 'cool' | 'neutral';
export type ContrastLevel = 'low' | 'medium' | 'high';

export type AnatomicalZone = 'shoulder' | 'chest' | 'waist' | 'hip' | 'sleeve' | 'length';
export type ZoneStatus = 'optimal_drape' | 'oversized_excess' | 'snug_stretch' | 'critical_tension';

export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface SkinColorimetryProfile {
  hex: string;
  lab: LabColor;
  undertone: Undertone;
  contrastLevel: ContrastLevel;
  recommendedMetal: 'gold' | 'silver' | 'mixed';
}

export interface AnthropometricProfile {
  id: string;
  name: string;
  heightCm: number;
  shoulderWidthCm: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  inseamCm: number;
  armLengthCm: number;
  asymmetryOffsetCm: number; // e.g., shoulder/hip asymmetry tolerance (0 to 3.5 cm)
  postureMode: PostureMode;
  fitPreference: FitPreference;
  sensorySensitivity: 'standard' | 'high'; // filters coarse wool/scratchy seams
  skinHex?: string;
  source: 'cv-vision' | 'manual-tape' | 'hybrid';
  calibrationConfidence: number; // 0-1
  updatedAt: string;
}

export interface FabricMechanics {
  composition: string;
  construction: FabricConstruction;
  gsm: number; // grams per square meter
  weftStretchPct: number; // circumferential stretch capacity (%)
  warpStretchPct: number; // vertical stretch capacity (%)
  recoveryRate: number; // 0.6 to 0.99 elastic recovery
  drapeCoefficient: number; // 0.15 (fluid silk) to 0.92 (stiff canvas/wool coat)
  breathabilityIndex: number; // 0-100
  sensorySoftness: number; // 0-100 (higher = softer, sensory-friendly)
  flatlockSeams: boolean;
  magneticOrAdaptiveClosure: boolean;
  shrinkageAllowancePct: number;
}

export interface SizeMeasurements {
  shoulderCm: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  sleeveCm: number;
  lengthCm: number;
}

export interface GarmentSpec {
  sku: string;
  name: string;
  house: string; // e.g., "ATELIER STUDIO", "NORDIC FORM", "MAISON LIN"
  seasonLabel: string;
  category: GarmentCategory;
  silhouette: SilhouetteBlock;
  priceEur: number;
  colorName: string;
  colorHex: string;
  secondaryHex?: string;
  formality: 1 | 2 | 3 | 4 | 5; // 1 casual -> 5 black-tie/architectural tailoring
  seasons: SeasonTag[];
  fabric: FabricMechanics;
  adaptiveHighlights: string[];
  editorialNote: string;
  /** Real garment finished pattern dimensions per size (cm) */
  grading: Record<SizeCode, SizeMeasurements>;
  /** Public HTTPS garment URL for Clothsy AI API or null for local upload */
  garmentImageUrl: string;
  /** Architectural sketch shape preset for crisp luxury SVG croquis */
  croquisType: 'blazer' | 'trench' | 'shirt' | 'knit' | 'trouser' | 'dress' | 'adaptive-jacket' | 'coat';
}

export interface ZoneFitAnalysis {
  zone: AnatomicalZone;
  bodyEffectiveCm: number;
  garmentCm: number;
  easeDeltaCm: number;
  targetEaseRangeCm: [number, number];
  hoopStrainPct: number;
  strainUtilization: number; // 0 to 1.5+
  status: ZoneStatus;
  biomechanicalNote: string;
}

export interface CrossBrandEquivalent {
  brand: string;
  size: string;
  shoulderDeltaCm: number;
  chestDeltaCm: number;
  note: string;
}

export interface FitSimulationResult {
  sku: string;
  size: SizeCode;
  lengthVariant: LengthVariant;
  postureMode: PostureMode;
  overallFitScore: number; // 0-100 (physics ease-target score)
  confidenceScore: number; // 0-100 (measurement provenance + margin certainty)
  measurementProvenanceLabel?: string;
  recommendedSize: SizeCode;
  recommendedLength: LengthVariant;
  verdict: 'ideal_fit' | 'good_with_character' | 'size_up_recommended' | 'size_down_recommended' | 'alteration_advised';
  summary: string;
  zones: ZoneFitAnalysis[];
  riskFlags: string[];
  adaptiveNotes: string[];
  sensoryScore: number; // 0-100
  colorHarmonyScore: number; // 0-100 against user skin
  predictedReturnRiskPct: number;
  baselineReturnRiskPct: number;
  returnReductionPct: number;
  crossBrandMatrix: CrossBrandEquivalent[];
}

export interface WardrobeItem {
  id: string;
  name: string;
  brand: string;
  category: GarmentCategory;
  silhouette: SilhouetteBlock;
  colorName: string;
  colorHex: string;
  formality: 1 | 2 | 3 | 4 | 5;
  seasons: SeasonTag[];
  priceEur: number;
  wearCount: number;
  fabricSummary: string;
  createdAt: string;
}

export interface WardrobePairing {
  wardrobeItemId: string;
  wardrobeItemName: string;
  wardrobeColorHex: string;
  category: GarmentCategory;
  deltaE2000: number;
  colorRelation: 'monochromatic' | 'tonal_neutral' | 'analogous' | 'architectural_contrast' | 'clashing';
  compatibilityScore: number; // 0-100
  silhouetteBalanceNote: string;
}

export interface WardrobeIntegrationReport {
  candidateSku: string;
  integrationScore: number; // 0-100
  strongPairingsCount: number;
  projectedAnnualWears: number;
  projectedCostPerWearEur: number;
  capsuleGapFilled: string;
  pairings: WardrobePairing[];
}

export interface SustainabilityImpact {
  baselineReturnRatePct: number;
  predictedReturnRatePct: number;
  returnProbabilityDropPct: number;
  co2AvoidedKgPerOrder: number;
  waterSavedLitersPerOrder: number;
  landfillTextilesAvoidedKgPerOrder: number;
  merchantMarginProtectedEurPerOrder: number;
}

export interface MerchantRoiProjection {
  monthlyOrders: number;
  averageOrderValueEur: number;
  baselineReturnRatePct: number;
  projectedReturnRatePct: number;
  returnsPreventedPerMonth: number;
  monthlyMarginSavedEur: number;
  annualMarginSavedEur: number;
  annualCo2AvoidedKg: number;
  annualWaterSavedLiters: number;
  annualLandfillAvoidedKg: number;
}
