// 3678% · service worker
// Caché del shell con estrategia network-first: con red siempre se sirve lo último;
// sin red (o si tarda más de 4 s y hay copia exacta), la copia guardada.
// Solo intercepta GET del propio sitio dentro de su ámbito. Supabase y las fuentes van directas.
const CACHE = 'p3678-shell-v1';
const SCOPE = self.registration.scope;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('p3678-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  e.respondWith(networkFirst(req));
});

function networkFirst(req) {
  const net = fetch(req).then(res => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  });
  return new Promise(resolve => {
    let done = false;
    const settle = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => caches.match(req).then(settle).catch(() => {}), 4000);
    net.then(r => { clearTimeout(timer); settle(r); }, () => {
      clearTimeout(timer);
      caches.match(req)
        .then(hit => hit || (req.mode === 'navigate' ? caches.match(SCOPE) : null))
        .then(hit => { if (!done) { done = true; resolve(hit || Response.error()); } });
    });
  });
}
