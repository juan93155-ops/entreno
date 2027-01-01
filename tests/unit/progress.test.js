import test from 'node:test';
import assert from 'node:assert/strict';
import { recordBodyWeight, exerciseSeries } from '../../app/js/core/progress.js';
import { initialState } from '../../app/js/core/state.js';

test('guarda un peso corporal por semana, de lunes a domingo', () => {
  let s = recordBodyWeight(initialState(), '2027-01-04', 80);
  s = recordBodyWeight(s, '2027-01-10', 79);
  s = recordBodyWeight(s, '2027-01-11', 78);
  assert.deepEqual(s.bodyWeights, [{ date: '2027-01-10', kg: 79 }, { date: '2027-01-11', kg: 78 }]);
});

test('resume cada sesión con su mejor serie', () => {
  const s = (date, slug, sets, kind = 'full') => ({ date, kind, items: [{ sets: sets.map(([weightKg, amount]) => ({ slug, weightKg, amount })) }] });
  const sessions = [s('2027-01-04', 'lat-pulldown', [[30, 12], [35, 8]]), s('2027-01-06', 'band-row', [[null, 12], [null, 15]]), s('2027-01-07', 'band-row', [[null, 20]], 'short')];
  assert.deepEqual(exerciseSeries('lat-pulldown', sessions), [{ date: '2027-01-04', value: 35 }]);
  assert.deepEqual(exerciseSeries('band-row', sessions), [{ date: '2027-01-06', value: 15 }]);
});
