import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newStep, nextKind, typedDist } from '../src/domain';

test('distance tapée : km sous 100 sans unité, mètres au-delà', () => {
  assert.deepEqual(['1', '1,5', '21', '400', '50 m', '1 km', '0,8 km', 'abc'].map(typedDist), [1000, 1500, 21000, 400, 50, 1000, 800, undefined]);
});

test('étape proposée : échauffement, course, récupération, course', () => {
  assert.deepEqual([nextKind(), nextKind('wu'), nextKind('run'), nextKind('rec')], ['wu', 'run', 'rec', 'run']);
  assert.equal(newStep('wu').dur, 900);
});
