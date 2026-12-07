# ATELIER // FITOS — 1,000-Profile ANSUR-II Anthropometric & XPBD Validation Study

> **Reproducible Benchmark** — Run `npm run validate:fit` (deterministic seed `20260418`, executed in `4971 ms`).
> Raw machine-readable output: [`data/fit-validation-1000.json`](./data/fit-validation-1000.json).

## 1. Cohort Design (ANSUR-II Calibrated Inclusive Population)
- **Synthetic Population:** `1000` deterministic profiles calibrated to US Army ANSUR-II anthropometric means, variances, and inter-dimension correlations, widened across inclusive retail grading (`XXS–4XL`).
- **Total Fit Physics Evaluations:** `8,000` (`1000` profiles × `8` garments).
- **Height Range:** `148–197.5 cm` | **Chest:** `76–142 cm` | **Hip:** `82–150 cm`.
- **Inclusive Adaptive Cohorts:** `250` Seated / Wheelchair profiles (`25.0%`) and `201` profiles with `≥ 1.5 cm` anatomical asymmetry (up to `3.5 cm`).

## 2. Fit Physics Distribution & Honest Edge-Case Reporting
| Metric | Observed Value |
| --- | ---: |
| Mean Optimal Fit Index | **87.11 / 100** |
| Median (P50) Fit Index | **89 / 100** |
| P05 / P25 / P75 / P95 Fit Index | `72` / `84` / `92` / `96` |
| Standing → Seated Size-Shift Rate | **34.95%** |
| Residual Critical-Tension Edge Cases (Flagged for Bespoke MTM) | **14.25%** |
| Mean Predicted Return-Risk Reduction | **−69.79%** |
| Mean LCA Impact Avoided / Order | **1.12 kg CO₂e · 628.6 L water** |
| Projected CO₂e Saved per 100,000 Orders | **111.9 metric tons CO₂e** |

### Why Edge Cases Exist (Honesty vs. Marketing Hype)
In `14.25%` of RTW evaluations—concentrated among extreme hourglass/pear ratios, high anatomical asymmetry (`≥ 1.5 cm`), and `4XL` boundary outliers—no standard RTW size clears all anatomical zones without localized tension. Instead of faking a green score, **ATELIER // FITOS** explicitly surfaces the critical zone tension and recommends bespoke 2D CAD pattern adjustment via our `exportPatternToDxfR12` AutoCAD R12 exporter.

## 3. Size Allocation Across XXS–4XL
| Size | XXS | XS | S | M | L | XL | XXL | 3XL | 4XL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Allocations | 587 | 759 | 930 | 1089 | 1038 | 1132 | 969 | 712 | 784 |

## 4. Per-Garment Performance Matrix
| SKU | Garment | Construction | GSM | Mean Fit | Critical Tension % | Return Drop % |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `ATL-001` | Sculpted Double-Faced Wool Blazer | structured-tailoring | 340 | 89.16 | 7.6% | −73.4% |
| `ATL-002` | Kinetic Magnetic-Closure Atelier Jacket | technical-stretch | 265 | 91.52 | 0.7% | −78.45% |
| `ATL-003` | Architectural Poplin Column Shirt | woven | 135 | 82.02 | 39.3% | −54.39% |
| `ATL-004` | Liquid Bias-Cut Mulberry Silk Dress | bias-cut | 130 | 81 | 48.6% | −54.31% |
| `ATL-005` | Double-Pleated Gabardine Wide Trouser | woven | 275 | 84.25 | 7% | −72.24% |
| `ATL-006` | Fine-Gauge Cashmere Ribbed Sculpt Knit | knit | 210 | 87.06 | 9.2% | −70.23% |
| `ATL-007` | Storm-Proof Raglan Architectural Trench | woven | 310 | 91.67 | 0.3% | −78.76% |
| `ATL-008` | Brushed Cashmere Monolith Overcoat | structured-tailoring | 490 | 90.2 | 1.3% | −76.56% |

## 5. Real-Time XPBD Cloth Physics & 2D CAD Pattern Benchmark
- **Simulated Cloth Drops:** `120` stratified drops (`100` XPBD substeps each under `-9.81 m/s²` gravity + continuous elliptical Stockman SDF collision).
- **Numerical Stability (Zero NaNs / Divergences):** **100%** (`120/120`).
- **Mechanical Peak Spring Strain (Mean / P95):** `5.31%` / `14.93%`.
- **2D Flat Pattern Blocks Verified (1.5 cm Seam Allowance + Area Check):** `120/120`.

| Fabric Construction | Simulated Drops | Stability | Mean Peak XPBD Strain |
| --- | ---: | ---: | ---: |
| structured-tailoring | 30 | 100% | 3.92% |
| technical-stretch | 30 | 100% | 3.59% |
| woven | 30 | 100% | 6.05% |
| bias-cut | 30 | 100% | 7.67% |
