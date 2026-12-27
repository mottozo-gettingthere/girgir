//#cell
/* ---------------- Girgir, the Wi-Fi version ---------------- */

/* Girgir 5G leans on Girgir for the moments mobile data is gone: both phones
   together, on Wi-Fi or a hotspot, no internet. One card says where that
   stands, and only asks for something when there is something to do:
   - no internet now: open offline mode;
   - not installed: install it, while there is still internet;
   - installed: a quiet line, or nothing at all on an invite.
   Installed is what Girgir records in the storage the two apps share, or
   what Chrome lists as a related installed app. An iPhone home-screen app
   keeps its own storage and cannot see it, so the card there can be closed
   by hand. Separately, Girgir's service worker is loaded here, so Girgir is
   saved in this browser and opens offline even before it is installed. */
let wifiInstalled = false, wifiSaved = false, joiningByLink = false;
const WIFI_URL = '../?from=5g';
const WIFI_INSTALL_URL = '../?install=5g';

function flag(key) {
  try { return localStorage.getItem(key) === '1'; } catch (e) { return false; }
}

async function checkWifiApp() {
  wifiInstalled = flag(WIFI_INSTALLED_KEY) || flag(WIFI_OK_KEY);
  if (!wifiInstalled && navigator.getInstalledRelatedApps) {
    try { wifiInstalled = (await navigator.getInstalledRelatedApps()).length > 0; } catch (e) {}
  }
  try {
    const scope = new URL('../', location.href).href;
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(scope);
    wifiSaved = !!(reg && reg.scope === scope && (reg.active || reg.waiting || reg.installing));
  } catch (e) { wifiSaved = false; }
  renderBackup();
}

function renderBackup() {
  const online = navigator.onLine !== false;
  document.querySelectorAll('.backup').forEach(el => {
    const onInvite = !!el.closest('#viewScan');
    const title = el.querySelector('.backup-title');
    const sub = el.querySelector('.backup-sub');
    const btn = el.querySelector('.backup-btn');
    const close = el.querySelector('.backup-close');
    let state;
    if (!online) state = 'offline';
    else if (!wifiInstalled) state = 'install';
    else state = 'ready';
    /* Ready needs no card: the No internet button at the top is the way
       there. */
    el.hidden = onInvite ? (!joiningByLink || state === 'ready') : state === 'ready';
    el.dataset.state = state;
    if (state === 'offline') {
      title.textContent = 'No internet';
      sub.textContent = 'Together? Offline mode talks over Wi-Fi or a hotspot.';
      btn.textContent = 'Open';
      btn.onclick = () => window.open(WIFI_URL, '_blank', 'noopener');
    } else if (state === 'install') {
      title.textContent = 'Offline mode';
      sub.textContent = 'Keeps you talking when mobile data drops. Install it now, while online.';
      btn.textContent = 'Install';
      btn.onclick = () => {
        window.open(WIFI_INSTALL_URL, '_blank', 'noopener');
        el.dataset.asked = '1';
        renderBackup();
      };
    } else {
      title.textContent = 'Offline mode ready';
      sub.textContent = 'For when mobile data drops.';
      btn.textContent = 'Open';
      btn.onclick = () => window.open(WIFI_URL, '_blank', 'noopener');
    }
    btn.hidden = state === 'ready' && onInvite;
    /* The one case nothing can detect, so a person can say so. */
    if (close) close.hidden = !(state === 'install' && !onInvite);
  });
}

function markWifiOk() {
  try { localStorage.setItem(WIFI_OK_KEY, '1'); } catch (e) {}
  checkWifiApp();
}

/* Loading Girgir's own service worker caches the Wi-Fi app in this browser
   now, while there is internet, so it opens later even with none. */
function warmWifiApp() {
  if (!navigator.serviceWorker || !window.isSecureContext) return;
  const scope = new URL('../', location.href).href;
  navigator.serviceWorker.getRegistration(scope).then(reg => {
    if (reg && reg.scope === scope) return;
    return navigator.serviceWorker.register('../sw.js', { scope: '../' });
  }).then(() => checkWifiApp()).catch(() => {});
}

const REFER_AFTER_MS = 10000;
let referTimer = 0;
const DROP_HELP = 'Together? Switch to offline mode, no internet needed. Apart? Send a new invite.';
const DROP_TEXT = () => (navigator.onLine === false
  ? 'No internet on this phone. '
  : 'Mobile data link lost. ') + DROP_HELP;

/* With a pairing the phones are relinking by themselves, so a lost call says
   only that at first. If it is still down after a while, the drop bar offers
   the other ways to keep talking, and relinking carries on underneath. */
