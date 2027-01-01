const MUSCLES = ['legs', 'chest', 'back', 'posterior', 'shoulders', 'pull', 'core'];

export const initialState = () => ({
  version: 1,
  settings: { unit: 'kg', liftDays: [1, 3, 5], walkDays: [4], longDays: [], injury: false, setupDone: false },
  equipment: Object.fromEntries(MUSCLES.map((m) => [m, 'gym'])),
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

const pad = (n) => String(n).padStart(2, '0');
export const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const toggle = (list, value) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export const toggleGoal = (state, date, id) => ({
  ...state, foodLog: { ...state.foodLog, [date]: toggle(state.foodLog[date] ?? [], id) },
});

export const toggleWalk = (state, date) => ({ ...state, walks: toggle(state.walks, date) });
