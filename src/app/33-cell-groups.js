//#cell
/* ---------------- household ---------------- */

/* A household is a group of phones that stay linked for good after one
   invite: a name, a random key the invite carries, and this phone's member
   id. Opening Girgir 5G links every phone of it that is online, each to each
   (no phone in the middle), so everyone hears everyone; a phone that comes
   later joins in, and one that drops out rejoins when it is back. Anyone in
   it can invite (the invite carries the key) and remove someone. The phones
   meet in a household room on Girgir's Worker (turn-worker, /house/), every
   note sealed with the household key, so the Worker sees a room number,
   member ids and unreadable text. The voice goes phone to phone. */
const HOUSE_KEY = OWN_PREFIX + 'house';
const HOUSE_TAG = 'H1';
const HOUSE_RE = /(?<![A-Za-z0-9_-])H1[A-Za-z0-9_-]{22}(?![A-Za-z0-9_-])/;
const HOUSE_URL = RELAY_ENDPOINT
  ? RELAY_ENDPOINT.replace(/^http/i, 'ws').replace(/\/+$/, '') + '/house/' : '';
const HOUSE_MAX = 8;
const HOUSE_RETRY_MS = [2000, 5000, 10000, 20000, 30000];
/* A presence note younger than this means the phone is there now. */
const HOUSE_FRESH_MS = 90 * 1000;
/* After End, opening Girgir does not link up again by itself for a while. */
const HOUSE_PAUSE_MS = 10 * 60 * 1000;
const HOUSE_OFFER_MS = 25000;
const HOUSE_LAN_HERE_MS = 10000;
let house = null;

function houseLoad() {
  try {
    const h = JSON.parse(localStorage.getItem(HOUSE_KEY) || 'null');
    if (!h || typeof h.key !== 'string' || typeof h.me !== 'string') return null;
    h.members = h.members && typeof h.members === 'object' ? h.members : {};
    h.removed = Array.isArray(h.removed) ? h.removed : [];
    return h;
  } catch (e) { return null; }
}
function houseSave(h) {
  try {
    const old = h ? null : houseLoad();
    if (h) localStorage.setItem(HOUSE_KEY, JSON.stringify(h));
    else localStorage.removeItem(HOUSE_KEY);
    /* The saved groups follow: the one in use is updated (or added); one
       left or removed from goes. */
    const list = groupsLoad();
    if (h) {
      const i = list.findIndex(g => g.key === h.key);
      if (i >= 0) list[i] = h; else list.unshift(h);
    } else if (old) {
      const i = list.findIndex(g => g.key === old.key);
      if (i >= 0) list.splice(i, 1);
    }
    groupsKeep(list);
  } catch (e) { /* storage blocked */ }
}

/* Groups: several households saved on this phone (family, work, a
   partner...). One is in use at a time (HOUSE_KEY, which everything else
   reads); the others wait in GROUPS_KEY and link up with one tap. */
const GROUPS_KEY = OWN_PREFIX + 'groups';
const GROUPS_MAX = 40;
function groupsLoad() {
  try {
    const l = JSON.parse(localStorage.getItem(GROUPS_KEY) || '[]');
    return Array.isArray(l) ? l.filter(g => g && typeof g.key === 'string' && typeof g.me === 'string') : [];
  } catch (e) { return []; }
}
function groupsKeep(list) {
  try { localStorage.setItem(GROUPS_KEY, JSON.stringify(list.slice(0, GROUPS_MAX))); } catch (e) { /* full */ }
  wakeSync();
  lineSync();
}
/* Use another saved group: end the call in progress, then link up. */
function groupUse(key) {
  const g = groupsLoad().find(x => x.key === key);
  if (!g) return;
  const cur = houseLoad();
  /* Going back to the call that was held clears the hold. */
  if (heldCall && heldCall.key === key) heldCall = null;
  if (cur && cur.key === key && (house || channelUp)) { show('live'); return; }
  if (callAside) { asideEnd().then(ok => { if (ok) groupUse(key); }); return; }
  if (channelUp || pc || house) hangUp();
  g.pausedAt = 0;
  g.usedAt = Date.now();
  houseSave(g);
  updateHouseUi();
  /* Cancelled in that moment: do not start. */
  const run = hostRun;
  setTimeout(() => { if (run === hostRun) houseStart(); }, 300);
}
function groupVia(key, via) {
  if (via === 'wifi' && !window.girgirLan) {
    pop('Wi-Fi only is in the app', 'Linking with no internet needs the Girgir app on Android.', 'info');
    return;
  }
  const list = groupsLoad();
  const g = list.find(x => x.key === key);
  if (!g) return;
  g.via = via;
  const cur = houseLoad();
  const inCall = cur && cur.key === key && (house || channelUp);
  if (cur && cur.key === key) houseSave(g); else groupsKeep(list);
  if (inCall) { hangUp(); setTimeout(() => houseStart(), 400); }
  updateHouseUi();
}
async function groupLeave(key) {
  const g = groupsLoad().find(x => x.key === key);
  if (!g) return;
  const fr = g.kind === 'friend';
  const ok = fr
    ? await askCard('Remove ' + friendName(g) + '?', 'Only on this phone. To talk again, one of you sends a new invite.', 'Remove', 'Keep')
    : await askCard('Leave ' + (g.name || 'this group') + '?', 'You will need a new invite to come back. The others stay in it.', 'Leave', 'Keep it');
  if (!ok) return;
  const cur = houseLoad();
  if (cur && cur.key === key) {
    /* The admin leaves: whoever is on the channel takes over. */
    const next = gdIsAdmin(cur, cur.me) && house && joinedExtras().find(x => x.member);
    if (next) { await gdAct({ do: 'pass', id: next.member }).catch(() => {}); await new Promise(r => setTimeout(r, 300)); }
    if (house) hangUp();
    houseSave(null);
  } else groupsKeep(groupsLoad().filter(x => x.key !== key));
  updateHouseUi();
}
/* Renaming and personalising a group. The name goes to everyone in it
   (newest wins, as when it was made); the picture and colour stay on this
   phone, so each person can mark their groups their own way. */
