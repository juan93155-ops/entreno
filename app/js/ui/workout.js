import { el, equipmentSelect, number, MEDICAL, PAIN, TYPE_NAMES } from './dom.js';
import { isBarbell, optionsFor, softOf, needsBench } from '../core/catalog.js';
import { prescribe } from '../core/progression.js';
import { parseNumber, toKg, fromKg } from '../core/units.js';
import { setItemEquipment, swapExercise, setSoft, logSet, undoSet, finishSession, discardSession } from '../core/session.js';

const REST_MS = 120000;
const view = { id: null, index: 0, extra: false, restEnds: null };
const urls = new Map();
let ticking;

const WHY = {
  weight: {
    first: 'Primera vez: elige un peso con el que te quedarían unas 3 repeticiones más.',
    same: 'Mismo peso. Intenta sumar alguna repetición.',
    up: 'La última vez completaste todo, así que hoy sube el peso.',
    stall: 'Bajamos un poco el peso para retomar impulso.',
    return: 'Hace más de tres semanas de este ejercicio. Vuelve con algo menos de peso.',
  },
  reps: {
    first: 'Primera vez: para cuando te quedarían unas 3 repeticiones más.',
    same: 'Intenta sumar alguna repetición.',
    harder: 'Ya dominas este nivel. Usa una banda más fuerte, más peso en la mochila o baja en 3 segundos.',
  },
  time: { first: 'Mantén la postura sin aguantar la respiración.', same: 'Intenta aguantar el tiempo completo en las tres series.', up: 'La última vez lo lograste: hoy 5 segundos más.' },
};

const weightLabel = (slug, unit, pair) => {
  if (isBarbell(slug) || slug.startsWith('ez-bar')) return `Peso en ${unit}, con la barra`;
  return pair ? `Peso en ${unit} de cada mancuerna` : `Peso en ${unit}`;
};

export const describeSet = (set, mode, unit) => {
  const amount = mode === 'time' ? `${number(set.amount)} s` : set.weightKg === null ? `${number(set.amount)} repeticiones` : number(set.amount);
  return set.weightKg === null ? amount : `${number(fromKg(set.weightKg, unit))} ${unit} × ${amount}`;
};

