import test from 'node:test';
import assert from 'node:assert/strict';
import { prescribe } from '../../app/js/core/progression.js';
import { toKg, fromKg } from '../../app/js/core/units.js';

const session = (slug, date, weightKg, amounts, kind = 'full') => ({
  id: date, date, type: 'A', kind, items: [{ muscle: 'x', slug, sets: amounts.map((amount) => ({ slug, weightKg, amount })) }],
});
const run = (slug, sessions, opts = {}) => prescribe(slug, sessions, { today: '2027-01-10', unit: 'kg', increments: {}, ...opts });
const D = ['2027-01-04', '2027-01-06', '2027-01-08'];
const at40 = (slug, amounts, opts) => run(slug, [session(slug, D[2], 40, amounts)], opts);

test('la primera vez con barra sugiere la barra vacía', () => {
  assert.deepEqual(run('barbell-squat', []), { mode: 'weight', sets: 3, min: 8, max: 12, weightKg: 20, reason: 'first' });
  assert.equal(fromKg(run('barbell-squat', [], { unit: 'lb' }).weightKg, 'lb'), 45);
});

test('la primera vez con mancuernas o polea deja elegir el peso', () => {
  for (const slug of ['floor-press', 'lat-pulldown']) {
    const p = run(slug, []);
    assert.equal(p.weightKg, null);
    assert.equal(p.reason, 'first');
  }
});

test('tres series de 12 suben el peso, más en piernas con barra', () => {
  const expected = { 'barbell-squat': 45, 'barbell-romanian-deadlift': 45, 'barbell-bench-press': 42.5, 'lat-pulldown': 42.5 };
  for (const [slug, kg] of Object.entries(expected)) {
    const p = at40(slug, [12, 12, 12]);
    assert.equal(p.weightKg, kg, slug);
    assert.equal(p.reason, 'up');
  }
});

test('en libras sube 10 o 5 libras', () => {
  const up = (slug) => fromKg(run(slug, [session(slug, D[2], toKg(95, 'lb'), [12, 12, 12])], { unit: 'lb' }).weightKg, 'lb');
  assert.equal(up('barbell-squat'), 105);
  assert.equal(up('barbell-bench-press'), 100);
});

test('usa el aumento editado', () => {
  assert.equal(at40('lat-pulldown', [12, 12, 12], { increments: { 'lat-pulldown': 1 } }).weightKg, 41);
});

test('mantiene el peso si falta una repetición o una serie', () => {
  for (const amounts of [[12, 12, 11], [12, 12]]) {
    const p = at40('barbell-squat', amounts);
    assert.equal(p.weightKg, 40);
    assert.equal(p.reason, 'same');
  }
});

test('no sube si alguna de las tres series fue con menos peso', () => {
  const s = session('barbell-squat', D[2], 40, [12, 12, 12]);
  s.items[0].sets[0].weightKg = 30;
  assert.equal(run('barbell-squat', [s]).weightKg, 40);
});

const three = (weights, rows) => rows.map((r, i) => session('barbell-squat', D[i], weights[i], r));

test('tres sesiones sin mejorar bajan un 10 %', () => {
  const p = run('barbell-squat', three([40, 40, 40], [[9, 9, 9], [9, 9, 9], [9, 9, 8]]));
  assert.equal(p.weightKg, 35);
  assert.equal(p.reason, 'stall');
});

test('no baja si hubo mejora o cambió el peso', () => {
  assert.equal(run('barbell-squat', three([40, 40, 40], [[9, 9, 9], [10, 9, 9], [9, 9, 9]])).reason, 'same');
  assert.equal(run('barbell-squat', three([35, 40, 40], [[9, 9, 9], [9, 9, 9], [9, 9, 9]])).reason, 'same');
});

test('tras más de 21 días propone un poco menos', () => {
  const s = [session('barbell-squat', '2027-01-04', 40, [12, 12, 11])];
  assert.equal(run('barbell-squat', s, { today: '2027-01-25' }).weightKg, 40);
  const p = run('barbell-squat', s, { today: '2027-01-26' });
  assert.equal(p.weightKg, 35);
  assert.equal(p.reason, 'return');
});

