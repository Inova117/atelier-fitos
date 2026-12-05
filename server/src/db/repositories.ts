import type { DatabaseSync } from 'node:sqlite';
import type {
  AnthropometricProfile,
  GarmentSpec,
  WardrobeItem,
} from '../../../packages/core/src/index.js';
import type { MerchantEventRecord, TryOnSessionRecord } from './schema.js';

export function listProfilesRepo(db: DatabaseSync): AnthropometricProfile[] {
  const rows = db
    .prepare('SELECT * FROM anthropometric_profiles ORDER BY updated_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    heightCm: Number(r.height_cm),
    shoulderWidthCm: Number(r.shoulder_width_cm),
    chestCm: Number(r.chest_cm),
    waistCm: Number(r.waist_cm),
    hipCm: Number(r.hip_cm),
    inseamCm: Number(r.inseam_cm),
    armLengthCm: Number(r.arm_length_cm),
    asymmetryOffsetCm: Number(r.asymmetry_offset_cm),
    postureMode: r.posture_mode as AnthropometricProfile['postureMode'],
    fitPreference: r.fit_preference as AnthropometricProfile['fitPreference'],
    sensorySensitivity: r.sensory_sensitivity as AnthropometricProfile['sensorySensitivity'],
    skinHex: r.skin_hex ? String(r.skin_hex) : undefined,
    source: r.source as AnthropometricProfile['source'],
    calibrationConfidence: Number(r.calibration_confidence),
    updatedAt: String(r.updated_at),
  }));
}

export function upsertProfileRepo(db: DatabaseSync, p: AnthropometricProfile): AnthropometricProfile {
  db.prepare(
    `INSERT INTO anthropometric_profiles (
      id, name, height_cm, shoulder_width_cm, chest_cm, waist_cm, hip_cm,
      inseam_cm, arm_length_cm, asymmetry_offset_cm, posture_mode,
      fit_preference, sensory_sensitivity, skin_hex, source,
      calibration_confidence, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name=excluded.name, height_cm=excluded.height_cm,
      shoulder_width_cm=excluded.shoulder_width_cm, chest_cm=excluded.chest_cm,
      waist_cm=excluded.waist_cm, hip_cm=excluded.hip_cm,
      inseam_cm=excluded.inseam_cm, arm_length_cm=excluded.arm_length_cm,
      asymmetry_offset_cm=excluded.asymmetry_offset_cm, posture_mode=excluded.posture_mode,
      fit_preference=excluded.fit_preference, sensory_sensitivity=excluded.sensory_sensitivity,
      skin_hex=excluded.skin_hex, source=excluded.source,
      calibration_confidence=excluded.calibration_confidence, updated_at=excluded.updated_at`,
  ).run(
    p.id,
    p.name,
    p.heightCm,
    p.shoulderWidthCm,
    p.chestCm,
    p.waistCm,
    p.hipCm,
    p.inseamCm,
    p.armLengthCm,
    p.asymmetryOffsetCm,
    p.postureMode,
    p.fitPreference,
    p.sensorySensitivity,
    p.skinHex ?? null,
    p.source,
    p.calibrationConfidence,
    p.updatedAt,
  );
  return p;
}

export function listWardrobeRepo(db: DatabaseSync): WardrobeItem[] {
  const rows = db
    .prepare('SELECT * FROM wardrobe_items ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    brand: String(r.brand),
    category: r.category as WardrobeItem['category'],
    silhouette: r.silhouette as WardrobeItem['silhouette'],
    colorName: String(r.color_name),
    colorHex: String(r.color_hex),
    formality: Number(r.formality) as WardrobeItem['formality'],
    seasons: JSON.parse(String(r.seasons_json)) as WardrobeItem['seasons'],
    priceEur: Number(r.price_eur),
    wearCount: Number(r.wear_count),
    fabricSummary: String(r.fabric_summary),
    createdAt: String(r.created_at),
  }));
}

export function insertWardrobeRepo(db: DatabaseSync, item: WardrobeItem): WardrobeItem {
  db.prepare(
    `INSERT INTO wardrobe_items (
      id, name, brand, category, silhouette, color_name, color_hex,
      formality, seasons_json, price_eur, wear_count, fabric_summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    item.id,
    item.name,
    item.brand,
    item.category,
    item.silhouette,
    item.colorName,
    item.colorHex,
    item.formality,
    JSON.stringify(item.seasons),
    item.priceEur,
    item.wearCount,
    item.fabricSummary,
    item.createdAt,
  );
  return item;
}

export function insertTryOnRepo(db: DatabaseSync, s: TryOnSessionRecord): TryOnSessionRecord {
  db.prepare(
    `INSERT INTO tryon_sessions (
      id, profile_id, sku, size, engine, status, consent_granted,
      clothsy_job_id, result_url, fit_score, return_risk_pct, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    s.id,
    s.profileId,
    s.sku,
    s.size,
    s.engine,
    s.status,
    s.consentGranted ? 1 : 0,
    s.clothsyJobId,
    s.resultUrl,
    s.fitScore,
    s.returnRiskPct,
    s.notes,
    s.createdAt,
  );
  return s;
}

export function listTryOnRepo(db: DatabaseSync, limit = 25): TryOnSessionRecord[] {
  const rows = db
    .prepare('SELECT * FROM tryon_sessions ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    profileId: String(r.profile_id),
    sku: String(r.sku),
    size: String(r.size),
    engine: r.engine as TryOnSessionRecord['engine'],
    status: r.status as TryOnSessionRecord['status'],
    consentGranted: Number(r.consent_granted) === 1,
    clothsyJobId: r.clothsy_job_id ? String(r.clothsy_job_id) : null,
    resultUrl: r.result_url ? String(r.result_url) : null,
    fitScore: Number(r.fit_score),
    returnRiskPct: Number(r.return_risk_pct),
    notes: String(r.notes),
    createdAt: String(r.created_at),
  }));
}

