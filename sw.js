/* Girgir service worker: cache the app shell on first load so it runs with no
   network. vendor/jsQR.min.js is deliberately NOT precached — phones whose browser
   decodes QR codes natively never download it, and those that need it fetch it on
   first run and get it cached by the runtime handler below. */
const CACHE = 'girgir-v122';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'manifest.webmanifest',
  'diag.html',
  'icon-192.png',
  'icon-512.png',
  'vendor/qrcode.js',
  'vendor/trivia.js',
  'vendor/tablegames.js',
  'vendor/plex-mono-400.woff2',
  'vendor/plex-mono-600.woff2',
  'vendor/harmattan-ar-400.woff2',
  'vendor/harmattan-ar-700.woff2',
  'vendor/name-slim.woff2',
  'vendor/name-round.woff2',
  'vendor/name-round-ar.woff2',
  'vendor/name-hand.woff2',
  'vendor/name-hand-ar.woff2',
  'vendor/name-comic.woff2',
  'vendor/name-comic-ar.woff2',
  'vendor/name-tech.woff2',
  'vendor/name-tech-ar.woff2',
  'vendor/name-pixel.woff2',
  'vendor/name-pixel-ar.woff2',
  'vendor/name-book.woff2',
  'vendor/name-book-ar.woff2'
];

self.addEventListener('install', ev => {
  ev.waitUntil(
    caches.open(CACHE)
      /* Straight from the network: a copy in the browser's own cache could be
         a file from the previous version, and mixing versions breaks the page. */
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      /* Only Girgir's own old caches: Girgir 5G (/cell/) shares this origin
         and keeps its caches under girgir5g-. */
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith('girgir-v') && k !== CACHE)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  /* Girgir 5G is a separate app with its own worker; never answer for it. */
  if (url.pathname.includes('/cell/')) return;

  /* version.json is how the app learns a newer build exists, so it must never
     be answered from the cache - that would only ever report itself. */
  if (url.pathname.endsWith('/version.json')) {
    ev.respondWith(fetch(req, { cache: 'no-store' }).catch(
      () => new Response('{}', { headers: { 'Content-Type': 'application/json' } })));
    return;
  }

  ev.respondWith(
    caches.match(req).then(hit => {
      if (hit) return hit;
      return fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          if (req.mode === 'navigate') return caches.match('index.html');
          return new Response('', { status: 504, statusText: 'Offline' });
        });
    })
  );
});
