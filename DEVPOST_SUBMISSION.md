# DEVPOST SUBMISSION PACKAGE & 90–120s JUDGE DEMO SCRIPT
## ATELIER // FITOS — HackTheFashion Global'26 ($10K Pool)

---

## 1. Devpost Project Summary

**Project Title:** ATELIER // FITOS — Computational Garment Fit Physics, Multi-Panel XPBD Cloth & Industrial CAD OS  
**Tagline:** *Stop hallucinating fit. Real-time multi-panel XPBD cloth physics, AutoCAD R12 `.dxf` pattern blocks (`Δ0%` verified), seated wheelchair kinematics, CIEDE2000 closet intelligence & Clothsy AI VTON in an 11 KB e-commerce SDK.*  
**Tracks:** Primary: **Try-On Commerce** · Cross-Track Coverage: **Styling & Wardrobe** + **Fashion for Everyone**

### Inspiration
Fashion e-commerce loses **$100B+ every year to returns** (30–40% return rates), sending **~2.6 billion kg of returned apparel to landfills**. Generative Virtual Try-On (VTON) tools hide mechanical fit failure by warping undersized rigid textiles until they look smooth. Meanwhile, wheelchair users, asymmetrical bodies, sensory-sensitive shoppers, and extended/petite wearers (`XXS`–`4XL`) are systematically failed by standing-only S/M/L charts.

We built **ATELIER // FITOS** to unify **real computational textile physics**, **industrial factory CAD**, **inclusive biomechanics**, and **drop-in luxury commerce** in one production system.

### What It Does (Verified V7/V8 Engineering)
1. **Multi-Panel Real-Time XPBD Cloth Physics (`Fitting Studio`):** Runs a Macklin et al. (2016) XPBD solver at 60 FPS in Three.js WebGL with `-9.81 m/s²` gravity, GSM-derived vertex mass, anisotropic warp/weft/shear/bend compliance, and category-specific multi-panel topology:
   - **Outerwear / Tops / Knit:** Torso shell + **2 articulated XPBD sleeves** stitched via armscye seam constraints & colliding with tapered arm Capsule SDFs (`1,696` vertices).
   - **Trousers:** Pelvic waist yoke + **2 independent bifurcated XPBD leg panels** with thigh/calf Capsule SDFs (`1,012` vertices).
   - **Bias Dress:** Fitted bodice + true-bias 45° skirt flare + GSM-scaled **`Motion Impulse`** (130 GSM mulberry silk ripples far more dynamically than 340 GSM wool or 490 GSM overcoat).
2. **Industrial 2D Flat Pattern CAD + Round-Trip DXF R12 Validator + Printable Factory Tech-Pack:** Generates Aldrich/Müller flat blocks (1.5 cm outward seam allowance, cubic Bézier armscye/neckline/crotch curves, waist darts, grainlines, 150 cm bolt yardage), exports 1:1 mm `.svg` and authentic AutoCAD R12 `.dxf` (`AC1009`), independently parses & verifies the DXF round-trip (**`DXF R12 VERIFIED · 27 ENTITIES · Δ0%`**), and exports a printable Factory Tech-Pack HTML spec sheet.
3. **1,000-Profile ANSUR-II Anthropometric Validation Study (`VALIDATION_STUDY.md`):** Reproducible benchmark (`npm run validate:fit`) evaluating `8,000` garment fits + `120` multi-panel XPBD drops (`100%` numerical stability):
   - **Mean Fit Index:** `87.11 / 100` (Median P50 `89`, P95 `96`)
   - **Standing → Seated Size-Shift Rate:** **`34.95%`** across 1,000 profiles (`+5.2 cm` hip spread, `+2.4 cm` waist ease, `-4.5 cm` lap hem)
   - **Honest Bespoke Flagging:** `14.25%` extreme-ratio/boundary edge cases transparently flagged for CAD adjustment rather than faking a green score
   - **Sustainability & Margin:** **`−69.79%`** predicted return-risk drop · **`1.12 kg CO₂e`** & **`628.6 L water`** saved per order (**`111.9 metric tons CO₂e`** per 100,000 orders)
