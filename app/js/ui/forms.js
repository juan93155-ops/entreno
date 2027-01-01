// Piezas compartidas por la bienvenida, Ajustes, Progreso y Hoy.
import { el, dayPicker, number, toast, DAYS, WEEK, EQUIPMENT } from './dom.js';
import { exercisesOf, mainEquipment, needsBench } from '../core/catalog.js';
import { proposeDays, toggleFavorite, localDate } from '../core/state.js';
import { recordBodyWeight } from '../core/progress.js';
import { bmi, goalError, minGoalKg, validHeight, validWeight, weeksTo } from '../core/profile.js';
import { parseNumber, toKg, fromKg } from '../core/units.js';

const DAY_TYPES = { free: 'Libre', early: 'Entro por la mañana', late: 'Entro por la tarde', long: 'Turno largo' };
const names = (days) => days.length ? WEEK.filter((d) => days.includes(d)).map((d) => DAYS[d].toLowerCase()).join(', ') : 'ninguno';

export const weekEditor = (settings, set) => [
  el('div', { class: 'week-editor' }, WEEK.map((d) => el('label', { class: 'row' }, el('span', {}, DAYS[d]),
    el('select', {
      'aria-label': DAYS[d], 'data-key': `day-${d}`,
      onchange: (e) => { const dayTypes = settings.dayTypes.map((t, i) => (i === d ? e.target.value : t)); set({ dayTypes, ...proposeDays(dayTypes) }); },
    }, Object.entries(DAY_TYPES).map(([id, name]) => el('option', { value: id, selected: id === settings.dayTypes[d] }, name)))))),
  el('p', { role: 'status' }, `Te propongo pesas: ${names(settings.liftDays)}.`),
  dayPicker('Días de pesas', 'lift', settings.liftDays, (liftDays) => set({ liftDays })),
  dayPicker('Días de caminata', 'walk', settings.walkDays, (walkDays) => set({ walkDays })),
];

const input = (value, key, label) => el('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', class: 'short', value: value === null ? '' : number(value), 'data-key': key, 'aria-label': label });

const CM_PER_INCH = 2.54;

// Devuelve los campos de altura y una función que lee centímetros (o null si no valen).
export const heightField = (cm, unit) => {
  if (unit === 'kg') {
    const field = input(cm === null ? null : Math.round(cm), 'height', 'Altura en centímetros');
    return { node: el('label', { class: 'row' }, el('span', {}, 'Altura (cm)'), field), read: () => { const v = parseNumber(field.value); return v !== null && validHeight(v) ? v : null; } };
  }
  const inches = cm === null ? null : Math.round(cm / CM_PER_INCH);
  const feet = input(inches === null ? null : Math.floor(inches / 12), 'height', 'Altura, pies');
  const rest = input(inches === null ? null : inches % 12, 'height-in', 'Altura, pulgadas');
  return {
    node: el('div', { class: 'row' }, el('span', {}, 'Altura (pies y pulgadas)'), el('span', { class: 'two' }, feet, rest)),
    read: () => {
      const f = parseNumber(feet.value); const i = parseNumber(rest.value || '0');
      const v = f === null || i === null || i >= 12 ? null : (f * 12 + i) * CM_PER_INCH;
      return v !== null && validHeight(v) ? v : null;
    },
  };
};

export const weightField = (kg, unit, label, key) => {
  const text = kg === null ? null : fromKg(kg, unit);
  const field = input(text, key, `${label} (${unit})`);
  return {
    node: el('label', { class: 'row' }, el('span', {}, `${label} (${unit})`), field),
    empty: () => !field.value.trim(),
    // Si no se tocó, devuelve el valor exacto y no el redondeado.
    read: () => { if (kg !== null && field.value === number(text)) return kg; const v = parseNumber(field.value); return v === null ? null : toKg(v, unit); },
  };
};

export const goalMessage = (goalKg, heightCm, unit) => {
  const error = goalKg === null ? 'range' : goalError(goalKg, heightCm);
  if (error === 'low') {
    const min = unit === 'kg' ? minGoalKg(heightCm) : Math.ceil(minGoalKg(heightCm) / toKg(1, 'lb'));
    return `Esa meta queda por debajo de un peso sano para tu altura. Elige ${min} ${unit} o más.`;
  }
  return error ? 'Escribe un peso válido.' : null;
};

export const paceText = (nowKg, goalKg) => {
  const weeks = weeksTo(nowKg, goalKg);
  if (!weeks) return null;
  return `A un ritmo sano, entre ${weeks.min} y ${weeks.max} ${weeks.max === 1 ? 'semana' : 'semanas'}.`;
};

export const bmiText = (kg, cm) => `IMC ${number(bmi(kg, cm))}. En adultos, la referencia es de 18,5 a 24,9, pero no distingue músculo de grasa.`;

export const weighForm = ({ state, update }) => {
  const field = weightField(null, state.settings.unit, 'Tu peso esta semana', 'weigh');
  return el('form', {
    class: 'set-form',
    onsubmit: (e) => {
      e.preventDefault();
      const kg = field.read();
      if (kg === null || !validWeight(kg)) { toast('Escribe un peso válido.'); return; }
      update((s) => {
        const date = localDate(new Date());
        return recordBodyWeight({ ...s, profile: { ...s.profile, start: s.profile.start ?? { date, kg } } }, date, kg);
      });
    },
  }, field.node, el('button', { type: 'submit' }, 'Guardar peso'));
};

export const favoritesList = (state, update, exercises, muscle) => {
  const chosen = state.favorites[muscle] ?? [];
  return el('div', { class: 'favorites' }, exercisesOf(muscle).map((slug) => el('label', { class: 'favorite' },
    el('input', { type: 'checkbox', checked: chosen.includes(slug), 'data-key': `fav-${slug}`, onchange: () => update((s) => toggleFavorite(s, muscle, slug)) }),
    el('span', { class: 'star', 'aria-hidden': 'true' }),
    el('span', {}, exercises[slug].name, el('small', { class: 'muted' }, `${EQUIPMENT[mainEquipment(slug)]}${needsBench(slug) ? ' y banco' : ''}`)))));
};