const GROUP_ICONS = ['', '\u{1F46A}', '\u{1F3E0}', '\u{1F4BC}', '\u2764\uFE0F', '\u26BD', '\u{1F3AE}',
  '\u{1F697}', '\u{1F3D5}\uFE0F', '\u{1F3B5}', '\u2B50', '\u{1F43E}', '\u{1F355}', '\u{1F393}'];
const GROUP_COLORS = ['', '#3ddcc4', '#f2a93b', '#6aa8ff', '#b68cff', '#ff7a6b', '#9be15d', '#ff5fa2'];
const GROUP_TEX = ['grid', 'dots', 'lines', 'plain'];
function groupPaintIc(el, g) {
  el.textContent = g.icon || (g.name || 'G').trim().charAt(0).toUpperCase();
  el.classList.toggle('emoji', !!g.icon);
  el.style.setProperty('--gc', g.color || '');
  el.classList.toggle('tinted', !!g.color);
}
let grpEdit = null;
function openGroupSheet(key) {
  const g = groupsLoad().find(x => x.key === key);
  const sh = $('groupSheet');
  if (!g || !sh) return;
  /* A colour picked before 1.02 maps onto the band's palette. */
  const oldCol = BAND_OF_COLOR[String(g.color || '').toLowerCase()];
  grpEdit = { key, icon: GROUP_ICONS.includes(g.icon) ? g.icon || '' : '',
    color: GROUP_COLORS.includes(g.color) ? g.color || '' : (oldCol ? BAND_PAIRS[oldCol][0] : ''),
    tex: GROUP_TEX.includes(g.tex) ? g.tex : 'grid' };
  $('grpNameIn').value = g.name || '';
  /* A friend is not a group (owner): its own title, Call and Remove. */
  const fr = g.kind === 'friend';
  const hd = sh.querySelector('.sheet-head h2');
  if (hd) hd.textContent = fr ? friendName(g) : 'Group';
  if ($('btnGroupLeave')) $('btnGroupLeave').textContent = fr ? 'Remove friend' : 'Leave this group';
  sh.classList.toggle('is-friend', fr);
  const cb = $('btnGrpCall');
  if (cb) {
    const cur = houseLoad();
    cb.hidden = !!(house && cur && cur.key === key);
    cb.textContent = fr ? '\u{1F4DE} Call ' + friendName(g) : '\u{1F4DE} Ring everyone';
    cb.onclick = () => { sh.hidden = true; callFriend(key); };
  }
  /* Internet or the Wi-Fi only: here, not on the start screen's rows
     (owner, 0.99 / 0.46). */
  const vt = $('grpViaTog');
  if (vt) {
    vt.setAttribute('aria-pressed', String(g.via === 'wifi'));
    vt.onclick = () => {
      groupVia(key, g.via === 'wifi' ? 'net' : 'wifi');
      const now = groupsLoad().find(x => x.key === key);
      if (now) { g.via = now.via; vt.setAttribute('aria-pressed', String(now.via === 'wifi')); }
    };
  }
  const paint = () => {
    groupPaintIc($('grpPrevIc'), { name: $('grpNameIn').value || g.name, icon: grpEdit.icon, color: grpEdit.color });
    [...$('grpIcons').children].forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === grpEdit.icon)));
    [...$('grpColors').children].forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === grpEdit.color)));
    [...$('grpTex').children].forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === grpEdit.tex)));
  };
  const icons = $('grpIcons');
  icons.innerHTML = '';
  GROUP_ICONS.forEach(v => {
    const b = document.createElement('button');
    b.className = 'grp-pick';
    b.dataset.v = v;
    b.setAttribute('role', 'radio');
    b.textContent = v || 'Aa';
    b.setAttribute('aria-label', v ? 'Picture ' + v : 'First letter of the name');
    b.onclick = () => { grpEdit.icon = v; paint(); };
    icons.append(b);
  });
  const cols = $('grpColors');
  cols.innerHTML = '';
  GROUP_COLORS.forEach(v => {
    const b = document.createElement('button');
    b.className = 'grp-sw' + (v ? '' : ' none');
    b.dataset.v = v;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', v ? 'Colour' : 'No colour');
    const pair = v && BAND_PAIRS[BAND_OF_COLOR[v]];
    if (v) b.style.background = pair ? 'linear-gradient(135deg, ' + pair[0] + ', ' + pair[1] + ')' : v;
    b.onclick = () => { grpEdit.color = v; paint(); };
    cols.append(b);
  });
  const tex = $('grpTex');
  tex.innerHTML = '';
  GROUP_TEX.forEach(v => {
    const b = document.createElement('button');
    b.className = 'grp-tx t-' + v;
    b.dataset.v = v;
    b.setAttribute('role', 'radio');
    b.textContent = v.charAt(0).toUpperCase() + v.slice(1);
    b.onclick = () => { grpEdit.tex = v; paint(); };
    tex.append(b);
  });
  /* In a call with this group: Relink is here now (no top bar in a call). */
  const rl = $('btnGrpRelink');
  if (rl) {
    const cur = houseLoad();
    rl.hidden = !(house && cur && cur.key === key);
    rl.onclick = () => { sh.hidden = true; if (typeof houseRelink === 'function') houseRelink(); };
  }
  gdGroupUi(g);
  $('grpNameIn').oninput = paint;
  paint();
  /* The note everyone sees, and the invite: a QR code to scan, Send and
     Copy (0.94 / 0.41). */
  $('grpDescIn').value = g.desc || '';
  const url = houseLink(g.key);
  const name = g.name || 'our group';
  try { drawQR(url, $('grpQR')); } catch (e) { /* too long for a QR: the link still works */ }
  $('btnGrpSend').onclick = async () => {
    const text = 'Girgir: join ' + name + '. Tap to link up; you stay linked after that.';
    try {
      if (navigator.share) { await navigator.share({ title: 'Girgir: ' + name, text, url }); return; }
      await navigator.clipboard.writeText(text + '\n' + url);
      pop('Link copied', 'Paste it into WhatsApp or any chat and send it.', 'ok');
    } catch (e) { if (!(e && e.name === 'AbortError')) window.prompt('Copy this invite', url); }
  };
  $('btnGrpCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(url); toast('Link copied', 1800); }
    catch (e) { window.prompt('Copy this invite', url); }
  };
  sh.hidden = false;
  sh.querySelector('.sheet-card').scrollTop = 0;
}
function groupSaveEdit() {
  if (!grpEdit) return;
  const list = groupsLoad();
  const g = list.find(x => x.key === grpEdit.key);
  if (!g) { $('groupSheet').hidden = true; return; }
  const name = cleanHouseName($('grpNameIn').value);
  const renamed = !!name && name !== g.name;
  const desc = clipText(cleanText($('grpDescIn').value || ''), 200, 400).trim();
  const redesc = desc !== (g.desc || '');
  const apply = x => {
    if (renamed) { x.name = name; x.nameAt = Date.now(); }
    if (redesc) { x.desc = desc; x.descAt = Date.now(); }
    x.icon = grpEdit.icon || undefined;
    x.color = grpEdit.color || undefined;
    x.tex = grpEdit.tex && grpEdit.tex !== 'grid' ? grpEdit.tex : undefined;
  };
  const cur = houseLoad();
  if (cur && cur.key === g.key) { apply(cur); houseSave(cur); }
  else { apply(g); groupsKeep(list); }
  $('groupSheet').hidden = true;
  /* In a call with this group: tell the others now (otherwise on the next
     link-up, when the name travels with "here"). */
  if ((renamed || redesc) && house && cur && cur.key === g.key) houseHere();
  updateHouseUi();
}
if ($('btnGroupSave')) $('btnGroupSave').onclick = groupSaveEdit;
if ($('btnGroupSheetClose')) $('btnGroupSheetClose').onclick = () => { $('groupSheet').hidden = true; };
if ($('groupSheet')) $('groupSheet').addEventListener('click', e => { if (e.target === $('groupSheet')) $('groupSheet').hidden = true; });
if ($('btnGroupLeave')) $('btnGroupLeave').onclick = () => {
  const key = grpEdit && grpEdit.key;
  $('groupSheet').hidden = true;
  if (key) groupLeave(key);
};
if ($('grpNameIn')) $('grpNameIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); groupSaveEdit(); } });

function cleanHouseName(v) { return clipText(cleanText(v), 32, 64).trim(); }
function newMemberId() {
  const r = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');
  return r + Date.now().toString(36).slice(-4);
}
function newHouseRecord(key, name) {
  return { v: 1, key, me: newMemberId(), name: name || '', nameAt: name ? Date.now() : 0,
    members: {}, removed: [], pausedAt: 0 };
}
function houseOthers(h) {
  return Object.keys(h.members).filter(id => id !== h.me && !h.removed.includes(id));
}
function houseExtra(id) { return extras.find(x => x.member === id); }

async function houseKeys(secret) {
  const room = Array.from((await sha256('girgir-house|' + secret)).slice(0, 16),
    b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await sha256('girgir-house-key|' + secret),
    'AES-GCM', false, ['encrypt', 'decrypt']);
  return { room, key };
}

/* A note goes every way there is: the household room on the Worker (over
   the internet) and, in the Android app, the local network (the same Wi-Fi
   or hotspot, internet or not). Each carries an id, so one that arrives
   both ways is taken once. lanOnly is for the frequent "here" on the local
   network, which the Worker need not store. */
async function houseSend(to, obj, lanOnly) {
  const hs = house;
  if (!hs) return;
  const viaRoom = hs.open && hs.ws && !lanOnly;
  if (!viaRoom && !hs.lan) return;
  obj.at = Date.now();
  obj.nid = b64u(crypto.getRandomValues(new Uint8Array(6)));
  const body = await seal(hs.keys, obj);
  if (house !== hs) return;
  if (viaRoom && hs.open) { try { hs.ws.send(JSON.stringify({ to, body })); } catch (e) { /* closing */ } }
  if (hs.lan && window.girgirLan) {
    const h = houseLoad();
    if (h) window.girgirLan.send(JSON.stringify({ r: hs.keys.room, from: h.me, to, body }), to !== '*' ? (hs.addrs[to] || '') : '');
  }
}

function houseHere(to, lanOnly) {
  const h = houseLoad();
  if (!h || !house) return;
  houseSend(to || '*', { t: 'here', sess: house.sess, name: myName, house: h.name, houseAt: h.nameAt || 0, desc: h.desc || '', descAt: h.descAt || 0,
    kind: h.kind === 'friend' ? 'friend' : '', ft: friendTag(), wk: wakeAddr(), dm: dmAway() ? 1 : 0, ...gdHereOut(h) }, lanOnly);
}

/* The wake-up to ring (Android app, Firebase through the Worker). A friend
   link carries this phone's wake-up address in its sealed "here" note
   (only friends, never groups), kept per member as h.wakes[id]. A wake-up
   names the link with a tag made from its key, which the app turns back
   into the friend's name on this phone (girgirPush.setFriends), so no name
   goes through Google or the Worker. */
function wakeAddr() {
  try { return window.girgirPush ? String(window.girgirPush.token() || '') : ''; } catch (e) { return ''; }
}
function wakeOk(t) { return typeof t === 'string' && t.length >= 20 && t.length <= 400 && /^[A-Za-z0-9:_-]+$/.test(t); }
async function wakeTag(key) {
  return Array.from((await sha256('girgir-wake|' + key)).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
}
/* ---------- Ringing the app on an iPhone's Home Screen (27 December) ----------
   No Firebase there, but iOS 16.4 and later wake a web app added to the Home
   Screen with Web Push. This gives the page the same window.girgirPush the
   Android app has. The ring address is the push subscription as one word the
   other phones and the Worker already accept: wp:<service>:<key>:<auth>:<id>
   (a = Apple, f = Google, m = Mozilla; the Worker builds the real address
   itself, so it can be sent nowhere else). cell/sw.js shows the
   notification; the two share names, missed calls and the tapped
   notification in the cache girgir-wake. Only when the Worker can do it
   (GET /wakekey), and only for the installed web app. iOS plays one alert,
   not a ringtone that goes on, and has no Answer key on the notification. */
var WP_KEY = OWN_PREFIX + 'webpush', WP_HOSTS = { a: 'https://web.push.apple.com/', f: 'https://fcm.googleapis.com/fcm/send/', m: 'https://updates.push.services.mozilla.com/wpush/v2/' };
async function wpStore(k, v) {
  try {
    const c = await caches.open('girgir-wake');
    if (v !== undefined) { await c.put('/__wake/' + k, new Response(JSON.stringify(v))); return v; }
    const r = await c.match('/__wake/' + k);
    return r ? await r.json() : null;
  } catch (e) { return null; }
}
function wpToken(sub) {
  const j = sub.toJSON(), k = j.keys || {};
  const s = Object.keys(WP_HOSTS).find(x => String(j.endpoint).startsWith(WP_HOSTS[x]));
  const t = s ? 'wp:' + s + ':' + k.p256dh + ':' + k.auth + ':' + j.endpoint.slice(WP_HOSTS[s].length) : '';
  return wakeOk(t) ? t : '';
}
async function webPushStart() {
  if (window.GIRGIR_NATIVE || window.girgirPush || !isStandalone() || !RELAY_ENDPOINT || !('PushManager' in window) || !('Notification' in window) || !navigator.serviceWorker) return;
  let had = {};
  try { had = JSON.parse(prefGet(WP_KEY, '{}')) || {}; } catch (e) {}
  let key = '';
  try { key = String((await (await fetch(RELAY_ENDPOINT.replace(/\/+$/, '') + '/wakekey')).json()).key || ''); } catch (e) { /* offline, or not there yet */ }
  key = key || String(had.key || '');
  if (!/^[A-Za-z0-9_-]{87}$/.test(key)) return;
  let token = had.key === key ? String(had.token || '') : '';
  const subscribe = async () => {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && had.key !== key) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(key) });
    const t = wpToken(sub);
    glog('wake', t ? 'this app can ring' : 'no ring address');
    if (!t) return;
    had = { key, token: t };
    prefSet(WP_KEY, JSON.stringify(had));
    if (t !== token) { token = t; window.dispatchEvent(new CustomEvent('girgir:pushtoken')); }
  };
  const trySub = () => subscribe().catch(e => glog('wake', 'ringing not set up: ' + (e && e.message)));
  const state = () => ({ default: 'prompt', granted: 'granted', denied: 'denied' }[Notification.permission] || 'denied');
  window.girgirPush = {
    web: true,
    token: () => (state() === 'granted' ? token : ''),
    state: async () => state(),
    ask: async () => {
      const r = await Notification.requestPermission();
      if (r === 'granted') trySub();
      return r === 'default' ? 'prompt' : r;
    },
    setFriends: list => { wpStore('names', Object.fromEntries(list.map(x => [x.tag, x.name]))); },
    calls: async () => { const l = await wpStore('missed'); if (l && l.length) await wpStore('missed', []); return l || []; }
  };
  const look = async () => {
    if (document.hidden) return;
    /* What was tapped opens here; the rest has been seen by now. */
    const tap = await wpStore('tap');
    if (tap) { await wpStore('tap', null); window.dispatchEvent(new CustomEvent('girgir:push', { detail: Object.assign({}, tap, { opened: true }) })); }
    try { (await (await navigator.serviceWorker.ready).getNotifications()).forEach(n => n.close()); } catch (e) {}
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    callsFromApp();
  };
  navigator.serviceWorker.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.girgir === 'tap') look();
    else if (d.girgir === 'push' && d.m) window.dispatchEvent(new CustomEvent('girgir:push', { detail: d.m }));
  });
  document.addEventListener('visibilitychange', look);
  look();
  if (state() === 'granted') trySub();
  wakeSync();
  ringStateCheck();
}
setTimeout(webPushStart, 300);
var wakeSyncTimer = 0;
const RING_ASK_KEY = OWN_PREFIX + 'ringask';
function ringAskOnce(who) {
  const push = window.girgirPush;
  if (!push || prefGet(RING_ASK_KEY, '') || timedNow) return;
  push.state().then(st => {
    if (st !== 'prompt') { prefSet(RING_ASK_KEY, st); return; }
    prefSet(RING_ASK_KEY, 'asked');
    timedCard('Let ' + who + ' ring you?', push.web ? 'When GirGir is closed, a call shows as a notification. Tap it to answer.' : 'When GirGir is closed, a call rings your phone like a normal call. Android asks next.',
      [{ label: 'Allow', value: 'yes', primary: true }, { label: 'Not now', value: 'no' }], 10000, 'no', true)
      .then(v => { if (v === 'yes') push.ask().then(r => { glog('call', 'ringing ' + r); ringStateCheck(); }); });
  }, () => {});
} /* var: groupsKeep may call wakeSync before this line runs */
function wakeSync() {
  if (!window.girgirPush) return;
  clearTimeout(wakeSyncTimer);
  wakeSyncTimer = setTimeout(async () => {
    try {
      const list = [];
      const cuts = [];
      for (const g of groupsLoad()) {
        const fr = g.kind === 'friend';
        const name = fr ? cleanName(g.peer || g.name) || 'A friend' : cleanHouseName(g.name || '') || 'Your group';
        /* A group's Decline answers nobody: one person declining must not
           stop the others' phones ringing. */
        list.push({ tag: await wakeTag(g.key), name, to: fr ? wakeTargets(g).map(x => x.to) : [], color: personColor(g.key, g) || '',
          /* The key their texts are locked with: a notification shows the words and answers. */
          dk: fr ? b64u(await sha256('girgir-house-key|' + g.key)) : '' });
        if (fr && wakeTargets(g).length) cuts.push({ tag: list[list.length - 1].tag, name, at: g.usedAt || 0, color: personColor(g.key, g) || '' });
      }
      window.girgirPush.setFriends(list);
      /* Holding GirGir's icon: call the top three friends (owner). */
      if (window.girgirPush.setShortcuts) window.girgirPush.setShortcuts(cuts.sort((a, b) => b.at - a.at).slice(0, 3));
    } catch (e) { /* not in the app */ }
  }, 400);
}
window.addEventListener('girgir:pushtoken', () => {
  wakeSync();
  const h = houseLoad();
  if (h && h.kind === 'friend' && house) houseHere();
});
setTimeout(wakeSync, 1500);

