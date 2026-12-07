# DEVPOST SUBMISSION PACKAGE & 90–120s JUDGE DEMO SCRIPT
## ATELIER // FITOS — HackTheFashion Global'26 ($10K Pool)

---

## 1. Devpost Project Summary

**Project Title:** ATELIER // FITOS — Pattern-Driven Sewn XPBD Cloth Physics, AAMA CAD & Zero-Return Virtual Try-On OS  
**Tagline:** *Stop hallucinating fit. Sewn 5-panel XPBD cloth physics, AAMA/ASTM D6673 `.dxf` patterns (`Δ0%` verified), real ANSUR-II validation, wheelchair-accurate biomechanics & Clothsy AI VTON in an 11 KB SDK.*  
**Tracks:** Primary: **Try-On Commerce** · Cross-Track Coverage: **Styling & Wardrobe** + **Fashion for Everyone**

### Inspiration
Fashion e-commerce loses **$100B+ every year to returns** (30–40% return rates). Generative Virtual Try-On (VTON) tools hide physical fit failure by warping undersized rigid textiles until they look smooth, while standing-only S/M/L grids systematically fail wheelchair users, asymmetrical bodies, sensory-sensitive shoppers, and `XXS`–`4XL` wearers.

### What It Does (Verified V9 Engineering)
1. **Pattern-Driven Sewn 5-Panel XPBD Cloth Engine (`Fitting Studio`):** Constructs 3D garments directly from sewn 2D pattern panels (Front-Left, Front-Right with 2 cm button overlap & notched lapel break, Back, and 2 articulated sleeves; or pelvic yoke + clearly separated wide-leg trouser panels) solved live at 60 FPS with Macklin XPBD, **O(N) spatial-hash cloth self-collision**, procedural woven wool twill normal/roughness PBR maps, sculpted 3D notched lapels, collar stand/fall, welt pockets, horn buttons, and GSM-scaled **`Motion Impulse`**.
2. **Real Sewable Tailoring Patterns + AAMA / ASTM D6673 DXF + Printable Tech-Pack:** Generates Front Bodice + 2 cm CF extension + Notched Lapel, Back Bodice, Two-Piece Sleeve, and Tailored Collar with proportional `XXS–4XL` grading enforcing **`3.39–3.40 cm` sleeve cap ease** (strictly within the industrial `2.5–4.5 cm` band across all 9 sizes!). Exports AAMA/ASTM D6673 AutoCAD R12 `.dxf` across all 7 standard layers (`L1` Cut, `L4` Notches, `L7` Grainline, `L8` Darts/Internals, `L13` Drill Points, `L14` Sew Line, `L15` Text) verified live via round-trip parser (`Δ0%` area error), plus 1-click printable Factory Tech-Pack HTML.
3. **Real US Army ANSUR-II (Gordon et al., 2014) Validation Study (`VALIDATION_STUDY.md`):** Evaluated directly on **1,000 real open-access US Army ANSUR-II human subjects** (500 female + 500 male, SHA-256 verified in `data/ansur2-real-sample.json`):
   - **Mean Optimal Fit Index:** `87.38 / 100` (P50 `89`, P95 `95`) across `8,000` fit evaluations
   - **Standing → Seated Size-Shift Rate:** **`34.38%`** under proportional wheelchair biomechanics (including **shortened outerwear back hem `−4.0` to `−6.0 cm`** so seated wearers never sit on bunched wool)
   - **Residual RTW Edge Cases:** `8.26%` transparently flagged for bespoke MTM CAD export
   - **Sewn Multi-Panel XPBD Stability:** **`100%`** (`120/120` drops, `5.78%` mean peak strain)
   - **Literature-Backed Scenario Estimates (McKinsey/BoF 18–32% band · `0.85 kg CO₂e`/avoided return parcel):** **`−27.3%`** mean size-return reduction · **`0.076 kg CO₂e`/order** · **`7.6 metric tons CO₂e` per 100,000 orders** (honestly labeled as Scenario Estimates).