const PAIR_WAIT_TEXT = () => 'Lost ' + (peerName || 'them') + ' for now. The call comes back by itself ' +
  'as soon as you both have signal (it keeps trying for ' + PAIR_GIVE_UP_TEXT + '). Together with no internet? ' +
  'Switch to offline mode.';

function referToWifi(text, now) {
  if (ui.views.live.hidden && ui.views.code.hidden) return;
  if (pairLive() && pair.linked && now !== true) {
    setPill('pairing', 'RELINKING');
    if (!pair.referTimer) {
      const p = pair;
      p.referTimer = setTimeout(() => {
        p.referTimer = 0;
        if (pair === p && pc && pc.connectionState !== 'connected') referToWifi(PAIR_WAIT_TEXT(), true);
      }, PAIR_PATIENCE_MS);
    }
    return;
//#both
  }
//#wifi
} catch (e) { /* ignore */ }
//#cell
  ui.dropText.textContent = text;
  ui.dropBar.hidden = false;
  buzz([0, 120, 80, 120]);
}

/* Going to Girgir ends this channel: the two apps cannot share one call, and
   a half-dead link should not come back underneath the new one. */
function goWifi() {
  if (channelUp || pc) hangUp();
}
ui.linkDropWifi.addEventListener('click', goWifi);
document.querySelectorAll('.backup-close').forEach(b => { b.onclick = markWifiOk; });
/* Coming back from installing Girgir in another tab. */
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkWifiApp(); });

/* Losing the internet is only news if it takes the call with it. Two phones
   on the same Wi-Fi or hotspot talk directly, so their call carries on. */
window.addEventListener('offline', () => {
  renderBackup();
  if (channelUp && !(pc && pc.connectionState === 'connected')) referToWifi(DROP_TEXT());
});
window.addEventListener('online', () => {
  renderBackup();
  refreshRelay();
  meetNow();
  if (pc && pc.connectionState === 'connected') ui.dropBar.hidden = true;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) meetNow(); });

async function dropOwnCaches() {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX)).map(k => caches.delete(k)));
  } catch (e) { /* no cache storage */ }
  try {
    if (navigator.serviceWorker) {
      const own = new URL('./', location.href).href;
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.filter(r => r.scope === own).map(r => r.unregister()));
    }
  } catch (e) { /* ignore */ }
}

/* ---------------- the network badge ---------------- */

/* The badge beside the name says what the phone is using, as the status bar
   would: Wi-Fi, 5G, 4G+, 4G, 3G. The app asks Android (no polling: it calls
   back on a change); a browser can only tell Wi-Fi from mobile data, and
   often not even that, in which case the badge stays out of the way. */
const netBadge = document.querySelector('.brand .g5');
let lastNet = { kind: '', gen: '' }, sameWifi = false;
function showNet(kind, gen) {
  netSeen(kind);
  if (!netBadge) return;
  lastNet = { kind, gen };
  /* Every link straight over this Wi-Fi or hotspot: say so, no data used. */
  if (sameWifi) {
    netBadge.hidden = false;
    netBadge.textContent = 'Same Wi-Fi';
    netBadge.dataset.kind = 'local';
    netBadge.title = 'Linked straight over this Wi-Fi: no internet data used';
    return;
  }
  const text = kind === 'wifi' ? 'Wi-Fi' : kind === 'cell' ? (gen || 'DATA')
    : kind === 'ethernet' ? 'LAN' : kind === 'none' ? 'OFFLINE' : '';
  netBadge.hidden = !text;
  netBadge.textContent = text;
  netBadge.dataset.kind = kind || '';
  netBadge.title = kind === 'cell' ? 'Mobile data' + (gen ? ' (' + gen + ')' : '')
    : kind === 'wifi' ? 'On Wi-Fi' : kind === 'none' ? 'No connection' : '';
}
(function watchNet() {
  function fromBrowser() {
    const c = navigator.connection;
    const update = () => {
      if (navigator.onLine === false) { showNet('none'); return; }
      const t = c && c.type;
      showNet(t === 'wifi' ? 'wifi' : t === 'cellular' ? 'cell' : t === 'ethernet' ? 'ethernet' : '', '');
    };
    if (c && c.addEventListener) c.addEventListener('change', update);
    addEventListener('online', update);
    addEventListener('offline', update);
    update();
  }
  const cap = window.Capacitor;
  const Net = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Net;
  if (!Net) { fromBrowser(); return; }
  try {
    Net.addListener('net', d => showNet(d.kind, d.gen));
    Net.watch().then(d => showNet(d.kind, d.gen)).catch(fromBrowser);
  } catch (e) { fromBrowser(); }
})();

