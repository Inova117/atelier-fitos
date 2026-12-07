# ATELIER // FITOS
**Pattern-Driven Sewn Multi-Panel XPBD Cloth Physics, AAMA/ASTM D6673 CAD, Real ANSUR-II Validation & Return-Reducing Computational Tailoring OS**

*Built for **HackTheFashion Global'26** · Unifying Try-On Commerce, Styling & Wardrobe, and Fashion for Everyone.*

---

## Visual Tour (Real WebGL & AAMA CAD Captures)

| Pattern-Driven 5-Panel XPBD Wool Blazer (Tight Shoulders, Drafted Lapels & Twill PBR) | Seamless Pattern-Driven Bifurcated Wide-Leg Trouser (Zero Hip Gap) |
| :---: | :---: |
| ![Fitting Studio XPBD Sleeves](docs/screenshots/01-fitting-studio-xpbd-sleeves.png) | ![Trouser Bifurcated XPBD](docs/screenshots/02-trouser-bifurcated-xpbd.png) |

| AAMA / ASTM D6673 `BLOCKS` + `INSERT` Verified DXF CAD (`Δ0%`, 7 Pieces) | Seated Wheelchair Adaptive Biomechanics (Curved Shortened Back Hem) |
| :---: | :---: |
| ![Pattern CAD DXF Verified](docs/screenshots/03-pattern-cad-dxf-verified.png) | ![Seated Adaptive Biomechanics](docs/screenshots/05-seated-adaptive-biomechanics.png) |

| Clean 11 KB Shadow-DOM Commerce SDK (`XXS–4XL`) & Scenario ROI | Seated Trouser Biomechanics (`+4.4 cm` CB Rise, Sealed Crotch) |
| :---: | :---: |
| ![Merchant SDK & ROI](docs/screenshots/04-merchant-sdk-roi.png) | ![Seated Trouser Biomechanics](docs/screenshots/06-seated-trouser-biomechanics.png) |

---

## Why Virtual Try-On Alone Fails ($100B+ Return Crisis)

Generative Virtual Try-On (VTON) models optimize for **photographic plausibility**, not **physical wearability**. A diffusion model will make an XS rigid cotton shirt *look* smooth on a 108 cm chest—even though in reality the shoulder seam pinches and the front placket gapes open.

**ATELIER // FITOS** bridges patternmaking, computational cloth mechanics, industrial CAD, inclusive biomechanics, and e-commerce deployment in one honest, production-hardened platform:

### Flagship Engineering Capabilities
1. **Pattern-Driven Sewn Multi-Panel XPBD Cloth Engine (`packages/core/src/cloth-xpbd.ts`, `cloth-panels.ts`, `cloth-bodice.ts`, `cloth-trouser.ts`, `web/src/three/clothPhysics.ts`, `tailoredDetails.ts`)**
   - Extended Position-Based Dynamics (**Macklin, Müller & Chentanez 2016 Algorithm 1**) running live at 60 FPS in Three.js WebGL with `-9.81 m/s²` gravity, GSM-derived vertex mass, anisotropic warp/weft/shear/2-hop bending compliance, and **seam-aware O(N) 3D spatial-hash cloth self-collision**.
   - **Direct 2D `PatternPiece.seamOutline` → 3D Sewn Cloth Construction:**
     - **Outerwear / Tops / Knit (`5 sewn panels`):** `buildMultiPanelClothMesh()` directly drafts `generateGarmentPatternBlueprint()` and builds Front-L/R, Back, and 2 sleeves from `PatternPiece.seamOutline` (tight shoulder hug with zero cape flare, real drafted curved seated back hem, and 3D notched lapels/collar sized directly from `front-bodice.lapelContour` & `top-collar`), stitched via real side-seam, CF, and armscye XPBD `seam` constraints + procedural diagonal wool twill normal/roughness PBR maps.
     - **Trousers (`4 continuous waist-to-hem sewn panels`):** Built directly from `front-trouser.seamOutline` & `back-trouser.seamOutline`, smoothly bifurcating from the pelvis into wide-leg cylinders around thigh/calf Capsule SDFs with **zero horizontal hip seam gap** and unmistakable daylight leg separation, stitched along full outseams, inseams, CF fly, and CB rise.
   - **`Motion Impulse` Control:** Runway stride / studio breeze impulse scaled inversely to fabric GSM (`220 / gsm`).
