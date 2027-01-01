import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../../app/js/core/state.js';
import { planSession, startSession, setCount, setEquipment, setItemEquipment, swapExercise, setSoft, logSet, undoSet, finishSession } from '../../app/js/core/session.js';

const set = { weightKg: 20, amount: 10 };
const muscles = (s) => s.active.items.map((i) => i.muscle);
const start = (s = initialState(), type = 'push') => startSession(s, '2027-01-04', type, 'full');

test('reparte los ejercicios que elegiste por músculo', () => {
  let s = setCount(setCount(setCount(initialState(), 'chest', 3), 'triceps', 2), 'shoulders', 1);
  assert.deepEqual(muscles(start(s)), ['chest', 'chest', 'chest', 'shoulders', 'triceps', 'triceps']);
  s = setCount(s, 'chest', 0);
  assert.deepEqual(muscles(start(s)), ['shoulders', 'triceps', 'triceps']);
});

test('la cantidad va de 0 a 5', () => {
  assert.equal(setCount(initialState(), 'chest', 9).counts.chest, 5);
  assert.equal(setCount(initialState(), 'chest', -1).counts.chest, 0);
});

test('el reparto inicial es el propuesto', () => {
  assert.deepEqual(muscles(start()), ['chest', 'chest', 'shoulders', 'shoulders', 'triceps']);
  assert.deepEqual(muscles(start(initialState(), 'pull')), ['back', 'back', 'back', 'biceps', 'biceps']);
  assert.equal(start(initialState(), 'legs').active.items.length, 4);
});

test('no repite ejercicios aunque falten opciones', () => {
  const s = setEquipment(setCount(initialState(), 'biceps', 5), 'biceps', 'band');
  const slugs = planSession(s, 'pull').filter((i) => i.muscle === 'biceps').map((i) => i.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.ok(slugs.length < 5);
});

test('usa los favoritos primero', () => {
  const s = { ...initialState(), favorites: { chest: ['cable-pec-fly'] } };
  assert.equal(start(s).active.items[0].slug, 'cable-pec-fly');
});

test('la sesión corta lleva uno por músculo, sin equipo, y no cambia lo guardado', () => {
  const s = startSession(initialState(), '2027-01-04', 'push', 'short');
  assert.deepEqual(s.active.items.map((i) => i.slug), ['push-up', 'pike-push-up', 'diamond-push-ups']);
  assert.equal(s.equipment.chest, 'gym');
});

test('cambiar de equipo conserva las series hechas con su ejercicio', () => {
  let s = logSet(logSet(start(), 0, set), 0, set);
  s = logSet(setItemEquipment(s, 0, 'none'), 0, { weightKg: null, amount: 12 });
  assert.deepEqual(s.active.items[0].sets.map((x) => x.slug), ['barbell-bench-press', 'barbell-bench-press', 'push-up']);
  assert.equal(s.equipment.chest, 'none');
  assert.equal(s.active.items[1].equipment, 'gym');
});

test('cambiar de equipo no repite un ejercicio que ya está en la sesión', () => {
  const s = setItemEquipment(setItemEquipment(start(), 0, 'none'), 1, 'none');
  assert.notEqual(s.active.items[0].slug, s.active.items[1].slug);
});

test('se puede cambiar un ejercicio y usar la versión suave', () => {
  let s = swapExercise(start(), 0, 'push-up');
  assert.equal(s.active.items[0].slug, 'push-up');
  s = setSoft(s, 0, true);
  assert.equal(s.active.items[0].slug, 'bodyweight-knee-push-ups');
  assert.equal(setSoft(s, 0, false).active.items[0].slug, 'push-up');
});

test('deshacer quita la última serie', () => {
  const s = logSet(start(), 0, set);
  assert.equal(undoSet(s, 0).active.items[0].sets.length, 0);
  assert.equal(s.active.items[0].sets.length, 1);
});

test('la sesión cuenta para el día en que empezó y no se reemplaza a medias', () => {
  let s = logSet(start(), 0, set);
  s = finishSession(startSession(s, '2027-01-05', 'pull', 'full'));
  assert.equal(s.active, null);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.sessions[0].date, '2027-01-04');
  assert.equal(s.sessions[0].type, 'push');
});

test('terminar sin series no guarda nada', () => {
  const s = finishSession(start());
  assert.equal(s.active, null);
  assert.deepEqual(s.sessions, []);
});
