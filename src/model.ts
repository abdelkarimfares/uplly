// Types, programmes par défaut et utilitaires de format

export type Kind = 'wu' | 'run' | 'stride' | 'rec' | 'walk' | 'cd' | 'ez';

export const KINDS: Record<Kind, { label: string; color: string }> = {
  wu: { label: 'Échauffement', color: '#D98419' },
  ez: { label: 'Course facile', color: '#2F8A7E' },
  run: { label: 'Course', color: '#C4321F' },
  stride: { label: 'Ligne droite', color: '#D23A24' },
  rec: { label: 'Récupération', color: '#2B6CB0' },
  walk: { label: 'Marche', color: '#2B6CB0' },
  cd: { label: 'Retour au calme', color: '#5F6E79' },
};

export type Step = {
  type: 'step';
  kind: Kind;
  dur: number; // secondes (estimation si l'étape est en distance)
  meters?: number; // si présent, l'étape se termine à cette distance et non au temps
  paceMin?: number; // s/km (le plus rapide)
  paceMax?: number; // s/km (le plus lent)
  note?: string; // ex. "Trot", "Allure libre"
};
export type Repeat = { type: 'repeat'; times: number; steps: Step[] };
export type Block = Step | Repeat;

export type Program = {
  id: string;
  name: string;
  goal?: string;
  altId?: string; // programme de remplacement (fatigue / douleur)
  after?: string[]; // exercices hors montre
  blocks: Block[];
};

export type FlatStep = Step & { label: string; rep?: number; of?: number };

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
  track: [number, number][]; // lat, lon (allégé)
};

export type Goals = {
  weeklyKm?: number;
  weeklySessions?: number;
  thresholdPace?: number; // s/km visé sur les blocs "Course"
};

export type Settings = { voice: boolean; paceAlerts: boolean };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const st = (kind: Kind, dur: number, paceMin?: number, paceMax?: number, note?: string): Step => ({
  type: 'step', kind, dur, paceMin, paceMax, note,
});

export const DEFAULT_PROGRAMS: Program[] = [
  {
    id: 'p-frac10',
    name: 'Fractionné 10 × 1 min',
    blocks: [
      st('wu', 900, 420, 450),
      { type: 'repeat', times: 10, steps: [st('run', 60, 305, 315), st('rec', 60, undefined, undefined, 'Trot')] },
      st('cd', 600, undefined, undefined, 'Allure libre'),
    ],
  },
  {
    id: 'p-foulee',
    name: 'Foulée et gainage',
    goal: 'Améliorer la foulée et renforcer le tronc',
    blocks: [
      st('ez', 2400, 415, 450),
      { type: 'repeat', times: 4, steps: [st('stride', 20, undefined, undefined, 'Rapide et relâché'), st('walk', 60, undefined, undefined, 'Marche')] },
    ],
    after: [
      'Gammes 5 min : montées de genoux, talons-fesses, pas chassés (2 × 20 m chacun)',
      'Gainage 10 min : planche 3 × 30 s, gainage latéral 2 × 20 s par côté, pont fessier 2 × 12',
    ],
  },
  {
    id: 'p-seuil',
    name: 'Seuil 3 × 8 min',
    goal: 'Repousser le seuil pour tenir plus vite plus longtemps',
    altId: 'p-easy30',
    blocks: [
      st('wu', 900, 420, 450),
      { type: 'repeat', times: 3, steps: [st('run', 480, 345, 355), st('rec', 120, undefined, undefined, 'Trot')] },
      st('cd', 600, undefined, undefined, 'Allure libre'),
    ],
  },
  {
    id: 'p-easy30',
    name: '30 min faciles',
    goal: 'Séance de remplacement si fatigue ou douleur',
    blocks: [st('ez', 1800, undefined, undefined, 'En aisance')],
  },
];

// Allures habituelles (s/km), pour estimer la durée d'une étape en distance sans allure cible
const USUAL: Record<Kind, number> = { wu: 435, ez: 430, run: 345, stride: 270, rec: 480, walk: 660, cd: 450 };
export const usualPace = (x: Pick<Step, 'kind' | 'paceMin' | 'paceMax'>) => (x.paceMin ? (x.paceMin + (x.paceMax ?? x.paceMin)) / 2 : USUAL[x.kind]);
/** À appeler après chaque changement : remet à jour la durée estimée d'une étape en distance */
export const estimate = (x: Step): Step => (x.meters ? { ...x, dur: Math.max(1, Math.round((x.meters / 1000) * usualPace(x))) } : x);
export const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${String(Math.round(m) / 1000).replace('.', ',')} km`);
/** « 400 », « 400 m », « 1,5 km » -> mètres */
export function parseDist(t: string): number | undefined {
  const m = t.trim().match(/^(\d+(?:[.,]\d+)?)\s*(km|m|m[eè]tres?|kilom[eè]tres?)?$/i);
  return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (/^k/i.test(m[2] ?? '') ? 1000 : 1)) : undefined;
}

export function flatten(p: Program): FlatStep[] {
  const out: FlatStep[] = [];
  for (const b of p.blocks) {
    if (b.type === 'step') out.push({ ...b, label: KINDS[b.kind].label });
    else
      for (let r = 1; r <= b.times; r++)
        for (const s of b.steps) out.push({ ...s, label: KINDS[s.kind].label, rep: r, of: b.times });
  }
  return out;
}

export const hasDist = (p: Program) => flatten(p).some((s) => s.meters);
export const totalDur = (p: Program) => flatten(p).reduce((a, s) => a + s.dur, 0);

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

export const stepPace = (r: { time: number; dist: number }) => (r.dist > 20 ? r.time / (r.dist / 1000) : undefined);

// 'in' dans la cible, 'fast' trop rapide, 'slow' trop lent
export function verdict(pace: number | undefined, s: { paceMin?: number; paceMax?: number }) {
  if (!pace || !s.paceMin || !s.paceMax) return null;
  if (pace < s.paceMin - 2) return 'fast';
  if (pace > s.paceMax + 2) return 'slow';
  return 'in';
}

export function haversine(a: [number, number], b: [number, number]) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function weekStart(t: number) {
  const d = new Date(t);
  const day = (d.getDay() + 6) % 7; // lundi = 0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

export const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) +
  ' · ' + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
