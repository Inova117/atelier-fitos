import { describe, expect, it } from 'vitest';
import {
  EDITORIAL_CATALOG,
  SIZE_ORDER,
  XpbdClothSolver,
  calculateOrderSustainabilityImpact,
  exportPatternToDxfR12,
  exportPatternToSvgMm,
  generateGarmentPatternBlueprint,
  generatePrintableTechPackHtml,
  polygonAreaCm2,
  simulateGarmentFit,
  validateDxfR12RoundTrip,
  type AnthropometricProfile,
  type BodySdfSampler,
} from '../src/index.js';

const BASE_PROFILE: AnthropometricProfile = {
  id: 'test-camille',
  name: 'Camille Laurent',
  heightCm: 171,
  shoulderWidthCm: 41.2,
  chestCm: 92,
  waistCm: 73,
  hipCm: 99,
  inseamCm: 80,
  armLengthCm: 60.5,
  asymmetryOffsetCm: 0.6,
  postureMode: 'standing',
  fitPreference: 'balanced',
  sensorySensitivity: 'standard',
  skinHex: '#D8B197',
  source: 'manual-tape',
  calibrationConfidence: 0.96,
  updatedAt: '2026-04-18T12:00:00.000Z',
};

function createTestBodySdf(chestCm: number, waistCm: number, hipCm: number): BodySdfSampler {
  const rxAt = (circCm: number) => circCm / (Math.PI * 100 * 1.72);
  const rzAt = (circCm: number) => rxAt(circCm) * 0.72;
  return (y: number) => {
    const tNorm = Math.max(0, Math.min(1, (y - 0.68) / 0.76));
    const circ =
      tNorm < 0.45
        ? hipCm + (waistCm - hipCm) * (tNorm / 0.45)
        : waistCm + (chestCm - waistCm) * ((tNorm - 0.45) / 0.55);
    return { rx: rxAt(circ), rz: rzAt(circ), asymX: 0, tNorm };
  };
}

