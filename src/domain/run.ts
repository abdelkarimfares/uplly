// Moteur d'une course en direct. Aucun accès au téléphone : on lui donne l'heure, les positions
// et une fonction `say` pour les annonces. Le GPS, la voix et la sauvegarde sont dans src/services.
import { fmtDist, fmtDur, fmtPace, paceRange } from './format';
import { haversine } from './geo';
import { FlatStep, Program, flatten, uid } from './program';
import { Lap, LatLon, RecordedSession, StepResult, bestLap, pace, verdict } from './session';

export type Say = (text: string) => void;
export type GpsPoint = { lat: number; lon: number; t: number; accuracy: number | null };

export type Run = {
  sessionId: string; // la séance existe en base dès le départ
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
  recent: { t: number; d: number }[]; // pour l'allure instantanée (non enregistré)
  track: LatLon[];
  results: StepResult[];
  kmSplits: number[];
  lastKmSec: number;
  laps: Lap[];
  lapStartSec: number;
  lapStartDist: number;
  said10: boolean;
  lastAlertSec: number;
  accuracy: number | null; // non enregistré
};

export function activeSec(r: Run, now: number) {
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

const durWords = (s: number) => (s >= 60 && s % 60 === 0 ? `${s / 60} minute${s > 60 ? 's' : ''}` : s >= 60 ? fmtDur(s).replace(':', ' minutes ') : `${s} secondes`);
const distWords = (m: number) => (m < 1000 ? `${m} mètres` : `${fmtDist(m).replace(',', ' virgule ').replace(' km', '')} kilomètre${m >= 2000 ? 's' : ''}`);
const paceWords = (p: number) => `${Math.floor(p / 60)} ${String(Math.round(p % 60)).padStart(2, '0')}`;

const announce = (s: FlatStep, say: Say) => say(stepWords(s));
function stepWords(s: FlatStep) {
  let t = s.label;
  if (s.rep && s.kind !== 'rec' && s.kind !== 'walk') t += ` ${s.rep} sur ${s.of}`;
  t += `. ${s.meters ? distWords(s.meters) : durWords(s.dur)}.`;
  if (s.paceMin && s.paceMax) t += ` Allure ${paceWords(s.paceMin)} à ${paceWords(s.paceMax)}.`;
  else if (s.note) t += ` ${s.note}.`;
  return t;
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

function advance(r: Run, sec: number, say: Say, dist = r.dist) {
  if (r.stepIdx >= r.steps.length) return;
  closeStep(r, sec, dist);
  r.stepIdx++;
  r.stepStartSec = sec;
  r.stepStartDist = dist;
  r.said10 = false;
  r.lastAlertSec = sec;
  const n = r.steps[r.stepIdx];
  if (n) announce(n, say);
  else say(`Séance terminée. ${(r.dist / 1000).toFixed(2).replace('.', ' virgule ')} kilomètres en ${fmtDur(sec).replace(':', ' minutes ')}. Bravo !`);
}

// Termine les étapes franchies entre deux positions GPS, à l'instant et à la distance exacts
function cross(r: Run, a: { sec: number; dist: number }, b: { sec: number; dist: number }, say: Say) {
  for (let s = r.steps[r.stepIdx]; s; s = r.steps[r.stepIdx]) {
    if (s.meters) {
      const dist = r.stepStartDist + s.meters;
      if (b.dist < dist) return;
      const k = b.dist > a.dist ? (dist - a.dist) / (b.dist - a.dist) : 1;
      advance(r, Math.max(r.stepStartSec, a.sec + (b.sec - a.sec) * k), say, dist);
    } else {
      const sec = r.stepStartSec + s.dur;
      if (b.sec < sec) return;
      const k = b.sec > a.sec ? Math.max(0, (sec - a.sec) / (b.sec - a.sec)) : 1;
      advance(r, sec, say, Math.max(r.stepStartDist, a.dist + (b.dist - a.dist) * k));
    }
  }
}

// Appelé à chaque position et par l'écran toutes les 500 ms
export function tickRun(r: Run, now: number, paceAlerts: boolean, say: Say) {
  if (r.pausedAt) return;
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
    if (!s.meters && left <= 0) advance(r, r.stepStartSec + s.dur, say);
    else if (paceAlerts && s.paceMin && s.paceMax && sec - r.lastAlertSec >= 60 && sec - r.stepStartSec >= 45) {
      r.lastAlertSec = sec;
      const p = currentPace(r);
      const v = verdict(p, s);
      if (p && v) say(`Allure ${paceWords(p)}. ${v === 'in' ? 'Dans la cible.' : v === 'fast' ? 'Trop rapide, relâche.' : 'Un peu lent.'}`);
    }
  }
}

/** Ajoute une position GPS : distance, kilomètres, tracé, étapes franchies */
export function addPoint(r: Run, { lat, lon, t, accuracy }: GpsPoint, say: Say) {
  r.accuracy = accuracy;
  if (r.pausedAt) { r.last = null; return; }
  if (accuracy != null && accuracy > 30) return;
  if (r.last) {
    if (t <= r.last.t) return;
    const d = haversine([r.last.lat, r.last.lon], [lat, lon]);
    const dt = (t - r.last.t) / 1000;
    if (d / dt > 9) return; // saut GPS improbable (> 32 km/h)
    if (d < 1.5 && dt < 10) return; // bruit à l'arrêt
    const from = { sec: activeSec(r, r.last.t), dist: r.dist };
    r.dist += d;
    r.recent.push({ t, d });
    while (r.recent.length > 2 && t - r.recent[0].t > 20000) r.recent.shift();
    const sec = activeSec(r, t);
    while (r.dist >= (r.kmSplits.length + 1) * 1000) {
      r.kmSplits.push(Math.round(sec - r.lastKmSec));
      r.lastKmSec = sec;
    }
    cross(r, from, { sec, dist: r.dist }, say);
  } else {
    r.recent = [{ t, d: 0 }];
  }
  r.last = { lat, lon, t };
  const lp = r.track[r.track.length - 1];
  if (!lp || haversine(lp, [lat, lon]) > 8) r.track.push([+lat.toFixed(6), +lon.toFixed(6)]);
}

export function newRun(p: Program | null, now: number, say: Say): Run {
  const steps = p ? flatten(p) : [];
  const r: Run = {
    sessionId: uid(), programId: p?.id, programName: p?.name ?? 'Course libre', steps,
    startedAt: now, pauseAcc: 0, pausedAt: null,
    stepIdx: 0, stepStartSec: 0, stepStartDist: 0, dist: 0, last: null, recent: [], track: [],
    results: [], kmSplits: [], lastKmSec: 0, laps: [], lapStartSec: 0, lapStartDist: 0, said10: false, lastAlertSec: 0, accuracy: null,
  };
  if (steps[0]) announce(steps[0], say);
  else say("Course libre. C'est parti !");
  return r;
}

export function pauseRun(r: Run, now: number, say: Say) {
  if (r.pausedAt) return;
  r.pausedAt = now;
  say('Pause.');
}
export function resumeRun(r: Run, now: number, say: Say) {
  if (!r.pausedAt) return;
  r.pauseAcc += now - r.pausedAt;
  r.pausedAt = null;
  r.last = null;
  say('Reprise.');
}
/** Coupe un tour : il commence maintenant */
export function addLap(r: Run, now: number, say: Say) {
  const sec = activeSec(r, now);
  const lap = { time: Math.max(0, sec - r.lapStartSec), dist: Math.max(0, r.dist - r.lapStartDist) };
  r.laps.push(lap);
  r.lapStartSec = sec;
  r.lapStartDist = r.dist;
  const p = pace(lap);
  say(`Tour ${r.laps.length}. ${durWords(Math.round(lap.time))}${p ? `. Allure ${paceWords(p)}` : ''}.`);
}

export const skipStep = (r: Run, now: number, say: Say) => advance(r, activeSec(r, now), say);

/** La séance à enregistrer. Ne change pas la course : si l'écriture échoue, elle continue. */
export function endRun(run: Run, now: number): RecordedSession {
  const r = { ...run, results: [...run.results] };
  const sec = activeSec(r, now);
  if (r.stepIdx < r.steps.length) closeStep(r, sec);
  const partial = r.dist - r.kmSplits.length * 1000; // dernier km partiel
  return {
    id: r.sessionId, programId: r.programId, programName: r.programName, startedAt: r.startedAt,
    time: Math.round(sec), dist: Math.round(r.dist),
    steps: r.results,
    kmSplits: partial > 200 ? [...r.kmSplits, Math.round(((sec - r.lastKmSec) / partial) * 1000)] : [...r.kmSplits],
    // Le dernier tour s'arrête à la fin de la course
    laps: r.laps.length ? [...r.laps, { time: Math.max(0, sec - r.lapStartSec), dist: Math.max(0, r.dist - r.lapStartDist) }] : [],
    track: [...r.track],
  };
}

/** Ce que l'écran de course affiche */
export const stepInfo = (r: Run, now: number) => {
  const s = r.steps[r.stepIdx];
  const sec = activeSec(r, now);
  return {
    s, sec,
    left: s ? s.dur - (sec - r.stepStartSec) : 0,
    leftM: s?.meters ? Math.max(0, s.meters - (r.dist - r.stepStartDist)) : undefined,
    stepDist: r.dist - r.stepStartDist,
    target: s ? paceRange(s) : '',
    next: r.steps[r.stepIdx + 1],
    pace: currentPace(r),
    paceTxt: fmtPace(currentPace(r)),
  };
};

/** Tours d'une course en cours : celui qui court, puis les précédents, du plus récent au plus ancien */
export function liveLaps(r: Run, now: number) {
  const sec = activeSec(r, now);
  const current = { n: r.laps.length + 1, time: sec - r.lapStartSec, dist: r.dist - r.lapStartDist };
  const best = bestLap(r.laps);
  return { current, done: r.laps.map((l, i) => ({ ...l, n: i + 1, best: i === best })).reverse() };
}

/** Avancement d'un programme : temps écoulé et temps restant estimé */
export function planProgress(r: Run, now: number) {
  const sec = activeSec(r, now);
  const s = r.steps[r.stepIdx];
  const left = s ? Math.max(0, s.dur - (sec - r.stepStartSec)) : 0;
  return { sec, left: left + r.steps.slice(r.stepIdx + 1).reduce((a, x) => a + x.dur, 0) };
}

/** Où placer l'allure du moment par rapport à la cible, de 0 (lent, à gauche) à 1 (rapide) */
export function paceGauge(p: number | undefined, s: { paceMin?: number; paceMax?: number }) {
  if (!s.paceMin || !s.paceMax) return null;
  const margin = Math.max(20, s.paceMax - s.paceMin);
  const slow = s.paceMax + margin, fast = s.paceMin - margin;
  const at = (x: number) => Math.min(1, Math.max(0, (slow - x) / (slow - fast)));
  return { from: at(s.paceMax), to: at(s.paceMin), me: p ? at(p) : undefined, verdict: verdict(p, s) };
}
