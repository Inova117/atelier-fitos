import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { isClothsyConfigured } from './clothsy.js';
import type { AtelierDatabase } from './db.js';
import { createRateLimiter, securityAndRequestMiddleware } from './middleware.js';
import { buildOpenApiSpec } from './openapi.js';
import { createCatalogRouter } from './routes/catalog.js';
import { createMerchantRouter } from './routes/merchant.js';
import { createProfilesRouter } from './routes/profiles.js';
import { createTryOnAndFitRouter } from './routes/tryon.js';
import { createWardrobeRouter } from './routes/wardrobe.js';
import { renderStorefrontDemoHtml } from './storefront-demo.js';

export interface CreateAppOptions {
  aiRateLimitMax?: number;
  writeRateLimitMax?: number;
}

function resolveContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
  };
  return map[ext] || 'application/octet-stream';
}

export function createApp(database: AtelierDatabase, options?: CreateAppOptions): Hono {
  const app = new Hono();

  app.use('*', securityAndRequestMiddleware);
  app.use(
    '*',
    cors({
      origin: '*',
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-Id',
        'X-Clothsy-Api-Key',
        'X-LLM-Provider',
        'X-LLM-Api-Key',
      ],
    }),
  );

  // Rate limiting on AI Try-On / Advisor and Write endpoints
  const aiLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: options?.aiRateLimitMax ?? Number(process.env.ATELIER_AI_RPM || 30),
    keyPrefix: 'ai-compute',
  });
  const writeLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: options?.writeRateLimitMax ?? Number(process.env.ATELIER_WRITE_RPM || 120),
    keyPrefix: 'api-write',
  });

  app.use('/api/tryon/run', aiLimiter);
  app.use('/api/advisor/consult', aiLimiter);
  app.use('/api/catalog/import', writeLimiter);
  app.use('/api/wardrobe', async (c, next) => {
    if (c.req.method === 'POST') return writeLimiter(c, next);
    await next();
    return undefined;
  });

  app.get('/api/health', (c) => {
    const byok = c.req.header('X-Clothsy-Api-Key');
    return c.json({
      status: 'ok',
      service: 'ATELIER // FITOS',
      version: '7.0.0',
      sqlite: database.ping() ? 'connected' : 'degraded',
      clothsyLiveConfigured: isClothsyConfigured(byok),
      clothsyBaseUrl:
        process.env.CLOTHSY_API_BASE_URL || 'https://api.clothsyai.fabricvton.com/api/v1',
      catalogCount: database.getFullCatalog().length,
      customGarmentsCount: database.listCustomGarments().length,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/openapi.json', (c) => {
    c.header('Cache-Control', 'public, max-age=300');
    return c.json(buildOpenApiSpec());
  });

  app.get('/api/ready', (c) => {
    const dbReady = database.ping();
    if (!dbReady) {
      return c.json({ ready: false, sqlite: 'unavailable' }, 503);
    }
    return c.json({ ready: true, sqlite: 'connected', timestamp: new Date().toISOString() });
  });

  // Modular domain routers
  app.route('/api/catalog', createCatalogRouter(database));
  app.route('/api/profiles', createProfilesRouter(database));
  app.route('/api', createTryOnAndFitRouter(database));
  app.route('/api/wardrobe', createWardrobeRouter(database));
  app.route('/api/merchant', createMerchantRouter(database));

  // Standalone Live Luxury Storefront Demo Page embedding the real compiled Shadow DOM SDK
  app.get('/storefront-demo', (c) => {
    return c.html(renderStorefrontDemoHtml(database.getFullCatalog(), c.req.query('sku')));
  });

  // Serve compiled Embeddable Merchant SDK bundle
  app.get('/sdk/atelier-fit-sdk.js', (c) => {
    const sdkPath = path.resolve(process.cwd(), 'dist/sdk/atelier-fit-sdk.js');
    if (!fs.existsSync(sdkPath)) {
      return c.text('// SDK not built yet. Run `npm run build:sdk`', 404);
    }
    return c.body(fs.readFileSync(sdkPath, 'utf-8'), 200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    });
  });

  // Serve built production frontend assets when available
  const webDistDir = path.resolve(process.cwd(), 'dist/web');
  app.get('*', (c) => {
    if (c.req.path.startsWith('/api/')) {
      return c.json({ error: 'Not found' }, 404);
    }
    if (!fs.existsSync(webDistDir)) {
      return c.text('ATELIER // FITOS API running. Start Vite dev server or run `npm run build`.', 200);
    }
    const reqPath = c.req.path === '/' ? '/index.html' : c.req.path;
    const resolved = path.resolve(webDistDir, `.${reqPath}`);
    if (resolved.startsWith(webDistDir) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return c.body(fs.readFileSync(resolved), 200, { 'Content-Type': resolveContentType(resolved) });
    }
    const indexHtml = path.join(webDistDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      return c.html(fs.readFileSync(indexHtml, 'utf-8'));
    }
    return c.text('Not found', 404);
  });

  return app;
}
