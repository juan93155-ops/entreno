const DAY = 86400000;
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
const dayBefore = (date) => new Date(Date.parse(date) - DAY).toISOString().slice(0, 10);

export const nextType = (state) => {
  const last = state.sessions.filter((s) => s.kind === 'full').at(-1);
  return last?.type === 'A' ? 'B' : 'A';
};

const goalsFor = (goals, long) => {
  const general = goals.filter((g) => !g.longOnly);
  if (!long) return general.slice(0, 2);
  const special = goals.filter((g) => g.longOnly);
  return [...special, ...general.slice(special.length)].slice(0, 2);
};

export const todayPlan = (state, date) => {
  const { liftDays, walkDays, longDays } = state.settings;
  const day = weekday(date);
  const long = longDays.includes(day);
  const lifted = (d) => state.sessions.some((s) => s.kind === 'full' && s.date === d);
  return {
    kind: liftDays.includes(day) ? 'lift' : walkDays.includes(day) ? 'walk' : 'rest',
    long,
    next: nextType(state),
    liftedYesterday: lifted(dayBefore(date)),
    doneToday: state.sessions.some((s) => s.date === date),
    goals: goalsFor(state.goals, long),
  };
};

export const completedDays = (state) => new Set([...state.sessions.map((s) => s.date), ...state.walks]).size;
