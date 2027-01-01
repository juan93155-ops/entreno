import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, localDate, toggleGoal, toggleWalk } from '../../app/js/core/state.js';
import { todayPlan, completedDays } from '../../app/js/core/schedule.js';
import { startSession, logSet, finishSession, discardSession } from '../../app/js/core/session.js';

const done = (state, date, kind = 'full') => {
  const s = startSession(state, date, kind);
  return finishSession(logSet(s, s.active.items[0].muscle, { weightKg: 20, amount: 10 }));
};

test('la semana inicial no supone ningún turno largo', () => {
  assert.deepEqual(initialState().settings.longDays, []);
});

test('la semana sigue los días elegidos', () => {
  const s = initialState();
  s.settings.longDays = [2];
  const kinds = ['04', '05', '06', '07', '08', '09', '10'].map((d) => todayPlan(s, `2027-01-${d}`));
  assert.deepEqual(kinds.map((p) => p.kind), ['lift', 'rest', 'lift', 'walk', 'lift', 'rest', 'rest']);
  assert.deepEqual(kinds.map((p) => p.long), [false, true, false, false, false, false, false]);
});

test('la semana cambia al editar los días', () => {
  const s = initialState();
  s.settings.liftDays = [2];
  assert.equal(todayPlan(s, '2027-01-05').kind, 'lift');
  assert.equal(todayPlan(s, '2027-01-04').kind, 'rest');
});

test('alterna A y B según la última sesión terminada, aunque pasen días', () => {
  let s = initialState();
  assert.equal(todayPlan(s, '2027-01-04').next, 'A');
  s = done(s, '2027-01-04');
  assert.equal(todayPlan(s, '2027-01-20').next, 'B');
  s = done(s, '2027-01-20');
  assert.equal(todayPlan(s, '2027-01-22').next, 'A');
});

test('una sesión corta o descartada no cambia el turno', () => {
  const s = done(initialState(), '2027-01-04', 'short');
  assert.equal(todayPlan(s, '2027-01-06').next, 'A');
  assert.equal(todayPlan(discardSession(startSession(s, '2027-01-06', 'full')), '2027-01-06').next, 'A');
});

test('avisa si ayer u hoy hubo pesas', () => {
  const s = done(initialState(), '2027-01-31');
  assert.equal(todayPlan(s, '2027-02-01').liftedYesterday, true);
  assert.equal(todayPlan(s, '2027-02-02').liftedYesterday, false);
  assert.equal(todayPlan(s, '2027-01-31').doneToday, true);
});

test('muestra como máximo dos metas y la del restaurante en turno largo', () => {
  const s = initialState();
  s.settings.longDays = [2];
  const texts = (d) => todayPlan(s, d).goals.map((g) => g.text);
  assert.deepEqual(texts('2027-01-04'), ['Proteína en cada comida', 'Agua en vez de refresco']);
  assert.deepEqual(texts('2027-01-05'), ['En el restaurante: plato con proteína y verdura', 'Agua en vez de refresco']);
});

test('cuenta días distintos con pesas, sesión corta o caminata', () => {
  let s = done(done(initialState(), '2027-01-04'), '2027-01-04', 'short');
  s = toggleWalk(toggleWalk(toggleWalk(s, '2027-01-07'), '2027-01-08'), '2027-01-08');
  assert.equal(completedDays(s), 2);
});

test('marcar una meta se puede deshacer y no modifica el estado anterior', () => {
  const a = initialState();
  const b = toggleGoal(a, '2027-01-04', 'agua');
  assert.deepEqual(a.foodLog, {});
  assert.deepEqual(b.foodLog['2027-01-04'], ['agua']);
  assert.deepEqual(toggleGoal(b, '2027-01-04', 'agua').foodLog['2027-01-04'], []);
});

test('la fecha es la del lugar donde estás', () => {
  const before = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
  assert.equal(localDate(new Date(2027, 0, 4, 23, 30)), '2027-01-04');
  if (before === undefined) delete process.env.TZ; else process.env.TZ = before;
});
