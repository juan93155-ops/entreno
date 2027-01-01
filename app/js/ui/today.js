import { el, check, equipmentSelect, longDate, parseDate, DAYS, WEEK, MUSCLES, MEDICAL } from './dom.js';
import { SESSIONS } from '../core/catalog.js';
import { todayPlan } from '../core/schedule.js';
import { startSession, setEquipment } from '../core/session.js';
import { backupDue } from '../core/backup.js';
import { toggleGoal, toggleWalk, localDate } from '../core/state.js';

let advanced = null; // fecha en la que se pidió adelantar las pesas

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
      el('span', {}, DAYS[day].slice(0, 2)), el('i', {}, done ? '✓' : ''));
  }));
};

const liftCard = ({ state, update, navigate, today }, plan) => {
  const start = async (kind) => { advanced = null; await update(startSession(state, today, kind)); navigate('workout'); };
  return el('section', { class: 'card' },
    el('h2', {}, `Pesas ${plan.next}`),
    el('p', { class: 'muted' }, 'De 45 a 60 minutos. ¿Con qué entrenas cada músculo?'),
    plan.liftedYesterday && el('p', { class: 'notice' }, 'Ayer hiciste pesas. Si puedes, descansa hoy.'),
    state.settings.injury && el('p', { class: 'notice' }, MEDICAL),
    SESSIONS[plan.next].filter((m) => m !== 'core').map((m) =>
      equipmentSelect(m, state.equipment[m], (eq) => update(setEquipment(state, m, eq)))),
    el('p', { class: 'row muted' }, el('span', {}, MUSCLES.core), el('span', {}, 'Plancha')),
    el('button', { class: 'primary', onclick: () => start('full') }, 'Empezar'),
    el('button', { onclick: () => start('short') }, 'Hoy solo 5 min'));
};

const activeCard = ({ state, navigate }) => {
  const sets = state.active.items.reduce((n, i) => n + i.sets.length, 0);
  return el('section', { class: 'card' },
    el('h2', {}, state.active.kind === 'short' ? 'Entreno de 5 minutos a medias' : `Pesas ${state.active.type} a medias`),
    el('p', { class: 'muted' }, sets === 1 ? 'Llevas 1 serie guardada.' : `Llevas ${sets} series guardadas.`),
    el('button', { class: 'primary', onclick: () => navigate('workout') }, 'Continuar'));
};

const restCard = (ctx, plan) => {
  const { state, today, rerender, update, navigate } = ctx;
  const walk = plan.kind === 'walk';
  return el('section', { class: 'card' },
    el('h2', {}, plan.doneToday ? 'Hecho por hoy' : walk ? 'Caminata opcional' : 'Descanso'),
    el('p', { class: 'muted' }, plan.doneToday ? `La próxima vez tocan pesas ${plan.next}.`
      : walk ? 'Camina a tu ritmo, lo que te apetezca.' : plan.long ? 'Turno largo. Hoy la meta es comer bien en el restaurante.' : 'Tu cuerpo se hace fuerte descansando.'),
    walk && check('Ya caminé', state.walks.includes(today), () => update(toggleWalk(state, today))),
    !plan.doneToday && el('button', { onclick: async () => { await update(startSession(state, today, 'short')); navigate('workout'); } }, 'Hoy solo 5 min'),
    el('button', { class: 'quiet', onclick: () => { advanced = today; rerender(); } }, `Adelantar pesas ${plan.next}`));
};

export const render = (root, ctx) => {
  const { state, update, today, navigate } = ctx;
  const plan = todayPlan(state, today);
  const main = state.active ? activeCard(ctx)
    : advanced === today || (plan.kind === 'lift' && !plan.doneToday) ? liftCard(ctx, plan)
      : restCard(ctx, plan);
  const eaten = state.foodLog[today] ?? [];
  root.append(...[
    el('header', {}, el('h1', {}, DAYS[parseDate(today).getDay()]), el('p', { class: 'muted' }, longDate(today))),
    weekStrip(state, today),
    main,
    el('section', { class: 'card' },
      el('h2', {}, 'Comida'),
      plan.goals.length ? plan.goals.map((g) => check(g.text, eaten.includes(g.id), () => update(toggleGoal(state, today, g.id)), `goal-${g.id}`))
        : el('p', { class: 'muted' }, 'No tienes metas. Puedes añadirlas en Ajustes.')),
    backupDue(state, today) && el('section', { class: 'card' },
      el('p', {}, 'Hace más de un mes que no guardas un respaldo de tu historial.'),
      el('button', { onclick: () => navigate('settings') }, 'Ir a Ajustes')),
  ].filter(Boolean));
};
