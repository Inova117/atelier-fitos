import { describe, expect, it } from 'vitest';
import {
  buildDeterministicStylistAdvice,
  getGarmentBySku,
  parseTechPackSizeChart,
  simulateGarmentFit,
  evaluateWardrobeIntegration,
  type AnthropometricProfile,
  type WardrobeItem,
} from '../src/index.js';

const baseMeta = {
  sku: 'TST-001',
  name: 'Architectural Wool Blazer',
  house: 'TEST HOUSE',
  category: 'outerwear' as const,
  silhouette: 'tailored' as const,
  priceEur: 320,
  colorName: 'Graphite',
  colorHex: '#2B2B29',
  composition: '100% Wool (310 GSM)',
  construction: 'structured-tailoring' as const,
  gsm: 310,
  weftStretchPct: 3.0,
};

describe('Brand Tech-Pack & Size-Chart Parser', () => {
  it('parses CSV cm size chart and interpolates missing extended XXS/XXL/3XL/4XL sizes', () => {
    const csv = `Size,Shoulder,Chest,Waist,Hip,Sleeve,Length
XS,40,92,82,94,60,70
S,41.5,97,87,99,61,72
M,43,102,92,104,62,74
L,44.5,108,98,110,63,76`;

    const res = parseTechPackSizeChart(csv, baseMeta);
    expect(res.formatDetected).toBe('csv');
    expect(res.unitDetected).toBe('cm');
    expect(res.parsedSizes).toEqual(['XS', 'S', 'M', 'L']);
    expect(res.interpolatedSizes).toContain('XXS');
    expect(res.interpolatedSizes).toContain('4XL');
    expect(res.garment.grading['4XL'].chestCm).toBeGreaterThan(res.garment.grading.L.chestCm);
    expect(res.garment.grading.XXS.chestCm).toBeLessThan(res.garment.grading.XS.chestCm);
  });

  it('auto-detects imperial inches in Markdown tables and converts accurately to cm', () => {
    const md = `| Size | Shoulder (in) | Chest (in) | Waist (in) | Hip (in) |
|---|---|---|---|---|
| S | 17.0 | 38.0 | 33.0 | 39.0 |
| M | 17.6 | 40.0 | 35.0 | 41.0 |
| L | 18.2 | 42.5 | 37.5 | 43.5 |`;

    const res = parseTechPackSizeChart(md, baseMeta);
    expect(res.formatDetected).toBe('markdown');
    expect(res.unitDetected).toBe('in');
    expect(res.garment.grading.M.chestCm).toBeCloseTo(101.6, 0);
    expect(res.warnings.some((w) => w.includes('inches'))).toBe(true);
  });

  it('parses JSON array tech-packs with EU/US size aliases', () => {
    const json = JSON.stringify([
      { size: 'EU 34', shoulder: 39.5, chest: 90, waist: 78, hip: 94 },
      { size: 'EU 38', shoulder: 42.5, chest: 100, waist: 88, hip: 104 },
      { size: 'EU 42', shoulder: 45.5, chest: 112, waist: 100, hip: 116 },
    ]);

    const res = parseTechPackSizeChart(json, baseMeta);
    expect(res.formatDetected).toBe('json');
    expect(res.parsedSizes).toEqual(['XS', 'M', 'XL']);
    expect(res.garment.grading.S.chestCm).toBeCloseTo(95, 0);
  });

  it('detects flat pit-to-pit half-measures (e.g. 52 cm) and doubles to full circumference', () => {
    const csv = `Size,Chest,Waist,Hip
S,49,44,50
M,52,47,53
L,55,50,56`;

    const res = parseTechPackSizeChart(csv, { ...baseMeta, unit: 'cm' });
    expect(res.garment.grading.M.chestCm).toBeCloseTo(104, 1);
    expect(res.warnings.some((w) => w.includes('half-measure'))).toBe(true);
  });

  it('handles measurement range strings like "96-100" cleanly', () => {
    const csv = `Size,Chest,Waist
S,90-94,76-80
M,96-100,82-86`;

    const res = parseTechPackSizeChart(csv, { ...baseMeta, unit: 'cm' });
    expect(res.garment.grading.S.chestCm).toBeCloseTo(92, 1);
    expect(res.garment.grading.M.chestCm).toBeCloseTo(98, 1);
  });

  it('rejects empty, malformed JSON, or headerless size charts cleanly', () => {
    expect(() => parseTechPackSizeChart('', baseMeta)).toThrow();
    expect(() => parseTechPackSizeChart('{bad json', baseMeta)).toThrow();
    expect(() => parseTechPackSizeChart('ColA,ColB\n1,2', baseMeta)).toThrow();
  });
});

