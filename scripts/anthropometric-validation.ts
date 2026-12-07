import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  CO2_KG_PER_AVOIDED_RETURN,
  EDITORIAL_CATALOG,
  SIZE_ORDER,
  XpbdClothSolver,
  calculateOrderSustainabilityImpact,
  classifyIsoBodyChartSize,
  exportPatternToDxfR12,
  generateGarmentPatternBlueprint,
  recommendLengthVariant,
  simulateGarmentFit,
  validateDxfR12RoundTrip,
  type AnthropometricProfile,
  type BodySdfSampler,
  type SizeCode,
} from '../packages/core/src/index.js';
import { computeAgreementStats, formatValidationMarkdown } from './validation-report.js';

interface RealAnsurSubject {
  subjectId: string;
  sex: 'Female' | 'Male';
  heightCm: number;
  shoulderWidthCm: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  inseamCm: number;
  armLengthCm: number;
}

interface RealAnsurDataset {
  dataset: string;
  sourceUrls: { female: string; male: string };
  sha256: { femaleCsv: string; maleCsv: string };
  count: number;
  femaleCount: number;
  maleCount: number;
  subjects: RealAnsurSubject[];
}

const r1 = (v: number) => Number(v.toFixed(1));
const r2 = (v: number) => Number(v.toFixed(2));
const r3 = (v: number) => Number(v.toFixed(3));
const percentile = (sorted: number[], p: number) =>
  sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)))];

function loadRealAnsurProfiles(): { dataset: RealAnsurDataset; profiles: Array<AnthropometricProfile & { sex: 'Female' | 'Male' }> } {
  const dataset = JSON.parse(readFileSync(resolve('data/ansur2-real-sample.json'), 'utf8')) as RealAnsurDataset;
  const skinPalette = ['#F2D6C3', '#DFB699', '#C6997B', '#A67858', '#7D543B', '#543827'];
  const profiles = dataset.subjects.map((s, i) => ({
    id: s.subjectId,
    name: `${s.subjectId} (${s.sex})`,
    sex: s.sex,
    heightCm: s.heightCm,
    shoulderWidthCm: s.shoulderWidthCm,
    chestCm: s.chestCm,
    waistCm: s.waistCm,
    hipCm: s.hipCm,
    inseamCm: s.inseamCm,
    armLengthCm: s.armLengthCm,
    asymmetryOffsetCm: i % 5 === 0 ? 1.6 : 0.4,
    postureMode: (i % 4 === 0 ? 'seated' : 'standing') as 'standing' | 'seated',
    fitPreference: (i % 3 === 1 ? 'tailored' : i % 3 === 2 ? 'relaxed' : 'balanced') as 'tailored' | 'balanced' | 'relaxed',
    sensorySensitivity: (i % 5 === 0 ? 'high' : 'standard') as 'standard' | 'high',
    skinHex: skinPalette[i % skinPalette.length],
    source: 'manual-tape' as const,
    calibrationConfidence: 0.96,
    updatedAt: '2026-04-18T00:00:00.000Z',
  }));
  return { dataset, profiles };
}

function createAnatomicalBodySdf(p: AnthropometricProfile): BodySdfSampler {
  const axesFor = (circCm: number, ratioZ: number) => {
    const rx = circCm / (Math.PI * 100 * (1 + ratioZ * 0.72));
    return { rx, rz: rx * ratioZ };
  };
  const hip = axesFor(p.hipCm, 0.76);
  const waist = axesFor(p.waistCm, 0.74);
  const chest = axesFor(p.chestCm, 0.78);
  const shoulderRx = (p.shoulderWidthCm / 100) * 0.5;
  return (y: number) => {
    const tNorm = Math.max(0, Math.min(1, (y - 0.66) / 0.76));
    let rx: number;
    let rz: number;
    if (tNorm < 0.44) {
      const f = tNorm / 0.44;
      rx = hip.rx + (waist.rx - hip.rx) * f;
      rz = hip.rz + (waist.rz - hip.rz) * f;
    } else if (tNorm < 0.78) {
      const f = (tNorm - 0.44) / 0.34;
      rx = waist.rx + (chest.rx - waist.rx) * f;
      rz = waist.rz + (chest.rz - waist.rz) * f;
    } else {
      const f = (tNorm - 0.78) / 0.22;
      rx = chest.rx + (shoulderRx - chest.rx) * f;
      rz = chest.rz * (1 - f * 0.24);
    }
    return { rx, rz, asymX: (p.asymmetryOffsetCm / 100) * 0.25 * Math.sin(tNorm * Math.PI), tNorm };
  };
}