/* Notes from household phones on the same Wi-Fi or hotspot. */
document.addEventListener('girgir:lan', ev => {
  const hs = house;
  if (!hs || !hs.lan || !ev.detail) return;
  let m;
  try { m = JSON.parse(ev.detail.data); } catch (e) { return; }
  if (!m || m.r !== hs.keys.room || typeof m.from !== 'string' || typeof m.body !== 'string') return;
  const h = houseLoad();
  if (!h || m.from === h.me || (m.to !== '*' && m.to !== h.me)) return;
  if (ev.detail.addr) hs.addrs[m.from] = String(ev.detail.addr);
  houseNote(JSON.stringify({ from: m.from, body: m.body }));
});

function houseConnect() {
  const hs = house;
  if (!hs || hs.closed) return;
  clearTimeout(hs.retryTimer);
  const h = houseLoad();
  if (!h) return;
  let ws;
  try { ws = new WebSocket(HOUSE_URL + hs.keys.room + '?id=' + h.me); }
  catch (e) { houseRetry(hs); return; }
  hs.ws = ws;
  hs.open = false;
  /* A socket opened on a network that is going away can hang for a minute. */
  setTimeout(() => { if (house === hs && hs.ws === ws && !hs.open && ws.readyState === 0) { hs.ws = null; try { ws.close(); } catch (e) {} houseRetry(hs); } }, 6000);
  ws.onopen = () => {
    if (house !== hs || hs.ws !== ws) return;
    hs.open = true;
    hs.tries = 0;
    houseHere();
    /* What was asked on the old socket never left: ask again. */
    if (hs.moved) { hs.moved = false; extras.forEach(x => { if (x.joined) { x.reAt = 0; houseReroute(x); } }); }
    clearInterval(hs.pingTimer);
    hs.pingTimer = setInterval(() => { try { ws.send('ping'); } catch (e) {} }, 45000);
    updateHouseUi();
  };
  ws.onmessage = ev => {
    hs.heard = Date.now();
    if (house === hs && hs.ws === ws && typeof ev.data === 'string' && ev.data !== 'pong') houseNote(ev.data);
  };
  ws.onclose = () => {
    if (house !== hs || hs.ws !== ws) return;
    hs.open = false;
    clearInterval(hs.pingTimer);
    houseRetry(hs);
    updateHouseUi();
  };
  ws.onerror = () => {};
}
function houseRetry(hs) {
  if (house !== hs || hs.closed) return;
  const gap = HOUSE_RETRY_MS[Math.min(hs.tries++, HOUSE_RETRY_MS.length - 1)];
  hs.retryTimer = setTimeout(houseConnect, gap);
}