test('bajar nunca pasa de la barra vacía ni aumenta un peso menor', () => {
  const back = (kg) => run('barbell-squat', [session('barbell-squat', '2026-11-01', kg, [8, 8, 8])]).weightKg;
  assert.equal(back(20), 20);
  assert.equal(back(15), 15);
});

test('con bandas usa 8 a 20 repeticiones y pide más dificultad al completarlas', () => {
  const p = run('band-row', [session('band-row', D[2], null, [20, 20, 20])]);
  assert.deepEqual(p, { mode: 'reps', sets: 3, min: 8, max: 20, weightKg: null, reason: 'harder' });
  assert.equal(run('band-row', [session('band-row', D[2], null, [20, 20, 19])]).reason, 'same');
});

test('la plancha sube de 5 en 5 segundos hasta 60', () => {
  const target = (...rows) => { const p = run('front-plank', rows.map((r, i) => session('front-plank', D[i], null, r))); assert.equal(p.min, p.max); return p.max; };
  assert.equal(target(), 20);
  assert.equal(target([20, 20, 20]), 25);
  assert.equal(target([25, 25, 20]), 25);
  assert.equal(target([20, 20]), 20);
  assert.equal(target([60, 60, 60]), 60);
});

test('ignora las sesiones de 5 minutos', () => {
  const s = [session('front-plank', D[0], null, [30, 30, 30]), session('front-plank', D[2], null, [20], 'short')];
  assert.equal(run('front-plank', s).max, 35);
});

test('una serie extra no impide subir', () => {
  assert.equal(at40('barbell-squat', [12, 12, 12, 9]).weightKg, 45);
  assert.equal(run('front-plank', [session('front-plank', D[2], null, [30, 30, 30, 10])]).max, 35);
});

test('la plancha no baja ni felicita si no se completó el objetivo', () => {
  const upTo40 = [20, 25, 30, 35].map((t) => [t, t, t]);
  const next = (last) => run('front-plank', [...upTo40, last].map((r, i) => session('front-plank', `2027-01-0${i + 1}`, null, r)));
  for (const last of [[40, 35, 30], [40, 40, 38], [40, 40, 15]]) {
    assert.equal(next(last).max, 40, String(last));
    assert.equal(next(last).reason, 'same');
  }
  assert.equal(next([40, 40, 40]).max, 45);
});

test('una serie extra más ligera no baja el peso de trabajo', () => {
  const s = session('lat-pulldown', D[2], 40, [12, 12, 12, 12]);
  s.items[0].sets[3].weightKg = 30;
  assert.equal(run('lat-pulldown', [s]).weightKg, 42.5);
});

test('no dice que baja el peso si ya está en el mínimo', () => {
  assert.equal(run('barbell-squat', [session('barbell-squat', '2026-11-01', 20, [8, 8, 8])]).reason, 'same');
  assert.equal(run('barbell-squat', three([20, 20, 20], [[9, 9, 9], [9, 9, 9], [9, 9, 8]])).reason, 'same');
});

test('al cambiar de libras a kilos sugiere pesos que existen', () => {
  const lb = (amounts) => [session('barbell-squat', D[2], toKg(95, 'lb'), amounts)];
  assert.equal(run('barbell-squat', lb([10, 10, 10])).weightKg, 42.5);
  assert.equal(run('barbell-squat', lb([12, 12, 12])).weightKg, 47.5);
  const inLb = (slug, kg) => fromKg(run(slug, [session(slug, D[2], kg, [10, 10, 10])], { unit: 'lb' }).weightKg, 'lb');
  assert.equal(inLb('lat-pulldown', 40), 85);
  assert.equal(inLb('barbell-squat', 20), 45);
  assert.equal(run('lat-pulldown', [session('lat-pulldown', D[2], 12, [10, 10, 10])]).weightKg, 12);
});
