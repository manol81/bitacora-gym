/* Offline support. To publish a change, raise the number in CACHE. */
const CACHE = 'bitacora-v5';
const FILES = [
  './', 'index.html', 'styles.css', 'templates.js', 'library.js', 'stats.js', 'progress.js', 'health.js', 'gym.js', 'main.js', 'manifest.webmanifest',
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

/* Rest notice. Scheduled here too, because the page may be paused with the screen off.
   Each rest has a token, so it is shown once, whoever asks first. */
let pending = '';
const shown = new Set();
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'cancel') { pending = ''; return; }
  if (d.type !== 'rest') return;
  pending = d.token;
  /* the browser stops a worker after about 5 minutes; longer rests rely on the page */
  if (d.delay > 295000) return;
  e.waitUntil(new Promise(done => setTimeout(done, d.delay)).then(async () => {
    if (pending !== d.token || shown.has(d.token)) return;
    shown.add(d.token);
    (await self.registration.getNotifications()).forEach(n => n.close());
    await self.registration.showNotification(String(d.title), { body: String(d.body), tag: 'descanso-' + d.token, icon: 'icons/icon-192.png', vibrate: [300, 150, 300] });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => list.length ? list[0].focus() : self.clients.openWindow('./')));
});