const restTimer = () => {
  const node = el('p', { class: 'rest-timer', role: 'timer' });
  const tick = () => {
    const left = Math.ceil((view.restEnds - Date.now()) / 1000);
    if (left > 0) { node.textContent = `Descanso ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; return; }
    node.textContent = 'Descanso terminado. Vamos con la siguiente serie.';
    clearInterval(ticking);
    navigator.vibrate?.(300);
  };
  ticking = setInterval(tick, 500);
  tick();
  return node;
};

const media = (slug, steps, store) => {
  const box = el('div', { class: 'media' });
  const show = (url) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const video = el('video', { muted: true, loop: true, playsInline: true, autoplay: !still, controls: still, 'aria-label': 'Animación del ejercicio', src: url });
    box.replaceChildren(video);
    steps.open = false;
  };
  if (urls.has(slug)) show(urls.get(slug));
  else store.getVideo(slug).then((blob) => {
    if (!blob) { box.replaceChildren(el('p', { class: 'muted' }, 'Carga los videos en Ajustes para ver la animación.')); return; }
    if (!urls.has(slug)) urls.set(slug, URL.createObjectURL(blob));
    show(urls.get(slug));
  }).catch(() => {});
  return box;
};

const PER_SIDE = new Set(['single-leg-glute-bridge', 'cable-low-single-arm-lateral-raise', 'dumbbell-single-arm-row', 'bayesian-curl', 'dumbbell-goblet-reverse-lunge', 'single-leg-standing-calf-raise', 'bodyweight-reverse-lunge', 'dead-bug']);

const setForm = ({ state, update, exercises }, item, plan) => {
  const { unit } = state.settings;
  const weighted = plan.mode === 'weight';
  const previous = item.sets.filter((s) => s.slug === item.slug).at(-1);
  const kg = previous?.weightKg ?? plan.weightKg;
  const weight = el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: kg === null ? '' : number(fromKg(kg, unit)) });
  const amount = el('input', { type: 'text', inputMode: 'numeric', autocomplete: 'off', 'data-key': 'amount' });
  const error = el('p', { class: 'error', role: 'alert' });
  return el('form', {
    class: 'set-form',
    onsubmit: (event) => {
      event.preventDefault();
      const done = parseNumber(amount.value);
      const load = weighted ? parseNumber(weight.value) : null;
      const bad = weighted && load === null ? weight : done === null || done < 1 || !Number.isInteger(done) ? amount : null;
      if (bad) { error.textContent = 'Escribe un número válido en cada casilla.'; bad.focus(); return; }
      // Si no tocó el peso sugerido, se guarda exacto y no redondeado.
      const exact = kg !== null && weight.value === number(fromKg(kg, unit)) ? kg : toKg(load, unit);
      view.restEnds = state.active.kind === 'full' ? Date.now() + REST_MS : null;
      view.extra = false;
      update(logSet(state, view.index, { weightKg: weighted ? exact : null, amount: done }));
    },
  },
  weighted && el('label', {}, el('span', {}, weightLabel(item.slug, unit, exercises[item.slug].pair)), weight),
  el('label', {}, el('span', {}, plan.mode === 'time' ? 'Segundos' : PER_SIDE.has(item.slug) ? 'Repeticiones por lado' : 'Repeticiones'), amount),
  error,
  el('button', { class: 'primary', type: 'submit' }, 'Guardar serie'));
};

export const leave = () => clearInterval(ticking);

export const render = (root, ctx) => {
  const { state, update, navigate, rerender, exercises, store } = ctx;
  const { active, settings } = state;
  if (!active) { queueMicrotask(() => navigate('today')); return; }
  const wanted = active.kind === 'short' ? 1 : 3;
  if (view.id !== active.id) {
    const pending = active.items.findIndex((i) => i.sets.length < wanted);
    Object.assign(view, { id: active.id, index: pending < 0 ? active.items.length - 1 : pending, extra: false, restEnds: null });
  }
  const item = active.items[view.index];
  const plan = prescribe(item.slug, state.sessions, { today: active.date, unit: settings.unit, increments: state.increments });
  const info = exercises[item.slug];
  const taken = active.items.filter((_, i) => i !== view.index).map((i) => i.slug);
  const possible = optionsFor(item.muscle, item.equipment, state.favorites[item.muscle]).filter((slug) => !taken.includes(slug));
  const others = possible.includes(item.slug) ? possible : [item.slug, ...possible];
  const complete = item.sets.length >= wanted && !view.extra;
  const last = view.index === active.items.length - 1;
  const go = (index) => { Object.assign(view, { index, extra: false, restEnds: null }); rerender(); scrollTo(0, 0); };
  const finish = async () => { if (await update(finishSession(state))) navigate('today'); };
  const discard = async () => {
    if (confirm('¿Descartar este entreno? Se borrarán sus series.') && await update(discardSession(state))) navigate('today');
  };

  const range = plan.mode === 'time' ? `${plan.max} segundos` : `${plan.min} a ${plan.max} repeticiones`;
  const load = plan.weightKg === null ? '' : ` con ${number(fromKg(plan.weightKg, settings.unit))} ${settings.unit}`;
  const steps = el('details', { open: true }, el('summary', {}, 'Cómo se hace'), el('ol', {}, info.instructions.map((t) => el('li', {}, t))));
  const next = last
    ? el('button', { class: complete ? 'primary' : '', onclick: finish }, 'Terminar entreno')
    : el('button', { class: complete ? 'primary' : '', onclick: () => go(view.index + 1) }, 'Siguiente');

  root.append(
    el('header', { class: 'row' },
      el('p', { class: 'muted' }, `${TYPE_NAMES[active.type]}${active.kind === 'short' ? ' de 5 minutos' : ''}, ejercicio ${view.index + 1} de ${active.items.length}`),
      el('button', { class: 'quiet', onclick: () => navigate('today') }, 'Salir')),
    el('h1', {}, info.name),
    media(item.slug, steps, store),
    el('section', { class: 'card' },
      el('p', { class: 'target' }, `${wanted} ${wanted === 1 ? 'serie' : 'series'} de ${range}${load}`),
      el('p', { class: 'muted' }, WHY[plan.mode][plan.reason]),
      item.sets.length > 0 && el('ol', { class: 'sets' }, item.sets.map((s) => {
        const mode = s.slug === 'front-plank' ? 'time' : 'reps';
        return el('li', {}, `${s.slug === item.slug ? '' : `${exercises[s.slug].name}: `}${describeSet(s, mode, settings.unit)}`);
      })),
      complete ? el('p', { class: 'complete' }, 'Ejercicio completo') : setForm(ctx, item, plan),
      view.restEnds && !(complete && last) && restTimer(),
      item.sets.length > 0 && el('div', { class: 'pair' },
        el('button', { class: 'quiet', onclick: () => { view.restEnds = null; update(undoSet(state, view.index)); } }, 'Deshacer última serie'),
        complete && el('button', { class: 'quiet', onclick: () => { view.extra = true; rerender(); } }, 'Otra serie'))),
    el('div', { class: 'pair' },
      view.index > 0 && el('button', { onclick: () => go(view.index - 1) }, 'Anterior'),
      next),
    el('section', { class: 'card' },
      el('label', { class: 'stack' }, el('span', {}, 'Cambiar ejercicio'),
        el('select', { 'data-key': 'swap', onchange: (e) => update(swapExercise(state, view.index, e.target.value)) },
          others.map((slug) => el('option', { value: slug, selected: slug === item.slug }, `${exercises[slug].name}${item.equipment === 'dumbbell' && needsBench(slug) ? ' (con banco)' : ''}`)))),
      active.kind === 'full' && el('div', { class: 'row' }, el('span', {}, 'Equipo'), equipmentSelect(item.muscle, item.equipment, (eq) => update(setItemEquipment(state, view.index, eq)))),
      item.hard ? el('button', { onclick: () => update(setSoft(state, view.index, false)) }, 'Volver a la versión normal')
        : softOf(item.slug) && el('button', { onclick: () => update(setSoft(state, view.index, true)) }, 'Versión suave'),
      settings.music && el('a', { class: 'button', href: settings.music, target: '_blank', rel: 'noopener' }, 'Abrir mi música'),
      steps,
      el('p', { class: 'notice' }, PAIN, settings.injury && ` ${MEDICAL}`)),
    el('button', { class: 'quiet', onclick: discard }, 'Descartar entreno'),
  );
};
