import { TYPES, MAX_COUNT, picksFor, softOf } from './catalog.js';

const withItem = (state, index, change) => ({
  ...state,
  active: { ...state.active, items: state.active.items.map((item, i) => (i === index ? change(item) : item)) },
});

const item = (muscle, equipment, slug) => ({ muscle, equipment, slug, hard: null, sets: [] });

export const setCount = (state, muscle, n) => ({ ...state, counts: { ...state.counts, [muscle]: Math.min(MAX_COUNT, Math.max(0, n)) } });

export const setEquipment = (state, muscle, equipment) => ({ ...state, equipment: { ...state.equipment, [muscle]: equipment } });

// Los ejercicios que tocarían hoy con el reparto, el equipo y los favoritos actuales.
export const planSession = (state, type, kind = 'full') => TYPES[type].flatMap((muscle) => {
  const short = kind === 'short';
  const equipment = short ? 'none' : state.equipment[muscle];
  const count = short ? Number(muscle !== 'core') : state.counts[muscle];
  return picksFor(muscle, equipment, state.favorites[muscle]).slice(0, count).map((slug) => item(muscle, equipment, slug));
});

export const startSession = (state, date, type, kind) => (state.active ? state : {
  ...state, active: { id: `${date}-${Math.random().toString(36).slice(2)}`, date, type, kind, items: planSession(state, type, kind) },
});

export const swapExercise = (state, index, slug) => withItem(state, index, (i) => ({ ...i, slug, hard: null }));

export const setItemEquipment = (state, index, equipment) => {
  const { muscle } = state.active.items[index];
  const used = state.active.items.filter((_, i) => i !== index).map((i) => i.slug);
  const picks = picksFor(muscle, equipment, state.favorites[muscle]);
  const slug = picks.find((s) => !used.includes(s)) ?? picks[0];
  return withItem(setEquipment(state, muscle, equipment), index, (i) => ({ ...i, equipment, slug, hard: null }));
};

export const setSoft = (state, index, soft) => withItem(state, index, (i) => {
  if (soft) return softOf(i.slug) ? { ...i, slug: softOf(i.slug), hard: i.slug } : i;
  return i.hard ? { ...i, slug: i.hard, hard: null } : i;
});

export const logSet = (state, index, { weightKg, amount }) =>
  withItem(state, index, (i) => ({ ...i, sets: [...i.sets, { slug: i.slug, weightKg, amount }] }));

export const undoSet = (state, index) => withItem(state, index, (i) => ({ ...i, sets: i.sets.slice(0, -1) }));

export const discardSession = (state) => ({ ...state, active: null });

export const finishSession = (state) => {
  if (!state.active?.items.some((i) => i.sets.length)) return discardSession(state);
  return { ...state, active: null, sessions: [...state.sessions, state.active] };
};
