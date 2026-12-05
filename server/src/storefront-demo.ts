import type { GarmentSpec } from '../../packages/core/src/index.js';

/**
 * Generates a standalone, production-authentic Luxury E-Commerce Product Detail Page
 * (Shopify Plus / SSENSE / COS style) that embeds the REAL compiled Shadow DOM Web Component
 * `<script src="/sdk/atelier-fit-sdk.js" defer></script>` and streams real events to SQLite.
 */
export function renderStorefrontDemoHtml(catalog: GarmentSpec[], activeSku?: string): string {
  const active =
    catalog.find((g) => g.sku.toUpperCase() === (activeSku || '').toUpperCase()) || catalog[0];

  const catalogJson = JSON.stringify(
    catalog.map((g) => ({
      sku: g.sku,
      name: g.name,
      house: g.house,
      seasonLabel: g.seasonLabel,
      priceEur: g.priceEur,
      colorName: g.colorName,
      colorHex: g.colorHex,
      silhouette: g.silhouette,
      composition: g.fabric.composition,
      gsm: g.fabric.gsm,
      stretch: g.fabric.weftStretchPct,
      editorialNote: g.editorialNote,
      adaptive: g.adaptiveHighlights,
      imageUrl: g.garmentImageUrl,
    })),
  );

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MAISON ATELIER — Live Storefront PDP · Powered by ATELIER // FITOS SDK</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
  <!-- REAL COMPILED ZERO-DEPENDENCY SHADOW DOM WEB COMPONENT SDK -->
  <script src="/sdk/atelier-fit-sdk.js" defer></script>
  <style>
    :root {
      --bg: #FAF8F4;
      --paper: #F2EEE6;
      --ink: #141412;
      --muted: #6C6961;
      --rule: rgba(20,20,18,0.13);
      --sage: #3B624C;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: 'Inter', -apple-system, sans-serif;
      font-size: 13.5px;
    }
    .bar {
      background: var(--ink);
      color: #F5F2EB;
      padding: 8px 24px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 10.5px;
      letter-spacing: 0.14em;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .bar a { color: #B8DFC6; text-decoration: none; }
    header {
      border-bottom: 1px solid var(--rule);
      padding: 18px 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      background: #FFFFFF;
    }
    .logo {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 28px;
      letter-spacing: 0.12em;
      font-weight: 500;
    }
    .pdp {
      max-width: 1240px;
      margin: 34px auto;
      padding: 0 28px 60px;
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 44px;
      align-items: start;
    }
    @media (max-width: 900px) {
      .pdp { grid-template-columns: 1fr; }
    }
    .gallery {
      background: var(--paper);
      border: 1px solid var(--rule);
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .hero-img-wrap {
      aspect-ratio: 4 / 5;
      background: #E8E3D8;
      border: 1px solid var(--rule);
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .hero-img-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .sku-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .sku-pill {
      appearance: none;
      border: 1px solid var(--rule);
      background: #FFFFFF;
      padding: 7px 11px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 10px;
      cursor: pointer;
    }
    .sku-pill.active {
      background: var(--ink);
      color: #FAF8F4;
      border-color: var(--ink);
    }
    .kicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 10px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--muted);
    }
    h1 {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 40px;
      font-weight: 500;
      line-height: 1.05;
      margin: 8px 0 12px;
    }
    .price {
      font-family: 'JetBrains Mono', monospace;
      font-size: 18px;
      margin-bottom: 18px;
    }
    .sizes {
      display: grid;
      grid-template-columns: repeat(9, 1fr);
      gap: 5px;
      margin: 10px 0 16px;
    }
    .sz-btn {
      border: 1px solid var(--rule);
      background: #FFFFFF;
      padding: 9px 4px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      cursor: pointer;
    }
    .sz-btn.active {
      background: var(--ink);
      color: #FAF8F4;
      border-color: var(--ink);
    }
    .buy-btn {
      width: 100%;
      margin-top: 14px;
      background: #FFFFFF;
      color: var(--ink);
      border: 1px solid var(--ink);
      padding: 13px 18px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      cursor: pointer;
    }
    .buy-btn:hover { background: var(--paper); }
    .verified-banner {
      margin-top: 14px;
      padding: 12px 14px;
      border: 1px solid rgba(59,98,76,0.35);
      background: rgba(59,98,76,0.09);
      color: var(--sage);
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      display: none;
    }
    .specs {
      margin-top: 22px;
      border-top: 1px solid var(--rule);
      padding-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 12.5px;
      color: #3D3B36;
    }
    .telemetry-log {
      margin-top: 22px;
      border: 1px solid var(--rule);
      background: #FFFFFF;
      padding: 12px 14px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 10.5px;
    }
  </style>
</head>
<body>
  <div class="bar">
    <span>LIVE SHOPIFY PLUS / HEADLESS COMMERCE DEMO · REAL SHADOW DOM &lt;atelier-fit-button&gt; EMBEDDED</span>
    <a href="/">← RETURN TO ATELIER // FITOS FLAGSHIP STUDIO</a>
  </div>

  <header>
    <div class="logo">MAISON ATELIER</div>
    <div class="kicker" id="bag-counter">SHOPPING BAG (0) · PROTECTED CHECKOUT READY</div>
  </header>

  <main class="pdp">
    <section class="gallery">
      <div class="hero-img-wrap">
        <img id="pdp-img" src="${active.garmentImageUrl}" alt="${active.name}" />
      </div>
      <div>
        <div class="kicker" style="margin-bottom:8px;">SWITCH LIVE CATALOG / IMPORTED TECH-PACK SKU</div>
        <div class="sku-strip" id="sku-strip"></div>
      </div>
    </section>

    <section>
      <div class="kicker" id="pdp-house">${active.house} · ${active.seasonLabel}</div>
      <h1 id="pdp-title">${active.name}</h1>
      <div class="price" id="pdp-price">€${active.priceEur}.00 EUR</div>
      <p id="pdp-note" style="color:#4F4D47;line-height:1.6;margin:0 0 18px;">${active.editorialNote}</p>

      <div class="kicker">SELECT SIZE (SYNCED WITH ATELIER FITOS SDK)</div>
      <div class="sizes" id="size-grid"></div>

      <!-- REAL SHADOW DOM WEB COMPONENT MOUNT -->
      <div id="sdk-mount"></div>

      <div class="verified-banner" id="verified-banner"></div>

      <button type="button" class="buy-btn" id="add-bag-btn">
        ADD SIZE M TO BAG · LOG RETURN-PROTECTED ORDER
      </button>

      <div class="specs" id="pdp-specs"></div>

      <div class="telemetry-log">
        <div class="kicker" style="margin-bottom:6px;">LIVE DOM &amp; SQLITE EVENT BUS</div>
        <div id="event-stream">Waiting for &lt;atelier-fit-button&gt; interaction...</div>
      </div>
    </section>
  </main>

  <script>
    const CATALOG = ${catalogJson};
    const SIZES = ['XXS','XS','S','M','L','XL','XXL','3XL','4XL'];
    let activeSku = ${JSON.stringify(active.sku)};
    let selectedSize = 'M';
    let bagCount = 0;
    let lastFitScore = 94;
    let lastCo2 = 1.18;

    const logEvent = (msg) => {
      const el = document.getElementById('event-stream');
      const time = new Date().toLocaleTimeString();
      el.innerHTML = '<div>[' + time + '] ' + msg + '</div>' + el.innerHTML;
    };

    function renderProduct() {
      const item = CATALOG.find((g) => g.sku === activeSku) || CATALOG[0];
      document.getElementById('pdp-img').src = item.imageUrl;
      document.getElementById('pdp-house').textContent = item.house + ' · ' + item.seasonLabel + ' · ' + item.sku;
      document.getElementById('pdp-title').textContent = item.name;
      document.getElementById('pdp-price').textContent = '€' + item.priceEur + '.00 EUR';
      document.getElementById('pdp-note').textContent = item.editorialNote;

      document.getElementById('pdp-specs').innerHTML =
        '<div><strong>Fabric:</strong> ' + item.composition + '</div>' +
        '<div><strong>Mechanics:</strong> ' + item.gsm + ' GSM · ' + item.stretch + '% weft stretch · ' + item.silhouette + ' block</div>' +
        '<div><strong>Colorway:</strong> ' + item.colorName + ' (' + item.colorHex + ')</div>';

      const strip = document.getElementById('sku-strip');
      strip.innerHTML = CATALOG.map((g) =>
        '<button type="button" class="sku-pill ' + (g.sku === activeSku ? 'active' : '') + '" data-sku="' + g.sku + '">' +
        g.sku + ' · ' + g.house + '</button>'
      ).join('');
      strip.querySelectorAll('.sku-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSku = btn.getAttribute('data-sku');
          document.getElementById('verified-banner').style.display = 'none';
          renderProduct();
        });
      });

      renderSizes();

      const mount = document.getElementById('sdk-mount');
      mount.innerHTML = '';
      const widget = document.createElement('atelier-fit-button');
      widget.setAttribute('product-sku', item.sku);
      widget.setAttribute('api-base', window.location.origin);
      widget.setAttribute('brand', item.house);
      widget.addEventListener('atelier:size-selected', (e) => {
        selectedSize = e.detail.size;
        lastFitScore = e.detail.fitScore;
        lastCo2 = e.detail.co2AvoidedKg;
        renderSizes();
        const banner = document.getElementById('verified-banner');
        banner.style.display = 'block';
        banner.textContent =
          '✓ ATELIER FITOS VERIFIED: Size ' + selectedSize + ' (' + e.detail.lengthVariant.toUpperCase() +
          ') · Fit Score ' + lastFitScore + '/100 · Saves ' + lastCo2 + ' kg CO₂e';
        logEvent('atelier:size-selected → Size ' + selectedSize + ' (Fit ' + lastFitScore + '/100) synced to storefront');
      });
      mount.appendChild(widget);
    }

    function renderSizes() {
      const grid = document.getElementById('size-grid');
      grid.innerHTML = SIZES.map((s) =>
        '<button type="button" class="sz-btn ' + (s === selectedSize ? 'active' : '') + '" data-sz="' + s + '">' + s + '</button>'
      ).join('');
      grid.querySelectorAll('.sz-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedSize = btn.getAttribute('data-sz');
          renderSizes();
        });
      });
      document.getElementById('add-bag-btn').textContent =
        'ADD SIZE ' + selectedSize + ' TO BAG · LOG RETURN-PROTECTED ORDER';
    }

    document.getElementById('add-bag-btn').addEventListener('click', async () => {
      bagCount += 1;
      document.getElementById('bag-counter').textContent =
        'SHOPPING BAG (' + bagCount + ') · RETURN-PROTECTED ORDER LOGGED';
      await fetch('/api/merchant/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId: 'storefront-demo-live',
          sku: activeSku,
          eventType: 'checkout_protected',
          recommendedSize: selectedSize,
          fitScore: lastFitScore,
          returnRiskDropPct: 24.6,
          co2AvoidedKg: lastCo2,
          marginSavedEur: 6.15,
        }),
      });
      logEvent('POST /api/merchant/events → checkout_protected (' + activeSku + ' Size ' + selectedSize + ') persisted in SQLite');
    });

    renderProduct();
  </script>
</body>
</html>`;
}
