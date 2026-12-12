/* TreeYear offline shell — cache-first for same-origin static assets.
 * Ne jamais intercepter les requêtes cross-origin (fonts.gstatic.com, APIs
 * externes) : le navigateur les gère directement. Et toujours répondre avec
 * une vraie Response — jamais `undefined` (cf. FetchEvent.respondWith). */
const CACHE = 'treeyear-shell-v2';
const PRECACHE = ['/', '/index.html', '/manifest.webmanifest', '/favicon.ico'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Cross-origin (webfonts, CDN, API distante) : laisser passer sans intercepter.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api')) return;

  event.respondWith(
    (async () => {
      const hit = await caches.match(req);
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      } catch {
        if (hit) return hit;
        return new Response('Offline', { status: 504, statusText: 'Offline' });
      }
    })(),
  );
});
