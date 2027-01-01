import { toast } from './ui/dom.js';

const DONE = 'entreno-actualizada';

// Carga sola la versión nueva, solo cuando no interrumpe: al abrir la app o al volver a Hoy.
// `busy` dice si hay un entreno en pantalla o algo sin guardar.
export const startUpdates = (busy) => {
  const sw = navigator.serviceWorker;
  if (!sw) return { home: () => {}, resume: () => {} };
  if (sessionStorage.getItem(DONE)) { sessionStorage.removeItem(DONE); toast('App actualizada.'); }

  let touched = false; // desde que se abrió o se volvió a Hoy
  let changed = false; // la versión nueva ya está activa y falta recargar
  let leaving = false;
  let registration;
  const hadVersion = Boolean(sw.controller); // la primera instalación no necesita recargar

  const apply = () => {
    if (!hadVersion || touched || leaving || busy()) return;
    if (changed) {
      leaving = true;
      sessionStorage.setItem(DONE, '1');
      location.reload();
    } else registration?.waiting?.postMessage('activar');
  };
  const follow = () => {
    const next = registration.installing;
    next?.addEventListener('statechange', () => { if (next.state === 'installed') apply(); });
  };

  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { touched = true; }, { capture: true });
  sw.addEventListener('controllerchange', () => { changed = true; apply(); });
  const home = () => { touched = false; apply(); };
  const ready = sw.register('sw.js').then((r) => {
    registration = r;
    follow();
    r.addEventListener('updatefound', follow);
    apply();
  }).catch(() => {});
  return { home, resume: () => ready.then(() => registration?.update()).catch(() => {}) };
};
