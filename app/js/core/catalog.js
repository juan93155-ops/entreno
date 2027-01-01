// Qué ejercicio toca para cada músculo según el equipo disponible.
export const SESSIONS = {
  A: ['legs', 'chest', 'back', 'core'],
  B: ['posterior', 'shoulders', 'pull', 'core'],
};

const EXERCISES = {
  legs: { gym: 'barbell-squat', dumbbell: 'dumbbell-goblet-squat', band: 'band-squat', none: 'bodyweight-squat' },
  chest: { gym: 'barbell-bench-press', dumbbell: 'floor-press', band: 'push-up', none: 'push-up' },
  back: { gym: 'barbell-bent-over-row', dumbbell: 'dumbbell-neutral-grip-bent-over-row', band: 'band-row', none: 'backpack-row' },
  posterior: { gym: 'barbell-romanian-deadlift', dumbbell: 'dumbbell-stiff-leg-deadlift', band: 'band-romanian-deadlift', none: 'single-leg-glute-bridge' },
  shoulders: { gym: 'barbell-overhead-press', dumbbell: 'standing-dumbbell-overhead-press', band: 'band-overhead-press', none: 'pike-push-up' },
  pull: { gym: 'lat-pulldown', dumbbell: 'dumbbell-neutral-grip-bent-over-row', band: 'band-kneeling-pulldown', none: 'backpack-row' },
  core: { gym: 'front-plank', dumbbell: 'front-plank', band: 'front-plank', none: 'front-plank' },
};

const SOFT = {
  'push-up': 'bodyweight-knee-push-ups',
  'pike-push-up': 'bodyweight-knee-push-ups',
  'single-leg-glute-bridge': 'glute-bridge',
};

const WEIGHTED = new Set(
  Object.values(EXERCISES).flatMap((m) => [m.gym, m.dumbbell]).filter((slug) => slug !== 'front-plank'),
);

export const slugFor = (muscle, equipment, soft = false) => {
  const slug = EXERCISES[muscle][equipment];
  return (soft && SOFT[slug]) || slug;
};

export const hasSoft = (muscle, equipment) => EXERCISES[muscle][equipment] in SOFT;

export const modeOf = (slug) => (slug === 'front-plank' ? 'time' : WEIGHTED.has(slug) ? 'weight' : 'reps');

export const isBarbell = (slug) => slug.startsWith('barbell-');

export const allSlugs = () => [
  ...new Set([...Object.values(EXERCISES).flatMap((m) => Object.values(m)), ...Object.values(SOFT)]),
];
