import { modeOf, isBarbell, isHeavy } from './catalog.js';
import { toKg, fromKg } from './units.js';

const SETS = 3;
const REST_DAYS = 21;
const BIG_LIFTS = new Set(['barbell-squat', 'barbell-romanian-deadlift']);

const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const best = (sets) => sets.map((s) => s.amount).sort((a, b) => b - a).slice(0, SETS);
const total = (sets) => best(sets).reduce((sum, n) => sum + n, 0);
const allReach = (sets, amount) => sets.filter((s) => s.amount >= amount).length >= SETS;

// Series de un ejercicio en cada sesión completa, de la más antigua a la más reciente.
export const historyOf = (slug, sessions) => sessions
  .filter((s) => s.kind === 'full')
  .map((s) => ({ date: s.date, sets: s.items.flatMap((i) => i.sets).filter((x) => x.slug === slug) }))
  .filter((h) => h.sets.length > 0);

export const defaultIncrement = (slug, unit) =>
  toKg((BIG_LIFTS.has(slug) ? 2 : 1) * (unit === 'lb' ? 5 : 2.5), unit);

// Mayor peso que se puede cargar sin pasar de `kg`, sin bajar de la barra vacía.
const loadable = (kg, slug, unit) => {
  const step = unit === 'lb' ? 5 : 2.5;
  const floor = isBarbell(slug) ? (unit === 'lb' ? 45 : 20) : step;
  return toKg(Math.max(Math.floor(kg / toKg(1, unit) / step + 1e-9) * step, floor), unit);
};

const reduce = (kg, slug, unit) => Math.min(kg, loadable(kg * 0.9, slug, unit));

// Un peso anotado en la otra unidad puede no existir en esta: se ajusta al disco más cercano por debajo.
const inUnit = (kg, slug, unit) => (Math.abs(toKg(fromKg(kg, unit), unit) - kg) < 0.01 ? kg : loadable(kg, slug, unit));

// El mayor peso con tres series; si no hay, el de la última serie.
const workingWeight = (sets) => {
  const solid = sets.map((s) => s.weightKg).filter((kg) => sets.filter((s) => Math.abs(s.weightKg - kg) < 0.01).length >= SETS);
  return solid.length ? Math.max(...solid) : sets.at(-1).weightKg;
};

const isStalled = (history) => {
  const last = history.slice(-3);
  if (last.length < 3 || last.some((h) => h.sets.length < SETS)) return false;
  const weight = workingWeight(last[2].sets);
  if (last.some((h) => Math.abs(workingWeight(h.sets) - weight) > 0.01)) return false;
  return Math.max(total(last[1].sets), total(last[2].sets)) <= total(last[0].sets);
};

const HEAVY_RANGE = { min: 4, max: 6 };
const RANGE = { min: 8, max: 12 };
const FAR = 3; // repeticiones de más con las que el peso ya se queda muy corto

const stepFor = (slug, { unit, increments }) =>
  (increments[slug] === undefined ? defaultIncrement(slug, unit) : toKg(fromKg(increments[slug], unit) || 0.5, unit));

// Peso aproximado para hacer `target` repeticiones sabiendo que con `kg` salieron `amount`.
const fit = (kg, amount, target) => kg * (30 + amount) / (30 + target);

const raise = (kg, amount, { max }, slug, options, limit) => {
  const small = kg + stepFor(slug, options);
  if (amount < max + FAR || options.increments[slug] !== undefined) return small;
  return Math.max(small, loadable(Math.min(fit(kg, amount, max), kg * limit), slug, options.unit));
};

const ease = (kg, amount, { min, max }, slug, unit) =>
  Math.min(reduce(kg, slug, unit), loadable(fit(kg, amount, (min + max) / 2), slug, unit));

// Qué peso poner en la siguiente serie según cómo salió la anterior.
export const nextSet = (plan, { slug, weightKg, amount }, options) => {
  if (amount > plan.max) return { weightKg: raise(weightKg, amount, plan, slug, options, 1.2), hint: 'up' };
  const lower = amount < plan.min ? ease(weightKg, amount, plan, slug, options.unit) : weightKg;
  return lower < weightKg - 0.01 ? { weightKg: lower, hint: 'down' } : { weightKg, hint: 'keep' };
};

// Series ligeras para llegar al peso del día. No se anotan.
export const warmup = (slug, plan, kg, unit) => (plan.max === HEAVY_RANGE.max ? [[0.5, 8], [0.75, 4]] : [[0.5, 8]])
  .map(([part, amount]) => ({ weightKg: loadable(kg * part, slug, unit), amount }))
  .filter((s, i, all) => s.weightKg < kg - 0.01 && (i === 0 || s.weightKg > all[i - 1].weightKg + 0.01));

const prescribeWeight = (slug, history, range, { today, unit, increments }) => {
  if (!history.length) return { weightKg: isBarbell(slug) ? toKg(unit === 'lb' ? 45 : 20, unit) : null, reason: 'first' };
  const { date, sets } = history.at(-1);
  const done = workingWeight(sets);
  const kg = inUnit(done, slug, unit);
  const lower = (reason) => {
    const weightKg = reduce(kg, slug, unit);
    return { weightKg, reason: weightKg < kg - 0.01 ? reason : 'same' };
  };
  if (daysBetween(date, today) > REST_DAYS) return lower('return');
  const working = sets.filter((s) => s.weightKg >= done - 0.01);
  if (allReach(working, range.max)) return { weightKg: raise(kg, best(working).at(-1), range, slug, { unit, increments }, 1.1), reason: 'up' };
  if (best(working)[0] < range.min) {
    const weightKg = ease(kg, best(working)[0], range, slug, unit);
    return { weightKg, reason: weightKg < kg - 0.01 ? 'heavy' : 'same' };
  }
  if (isStalled(history)) return lower('stall');
  return { weightKg: kg, reason: 'same' };
};

// Recorre el historial: el objetivo sube solo cuando tres series lo alcanzan, y nunca baja.
const prescribeTime = (history) => {
  let target = 20;
  let reason = history.length ? 'same' : 'first';
  for (const { sets } of history) {
    const completed = allReach(sets, target);
    const next = completed ? Math.min(60, Math.floor(best(sets).at(-1) / 5) * 5 + 5) : target;
    reason = next > target ? 'up' : 'same';
    target = next;
  }
  return { min: target, max: target, reason };
};

export const prescribe = (slug, sessions, options) => {
  const mode = modeOf(slug);
  const history = historyOf(slug, sessions);
  if (mode === 'weight') {
    const range = isHeavy(slug) && !options.injury ? HEAVY_RANGE : RANGE;
    return { mode, sets: SETS, ...range, ...prescribeWeight(slug, history, range, options) };
  }
  if (mode === 'time') return { mode, sets: SETS, weightKg: null, ...prescribeTime(history) };
  const reason = !history.length ? 'first' : allReach(history.at(-1).sets, 20) ? 'harder' : 'same';
  return { mode, sets: SETS, min: 8, max: 20, weightKg: null, reason };
};
