import { SESSIONS, slugFor } from './catalog.js';
import { nextType } from './schedule.js';

const withItem = (state, muscle, change) => ({
  ...state,
  active: { ...state.active, items: state.active.items.map((i) => (i.muscle === muscle ? change(i) : i)) },
});

export const startSession = (state, date, kind) => {
  if (state.active) return state;
  const type = nextType(state);
  const items = SESSIONS[type].map((muscle) => {
    const equipment = kind === 'short' ? 'none' : state.equipment[muscle];
    return { muscle, equipment, soft: false, slug: slugFor(muscle, equipment), sets: [] };
  });
  return { ...state, active: { id: `${date}-${Math.random().toString(36).slice(2)}`, date, type, kind, items } };
};

export const setEquipment = (state, muscle, equipment) => {
  const next = { ...state, equipment: { ...state.equipment, [muscle]: equipment } };
  if (!state.active) return next;
  return withItem(next, muscle, (i) => ({ ...i, equipment, slug: slugFor(muscle, equipment, i.soft) }));
};

export const setSoft = (state, muscle, soft) =>
  withItem(state, muscle, (i) => ({ ...i, soft, slug: slugFor(muscle, i.equipment, soft) }));

export const logSet = (state, muscle, { weightKg, amount }) =>
  withItem(state, muscle, (i) => ({ ...i, sets: [...i.sets, { slug: i.slug, weightKg, amount }] }));

export const undoSet = (state, muscle) => withItem(state, muscle, (i) => ({ ...i, sets: i.sets.slice(0, -1) }));

export const discardSession = (state) => ({ ...state, active: null });

export const finishSession = (state) => {
  if (!state.active?.items.some((i) => i.sets.length)) return discardSession(state);
  return { ...state, active: null, sessions: [...state.sessions, state.active] };
};
