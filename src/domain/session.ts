// Séances terminées, objectifs et statistiques
import { addDays, weekStart } from './dates';
import { Kind, Program } from './program';

export type StepResult = {
  label: string;
  kind: Kind;
  rep?: number;
  of?: number;
  plannedDur: number;
  time: number; // s
  dist: number; // m
  paceMin?: number;
  paceMax?: number;
};

export type Session = {
  id: string;
  programId?: string;
  programName: string;
  startedAt: number;
  time: number; // s actifs
  dist: number; // m
  steps: StepResult[];
  kmSplits: number[]; // s par km
};

export type LatLon = [number, number];

/** Séance avec sa trace GPS : volumineuse, donc absente de l'historique en mémoire */
export type RecordedSession = Session & { track: LatLon[] };

export type Goals = {
  weeklyKm?: number;
  weeklySessions?: number;
  thresholdPace?: number; // s/km visé sur les blocs "Course"
};

export type Settings = { voice: boolean; paceAlerts: boolean };

export const DEFAULT_GOALS: Goals = { weeklyKm: 20, weeklySessions: 3, thresholdPace: 345 };
export const DEFAULT_SETTINGS: Settings = { voice: true, paceAlerts: true };

/** Contenu du fichier de sauvegarde exporté par l'utilisateur */
export type Backup = { programs: Program[]; sessions: RecordedSession[]; goals: Goals; settings: Settings };

/** Dernière séance faite avec ce programme (`sessions` : de la plus récente à la plus ancienne) */
export const lastRun = (sessions: Session[], programId: string) => sessions.find((x) => x.programId === programId);

export const stepPace = (r: { time: number; dist: number }) => (r.dist > 20 ? r.time / (r.dist / 1000) : undefined);

// 'in' dans la cible, 'fast' trop rapide, 'slow' trop lent
export function verdict(pace: number | undefined, s: { paceMin?: number; paceMax?: number }) {
  if (!pace || !s.paceMin || !s.paceMax) return null;
  if (pace < s.paceMin - 2) return 'fast';
  if (pace > s.paceMax + 2) return 'slow';
  return 'in';
}

const sum = (l: Session[], k: 'dist' | 'time') => l.reduce((a, x) => a + x[k], 0);
export type Week = { start: number; count: number; dist: number; time: number };

export function lastWeeks(sessions: Session[], now: number, n = 8): Week[] {
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(weekStart(now), (i - n + 1) * 7);
    const l = sessions.filter((x) => weekStart(x.startedAt) === start);
    return { start, count: l.length, dist: sum(l, 'dist'), time: sum(l, 'time') };
  });
}

/** Écart en mètres avec la semaine dernière arrêtée au même jour et à la même heure */
export function deltaSamePoint(sessions: Session[], now: number) {
  const from = weekStart(now);
  const between = (a: number, b: number) => sum(sessions.filter((x) => x.startedAt >= a && x.startedAt <= b), 'dist');
  return between(from, now) - between(addDays(from, -7), addDays(now, -7));
}

export const pace = (x: { time: number; dist: number }) => (x.dist > 50 ? x.time / (x.dist / 1000) : undefined);

/** Allure des blocs « Course » (long = seulement ceux de 5 min ou plus, comme dans Objectifs) */
export function workPace(x: Session, long = false) {
  const w = x.steps.filter((r) => r.kind === 'run' && (!long || (r.plannedDur >= 300 && r.dist > 300)));
  return pace({ time: sum(w as unknown as Session[], 'time'), dist: sum(w as unknown as Session[], 'dist') });
}

export function bestThreshold(sessions: Session[], now: number) {
  const l = sessions.filter((x) => x.startedAt > addDays(now, -42)).map((x) => workPace(x, true)).filter((p): p is number => !!p);
  return l.length ? Math.min(...l) : undefined;
}
