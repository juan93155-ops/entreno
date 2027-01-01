import { el, number, toast } from './dom.js';
import { lineChart } from './chart.js';
import { allSlugs, modeOf } from '../core/catalog.js';
import { completedDays } from '../core/schedule.js';
import { defaultIncrement, historyOf } from '../core/progression.js';
import { exerciseSeries } from '../core/progress.js';
import { weightSummary } from '../core/profile.js';
import { weighForm, bmiText } from './forms.js';
import { parseNumber, toKg, fromKg } from '../core/units.js';

let chosen = null;

const exerciseCard = ({ state, update, exercises, rerender }) => {
  const { unit } = state.settings;
  const used = allSlugs().filter((slug) => historyOf(slug, state.sessions).length);
  if (!used.length) return el('section', { class: 'card' }, el('h2', {}, 'Ejercicios'), el('p', { class: 'muted' }, 'Aquí verás cómo avanzas después de tu primer entreno.'));
  if (!used.includes(chosen)) chosen = used[0];
  const mode = modeOf(chosen);
  const points = exerciseSeries(chosen, state.sessions).map((p) => ({ ...p, value: mode === 'weight' ? fromKg(p.value, unit) : p.value }));
  const label = { weight: unit, reps: 'repeticiones', time: 'segundos' }[mode];
  const step = state.increments[chosen] ?? defaultIncrement(chosen, unit);
  return el('section', { class: 'card' },
    el('h2', {}, 'Ejercicios'),
    el('select', { 'aria-label': 'Ejercicio', 'data-key': 'exercise', onchange: (e) => { chosen = e.target.value; rerender(); } },
      used.map((slug) => el('option', { value: slug, selected: slug === chosen }, exercises[slug].name))),
    lineChart(points, label, exercises[chosen].name),
    mode === 'weight' && el('label', { class: 'row' },
      el('span', {}, `Cuánto sube cada vez (${unit})`),
      el('input', {
        type: 'text', inputMode: 'decimal', class: 'short', value: number(fromKg(step, unit)),
        onchange: (e) => {
          const value = parseNumber(e.target.value);
          if (!value) { toast('Escribe un número mayor que cero.'); e.target.value = number(fromKg(step, unit)); return; }
          const slug = chosen;
          update((s) => ({ ...s, increments: { ...s.increments, [slug]: toKg(value, unit) } }), { repaint: false });
        },
      })));
};

const bodyCard = (ctx) => {
  const { state, navigate } = ctx;
  const { unit } = state.settings;
  const show = (kg) => `${number(fromKg(kg, unit))} ${unit}`;
  const points = state.bodyWeights.map((w) => ({ date: w.date, value: fromKg(w.kg, unit) }));
  const sum = weightSummary(state);
  const stats = sum && [['Inicio', show(sum.start)], ['Ahora', show(sum.now)], ...(sum.goal === null ? [] : [['Meta', show(sum.goal)], ['Falta', sum.reached ? 'Nada' : show(sum.left)]])];
  return el('section', { class: 'card' },
    el('h2', {}, 'Peso corporal'),
    stats && el('dl', { class: 'stats' }, stats.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))),
    sum?.reached && el('p', { class: 'complete' }, 'Llegaste a tu meta.'),
    points.length > 0 && lineChart(points, unit, 'Peso corporal', sum?.goal ? fromKg(sum.goal, unit) : null),
    el('p', { class: 'muted' }, 'Sube y baja por muchas razones: mira la tendencia, no un solo día.'),
    sum?.bmi && el('p', { class: 'muted small' }, bmiText(sum.now, state.profile.heightCm)),
    weighForm(ctx),
    (!state.profile.heightCm || state.profile.goalKg === null) && el('button', { class: 'quiet', onclick: () => navigate('settings') }, 'Poner mi altura y mi meta'));
};

export const render = (root, ctx) => {
  const days = completedDays(ctx.state);
  root.append(
    el('h1', {}, 'Progreso'),
    el('section', { class: 'card feature' }, el('p', { class: 'hero' }, String(days)), el('p', { class: 'muted' }, days === 1 ? 'día cumplido' : 'días cumplidos')),
    bodyCard(ctx),
    exerciseCard(ctx));
};