describe('Sewn Multi-Panel XPBD Real-Time Cloth Physics Solver', () => {
  const blazer = EDITORIAL_CATALOG.find((g) => g.croquisType === 'blazer') ?? EDITORIAL_CATALOG[0];
  const silkDress = EDITORIAL_CATALOG.find((g) => g.fabric.construction === 'bias-cut') ?? EDITORIAL_CATALOG[3];

  it('drops stably under -9.81 m/s² gravity with spatial-hash self-collision and zero NaNs', () => {
    const sim = simulateGarmentFit(blazer, BASE_PROFILE, { selectedSize: 'M', lengthVariant: 'regular' });
    const sdf = createTestBodySdf(BASE_PROFILE.chestCm, BASE_PROFILE.waistCm, BASE_PROFILE.hipCm);
    const solver = new XpbdClothSolver({
      garment: blazer,
      profile: BASE_PROFILE,
      simulation: sim,
      yStart: 0.62,
      yEnd: 1.35,
      radialSegs: 28,
      heightSegs: 16,
      bodySdf: sdf,
    });

    const initialHemY = solver.positions[1];
    let lastTel = solver.computeTelemetry();
    for (let i = 0; i < 30; i++) {
      lastTel = solver.step(1 / 60, 4);
    }

    expect(lastTel.isStable).toBe(true);
    expect(lastTel.stepCount).toBe(30);
    expect(solver.positions[1]).toBeLessThan(initialHemY);
    expect(typeof lastTel.selfCollisionCount).toBe('number');
  });

  it('sews 5 panels for blazer (Front-L/R, Back, 2 Sleeves), 5 panels for trouser, and applies GSM motion impulse', () => {
    const trouser = EDITORIAL_CATALOG.find((g) => g.category === 'trouser') ?? EDITORIAL_CATALOG[4];
    const overcoat = EDITORIAL_CATALOG.find((g) => g.croquisType === 'coat') ?? EDITORIAL_CATALOG[7];
    const sdf = createTestBodySdf(BASE_PROFILE.chestCm, BASE_PROFILE.waistCm, BASE_PROFILE.hipCm);

    const blazerSolver = new XpbdClothSolver({
      garment: blazer,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.62,
      yEnd: 1.35,
      radialSegs: 24,
      heightSegs: 14,
      bodySdf: sdf,
    });
    expect(blazerSolver.topology).toBe('sleeved-torso');
    expect(blazerSolver.panelCount).toBe(5);
    expect(blazerSolver.seamConstraintCount).toBeGreaterThanOrEqual(45);
    expect(blazerSolver.capsules.length).toBe(2);

    const trouserSolver = new XpbdClothSolver({
      garment: trouser,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.68,
      yEnd: 1.06,
      radialSegs: 24,
      heightSegs: 10,
      bodySdf: sdf,
    });
    expect(trouserSolver.topology).toBe('bifurcated-trouser');
    expect(trouserSolver.panelCount).toBe(5);
    expect(trouserSolver.capsules.length).toBe(2);
    let trTel = trouserSolver.computeTelemetry();
    for (let k = 0; k < 20; k++) trTel = trouserSolver.step(1 / 60, 4);
    expect(trTel.isStable).toBe(true);

    const silkSolver = new XpbdClothSolver({
      garment: silkDress,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.34,
      yEnd: 1.35,
      radialSegs: 24,
      heightSegs: 14,
      bodySdf: sdf,
    });
    const coatSolver = new XpbdClothSolver({
      garment: overcoat,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.34,
      yEnd: 1.35,
      radialSegs: 24,
      heightSegs: 14,
      bodySdf: sdf,
    });
    const silkImpulse = silkSolver.applyMotionImpulse(1.2);
    const coatImpulse = coatSolver.applyMotionImpulse(1.2);
    expect(silkSolver.topology).toBe('bias-dress');
    expect(silkImpulse.kineticEnergy / silkSolver.vertexCount).toBeGreaterThan(
      coatImpulse.kineticEnergy / coatSolver.vertexCount,
    );
  });

  it('registers strictly higher mechanical spring strain on undersized negative-ease garments vs oversized', () => {
    const largeProfile: AnthropometricProfile = {
      ...BASE_PROFILE,
      chestCm: 114,
      waistCm: 99,
      hipCm: 120,
      shoulderWidthCm: 46.5,
    };
    const sdf = createTestBodySdf(largeProfile.chestCm, largeProfile.waistCm, largeProfile.hipCm);
    const tightSim = simulateGarmentFit(blazer, largeProfile, { selectedSize: 'XXS', lengthVariant: 'regular' });
    const looseSim = simulateGarmentFit(blazer, largeProfile, { selectedSize: '3XL', lengthVariant: 'regular' });

    const tightSolver = new XpbdClothSolver({
      garment: blazer,
      profile: largeProfile,
      simulation: tightSim,
      yStart: 0.64,
      yEnd: 1.34,
      radialSegs: 24,
      heightSegs: 14,
      bodySdf: sdf,
    });
    const looseSolver = new XpbdClothSolver({
      garment: blazer,
      profile: largeProfile,
      simulation: looseSim,
      yStart: 0.64,
      yEnd: 1.34,
      radialSegs: 24,
      heightSegs: 14,
      bodySdf: sdf,
    });

    let tightTel = tightSolver.computeTelemetry();
    let looseTel = looseSolver.computeTelemetry();
    for (let i = 0; i < 18; i++) {
      tightTel = tightSolver.step(1 / 60, 4);
      looseTel = looseSolver.step(1 / 60, 4);
    }

    expect(tightTel.isStable).toBe(true);
    expect(looseTel.isStable).toBe(true);
    expect(tightTel.avgStrainPct).toBeGreaterThan(looseTel.avgStrainPct);
  });

  it('resets positions, strain, and stepCount cleanly on reset()', () => {
    const sdf = createTestBodySdf(BASE_PROFILE.chestCm, BASE_PROFILE.waistCm, BASE_PROFILE.hipCm);
    const solver = new XpbdClothSolver({
      garment: blazer,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.64,
      yEnd: 1.34,
      radialSegs: 20,
      heightSegs: 12,
      bodySdf: sdf,
    });

    for (let i = 0; i < 8; i++) solver.step(1 / 60, 3);
    solver.reset();
    const tel = solver.computeTelemetry();
    expect(tel.stepCount).toBe(0);
    expect(solver.positions[1]).toBe(solver.initialPositions[1]);
    expect(solver.vertexStrain[0]).toBeLessThan(1e-5);
  });
});

