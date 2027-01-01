import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../../app/js/core/state.js';
import { startSession, setEquipment, setSoft, logSet, undoSet, finishSession } from '../../app/js/core/session.js';

const item = (s, muscle) => s.active.items.find((i) => i.muscle === muscle);
const set = { weightKg: 20, amount: 10 };

test('empieza con los ejercicios del equipo elegido', () => {
  const s = startSession(setEquipment(initialState(), 'chest', 'dumbbell'), '2027-01-04', 'full');
  assert.deepEqual(s.active.items.map((i) => i.slug), ['barbell-squat', 'floor-press', 'barbell-bent-over-row', 'front-plank']);
});

test('la sesión corta va sin equipo y no cambia el equipo guardado', () => {
  const s = startSession(initialState(), '2027-01-04', 'short');
  assert.deepEqual(s.active.items.map((i) => i.slug), ['bodyweight-squat', 'push-up', 'backpack-row', 'front-plank']);
  assert.equal(s.equipment.legs, 'gym');
});

test('cambiar de equipo conserva las series hechas con su ejercicio', () => {
  let s = startSession(initialState(), '2027-01-04', 'full');
  s = logSet(logSet(s, 'chest', set), 'chest', set);
  s = logSet(setEquipment(s, 'chest', 'none'), 'chest', { weightKg: null, amount: 12 });
  assert.deepEqual(item(s, 'chest').sets.map((x) => x.slug), ['barbell-bench-press', 'barbell-bench-press', 'push-up']);
  assert.equal(s.equipment.chest, 'none');
});

test('la versión suave se activa y se quita', () => {
  let s = setEquipment(startSession(initialState(), '2027-01-04', 'full'), 'chest', 'none');
  s = setSoft(s, 'chest', true);
  assert.equal(item(s, 'chest').slug, 'bodyweight-knee-push-ups');
  assert.equal(item(setSoft(s, 'chest', false), 'chest').slug, 'push-up');
});

test('deshacer quita la última serie', () => {
  const s = logSet(startSession(initialState(), '2027-01-04', 'full'), 'legs', set);
  assert.equal(item(undoSet(s, 'legs'), 'legs').sets.length, 0);
  assert.equal(item(s, 'legs').sets.length, 1);
});

test('la sesión cuenta para el día en que empezó y no se reemplaza a medias', () => {
  let s = logSet(startSession(initialState(), '2027-01-04', 'full'), 'legs', set);
  s = startSession(s, '2027-01-05', 'full');
  s = finishSession(s);
  assert.equal(s.active, null);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.sessions[0].date, '2027-01-04');
});

test('terminar sin series no guarda nada', () => {
  const s = finishSession(startSession(initialState(), '2027-01-04', 'full'));
  assert.equal(s.active, null);
  assert.deepEqual(s.sessions, []);
});
