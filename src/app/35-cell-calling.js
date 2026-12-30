//#cell
/* ---------- The line: how a call finds a friend (24 December) ----------
   Every saved friend and group has a room on the meeting point. While GirGir
   is on screen this phone keeps a quiet connection to the rooms of the ones
   used last ("the line"), under a box of its own (lineBox), so it never
   replaces the call's own connection. Every note on it carries this phone's
   card (name, ring address, member id). The room keeps the last one, so the
   other phone learns the ring address even when the two are never open at
   the same moment. Before, addresses were learnt only while both sat in the
   same call, and calls quietly turned into waiting alone. The line also
   rings a phone that has GirGir open where Firebase cannot (the website, the
   iPhone), says "ringing" and "answered" back, and shows who is on GirGir.
   Notes: {t: 'line', k, id, at, mid, name, ft, wk, dm, miss}, k = hi | card |
   off | ring | ringing | answer | no | gone | ping. */
var LINES_MAX = 14, LINE_ON_MS = 5 * 60000, LINE_CALL_MS = 10 * 60000;
var RINGS_KEY = OWN_PREFIX + 'rings';
var lines = {}, lineSyncT = 0;
async function lineBox(key, member) {
  return Array.from((await sha256('girgir-line|' + key + '|' + member)).slice(0, 6), b => b.toString(16).padStart(2, '0')).join('');
}
/* A ring told twice (Firebase and the line), or again later, counts once. */
function ringSeen(id, mark) {
  let l = [];
  try { l = JSON.parse(localStorage.getItem(RINGS_KEY) || '[]'); } catch (e) {}
  if (!Array.isArray(l)) l = [];
  const had = l.includes(id);
  if (mark && !had) try { localStorage.setItem(RINGS_KEY, JSON.stringify([id].concat(l).slice(0, 60))); } catch (e) {}
  return had;
}
function lineSync() {
  clearTimeout(lineSyncT);
  lineSyncT = setTimeout(() => {
    if (!HOUSE_URL) return;
    /* In the app, off screen, Firebase does the ringing: no connections. */
    const away = document.hidden && !!window.GIRGIR_NATIVE;
    const want = new Set();
    if (onAppleWeb()) return;
    groupsLoad().filter(g => g.via !== 'wifi').sort((a, b) => (b.usedAt || 0) - (a.usedAt || 0))
      .forEach((g, i) => { if ((!away && i < LINES_MAX) || (lines[g.key] && lines[g.key].hold > Date.now())) want.add(g.key); });
    Object.keys(lines).forEach(k => { if (!want.has(k)) lineClose(lines[k]); });
    want.forEach(k => lineOpen(k));
  }, 250);
}
function lineOpen(key) {
  if (lines[key]) return lines[key];
  const g = ringByKey(key);
  if (!g || !HOUSE_URL) return null;
  const l = lines[key] = { key, ws: null, open: false, openAt: 0, closed: false, tries: 0, q: [], hold: 0, on: 0, calls: {}, ping: 0, t: 0 };
  Promise.all([dmKeys(key), lineBox(key, g.me)]).then(([keys, box]) => {
    l.keys = keys;
    l.box = box;
    if (!l.closed) lineConnect(l);
  });
  return l;
}
function lineConnect(l) {
  clearTimeout(l.t);
  if (l.closed) return;
  const again = () => { l.t = setTimeout(() => lineConnect(l), HOUSE_RETRY_MS[Math.min(l.tries++, HOUSE_RETRY_MS.length - 1)]); };
  let ws;
  try { ws = new WebSocket(HOUSE_URL + l.keys.room + '?id=' + l.box); } catch (e) { again(); return; }
  l.ws = ws;
  ws.onopen = () => {
    if (l.ws !== ws) return;
    l.open = true;
    l.openAt = Date.now();
    l.tries = 0;
    const q = l.q;
    l.q = [];
    if (!q.length) lineSend(l.key, 'hi');
    q.forEach(a => linePut(l, a[0], a[1]));
    clearInterval(l.ping);
    l.heard = Date.now();
    l.ping = setInterval(() => lineProbe(l), 45000);
  };
  ws.onmessage = ev => {
    if (l.ws !== ws) return;
    l.heard = Date.now();
    if (typeof ev.data === 'string' && ev.data !== 'pong') lineNote(l, ev.data);
  };
  ws.onclose = () => {
    if (l.ws !== ws) return;
    l.open = false;
    clearInterval(l.ping);
    if (!l.closed) again();
  };
  ws.onerror = () => {};
}
/* Is the other end still there? iOS cuts the connections of a page that was
   off screen without telling it: they look open and carry nothing, so calls
   were missed until GirGir was closed and opened again. No answer in 2.5 s =
   connect again; the room then hands over what came meanwhile. */
