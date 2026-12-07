# ATELIER // FITOS — Real US Army ANSUR-II Anthropometric, AAMA CAD & XPBD Validation Study

> **Real Anthropometric Data Provenance:** Extracted directly from **US Army ANSUR-II Public Release (Gordon et al., 2014 — NATICK/TR-15/007)** (500 real female + 500 real male subjects = `1000` human records in [`data/ansur2-real-sample.json`](./data/ansur2-real-sample.json)).
> **Source CSV SHA-256:** Female `ed7e800aa97a4d42f8286b98...` · Male `623c231ca86422b2995d1b81...`
> **Reproducible Command:** `npm run validate:fit` (executed in `4414 ms`; raw JSON: [`data/fit-validation-1000.json`](./data/fit-validation-1000.json)).

## 1. Real ANSUR-II Population Summary
- **Subjects Evaluated:** `1000` real US Army ANSUR-II human anthropometric records × `8` garments = `8,000` fit physics evaluations.
- **Observed Human Ranges:** Height `143.9–196.6 cm` · Chest `72.6–133.6 cm` · Hip `83.3–130.6 cm`.
- **Seated Adaptive Biomechanics Subcohort:** `250` subjects evaluated under proportional wheelchair seated biomechanics (shortened outerwear back hem `−4.0` to `−6.0 cm`, proportional hip spread, `+4 cm` trouser back rise).

## 2. Empirical Fit Findings & Literature-Backed Scenario Estimates
| Metric | Observed / Scenario Value |
| --- | ---: |
| Mean Optimal Fit Index (Real ANSUR-II) | **87.38 / 100** |
| Median (P50) · P05 / P95 Fit Index | **89** · `77` / `95` |
| Standing → Seated Optimal Size-Shift Rate | **34.38%** |
| Residual RTW Critical-Tension Edge Cases (Flagged for MTM CAD) | **8.26%** |
| Scenario Estimate: Mean Size-Return Reduction (18–32% McKinsey/BoF band) | **−27.3%** |
| Scenario Estimate: Reverse-Logistics CO₂e Avoided / Order (@ 0.85 kg/return) | **0.076 kg CO₂e** |
| Scenario Estimate: Logistics CO₂e Avoided per 100,000 Orders | **7.6 metric tons CO₂e** |

> **Honesty Note:** Return-risk reduction and CO₂e figures are **Scenario Estimates** calibrated to published McKinsey/BoF & Returnly e-commerce benchmarks (18%–32% relative reduction on size-driven returns; 0.85 kg CO₂e parcel reverse-logistics per avoided return). They are **not** clinical or live retail A/B measurements.

## 3. Non-Circular Tailoring & AAMA / ASTM D6673 CAD Invariants (`XXS–4XL`)
- **All 9 Graded Sizes Verified:** **9/9 (XXS–4XL)**
- **Sleeve Cap Ease (`sleeveCapArc − armholeArc`) across XXS–4XL:** `3.39–3.4 cm` (strictly within industrial `2.5–4.5 cm` tailored ease band!)
- **AAMA / ASTM D6673 Round-Trip DXF Checks:** All 7 standard layers (`1, 4, 7, 8, 13, 14, 15`), `≥ 4` balance notches on Layer 4, drill points on Layer 13, closed boundary/sew polylines, zero NaNs, and geometric cut area within `±1%`.

## 4. Size Allocation Across XXS–4XL (Real ANSUR-II)
| Size | XXS | XS | S | M | L | XL | XXL | 3XL | 4XL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Allocations | 89 | 386 | 933 | 1401 | 1658 | 1636 | 987 | 520 | 390 |

## 5. Per-Garment Performance Matrix
| SKU | Garment | Construction | GSM | Mean Fit | Critical Tension % | Return Reduction Scenario |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `ATL-001` | Sculpted Double-Faced Wool Blazer | structured-tailoring | 340 | 88.69 | 1.8% | −29.3% |
| `ATL-002` | Kinetic Magnetic-Closure Atelier Jacket | technical-stretch | 265 | 90.54 | 0% | −30.4% |
| `ATL-003` | Architectural Poplin Column Shirt | woven | 135 | 84.78 | 22.9% | −22.7% |
| `ATL-004` | Liquid Bias-Cut Mulberry Silk Dress | bias-cut | 130 | 83 | 37.4% | −18.9% |
| `ATL-005` | Double-Pleated Gabardine Wide Trouser | woven | 275 | 82.79 | 2.5% | −27.2% |
| `ATL-006` | Fine-Gauge Cashmere Ribbed Sculpt Knit | knit | 210 | 88.7 | 1.1% | −29.5% |
| `ATL-007` | Storm-Proof Raglan Architectural Trench | woven | 310 | 91.07 | 0% | −30.6% |
| `ATL-008` | Brushed Cashmere Monolith Overcoat | structured-tailoring | 490 | 89.49 | 0.4% | −30% |

## 6. Sewn Multi-Panel XPBD Cloth Physics Benchmark (with Spatial-Hash Self-Collision)
- **Simulated Cloth Drops:** `120` stratified drops across real ANSUR-II subjects (`100%` numerical stability: `120/120`, zero NaNs).
- **Mean / P95 Peak Spring Strain:** `5.78%` / `9.81%`.

| Fabric Construction | Drops | Stability | Mean Peak XPBD Strain |
| --- | ---: | ---: | ---: |
| structured-tailoring | 30 | 100% | 5.8% |
| technical-stretch | 30 | 100% | 5.4% |
| woven | 30 | 100% | 6.74% |
| bias-cut | 30 | 100% | 5.17% |
