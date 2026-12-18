const CACHE = 'smart-cgpa-v7';
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'app.js', 'manifest.json', 'ahmad.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
const clean = async r => r.redirected ? new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers }) : r;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => { for (const f of FILES) { try { const r = await fetch(f, { cache: 'reload' }); if (r.ok) await c.put(f, await clean(r)); } catch (err) {} } }));
  self.skipWaiting();
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
// Network first (fresh when online), saved copy when offline.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(async r => { if (r.ok) { const copy = await clean(r.clone()); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (await caches.match('index.html')) || Response.error()));
});
