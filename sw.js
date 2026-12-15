/* Hamsa service worker — network-first shell, cache-first audio. */
const V = 'hamsa-v26';
const AUDIO_CACHE = 'hamsa-audio';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
const SHELL_FILES = new Set(['index.html', 'styles.css', 'app.js', 'data.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png']);
const NET_TIMEOUT = 3000;

/* An install must build its snapshot from the network, never from the HTTP cache.
   The host serves the shell with max-age=600, so a snapshot taken from that cache can
   pair the new cache name with the previous app.js and leave the update bar stuck.
   cache: 'reload' makes each shell file a network fetch. */
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(SHELL.map(async (u) => {
      const res = await fetch(new Request(u, { cache: 'reload' }));
      if (!res || !res.ok) throw new Error('install fetch failed: ' + u);
      await c.put(u, res);
    }));
  })());
});

async function migrateAudio(oldNames) {
  /* carry audio the user already downloaded into the audio cache before old caches go */
  try {
    const dest = await caches.open(AUDIO_CACHE);
    const have = new Set((await dest.keys()).map((r) => r.url));
    for (const name of oldNames) {
      const c = await caches.open(name);
      const reqs = await c.keys();
      for (const r of reqs) {
        if (r.url.indexOf('/audio/') === -1 || have.has(r.url)) continue;
        const res = await c.match(r);
        if (res) { await dest.put(r, res); have.add(r.url); }
      }
    }
  } catch (err) {}
}

/* Only caches this app created are ever touched: the audio cache and
   version caches named hamsa-v<N> or lisan-v<N>. Nothing else on the origin
   is inspected or deleted. */
function isOwnCache(name) {
  return name === AUDIO_CACHE || /^hamsa-v\d+$/.test(name) || /^lisan-v\d+$/.test(name);
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(async (ks) => {
        const mine = ks.filter(isOwnCache);
        const old = mine.filter((k) => k !== V && k !== AUDIO_CACHE);
        await migrateAudio(old);
        await Promise.all(old.map((k) => caches.delete(k)));
      })
      .then(() => self.clients.claim())
  );
});

function isAudio(url) { return url.pathname.indexOf('/audio/') !== -1; }
function isShell(url) {
  if (url.pathname.endsWith('/')) return true;
  return SHELL_FILES.has(url.pathname.split('/').pop());
}

function timedFetch(req, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

async function networkFirst(req, cacheKey) {
  const cache = await caches.open(V);
  try {
    const res = await timedFetch(req, NET_TIMEOUT);
    if (res && res.ok) {
      cache.put(cacheKey || req, res.clone()).catch(() => {});
      return res;
    }
    throw new Error('bad-status-' + (res && res.status));
  } catch (err) {
    const hit = await cache.match(cacheKey || req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const shell = await cache.match('index.html');
      if (shell) return shell;
    }
    return new Response('', { status: 504, statusText: 'offline' });
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(AUDIO_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (isAudio(url)) { e.respondWith(cacheFirst(req)); return; }
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, 'index.html')); return; }
  if (isShell(url)) { e.respondWith(networkFirst(req)); return; }
  e.respondWith(networkFirst(req));
});

self.addEventListener('message', (e) => {
  const data = e.data || {};
  /* the page asks which version this worker carries, so one bar per version */
  if (data.type === 'version') {
    if (e.ports && e.ports[0]) e.ports[0].postMessage(V);
    return;
  }
  if (data.type === 'skip-waiting') { self.skipWaiting(); return; }
  if (data.type !== 'precache') return;
  const urls = data.urls || [];
  const client = e.source;
  /* keep the worker alive for the whole download: without waitUntil the
     browser is free to terminate it between fetches */
  const job = (async () => {
    let done = 0, failed = 0;
    try {
      const c = await caches.open(AUDIO_CACHE);
      for (const u of urls) {
        let ok = false;
        try {
          const r = await fetch(u, { cache: 'no-cache' });
          if (r && r.ok) { await c.put(u, r); ok = true; }
        } catch (err) { ok = false; }
        if (ok) done++; else failed++;
        if (client && ((done + failed) % 5 === 0 || (done + failed) === urls.length)) {
          client.postMessage({ type: 'precache', done: done, failed: failed, total: urls.length });
        }
      }
    } catch (err) {
      /* the cache could not even be opened: report every remaining file as failed
         instead of a quiet "done" that hides the error */
      failed = urls.length - done;
    }
    if (client) client.postMessage({ type: 'precache-done', done: done, failed: failed, total: urls.length });
  })();
  if (e.waitUntil) e.waitUntil(job);
});
