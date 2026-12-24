// Course en cours : relie le moteur (domain/run) au GPS, à la voix et à la sauvegarde.
// Doit être importé par index.ts avant l'interface.
import { storage } from '../data';
import { getData, publishSession } from '../data/store';
import { Program, Run, Session, activeSec, addLap, addPoint, endRun, newRun, pauseRun, resumeRun, skipStep, stepInfo, tickRun } from '../domain';
import { onGps, startGps, stopGps } from './gps';
import { hush, say } from './voice';

export { requestPermissions, watchFix } from './gps';

let run: Run | null = null;
let lastSave = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getRun = () => run;
export const getStepInfo = () => (run ? stepInfo(run, Date.now()) : null);

function persist(force = false) {
  const now = Date.now();
  if (!run || (!force && now - lastSave < 15000)) return;
  lastSave = now;
  // Copie : l'écriture est asynchrone alors que la course continue d'avancer
  const snapshot = { ...run, results: [...run.results], kmSplits: [...run.kmSplits], laps: [...run.laps], track: [...run.track] };
  storage.saveRunProgress(snapshot, activeSec(run, now)).catch((e) => console.warn('Course non sauvegardée', e));
}
const changed = () => { persist(true); emit(); };

/** Appelé à chaque position, et par l'écran de course toutes les 500 ms */
export function tick(now = Date.now()) {
  if (!run || run.pausedAt) return;
  tickRun(run, now, getData().settings.paceAlerts, say);
  persist();
  emit();
}

onGps(async (points) => {
  if (!run) await restore().catch((e) => console.warn('Course non restaurée', e));
  if (!run) return;
  for (const p of points) addPoint(run, p, say);
  tick();
});

/** Reprend une course interrompue par la fermeture de l'app */
export async function restore() {
  if (run) return run;
  const saved = await storage.loadRun();
  run ??= saved; // une autre restauration a pu finir avant
  emit();
  return run;
}
export async function ensureGps() {
  if (run) try { await startGps(); } catch {}
}

/** Sans GPS (position refusée), la course compte le temps seulement */
export async function start(p: Program | null, gps = true) {
  if (gps) await startGps();
  const r = newRun(p, Date.now(), say);
  run = r;
  try {
    await storage.beginRun(r, 0);
  } catch (e) {
    run = null;
    await stopGps();
    hush();
    throw e;
  }
  emit();
}
export function pause() {
  if (!run || run.pausedAt) return;
  pauseRun(run, Date.now(), say);
  changed();
}
export function resume() {
  if (!run || !run.pausedAt) return;
  resumeRun(run, Date.now(), say);
  changed();
}
export function lap() {
  if (!run || run.pausedAt) return;
  addLap(run, Date.now(), say);
  changed();
}
export function skip() {
  if (!run) return;
  skipStep(run, Date.now(), say);
  changed();
}
/** La séance telle qu'elle serait enregistrée maintenant, sans arrêter la course */
export const preview = () => (run ? endRun(run, Date.now()) : null);

/** Écrit en base avant d'arrêter la course : si l'écriture échoue, elle continue et on peut réessayer. */
export async function finish(save: boolean): Promise<Session | null> {
  const r = run;
  if (!r) return null;
  let session: Session | null = null;
  if (save) {
    const recorded = endRun(r, Date.now());
    await storage.completeRun(recorded);
    const { track, ...rest } = recorded; // la trace reste en base
    session = rest;
  } else {
    await storage.discardRun(r.sessionId);
  }
  run = null;
  await stopGps();
  hush();
  if (session) publishSession(session);
  emit();
  return session;
}
