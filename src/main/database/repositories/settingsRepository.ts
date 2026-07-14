import Database from 'better-sqlite3';
import { getDb } from '../connection';
import { UserSettings, DEFAULT_SETTINGS } from '../../../shared/types';

export class SettingsRepository {
  private db: Database.Database;

  constructor() {
    this.db = getDb();
    this.ensureDefaults();
  }

  private ensureDefaults(): void {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      const existing = this.get(key);
      if (existing === undefined) {
        this.set(key, value);
      }
    }
  }

  get(key: string): string | undefined {
    const row = this.db.prepare('SELECT value FROM user_settings WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value;
  }

  getAll(): UserSettings {
    const all = this.db.prepare('SELECT key, value FROM user_settings').all() as { key: string; value: string }[];
    const settings: any = { ...DEFAULT_SETTINGS };
    for (const row of all) {
      const val = row.value;
      // Parse boolean and number values
      if (val === 'true') settings[row.key] = true;
      else if (val === 'false') settings[row.key] = false;
      else if (!isNaN(Number(val)) && val.trim() !== '') settings[row.key] = Number(val);
      else settings[row.key] = val;
    }
    return settings as UserSettings;
  }

  set(key: string, value: string | number | boolean): boolean {
    const strValue = String(value);
    this.db.prepare(
      'INSERT INTO user_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(key, strValue);
    return true;
  }

  getNumber(key: string, defaultValue: number): number {
    const val = this.get(key);
    if (val === undefined) return defaultValue;
    const num = Number(val);
    return isNaN(num) ? defaultValue : num;
  }

  getBoolean(key: string, defaultValue: boolean): boolean {
    const val = this.get(key);
    if (val === undefined) return defaultValue;
    return val === 'true';
  }
}
