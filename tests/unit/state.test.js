import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrate, initialState, proposeDays, toggleFavorite } from '../../app/js/core/state.js';
import { historyOf } from '../../app/js/core/progression.js';

const v1 = () => JSON.parse(readFileSync(new URL('./v1-state.json', import.meta.url)));

test('la actualización conserva el historial y pide la bienvenida', () => {
  const s = migrate(v1());
  assert.equal(s.version, 2);
  assert.equal(s.settings.setupDone, false);
  assert.equal(s.settings.unit, 'lb');
  assert.equal(s.settings.injury, true);
  assert.deepEqual(s.settings.liftDays, [1, 3, 5]);
  assert.deepEqual(s.settings.dayTypes, ['free', 'free', 'long', 'free', 'free', 'free', 'free']);
  assert.deepEqual(s.bodyWeights, v1().bodyWeights);
  assert.deepEqual(s.foodLog, v1().foodLog);
  assert.deepEqual(s.increments, v1().increments);
  assert.equal(historyOf('barbell-romanian-deadlift', s.sessions)[0].sets[0].weightKg, 40);
  assert.deepEqual(s.sessions[0].items.map((i) => i.muscle), ['legs', 'back']);
  assert.equal(s.active.items[0].slug, 'bodyweight-knee-push-ups');
  assert.equal(s.active.items[0].hard, 'push-up');
  assert.deepEqual(s.equipment, { chest: 'dumbbell', shoulders: 'none', triceps: 'dumbbell', back: 'gym', biceps: 'gym', legs: 'gym', core: 'gym' });
});

test('un historial ya actualizado no cambia', () => {
  const s = initialState();
  assert.equal(migrate(s), s);
});

test('propone pesas en días libres o de tarde, nunca en turno largo ni seguidos', () => {
  const types = ['long', 'late', 'long', 'free', 'free', 'late', 'long'];
  assert.deepEqual(proposeDays(types), { liftDays: [1, 3, 5], walkDays: [4] });
  assert.deepEqual(proposeDays(Array(7).fill('long')), { liftDays: [], walkDays: [] });
  assert.deepEqual(proposeDays(Array(7).fill('free')).liftDays, [1, 3, 5]);
  assert.deepEqual(proposeDays(['free', 'free', 'long', 'long', 'late', 'long', 'long']).liftDays.length, 2); // domingo y lunes son seguidos
});

test('prefiere los días libres a los de tarde', () => {
  assert.deepEqual(proposeDays(['long', 'late', 'free', 'long', 'free', 'late', 'free']).liftDays, [2, 4, 6]);
});

test('marcar favoritos guarda el orden', () => {
  let s = toggleFavorite(initialState(), 'chest', 'push-up');
  s = toggleFavorite(s, 'chest', 'floor-press');
  assert.deepEqual(s.favorites.chest, ['push-up', 'floor-press']);
  assert.deepEqual(toggleFavorite(s, 'chest', 'push-up').favorites.chest, ['floor-press']);
});

test('un turno de mañana deja entrenar, pero se prefieren los días libres', () => {
  const week = (types) => proposeDays(types).liftDays;
  assert.deepEqual(week(['long', 'early', 'long', 'early', 'long', 'early', 'long']), [1, 3, 5]);
  assert.deepEqual(week(['long', 'early', 'free', 'long', 'long', 'long', 'long']), [2]);
});
