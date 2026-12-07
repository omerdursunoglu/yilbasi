import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface BanRecord {
  id: number;
  ipHash: string;
  deviceId: string | null;
  nickname: string | null;
  reason: string;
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
    expiresAt?: number | null;
  }): void {
    const now = Date.now();
    this.db
      .prepare(
        'INSERT INTO bans (ip_hash, device_id, nickname, reason, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        input.ipHash,
        input.deviceId ?? null,
        input.nickname ?? null,
        input.reason,
        now,
        input.expiresAt ?? null
      );
  }

  isBanned(ipHash: string, deviceId?: string | null, now = Date.now()): BanRecord | null {
    // Süresi dolmuş geçici banları temizle
    this.db
      .prepare('DELETE FROM bans WHERE expires_at IS NOT NULL AND expires_at <= ?')
      .run(now);

    const row = (
      deviceId
        ? this.db
            .prepare(
              'SELECT id, ip_hash, device_id, nickname, reason, created_at, expires_at FROM bans WHERE ip_hash = ? OR device_id = ? ORDER BY id DESC LIMIT 1'
            )
            .get(ipHash, deviceId)
        : this.db
            .prepare(
              'SELECT id, ip_hash, device_id, nickname, reason, created_at, expires_at FROM bans WHERE ip_hash = ? ORDER BY id DESC LIMIT 1'
            )
            .get(ipHash)
    ) as
      | {
          id: number;
          ip_hash: string;
          device_id: string | null;
          nickname: string | null;
          reason: string;
          created_at: number;
          expires_at: number | null;
        }
      | undefined;

    if (!row) return null;
    return {
      id: row.id,
      ipHash: row.ip_hash,
      deviceId: row.device_id,
      nickname: row.nickname,
      reason: row.reason,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    };
  }

  getActiveBanCount(now = Date.now()): number {
    this.db
      .prepare('DELETE FROM bans WHERE expires_at IS NOT NULL AND expires_at <= ?')
      .run(now);
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM bans').get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  logAudit(actor: string, action: string, detail: string, now = Date.now()): void {
    this.db
      .prepare('INSERT INTO audit_logs (created_at, actor, action, detail) VALUES (?, ?, ?, ?)')
      .run(now, actor, action, detail);
  }

  close(): void {
    this.db.close();
  }
}
