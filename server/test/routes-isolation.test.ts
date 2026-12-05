import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AtelierDatabase } from '../src/db.js';

describe('Modular Router Architecture, SQLite Indexes & Edge Cases', () => {
  let db: AtelierDatabase;
  let app: ReturnType<typeof createApp>;

  beforeAll(() => {
    db = new AtelierDatabase(':memory:');
    app = createApp(db);
  });

  afterAll(() => {
    db.close();
  });

  it('creates all explicit SQLite performance indexes on initialization', () => {
    const rows = db.db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%'")
      .all() as Array<{ name: string }>;
    const names = rows.map((r) => r.name);
    expect(names).toContain('idx_profiles_updated');
    expect(names).toContain('idx_wardrobe_category');
    expect(names).toContain('idx_tryon_profile_sku');
    expect(names).toContain('idx_merchant_events_sku_type');
    expect(names).toContain('idx_custom_garments_created');
  });

  it('supports profile update (PUT) and deletion (DELETE) with 404 on missing id', async () => {
    const createRes = await app.request('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Temp Profile',
        heightCm: 170,
        shoulderWidthCm: 41,
        chestCm: 90,
        waistCm: 72,
        hipCm: 96,
        inseamCm: 79,
        armLengthCm: 60,
      }),
    });
    const { profile } = await createRes.json();

    const putRes = await app.request(`/api/profiles/${profile.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Temp Profile Updated',
        heightCm: 172,
        shoulderWidthCm: 41.5,
        chestCm: 91,
        waistCm: 73,
        hipCm: 97,
        inseamCm: 80,
        armLengthCm: 61,
      }),
    });
    expect(putRes.status).toBe(200);
    const updated = await putRes.json();
    expect(updated.profile.name).toBe('Temp Profile Updated');

    const delRes = await app.request(`/api/profiles/${profile.id}`, { method: 'DELETE' });
    expect(delRes.status).toBe(200);

    const delAgain = await app.request(`/api/profiles/${profile.id}`, { method: 'DELETE' });
    expect(delAgain.status).toBe(404);
  });

  it('protects core archive SKUs from deletion while returning 404 on unknown wardrobe delete', async () => {
    const coreDel = await app.request('/api/catalog/ATL-001', { method: 'DELETE' });
    expect(coreDel.status).toBe(404);

    const wardDel = await app.request('/api/wardrobe/nonexistent-id', { method: 'DELETE' });
    expect(wardDel.status).toBe(404);
  });

  it('evaluates wardrobe integration via POST /api/wardrobe/evaluate/:sku and returns 404 on unknown SKU', async () => {
    const ok = await app.request('/api/wardrobe/evaluate/ATL-001', { method: 'POST' });
    expect(ok.status).toBe(200);
    const data = await ok.json();
    expect(data.report.integrationScore).toBeGreaterThan(50);

    const bad = await app.request('/api/wardrobe/evaluate/NOPE-999', { method: 'POST' });
    expect(bad.status).toBe(404);
  });

  it('validates advisor consult payload and rejects invalid temperature bounds with 400', async () => {
    const bad = await app.request('/api/advisor/consult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: 'ATL-001',
        ambientTempC: 120,
        question: 'Hot?',
      }),
    });
    expect(bad.status).toBe(400);
  });

  it('returns security headers, X-Request-Id, and healthy GET /api/ready probe', async () => {
    const res = await app.request('/api/ready');
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('x-request-id')).toBeTruthy();
    const data = await res.json();
    expect(data.ready).toBe(true);
  });

  it('enforces sliding-window rate limiting with HTTP 429 and Retry-After on AI endpoints', async () => {
    const limitedApp = createApp(db, { aiRateLimitMax: 2 });
    const reqInit: RequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10' },
      body: JSON.stringify({
        sku: 'ATL-001',
        profileId: 'prof-clara',
        occasion: 'boardroom',
        ambientTempC: 16,
        question: 'Fit check?',
      }),
    };

    const r1 = await limitedApp.request('/api/advisor/consult', reqInit);
    const r2 = await limitedApp.request('/api/advisor/consult', reqInit);
    const r3 = await limitedApp.request('/api/advisor/consult', reqInit);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(Number(r3.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });

  it('produces distinct biomechanical copy for Standing vs Seated posture and differentiated wardrobe rationales', async () => {
    const stRes = await app.request('/api/fit/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: 'ATL-001', profileId: 'prof-clara', postureMode: 'standing' }),
    });
    const seRes = await app.request('/api/fit/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku: 'ATL-001', profileId: 'prof-clara', postureMode: 'seated' }),
    });
    const st = await stRes.json();
    const se = await seRes.json();
    expect(st.simulation.summary).not.toBe(se.simulation.summary);
    expect(se.simulation.summary.toLowerCase()).toContain('seated');

    const evalRes = await app.request('/api/wardrobe/evaluate/ATL-001', { method: 'POST' });
    const evalData = await evalRes.json();
    const uniqueNotes = new Set(evalData.report.pairings.map((p: { silhouetteBalanceNote: string }) => p.silhouetteBalanceNote));
    expect(uniqueNotes.size).toBe(evalData.report.pairings.length);
  });
});
