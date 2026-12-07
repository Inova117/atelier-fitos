# ATELIER // FITOS — Real US Army ANSUR-II Anthropometric, ASTM D5585/D6240 Benchmark, AAMA CAD & XPBD Validation Study

> **Real Anthropometric Data Provenance:** Extracted directly from **US Army ANSUR-II Public Release (Gordon et al., 2014 — NATICK/TR-15/007)** (500 real female + 500 real male subjects = `1000` human records in [`data/ansur2-real-sample.json`](./data/ansur2-real-sample.json)).
> **Source CSV SHA-256:** Female `ed7e800aa97a4d42f8286b98...` · Male `623c231ca86422b2995d1b81...`
> **Reproducible Command:** `npm run validate:fit` (executed in `6589 ms`; raw JSON: [`data/fit-validation-1000.json`](./data/fit-validation-1000.json)).

## 1. Outside Reference Benchmark: ATELIER vs Unified ASTM D5585 / ASTM D6240 / ISO 8559 Body-Chart Sizing
To benchmark sizing recommendations against an **independent external standard** (zero coupling to ATELIER ease math), each real ANSUR-II subject was independently classified onto unified ASTM D5585 / ASTM D6240 body-measurement intervals (chest, waist, hip) and compared against ATELIER standing size recommendations across all 8 catalog garments (`8,000` paired comparisons):

| Cohort | Paired Evaluations | Exact Size Agreement | Within ±1 Size Agreement | Cohen's κ | Linear Weighted κ_w |
| --- | ---: | ---: | ---: | ---: | ---: |
| **All Real ANSUR-II (F + M)** | 8,000 | **36.84%** | **89.94%** | **0.241** | **0.598** |
| Female Subcohort (n=500) | 4,000 | 39.05% | 93.33% | 0.247 | 0.579 |
| Male Subcohort (n=500) | 4,000 | 34.63% | 86.55% | 0.199 | 0.526 |

## 2. Internal Physics Ease Score & Literature-Backed Scenario Estimates
| Metric | Observed / Scenario Value |
| --- | ---: |
| Mean Physics Ease Score (Internal Ease-Target Model, 0–100) | **86.03 / 100** |
| Median (P50) · P05 / P95 Physics Ease Score | **87** · `73` / `95` |
| Standing → Seated Optimal Size-Shift Rate | **35.52%** |
| Residual RTW Critical-Tension Edge Cases (Flagged for MTM CAD) | **9.68%** |
| Scenario Estimate: Mean Size-Return Reduction (18–32% McKinsey/BoF band; 0% on poor fits) | **−17.1%** |
| Scenario Estimate: Reverse-Logistics CO₂e Avoided / Order (@ 0.85 kg/return) | **0.048 kg CO₂e** |
| Scenario Estimate: Logistics CO₂e Avoided per 100,000 Orders | **4.8 metric tons CO₂e** |

## 3. Non-Circular Tailoring & AAMA / ASTM D6673 (`BLOCKS` + `INSERT`) CAD Invariants (`XXS–4XL`)
- **All 9 Graded Sizes Verified:** **9/9 (XXS–4XL)** (zero bisection target solver; true 2-piece Top/Under Sleeve + Front Facing + Top/Under Collar + Waistband/Fly Shield).
- **Size M Tailored Blazer Proportions:** Armhole `46.22 cm` (`46–48 cm` spec) · Bicep `35.8 cm` (`35–38 cm` spec) · Cap Height `15.66 cm` (`15–17 cm` spec) · Organic Cap Ease `+3.69 cm`.
- **Organic Sleeve Cap Ease Across XXS–4XL:** `2.74–4.18 cm` (within industrial `2.5–4.5 cm` band).
- **AAMA / ASTM D6673 Round-Trip DXF:** `7 BLOCKS / 7 INSERTS` on Blazer, all 7 AAMA layers (`1, 4, 7, 8, 13, 14, 15`), `< 0.2 cm` side/sleeve/outseam/inseam matching, zero NaNs, and cut area within `±1%`.

## 4. Size Allocation Across XXS–4XL (Real ANSUR-II)
| Size | XXS | XS | S | M | L | XL | XXL | 3XL | 4XL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Allocations | 98 | 411 | 1018 | 1466 | 1756 | 1591 | 943 | 449 | 268 |

## 5. Per-Garment Performance Matrix
| SKU | Garment | Construction | GSM | Mean Ease Score | Critical Tension % | Return Reduction Scenario |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `ATL-001` | Sculpted Double-Faced Wool Blazer | structured-tailoring | 340 | 84.75 | 5.8% | −16% |
| `ATL-002` | Kinetic Magnetic-Closure Atelier Jacket | technical-stretch | 265 | 89.33 | 0% | −21.5% |
| `ATL-003` | Architectural Poplin Column Shirt | woven | 135 | 82.47 | 28.4% | −10.8% |
| `ATL-004` | Liquid Bias-Cut Mulberry Silk Dress | bias-cut | 130 | 80.56 | 38.5% | −10% |
| `ATL-005` | Double-Pleated Gabardine Wide Trouser | woven | 275 | 86.35 | 2.6% | −20.6% |
| `ATL-006` | Fine-Gauge Cashmere Ribbed Sculpt Knit | knit | 210 | 87.29 | 1.5% | −19.2% |
| `ATL-007` | Storm-Proof Raglan Architectural Trench | woven | 310 | 89.57 | 0% | −19.6% |
| `ATL-008` | Brushed Cashmere Monolith Overcoat | structured-tailoring | 490 | 87.95 | 0.6% | −19.1% |

## 6. Pattern-Driven Sewn Multi-Panel XPBD Cloth Benchmark (100 Substeps/Drop)
- **Simulated Cloth Drops:** `120` stratified drops across outerwear, shirting, bias dress & seamless bifurcated trousers built directly from `PatternPiece.seamOutline` (`100%` numerical stability: `120/120`, zero NaNs).
- **Mean / P95 Peak Spring Strain:** `6.45%` / `12.71%`.

| Fabric Construction & Topology | Drops | Stability | Mean Peak XPBD Strain | P95 Peak Strain |
| --- | ---: | ---: | ---: | ---: |
| structured-tailoring (outerwear) | 30 | 100% | 6.78% | 8.26% |
| woven (top) | 30 | 100% | 7.48% | 13.17% |
| bias-cut (dress) | 30 | 100% | 7.85% | 14.66% |
| woven (trouser) | 30 | 100% | 3.7% | 6.88% |
