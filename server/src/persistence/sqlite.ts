import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AuditLogEntry, BanScope } from '@yilbasi/shared';

export interface BanRecord {
  id: number;
  ipHash: string;
  deviceId: string | null;
  nickname: string | null;
  reason: string;
  scope: BanScope;
  bannedBy: string | null;
  createdAt: number;
  expiresAt: number | null;
}

export class PersistenceStore {
  private readonly db: DatabaseSync;

  constructor(sqlitePath: string) {
    if (sqlitePath !== ':memory:') {
      const dir = path.dirname(sqlitePath);
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(sqlitePath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;

      CREATE TABLE IF NOT EXISTS snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at INTEGER NOT NULL,
        reason TEXT NOT NULL,
        state_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_hash TEXT NOT NULL,
        device_id TEXT,
        nickname TEXT,
        reason TEXT NOT NULL,
        scope TEXT NOT NULL DEFAULT 'ip-and-device',
        banned_by TEXT,
        created_at INTEGER NOT NULL,
        expires_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_bans_ip ON bans(ip_hash);
      CREATE INDEX IF NOT EXISTS idx_bans_device ON bans(device_id);

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at INTEGER NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT NOT NULL
      );
    `);

    // Mevcut veritabanı tablolarını güvenli şekilde yeni kolonlara geçir
    const columns = this.db.prepare('PRAGMA table_info(bans)').all() as Array<{ name: string }>;
    const colNames = new Set(columns.map((c) => c.name));
    if (!colNames.has('scope')) {
      this.db.exec("ALTER TABLE bans ADD COLUMN scope TEXT NOT NULL DEFAULT 'ip-and-device'");
      // Eski hatalı engelleme sisteminden kalan ve tüm cihazları kilitleyebilen proxy IP banlarını tek seferlik temizle
      this.db.exec('DELETE FROM bans');
    }
    if (!colNames.has('banned_by')) {
      this.db.exec('ALTER TABLE bans ADD COLUMN banned_by TEXT');
    }
  }

  saveSnapshot(stateJson: string, reason: string, now = Date.now()): void {
    const insert = this.db.prepare(
      'INSERT INTO snapshots (created_at, reason, state_json) VALUES (?, ?, ?)'
    );
    insert.run(now, reason, stateJson);

    // Disk şişmesini önlemek için son 25 snapshot'ı sakla
    this.db
      .prepare(
        `DELETE FROM snapshots WHERE id NOT IN (
          SELECT id FROM snapshots ORDER BY id DESC LIMIT 25
        )`
      )
      .run();
  }

  loadLatestSnapshot(): { stateJson: string; createdAt: number; reason: string } | null {
    const row = this.db
      .prepare('SELECT state_json, created_at, reason FROM snapshots ORDER BY id DESC LIMIT 1')
      .get() as { state_json: string; created_at: number; reason: string } | undefined;

    if (!row) return null;
    return {
      stateJson: row.state_json,
      createdAt: row.created_at,
      reason: row.reason,
    };
  }

  addBan(input: {
    ipHash: string;
    deviceId?: string | null;
    nickname?: string | null;
    reason: string;
    scope?: BanScope;
    bannedBy?: string | null;
    expiresAt?: number | null;
  }): number {
    const now = Date.now();
    const scope: BanScope = input.scope ?? (input.deviceId ? 'device' : 'ip');
    const result = this.db
      .prepare(
        'INSERT INTO bans (ip_hash, device_id, nickname, reason, scope, banned_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        input.ipHash,
        input.deviceId ?? null,
        input.nickname ?? null,
        input.reason,
        scope,
        input.bannedBy ?? null,
        now,
        input.expiresAt ?? null
      );
    return Number(result.lastInsertRowid ?? 0);
  }

  private mapBanRow(row: {
    id: number;
    ip_hash: string;
    device_id: string | null;
    nickname: string | null;
    reason: string;
    scope?: string | null;
    banned_by?: string | null;
    created_at: number;
    expires_at: number | null;
  }): BanRecord {
    const scope: BanScope =
      row.scope === 'device' || row.scope === 'ip' || row.scope === 'ip-and-device'
        ? row.scope
        : 'ip-and-device';
    return {
      id: row.id,
      ipHash: row.ip_hash,
      deviceId: row.device_id,
      nickname: row.nickname,
      reason: row.reason,
      scope,
      bannedBy: row.banned_by ?? null,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    };
  }

  purgeExpiredBans(now = Date.now()): void {
    this.db
      .prepare('DELETE FROM bans WHERE expires_at IS NOT NULL AND expires_at <= ?')
      .run(now);
  }

  isBanned(ipHash: string, deviceId?: string | null, now = Date.now()): BanRecord | null {
    this.purgeExpiredBans(now);

    const row = (
      deviceId
        ? this.db
            .prepare(
              `SELECT id, ip_hash, device_id, nickname, reason, scope, banned_by, created_at, expires_at
               FROM bans
               WHERE (ip_hash = ? AND scope IN ('ip', 'ip-and-device'))
                  OR (device_id = ? AND scope IN ('device', 'ip-and-device'))
               ORDER BY id DESC LIMIT 1`
            )
            .get(ipHash, deviceId)
        : this.db
            .prepare(
              `SELECT id, ip_hash, device_id, nickname, reason, scope, banned_by, created_at, expires_at
               FROM bans
               WHERE ip_hash = ? AND scope IN ('ip', 'ip-and-device')
               ORDER BY id DESC LIMIT 1`
            )
            .get(ipHash)
    ) as
      | {
          id: number;
          ip_hash: string;
          device_id: string | null;
          nickname: string | null;
          reason: string;
          scope: string | null;
          banned_by: string | null;
          created_at: number;
          expires_at: number | null;
        }
      | undefined;

    if (!row) return null;
    return this.mapBanRow(row);
  }

  listBans(now = Date.now()): BanRecord[] {
    this.purgeExpiredBans(now);
    const rows = this.db
      .prepare(
        'SELECT id, ip_hash, device_id, nickname, reason, scope, banned_by, created_at, expires_at FROM bans ORDER BY id DESC LIMIT 100'
      )
      .all() as Array<{
      id: number;
      ip_hash: string;
      device_id: string | null;
      nickname: string | null;
      reason: string;
      scope: string | null;
      banned_by: string | null;
      created_at: number;
      expires_at: number | null;
    }>;
    return rows.map((r) => this.mapBanRow(r));
  }

  removeBan(id: number): boolean {
    const res = this.db.prepare('DELETE FROM bans WHERE id = ?').run(id);
    return Number(res.changes ?? 0) > 0;
  }

  clearAllBans(): number {
    const res = this.db.prepare('DELETE FROM bans').run();
    return Number(res.changes ?? 0);
  }

  getActiveBanCount(now = Date.now()): number {
    this.purgeExpiredBans(now);
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM bans').get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  logAudit(actor: string, action: string, detail: string, now = Date.now()): void {
    this.db
      .prepare('INSERT INTO audit_logs (created_at, actor, action, detail) VALUES (?, ?, ?, ?)')
      .run(now, actor, action, detail);
  }

  getRecentAuditLogs(limit = 20): AuditLogEntry[] {
    const rows = this.db
      .prepare('SELECT id, created_at, actor, action, detail FROM audit_logs ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<{
      id: number;
      created_at: number;
      actor: string;
      action: string;
      detail: string;
    }>;
    return rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      actor: r.actor,
      action: r.action,
      detail: r.detail,
    }));
  }

  close(): void {
    this.db.close();
  }
}
