import type { FitSimulationResult, MerchantRoiProjection, SustainabilityImpact } from './types.js';

/**
 * Industry LCA & Reverse-Logistics Constants (McKinsey / BOF / Ellen MacArthur / Optoro benchmarks):
 * - Reverse shipping + inspection + repacking + ~25% unresellable textile disposal ≈ 4.8 kg CO2e per avoided return
 * - Weighted apparel water footprint amortized across unresellable return fraction ≈ 2,700 L per avoided return
 * - Average unresellable garment weight diverted from landfill per return ≈ 0.19 kg
 * - Direct merchant reverse-logistics + restocking + markdown cost per return ≈ €24.50
 */
const CO2_KG_PER_AVOIDED_RETURN = 4.8;
const WATER_L_PER_AVOIDED_RETURN = 2700;
const LANDFILL_KG_PER_AVOIDED_RETURN = 0.19;
const MERCHANT_COST_EUR_PER_RETURN = 24.5;

export function calculateOrderSustainabilityImpact(sim: FitSimulationResult): SustainabilityImpact {
  const dropFrac = Math.max(0, (sim.baselineReturnRiskPct - sim.predictedReturnRiskPct) / 100);

  return {
    baselineReturnRatePct: sim.baselineReturnRiskPct,
    predictedReturnRatePct: sim.predictedReturnRiskPct,
    returnProbabilityDropPct: Number((dropFrac * 100).toFixed(1)),
    co2AvoidedKgPerOrder: Number((dropFrac * CO2_KG_PER_AVOIDED_RETURN).toFixed(2)),
    waterSavedLitersPerOrder: Math.round(dropFrac * WATER_L_PER_AVOIDED_RETURN),
    landfillTextilesAvoidedKgPerOrder: Number((dropFrac * LANDFILL_KG_PER_AVOIDED_RETURN).toFixed(3)),
    merchantMarginProtectedEurPerOrder: Number((dropFrac * MERCHANT_COST_EUR_PER_RETURN).toFixed(2)),
  };
}

export function calculateMerchantRoi(params: {
  monthlyOrders: number;
  averageOrderValueEur: number;
  baselineReturnRatePct: number;
  fitReductionEfficiencyPct?: number; // default 38% relative reduction in size-driven returns
}): MerchantRoiProjection {
  const efficiency = (params.fitReductionEfficiencyPct ?? 38) / 100;
  const baselineFrac = params.baselineReturnRatePct / 100;
  const projectedFrac = Math.max(0.05, baselineFrac * (1 - efficiency));

  const returnsPreventedPerMonth = Math.round(params.monthlyOrders * (baselineFrac - projectedFrac));
  // Higher AOV luxury items carry slightly higher inspection/markdown loss
  const costPerReturn = Math.max(MERCHANT_COST_EUR_PER_RETURN, params.averageOrderValueEur * 0.11);
  const monthlyMarginSavedEur = Math.round(returnsPreventedPerMonth * costPerReturn);
  const annualMarginSavedEur = monthlyMarginSavedEur * 12;

  return {
    monthlyOrders: params.monthlyOrders,
    averageOrderValueEur: params.averageOrderValueEur,
    baselineReturnRatePct: params.baselineReturnRatePct,
    projectedReturnRatePct: Number((projectedFrac * 100).toFixed(1)),
    returnsPreventedPerMonth,
    monthlyMarginSavedEur,
    annualMarginSavedEur,
    annualCo2AvoidedKg: Math.round(returnsPreventedPerMonth * 12 * CO2_KG_PER_AVOIDED_RETURN),
    annualWaterSavedLiters: Math.round(returnsPreventedPerMonth * 12 * WATER_L_PER_AVOIDED_RETURN),
    annualLandfillAvoidedKg: Math.round(returnsPreventedPerMonth * 12 * LANDFILL_KG_PER_AVOIDED_RETURN),
  };
}
