import { sameWeek } from './progress.js';

const DAY = 86400000;
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
const dayBefore = (date) => new Date(Date.parse(date) - DAY).toISOString().slice(0, 10);

// Alterna push y pull. La pierna no cuenta ni se sugiere nunca.
export const nextType = (state) => {
  const last = state.sessions.filter((s) => s.kind === 'full' && ['push', 'pull'].includes(s.type)).at(-1);
  return last ? (last.type === 'push' ? 'pull' : 'push') : null;
};

const goalsFor = (goals, long) => {
  const general = goals.filter((g) => !g.longOnly);
  if (!long) return general.slice(0, 2);
  const special = goals.filter((g) => g.longOnly);
  return [...special, ...general.slice(special.length)].slice(0, 2);
};

export const todayPlan = (state, date) => {
  const { liftDays, walkDays, dayTypes } = state.settings;
  const day = weekday(date);
  const long = dayTypes[day] === 'long';
  const weighDay = dayTypes[day] === 'free' || (!dayTypes.includes('free') && !long);
  const lifted = (d) => state.sessions.some((s) => s.kind === 'full' && s.date === d);
  return {
    kind: liftDays.includes(day) ? 'lift' : walkDays.includes(day) ? 'walk' : 'rest',
    long,
    next: nextType(state),
    liftedYesterday: lifted(dayBefore(date)),
    doneToday: state.sessions.some((s) => s.date === date),
    weigh: weighDay && Boolean(state.profile.start) && !state.bodyWeights.some((w) => sameWeek(w.date, date)),
    goals: goalsFor(state.goals, long),
  };
};

export const completedDays = (state) => new Set([...state.sessions.map((s) => s.date), ...state.walks]).size;
