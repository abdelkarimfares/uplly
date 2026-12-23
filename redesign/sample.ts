// Données d'exemple, uniquement pour les aperçus
import { DEFAULT_PROGRAMS, Session, flatten } from '../src/model';
import { Planned, addDays, byId, dayStart } from './lib';

const at = (now: number, days: number, h: number, m = 0) => new Date(addDays(dayStart(now), days)).setHours(h, m);

// [jours avant aujourd'hui, programme, allure des blocs s/km]
const PAST: [number, string, number][] = [
  [2, 'p-foulee', 0], [4, 'p-seuil', 349], [6, 'p-frac10', 309], [9, 'p-easy30', 0], [11, 'p-seuil', 353],
  [13, 'p-foulee', 0], [16, 'p-frac10', 312], [18, 'p-seuil', 356], [23, 'p-foulee', 0], [25, 'p-frac10', 314], [27, 'p-foulee', 0],
  [30, 'p-easy30', 0], [32, 'p-seuil', 360], [37, 'p-foulee', 0], [39, 'p-frac10', 318], [41, 'p-easy30', 0], [46, 'p-foulee', 0], [48, 'p-easy30', 0],
];
const PACE = { wu: 435, ez: 428, run: 350, stride: 270, rec: 480, walk: 660, cd: 450 };

function loop(dist: number, seed: number): [number, number][] {
  const raw = Array.from({ length: 85 }, (_, i) => {
    const a = (i / 84) * 2 * Math.PI * 0.985;
    const r = 1 + 0.28 * Math.sin(2 * a + seed) + 0.13 * Math.sin(5 * a + seed * 2) + 0.05 * Math.sin(11 * a + seed);
    return [Math.sin(a) * r * 0.62, Math.cos(a) * r * 1.5];
  });
  const len = raw.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - raw[i][0], p[1] - raw[i][1]), 0);
  const k = dist / len / 111320;
  return raw.map((p) => [p[0] * k, p[1] * k]);
}

export function sample(now: number) {
  const sessions: Session[] = PAST.map(([ago, id, blocks], i) => {
    const p = byId(DEFAULT_PROGRAMS, id)!;
    const steps = flatten(p).map(({ dur, type, note, ...x }) => ({
      ...x, plannedDur: dur, time: dur, dist: (dur / (x.kind === 'run' ? blocks : PACE[x.kind])) * 1000,
    }));
    const dist = steps.reduce((a, x) => a + x.dist, 0);
    return {
      id: `ex-${i}`, programId: id, programName: p.name, startedAt: at(now, -ago, ago % 3 ? 18 : 9, 12), steps, dist,
      time: steps.reduce((a, x) => a + x.time, 0), kmSplits: [], track: loop(dist, i * 1.7 + 0.6),
    };
  });
  const planned: Planned[] = [
    { id: 'pl-1', programId: 'p-seuil', at: at(now, 1, 18, 30) },
    { id: 'pl-2', programId: 'p-foulee', at: at(now, 3, 10) },
    { id: 'pl-3', programId: 'p-frac10', at: at(now, 5, 18, 30) },
  ];
  return { sessions, planned, programs: DEFAULT_PROGRAMS, goals: { weeklyKm: 20, weeklySessions: 3, thresholdPace: 345 } };
}
