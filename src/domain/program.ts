// Programmes : types, programmes par défaut, durée et distance des étapes
export type Kind = 'wu' | 'run' | 'stride' | 'rec' | 'walk' | 'cd' | 'ez';

export const KINDS: Record<Kind, { label: string }> = {
  wu: { label: 'Échauffement' },
  ez: { label: 'Course facile' },
  run: { label: 'Course' },
  stride: { label: 'Ligne droite' },
  rec: { label: 'Récupération' },
  walk: { label: 'Marche' },
  cd: { label: 'Retour au calme' },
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

const NEW_DUR: Record<Kind, number> = { wu: 900, ez: 1800, run: 480, stride: 20, rec: 120, walk: 120, cd: 600 };
/** Étape proposée quand on en ajoute une */
export const newStep = (kind: Kind): Step => ({ type: 'step', kind, dur: NEW_DUR[kind] });
/** Type proposé après l'étape précédente : échauffement, puis course et récupération en alternance */
export const nextKind = (prev?: Kind): Kind => (!prev ? 'wu' : prev === 'run' || prev === 'stride' ? 'rec' : 'run');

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

export const byId = (programs: Program[], id?: string) => programs.find((p) => p.id === id);
