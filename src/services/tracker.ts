// Course en cours : relie le moteur (domain/run) au GPS, à la voix et à la sauvegarde.
// Doit être importé par index.ts avant l'interface.
import { clearActiveRun, loadActiveRun, saveActiveRun } from '../data/activeRun';
import { getData } from '../data/store';
import { Program, Run, Session, addPoint, endRun, newRun, pauseRun, resumeRun, skipStep, stepInfo, tickRun } from '../domain';
import { onGps, startGps, stopGps } from './gps';
import { hush, say } from './voice';

export { requestPermissions } from './gps';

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
  saveActiveRun(run);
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
  if (!run) await restore();
  if (!run) return;
  for (const p of points) addPoint(run, p, say);
  tick();
});

/** Reprend une course interrompue par la fermeture de l'app */
export async function restore() {
  if (run) return run;
  run = await loadActiveRun();
  emit();
  return run;
}
export async function ensureGps() {
  if (run) try { await startGps(); } catch {}
}

export async function start(p: Program | null) {
  await startGps();
  run = newRun(p, Date.now(), say);
  changed();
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
export function skip() {
  if (!run) return;
  skipStep(run, Date.now(), say);
  changed();
}
export async function finish(save: boolean): Promise<Session | null> {
  const r = run;
  if (!r) return null;
  const now = Date.now();
  const session = endRun(r, now);
  r.pausedAt = now; // une position tardive ne doit plus rien changer, ni relancer la course
  await stopGps();
  hush();
  await clearActiveRun();
  run = null;
  emit();
  return save ? session : null;
}