async function houseNote(raw) {
  let env;
  try { env = JSON.parse(raw); } catch (e) { return; }
  if (!env || typeof env.from !== 'string' || typeof env.body !== 'string' || !gdTake('hn#' + env.from, [6, 80])) return;
  const hs = house;
  const n = await unseal(hs.keys, env.body);
  if (!n || house !== hs) return;
  /* The same note can come over the internet and the Wi-Fi. */
  if (n.nid) {
    if (hs.nids.has(n.nid)) return;
    hs.nids.add(n.nid);
    if (hs.nids.size > 400) hs.nids = new Set([...hs.nids].slice(-200));
  }
  let h = houseLoad();
  if (!h) return;
  const from = env.from;
  if (from === h.me || h.removed.includes(from)) return;
  if (n.t === 'notin') {
    if (!hs.notin && !extras.length) { hs.notin = true; pop('Not in this group now', 'This phone was taken out of ' + (h.name || 'the group') + '. Its admin can let you back in.', 'err'); }
    return;
  }
  if (n.t === 'here') {
    if (!await gdHereIn(from, n) || house !== hs) return;
    h = houseLoad();
    if (!h) return;
  }
  if (n.t === 'remove') { houseTakeRemove(h, String(n.id || ''), from); return; }
  const fresh = Date.now() - (Number(n.at) || 0) < HOUSE_FRESH_MS;
  if (n.t === 'here') {
    const known = h.members[from] || {};
    h.members[from] = { name: cleanName(n.name) || known.name || '', seen: Number(n.at) || Date.now() };
    /* A friend link: each phone names it after the other person. */
    if (n.kind === 'friend') h.kind = 'friend';
    if (h.kind === 'friend') {
      if (cleanName(n.name)) h.name = h.peer = cleanName(n.name);
      if (/^[a-z0-9]{12}$/.test(String(n.ft || ''))) h.peerTag = String(n.ft);
      /* Whether they take texts when not in a call. */
      if ('dm' in n) h.dm = n.dm ? 1 : 0;
    }
    /* Friends and groups (owner, 2 December: ring a group) keep each
       member's wake-up address. */
    if (wakeOk(n.wk)) {
      h.wakes = h.wakes && typeof h.wakes === 'object' ? h.wakes : {};
      h.wakes[from] = String(n.wk);
      ringAskOnce(h.kind === 'friend' ? cleanName(n.name) || 'friends' : (h.name || 'this group'));
    }
    if (h.kind !== 'friend' && n.house && (Number(n.houseAt) || 0) > (h.nameAt || 0)) {
      h.name = cleanHouseName(n.house);
      h.nameAt = Number(n.houseAt) || 0;
    }
    if (typeof n.desc === 'string' && (Number(n.descAt) || 0) > (h.descAt || 0)) {
      h.desc = clipText(cleanText(n.desc), 200, 400).trim();
      h.descAt = Number(n.descAt) || 0;
    }
    houseSave(h);
    const x = houseExtra(from);
    if (x && n.name) x.name = cleanName(n.name);
    if (fresh) {
      const isNew = hs.seen[from] !== n.sess;
      hs.seen[from] = n.sess;
      /* Tell a phone that just came that this one is here too (once per
         visit, so two phones do not answer each other for ever). */
      if (isNew) houseHere(from);
      if (x && x.memberSess !== n.sess) { closeExtra(x); afterGroupChange(); }
      /* Of each two phones, the one with the lower id makes the offer. */
      if (!houseExtra(from) && h.me < from) houseOffer(from, n.sess);
    }
    renderGroup();
    updateHouseUi();
    return;
  }
  if (!fresh) return;
  if (n.t === 'offer') houseAnswer(from, n);
  else if (n.t === 'move' || n.t === 'reoffer' || n.t === 'reanswer') {
    const x = houseExtra(from);
    /* They still hold a link this phone gave up while theirs was asleep: say
       so (or offer a new one) instead of leaving them in silence. */
    const stale = x && !x.joined && x.offerer && Date.now() - x.lastHeard > 3000;
    if ((!x || stale) && n.to_sess === hs.sess && n.t !== 'reanswer') {
      if (stale) closeExtra(x);
      hs.seen[from] = n.sess;
      if (h.me < from) houseOffer(from, n.sess);
      else houseSend(from, { t: 'nolink', sess: hs.sess, to_sess: n.sess });
      return;
    }
    if (!x || !x.joined || n.to_sess !== hs.sess || n.sess !== x.memberSess) return;
    if (n.t === 'move') { if (x.offerer) houseReroute(x, !!n.same); }
    else if (n.t === 'reoffer') houseRerouted(x, n);
    else if (x.offerer && (n.gen | 0) === x.gen) x.pc.setRemoteDescription({ type: 'answer', sdp: localOnly(n.sdp) }).catch(() => {});
  }
  else if (n.t === 'nolink') {
    const x = houseExtra(from);
    if (!x || !x.joined || n.to_sess !== hs.sess || n.sess !== x.memberSess || h.me > from) return;
    closeExtra(x);
    afterGroupChange();
    houseOffer(from, n.sess);
  }
  else if (n.t === 'answer') {
    const x = houseExtra(from);
    if (x && x.offerer && x.mySess === hs.sess && n.to_sess === hs.sess && !x.answered) {
      x.answered = true;
      x.memberSess = n.sess;
      x.pc.setRemoteDescription({ type: 'answer', sdp: localOnly(n.sdp) }).catch(() => {});
    }
  }
  else if (n.t === 'bye') {
    const same = hs.seen[from] === n.sess;
    delete hs.seen[from];
    const x = houseExtra(from);
    if (x) dropExtra(x, 'left');
    /* A phone call between two: one hangs up, it is over for both. The voice
       link often closes a moment before this note comes, so x may be gone. */
    if (same && h.kind === 'friend' && phoneRung === h.key && (callTalk || (hs.met && hs.met[from]))) hangUp();
  }
}

