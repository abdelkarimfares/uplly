// Calculs de l'écran d'accueil (sans dépendance à l'interface)
import { Program, Session, fmtKm, hasDist, totalDur, weekStart } from '../src/model';

/** Séance prévue dans le calendrier. Pas encore enregistrée par src/store.ts. */
export type Planned = { id: string; programId: string; at: number };

export const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n); // reste juste aux changements d'heure
  return d.getTime();
};
export const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const sameDay = (a: number, b: number) => dayStart(a) === dayStart(b);

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
export const longDate = (t: number) => cap(new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
export const shortDay = (t: number) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
export const hour = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const dayMonth = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/** « aujourd'hui », « demain », sinon « samedi » ou « samedi 9 janvier » au-delà d'une semaine */
export function relDay(t: number, now: number) {
  if (sameDay(t, now)) return 'aujourd’hui';
  if (sameDay(t, addDays(now, 1))) return 'demain';
  if (sameDay(t, addDays(now, -1))) return 'hier';
  const near = t > now && dayStart(t) < addDays(dayStart(now), 7);
  return new Date(t).toLocaleDateString('fr-FR', near ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Séances à faire, à partir d'aujourd'hui. Une séance du jour déjà courue disparaît. */
export const upcoming = (planned: Planned[], sessions: Session[], now: number) =>
  planned
    .filter((p) => p.at >= dayStart(now) && !sessions.some((x) => x.programId === p.programId && sameDay(x.startedAt, p.at)))
    .sort((a, b) => a.at - b.at);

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

export const km1 = (m: number) => (m / 1000).toFixed(1).replace('.', ',');
export const km2 = fmtKm;
export function hm(sec: number) {
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}
/** Durée d'un programme, « ≈ » si elle dépend de ton allure */
export const progDur = (p: Program) => (hasDist(p) ? '≈ ' : '') + hm(totalDur(p));
export const byId = (programs: Program[], id?: string) => programs.find((p) => p.id === id);