export function insertMerchantEventRepo(
  db: DatabaseSync,
  evt: MerchantEventRecord,
): MerchantEventRecord {
  db.prepare(
    `INSERT INTO merchant_events (
      id, merchant_id, sku, event_type, recommended_size,
      fit_score, return_risk_drop_pct, co2_avoided_kg, margin_saved_eur, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    evt.id,
    evt.merchantId,
    evt.sku,
    evt.eventType,
    evt.recommendedSize,
    evt.fitScore,
    evt.returnRiskDropPct,
    evt.co2AvoidedKg,
    evt.marginSavedEur,
    evt.createdAt,
  );
  return evt;
}

export function getMerchantAnalyticsRepo(db: DatabaseSync) {
  const rows = db
    .prepare('SELECT * FROM merchant_events ORDER BY created_at DESC LIMIT 50')
    .all() as Record<string, unknown>[];

  const recentEvents: MerchantEventRecord[] = rows.map((r) => ({
    id: String(r.id),
    merchantId: String(r.merchant_id),
    sku: String(r.sku),
    eventType: r.event_type as MerchantEventRecord['eventType'],
    recommendedSize: r.recommended_size ? String(r.recommended_size) : null,
    fitScore: r.fit_score !== null ? Number(r.fit_score) : null,
    returnRiskDropPct: r.return_risk_drop_pct !== null ? Number(r.return_risk_drop_pct) : null,
    co2AvoidedKg: r.co2_avoided_kg !== null ? Number(r.co2_avoided_kg) : null,
    marginSavedEur: r.margin_saved_eur !== null ? Number(r.margin_saved_eur) : null,
    createdAt: String(r.created_at),
  }));

  const agg = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN event_type = 'widget_open' THEN 1 ELSE 0 END) as opens,
        SUM(CASE WHEN event_type = 'fit_simulated' THEN 1 ELSE 0 END) as sims,
        SUM(CASE WHEN event_type = 'size_applied' THEN 1 ELSE 0 END) as applied,
        SUM(CASE WHEN event_type = 'tryon_completed' THEN 1 ELSE 0 END) as tryons,
        SUM(CASE WHEN event_type = 'checkout_protected' THEN 1 ELSE 0 END) as checkouts,
        AVG(fit_score) as avg_fit,
        COALESCE(SUM(co2_avoided_kg), 0) as sum_co2,
        COALESCE(SUM(margin_saved_eur), 0) as sum_margin
      FROM merchant_events`,
    )
    .get() as Record<string, unknown>;

  return {
    totalEvents: Number(agg.total || 0),
    widgetOpens: Number(agg.opens || 0),
    simulations: Number(agg.sims || 0),
    sizesApplied: Number(agg.applied || 0),
    tryOnsCompleted: Number(agg.tryons || 0),
    protectedCheckouts: Number(agg.checkouts || 0),
    averageFitScore: Math.round(Number(agg.avg_fit || 92)),
    totalCo2AvoidedKg: Number(Number(agg.sum_co2 || 0).toFixed(2)),
    totalMarginSavedEur: Number(Number(agg.sum_margin || 0).toFixed(2)),
    recentEvents: recentEvents.slice(0, 15),
  };
}

export function listCustomGarmentsRepo(db: DatabaseSync): GarmentSpec[] {
  const rows = db
    .prepare('SELECT spec_json FROM custom_garments ORDER BY created_at DESC')
    .all() as Array<{ spec_json: string }>;
  return rows.map((r) => JSON.parse(r.spec_json) as GarmentSpec);
}

export function upsertCustomGarmentRepo(db: DatabaseSync, garment: GarmentSpec): GarmentSpec {
  db.prepare(
    `INSERT INTO custom_garments (sku, spec_json, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT(sku) DO UPDATE SET spec_json=excluded.spec_json, created_at=excluded.created_at`,
  ).run(garment.sku.toUpperCase(), JSON.stringify(garment), new Date().toISOString());
  return garment;
}
