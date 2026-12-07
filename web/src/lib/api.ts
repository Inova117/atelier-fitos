import type {
  AnthropometricProfile,
  DeterministicAdvice,
  FitSimulationResult,
  GarmentSpec,
  LengthVariant,
  MerchantRoiProjection,
  OccasionPreset,
  PostureMode,
  SizeCode,
  SkinColorimetryProfile,
  SustainabilityImpact,
  TechPackMetadataInput,
  TechPackParseResult,
  WardrobeIntegrationReport,
  WardrobeItem,
} from '@atelier/core';

export interface ProfileWithColorimetry extends AnthropometricProfile {
  colorimetry: SkinColorimetryProfile | null;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  sqlite: string;
  clothsyLiveConfigured: boolean;
  clothsyBaseUrl: string;
  catalogCount: number;
  timestamp: string;
}

export interface FitSimulateResponse {
  garment: GarmentSpec;
  simulation: FitSimulationResult;
  sustainability: SustainabilityImpact;
  wardrobeReport: WardrobeIntegrationReport;
}

export interface TryOnResponse {
  session: {
    id: string;
    profileId: string;
    sku: string;
    size: string;
    engine: 'clothsy-vton-v1' | 'local-physics-warp';
    status: 'completed' | 'failed';
    consentGranted: boolean;
    clothsyJobId: string | null;
    resultUrl: string | null;
    fitScore: number;
    returnRiskPct: number;
    notes: string;
    createdAt: string;
  };
  vton: {
    engine: 'clothsy-vton-v1' | 'local-physics-warp';
    status: 'completed' | 'failed';
    clothsyJobId: string | null;
    resultUrl: string | null;
    elapsedMs: number;
    message: string;
    apiContractPreview?: {
      endpoint: string;
      payload: {
        photoUrl: string;
        garmentUrl: string;
        consent: boolean;
      };
    };
  };
  simulation: FitSimulationResult;
  sustainability: SustainabilityImpact;
}

export interface MerchantAnalytics {
  totalEvents: number;
  widgetOpens: number;
  simulations: number;
  sizesApplied: number;
  tryOnsCompleted: number;
  protectedCheckouts: number;
  averageFitScore: number;
  totalCo2AvoidedKg: number;
  totalMarginSavedEur: number;
  recentEvents: Array<{
    id: string;
    merchantId: string;
    sku: string;
    eventType: string;
    recommendedSize: string | null;
    fitScore: number | null;
    returnRiskDropPct: number | null;
    co2AvoidedKg: number | null;
    marginSavedEur: number | null;
    createdAt: string;
  }>;
}

export interface AdvisorResponse {
  engine: 'deterministic' | 'openai' | 'anthropic' | 'gemini';
  model: string;
  narrative: string;
  deterministic: DeterministicAdvice;
  elapsedMs: number;
  byokUsed: boolean;
}

async function request<T>(
  path: string,
  options?: RequestInit,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
    ...(extraHeaders || {}),
  };
  const resp = await fetch(path, { ...options, headers });
  if (!resp.ok) {
    const errBody = await resp.json().catch(() => ({ error: resp.statusText }));
    throw new Error(errBody.error || `HTTP ${resp.status}`);
  }
  return (await resp.json()) as T;
}

