import { initialState, migrate } from './core/state.js';

let opening;
let revision = 0; // última versión del historial que conoce esta ventana

const forget = () => { opening = undefined; };
const open = () => (opening ??= new Promise((resolve, reject) => {
  const request = indexedDB.open('entreno', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('state');
    request.result.createObjectStore('videos');
  };
  request.onsuccess = () => {
    request.result.onclose = forget;
    resolve(request.result);
  };
  request.onerror = () => { forget(); reject(request.error); };
}));

// El teléfono puede cortar la conexión al dejar la app en segundo plano: se reabre una vez.
const begin = async (name, mode) => {
  try {
    return (await open()).transaction(name, mode);
  } catch (error) {
    if (error?.name !== 'InvalidStateError') throw error;
    forget();
    return (await open()).transaction(name, mode);
  }
};

// Una sola transacción: se guarda todo o no se guarda nada.
const run = (name, mode, work) => begin(name, mode).then((tx) => new Promise((resolve, reject) => {
  let result;
  let failure;
  const fail = (error) => { failure = error; tx.abort(); };
  tx.oncomplete = () => resolve(result);
  tx.onabort = () => reject(failure ?? tx.error ?? new Error('No se pudo guardar'));
  try { work(tx.objectStore(name), (value) => { result = value; }, fail); } catch (error) { fail(error); }
}));

const get = (name, key) => run(name, 'readonly', (os, done) => {
  const request = os.get(key);
  request.onsuccess = () => done(request.result);
});

export const store = {
  load: () => run('state', 'readonly', (os, done) => {
    const rev = os.get('revision');
    const current = os.get('current');
    current.onsuccess = () => { revision = rev.result ?? 0; done(current.result ? migrate(current.result) : initialState()); };
  }),

  // Falla con «StaleError» si otra ventana guardó algo que esta no conoce.
  save: (state) => run('state', 'readwrite', (os, _, fail) => {
    const rev = os.get('revision');
    rev.onsuccess = () => {
      const found = rev.result ?? 0;
      if (found !== revision) { fail(new DOMException('Otra ventana guardó cambios', 'StaleError')); return; }
      try {
        os.put(state, 'current');
        os.put(found + 1, 'revision');
      } catch (error) { fail(error); }
    };
  }).then(() => { revision += 1; }),

  isStale: async () => ((await get('state', 'revision')) ?? 0) !== revision,
  putVideos: (map) => run('videos', 'readwrite', (os) => { for (const [slug, blob] of Object.entries(map)) os.put(blob, slug); }),
  getVideo: async (slug) => (await get('videos', slug)) ?? null,
};
