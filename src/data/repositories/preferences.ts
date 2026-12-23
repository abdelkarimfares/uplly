import { DEFAULT_GOALS, DEFAULT_SETTINGS, Goals, Settings } from '../../domain/model';
import { SqlExecutor } from '../db/executor';
import { GoalsEntity, SettingsEntity } from '../entities';

export async function getGoals(db: SqlExecutor): Promise<Goals> {
  const e = await db.getFirstAsync<GoalsEntity>('SELECT * FROM goals', []);
  if (!e) return DEFAULT_GOALS;
  return { weeklyKm: e.weekly_km ?? undefined, weeklySessions: e.weekly_sessions ?? undefined, thresholdPace: e.threshold_pace_s ?? undefined };
}

export async function saveGoals(db: SqlExecutor, g: Goals) {
  await db.runAsync('INSERT OR REPLACE INTO goals (id, weekly_km, weekly_sessions, threshold_pace_s) VALUES (1, ?, ?, ?)', [
    g.weeklyKm ?? null, g.weeklySessions ?? null, g.thresholdPace ?? null,
  ]);
}

export async function getSettings(db: SqlExecutor): Promise<Settings> {
  const e = await db.getFirstAsync<SettingsEntity>('SELECT * FROM settings', []);
  return e ? { voice: e.voice === 1, paceAlerts: e.pace_alerts === 1 } : DEFAULT_SETTINGS;
}

export async function saveSettings(db: SqlExecutor, s: Settings) {
  await db.runAsync('INSERT OR REPLACE INTO settings (id, voice, pace_alerts) VALUES (1, ?, ?)', [s.voice ? 1 : 0, s.paceAlerts ? 1 : 0]);
}
