// Suivi GPS en arrière-plan + logique des étapes.
// La tâche est définie au chargement du module (importé dans index.ts) pour qu'iOS
// puisse livrer les positions même écran verrouillé.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import * as TaskManager from 'expo-task-manager';
import { FlatStep, KINDS, Program, Session, StepResult, flatten, fmtDist, fmtDur, fmtPace, haversine, paceRange, uid, verdict } from './model';
import { getData } from './store';

export const TASK = 'allure-location';
const SAVE_KEY = 'allure.activeRun';

export type Run = {
  programId?: string;
  programName: string;
  steps: FlatStep[];
  startedAt: number;
  pauseAcc: number;
  pausedAt: number | null;
  stepIdx: number; // = steps.length quand le programme est fini
  stepStartSec: number;
  stepStartDist: number;
  dist: number;
  last: { lat: number; lon: number; t: number } | null;
  recent: { t: number; d: number }[]; // pour l'allure instantanée
  track: [number, number][];
  results: StepResult[];
  kmSplits: number[];
  lastKmSec: number;
  said10: boolean;
  lastAlertSec: number;
  accuracy: number | null;
};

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
const distWords = (m: number) => (m < 1000 ? `${m} mètres` : `${fmtDist(m).replace(',', ' virgule ').replace(' km', '')} kilomètre${m >= 2000 ? 's' : ''}`);
const paceWords = (p: number) => `${Math.floor(p / 60)} ${String(Math.round(p % 60)).padStart(2, '0')}`;

function announce(s: FlatStep) {
  let t = s.label;
  if (s.rep && s.kind !== 'rec' && s.kind !== 'walk') t += ` ${s.rep} sur ${s.of}`;
  t += `. ${s.meters ? distWords(s.meters) : durWords(s.dur)}.`;
  if (s.paceMin && s.paceMax) t += ` Allure ${paceWords(s.paceMin)} à ${paceWords(s.paceMax)}.`;
  else if (s.note) t += ` ${s.note}.`;
  say(t);
}

function closeStep(r: Run, sec: number, dist = r.dist) {
  const s = r.steps[r.stepIdx];
  if (!s) return;
  r.results.push({
    label: s.label, kind: s.kind, rep: s.rep, of: s.of, plannedDur: s.dur,
    time: Math.max(0, sec - r.stepStartSec), dist: Math.max(0, dist - r.stepStartDist),
    paceMin: s.paceMin, paceMax: s.paceMax,
  });
}

function advance(r: Run, sec: number, manual = false, dist = r.dist) {
  if (r.stepIdx >= r.steps.length) return;
  closeStep(r, sec, dist);
  r.stepIdx++;
  r.stepStartSec = sec;
  r.stepStartDist = dist;
  r.said10 = false;
  r.lastAlertSec = sec;
  const n = r.steps[r.stepIdx];
  if (n) announce(n);
  else say(`Séance terminée. ${(r.dist / 1000).toFixed(2).replace('.', ' virgule ')} kilomètres en ${fmtDur(sec).replace(':', ' minutes ')}. Bravo !`);
  if (manual) emit();
}

// Termine les étapes franchies entre deux positions GPS, à l'instant et à la distance exacts
function cross(r: Run, a: { sec: number; dist: number }, b: { sec: number; dist: number }) {
  for (let s = r.steps[r.stepIdx]; s; s = r.steps[r.stepIdx]) {
    if (s.meters) {
      const dist = r.stepStartDist + s.meters;
      if (b.dist < dist) return;
      const k = b.dist > a.dist ? (dist - a.dist) / (b.dist - a.dist) : 1;
      advance(r, Math.max(r.stepStartSec, a.sec + (b.sec - a.sec) * k), false, dist);
    } else {
      const sec = r.stepStartSec + s.dur;
      if (b.sec < sec) return;
      const k = b.sec > a.sec ? Math.max(0, (sec - a.sec) / (b.sec - a.sec)) : 1;
      advance(r, sec, false, Math.max(r.stepStartDist, a.dist + (b.dist - a.dist) * k));
    }
  }
}

