import Database from 'better-sqlite3';
import log from 'electron-log';

interface Migration {
  version: number;
  sql?: string;
  run?: (db: Database.Database) => void;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS tags (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT NOT NULL,
        color       TEXT NOT NULL DEFAULT '#3b82f6',
        parent_id   INTEGER REFERENCES tags(id) ON DELETE SET NULL,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );

      CREATE TABLE IF NOT EXISTS study_sessions (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        content     TEXT,
        start_time  TEXT NOT NULL,
        end_time    TEXT,
        duration_ms INTEGER,
        status      TEXT NOT NULL DEFAULT 'running',
        created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );

      CREATE TABLE IF NOT EXISTS session_tags (
        session_id  INTEGER REFERENCES study_sessions(id) ON DELETE CASCADE,
        tag_id      INTEGER REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (session_id, tag_id)
      );

      CREATE TABLE IF NOT EXISTS study_plans (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        type          TEXT NOT NULL DEFAULT 'quantitative',
        title         TEXT NOT NULL,
        description   TEXT,
        target_hours  REAL,
        target_date   TEXT,
        status        TEXT NOT NULL DEFAULT 'active',
        completed_at  TEXT,
        created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );

      CREATE TABLE IF NOT EXISTS plan_tags (
        plan_id     INTEGER REFERENCES study_plans(id) ON DELETE CASCADE,
        tag_id      INTEGER REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (plan_id, tag_id)
      );

      CREATE TABLE IF NOT EXISTS user_settings (
        key         TEXT PRIMARY KEY,
        value       TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    run: () => {
      // v2 was a UTC conversion that was applied and then rolled back.
      // No-op: v3 handles the actual fix.
    },
  },
  {
    version: 3,
    run: (db: Database.Database) => {
      // Convert all ISO 8601 UTC timestamps back to local time format.
      // UTC format ("2026-06-13T07:01:00.000Z") → local format ("2026-06-13 15:01:00")
      // Detection: UTC strings contain 'T' or end with 'Z'.
      const rows = db.prepare(
        "SELECT id, start_time, end_time FROM study_sessions WHERE start_time LIKE '%Z' OR (end_time IS NOT NULL AND end_time LIKE '%Z')"
      ).all() as { id: number; start_time: string; end_time: string | null }[];

      if (rows.length === 0) return;

      const update = db.prepare(
        'UPDATE study_sessions SET start_time = ?, end_time = ? WHERE id = ?'
      );

      function toLocal(isoStr: string): string {
        const d = new Date(isoStr);
        const y = d.getFullYear();
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const h = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        const s = String(d.getSeconds()).padStart(2, '0');
        return `${y}-${mo}-${day} ${h}:${mi}:${s}`;
      }

      const convert = db.transaction(() => {
        for (const row of rows) {
          update.run(
            toLocal(row.start_time),
            row.end_time ? toLocal(row.end_time) : null,
            row.id
          );
        }
      });

      convert();
    },
  },
];

export function runMigrations(db: Database.Database): void {
  // Create migrations tracking table
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    )
  `);

  const applied = new Set(
    db.prepare('SELECT version FROM _migrations').all()
      .map((r: any) => r.version)
  );

  for (const migration of MIGRATIONS) {
    if (!applied.has(migration.version)) {
      log.info(`Applying migration v${migration.version}`);
      try {
        if (migration.sql) {
          db.exec(migration.sql);
        }
        if (migration.run) {
          migration.run(db);
        }
        db.prepare('INSERT INTO _migrations (version) VALUES (?)').run(migration.version);
        log.info(`Migration v${migration.version} applied`);
      } catch (err) {
        log.error(`Migration v${migration.version} failed:`, err);
        // Don't crash the app on migration failure — continue so the app is still usable
      }
    }
  }
}
