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

describe('Pattern-Driven Sewn Multi-Panel XPBD Real-Time Cloth Physics Solver', () => {
  const blazer = EDITORIAL_CATALOG.find((g) => g.croquisType === 'blazer') ?? EDITORIAL_CATALOG[0];
  const silkDress = EDITORIAL_CATALOG.find((g) => g.fabric.construction === 'bias-cut') ?? EDITORIAL_CATALOG[3];

  it('builds 3D cloth directly from PatternPiece.seamOutline and drops stably with spatial-hash self-collision', () => {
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

    expect(solver.patternDriven).toBe(true);
    expect(solver.blueprint.sku).toBe(blazer.sku);
    expect(solver.patternPieceIds).toContain('front-bodice');
    expect(solver.patternPieceIds).toContain('back-bodice');
    expect(solver.patternPieceIds).toContain('top-sleeve');
    expect(solver.patternPieceIds).toContain('under-sleeve');

    const initialHemY = solver.positions[1];
    let lastTel = solver.computeTelemetry();
    for (let i = 0; i < 25; i++) {
      lastTel = solver.step(1 / 60, 4); // 100 substeps
    }

    expect(lastTel.isStable).toBe(true);
    expect(lastTel.patternDriven).toBe(true);
    expect(lastTel.stepCount).toBe(25);
    expect(solver.positions[1]).toBeLessThan(initialHemY);
    expect(typeof lastTel.selfCollisionCount).toBe('number');
  });

  it('builds 5-panel blazer & seamless 4-panel continuous bifurcated trouser directly from pattern blocks', () => {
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
    expect(trouserSolver.patternDriven).toBe(true);
    expect(trouserSolver.patternPieceIds).toEqual(['front-trouser', 'back-trouser']);
    expect(trouserSolver.panelCount).toBe(4); // 4 continuous waist-to-hem panels (zero hip cut!)
    expect(trouserSolver.seamConstraintCount).toBeGreaterThanOrEqual(60);
    expect(trouserSolver.capsules.length).toBe(2);
    let trTel = trouserSolver.computeTelemetry();
    for (let k = 0; k < 25; k++) trTel = trouserSolver.step(1 / 60, 4);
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
    expect(solver.vertexStrain[0]).toBe(0);
    const tel = solver.computeTelemetry();
    expect(tel.stepCount).toBe(0);
    expect(solver.positions[1]).toBe(solver.initialPositions[1]);
    expect(solver.vertexStrain[0]).toBeLessThan(0.015);
  });
});

