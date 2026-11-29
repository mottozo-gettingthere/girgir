/* Girgir as an Android app: both modes in one app.

   Loaded first on both pages (Wi-Fi mode at /, 5G mode at /cell/) when they
   are packed into the app by scripts/build-www.mjs. Outside the app it does
   nothing, so the same pages still work as the website.

   What it changes inside the app:
   - Opening: online, the app opens on 5G mode; offline, on Wi-Fi mode.
     Opened from an invite or reply link, it goes straight to 5G mode with it.
   - Offline mode is always installed (it is part of the app).
   - Links between the modes open in the app, not a browser.
   - Send invite uses Android's share sheet; Paste reply reads the clipboard.
   - While a channel is up, the call service keeps the app running in the
     background and with the screen off, with an ongoing notification.
   - No service worker: the files are in the app, and a cache could serve an
     old version after an update. */
(() => {
  'use strict';
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return;
  const call = (plugin, method, options) => cap.nativePromise(plugin, method, options || {});

  window.GIRGIR_NATIVE = true;
  window.GIRGIR_PUBLIC_URL = 'https://mottozo-gettingthere.github.io/girgir/cell/';

  const inCell = /\/cell\/(index\.html)?$/.test(location.pathname);
  const cellUrl = inCell ? './' : 'cell/';
  /* A two-way code (E1...) or a one-link invite (P1...). */
  const hasCode = url => /#(E1[OA][DZP]|P1[A-Za-z0-9_-]{22})/.test(String(url || ''));
  const hashOf = url => String(url).slice(String(url).indexOf('#'));

  try {
    localStorage.setItem('girgir-installed', '1');
    localStorage.setItem('girgir5g-installed', '1');
  } catch (e) { /* storage blocked */ }

  const noWorker = {
    register: () => Promise.reject(new Error('Not used in the app')),
    getRegistration: () => Promise.resolve(undefined),
    getRegistrations: () => Promise.resolve([]),
    addEventListener() {}, removeEventListener() {},
    controller: null,
    ready: new Promise(() => {})
  };
  try { Object.defineProperty(navigator, 'serviceWorker', { value: noWorker, configurable: true }); } catch (e) {}

  try {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: d => call('Share', 'share', {
        title: d && d.title, text: d && d.text, url: d && d.url, dialogTitle: 'Send with'
      })
    });
  } catch (e) {}
  if (navigator.clipboard) {
    try {
      Object.defineProperty(navigator.clipboard, 'readText', {
        configurable: true, value: () => call('Clipboard', 'read').then(r => (r && r.value) || '')
      });
      Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true, value: t => call('Clipboard', 'write', { string: String(t) })
      });
    } catch (e) {}
  }

  /* Same-app links stay in this window. */
  const inApp = href => {
    try { const u = new URL(href, location.href); return u.origin === location.origin ? u.href : null; }
    catch (e) { return null; }
  };
  const openWindow = window.open;
  window.open = function (url) {
    const u = inApp(url);
    if (u) { location.href = u; return null; }
    return openWindow.apply(window, arguments);
  };
  document.addEventListener('click', ev => {
    if (ev.defaultPrevented) return;
    const a = ev.target && ev.target.closest && ev.target.closest('a[target="_blank"]');
    if (!a) return;
    const u = inApp(a.getAttribute('href'));
    if (u) { ev.preventDefault(); location.href = u; }
  });

  /* The call service follows the channel. */
  let up = false;
  const service = on => call('CallService', on ? 'start' : 'stop', {
    text: inCell ? 'In a call over mobile data' : 'In a call over Wi-Fi'
  }).catch(() => {});
  document.addEventListener('girgir:channel', ev => {
    const want = !!(ev.detail && ev.detail.up);
    if (want === up) return;
    up = want;
    service(want);
  });
  window.addEventListener('pagehide', () => { if (up) { up = false; service(false); } });

  /* A link opened while the app is running. */
  const route = url => {
    if (!hasCode(url)) return;
    if (inCell && window.girgirTakeUrl) window.girgirTakeUrl(url);
    else if (!up) location.href = cellUrl + hashOf(url);
  };
  try { cap.addListener('App', 'appUrlOpen', d => route(d && d.url)); } catch (e) {}

  /* Opening the app (not moving between its modes): pick the mode. The page
     stays hidden until then, so Wi-Fi mode does not flash up first. */
  if (!inCell && !location.search && !document.referrer) {
    const root = document.documentElement;
    root.style.visibility = 'hidden';
    const stay = () => { root.style.visibility = ''; };
    const go = hash => location.replace(cellUrl + (hash || ''));
    setTimeout(stay, 1500);
    call('App', 'getLaunchUrl').then(r => {
      const url = r && r.url;
      if (hasCode(url)) go(hashOf(url));
      else if (navigator.onLine !== false) go('');
      else stay();
    }).catch(() => { if (navigator.onLine !== false) go(''); else stay(); });
  }
})();
