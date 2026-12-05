import crypto from 'node:crypto';
import { Hono } from 'hono';
import { analyzeSkinColorimetry, type AnthropometricProfile } from '../../../packages/core/src/index.js';
import type { AtelierDatabase } from '../db.js';
import { profileInputSchema } from './schemas.js';

export function createProfilesRouter(database: AtelierDatabase): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const profiles = database.listProfiles().map((p) => ({
      ...p,
      colorimetry: p.skinHex ? analyzeSkinColorimetry(p.skinHex) : null,
    }));
    return c.json({ profiles });
  });

  router.post('/', async (c) => {
    const body = await c.req.json();
    const parsed = profileInputSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }
    const profile: AnthropometricProfile = {
      ...parsed.data,
      id: parsed.data.id || `prof-${crypto.randomUUID().slice(0, 8)}`,
      updatedAt: new Date().toISOString(),
    };
    database.upsertProfile(profile);
    return c.json(
      { profile, colorimetry: profile.skinHex ? analyzeSkinColorimetry(profile.skinHex) : null },
      201,
    );
  });

  router.put('/:id', async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json();
    const parsed = profileInputSchema.safeParse({ ...body, id });
    if (!parsed.success) {
      return c.json({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }
    const profile: AnthropometricProfile = {
      ...parsed.data,
      id,
      updatedAt: new Date().toISOString(),
    };
    database.upsertProfile(profile);
    return c.json({
      profile,
      colorimetry: profile.skinHex ? analyzeSkinColorimetry(profile.skinHex) : null,
    });
  });

  router.delete('/:id', (c) => {
    const deleted = database.deleteProfile(c.req.param('id'));
    if (!deleted) return c.json({ error: 'Profile not found' }, 404);
    return c.json({ deleted: true });
  });

  return router;
}
