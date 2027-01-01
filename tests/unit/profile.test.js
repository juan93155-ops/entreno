import test from 'node:test';
import assert from 'node:assert/strict';
import { bmi, minGoalKg, weeksTo, goalError, weightSummary, musicUrl } from '../../app/js/core/profile.js';

test('calcula el IMC', () => {
  assert.equal(bmi(80, 175), 26.1);
  assert.equal(bmi(70, 200), 17.5);
});

test('no acepta una meta por debajo de un peso sano', () => {
  assert.equal(minGoalKg(175), 57);
  assert.equal(goalError(56, 175), 'low');
  assert.equal(goalError(57, 175), null);
  assert.equal(goalError(20, 175), 'low');
  assert.equal(goalError(400, 175), 'range');
});

test('estima las semanas a medio kilo o un kilo por semana', () => {
  assert.deepEqual(weeksTo(80, 74), { min: 6, max: 12 });
  assert.deepEqual(weeksTo(80, 79.2), { min: 1, max: 2 });
  assert.equal(weeksTo(70, 75), null);
});

test('resume inicio, ahora y lo que falta', () => {
  const state = { profile: { heightCm: 175, goalKg: 75, start: { date: '2027-01-04', kg: 80 } }, bodyWeights: [{ date: '2027-01-04', kg: 80 }, { date: '2027-01-11', kg: 78 }] };
  assert.deepEqual(weightSummary(state), { start: 80, now: 78, goal: 75, left: 3, reached: false, bmi: 25.5 });
  state.bodyWeights.push({ date: '2027-02-11', kg: 74.5 });
  assert.equal(weightSummary(state).reached, true);
  state.profile.goalKg = 85; // meta de subir
  assert.equal(weightSummary(state).reached, false);
  assert.equal(weightSummary({ profile: { heightCm: null, goalKg: null, start: null }, bodyWeights: [] }), null);
});

test('solo acepta enlaces de Spotify', () => {
  assert.equal(musicUrl(' https://open.spotify.com/playlist/abc?si=1 '), 'https://open.spotify.com/playlist/abc?si=1');
  assert.equal(musicUrl('https://spotify.link/abc'), 'https://spotify.link/abc');
  for (const bad of ['', 'hola', 'javascript:alert(1)', 'http://open.spotify.com/x', 'https://open.spotify.com.malo.com/x']) assert.equal(musicUrl(bad), null, bad);
});
