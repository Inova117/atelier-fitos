import crypto from 'node:crypto';
import { Hono } from 'hono';
import {
  calculateOrderSustainabilityImpact,
  evaluateWardrobeIntegration,
  simulateGarmentFit,
  type AnthropometricProfile,
  type LengthVariant,
  type OccasionPreset,
  type PostureMode,
  type SizeCode,
} from '../../../packages/core/src/index.js';
import { runAgenticStylistConsultation, type LlmProvider } from '../advisor.js';
import { executeVirtualTryOn, getClothsyCredits } from '../clothsy.js';
import type { AtelierDatabase } from '../db.js';
import { advisorConsultSchema, fitSimulateSchema, tryOnRunSchema } from './schemas.js';

export function createTryOnAndFitRouter(database: AtelierDatabase): Hono {
  const router = new Hono();

  router.post('/fit/simulate', async (c) => {
    const body = await c.req.json();
    const parsed = fitSimulateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid simulation request', details: parsed.error.flatten() }, 400);
    }

    const garment = database.findGarment(parsed.data.sku);
    if (!garment) return c.json({ error: 'Garment SKU not found' }, 404);

    let profile: AnthropometricProfile | undefined;
    if (parsed.data.profile) {
      profile = {
        ...parsed.data.profile,
        id: parsed.data.profile.id || 'adhoc',
        updatedAt: new Date().toISOString(),
      };
    } else if (parsed.data.profileId) {
      profile = database.getProfile(parsed.data.profileId);
    } else {
      profile = database.listProfiles()[0];
    }

    if (!profile) return c.json({ error: 'No anthropometric profile found' }, 404);

    const simulation = simulateGarmentFit(garment, profile, {
      selectedSize: parsed.data.selectedSize as SizeCode | undefined,
      lengthVariant: parsed.data.lengthVariant as LengthVariant | undefined,
      postureMode: parsed.data.postureMode as PostureMode | undefined,
    });
    const sustainability = calculateOrderSustainabilityImpact(simulation);
    const wardrobeReport = evaluateWardrobeIntegration(garment, database.listWardrobeItems());

    return c.json({ garment, simulation, sustainability, wardrobeReport });
  });

  router.post('/tryon/run', async (c) => {
    const body = await c.req.json();
    const parsed = tryOnRunSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid try-on request', details: parsed.error.flatten() }, 400);
    }
    if (!parsed.data.consent) {
      return c.json(
        { error: 'Explicit shopper biometric & photo processing consent is required.', code: 'CONSENT_REQUIRED' },
        400,
      );
    }

    if (parsed.data.photoSource.startsWith('data:')) {
      const commaIdx = parsed.data.photoSource.indexOf(',');
      const b64Len = commaIdx >= 0 ? parsed.data.photoSource.length - commaIdx - 1 : 0;
      if (Math.floor((b64Len * 3) / 4) > 4 * 1024 * 1024) {
        return c.json(
          { error: 'IMAGE_TOO_LARGE: Image size exceeds the 4 MB Clothsy API limit.', code: 'IMAGE_TOO_LARGE' },
          413,
        );
      }
    }

    const garment = database.findGarment(parsed.data.sku);
    if (!garment) return c.json({ error: 'Garment SKU not found' }, 404);

    const profile = database.getProfile(parsed.data.profileId) ?? database.listProfiles()[0];
    if (!profile) return c.json({ error: 'Anthropometric profile not found' }, 404);

    const simulation = simulateGarmentFit(garment, profile, {
      selectedSize: parsed.data.size,
      lengthVariant: parsed.data.lengthVariant,
      postureMode: parsed.data.postureMode,
    });
    const sustainability = calculateOrderSustainabilityImpact(simulation);
    const byokKey = c.req.header('X-Clothsy-Api-Key');

    try {
      const vton = await executeVirtualTryOn({
        photoSource: parsed.data.photoSource,
        garmentUrl: garment.garmentImageUrl,
        title: garment.name,
        consent: parsed.data.consent,
        apiKeyOverride: byokKey,
      });

      const session = database.insertTryOnSession({
        id: `tryon-${crypto.randomUUID().slice(0, 8)}`,
        profileId: profile.id,
        sku: garment.sku,
        size: simulation.size,
        engine: vton.engine,
        status: vton.status,
        consentGranted: true,
        clothsyJobId: vton.clothsyJobId,
        resultUrl: vton.resultUrl,
        fitScore: simulation.overallFitScore,
        returnRiskPct: simulation.predictedReturnRiskPct,
        notes: vton.message,
        createdAt: new Date().toISOString(),
      });

      // Only record generative tryon_completed commerce telemetry when live Clothsy AI actually executed
      if (vton.engine === 'clothsy-vton-v1' && vton.status === 'completed') {
        database.insertMerchantEvent({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          merchantId: 'atelier-flagship',
          sku: garment.sku,
          eventType: 'tryon_completed',
          recommendedSize: simulation.recommendedSize,
          fitScore: simulation.overallFitScore,
          returnRiskDropPct: sustainability.returnProbabilityDropPct,
          co2AvoidedKg: sustainability.co2AvoidedKgPerOrder,
          marginSavedEur: sustainability.merchantMarginProtectedEurPerOrder,
          createdAt: new Date().toISOString(),
        });
      }

      return c.json({ session, vton, simulation, sustainability });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Virtual Try-On execution error';
      return c.json({ error: message }, message.includes('IMAGE_TOO_LARGE') ? 413 : 502);
    }
  });

  router.get('/tryon/sessions', (c) => {
    return c.json({ sessions: database.listTryOnSessions(25) });
  });

  router.get('/tryon/clothsy/credits', async (c) => {
    const byokKey = c.req.header('X-Clothsy-Api-Key');
    try {
      const credits = await getClothsyCredits(byokKey);
      return c.json({ configured: credits !== null, credits });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch Clothsy credits';
      return c.json({ configured: true, credits: null, error: message }, 502);
    }
  });

  router.post('/advisor/consult', async (c) => {
    const body = await c.req.json();
    const parsed = advisorConsultSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid advisor request', details: parsed.error.flatten() }, 400);
    }

    const garment = database.findGarment(parsed.data.sku);
    if (!garment) return c.json({ error: 'Garment SKU not found' }, 404);

    const profile =
      (parsed.data.profileId ? database.getProfile(parsed.data.profileId) : undefined) ??
      database.listProfiles()[0];
    if (!profile) return c.json({ error: 'Profile not found' }, 404);

    const simulation = simulateGarmentFit(garment, profile, {
      selectedSize: parsed.data.selectedSize,
      lengthVariant: parsed.data.lengthVariant,
      postureMode: parsed.data.postureMode,
    });
    const wardrobe = database.listWardrobeItems();
    const wardrobeReport = evaluateWardrobeIntegration(garment, wardrobe);

    const headerProvider = c.req.header('X-LLM-Provider') as LlmProvider | undefined;
    const headerApiKey = c.req.header('X-LLM-Api-Key');

    const result = await runAgenticStylistConsultation(
      {
        question: parsed.data.question,
        occasion: parsed.data.occasion as OccasionPreset,
        ambientTempC: parsed.data.ambientTempC,
        garment,
        profile,
        simulation,
        wardrobe,
        wardrobeReport,
      },
      {
        provider: parsed.data.provider || headerProvider || 'deterministic',
        apiKey: headerApiKey,
      },
    );

    return c.json(result);
  });

  return router;
}
