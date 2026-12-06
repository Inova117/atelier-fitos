import crypto from 'node:crypto';
import type { Context, Next } from 'hono';
import { logJson } from './logger.js';

/**
 * WebGL / Three.js / MediaPipe WASM / Google Fonts / Shadow-DOM Storefront compatible CSP.
 */
const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com https://api.clothsyai.fabricvton.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'self'",
].join('; ');

/**
 * Attach X-Request-Id, strict security headers, and structured JSON access logs.
 */
export async function securityAndRequestMiddleware(c: Context, next: Next): Promise<void> {
  const startedAt = Date.now();
  const reqId = c.req.header('X-Request-Id')?.trim() || crypto.randomUUID();
  c.header('X-Request-Id', reqId);

  await next();

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'SAMEORIGIN');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  c.header('Content-Security-Policy', CSP_HEADER);

  logJson('info', 'http_request', {
    requestId: reqId,
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    durationMs: Date.now() - startedAt,
  });
}

interface RateBucket {
  timestamps: number[];
  lastSeen: number;
}

export const MAX_RATE_LIMIT_BUCKETS = 2000;

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  maxBuckets?: number;
}

export interface RateLimiterMiddleware {
  (c: Context, next: Next): Promise<Response | undefined>;
  getBucketCount: () => number;
}

/**
 * Production OOM-hardened in-memory sliding-window rate limiter returning HTTP 429 + Retry-After.
 * Enforces a hard MAX_BUCKETS cap (default 2,000) with automatic expired-key sweep + LRU eviction
 * to prevent memory exhaustion under spoofed X-Forwarded-For floods.
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimiterMiddleware {
  const buckets = new Map<string, RateBucket>();
  const maxBuckets = Math.max(16, options.maxBuckets ?? MAX_RATE_LIMIT_BUCKETS);
  let requestCounter = 0;

  const sweepExpiredAndEnforceCap = (now: number) => {
    const cutoff = now - options.windowMs;
    for (const [k, b] of buckets) {
      if (b.lastSeen <= cutoff || b.timestamps.every((t) => t <= cutoff)) {
        buckets.delete(k);
      }
    }
    // If still at/above hard cap after expiry sweep, evict oldest buckets (Map insertion order = LRU)
    while (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  };

  const middleware = async (c: Context, next: Next): Promise<Response | undefined> => {
    const now = Date.now();
    requestCounter += 1;
    const clientIp =
      c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ||
      c.req.header('X-Real-IP')?.trim() ||
      'local-client';
    const key = `${options.keyPrefix}:${clientIp}`;

    const existing = buckets.get(key);
    if (!existing && (buckets.size >= maxBuckets || requestCounter % 128 === 0)) {
      sweepExpiredAndEnforceCap(now);
    }

    const bucket: RateBucket = existing ?? { timestamps: [], lastSeen: now };
    const cutoff = now - options.windowMs;
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
    bucket.lastSeen = now;

    // Refresh insertion order for true LRU eviction
    if (existing) buckets.delete(key);

    if (bucket.timestamps.length >= options.maxRequests) {
      buckets.set(key, bucket);
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      c.header('Retry-After', String(retryAfterSec));
      c.header('X-RateLimit-Limit', String(options.maxRequests));
      c.header('X-RateLimit-Remaining', '0');

      logJson('warn', 'rate_limit_exceeded', {
        keyPrefix: options.keyPrefix,
        clientIp,
        retryAfterSec,
      });

      return c.json(
        {
          error: `Rate limit exceeded for ${options.keyPrefix}. Retry after ${retryAfterSec}s.`,
          code: 'RATE_LIMITED',
          retryAfterSec,
        },
        429,
      );
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);

    const remaining = Math.max(0, options.maxRequests - bucket.timestamps.length);
    c.header('X-RateLimit-Limit', String(options.maxRequests));
    c.header('X-RateLimit-Remaining', String(remaining));

    await next();
    return undefined;
  };

  middleware.getBucketCount = () => buckets.size;
  return middleware;
}
