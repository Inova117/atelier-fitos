import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  EDITORIAL_CATALOG,
  type AnthropometricProfile,
  type GarmentSpec,
  type WardrobeItem,
} from '../../packages/core/src/index.js';
import {
  getMerchantAnalyticsRepo,
  insertMerchantEventRepo,
  insertTryOnRepo,
  insertWardrobeRepo,
  listCustomGarmentsRepo,
  listProfilesRepo,
  listTryOnRepo,
  listWardrobeRepo,
  upsertCustomGarmentRepo,
  upsertProfileRepo,
} from './db/repositories.js';
import {
  initializeSchema,
  type MerchantEventRecord,
  type TryOnSessionRecord,
} from './db/schema.js';
import { buildSeedMerchantEvents, buildSeedProfiles, buildSeedWardrobe } from './db/seed.js';

export type { MerchantEventRecord, TryOnSessionRecord };

export class AtelierDatabase {
  public readonly db: DatabaseSync;
  private readonly isMemory: boolean;
  private closed = false;

  constructor(dbPath: string = process.env.ATELIER_DB_PATH || './data/atelier-fitos.db') {
    this.isMemory = dbPath === ':memory:';
    if (!this.isMemory) {
      fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    initializeSchema(this.db, this.isMemory);
    this.seedDefaultsIfEmpty();
  }

  private seedDefaultsIfEmpty(): void {
    const now = new Date().toISOString();
    const profileCount = (
      this.db.prepare('SELECT COUNT(*) as c FROM anthropometric_profiles').get() as { c: number }
    ).c;
    if (profileCount === 0) {
      for (const p of buildSeedProfiles(now)) this.upsertProfile(p);
    }

    const wardrobeCount = (
      this.db.prepare('SELECT COUNT(*) as c FROM wardrobe_items').get() as { c: number }
    ).c;
    if (wardrobeCount === 0) {
      for (const item of buildSeedWardrobe(now)) this.insertWardrobeItem(item);
    }

    const eventCount = (
      this.db.prepare('SELECT COUNT(*) as c FROM merchant_events').get() as { c: number }
    ).c;
    if (eventCount === 0) {
      for (const evt of buildSeedMerchantEvents(Date.now())) this.insertMerchantEvent(evt);
    }
  }

  public ping(): boolean {
    if (this.closed) return false;
    try {
      const row = this.db.prepare('SELECT 1 as ok').get() as { ok: number };
      return row?.ok === 1;
    } catch {
      return false;
    }
  }

  public listProfiles(): AnthropometricProfile[] {
    return listProfilesRepo(this.db);
  }

  public getProfile(id: string): AnthropometricProfile | undefined {
    return this.listProfiles().find((p) => p.id === id);
  }

  public upsertProfile(p: AnthropometricProfile): AnthropometricProfile {
    return upsertProfileRepo(this.db, p);
  }

  public deleteProfile(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM anthropometric_profiles WHERE id = ?').run(id).changes) > 0;
  }

  public listWardrobeItems(): WardrobeItem[] {
    return listWardrobeRepo(this.db);
  }

  public insertWardrobeItem(item: WardrobeItem): WardrobeItem {
    return insertWardrobeRepo(this.db, item);
  }

  public deleteWardrobeItem(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM wardrobe_items WHERE id = ?').run(id).changes) > 0;
  }

  public insertTryOnSession(session: TryOnSessionRecord): TryOnSessionRecord {
    return insertTryOnRepo(this.db, session);
  }

  public listTryOnSessions(limit = 25): TryOnSessionRecord[] {
    return listTryOnRepo(this.db, limit);
  }

  public insertMerchantEvent(evt: MerchantEventRecord): MerchantEventRecord {
    return insertMerchantEventRepo(this.db, evt);
  }

  public getMerchantAnalytics() {
    return getMerchantAnalyticsRepo(this.db);
  }

  public listCustomGarments(): GarmentSpec[] {
    return listCustomGarmentsRepo(this.db);
  }

  public upsertCustomGarment(garment: GarmentSpec): GarmentSpec {
    return upsertCustomGarmentRepo(this.db, garment);
  }

  public deleteCustomGarment(sku: string): boolean {
    return Number(this.db.prepare('DELETE FROM custom_garments WHERE sku = ?').run(sku.toUpperCase()).changes) > 0;
  }

  public getFullCatalog(): GarmentSpec[] {
    return [...this.listCustomGarments(), ...EDITORIAL_CATALOG];
  }

  public findGarment(sku: string): GarmentSpec | undefined {
    const upper = sku.toUpperCase();
    return this.getFullCatalog().find((g) => g.sku.toUpperCase() === upper);
  }

  public checkpointAndClose(): void {
    if (this.closed) return;
    this.closed = true;
    try {
      if (!this.isMemory) {
        this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      }
    } finally {
      this.db.close();
    }
  }

  public close(): void {
    this.checkpointAndClose();
  }
}
