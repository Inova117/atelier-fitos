import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AtelierDatabase } from '../src/db.js';

describe('ATELIER // FITOS Server API & SQLite Integration', () => {
  let db: AtelierDatabase;
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    db = new AtelierDatabase(':memory:');
    app = createApp(db);
  });

  afterAll(() => {
    db.close();
  });

  it('GET /api/health reports connected SQLite and catalog size', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.sqlite).toBe('connected');
    expect(body.catalogCount).toBe(8);
  });

  it('seeds anthropometric profiles and supports creating & retrieving new profiles', async () => {
    const listRes = await app.request('/api/profiles');
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.profiles.length).toBeGreaterThanOrEqual(3);

    const createRes = await app.request('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Amina — Petite Sculpted',
        heightCm: 158,
        shoulderWidthCm: 38.5,
        chestCm: 88,
        waistCm: 69,
        hipCm: 95,
        inseamCm: 71,
        armLengthCm: 56,
        asymmetryOffsetCm: 0.5,
        postureMode: 'standing',
        fitPreference: 'tailored',
        sensorySensitivity: 'high',
        skinHex: '#7A4E39',
        source: 'cv-vision',
        calibrationConfidence: 0.93,
      }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.profile.id).toMatch(/^prof-/);
    expect(created.colorimetry.undertone).toBeDefined();
  });

  it('POST /api/fit/simulate computes anisotropic zones, LCA sustainability & wardrobe integration', async () => {
    const res = await app.request('/api/fit/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-002',
        profileId: 'prof-elena-adaptive',
        postureMode: 'seated',
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.simulation.postureMode).toBe('seated');
    expect(data.simulation.overallFitScore).toBeGreaterThanOrEqual(75);
    expect(data.sustainability.co2AvoidedKgPerOrder).toBeGreaterThan(0);
    expect(data.wardrobeReport.integrationScore).toBeGreaterThan(60);
  });

  it('POST /api/tryon/run rejects missing consent and persists audited local-physics fallback when unkeyed', async () => {
    const noConsent = await app.request('/api/tryon/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-001',
        profileId: 'prof-clara',
        photoSource: 'https://example.com/shopper.jpg',
        consent: false,
      }),
    });
    expect(noConsent.status).toBe(400);

    const okRes = await app.request('/api/tryon/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-001',
        profileId: 'prof-clara',
        photoSource: 'https://example.com/shopper.jpg',
        consent: true,
      }),
    });
    expect(okRes.status).toBe(200);
    const data = await okRes.json();
    expect(data.session.consentGranted).toBe(true);
    expect(data.vton.engine).toBe('local-physics-warp');
    expect(data.vton.apiContractPreview.endpoint).toContain('/tryons');

    const sessionsRes = await app.request('/api/tryon/sessions');
    const sessionsData = await sessionsRes.json();
    expect(sessionsData.sessions.length).toBeGreaterThanOrEqual(1);
  });

  it('supports Digital Closet CRUD and B2B Merchant SDK telemetry analytics', async () => {
    const addRes = await app.request('/api/wardrobe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Obsidian Silk Slip Skirt',
        brand: 'The Row',
        category: 'trouser',
        silhouette: 'tailored',
        colorName: 'Obsidian',
        colorHex: '#191918',
        formality: 4,
        seasons: ['spring', 'summer', 'autumn'],
        priceEur: 790,
        wearCount: 14,
        fabricSummary: '100% Heavy Mulberry Silk',
      }),
    });
    expect(addRes.status).toBe(201);

    const evtRes = await app.request('/api/merchant/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantId: 'ssense-sandbox',
        sku: 'ATL-001',
        eventType: 'size_applied',
        recommendedSize: 'M',
        fitScore: 95,
        returnRiskDropPct: 8.6,
        co2AvoidedKg: 0.073,
        marginSavedEur: 1.59,
      }),
    });
    expect(evtRes.status).toBe(201);

    // Starts clean (0 pre-seeded fake events) + no-key tryon did NOT log fake tryon_completed -> exactly 1 event
    const analyticsRes = await app.request('/api/merchant/analytics');
    const analyticsData = await analyticsRes.json();
    expect(analyticsData.analytics.totalEvents).toBe(1);
    expect(analyticsData.analytics.totalCo2AvoidedKg).toBeCloseTo(0.073, 2);

    // Explicit labeled sample session endpoint works on demand
    const sampleRes = await app.request('/api/merchant/seed-sample', { method: 'POST' });
    expect(sampleRes.status).toBe(201);
    const sampleData = await sampleRes.json();
    expect(sampleData.sampleData).toBe(true);
    expect(sampleData.analytics.totalEvents).toBe(4);
  });

  it('POST /api/catalog/import parses CSV tech-pack, persists to SQLite, runs fit physics, and deletes cleanly', async () => {
    const importRes = await app.request('/api/catalog/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawSizeChart: 'Size,Shoulder,Chest,Waist,Hip\nS,41,96,86,98\nM,43,102,92,104\nL,45,108,98,110',
        meta: {
          sku: 'ZRA-TEST',
          name: 'Zara Test Blazer',
          house: 'ZARA STUDIO',
          category: 'outerwear',
          silhouette: 'tailored',
          priceEur: 180,
          colorName: 'Slate',
          colorHex: '#2B3038',
          composition: '100% Wool',
          construction: 'structured-tailoring',
          gsm: 310,
          weftStretchPct: 2.5,
        },
      }),
    });
    expect(importRes.status).toBe(201);
    const imported = await importRes.json();
    expect(imported.garment.sku).toBe('ZRA-TEST');

    // Immediately simulate fit physics on imported custom garment
    const simRes = await app.request('/api/fit/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: 'ZRA-TEST', profileId: 'prof-clara' }),
    });
    expect(simRes.status).toBe(200);
    const simData = await simRes.json();
    expect(simData.garment.house).toBe('ZARA STUDIO');

    // Delete imported custom garment
    const delRes = await app.request('/api/catalog/ZRA-TEST', { method: 'DELETE' });
    expect(delRes.status).toBe(200);
  });

  it('returns 422 on malformed tech-pack size chart and 404 on unknown SKU', async () => {
    const badPack = await app.request('/api/catalog/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawSizeChart: 'NotASizeHeader,Foo\n1,2\n3,4',
        meta: {
          name: 'Broken Spec',
          house: 'TEST',
          category: 'top',
          silhouette: 'tailored',
          priceEur: 120,
          colorName: 'Black',
          colorHex: '#111111',
          composition: 'Cotton',
          construction: 'woven',
          gsm: 180,
          weftStretchPct: 2,
        },
      }),
    });
    expect(badPack.status).toBe(422);

    const missing = await app.request('/api/catalog/DOES-NOT-EXIST');
    expect(missing.status).toBe(404);
  });

  it('enforces 400 validation on out-of-range profile inputs and 413 on >4MB Clothsy try-on uploads', async () => {
    const badProf = await app.request('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Impossible',
        heightCm: 45, // below 120 min
        shoulderWidthCm: 40,
        chestCm: 90,
        waistCm: 75,
        hipCm: 95,
        inseamCm: 78,
        armLengthCm: 60,
      }),
    });
    expect(badProf.status).toBe(400);

    // >4 MB base64 data URL payload
    const oversizedBase64 = `data:image/jpeg;base64,${'A'.repeat(5_600_000)}`;
    const oversizedRes = await app.request('/api/tryon/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-001',
        profileId: 'prof-clara',
        photoSource: oversizedBase64,
        consent: true,
      }),
    });
    expect(oversizedRes.status).toBe(413);
  });

  it('POST /api/advisor/consult returns physics-grounded tailoring & ΔE00 closet advice', async () => {
    const res = await app.request('/api/advisor/consult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-001',
        profileId: 'prof-clara',
        occasion: 'boardroom',
        ambientTempC: 14,
        question: 'Can I wear this with my existing trousers?',
        provider: 'deterministic',
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.engine).toBe('deterministic');
    expect(data.deterministic.curatedLooks.length).toBeGreaterThanOrEqual(1);
    expect(data.narrative).toContain('Tailoring');
  });

  it('serves standalone /storefront-demo HTML embedding the real Shadow DOM SDK and computes /api/merchant/roi', async () => {
    const demoRes = await app.request('/storefront-demo?sku=ATL-002');
    expect(demoRes.status).toBe(200);
    const html = await demoRes.text();
    expect(html).toContain('/sdk/atelier-fit-sdk.js');
    expect(html).toContain('atelier-fit-button');
    expect(html).toContain('ATL-002');

    const sdkRes = await app.request('/sdk/atelier-fit-sdk.js');
    expect(sdkRes.status).toBe(200);
    const sdkJs = await sdkRes.text();
    expect(sdkJs).toContain('atelier-fit-button');
    expect(sdkJs).toContain('attachShadow');

    const roiRes = await app.request('/api/merchant/roi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        monthlyOrders: 15000,
        averageOrderValueEur: 320,
        baselineReturnRatePct: 35,
      }),
    });
    expect(roiRes.status).toBe(200);
    const roiData = await roiRes.json();
    expect(roiData.roi.annualMarginSavedEur).toBeGreaterThan(300000);
  });
});
