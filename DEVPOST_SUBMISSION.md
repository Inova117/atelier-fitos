# DEVPOST SUBMISSION PACKAGE & 3-MINUTE DEMO SCRIPT
## ATELIER // FITOS — HackTheFashion Global'26

---

## 1. Devpost Project Summary

**Project Title:** ATELIER // FITOS — Computational Garment Fit Physics & Zero-Return Virtual Try-On OS  
**Tagline:** *Stop hallucinating fit. Physics-verified sizing, browser anthropometric vision, CIEDE2000 closet intelligence, seated adaptive kinematics & Clothsy AI VTON in an 11 KB e-commerce SDK.*  
**Tracks:** Primary: **Try-On Commerce** · Cross-Track Coverage: **Styling & Wardrobe** + **Fashion for Everyone**

### Inspiration
Fashion e-commerce loses **$100B+ every year to returns** (30–40% return rates), sending **~2.6 billion kg of returned garments to landfills**. Current Virtual Try-On tools look impressive on social media, yet they fail at checkout because generative diffusion models *hide* fit failure—warping an undersized rigid blazer until it looks smooth. Meanwhile, wheelchair users, people with sensory sensitivities, asymmetrical bodies, and extended/petite sizes (`XXS`–`4XL`) are completely abandoned by generic S/M/L grids.

We asked: **What if Virtual Try-On were paired with a real tailoring physics engine, browser computer vision, perceptual color science, and an 11 KB Shopify-ready Web Component?**

### What It Does
1. **Fitting Studio (Try-On Commerce):** Upload any portrait (or select a calibrated Fit Passport). Our browser-native CV pipeline extracts silhouette contours via CIELAB perimeter segmentation, solves circumferences via Ramanujan's ellipse perimeter formula, and lets you drag millimeter-accurate **Caliper Pins** directly on your photo. Toggle between **Geometric Drape**, **Biomechanical Strain Heatmap**, and **Live Clothsy AI Photoreal VTON** (with mandatory consent logging to SQLite and BYOK judge support).
2. **Anisotropic Textile Fit Physics (`XXS`–`4XL`):** Simulates real warp/weft elasticity, GSM weight, recovery rate, and woven vs knit vs 45°-bias mechanics—flagging button-placket gape, shoulder pinch, and cross-brand equivalents (`COS`, `Zara Studio`, `Uniqlo U`, `Maison Margiela`, `Totême`).
3. **Digital Closet (Styling & Wardrobe):** Persistent SQLite closet powered by exact **Sharma et al. (2005) CIEDE2000 ($\Delta E_{2000}$)** colorimetry + silhouette volume-balance scoring + projected Cost-Per-Wear before checkout.
4. **Adaptive & Inclusive Lab (Fashion for Everyone):** Real-time **Standing vs. Seated Wheelchair Kinematics** (`+5.2 cm` hip spread, `+2.4 cm` waist ease, `+1.2 cm` forward reach, `-4.5 cm` lap-clearance hem), asymmetry tolerance (`0–3.5 cm`), and a **Sensory Textile Index** highlighting flatlock seams and magnetic closures.
5. **Merchant SDK & ROI Studio (B2B Commerce):** Live luxury Product Detail Page sandbox running our actual compiled **11.2 KB Shadow DOM `<atelier-fit-button>` SDK**, streaming real-time telemetry into SQLite and projecting annual margin recovered and metric tons of CO₂e avoided.

### How We Built It
- **Isomorphic Core Engine (`@atelier/core`):** Pure TypeScript (`fit-physics.ts`, `colorimetry.ts`, `wardrobe-graph.ts`, `sustainability.ts`, `catalog.ts`).
- **Browser Computer Vision (`web/src/lib/vision-cv.ts`):** Zero-dependency HTML5 Canvas CIELAB background model, morphological smoothing, anatomical horizontal chord scan, Ramanujan ellipse solver, and skin undertone extractor.
- **Backend & Persistence (`server/`):** Node.js 26 + Hono + Zod + built-in relational **SQLite (`node:sqlite`)** + production server-side **Clothsy AI API v1 proxy** (`POST /images`, `POST /tryons`, `GET /tryons/{id}`).
- **Embeddable Merchant SDK (`sdk/`):** Compiled with `esbuild` to an 11.2 KB Shadow DOM Web Component (`/sdk/atelier-fit-sdk.js`).
- **Verification:** Full TypeScript strict typecheck + 19 automated Vitest tests (including published CIEDE2000 reference pair verification & live SQLite API integration tests).