function lineProbe(l) {
  const ws = l.ws, asked = Date.now();
  if (l.closed || !ws || !l.keys) return;
  if (ws.readyState > 1) { l.tries = 0; lineConnect(l); return; }
  if (ws.readyState !== 1) return;
  try { ws.send('ping'); } catch (e) {}
  setTimeout(() => {
    if (l.closed || l.ws !== ws || l.heard >= asked) return;
    glog('line', 'no answer, connecting again');
    l.open = false;
    clearInterval(l.ping);
    ws.onclose = ws.onmessage = null;
    try { ws.close(); } catch (e) {}
    l.tries = 0;
    lineConnect(l);
  }, 2500);
}
function lineBack() { if (!document.hidden) Object.values(lines).forEach(lineProbe); }
window.addEventListener('pageshow', ev => { if (ev.persisted) lineBack(); });
function lineClose(l) {
  if (lines[l.key] === l) delete lines[l.key];
  l.closed = true;
  clearTimeout(l.t);
  clearInterval(l.ping);
  if (!l.ws) return;
  const bye = l.open && ringByKey(l.key) ? linePut(l, lineCard(ringByKey(l.key), 'off'), '*') : Promise.resolve();
  bye.finally(() => { try { l.ws.close(); } catch (e) {} });
}
async function linePut(l, note, to) {
  const body = await seal(l.keys, note);
  try { l.ws.send(JSON.stringify({ to: to || '*', body })); } catch (e) { /* closing */ }
}
function lineCard(g, k, id) {
  /* Their phone was off or closed for the last call: tell it who called. */
  const last = callsLoad().find(e => e.key === g.key);
  const miss = last && last.dir === 'out' && last.rid && (last.res === 'noanswer' || last.res === 'cancelled') ? { id: last.rid, at: last.at } : null;
  return { t: 'line', k, id: id || '', at: Date.now(), mid: g.me, name: myName || '', ft: friendTag(), wk: wakeAddr(), dm: dmAway() ? 1 : 0, miss };
}
function lineSend(key, k, id, to) {
  const g = ringByKey(key), l = g && lineOpen(key);
  if (!l) return;
  if (id) { l.hold = Date.now() + 60000; setTimeout(lineSync, 61000); }
  const note = lineCard(g, k, id);
  if (l.open) linePut(l, note, to); else l.q.push([note, to]);
}
/* Keep what the other phone said about itself. */
function lineLearn(key, mid, n) {
  const cur = houseLoad(), mine = cur && cur.key === key ? cur : null;
  const list = groupsLoad(), g = mine || list.find(x => x.key === key);
  if (!g) return;
  const was = JSON.stringify([g.members, g.wakes, g.peer, g.peerTag, g.dm]);
  const name = cleanName(n.name), m = g.members[mid];
  const isNew = !m;
  if (!m || (name && m.name !== name)) g.members[mid] = { name: name || (m && m.name) || '', seen: Number(n.at) || Date.now() };
  if (wakeOk(n.wk)) { g.wakes = g.wakes && typeof g.wakes === 'object' ? g.wakes : {}; g.wakes[mid] = String(n.wk); }
  if (g.kind === 'friend') {
    if (name) g.name = g.peer = name;
    if (/^[a-z0-9]{12}$/.test(String(n.ft || ''))) g.peerTag = String(n.ft);
    if ('dm' in n) g.dm = n.dm ? 1 : 0;
  }
  if (JSON.stringify([g.members, g.wakes, g.peer, g.peerTag, g.dm]) === was) return;
  if (mine) houseSave(mine); else groupsKeep(list);
  glog('line', 'learnt ' + (wakeOk(n.wk) ? 'ring address' : 'card'));
  if (isNew && g.kind === 'friend') friendInviteDone(key);
  if (isNew && g.kind === 'friend') hapTell(name || 'Your friend', 'is in your contacts', { em: '\u{1F91D}', c: '#4fd6c0', must: 1 });
}
async function lineNote(l, raw) {
  let env;
  try { env = JSON.parse(raw); } catch (e) { return; }
  if (!env || typeof env.from !== 'string' || typeof env.body !== 'string' || !gdTake('ln#' + l.key + env.from, [3, 60])) return;
  const n = await unseal(l.keys, env.body);
  const g = ringByKey(l.key);
  if (!n || !g || l.closed || env.from === g.me) return;
  const age = Math.max(0, Date.now() - (Number(n.at) || 0));
  const ok = id => /^[a-z0-9]{8,16}$/.test(id) && id !== g.me && !g.removed.includes(id);
  /* The call's own notes, heard from outside: who is in it now. */
  if (n.t === 'here') { if (ok(env.from)) { lineLearn(l.key, env.from, n); if (age < HOUSE_FRESH_MS) l.calls[env.from] = Date.now(); peopleRender(); } return; }
  if (n.t === 'bye') { delete l.calls[env.from]; peopleRender(); return; }
  const mid = String(n.mid || '');
  if (n.t !== 'line' || !ok(mid)) return;
  lineLearn(l.key, mid, n);
  if (age < 20000) l.on = n.k === 'off' ? 0 : Date.now();
  if (n.k === 'hi' && age < 20000) lineSend(l.key, 'card', '', env.from);
  const id = String(n.id || '').slice(0, 24);
  /* A note that comes while connected is new, whatever their clock says. */
  const at = l.openAt && Date.now() - l.openAt > 3000 ? Date.now() : Date.now() - age;
  if (id && n.k === 'ring') takeWake(g, { k: 'ring', id, at, line: 1 });
  else if (id && n.k === 'gone') takeWake(g, { k: 'cancel', id, at, by: 'caller' });
  else if (id && n.k === 'no') takeWake(g, { k: 'cancel', id, at, by: 'callee' });
  else if (id && n.k === 'ping' && age < 60000) takeWake(g, { k: 'ping', id, at });
  else if (ringOut && ringOut.id === id && ringOut.key === g.key) {
    if (n.k === 'ringing') ringOut.heard = true;
    if (n.k === 'answer') { ringOut.heard = ringOut.picked = true; if (window.girgirCalls) window.girgirCalls.active(); }
    phonePaint();
  }
  if (n.miss && typeof n.miss.id === 'string' && !(ringIn && ringIn.id === n.miss.id)) ringMissed(g, n.miss.id.slice(0, 24), Number(n.miss.at));
  peopleRender();
}
function lineOn(key) { const l = lines[key]; return !!(l && l.on && Date.now() - l.on < LINE_ON_MS); }
function lineInCall(key) {
  const l = lines[key];
  return l ? Object.keys(l.calls).filter(id => Date.now() - l.calls[id] < LINE_CALL_MS).length : 0;
}
setInterval(() => { if (!document.hidden) { Object.keys(lines).forEach(k => { if (lines[k].open) lineSend(k, 'card'); }); peopleRender(); } }, 4 * 60000);
document.addEventListener('visibilitychange', () => { lineSync(); lineBack(); peopleRender(); });
window.addEventListener('online', () => Object.values(lines).forEach(l => { if (!l.open && l.keys) { l.tries = 0; lineConnect(l); } }));
window.addEventListener('girgir:pushtoken', () => Object.keys(lines).forEach(k => lineSend(k, 'card')));
setTimeout(lineSync, 1200);

