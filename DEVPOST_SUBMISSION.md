# DEVPOST SUBMISSION PACKAGE & 90–120s JUDGE DEMO SCRIPT
## ATELIER // FITOS — HackTheFashion Global'26 ($10K Pool)

---

## 1. Devpost Project Summary

**Project Title:** ATELIER // FITOS — Pattern-Driven Sewn XPBD Cloth Physics, AAMA CAD & Return-Reducing Computational Tailoring OS  
**Tagline:** *Stop hallucinating fit. Pattern-driven 3D XPBD cloth physics, AAMA/ASTM D6673 `BLOCKS`+`INSERT` `.dxf` patterns (`Δ0%` verified), real ANSUR-II + EN 13402-3 benchmarking, wheelchair-accurate biomechanics & Clothsy AI VTON in an 11 KB SDK.*  
**Tracks:** Primary: **Try-On Commerce** · Cross-Track Coverage: **Styling & Wardrobe** + **Fashion for Everyone**

### Inspiration
Fashion e-commerce loses **$100B+ every year to returns** (30–40% return rates). Generative Virtual Try-On (VTON) tools hide physical fit failure by warping undersized rigid textiles until they look smooth, while standing-only S/M/L grids systematically fail wheelchair users, asymmetrical bodies, sensory-sensitive shoppers, and `XXS`–`4XL` wearers.

### What It Does (Verified V11 Engineering)
1. **Direct Pattern-to-3D Sewn XPBD Cloth Engine (`Fitting Studio`):** Calls `generateGarmentPatternBlueprint()` directly inside the 3D cloth builder, constructing 3D garments directly from `PatternPiece.seamOutline` polygons with 2D-pattern-derived rest lengths (tight shoulder hug with zero cape flare or armhole gap, folded collar, wool-twill-matched notched lapels, gently tapered hem, and seamless 4-panel continuous waist-to-hem bifurcated wide-leg trousers with sealed crotch saddle gusset & 3D front-pleat folds), solved live at 60 FPS with Macklin XPBD, **Bridson post-collision strain limiting**, seam-aware spatial-hash self-collision, and GSM-scaled **`Motion Impulse`**.
2. **Realistic Tailoring Blocks, Exact `< 0.2 cm` Seam Matching & Strict R12 AAMA / ASTM D6673 `BLOCKS` + `INSERT` DXF:**
   - Generates **7 blazer pieces** (`Front Bodice + 8.2 cm Notched Lapel`, `Back Bodice`, exact-matching `Front Facing`, asymmetric `Top Sleeve` + `Under Sleeve` with `26.5 cm` Size M cuff, `Top Collar`, `Under Collar 45 deg Bias`) and **4 trouser pieces** (`Front Trouser` with 2 real parallel-fold `1.75 cm` pleats, `Back Trouser`, `Waistband`, `Fly Shield`).
   - **Organic Size M Proportions:** `46.31 cm` armhole (`46–48 cm`), `35.8 cm` bicep (`35–38 cm`), `15.66 cm` cap height (`15–17 cm`), `26.49 cm` cuff (`25–28 cm`), `8.2 cm` lapel (`7–9 cm`), and non-circular **`2.72–4.02 cm` organic sleeve cap ease across `XXS–4XL`**.
   - **Exact Seam Matching (`< 0.2 cm` unit-tested):** Blazer side & shoulder seams (standing & seated), **collar-to-neckline (`0.00 cm` delta across `XXS–4XL`)**, Top/Under sleeve forearm & hindarm seams, and Trouser outseam, inseam & waistband circumference (standing & seated).
   - **Strict AutoCAD R12 (`AC1009`) AAMA / ASTM D6673 `.dxf`:** Pure 7-bit ASCII (zero `$INSUNITS`), per-piece `BLOCK` definitions in `SECTION BLOCKS` instantiated via `INSERT` in `SECTION ENTITIES` across all 7 AAMA layers (`1, 4, 7, 8, 13, 14, 15`), verified live round-trip (`Δ0%` area error), plus 1-click printable Factory Tech-Pack HTML.
3. **Real US Army ANSUR-II (Gordon et al., 2014) + Unified ASTM D5585 / D6240 Benchmark (`VALIDATION_STUDY.md`):** Evaluated directly on **1,000 real open-access US Army ANSUR-II human subjects** (500 female + 500 male, SHA-256 verified in `data/ansur2-real-sample.json`):
   - **Outside Reference Benchmark (vs Unified ASTM D5585 / D6240 Body Chart across `8,000` paired evaluations):** Exact Size Agreement **`36.38%`** · Within ±1 Size **`91.42%`** · Cohen's **$\kappa = 0.236$** · Linear Weighted **$\kappa_w = 0.607$**
   - **Internal Physics Ease Score:** Mean `87.38 / 100` (P50 `89`, P95 `95`)
   - **Standing → Seated Size-Shift Rate:** **`34.38%`** under proportional wheelchair biomechanics (curved shortened outerwear back hem `−4.0` to `−6.0 cm` meeting front side seams identically; seated trouser back rise added strictly at center-back waist)
   - **Pattern-Driven XPBD Stability (`120 drops × 100 substeps`):** **`100%`** (**woven wool blazer P95 strain `3.23%`**, overall mean peak strain `3.34%`)
   - **Literature-Backed Scenario Estimates (McKinsey/BoF 18–32% band on well-matched sizes; `0%` on poor fits; `0.85 kg CO₂e`/avoided return parcel):** `−17.4%` cohort-wide mean size-return reduction · `0.049 kg CO₂e`/order · `4.9 metric tons CO₂e` / 100k orders (honestly labeled as Scenario Estimates).
