import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeVirtualTryOn, getClothsyCredits, isClothsyConfigured } from '../src/clothsy.js';
import { runAgenticStylistConsultation } from '../src/advisor.js';
import {
  EDITORIAL_CATALOG,
  evaluateWardrobeIntegration,
  simulateGarmentFit,
  type AnthropometricProfile,
} from '../../packages/core/src/index.js';

describe('Clothsy AI API v1 Client & Security Contracts', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requires explicit consent and rejects consent=false immediately', async () => {
    await expect(
      executeVirtualTryOn({
        photoSource: 'https://example.com/a.jpg',
        garmentUrl: 'https://example.com/g.jpg',
        consent: false,
      }),
    ).rejects.toThrow(/CONSENT_REQUIRED/);
  });

  it('detects BYOK Clothsy key configuration accurately without exposing key value', () => {
    expect(isClothsyConfigured('')).toBe(false);
    expect(isClothsyConfigured('short')).toBe(false);
    expect(isClothsyConfigured('clothsy_live_test_1234567890')).toBe(true);
  });

  it('returns transparent local-physics-warp fallback contract when unkeyed', async () => {
    const res = await executeVirtualTryOn({
      photoSource: 'https://example.com/shopper.jpg',
      garmentUrl: 'https://example.com/blazer.jpg',
      consent: true,
    });
    expect(res.engine).toBe('local-physics-warp');
    expect(res.status).toBe('completed');
    expect(res.apiContractPreview?.endpoint).toContain('/tryons');
    expect(res.apiContractPreview?.payload.consent).toBe(true);
  });

  it('executes full live Clothsy v1 POST /tryons -> GET /tryons/:id polling flow with Bearer auth', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'job-991', status: 'pending' }), {
          status: 202,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'job-991',
            status: 'success',
            resultUrl: 'https://cdn.fabricvton.com/results/job-991.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    process.env.CLOTHSY_POLL_INTERVAL_MS = '5';

    const res = await executeVirtualTryOn({
      photoSource: 'https://example.com/shopper.jpg',
      garmentUrl: 'https://example.com/blazer.jpg',
      consent: true,
      apiKeyOverride: 'clothsy_live_mock_key_99999',
    });

    expect(res.engine).toBe('clothsy-vton-v1');
    expect(res.status).toBe('completed');
    expect(res.clothsyJobId).toBe('job-991');
    expect(res.resultUrl).toBe('https://cdn.fabricvton.com/results/job-991.jpg');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Verify Bearer header, Idempotency-Key, and official clothsy-ai SDK payload wire schema
    const [firstUrl, firstInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(firstUrl)).toContain('/tryons/sync');
    const firstHeaders = firstInit.headers as Record<string, string>;
    expect(firstHeaders.Authorization).toBe('Bearer clothsy_live_mock_key_99999');
    expect(firstHeaders['Idempotency-Key']).toBeTruthy();
    const sentBody = JSON.parse(String(firstInit.body)) as Record<string, unknown>;
    expect(sentBody.personImageUrl).toBe('https://example.com/shopper.jpg');
    expect(sentBody.garmentImageUrl).toBe('https://example.com/blazer.jpg');
    expect(sentBody.consent).toBe(true);
  });

  it('fetches account credits via official clothsy-ai SDK account.credits()', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ credits: 42 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const credits = await getClothsyCredits('clothsy_live_mock_key_99999');
    expect(credits).toBe(42);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/account');
  });

  it('uploads data URL portraits via POST /images before POST /tryons and enforces 4 MB ceiling', async () => {
    const oversized = `data:image/png;base64,${'A'.repeat(5_600_000)}`;
    await expect(
      executeVirtualTryOn({
        photoSource: oversized,
        garmentUrl: 'https://example.com/blazer.jpg',
        consent: true,
        apiKeyOverride: 'clothsy_live_mock_key_99999',
      }),
    ).rejects.toThrow(/IMAGE_TOO_LARGE/);

    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'img-42', url: 'https://cdn.fabricvton.com/tmp/img-42.png' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'job-992',
            status: 'success',
            resultUrl: 'https://cdn.fabricvton.com/results/job-992.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const res = await executeVirtualTryOn({
      photoSource: tinyPng,
      garmentUrl: 'https://example.com/blazer.jpg',
      consent: true,
      apiKeyOverride: 'clothsy_live_mock_key_99999',
    });

    expect(res.engine).toBe('clothsy-vton-v1');
    expect(res.resultUrl).toContain('job-992.jpg');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/images');
  });

  it('falls back gracefully to deterministic physics stylist if a BYOK LLM provider returns an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 })),
    );

    const profile: AnthropometricProfile = {
      id: 'p1',
      name: 'Clara',
      heightCm: 175,
      shoulderWidthCm: 42,
      chestCm: 92,
      waistCm: 74,
      hipCm: 98,
      inseamCm: 81,
      armLengthCm: 61,
      asymmetryOffsetCm: 0,
      postureMode: 'standing',
      fitPreference: 'balanced',
      sensorySensitivity: 'standard',
      skinHex: '#C99C82',
      source: 'cv-vision',
      calibrationConfidence: 0.94,
      updatedAt: '2026-12-04T00:00:00.000Z',
    };
    const garment = EDITORIAL_CATALOG[0];
    const sim = simulateGarmentFit(garment, profile);
    const ward = evaluateWardrobeIntegration(garment, []);

    const res = await runAgenticStylistConsultation(
      {
        question: 'Does this fit my shoulders?',
        occasion: 'boardroom',
        ambientTempC: 15,
        garment,
        profile,
        simulation: sim,
        wardrobe: [],
        wardrobeReport: ward,
      },
      { provider: 'openai', apiKey: 'sk-invalid-test-key-12345' },
    );

    expect(res.engine).toBe('deterministic');
    expect(res.byokUsed).toBe(false);
    expect(res.narrative).toContain('Fallback after openai error');
  });
});
