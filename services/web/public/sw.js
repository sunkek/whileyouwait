// Offline support. Pages and assets come from the network first, so a deploy
// shows up on the next load; the cached copy answers only when the network
// fails or stalls, as on a metro or in a queue, or the server returns an error, as during a deploy. Install caches the catalog and
// every game, so a game opened for the first time without signal still loads.
// Analytics is on another origin and never cached: offline visits simply go
// unrecorded.
const CACHE = 'wyw-1';
// Every game's files, filled in by the Dockerfile when the image is built.
const GAMES = [/* GAMES */];
const PRECACHE = ['/', '/404.html', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png',
  '/shared/game.css', '/shared/config.js', '/shared/track.js', '/shared/offline.js', '/shared/newday.js', '/shared/daily.js', '/shared/stats.js', '/stats/', ...GAMES];
// How long a slow network gets before a cached copy is used instead.
const PATIENCE = 3000;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// Asset URLs carry a content hash from the image build. Each file keeps one cache entry under its plain
// path, so entries don't pile up across deploys and an offline page gets the latest copy.
const plain = u => u.split('?')[0];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(PRECACHE.map(async u => {
    const res = await fetch(u);
    if (!res.ok) throw new Error(`precache failed: ${u}`);
    await c.put(plain(u), res);
  }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  if (!own && !FONT_HOSTS.includes(url.host)) return;
  e.respondWith(networkFirst(req, !own));
});

async function networkFirst(req, font) {
  const cache = await caches.open(CACHE), key = font ? req : plain(req.url);
  const net = fetch(req).then(res => {
    // The font stylesheet loads without CORS, so its response is opaque; keep it anyway.
    if (res.ok || (font && res.type === 'opaque')) cache.put(key, res.clone());
    return res;
  });
  const good = net.then(res => res.status >= 500 ? null : res, () => null);
  const first = await Promise.race([good, new Promise(r => setTimeout(r, PATIENCE, null))]);
  if (first) return first;
  return (await cache.match(key, { ignoreSearch: font })) || net;
}