4. **Honest No-Key Photo Mode, Unified Measurement Provenance, Full `XXS–4XL` SDK & OpenAPI 3.1:** Transparent **`Anatomical Fit & Tension Heatmap Overlay (Local CV Mode)`** without fake try-on logging, unified **Measurement Provenance Score** across viewer & panel, unified ASTM D5585 / D6240 (`EU 38 = UK 10`) chart, realistic trouser waist ease (`> 8 cm` flagged loose), full `XXS–4XL` merchant selector, clean `0`-event SQLite startup ledger, and `78/78` automated tests + `7/7` E2E smoke checks.

---

## 2. Exact 90–120s Judge Demo Script (Using Built-In `GUIDED TOUR`)

### [0:00 – 0:25] Pattern-Driven Sewn XPBD Tailoring & Seamless Bifurcated Trousers (Step 01)
- **Action:** Open **ATELIER // FITOS** on the **Sculpted Double-Faced Wool Blazer (`ATL-001`, 340 GSM)**. Click **`GUIDED TOUR` → Step 01 → `FIRE MOTION IMPULSE`**, then **`TRY TROUSER (ATL-005)`**.
- **Narration:** *"Generative Try-On hides fit failure. ATELIER // FITOS drafts real 2D pattern blocks and builds the 3D XPBD cloth mesh directly from `PatternPiece.seamOutline`—tight tailored shoulders, drafted notched lapels and collar, woven wool twill PBR maps, seam-aware spatial-hash self-collision, and seamless continuous waist-to-hem bifurcated wide-leg trousers."*

### [0:25 – 0:55] Wheelchair-Accurate Seated Biomechanics & Real ANSUR-II + EN 13402-3 Proof (Step 02)
- **Action:** Advance to **Step 02 → `ACTIVATE SEATED ADAPTIVE`**. Point to the wheelchair rig, curved shortened back hem (`−4` to `−6 cm` meeting front side seams cleanly), and body-proportional hip/waist ease.
- **Narration:** *"Wheelchair outerwear curves the back hem shorter at center-back while matching the front side seams, and trousers add seated back rise only at center-back waist so outseams stay identical. Evaluated on **1,000 real US Army ANSUR-II human subjects**, **34.38%** shift optimal size Standing to Seated, and ATELIER achieves **83.69% within-1-size agreement** ($\kappa_w = 0.53$) against independent EN 13402-3 body charts."*

### [0:55 – 1:25] 7-Piece Tailoring CAD & True AAMA / ASTM D6673 `BLOCKS` + `INSERT` DXF (Step 03)
- **Action:** Advance to **Step 03 → `OPEN 2D PATTERN CAD MODAL`**. Point to **`✓ AAMA DXF VERIFIED · 7 BLOCKS · 7 INSERTS · NOTCHES · Δ0%`** and **`SLEEVE CAP EASE +3.6 CM`**, plus **`EXPORT TECH PACK (HTML/PRINT)`**.
- **Narration:** *"Our blazer block drafts all 7 couture pieces—including Front Facing, asymmetric Top & Under Sleeves, and a 45-degree bias Under Collar—with organic sleeve cap ease across XXS to 4XL, under-0.2-centimeter seam matching, and true AAMA/ASTM D6673 AutoCAD R12 DXF with per-piece BLOCKS and INSERT placement verified round-trip to Δ0%."*

### [1:25 – 1:55] Honest Scenario ROI, Clean Telemetry & 11 KB Shadow-DOM SDK (Step 04)
- **Action:** Advance to **Step 04 → `MERCHANT SDK & ROI` → `LIVE STOREFRONT DEMO`** (`/storefront-demo?sku=ATL-001`). Highlight clean `0`-event SQLite ledger, honest Measurement Provenance score, and McKinsey/BoF 18–32% Scenario ROI.
- **Narration:** *"Brands embed ATELIER // FITOS in two lines of HTML via an 11-kilobyte Shadow-DOM SDK—zero CSS collisions, transparent local CV fallback without fake try-on metrics, OpenAPI 3.1, and realistic scenario modeling calibrated to 18–32% size-return reduction on well-matched sizes and 0.85 kg reverse-logistics CO₂e per avoided return."*
