import { evaluateGarmentColorPair } from './colorimetry.js';
import type {
  GarmentCategory,
  GarmentSpec,
  SilhouetteBlock,
  WardrobeIntegrationReport,
  WardrobeItem,
  WardrobePairing,
} from './types.js';

const VOLUME_RANK: Record<SilhouetteBlock, number> = {
  'second-skin': 1,
  tailored: 2,
  structured: 3,
  relaxed: 4,
  oversized: 5,
};

function canWearTogether(a: GarmentCategory, b: GarmentCategory): boolean {
  if (a === 'trouser' && b === 'trouser') return false;
  if (a === 'dress' && (b === 'dress' || b === 'trouser')) return false;
  if (b === 'dress' && a === 'trouser') return false;
  if (a === 'outerwear' && b === 'outerwear') return false;
  if (a === 'adaptive' && b === 'outerwear') return false;
  return true;
}

function buildPairingRationale(params: {
  candidate: GarmentSpec;
  item: WardrobeItem;
  deltaE: number;
  relation: WardrobePairing['colorRelation'];
  formalityGap: number;
  sharedSeasons: number;
}): { silhouetteScore: number; note: string } {
  const { candidate, item, deltaE, relation, formalityGap, sharedSeasons } = params;
  const diff = Math.abs(VOLUME_RANK[candidate.silhouette] - VOLUME_RANK[item.silhouette]);

  let silhouetteScore = 82;
  let proportionPhrase = '';
  if (diff === 1) {
    silhouetteScore = 95;
    proportionPhrase = `${candidate.silhouette} × ${item.silhouette} proportion eases smoothly across the waist line`;
  } else if (diff === 2) {
    silhouetteScore = 90;
    proportionPhrase = `sculpted contrast (${candidate.silhouette} over ${item.silhouette}) frames the silhouette cleanly`;
  } else if (diff === 0) {
    silhouetteScore = candidate.silhouette === 'oversized' ? 70 : 84;
    proportionPhrase =
      candidate.silhouette === 'oversized'
        ? `double-volume ${candidate.silhouette} pairing benefits from structured footwear`
        : `continuous ${candidate.silhouette} column elongates vertical line`;
  } else {
    silhouetteScore = 76;
    proportionPhrase = `high-delta volume contrast (${candidate.silhouette} × ${item.silhouette}) reads editorial`;
  }

  let colorPhrase = '';
  if (relation === 'monochromatic') {
    colorPhrase =
      deltaE < 7
        ? `Near-identical tonal match (ΔE ${deltaE}) yields seamless monochrome dressing`
        : `Close tonal kinship (ΔE ${deltaE}) adds subtle depth without breaking monochrome`;
  } else if (relation === 'tonal_neutral') {
    colorPhrase =
      deltaE >= 55
        ? `High-contrast neutral polarity (ΔE ${deltaE}) creates sharp architectural separation`
        : `Soft neutral bridge (ΔE ${deltaE}) balances ${candidate.colorName} against ${item.colorName}`;
  } else if (relation === 'analogous') {
    colorPhrase = `Adjacent chromatic harmony (ΔE ${deltaE}) warms the palette organically`;
  } else if (relation === 'architectural_contrast') {
    colorPhrase = `Deliberate gallery contrast (ΔE ${deltaE}) turns ${item.colorName} into a focal accent`;
  } else {
    colorPhrase = `Chromatic friction (ΔE ${deltaE}) competes visually — buffer with a neutral base layer`;
  }

  const formalityNote =
    formalityGap === 0
      ? 'exact formality match'
      : formalityGap === 1
        ? 'natural smart-casual bridge'
        : `high-low register gap (${formalityGap} levels)`;

  const seasonSuffix = sharedSeasons >= 3 ? '' : sharedSeasons <= 1 ? ' · limited season overlap' : '';

  return {
    silhouetteScore,
    note: `${colorPhrase}; ${proportionPhrase} (${formalityNote}${seasonSuffix}).`,
  };
}

/**
 * Evaluate how deeply a candidate catalog garment integrates into the user's existing Digital Closet.
 * Uses CIEDE2000 perceptual color harmony, silhouette proportion balance, formality coherence,
 * season overlap, and Cost-Per-Wear economics.
 */
export function evaluateWardrobeIntegration(
  candidate: GarmentSpec,
  wardrobe: WardrobeItem[],
): WardrobeIntegrationReport {
  const compatibleItems = wardrobe.filter((item) => canWearTogether(candidate.category, item.category));

  const pairings: WardrobePairing[] = compatibleItems.map((item) => {
    const colorEval = evaluateGarmentColorPair(candidate.colorHex, item.colorHex);
    const formalityGap = Math.abs(candidate.formality - item.formality);
    const formalityScore = Math.max(40, 100 - formalityGap * 18);

    const sharedSeasons = candidate.seasons.filter((s) => item.seasons.includes(s)).length;
    const seasonScore =
      sharedSeasons >= 3 ? 100 : sharedSeasons === 2 ? 86 : sharedSeasons === 1 ? 68 : 38;

    const { silhouetteScore, note } = buildPairingRationale({
      candidate,
      item,
      deltaE: colorEval.deltaE2000,
      relation: colorEval.relation,
      formalityGap,
      sharedSeasons,
    });

    const compatibilityScore = Math.round(
      colorEval.score * 0.34 +
        silhouetteScore * 0.24 +
        formalityScore * 0.24 +
        seasonScore * 0.18,
    );

    return {
      wardrobeItemId: item.id,
      wardrobeItemName: item.name,
      wardrobeColorHex: item.colorHex,
      category: item.category,
      deltaE2000: colorEval.deltaE2000,
      colorRelation: colorEval.relation,
      compatibilityScore,
      silhouetteBalanceNote: note,
    };
  });

  pairings.sort((a, b) => b.compatibilityScore - a.compatibilityScore);

  const strongPairings = pairings.filter((p) => p.compatibilityScore >= 78);
  const topSlice = pairings.slice(0, Math.min(5, pairings.length));
  const avgTopScore =
    topSlice.length > 0
      ? topSlice.reduce((sum, p) => sum + p.compatibilityScore, 0) / topSlice.length
      : 68;

  const breadthBonus = Math.min(12, strongPairings.length * 2.5);
  const integrationScore = Math.min(99, Math.round(avgTopScore * 0.92 + breadthBonus));

  const seasonFactor = candidate.seasons.length * 7.5;
  const pairingFactor = strongPairings.length * 6.5;
  const projectedAnnualWears = Math.max(12, Math.min(110, Math.round(seasonFactor + pairingFactor)));
  const projectedCostPerWearEur = Number((candidate.priceEur / projectedAnnualWears).toFixed(2));

  const existingSameCategory = wardrobe.filter((w) => w.category === candidate.category).length;
  let capsuleGapFilled = 'Elevates existing tonal capsule versatility.';
  if (existingSameCategory === 0) {
    capsuleGapFilled = `Fills primary missing category (${candidate.category}) with ${strongPairings.length} immediate outfit pairings.`;
  } else if (candidate.seasons.length >= 3) {
    capsuleGapFilled = `Adds a 3+ season anchor that unlocks ${strongPairings.length} high-harmony combinations.`;
  } else if (candidate.fabric.magneticOrAdaptiveClosure) {
    capsuleGapFilled = `Introduces high-accessibility adaptive tailoring without compromising editorial drape.`;
  }

  return {
    candidateSku: candidate.sku,
    integrationScore,
    strongPairingsCount: strongPairings.length,
    projectedAnnualWears,
    projectedCostPerWearEur,
    capsuleGapFilled,
    pairings,
  };
}
