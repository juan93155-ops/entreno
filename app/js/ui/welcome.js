import { el, check, unitPicker, MUSCLES, MEDICAL } from './dom.js';
import { weekEditor, heightField, weightField, goalMessage, paceText, bmiText, favoritesList } from './forms.js';
import { MUSCLE_IDS } from '../core/catalog.js';
import { validWeight } from '../core/profile.js';
import { recordBodyWeight } from '../core/progress.js';
import { localDate } from '../core/state.js';

const FAVORITES = MUSCLE_IDS.filter((m) => m !== 'core');
let step = 0;
let draft = {}; // medidas escritas y aún sin guardar

const week = ({ state }, set) => ({
  title: state.sessions.length ? 'Actualicemos tus datos' : 'Empecemos',
  intro: state.sessions.length ? 'Tu historial sigue aquí. ¿Cómo es tu semana?' : '¿Cómo es tu semana?',
  body: [el('section', { class: 'card' }, weekEditor(state.settings, set))],
});

const measures = (ctx, set, error) => {
  const { state, update, go } = ctx;
  const { settings, profile, bodyWeights } = state;
  const height = heightField(draft.cm ?? profile.heightCm, settings.unit);
  const last = bodyWeights.at(-1)?.kg ?? null;
  const weight = weightField(draft.kg ?? last, settings.unit, 'Peso hoy', 'weight');
  const keep = (change) => { draft = { cm: height.read(), kg: weight.read() }; set(change); };
  return {
    title: 'Tus medidas',
    intro: 'Se guardan solo en este teléfono y en los respaldos que hagas.',
    body: [el('section', { class: 'card' },
      unitPicker(settings.unit, (unit) => keep({ unit })), height.node, weight.node,
      check('Tengo una lesión o condición médica', settings.injury, (injury) => keep({ injury })),
      settings.injury && el('p', { class: 'notice' }, MEDICAL))],
    skip: 'Ahora no',
    next: () => {
      const cm = height.read(); const kg = weight.read();
      if (cm === null) { error('Escribe una altura válida.'); return; }
      if (kg === null || !validWeight(kg)) { error('Escribe un peso válido.'); return; }
      draft = {};
      const date = localDate(new Date());
      update((s) => {
        const next = { ...s, profile: { ...s.profile, heightCm: cm, start: s.profile.start ?? { date, kg } } };
        return kg === last ? next : recordBodyWeight(next, date, kg);
      });
      go(1);
    },
  };
};

const goal = (ctx, set, error) => {
  const { state, update, go } = ctx;
  const { settings, profile, bodyWeights } = state;
  const now = bodyWeights.at(-1).kg;
  const field = weightField(profile.goalKg, settings.unit, 'Peso al que quieres llegar', 'goal');
  const pace = el('p', { class: 'target', role: 'status' });
  const show = () => { const kg = field.read(); pace.textContent = kg !== null && !goalMessage(kg, profile.heightCm, settings.unit) ? paceText(now, kg) ?? '' : ''; };
  field.node.addEventListener('input', show);
  show();
  return {
    title: 'Tu meta',
    intro: bmiText(now, profile.heightCm),
    body: [el('section', { class: 'card' }, field.node, pace,
      el('p', { class: 'muted' }, 'El cálculo usa de medio kilo a un kilo por semana. Con pesas puedes verte mejor aunque el número baje poco.'))],
    skip: 'Ahora no',
    next: () => {
      const goalKg = field.read();
      const message = goalMessage(goalKg, profile.heightCm, settings.unit);
      if (message) { error(message); return; }
      update((s) => ({ ...s, profile: { ...s.profile, goalKg } }));
      go(1);
    },
  };
};

const favorites = (muscle) => ({ state, update, exercises }) => ({
  title: `Tus favoritos: ${MUSCLES[muscle].toLowerCase()}`,
  intro: muscle === 'legs' ? 'La pierna es opcional. Puedes dejarlo vacío.' : 'Marca los que más te gustan. Saldrán primero, en el orden en que los marques.',
  body: [el('section', { class: 'card' }, favoritesList(state, update, exercises, muscle))],
});

const STEPS = [week, measures, goal, ...FAVORITES.map(favorites)];

export const render = (root, ctx) => {
  const { state, update, rerender } = ctx;
  const finish = () => {
    navigator.storage?.persist?.().catch(() => {});
    step = 0;
    update((s) => ({ ...s, settings: { ...s.settings, setupDone: true } }));
  };
  const go = (by) => {
    step += by;
    // Sin medidas no hay con qué comparar una meta.
    const { profile, bodyWeights } = ctx.current();
    if (step === 2 && (!profile.heightCm || !bodyWeights.length)) step += by;
    if (step >= STEPS.length) { finish(); return; }
    rerender();
    scrollTo(0, 0);
  };
  const set = (change) => update((s) => ({ ...s, settings: { ...s.settings, ...change } }));
  const message = el('p', { class: 'error', role: 'alert' });
  const view = STEPS[step]({ ...ctx, go }, set, (text) => { message.textContent = text; });
  const inFavorites = step > 2;
  root.oninput = () => { message.textContent = ''; };
  root.append(...[
    el('p', { class: 'muted' }, `Paso ${Math.min(step, 3) + 1} de 4`),
    el('h1', {}, view.title),
    el('p', { class: 'muted' }, view.intro),
    ...view.body,
    message,
    el('div', { class: 'pair' },
      step > 0 && el('button', { onclick: () => go(-1) }, 'Atrás'),
      el('button', { class: 'primary', onclick: view.next ?? (() => go(1)) }, step === STEPS.length - 1 ? 'Empezar' : 'Siguiente')),
    view.skip && el('button', { class: 'quiet', onclick: () => go(1) }, view.skip),
    inFavorites && step < STEPS.length - 1 && el('button', { class: 'quiet', onclick: finish }, 'Saltar favoritos'),
  ].filter(Boolean));
};
