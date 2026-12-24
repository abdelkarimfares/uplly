// Séance <-> texte, par exemple :
// 1. Échauffement : 15 min, 7:00–7:30/km
// 2. Répéter 3 fois :
//    • Course : 8 min, 5:45–5:55/km
//    • Récupération : 2 min, trot      (ou en distance : 400 m, 1,5 km)
// 3. Retour au calme : 10 min, allure libre
import { fmtDist, fmtPace, parseDist, parsePace } from './format';
import { Block, KINDS, Kind, Program, Step, estimate } from './program';

export type LapError = { line: string; message: string };

export function durText(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return [h && `${h} h`, m && `${m} min`, x && `${x} s`].filter(Boolean).join(' ') || '0 s';
}

/** Remet l'allure la plus rapide en premier. Une allure seule vaut pour les deux bornes. */
export function norm(x: Step): Step {
  const a = x.paceMin ?? x.paceMax, b = x.paceMax ?? x.paceMin;
  if (!a || !b || (a === x.paceMin && b === x.paceMax && a <= b)) return x;
  return { ...x, paceMin: Math.min(a, b), paceMax: Math.max(a, b) };
}

export function targetText(step: Step) {
  const x = norm(step);
  const pace = x.paceMin && x.paceMax ? (x.paceMin === x.paceMax ? `${fmtPace(x.paceMin)}/km` : `${fmtPace(x.paceMin)}–${fmtPace(x.paceMax)}/km`) : '';
  const note = x.note ? x.note[0].toLowerCase() + x.note.slice(1) : '';
  return [pace, note].filter(Boolean).join(', ');
}
export const sizeText = (x: Step) => (x.meters ? fmtDist(x.meters) : durText(x.dur));
export const stepText = (x: Step) => [sizeText(x), targetText(x)].filter(Boolean).join(', ');

export const toText = (blocks: Block[]) =>
  blocks
    .map((b, i) =>
      b.type === 'step'
        ? `${i + 1}. ${KINDS[b.kind].label} : ${stepText(b)}`
        : [`${i + 1}. Répéter ${b.times} fois :`, ...b.steps.map((x) => `   • ${KINDS[x.kind].label} : ${stepText(x)}`)].join('\n'),
    )
    .join('\n');

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// L'ordre compte : « course facile » avant « course »
const WORDS: [RegExp, Kind][] = [
  [/^echauf/, 'wu'], [/^(course facile|footing|facile|endurance)/, 'ez'], [/^(lignes? droites?|acceleration|sprint)/, 'stride'],
  [/^(recup|repos|trot)/, 'rec'], [/^march/, 'walk'], [/^(retour au calme|calme)/, 'cd'], [/^(course|courir|rapide|bloc|seuil|effort)/, 'run'],
];

