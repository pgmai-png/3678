// 3678% · service worker
// Caché del shell con estrategia network-first: con red siempre se sirve lo último;
// sin red (o si tarda más de 4 s y hay copia exacta), la copia guardada.
// Solo intercepta GET del propio sitio dentro de su ámbito. Supabase y las fuentes van directas.
const CACHE = 'p3678-shell-v58';
const SCOPE = self.registration.scope;
const PRECACHE = ['./', 'index.html', 'styles.css?v=41', 'app.js?v=63', 'config.js?v=2', 'manifest.json', 'icon.svg?v=3', 'icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(PRECACHE.map(u => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});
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
  const net = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  });
  return new Promise(resolve => {
    let done = false;
    const settle = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => caches.match(req).then(settle).catch(() => {}), 1800);
    net.then(r => { clearTimeout(timer); settle(r); }, () => {
      clearTimeout(timer);
      caches.match(req)
        .then(hit => hit || (req.mode === 'navigate' ? caches.match(SCOPE) : null))
        .then(hit => { if (!done) { done = true; resolve(hit || Response.error()); } });
    });
  });
}

// ─── Recordatorio diario (push) ───────────────────────────────────────────────
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || '3678%', {
    body: d.body || 'Hoy aún puedes sumar tu 1%.',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || '3678',
    renotify: true,
    data: { url: d.url || SCOPE }
  }));
});

// Al tocar el aviso: si la app ya está abierta se enfoca; si no, se abre
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const raw = (e.notification.data && e.notification.data.url) || SCOPE;
  let url = SCOPE;
  try { const parsed = new URL(raw, SCOPE).href; if (parsed.startsWith(SCOPE)) url = parsed; } catch { /* usar SCOPE */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(SCOPE) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
