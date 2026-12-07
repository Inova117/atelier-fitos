# ATELIER // FITOS
**Computational Garment Fit Physics, Multi-Panel XPBD Cloth Simulation, Industrial 2D CAD & Zero-Return Virtual Try-On OS**

*Built for **HackTheFashion Global'26** · Unifying Try-On Commerce, Styling & Wardrobe, and Fashion for Everyone.*

---

## Visual Tour (Real WebGL & CAD Captures)

| Live 3D XPBD Multi-Panel Physics (Articulated Sleeves) | Bifurcated 3-Panel Trouser Legs + Capsule SDFs |
| :---: | :---: |
| ![Fitting Studio XPBD Sleeves](docs/screenshots/01-fitting-studio-xpbd-sleeves.png) | ![Trouser Bifurcated XPBD](docs/screenshots/02-trouser-bifurcated-xpbd.png) |

| Round-Trip Verified AutoCAD R12 `.dxf` CAD Modal (`Δ0%`) | 11 KB Shadow-DOM Commerce SDK & Zero-Return ROI |
| :---: | :---: |
| ![Pattern CAD DXF Verified](docs/screenshots/03-pattern-cad-dxf-verified.png) | ![Merchant SDK & ROI](docs/screenshots/04-merchant-sdk-roi.png) |

---

## Why Virtual Try-On Alone Fails ($100B+ Return Crisis)

Generative Virtual Try-On (VTON) models optimize for **photographic plausibility**, not **physical wearability**. A diffusion model will make an XS rigid cotton shirt *look* smooth on a 108 cm chest—even though in reality the shoulder seam pinches and the front placket gapes open.

As a result, fashion e-commerce still bleeds **30–40% return rates ($100B+/year)**, creates **~2.6 billion kg of returned apparel landfill waste**, and systematically excludes extended (`XXS`–`4XL`), petite/tall, asymmetrical, and seated/wheelchair wearers.

**ATELIER // FITOS** bridges haute couture tailoring, computational mechanics, industrial CAD, and e-commerce deployment in one production-hardened platform:

### Flagship Engineering Capabilities
1. **Multi-Panel Real-Time XPBD Cloth Physics Engine (`packages/core/src/cloth-xpbd.ts`, `cloth-panels.ts`, `web/src/three/clothPhysics.ts`)**
   - Extended Position-Based Dynamics (**Macklin, Müller & Chentanez 2016 Algorithm 1**) running live at 60 FPS in Three.js WebGL with `-9.81 m/s²` gravity, GSM-derived vertex mass, anisotropic warp/weft/shear/2-hop bending compliance, and true per-vertex mechanical elongation strain ($\varepsilon = (L-L_0)/L_0$).
   - **Category-Specific Multi-Panel Topology:**
     - **Outerwear / Tops / Knit / Adaptive:** Torso shell + **2 articulated XPBD sleeves** stitched to the armscye via live `seam` constraints and colliding against tapered arm **Capsule SDFs** derived from `armLengthCm` & `shoulderWidthCm`.
     - **Trousers:** Sculpted pelvic yoke + **2 independent bifurcated XPBD leg panels** colliding against anatomical thigh/calf Capsule SDFs derived from `hipCm` & `inseamCm` (Standing & Seated articulation).
     - **Dress:** Fitted bodice + expanded 45° true-bias skirt flare with low diagonal shear resistance.
   - **`Motion Impulse` Control:** Runway stride / air-draft impulse scaled inversely to fabric GSM (`220 / gsm`) so 130 GSM mulberry silk billows dynamically while 340 GSM wool and 490 GSM cashmere overcoat respond with authentic weight.
2. **Industrial 2D Flat Pattern CAD + Round-Trip AutoCAD R12 `.dxf` Validator + Printable Tech-Pack (`pattern-blocks.ts`, `pattern-export.ts`, `dxf-validator.ts`, `techpack-sheet.ts`)**
   - Generates Aldrich/Müller flat blocks (Front Bodice, Back Bodice, Tailored Sleeve / Front & Back Trouser Panels) with cubic Bézier armscye/neckline/crotch curves, waist/contour darts, `1.5 cm` outward mitered seam allowance, straight/45°-bias grainlines, seated wheelchair adjustments (`-4.5 cm` anterior hem, `+3.0 cm` posterior panel), cut area (`m²`), and 150 cm bolt yardage.
   - Exports 1:1 millimeter `.svg` and authentic **AutoCAD R12 ASCII `.dxf`** (`AC1009`, `$INSUNITS=4`, named layers `SEAM_LINE`, `CUT_LINE_15MM`, `DARTS`, `GRAINLINE`, `ANNOTATIONS`) importable in CLO3D, Browzwear, Gerber, Lectra, and AutoCAD.
   - **Independent Round-Trip DXF Validator** parses every exported DXF pair stream and verifies structural sections, closed polylines, zero `NaN`s, and geometric area agreement within `±1%` (**`Δ0%` verified live in-modal**), alongside a 1-click **`EXPORT TECH PACK (HTML/PRINT)`** factory sheet.
