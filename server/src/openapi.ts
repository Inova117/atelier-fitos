export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'ATELIER // FITOS API',
      version: '7.0.0',
      summary: 'Computational Garment Fit Physics, XPBD Cloth Simulation, Industrial CAD & Virtual Try-On OS',
      description:
        'Production REST API for ATELIER // FITOS powering anthropometric passports, anisotropic fit physics (XXS–4XL, Standing & Seated Adaptive), Clothsy AI v1 server-side VTON proxy, digital wardrobe graphs, and merchant return-reduction telemetry.',
    },
    servers: [{ url: '/', description: 'Active ATELIER // FITOS server instance' }],
    tags: [
      { name: 'System', description: 'Health, readiness, and OpenAPI contract endpoints' },
      { name: 'Catalog', description: 'Editorial couture archive & Tech-Pack CSV/TSV/JSON importer' },
      { name: 'Profiles', description: 'Anthropometric Passport persistence & CIEDE2000 skin colorimetry' },
      { name: 'Fit & Try-On', description: 'Anisotropic fit physics simulation & audited Clothsy AI v1 proxy' },
      { name: 'Wardrobe', description: 'Digital closet items & AI compatibility advisor' },
      { name: 'Merchant', description: 'Embeddable Shadow-DOM SDK telemetry & return-reduction scenario ROI analytics' },
    ],
    components: {
      securitySchemes: {
        ClothsyByokHeader: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Clothsy-Api-Key',
          description: 'Optional session-scoped Clothsy AI v1 BYOK key (never persisted to SQLite).',
        },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          required: ['error'],
          properties: {
            error: { type: 'string' },
            code: { type: 'string' },
            retryAfterSec: { type: 'integer' },
          },
        },
        AnthropometricProfile: {
          type: 'object',
          required: ['id', 'name', 'heightCm', 'shoulderWidthCm', 'chestCm', 'waistCm', 'hipCm', 'inseamCm', 'armLengthCm', 'postureMode'],
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            heightCm: { type: 'number', minimum: 135, maximum: 220 },
            shoulderWidthCm: { type: 'number' },
            chestCm: { type: 'number' },
            waistCm: { type: 'number' },
            hipCm: { type: 'number' },
            inseamCm: { type: 'number' },
            armLengthCm: { type: 'number' },
            asymmetryOffsetCm: { type: 'number', minimum: 0, maximum: 5 },
            postureMode: { type: 'string', enum: ['standing', 'seated'] },
            fitPreference: { type: 'string', enum: ['tailored', 'balanced', 'relaxed'] },
            sensorySensitivity: { type: 'string', enum: ['standard', 'high'] },
            skinHex: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' },
          },
        },
        FitSimulateRequest: {
          type: 'object',
          required: ['sku'],
          properties: {
            sku: { type: 'string' },
            profileId: { type: 'string' },
            profile: { $ref: '#/components/schemas/AnthropometricProfile' },
            selectedSize: { type: 'string', enum: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'] },
            lengthVariant: { type: 'string', enum: ['petite', 'regular', 'tall'] },
            postureMode: { type: 'string', enum: ['standing', 'seated'] },
          },
        },
        TryOnRequest: {
          type: 'object',
          required: ['sku', 'profileId', 'consentGranted'],
          properties: {
            sku: { type: 'string' },
            profileId: { type: 'string' },
            size: { type: 'string' },
            consentGranted: { type: 'boolean', const: true },
            personImageDataUrl: { type: 'string' },
          },
        },
        MerchantEventRequest: {
          type: 'object',
          required: ['merchantId', 'sku', 'eventType'],
          properties: {
            merchantId: { type: 'string' },
            sku: { type: 'string' },
            eventType: {
              type: 'string',
              enum: ['widget_open', 'fit_simulated', 'size_applied', 'tryon_completed', 'checkout_protected'],
            },
            recommendedSize: { type: 'string' },
            fitScore: { type: 'integer' },
            returnRiskDropPct: { type: 'number' },
            co2AvoidedKg: { type: 'number' },
            marginSavedEur: { type: 'number' },
          },
        },
      },
    },
    paths: {
      '/api/health': {
        get: {
          tags: ['System'],
          summary: 'Service liveness & Clothsy/SQLite status',
          responses: { '200': { description: 'Healthy service status JSON' } },
        },
      },
      '/api/ready': {
        get: {
          tags: ['System'],
          summary: 'Kubernetes/Docker readiness probe verifying SQLite WAL connectivity',
          responses: { '200': { description: 'Database ready' }, '503': { description: 'Database unavailable' } },
        },
      },
      '/api/openapi.json': {
        get: {
          tags: ['System'],
          summary: 'OpenAPI 3.1.0 machine-readable API specification',
          responses: { '200': { description: 'OpenAPI 3.1.0 JSON document' } },
        },
      },
      '/api/catalog': {
        get: {
          tags: ['Catalog'],
          summary: 'List full couture & custom-imported garment archive',
          responses: { '200': { description: 'Garment catalog array' } },
        },
      },
      '/api/catalog/import': {
        post: {
          tags: ['Catalog'],
          summary: 'Parse & persist custom CSV/TSV/Markdown/JSON garment tech-pack grading tables',
          responses: {
            '201': { description: 'Custom garment imported' },
            '400': { description: 'Validation error' },
            '429': { description: 'Rate limit exceeded' },
          },
        },
      },
      '/api/profiles': {
        get: {
          tags: ['Profiles'],
          summary: 'List persisted anthropometric passports with CIEDE2000 skin colorimetry',
          responses: { '200': { description: 'Profiles list' } },
        },
        post: {
          tags: ['Profiles'],
          summary: 'Create or upsert an anthropometric passport',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/AnthropometricProfile' } } },
          },
          responses: { '200': { description: 'Persisted profile' }, '400': { description: 'Invalid measurements' } },
        },
      },
      '/api/fit/simulate': {
        post: {
          tags: ['Fit & Try-On'],
          summary: 'Compute anisotropic 6-zone fit physics, return-risk reduction, LCA CO2e impact & cross-brand matrix',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/FitSimulateRequest' } } },
          },
          responses: { '200': { description: 'Simulation + sustainability + wardrobe report' } },
        },
      },
      '/api/tryon/run': {
        post: {
          tags: ['Fit & Try-On'],
          summary: 'Run audited Virtual Try-On via Clothsy AI v1 proxy (requires explicit biometric consent)',
          security: [{ ClothsyByokHeader: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/TryOnRequest' } } },
          },
          responses: {
            '200': { description: 'Completed try-on session with SQLite consent audit' },
            '400': { description: 'Missing biometric consent or invalid payload' },
            '429': { description: 'AI compute rate limit exceeded' },
          },
        },
      },
      '/api/tryon/sessions': {
        get: {
          tags: ['Fit & Try-On'],
          summary: 'List recent audited try-on sessions',
          responses: { '200': { description: 'Recent try-on session audit trail' } },
        },
      },
      '/api/wardrobe': {
        get: {
          tags: ['Wardrobe'],
          summary: 'List digital closet items',
          responses: { '200': { description: 'Wardrobe items' } },
        },
        post: {
          tags: ['Wardrobe'],
          summary: 'Add item to digital closet',
          responses: { '201': { description: 'Created wardrobe item' }, '429': { description: 'Rate limit exceeded' } },
        },
      },
      '/api/advisor/consult': {
        post: {
          tags: ['Wardrobe'],
          summary: 'Run deterministic + optional BYOK LLM outfit styling & CIEDE2000 harmony consultation',
          responses: { '200': { description: 'Advisor recommendation' }, '429': { description: 'Rate limit exceeded' } },
        },
      },
      '/api/merchant/events': {
        post: {
          tags: ['Merchant'],
          summary: 'Ingest storefront SDK telemetry event',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/MerchantEventRequest' } } },
          },
          responses: { '201': { description: 'Recorded merchant event' } },
        },
      },
      '/api/merchant/roi': {
        get: {
          tags: ['Merchant'],
          summary: 'Query merchant ROI projection, avoided CO2e & protected margin',
          responses: { '200': { description: 'Merchant analytics & ROI projection' } },
        },
      },
    },
  };
}