2. **Realistic Tailoring Blocks + True Two-Piece Sleeve + AAMA / ASTM D6673 `BLOCKS` + `INSERT` DXF (`pattern-blocks.ts`, `pattern-pieces-aux.ts`, `pattern-pieces-couture.ts`, `pattern-export.ts`, `dxf-validator.ts`)**
   - **7 Tailored Outerwear Blocks:** `Front Bodice + Lapel`, `Back Bodice`, `Front Facing (Fused Interlining)`, asymmetric `Top Sleeve (2-PC)` + `Under Sleeve (2-PC)` with aligned pitch notches, `Top Collar`, and `Under Collar (45° Bias)`.
   - **4 Tailored Trouser Blocks:** `Front Trouser (2 Real Pleats: 2 × 1.75 cm)`, `Back Trouser` (seated back rise added strictly at CB waist sloping to 0 at side seam), `Contoured Waistband` (matching stitched waist circumference), and `Fly Shield (J-Fly)`.
   - **Organic Size M Proportions, 8.6 cm Graded Lapel, 26.5 cm Cuff, +0.8 cm Back-Shoulder Ease & `< 0.2 cm` Seam Matching:** Size M blazer drafts `46.22 cm` armhole (`46–48 cm`), `35.8 cm` bicep (`35–38 cm`), `15.66 cm` cap height (`15–17 cm`), **`26.49 cm` combined cuff (`25–28 cm`)**, **`8.6 cm` size-graded notched lapel (`7–9 cm`)**, **`+0.8 cm` Savile Row back-shoulder ease**, and **organic `2.74–4.18 cm` sleeve cap ease across all 9 sizes (`XXS–4XL`)**. Side seams, collar-to-neckline (`0.00 cm` delta across `XXS–4XL` with CB fold notch at `x=0` & shoulder-point notch), sleeve forearm/hindarm seams, trouser outseams/inseams (standing & seated), and waistband circumference all match to `< 0.2 cm`.
   - **Strict AutoCAD R12 (`AC1009`) AAMA / ASTM D6673 `.dxf` Export & Round-Trip Verifier:** Pure 7-bit ASCII, zero R2000+ `$INSUNITS`, per-piece `BLOCK` definitions in `SECTION BLOCKS` instantiated via `INSERT` in `SECTION ENTITIES` across all 7 AAMA layers (`1, 4, 7, 8, 13, 14, 15`), verified live round-trip (`Δ0%` geometric area error) + 1-click **`EXPORT TECH PACK (HTML/PRINT)`**.
3. **Proportional Wheelchair / Seated Biomechanics & Unified ASTM D5585 / D6240 Standards (`fit-mechanics.ts`, `catalog.ts`)**
   - Body-proportional seated kinematics: **curves outerwear back hem shorter (`−4.0` to `−6.0 cm` at CB)** while meeting front side seams cleanly so wheelchair users never sit on bunched wool; scales hip spread, seated waist, push-rim reach, wrist clearance, and trouser CB posterior rise (`+4.0` to `+4.8 cm`).
   - Non-linear `XL–4XL` ASTM D6960 grading + **ONE unified `UNIFIED_ASTM_BODY_CHART` (ASTM D5585 / ASTM D6240, `EU 38 = UK 10`)** + realistic trouser waistband ease (`> 8 cm` flagged loose waist) + neutral **Atelier Reference Archetype** tech-pack importer.
4. **Real US Army ANSUR-II (Gordon et al., 2014) + Unified ASTM D5585/D6240 Benchmark (`scripts/anthropometric-validation.ts`, `VALIDATION_STUDY.md`, `data/ansur2-real-sample.json`)**
   - Evaluated directly on **1,000 real open-access US Army ANSUR-II human subjects** (500 female + 500 male, SHA-256 verified against public NATICK/TR-15/007 CSVs, `8,000` evaluations + `120 × 100`-substep pattern-driven XPBD drops):
     - **Outside Reference Benchmark (ATELIER vs `UNIFIED_ASTM_BODY_CHART` ASTM D5585 / D6240):** Exact Size Agreement **`36.84%`** · Within ±1 Size Agreement **`89.94%`** · Cohen's **$\kappa = 0.241$** · Linear Weighted **$\kappa_w = 0.598$**
     - **Internal Physics Ease Score (0–100):** Mean `86.03` (Median P50 `87`, P05 `73`, P95 `95`)
     - **Standing → Seated Optimal Size-Shift Rate:** **`35.52%`**
     - **Organic Sleeve Cap Ease (`XXS–4XL`):** `2.74–4.18 cm` (`9/9` sizes pass strict R12 AAMA `BLOCKS` + `INSERT` round-trip DXF)
     - **Pattern-Driven XPBD Stability (`120 drops × 100 substeps`, 2D pattern rest lengths bounded `[0.92, 1.08]` + Bridson strain limiting):** **`100%`** (`6.45%` overall mean peak strain; trouser `3.70%` mean / `6.88%` P95, wool blazer `6.78%` mean / `8.26%` P95)
     - **Literature-Backed Scenario Estimates (McKinsey/BoF 18–32% band on well-matched sizes; `0%` on poor fits; `0.85 kg CO₂e`/avoided return parcel):** `−17.1%` cohort-wide mean size-return reduction · `0.048 kg CO₂e`/order · `4.8 metric tons CO₂e` / 100k orders (*clearly labeled as Scenario Estimates, not live retail A/B claims*).