/* ---------- Calling a friend or a group ----------
   Call: ring them every way there is (Firebase through the Worker, k ring,
   and the line), link up and wait for them. Both sides talk hands-free, like
   any phone call. Once they are linked the call is on; Cancel, or nobody for
   RING_OUT_MS, tells their phone to stop. Someone who picked up late is given
   time to open GirGir (RING_LATE_MS). Hanging up ends it for both. */
const RING_MS = 30000, RING_OUT_MS = 34000, RING_LATE_MS = 20000;
let ringOut = null;   // {key, id, name, at, heard, picked, sent, timer, poll}
let ringIn = null;    // {key, id, name, stop, timer}
var phoneRung = '';   // the key of a call that was rung (in or out), while it is up
function wakeTargets(g) {
  const w = g && g.wakes && typeof g.wakes === 'object' ? g.wakes : {};
  return Object.keys(w).filter(id => id !== g.me && wakeOk(w[id])).map(id => ({ id, to: w[id] }));
}
async function wakeSend(g, k, id, b, only) {
  const tos = wakeTargets(g).filter(x => !only || only.includes(x.id));
  if (!tos.length || !RELAY_ENDPOINT) return 0;
  const t = await wakeTag(g.key);
  let ok = 0;
  await Promise.all(tos.map(async x => {
    try {
      /* keepalive: it still goes out when GirGir is closed right after End. */
      const r = await fetch(RELAY_ENDPOINT.replace(/\/+$/, '') + '/ring', {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ to: x.to, k, t, id }, b ? { b } : {}))
      });
      if (r.ok) ok++;
      else {
        glog('wake', k + ' refused ' + r.status);
        if (r.status === 410) {
          /* That phone no longer has GirGir (or its data was cleared). */
          const list = groupsLoad(), cur = houseLoad();
          const f = list.find(y => y.key === g.key);
          if (cur && cur.key === g.key && cur.wakes) { delete cur.wakes[x.id]; houseSave(cur); }
          else if (f && f.wakes) { delete f.wakes[x.id]; groupsKeep(list); }
        }
      }
    } catch (e) { glog('wake', k + ' failed'); }
  }));
  glog('wake', k + ' ' + ok + '/' + tos.length);
  return ok;
}
function friendByKey(key) { return friendsLoad().find(g => g.key === key) || null; }
function ringByKey(key) { return groupsLoad().find(g => g.key === key) || null; }
function ringName(g) { return g.kind === 'friend' ? friendName(g) : (g.name || 'your group'); }
let answerFree = false, callFree = false, answerPrev = null;
/* A rung call is hands-free on both phones, and the saved way of talking
   comes back after it. */
function callGoFree() {
  callFree = false;
  if (prefGet('girgir-call-ear', '0') === '1') callRoute('earpiece');
  if (mode !== 'open') { answerPrev = mode; setMode('open'); }
}
function answerCall(key, id) {
  answerFree = callFree = true;
  answeredRing = id || '';
  if (id) { ringSeen(id, true); lineSend(key, 'answer', id); }
  groupUse(key);
  callDir = 'in';
  phoneRung = key;
  phoneSet('talk', key);
  if (channelUp && house && houseLoad().key === key) { answerFree = false; callGoFree(); if (window.girgirCalls) window.girgirCalls.active(); }
}
document.addEventListener('girgir:channel', ev => {
  const up = !!(ev.detail && ev.detail.up);
  /* A rung call in Android's calling system (Bluetooth and car buttons):
     on once the page links up after answering; over when the call ends,
     but not when an old call ends to make way for the answered one. */
  if (window.girgirCalls) {
    if (up && answerFree) window.girgirCalls.active();
    else if (!up && !answerFree && !ringIn) window.girgirCalls.end('');
  }
  if (up) {
    answerFree = false;
    if (callFree) callGoFree();
  } else {
    phoneRung = '';
    callRoute('');
    if (answerPrev) {
      mode = answerPrev;
      answerPrev = null;
      save();
    }
  }
});
async function friendByWakeTag(tag) {
  for (const g of groupsLoad()) if (await wakeTag(g.key) === tag) return g;
  return null;
}
function friendLinked(key) {
  const h = houseLoad();
  return !!(h && h.key === key && house && joinedExtras().length);
}
/* Tell their phone to stop ringing. Never ahead of the ring itself (they went
   out side by side, and the phone that got "stop" first then rang for 30 s:
   owner, 29 December), and again if it did not get through. */
