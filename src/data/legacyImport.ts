// Premier lancement avec SQLite : reprend les données que l'app stockait en JSON dans
// AsyncStorage, ou installe les valeurs par défaut. Les anciennes clés sont lues, jamais modifiées.
import { DEFAULT_GOALS, DEFAULT_PROGRAMS, DEFAULT_SETTINGS, RecordedSession, Run, uid } from '../domain';
import { SqlExecutor } from './db/executor';
import { beginRun } from './repositories/activeRun';
import { saveGoals, saveSettings } from './repositories/preferences';
import { replacePrograms } from './repositories/programs';
import { replaceSessions } from './repositories/sessions';

export const seedFrom = (getItem: (key: string) => Promise<string | null>) => async (db: SqlExecutor) => {
  const read = async <T>(key: string, fallback: T): Promise<T> => {
    const json = await getItem(key);
    return json ? JSON.parse(json) : fallback;
  };
  await replacePrograms(db, await read('allure.programs', DEFAULT_PROGRAMS));
  await replaceSessions(db, await read<RecordedSession[]>('allure.sessions', []));
  await saveGoals(db, await read('allure.goals', DEFAULT_GOALS));
  await saveSettings(db, await read('allure.settings', DEFAULT_SETTINGS));

  // Mise à jour de l'app pendant une course
  // Les tours n'existaient pas encore
  type OldRun = Omit<Run, 'sessionId' | 'laps' | 'lapStartSec' | 'lapStartDist'> & Partial<Run>;
  const run = await read<OldRun | null>('allure.activeRun', null);
  if (run) await beginRun(db, { laps: [], lapStartSec: 0, lapStartDist: 0, ...run, sessionId: uid() }, 0);
};
