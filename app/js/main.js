import { store } from './store.js';
import { startUpdates } from './updates.js';
import { localDate } from './core/state.js';
import { el, toast } from './ui/dom.js';
import * as welcome from './ui/welcome.js';
import * as today from './ui/today.js';
import * as progress from './ui/progress.js';
import * as settings from './ui/settings.js';
import * as workout from './ui/workout.js';

const SCREENS = { welcome, today, workout, progress, settings };
const NAV = [['today', 'Hoy'], ['progress', 'Progreso'], ['settings', 'Ajustes']];

const root = document.getElementById('screen');
const nav = document.getElementById('nav');
let state;
let screen = 'today';
let shownDate;

const paint = () => {
  const key = document.activeElement?.dataset?.key;
  const current = state.settings.setupDone ? screen : 'welcome';
  for (const s of Object.values(SCREENS)) s.leave?.();
  shownDate = localDate(new Date());
  root.replaceChildren();
  root.className = current;
  SCREENS[current].render(root, { state, update, navigate, rerender: paint, current: () => state, today: shownDate, exercises, store });
  nav.hidden = current === 'welcome' || current === 'workout';
  nav.replaceChildren(...NAV.map(([id, name]) => el('button', { 'aria-current': id === current ? 'page' : undefined, onclick: () => navigate(id) }, name)));
  if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
};

let updates;
let saved; // último historial que sí quedó guardado
let queue = Promise.resolve();
let pending = 0;

const recover = async (error) => {
  if (error.name === 'StaleError') {
    saved = await store.load().catch(() => saved);
    toast('Tu historial cambió en otra ventana. Ya está al día: repite el último toque.');
  } else toast('No se pudo guardar. Inténtalo otra vez o revisa el espacio del teléfono.');
};

// El cambio se aplica al instante y se guarda en orden, para que dos toques seguidos no se pisen.
// `change` es el historial nuevo o una función que lo calcula a partir del actual.
const update = (change, { repaint = true } = {}) => {
  state = typeof change === 'function' ? change(state) : change;
  const next = state;
  pending += 1;
  document.body.ariaBusy = 'true';
  if (repaint) paint();
  queue = queue.then(async () => {
    let ok = true;
    try { await store.save(next); saved = next; } catch (error) { ok = false; await recover(error); }
    pending -= 1;
    if (!pending) document.body.ariaBusy = null;
    if (!pending && state !== saved) { state = saved; paint(); }
    return ok;
  });
  return queue;
};

const navigate = (id) => {
  screen = id;
  paint();
  scrollTo(0, 0);
  if (id === 'today') updates.home();
};

document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !state || pending) return;
  const writing = [...root.querySelectorAll('input[type=text]')].some((i) => i.value);
  if (screen === 'today' && state.settings.setupDone && !writing) updates.home();
  updates.resume();
  if (await store.isStale().catch(() => false)) {
    state = saved = await store.load();
    paint();
  } else if (screen === 'today' && shownDate !== localDate(new Date())) paint();
});

const exercises = await fetch('data/exercises.json').then((r) => r.json());
state = saved = await store.load();
paint();
updates = startUpdates(() => pending > 0 || screen === 'workout');