async function houseOffer(id, sess, tries = 0) {
  const hs = house;
  if (!hs || houseExtra(id) || extras.length >= HOUSE_MAX - 1) return;
  const h = houseLoad();
  const x = makeExtra(true);
  x.member = id;
  x.memberSess = sess;
  x.mySess = hs.sess;
  x.name = (h && h.members[id] && h.members[id].name) || '';
  extras.push(x);
  try {
    opusOnly(x.pc);
    await x.pc.setLocalDescription(await x.pc.createOffer());
    await gathered(x.pc);
    if (house !== hs || !extras.includes(x)) return;
    await houseSend(id, { t: 'offer', sess: hs.sess, to_sess: sess, sdp: localOnly(x.pc.localDescription.sdp) });
  } catch (e) { closeExtra(x); return; }
  x.offerTimer = setTimeout(() => {
    if (!extras.includes(x) || x.joined) return;
    closeExtra(x);
    afterGroupChange();
    if (house === hs && tries < 2 && hs.seen[id]) setTimeout(() => houseOffer(id, hs.seen[id], tries + 1), 4000);
  }, HOUSE_OFFER_MS);
}

async function houseAnswer(id, n) {
  const hs = house;
  if (!hs || n.to_sess !== hs.sess || typeof n.sdp !== 'string') return;
  const old = houseExtra(id);
  if (old) { closeExtra(old); afterGroupChange(); }
  if (extras.length >= HOUSE_MAX - 1) return;
  const h = houseLoad();
  const x = makeExtra(false);
  x.member = id;
  x.memberSess = n.sess;
  x.mySess = hs.sess;
  x.name = (h && h.members[id] && h.members[id].name) || '';
  extras.push(x);
  try {
    await x.pc.setRemoteDescription({ type: 'offer', sdp: localOnly(n.sdp) });
    opusOnly(x.pc);
    await x.pc.setLocalDescription(await x.pc.createAnswer());
    await gathered(x.pc);
    if (house !== hs || !extras.includes(x)) return;
    await houseSend(id, { t: 'answer', sess: hs.sess, to_sess: n.sess, sdp: localOnly(x.pc.localDescription.sdp) });
  } catch (e) { closeExtra(x); afterGroupChange(); }
}

