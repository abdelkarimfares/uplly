// Texte <-> valeurs : durées, allures, distances
import { Program, hasDist, totalDur } from './program';

export const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${String(Math.round(m) / 1000).replace('.', ',')} km`);
/** « 400 », « 400 m », « 1,5 km » -> mètres */
export function parseDist(t: string): number | undefined {
  const m = t.trim().match(/^(\d+(?:[.,]\d+)?)\s*(km|m|m[eè]tres?|kilom[eè]tres?)?$/i);
  return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (/^k/i.test(m[2] ?? '') ? 1000 : 1)) : undefined;
}
/** Distance tapée dans un champ : sans unité, des kilomètres sous 100 (« 1,5 »), des mètres au-delà (« 400 ») */
export const typedDist = (t: string) => {
  const m = parseDist(t);
  return m !== undefined && /^[\d\s.,]+$/.test(t) && parseFloat(t.replace(',', '.')) < 100 ? parseDist(`${t.trim()} km`) : m;
};

export function fmtDur(s: number) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}
export function fmtPace(s?: number | null) {
  if (!s || !isFinite(s) || s <= 0 || s > 1800) return '–:––';
  s = Math.round(s);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const fmtKm = (m: number) => (m / 1000).toFixed(2).replace('.', ',');
export function parsePace(t: string): number | undefined {
  const m = t.trim().match(/^(\d{1,2})[:.,'](\d{1,2})$/);
  if (!m) return undefined;
  return +m[1] * 60 + +m[2];
}
export function parseDur(t: string): number {
  const p = t.trim().split(':').map(Number);
  if (p.some(isNaN)) return 0;
  return p.length === 1 ? p[0] * 60 : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
}
export const paceRange = (s: { paceMin?: number; paceMax?: number; note?: string }) =>
  s.paceMin && s.paceMax ? `${fmtPace(s.paceMin)}–${fmtPace(s.paceMax)} /km` : s.paceMin ? `${fmtPace(s.paceMin)} /km` : s.note || 'Libre';

export const km1 = (m: number) => (m / 1000).toFixed(1).replace('.', ',');
export function hm(sec: number) {
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}
/** Durée d'un programme, « ≈ » si elle dépend de ton allure */
export const progDur = (p: Program) => (hasDist(p) ? '≈ ' : '') + hm(totalDur(p));
