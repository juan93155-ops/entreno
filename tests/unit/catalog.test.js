import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SESSIONS, slugFor, modeOf, isBarbell, allSlugs } from '../../app/js/core/catalog.js';

const TABLE = {
  legs: ['barbell-squat', 'dumbbell-goblet-squat', 'band-squat', 'bodyweight-squat'],
  chest: ['barbell-bench-press', 'floor-press', 'push-up', 'push-up'],
  back: ['barbell-bent-over-row', 'dumbbell-neutral-grip-bent-over-row', 'band-row', 'backpack-row'],
  posterior: ['barbell-romanian-deadlift', 'dumbbell-stiff-leg-deadlift', 'band-romanian-deadlift', 'single-leg-glute-bridge'],
  shoulders: ['barbell-overhead-press', 'standing-dumbbell-overhead-press', 'band-overhead-press', 'pike-push-up'],
  pull: ['lat-pulldown', 'dumbbell-neutral-grip-bent-over-row', 'band-kneeling-pulldown', 'backpack-row'],
  core: ['front-plank', 'front-plank', 'front-plank', 'front-plank'],
};

test('cada músculo y equipo lleva al ejercicio del diseño', () => {
  for (const [muscle, slugs] of Object.entries(TABLE)) {
    ['gym', 'dumbbell', 'band', 'none'].forEach((eq, i) => assert.equal(slugFor(muscle, eq), slugs[i], `${muscle}/${eq}`));
  }
});

test('las sesiones A y B tienen sus músculos', () => {
  assert.deepEqual(SESSIONS, { A: ['legs', 'chest', 'back', 'core'], B: ['posterior', 'shoulders', 'pull', 'core'] });
});

test('la versión suave cambia el ejercicio solo donde existe', () => {
  assert.equal(slugFor('chest', 'none', true), 'bodyweight-knee-push-ups');
  assert.equal(slugFor('shoulders', 'none', true), 'bodyweight-knee-push-ups');
  assert.equal(slugFor('posterior', 'none', true), 'glute-bridge');
  assert.equal(slugFor('legs', 'gym', true), 'barbell-squat');
});

test('distingue ejercicios con peso, por repeticiones y por tiempo', () => {
  assert.equal(modeOf('front-plank'), 'time');
  assert.equal(modeOf('band-row'), 'reps');
  assert.equal(modeOf('backpack-row'), 'reps');
  assert.equal(modeOf('lat-pulldown'), 'weight');
  assert.equal(modeOf('floor-press'), 'weight');
  assert.equal(isBarbell('barbell-squat'), true);
  assert.equal(isBarbell('lat-pulldown'), false);
});

test('todos los ejercicios tienen nombre y pasos en español', () => {
  const data = JSON.parse(readFileSync(new URL('../../app/data/exercises.json', import.meta.url)));
  assert.equal(allSlugs().length, 24);
  for (const slug of allSlugs()) {
    assert.ok(data[slug]?.name, slug);
    assert.ok(data[slug].instructions.length >= 3, slug);
  }
  assert.equal(data['barbell-squat'].name, 'Sentadilla trasera con barra');
});