async function ringStopSend(r) {
  const g = ringByKey(r.key), all = wakeTargets(g).length;
  try { await Promise.race([r.ringing, new Promise(ok => setTimeout(ok, 4000))]); } catch (e) {}
  for (const wait of [0, 1500, 4000]) {
    if (wait) await new Promise(ok => setTimeout(ok, wait));
    if (await wakeSend(g, 'cancel', r.id) >= all) return;
  }
}
function ringOutEnd(why) {
  const r = ringOut;
  if (!r) return;
  ringOut = null;
  clearTimeout(r.timer);
  clearInterval(r.poll);
  phoneTone(false);
  /* Bluetooth and the car follow (CallLink). */
  if (window.girgirCalls) {
    if (why === 'answered') window.girgirCalls.active();
    else window.girgirCalls.end(why === 'declined' ? 'declined' : why === 'no answer' ? 'missed' : 'cancelled');
  }
  glog('call', 'out ' + why + (r.heard ? ' (rang)' : r.sent ? ' (sent)' : ' (not reached)'));
  /* Call history: a ring that did not become a call. */
  if (why !== 'answered' && why !== 'replaced' && !friendLinked(r.key)) {
    callDir = null;
    callRing(ringByKey(r.key) || { key: r.key, kind: 'friend', name: r.name }, 'out', why === 'declined' ? 'busy' : why === 'no answer' ? 'noanswer' : 'cancelled', r.id);
  }
  if (why !== 'answered' && why !== 'declined' && ringByKey(r.key)) {
    ringStopSend(r);
    lineSend(r.key, 'gone', r.id);
  }
}
/* Ringing someone while a call is up (owner, 3 December). A phone holds one
   link at a time, so "hold" is not a real hold: it drops this link and keeps
   where to go back to, one tap away in Share → FRIENDS. */
async function callSwitch(key) {
  const g = ringByKey(key);
  if (!g) return;
  const name = ringName(g);
  if (friendLinked(key)) { show('live'); return; }
  const cur = houseLoad();
  if (!(channelUp || house || pc)) { callFriend(key); return; }
  /* Only a saved group or friend can be linked again; a one-off invite cannot. */
  const curName = cur ? ringName(cur) : '';
  const canHold = !!(cur && cur.key && cur.key !== key && ringByKey(cur.key));
  const btns = [];
  if (canHold) btns.push({ label: '\u{23F8}\u{FE0F} Hold ' + curName, value: 'hold', primary: true });
  btns.push({ label: '\u{1F4DE} End and call', value: 'drop', primary: !canHold });
  btns.push({ label: 'Stay here', value: 'no' });
  const v = await timedCard('Call ' + name + '?',
    canHold
      ? 'You are in ' + curName + '. One call at a time: holding drops that link and brings it back on one tap.'
      : 'This call ends when ' + name + ' is rung.',
    btns, 12000, 'no', true);
  if (v !== 'hold' && v !== 'drop') return;
  asideOff();
  heldCall = v === 'hold' ? { key: cur.key, name: curName } : null;
  glog('call', (v === 'hold' ? 'held ' + curName + ', ' : '') + 'calling ' + name);
  callFriend(key);
}
async function callFriend(key) {
  const g = ringByKey(key);
  if (!g) return;
  const name = ringName(g);
  if (friendLinked(key)) { show('live'); phoneMin(false); return; }
  /* From the main page, in a call: this same one, or ask before leaving it. */
  if (callAside && callOn()) {
    if ((ringOut && ringOut.key === key) || (house && (houseLoad() || {}).key === key)) asideBack(); else callSwitch(key);
    return;
  }
  /* They are ringing this phone right now: that is the answer. */
  if (ringIn && ringIn.key === key) { ringInDone('yes'); return; }
  if (navigator.onLine === false && !window.girgirLan) {
    pop('No internet', 'Connect to call ' + name + '.', 'info');
    return;
  }
  audio();
  if (ringOut) ringOutEnd('replaced');
  callsSeenFor(key);
  const id = Math.random().toString(36).slice(2, 12);
  callFree = true;
  groupUse(key);
  callDir = 'out';
  phoneRung = key;
  if (channelUp && house) callGoFree();
  ringMine.add(id);
  const r = ringOut = { key, id, name, at: Date.now(), heard: false, picked: false, sent: 0 };
  phoneSet('out', key);
  phoneTone(true);
  lineSend(key, 'ring', id);
  r.poll = setInterval(() => { if (ringOut === r) { if (friendLinked(key)) ringOutEnd('answered'); phonePaint(); } }, 500);
  const late = more => {
    if (ringOut !== r) return;
    /* Picked up, or already in the room: linking takes a moment. */
    if (more && (r.picked || (house && Object.keys(house.seen).length))) { r.timer = setTimeout(late, RING_LATE_MS); return; }
    noAnswer(r);
  };
  r.timer = setTimeout(() => late(true), RING_OUT_MS);
  const tag = await wakeTag(g.key);
  if (ringOut !== r) return; /* ended before it rang */
  if (window.girgirCalls) window.girgirCalls.outgoing(tag, id, name);
  r.ringing = wakeSend(ringByKey(key) || g, 'ring', id);
  const sent = await r.ringing;
  r.sent = sent;
  if (ringOut === r) phonePaint();
}
function noAnswer(r) {
  ringOutEnd('no answer');
  if (friendLinked(r.key)) return;
  phoneSet('end', r.key, r.heard || r.sent ? 'No answer' : 'Couldn\u2019t ring their phone',
    r.heard || r.sent ? '' : 'They will see your call when they open GirGir.');
  hangUp();
}
/* A ping in a call to someone whose iPhone sleeps in another app: their page
   cannot hear it, a notification can (a tap brings them back to the call). */
