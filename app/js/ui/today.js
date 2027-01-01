import { el, check, equipmentSelect, longDate, parseDate, DAYS, WEEK, MUSCLES, MEDICAL, TYPE_NAMES } from './dom.js';
import { weighForm } from './forms.js';
import { TYPES, MAX_COUNT, picksFor } from '../core/catalog.js';
import { todayPlan } from '../core/schedule.js';
import { planSession, startSession, setCount, setEquipment } from '../core/session.js';
import { backupDue } from '../core/backup.js';
import { toggleGoal, toggleWalk, localDate } from '../core/state.js';

// Lo elegido para hoy: si se adelantan las pesas y qué tipo de sesión.
const view = { date: null, advanced: false, type: null };

const weekStrip = (state, today) => {
  const now = parseDate(today);
  const offset = WEEK.indexOf(now.getDay());
  return el('ol', { class: 'week', 'aria-label': 'Tu semana' }, WEEK.map((day, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() + i - offset);
    const date = localDate(d);
    const plan = todayPlan(state, date);
    const done = plan.doneToday || state.walks.includes(date);
    const label = { lift: 'Pesas', walk: 'Caminata', rest: 'Descanso' }[plan.kind];
    return el('li', { class: `${plan.kind}${done ? ' done' : ''}`, 'aria-current': date === today ? 'date' : undefined, 'aria-label': `${DAYS[day]}: ${label}${done ? ', hecho' : ''}` },
      el('span', {}, DAYS[day].slice(0, 2)), el('i', {}));
  }));
};

const start = async ({ state, update, navigate, today }, type, kind) => {
  Object.assign(view, { advanced: false, type: null });
  await update(startSession(state, today, type, kind));
  navigate('workout');
};

const chooseCard = ({ state, rerender }, plan) => el('section', { class: 'card feature' },
  el('h2', {}, '¿Qué quieres entrenar hoy?'),
  plan.liftedYesterday && el('p', { class: 'notice' }, 'Ayer hiciste pesas. Si puedes, descansa hoy.'),
  state.settings.injury && el('p', { class: 'notice' }, MEDICAL),
  Object.entries(TYPES).map(([type, muscles]) => el('button', {
    class: `choice${plan.next === type ? ' suggested' : ''}`, onclick: () => { view.type = type; rerender(); },
  },
  el('strong', {}, TYPE_NAMES[type]),
  el('span', {}, type === 'legs' ? 'Opcional' : muscles.filter((m) => m !== 'core').map((m) => MUSCLES[m].toLowerCase()).join(', ')),
  plan.next === type && el('span', { class: 'tag' }, 'Te lo sugiero'))));

const muscleRow = ({ state, update, exercises }, plan, muscle) => {
  const picked = plan.filter((i) => i.muscle === muscle);
  const equipment = state.equipment[muscle];
  const limit = Math.min(MAX_COUNT, picksFor(muscle, equipment, state.favorites[muscle]).length);
  const change = (by) => update((s) => setCount(s, muscle, picked.length + by));
  const name = MUSCLES[muscle].toLowerCase();
  return el('div', { class: 'muscle' },
    el('div', { class: 'row' },
      el('h3', {}, MUSCLES[muscle]),
      el('div', { class: 'stepper' },
        el('button', { 'aria-label': `Quitar un ejercicio de ${name}`, 'data-key': `less-${muscle}`, disabled: picked.length === 0, onclick: () => change(-1) }, '−'),
        el('output', { 'aria-label': `Ejercicios de ${name}` }, String(picked.length)),
        el('button', { 'aria-label': `Añadir un ejercicio de ${name}`, 'data-key': `more-${muscle}`, disabled: picked.length >= limit, onclick: () => change(1) }, '+'))),
    picked.length > 0 && el('div', { class: 'row' }, el('span', { class: 'muted' }, '¿Con qué entrenas?'), equipmentSelect(muscle, equipment, (eq) => update((s) => setEquipment(s, muscle, eq)))),
    picked.length > 0 && el('ul', { class: 'muted small' }, picked.map((i) => el('li', {}, exercises[i.slug].name))),
    picked.length > 0 && picked.length === limit && limit < MAX_COUNT && el('p', { class: 'muted small' }, 'No hay más ejercicios con este equipo.'));
};

