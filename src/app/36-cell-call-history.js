//#cell
/* ---------- Call history (owner's list, item 4) ---------- */
/* Every call on this phone, newest first: rung calls in and out (answered,
   missed, declined, no answer, cancelled) and every link-up where someone
   was there (a friend, a group, an invite), with how long it lasted. Kept
   on this phone only (girgir5g-calls, 100 calls, 90 days). Missed calls
   are red on the Calls key and on the friend's circle until seen. A ring
   that came while GirGir was closed is noted by the app (Ringer) and taken
   in here when GirGir opens (girgirPush.calls). */
var CALLS_KEY = OWN_PREFIX + 'calls';
var CALLS_MAX = 100, CALLS_DAYS = 90;
var callDir = null;   // how the next link-up came: 'in' (answered) or 'out' (rang them)
var callTalk = null;  // the call going on: {at, dir, key, kind, name, on, last, with}
var callsFilter = 'all';
function callsLoad() {
  try {
    const l = JSON.parse(localStorage.getItem(CALLS_KEY) || '[]');
    const old = Date.now() - CALLS_DAYS * 86400000;
    return Array.isArray(l) ? l.filter(e => e && typeof e.at === 'number' && e.at > old) : [];
  } catch (e) { return []; }
}
function callsKeep(list) {
  try { localStorage.setItem(CALLS_KEY, JSON.stringify(list.slice(0, CALLS_MAX))); } catch (e) {}
  callsBadge();
  renderFriends();
  if ($('callsSheet') && !$('callsSheet').hidden) callsPaint();
}
function callAdd(e) {
  const list = callsLoad();
  /* The same ring told twice (the app and the page): once. */
  if (e.rid && list.some(x => x.rid === e.rid && x.res === e.res)) return;
  e.at = e.at || Date.now();
  list.push(e);
  list.sort((a, b) => b.at - a.at);
  callsKeep(list);
  glog('calls', e.dir + ' ' + e.res + (e.dur ? ' ' + e.dur + ' s' : ''));
}
function callWho(g) {
  return g ? { key: g.key, kind: g.kind === 'friend' ? 'friend' : 'group', name: ringName(g) } : { key: '', kind: 'invite', name: '' };
}
/* A ring that did not become a call. */
function callRing(g, dir, res, rid, at) {
  callAdd(Object.assign(callWho(g), { dir, res, rid: rid ? String(rid).slice(0, 24) : undefined, at: Number(at) || Date.now(), seen: res !== 'missed' }));
}
/* The call itself: from the first person linked to hang-up. */
function callTalkSeen() {
  if (!callTalk) return;
  for (const x of joinedExtras()) {
    const n = cleanName(x.name || '');
    if (n && callTalk.with.length < 6 && !callTalk.with.includes(n)) callTalk.with.push(n);
  }
  if (peerName && !callTalk.with.includes(peerName) && callTalk.with.length < 6) callTalk.with.push(peerName);
}
document.addEventListener('girgir:linked', ev => {
  const on = !!(ev.detail && ev.detail.on);
  if (on && !callTalk) {
    const h = house && houseLoad();
    callTalk = Object.assign(callWho(h), { at: Date.now(), dir: callDir || 'link', on: true, last: Date.now(), with: [] });
    if (!h && pair && pair.secret) callTalk.code = PAIR_TAG + pair.secret;
    callDir = null;
    if (callTalk.key) callsSeenFor(callTalk.key);
  }
  if (!callTalk) return;
  callTalk.on = on;
  callTalk.last = Date.now();
  callTalkSeen();
});
function callTalkEnd() {
  const c = callTalk;
  callTalk = null;
  callDir = null;
  if (!c) return;
  callTalkSeen();
  const end = c.on ? Date.now() : c.last;
  const g = c.key && ringByKey(c.key);
  const name = g ? ringName(g) : (peerName || c.with[0] || '');
  const e = { at: c.at, dir: c.dir, res: 'talked', key: c.key, kind: c.kind, name, dur: Math.max(1, Math.round((end - c.at) / 1000)), seen: true };
  if (c.kind === 'group' && c.with.length) e.with = c.with.slice(0, 6);
  if (c.code) e.code = c.code;
  callAdd(e);
}
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && !ev.detail.up) callTalkEnd();
});
/* Rings that came while GirGir was closed (missed, or declined on the ring
   screen), noted by the app. */