export const api = {
  getHealth: (byokKey?: string) =>
    request<HealthResponse>(
      '/api/health',
      undefined,
      byokKey?.trim() ? { 'X-Clothsy-Api-Key': byokKey.trim() } : undefined,
    ),

  getCatalog: () =>
    request<{ items: GarmentSpec[]; sizes: SizeCode[] }>('/api/catalog'),

  importTechPack: (payload: { rawSizeChart: string; meta: TechPackMetadataInput }) =>
    request<TechPackParseResult>('/api/catalog/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCustomGarment: (sku: string) =>
    request<{ deleted: boolean }>(`/api/catalog/${encodeURIComponent(sku)}`, {
      method: 'DELETE',
    }),

  consultAdvisor: (
    payload: {
      sku: string;
      profileId?: string;
      selectedSize?: SizeCode;
      lengthVariant?: LengthVariant;
      postureMode?: PostureMode;
      occasion: OccasionPreset;
      ambientTempC: number;
      question: string;
      provider?: 'deterministic' | 'openai' | 'anthropic' | 'gemini';
    },
    llmKey?: string,
  ) =>
    request<AdvisorResponse>(
      '/api/advisor/consult',
      { method: 'POST', body: JSON.stringify(payload) },
      llmKey?.trim()
        ? {
            'X-LLM-Provider': payload.provider || 'openai',
            'X-LLM-Api-Key': llmKey.trim(),
          }
        : undefined,
    ),

  getProfiles: () =>
    request<{ profiles: ProfileWithColorimetry[] }>('/api/profiles'),

  saveProfile: (profile: Partial<AnthropometricProfile>) =>
    profile.id
      ? request<{ profile: AnthropometricProfile; colorimetry: SkinColorimetryProfile | null }>(
          `/api/profiles/${encodeURIComponent(profile.id)}`,
          { method: 'PUT', body: JSON.stringify(profile) },
        )
      : request<{ profile: AnthropometricProfile; colorimetry: SkinColorimetryProfile | null }>(
          '/api/profiles',
          { method: 'POST', body: JSON.stringify(profile) },
        ),

  simulateFit: (payload: {
    sku: string;
    profileId?: string;
    profile?: Omit<AnthropometricProfile, 'id' | 'updatedAt'> & { id?: string };
    selectedSize?: SizeCode;
    lengthVariant?: LengthVariant;
    postureMode?: PostureMode;
  }) =>
    request<FitSimulateResponse>('/api/fit/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runTryOn: (
    payload: {
      sku: string;
      profileId: string;
      size?: SizeCode;
      lengthVariant?: LengthVariant;
      postureMode?: PostureMode;
      photoSource: string;
      consent: boolean;
    },
    byokKey?: string,
  ) =>
    request<TryOnResponse>(
      '/api/tryon/run',
      { method: 'POST', body: JSON.stringify(payload) },
      byokKey?.trim() ? { 'X-Clothsy-Api-Key': byokKey.trim() } : undefined,
    ),

  getTryOnSessions: () =>
    request<{ sessions: TryOnResponse['session'][] }>('/api/tryon/sessions'),

  getWardrobe: () => request<{ items: WardrobeItem[] }>('/api/wardrobe'),

  addWardrobeItem: (item: Omit<WardrobeItem, 'id' | 'createdAt'>) =>
    request<{ item: WardrobeItem }>('/api/wardrobe', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  deleteWardrobeItem: (id: string) =>
    request<{ deleted: boolean }>(`/api/wardrobe/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  evaluateWardrobe: (sku: string) =>
    request<{ garment: GarmentSpec; report: WardrobeIntegrationReport }>(
      `/api/wardrobe/evaluate/${encodeURIComponent(sku)}`,
      { method: 'POST' },
    ),

  getMerchantAnalytics: () =>
    request<{ analytics: MerchantAnalytics }>('/api/merchant/analytics'),

  seedSampleMerchantEvents: () =>
    request<{ inserted: number; sampleData: boolean; analytics: MerchantAnalytics }>('/api/merchant/seed-sample', {
      method: 'POST',
    }),

  postMerchantEvent: (payload: {
    merchantId?: string;
    sku: string;
    eventType: 'widget_open' | 'fit_simulated' | 'size_applied' | 'tryon_completed' | 'checkout_protected';
    recommendedSize?: SizeCode;
    fitScore?: number;
    returnRiskDropPct?: number;
    co2AvoidedKg?: number;
    marginSavedEur?: number;
  }) =>
    request('/api/merchant/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  calculateRoi: (payload: {
    monthlyOrders: number;
    averageOrderValueEur: number;
    baselineReturnRatePct: number;
    fitReductionEfficiencyPct?: number;
  }) =>
    request<{ roi: MerchantRoiProjection }>('/api/merchant/roi', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
