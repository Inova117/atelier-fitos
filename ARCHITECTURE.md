# ARCHITECTURE — ATELIER // FITOS

## 1. System Overview

**ATELIER // FITOS** is a full-stack computational fashion-tech operating system structured in four clean, strictly-typed modules:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    EDITORIAL FLAGSHIP WEB APP (web/)                    │
│  React 19 + TypeScript + Vite                                           │
│  ├── Browser CV Pipeline (vision-cv.ts): Silhouette + Calipers + Lab KM │
│  ├── Drape & Tension Heatmap Renderer (drape-canvas.ts)                 │
│  ├── Fitting Room Studio  │  Wardrobe Graph Studio  │  Merchant SDK Lab │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ REST JSON / Multipart (HTTP)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             API SERVER & VTON ORCHESTRATOR (server/)                    │
│  Node.js 26 + Hono + Zod + Built-in SQLite (node:sqlite)                │
│  ├── /api/catalog     Pattern-graded specs (XXS–4XL, GSM, stretch)      │
│  ├── /api/profiles    Persistent Anthropometric Fit Passports           │
│  ├── /api/fit         Anisotropic Fit Physics + Cross-Brand Matrix      │
│  ├── /api/tryon       Clothsy AI API v1 Proxy + Consent Audit Ledger    │
│  ├── /api/wardrobe    Digital Closet CRUD + CIEDE2000 Pairing Engine    │
│  ├── /api/merchant    B2B SDK Event Stream + ROI / LCA Carbon Metrics   │
│  └── /sdk/atelier-fit-sdk.js  Compiled Zero-Dep Shadow DOM WebComponent │
└──────────┬──────────────────────────────────────────┬───────────────────┘
           │ Shared Isomorphic Engine                 │ Server-Only Bearer
           ▼                                          ▼
