import crypto from 'node:crypto';
import { Hono } from 'hono';
import { evaluateWardrobeIntegration, type WardrobeItem } from '../../../packages/core/src/index.js';
import type { AtelierDatabase } from '../db.js';
import { wardrobeItemSchema } from './schemas.js';

export function createWardrobeRouter(database: AtelierDatabase): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({ items: database.listWardrobeItems() });
  });

  router.post('/', async (c) => {
    const body = await c.req.json();
    const parsed = wardrobeItemSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid wardrobe item', details: parsed.error.flatten() }, 400);
    }
    const item: WardrobeItem = {
      ...parsed.data,
      id: `ward-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    };
    database.insertWardrobeItem(item);
    return c.json({ item }, 201);
  });

  router.delete('/:id', (c) => {
    const ok = database.deleteWardrobeItem(c.req.param('id'));
    if (!ok) return c.json({ error: 'Wardrobe item not found' }, 404);
    return c.json({ deleted: true });
  });

  router.post('/evaluate/:sku', (c) => {
    const garment = database.findGarment(c.req.param('sku'));
    if (!garment) return c.json({ error: 'Garment SKU not found' }, 404);
    const report = evaluateWardrobeIntegration(garment, database.listWardrobeItems());
    return c.json({ garment, report });
  });

  return router;
}
