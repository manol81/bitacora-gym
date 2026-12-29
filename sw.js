/* Offline support. To publish a change, raise the number in CACHE. */
const CACHE = 'bitacora-v2';
const FILES = [
  './', 'index.html', 'styles.css', 'templates.js', 'library.js', 'stats.js', 'progress.js', 'health.js', 'main.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-500-normal.woff2',
  'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('bitacora-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Saved files first, so the app opens at once and all of them belong to the
   same version. A new version is downloaded whole and used the next time. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(saved => saved || fetch(req)));
});
