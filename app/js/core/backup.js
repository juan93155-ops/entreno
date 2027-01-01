import { SESSIONS, allSlugs } from './catalog.js';

const FORMAT = 'entreno-respaldo';
const VERSION = 1;
const EQUIPMENT = ['gym', 'dumbbell', 'band', 'none'];
const MUSCLES = [...new Set([...SESSIONS.A, ...SESSIONS.B])];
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
  type: oneOf(['A', 'B']),
  kind: oneOf(['full', 'short']),
  items: listOf(shape({
    muscle: oneOf(MUSCLES),
    equipment: oneOf(EQUIPMENT),
    soft: isBool,
    slug: isSlug,
    sets: listOf(shape({ slug: isSlug, weightKg: orNull(isAmount), amount: isAmount })),
  })),
});

const isState = shape({
  version: oneOf([VERSION]),
  settings: shape({
    unit: oneOf(['kg', 'lb']), liftDays: listOf(isDay), walkDays: listOf(isDay), longDays: listOf(isDay), injury: isBool, setupDone: isBool,
  }),
  equipment: shape(Object.fromEntries(MUSCLES.map((m) => [m, oneOf(EQUIPMENT)]))),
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
  if (data.version !== VERSION) return { ok: false, error: 'Este respaldo es de otra versión de la app.' };
  if (!isState(data.state)) return { ok: false, error: 'El archivo de respaldo tiene datos dañados.' };
  return { ok: true, state: data.state };
};

export const backupDue = (state, today) => {
  const since = state.lastBackup ?? state.sessions[0]?.date;
  return Boolean(since) && (Date.parse(today) - Date.parse(since)) / 86400000 > 30;
};