function pingAsleep() {
  const h = house && houseLoad(), far = h ? Object.keys(house.gone || {}).filter(id => house.gone[id] === 2) : [];
  if (far.length) wakeSend(h, 'ping', Math.random().toString(36).slice(2, 12), null, far);
}
async function pingFriend(key) {
  const g = ringByKey(key);
  if (!g) return;
  const name = ringName(g);
  const id = Math.random().toString(36).slice(2, 12);
  const on = lineOn(key);
  if (Date.now() - lastPingAt < 900) return;
  lastPingAt = Date.now();
  if (!wakeTargets(g).length && !on) { toast(name + ' isn\u2019t on GirGir right now', 3000); return; }
  if (on) lineSend(key, 'ping', id);
  const n = await wakeSend(g, 'ping', id);
  toast(n || on ? '\u{1F514} Pinged ' + name : 'Could not reach ' + name, 2200);
  if (n || on) buzz(12);
}
function missedTell(g, name) { hapTell(name, 'Missed call', { em: '\u{1F4DE}', c: '#ff6b62', go: 'Call back', must: 1, run: () => callSwitch(g.key) }); }
/* A ring this phone never picked up: once in the history. */
function ringMissed(g, id, at) {
  if (ringSeen(id, true)) return;
  if (Date.now() - (Number(at) || 0) > 3 * 86400000) return;
  callRing(g, 'in', 'missed', id, at);
  missedTell(g, ringName(g));
}
function ringInDone(v) {
  const me = ringIn;
  if (!me) return;
  ringIn = null;
  clearTimeout(me.timer);
  me.stop();
  const g = ringByKey(me.key), by = me.byKey ? ' (button)' : '';
  if (v === 'yes' && g) { glog('call', 'in answered' + by); answerCall(me.key, me.id); return; }
  /* Back to the call that was up, if any. */
  if (channelUp) phoneSet('talk', me.back || ''); else phoneClose();
  if (v === 'no') {
    glog('call', 'in declined' + by);
    if (window.girgirCalls) window.girgirCalls.end('declined');
    if (g && g.kind === 'friend') { wakeSend(g, 'cancel', me.id); lineSend(me.key, 'no', me.id); }
    if (g) callRing(g, 'in', 'declined', me.id);
    return;
  }
  if (window.girgirCalls) window.girgirCalls.end('missed');
  if (g && !friendLinked(me.key)) { callRing(g, 'in', 'missed', me.id, me.at); missedTell(g, me.name); }
}
/* A ring, cancel or ping for this phone, from Firebase (girgir:push, native.js)
   or the line. opened: Android's notification or ring screen was answered. */
/* The caller gave up just as this phone answered: say so and close, not an
   empty call to wait in. */
const ringGone = new Set();   // rings the caller has taken back
const ringMine = new Set();   // rings this phone made
var answeredRing = '';        // the ring this phone answered last
function ringHungUp(g) {
  glog('call', 'they had hung up');
  if (window.girgirCalls) window.girgirCalls.end('missed');
  phoneSet('end', g.key, ringName(g) + ' hung up');
  if (channelUp || house) hangUp();
}
async function takeWake(g, m) {
  const name = ringName(g), id = String(m.id || '');
  /* A home-screen shortcut (hold GirGir's icon): call them. */
  if (m.k === 'dial') { glog('call', 'shortcut'); callFriend(g.key); return; }
  const at = Number(m.at) || Date.now(), age = Date.now() - at;
  if (m.k === 'cancel') {
    /* A wake-up does not say who sent it: a call this phone did not make was theirs. */
    if (!m.by && id && !ringMine.has(id)) m.by = 'caller';
    if (m.by === 'caller') ringGone.add(id);
    if (ringIn && ringIn.id === id) { ringInDone('gone'); return; }
    if (m.by === 'caller' && id && answeredRing === id && phoneRung === g.key && !friendLinked(g.key)) { ringHungUp(g); return; }
    /* They declined this phone's call. */
    if (ringOut && ringOut.id === id && ringOut.key === g.key && g.kind === 'friend' && m.by !== 'caller') {
      ringOutEnd('declined');
      if (!friendLinked(g.key)) { phoneSet('end', g.key, name + ' can\u2019t talk now'); hangUp(); }
      return;
    }
    if (m.by === 'caller' && !friendLinked(g.key)) ringMissed(g, id, at);
    return;
  }
  if (m.k === 'ping') {
    /* One friend can ping a closed or idle GirGir a few times, not all day. */
    if ((id && ringSeen(id, true)) || !gdTake('wp#' + g.key, [0.05, 4])) return;
    playPing(1);
    if (!m.opened) hapTell(name, 'pinged you', { em: '\u{1F514}', c: '#4fd6c0', go: 'Call', must: 1, run: () => callSwitch(g.key) });
    return;
  }
  if (m.k !== 'ring') return;
  if (m.opened && age <= RING_MS + RING_LATE_MS) {
    glog('call', 'in answered (ring screen)');
    if (ringIn) { const o = ringIn; ringIn = null; clearTimeout(o.timer); o.stop(); }
    if (friendLinked(g.key)) return;
    if (ringGone.has(id)) ringHungUp(g);
    else answerCall(g.key, id);
    return;
  }
  if (age > RING_MS) { ringMissed(g, id, at); return; }
  if (ringGone.has(id)) { ringMissed(g, id, at); return; }
  if (ringSeen(id, true) || friendLinked(g.key)) return;
  /* Both rang each other at once: that is a call. */
  if (ringOut && ringOut.key === g.key) { lineSend(g.key, 'answer', id); return; }
  if (ringIn || !gdTake('wr#' + g.key, [0.03, 5])) { callRing(g, 'in', 'missed', id, at); return; }
  const cur = channelUp && houseLoad();
  const me = ringIn = { key: g.key, id, name, at, back: phone && phone.st === 'talk' ? phone.key : cur && house ? cur.key : '',
    /* The chosen ringtone, repeating; just once if a call is already up. */
    stop: ringStart(ringTone, channelUp ? { once: true, gain: 0.6 } : null) };
  me.timer = setTimeout(() => { if (ringIn === me) ringInDone('gone'); }, Math.max(3000, RING_MS - age));
  lineSend(g.key, 'ringing', id);
  phoneSet('in', g.key);
  /* A headset, the car or a watch can answer it too. */
  if (window.girgirCalls) window.girgirCalls.incoming(await wakeTag(g.key), id, name);
}
window.addEventListener('girgir:push', async ev => {
  if (ev.detail && ev.detail.t === 'test') { toast('It rings \u2713', 2500); return; }
  const m = ev.detail || {};
  const g = await friendByWakeTag(String(m.t || ''));
  if (g) takeWake(g, m);
});
/* Answer or Decline from a Bluetooth headset, the car or a watch while it
   rings on screen (native.js, girgir:callkey). */
