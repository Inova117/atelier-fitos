import { describe, expect, it } from 'vitest';
import {
  EDITORIAL_CATALOG,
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

describe('XPBD Real-Time Cloth Physics Solver', () => {
  const blazer = EDITORIAL_CATALOG.find((g) => g.croquisType === 'blazer') ?? EDITORIAL_CATALOG[0];
  const silkDress = EDITORIAL_CATALOG.find((g) => g.fabric.construction === 'bias-cut') ?? EDITORIAL_CATALOG[2];

  it('drops stably under -9.81 m/s² gravity with zero NaNs and respects Stockman SDF collision', () => {
    const sim = simulateGarmentFit(blazer, BASE_PROFILE, { selectedSize: 'M', lengthVariant: 'regular' });
    const sdf = createTestBodySdf(BASE_PROFILE.chestCm, BASE_PROFILE.waistCm, BASE_PROFILE.hipCm);
    const solver = new XpbdClothSolver({
      garment: blazer,
      profile: BASE_PROFILE,
      simulation: sim,
      yStart: 0.62,
      yEnd: 1.35,
      radialSegs: 28,
      heightSegs: 18,
      bodySdf: sdf,
    });

    const initialHemY = solver.positions[1];
    let lastTel = solver.computeTelemetry();
    for (let i = 0; i < 35; i++) {
      lastTel = solver.step(1 / 60, 4);
    }

    expect(lastTel.isStable).toBe(true);
    expect(lastTel.stepCount).toBe(35);
    expect(solver.positions[1]).toBeLessThan(initialHemY);

    for (let i = 0; i < solver.vertexCount; i++) {
      if (solver.invMass[i] === 0) continue;
      // Only torso vertices collide against the elliptical torso SDF; sleeve vertices collide against arm capsules
      if (i >= (solver.heightSegs + 1) * solver.radialSegs) continue;
      const x = solver.positions[i * 3];
      const y = solver.positions[i * 3 + 1];
      const z = solver.positions[i * 3 + 2];
      const s = sdf(y);
      const sinT = Math.sin(Math.atan2(z, x));
      const zBio =
        Math.exp(-(((s.tNorm - 0.71) / 0.13) ** 2)) * Math.max(0, sinT) ** 2.2 * 0.022 -
        Math.exp(-(((s.tNorm - 0.48) / 0.14) ** 2)) * Math.max(0, -sinT) ** 3 * 0.015 +
        Math.exp(-(((s.tNorm - 0.2) / 0.13) ** 2)) * Math.max(0, -sinT) ** 2 * 0.019;
      const norm = Math.hypot(x / s.rx, z / Math.max(0.04, s.rz + zBio));
      expect(norm).toBeGreaterThanOrEqual(0.999);
    }
  });

  it('builds 3-panel sleeved topology for blazer, 3-panel bifurcated legs for trouser, and GSM-scaled motion impulse', () => {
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
      heightSegs: 16,
      bodySdf: sdf,
    });
    expect(blazerSolver.topology).toBe('sleeved-torso');
    expect(blazerSolver.panelCount).toBe(3);
    expect(blazerSolver.seamConstraintCount).toBeGreaterThanOrEqual(20);
    expect(blazerSolver.capsules.length).toBe(2);

    const trouserSolver = new XpbdClothSolver({
      garment: trouser,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.67,
      yEnd: 1.06,
      radialSegs: 24,
      heightSegs: 10,
      bodySdf: sdf,
    });
    expect(trouserSolver.topology).toBe('bifurcated-trouser');
    expect(trouserSolver.panelCount).toBe(3);
    expect(trouserSolver.seamConstraintCount).toBeGreaterThanOrEqual(24);
    expect(trouserSolver.capsules.length).toBe(2);
    let trTel = trouserSolver.computeTelemetry();
    for (let k = 0; k < 20; k++) trTel = trouserSolver.step(1 / 60, 4);
    expect(trTel.isStable).toBe(true);

    // GSM-scaled Motion Impulse: 130 GSM mulberry silk responds with higher kinetic energy than 490 GSM overcoat
    const silkSolver = new XpbdClothSolver({
      garment: silkDress,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.34,
      yEnd: 1.35,
      radialSegs: 24,
      heightSegs: 16,
      bodySdf: sdf,
    });
    const coatSolver = new XpbdClothSolver({
      garment: overcoat,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.34,
      yEnd: 1.35,
      radialSegs: 24,
      heightSegs: 16,
      bodySdf: sdf,
    });
    const silkImpulse = silkSolver.applyMotionImpulse(1.2);
    const coatImpulse = coatSolver.applyMotionImpulse(1.2);
    expect(silkSolver.topology).toBe('bias-dress');
    expect(silkImpulse.kineticEnergy / silkSolver.vertexCount).toBeGreaterThan(
      coatImpulse.kineticEnergy / coatSolver.vertexCount,
    );
  });

  it('derives heavier vertex mass (lower invMass) for high-GSM tailoring wool vs lightweight bias silk', () => {
    const sdf = createTestBodySdf(BASE_PROFILE.chestCm, BASE_PROFILE.waistCm, BASE_PROFILE.hipCm);
    const woolSolver = new XpbdClothSolver({
      garment: blazer,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.64,
      yEnd: 1.34,
      radialSegs: 24,
      heightSegs: 16,
      bodySdf: sdf,
    });
    const silkSolver = new XpbdClothSolver({
      garment: silkDress,
      profile: BASE_PROFILE,
      simulation: null,
      yStart: 0.64,
      yEnd: 1.34,
      radialSegs: 24,
      heightSegs: 16,
      bodySdf: sdf,
    });

    expect(blazer.fabric.gsm).toBeGreaterThan(silkDress.fabric.gsm);
    expect(woolSolver.invMass[0]).toBeLessThan(silkSolver.invMass[0]);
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
      radialSegs: 28,
      heightSegs: 18,
      bodySdf: sdf,
    });
    const looseSolver = new XpbdClothSolver({
      garment: blazer,
      profile: largeProfile,
      simulation: looseSim,
      yStart: 0.64,
      yEnd: 1.34,
      radialSegs: 28,
      heightSegs: 18,
      bodySdf: sdf,
    });

    let tightTel = tightSolver.computeTelemetry();
    let looseTel = looseSolver.computeTelemetry();
    for (let i = 0; i < 20; i++) {
      tightTel = tightSolver.step(1 / 60, 4);
      looseTel = looseSolver.step(1 / 60, 4);
    }

    expect(tightTel.isStable).toBe(true);
    expect(looseTel.isStable).toBe(true);
    expect(tightTel.maxStrainPct).toBeGreaterThan(looseTel.maxStrainPct);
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
      heightSegs: 14,
      bodySdf: sdf,
    });

    for (let i = 0; i < 10; i++) solver.step(1 / 60, 3);
    solver.reset();
    const tel = solver.computeTelemetry();
    expect(tel.stepCount).toBe(0);
    expect(solver.positions[1]).toBe(solver.initialPositions[1]);
    expect(solver.vertexStrain[0]).toBe(0);
  });
});

