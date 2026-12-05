import { analyzeSkinColorimetry } from './colorimetry.js';
import type {
  AnthropometricProfile,
  FitSimulationResult,
  GarmentSpec,
  WardrobeIntegrationReport,
  WardrobeItem,
} from './types.js';

export type OccasionPreset =
  | 'boardroom'
  | 'gallery-evening'
  | 'travel-ergonomic'
  | 'daily-studio'
  | 'adaptive-all-day';

export interface AdvisorContextInput {
  question: string;
  occasion: OccasionPreset;
  ambientTempC: number;
  garment: GarmentSpec;
  profile: AnthropometricProfile;
  simulation: FitSimulationResult;
  wardrobe: WardrobeItem[];
  wardrobeReport: WardrobeIntegrationReport;
}

export interface CuratedOutfitLook {
  title: string;
  pieces: Array<{
    name: string;
    brand: string;
    colorHex: string;
    role: string;
    deltaE2000?: number;
  }>;
  rationale: string;
  harmonyScore: number;
}

export interface DeterministicAdvice {
  headline: string;
  fitVerdictDetail: string;
  climateAssessment: string;
  occasionAlignment: string;
  colorimetryInsight: string;
  tailoringPrescriptions: string[];
  curatedLooks: CuratedOutfitLook[];
  costPerWearVerdict: string;
  groundTruthPromptBlock: string;
}

const OCCASION_FORMALITY_TARGET: Record<OccasionPreset, [number, number]> = {
  boardroom: [4, 5],
  'gallery-evening': [4, 5],
  'travel-ergonomic': [2, 3],
  'daily-studio': [2, 4],
  'adaptive-all-day': [2, 4],
};

/**
 * Deterministic Mathematical Stylist & Tailoring Reasoning Engine.
 * Produces 100% grounded, explainable outfit & tailoring recommendations citing exact
 * ΔE2000, ease deltas (cm), hoop strain (%), GSM thermal suitability, and Cost-Per-Wear.
 */