async function callsFromApp() {
  if (!window.girgirPush || !window.girgirPush.calls) return;
  let list = [];
  try { list = await window.girgirPush.calls(); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  for (const x of list) {
    if (!x || (x.k !== 'missed' && x.k !== 'declined')) continue;
    const g = await friendByWakeTag(String(x.t || ''));
    if (!g) continue;
    callRing(g, 'in', x.k, x.id, x.at);
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(callsFromApp, 600); });
setTimeout(callsFromApp, 1500);
function callsMissed(key) {
  return callsLoad().filter(e => e.res === 'missed' && !e.seen && (!key || e.key === key)).length;
}
function callsSeenFor(key) {
  const list = callsLoad();
  let n = 0;
  for (const e of list) if (e.res === 'missed' && !e.seen && (!key || e.key === key)) { e.seen = true; n++; }
  if (n) callsKeep(list);
  if (window.girgirPush && window.girgirPush.clear) (key ? [ringByKey(key)] : groupsLoad()).filter(Boolean).forEach(async g => window.girgirPush.clear(await wakeTag(g.key), false));
}
function callsBadge() {
  const b = $('btnCalls');
  if (!b) return;
  const n = callsMissed();
  let i = b.querySelector('.tool-badge');
  if (!n) { if (i) i.remove(); b.setAttribute('aria-label', 'Calls'); return; }
  if (!i) { i = document.createElement('i'); i.className = 'tool-badge'; b.append(i); }
  i.textContent = n > 9 ? '9+' : String(n);
  b.setAttribute('aria-label', 'Calls: ' + n + ' missed');
}
/* When, said the short way: 5 min ago, 14:05, Yesterday, Mon, 2 Dec. */
function callWhen(at) {
  const d = new Date(at), now = new Date();
  const m = Math.round((Date.now() - at) / 60000);
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (m < 1) return 'Just now';
  if (m < 60) return m + ' min ago';
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86400000);
  if (days === 0) return hm;
  if (days === 1) return 'Yesterday ' + hm;
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' }) + ' ' + hm;
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function callLen(s) {
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
}
var CALL_RES = {
  talked: { in: ['↙', 'Answered'], out: ['↗', 'Called'], link: ['\u{1F517}', 'Linked'] },
  missed: ['↙', 'Missed'],
  declined: ['↙', 'Declined'],
  noanswer: ['↗', 'No answer'],
  cancelled: ['↗', 'Cancelled'],
  busy: ['↗', 'Couldn’t talk']
};
function callLine(e) {
  const r = CALL_RES[e.res] || ['•', e.res];
  const [ic, word] = Array.isArray(r) ? r : (r[e.dir] || r.link);
  return { ic, word: word + (e.res === 'talked' && e.dur ? ' · ' + callLen(e.dur) : '') };
}
/* Calls in a row from the same person with the same result show once
   with a count (Bob (3)). */
function callsGrouped(list) {
  const out = [];
  for (const e of list) {
    const p = out[out.length - 1];
    if (p && e.res !== 'talked' && p.res === e.res && p.dir === e.dir && (p.key || p.name) === (e.key || e.name)) { p.n++; continue; }
    out.push(Object.assign({ n: 1 }, e));
  }
  return out;
}
function callsEl() {
  let w = $('callsSheet');
  if (w) return w;
  w = document.createElement('div');
  w.className = 'sheet calls-sheet';
  w.id = 'callsSheet';
  w.hidden = true;
  w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="Calls">' +
    '<div class="sheet-head"><h2>\u{1F4DE} Calls</h2><button class="icon-btn" id="btnCallsClose" aria-label="Close">&times;</button></div>' +
    '<div class="calls-chips" role="group" aria-label="Show"></div><div class="calls-list" id="callsList"></div><div class="calls-foot"></div></div>';
  document.body.append(w);
  $('btnCallsClose').onclick = callsClose;
  w.addEventListener('click', e => { if (e.target === w) callsClose(); });
  return w;
}
function callsOpen() {
  callsFilter = 'all';
  callsEl().hidden = false;
  callsPaint();
  /* Seen now: the red marks go. */
  setTimeout(() => callsSeenFor(''), 400);
  glog('calls', 'opened');
}
function callsClose() {
  const w = $('callsSheet');
  if (w) w.hidden = true;
}
/* One line of the call history: the Calls sheet and the main page's Recent. */
function callsRow(e) {
  const last = lastCallLoad();
  const g = e.key ? ringByKey(e.key) : null;
  const name = g ? ringName(g) : (e.name || (e.kind === 'invite' ? 'Someone' : 'A friend'));
  const row = document.createElement('div');
  row.className = 'cl-row' + (e.res === 'missed' ? ' missed' : '') + (e.res === 'missed' && !e.seen ? ' new' : '');
  const face = document.createElement('span');
  face.className = 'cl-face';
  if (g && g.kind !== 'friend') groupPaintIc(face, g);
  else {
    face.textContent = (g && g.icon) || String(name).trim().charAt(0).toUpperCase() || '?';
    face.style.setProperty('--c', (g && g.color) || RING_COLORS[[...(e.key || name)].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length]);
    avFriend(face, g);
  }
  const txt = document.createElement('span');
  txt.className = 'cl-txt';
  const b = document.createElement('b');
  b.textContent = name + (e.n > 1 ? ' (' + e.n + ')' : '');
  const { ic, word } = callLine(e);
  const sm = document.createElement('small');
  const i = document.createElement('i');
  i.className = 'cl-ic ' + e.res;
  i.textContent = ic;
  sm.append(i, document.createTextNode(' ' + word + ' · ' + callWhen(e.at)));
  txt.append(b, sm);
  if (e.with && e.with.length) {
    const w2 = document.createElement('small');
    w2.className = 'cl-with';
    w2.textContent = 'With ' + e.with.join(', ');
    txt.append(w2);
  }
  row.append(face, txt);
  /* Call back: a friend or a group still saved; an invite only while
     its link still works (Rejoin, a day). */
  if (g) {
    const go = document.createElement('button');
    go.className = 'cl-go';
    go.innerHTML = phIcon('call');
    go.setAttribute('aria-label', (g.kind === 'friend' ? 'Call ' : 'Ring everyone in ') + name);
    go.onclick = () => { callsClose(); callFriend(g.key); };
    row.append(go);
  } else if (e.code && last && last.code === e.code) {
    const go = document.createElement('button');
    go.className = 'cl-go cl-rejoin';
    go.textContent = 'Rejoin';
    go.onclick = () => { callsClose(); lastCallRejoin(); };
    row.append(go);
  }
  return row;
}
function callsPaint() {
  const w = callsEl();
  const all = callsLoad();
  const chips = w.querySelector('.calls-chips');
  chips.innerHTML = '';
  const missedAll = all.filter(e => e.res === 'missed').length;
  [['all', 'All'], ['missed', 'Missed' + (missedAll ? ' · ' + missedAll : '')]].forEach(([id, label]) => {
    const c = document.createElement('button');
    c.className = 'calls-chip' + (callsFilter === id ? ' on' : '');
    c.textContent = label;
    c.setAttribute('aria-pressed', callsFilter === id ? 'true' : 'false');
    c.onclick = () => { callsFilter = id; callsPaint(); };
    chips.append(c);
  });
  chips.hidden = !all.length;
  const box = $('callsList');
  box.innerHTML = '';
  const shown = callsGrouped(all.filter(e => callsFilter === 'all' || e.res === 'missed'));
  if (!shown.length) {
    const p = document.createElement('div');
    p.className = 'calls-empty';
    p.innerHTML = '<span class="big">' + (all.length ? '✅' : '\u{1F4DE}') + '</span><b></b><small></small>';
    p.querySelector('b').textContent = all.length ? 'No missed calls' : 'No calls yet';
    p.querySelector('small').textContent = all.length ? 'Everyone got through.' : 'Tap the phone key by a name to call.';
    box.append(p);
  }
  shown.forEach(e => box.append(callsRow(e)));
  const foot = w.querySelector('.calls-foot');
  foot.innerHTML = '';
  if (all.length) {
    const clr = document.createElement('button');
    clr.className = 'link calls-clear';
    clr.textContent = '\u{1F5D1} Clear the list';
    clr.onclick = () => {
      if (!clr.dataset.sure) { clr.dataset.sure = '1'; clr.textContent = 'Tap again to clear'; setTimeout(() => { if (clr.isConnected) { delete clr.dataset.sure; clr.textContent = '\u{1F5D1} Clear the list'; } }, 3000); return; }
      callsKeep([]);
      glog('calls', 'cleared');
    };
    foot.append(clr);
  }
}
if ($('btnCalls')) callsBadge();

