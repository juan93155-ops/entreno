import test from 'node:test';
import assert from 'node:assert/strict';
import { prescribe, nextSet, warmup } from '../../app/js/core/progression.js';
import { toKg, fromKg } from '../../app/js/core/units.js';

const session = (slug, date, weightKg, amounts, kind = 'full') => ({
  id: date, date, type: 'A', kind, items: [{ muscle: 'x', slug, sets: amounts.map((amount) => ({ slug, weightKg, amount })) }],
});
const run = (slug, sessions, opts = {}) => prescribe(slug, sessions, { today: '2027-01-10', unit: 'kg', increments: {}, ...opts });
const D = ['2027-01-04', '2027-01-06', '2027-01-08'];
const at40 = (slug, amounts, opts) => run(slug, [session(slug, D[2], 40, amounts)], opts);

test('la primera vez con barra sugiere la barra vacía', () => {
  assert.deepEqual(run('barbell-romanian-deadlift', []), { mode: 'weight', sets: 3, min: 8, max: 12, weightKg: 20, reason: 'first' });
  assert.equal(fromKg(run('barbell-romanian-deadlift', [], { unit: 'lb' }).weightKg, 'lb'), 45);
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
  assert.equal(up('barbell-romanian-deadlift'), 105);
  assert.equal(up('barbell-bench-press'), 100);
});

test('usa el aumento editado', () => {
  assert.equal(at40('lat-pulldown', [12, 12, 12], { increments: { 'lat-pulldown': 1 } }).weightKg, 41);
});

test('mantiene el peso si falta una repetición o una serie', () => {
  for (const amounts of [[12, 12, 11], [12, 12]]) {
    const p = at40('barbell-romanian-deadlift', amounts);
    assert.equal(p.weightKg, 40);
    assert.equal(p.reason, 'same');
  }
});

test('no sube si alguna de las tres series fue con menos peso', () => {
  const s = session('barbell-romanian-deadlift', D[2], 40, [12, 12, 12]);
  s.items[0].sets[0].weightKg = 30;
  assert.equal(run('barbell-romanian-deadlift', [s]).weightKg, 40);
});

const three = (weights, rows) => rows.map((r, i) => session('barbell-romanian-deadlift', D[i], weights[i], r));

test('tres sesiones sin mejorar bajan un 10 %', () => {
  const p = run('barbell-romanian-deadlift', three([40, 40, 40], [[9, 9, 9], [9, 9, 9], [9, 9, 8]]));
  assert.equal(p.weightKg, 35);
  assert.equal(p.reason, 'stall');
});

test('no baja si hubo mejora o cambió el peso', () => {
  assert.equal(run('barbell-romanian-deadlift', three([40, 40, 40], [[9, 9, 9], [10, 9, 9], [9, 9, 9]])).reason, 'same');
  assert.equal(run('barbell-romanian-deadlift', three([35, 40, 40], [[9, 9, 9], [9, 9, 9], [9, 9, 9]])).reason, 'same');
});

test('tras más de 21 días propone un poco menos', () => {
  const s = [session('barbell-romanian-deadlift', '2027-01-04', 40, [12, 12, 11])];
  assert.equal(run('barbell-romanian-deadlift', s, { today: '2027-01-25' }).weightKg, 40);
  const p = run('barbell-romanian-deadlift', s, { today: '2027-01-26' });
  assert.equal(p.weightKg, 35);
  assert.equal(p.reason, 'return');
});

test('bajar nunca pasa de la barra vacía ni aumenta un peso menor', () => {
  const back = (kg) => run('barbell-romanian-deadlift', [session('barbell-romanian-deadlift', '2026-11-01', kg, [8, 8, 8])]).weightKg;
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
  assert.equal(at40('barbell-romanian-deadlift', [12, 12, 12, 9]).weightKg, 45);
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
  assert.equal(run('barbell-romanian-deadlift', [session('barbell-romanian-deadlift', '2026-11-01', 20, [8, 8, 8])]).reason, 'same');
  assert.equal(run('barbell-romanian-deadlift', three([20, 20, 20], [[9, 9, 9], [9, 9, 9], [9, 9, 8]])).reason, 'same');
});