function readDur(t: string) {
  const c = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (c) return c[3] ? +c[1] * 3600 + +c[2] * 60 + +c[3] : +c[1] * 60 + +c[2];
  const m = t.match(/^(?:(\d+)\s*h(?:eures?)?)?\s*(?:(\d+)\s*(?:min(?:utes?)?|mn|m(?=\s*\d)|['’′]))?\s*(?:(\d+)\s*(?:s(?:ec(?:ondes?)?)?|["”″])?)?$/i);
  if (!m || !m.slice(1).some(Boolean)) return 0;
  if (m[1] && !m[2] && m[3] && !/\d\s*(s|["”″])/i.test(t)) return +m[1] * 3600 + +m[3] * 60; // 1 h 10
  if (!m[1] && !m[2] && !/\d\s*(s|["”″])/i.test(t)) return 0; // nombre sans unité
  return +(m[1] ?? 0) * 3600 + +(m[2] ?? 0) * 60 + +(m[3] ?? 0);
}

function readStep(t: string): Step | string {
  const m = t.match(/^([^:\d]+?)\s*:\s*(.+)$/);
  if (!m) return 'Écris « Course : 8 min, 5:45–5:55/km »';
  const kind = WORDS.find(([r]) => r.test(plain(m[1])))?.[1];
  if (!kind) return `Étape « ${m[1]} » inconnue. Choix : ${Object.values(KINDS).map((k) => k.label).join(', ')}`;
  const [d, ...rest] = m[2].split(/,(?!\d+\s*(?:k?m\b|kilom|m[eè]t))/).map((x) => x.trim());
  const meters = /[a-z]/i.test(d) ? parseDist(d) : undefined;
  if (meters !== undefined && meters < 20) return `« ${d} » veut dire ${meters} mètres, c’est trop court. Pour des minutes, écris « min »`;
  if (meters && meters > 100000) return 'Distance trop longue (100 km au plus)';
  const dur = meters ? 1 : readDur(d);
  if (!meters && dur < 5) return 'Durée ou distance manquante. Exemples : 8 min, 1 min 30 s, 400 m, 1,5 km';
  let paceMin: number | undefined, paceMax: number | undefined;
  const notes: string[] = [];
  for (const r of rest) {
    const p = r.match(/^(\d{1,2}[:'’]\d{2})(?:\s*(?:[–—-]|à)\s*(\d{1,2}[:'’]\d{2}))?\s*(?:min)?\s*(?:\/\s*km)?$/);
    if (p) {
      const a = parsePace(p[1].replace('’', "'")), b = p[2] ? parsePace(p[2].replace('’', "'")) : a;
      // Au-delà de 30:00/km ou de 59 secondes, l'allure ne pourrait pas être réécrite à l'identique
      if (!a || !b || Math.max(a, b) > 1800 || /[:'’][6-9]/.test(r)) return `« ${r} » n’est pas une allure. Exemple : 5:45–5:55/km`;
      paceMin = Math.min(a, b);
      paceMax = Math.max(a, b);
    } else if (/^\d+\s*($|[^\p{L}\s]|(min|km|m|s|h)\b)/iu.test(r)) return `« ${r} » n’est pas une allure. Exemple : 5:45–5:55/km`;
    else if (r) notes.push(r);
  }
  const note = notes.join(', ');
  return estimate({ type: 'step', kind, dur, meters, paceMin, paceMax, note: note ? note[0].toUpperCase() + note.slice(1) : undefined });
}

/** Lit le texte, même collé sur une seule ligne. Les lignes illisibles reviennent dans errors. */
export function fromText(text: string): { blocks: Block[]; errors: LapError[] } {
  // Numéros collés dans une ligne : on ne coupe qu'au numéro attendu (1, 2, 3…)
  const t = text.normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[^\S\n\t]/g, ' ');
  let next = /^\s*1[.)]\s/.test(t) ? 1 : 2;
  const cut = t.replace(/(^|\s)(\d+)[.)]\s+(?=\p{L})/gu, (all, _sp, n) => (+n === next ? (next++, `\n${n}. `) : all)).replace(/\s*[•●◦▪‣⁃]\s*/g, '\n\t');
  const blocks: Block[] = [], errors: LapError[] = [];
  let open: Extract<Block, { type: 'repeat' }> | null = null;
  let openLine = '';
  const close = () => {
    if (open && !open.steps.length && !errors.some((e) => e.line === openLine)) errors.push({ line: openLine, message: 'Ajoute au moins une étape à répéter, avec • devant' });
    open = null;
  };
  for (const raw of cut.split('\n')) {
    if (!raw.trim()) continue;
    const inner = /^(\t|\s{2,}|\s*[-–—*]\s)/.test(raw) && !/^\s*\d+[.)]\s/.test(raw);
    const line = raw.trim().replace(/^(\d+[.)]|[-–—*])\s+/, '');
    const r = plain(line).match(/^(?:repeter|repete|repetition)?\s*(\d+)\s*(?:fois|x|×)\s*:?$/);
    if (r) {
      close();
      if (+r[1] < 1 || +r[1] > 99) { errors.push({ line, message: 'Répète entre 1 et 99 fois' }); }
      open = { type: 'repeat', times: Math.min(99, Math.max(1, +r[1])), steps: [] };
      openLine = line;
      blocks.push(open);
      continue;
    }
    if (!inner) close();
    if (/^repe(t|$)/.test(plain(line))) { errors.push({ line, message: 'Écris le nombre en chiffres. Exemple : Répéter 3 fois :' }); continue; }
    const x = readStep(line);
    if (typeof x === 'string') { errors.push({ line, message: x }); if (open && inner) openLine = line; }
    else if (open) (open as { steps: Step[] }).steps.push(x);
    else blocks.push(x);
  }
  close();
  return { blocks, errors };
}

/** Programme prêt à enregistrer : textes nettoyés, allures dans l'ordre. Garde les autres champs. */
export function cleanProgram(p: Program): Program {
  const step = (x: Step) => norm(x.note === undefined ? x : { ...x, note: x.note.trim() || undefined });
  return {
    ...p, name: p.name.trim(), goal: p.goal?.trim() || undefined,
    after: (p.after ?? []).map((x) => x.trim()).filter(Boolean),
    blocks: p.blocks.map((b) => (b.type === 'step' ? step(b) : { ...b, steps: b.steps.map(step) })),
  };
}

/** Vrai si les deux programmes disent la même chose : rien à enregistrer */
export function sameProgram(a: Program, b: Program) {
  const key = (p: Program) => { const c = cleanProgram(p); return JSON.stringify([c.name, c.goal, c.after, toText(c.blocks)]); };
  return key(a) === key(b);
}

/** L'essentiel d'une séance en une phrase, sans échauffement ni récupération : « 3 × 8 min à 5:45–5:55/km » */
export function summary(p: Program) {
  const rest = (x: Step) => ['wu', 'cd', 'rec', 'walk'].includes(x.kind);
  const useful = p.blocks.filter((b) => (b.type === 'step' ? !rest(b) : b.steps.length));
  const blocks = useful.length ? useful : p.blocks;
  return blocks.map((b) => {
    const work = b.type === 'step' ? [b] : b.steps.some((x) => !rest(x)) ? b.steps.filter((x) => !rest(x)) : b.steps;
    const sizes = work.map(sizeText).join(' + ');
    const text = b.type === 'step' ? `${KINDS[b.kind].label} ${sizes}` : `${b.times} × ${work.length > 1 ? `(${sizes})` : sizes}`;
    const pace = blocks.length === 1 && work.length === 1 && work[0].paceMin ? targetText({ ...work[0], note: undefined }) : '';
    return (pace ? `${text} à ${pace}` : text).replace(/(\d) (?=min|s\b|h\b|k?m\b|×)|× /g, (m) => m.replace(' ', '\u00a0')); // un nombre reste avec son unité
  }).join(', ');
}
