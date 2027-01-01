// Ejercicios de cada músculo y con qué equipo se pueden hacer.
// El orden es el que usa la app cuando no hay favoritos.
export const TYPES = {
  push: ['chest', 'shoulders', 'triceps', 'core'],
  pull: ['back', 'biceps', 'core'],
  legs: ['legs', 'core'],
};
export const MUSCLE_IDS = ['chest', 'shoulders', 'triceps', 'back', 'biceps', 'legs', 'core'];
export const EQUIPMENT_IDS = ['gym', 'dumbbell', 'band', 'none'];
export const DEFAULT_COUNTS = { chest: 2, shoulders: 2, triceps: 1, back: 3, biceps: 2, legs: 4, core: 0 };
export const MAX_COUNT = 5;

// G: gimnasio. D: mancuernas sin banco. H: mancuernas con banco. S: peso corporal en gimnasio.
// B: banda. N: sin nada. P: mochila.
const LISTS = {
  chest: `G barbell-bench-press
    H dumbbell-incline-bench-press
    G cable-high-to-low-fly
    H dumbbell-bench-press
    G machine-chest-press
    G barbell-incline-bench-press
    G incline-machine-chest-press
    G machine-pec-fly
    G cable-pec-fly
    H dumbbell-chest-fly
    S parralel-bar-dips
    D floor-press
    N push-up
    N wide-push-up
    N bodyweight-knee-push-ups`,
  shoulders: `G barbell-overhead-press
    D dumbbell-lateral-raise
    H dumbbell-seated-overhead-press
    D standing-dumbbell-overhead-press
    D dumbbell-rear-delt-fly
    H arnold-press
    G cable-low-single-arm-lateral-raise
    G cable-seated-rope-face-pull
    G machine-lateral-raise
    G reverse-pec-deck
    D dumbbell-front-raise
    B band-overhead-press
    B band-lateral-raise
    B band-high-face-pull
    N pike-push-up`,
  triceps: `G cable-rope-pushdown
    H dumbbell-skullcrusher
    G cable-rope-overhead-tricep-extension
    G cable-bar-pushdown
    G ez-bar-skullcrusher
    G barbell-close-grip-bench-press
    G machine-tricep-extension
    H dumbbell-seated-overhead-tricep-extension
    B band-tricep-kickbacks
    N diamond-push-ups
    N bodyweight-triceps-extension`,
  back: `G barbell-bent-over-row
    G lat-pulldown
    G machine-seated-cable-row
    G cable-rope-pullover
    G chest-supported-t-bar-row
    H chest-supported-dumbbell-row
    H dumbbell-single-arm-row
    D dumbbell-neutral-grip-bent-over-row
    S pull-ups
    S chin-ups
    G machine-neutral-row
    B band-row
    B band-kneeling-pulldown
    B band-straight-arm-pulldown
    P backpack-row
    N supermans
    N prone-swimmers`,
  biceps: `D dumbbell-curl
    D dumbbell-hammer-curl
    G barbell-curl
    G ez-bar-preacher-curl
    G cable-bar-curl
    G cable-rope-hammer-curl
    H dumbbell-incline-curl
    G machine-preacher-curl
    G bayesian-curl
    D zottman-curl
    B band-curl
    P backpack-curls`,
  legs: `G barbell-squat
    G barbell-romanian-deadlift
    G machine-leg-press
    G lying-leg-curl
    G machine-leg-extension
    G machine-hip-thrust
    G leg-press-calf-raise
    D dumbbell-goblet-squat
    D dumbbell-stiff-leg-deadlift
    D dumbbell-goblet-reverse-lunge
    D single-leg-standing-calf-raise
    B band-squat
    B band-romanian-deadlift
    N bodyweight-squat
    N single-leg-glute-bridge
    N bodyweight-reverse-lunge
    N glute-bridge`,
  core: `G kneeling-cable-crunch
    G machine-crunch
    S hanging-knee-raises
    N front-plank
    N crunches
    N lying-straight-leg-raise
    N dead-bug`,
};

const HOMES = { G: ['gym'], D: ['gym', 'dumbbell'], H: ['gym', 'dumbbell'], S: ['gym'], B: ['band'], N: EQUIPMENT_IDS, P: ['dumbbell', 'band', 'none'] };
const NATIVE = { gym: 'GDHS', dumbbell: 'DH', band: 'B', none: 'NP' };

const BY_MUSCLE = Object.fromEntries(Object.entries(LISTS).map(([muscle, text]) => [
  muscle, text.trim().split('\n').map((line) => { const [code, slug] = line.trim().split(' '); return { code, slug, muscle }; }),
]));
const CODES = new Map(Object.values(BY_MUSCLE).flat().map((e) => [e.slug, e.code]));

const SOFT = {
  'push-up': 'bodyweight-knee-push-ups',
  'pike-push-up': 'bodyweight-knee-push-ups',
  'single-leg-glute-bridge': 'glute-bridge',
};

export const exercisesOf = (muscle) => BY_MUSCLE[muscle].map((e) => e.slug);
export const allSlugs = () => [...CODES.keys()];
export const needsBench = (slug) => CODES.get(slug) === 'H';
export const softOf = (slug) => SOFT[slug] ?? null;
export const isBarbell = (slug) => slug.startsWith('barbell-');
// Básicos en los que conviene cargar pesado con pocas repeticiones.
const HEAVY = new Set(['barbell-bench-press', 'barbell-incline-bench-press', 'machine-chest-press', 'incline-machine-chest-press',
  'barbell-overhead-press', 'barbell-bent-over-row', 'barbell-squat', 'machine-leg-press']);
export const isHeavy = (slug) => HEAVY.has(slug);
export const modeOf = (slug) => (slug === 'front-plank' ? 'time' : 'GDH'.includes(CODES.get(slug)) ? 'weight' : 'reps');
export const mainEquipment = (slug) => ({ G: 'gym', S: 'gym', D: 'dumbbell', H: 'dumbbell', B: 'band', N: 'none', P: 'none' })[CODES.get(slug)];

// Todo lo que se puede hacer con ese equipo: favoritos primero, luego lo propio del equipo.
export const optionsFor = (muscle, equipment, favorites = []) => {
  const possible = BY_MUSCLE[muscle].filter((e) => HOMES[e.code].includes(equipment));
  const native = (e) => NATIVE[equipment].includes(e.code);
  const favs = favorites.filter((slug) => possible.some((e) => e.slug === slug));
  const rest = [...possible.filter(native), ...possible.filter((e) => !native(e))].map((e) => e.slug);
  return [...favs, ...rest.filter((slug) => !favs.includes(slug))];
};

// Lo que la app elige sola: no supone que tengas banco en casa ni mezcla versiones suaves.
const SOFT_TARGETS = new Set(Object.values(SOFT));
export const picksFor = (muscle, equipment, favorites = []) => optionsFor(muscle, equipment, favorites)
  .filter((slug) => favorites.includes(slug) || (!SOFT_TARGETS.has(slug) && !(equipment === 'dumbbell' && needsBench(slug))));
