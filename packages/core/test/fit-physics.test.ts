import { describe, expect, it } from 'vitest';
import { EDITORIAL_CATALOG, getGarmentBySku } from '../src/catalog.js';
import {
  computeCrossBrandMatrix,
  computeEffectiveBodyDimensions,
  simulateGarmentFit,
} from '../src/fit-physics.js';
import type { AnthropometricProfile } from '../src/types.js';

const baseProfile: AnthropometricProfile = {
  id: 'prof-test',
  name: 'Studio Reference',
  heightCm: 174,
  shoulderWidthCm: 42,
  chestCm: 94,
  waistCm: 76,
  hipCm: 98,
  inseamCm: 80,
  armLengthCm: 61,
  asymmetryOffsetCm: 0,
  postureMode: 'standing',
  fitPreference: 'balanced',
  sensorySensitivity: 'standard',
  skinHex: '#C6997B',
  source: 'cv-vision',
  calibrationConfidence: 0.92,
  updatedAt: '2026-12-04T00:00:00.000Z',
};

describe('Anisotropic Garment Fit Physics Engine', () => {
  it('flags critical tensile strain on a rigid non-stretch woven shirt when undersized and awards 0% return reduction', () => {
    const poplinShirt = getGarmentBySku('ATL-003')!;
    const simXS = simulateGarmentFit(poplinShirt, baseProfile, { selectedSize: 'XS' });
    const chestZone = simXS.zones.find((z) => z.zone === 'chest')!;
    expect(chestZone.status).toBe('critical_tension');
    expect(simXS.verdict).toBe('size_up_recommended');
    expect(simXS.returnReductionPct).toBe(0);
    expect(simXS.predictedReturnRiskPct).toBeGreaterThanOrEqual(simXS.baselineReturnRiskPct);
  });

  it('maps EU 38 = UK 10 accurately and derives honest measurement provenance score from source', () => {
    const blazer = getGarmentBySku('ATL-001')!;
    const tapeSim = simulateGarmentFit(blazer, { ...baseProfile, source: 'manual-tape', chestCm: 92, waistCm: 74, hipCm: 96, shoulderWidthCm: 41 });
    const cvSim = simulateGarmentFit(blazer, { ...baseProfile, source: 'cv-vision', calibrationConfidence: 0.78, chestCm: 92, waistCm: 74, hipCm: 96, shoulderWidthCm: 41 });

    expect(tapeSim.confidenceScore).toBeGreaterThan(cvSim.confidenceScore);
    expect(tapeSim.measurementProvenanceLabel).toContain('TAPE');
    expect(cvSim.measurementProvenanceLabel).toContain('CV');

    const mMatrix = computeCrossBrandMatrix(blazer, 'M');
    const euM = mMatrix.find((r) => r.brand.includes('EN 13402 (EU)'));
    const ukM = mMatrix.find((r) => r.brand.includes('UK'));
    expect(euM?.size).toBe('EU 38');
    expect(ukM?.size).toBe('UK 10');
  });

  it('never claims zero seam strain when any zone is flagged oversized_excess', () => {
    const blazer = getGarmentBySku('ATL-001')!;
    const oversizedProfile: AnthropometricProfile = {
      ...baseProfile,
      chestCm: 96,
      waistCm: 62,
      hipCm: 84,
      shoulderWidthCm: 43,
    };
    const sim = simulateGarmentFit(blazer, oversizedProfile, { selectedSize: 'M' });
    const hasExcess = sim.zones.some((z) => z.status === 'oversized_excess');
    if (hasExcess) {
      expect(sim.summary.toLowerCase()).not.toContain('zero seam strain');
    }
  });

  it('accommodates negative ease cleanly on high-stretch cashmere knit without false critical flags', () => {
    const sculptKnit = getGarmentBySku('ATL-006')!;
    const simM = simulateGarmentFit(sculptKnit, baseProfile, { selectedSize: 'M' });
    const chestZone = simM.zones.find((z) => z.zone === 'chest')!;
    expect(chestZone.hoopStrainPct).toBeGreaterThan(0);
    expect(chestZone.status).not.toBe('critical_tension');
    expect(simM.overallFitScore).toBeGreaterThanOrEqual(80);
  });

  it('applies proportional seated/wheelchair biomechanics (hip spread, waist ease, shortened back hem)', () => {
    const standing = computeEffectiveBodyDimensions(baseProfile, 'standing');
    const seated = computeEffectiveBodyDimensions(baseProfile, 'seated');

    expect(seated.hipCm).toBeGreaterThan(standing.hipCm + 4.0);
    expect(seated.waistCm).toBeGreaterThan(standing.waistCm + 1.8);
    expect(seated.seatedBackHemReductionCm).toBeGreaterThanOrEqual(4.0);
    expect(seated.seatedBackHemReductionCm).toBeLessThanOrEqual(6.0);
    expect(seated.trouserBackRiseGainCm).toBeGreaterThanOrEqual(4.0);
    expect(seated.lengthTargetCm).toBeLessThan(standing.lengthTargetCm - 3.9);
    expect(seated.adaptiveAdjustments.length).toBeGreaterThan(0);
  });

  it('produces valid recommendations across all 8 catalog garments with ISO/EN 13402 matrix & realistic 18-32% return reduction', () => {
    for (const garment of EDITORIAL_CATALOG) {
      const sim = simulateGarmentFit(garment, baseProfile);
      expect(sim.overallFitScore).toBeGreaterThanOrEqual(70);
      expect(sim.crossBrandMatrix.length).toBe(5);
      expect(sim.crossBrandMatrix[0].brand).toContain('EN 13402');
      expect(sim.returnReductionPct).toBeLessThanOrEqual(32.5);
      if (sim.zones.every((z) => z.status !== 'critical_tension')) {
        expect(sim.returnReductionPct).toBeGreaterThanOrEqual(18);
      }
    }
  });

  it('evaluates sensory comfort higher for adaptive flatlock silk-tencel jacket under high sensitivity', () => {
    const sensitiveProfile: AnthropometricProfile = {
      ...baseProfile,
      sensorySensitivity: 'high',
      postureMode: 'seated',
    };
    const adaptiveJacket = getGarmentBySku('ATL-002')!;
    const waxedTrench = getGarmentBySku('ATL-007')!;

    const simAdaptive = simulateGarmentFit(adaptiveJacket, sensitiveProfile);
    const simTrench = simulateGarmentFit(waxedTrench, sensitiveProfile);
    expect(simAdaptive.sensoryScore).toBeGreaterThan(simTrench.sensoryScore + 20);
  });

  it('recommends XXS Petite cleanly for a very petite frame', () => {
    const petiteProfile: AnthropometricProfile = {
      ...baseProfile,
      heightCm: 152,
      shoulderWidthCm: 36.2,
      chestCm: 80,
      waistCm: 62,
      hipCm: 86,
      inseamCm: 68,
      armLengthCm: 54,
    };
    const blazer = getGarmentBySku('ATL-001')!;
    const sim = simulateGarmentFit(blazer, petiteProfile);
    expect(['XXS', 'XS']).toContain(sim.recommendedSize);
    expect(sim.recommendedLength).toBe('petite');
  });

  it('recommends 3XL/4XL Tall cleanly for an extended tall frame without breaking math', () => {
    const extendedProfile: AnthropometricProfile = {
      ...baseProfile,
      heightCm: 192,
      shoulderWidthCm: 52.5,
      chestCm: 128,
      waistCm: 114,
      hipCm: 132,
      inseamCm: 90,
      armLengthCm: 68,
    };
    const blazer = getGarmentBySku('ATL-001')!;
    const sim = simulateGarmentFit(blazer, extendedProfile);
    expect(['XXL', '3XL', '4XL']).toContain(sim.recommendedSize);
    expect(sim.recommendedLength).toBe('tall');
    expect(sim.overallFitScore).toBeGreaterThanOrEqual(75);
  });

  it('applies asymmetry envelope and logs explicit adaptive note when asymmetry >= 0.8 cm', () => {
    const asymProfile: AnthropometricProfile = {
      ...baseProfile,
      asymmetryOffsetCm: 2.4,
    };
    const eff = computeEffectiveBodyDimensions(asymProfile);
    expect(eff.shoulderCm).toBeGreaterThan(baseProfile.shoulderWidthCm + 1.2);
    expect(eff.adaptiveAdjustments.some((a) => a.includes('Asymmetry compensation'))).toBe(true);
  });

  it('warns about wheelchair cushion drape clearance on longline coats in seated mode', () => {
    const coat = getGarmentBySku('ATL-008')!;
    const sim = simulateGarmentFit(coat, baseProfile, { postureMode: 'seated' });
    expect(sim.adaptiveNotes.some((n) => n.toLowerCase().includes('wheelchair clearance'))).toBe(true);
  });

  it('shifts recommended ease when switching fitPreference from tailored to relaxed', () => {
    const shirt = getGarmentBySku('ATL-003')!;
    const simTailored = simulateGarmentFit(shirt, { ...baseProfile, fitPreference: 'tailored' }, { selectedSize: 'M' });
    const simRelaxed = simulateGarmentFit(shirt, { ...baseProfile, fitPreference: 'relaxed' }, { selectedSize: 'M' });
    const chestT = simTailored.zones.find((z) => z.zone === 'chest')!;
    const chestR = simRelaxed.zones.find((z) => z.zone === 'chest')!;
    expect(chestR.targetEaseRangeCm[0]).toBeGreaterThan(chestT.targetEaseRangeCm[0]);
  });

  it('flags trouser waist ease > 8 cm as oversized_excess and never claims zero seam strain when strain > 0.1%', () => {
    const trouser = getGarmentBySku('ATL-005')!;
    const looseTrouserSim = simulateGarmentFit(trouser, { ...baseProfile, waistCm: 73, hipCm: 98 }, { selectedSize: 'L' });
    const waistZone = looseTrouserSim.zones.find((z) => z.zone === 'waist')!;
    expect(waistZone.easeDeltaCm).toBeGreaterThan(8.0);
    expect(waistZone.status).toBe('oversized_excess');

    const sculptKnit = getGarmentBySku('ATL-006')!;
    const knitSim = simulateGarmentFit(sculptKnit, baseProfile, { selectedSize: 'M' });
    if (knitSim.zones.some((z) => z.hoopStrainPct > 0.1)) {
      expect(knitSim.summary.toLowerCase()).not.toContain('zero seam strain');
    }
  });

  it('evaluates trousers solely on waist, hip, and length (no shoulder/chest/sleeve zones)', () => {
    const trouser = getGarmentBySku('ATL-005')!;
    const sim = simulateGarmentFit(trouser, baseProfile);
    const zoneNames = sim.zones.map((z) => z.zone);
    expect(zoneNames).toEqual(['waist', 'hip', 'length']);
  });

  it('flags shrinkage care warning on high-shrinkage natural fibers (>= 2%)', () => {
    const shirt = getGarmentBySku('ATL-003')!; // 2.2% Supima shrinkage
    const sim = simulateGarmentFit(shirt, baseProfile);
    expect(sim.riskFlags.some((f) => f.includes('FABRIC CARE'))).toBe(true);
  });
});
