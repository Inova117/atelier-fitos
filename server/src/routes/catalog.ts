import { Hono } from 'hono';
import { SIZE_ORDER, parseTechPackSizeChart } from '../../../packages/core/src/index.js';
import type { AtelierDatabase } from '../db.js';
import { techPackImportSchema } from './schemas.js';

export function createCatalogRouter(database: AtelierDatabase): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({ items: database.getFullCatalog(), sizes: SIZE_ORDER });
  });

  router.get('/:sku', (c) => {
    const item = database.findGarment(c.req.param('sku'));
    if (!item) return c.json({ error: 'Garment SKU not found' }, 404);
    return c.json({ item });
  });

  router.post('/import', async (c) => {
    const body = await c.req.json();
    const parsed = techPackImportSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid tech-pack payload', details: parsed.error.flatten() }, 400);
    }
    try {
      const result = parseTechPackSizeChart(parsed.data.rawSizeChart, parsed.data.meta);
      database.upsertCustomGarment(result.garment);
      return c.json(result, 201);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to parse size chart';
      return c.json({ error: message }, 422);
    }
  });

  router.delete('/:sku', (c) => {
    const deleted = database.deleteCustomGarment(c.req.param('sku'));
    if (!deleted) {
      return c.json({ error: 'Custom garment SKU not found (core archive items cannot be deleted)' }, 404);
    }
    return c.json({ deleted: true });
  });

  return router;
}
