import crypto from 'node:crypto';
import { Hono } from 'hono';
import { calculateMerchantRoi } from '../../../packages/core/src/index.js';
import type { AtelierDatabase } from '../db.js';
import { buildSeedMerchantEvents } from '../db/seed.js';
import { merchantEventSchema, merchantRoiSchema } from './schemas.js';

export function createMerchantRouter(database: AtelierDatabase): Hono {
  const router = new Hono();

  router.post('/events', async (c) => {
    const body = await c.req.json();
    const parsed = merchantEventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid merchant event', details: parsed.error.flatten() }, 400);
    }
    const evt = database.insertMerchantEvent({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      merchantId: parsed.data.merchantId,
      sku: parsed.data.sku,
      eventType: parsed.data.eventType,
      recommendedSize: parsed.data.recommendedSize ?? null,
      fitScore: parsed.data.fitScore ?? null,
      returnRiskDropPct: parsed.data.returnRiskDropPct ?? null,
      co2AvoidedKg: parsed.data.co2AvoidedKg ?? null,
      marginSavedEur: parsed.data.marginSavedEur ?? null,
      createdAt: new Date().toISOString(),
    });
    return c.json({ event: evt }, 201);
  });

  router.get('/analytics', (c) => {
    return c.json({ analytics: database.getMerchantAnalytics() });
  });

  router.post('/seed-sample', (c) => {
    const samples = buildSeedMerchantEvents(Date.now());
    for (const evt of samples) {
      database.insertMerchantEvent({ ...evt, id: `sample-${crypto.randomUUID().slice(0, 8)}` });
    }
    return c.json({ inserted: samples.length, sampleData: true, analytics: database.getMerchantAnalytics() }, 201);
  });

  router.post('/roi', async (c) => {
    const body = await c.req.json();
    const parsed = merchantRoiSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid ROI parameters', details: parsed.error.flatten() }, 400);
    }
    return c.json({ roi: calculateMerchantRoi(parsed.data) });
  });

  return router;
}