/* A household phone dropped out while this one stayed: link again once it
   is reachable (its network may just have moved). */
function houseLost(id) {
  const hs = house;
  if (!hs) return;
  setTimeout(() => {
    if (house !== hs || houseExtra(id) || !hs.seen[id]) return;
    const h = houseLoad();
    if (!h) return;
    if (h.me < id) houseOffer(id, hs.seen[id]);
    else houseHere(id);
  }, 1000);
}

/* ----- the network changed under the call (24 December) -----
   Waiting for the old way to be declared dead cost 10 to 20 seconds of
   silence. Now the phone that moved goes straight back to the room on its
   new network and asks for a new route on the same call (an ICE restart),
   told through the room, since the call's own channel is what just broke. Of
   each two phones the one that made the offer makes the new one; the other
   asks for it ('move'). A phone from before this ignores the notes and links
   again the old way. */
let movedT = 0, netReal = '', netGone = false;
function netSeen(kind) {
  if (kind === 'none') { netGone = true; return; }
  if (!kind) return;
  const moved = !!netReal && (netGone || kind !== netReal);
  netReal = kind;
  netGone = false;
  if (moved) netMoved('now on ' + kind);
}
function netMoved(why) {
  clearTimeout(movedT);
  movedT = setTimeout(() => {
    if (!channelUp) return;
    glog('link', 'network changed (' + why + '): new route');
    if (house) houseMoved();
    else if (pairLive() && pair.since) {
      meetDetach(pair);
      pair.idle = false;
      meetNow();
      attemptRecovery(true);
    }
  }, 300);
}
window.addEventListener('online', () => netMoved('back online'));
/* A fresh socket: the old one hangs on the network that is gone. */
function houseMoved() {
  const hs = house;
  if (!hs || hs.closed) return;
  hs.addrs = {};
  if (hs.lan) { houseHere(null, true); extras.forEach(x => { if (x.joined) houseReroute(x); }); }
  if (hs.via === 'wifi') return;
  const old = hs.ws;
  hs.ws = null;
  hs.open = false;
  hs.tries = 0;
  hs.moved = true;
  clearInterval(hs.pingTimer);
  if (old) { try { old.close(); } catch (e) {} }
  houseConnect();
}
/* A link went quiet with no word of a network change (iPhone, or the other
   phone moved): make sure the way to the room is alive too. */
