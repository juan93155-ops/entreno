import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, localDate, toggleGoal, toggleWalk } from '../../app/js/core/state.js';
import { todayPlan, completedDays } from '../../app/js/core/schedule.js';
import { startSession, logSet, finishSession, discardSession } from '../../app/js/core/session.js';

const week = () => {
  const s = initialState();
  Object.assign(s.settings, { dayTypes: ['long', 'late', 'long', 'free', 'free', 'late', 'long'], liftDays: [1, 3, 5], walkDays: [4] });
  return s;
};
const done = (state, date, type = 'push', kind = 'full') => finishSession(logSet(startSession(state, date, type, kind), 0, { weightKg: 20, amount: 10 }));

test('la app nueva no supone ningún horario', () => {
  assert.ok(initialState().settings.dayTypes.every((t) => t === 'free'));
});

test('la semana sigue los días elegidos', () => {
  const plans = ['04', '05', '06', '07', '08', '09', '10'].map((d) => todayPlan(week(), `2027-01-${d}`));
  assert.deepEqual(plans.map((p) => p.kind), ['lift', 'rest', 'lift', 'walk', 'lift', 'rest', 'rest']);
  assert.deepEqual(plans.map((p) => p.long), [false, true, false, false, false, true, true]);
});

test('el primer día no sugiere nada; luego alterna push y pull', () => {
  let s = week();
  assert.equal(todayPlan(s, '2027-01-04').next, null);
  s = done(s, '2027-01-04', 'pull');
  assert.equal(todayPlan(s, '2027-01-20').next, 'push');
  s = done(s, '2027-01-20', 'push');
  assert.equal(todayPlan(s, '2027-01-22').next, 'pull');
});

test('pierna, sesiones cortas o descartadas no cambian la sugerencia', () => {
  let s = done(week(), '2027-01-04', 'push');
  s = done(s, '2027-01-05', 'legs');
  s = done(s, '2027-01-06', 'pull', 'short');
  s = discardSession(startSession(s, '2027-01-06', 'pull', 'full'));
  assert.equal(todayPlan(s, '2027-01-08').next, 'pull');
});

test('las sesiones A y B antiguas no cuentan para la sugerencia', () => {
  const s = week();
  s.sessions = [{ id: 'x', date: '2027-01-04', type: 'A', kind: 'full', items: [] }];
  assert.equal(todayPlan(s, '2027-01-06').next, null);
});

test('avisa si ayer u hoy hubo pesas', () => {
  const s = done(week(), '2027-01-31');
  assert.equal(todayPlan(s, '2027-02-01').liftedYesterday, true);
  assert.equal(todayPlan(s, '2027-02-02').liftedYesterday, false);
  assert.equal(todayPlan(s, '2027-01-31').doneToday, true);
});

test('recuerda el peso en días libres, una vez por semana y solo si ya hay medidas', () => {
  const s = week();
  assert.equal(todayPlan(s, '2027-01-06').weigh, false);
  s.profile.start = { date: '2027-01-04', kg: 80 };
  s.bodyWeights = [{ date: '2027-01-04', kg: 80 }];
  assert.equal(todayPlan(s, '2027-01-06').weigh, false);
  assert.equal(todayPlan(s, '2027-01-13').weigh, true);
  assert.equal(todayPlan(s, '2027-01-12').weigh, false);
});

test('muestra como máximo dos metas y la del restaurante en turno largo', () => {
  const texts = (d) => todayPlan(week(), d).goals.map((g) => g.text);
  assert.deepEqual(texts('2027-01-04'), ['Proteína en cada comida', 'Agua en vez de refresco']);
  assert.deepEqual(texts('2027-01-05'), ['En el restaurante: plato con proteína y verdura', 'Agua en vez de refresco']);
});

test('cuenta días distintos con pesas, sesión corta o caminata', () => {
  let s = done(done(week(), '2027-01-04'), '2027-01-04', 'push', 'short');
  s = toggleWalk(toggleWalk(toggleWalk(s, '2027-01-07'), '2027-01-08'), '2027-01-08');
  assert.equal(completedDays(s), 2);
});

test('marcar una meta se puede deshacer y no modifica el estado anterior', () => {
  const a = week();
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
