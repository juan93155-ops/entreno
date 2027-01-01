import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, toggleGoal } from '../../app/js/core/state.js';
import { startSession, logSet, finishSession } from '../../app/js/core/session.js';
import { exportBackup, parseBackup, backupDue } from '../../app/js/core/backup.js';

const used = () => {
  let s = toggleGoal(initialState(), '2027-01-04', 'agua');
  s = finishSession(logSet(startSession(s, '2027-01-04', 'full'), 'legs', { weightKg: 20, amount: 10 }));
  s = logSet(startSession(s, '2027-01-06', 'full'), 'core', { weightKg: null, amount: 30 });
  return { ...s, bodyWeights: [{ date: '2027-01-04', kg: 80 }], increments: { 'lat-pulldown': 1 }, walks: ['2027-01-07'] };
};
const broken = (change) => { const b = JSON.parse(exportBackup(used())); change(b); return parseBackup(JSON.stringify(b)); };

test('el respaldo recupera todo igual', () => {
  const state = used();
  assert.deepEqual(parseBackup(exportBackup(state)), { ok: true, state });
});

test('rechaza archivos dañados o ajenos con un mensaje', () => {
  for (const text of ['', exportBackup(used()).slice(0, -20), '{}', 'null', '[]', '{"format":"entreno-videos"}']) {
    const r = parseBackup(text);
    assert.equal(r.ok, false);
    assert.match(r.error, /respaldo/);
  }
});

test('rechaza un respaldo de una versión más nueva', () => {
  assert.match(broken((b) => { b.version = 2; }).error, /versión/);
});

test('rechaza datos con forma incorrecta', () => {
  const changes = [
    (b) => { b.state.sessions = {}; },
    (b) => { b.state.sessions[0].items[0].sets[0].amount = '10'; },
    (b) => { b.state.sessions[0].items[0].sets[0].slug = 'inventado'; },
    (b) => { b.state.sessions[0].date = 'ayer'; },
    (b) => { b.state.sessions[0].items[0].muscle = 'cola'; },
    (b) => { b.state.active.items = null; },
    (b) => { b.state.settings.unit = 'st'; },
    (b) => { b.state.settings.liftDays = [9]; },
    (b) => { b.state.equipment.legs = 'nada'; },
    (b) => { b.state.goals = [{ id: 1 }]; },
    (b) => { b.state.foodLog = { '2027-01-04': 'agua' }; },
    (b) => { b.state.bodyWeights = [{ date: '2027-01-04', kg: -1 }]; },
    (b) => { b.state.increments = { 'lat-pulldown': 'x' }; },
    (b) => { b.state.walks = [3]; },
    (b) => { delete b.state.lastBackup; },
  ];
  changes.forEach((c, i) => assert.equal(broken(c).ok, false, `cambio ${i}`));
});

test('recuerda el respaldo después de 30 días', () => {
  const s = used();
  assert.equal(backupDue(initialState(), '2027-06-01'), false);
  assert.equal(backupDue(s, '2027-02-03'), false);
  assert.equal(backupDue(s, '2027-02-04'), true);
  assert.equal(backupDue({ ...s, lastBackup: '2027-02-04' }, '2027-02-05'), false);
});