5. **Honest No-Key Photo Mode, Measurement Provenance, Clean Live Telemetry & 11 KB Shadow-DOM SDK**
   - Without a BYOK key, local photo mode runs transparently as **`Anatomical Fit & Tension Heatmap Overlay (Local CV Mode)`** and never logs fake `tryon_completed` savings.
   - Displays an honest **Measurement Provenance Score** derived from input source (`DIRECT TAPE / ANSUR` vs `LOCAL CV ESTIMATE`) and size-margin clarity (never a hardcoded `98% CONF`), awards `0%` return reduction to poorly fitting sizes, and starts live SQLite telemetry clean at `0` events (with an explicit `Load Sample Merchant Session` loader).

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser Atelier Studio (React 19 + Three.js WebGL)"]
    UI["Fitting Studio + 4-Step Guided Tour"]
    XPBD["Pattern-Driven XPBD + Twill PBR + Drafted 3D Lapels"]
    CV["MediaPipe 33-pt Pose + Sobel CV Overlay"]
    CAD["AAMA D6673 Pattern Modal + BLOCKS/INSERT Verifier"]
  end

  subgraph Core["Isomorphic Physics & CAD Core (@atelier/core)"]
    FIT["Anisotropic Fit Physics + UNIFIED_ASTM_BODY_CHART (ASTM D5585 / D6240)"]
    PAT["7-Piece Tailoring Blocks + AAMA BLOCKS+INSERT DXF"]
    SOLVER["Macklin XPBD + Seam-Aware Spatial-Hash Self-Collision"]
    COL["CIEDE2000 Colorimetry + Scenario Impact"]
  end

  subgraph Backend["Hono REST API + Security Middleware (Node 22+)"]
    API["Domain Routers + OpenAPI 3.1.0"]
    RL["OOM-Safe LRU Rate Limiter (2000 Cap)"]
    VTON["Clothsy AI v1 Proxy (Honest No-Key Gate)"]
    DB[("SQLite WAL + Migrations + Composite Indexes")]
  end

  subgraph Commerce["Merchant Storefront Integration"]
    SDK["11 KB Shadow-DOM Web Component"]
    DEMO["Live /storefront-demo Sandbox"]
  end

  UI --> XPBD --> SOLVER
  PAT --> SOLVER
  UI --> CV
  UI --> CAD --> PAT
  UI --> API
  SDK --> API
  DEMO --> SDK
  API --> RL --> FIT
  API --> COL
  API --> VTON
  API --> DB
```

---

## Quick Start

```bash
npm install
cp .env.example .env
# Optional: set CLOTHSY_API_KEY=clothsy_live_... in .env (or via the in-app BYOK modal)

npm run build
npm start
# Studio UI + Guided Tour: http://127.0.0.1:8787
# Storefront SDK Demo:     http://127.0.0.1:8787/storefront-demo
# OpenAPI 3.1.0 Spec:      http://127.0.0.1:8787/api/openapi.json
```

### Verification Suite & Cloud Deploy
```bash
npm run validate:fit   # 1,000 real ANSUR-II subjects (8,000 evals + ASTM D5585/D6240 benchmark + 120×100 XPBD substeps)
npm run typecheck      # Strict TypeScript (0 errors)
npm run lint           # Biome linter (93 files, 0 diagnostics)
npm test               # 11 test suites / 78 automated tests
npm run test:smoke     # Live production E2E smoke test + OpenAPI + SIGTERM check
```
- **Docker:** `docker build -t atelier-fitos . && docker run -p 8787:8787 atelier-fitos`
- **Fly.io:** [`fly.toml`](./fly.toml) · **Render Blueprint:** [`render.yaml`](./render.yaml)
