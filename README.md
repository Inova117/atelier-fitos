# ATELIER // FITOS
**Pattern-Driven Sewn Multi-Panel XPBD Cloth Physics, AAMA/ASTM D6673 CAD, Real ANSUR-II Validation & Zero-Return Virtual Try-On OS**

*Built for **HackTheFashion Global'26** · Unifying Try-On Commerce, Styling & Wardrobe, and Fashion for Everyone.*

---

## Visual Tour (Real WebGL & AAMA CAD Captures)

| Sewn 5-Panel XPBD Wool Blazer (Notched Lapels, Collar & Twill PBR) | Bifurcated Wide-Leg Pleated Trousers (Clean Leg Separation) |
| :---: | :---: |
| ![Fitting Studio XPBD Sleeves](docs/screenshots/01-fitting-studio-xpbd-sleeves.png) | ![Trouser Bifurcated XPBD](docs/screenshots/02-trouser-bifurcated-xpbd.png) |

| AAMA / ASTM D6673 Round-Trip Verified DXF CAD Modal (`Δ0%`) | Clean 11 KB Shadow-DOM Commerce SDK & Scenario ROI |
| :---: | :---: |
| ![Pattern CAD DXF Verified](docs/screenshots/03-pattern-cad-dxf-verified.png) | ![Merchant SDK & ROI](docs/screenshots/04-merchant-sdk-roi.png) |

---

## Why Virtual Try-On Alone Fails ($100B+ Return Crisis)

Generative Virtual Try-On (VTON) models optimize for **photographic plausibility**, not **physical wearability**. A diffusion model will make an XS rigid cotton shirt *look* smooth on a 108 cm chest—even though in reality the shoulder seam pinches and the front placket gapes open.

**ATELIER // FITOS** bridges patternmaking, computational cloth mechanics, industrial CAD, inclusive biomechanics, and e-commerce deployment in one honest, production-hardened platform:

### Flagship Engineering Capabilities
1. **Pattern-Driven Sewn Multi-Panel XPBD Cloth Engine (`packages/core/src/cloth-xpbd.ts`, `cloth-panels.ts`, `cloth-bodice.ts`, `web/src/three/clothPhysics.ts`, `tailoredDetails.ts`)**
   - Extended Position-Based Dynamics (**Macklin, Müller & Chentanez 2016 Algorithm 1**) running live at 60 FPS in Three.js WebGL with `-9.81 m/s²` gravity, GSM-derived vertex mass, anisotropic warp/weft/shear/2-hop bending compliance, and **O(N) 3D spatial-hash cloth self-collision**.
   - **Sewn 2D-to-3D Panel Construction:**
     - **Outerwear / Tops / Knit (`5 sewn panels`):** Front-Left & Front-Right panels (with 2 cm button overlap, open V-neck break & curved Savile Row front hem cutaway), Back panel, and **2 articulated two-piece XPBD sleeves** stitched via real side-seam & armscye XPBD `seam` constraints + arm Capsule SDFs.
     - **Haute Couture 3D Tailoring & PBR:** Procedural woven double-faced wool diagonal twill **albedo + tangent-space normal + roughness** CanvasTextures, sculpted 3D folded notched lapels with roll-line catchlight, structured collar stand & fall, jetted welt pockets, and sculpted horn buttons.
     - **Trousers (`5 sewn panels`):** Sculpted pelvic yoke + **2 clearly separated bifurcated wide-leg XPBD panels** with visible daylight leg separation, waistband, and thigh/calf Capsule SDFs.
   - **`Motion Impulse` Control:** Runway stride / studio breeze impulse scaled inversely to fabric GSM (`220 / gsm`) so 130 GSM mulberry silk ripples far more dynamically than 340 GSM wool or 490 GSM cashmere overcoat.
2. **Real Sewable Tailoring Patterns + Industry-Grade AAMA / ASTM D6673 DXF + Printable Tech-Pack (`pattern-blocks.ts`, `pattern-pieces-aux.ts`, `pattern-export.ts`, `dxf-validator.ts`, `techpack-sheet.ts`)**
   - Generates real sewable blocks: **Front Bodice + 2 cm CF extension + Notched Lapel**, **Back Bodice**, **Two-Piece Tailored Sleeve**, and **Two-Piece Tailored Collar** (plus Front/Back Trouser Panels) with proportional `XXS–4XL` grading.
   - **Tailoring Cap-Ease Invariant Verified Across ALL 9 Sizes (`XXS–4XL`):** Bisection solver guarantees `sleeveCapArc − armholeArc = 3.39–3.40 cm` (strictly inside the industrial `2.5–4.5 cm` tailoring ease band!).
   - **AAMA / ASTM D6673 AutoCAD R12 `.dxf` Export & Round-Trip Verifier:** Exports all 7 standard apparel CAD layers (`L1` Cut Boundary 15mm SA, `L4` Balance Notches, `L7` Grainline, `L8` Internal Lines & Darts, `L13` Drill/Button Points, `L14` Sew Line, `L15` Annotations), verified live via independent round-trip DXF parsing (`Δ0%` geometric area error) + 1-click **`EXPORT TECH PACK (HTML/PRINT)`**.
