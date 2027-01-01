import { el, number, toast } from './dom.js';
import { lineChart } from './chart.js';
import { allSlugs, modeOf } from '../core/catalog.js';
import { completedDays } from '../core/schedule.js';
import { defaultIncrement, historyOf } from '../core/progression.js';
import { exerciseSeries, recordBodyWeight } from '../core/progress.js';
import { localDate } from '../core/state.js';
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

const bodyCard = ({ state, update }) => {
  const { unit } = state.settings;
  const input = el('input', { type: 'text', inputMode: 'decimal', class: 'short', autocomplete: 'off' });
  const points = state.bodyWeights.map((w) => ({ date: w.date, value: fromKg(w.kg, unit) }));
  return el('section', { class: 'card' },
    el('h2', {}, 'Peso corporal'),
    el('p', { class: 'muted' }, 'Opcional, una vez por semana. Sube y baja por muchas razones: mira la tendencia, no un solo día.'),
    points.length > 0 && lineChart(points, unit, 'Peso corporal'),
    el('form', {
      class: 'set-form',
      onsubmit: (e) => {
        e.preventDefault();
        const value = parseNumber(input.value);
        if (!value) { toast('Escribe un número mayor que cero.'); input.focus(); return; }
        update((s) => recordBodyWeight(s, localDate(new Date()), toKg(value, unit)));
      },
    }, el('label', {}, el('span', {}, `Tu peso esta semana (${unit})`), input), el('button', { type: 'submit' }, 'Guardar peso')));
};

export const render = (root, ctx) => {
  const days = completedDays(ctx.state);
  root.append(
    el('h1', {}, 'Progreso'),
    el('section', { class: 'card' }, el('p', { class: 'hero' }, String(days)), el('p', { class: 'muted' }, days === 1 ? 'día cumplido' : 'días cumplidos')),
    exerciseCard(ctx),
    bodyCard(ctx));
};