describe('Realistic Tailoring 2D Pattern Blocks, Seam Matching & AAMA BLOCKS+INSERT DXF', () => {
  const blazer = EDITORIAL_CATALOG.find((g) => g.croquisType === 'blazer') ?? EDITORIAL_CATALOG[0];
  const trouser = EDITORIAL_CATALOG.find((g) => g.category === 'trouser') ?? EDITORIAL_CATALOG[4];
  const biasDress = EDITORIAL_CATALOG.find((g) => g.fabric.construction === 'bias-cut') ?? EDITORIAL_CATALOG[3];

  it('drafts realistic Size M jacket proportions, true 2-piece sleeve + facing + under-collar & organic 2.5–4.5cm ease XXS–4XL', () => {
    const bpM = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: BASE_PROFILE,
      size: 'M',
      lengthVariant: 'regular',
      postureMode: 'standing',
    });

    expect(bpM.pieces.map((p) => p.id)).toEqual([
      'front-bodice',
      'back-bodice',
      'front-facing',
      'top-sleeve',
      'under-sleeve',
      'top-collar',
      'under-collar',
    ]);
    // Authentic Size M tailored jacket proportions + 7-9 cm lapel + 25-28 cm cuff
    expect(bpM.armholeArcCm!).toBeGreaterThanOrEqual(46.0);
    expect(bpM.armholeArcCm!).toBeLessThanOrEqual(48.0);
    expect(bpM.bicepWidthCm!).toBeGreaterThanOrEqual(35.0);
    expect(bpM.bicepWidthCm!).toBeLessThanOrEqual(38.0);
    expect(bpM.sleeveCapHeightCm!).toBeGreaterThanOrEqual(15.0);
    expect(bpM.sleeveCapHeightCm!).toBeLessThanOrEqual(17.0);

    const frontM = bpM.pieces.find((p) => p.id === 'front-bodice')!;
    const topSlM = bpM.pieces.find((p) => p.id === 'top-sleeve')!;
    const underSlM = bpM.pieces.find((p) => p.id === 'under-sleeve')!;
    const cuffM = (topSlM.seamMetrics.cuffWidthCm ?? 0) + (underSlM.seamMetrics.cuffWidthCm ?? 0);
    expect(cuffM).toBeGreaterThanOrEqual(25.0);
    expect(cuffM).toBeLessThanOrEqual(28.0);
    expect(frontM.seamMetrics.lapelWidthCm!).toBeGreaterThanOrEqual(7.0);
    expect(frontM.seamMetrics.lapelWidthCm!).toBeLessThanOrEqual(9.0);

    // Non-circular organic sleeve cap ease, cuff width, collar-to-neckline & < 0.2 cm seam matching across XXS–4XL
    const eases: number[] = [];
    for (const sz of SIZE_ORDER) {
      const bp = generateGarmentPatternBlueprint({
        garment: blazer,
        profile: BASE_PROFILE,
        size: sz,
        lengthVariant: 'regular',
        postureMode: 'standing',
      });
      expect(bp.sleeveCapEaseCm).not.toBeNull();
      expect(bp.sleeveCapEaseCm!).toBeGreaterThanOrEqual(2.5);
      expect(bp.sleeveCapEaseCm!).toBeLessThanOrEqual(4.5);
      eases.push(bp.sleeveCapEaseCm!);

      const front = bp.pieces.find((p) => p.id === 'front-bodice')!;
      const back = bp.pieces.find((p) => p.id === 'back-bodice')!;
      const topSl = bp.pieces.find((p) => p.id === 'top-sleeve')!;
      const underSl = bp.pieces.find((p) => p.id === 'under-sleeve')!;
      const topCollar = bp.pieces.find((p) => p.id === 'top-collar')!;
      const underCollar = bp.pieces.find((p) => p.id === 'under-collar')!;

      const cuffCirc = (topSl.seamMetrics.cuffWidthCm ?? 0) + (underSl.seamMetrics.cuffWidthCm ?? 0);
      if (sz !== 'XXS') expect(cuffCirc).toBeGreaterThanOrEqual(23.0);

      const measuredHalfNeck = (front.seamMetrics.necklineArcCm ?? 0) + (back.seamMetrics.necklineArcCm ?? 0);
      expect(Math.abs((topCollar.seamMetrics.necklineArcCm ?? 0) - measuredHalfNeck)).toBeLessThan(0.2);
      expect(Math.abs((underCollar.seamMetrics.necklineArcCm ?? 0) - measuredHalfNeck)).toBeLessThan(0.2);
      // Collar CB notch sits at fold edge (x=0) & shoulder-point notch aligns to back neckline
      expect(topCollar.notches.find((n) => n.label === 'CB_TOP_COLLAR')?.position.x).toBe(0);
      expect(topCollar.notches.some((n) => n.label === 'TOP_COLLAR_SHOULDER')).toBe(true);

      expect(Math.abs((front.seamMetrics.sideSeamCm ?? 0) - (back.seamMetrics.sideSeamCm ?? 0))).toBeLessThan(0.2);
      // Authentic +0.8 cm Savile Row back-shoulder ease (back shoulder eased into front shoulder seam)
      const shEase = (back.seamMetrics.shoulderSeamCm ?? 0) - (front.seamMetrics.shoulderSeamCm ?? 0);
      expect(shEase).toBeGreaterThanOrEqual(0.6);
      expect(shEase).toBeLessThanOrEqual(1.0);
      expect(Math.abs((topSl.seamMetrics.forearmSeamCm ?? 0) - (underSl.seamMetrics.forearmSeamCm ?? 0))).toBeLessThan(0.2);
      expect(Math.abs((topSl.seamMetrics.hindarmSeamCm ?? 0) - (underSl.seamMetrics.hindarmSeamCm ?? 0))).toBeLessThan(0.2);

      for (const piece of bp.pieces) {
        expect(polygonAreaCm2(piece.cutOutline)).toBeGreaterThan(polygonAreaCm2(piece.seamOutline));
      }
    }
    // Verify ease grades organically rather than being hard-solved to a single constant
    expect(Math.max(...eases) - Math.min(...eases)).toBeGreaterThan(0.3);
  });

  it('curves seated blazer back hem (-4 to -6cm at CB) with matching side seams & matches trouser outseam/inseam/waistband', () => {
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

    const frontSeated = seated.pieces.find((p) => p.id === 'front-bodice')!;
    const backSeated = seated.pieces.find((p) => p.id === 'back-bodice')!;
    const backStanding = standing.pieces.find((p) => p.id === 'back-bodice')!;

    // Curved seated back hem shortens CB by -4 to -6 cm while meeting front side seam identically (< 0.2 cm!)
    const cbReduction = (backStanding.seamMetrics.centerBackLengthCm ?? 0) - (backSeated.seamMetrics.centerBackLengthCm ?? 0);
    expect(cbReduction).toBeGreaterThanOrEqual(4.0);
    expect(cbReduction).toBeLessThanOrEqual(6.0);
    expect(Math.abs((frontSeated.seamMetrics.sideSeamCm ?? 0) - (backSeated.seamMetrics.sideSeamCm ?? 0))).toBeLessThan(0.2);

    // Trousers: 2 real front pleats + waistband + fly-shield + exact outseam/inseam/waistband matching standing & seated!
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

    for (const tbp of [trStanding, trSeated]) {
      expect(tbp.pieces.map((p) => p.id)).toEqual(['front-trouser', 'back-trouser', 'waistband', 'fly-shield']);
      const ft = tbp.pieces.find((p) => p.id === 'front-trouser')!;
      const bt = tbp.pieces.find((p) => p.id === 'back-trouser')!;
      const wb = tbp.pieces.find((p) => p.id === 'waistband')!;
      expect(ft.darts.length).toBe(0); // Pleats drafted as proper parallel fold lines + notches (NOT V-darts!)
      expect(ft.seamMetrics.pleatCount).toBe(2);
      expect(ft.seamMetrics.pleatIntakeCm).toBe(3.5);
      expect(ft.notches.some((n) => n.label === 'PLEAT_1_LEFT')).toBe(true);
      expect(ft.notches.some((n) => n.label === 'PLEAT_2_RIGHT')).toBe(true);
      expect(Math.abs((ft.seamMetrics.outseamCm ?? 0) - (bt.seamMetrics.outseamCm ?? 0))).toBeLessThan(0.2);
      expect(Math.abs((ft.seamMetrics.inseamCm ?? 0) - (bt.seamMetrics.inseamCm ?? 0))).toBeLessThan(0.2);
      const stitchedWaist = 2 * ((ft.seamMetrics.waistFinishedCm ?? 0) + (bt.seamMetrics.waistFinishedCm ?? 0));
      expect(Math.abs((wb.seamMetrics.waistFinishedCm ?? 0) - stitchedWaist)).toBeLessThan(0.2);
    }

    const stBackRise = trStanding.pieces.find((p) => p.id === 'back-trouser')!.seamMetrics.centerBackRiseCm ?? 0;
    const seBackRise = trSeated.pieces.find((p) => p.id === 'back-trouser')!.seamMetrics.centerBackRiseCm ?? 0;
    expect(seBackRise).toBeGreaterThan(stBackRise + 3.5);
  });

  it('exports true AAMA/ASTM D6673 AutoCAD R12 DXF with per-piece BLOCKS + INSERT, notches & ±1% area round-trip', () => {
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
    expect(dxf).toContain('BLOCKS\n0\nBLOCK');
    expect(dxf).toContain('ENTITIES\n0\nINSERT');
    expect(dxf).not.toContain('$INSUNITS'); // Strict AutoCAD R12 AC1009 compliance
    expect(/[^\t\n\r -~]/.test(dxf)).toBe(false); // Pure 7-bit ASCII
    expect((dxf.match(/\nBLOCK\n/g) ?? []).length).toBe(bp.pieces.length);
    expect((dxf.match(/\nENDBLK\n/g) ?? []).length).toBe(bp.pieces.length);
    expect((dxf.match(/\nINSERT\n/g) ?? []).length).toBe(bp.pieces.length);

    const report = validateDxfR12RoundTrip(dxf, bp);
    expect(report.valid).toBe(true);
    expect(report.standard).toBe('AAMA/ASTM-D6673-R12');
    expect(report.hasBlocksSection).toBe(true);
    expect(report.blockCount).toBe(bp.pieces.length);
    expect(report.insertCount).toBe(bp.pieces.length);
    expect(report.insertedBlockNames).toEqual(report.blockNames);
    expect(report.acadVersion).toBe('AC1009');
    expect(report.units).toBe(4);
    expect(report.missingLayers).toEqual([]);
    expect(report.notchCount).toBeGreaterThanOrEqual(8);
    expect(report.drillPointCount).toBeGreaterThanOrEqual(7);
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
