// Al cambiar cualquier archivo de la app, sube este número.
const CACHE = 'entreno-8';
const FILES = [
  './', 'styles.css', 'manifest.webmanifest', 'data/exercises.json',
  'fonts/archivo.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/store.js', 'js/updates.js', 'js/videos.js',
  'js/core/backup.js', 'js/core/catalog.js', 'js/core/profile.js', 'js/core/progress.js', 'js/core/progression.js', 'js/core/schedule.js',
  'js/core/session.js', 'js/core/state.js', 'js/core/units.js',
  'js/ui/chart.js', 'js/ui/dom.js', 'js/ui/progress.js', 'js/ui/settings.js', 'js/ui/forms.js', 'js/ui/welcome.js', 'js/ui/today.js', 'js/ui/workout.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

// La app avisa cuando puede cambiar de versión sin interrumpir.
self.addEventListener('message', (event) => { if (event.data === 'activar') self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('entreno-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const key = request.mode === 'navigate' ? './' : request;
  event.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit ?? fetch(request)));
});
