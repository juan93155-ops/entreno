import { MUSCLE_IDS, EQUIPMENT_IDS, MAX_COUNT, allSlugs } from './catalog.js';
import { musicUrl } from './profile.js';
import { migrate } from './state.js';

const FORMAT = 'entreno-respaldo';
const VERSION = 2;
const SLUGS = new Set(allSlugs());

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const isBool = (v) => typeof v === 'boolean';
const isAmount = (v) => Number.isFinite(v) && v >= 0;
const isDate = (v) => isString(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isDay = (v) => Number.isInteger(v) && v >= 0 && v <= 6;
const listOf = (check) => (v) => Array.isArray(v) && v.every(check);
const orNull = (check) => (v) => v === null || check(v);
const mapOf = (key, value) => (v) => isObject(v) && Object.entries(v).every(([k, x]) => key(k) && value(x));
const shape = (fields) => (v) => isObject(v) && Object.entries(fields).every(([k, check]) => check(v[k]));
const oneOf = (options) => (v) => options.includes(v);
const isSlug = (v) => SLUGS.has(v);

const isSession = shape({
  id: isString,
  date: isDate,
  type: oneOf(['A', 'B', 'push', 'pull', 'legs']),
  kind: oneOf(['full', 'short']),
  items: listOf(shape({
    muscle: oneOf(MUSCLE_IDS),
    equipment: oneOf(EQUIPMENT_IDS),
    slug: isSlug,
    hard: orNull(isSlug),
    sets: listOf(shape({ slug: isSlug, weightKg: orNull(isAmount), amount: isAmount })),
  })),
});

const isState = shape({
  version: oneOf([VERSION]),
  settings: shape({
    unit: oneOf(['kg', 'lb']), liftDays: listOf(isDay), walkDays: listOf(isDay), injury: isBool, setupDone: isBool,
    dayTypes: (v) => listOf(oneOf(['free', 'early', 'late', 'long']))(v) && v.length === 7,
    music: orNull((v) => musicUrl(v) === v),
  }),
  profile: shape({ heightCm: orNull(isAmount), goalKg: orNull(isAmount), start: orNull(shape({ date: isDate, kg: isAmount })) }),
  favorites: mapOf(oneOf(MUSCLE_IDS), listOf(isSlug)),
  counts: shape(Object.fromEntries(MUSCLE_IDS.map((m) => [m, (v) => Number.isInteger(v) && v >= 0 && v <= MAX_COUNT]))),
  equipment: shape(Object.fromEntries(MUSCLE_IDS.map((m) => [m, oneOf(EQUIPMENT_IDS)]))),
  increments: mapOf(isSlug, isAmount),
  goals: listOf(shape({ id: isString, text: isString, longOnly: isBool })),
  foodLog: mapOf(isDate, listOf(isString)),
  walks: listOf(isDate),
  bodyWeights: listOf(shape({ date: isDate, kg: isAmount })),
  sessions: listOf(isSession),
  active: orNull(isSession),
  lastBackup: orNull(isDate),
});

export const exportBackup = (state) => JSON.stringify({ format: FORMAT, version: VERSION, state });

export const parseBackup = (text) => {
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'El archivo de respaldo está dañado o incompleto.' }; }
  if (data?.format !== FORMAT) return { ok: false, error: 'Este no es un archivo de respaldo de la app.' };
  if (![1, VERSION].includes(data.version)) return { ok: false, error: 'Este respaldo es de otra versión de la app.' };
  let state = null;
  try { state = migrate(data.state); } catch { /* datos dañados: se avisa abajo */ }
  if (!isState(state)) return { ok: false, error: 'El archivo de respaldo tiene datos dañados.' };
  return { ok: true, state };
};

export const backupDue = (state, today) => {
  const since = state.lastBackup ?? state.sessions[0]?.date;
  return Boolean(since) && (Date.parse(today) - Date.parse(since)) / 86400000 > 30;
};
