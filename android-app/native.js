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
  /* Only the Android app checks for its own updates (the ⟳ by the version). */
  if (!android) document.documentElement.classList.add('no-vercheck');
  window.GIRGIR_PUBLIC_URL = 'https://mottozo-gettingthere.github.io/girgir/cell/';

  const inCell = /\/cell\/(index\.html)?$/.test(location.pathname);
  /* Pages are named in full (cell/index.html, not cell/): on iPhone and iPad
     the app's file server answers any address without a file name with the
     Wi-Fi page, so cell/ would show Wi-Fi mode. */
  const cellUrl = inCell ? 'index.html' : 'cell/index.html';
  /* A two-way code (E1...) or a one-link invite (P1...). */
  /* An invite or reply in a link: after # on the web address, or in the
     path of a girgir://invite/<code> link (Chrome hands invites to the app
     that way). Returns '#<code>~<name>' or ''. */
  const CODE_RE = /(E1[OA][DZP][A-Za-z0-9_-]{16,}|P1[A-Za-z0-9_-]{22}|H1[A-Za-z0-9_-]{22})(~[^#&?\s/]*)?/;
  const codeHash = url => { const m = CODE_RE.exec(String(url || '')); return m ? '#' + m[1] + (m[2] || '') : ''; };
  const hasCode = url => !!codeHash(url);
  /* A household links up over the internet, so with one the app opens in
     Internet mode whenever the internet answers, Wi-Fi or not. */
  const hasHouse = () => { try { return !!localStorage.getItem('girgir5g-house'); } catch (e) { return false; } };
  const hashOf = url => codeHash(url);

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
  /* The floating button: Android shows it as soon as Girgir leaves the
     screen and removes it when Girgir is back (MainActivity), dimmed with no
     link (a tap opens Girgir) and lit during one (hold to talk). The page
     only says whether it is turned on and whether a link is up. */
  function pttFollow(on) {
    if (!android) return;
    ptt('setActive', { on }).catch(() => {});
  }
  /* A page that has just opened has nobody linked yet: forget what an
     earlier page said, so the bubble never stays up for a call that is gone
     (0.94 / 0.41). */
  pttFollow(false);
  /* The other person talking: the floating button glows teal. */
  if (android) {
    document.addEventListener('girgir:hearing', ev => {
      ptt('setHearing', { on: !!(ev.detail && ev.detail.on) }).catch(() => {});
    });
  }
  function syncBubble() {
    if (!android) return;
    ptt('setBubble', { on: bubbleWanted() }).catch(() => {});
    /* The page keeps the microphone ready during a link while it is on. */
    document.dispatchEvent(new CustomEvent('girgir:bubble', { detail: { on: bubbleWanted() } }));
  }
  window.girgirBubbleOn = () => android && bubbleWanted();
  if (android) {
    try {
      cap.addListener('Ptt', 'ptt', d => {
        document.dispatchEvent(new CustomEvent('girgir:ptt', { detail: { down: !!(d && d.down), source: d && d.source } }));
      });
    } catch (e) {}
  }

  /* The local network, for a household at home with no internet (Android):
     the page's sealed notes go to the other phones on the same Wi-Fi or
     hotspot, and theirs come back as 'girgir:lan' events. */
  if (android) {
    window.girgirLan = {
      start: () => call('Lan', 'start').then(() => true, () => false),
      stop: () => call('Lan', 'stop').catch(() => {}),
      send: (data, addr) => call('Lan', 'send', addr ? { data, addr } : { data }).catch(() => {})
    };
    try {
      cap.addListener('Lan', 'note', d => {
        document.dispatchEvent(new CustomEvent('girgir:lan', { detail: { addr: d && d.addr, data: d && d.data } }));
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
    /* The output chosen in Sound applies only while a channel is up. */
    if (android) call('AudioRoute', 'call', { on: want }).catch(() => {});
    /* Watch for other apps recording while a channel is up (0.95 / 0.42). */
    if (android) call('AudioRoute', 'watchMic', { on: want }).catch(() => {});
    if (!want) { linked = false; pttFollow(false); }
    /* Never offer an update in the middle of a call. */
    if (want) hideBar();
    else setTimeout(offerUpdate, 1500);
  });
  /* The floating button (and a phone button) only while someone else is
     linked: not for an empty channel or a household waiting alone. */
  let linked = false;
  document.addEventListener('girgir:linked', ev => {
    const on = !!(ev.detail && ev.detail.on) && up;
    if (on === linked) return;
    linked = on;
    pttFollow(on);
  });
  window.addEventListener('pagehide', () => { if (up) { up = false; service(false); } linked = false; pttFollow(false); });

  /* A quiet call rests (30d-rest.js): Android's side of it lets go too. */
  if (android) document.addEventListener('girgir:rest', ev => { if (up) call('CallService', 'rest', { on: !!(ev.detail && ev.detail.on) }).catch(() => {}); });

  /* A phone call (ringing or talking) while in a Girgir call: the page
     pauses Girgir until it ends. The call service watches for it. */
  if (android) {
    try {
      cap.addListener('CallService', 'phoneCall', d => {
        document.dispatchEvent(new CustomEvent('girgir:phonecall', { detail: { active: !!(d && d.active) } }));
      });
      /* The call's own notification: what it shows, and its buttons. */
      window.girgirCallSay = o => { if (up) call('CallService', 'say', o).catch(() => {}); };
      cap.addListener('CallService', 'act', d => {
        const a = d && d.a;
        if (a === 'end') { if (window.girgirEndCall) window.girgirEndCall(); }
        else document.dispatchEvent(new CustomEvent('girgir:callact', { detail: { a } }));
      });
    } catch (e) {}
    /* A page that has just opened has no call: whatever an earlier page left on goes off. */
    service(false);
    call('AudioRoute', 'call', { on: false }).catch(() => {});
    call('AudioRoute', 'watchMic', { on: false }).catch(() => {});
  }

  if (android) {
    try {
      cap.addListener('AudioRoute', 'recording', d => {
        document.dispatchEvent(new CustomEvent('girgir:recording', { detail: { count: (d && d.count) | 0, silenced: (d && d.silenced) | 0 } }));
      });
    } catch (e) {}
    /* While Girgir lets another app have the microphone, leave the phone's
       call mode too, or that app may still be kept quiet. */
    document.addEventListener('girgir:micyield', ev => {
      if (!up) return;
      call('AudioRoute', 'call', { on: !(ev.detail && ev.detail.on) }).catch(() => {});
    });
  }

  /* Invite links open in the browser on Android 12+ until GirGir's link is
     turned on in Android's "Open by default" (they are not verified App
     Links). When an invite reached the app through the browser's hand-over
     (a girgir:// link), the start screen offers once to turn it on
     (girgir-links-want, then girgir-links-asked); Settings has it too. */
  const LINKS_ASKED = 'girgir-links-asked', LINKS_WANT = 'girgir-links-want';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const linksNote = url => { if (android && /^girgir:/i.test(String(url || '')) && !lsGet(LINKS_ASKED)) lsSet(LINKS_WANT, '1'); };
  let linksTimer = 0;
  const linksOffer = () => {
    if (!android || !inCell || lsGet(LINKS_ASKED) || lsGet(LINKS_WANT) !== '1') return;
    if (linksTimer) return;
    linksTimer = setInterval(() => {
      if (lsGet(LINKS_ASKED)) { clearInterval(linksTimer); return; }
      if (document.hidden || !window.girgirTimed || document.body.dataset.view !== 'setup') return;
      if (document.querySelector('.sheet:not([hidden])')) return;
      clearInterval(linksTimer);
      call('Updater', 'links').then(r => {
        lsSet(LINKS_ASKED, '1');
        if (!r || !r.can || r.on) return;
        window.girgirTimed('Open invites straight in GirGir?',
          'That invite opened in the browser first. Turn on GirGir\u2019s link and the next one opens here: on the next screen tap Add link, tick it, then Add.',
          [{ label: 'Show me', value: 'yes', primary: true }, { label: 'Not now', value: 'no' }], 10000, 'no')
          .then(v => { if (v === 'yes') call('Updater', 'openLinks').catch(() => {}); });
      }).catch(() => {});
    }, 4000);
  };
  if (android && inCell) call('App', 'getLaunchUrl').then(r => { linksNote(r && r.url); linksOffer(); }, () => linksOffer());

  /* A link opened while the app is running. */
  const route = url => {
    linksNote(url);
    const h = codeHash(url);
    if (!h) return;
    if (inCell && window.girgirTakeUrl) window.girgirTakeUrl(location.href.split('#')[0] + h);
    else if (!up) location.href = cellUrl + h;
  };
  try { cap.addListener('App', 'appUrlOpen', d => { route(d && d.url); linksOffer(); }); } catch (e) {}

  /* Android's back button: one step back in the page; with nowhere to go back to, leave
     GirGir with the call on, or close it. */
  if (android) {
    try {
      cap.addListener('App', 'backButton', () => {
        if (askOpen) { if (askClose) askClose(); return; }
        let handled = false;
        try { handled = !!(window.girgirBack && window.girgirBack()); } catch (e) {}
        if (handled) return;
        const away = () => call('App', 'minimizeApp').catch(() => {});
        /* Still loading, or moving between the two pages: only step aside. */
        if (!window.girgirBack) { away(); return; }
        /* No call: close, so nothing holds the microphone (0.94 / 0.41). */
        const quit = () => call('App', 'exitApp').catch(away);
        /* Leaving with the call on: with the floating button if it is on; the first time,
           a card with its picture offers it. Either way the call goes on. */
        const keepLinked = () => ptt('info').then(i => {
          if (bubbleWanted() ? i && i.overlay : asked()) away(); else askBubble(away);
        }).catch(away);
        /* The page asks (21b-back.js); false: there is no call. */
        try { if (window.girgirLeaveAsk && window.girgirLeaveAsk(keepLinked, quit)) return; } catch (e) {}
        if (up) away(); else quit();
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
     from whether the phone is online. A link that answers later still opens.
     Moving between the modes is told apart from opening by the window's name,
     which lasts for the app's life: on iPhone and iPad the pages carry no
     referrer, so without it tapping No internet bounced back to Internet. */
  const opening = window.name !== 'girgir-app';
  window.name = 'girgir-app';
  if (!inCell && opening && !location.search && !document.referrer) {
    const root = document.documentElement;
    root.style.visibility = 'hidden';
    let picked = false;
    const stay = () => { root.style.visibility = ''; };
    const pick = url => {
      if (picked) { route(url); return; }
      picked = true;
      linksNote(url);
      if (hasCode(url)) location.replace(cellUrl + hashOf(url));
      /* A household links up with or without internet (on Android, over
         the Wi-Fi when there is none), so with one the app opens on it. */
      else if (hasHouse() && android) location.replace(cellUrl);
      else if (navigator.onLine === false || (onWifi() && !hasHouse())) stay();
      else internet().then(ok => { if (ok) location.replace(cellUrl); else stay(); });
    };
    setTimeout(() => { if (!picked) pick(''); }, 1500);
    call('App', 'getLaunchUrl').then(r => pick(r && r.url), () => pick(''));
  }
  /* The first time someone leaves Girgir during a link, offer the floating
     talk button, with a picture of it. With the back button the question
     comes before leaving; after Home or switching apps (when Girgir may not
     put anything on screen) it comes on returning. Asked once. */
  const ASKED_KEY = 'girgir-bubble-asked';
  let askOpen = false, askClose = null, leftDuringLink = false;
  const asked = () => { try { return localStorage.getItem(ASKED_KEY) === '1'; } catch (e) { return true; } };
  const shouldAskBubble = () => android && up && linked && !asked() && !bubbleWanted();
  const BUBBLE_ART =
    '<svg class="bubble-art" viewBox="0 0 240 150" aria-hidden="true">' +
    '<rect x="62" y="6" width="116" height="138" rx="16" fill="#0d1417" stroke="#2c3d44" stroke-width="2"/>' +
    '<rect x="70" y="18" width="100" height="116" rx="6" fill="#16222a"/>' +
    [0, 1, 2].map(r => [0, 1, 2].map(c =>
      '<rect x="' + (78 + c * 30) + '" y="' + (28 + r * 30) + '" width="20" height="20" rx="6" fill="' +
      ['#3a4f5a', '#2f5e57', '#5a4a33', '#3d3f5c', '#2f4a5e', '#4c3a4f', '#365443', '#58433a', '#33505e'][r * 3 + c] + '"/>').join('')).join('') +
    '<circle cx="160" cy="112" r="24" fill="rgba(240,168,48,0.12)"/>' +
    '<circle cx="160" cy="112" r="17" fill="#121a1e" stroke="#f0a830" stroke-width="3.5"/>' +
    '<circle cx="160" cy="112" r="3" fill="#e6efed"/>' +
    '<path d="M154 106a8.5 8.5 0 0 0 0 12M166 106a8.5 8.5 0 0 1 0 12" fill="none" stroke="#e6efed" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M186 96a26 26 0 0 1 0 32M194 90a34 34 0 0 1 0 44" fill="none" stroke="#f0a830" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M171 140c2-9 4-15 9-17 4-1 7 2 7 6v-9c0-3 5-4 6 0v6c0-3 5-3 6 1v4c1-3 5-2 5 2 0 9-3 15-8 19z" fill="#e8c9a6" stroke="#8a6d52" stroke-width="1.2"/>' +
    '</svg>';

  function askBubble(after) {
    if (askOpen || !document.body) return;
    askOpen = true;
    try { localStorage.setItem(ASKED_KEY, '1'); } catch (e) {}
    if (!document.getElementById('bubbleAskStyle')) {
      const st = document.createElement('style');
      st.id = 'bubbleAskStyle';
      st.textContent = '.bubble-ask .pop-title::before{content:none}' +
        '.bubble-art{width:100%;max-width:280px;height:auto;margin:0 auto 4px;display:block}' +
        '.bubble-ask .pop-card .btn + .btn{margin-top:0}';
      document.head.appendChild(st);
    }
    const box = document.createElement('div');
    box.className = 'pop bubble-ask';
    box.dataset.kind = 'ok';
    box.setAttribute('role', 'dialog');
    box.innerHTML = '<div class="pop-card">' + BUBBLE_ART +
      '<b class="pop-title">Back to GirGir in one tap \u{1FAE7}</b>' +
      '<p class="pop-text">A round GirGir button floats over your other apps while you are linked. It glows when someone talks; tap it to go straight back.</p>' +
      '<button class="btn primary" data-a="yes">Yes, show it</button>' +
      '<button class="btn" data-a="no">Not now</button>' +
      '<p class="note" style="margin:2px 0 0;text-align:center">You can change this any time in Settings.</p></div>';
    const done = yes => {
      box.remove();
      askOpen = false;
      if (yes) {
        try { localStorage.setItem(BUBBLE_KEY, '1'); } catch (e) {}
        syncBubble();
        ptt('info').then(i => { if (!i.overlay) ptt('askOverlay').catch(() => {}); else if (after) after(); })
          .catch(() => { if (after) after(); });
        return;
      }
      if (after) after();
    };
    /* Back: the card goes, and nothing else happens. */
    askClose = () => { box.remove(); askOpen = false; askClose = null; };
    box.querySelector('[data-a="yes"]').onclick = () => done(true);
    box.querySelector('[data-a="no"]').onclick = () => done(false);
    document.body.appendChild(box);
  }
  if (android) {
    try {
      cap.addListener('Ptt', 'appVisible', d => {
        const visible = !!(d && d.visible);
        if (!visible) { if (shouldAskBubble()) leftDuringLink = true; return; }
        if (leftDuringLink && shouldAskBubble()) { leftDuringLink = false; setTimeout(() => askBubble(null), 400); }
      });
    } catch (e) {}
  }

  /* Raise to ear: on unless switched off (girgir-ear '0'). */
  const earWanted = () => { try { return localStorage.getItem('girgir-ear') !== '0'; } catch (e) { return true; } };
  if (android) call('AudioRoute', 'ear', { on: earWanted() }).catch(() => {});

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
      '<b>\u{1FAE7} Floating talk button</b><span>A round Girgir button over other apps, only while someone else is linked. It glows when someone talks; tap it to go back to Girgir. Drag it anywhere. Your microphone is free for other apps while you are away.</span>' +
      '<i id="bubbleNote"></i></span><span class="sw-knob" aria-hidden="true"></span></button>' +
      '<div class="ptt-key"><span class="sw-text"><b>\u{1F518} Phone button</b>' +
      '<span>An extra button on the phone, or a Bluetooth button, held to talk while Girgir is open. Not power or volume.</span>' +
      '<i id="keyNote">Not set</i></span>' +
      '<button class="btn small" id="btnKeySet">Set</button></div>' +
      '<button class="sw" id="togNativeVoice" aria-pressed="false" hidden><span class="sw-text">' +
      '<b>\u{1F9EA} New voice engine (test)</b><span>The voice runs in the app itself: it keeps working with the screen off and uses the phone\u2019s own echo and noise cleaning. Voice effects pause while it is on. Girgir restarts the page to switch.</span>' +
      '<i id="nativeVoiceNote"></i></span><span class="sw-knob" aria-hidden="true"></span></button>' +
      '<button class="sw" id="togEar" aria-pressed="true"><span class="sw-text">' +
      '<b>\u{1F442} Raise to ear</b><span>In a call, hold the phone to your ear: the sound moves to the earpiece and the screen goes dark. Move it away and it plays out loud again. Not with a headset or Bluetooth.</span>' +
      '<i id="earNote"></i></span><span class="sw-knob" aria-hidden="true"></span></button>' +
      '<button class="sw" id="togCarKeys" aria-pressed="true" hidden><span class="sw-text">' +
      '<b>\u{1F697} Bluetooth and car buttons</b><span>Calls from friends show on your headset, in the car and on a watch: their buttons answer, decline and hang up. A phone call puts GirGir on hold.</span>' +
      '<i id="carNote"></i></span><span class="sw-knob" aria-hidden="true"></span></button>' +
      '<div class="ptt-key" id="linksRow"><span class="sw-text"><b>\u{1F517} Open invites in GirGir</b>' +
      '<span>Invite links open straight in the app, not the browser. Android: Add link, tick it, Add.</span>' +
      '<i id="linksNote"></i></span>' +
      '<button class="btn small" id="btnLinks">Set</button></div>';
    const anchor = card.querySelector('#togBg');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling); else card.appendChild(box);
    const tog = box.querySelector('#togBubble'), bubbleNote = box.querySelector('#bubbleNote');
    const keyNote = box.querySelector('#keyNote'), setBtn = box.querySelector('#btnKeySet');
    let learning = false, learnTimer = 0;

    const render = () => ptt('info').then(i => {
      const on = bubbleWanted();
      tog.setAttribute('aria-pressed', String(on));
      bubbleNote.textContent = !on ? '' : !i.overlay ? 'Needs "Appear on top" (Display over other apps): tap to allow.'
        : '\u2713 On. It appears when you leave Girgir: Home or another app.';
      if (learning) return;
      if (!i.keyCode) { keyNote.textContent = 'Not set'; setBtn.textContent = 'Set'; return; }
      keyNote.textContent = 'Set: ' + String(i.keyName || i.keyCode).replace('KEYCODE_', '').replace(/_/g, ' ').toLowerCase() + ' \u2713';
      setBtn.textContent = 'Change';
    }).catch(() => {});

    tog.onclick = () => ptt('info').then(i => {
      const on = !bubbleWanted();
      try { localStorage.setItem(BUBBLE_KEY, on ? '1' : '0'); } catch (e) {}
      syncBubble();
      if (on && !i.overlay) ptt('askOverlay').catch(() => {});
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

    /* The new voice engine (test, 1.00 / 0.47): shown when the app has it. */
    const ear = box.querySelector('#togEar'), earNote = box.querySelector('#earNote');
    if (ear) {
      const paintEar = r => {
        const on = earWanted();
        ear.setAttribute('aria-pressed', String(on));
        if (r && r.sensor === false) { ear.hidden = true; return; }
        earNote.textContent = '';
      };
      ear.onclick = () => {
        try { localStorage.setItem('girgir-ear', earWanted() ? '0' : '1'); } catch (e) {}
        call('AudioRoute', 'ear', { on: earWanted() }).then(paintEar, () => paintEar());
      };
      call('AudioRoute', 'ear', { on: earWanted() }).then(paintEar, () => paintEar());
    }
    const car = box.querySelector('#togCarKeys'), carNote = box.querySelector('#carNote');
    const CallsP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Calls;
    if (car && CallsP && CallsP.state) {
      const paintCar = r => {
        if (!r || !r.supported) { car.hidden = true; return; }
        car.hidden = false;
        car.setAttribute('aria-pressed', String(!!r.on));
        carNote.textContent = r.on ? '' : 'Off: only GirGir\u2019s own screen answers';
      };
      car.onclick = () => CallsP.enable({ on: car.getAttribute('aria-pressed') !== 'true' }).then(() => CallsP.state()).then(paintCar).catch(() => {});
      CallsP.state().then(paintCar).catch(() => { car.hidden = true; });
    }
    const lRow = box.querySelector('#linksRow'), lNote = box.querySelector('#linksNote'), lBtn = box.querySelector('#btnLinks');
    if (lRow) {
      const paintLinks = () => call('Updater', 'links').then(r => {
        if (!r || !r.can) { lRow.hidden = true; return; }
        lNote.textContent = r.on ? '\u2713 On' : 'Off: invites open in the browser';
        lBtn.textContent = r.on ? 'Change' : 'Turn on';
      }).catch(() => { lRow.hidden = true; });
      lBtn.onclick = () => { lsSet(LINKS_ASKED, '1'); call('Updater', 'openLinks').catch(() => {}); };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) paintLinks(); });
      paintLinks();
    }
    const nv = box.querySelector('#togNativeVoice'), nvNote = box.querySelector('#nativeVoiceNote');
    const V = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Voice;
    if (nv && V && V.available) {
      V.available().then(() => {
        const on = (() => { try { return localStorage.getItem('girgir-native-voice') === '1'; } catch (e) { return false; } })();
        nv.hidden = false;
        nv.setAttribute('aria-pressed', String(on));
        nvNote.textContent = on ? (window.girgirNativeVoice ? '\u2713 On' : 'On after a restart') : '';
        nv.onclick = () => {
          const now = nv.getAttribute('aria-pressed') !== 'true';
          try { localStorage.setItem('girgir-native-voice', now ? '1' : '0'); } catch (e) {}
          nv.setAttribute('aria-pressed', String(now));
          nvNote.textContent = 'Restarting\u2026';
          if (window.girgirEndCall) { try { window.girgirEndCall(); } catch (e) {} }
          setTimeout(() => location.reload(), 600);
        };
      }).catch(() => {});
    }
  }
  syncBubble();
  if (android) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pttSettings);
    else setTimeout(pttSettings, 0); /* after the whole file */
  }

  /* The wake-up to ring (Firebase, through the Worker). This phone's
     wake-up address is kept in girgir-push-token and handed to the pages
     (window.girgirPush, event girgir:pushtoken); a page shares it only with
     friends, sealed. Wake-ups arrive as girgir:push {k, t, id, b, opened}.
     Nothing asks for notification permission here: a page asks at the
     right moment with girgirPush.ask(). */
  const Push = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Push;
  if (android && Push && Push.token) {
    const tell = tok => {
      if (!tok) return;
      try { localStorage.setItem('girgir-push-token', tok); } catch (e) {}
      window.dispatchEvent(new CustomEvent('girgir:pushtoken', { detail: { token: tok } }));
    };
    /* Calls are handled by the Internet page. On the No internet page, an
       answered call, a shortcut, or a ring while no call is up moves to it,
       carrying the wake-up (girgir-push-hand, read there within a minute). */
    const HAND = 'girgir-push-hand';
    const onCell = /\/cell\//.test(location.pathname);
    const fire = m => {
      if (!m || !m.k) return;
      if (!onCell && ((m.k === 'ring' && m.t !== 'test') || m.k === 'dial' || (m.k === 'msg' && m.opened))) {
        const busy = document.body && document.body.dataset.view === 'live';
        if (m.opened || !busy) {
          try { localStorage.setItem(HAND, JSON.stringify(Object.assign({}, m, { handAt: Date.now() }))); } catch (e) {}
          location.href = 'cell/index.html';
          return;
        }
      }
      window.dispatchEvent(new CustomEvent('girgir:push', { detail: m }));
    };
    if (onCell) {
      try {
        const h = JSON.parse(localStorage.getItem(HAND) || 'null');
        localStorage.removeItem(HAND);
        if (h && Date.now() - (h.handAt || 0) < 60000) {
          const go = () => setTimeout(() => window.dispatchEvent(new CustomEvent('girgir:push', { detail: h })), 900);
          if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
        }
      } catch (e) {}
    }
    window.girgirPush = {
      token: () => { try { return localStorage.getItem('girgir-push-token') || ''; } catch (e) { return ''; } },
      setFriends: list => Push.setFriends({ list: list || [] }).catch(() => {}),
      setShortcuts: list => (Push.setShortcuts ? Push.setShortcuts({ list: list || [] }).catch(() => {}) : null),
      state: () => Push.state().then(r => r.notify, () => 'denied'),
      ask: () => Push.ask().then(r => r.notify, () => 'denied'),
      /* The ringtone Android rings with when GirGir is closed (Settings). */
      setRing: tone => Push.setRing({ tone }).catch(() => {}),
      /* Android's notification settings: 'app' or 'ring' (the ringtone). */
      settings: kind => (Push.settings ? Push.settings({ kind: kind || 'app' }) : Promise.reject(new Error('old app'))),
      /* Calls missed or declined while GirGir was closed (call history). */
      ready: () => Push.ready(),
      fix: k => Push.fix({ k }),
      testRing: () => Push.testRing({ ms: 5000 }),
      setMsg: sound => Push.setMsg({ sound }).catch(() => {}),
      clear: (t, text) => Push.clear({ t, text: !!text }).catch(() => {}),
      note: o => Push.note(o).catch(() => {}),
      texts: () => Push.texts().then(r => (r && Array.isArray(r.list) ? r.list : []), () => []),
      calls: () => (Push.calls ? Push.calls().then(r => (r && Array.isArray(r.list) ? r.list : []), () => []) : Promise.resolve([]))
    };
    try {
      const rt = localStorage.getItem('girgir-ringtone');
      if (rt) window.girgirPush.setRing(rt);
    } catch (e) { /* storage blocked: Android keeps Glow */ }
    Push.addListener('token', r => tell(r && r.token));
    Push.addListener('message', fire);
    Push.addListener('texts', () => document.dispatchEvent(new CustomEvent('girgir:texts')));
    Push.token().then(r => tell(r && r.token), () => {});
    const opened = () => Push.pending().then(fire, () => {});
    if (document.readyState === 'complete') setTimeout(opened, 800);
    else window.addEventListener('load', () => setTimeout(opened, 800));
  }

  /* Bluetooth and car buttons (CallLink, Android 8+): a call that rings
     (in or out) is also a call in Android's calling system, so a headset,
     the car or a watch answers, declines and hangs up. The Internet page
     says when a call rings, is on or ends (window.girgirCalls); the buttons
     come back as girgir:callkey {k: answer|decline, t, id}, and a hang-up
     ends the call here. Settings: "Bluetooth and car buttons". */
  const Calls = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Calls;
  if (android && Calls && Calls.state) {
    window.girgirCalls = {
      incoming: (t, id, name) => Calls.incoming({ t: t || '', id: String(id || ''), name: name || '' }).catch(() => {}),
      outgoing: (t, id, name) => Calls.outgoing({ t: t || '', id: String(id || ''), name: name || '' }).catch(() => {}),
      active: () => Calls.active().catch(() => {}),
      end: why => Calls.end({ why: why || '' }).catch(() => {})
    };
    try {
      Calls.addListener('hangup', () => {
        try { if (window.girgirEndCall) window.girgirEndCall(); } catch (e) {}
      });
      ['answer', 'decline'].forEach(k => Calls.addListener(k, d => {
        window.dispatchEvent(new CustomEvent('girgir:callkey', { detail: Object.assign({}, d || {}, { k }) }));
      }));
    } catch (e) {}
  }

  /* iPhone and iPad: a call with someone in it is a call of the phone itself
     (CallsPlugin, owner, 29 December: "like Zoom, WhatsApp"). The system can
     take the sound away from a web page when it does this, so the sound is
     checked after the start: still broken 5 and 8 s in = the call leaves the
     system, the sound is repaired, and it stays off on this phone until it is
     switched on again in Settings (girgir-syscall: '0' off, 'x' it broke). */
  const iosCalls = !android && Calls && Calls.start;
  if (iosCalls) {
    const KEY = 'girgir-syscall';
    let on = false, gen = 0, tog = null;
    const wanted = () => !['0', 'x'].includes(lsGet(KEY));
    const info = () => { try { return window.girgirCallInfo ? window.girgirCallInfo() : null; } catch (e) { return null; } };
    const over = () => { gen++; if (on) { on = false; Calls.finish().catch(() => {}); } };
    const begin = () => {
      const i = info();
      if (!up || !wanted()) return;
      const first = !on;
      on = true;
      Calls.start({ name: (i && i.name) || 'GirGir' }).then(() => {
        if (!first) return;
        const g = ++gen;
        let bad = 0;
        [2500, 5000, 8000].forEach((ms, k) => setTimeout(() => {
          if (g !== gen || !on || document.hidden) return;
          const n = info();
          if (!n || n.ok) { bad = 0; return; }
          if (++bad < 3 || k < 2) { if (k === 0 && window.girgirSoundFix) window.girgirSoundFix('the phone call view'); return; }
          lsSet(KEY, 'x'); paint(); over();
          setTimeout(() => window.girgirSoundFix && window.girgirSoundFix('without the phone call view'), 600);
        }, ms));
      }, () => { on = false; });
    };
    document.addEventListener('girgir:linked', ev => { if (ev.detail && ev.detail.on) begin(); });
    document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) over(); });
    window.addEventListener('pagehide', over);
    let said = false;
    window.girgirMuted = m => { if (on && m !== said) { said = m; Calls.muted({ on: m }).catch(() => {}); } };
    try {
      Calls.addListener('hangup', () => { on = false; gen++; try { if (window.girgirEndCall) window.girgirEndCall(); } catch (e) {} });
      Calls.addListener('mute', d => { said = !!(d && d.on); document.dispatchEvent(new CustomEvent('girgir:sysmute', { detail: { on: said } })); });
      Calls.addListener('hold', d => document.dispatchEvent(new CustomEvent('girgir:phonecall', { detail: { active: !!(d && d.on) } })));
    } catch (e) {}
    const paint = () => {
      if (!tog) return;
      tog.setAttribute('aria-pressed', String(wanted()));
      tog.querySelector('i').textContent = lsGet(KEY) === 'x' ? 'Switched itself off: the sound stopped with it' : '';
    };
    const row = () => {
      const card = document.querySelector('#sheet .sheet-card'), at = card && card.querySelector('#togBg');
      if (!card || tog) return;
      const box = document.createElement('div');
      box.className = 'switches';
      box.innerHTML = '<button class="sw" id="togSysCall" aria-pressed="true"><span class="sw-text"><b>\u{1F4DE} Show calls like phone calls</b>' +
        '<span>The green call sign, the lock screen and your headset\u2019s buttons work for GirGir too.</span><i></i></span><span class="sw-knob" aria-hidden="true"></span></button>';
      tog = box.firstChild;
      if (at && at.parentNode) at.parentNode.insertBefore(tog, at); else card.appendChild(tog);
      tog.onclick = () => { lsSet(KEY, wanted() ? '0' : '1'); paint(); if (wanted()) { if (linked) begin(); } else over(); };
      paint();
    };
    if (document.readyState === 'complete') setTimeout(row, 0); else window.addEventListener('load', () => setTimeout(row, 0));
  }

  /* Updates. Each time the app is opened or comes back to the screen (at
     most every 5 minutes, never during a call) it looks at its GitHub
     releases. When a newer build is out it downloads
     it quietly, then offers it in a small bar. Update hands it to Android,
     which asks to confirm (and the first time, to allow Girgir to install
     its updates). Android keeps the name and settings. */
  const LATEST = 'https://api.github.com/repos/mottozo-gettingthere/girgir/releases/latest';
  /* One version for everyone (owner, 27 December): no separate betas. */
  const CHECK_EVERY_MS = 5 * 60 * 1000;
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

  /* Everything about an update lives in one small button beside the version
     at the bottom of the start screen (#verUp): "Update to build N", then
     what happened. Never a card over the screen. */
  function verUp() { return document.getElementById('verUp'); }
  function hideBar() { const b = verUp(); if (b) b.hidden = true; }

  function showBar(text, onTap, why) {
    const b = verUp();
    if (!b) return;
    b.textContent = text;
    b.title = why || '';
    b.disabled = false;
    b.onclick = onTap;
    b.hidden = false;
  }

  /* While Android installs (its "Update this app?" and after), the card
     says so and is not replaced by a fresh "ready" when Girgir comes back on
     screen; the answer from Android decides what it says next. */
  const DOWNLOAD_URL = 'https://github.com/mottozo-gettingthere/girgir/releases/latest/download/Girgir.apk';
  let installingSince = 0;
  const openDownload = () => { hideBar(); location.href = DOWNLOAD_URL; };

  /* The build this phone runs. A saved "ready" update that is not newer
     (the app was installed or updated another way, from the download page
     for example) is forgotten, never offered. */
  let installedCode = 0;
  function staleReady() {
    const r = readyUpdate();
    if (r && installedCode && r.code <= installedCode) { store.drop(READY_KEY); return true; }
    return false;
  }

  function offerUpdate() {
    if (Date.now() - installingSince < 120000) return;
    staleReady();
    const r = readyUpdate();
    let later = false;
    try { later = sessionStorage.getItem(LATER_KEY) === '1'; } catch (e) {}
    if (!r || up || later) { hideBar(); return; }
    showBar('Update to build ' + (r.code > 100 ? r.code - 100 : r.name || 'new'), installUpdate);
  }

  async function installUpdate() {
    if (up) return;
    /* A download from an earlier check can be out of date, and installing it
       meant a second update right after (owner, 29 December). Always look
       first; it fetches only if there is something newer. */
    if (checking) return;
    showBar('One moment\u2026', null);
    store.drop(CHECKED_KEY);
    await checkUpdate();
    /* Nothing newer left to install (it turned out to be old). */
    if (staleReady() || !readyUpdate()) { hideBar(); return; }
    try {
      installingSince = Date.now();
      const r = await call('Updater', 'install');
      if (r && r.status === 'needs-permission') {
        installingSince = 0;
        showBar('Allow installs, then tap here', installUpdate, 'Allow Girgir to install its updates in the page Android opened, then come back and tap here.');
      } else {
        showBar('Installing… confirm on screen', installUpdate);
      }
    } catch (e) {
      installingSince = 0;
      /* The download is gone (cleared cache): fetch it again next time. */
      store.drop(READY_KEY);
      store.drop(CHECKED_KEY);
      hideBar();
      checkUpdate();
    }
  }

  /* The small refresh beside the version: look at the releases now. */
  let lastCheckOk = false;
  function note(text, bad) {
    const n = document.getElementById('verNote');
    if (!n) return;
    n.textContent = text;
    n.classList.toggle('bad', !!bad);
    n.hidden = false;
    n.classList.remove('show');
    void n.offsetWidth;
    n.classList.add('show');
    clearTimeout(note.t);
    note.t = setTimeout(() => { n.hidden = true; n.classList.remove('show'); }, 2800);
  }
  if (android) document.addEventListener('click', async ev => {
    const b = ev.target.closest && ev.target.closest('#verCheck');
    if (!b || checking || b.classList.contains('spin')) return;
    if (navigator.onLine === false) { note('Offline', true); return; }
    b.classList.add('spin');
    store.drop(CHECKED_KEY);
    lastCheckOk = false;
    await checkUpdate();
    b.classList.remove('spin');
    staleReady();
    if (readyUpdate()) return;
    note(lastCheckOk ? '\u2713 Latest' : 'Could not check', !lastCheckOk);
  });

  async function pickRelease() {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
    try {
      const res = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: stop.signal });
      return res.ok ? await res.json() : null;
    } finally { clearTimeout(t); }
  }

  async function checkUpdate() {
    if (checking || up || navigator.onLine === false) return;
    const last = Number(store.get(CHECKED_KEY)) || 0;
    if (Date.now() - last < CHECK_EVERY_MS) { offerUpdate(); return; }
    checking = true;
    try {
      const info = await call('Updater', 'info');
      const have = Number(info && info.versionCode) || 0;
      if (have) installedCode = have;
      const r = readyUpdate();
      if (r && r.code <= have) store.drop(READY_KEY);
      const rel = await pickRelease();
      if (!rel) return;
      store.set(CHECKED_KEY, String(Date.now()));
      const m = /^android-(.+)-(\d+)$/.exec(String(rel.tag_name || ''));
      const code = m ? 100 + Number(m[2]) : 0;
      const asset = (rel.assets || []).find(a => a && a.name === 'Girgir.apk');
      if (!asset || code <= have) { lastCheckOk = true; return; }
      const ready = readyUpdate();
      if (!ready || ready.code < code) {
        /* Said at once: the download takes a while on a slow line. */
        showBar('Getting build ' + (code - 100) + '\u2026', null);
        const got = await call('Updater', 'download', { url: String(asset.browser_download_url) });
        store.set(READY_KEY, JSON.stringify({ code: Number(got.versionCode) || code, name: m[1] }));
      }
      lastCheckOk = true;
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
      installedCode = Number(info && info.versionCode) || 0;
      if (staleReady()) hideBar();
      offerUpdate();
      const build = installedCode - 100;
      if (build <= 0) return;
      const st = document.createElement('style');
      st.textContent = '#verFoot::after{content:" \\00b7  build ' + build + '"}';
      document.head.appendChild(st);
    }).catch(() => {});
  }

  /* An update that Android blocked or did not install: on a Samsung phone
     the usual cause is Auto Blocker (Settings › Security and privacy), which
     stops apps from outside the Play Store. Girgir cannot read that switch,
     so it says so when an update goes wrong: steps, then try again. */
  const SAMSUNG = /SM-|Samsung/i.test(navigator.userAgent || '');
  function updateHelp(status) {
    if (!document.body || document.querySelector('.update-help')) return;
    const box = document.createElement('div');
    box.className = 'pop update-help';
    box.dataset.kind = 'info';
    box.setAttribute('role', 'dialog');
    const blocked = status === 'blocked';
    box.innerHTML = '<div class="pop-card">' +
      '<b class="pop-title">' + (SAMSUNG ? 'Auto Blocker may be on \u{1F6E1}\uFE0F' : 'Android stopped the update \u{1F6E1}\uFE0F') + '</b>' +
      '<p class="pop-text">' + (SAMSUNG
        ? 'Samsung\u2019s Auto Blocker stops updates that do not come from the Play Store.'
        : (blocked ? 'Play Protect or a security setting stopped it.' : 'The update did not install.')) + '</p>' +
      '<ul class="icon-list" style="margin:2px 0 4px;text-align:left">' +
      (SAMSUNG
        ? '<li><span>\u2699\uFE0F</span><span>Settings \u203a Security and privacy \u203a <b>Auto Blocker</b>: turn it off</span></li>'
        : '<li><span>\u2699\uFE0F</span><span>If Play Protect asks, tap <b>More details \u203a Install anyway</b></span></li>') +
      '<li><span>\u2B07\uFE0F</span><span>Back in Girgir, tap the update again</span></li>' +
      (SAMSUNG ? '<li><span>\u{1F512}</span><span>Then turn Auto Blocker back on</span></li>' : '') +
      '</ul>' +
      '<button class="btn primary" data-a="ok">OK</button>' +
      '<button class="btn" data-a="dl">Download it instead</button></div>';
    box.querySelector('[data-a="ok"]').onclick = () => box.remove();
    box.querySelector('[data-a="dl"]').onclick = () => { box.remove(); openDownload(); };
    document.body.appendChild(box);
  }
  try {
    cap.addListener('Updater', 'updateStatus', d => {
      installingSince = 0;
      if (!d || d.status === 'installed') return;
      /* Not installed. Say why, in Android's words, and offer the download
         page (Chrome installs it the way it was installed the first time).
         Look at the releases again before the next try, in case a newer,
         installable build is out. */
      const why = String((d && d.message) || '').replace(/^INSTALL_FAILED_/, '').slice(0, 90);
      store.set('girgir-update-last', JSON.stringify({ status: d.status, code: d.code, message: why, at: Date.now() }));
      store.drop(CHECKED_KEY);
      if (d.status !== 'cancelled') store.drop(READY_KEY);
      if (d.status === 'cancelled') { offerUpdate(); return; }
      showBar(d.status === 'blocked' ? 'Blocked · download it' : 'Not installed · download it', openDownload,
        d.status === 'blocked'
          ? 'Android blocked the update (Play Protect or Auto Blocker). The download page installs it instead.'
          : 'The update did not install' + (why ? ' (' + why + ')' : '') + '. The download page installs it instead.');
      if (d.status === 'blocked' || SAMSUNG) updateHelp(d.status);
    });
  } catch (e) {}
  if (android) {
    showBuild();
    setTimeout(checkUpdate, 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkUpdate, 1500); });
  }
})();
