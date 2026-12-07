import { describe, expect, it } from 'vitest';
import { getGarmentBySku } from '../src/catalog.js';
import { simulateGarmentFit } from '../src/fit-physics.js';
import {
  calculateMerchantRoi,
  calculateOrderSustainabilityImpact,
} from '../src/sustainability.js';
import { evaluateWardrobeIntegration } from '../src/wardrobe-graph.js';
import type { AnthropometricProfile, WardrobeItem } from '../src/types.js';

const sampleCloset: WardrobeItem[] = [
  {
    id: 'w-1',
    name: 'Ivory Heavy Cotton Tee',
    brand: 'COS',
    category: 'top',
    silhouette: 'relaxed',
    colorName: 'Chalk Ivory',
    colorHex: '#F0ECE3',
    formality: 2,
    seasons: ['spring', 'summer', 'autumn', 'winter'],
    priceEur: 55,
    wearCount: 38,
    fabricSummary: '100% Organic Cotton (240 GSM)',
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'w-2',
    name: 'Tailored Charcoal Wool Trouser',
    brand: 'Lemaire',
    category: 'trouser',
    silhouette: 'relaxed',
    colorName: 'Charcoal',
    colorHex: '#2E2E2C',
    formality: 4,
    seasons: ['autumn', 'winter', 'spring'],
    priceEur: 410,
    wearCount: 24,
    fabricSummary: '100% Virgin Wool Gabardine',
    createdAt: '2026-11-02T00:00:00.000Z',
  },
  {
    id: 'w-3',
    name: 'Raw Ecru Selvedge Denim',
    brand: 'Studio Nicholson',
    category: 'trouser',
    silhouette: 'oversized',
    colorName: 'Ecru',
    colorHex: '#E5DEC9',
    formality: 2,
    seasons: ['spring', 'summer', 'autumn'],
    priceEur: 295,
    wearCount: 31,
    fabricSummary: '13oz Japanese Cotton',
    createdAt: '2026-11-05T00:00:00.000Z',
  },
];

describe('Wardrobe Compatibility Graph & Sustainability LCA', () => {
  it('computes real CIEDE2000 compatibility scores and cost-per-wear projections', () => {
    const blazer = getGarmentBySku('ATL-001')!;
    const report = evaluateWardrobeIntegration(blazer, sampleCloset);

    expect(report.integrationScore).toBeGreaterThanOrEqual(80);
    expect(report.strongPairingsCount).toBeGreaterThanOrEqual(2);
    expect(report.projectedAnnualWears).toBeGreaterThanOrEqual(20);
    expect(report.projectedCostPerWearEur).toBeGreaterThan(0);
    expect(report.pairings[0].compatibilityScore).toBeGreaterThanOrEqual(
      report.pairings[report.pairings.length - 1].compatibilityScore,
    );
  });

  it('quantifies order-level CO2e, water savings, and merchant ROI', () => {
    const profile: AnthropometricProfile = {
      id: 'p1',
      name: 'Ref',
      heightCm: 175,
      shoulderWidthCm: 43,
      chestCm: 96,
      waistCm: 79,
      hipCm: 100,
      inseamCm: 81,
      armLengthCm: 62,
      asymmetryOffsetCm: 0,
      postureMode: 'standing',
      fitPreference: 'balanced',
      sensorySensitivity: 'standard',
      source: 'manual-tape',
      calibrationConfidence: 0.95,
      updatedAt: '2026-12-04T00:00:00.000Z',
    };
    const blazer = getGarmentBySku('ATL-001')!;
    const sim = simulateGarmentFit(blazer, profile);
    const impact = calculateOrderSustainabilityImpact(sim);

    // Honest logistics CO2e (0.85 kg/avoided return) & ~10% unresellable water fraction
    expect(impact.co2AvoidedKgPerOrder).toBeGreaterThan(0.04);
    expect(impact.co2AvoidedKgPerOrder).toBeLessThan(0.25);
    expect(impact.waterSavedLitersPerOrder).toBeGreaterThan(4);
    expect(impact.waterSavedLitersPerOrder).toBeLessThan(50);
    expect(impact.merchantMarginProtectedEurPerOrder).toBeGreaterThan(1);

    const roi = calculateMerchantRoi({
      monthlyOrders: 10000,
      averageOrderValueEur: 280,
      baselineReturnRatePct: 34,
    });
    expect(roi.returnsPreventedPerMonth).toBeGreaterThan(700);
    expect(roi.annualMarginSavedEur).toBeGreaterThan(200000);
    expect(roi.annualCo2AvoidedKg).toBeGreaterThan(7000);
  });

  it('prevents incompatible same-layer pairings (trouser x trouser, dress x trouser)', () => {
    const trouser = getGarmentBySku('ATL-005')!;
    const report = evaluateWardrobeIntegration(trouser, sampleCloset);
    // sampleCloset has 1 top + 2 trousers -> trouser should only pair with the 1 top!
    expect(report.pairings.length).toBe(1);
    expect(report.pairings[0].category).toBe('top');
  });

  it('handles empty closet gracefully without NaN or zero division', () => {
    const blazer = getGarmentBySku('ATL-001')!;
    const report = evaluateWardrobeIntegration(blazer, []);
    expect(report.pairings.length).toBe(0);
    expect(Number.isFinite(report.projectedCostPerWearEur)).toBe(true);
    expect(report.capsuleGapFilled).toContain('missing category');
  });

  it('scales merchant ROI linearly with order volume and caps projected return rate cleanly', () => {
    const small = calculateMerchantRoi({
      monthlyOrders: 1000,
      averageOrderValueEur: 200,
      baselineReturnRatePct: 30,
    });
    const large = calculateMerchantRoi({
      monthlyOrders: 10000,
      averageOrderValueEur: 200,
      baselineReturnRatePct: 30,
    });
    expect(large.returnsPreventedPerMonth).toBe(small.returnsPreventedPerMonth * 10);
    expect(small.projectedReturnRatePct).toBeLessThan(small.baselineReturnRatePct);
  });
});