3. **1,000-Profile ANSUR-II Anthropometric & XPBD Validation Study (`scripts/anthropometric-validation.ts`, `VALIDATION_STUDY.md`)**
   - Deterministic benchmark (`npm run validate:fit`, seed `20260418`) across **1,000 ANSUR-II-calibrated profiles** (`8,000` fit evaluations + `120` stratified multi-panel XPBD drops, including `250` Seated/Wheelchair profiles and `201` with `≥ 1.5 cm` asymmetry):
     - **Mean Fit Index:** `87.11 / 100` (Median P50 `89`, P95 `96`)
     - **Standing → Seated Size-Shift Rate:** **`34.95%`** (proving why static standing size charts fail wheelchair users)
     - **Honest Edge-Case Reporting:** `14.25%` extreme-ratio/boundary evaluations explicitly flagged for bespoke 2D CAD pattern adjustment instead of faking a green score
     - **XPBD Numerical Stability:** **`100%`** (`120/120` drops, `0` NaN/Inf divergences, `5.28%` mean peak strain)
     - **Projected Impact:** **`−69.79%`** predicted return-risk drop · **`1.12 kg CO₂e`** & **`628.6 L water`** saved per order (**`111.9 metric tons CO₂e` / 100,000 orders**)
4. **Browser Pose CV + Webcam + CIEDE2000 Digital Closet + Clothsy AI v1 Proxy + 11.0 KB Shadow-DOM SDK**
   - **MediaPipe 33-pt Pose + Sobel contour CV** + live webcam capture + `2.5×` optical caliper loupe + `16×24` textured 2D mesh-warp.
   - Exact **Sharma et al. (2005) CIEDE2000 ($\Delta E_{2000}$)** skin/wardrobe colorimetry + Cost-Per-Wear economics + Brand Tech-Pack CSV/Markdown/JSON importer.
   - Server-side **Clothsy AI API v1 proxy** with mandatory SQLite biometric consent auditing, **SQLite WAL + `foreign_keys` + `busy_timeout=5000` + `schema_migrations` + composite indexes**, OOM-hardened rate-limiter (`MAX_RATE_LIMIT_BUCKETS = 2000` LRU eviction), and full **OpenAPI 3.1.0** contract at `GET /api/openapi.json`.
   - Zero-dependency **11.0 KB Shadow-DOM Web Component (`<atelier-fit-button>`)** demonstrated live at `/storefront-demo` and walked through via the in-app **`GUIDED TOUR`** (4 live actionable judge steps).

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser Atelier Studio (React 19 + Three.js WebGL)"]
    UI["Fitting Studio + Guided Tour"]
    XPBD["Multi-Panel XPBD Cloth Bridge"]
    CV["MediaPipe 33-pt Pose + Sobel CV"]
    CAD["2D Pattern CAD Modal + DXF Verifier"]
  end

  subgraph Core["Isomorphic Physics & CAD Core (@atelier/core)"]
    FIT["Anisotropic 6-Zone Fit Physics"]
    SOLVER["Macklin XPBD Solver + Capsule SDFs"]
    PAT["Aldrich/Muller Blocks + DXF R12 + Tech-Pack"]
    COL["CIEDE2000 Colorimetry + LCA Impact"]
  end

  subgraph Backend["Hono REST API + Security Middleware (Node 22+)"]
    API["Domain Routers + OpenAPI 3.1.0"]
    RL["OOM-Safe Sliding-Window Rate Limiter"]
    VTON["Clothsy AI v1 Server Proxy"]
    DB[("SQLite WAL + Migrations + Indexes")]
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

### Prerequisites
- **Node.js ≥ 22.13** (uses native `node:sqlite`, zero native C++ build steps)

### Install, Validate & Run (Production)
```bash
npm install
cp .env.example .env
# Optional: set CLOTHSY_API_KEY=clothsy_live_... in .env (or via the in-app BYOK button)

npm run build
npm start
# Open http://127.0.0.1:8787  (or click "GUIDED TOUR" in the top bar)
# Live Storefront SDK Demo: http://127.0.0.1:8787/storefront-demo
# OpenAPI 3.1.0 Contract:   http://127.0.0.1:8787/api/openapi.json
```

### Full Verification & 1,000-Profile Study
```bash
npm run validate:fit   # Re-runs 8,000 fit simulations + 120 XPBD drops -> VALIDATION_STUDY.md
npm run typecheck      # Strict TypeScript (0 errors)
npm run lint           # Biome linter across 85+ files (0 diagnostics)
npm test               # 11 test suites / 77+ automated tests
npm run test:smoke     # Live production E2E smoke test + SIGTERM shutdown check
```

### 1-Click Cloud Deploy (Docker · Fly.io · Render)
- **Docker:** `docker build -t atelier-fitos . && docker run -p 8787:8787 atelier-fitos`
- **Fly.io:** `fly launch --copy-config --no-deploy && fly volumes create atelier_data --size 1 && fly deploy` (configured in [`fly.toml`](./fly.toml))
- **Render Blueprint:** Connect repository directly using [`render.yaml`](./render.yaml) (persistent SQLite disk + `/api/health` checks)

---

## 2-Line E-Commerce Brand Integration

```html
<script src="https://your-atelier-host/sdk/atelier-fit-sdk.js" defer></script>
<atelier-fit-button
  product-sku="ATL-001"
  api-base="https://your-atelier-host"
  brand="ATELIER STUDIO"
></atelier-fit-button>
```

---

## Documentation & Engineering Artifacts
- [VALIDATION_STUDY.md](./VALIDATION_STUDY.md) — 1,000-profile ANSUR-II & multi-panel XPBD empirical benchmark ([raw JSON](./data/fit-validation-1000.json))
- [DEVPOST_SUBMISSION.md](./DEVPOST_SUBMISSION.md) — HackTheFashion Global'26 submission package & 90–120s judge demo script
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Computational mechanics, CV pipeline, Clothsy v1 contract & SDK internals
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Parisian couture visual architecture (*The Row × Aesop × CLO3D*)
- [fly.toml](./fly.toml) · [render.yaml](./render.yaml) · [Dockerfile](./Dockerfile) — Production cloud deployment manifests