const planCard = (ctx) => {
  const { state, rerender } = ctx;
  const { type } = view;
  const plan = planSession(state, type);
  return el('section', { class: 'card' },
    el('h2', {}, TYPE_NAMES[type]),
    el('p', { class: 'muted' }, 'Elige cuántos ejercicios haces de cada músculo.'),
    TYPES[type].map((m) => muscleRow(ctx, plan, m)),
    el('button', { class: 'primary', disabled: plan.length === 0, onclick: () => start(ctx, type, 'full') }, plan.length === 1 ? 'Empezar con 1 ejercicio' : `Empezar con ${plan.length} ejercicios`),
    el('button', { onclick: () => start(ctx, type, 'short') }, 'Hoy solo 5 min'),
    el('button', { class: 'quiet', onclick: () => { view.type = null; rerender(); } }, 'Volver a elegir'));
};

const activeCard = ({ state, navigate }) => {
  const sets = state.active.items.reduce((n, i) => n + i.sets.length, 0);
  return el('section', { class: 'card feature' },
    el('h2', {}, `${TYPE_NAMES[state.active.type]}${state.active.kind === 'short' ? ' de 5 minutos' : ''} a medias`),
    el('p', { class: 'muted' }, sets === 1 ? 'Llevas 1 serie guardada.' : `Llevas ${sets} series guardadas.`),
    el('button', { class: 'primary', onclick: () => navigate('workout') }, 'Continuar'));
};

const restCard = (ctx, plan) => {
  const { state, today, rerender, update } = ctx;
  const walk = plan.kind === 'walk';
  const next = plan.next ?? 'push';
  return el('section', { class: 'card feature' },
    el('h2', {}, plan.doneToday ? 'Hecho por hoy' : walk ? 'Caminata opcional' : 'Descanso'),
    el('p', { class: 'muted' }, plan.doneToday ? (plan.next ? `La próxima vez te sugiero ${TYPE_NAMES[plan.next]}.` : 'Buen trabajo.')
      : walk ? 'Camina a tu ritmo, lo que te apetezca.' : plan.long ? 'Turno largo. Hoy la meta es comer bien en el restaurante.' : 'Tu cuerpo se hace fuerte descansando.'),
    walk && check('Ya caminé', state.walks.includes(today), () => update(toggleWalk(state, today))),
    !plan.doneToday && el('button', { onclick: () => start(ctx, next, 'short') }, `Hoy solo 5 min de ${TYPE_NAMES[next]}`),
    el('button', { class: 'quiet', onclick: () => { view.advanced = true; rerender(); } }, plan.doneToday ? 'Entrenar otra vez' : 'Entrenar hoy'));
};

export const render = (root, ctx) => {
  const { state, update, today, navigate } = ctx;
  const plan = todayPlan(state, today);
  if (view.date !== today) Object.assign(view, { date: today, advanced: false, type: null });
  const lifting = view.advanced || (plan.kind === 'lift' && !plan.doneToday);
  const main = state.active ? activeCard(ctx)
    : !lifting ? restCard(ctx, plan)
      : view.type ? planCard(ctx) : chooseCard(ctx, plan);
  const eaten = state.foodLog[today] ?? [];
  root.append(...[
    el('header', {}, el('h1', {}, DAYS[parseDate(today).getDay()]), el('p', { class: 'muted' }, longDate(today))),
    weekStrip(state, today),
    main,
    el('section', { class: 'card' },
      el('h2', {}, 'Comida'),
      plan.goals.length ? plan.goals.map((g) => check(g.text, eaten.includes(g.id), () => update(toggleGoal(state, today, g.id)), `goal-${g.id}`))
        : el('p', { class: 'muted' }, 'No tienes metas. Puedes añadirlas en Ajustes.')),
    plan.weigh && el('section', { class: 'card' }, el('h2', {}, 'Tu peso de la semana'), el('p', { class: 'muted' }, 'Mejor por la mañana, antes de desayunar.'), weighForm(ctx)),
    backupDue(state, today) && el('section', { class: 'card' },
      el('p', {}, 'Hace más de un mes que no guardas un respaldo de tu historial.'),
      el('button', { onclick: () => navigate('settings') }, 'Ir a Ajustes')),
  ].filter(Boolean));
};