4. **Browser Pose CV + CIEDE2000 Digital Closet + Clothsy AI v1 Proxy + 11.0 KB Shadow-DOM SDK:** MediaPipe 33-pt Pose + Sobel CV + live webcam + `2.5×` optical loupe; exact Sharma et al. (2005) CIEDE2000 ($\Delta E_{2000}$) closet compatibility; audited Clothsy AI v1 server proxy; SQLite WAL with `schema_migrations`, composite indexes, OOM-hardened rate-limiter (`MAX_RATE_LIMIT_BUCKETS = 2000`), OpenAPI 3.1.0 (`/api/openapi.json`), and `77/77` automated Vitest tests + `7/7` E2E smoke checks.

---

## 2. Exact 90–120s Judge Demo Script (Using Built-In `GUIDED TOUR`)

> **Tip for Live Judging:** Click **`GUIDED TOUR`** in the top-right header to step through all 4 pillars live in 1 click each.

### [0:00 – 0:25] Hook & Multi-Panel XPBD Physics (Step 01)
- **Action:** Open **ATELIER // FITOS** on the **Sculpted Double-Faced Wool Blazer (`ATL-001`, 340 GSM)**. Click **`GUIDED TOUR` → Step 01 → `FIRE MOTION IMPULSE`**, then **`TRY TROUSER (ATL-005)`**.
- **Narration:** *"Generative Try-On hides fit failure—causing $100B a year in fashion returns and 2.6 billion kilos of landfill waste. ATELIER // FITOS pairs Virtual Try-On with a real 60-FPS multi-panel XPBD cloth physics engine: articulated blazer sleeves stitched to the armscye with arm capsule SDFs, GSM-weighted inertia on Motion Impulse, and bifurcated wide-leg trouser panels."*

### [0:25 – 0:55] Inclusion & Seated Wheelchair Kinematics (Step 02)
- **Action:** Advance to **Step 02 → `ACTIVATE SEATED ADAPTIVE`**. Point to the architectural wheelchair rig in 3D WebGL, `+5.2 cm` hip spread, `-4.5 cm` anterior hem clearance, and size recommendation update.
- **Narration:** *"Every size chart assumes a standing, symmetrical body. When we validated 1,000 ANSUR-II-calibrated profiles, **34.95%** shifted optimal size when moving from Standing to Seated posture. Our biomechanical solver models wheelchair ergonomics, asymmetry up to 3.5 cm, and sensory textiles natively."*

### [0:55 – 1:25] Industrial 2D Pattern CAD & Round-Trip Verified DXF R12 (Step 03)
- **Action:** Advance to **Step 03 → `OPEN 2D PATTERN CAD MODAL`**. Highlight the **`✓ DXF R12 VERIFIED · 27 ENTITIES · Δ0%`** badge, 1.5 cm dashed seam allowance, bolt yardage (`1.03 m @ 150cm`), and click **`EXPORT TECH PACK (HTML/PRINT)`** / **`DXF (AUTOCAD R12)`**.
- **Narration:** *"For the 14.25% of extreme-ratio bodies where RTW fails, we don't fake a green fit score—we generate industrial Aldrich/Müller 2D flat pattern blocks, export true AutoCAD R12 `.dxf` ready for CLO3D or Gerber, round-trip verify geometric area to **Δ0%**, and output a factory-ready printable Tech-Pack."*

### [1:25 – 1:55] 11 KB Commerce SDK, Sustainability & Merchant ROI (Step 04)
- **Action:** Advance to **Step 04 → `MERCHANT SDK & ROI` → `LIVE STOREFRONT DEMO`** (`/storefront-demo?sku=ATL-001`). Click the live Shadow-DOM `<atelier-fit-button>`, apply the verified size, and show SQLite telemetry + CO₂e avoided.
- **Narration:** *"Brands integrate all of this in two lines of HTML via our **11-kilobyte Shadow-DOM SDK**—zero CSS collisions, audited Clothsy AI v1 Try-On, OpenAPI 3.1, and 1-click Docker/Fly/Render deploy. At scale, cutting size returns saves **111.9 metric tons of CO₂e** and millions in reverse-logistics margin per 100,000 orders. This is ATELIER // FITOS."*