3. **Proportional Wheelchair / Seated Biomechanics & Non-Linear ASTM Plus-Size Grading (`fit-mechanics.ts`, `catalog.ts`)**
   - Body-proportional seated kinematics derived from femoral/torso proportions: **shortens outerwear back hem (`−4.0` to `−6.0 cm`)** so wheelchair users never sit on bunched wool, scales hip spread & seated waist ease proportionally, adds push-rim wrist clearance, and raises trouser posterior rise (`+4.0` to `+4.8 cm`).
   - Non-linear `XL–4XL` grading (ASTM D6960 / ISO 8559-2 proportions) + neutral **ISO / EN 13402, ASTM D5585, BS, UNI, JIS** standard reference table (zero fabricated brand offsets; import any brand's real CSV via Tech-Pack Importer).
4. **Real US Army ANSUR-II (Gordon et al., 2014) Validation Study (`scripts/anthropometric-validation.ts`, `VALIDATION_STUDY.md`, `data/ansur2-real-sample.json`)**
   - Evaluated directly on **1,000 real open-access US Army ANSUR-II human subjects** (500 female + 500 male, SHA-256 verified against public NATICK/TR-15/007 CSVs, `8,000` fit evaluations + `120` sewn-panel XPBD drops):
     - **Mean Optimal Fit Index:** `87.38 / 100` (Median P50 `89`, P05 `77`, P95 `95`)
     - **Standing → Seated Optimal Size-Shift Rate:** **`34.38%`**
     - **Residual RTW Critical-Tension Edge Cases:** `8.26%` transparently flagged for bespoke MTM CAD adjustment
     - **Tailoring Cap Ease (`XXS–4XL`):** `3.39–3.40 cm` (`9/9` sizes pass AAMA round-trip DXF check)
     - **Sewn Multi-Panel XPBD Stability:** **`100%`** (`120/120` drops, `5.78%` mean peak strain)
     - **Literature-Backed Scenario Estimates (McKinsey/BoF 18–32% band, `0.85 kg CO₂e`/avoided parcel):** `−27.3%` mean size-return reduction · `0.076 kg CO₂e`/order · `7.6 metric tons CO₂e` / 100k orders (*clearly labeled as Scenario Estimates, not live A/B claims*).
5. **Honest No-Key Photo Mode, Clean Live Telemetry, Clothsy AI v1 Proxy & 11.0 KB Shadow-DOM SDK**
   - Without a BYOK key, local photo mode is transparently labeled **`Anatomical Fit & Tension Heatmap Overlay (Local CV Mode)`** (with articulated sleeves & seam-ease contours) and **never logs fake `tryon_completed` savings**.
   - Live SQLite telemetry starts **clean at `0` events** (with an explicit, labeled `Load Sample Merchant Session` option), backed by SQLite WAL + `foreign_keys=ON` + `busy_timeout=5000` + `schema_migrations` + composite indexes, OOM-hardened rate-limiter (`MAX_RATE_LIMIT_BUCKETS = 2000`), and OpenAPI 3.1.0 (`GET /api/openapi.json`).

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser Atelier Studio (React 19 + Three.js WebGL)"]
    UI["Fitting Studio + 4-Step Guided Tour"]
    XPBD["Sewn 5-Panel XPBD + Twill PBR + 3D Lapels"]
    CV["MediaPipe 33-pt Pose + Sobel CV Overlay"]
    CAD["AAMA D6673 Pattern Modal + DXF Verifier"]
  end

  subgraph Core["Isomorphic Physics & CAD Core (@atelier/core)"]
    FIT["Anisotropic Fit Physics + ISO/EN 13402"]
    SOLVER["Macklin XPBD + Spatial-Hash Self-Collision"]
    PAT["Sewable Blocks + AAMA DXF R12 + Tech-Pack"]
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
npm run validate:fit   # Runs 1,000 real ANSUR-II subjects (8,000 evals + 120 XPBD drops) -> VALIDATION_STUDY.md
npm run typecheck      # Strict TypeScript (0 errors)
npm run lint           # Biome linter (89 files, 0 diagnostics)
npm test               # 11 test suites / 75 automated tests
npm run test:smoke     # Live production E2E smoke test + OpenAPI + SIGTERM check
```
- **Docker:** `docker build -t atelier-fitos . && docker run -p 8787:8787 atelier-fitos`
- **Fly.io:** [`fly.toml`](./fly.toml) · **Render Blueprint:** [`render.yaml`](./render.yaml)
