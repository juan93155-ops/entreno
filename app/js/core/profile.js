const HEALTHY_BMI = 18.5;
const round1 = (n) => Math.round(n * 10) / 10;

export const validHeight = (cm) => cm >= 120 && cm <= 230;
export const validWeight = (kg) => kg >= 30 && kg <= 300;

export const bmi = (kg, cm) => round1(kg / (cm / 100) ** 2);

const healthyKg = (cm) => HEALTHY_BMI * (cm / 100) ** 2;
export const minGoalKg = (cm) => Math.ceil(healthyKg(cm));

export const goalError = (kg, cm) => (kg < healthyKg(cm) ? 'low' : validWeight(kg) ? null : 'range');

// Semanas para bajar a un ritmo sano, de medio kilo a un kilo por semana.
export const weeksTo = (now, goal) => (goal < now ? { min: Math.ceil(now - goal - 1e-9), max: Math.ceil((now - goal) * 2 - 1e-9) } : null);

export const weightSummary = ({ profile, bodyWeights }) => {
  const now = bodyWeights.at(-1)?.kg;
  if (!profile.start || now === undefined) return null;
  const { goalKg: goal, heightCm, start } = profile;
  return {
    start: start.kg,
    now,
    goal,
    left: goal === null ? null : round1(Math.abs(now - goal)),
    reached: goal !== null && (start.kg >= goal ? now <= goal : now >= goal),
    bmi: heightCm ? bmi(now, heightCm) : null,
  };
};

export const musicUrl = (text) => {
  let url;
  try { url = new URL(String(text).trim()); } catch { return null; }
  return url.protocol === 'https:' && ['open.spotify.com', 'spotify.link'].includes(url.hostname) ? url.href : null;
};
