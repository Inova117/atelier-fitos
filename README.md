# ATELIER // FITOS
**Computational Garment Fit Physics, Browser Anthropometric Vision & Zero-Return Virtual Try-On OS**

*Built for **HackTheFashion Global'26** · Unifying Try-On Commerce, Styling & Wardrobe, and Fashion for Everyone.*

---

## Why Virtual Try-On Alone Fails ($100B+ Return Crisis)

Generative Virtual Try-On (VTON) models optimize for **photographic plausibility**, not **physical wearability**. A diffusion model will make an XS rigid cotton poplin shirt *look* flattering on a 108 cm chest—even though in physical reality the shoulder seam would pinch and the front placket would gape open.

As a result, fashion e-commerce still bleeds **30–40% return rates ($100B+/year)**, generates **~2.6 billion kg of returned apparel landfill waste**, and systematically excludes non-standard, petite/tall, asymmetrical, and wheelchair/seated bodies.

**ATELIER // FITOS v2** solves this by fusing **Clothsy AI Virtual Try-On (API v1)** with six real, production-engineered systems:

1. **Interactive 3D Parametric WebGL Body & Anisotropic Strain Shader (`web/src/components/Parametric3DViewport.tsx`)**
   - Full Three.js 360° studio viewport with PBR procedural textile weave bump maps, 3-point gallery lighting, and ACESFilmic tone mapping.
   - Lofted parametric human anatomy dynamically sculpted to exact profile measurements (`XXS`–`4XL`, height, shoulder, chest, waist, hip, asymmetry) with **articulated Standing vs. Seated Wheelchair 3D posture** (plus architectural titanium wheelchair seat silhouette).
   - Live 60fps per-vertex biomechanical strain shader (Sage optimal drape, Ochre elastic stretch, Terracotta critical tension with sinusoidal pull-wrinkle vertex displacement, Slate surplus ease) + Textile PBR + Wireframe Pattern Mesh modes.
2. **Real-World Pose CV + Webcam + 2D Textured Mesh-Warp (`web/src/lib/vision-cv.ts`, `mesh-warp.ts`)**
   - Multi-stage browser CV integrating **MediaPipe `PoseLandmarker` (33 skeletal joints)** + **Sobel horizontal edge-gradient outer-contour scanning** + Ramanujan ellipse perimeter solver.
   - **Live Webcam Capture (`getUserMedia`)**, explicit per-landmark confidence readouts (zero silent fallbacks), **2.5× Optical Magnifier Loupe** while dragging caliper pins, and a `16×24` subdivided bilinear textured fabric **Mesh-Warp** over real uploaded photos.
3. **Anisotropic 2D-to-3D Textile Fit Physics & Brand Tech-Pack Importer (`packages/core/src/fit-physics.ts`, `techpack-parser.ts`)**
   - Real pattern-graded garment specs across **9 inclusive sizes (`XXS`–`4XL`) × 3 length blocks (`Petite` / `Regular` / `Tall`)** against warp/weft elasticity, GSM, recovery rate, and Seated/Wheelchair kinematics (`+5.2 cm` hip spread, `+2.4 cm` waist ease, `-4.5 cm` lap-clearance hem).
   - **Real Brand Size-Chart Parser**: import any brand's CSV, Markdown table, or JSON spec (auto-detecting `cm` vs `inches`, pit-to-pit half-measures, and EU/US size aliases), persist directly to SQLite `custom_garments`, and simulate in 3D WebGL immediately.
4. **CIEDE2000 ($\Delta E_{2000}$) Digital Closet & Agentic Wardrobe Advisor (`colorimetry.ts`, `wardrobe-graph.ts`, `server/src/advisor.ts`)**
   - Exact **Sharma et al. (2005) CIEDE2000** color difference verified against published reference pairs, paired with silhouette volume balance and Cost-Per-Wear economics.
   - **Agentic Master Tailor & Stylist**: supports BYOK **OpenAI**, **Anthropic**, and **Google Gemini** strictly grounded in computed physics/$\Delta E_{2000}$ telemetry, PLUS a 100% deterministic local mathematical stylist evaluating GSM thermal comfort, occasion formality, and multi-piece closet looks.
5. **Native Clothsy AI API v1 Proxy + Drop-In 11.2 KB Shadow DOM SDK & Live `/storefront-demo`**
   - Server-side Clothsy AI v1 proxy (`POST /images`, `POST /tryons`, `GET /tryons/{id}`, strict 4 MB ceiling, mandatory consent audit in SQLite, optional judge BYOK key) with a live Split-Curtain compare slider.
   - Zero-dependency **11.2 KB Shadow DOM Web Component (`<atelier-fit-button>`)** demonstrated live on a standalone luxury e-commerce storefront page at **`/storefront-demo`**, streaming real telemetry into SQLite `merchant_events` and an annual Margin/CO₂e ROI calculator.

---

## Quick Start

### Prerequisites
- **Node.js ≥ 22.13** (tested on Node v26.14.0 — uses built-in `node:sqlite`, zero native compilation required)

### Install & Run (Development)
```bash
npm install
cp .env.example .env
# Optional: set CLOTHSY_API_KEY=clothsy_live_... in .env (or enter via the in-app BYOK modal)

npm run build:sdk
npm run dev
```
- Editorial Web App: `http://localhost:5173`
- API Server & Embed SDK: `http://127.0.0.1:8787`

### Production Build & Start
```bash
npm run build
npm start
# Serves the compiled React editorial UI, REST API, SQLite ledger, and /sdk/atelier-fit-sdk.js on http://127.0.0.1:8787
```

### Verification (Typecheck + Automated Tests)
```bash
npm run typecheck
npm test
```

---

## 2-Line E-Commerce Brand Integration

Any Shopify Plus, Farfetch, or custom headless store can embed ATELIER // FITOS on a Product Detail Page with full CSS isolation (Shadow DOM):

```html
<script src="https://your-atelier-host/sdk/atelier-fit-sdk.js" defer></script>
<atelier-fit-button
  product-sku="ATL-001"
  api-base="https://your-atelier-host"
  brand="ATELIER STUDIO"
></atelier-fit-button>

<script>
  document.addEventListener('atelier:size-selected', (e) => {
    console.log('Verified Size:', e.detail.size, 'Fit Score:', e.detail.fitScore);
  });
</script>
```

---

## Project Architecture & Documentation

- [IDEATION_MOONSHOT.md](./IDEATION_MOONSHOT.md) — Phase 1 moonshot concepts, selection matrix & VC investment thesis
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Full mathematical formulas, CV pipeline, Clothsy v1 contract & SDK design
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Editorial luxury visual language (SSENSE / Aesop / Braun precision instrument)
- [DEVPOST_SUBMISSION.md](./DEVPOST_SUBMISSION.md) — Devpost submission narrative, 3-minute demo script & merchant playbook
- [.env.example](./.env.example) — Server & Clothsy AI API v1 configuration template
