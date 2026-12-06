import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AtelierDatabase } from '../src/db.js';
import { createRateLimiter, MAX_RATE_LIMIT_BUCKETS } from '../src/middleware.js';

describe('V7 Backend Hardening — SQLite Pragmas, Migrations, OOM Rate-Limiter & OpenAPI 3.1', () => {
  it('enables foreign_keys=ON, busy_timeout=5000, schema_migrations, and composite indexes', () => {
    const db = new AtelierDatabase(':memory:');
    const raw = db.db;

    const fk = raw.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
    const timeout = raw.prepare('PRAGMA busy_timeout').get() as { timeout: number };
    expect(fk.foreign_keys).toBe(1);
    expect(timeout.timeout).toBe(5000);

    const migrations = raw
      .prepare('SELECT version FROM schema_migrations ORDER BY id ASC')
      .all() as Array<{ version: string }>;
    expect(migrations.length).toBeGreaterThanOrEqual(2);
    expect(migrations.map((m) => m.version)).toContain('002_v7_pragmas_and_composite_indexes');

    const indexes = raw
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
      .all() as Array<{ name: string }>;
    const idxNames = new Set(indexes.map((r) => r.name));
    expect(idxNames.has('idx_merchant_events_merchant_created')).toBe(true);
    expect(idxNames.has('idx_tryon_sessions_profile_created')).toBe(true);

    db.close();
  });

  it('caps in-memory rate-limiter buckets at MAX_RATE_LIMIT_BUCKETS under X-Forwarded-For spoofing floods', async () => {
    const cap = 64;
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 5,
      keyPrefix: 'oom-test',
      maxBuckets: cap,
    });
    const app = new Hono();
    app.use('/ping', limiter);
    app.get('/ping', (c) => c.text('ok'));

    expect(MAX_RATE_LIMIT_BUCKETS).toBe(2000);

    // Flood with 400 unique spoofed IPs
    for (let i = 0; i < 400; i++) {
      const res = await app.request('/ping', {
        headers: { 'X-Forwarded-For': `10.0.${Math.floor(i / 255)}.${i % 255}` },
      });
      expect(res.status).toBe(200);
    }

    expect(limiter.getBucketCount()).toBeLessThanOrEqual(cap);
  });

  it('publishes valid OpenAPI 3.1.0 specification at GET /api/openapi.json', async () => {
    const db = new AtelierDatabase(':memory:');
    const app = createApp(db);

    const res = await app.request('/api/openapi.json');
    expect(res.status).toBe(200);
    const spec = (await res.json()) as {
      openapi: string;
      info: { title: string; version: string };
      paths: Record<string, unknown>;
    };

    expect(spec.openapi).toBe('3.1.0');
    expect(spec.info.title).toContain('ATELIER');
    expect(spec.paths['/api/health']).toBeDefined();
    expect(spec.paths['/api/openapi.json']).toBeDefined();
    expect(spec.paths['/api/fit/simulate']).toBeDefined();
    expect(spec.paths['/api/tryon/run']).toBeDefined();
    expect(spec.paths['/api/merchant/events']).toBeDefined();

    db.close();
  });
});