┌──────────────────────────────┐        ┌─────────────────────────────────┐
│   @atelier/core (packages/)  │        │  Clothsy AI Virtual Try-On API  │
│  ├── fit-physics.ts          │        │  api.clothsyai.fabricvton.com   │
│  ├── colorimetry.ts (ΔE00)   │        │  POST /images                   │
│  ├── wardrobe-graph.ts       │        │  POST /tryons (consent: true)   │
│  ├── sustainability.ts (LCA) │        │  GET  /tryons/:id (async poll)  │
│  └── catalog.ts              │        └─────────────────────────────────┘
└──────────────────────────────┘
```

---

## 2. Computational Engines (`packages/core`)

### 2.1 Anisotropic Garment Fit Physics (`fit-physics.ts`)
Unlike naive size charts that check `chestMin <= userChest <= chestMax`, Atelier FitOS models physical garment-body interaction per anatomical zone $z \in \{\text{shoulder}, \text{chest}, \text{waist}, \text{hip}, \text{sleeve}, \text{length}\}$:

1. **Effective Body Dimension ($B_z^{\text{eff}}$):**
   - Incorporates posture kinematics: in `seated` (wheelchair / adaptive) mode, posterior hip breadth increases by $+5.2\text{ cm}$ (soft-tissue lateral spread), waist expands $+2.4\text{ cm}$, required posterior back-rise increases $+5.0\text{ cm}$, and optimal anterior hem length shortens by $-4.5\text{ cm}$ to eliminate lap bunching.
   - Incorporates user asymmetry offset ($\pm\text{cm}$) and personal ease preference (`tailored`, `balanced`, `relaxed`).

2. **Zone Ease Delta ($\Delta e_z$):**
   $$\Delta e_z = G_z - B_z^{\text{eff}}$$
   Where $G_z$ is the finished garment circumference/measurement for size $s$ (including pattern grading & length variant `petite`/`regular`/`tall`).

3. **Anisotropic Hoop Strain ($\varepsilon_z$) & Fabric Stress Index:**
   - Every garment carries real textile mechanics: `weftStretchPct` (circumferential), `warpStretchPct` (vertical), `gsm`, `drapeCoefficient` ($0\text{–}1$), `recoveryRate`, and `construction` (`woven`, `knit`, `bias-cut`, `structured-tailoring`).
   - When $\Delta e_z < 0$, the fabric undergoes elastic stretch:
     $$\varepsilon_z = \frac{-\Delta e_z}{G_z} \times 100\%$$
   - Strain Utilization Ratio:
     $$U_z = \frac{\varepsilon_z}{\varepsilon_{\text{max,weft}} \cdot \text{recoveryRate}}$$
   - Classification:
     - $U_z > 0.85$ or $\Delta e_z < -1.5\text{ cm}$ on non-stretch woven $\rightarrow$ `critical_tension` (seam pull / button gape risk).
     - $0.45 < U_z \le 0.85$ $\rightarrow$ `snug_stretch`.
     - Within silhouette target ease band $\rightarrow$ `optimal_drape`.
     - Excess ease above silhouette ceiling $\rightarrow$ `oversized_excess` (shoulder drop / volume pooling).

4. **Cross-Brand Grading Translation:**
   - Computes equivalent sizes across 5 reference grading blocks (`Atelier Architectural`, `COS`, `Zara`, `Uniqlo`, `Maison Margiela`) with millimeter deltas.

### 2.2 Perceptual Colorimetry & CIEDE2000 (`colorimetry.ts`)
- Implements exact **sRGB $\rightarrow$ Linear RGB $\rightarrow$ CIE XYZ (D65) $\rightarrow$ CIELAB** conversion and full **Sharma, Wu & Dalal (2005) CIEDE2000 ($\Delta E_{2000}$)** color difference with lightness ($S_L$), chroma ($S_C$), hue ($S_H$), and interactive rotation ($R_T$) terms.
- Classifies user skin undertone (`warm`, `cool`, `neutral`) via $b^*/a^*$ chromaticity ratio and luminance contrast level (`low`, `medium`, `high`).
- Scores garment-to-skin harmony and garment-to-closet palette relationships (monochromatic, tonal neutral anchor, analogous, architectural complementary).

### 2.3 Wardrobe Compatibility Graph (`wardrobe-graph.ts`)
- Evaluates any candidate garment against the user's persistent Digital Closet:
  - **Color Harmony (35%)**: CIEDE2000 perceptual pairing + neutral-anchor boost.
  - **Silhouette Volume Balance (25%)**: Rewards editorial proportion contrast (e.g., structured/fitted top + relaxed wide trouser).
  - **Formality Coherence (20%)**: Distance on a 1–5 architectural formality axis.
  - **Season Overlap (20%)**: Multi-season utility weighting.
- Projects **Annual Wears** and **Cost-Per-Wear (€/wear)** to combat impulse overconsumption.

### 2.4 Return-Risk Actuarial & Sustainability LCA Model (`sustainability.ts`)
- Maps fit confidence, tension alerts, and bracketing behavior into a **Predicted Return Probability (%)** compared against the industry baseline (34% online apparel return rate).
- Computes per-order and merchant-aggregate:
  - **CO₂e Avoided (kg)**: Reverse logistics + 25% unresellable textile disposal factor (~4.8 kg CO₂e per prevented return).
  - **Water Preserved (L)**: Blended cotton/wool/linen lifecycle water impact (~2,700 L per prevented landfill garment).
  - **Merchant Net Margin Protected ($)**: Reverse shipping, inspection, steaming, restocking, and markdown recovery (~$26.50 average per return).

---

## 3. Browser Computer Vision Pipeline (`web/src/lib/vision-cv.ts`)

1. Accepts any uploaded user image (JPEG/PNG/WebP) or built-in calibrated studio silhouette reference.
2. Downscales onto an offscreen HTML5 Canvas (`320×440`) for sub-30ms deterministic processing.
3. Estimates background color distribution in CIELAB from image perimeter pixels (mean $\mu_{\text{bg}}$ and standard deviation $\sigma_{\text{bg}}$).
4. Segments foreground body mask via perceptual distance threshold + 3×3 majority morphological smoothing + largest connected horizontal spans.
5. Scans horizontal contour chords at anatomical height fractions (`shoulder: 0.185`, `chest: 0.275`, `waist: 0.415`, `hip: 0.535`, `hem: 0.89`).
6. Converts pixel widths to real centimeters via `cmPerPx = userHeightCm / silhouetteHeightPx` and estimates anatomical circumferences using **Ramanujan's ellipse perimeter formula**:
   $$C \approx \pi \left[ 3(a + b) - \sqrt{(3a + b)(a + 3b)} \right]$$
   using anthropometric depth-to-breadth ratios ($b/a$) per anatomical cross-section.
7. Runs **k-means clustering ($k=3$)** in CIELAB space over the upper portrait zone to extract dominant skin/undertone Lab swatch.
8. Exposes interactive draggable **Landmark Calipers** on the live canvas so users can adjust shoulder/chest/waist/hip width handles and watch measurements & fit physics update at 60 FPS.

---

## 4. Clothsy AI Virtual Try-On Proxy (`server/src/clothsy.ts`)

- Strictly server-side (`Authorization: Bearer <CLOTHSY_API_KEY>`). Never ships keys to browser bundles.
- Supports optional BYOK judge header (`X-Clothsy-Api-Key`) for live evaluation during HackTheFashion Global'26 judging.
- Enforces:
  - **Explicit user consent (`consent === true`)** persisted to `tryon_sessions` in SQLite.
  - **4 MB payload ceiling** matching Clothsy's `IMAGE_TOO_LARGE` contract.
  - **Async Job Lifecycle**: `POST /images` (optional upload) $\rightarrow$ `POST /tryons` (`202 Accepted`) $\rightarrow$ `GET /tryons/{id}` polling until `status: "success"`.
- **Transparent Fallback**: When no Clothsy key is configured, returns `engine: "local-physics-warp"` with zero deception—rendering our real geometric drape mesh & anatomical strain heatmap locally while showing the exact Clothsy payload that would be dispatched.

---

## 5. Embeddable Merchant SDK (`sdk/src/atelier-fit-sdk.ts`)

- Zero-dependency Web Component (`<atelier-fit-button>`) compiled with `esbuild` to `/dist/sdk/atelier-fit-sdk.js` (<15 KB minified).
- Uses **Shadow DOM** for complete CSS isolation inside Shopify Plus, Magento, or custom React/Next.js storefronts.
- Integration requires 2 lines of HTML:
  ```html
  <script src="https://your-atelier-host/sdk/atelier-fit-sdk.js" defer></script>
  <atelier-fit-button product-sku="ATL-001" api-base="https://your-atelier-host" brand="ATELIER"></atelier-fit-button>
  ```
- Emits real `atelier:size-selected` DOM CustomEvents to sync with the host store's Add-to-Cart size selector and logs telemetry (`widget_open`, `fit_simulated`, `size_applied`, `return_risk_reduced`) to `/api/merchant/events`.
