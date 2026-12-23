// Point d'entrée unique de la persistance pour le reste de l'app.
// Chaque méthode est une transaction : tout est écrit, ou rien.
import { Backup, Goals, Program, RecordedSession, Run, Settings } from '../domain/model';
import { Transaction } from './db/executor';
import * as activeRun from './repositories/activeRun';
import * as preferences from './repositories/preferences';
import * as programs from './repositories/programs';
import * as sessions from './repositories/sessions';

export const createStorage = (transaction: Transaction) => ({
  loadAll: () =>
    transaction(async (db) => ({
      programs: await programs.listPrograms(db),
      sessions: await sessions.listSessions(db),
      goals: await preferences.getGoals(db),
      settings: await preferences.getSettings(db),
    })),

  saveProgram: (p: Program) => transaction((db) => programs.saveProgram(db, p)),
  deleteProgram: (id: string) => transaction((db) => programs.deleteProgram(db, id)),
  deleteSession: (id: string) => transaction((db) => sessions.deleteSession(db, id)),
  saveGoals: (g: Goals) => transaction((db) => preferences.saveGoals(db, g)),
  saveSettings: (s: Settings) => transaction((db) => preferences.saveSettings(db, s)),

  beginRun: (r: Run, elapsedSec: number) => transaction((db) => activeRun.beginRun(db, r, elapsedSec)),
  saveRunProgress: (r: Run, elapsedSec: number) => transaction((db) => activeRun.saveRunProgress(db, r, elapsedSec)),
  loadRun: () => transaction(activeRun.loadRun),
  completeRun: (s: RecordedSession) => transaction((db) => activeRun.completeRun(db, s)),
  discardRun: (sessionId: string) => transaction((db) => activeRun.discardRun(db, sessionId)),

  exportBackup: (): Promise<Backup> =>
    transaction(async (db) => ({
      programs: await programs.listPrograms(db),
      sessions: await sessions.listRecordedSessions(db),
      goals: await preferences.getGoals(db),
      settings: await preferences.getSettings(db),
    })),
  // Objectifs et réglages absents de la sauvegarde : on garde les actuels
  restoreBackup: (b: Pick<Backup, 'programs' | 'sessions'> & Partial<Backup>) =>
    transaction(async (db) => {
      await programs.replacePrograms(db, b.programs);
      await sessions.replaceSessions(db, b.sessions);
      if (b.goals) await preferences.saveGoals(db, b.goals);
      if (b.settings) await preferences.saveSettings(db, b.settings);
    }),
});
