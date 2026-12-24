/// <reference types="node" />
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { SqlExecutor, createTransactionQueue } from '../src/data/db/executor';
import { MIGRATIONS, initialize } from '../src/data/db/migrations';
import { seedFrom } from '../src/data/legacyImport';
import { createStorage } from '../src/data/storage';
import { DEFAULT_GOALS, DEFAULT_PROGRAMS, DEFAULT_SETTINGS, Program, RecordedSession, Run, addLap, addPoint, bestLap, lapsOf, endRun, estimate, flatten, newRun, st, tickRun } from '../src/domain';

// Même interface qu'expo-sqlite, sur le SQLite intégré à Node
function nodeExecutor(raw: DatabaseSync): SqlExecutor {
  return {
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, params) => {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getFirstAsync: async <T>(sql: string, params: any[]) => (raw.prepare(sql).get(...params) as T) ?? null,
    getAllAsync: async <T>(sql: string, params: any[]) => raw.prepare(sql).all(...params) as T[],
  };
}

async function setup(legacy: Record<string, unknown> = {}) {
  const raw = new DatabaseSync(':memory:');
  const db = nodeExecutor(raw);
  await initialize(db, seedFrom(async (k) => (k in legacy ? JSON.stringify(legacy[k]) : null)));
  const count = (table: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
  return { raw, db, count, storage: createStorage(createTransactionQueue(async () => db)) };
}

// Les champs absents (undefined) et manquants sont équivalents pour l'app
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const same = (a: unknown, b: unknown) => assert.deepEqual(plain(a), plain(b));

const session = (id: string, startedAt: number, points = 3): RecordedSession => ({
  id, programId: 'p-seuil', programName: 'Seuil 3 × 8 min', startedAt, time: 1800, dist: 5200,
  steps: [
    { label: 'Échauffement', kind: 'wu', plannedDur: 900, time: 900.25, dist: 2100.5, paceMin: 420, paceMax: 450 },
    { label: 'Course', kind: 'run', rep: 1, of: 3, plannedDur: 480, time: 480, dist: 1400, paceMin: 345, paceMax: 355 },
  ],
  kmSplits: [430, 425, 350],
  laps: [{ time: 600.5, dist: 1800 }, { time: 1199.5, dist: 3400 }],
  track: Array.from({ length: points }, (_, i) => [48.85 + i / 1e4, 2.35 + i / 1e4]),
});
const withoutTrack = ({ track, ...s }: RecordedSession) => s;

const run = (program: Program, patch: Partial<Run> = {}): Run => ({
  sessionId: 'run-1', programId: program.id, programName: program.name, steps: flatten(program), startedAt: 5000,
  pauseAcc: 0, pausedAt: null, stepIdx: 0, stepStartSec: 0, stepStartDist: 0, dist: 0, last: null, recent: [], track: [],
  results: [], kmSplits: [], lastKmSec: 0, laps: [], lapStartSec: 0, lapStartDist: 0, said10: false, lastAlertSec: 0, accuracy: null, ...patch,
});

test('première installation : valeurs par défaut', async () => {
  const { storage, raw } = await setup();
  same(await storage.loadAll(), { programs: DEFAULT_PROGRAMS, sessions: [], goals: DEFAULT_GOALS, settings: DEFAULT_SETTINGS });
  assert.equal((raw.prepare('PRAGMA user_version').get() as any).user_version, MIGRATIONS.length);
});

test('reprise des données AsyncStorage, course en cours comprise', async () => {
  const { sessionId, ...oldRun } = run(DEFAULT_PROGRAMS[0], { dist: 1200, stepIdx: 1, kmSplits: [400], track: [[1, 2]] });
  const programs = [{ ...DEFAULT_PROGRAMS[2], altId: 'supprimé' }];
  const { storage } = await setup({
    'allure.programs': programs,
    'allure.sessions': [session('b', 2000), session('a', 1000)],
    'allure.goals': { weeklyKm: 42 },
    'allure.settings': { voice: false, paceAlerts: true },
    'allure.activeRun': oldRun,
  });
  same(await storage.loadAll(), {
    programs: [{ ...programs[0], altId: undefined }],
    sessions: [session('b', 2000), session('a', 1000)].map(withoutTrack),
    goals: { weeklyKm: 42 },
    settings: { voice: false, paceAlerts: true },
  });
  const restored = (await storage.loadRun())!;
  same({ ...restored, sessionId: '' }, { ...oldRun, sessionId: '' });
});

test('reprise impossible : rien n’est créé, la tentative suivante repart de zéro', async () => {
  const db = nodeExecutor(new DatabaseSync(':memory:'));
  await assert.rejects(initialize(db, seedFrom(async () => '{invalide')));
  assert.equal((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sqlite_master', []))!.n, 0);
  await initialize(db, seedFrom(async () => null));
});

test('réouverture : la base existante n’est pas réinitialisée', async () => {
  const { storage, db } = await setup();
  await storage.deleteProgram('p-frac10');
  await initialize(db, () => assert.fail('seed relancé'));
  assert.equal((await storage.loadAll()).programs.length, 3);
});

test('programme : création, modification en place, suppression', async () => {
  const { storage, count } = await setup();
  const edited: Program = { ...DEFAULT_PROGRAMS[0], name: 'Modifié', blocks: [DEFAULT_PROGRAMS[0].blocks[1]], after: ['Gainage'] };
  const created: Program = { id: 'new', name: 'Nouveau', blocks: DEFAULT_PROGRAMS[3].blocks };
  await storage.saveProgram(edited);
  await storage.saveProgram(created);
  same((await storage.loadAll()).programs, [edited, ...DEFAULT_PROGRAMS.slice(1), created]);

  await storage.deleteProgram('p-easy30');
  const { programs } = await storage.loadAll();
  assert.equal(programs.find((p) => p.id === 'p-seuil')!.altId, undefined);
  for (const p of programs) await storage.deleteProgram(p.id);
  for (const t of ['program_blocks', 'program_steps', 'program_exercises']) assert.equal(count(t), 0, t);
});

test('course : progression, reprise, enregistrement', async () => {
  const { storage, count } = await setup();
  const done = session('run-1', 5000, 1500); // plus grand qu'un lot d'insertion
  const r = run(DEFAULT_PROGRAMS[2]);
  await storage.beginRun(r, 0);
  const progress: Run = {
    ...r, dist: 2100.5, stepIdx: 1, stepStartSec: 900.25, stepStartDist: 2100.5, pauseAcc: 1234, pausedAt: 9999, said10: true,
    lastKmSec: 855, lastAlertSec: 860, last: { lat: 48.9, lon: 2.4, t: 8000.5 },
    results: done.steps.slice(0, 1), kmSplits: done.kmSplits.slice(0, 2), track: done.track.slice(0, 700),
    laps: done.laps.slice(0, 1), lapStartSec: 600.5, lapStartDist: 1800,
  };
  await storage.saveRunProgress(progress, 900);
  await storage.saveRunProgress(progress, 901); // idempotent
  same(await storage.loadRun(), progress);
  same((await storage.loadAll()).sessions, []); // pas encore dans l'historique

  await storage.completeRun(done);
  assert.equal(await storage.loadRun(), null);
  assert.equal(count('active_run_steps'), 0);
  await storage.saveRunProgress({ ...progress, dist: 1, track: [...done.track, [0, 0]] }, 1); // sauvegarde en retard
  same((await storage.exportBackup()).sessions, [done]);
});

test('course supprimée et séance supprimée : aucune ligne orpheline', async () => {
  const { storage, count } = await setup({ 'allure.sessions': [session('a', 1)] });
  await storage.beginRun(run(DEFAULT_PROGRAMS[0], { track: [[1, 2]] }), 0);
  await assert.rejects(storage.beginRun(run(DEFAULT_PROGRAMS[0], { sessionId: 'run-2' }), 0)); // une seule course à la fois
  await storage.discardRun('run-1');
  await storage.deleteSession('a');
  for (const t of ['sessions', 'session_steps', 'session_km_splits', 'session_laps', 'session_track_points', 'active_run', 'active_run_steps']) assert.equal(count(t), 0, t);
});

test('supprimer un programme conserve le lien de ses séances', async () => {
  const { storage } = await setup({ 'allure.sessions': [session('a', 1)] });
  await storage.deleteProgram('p-seuil');
  assert.equal((await storage.loadAll()).sessions[0].programId, 'p-seuil');
});

test('sauvegarde : export puis restauration ; un fichier invalide ne change rien', async () => {
  const source = await setup({ 'allure.sessions': [session('b', 2), session('a', 1)], 'allure.goals': {} });
  await source.storage.saveSettings({ voice: false, paceAlerts: false });
  const backup = plain(await source.storage.exportBackup());

  const target = await setup({ 'allure.sessions': [session('old', 3)] });
  await target.storage.restoreBackup(backup);
  same(await target.storage.exportBackup(), backup);

  await assert.rejects(target.storage.restoreBackup({ programs: [], sessions: [{ ...session('x', 1), programName: null as any }] }));
  same(await target.storage.exportBackup(), backup);
});

test('appels simultanés : les transactions passent une par une', async () => {
  const { storage } = await setup();
  await Promise.all([
    ...Array.from({ length: 10 }, (_, i) => storage.saveProgram({ ...DEFAULT_PROGRAMS[3], id: `x${i}` })),
    storage.saveGoals({ weeklyKm: 10 }),
    storage.loadAll(),
  ]);
  const { programs, goals } = await storage.loadAll();
  assert.equal(programs.length, 14);
  same(goals, { weeklyKm: 10 });
});

const track400: Program = {
  id: 'p-400', name: '10 × 400 m',
  blocks: [
    estimate({ ...st('wu', 1), meters: 1500 }),
    { type: 'repeat', times: 10, steps: [estimate({ ...st('run', 1, 290, 300), meters: 400 }), st('rec', 120, undefined, undefined, 'Trot')] },
  ],
  after: ['Étirements'],
};

test('étapes en distance : programme, sauvegarde, reprise AsyncStorage et course en cours', async () => {
  const { sessionId, ...oldRun } = run(track400);
  const { storage } = await setup({ 'allure.programs': [track400], 'allure.activeRun': oldRun });
  same((await storage.loadAll()).programs, [track400]);
  same((await storage.loadRun())!.steps, flatten(track400));
  const target = await setup();
  await target.storage.restoreBackup(plain(await storage.exportBackup()));
  same((await target.storage.loadAll()).programs, [track400]);
  await target.storage.saveProgram({ ...track400, name: 'Modifié' });
  same((await target.storage.loadAll()).programs, [{ ...track400, name: 'Modifié' }]);
});

test('base créée par la version 1 : mise à niveau sans perte', async () => {
  const raw = new DatabaseSync(':memory:');
  const db = nodeExecutor(raw);
  raw.exec(MIGRATIONS[0]);
  raw.exec(`PRAGMA user_version = 1;
    INSERT INTO programs (id, position, name) VALUES ('v1', 0, 'Ancien');
    INSERT INTO program_blocks (id, program_id, position, type) VALUES (1, 'v1', 0, 'step');
    INSERT INTO program_steps (block_id, position, kind, duration_s) VALUES (1, 0, 'run', 480);
    INSERT INTO sessions VALUES ('s1', 'v1', 'Ancien', 1000, 480, 1400);`);
  await initialize(db, () => assert.fail('données initiales réinstallées'));
  const storage = createStorage(createTransactionQueue(async () => db));
  const before = await storage.loadAll();
  same(before.programs, [{ id: 'v1', name: 'Ancien', blocks: [st('run', 480)] }]);
  assert.equal(before.sessions.length, 1);
  await storage.saveProgram(track400);
  same((await storage.loadAll()).programs[1], track400);
});

test('course complète avec le moteur : la séance finale est celle de la base', async () => {
  const { storage } = await setup();
  const mute = () => {};
  const r = newRun(track400, 0, mute);
  await storage.beginRun(r, 0);
  // 3 m/s vers le nord, une position par seconde
  for (let i = 0; i <= 700; i++) {
    addPoint(r, { lat: 33.6 + (i * 3) / 111195, lon: -7.6, t: i * 1000, accuracy: 5 }, mute);
    tickRun(r, i * 1000, false, mute);
    if (i % 100 === 0) await storage.saveRunProgress(r, i);
  }
  assert.ok(r.stepIdx >= 2, 'les étapes en distance avancent');
  same((await storage.loadRun())!.steps[1].meters, 400);
  const before = plain(r);
  const recorded = endRun(r, 700_000);
  same(r, before); // une écriture ratée laisse la course intacte
  await storage.completeRun(recorded);
  assert.equal(recorded.id, r.sessionId);
  same((await storage.exportBackup()).sessions, [recorded]);
  assert.equal(await storage.loadRun(), null);
});

test('sauvegarde et données d’avant les tours : elles s’ouvrent, sans tours', async () => {
  const { laps, ...old } = session('a', 1);
  const { lapStartSec, lapStartDist, laps: l, sessionId, ...oldRun } = run(DEFAULT_PROGRAMS[0]);
  const { storage } = await setup({ 'allure.sessions': [old], 'allure.activeRun': oldRun });
  assert.deepEqual((await storage.loadAll()).sessions[0].laps, []);
  assert.deepEqual((await storage.loadRun())!.laps, []);
  await storage.restoreBackup({ programs: [], sessions: [old as RecordedSession] });
  assert.deepEqual((await storage.exportBackup()).sessions[0].laps, []);
});

test('course libre : tours coupés à la main, reprise et enregistrement', async () => {
  const { storage } = await setup();
  const said: string[] = [];
  const r = newRun(null, 0, (t) => said.push(t));
  await storage.beginRun(r, 0);
  for (let i = 0; i <= 600; i++) {
    addPoint(r, { lat: 33.6 + (i * 3) / 111195, lon: -7.6, t: i * 1000, accuracy: 5 }, () => {});
    if (i === 200 || i === 350) addLap(r, i * 1000, (t) => said.push(t));
  }
  await storage.saveRunProgress(r, 600);
  const back = (await storage.loadRun())!;
  same([back.laps, back.lapStartSec, back.lapStartDist], [r.laps, r.lapStartSec, r.lapStartDist]);
  assert.match(said[said.length - 1], /^Tour 2\. 2 minutes 30\./);

  const recorded = endRun(r, 600_000);
  assert.equal(recorded.laps.length, 3, 'le dernier tour s’arrête à la fin');
  assert.ok(Math.abs(recorded.laps.reduce((a, l) => a + l.dist, 0) - recorded.dist) < 1);
  await storage.completeRun(recorded);
  same((await storage.loadAll()).sessions[0].laps, recorded.laps);
  assert.equal(lapsOf(recorded).auto, false);
});

test('tours : un par kilomètre sans tour à la main, et le meilleur', () => {
  same(lapsOf({ laps: [], kmSplits: [300, 320], dist: 1500 }), { auto: true, laps: [{ time: 300, dist: 1000 }, { time: 160, dist: 500 }] });
  assert.equal(bestLap([{ time: 300, dist: 1000 }, { time: 140, dist: 500 }, { time: 10, dist: 50 }]), 1);
  assert.equal(bestLap([{ time: 300, dist: 1000 }]), -1);
});