describe('Industrial 2D Flat Pattern Generator & SVG/DXF CAD Exporter', () => {
  const blazer = EDITORIAL_CATALOG.find((g) => g.croquisType === 'blazer') ?? EDITORIAL_CATALOG[0];
  const trouser = EDITORIAL_CATALOG.find((g) => g.category === 'trouser') ?? EDITORIAL_CATALOG[0];
  const biasDress = EDITORIAL_CATALOG.find((g) => g.fabric.construction === 'bias-cut') ?? EDITORIAL_CATALOG[0];

  it('generates front bodice, back bodice, and tailored sleeve with 1.5 cm outward seam allowance', () => {
    const bp = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });

    expect(bp.pieces.map((p) => p.id)).toEqual(['front-bodice', 'back-bodice', 'sleeve']);
    expect(bp.seamAllowanceCm).toBe(1.5);
    expect(bp.totalPatternAreaM2).toBeGreaterThan(0.5);
    expect(bp.estimatedBoltMetersAt150Cm).toBeGreaterThan(0.4);

    for (const piece of bp.pieces) {
      expect(piece.seamOutline.length).toBeGreaterThanOrEqual(20);
      expect(piece.cutOutline.length).toBe(piece.seamOutline.length);
      expect(polygonAreaCm2(piece.cutOutline)).toBeGreaterThan(polygonAreaCm2(piece.seamOutline));
    }
  });

  it('applies seated wheelchair anterior hem shortening (-4.5 cm) and posterior panel rise (+3.0 cm)', () => {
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

    expect(seated.pieces[0].heightCm).toBeLessThan(standing.pieces[0].heightCm);
    expect(seated.pieces[1].heightCm).toBeGreaterThan(standing.pieces[1].heightCm);
  });

  it('generates trouser front/back panels and true-bias 45° grainline for bias-cut silk', () => {
    const trBp = generateGarmentPatternBlueprint({
      garment: trouser,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'seated',
    });
    expect(trBp.pieces.map((p) => p.id)).toEqual(['front-trouser', 'back-trouser']);

    const dressBp = generateGarmentPatternBlueprint({
      garment: biasDress,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });
    expect(dressBp.pieces[0].grainAngleDeg).toBe(45);
  });

  it('exports valid 1:1 millimeter SVG and AutoCAD R12 ASCII DXF with named CAD layers', () => {
    const bp = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });

    const svg = exportPatternToSvgMm(bp);
    expect(svg).toContain('<?xml version="1.0"');
    expect(svg).toContain('mm"');
    expect(svg).toContain('ATELIER // FITOS');
    expect(svg).toContain('FRONT BODICE');

    const dxf = exportPatternToDxfR12(bp);
    expect(dxf.startsWith('0\nSECTION\n2\nHEADER')).toBe(true);
    expect(dxf).toContain('AC1009');
    expect(dxf).toContain('$INSUNITS');
    expect(dxf).toContain('SEAM_LINE');
    expect(dxf).toContain('CUT_LINE_15MM');
    expect(dxf).toContain('DARTS');
    expect(dxf).toContain('GRAINLINE');
    expect(dxf).toContain('POLYLINE');
    expect(dxf).toContain('SEQEND');
    expect(dxf.trimEnd().endsWith('EOF')).toBe(true);

    // Round-trip DXF R12 geometric & structural validation
    const report = validateDxfR12RoundTrip(dxf, bp);
    expect(report.valid).toBe(true);
    expect(report.acadVersion).toBe('AC1009');
    expect(report.units).toBe(4);
    expect(report.missingLayers).toEqual([]);
    expect(report.nanCoordinateCount).toBe(0);
    expect(report.closedPolylineCount).toBe(bp.pieces.length * 2);
    expect(report.areaDeltaPct).toBeLessThanOrEqual(1.0);

    // Corrupted DXF missing EOF must be rejected cleanly
    const broken = validateDxfR12RoundTrip(dxf.replace('EOF', ''), bp);
    expect(broken.valid).toBe(false);
    expect(broken.errors.some((e) => e.includes('EOF'))).toBe(true);

    // Printable HTML Tech-Pack generation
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
    expect(html).toContain(blazer.sku);
    expect(html).toContain('<svg');
  });
});
