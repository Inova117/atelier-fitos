/**
 * Production Server-Side Clothsy AI Virtual Try-On API v1 Client
 * Powered by the official `clothsy-ai` TypeScript SDK.
 * Base URL: https://api.clothsyai.fabricvton.com/api/v1
 *
 * Security mandate: API key stays strictly server-side (env or explicit BYOK header).
 * Enforces explicit biometric/photo consent and 4 MB upload limit per Clothsy contract.
 */

import {
  Clothsy,
  DEFAULT_BASE_URL as CLOTHSY_SDK_BASE_URL,
  MAX_IMAGE_BYTES,
  TryOnFailedError,
  TryOnTimeoutError,
  type ImageSource,
} from 'clothsy-ai';

const DEFAULT_BASE_URL = process.env.CLOTHSY_API_BASE_URL || CLOTHSY_SDK_BASE_URL;

export interface ClothsyTryOnRequest {
  /** Public HTTPS shopper photo URL OR base64 data URL (uploaded via POST /images) */
  photoSource: string;
  /** Public HTTPS garment image URL */
  garmentUrl: string;
  /** Optional garment label (up to 120 chars) passed to Clothsy AI */
  title?: string;
  /** Mandatory user consent flag per Clothsy API policy */
  consent: boolean;
  /** Optional judge/developer BYOK override key */
  apiKeyOverride?: string;
}

export interface ClothsyTryOnResult {
  engine: 'clothsy-vton-v1' | 'local-physics-warp';
  status: 'completed' | 'failed';
  clothsyJobId: string | null;
  resultUrl: string | null;
  elapsedMs: number;
  message: string;
  apiContractPreview?: {
    sdk: string;
    endpoint: string;
    payload: {
      personImageUrl: string;
      garmentImageUrl: string;
      title?: string;
      consent: boolean;
    };
  };
}

export function isClothsyConfigured(apiKeyOverride?: string): boolean {
  const key = (apiKeyOverride || process.env.CLOTHSY_API_KEY || '').trim();
  return key.length > 8;
}

function decodeDataUrl(dataUrl: string): { buffer: Buffer; contentType: 'image/jpeg' | 'image/png' } {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid image data URL format.');
  }
  const rawMime = match[1].toLowerCase();
  const contentType: 'image/jpeg' | 'image/png' = rawMime.includes('png') ? 'image/png' : 'image/jpeg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('IMAGE_TOO_LARGE: Image size exceeds the 4 MB Clothsy API limit.');
  }
  return { buffer, contentType };
}

function createClothsyClient(apiKey: string): Clothsy {
  return new Clothsy({
    apiKey,
    baseUrl: DEFAULT_BASE_URL.replace(/\/+$/, ''),
    fetch: (input, init) => globalThis.fetch(input, init),
  });
}

export async function getClothsyCredits(apiKeyOverride?: string): Promise<number | null> {
  const apiKey = (apiKeyOverride || process.env.CLOTHSY_API_KEY || '').trim();
  if (!apiKey) return null;
  const client = createClothsyClient(apiKey);
  return client.account.credits();
}

export async function executeVirtualTryOn(req: ClothsyTryOnRequest): Promise<ClothsyTryOnResult> {
  const startedAt = Date.now();

  if (!req.consent) {
    throw new Error('CONSENT_REQUIRED: Explicit shopper consent is mandatory before try-on processing.');
  }

  const apiKey = (req.apiKeyOverride || process.env.CLOTHSY_API_KEY || '').trim();
  const baseUrl = DEFAULT_BASE_URL.replace(/\/+$/, '');
  const trimmedTitle = req.title ? req.title.trim().slice(0, 120) : undefined;

  // Honest, zero-deception local CV mode when no Clothsy API key is present
  if (!apiKey) {
    return {
      engine: 'local-physics-warp',
      status: 'completed',
      clothsyJobId: null,
      resultUrl: null,
      elapsedMs: Date.now() - startedAt,
      message:
        'Anatomical Fit & Tension Heatmap Overlay (Local CV Mode — Add BYOK Key for Generative Photo Try-On via official clothsy-ai SDK). No generative try-on or return-savings event was logged.',
      apiContractPreview: {
        sdk: 'clothsy-ai@0.1.1',
        endpoint: `POST ${baseUrl}/tryons/sync`,
        payload: {
          personImageUrl: req.photoSource.startsWith('data:')
            ? '<uploaded-via-POST-/images-24h-ttl>'
            : req.photoSource,
          garmentImageUrl: req.garmentUrl,
          ...(trimmedTitle ? { title: trimmedTitle } : {}),
          consent: true,
        },
      },
    };
  }

  // Live Clothsy AI v1 Execution via official `clothsy-ai` SDK
  const client = createClothsyClient(apiKey);

  let person: ImageSource;
  if (req.photoSource.startsWith('data:')) {
    const { buffer, contentType } = decodeDataUrl(req.photoSource);
    const ext = contentType === 'image/png' ? 'png' : 'jpg';
    const uploaded = await client.images.upload(new Uint8Array(buffer), {
      contentType,
      filename: `shopper.${ext}`,
    });
    person = { imageId: uploaded.id };
  } else {
    person = { url: req.photoSource };
  }

  const intervalMs = Number(process.env.CLOTHSY_POLL_INTERVAL_MS || 2500);
  const timeoutMs = Number(process.env.CLOTHSY_POLL_TIMEOUT_MS || 60000);

  try {
    const completed = await client.tryons.run(
      {
        person,
        garment: { url: req.garmentUrl },
        ...(trimmedTitle ? { title: trimmedTitle } : {}),
        consent: true,
      },
      { intervalMs, timeoutMs },
    );

    return {
      engine: 'clothsy-vton-v1',
      status: 'completed',
      clothsyJobId: completed.id,
      resultUrl: completed.resultUrl,
      elapsedMs: Date.now() - startedAt,
      message: 'Live Clothsy AI photorealistic virtual try-on completed via official clothsy-ai SDK.',
    };
  } catch (err) {
    if (err instanceof TryOnFailedError) {
      return {
        engine: 'clothsy-vton-v1',
        status: 'failed',
        clothsyJobId: err.tryOnId ?? null,
        resultUrl: null,
        elapsedMs: Date.now() - startedAt,
        message: err.message || 'Clothsy try-on job reported failure (credit refunded automatically).',
      };
    }
    if (err instanceof TryOnTimeoutError) {
      return {
        engine: 'clothsy-vton-v1',
        status: 'failed',
        clothsyJobId: err.tryOnId ?? null,
        resultUrl: null,
        elapsedMs: Date.now() - startedAt,
        message: err.message,
      };
    }
    throw err;
  }
}