/* Same Wi-Fi: every 5 s in a call, look at the route each link took. When
   all of them go straight between phones on the local network (both ends
   local addresses, no server in between), the header says Same Wi-Fi. */
let localTimer = 0;
function setLocalOnly(on) {
  if (on === sameWifi) return;
  sameWifi = on;
  showNet(lastNet.kind, lastNet.gen);
}
async function checkLocalRoute() {
  const links = joinedExtras().map(x => x.pc).concat(primaryUp() ? [pc] : []);
  if (!links.length) { setLocalOnly(false); return; }
  let all = true;
  for (const p of links) {
    try {
      const st = await p.getStats();
      const byId = {};
      let pair = null;
      st.forEach(r => { byId[r.id] = r; });
      st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = byId[r.selectedCandidatePairId]; });
      if (!pair) st.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
      const lc = pair && byId[pair.localCandidateId], rc = pair && byId[pair.remoteCandidateId];
      if (!lc || !rc || lc.candidateType !== 'host' || rc.candidateType !== 'host') { all = false; break; }
    } catch (e) { all = false; break; }
  }
  setLocalOnly(all);
}
document.addEventListener('girgir:channel', ev => {
  clearInterval(localTimer);
  if (ev.detail && ev.detail.up) { localTimer = setInterval(checkLocalRoute, 5000); return; }
  setLocalOnly(false);
});

/* ---------------- boot ---------------- */

purgeStoredData();
load();
if (mode !== 'open') mode = 'hold';
ui.verFoot.textContent = 'Girgir ' + verText(APP_VERSION);
document.querySelectorAll('.mode').forEach(b =>
  b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
updateDial();
setMicGain(micGain);
updateVoiceBtn();
autoUpLook(true);
watchWorkerUpdates();
loadName();
initInstall();
initResume();
ui.togAwake.setAttribute('aria-pressed', String(keepAwake));
ui.togBg.setAttribute('aria-pressed', String(stayLinked));
ui.togHalf.setAttribute('aria-pressed', String(halfDuplex));
ui.togRoger.setAttribute('aria-pressed', String(rogerBeep));
ui.togRange.setAttribute('aria-pressed', String(longRange));
checkWifiApp();
refreshRelay();
updateTalk();
setPill('idle', 'IDLE');
initBattery();
//#both

if (!navigator.mediaDevices || !window.RTCPeerConnection) {
  ui.btnCreate.disabled = ui.btnJoin.disabled = true;
  toast('This browser cannot do WebRTC. Open the page over HTTPS.', 8000);
}

/* Phones without a native QR decoder fetch the fallback now, while there is
   still a network, so that pairing works offline later. */
nativeDetector().then(d => { if (!d) loadJsQR().catch(() => {}); });

/* isSecureContext is the browser's own verdict, so it also covers a LAN
   origin whitelisted for testing, which a protocol/hostname check misses. */
const secureHere = window.isSecureContext === true;
if ('serviceWorker' in navigator && window === window.top && secureHere) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
//#cell
  warmWifiApp();
}

/* Opened from an invite or a reply link. */
takeFromUrl(location.href);

/* Opening Girgir 5G links up with the household by itself (unless End was
   tapped a few minutes ago). */
(() => {
  const q = new URLSearchParams(location.search);
  const forced = q.get('house') === '1';
  if (forced) { try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  /* From the No internet screen: that group, over the Wi-Fi only. */
  const gid = q.get('g'), viaNow = q.get('via') === 'wifi' ? 'wifi' : '';
  if (forced && gid) {
    const g = groupsLoad().find(x => x.me === gid);
    if (g) { g.pausedAt = 0; houseSave(g); updateHouseUi(); }
  }
  /* From the No internet screen's Messages or Groups: that page, no call. */
  const home = q.get('home');
  if (home) {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    if ($('homeBar') && !ui.views.setup.hidden) { homeSet(home); return; }
  }
  if (onAppleWeb()) { if (!ui.views.setup.hidden && !document.querySelector('.ios-card')) appleDoor(''); return; }
  const h = houseLoad();
  if (!h || channelUp || pc || ui.views.setup.hidden) return;
  if (!forced && Date.now() - (h.pausedAt || 0) < HOUSE_PAUSE_MS) return;
  houseStart(viaNow);
})();
/* The installed app, already open, handed a link by the OS (manifest
   launch_handler: focus-existing). The first call repeats the launch URL,
   which the set of handled codes absorbs. */
if ('launchQueue' in window) {
  try {
    window.launchQueue.setConsumer(params => {
      if (params && params.targetURL) takeFromUrl(params.targetURL);
    });
  } catch (e) { /* not supported */ }
//#both
}

})();
