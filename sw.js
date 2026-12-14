const V = 'hamsa-v2';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(V).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('index.html'));
    })
  );
});

self.addEventListener('message', (e) => {
  const data = e.data || {};
  if (data.type === 'skip-waiting') { self.skipWaiting(); return; }
  if (data.type !== 'precache') return;
  const urls = data.urls || [];
  const client = e.source;
  let done = 0;
  caches.open(V).then(async (c) => {
    for (const u of urls) {
      try {
        const r = await fetch(u, { cache: 'no-cache' });
        if (r && r.ok) await c.put(u, r);
      } catch (err) {}
      done++;
      if (client && (done % 5 === 0 || done === urls.length)) {
        client.postMessage({ type: 'precache', done: done, total: urls.length });
      }
    }
  });
});
