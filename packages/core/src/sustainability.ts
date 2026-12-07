import type { FitSimulationResult, MerchantRoiProjection, SustainabilityImpact } from './types.js';

/**
 * Literature-Backed Scenario Estimate Constants (McKinsey / BoF State of Fashion / Optoro / MIT CTL):
 * - Reverse-logistics transport + warehouse inspection + repacking ≈ 0.85 kg CO2e per avoided return
 *   (strictly within the 0.5–1.2 kg CO2e parcel-logistics range; does NOT double-count manufacturing LCA)
 * - Unresellable / liquidated textile fraction (~10% of returned garments) ≈ 0.055 kg landfill & ~120 L water
 *   (removed prior inflated 2,700 L full-garment manufacturing water conflation)
 * - Direct merchant reverse-logistics + restocking + markdown loss ≈ €18.50 per return
 * - Realistic size-guidance relative return reduction scenario: 18%–32% (default 25% midpoint)
 */
export const CO2_KG_PER_AVOIDED_RETURN = 0.85;
export const WATER_L_PER_AVOIDED_RETURN = 120;
export const LANDFILL_KG_PER_AVOIDED_RETURN = 0.055;
export const MERCHANT_COST_EUR_PER_RETURN = 18.5;
export const DEFAULT_RETURN_REDUCTION_EFFICIENCY_PCT = 25;

export function calculateOrderSustainabilityImpact(sim: FitSimulationResult): SustainabilityImpact {
  const dropFrac = Math.max(0, (sim.baselineReturnRiskPct - sim.predictedReturnRiskPct) / 100);

  return {
    baselineReturnRatePct: sim.baselineReturnRiskPct,
    predictedReturnRatePct: sim.predictedReturnRiskPct,
    returnProbabilityDropPct: Number((dropFrac * 100).toFixed(1)),
    co2AvoidedKgPerOrder: Number((dropFrac * CO2_KG_PER_AVOIDED_RETURN).toFixed(3)),
    waterSavedLitersPerOrder: Math.round(dropFrac * WATER_L_PER_AVOIDED_RETURN),
    landfillTextilesAvoidedKgPerOrder: Number((dropFrac * LANDFILL_KG_PER_AVOIDED_RETURN).toFixed(4)),
    merchantMarginProtectedEurPerOrder: Number((dropFrac * MERCHANT_COST_EUR_PER_RETURN).toFixed(2)),
  };
}

export function calculateMerchantRoi(params: {
  monthlyOrders: number;
  averageOrderValueEur: number;
  baselineReturnRatePct: number;
  fitReductionEfficiencyPct?: number; // Scenario Estimate midpoint: 25% (18–32% McKinsey/BoF band)
}): MerchantRoiProjection {
  const efficiency = Math.max(5, Math.min(35, params.fitReductionEfficiencyPct ?? DEFAULT_RETURN_REDUCTION_EFFICIENCY_PCT)) / 100;
  const baselineFrac = params.baselineReturnRatePct / 100;
  const projectedFrac = Math.max(0.08, baselineFrac * (1 - efficiency));

  const returnsPreventedPerMonth = Math.round(params.monthlyOrders * (baselineFrac - projectedFrac));
  const costPerReturn = Math.max(MERCHANT_COST_EUR_PER_RETURN, params.averageOrderValueEur * 0.085);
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
