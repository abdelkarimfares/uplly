// Suivi GPS en arrière-plan + logique des étapes.
// La tâche est définie au chargement du module (importé dans index.ts) pour qu'iOS
// puisse livrer les positions même écran verrouillé.
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import * as TaskManager from 'expo-task-manager';
import { storage } from './data';
import { FlatStep, KINDS, Program, RecordedSession, Run, Session, flatten, fmtDur, fmtPace, haversine, paceRange, uid, verdict } from './domain/model';
import { getData, publishSession } from './store';

export const TASK = 'allure-location';

let run: Run | null = null;
let lastSave = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getRun = () => run;

export function activeSec(r: Run, now = Date.now()) {
  return (now - r.startedAt - r.pauseAcc - (r.pausedAt ? now - r.pausedAt : 0)) / 1000;
}

export function currentPace(r: Run) {
  const pts = r.recent;
  if (pts.length < 2) return undefined;
  const dt = (pts[pts.length - 1].t - pts[0].t) / 1000;
  const dd = pts.reduce((a, p, i) => (i ? a + p.d : a), 0);
  if (dt < 5 || dd < 10) return undefined;
  return dt / (dd / 1000);
}

function say(text: string) {
  if (!getData().settings.voice) return;
  try {
    Speech.speak(text, { language: 'fr-FR', rate: 1.0 });
  } catch {}
}

const durWords = (s: number) => (s >= 60 && s % 60 === 0 ? `${s / 60} minute${s > 60 ? 's' : ''}` : s >= 60 ? fmtDur(s).replace(':', ' minutes ') : `${s} secondes`);
const paceWords = (p: number) => `${Math.floor(p / 60)} ${String(Math.round(p % 60)).padStart(2, '0')}`;

function announce(s: FlatStep) {
  let t = s.label;
  if (s.rep && s.kind !== 'rec' && s.kind !== 'walk') t += ` ${s.rep} sur ${s.of}`;
  t += `. ${durWords(s.dur)}.`;
  if (s.paceMin && s.paceMax) t += ` Allure ${paceWords(s.paceMin)} à ${paceWords(s.paceMax)}.`;
  else if (s.note) t += ` ${s.note}.`;
  say(t);
}

function closeStep(r: Pick<Run, 'steps' | 'stepIdx' | 'results' | 'dist' | 'stepStartSec' | 'stepStartDist'>, sec: number) {
  const s = r.steps[r.stepIdx];
  if (!s) return;
  r.results.push({
    label: s.label, kind: s.kind, rep: s.rep, of: s.of, plannedDur: s.dur,
    time: Math.max(0, sec - r.stepStartSec), dist: Math.max(0, r.dist - r.stepStartDist),
    paceMin: s.paceMin, paceMax: s.paceMax,
  });
}

function advance(r: Run, sec: number, manual = false) {
  if (r.stepIdx >= r.steps.length) return;
  closeStep(r, sec);
  r.stepIdx++;
  r.stepStartSec = sec;
  r.stepStartDist = r.dist;
  r.said10 = false;
  r.lastAlertSec = sec;
  const n = r.steps[r.stepIdx];
  if (n) announce(n);
  else say(`Séance terminée. ${(r.dist / 1000).toFixed(2).replace('.', ' virgule ')} kilomètres en ${fmtDur(sec).replace(':', ' minutes ')}. Bravo !`);
  if (manual) emit();
}

// Appelé à chaque position et par l'écran toutes les 500 ms
export function tick(now = Date.now()) {
  const r = run;
  if (!r || r.pausedAt) return;
  const sec = activeSec(r, now);
  const s = r.steps[r.stepIdx];
  if (s) {
    const left = s.dur - (sec - r.stepStartSec);
    if (left <= 10 && left > 1 && !r.said10 && s.dur >= 30) {
      r.said10 = true;
      const n = r.steps[r.stepIdx + 1];
      say(n ? `10 secondes. Ensuite, ${n.label.toLowerCase()}.` : '10 secondes. Dernière ligne droite !');
    }
    if (left <= 0) advance(r, r.stepStartSec + s.dur);
    else if (getData().settings.paceAlerts && s.paceMin && s.paceMax && sec - r.lastAlertSec >= 60 && sec - r.stepStartSec >= 45) {
      r.lastAlertSec = sec;
      const p = currentPace(r);
      const v = verdict(p, s);
      if (p && v) say(`Allure ${paceWords(p)}. ${v === 'in' ? 'Dans la cible.' : v === 'fast' ? 'Trop rapide, relâche.' : 'Un peu lent.'}`);
    }
  }
  persist();
  emit();
}

