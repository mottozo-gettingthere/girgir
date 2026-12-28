/* Girgir 5G service worker. Its own scope (/cell/), its own cache name, and
   it only ever reads and deletes its own cache - Girgir (Wi-Fi) shares this
   origin and keeps its caches to itself the same way. The shared fonts and
   QR code library are fetched from Girgir's vendor folder. */
const PREFIX = 'girgir5g-';
const CACHE = PREFIX + 'v66';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'cell.css',
  'app.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  '../vendor/qrcode.js',
  '../vendor/trivia.js',
  '../vendor/tablegames.js',
  '../vendor/plex-mono-400.woff2',
  '../vendor/plex-mono-600.woff2',
  '../vendor/harmattan-ar-400.woff2',
  '../vendor/harmattan-ar-700.woff2',
  '../vendor/name-slim.woff2',
  '../vendor/name-round.woff2',
  '../vendor/name-round-ar.woff2',
  '../vendor/name-hand.woff2',
  '../vendor/name-hand-ar.woff2',
  '../vendor/name-comic.woff2',
  '../vendor/name-comic-ar.woff2',
  '../vendor/name-tech.woff2',
  '../vendor/name-tech-ar.woff2',
  '../vendor/name-pixel.woff2',
  '../vendor/name-pixel-ar.woff2',
  '../vendor/name-book.woff2',
  '../vendor/name-book-ar.woff2'
];

self.addEventListener('install', ev => {
  ev.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith(PREFIX) && k !== CACHE)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/version.json')) {
    ev.respondWith(fetch(req, { cache: 'no-store' }).catch(
      () => new Response('{}', { headers: { 'Content-Type': 'application/json' } })));
    return;
  }

  /* Own cache only: a match across every cache could hand back Girgir's copy
     of a file, from a different version. */
  ev.respondWith(
    caches.open(CACHE).then(c => c.match(req, { ignoreSearch: req.mode === 'navigate' }).then(hit => {
      if (hit) return hit;
      return fetch(req)
        .then(res => {
          if (res && res.ok) c.put(req, res.clone());
          return res;
        })
        .catch(() => {
          if (req.mode === 'navigate') return c.match('index.html');
          return new Response('', { status: 504, statusText: 'Offline' });
        });
    }))
  );
});

/* ---------- A ring while the Home Screen app is closed (27 December) ----------
   Web Push, sent by the Worker (POST /ring): {k, t, id, at, b}. The name comes
   from the tag, on this phone only. iOS stops waking an app that stays quiet
   three times, so every push shows something, even when GirGir is on screen
   and rings by itself (then it is taken away at once). */
const WAKE = 'girgir-wake';
async function wakeStore(k, v) {
  const c = await caches.open(WAKE);
  if (v !== undefined) { await c.put('/__wake/' + k, new Response(JSON.stringify(v))); return v; }
  const r = await c.match('/__wake/' + k);
  return r ? r.json() : null;
}
async function pages() {
  return (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.url.startsWith(self.registration.scope));
}
async function onWake(ev) {
  let m = null;
  try { m = ev.data.json(); } catch (e) { /* not ours */ }
  const names = (await wakeStore('names')) || {};
  const name = m && names[m.t];
  const show = (title, body, o) => self.registration.showNotification(title, Object.assign({ body, icon: 'icon-192.png', badge: 'icon-192.png', data: m }, o));
  const seen = (await pages()).find(c => c.visibilityState === 'visible');
  if (!name || seen) {
    if (name) seen.postMessage({ girgir: 'push', m });
    await show('GirGir', '', { tag: 'quiet', silent: true });
    (await self.registration.getNotifications({ tag: 'quiet' })).forEach(n => n.close());
    return;
  }
  const late = Date.now() - Number(m.at) > 45000;
  if (m.k === 'cancel' || (m.k === 'ring' && late)) {
    const l = (await wakeStore('missed')) || [];
    if (!l.some(x => x.id === m.id)) await wakeStore('missed', l.concat({ k: 'missed', t: m.t, id: m.id, at: Number(m.at) }).slice(-30));
    m = Object.assign({}, m, { k: 'missed' });
    await show('Missed call', name, { tag: 'ring-' + m.t, silent: true });
  } else if (m.k === 'ring') await show(name + ' is calling', 'Tap to answer', { tag: 'ring-' + m.t, renotify: true, requireInteraction: true });
  else if (m.k === 'ping') await show(name, '\u{1F514} Pinged you', { tag: 'ping-' + m.t, renotify: true });
  else await show(name, 'New message', { tag: 'msg-' + m.t, renotify: true });
  if (self.navigator.setAppBadge) await self.navigator.setAppBadge((await self.registration.getNotifications()).length).catch(() => {});
}
self.addEventListener('push', ev => ev.waitUntil(onWake(ev)));
self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  ev.waitUntil((async () => {
    const m = ev.notification.data;
    if (m && (m.k === 'ring' || m.k === 'msg')) await wakeStore('tap', m);
    const c = (await pages())[0];
    if (!c) { await self.clients.openWindow(self.registration.scope); return; }
    await c.focus().catch(() => {});
    c.postMessage({ girgir: 'tap' });
  })());
});
