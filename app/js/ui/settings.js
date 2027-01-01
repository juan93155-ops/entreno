import { el, check, unitPicker, dayPicker, toast, longDate, MEDICAL } from './dom.js';
import { exportBackup, parseBackup } from '../core/backup.js';
import { localDate } from '../core/state.js';
import { parseVideoPack } from '../videos.js';

const fileButton = (label, onfile) => el('label', { class: 'button file' }, label,
  el('input', {
    type: 'file', accept: 'application/json,.json', 'aria-label': label,
    onchange: async (e) => { const [file] = e.target.files; e.target.value = ''; if (file) onfile(await file.text()); },
  }));

const videosCard = ({ store }) => {
  const status = el('p', { class: 'muted', role: 'status' });
  store.getVideo('front-plank').then((v) => { status.textContent ||= v ? 'Los videos ya están en este teléfono.' : 'Aún no hay videos en este teléfono.'; });
  const load = async (text) => {
    const pack = parseVideoPack(text);
    if (!pack.ok) { status.textContent = pack.error; return; }
    const blobs = Object.fromEntries(Object.entries(pack.videos).map(([slug, bytes]) => [slug, new Blob([bytes], { type: 'video/mp4' })]));
    try {
      await store.putVideos(blobs);
      status.textContent = `${Object.keys(blobs).length} videos guardados. Ya funcionan sin internet.`;
    } catch { status.textContent = 'No hay espacio suficiente en el teléfono para los videos. Tu historial sigue intacto.'; }
  };
  return el('section', { class: 'card' }, el('h2', {}, 'Videos'), status, fileButton('Cargar videos', load));
};

const download = (file) => {
  const url = URL.createObjectURL(file);
  el('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

const backupCard = ({ state, update, current }) => {
  const save = async () => {
    const today = localDate(new Date());
    const next = { ...current(), lastBackup: today };
    const file = new File([exportBackup(next)], `entreno-respaldo-${today}.json`, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (error) {
        if (error.name === 'AbortError') return; // la persona canceló
        download(file);
      }
    } else download(file);
    update((s) => ({ ...s, lastBackup: today }));
  };
  const restore = async (text) => {
    const result = parseBackup(text);
    if (!result.ok) { toast(result.error); return; }
    if (!confirm('Esto reemplaza todo lo que hay en este teléfono por el respaldo. ¿Continuar?')) return;
    if (await update(result.state)) toast('Respaldo recuperado.');
  };
  return el('section', { class: 'card' },
    el('h2', {}, 'Respaldo'),
    el('p', { class: 'muted' }, state.lastBackup ? `Último respaldo: ${longDate(state.lastBackup)}.` : 'Guarda tu historial en un archivo por si cambias de teléfono. No incluye los videos.'),
    el('button', { onclick: save }, 'Guardar respaldo'),
    fileButton('Recuperar respaldo', restore));
};

const goalsCard = ({ state, update }) => {
  const change = (id, patch, options) => update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) }), options);
  return el('section', { class: 'card' },
    el('h2', {}, 'Metas de comida'),
    el('p', { class: 'muted' }, 'Cada día se muestran dos como máximo. En turno largo, primero las de restaurante.'),
    state.goals.map((g, i) => el('div', { class: 'goal' },
      el('input', { type: 'text', value: g.text, maxLength: 80, 'aria-label': `Meta ${i + 1}`, 'data-key': `text-${g.id}`, onchange: (e) => { const text = e.target.value.trim(); if (text) change(g.id, { text }, { repaint: false }); else e.target.value = g.text; } }),
      check('Solo en turno largo', g.longOnly, (longOnly) => change(g.id, { longOnly }), `only-${g.id}`),
      el('button', { class: 'quiet', 'aria-label': `Quitar meta ${i + 1}`, onclick: () => update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) })) }, 'Quitar'))),
    el('button', { onclick: () => update((s) => ({ ...s, goals: [...s.goals, { id: crypto.randomUUID(), text: 'Nueva meta', longOnly: false }] })) }, 'Añadir meta'));
};

export const render = (root, ctx) => {
  const { state, update } = ctx;
  const { settings } = state;
  const set = (change) => update((s) => ({ ...s, settings: { ...s.settings, ...change } }));
  root.append(
    el('h1', {}, 'Ajustes'),
    el('section', { class: 'card' },
      el('h2', {}, 'Tu semana'),
      dayPicker('Días de pesas', 'lift', settings.liftDays, (liftDays) => set({ liftDays })),
      dayPicker('Días de caminata', 'walk', settings.walkDays, (walkDays) => set({ walkDays })),
      dayPicker('Días de turno largo', 'long', settings.longDays, (longDays) => set({ longDays })),
      unitPicker(settings.unit, (unit) => set({ unit })),
      check('Tengo una lesión o condición médica', settings.injury, (injury) => set({ injury })),
      settings.injury && el('p', { class: 'notice' }, MEDICAL)),
    goalsCard(ctx),
    videosCard(ctx),
    backupCard(ctx),
    el('section', { class: 'card' },
      el('h2', {}, 'Créditos'),
      el('p', { class: 'muted small' }, 'Exercise data © MoveKit (https://movekit.com), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Selección de 24 ejercicios, solo textos en español. Animaciones © MoveKit, solo para uso privado.')));
};