test('al cambiar de libras a kilos sugiere pesos que existen', () => {
  const lb = (amounts) => [session('barbell-romanian-deadlift', D[2], toKg(95, 'lb'), amounts)];
  assert.equal(run('barbell-romanian-deadlift', lb([10, 10, 10])).weightKg, 42.5);
  assert.equal(run('barbell-romanian-deadlift', lb([12, 12, 12])).weightKg, 47.5);
  const inLb = (slug, kg) => fromKg(run(slug, [session(slug, D[2], kg, [10, 10, 10])], { unit: 'lb' }).weightKg, 'lb');
  assert.equal(inLb('lat-pulldown', 40), 85);
  assert.equal(inLb('barbell-romanian-deadlift', 20), 45);
  assert.equal(run('lat-pulldown', [session('lat-pulldown', D[2], 12, [10, 10, 10])]).weightKg, 12);
});

const H = 'barbell-bench-press';
test('los básicos pesados van de 4 a 6 repeticiones y el resto de 8 a 12', () => {
  const range = (slug, opts) => { const p = run(slug, [], opts); return [p.min, p.max]; };
  for (const slug of ['barbell-bench-press', 'barbell-overhead-press', 'barbell-bent-over-row', 'barbell-squat']) assert.deepEqual(range(slug), [4, 6], slug);
  for (const slug of ['lat-pulldown', 'dumbbell-curl', 'barbell-romanian-deadlift']) assert.deepEqual(range(slug), [8, 12], slug);
  assert.deepEqual(range(H, { injury: true }), [8, 12]);
});

test('un básico sube al completar tres series de 6', () => {
  assert.equal(at40(H, [6, 6, 6]).weightKg, 42.5);
  assert.equal(at40(H, [6, 6, 5]).weightKg, 40);
});

test('si sobran muchas repeticiones sube más, sin pasar del 10 %', () => {
  const heavy = (amounts, opts) => run(H, [session(H, D[2], 80, amounts)], opts).weightKg;
  assert.equal(heavy([6, 6, 6]), 82.5);
  assert.equal(heavy([10, 10, 10]), 87.5);
  assert.equal(heavy([10, 10, 10], { increments: { [H]: 1 } }), 81);
});

test('si ninguna serie llega al mínimo, la próxima baja', () => {
  const p = at40('lat-pulldown', [4, 4, 4]);
  assert.equal(p.weightKg, 32.5);
  assert.equal(p.reason, 'heavy');
  assert.equal(at40('lat-pulldown', [8, 7, 6]).weightKg, 40);
});

test('quien sube el peso en cada serie conserva el último como peso de trabajo', () => {
  const s = session(H, D[2], 40, [12, 8, 6, 4]);
  [25, 30, 35, 40].forEach((kg, i) => { s.items[0].sets[i].weightKg = kg; });
  assert.equal(run(H, [s]).weightKg, 40);
});

const next = (slug, weightKg, amount) => nextSet(run(slug, []), { slug, weightKg, amount }, { unit: 'kg', increments: {} });
test('tras cada serie dice si mantener, subir o bajar', () => {
  assert.deepEqual(next('lat-pulldown', 40, 10), { weightKg: 40, hint: 'keep' });
  assert.deepEqual(next('lat-pulldown', 40, 12), { weightKg: 40, hint: 'keep' });
  assert.deepEqual(next('lat-pulldown', 40, 13), { weightKg: 42.5, hint: 'up' });
  assert.deepEqual(next('lat-pulldown', 40, 5), { weightKg: 35, hint: 'down' });
  assert.deepEqual(next(H, 20, 12), { weightKg: 22.5, hint: 'up' });
  assert.deepEqual(next(H, 20, 2), { weightKg: 20, hint: 'keep' }); // no se baja de la barra
});

test('las series de preparación suben hasta el peso del día y nunca lo alcanzan', () => {
  const kg = (slug, w) => warmup(slug, run(slug, []), w, 'kg').map((x) => [x.weightKg, x.amount]);
  assert.deepEqual(kg(H, 80), [[40, 8], [60, 4]]);
  assert.deepEqual(kg(H, 25), [[20, 8]]);
  assert.deepEqual(kg(H, 20), []);
  assert.deepEqual(kg('lat-pulldown', 40), [[20, 8]]);
});