4. **Honest No-Key Photo Mode, Clean Live Telemetry, ISO/EN 13402 Matrix & 11.0 KB Shadow-DOM SDK:** Without a BYOK key, photo mode runs transparently as **`Anatomical Fit & Tension Heatmap Overlay (Local CV Mode)`** and never logs fake `tryon_completed` savings. Live SQLite telemetry starts clean at `0` events (with an explicit `Load Sample Merchant Session` option), paired with neutral **ISO / EN 13402 & ASTM D5585** sizing standards, SQLite WAL + `schema_migrations` + composite indexes, OOM-safe rate limiter (`2000` bucket cap), OpenAPI 3.1.0 (`/api/openapi.json`), and `75/75` automated tests + `7/7` E2E smoke checks.

---

## 2. Exact 90–120s Judge Demo Script (Using Built-In `GUIDED TOUR`)

### [0:00 – 0:25] Sewn 5-Panel XPBD Tailoring & Wool Twill PBR (Step 01)
- **Action:** Open **ATELIER // FITOS** on the **Sculpted Double-Faced Wool Blazer (`ATL-001`, 340 GSM)**. Click **`GUIDED TOUR` → Step 01 → `FIRE MOTION IMPULSE`**, then **`TRY TROUSER (ATL-005)`**.
- **Narration:** *"Generative Try-On hides fit failure. ATELIER // FITOS constructs 3D garments directly from sewn 2D pattern panels—Front-Left and Front-Right with real notched lapels, collar stand and fall, welt pockets, woven wool twill PBR maps, two-piece XPBD sleeves, spatial-hash self-collision, and clearly separated bifurcated wide-leg trousers."*

### [0:25 – 0:55] Wheelchair-Accurate Seated Biomechanics & Real ANSUR-II Proof (Step 02)
- **Action:** Advance to **Step 02 → `ACTIVATE SEATED ADAPTIVE`**. Point to the architectural wheelchair rig, shortened outerwear back hem (`−4` to `−6 cm`), and body-proportional hip/waist ease.
- **Narration:** *"Wheelchair outerwear must shorten the back hem so wearers never sit on bunched wool, while trousers raise the posterior rise for 90° hip flexion. Evaluated on **1,000 real US Army ANSUR-II human subjects**, **34.38%** shift optimal size when moving from Standing to Seated."*

### [0:55 – 1:25] Sewable Tailoring Patterns & AAMA / ASTM D6673 Round-Trip DXF (Step 03)
- **Action:** Advance to **Step 03 → `OPEN 2D PATTERN CAD MODAL`**. Point to **`✓ AAMA DXF VERIFIED · NOTCHES · Δ0%`** and **`SLEEVE CAP EASE +3.4 CM`**, plus **`EXPORT TECH PACK (HTML/PRINT)`**.
- **Narration:** *"Every size from XXS to 4XL solves exact sleeve-cap ease to 3.4 cm inside the 2.5–4.5 cm tailoring standard, exports all 7 AAMA/ASTM D6673 DXF layers including Layer 4 notches and Layer 13 drill points, verifies geometric area round-trip to Δ0%, and outputs a printable factory Tech-Pack."*

### [1:25 – 1:55] Honest Scenario ROI, Clean Telemetry & 11 KB Shadow-DOM SDK (Step 04)
- **Action:** Advance to **Step 04 → `MERCHANT SDK & ROI` → `LIVE STOREFRONT DEMO`** (`/storefront-demo?sku=ATL-001`). Highlight clean 0-event SQLite ledger (with optional sample loader) and McKinsey/BoF 18–32% Scenario ROI.
- **Narration:** *"Brands embed ATELIER // FITOS in two lines of HTML via an 11-kilobyte Shadow-DOM SDK—zero CSS collisions, transparent local CV fallback without fake try-on metrics, OpenAPI 3.1, and realistic scenario modeling calibrated to 18–32% size-return reduction and 0.85 kg reverse-logistics CO₂e per avoided return."*
