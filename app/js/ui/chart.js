import { el, longDate, number } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...children) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

const W = 340, H = 150, LEFT = 38, RIGHT = 12, TOP = 12, BOTTOM = 12;

// Una sola serie en el tiempo. Tocar el gráfico muestra cada valor.
export const lineChart = (points, unit, title, goal = null) => {
  const values = points.map((p) => p.value);
  const all = goal === null ? values : [...values, goal];
  const pad = Math.max((Math.max(...all) - Math.min(...all)) * 0.15, 1);
  const lo = Math.max(0, Math.min(...all) - pad);
  const hi = Math.max(...all) + pad;
  const times = points.map((p) => Date.parse(p.date));
  const span = times.at(-1) - times[0] || 1;
  const x = (i) => (points.length === 1 ? W / 2 : LEFT + 6 + ((times[i] - times[0]) / span) * (W - LEFT - RIGHT - 12));
  const y = (v) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM);
  const bounds = [...new Set([Math.max(...values), Math.min(...values)])];
  const ticks = bounds.length === 2 && Math.abs(y(bounds[0]) - y(bounds[1])) < 14 ? [bounds[0]] : bounds;
  const text = (i) => `${longDate(points[i].date)}: ${number(points[i].value)} ${unit}`;

  const marker = svg('circle', { r: 6, class: 'chart-marker' });
  const caption = el('p', { class: 'chart-value' });
  const select = (i) => {
    marker.setAttribute('cx', x(i));
    marker.setAttribute('cy', y(values[i]));
    caption.textContent = text(i);
  };
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${title}. Último valor: ${text(points.length - 1)}` },
    ...ticks.map((t) => svg('g', {},
      svg('line', { x1: LEFT, x2: W - RIGHT, y1: y(t), y2: y(t), class: 'chart-grid' }),
      svg('text', { x: LEFT - 6, y: y(t) + 4, 'text-anchor': 'end' }, number(t)))),
    ...(goal === null ? [] : [svg('line', { x1: LEFT, x2: W - RIGHT, y1: y(goal), y2: y(goal), class: 'chart-goal' }),
      svg('text', { x: W - RIGHT, y: y(goal) + (goal < Math.min(...values) ? 14 : -6), 'text-anchor': 'end' }, `Meta ${number(goal)}`)]),
    svg('polyline', { points: points.map((p, i) => `${x(i)},${y(p.value)}`).join(' '), class: 'chart-line' }),
    marker);
  const pick = (event) => {
    const box = chart.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * W;
    select(points.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0));
  };
  chart.addEventListener('pointerdown', pick);
  chart.addEventListener('pointermove', pick);
  select(points.length - 1);

  return el('div', {}, caption, chart,
    el('details', {}, el('summary', {}, 'Ver todos los datos'),
      el('table', {}, el('caption', { class: 'sr-only' }, title),
        el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Día'), el('th', { scope: 'col' }, unit))),
        el('tbody', {}, points.map((p) => el('tr', {}, el('td', {}, longDate(p.date)), el('td', {}, number(p.value))))))));
};