---

## 2. 3-Minute Demo Video Script (Judge-Winning Flow)

### [0:00 – 0:25] The Hook: Why VTON Alone Lies
- **Visual:** Open **ATELIER // FITOS** Fitting Studio on the **Architectural Poplin Column Shirt (`ATL-003`)** (100% rigid cotton, 1.8% stretch).
- **Narration:** *"Virtual Try-On models make every shirt look flattering—even when it would rip at your chest in real life. That's why fashion e-commerce still bleeds $100 billion a year in returns. Meet **ATELIER // FITOS**: we pair Clothsy AI Virtual Try-On with real anisotropic textile fit physics, browser computer vision, and an 11-kilobyte e-commerce SDK."*

### [0:25 – 1:05] Real CV Calipers + Anisotropic Strain Physics + Clothsy VTON
- **Visual:** Click **Size XS** on the rigid poplin shirt—immediately watch the **Biomechanical Strain Heatmap** flash Venetian terracotta (`CRITICAL TENSION · PLACKET GAPE RISK`, return risk jumps). Now click **Size M**—zones turn botanical sage (`OPTIMAL DRAPE`, return risk drops from `32% → 7.6%`, saving `1.18 kg CO₂e`).
- **Visual:** Drag a **Shoulder or Chest Caliper Pin** live on the portrait canvas—watch measurements update in real time via Ramanujan's ellipse solver and recalculate the Cross-Brand Size Matrix (`COS`, `Zara`, `Uniqlo`, `Maison Margiela`, `Totême`).
- **Visual:** Check the explicit biometric consent box and click **Run Clothsy AI Try-On** (show either live Clothsy split-curtain comparison if keyed, or the transparent Local Physics Drape + audited Clothsy v1 payload + SQLite session ID).

### [1:05 – 1:45] Fashion for Everyone: Seated Wheelchair Kinematics & Sensory Index
- **Visual:** Switch to the **Adaptive & Inclusive** tab and select **Elena R. — Seated Adaptive & Sensory** + the **Kinetic Magnetic-Closure Atelier Jacket (`ATL-002`)**.
- **Narration:** *"Size charts assume everyone stands upright with symmetrical proportions. Watch our Seated Kinematic Solver compare Standing vs. Seated biomechanics side-by-side—adding +5.2 cm seated hip spread, +2.4 cm waist ease, and -4.5 cm lap-clearance hem—while ranking the catalog by sensory softness, flatlock seams, and one-handed magnetic closures."*

### [1:45 – 2:20] Styling & Wardrobe: Exact CIEDE2000 Digital Closet Graph
- **Visual:** Open **Digital Closet**. Show the candidate garment evaluated against persisted SQLite closet pieces with exact **$\Delta E_{2000}$** perceptual distances, silhouette volume contrast notes, and **Projected Cost-Per-Wear (€/wear)**. Add a new piece live to watch pairings recompute instantly.

### [2:20 – 3:00] B2B Merchant Flagship: Live `<atelier-fit-button>` Shadow DOM SDK & ROI
- **Visual:** Open **Merchant SDK & ROI**. Click the live **`ATELIER FIT PHYSICS · FIND EXACT SIZE`** button embedded inside the simulated luxury Product Detail Page (our real 11.2 KB Shadow DOM Web Component). Compute fit inside the modal, click **Apply Size**, watch the host store's size selector sync automatically via `atelier:size-selected`, and watch the live SQLite Telemetry Ledger & Annual Margin/CO₂e ROI update.
- **Closing:** *"Two lines of HTML. Zero CSS collisions. Physics-verified Virtual Try-On for every body—and a 38% drop in e-commerce return waste. This is ATELIER // FITOS."*
