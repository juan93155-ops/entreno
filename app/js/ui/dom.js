export const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key in node && key !== 'list') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

export const MUSCLES = {
  chest: 'Pecho', shoulders: 'Hombro', triceps: 'Tríceps', back: 'Espalda', biceps: 'Bíceps', legs: 'Pierna', core: 'Abdomen',
};
export const EQUIPMENT = { gym: 'Gimnasio', dumbbell: 'Mancuernas', band: 'Bandas', none: 'Sin equipo' };
export const TYPE_NAMES = { push: 'Push', pull: 'Pull', legs: 'Pierna', A: 'Pesas A', B: 'Pesas B' };
export const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

export const parseDate = (date) => new Date(`${date}T12:00:00`);
export const longDate = (date) => parseDate(date).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
export const number = (n) => String(n).replace('.', ',');

export const check = (label, checked, onchange, key) =>
  el('label', { class: 'check' }, el('input', { type: 'checkbox', checked, 'data-key': key ?? label, onchange: (e) => onchange(e.target.checked) }), el('span', {}, label));

export const equipmentSelect = (muscle, value, onchange) =>
  el('select', { 'aria-label': `Equipo para ${MUSCLES[muscle].toLowerCase()}`, 'data-key': `eq-${muscle}`, onchange: (e) => onchange(e.target.value) },
    Object.entries(EQUIPMENT).map(([id, name]) => el('option', { value: id, selected: id === value }, name)));

export const unitPicker = (unit, onchange) =>
  el('fieldset', { class: 'segmented' }, el('legend', {}, 'Peso en'),
    [['kg', 'Kilos'], ['lb', 'Libras']].map(([id, name]) => el('label', {},
      el('input', { type: 'radio', name: 'unit', checked: id === unit, 'data-key': `unit-${id}`, onchange: () => onchange(id) }), el('span', {}, name))));

export const dayPicker = (title, id, selected, onchange) =>
  el('fieldset', { class: 'days' }, el('legend', {}, title),
    WEEK.map((d) => el('label', {},
      el('input', {
        type: 'checkbox', checked: selected.includes(d), 'aria-label': `${title}: ${DAYS[d]}`, 'data-key': `${id}-${d}`,
        onchange: (e) => onchange(e.target.checked ? [...selected, d].sort() : selected.filter((x) => x !== d)),
      }),
      el('span', { 'aria-hidden': 'true' }, DAYS[d].slice(0, 2)))));

export const MEDICAL = 'Consulta a un médico antes de empezar. Esta app no da consejo médico.';
export const PAIN = 'Para si sientes dolor agudo.';

let timer;
export const toast = (text) => {
  const node = document.getElementById('toast');
  node.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { node.textContent = ''; }, 5000);
};
