import type { DatabaseSync } from 'node:sqlite';

export interface TryOnSessionRecord {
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
}

export interface MerchantEventRecord {
  id: string;
  merchantId: string;
  sku: string;
  eventType:
    | 'widget_open'
    | 'fit_simulated'
    | 'size_applied'
    | 'tryon_completed'
    | 'checkout_protected';
  recommendedSize: string | null;
  fitScore: number | null;
  returnRiskDropPct: number | null;
  co2AvoidedKg: number | null;
  marginSavedEur: number | null;
  createdAt: string;
}

export function initializeSchema(db: DatabaseSync, isMemory: boolean): void {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      version TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS anthropometric_profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      height_cm REAL NOT NULL,
      shoulder_width_cm REAL NOT NULL,
      chest_cm REAL NOT NULL,
      waist_cm REAL NOT NULL,
      hip_cm REAL NOT NULL,
      inseam_cm REAL NOT NULL,
      arm_length_cm REAL NOT NULL,
      asymmetry_offset_cm REAL NOT NULL DEFAULT 0,
      posture_mode TEXT NOT NULL DEFAULT 'standing',
      fit_preference TEXT NOT NULL DEFAULT 'balanced',
      sensory_sensitivity TEXT NOT NULL DEFAULT 'standard',
      skin_hex TEXT,
      source TEXT NOT NULL DEFAULT 'manual-tape',
      calibration_confidence REAL NOT NULL DEFAULT 0.9,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wardrobe_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      silhouette TEXT NOT NULL,
      color_name TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      formality INTEGER NOT NULL,
      seasons_json TEXT NOT NULL,
      price_eur REAL NOT NULL,
      wear_count INTEGER NOT NULL DEFAULT 0,
      fabric_summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tryon_sessions (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      size TEXT NOT NULL,
      engine TEXT NOT NULL,
      status TEXT NOT NULL,
      consent_granted INTEGER NOT NULL,
      clothsy_job_id TEXT,
      result_url TEXT,
      fit_score INTEGER NOT NULL,
      return_risk_pct REAL NOT NULL,
      notes TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS merchant_events (
      id TEXT PRIMARY KEY,
      merchant_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      event_type TEXT NOT NULL,
      recommended_size TEXT,
      fit_score INTEGER,
      return_risk_drop_pct REAL,
      co2_avoided_kg REAL,
      margin_saved_eur REAL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_garments (
      sku TEXT PRIMARY KEY,
      spec_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_profiles_updated ON anthropometric_profiles(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_wardrobe_category ON wardrobe_items(category);
    CREATE INDEX IF NOT EXISTS idx_tryon_created ON tryon_sessions(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tryon_profile_sku ON tryon_sessions(profile_id, sku);
    CREATE INDEX IF NOT EXISTS idx_tryon_sessions_profile_created ON tryon_sessions(profile_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_merchant_events_created ON merchant_events(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_merchant_events_sku_type ON merchant_events(sku, event_type);
    CREATE INDEX IF NOT EXISTS idx_merchant_events_merchant_created ON merchant_events(merchant_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_custom_garments_created ON custom_garments(created_at DESC);
  `);

  const now = new Date().toISOString();
  const insertMigration = db.prepare(
    'INSERT OR IGNORE INTO schema_migrations (version, description, applied_at) VALUES (?, ?, ?)',
  );
  insertMigration.run('001_initial_atelier_schema', 'Core anthropometric, wardrobe, try-on, merchant, and custom garment tables', now);
  insertMigration.run(
    '002_v7_pragmas_and_composite_indexes',
    'Enable foreign_keys + busy_timeout=5000 and add composite indexes on merchant_events and tryon_sessions',
    now,
  );
}