function onLocations(locs: Location.LocationObject[]) {
  const r = run;
  if (!r) return;
  for (const l of locs) {
    const { latitude: lat, longitude: lon, accuracy } = l.coords;
    r.accuracy = accuracy ?? null;
    if (r.pausedAt) { r.last = null; continue; }
    if (accuracy != null && accuracy > 30) continue;
    const t = l.timestamp;
    if (r.last) {
      if (t <= r.last.t) continue;
      const d = haversine([r.last.lat, r.last.lon], [lat, lon]);
      const dt = (t - r.last.t) / 1000;
      if (d / dt > 9) continue; // saut GPS improbable (> 32 km/h)
      if (d < 1.5 && dt < 10) continue; // bruit à l'arrêt
      r.dist += d;
      r.recent.push({ t, d });
      while (r.recent.length > 2 && t - r.recent[0].t > 20000) r.recent.shift();
      const sec = activeSec(r, t);
      while (r.dist >= (r.kmSplits.length + 1) * 1000) {
        r.kmSplits.push(Math.round(sec - r.lastKmSec));
        r.lastKmSec = sec;
      }
    } else {
      r.recent = [{ t, d: 0 }];
    }
    r.last = { lat, lon, t };
    const lp = r.track[r.track.length - 1];
    if (!lp || haversine(lp, [lat, lon]) > 8) r.track.push([+lat.toFixed(6), +lon.toFixed(6)]);
  }
  tick();
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data) return;
  if (!run) await restore().catch((e) => console.warn('Course non restaurée', e));
  onLocations(data.locations);
});

function persist(force = false) {
  const now = Date.now();
  if (!run || (!force && now - lastSave < 15000)) return;
  lastSave = now;
  // Copie : l'écriture est asynchrone alors que la course continue d'avancer
  const snapshot = { ...run, results: [...run.results], kmSplits: [...run.kmSplits], track: [...run.track] };
  storage.saveRunProgress(snapshot, activeSec(run, now)).catch((e) => console.warn('Course non sauvegardée', e));
}

export async function restore() {
  if (run) return run;
  const saved = await storage.loadRun();
  run ??= saved; // une autre restauration a pu finir avant
  emit();
  return run;
}

export async function requestPermissions(): Promise<'always' | 'foreground' | 'denied'> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'denied';
  try {
    const bg = await Location.requestBackgroundPermissionsAsync();
    return bg.status === 'granted' ? 'always' : 'foreground';
  } catch {
    return 'foreground';
  }
}

async function startGps() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) return;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.ActivityType.Fitness,
    distanceInterval: 0,
    timeInterval: 1000,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: 'Allure', notificationBody: 'Course en cours' },
  });
}

export async function ensureGps() {
  if (run) try { await startGps(); } catch {}
}

export async function start(p: Program | null) {
  const steps = p ? flatten(p) : [];
  const r: Run = {
    sessionId: uid(), programId: p?.id, programName: p?.name ?? 'Course libre', steps,
    startedAt: Date.now(), pauseAcc: 0, pausedAt: null,
    stepIdx: 0, stepStartSec: 0, stepStartDist: 0, dist: 0, last: null, recent: [], track: [],
    results: [], kmSplits: [], lastKmSec: 0, said10: false, lastAlertSec: 0, accuracy: null,
  };
  await storage.beginRun(r, 0);
  run = r;
  try {
    await startGps();
  } catch (e) {
    run = null;
    await storage.discardRun(r.sessionId);
    throw e;
  }
  if (steps[0]) announce(steps[0]);
  else say('Course libre. C\'est parti !');
  persist(true);
  emit();
}

export function pause() {
  if (!run || run.pausedAt) return;
  run.pausedAt = Date.now();
  say('Pause.');
  persist(true); emit();
}
export function resume() {
  if (!run || !run.pausedAt) return;
  run.pauseAcc += Date.now() - run.pausedAt;
  run.pausedAt = null;
  run.last = null;
  say('Reprise.');
  persist(true); emit();
}
export function skip() {
  if (!run) return;
  advance(run, activeSec(run), true);
  persist(true);
}

// Écrit en base avant de toucher à la course : si l'écriture échoue, elle continue et on peut réessayer.
export async function finish(save: boolean): Promise<Session | null> {
  const r = run;
  if (!r) return null;
  let session: Session | null = null;
  if (save) {
    const sec = activeSec(r);
    const results = [...r.results];
    if (r.stepIdx < r.steps.length) closeStep({ ...r, results }, sec);
    // dernier km partiel
    const partial = r.dist - r.kmSplits.length * 1000;
    const recorded: RecordedSession = {
      id: r.sessionId, programId: r.programId, programName: r.programName, startedAt: r.startedAt,
      time: Math.round(sec), dist: Math.round(r.dist),
      steps: results,
      kmSplits: partial > 200 ? [...r.kmSplits, Math.round(((sec - r.lastKmSec) / partial) * 1000)] : [...r.kmSplits],
      track: [...r.track],
    };
    await storage.completeRun(recorded);
    const { track, ...rest } = recorded;
    session = rest;
  } else {
    await storage.discardRun(r.sessionId);
  }
  run = null;
  try { await Location.stopLocationUpdatesAsync(TASK); } catch {}
  Speech.stop().catch(() => {});
  if (session) publishSession(session);
  emit();
  return session;
}

export const stepInfo = (r: Run) => {
  const s = r.steps[r.stepIdx];
  const sec = activeSec(r);
  return {
    s, sec,
    left: s ? s.dur - (sec - r.stepStartSec) : 0,
    stepDist: r.dist - r.stepStartDist,
    color: s ? KINDS[s.kind].color : '#1B1816',
    target: s ? paceRange(s) : '',
    next: r.steps[r.stepIdx + 1],
    pace: currentPace(r),
    paceTxt: fmtPace(currentPace(r)),
  };
};
