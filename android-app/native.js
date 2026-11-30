/* Girgir as an app (Android, and iPhone/iPad from Xcode): both modes in one app.

   Loaded first on both pages (Wi-Fi mode at /, 5G mode at /cell/) when they
   are packed into the app by scripts/build-www.mjs. Outside the app it does
   nothing, so the same pages still work as the website.

   What it changes inside the app:
   - Opening: on Wi-Fi or with no internet, the app opens on No internet
     (Wi-Fi) mode; on mobile data, on Internet (5G) mode. Opened from an
     invite or reply link, it goes straight to 5G mode with it.
   - Android's back button goes one step back in the page.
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
  /* The call service and the updater are Android's. On iPhone and iPad the
     app comes from Xcode or TestFlight, and keeps going in the background
     through its audio background mode instead. */
  const android = typeof cap.getPlatform === 'function' && cap.getPlatform() === 'android';
  /* Android's call service keeps the app running in a call, so the pages
     need not hold the microphone for that (see holdMicForBackground). */
  window.GIRGIR_KEEPS_ALIVE = android;

  window.GIRGIR_NATIVE = true;
  document.documentElement.classList.add('native');
  window.GIRGIR_PUBLIC_URL = 'https://mottozo-gettingthere.github.io/girgir/cell/';

  const inCell = /\/cell\/(index\.html)?$/.test(location.pathname);
  /* Pages are named in full (cell/index.html, not cell/): on iPhone and iPad
     the app's file server answers any address without a file name with the
     Wi-Fi page, so cell/ would show Wi-Fi mode. */
  const cellUrl = inCell ? 'index.html' : 'cell/index.html';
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

  /* Same-app links stay in this window, and a link to a folder (cell/, ../)
     names its page, for the same reason as cellUrl. */
  const inApp = href => {
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      if (u.pathname !== location.pathname && u.pathname.endsWith('/')) u.pathname += 'index.html';
      return u.href;
    } catch (e) { return null; }
  };
  const openWindow = window.open;
  window.open = function (url) {
    const u = inApp(url);
    if (u) { location.href = u; return null; }
    return openWindow.apply(window, arguments);
  };
  document.addEventListener('click', ev => {
    if (ev.defaultPrevented) return;
    const a = ev.target && ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const u = inApp(href);
    if (!u) return;
    const blank = a.getAttribute('target') === '_blank';
    if (blank || u !== new URL(href, location.href).href) { ev.preventDefault(); location.href = u; }
  });

  /* Talking without opening Girgir (Android): the floating talk button over
     other apps, and a phone button picked in Settings. Both work only while
     a channel is up; each press reaches the page as 'girgir:ptt'. */
  const BUBBLE_KEY = 'girgir-bubble';
  const bubbleWanted = () => { try { return localStorage.getItem(BUBBLE_KEY) === '1'; } catch (e) { return false; } };
  const ptt = (method, options) => call('Ptt', method, options);
  /* The floating button shows whenever it is turned on and Girgir is
     running: dimmed with no link (a tap opens Girgir), lit during a link
     (hold to talk). Shown again on coming back to Girgir, for example right
     after allowing "Appear on top" in Android's settings. */
  function pttFollow(on) {
    if (!android) return;
    ptt('setActive', { on }).catch(() => {});
    showBubbleIfWanted();
  }
  function showBubbleIfWanted() {
    if (!android) return Promise.resolve(false);
    if (!bubbleWanted()) return ptt('hideBubble').then(() => false, () => false);
    return ptt('showBubble', { linked: up }).then(() => true, () => false);
  }
  if (android) {
    try {
      cap.addListener('Ptt', 'ptt', d => {
        document.dispatchEvent(new CustomEvent('girgir:ptt', { detail: { down: !!(d && d.down), source: d && d.source } }));
      });
    } catch (e) {}
  }

  /* The call service follows the channel. */
  let up = false;
  const service = on => !android ? Promise.resolve() : call('CallService', on ? 'start' : 'stop', {
    text: inCell ? 'Linked over the internet' : 'Linked over Wi-Fi'
  }).catch(() => {});

  /* Pings felt at the chosen strength (Android): the pages hand over a
     pattern with a strength for each step; true when the app took it. */
  if (android) {
    window.girgirVibrate = (timings, amplitudes) => {
      call('CallService', 'vibrate', { timings, amplitudes }).catch(() => {});
      return true;
    };
  }
  document.addEventListener('girgir:channel', ev => {
    const want = !!(ev.detail && ev.detail.up);
    if (want === up) return;
    up = want;
    service(want);
    pttFollow(want);
    /* Never offer an update in the middle of a call. */
    if (want) hideBar();
    else setTimeout(offerUpdate, 1500);
  });
  window.addEventListener('pagehide', () => { if (up) { up = false; service(false); } });

  /* A phone call (ringing or talking) while in a Girgir call: the page
     pauses Girgir until it ends. The call service watches for it. */
  if (android) {
    try {
      cap.addListener('CallService', 'phoneCall', d => {
        document.dispatchEvent(new CustomEvent('girgir:phonecall', { detail: { active: !!(d && d.active) } }));
      });
    } catch (e) {}
  }

  /* A link opened while the app is running. */
  const route = url => {
    if (!hasCode(url)) return;
    if (inCell && window.girgirTakeUrl) window.girgirTakeUrl(url);
    else if (!up) location.href = cellUrl + hashOf(url);
  };
  try { cap.addListener('App', 'appUrlOpen', d => route(d && d.url)); } catch (e) {}

  /* Android's back button: one step back in the page (a pop-up, settings,
     a screen such as How to or Join); with nowhere to go back to, the app
     goes to the background, like Home, so a call keeps going. */
  if (android) {
    try {
      cap.addListener('App', 'backButton', () => {
        let handled = false;
        try { handled = !!(window.girgirBack && window.girgirBack()); } catch (e) {}
        if (!handled) call('App', 'minimizeApp').catch(() => {});
      });
    } catch (e) {}
  }

  /* Which mode the app opens in:
     - opened from an invite link: Internet (5G) mode, with the invite;
     - on Wi-Fi: No internet (Wi-Fi) mode, phone to phone over the Wi-Fi,
       whether or not that Wi-Fi has internet (Android tells; iPhone does
       not, and goes by the next rule);
     - online otherwise: Internet mode, if the internet answers within
       1.5 s; a Wi-Fi or hotspot with no internet gets No internet mode.
     The buttons at the top switch any time. */
  const onWifi = () => { const c = navigator.connection; return !!(c && c.type === 'wifi'); };
  const internet = () => new Promise(done => {
    const t = setTimeout(() => done(false), 1500);
    fetch('https://girgir-turn.mottozo.workers.dev/', { mode: 'no-cors', cache: 'no-store' })
      .then(() => { clearTimeout(t); done(true); }, () => { clearTimeout(t); done(false); });
  });

  /* Opening the app (not moving between its modes): pick the mode. The page
     stays hidden until then, so Wi-Fi mode does not flash up first. The mode
     is picked once: from the launch link, or after 1.5 s without an answer
     from whether the phone is online. A link that answers later still opens. */
  if (!inCell && !location.search && !document.referrer) {
    const root = document.documentElement;
    root.style.visibility = 'hidden';
    let picked = false;
    const stay = () => { root.style.visibility = ''; };
    const pick = url => {
      if (picked) { route(url); return; }
      picked = true;
      if (hasCode(url)) location.replace(cellUrl + hashOf(url));
      else if (navigator.onLine === false || onWifi()) stay();
      else internet().then(ok => { if (ok) location.replace(cellUrl); else stay(); });
    };
    setTimeout(() => { if (!picked) pick(''); }, 1500);
    call('App', 'getLaunchUrl').then(r => pick(r && r.url), () => pick(''));
  }
  /* Settings, "Talk without opening Girgir" (Android app only). */
  function pttSettings() {
    const card = document.querySelector('#sheet .sheet-card');
    if (!card || document.getElementById('pttBox')) return;
    const box = document.createElement('div');
    box.id = 'pttBox';
    box.className = 'ptt-box';
    box.innerHTML =
      '<h3 class="sub">Talk without opening Girgir</h3>' +
      '<button class="sw" id="togBubble" aria-pressed="false"><span class="sw-text">' +
      '<b>\u{1FAE7} Floating talk button</b><span>A round Girgir button over other apps. During a link, hold it to talk (tap twice to open Girgir); with no link, tap it to open Girgir. Drag it anywhere.</span>' +
      '<i id="bubbleNote"></i></span><span class="sw-knob" aria-hidden="true"></span></button>' +
      '<div class="ptt-key"><span class="sw-text"><b>\u{1F518} Phone button</b>' +
      '<span>An extra button on the phone, or a Bluetooth button, held to talk while Girgir is open. Not power or volume.</span>' +
      '<i id="keyNote">Not set</i></span>' +
      '<button class="btn small" id="btnKeySet">Set</button></div>';
    const anchor = card.querySelector('#togBg');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling); else card.appendChild(box);
    const tog = box.querySelector('#togBubble'), bubbleNote = box.querySelector('#bubbleNote');
    const keyNote = box.querySelector('#keyNote'), setBtn = box.querySelector('#btnKeySet');
    let learning = false, learnTimer = 0;

    const render = () => ptt('info').then(i => {
      const on = bubbleWanted();
      tog.setAttribute('aria-pressed', String(on));
      bubbleNote.textContent = on && !i.overlay ? 'Needs "Display over other apps": tap to allow.' : '';
      if (learning) return;
      if (!i.keyCode) { keyNote.textContent = 'Not set'; setBtn.textContent = 'Set'; return; }
      keyNote.textContent = 'Set: ' + String(i.keyName || i.keyCode).replace('KEYCODE_', '').replace(/_/g, ' ').toLowerCase() + ' \u2713';
      setBtn.textContent = 'Change';
    }).catch(() => {});

    tog.onclick = () => ptt('info').then(i => {
      const on = !bubbleWanted();
      try { localStorage.setItem(BUBBLE_KEY, on ? '1' : '0'); } catch (e) {}
      if (on && !i.overlay) ptt('askOverlay').catch(() => {});
      else showBubbleIfWanted();
      render();
    }).catch(() => {});

    setBtn.onclick = () => {
      if (learning) {
        learning = false; clearTimeout(learnTimer);
        ptt('cancelLearn').catch(() => {});
        render();
        return;
      }
      learning = true;
      keyNote.textContent = 'Press and let go of the button now\u2026';
      setBtn.textContent = 'Cancel';
      learnTimer = setTimeout(() => { if (learning) setBtn.click(); }, 15000);
      ptt('learnKey').then(r => {
        learning = false; clearTimeout(learnTimer);
        return ptt('setKey', { code: r.code });
      }).then(() => render(), () => { learning = false; render(); });
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
    render();
  }
  if (android) {
    showBubbleIfWanted();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) showBubbleIfWanted(); });
  }
  if (android) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pttSettings);
    else pttSettings();
  }

  /* Updates. Each time the app is opened or comes back to the screen (at
     most every 30 minutes, never during a call) it looks at its GitHub
     releases. When a newer build is out it downloads
     it quietly, then offers it in a small bar. Update hands it to Android,
     which asks to confirm (and the first time, to allow Girgir to install
     its updates). Android keeps the name and settings. */
  const LATEST = 'https://api.github.com/repos/mottozo-gettingthere/girgir/releases/latest';
  const CHECK_EVERY_MS = 30 * 60 * 1000;
  const RECHECK_BEFORE_INSTALL_MS = 10 * 60 * 1000;
  const CHECKED_KEY = 'girgir-update-checked';
  const READY_KEY = 'girgir-update-ready';
  const LATER_KEY = 'girgir-update-later';
  let checking = false, bar = null;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    drop(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const readyUpdate = () => { try { return JSON.parse(store.get(READY_KEY) || 'null'); } catch (e) { return null; } };

  function hideBar() { if (bar) bar.hidden = true; }

  function showBar(text, label, onTap) {
    if (!document.body) return;
    if (!bar) {
      bar = document.createElement('div');
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));' +
        'z-index:9999;display:flex;align-items:center;gap:10px;padding:10px 10px 10px 14px;border-radius:14px;' +
        'background:#121a1e;color:#e6efed;border:1px solid #4fb6a3;box-shadow:0 8px 28px rgba(0,0,0,.45);' +
        'font:14px/1.35 system-ui,-apple-system,sans-serif';
      const msg = document.createElement('span');
      msg.style.flex = '1';
      const go = document.createElement('button');
      go.style.cssText = 'border:0;border-radius:10px;padding:9px 14px;background:#4fb6a3;color:#06110f;font:600 14px system-ui,sans-serif';
      const later = document.createElement('button');
      later.textContent = '×';
      later.setAttribute('aria-label', 'Later');
      later.style.cssText = 'border:0;background:none;color:#9fb3ae;font:22px/1 system-ui,sans-serif;padding:4px 6px';
      later.onclick = () => { hideBar(); try { sessionStorage.setItem(LATER_KEY, '1'); } catch (e) {} };
      bar.append(msg, go, later);
      document.body.appendChild(bar);
    }
    bar.firstChild.textContent = text;
    bar.children[1].textContent = label;
    bar.children[1].onclick = onTap;
    bar.hidden = false;
  }

  function offerUpdate() {
    const r = readyUpdate();
    let later = false;
    try { later = sessionStorage.getItem(LATER_KEY) === '1'; } catch (e) {}
    if (!r || up || later) { hideBar(); return; }
    showBar('A new Girgir is ready' + (r.code > 100 ? ': build ' + (r.code - 100) : '') + '.', 'Update', installUpdate);
  }

  async function installUpdate() {
    if (up) return;
    /* A download from an earlier check can be out of date: a newer build
       may be out, or Android may refuse that one. Look again first (it
       fetches only if there is something newer). */
    const last = Number(store.get(CHECKED_KEY)) || 0;
    if (Date.now() - last > RECHECK_BEFORE_INSTALL_MS) {
      store.drop(CHECKED_KEY);
      await checkUpdate();
    }
    try {
      const r = await call('Updater', 'install');
      if (r && r.status === 'needs-permission') {
        showBar('Allow Girgir to install its updates, then come back and tap Update.', 'Update', installUpdate);
      } else {
        showBar('Installing… Android asks you to confirm.', 'Update', installUpdate);
      }
    } catch (e) {
      /* The download is gone (cleared cache): fetch it again next time. */
      store.drop(READY_KEY);
      store.drop(CHECKED_KEY);
      hideBar();
      checkUpdate();
    }
  }

  async function checkUpdate() {
    if (checking || up || navigator.onLine === false) return;
    const last = Number(store.get(CHECKED_KEY)) || 0;
    if (Date.now() - last < CHECK_EVERY_MS) { offerUpdate(); return; }
    checking = true;
    try {
      const info = await call('Updater', 'info');
      const have = Number(info && info.versionCode) || 0;
      const r = readyUpdate();
      if (r && r.code <= have) store.drop(READY_KEY);
      const res = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!res.ok) return;
      const rel = await res.json();
      store.set(CHECKED_KEY, String(Date.now()));
      const m = /^android-(.+)-(\d+)$/.exec(String(rel.tag_name || ''));
      const code = m ? 100 + Number(m[2]) : 0;
      const asset = (rel.assets || []).find(a => a && a.name === 'Girgir.apk');
      if (!asset || code <= have) return;
      const ready = readyUpdate();
      if (!ready || ready.code < code) {
        const got = await call('Updater', 'download', { url: String(asset.browser_download_url) });
        store.set(READY_KEY, JSON.stringify({ code: Number(got.versionCode) || code, name: m[1] }));
      }
    } catch (e) {
      /* Offline, rate limited or no release yet: try again later. */
    } finally {
      checking = false;
    }
    offerUpdate();
  }

  /* The build number, under the version at the bottom of the start screen,
     so it is easy to tell which build a phone has. */
  function showBuild() {
    call('Updater', 'info').then(info => {
      const build = (Number(info && info.versionCode) || 0) - 100;
      if (build <= 0) return;
      const st = document.createElement('style');
      st.textContent = '#verFoot::after{content:" \\00b7  build ' + build + '"}';
      document.head.appendChild(st);
    }).catch(() => {});
  }

  try {
    cap.addListener('Updater', 'updateStatus', d => {
      /* Not installed (refused, or cancelled): look at the releases again
         before the next try, in case a newer, installable build is out. */
      if (d && d.status === 'failed') {
        store.drop(READY_KEY);
        store.drop(CHECKED_KEY);
        showBar('The update did not install. Tap Retry to fetch it again.', 'Retry', () => { hideBar(); checkUpdate(); });
      } else if (d && d.status === 'cancelled') {
        store.drop(CHECKED_KEY);
        offerUpdate();
      }
    });
  } catch (e) {}
  if (android) {
    showBuild();
    setTimeout(checkUpdate, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkUpdate, 1500); });
  }
})();