export function buildDeterministicStylistAdvice(ctx: AdvisorContextInput): DeterministicAdvice {
  const { garment, profile, simulation, wardrobe, wardrobeReport, occasion, ambientTempC } = ctx;
  const skin = analyzeSkinColorimetry(profile.skinHex || '#C6997B');

  // 1. Climate & GSM thermal suitability
  let climateAssessment = '';
  const gsm = garment.fabric.gsm;
  if (ambientTempC <= 10) {
    climateAssessment =
      gsm >= 280
        ? `Optimal cold-weather density (${gsm} GSM ${garment.fabric.construction}) for ${ambientTempC}°C; traps insulating air cleanly without bulk.`
        : `Lightweight ${gsm} GSM weave at ${ambientTempC}°C — layer over fine merino or under a 340+ GSM structured coat.`;
  } else if (ambientTempC <= 21) {
    climateAssessment =
      gsm >= 150 && gsm <= 360
        ? `Ideal transitional weight (${gsm} GSM, breathability ${garment.fabric.breathabilityIndex}/100) for ${ambientTempC}°C all-day comfort.`
        : gsm > 360
          ? `Heavy ${gsm} GSM cloth may feel warm indoors at ${ambientTempC}°C; wear open over breathable Supima/silk base.`
          : `Airy ${gsm} GSM drape suited to mild ${ambientTempC}°C indoor/outdoor transitions.`;
  } else {
    climateAssessment =
      gsm <= 210 && garment.fabric.breathabilityIndex >= 85
        ? `High-breathability warm-weather textile (${gsm} GSM, index ${garment.fabric.breathabilityIndex}/100) ideal for ${ambientTempC}°C.`
        : `Dense ${gsm} GSM construction exceeds ideal thermal comfort for ${ambientTempC}°C — reserve for evening or air-conditioned venues.`;
  }

  // 2. Occasion formality alignment
  const [minF, maxF] = OCCASION_FORMALITY_TARGET[occasion];
  const occasionAlignment =
    garment.formality >= minF && garment.formality <= maxF
      ? `Formality ${garment.formality}/5 sits squarely inside the "${occasion.replace('-', ' ')}" dress register (${minF}–${maxF}/5).`
      : garment.formality < minF
        ? `Formality ${garment.formality}/5 reads slightly relaxed for "${occasion.replace('-', ' ')}" — elevate with structured tailoring or tonal monochrome.`
        : `Formality ${garment.formality}/5 adds intentional architectural sharpness to "${occasion.replace('-', ' ')}"; ground with relaxed wide trousers.`;

  // 3. Colorimetry insight
  const colorimetryInsight = `Skin undertone analyzed as ${skin.undertone.toUpperCase()} (${skin.hex}, ${skin.contrastLevel} contrast, recommended hardware: ${skin.recommendedMetal}). Garment tone "${garment.colorName}" (${garment.colorHex}) achieves ${simulation.colorHarmonyScore}/100 facial harmony.`;

  // 4. Tailoring & Biomechanical prescriptions
  const tailoringPrescriptions: string[] = [];
  for (const z of simulation.zones) {
    if (z.status === 'critical_tension') {
      tailoringPrescriptions.push(
        `CRITICAL [${z.zone.toUpperCase()}]: ${z.easeDeltaCm} cm ease (${z.hoopStrainPct}% hoop strain). Switch from ${simulation.size} to ${simulation.recommendedSize} immediately.`,
      );
    } else if (z.status === 'oversized_excess' && z.zone === 'length') {
      tailoringPrescriptions.push(
        `HEM ALTERATION: +${z.easeDeltaCm} cm excess length — select ${simulation.recommendedLength.toUpperCase()} block or hem by ~${Math.min(6, Math.round(z.easeDeltaCm / 2))} cm.`,
      );
    }
  }
  if (simulation.postureMode === 'seated') {
    tailoringPrescriptions.push(
      `SEATED KINEMATICS: Profile accounts for +5.2 cm seated hip spread & -4.5 cm lap clearance. ${
        garment.fabric.magneticOrAdaptiveClosure
          ? 'Concealed adaptive closure verified.'
          : 'Confirm rear vent/hem ease when transferring.'
      }`,
    );
  }
  if (tailoringPrescriptions.length === 0) {
    tailoringPrescriptions.push(
      `ZERO ALTERATIONS NEEDED: Size ${simulation.size} (${simulation.lengthVariant}) sits cleanly within ${garment.silhouette} drafting tolerances across all zones.`,
    );
  }

  // 5. Construct Curated Outfits from ACTUAL SQLite Digital Closet pairings
  const byId = new Map(wardrobe.map((w) => [w.id, w]));
  const topPairings = wardrobeReport.pairings.slice(0, 4);
  const curatedLooks: CuratedOutfitLook[] = [];

  if (topPairings.length >= 1) {
    const primaryPair = topPairings[0];
    const primaryItem = byId.get(primaryPair.wardrobeItemId);
    const secondPair = topPairings.find(
      (p) => p.wardrobeItemId !== primaryPair.wardrobeItemId && p.category !== primaryPair.category,
    );
    const secondItem = secondPair ? byId.get(secondPair.wardrobeItemId) : undefined;

    const pieces: CuratedOutfitLook['pieces'] = [
      {
        name: garment.name,
        brand: garment.house,
        colorHex: garment.colorHex,
        role: `Anchor (${simulation.recommendedSize} · ${garment.silhouette})`,
      },
    ];
    if (primaryItem) {
      pieces.push({
        name: primaryItem.name,
        brand: primaryItem.brand,
        colorHex: primaryItem.colorHex,
        role: `Primary Closet Pairing (${primaryPair.colorRelation.replace('_', ' ')})`,
        deltaE2000: primaryPair.deltaE2000,
      });
    }
    if (secondItem && secondPair) {
      pieces.push({
        name: secondItem.name,
        brand: secondItem.brand,
        colorHex: secondItem.colorHex,
        role: `Layering Accent (ΔE₀₀ ${secondPair.deltaE2000})`,
        deltaE2000: secondPair.deltaE2000,
      });
    }

    curatedLooks.push({
      title: `Look 01 · Architectural ${occasion.replace('-', ' ').toUpperCase()}`,
      pieces,
      rationale: `Built on ΔE₀₀ ${primaryPair.deltaE2000} ${primaryPair.colorRelation.replace('_', ' ')} harmony. ${primaryPair.silhouetteBalanceNote}`,
      harmonyScore: primaryPair.compatibilityScore,
    });
  }

  if (topPairings.length >= 2) {
    const altPair = topPairings[1];
    const altItem = byId.get(altPair.wardrobeItemId);
    if (altItem) {
      curatedLooks.push({
        title: 'Look 02 · High-Rotation Capsule Formula',
        pieces: [
          {
            name: garment.name,
            brand: garment.house,
            colorHex: garment.colorHex,
            role: `Candidate Piece (${simulation.recommendedSize})`,
          },
          {
            name: altItem.name,
            brand: altItem.brand,
            colorHex: altItem.colorHex,
            role: `Owned Closet Staple (${altItem.wearCount} wears logged)`,
            deltaE2000: altPair.deltaE2000,
          },
        ],
        rationale: `Pairs seamlessly with your proven ${altItem.brand} staple (ΔE₀₀ ${altPair.deltaE2000}, ${altPair.compatibilityScore}% compatibility) to maximize annual wear velocity.`,
        harmonyScore: altPair.compatibilityScore,
      });
    }
  }

  const costPerWearVerdict =
    wardrobeReport.projectedCostPerWearEur <= 12
      ? `Strong capsule investment: €${wardrobeReport.projectedCostPerWearEur}/wear across ${wardrobeReport.projectedAnnualWears} projected annual wears (${wardrobeReport.strongPairingsCount} closet pairings).`
      : `Editorial statement acquisition: €${wardrobeReport.projectedCostPerWearEur}/wear across ${wardrobeReport.projectedAnnualWears} wears/yr — ${wardrobeReport.capsuleGapFilled}`;

  const headline = `Size ${simulation.recommendedSize} (${simulation.recommendedLength.toUpperCase()}) · Fit ${simulation.overallFitScore}/100 · Closet Synergy ${wardrobeReport.integrationScore}%`;

  const groundTruthPromptBlock = [
    `GARMENT: ${garment.sku} "${garment.name}" by ${garment.house} (€${garment.priceEur}, ${garment.colorName} ${garment.colorHex}, ${garment.silhouette}, ${garment.fabric.composition}, weftStretch=${garment.fabric.weftStretchPct}%, GSM=${garment.fabric.gsm}, sensorySoftness=${garment.fabric.sensorySoftness}/100).`,
    `PROFILE: ${profile.name} (height=${profile.heightCm}cm, shoulder=${profile.shoulderWidthCm}cm, chest=${profile.chestCm}cm, waist=${profile.waistCm}cm, hip=${profile.hipCm}cm, posture=${simulation.postureMode}, sensory=${profile.sensorySensitivity}, skin=${skin.hex} ${skin.undertone}).`,
    `PHYSICS VERDICT: Active size ${simulation.size}, Recommended size ${simulation.recommendedSize} (${simulation.recommendedLength}), FitScore=${simulation.overallFitScore}/100, ReturnRisk=${simulation.predictedReturnRiskPct}% (vs ${simulation.baselineReturnRiskPct}% baseline).`,
    `ZONES: ${simulation.zones.map((z) => `${z.zone}: ease=${z.easeDeltaCm}cm, strain=${z.hoopStrainPct}%, status=${z.status}`).join(' | ')}.`,
    `WARDROBE GRAPH: Integration=${wardrobeReport.integrationScore}%, StrongPairings=${wardrobeReport.strongPairingsCount}, ProjectedCPW=€${wardrobeReport.projectedCostPerWearEur}/wear. Top matches: ${topPairings.map((p) => `${p.wardrobeItemName} (ΔE00=${p.deltaE2000}, ${p.colorRelation}, ${p.compatibilityScore}%)`).join('; ')}.`,
    `CONTEXT: Occasion=${occasion}, AmbientTemp=${ambientTempC}°C. User question: "${ctx.question}"`,
  ].join('\n');

  return {
    headline,
    fitVerdictDetail: simulation.summary,
    climateAssessment,
    occasionAlignment,
    colorimetryInsight,
    tailoringPrescriptions,
    curatedLooks,
    costPerWearVerdict,
    groundTruthPromptBlock,
  };
}
