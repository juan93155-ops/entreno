import { el, equipmentSelect, number, MEDICAL, PAIN, TYPE_NAMES } from './dom.js';
import { isBarbell, isHeavy, optionsFor, softOf, needsBench } from '../core/catalog.js';
import { prescribe, nextSet, warmup } from '../core/progression.js';
import { parseNumber, toKg, fromKg } from '../core/units.js';
import { setItemEquipment, swapExercise, setSoft, logSet, undoSet, finishSession, discardSession } from '../core/session.js';

const restMs = (plan) => (plan.mode === 'weight' && plan.max === 6 ? 180000 : 120000);
const view = { id: null, index: 0, extra: false, restEnds: null };
const urls = new Map();
let ticking;

const WHY = {
  weight: {
    first: 'Primera vez: hoy buscamos tu peso. Anota la serie y la app te dirá si subir o bajar.',
    same: 'Mismo peso. Intenta sumar alguna repetición.',
    up: 'La última vez completaste todo, así que hoy sube el peso.',
    heavy: 'La última vez pesaba demasiado para estas repeticiones, así que hoy baja.',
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

const HINTS = {
  keep: () => 'Buen peso: usa el mismo.',
  up: (plan, kg) => `Hiciste más de ${plan.max}: para la siguiente serie sube a ${kg}.`,
  down: (plan, kg) => `No llegaste a ${plan.min}: para la siguiente serie baja a ${kg}.`,
};

const weightHelp = (plan, slug) => {
  const how = isBarbell(slug) ? 'Anota el total, con la barra incluida. Muchas barras de gimnasio pesan 20 kg (45 lb).' : 'Anota lo que marca la máquina o una sola mancuerna.';
  return el('details', { open: plan.reason === 'first' }, el('summary', {}, '¿Qué peso uso?'),
    el('ol', {},
      el('li', {}, `Empieza ligero y haz entre ${plan.min} y ${plan.max} repeticiones con buena técnica.`),
      el('li', {}, 'Para cuando sientas que solo podrías hacer 1 o 2 más.'),
      el('li', {}, `Si no llegas a ${plan.min}, es mucho peso. Si pasas de ${plan.max}, es poco.`),
      el('li', {}, `Usa el mismo peso en las 3 series. Cuando hagas ${plan.max} en las tres, la próxima vez la app te lo sube.`)),
    el('p', { class: 'muted small' }, how),
    isHeavy(slug) && plan.max === 6 && el('p', { class: 'muted small' }, 'Con barra, usa los seguros o pide ayuda a alguien.'));
};

const warmupList = (slug, plan, kg, unit) => {
  const list = kg === null || plan.reason === 'first' ? [] : warmup(slug, plan, kg, unit);
  if (!list.length) return null;
  return el('div', {}, el('strong', {}, 'Primero, sube poco a poco (no se anota)'),
    el('ul', { class: 'muted' }, list.map((s) => el('li', {}, `${number(fromKg(s.weightKg, unit))} ${unit} × ${s.amount} repeticiones`))));
};

const PER_SIDE = new Set(['single-leg-glute-bridge', 'cable-low-single-arm-lateral-raise', 'dumbbell-single-arm-row', 'bayesian-curl', 'dumbbell-goblet-reverse-lunge', 'single-leg-standing-calf-raise', 'bodyweight-reverse-lunge', 'dead-bug']);

const setForm = ({ state, update, exercises }, item, plan) => {
  const { unit } = state.settings;
  const weighted = plan.mode === 'weight';
  const previous = item.sets.filter((s) => s.slug === item.slug).at(-1);
  const advice = weighted && previous ? nextSet(plan, previous, { unit, increments: state.increments }) : null;
  const kg = advice?.weightKg ?? plan.weightKg;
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
      view.restEnds = state.active.kind === 'full' ? Date.now() + restMs(plan) : null;
      view.extra = false;
      update(logSet(state, view.index, { weightKg: weighted ? exact : null, amount: done }));
    },
  },
  el('h2', {}, item.sets.length < 3 && state.active.kind === 'full' ? `Serie ${item.sets.length + 1} de 3` : `Serie ${item.sets.length + 1}`),
  advice && el('p', { class: 'hint', role: 'status' }, HINTS[advice.hint](plan, `${number(fromKg(kg, unit))} ${unit}`)),
  weighted && el('label', {}, el('span', {}, weightLabel(item.slug, unit, exercises[item.slug].pair)), weight),
  el('label', {}, el('span', {}, plan.mode === 'time' ? 'Segundos que aguantaste' : PER_SIDE.has(item.slug) ? 'Repeticiones que hiciste por lado' : 'Repeticiones que hiciste'), amount),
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
  const plan = prescribe(item.slug, state.sessions, { today: active.date, unit: settings.unit, increments: state.increments, injury: settings.injury });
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
  const load = plan.weightKg === null ? '' : `${plan.reason === 'first' ? ', empezando' : ''} con ${number(fromKg(plan.weightKg, settings.unit))} ${settings.unit}`;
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
      !item.sets.length && plan.mode === 'weight' && (plan.max === 6 || active.items.findIndex((i) => i.muscle === item.muscle) === view.index)
        && warmupList(item.slug, plan, plan.weightKg, settings.unit),
      item.sets.length > 0 && el('ol', { class: 'sets' }, item.sets.map((s) => {
        const mode = s.slug === 'front-plank' ? 'time' : 'reps';
        return el('li', {}, `${s.slug === item.slug ? '' : `${exercises[s.slug].name}: `}${describeSet(s, mode, settings.unit)}`);
      })),
      complete ? el('p', { class: 'complete' }, 'Ejercicio completo') : setForm(ctx, item, plan),
      plan.mode === 'weight' && !complete && weightHelp(plan, item.slug),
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
