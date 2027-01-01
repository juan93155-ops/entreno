import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TYPES, MUSCLE_IDS, EQUIPMENT_IDS, optionsFor, picksFor, modeOf, isBarbell, allSlugs, softOf, exercisesOf } from '../../app/js/core/catalog.js';

test('push, pull y pierna entrenan sus músculos', () => {
  assert.deepEqual(TYPES, { push: ['chest', 'shoulders', 'triceps', 'core'], pull: ['back', 'biceps', 'core'], legs: ['legs', 'core'] });
});

test('hay al menos un ejercicio para cada músculo y equipo', () => {
  for (const m of MUSCLE_IDS) for (const eq of EQUIPMENT_IDS) assert.ok(picksFor(m, eq).length >= 1, `${m}/${eq}`);
});

test('sin favoritos empieza por lo propio de cada equipo', () => {
  assert.equal(picksFor('chest', 'gym')[0], 'barbell-bench-press');
  assert.equal(picksFor('chest', 'dumbbell')[0], 'floor-press');
  assert.equal(picksFor('back', 'band')[0], 'band-row');
  assert.equal(picksFor('chest', 'none')[0], 'push-up');
  assert.equal(picksFor('biceps', 'none')[0], 'backpack-curls');
});

test('los favoritos van primero, en el orden en que se marcaron', () => {
  const favs = ['cable-pec-fly', 'push-up', 'dumbbell-bench-press'];
  assert.deepEqual(picksFor('chest', 'gym', favs).slice(0, 4), [...favs, 'barbell-bench-press']);
});

test('ignora los favoritos que no se pueden hacer con el equipo', () => {
  assert.deepEqual(picksFor('chest', 'band', ['cable-pec-fly', 'wide-push-up']), ['wide-push-up', 'push-up']);
});

test('no supone que hay banco en casa, salvo que sea favorito', () => {
  assert.ok(!picksFor('chest', 'dumbbell').includes('dumbbell-bench-press'));
  assert.equal(picksFor('chest', 'dumbbell', ['dumbbell-bench-press'])[0], 'dumbbell-bench-press');
  assert.ok(optionsFor('chest', 'dumbbell').includes('dumbbell-bench-press'));
});

test('distingue ejercicios con peso, por repeticiones y por tiempo', () => {
  const modes = { 'front-plank': 'time', 'band-row': 'reps', 'backpack-row': 'reps', 'pull-ups': 'reps', 'lat-pulldown': 'weight', 'floor-press': 'weight', 'arnold-press': 'weight' };
  for (const [slug, mode] of Object.entries(modes)) assert.equal(modeOf(slug), mode, slug);
  assert.equal(isBarbell('barbell-squat'), true);
  assert.equal(isBarbell('ez-bar-skullcrusher'), false);
  assert.equal(softOf('push-up'), 'bodyweight-knee-push-ups');
  assert.equal(softOf('barbell-squat'), null);
});

test('todos los ejercicios tienen nombre y pasos en español, sin repetirse', () => {
  const data = JSON.parse(readFileSync(new URL('../../app/data/exercises.json', import.meta.url)));
  assert.equal(new Set(MUSCLE_IDS.flatMap(exercisesOf)).size, MUSCLE_IDS.flatMap(exercisesOf).length);
  assert.deepEqual(Object.keys(data).sort(), allSlugs().sort());
  for (const slug of allSlugs()) assert.ok(data[slug].name && data[slug].instructions.length >= 3, slug);
});