function houseProbe() {
  const hs = house;
  if (!hs || !hs.open || !hs.ws || hs.probing) return;
  const ws = hs.ws, at = Date.now();
  hs.probing = true;
  try { ws.send('ping'); } catch (e) {}
  setTimeout(() => {
    hs.probing = false;
    if (house !== hs || hs.ws !== ws) return;
    if (!((hs.heard || 0) >= at)) houseMoved();
    /* The room answers but a link does not: ask for a new way now. */
    else extras.forEach(x => { if (x.joined && x.pc.connectionState !== 'connected') houseReroute(x); });
  }, 1500);
}
/* same: the route is fine, only what is sent changes (askTwice). */
async function houseReroute(x, same) {
  const hs = house;
  if (!hs || !x.joined || !extras.includes(x)) return;
  const to = { sess: hs.sess, to_sess: x.memberSess };
  if (!x.offerer) { houseSend(x.member, Object.assign({ t: 'move', same: same ? 1 : 0 }, to)); return; }
  /* Both phones may ask at the same moment: once is enough. */
  if (Date.now() - (x.reAt || 0) < 1500) return;
  x.reAt = Date.now();
  const gen = x.gen = (x.gen || 0) + 1;
  try {
    try { x.pc.setConfiguration(hs.open ? iceConfig() : { iceServers: [] }); } catch (e) { /* keep the old set */ }
    await x.pc.setLocalDescription(await x.pc.createOffer({ iceRestart: !same }));
    await gathered(x.pc, 2500);
    if (house !== hs || x.gen !== gen) return;
    houseSend(x.member, Object.assign({ t: 'reoffer', gen, sdp: localOnly(x.pc.localDescription.sdp) }, to));
  } catch (e) { /* the drop timer decides */ }
}
async function houseRerouted(x, n) {
  const hs = house, gen = n.gen | 0;
  if (x.offerer || typeof n.sdp !== 'string' || gen <= (x.gen || 0)) return;
  x.gen = gen;
  try {
    await x.pc.setRemoteDescription({ type: 'offer', sdp: localOnly(n.sdp) });
    await x.pc.setLocalDescription(await x.pc.createAnswer());
    await gathered(x.pc, 2500);
    if (house !== hs || x.gen !== gen) return;
    houseSend(x.member, { t: 'reanswer', gen, sess: hs.sess, to_sess: x.memberSess, sdp: localOnly(x.pc.localDescription.sdp) });
  } catch (e) { /* the drop timer decides */ }
}

