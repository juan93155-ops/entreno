import { historyOf } from './progression.js';

const monday = (date) => {
  const t = Date.parse(date);
  return t - ((new Date(t).getUTCDay() + 6) % 7) * 86400000;
};

export const recordBodyWeight = (state, date, kg) => ({
  ...state,
  bodyWeights: [...state.bodyWeights.filter((w) => monday(w.date) !== monday(date)), { date, kg }],
});

export const exerciseSeries = (slug, sessions) => historyOf(slug, sessions)
  .map(({ date, sets }) => ({ date, value: Math.max(...sets.map((s) => s.weightKg ?? s.amount)) }));