window.addEventListener('girgir:callkey', ev => {
  const d = ev.detail || {};
  if (!ringIn || (d.id && d.id !== ringIn.id)) return;
  ringIn.byKey = true;
  ringInDone(d.k === 'answer' ? 'yes' : 'no');
});
/* End while still ringing out counts as Cancel. */
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && !ev.detail.up && ringOut) ringOutEnd('ended');
});

/* ---------- The phone screens: calling, incoming, in a call, ended ----------
   One full screen (#phone) over the call screen, in the person's colour, with
   the keys any phone has. Everything else (Morse, music, games, effects, the
   talk bar) is the call screen underneath, one key away (Pulse) and back again
   (a tap on the bar's phone key, Android's Back). Group and invite calls use
   it too. Cards, the text thread and Share open above it. */
var phone = null;   // {st: out|in|talk|end, key, min, since, line, note, t}
var phoneToneT = 0, phoneTickT = 0;
const PH_IC = {
  mute: '<path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/><path class="slash" d="M4 4l16 16"/>',
  spk: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  text: '<path d="M4 5.5h16v10.5H11l-4.5 3.5V16H4z"/>',
  ptt: '<rect x="7" y="7" width="10" height="14" rx="2.5"/><path d="M9.5 7V3M10 11h4M10 14h4"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><circle cx="16.8" cy="16.8" r="3.3"/>',
  call: '<path class="solid" d="M6.6 3.5h3l1.6 4.4-2.1 1.4a10.5 10.5 0 0 0 5.6 5.6l1.4-2.1 4.4 1.6v3a2 2 0 0 1-2.2 2A15.6 15.6 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>',
  end: '<path class="solid" d="M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.6v-2.6a12 12 0 0 0-6.4 0v2.6l-3.6 1.6z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', siren: SIREN, bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>'
};
function phIcon(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + PH_IC[k] + '</svg>'; }
function personColor(key, g) { return (g && g.color) || RING_COLORS[[...(key || 'x')].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length]; }
function personInitial(name) { return (graphemes(String(name).trim())[0] || '?').toUpperCase(); }
function phoneEl() {
  let w = $('phone');
  if (w) return w;
  w = document.createElement('div');
  w.className = 'phone';
  w.id = 'phone';
  w.hidden = true;
  w.setAttribute('role', 'dialog');
  const key = (id, ic, label) => '<button class="ph-key" id="' + id + '"><i>' + phIcon(ic) + '</i><span>' + label + '</span></button>';
  w.innerHTML = '<div class="ph-mid"><div class="ph-faces" aria-hidden="true"></div><h2 class="ph-name"></h2>' +
    '<p class="ph-state" role="status"></p><p class="ph-note"></p></div>' +
    '<div class="ph-keys">' + key('phMute', 'mute', 'Mute') + key('phSpk', 'spk', 'Speaker') + key('phPulse', 'more', 'Pulse') + '</div>' +
    '<div class="ph-main">' + key('phNo', 'end', 'Decline') + key('phYes', 'call', 'Accept') +
    key('phClose', 'x', 'Close') + key('phLeave', 'text', 'Leave message') + key('phAgain', 'call', 'Call again') +
    key('phPing', 'siren', 'Ping') + key('phEnd', 'end', 'End') + key('phPtt', 'ptt', 'Hold to talk') + '</div>';
  document.body.append(w);
  /* The one way to Pulse and the other screens (owner, 28 December): the hand of
     cards that waits behind it, Pulse in front. */
  $('phPulse').firstChild.innerHTML = ['games', 'pulse', 'music'].map(id => '<b style="--c:' + CMODES.find(m => m.id === id).c + '">' + barSvg(id) + '</b>').join('');
  const on = (id, fn) => { $(id).onclick = () => { buzz(10); fn(); }; };
  on('phEnd', () => { if (ringOut) ringOutEnd('cancelled'); hangUp(); if (phone && phone.st === 'out') phoneClose(); });
  on('phNo', () => ringInDone('no'));
  on('phYes', () => { audio(); ringInDone('yes'); });
  on('phClose', phoneClose);
  on('phAgain', () => { const k = phone && phone.key; phoneClose(); if (k) callFriend(k); });
  on('phLeave', () => { const k = phone && phone.key; phoneClose(); if (k) dmOpen(k); });
  on('phMute', () => { if (mode === 'open') talkRelease('pointerup'); phonePaint(); });
  on('phSpk', () => {
    const chips = [...document.querySelectorAll('#outChips .chip')];
    const ip = !chips.length && !speakerOff && iphoneOuts();
    if (ip) {
      if (ip.simple) outputUse((ip.atEar ? ip.loud : ip.ear).value);
      else $('btnSound').click();
      return;
    }
    if (!chips.length) { $('btnSpkOff').click(); phonePaint(); return; }
    /* A headset or Bluetooth is there too: let them choose. */
    if (chips.length > 3) { $('btnSound').click(); return; }
    callRoute(routeLoud() ? 'earpiece' : 'speaker');
    setTimeout(phonePaint, 250);
  });
  $('phPulse').setAttribute('aria-label', 'Pulse: messages, games, music and the rest');
  on('phPulse', () => { phoneMin(true); if (!pulseOn()) setCleanMode('pulse', 'phone'); });
  pingBind($('phPing'), level => {
    if (!phone) return false;
    audio();
    if (anyLinkOpen()) return sendPing(level);
    if (level || !phone.key) return false;
    pingFriend(phone.key);
    return true;
  });
  talkBind($('phPtt'), phonePaint);
  return w;
}
function phoneSet(st, key, line, note) {
  const old = phone;
  phoneEl();
  if (old) clearTimeout(old.t);
  phone = { st, key: key || '', line: line || '', note: note || '', min: false, pn: (old && old.key === (key || '') && old.pn) || '', since: st === 'talk' && old && old.st === 'talk' && old.key === (key || '') ? old.since : 0, was: false, sig: '' };
  if (st === 'end') { const me = phone; me.t = setTimeout(() => { if (phone === me) phoneClose(); }, 15000); }
  napClr(phoneTickT);
  phoneTickT = napInt(phonePaint, 400, 1000);
  phonePaint();
  agreePaint();
}
function phoneClose() {
  if (phone) clearTimeout(phone.t);
  phone = null;
  napClr(phoneTickT);
  phoneTone(false);
  if ($('phone')) $('phone').hidden = true;
  pulseWake();
  paintEnd();
  agreePaint();
}
function phoneMin(on) {
  if (!phone || (phone.st !== 'talk' && phone.st !== 'out')) return false;
  if (!on && pulseSeen()) pulseLeft();
  phone.min = !!on;
  phonePaint();
  pulseWake();
  return true;
}
function phoneClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0');
  return (h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60);
}
/* Their ping: the face it came from shakes. */
function phoneNudge(id) {
  const w = $('phone');
  if (!w || w.hidden || !phone) return;
  const all = [...w.querySelectorAll('.ph-face')];
  const f = all[Math.max(0, joinedExtras().findIndex(x => 'x' + x.id === id))];
  if (!f) return;
  f.classList.remove('pinged');
  void f.offsetWidth;
  f.classList.add('pinged');
}
function phonePaint() {
  if (!phone) return;
  const w = phoneEl(), p = phone, g = p.key ? ringByKey(p.key) : null, fr = !g || g.kind === 'friend';
  /* A link that just broke says so at once, not when it is given up. */
  const linked = !!((primaryUp() && pc.connectionState === 'connected') || joinedExtras().some(x => x.pc.connectionState === 'connected'));
  /* An invite call has no saved name: keep the one heard, the end screen needs it. */
  if (peerName) p.pn = peerName;
  const name = g ? ringName(g) : (peerName || p.pn || 'Your call');
  if (p.st === 'talk' && linked && !p.since) p.since = Date.now();
  if (p.st === 'talk' && linked) p.was = true;
  /* Faces: the person, or everyone linked in a group. */
  const xs = joinedExtras();
  const who = fr || !xs.length ? [{ n: name, i: (g && g.icon) || '', c: personColor(p.key || name, g), talk: linked && !!(remoteLive || remoteTalkers().any), m: g && fr && !g.icon ? houseOthers(g)[0] : '' }]
    : xs.slice(0, 6).map(x => ({ n: x.name || 'Friend', i: '', c: personColor(x.member || x.name || 'x'), talk: !!x.live, m: x.member || '' }));
  who.forEach(x => { const c = (circlePeople() || []).find(e => !e.me && (x.m ? e.member === x.m : who.length === 1)), q = c && profiles[c.id]; x.v = avOfMember(x.m); x.it = q ? thSeen(q.it, !!x.v && x.v.k === 'face') : ''; if (x.v && x.v.k === 'photo') x.p = avPic(x.v.h).length; });
  const faces = w.querySelector('.ph-faces'), sig = JSON.stringify(who.map(x => [x.n, x.i, x.c, x.m, x.v, x.p, x.it, nameFontsKept()[x.m]]));
  if (p.sig !== sig && !avHeld) {
    p.sig = sig;
    faces.innerHTML = '';
    faces.dataset.n = String(who.length);
    who.forEach(x => {
      const f = document.createElement('span');
      f.className = 'ph-face';
      f.style.setProperty('--c', x.c);
      const b = document.createElement('b');
      if (x.v) avMember(b, x.m, x.v, x.n, true); else b.textContent = x.i || personInitial(x.n);
      thPut(b, x.it, x.v && x.v.c >= 0 ? AV_COLORS[x.v.c] : x.c);
      f.append(b);
      /* A tap opens their card: mute, vote, friend. */
      const them = () => (circlePeople() || []).find(e => !e.me && (x.m ? e.member === x.m : who.length === 1));
      f.onclick = () => { const c = them(); if (c && Date.now() - Number(f.dataset.heldAt || 0) > 700) personShow(c.id); };
      avBind(f, { name: x.n, get id() { const c = them(); return c ? c.id : ''; } });
      if (who.length > 1) { const s = document.createElement('small'); s.textContent = x.n; f.append(s); }
      faces.append(f);
    });
  }
  [...faces.children].forEach((f, i) => { const on = !!(who[i] && who[i].talk); f.classList.toggle('speaking', on); f.classList.toggle('talking', on); });
  w.style.setProperty('--pc', personColor(p.key || name, g));
  w.dataset.st = p.st;
  w.setAttribute('aria-label', name);
  w.querySelector('.ph-name').textContent = name;
  let line = p.line, note = p.note;
  if (p.st === 'in') { line = fr ? 'is calling you' : 'Group call'; note = channelUp ? 'Accepting ends the call you are in' : ''; }
  if (p.st === 'out') {
    const r = ringOut;
    line = !r ? 'Connecting\u2026' : r.picked ? 'Connecting\u2026' : r.heard ? 'Ringing\u2026' : 'Calling\u2026';
    if (r && !r.heard && !r.sent && Date.now() - r.at > 5000) note = fr ? 'Their GirGir is closed. They will see your call when they open it.' : 'Nobody has GirGir open yet.';
  }
  if (p.st === 'talk') {
    line = linked ? phoneClock(Date.now() - p.since) : p.was ? 'Reconnecting\u2026' : phoneRung ? 'Connecting\u2026' : fr && g ? 'Waiting for ' + name : 'Waiting for someone to join';
    if (linked && fr && g && profiles && Object.values(profiles).some(x => x && x.mu)) note = name + ' is muted';
    const gone = fr && g ? house && house.gone && Object.values(house.gone).find(v => v) : fr && peerAway ? (peerSleeps ? 2 : 1) : 0;
    /* An iPhone hears nothing from another app; other phones carry on. */
    if (gone === 2) { note = name + ' is in another app'; if (!linked && p.was) line = 'On hold'; }
    else if (linked && sigNote()) note = sigNote();
    else if (!fr && xs.length > 6) note = '+' + (xs.length - 6) + ' more';
  }
  const set = (q, v) => { const e = w.querySelector(q); if (e.textContent !== v) e.textContent = v; };
  /* The clock is not read out every second. */
  w.querySelector('.ph-state').setAttribute('aria-live', p.st === 'talk' && linked ? 'off' : 'polite');
  set('.ph-state', line);
  set('.ph-note', note);
  const st = p.st, free = mode === 'open';
  const vis = { phNo: st === 'in', phYes: st === 'in', phClose: st === 'end', phLeave: st === 'end' && !!g && fr, phAgain: st === 'end' && !!g, phEnd: st === 'talk' || st === 'out', phPing: st === 'talk' && !!(linked || g), phPtt: st === 'talk' };
  Object.keys(vis).forEach(id => { $(id).hidden = !vis[id]; });
  w.querySelector('.ph-keys').hidden = st === 'in' || st === 'end';
  $('phPing').setAttribute('aria-label', 'Ping ' + (fr ? name : 'everyone') + '. Hold for urgent, keep holding for SOS');
  const muted = free && openMuted;
  const press = (id, on, label) => { const b = $(id); b.setAttribute('aria-pressed', String(on)); if (label && b.lastChild.textContent !== label) b.lastChild.textContent = label; };
  press('phMute', muted, muted ? 'Unmute' : 'Mute');
  $('phMute').disabled = !free;
  const chips = [...document.querySelectorAll('#outChips .chip')];
  /* An iPhone that cannot choose has no Speaker key (it used to switch the sound off). */
  const ip = !chips.length && !speakerOff && iphoneOuts();
  $('phSpk').hidden = !!ip && ip.none;
  press('phSpk', chips.length ? routeLoud() : ip ? !ip.atEar : !speakerOff, chips.length > 3 || (ip && !ip.simple) ? 'Sound' : 'Speaker');
  /* The same key as the bar's: held, it talks; tapped, the microphone stays on. */
  press('phPtt', live, muted ? 'Tap to unmute' : free ? 'Tap to stop' : live ? 'Talking' : replyTo ? 'Hold to reply' : 'Hold to talk');
  w.hidden = p.min || (callAside && (p.st === 'talk' || p.st === 'out'));
  hapPaint();
  /* The way back from the tools is the call bar's first key. */
  p.on = linked;
  paintEnd();
}
/* The caller hears it ring: a soft double tone every four seconds. */
function phoneTone(on) {
  clearInterval(phoneToneT);
  phoneToneT = 0;
  if (!on) return;
  const beep = () => {
    const ctx = audio();
    if (!ctx || !ringOut || ringOut.picked) return;
    const t = ctx.currentTime + 0.05, g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.05);
    g.gain.setValueAtTime(0.05, t + 1);
    g.gain.linearRampToValueAtTime(0, t + 1.1);
    g.connect(ctx.destination);
    [425, 480].forEach(f => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 1.15); });
  };
  beep();
  phoneToneT = setInterval(beep, 4000);
}
document.addEventListener('girgir:channel', ev => {
  const up = !!(ev.detail && ev.detail.up);
  if (up) {
    /* A group, or a quiet link-up. A one-off invite comes in once linked. */
    if (house && !phone && !fullCallPref()) phoneSet('talk', (houseLoad() || {}).key);
    return;
  }
  if (!phone || phone.st === 'in' || phone.st === 'end') return;
  if (phone.st === 'talk' && phone.since) {
    const s = 'Call ended \u00b7 ' + phoneClock(Date.now() - phone.since);
    phoneSet('end', phone.key, s);
    const me = phone;
    clearTimeout(me.t);
    me.t = setTimeout(() => { if (phone === me) phoneClose(); }, 2500);
  } else phoneClose();
});
document.addEventListener('girgir:linked', ev => {
  if (!(ev.detail && ev.detail.on)) return;
  if (ringOut && friendLinked(ringOut.key)) ringOutEnd('answered');
  if (phone && phone.st === 'out') { const m = phone.min; phoneSet('talk', phone.key); phone.min = m; }
  else if (!phone && !house && !fullCallPref()) phoneSet('talk', '');
  phonePaint();
});
document.addEventListener('girgir:hearing', () => phonePaint());