// Appelé à chaque position et par l'écran toutes les 500 ms
export function tick(now = Date.now()) {
  const r = run;
  if (!r || r.pausedAt) return;
  const sec = activeSec(r, now);
  const s = r.steps[r.stepIdx];
  if (s) {
    const left = s.dur - (sec - r.stepStartSec);
    const leftM = s.meters ? s.meters - (r.dist - r.stepStartDist) : 0;
    if (s.meters && leftM <= 50 && leftM > 10 && !r.said10 && s.meters >= 200) {
      r.said10 = true;
      const n = r.steps[r.stepIdx + 1];
      say(n ? `50 mètres. Ensuite, ${n.label.toLowerCase()}.` : '50 mètres. Dernière ligne droite !');
    }
    if (!s.meters && left <= 10 && left > 1 && !r.said10 && s.dur >= 30) {
      r.said10 = true;
      const n = r.steps[r.stepIdx + 1];
      say(n ? `10 secondes. Ensuite, ${n.label.toLowerCase()}.` : '10 secondes. Dernière ligne droite !');
    }
    if (!s.meters && left <= 0) advance(r, r.stepStartSec + s.dur);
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
      const from = { sec: activeSec(r, r.last.t), dist: r.dist };
      r.dist += d;
      r.recent.push({ t, d });
      while (r.recent.length > 2 && t - r.recent[0].t > 20000) r.recent.shift();
      const sec = activeSec(r, t);
      while (r.dist >= (r.kmSplits.length + 1) * 1000) {
        r.kmSplits.push(Math.round(sec - r.lastKmSec));
        r.lastKmSec = sec;
      }
      cross(r, from, { sec, dist: r.dist });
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
  if (!run) await restore();
  onLocations(data.locations);
});

function persist(force = false) {
  const now = Date.now();
  if (!run || (!force && now - lastSave < 15000)) return;
  lastSave = now;
  AsyncStorage.setItem(SAVE_KEY, JSON.stringify(run)).catch(() => {});
}

export async function restore() {
  if (run) return run;
  try {
    const s = await AsyncStorage.getItem(SAVE_KEY);
    if (s) run = JSON.parse(s);
  } catch {}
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
    foregroundService: { notificationTitle: 'Uplly', notificationBody: 'Course en cours' },
  });
}

export async function ensureGps() {
  if (run) try { await startGps(); } catch {}
}

export async function start(p: Program | null) {
  const steps = p ? flatten(p) : [];
  run = {
    programId: p?.id, programName: p?.name ?? 'Course libre', steps,
    startedAt: Date.now(), pauseAcc: 0, pausedAt: null,
    stepIdx: 0, stepStartSec: 0, stepStartDist: 0, dist: 0, last: null, recent: [], track: [],
    results: [], kmSplits: [], lastKmSec: 0, said10: false, lastAlertSec: 0, accuracy: null,
  };
  await startGps();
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

export async function finish(save: boolean): Promise<Session | null> {
  const r = run;
  if (!r) return null;
  if (r.pausedAt) { r.pauseAcc += Date.now() - r.pausedAt; r.pausedAt = null; }
  const sec = activeSec(r);
  if (r.stepIdx < r.steps.length) closeStep(r, sec);
  // dernier km partiel
  const partial = r.dist - r.kmSplits.length * 1000;
  try { await Location.stopLocationUpdatesAsync(TASK); } catch {}
  Speech.stop().catch(() => {});
  run = null;
  await AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
  emit();
  if (!save) return null;
  return {
    id: uid(), programId: r.programId, programName: r.programName, startedAt: r.startedAt,
    time: Math.round(sec), dist: Math.round(r.dist),
    steps: r.results.length ? r.results : [],
    kmSplits: partial > 200 ? [...r.kmSplits, Math.round(((sec - r.lastKmSec) / partial) * 1000)] : r.kmSplits,
    track: r.track,
  };
}

export const stepInfo = (r: Run) => {
  const s = r.steps[r.stepIdx];
  const sec = activeSec(r);
  return {
    s, sec,
    left: s ? s.dur - (sec - r.stepStartSec) : 0,
    leftM: s?.meters ? Math.max(0, s.meters - (r.dist - r.stepStartDist)) : undefined,
    stepDist: r.dist - r.stepStartDist,
    color: s ? KINDS[s.kind].color : '#1B1816',
    target: s ? paceRange(s) : '',
    next: r.steps[r.stepIdx + 1],
    pace: currentPace(r),
    paceTxt: fmtPace(currentPace(r)),
  };
};