function main(): void {
  const startedAt = Date.now();
  const { dataset, profiles } = loadRealAnsurProfiles();
  const profileCount = profiles.length;

  const sizeHistogram: Record<SizeCode, number> = {
    XXS: 0, XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0, '3XL': 0, '4XL': 0,
  };
  const allScores: number[] = [];
  const allReturnReductions: number[] = [];
  const allCo2AvoidedKg: number[] = [];
  const benchmarkPairsAll: Array<[SizeCode, SizeCode]> = [];
  const benchmarkPairsFemale: Array<[SizeCode, SizeCode]> = [];
  const benchmarkPairsMale: Array<[SizeCode, SizeCode]> = [];
  let totalEvaluations = 0;
  let criticalTensionCases = 0;
  let postureSizeShiftCount = 0;
  let postureChecks = 0;

  const garmentMetrics = EDITORIAL_CATALOG.map((g) => ({
    sku: g.sku,
    name: g.name,
    category: g.category,
    construction: g.fabric.construction,
    gsm: g.fabric.gsm,
    scores: [] as number[],
    criticalCount: 0,
    returnReductions: [] as number[],
  }));

  for (const profile of profiles) {
    const lv = recommendLengthVariant(profile);
    for (let gi = 0; gi < EDITORIAL_CATALOG.length; gi++) {
      const garment = EDITORIAL_CATALOG[gi];
      const sim = simulateGarmentFit(garment, profile, { lengthVariant: lv });
      const sust = calculateOrderSustainabilityImpact(sim);

      totalEvaluations += 1;
      sizeHistogram[sim.recommendedSize] += 1;
      allScores.push(sim.overallFitScore);
      allReturnReductions.push(sim.returnReductionPct);
      allCo2AvoidedKg.push(sust.co2AvoidedKgPerOrder);

      const standingRefSim =
        profile.postureMode === 'standing'
          ? sim
          : simulateGarmentFit(garment, profile, { lengthVariant: lv, postureMode: 'standing' });
      const isoRefSize = classifyIsoBodyChartSize(profile, garment.category);
      const pair: [SizeCode, SizeCode] = [isoRefSize, standingRefSim.recommendedSize];
      benchmarkPairsAll.push(pair);
      if (profile.sex === 'Female') benchmarkPairsFemale.push(pair);
      else benchmarkPairsMale.push(pair);

      const hasCritical = sim.zones.some((z) => z.status === 'critical_tension');
      if (hasCritical) criticalTensionCases += 1;
      garmentMetrics[gi].scores.push(sim.overallFitScore);
      garmentMetrics[gi].returnReductions.push(sim.returnReductionPct);
      if (hasCritical) garmentMetrics[gi].criticalCount += 1;

      if (gi < 4) {
        postureChecks += 1;
        const seatedSim = simulateGarmentFit(garment, profile, { lengthVariant: lv, postureMode: 'seated' });
        if (standingRefSim.recommendedSize !== seatedSim.recommendedSize) postureSizeShiftCount += 1;
      }
    }
  }

  const externalBenchmark = {
    referenceStandard: 'Unified ASTM D5585 / ASTM D6240 / ISO 8559 Body-Chart Interval Classification',
    overall: computeAgreementStats(benchmarkPairsAll),
    female: computeAgreementStats(benchmarkPairsFemale),
    male: computeAgreementStats(benchmarkPairsMale),
  };

  const blazer = EDITORIAL_CATALOG[0];
  let tailoringInvariantTotal = 0;
  let tailoringInvariantPassed = 0;
  const sleeveCapEaseValues: number[] = [];
  let sizeMStats = { armholeCm: 0, bicepCm: 0, capHeightCm: 0, capEaseCm: 0, blocks: 0, inserts: 0 };

  for (const sz of SIZE_ORDER) {
    const bp = generateGarmentPatternBlueprint({
      garment: blazer,
      profile: profiles[0],
      size: sz,
      lengthVariant: 'regular',
      postureMode: 'standing',
    });
    const dxfCheck = validateDxfR12RoundTrip(exportPatternToDxfR12(bp), bp);
    const fr = bp.pieces.find((p) => p.id === 'front-bodice');
    const bk = bp.pieces.find((p) => p.id === 'back-bodice');
    const sideDelta = Math.abs((fr?.seamMetrics.sideSeamCm ?? 0) - (bk?.seamMetrics.sideSeamCm ?? 0));
    const capEaseOk = bp.sleeveCapEaseCm !== null && bp.sleeveCapEaseCm >= 2.5 && bp.sleeveCapEaseCm <= 4.5;
    if (bp.sleeveCapEaseCm !== null) sleeveCapEaseValues.push(bp.sleeveCapEaseCm);
    if (sz === 'M') {
      sizeMStats = {
        armholeCm: bp.armholeArcCm ?? 0,
        bicepCm: bp.bicepWidthCm ?? 0,
        capHeightCm: bp.sleeveCapHeightCm ?? 0,
        capEaseCm: bp.sleeveCapEaseCm ?? 0,
        blocks: dxfCheck.blockCount,
        inserts: dxfCheck.insertCount,
      };
    }
    tailoringInvariantTotal += 1;
    if (dxfCheck.valid && capEaseOk && sideDelta < 0.2 && dxfCheck.blockCount === bp.pieces.length) {
      tailoringInvariantPassed += 1;
    }
  }

  const xpbdGarments = [EDITORIAL_CATALOG[0], EDITORIAL_CATALOG[2], EDITORIAL_CATALOG[3], EDITORIAL_CATALOG[4]];
  const xpbdProfiles = profiles.filter((_, idx) => idx % 33 === 0).slice(0, 30);
  const stepsPerDrop = 25;
  const substepsPerStep = 4;
  let xpbdRuns = 0;
  let xpbdStableRuns = 0;
  const xpbdMaxStrains: number[] = [];
  const xpbdByConstruction: Record<string, { runs: number; strainSum: number; strains: number[]; stable: number }> = {};

  for (const g of xpbdGarments) {
    const key = `${g.fabric.construction} (${g.category})`;
    if (!xpbdByConstruction[key]) xpbdByConstruction[key] = { runs: 0, strainSum: 0, strains: [], stable: 0 };
    for (const p of xpbdProfiles) {
      const lv = recommendLengthVariant(p);
      const sim = simulateGarmentFit(g, p, { lengthVariant: lv });
      const isTrouser = g.category === 'trouser';
      const solver = new XpbdClothSolver({
        garment: g,
        profile: p,
        simulation: sim,
        yStart: isTrouser ? 0.68 : 0.62,
        yEnd: isTrouser ? 1.06 : 1.35,
        radialSegs: 28,
        heightSegs: isTrouser ? 12 : 16,
        bodySdf: createAnatomicalBodySdf(p),
      });
      let tel = solver.computeTelemetry();
      for (let step = 0; step < stepsPerDrop; step++) tel = solver.step(1 / 60, substepsPerStep);
      xpbdRuns += 1;
      if (tel.isStable && tel.patternDriven) xpbdStableRuns += 1;
      xpbdMaxStrains.push(tel.maxStrainPct);

      const bucket = xpbdByConstruction[key];
      bucket.runs += 1;
      bucket.strainSum += tel.maxStrainPct;
      bucket.strains.push(tel.maxStrainPct);
      if (tel.isStable) bucket.stable += 1;
    }
  }

  allScores.sort((a, b) => a - b);
  xpbdMaxStrains.sort((a, b) => a - b);
  const avg = (arr: number[]) => arr.reduce((s, v) => s + v, 0) / Math.max(1, arr.length);

  const byConstructionOut = Object.fromEntries(
    Object.entries(xpbdByConstruction).map(([k, v]) => {
      const sorted = [...v.strains].sort((a, b) => a - b);
      return [
        k,
        {
          drops: v.runs,
          stabilityPct: r2((v.stable / Math.max(1, v.runs)) * 100),
          meanMaxStrainPct: r2(v.strainSum / Math.max(1, v.runs)),
          p95MaxStrainPct: r2(percentile(sorted, 95)),
        },
      ];
    }),
  );

  const perGarmentBreakdown = garmentMetrics.map((gm) => ({
    sku: gm.sku,
    name: gm.name,
    category: gm.category,
    construction: gm.construction,
    gsm: gm.gsm,
    meanPhysicsEaseScore: r2(avg(gm.scores)),
    criticalTensionRatePct: r2((gm.criticalCount / profileCount) * 100),
    meanReturnReductionScenarioPct: r1(avg(gm.returnReductions)),
  }));

  const summary = {
    studyTitle: 'ATELIER // FITOS — Real US Army ANSUR-II Anthropometric, UNIFIED_ASTM_BODY_CHART (ASTM D5585/D6240) Benchmark, AAMA CAD & XPBD Validation Study',
    generatedAt: new Date().toISOString(),
    elapsedMs: Date.now() - startedAt,
    datasetProvenance: {
      source: dataset.dataset,
      sourceUrls: dataset.sourceUrls,
      sha256: dataset.sha256,
      realSubjectCount: profileCount,
      femaleCount: dataset.femaleCount,
      maleCount: dataset.maleCount,
    },
    cohort: {
      profileCount,
      catalogSkus: EDITORIAL_CATALOG.length,
      totalFitEvaluations: totalEvaluations,
      seatedPostureSubcohort: profiles.filter((p) => p.postureMode === 'seated').length,
      heightRangeCm: [Math.min(...profiles.map((p) => p.heightCm)), Math.max(...profiles.map((p) => p.heightCm))],
      chestRangeCm: [Math.min(...profiles.map((p) => p.chestCm)), Math.max(...profiles.map((p) => p.chestCm))],
      hipRangeCm: [Math.min(...profiles.map((p) => p.hipCm)), Math.max(...profiles.map((p) => p.hipCm))],
    },
    externalReferenceBenchmark: externalBenchmark,
    physicsEaseScoreDistribution: {
      note: 'Internal physics ease-target score (0-100); not an external ground-truth accuracy metric.',
      mean: r2(avg(allScores)),
      p05: percentile(allScores, 5),
      p25: percentile(allScores, 25),
      medianP50: percentile(allScores, 50),
      p75: percentile(allScores, 75),
      p95: percentile(allScores, 95),
    },
    sizeHistogram,
    biomechanicalFindings: {
      standingToSeatedSizeShiftRatePct: r2((postureSizeShiftCount / Math.max(1, postureChecks)) * 100),
      criticalTensionRatePct: r2((criticalTensionCases / totalEvaluations) * 100),
    },
    scenarioEstimates: {
      disclaimer:
        'Scenario Estimate grounded in McKinsey/BoF & Returnly e-commerce return benchmarks (18%–32% size-return reduction on well-matched sizes; 0% on poorly fitting garments; 0.85 kg CO2e reverse-logistics parcel emissions per avoided return). Not a clinical or live retail A/B measurement.',
      meanRelativeReturnReductionPct: r1(avg(allReturnReductions)),
      co2KgPerAvoidedReturn: CO2_KG_PER_AVOIDED_RETURN,
      meanCo2AvoidedKgPerOrder: r3(avg(allCo2AvoidedKg)),
      projectedCo2SavedPer100kOrdersTons: r1((avg(allCo2AvoidedKg) * 100000) / 1000),
    },
    tailoringAndAamaCadInvariants: {
      sizesChecked: `${tailoringInvariantPassed}/${tailoringInvariantTotal} (XXS–4XL)`,
      sizeMBlazerDraft: sizeMStats,
      organicSleeveCapEaseRangeCm: [Math.min(...sleeveCapEaseValues), Math.max(...sleeveCapEaseValues)] as [number, number],
      targetTailoringCapEaseBandCm: [2.5, 4.5],
      aamaDxfStandard: 'AAMA / ASTM D6673 (AC1009 mm, Per-Piece BLOCKS + INSERT, Layers 1/4/7/8/13/14/15)',
    },
    xpbdClothBenchmark: {
      totalDropsSimulated: xpbdRuns,
      substepsPerDrop: stepsPerDrop * substepsPerStep,
      patternDrivenMeshes: true,
      numericalStabilityPct: r2((xpbdStableRuns / Math.max(1, xpbdRuns)) * 100),
      meanMaxStrainPct: r2(avg(xpbdMaxStrains)),
      p95MaxStrainPct: r2(percentile(xpbdMaxStrains, 95)),
      byConstruction: byConstructionOut,
    },
    perGarmentBreakdown,
  };

  const jsonPath = resolve('data/fit-validation-1000.json');
  mkdirSync(dirname(jsonPath), { recursive: true });
  writeFileSync(jsonPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

  const md = formatValidationMarkdown({
    datasetName: dataset.dataset,
    femaleCount: dataset.femaleCount,
    maleCount: dataset.maleCount,
    profileCount,
    sha256: dataset.sha256,
    elapsedMs: summary.elapsedMs,
    externalBenchmark,
    easeDist: summary.physicsEaseScoreDistribution,
    shiftRatePct: summary.biomechanicalFindings.standingToSeatedSizeShiftRatePct,
    criticalRatePct: summary.biomechanicalFindings.criticalTensionRatePct,
    scenario: summary.scenarioEstimates,
    cad: {
      sizesChecked: summary.tailoringAndAamaCadInvariants.sizesChecked,
      sizeM: sizeMStats,
      capEaseRange: summary.tailoringAndAamaCadInvariants.organicSleeveCapEaseRangeCm,
    },
    sizeHistogram,
    perGarment: perGarmentBreakdown,
    xpbd: {
      totalDropsSimulated: xpbdRuns,
      substepsPerDrop: stepsPerDrop * substepsPerStep,
      stableRuns: xpbdStableRuns,
      meanMaxStrainPct: summary.xpbdClothBenchmark.meanMaxStrainPct,
      p95MaxStrainPct: summary.xpbdClothBenchmark.p95MaxStrainPct,
      byConstruction: byConstructionOut,
    },
  });
  writeFileSync(resolve('VALIDATION_STUDY.md'), md, 'utf8');
  process.stdout.write(
    `[validate:fit] Real ANSUR-II (${profileCount} subjects, ${totalEvaluations} evals, ${xpbdRuns}×${stepsPerDrop * substepsPerStep} XPBD substeps) in ${summary.elapsedMs}ms\n` +
      `  ASTM D5585/D6240 Agreement: Exact ${externalBenchmark.overall.exactPct}%, Within ±1 Size ${externalBenchmark.overall.withinOnePct}%, Cohen κ=${externalBenchmark.overall.cohensKappa}, Weighted κ_w=${externalBenchmark.overall.weightedKappa}\n`,
  );
}

main();
