import { MUSCLE_IDS, DEFAULT_COUNTS, softOf } from './catalog.js';

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const adjacent = (a, b) => [1, 6].includes(Math.abs(a - b));

// Hasta tres días de pesas sin que sean seguidos: primero los libres, luego los de tarde.
export const proposeDays = (dayTypes) => {
  const days = WEEK.filter((d) => dayTypes[d] !== 'long');
  let best = { days: [], score: -1 };
  const visit = (from, chosen) => {
    const score = chosen.length * 10 + chosen.filter((d) => dayTypes[d] === 'free').length;
    if (score > best.score) best = { days: chosen, score };
    if (chosen.length === 3) return;
    for (let i = from; i < days.length; i += 1) if (!chosen.some((d) => adjacent(d, days[i]))) visit(i + 1, [...chosen, days[i]]);
  };
  visit(0, []);
  const walk = WEEK.find((d) => dayTypes[d] === 'free' && !best.days.includes(d));
  return { liftDays: [...best.days].sort(), walkDays: walk === undefined ? [] : [walk] };
};

const FREE_WEEK = Array(7).fill('free');

export const initialState = () => ({
  version: 2,
  settings: { unit: 'kg', dayTypes: [...FREE_WEEK], ...proposeDays(FREE_WEEK), injury: false, setupDone: false, music: null },
  profile: { heightCm: null, goalKg: null, start: null },
  favorites: {},
  counts: { ...DEFAULT_COUNTS },
  equipment: Object.fromEntries(MUSCLE_IDS.map((m) => [m, 'gym'])),
  increments: {},
  goals: [
    { id: 'proteina', text: 'Proteína en cada comida', longOnly: false },
    { id: 'agua', text: 'Agua en vez de refresco', longOnly: false },
    { id: 'restaurante', text: 'En el restaurante: plato con proteína y verdura', longOnly: true },
  ],
  foodLog: {},
  walks: [],
  bodyWeights: [],
  sessions: [],
  active: null,
  lastBackup: null,
});

const OLD_MUSCLES = { posterior: 'legs', pull: 'back' };
const OLD_SOFT = { chest: 'push-up', shoulders: 'pike-push-up', posterior: 'single-leg-glute-bridge' };

const migrateSession = (session) => session && {
  ...session,
  items: session.items.map(({ muscle, equipment, soft, slug, sets }) => ({
    muscle: OLD_MUSCLES[muscle] ?? muscle, equipment, slug, sets,
    hard: soft && softOf(OLD_SOFT[muscle]) === slug ? OLD_SOFT[muscle] : null,
  })),
};

// La versión 1 usaba sesiones A y B. Conserva todo y vuelve a mostrar la bienvenida.
export const migrate = (state) => {
  if (state.version !== 1) return state;
  const fresh = initialState();
  const { longDays, ...settings } = state.settings;
  const { chest, shoulders, back, legs, core } = state.equipment;
  return {
    ...fresh,
    ...state,
    version: 2,
    settings: { ...fresh.settings, ...settings, dayTypes: FREE_WEEK.map((t, d) => (longDays.includes(d) ? 'long' : t)), setupDone: false },
    equipment: { chest, shoulders, triceps: chest, back, biceps: back, legs, core },
    sessions: state.sessions.map(migrateSession),
    active: migrateSession(state.active),
  };
};

const pad = (n) => String(n).padStart(2, '0');
export const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const toggle = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export const toggleGoal = (state, date, id) => ({
  ...state, foodLog: { ...state.foodLog, [date]: toggle(state.foodLog[date] ?? [], id) },
});

export const toggleWalk = (state, date) => ({ ...state, walks: toggle(state.walks, date) });

export const toggleFavorite = (state, muscle, slug) => ({
  ...state, favorites: { ...state.favorites, [muscle]: toggle(state.favorites[muscle] ?? [], slug) },
});