describe('Sewable Tailoring 2D Pattern Blocks & AAMA/ASTM D6673 DXF Exporter', () => {
  const blazer = EDITORIAL_CATALOG.find((g) => g.croquisType === 'blazer') ?? EDITORIAL_CATALOG[0];
  const trouser = EDITORIAL_CATALOG.find((g) => g.category === 'trouser') ?? EDITORIAL_CATALOG[4];
  const biasDress = EDITORIAL_CATALOG.find((g) => g.fabric.construction === 'bias-cut') ?? EDITORIAL_CATALOG[3];

  it('enforces real tailoring sleeve cap ease (2.5–4.5 cm) across ALL graded sizes XXS through 4XL', () => {
    for (const sz of SIZE_ORDER) {
      const bp = generateGarmentPatternBlueprint({
        garment: blazer,
        profile: BASE_PROFILE,
        size: sz,
        lengthVariant: 'regular',
        postureMode: 'standing',
      });
      expect(bp.pieces.map((p) => p.id)).toEqual(['front-bodice', 'back-bodice', 'sleeve', 'collar']);
      expect(bp.sleeveCapEaseCm).not.toBeNull();
      expect(bp.sleeveCapEaseCm!).toBeGreaterThanOrEqual(2.5);
      expect(bp.sleeveCapEaseCm!).toBeLessThanOrEqual(4.5);

      for (const piece of bp.pieces) {
        expect(polygonAreaCm2(piece.cutOutline)).toBeGreaterThan(polygonAreaCm2(piece.seamOutline));
      }
    }
  });

  it('correctly SHORTENS seated wheelchair outerwear back hem (-4 to -6 cm) and raises seated trouser back rise', () => {
    const standing = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });
    const seated = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'seated',
    });

    // Wheelchair outerwear MUST shorten back hem by -4 to -6 cm so wearer never sits on bunched wool
    const backDelta = standing.pieces[1].heightCm - seated.pieces[1].heightCm;
    expect(backDelta).toBeGreaterThanOrEqual(4.0);
    expect(backDelta).toBeLessThanOrEqual(6.0);
    expect(seated.pieces[0].heightCm).toBeLessThan(standing.pieces[0].heightCm);

    const trStanding = generateGarmentPatternBlueprint({
      garment: trouser,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });
    const trSeated = generateGarmentPatternBlueprint({
      garment: trouser,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'seated',
    });
    expect(trSeated.pieces[1].heightCm).toBeGreaterThan(trStanding.pieces[1].heightCm + 2.5);
  });

  it('exports AAMA/ASTM D6673 AutoCAD R12 DXF with Layer 4 notches, Layer 13 drill points & ±1% area round-trip pass', () => {
    const bp = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });

    const svg = exportPatternToSvgMm(bp);
    expect(svg).toContain('AAMA/ASTM D6673');
    expect(svg).toContain('mm"');

    const dxf = exportPatternToDxfR12(bp);
    const report = validateDxfR12RoundTrip(dxf, bp);
    expect(report.valid).toBe(true);
    expect(report.standard).toBe('AAMA/ASTM-D6673-R12');
    expect(report.acadVersion).toBe('AC1009');
    expect(report.units).toBe(4);
    expect(report.missingLayers).toEqual([]);
    expect(report.notchCount).toBeGreaterThanOrEqual(4);
    expect(report.drillPointCount).toBeGreaterThanOrEqual(4);
    expect(report.nanCoordinateCount).toBe(0);
    expect(report.closedPolylineCount).toBe(bp.pieces.length * 2);
    expect(report.areaDeltaPct).toBeLessThanOrEqual(1.0);

    const broken = validateDxfR12RoundTrip(dxf.replace('EOF', ''), bp);
    expect(broken.valid).toBe(false);

    const dressBp = generateGarmentPatternBlueprint({
      garment: biasDress,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });
    expect(dressBp.pieces[0].grainAngleDeg).toBe(45);

    const sim = simulateGarmentFit(blazer, BASE_PROFILE, { selectedSize: 'M', lengthVariant: 'regular' });
    const sust = calculateOrderSustainabilityImpact(sim);
    const html = generatePrintableTechPackHtml({
      garment: blazer,
      profile: BASE_PROFILE,
      blueprint: bp,
      dxfValidation: report,
      simulation: sim,
      sustainability: sust,
    });
    expect(html).toContain('@media print');
    expect(html).toContain('DXF R12 VERIFIED');
  });
});