describe('Deterministic Mathematical Stylist & Tailoring Advisor', () => {
  const profile: AnthropometricProfile = {
    id: 'p-adv',
    name: 'Elena Seated',
    heightCm: 165,
    shoulderWidthCm: 40.5,
    chestCm: 96,
    waistCm: 84,
    hipCm: 108,
    inseamCm: 74,
    armLengthCm: 59,
    asymmetryOffsetCm: 1.2,
    postureMode: 'seated',
    fitPreference: 'relaxed',
    sensorySensitivity: 'high',
    skinHex: '#D8B19C',
    source: 'hybrid',
    calibrationConfidence: 0.95,
    updatedAt: '2026-12-04T00:00:00.000Z',
  };

  const closet: WardrobeItem[] = [
    {
      id: 'w1',
      name: 'Graphite Virgin Wool Trouser',
      brand: 'Lemaire',
      category: 'trouser',
      silhouette: 'relaxed',
      colorName: 'Graphite',
      colorHex: '#333330',
      formality: 4,
      seasons: ['autumn', 'winter', 'spring'],
      priceEur: 420,
      wearCount: 25,
      fabricSummary: '100% Virgin Wool',
      createdAt: '2026-11-01T00:00:00.000Z',
    },
    {
      id: 'w2',
      name: 'Chalk Organic Tee',
      brand: 'COS',
      category: 'top',
      silhouette: 'relaxed',
      colorName: 'Chalk',
      colorHex: '#EFEBE2',
      formality: 2,
      seasons: ['spring', 'summer', 'autumn', 'winter'],
      priceEur: 55,
      wearCount: 40,
      fabricSummary: '100% Organic Cotton',
      createdAt: '2026-11-02T00:00:00.000Z',
    },
  ];

  it('produces grounded climate GSM advice for cold vs warm weather', () => {
    const coat = getGarmentBySku('ATL-008')!; // 490 GSM winter overcoat
    const sim = simulateGarmentFit(coat, profile);
    const ward = evaluateWardrobeIntegration(coat, closet);

    const coldAdvice = buildDeterministicStylistAdvice({
      question: 'Good for winter?',
      occasion: 'boardroom',
      ambientTempC: 4,
      garment: coat,
      profile,
      simulation: sim,
      wardrobe: closet,
      wardrobeReport: ward,
    });
    expect(coldAdvice.climateAssessment).toContain('490 GSM');
    expect(coldAdvice.climateAssessment.toLowerCase()).toContain('optimal cold-weather');

    const hotAdvice = buildDeterministicStylistAdvice({
      question: 'Good for summer?',
      occasion: 'daily-studio',
      ambientTempC: 29,
      garment: coat,
      profile,
      simulation: sim,
      wardrobe: closet,
      wardrobeReport: ward,
    });
    expect(hotAdvice.climateAssessment.toLowerCase()).toContain('exceeds ideal thermal comfort');
  });

  it('cites seated kinematics, ΔE00 closet looks, and exact tailoring prescriptions', () => {
    const jacket = getGarmentBySku('ATL-002')!;
    const sim = simulateGarmentFit(jacket, profile, { postureMode: 'seated' });
    const ward = evaluateWardrobeIntegration(jacket, closet);

    const advice = buildDeterministicStylistAdvice({
      question: 'How do I style this seated?',
      occasion: 'adaptive-all-day',
      ambientTempC: 17,
      garment: jacket,
      profile,
      simulation: sim,
      wardrobe: closet,
      wardrobeReport: ward,
    });

    expect(advice.tailoringPrescriptions.some((t) => t.includes('SEATED KINEMATICS'))).toBe(true);
    expect(advice.curatedLooks.length).toBeGreaterThanOrEqual(1);
    expect(advice.curatedLooks[0].rationale).toContain('ΔE₀₀');
    expect(advice.groundTruthPromptBlock).toContain('ATL-002');
    expect(advice.groundTruthPromptBlock).toContain('POSTURE'.toLowerCase());
  });
});
