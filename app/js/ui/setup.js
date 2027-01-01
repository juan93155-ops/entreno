import { el, check, unitPicker, dayPicker, MEDICAL } from './dom.js';

export const render = (root, { state, update }) => {
  const { settings } = state;
  const set = (change) => update({ ...state, settings: { ...settings, ...change } });
  root.append(
    el('h1', {}, 'Empecemos'),
    el('p', { class: 'muted' }, 'Revisa los días y marca los de turno largo, si los tienes. Podrás cambiar todo en Ajustes.'),
    el('section', { class: 'card' },
      unitPicker(settings.unit, (unit) => set({ unit })),
      dayPicker('Días de pesas', 'lift', settings.liftDays, (liftDays) => set({ liftDays })),
      dayPicker('Días de caminata', 'walk', settings.walkDays, (walkDays) => set({ walkDays })),
      dayPicker('Días de turno largo', 'long', settings.longDays, (longDays) => set({ longDays }))),
    el('section', { class: 'card' },
      check('Tengo una lesión o condición médica', settings.injury, (injury) => set({ injury })),
      settings.injury && el('p', { class: 'notice' }, MEDICAL)),
    el('button', {
      class: 'primary', 'data-key': 'done',
      onclick: () => { navigator.storage?.persist?.().catch(() => {}); set({ setupDone: true }); },
    }, 'Listo'),
  );
};