/* Into the call screen with the household: everyone online links up. */
/* via: 'net' (the internet, and the Wi-Fi too in the Android app) or
   'wifi' (only phones on the same Wi-Fi or hotspot, never the internet: no
   data used, works with none). Each group keeps its own; the No internet
   screen links with 'wifi' for that time. */
async function houseStart(viaNow) {
  const h = houseLoad();
  if (!h || house || channelUp || pc) return;
  const lanOk = !!window.girgirLan;
  const via = viaNow || h.via || 'net';
  if (via === 'wifi' && !lanOk) {
    pop('Wi-Fi only is in the app', 'Linking with no internet needs the Girgir app on Android. Here the group links over the internet.', 'info');
    return;
  }
  if (via !== 'wifi' && !lanOk && (!HOUSE_URL || !meetReady())) {
    pop('No internet', 'A group links up over the internet here. Connect and try again.', 'info');
    return;
  }
  h.pausedAt = 0;
  houseSave(h);
  const run = hostRun;
  if (via !== 'wifi') await refreshRelay();
  const keys = await houseKeys(h.key);
  if (house || channelUp || pc || run !== hostRun) return;
  house = { sess: b64u(crypto.getRandomValues(new Uint8Array(9))), keys,
    seen: {}, tries: 0, closed: false, ws: null, open: false, retryTimer: 0, pingTimer: 0,
    lan: false, addrs: {}, nids: new Set(), hereTimer: 0, via };
  const hsNow = house;
  /* The local network: phones on the same Wi-Fi or hotspot find each
     other with no internet. "Here" every 10 s, since nothing keeps notes
     there for a phone that comes later. */
  if (lanOk) {
    window.girgirLan.start().then(ok => {
      if (house !== hsNow || !ok) return;
      hsNow.lan = true;
      houseHere(null, true);
      hsNow.hereTimer = napInt(() => houseHere(null, true), HOUSE_LAN_HERE_MS, HOUSE_LAN_HERE_MS * 3);
      updateHouseUi();
    });
  }
  channelUp = true;
  document.dispatchEvent(new CustomEvent('girgir:channel', { detail: { up: true } }));
  armGuard();
  stopScanner();
  show('live');
  setMode(mode);
  updateTalk();
  renderGroup();
  updateStatus();
  initVolume();
  initOutput();
  requestWakeLock();
  initMediaSession();
  setSessionState(true);
  startMeters();
  updateHouseUi();
  micPolicy();
  if (via !== 'wifi') houseConnect();
}

/* Leaving the household call (End): the others are told at once. */
function houseStop(sayBye) {
  const hs = house;
  if (!hs) return;
  house = null;
  hs.closed = true;
  clearTimeout(hs.retryTimer);
  clearInterval(hs.pingTimer);
  napClr(hs.hereTimer);
  if (hs.lan && window.girgirLan) {
    const h = houseLoad();
    const stop = () => window.girgirLan.stop();
    if (h && sayBye) {
      seal(hs.keys, { t: 'bye', sess: hs.sess, at: Date.now(), nid: b64u(crypto.getRandomValues(new Uint8Array(6))) })
        .then(body => window.girgirLan.send(JSON.stringify({ r: hs.keys.room, from: h.me, to: '*', body })))
        .finally(() => setTimeout(stop, 400));
    } else stop();
  }
  const ws = hs.ws;
  if (ws && hs.open && sayBye) {
    seal(hs.keys, { t: 'bye', sess: hs.sess, at: Date.now() })
      .then(body => { try { ws.send(JSON.stringify({ to: '*', body })); } catch (e) {} })
      .finally(() => setTimeout(() => { try { ws.close(); } catch (e) {} }, 400));
  } else if (ws) { try { ws.close(); } catch (e) {} }
  const h = houseLoad();
  if (h && sayBye) { h.pausedAt = Date.now(); houseSave(h); }
  updateHouseUi();
}

/* A household invite in a link or a pasted message: its key, or ''. */
function houseInviteIn(text) {
  let t = String(text || '');
  const cr = CARRY_RE.exec(t);
  if (cr) return 'carry' + cr[1].slice(-24);
  try { t = decodeURIComponent(t); } catch (e) { /* keep as is */ }
  const m = HOUSE_RE.exec(t);
  if (m) return m[0].slice(HOUSE_TAG.length);
  /* A move code (#M1…) comes in the same ways (link, Join's scanner and
     paste box): returned whole, 24 long, and takeHouseInvite hands it on. */
  const mv = MOVE_RE.exec(t);
  return mv ? mv[0] : '';
}
function takeHouseInvite(text) {
  const key = houseInviteIn(text);
  if (!key) return false;
  if (key.startsWith('carry')) {
    if (channelUp || pc || house) toast('End this call first, then paste again', 5000);
    else {
      const rest = String(text).replace(CARRY_RE, ''), more = houseInviteIn(rest), code = extractCode(rest);
      carryTake(text, !!(more || code));
      if (more) takeHouseInvite(rest);
      else if (code) joinChannel(code, nameInLink(rest));
    }
    return true;
  }
  if (key.length === 24 && key.startsWith('M1')) {
    if (channelUp || pc) { toast('End this call first, then open the code again', 5000); return true; }
    show('setup');
    moveTake(key.slice(2));
    return true;
  }
  const h = houseLoad();
  if (h && h.key === key) { if (!channelUp && !pc) houseStart(); return true; }
  if (groupsLoad().some(g => g.key === key)) { if (!channelUp && !pc) groupUse(key); else toast('That group is saved: tap it on the start screen after this call.', 5000); return true; }
  if (channelUp || pc) { toast('A group invite arrived. End this call first, then open it again.', 6000); return true; }
  show('setup');
  if (/[#&?]f=1(?![\w])/.test(String(text))) { friendInviteAsk(key, nameInLink(text)); return true; }
  openHouseSheet(key, nameInLink(text));
  return true;
}

