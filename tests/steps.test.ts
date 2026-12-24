import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_PROGRAMS, fromText, newStep, nextKind, shortPast, summary, typedDist } from '../src/domain';

test('distance tapée : km sous 100 sans unité, mètres au-delà', () => {
  assert.deepEqual(['1', '1,5', '21', '400', '50 m', '1 km', '0,8 km', 'abc'].map(typedDist), [1000, 1500, 21000, 400, 50, 1000, 800, undefined]);
});

test('étape proposée : échauffement, course, récupération, course', () => {
  assert.deepEqual([nextKind(), nextKind('wu'), nextKind('run'), nextKind('rec')], ['wu', 'run', 'rec', 'run']);
  assert.equal(newStep('wu').dur, 900);
});

test('résumé : l’essentiel de la séance, sans échauffement ni récupération', () => {
  const plain = (t: string) => t.replace(/\u00a0/g, ' ');
  assert.deepEqual(DEFAULT_PROGRAMS.map((p) => plain(summary(p))), ['10 × 1 min à 5:05–5:15/km', 'Course facile 40 min, 4 × 20 s', '3 × 8 min à 5:45–5:55/km', 'Course facile 30 min']);
  const of = (t: string) => plain(summary({ id: 'x', name: 'x', blocks: fromText(t).blocks }));
  assert.equal(of('Échauffement : 15 min'), 'Échauffement 15 min');
  assert.equal(of('Répéter 3 fois :\n • Course : 1,5 km\n • Ligne droite : 20 s\n • Marche : 1 min'), '3 × (1,5 km + 20 s)');
});

test('date courte de la dernière course', () => {
  const now = new Date(2026, 11, 24, 10).getTime();
  const at = (y: number, m: number, d: number) => shortPast(new Date(y, m, d, 18).getTime(), now);
  assert.deepEqual([at(2026, 11, 23), at(2026, 11, 11), at(2025, 11, 11)], ['Hier', '11 déc.', 'déc. 2025']);
});
