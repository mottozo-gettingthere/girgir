/* ----- The guard (owner, 28 December) -----
   "Save the phone when many users spam a lot of things at the same instant, like a traffic
   light for priorities, never hang or freeze; block abusers; a majority or the admin can
   kick; mute a person's voice, reactions..."
   1. Traffic light: every message from the others passes gdIn(). Voice (its own channel),
      call control and SOS go at once; the rest shares a few ms per frame, in order of
      importance (GD_CLASS), and what is late and only decoration is dropped.
   2. Limits: each person has a bucket per kind (GD_RATE). Too much for long = their fun
      stops for 30 s, then 2 min, then 10 min. Never their voice, never SOS.
   3. Mute a person, on this phone only (gdMutes), or for everyone by the admin.
   4. Take someone out: the admin's signed word, or the votes of most people on the channel. */
var GD_NOW = 0, GD_QUICK = 1, GD_LATER = 2, GD_BULK = 3;
var GD_CLASS = { prof: 2, loc: 2, loop: 2, snd: 2, sndwant: 2, sndkept: 2, padgift: 2, song: 2, avwant: 2, avpic: 2, mword: 2, mbreak: 2, mclear: 2, range: 2, fstart: 3, fchunk: 3, fend: 3,
  ping: 1, note: 1, noteoff: 1, nbend: 1, react: 1, reactto: 1, fx: 1, padhit: 1, txt: 1, trep: 1, tg: 1, frq: 1, fra: 1, frk: 1, grpgo: 1 };
/* [a second, at once]: far above what a person does with their hands. */
var GD_RATE = { ping: [0.7, 5], sos: [4, 30], sosre: [2, 10], note: [25, 50], noteoff: [60, 200], nbend: [30, 60], fx: [4, 10], padhit: [4, 10], react: [3, 8], reactto: [3, 8],
  txt: [1.5, 10], trep: [2, 8], fstart: [1, 40], loc: [0.5, 5], song: [0.3, 4], songstop: [1, 5], loop: [5, 12], sndkept: [1, 5], padgift: [0.5, 20], padgot: [3, 40], sndwant: [3, 20], snd: [60, 420],
  prof: [2, 8], name: [0.5, 4], mic: [8, 24], away: [1, 6], back: [1, 6], avwant: [2, 12], avpic: [0.5, 5], range: [0.2, 3], frq: [0.1, 3], grpgo: [0.05, 2],
  reoffer: [0.5, 6], 'ask-reoffer': [0.5, 6], kv: [0.1, 6], gslow: [0.1, 3], roster: [4, 20] };
var GD_OTHER = [20, 60];
/* Only the last one counts: too many of these wait for their turn, none is lost. */
var GD_LAST = new Set(['prof', 'name', 'mic', 'loop', 'roster']);
var GD_FUN = new Set(['note', 'nbend', 'fx', 'padhit', 'react', 'reactto', 'loop', 'song', 'ping', 'sndkept', 'padgift', 'loc', 'range', 'fstart', 'frq', 'grpgo']);
var GD_SOUNDS = new Set(['note', 'nbend', 'fx', 'padhit', 'react', 'reactto', 'loop', 'song', 'ping', 'sndkept', 'padgift']);
var GD_WORDS = new Set(['txt', 'trep', 'loc', 'fstart', 'fchunk', 'fend', 'mword', 'mbreak', 'mclear', 'frq', 'grpgo']);
/* Decoration that means nothing late, and how late is too late (ms). */
var GD_STALE = { note: 400, nbend: 250, react: 1500, reactto: 1500, fx: 900, padhit: 900 };
/* Everybody together: what one phone can draw and play. */
var GD_ALL = { sound: [60, 90], show: [14, 24] };
var GD_KEEP = new Set(['txt', 'trep', 'loc', 'fstart', 'fchunk', 'fend']);
var gdQ = [[], [], [], []], gdOn = 0, gdWinAt = 0, gdSpent = 0, gdWait = 0, gdHotAt = 0, gdIn1 = 0, gdDrawT = 0, avHeld = false;
var gdBuckets = new Map(), gdLate = new Map(), gdPeople = new Map(), gdDropped = 0, gdMutes = {}, gdToldAt = 0;

/* One bucket: true when there is room for one more. */
function gdTake(key, rate, ease) {
  const now = performance.now();
  let b = gdBuckets.get(key);
  if (!b) {
    if (gdBuckets.size > 1500) gdBuckets.clear();
    gdBuckets.set(key, b = { n: rate[1], at: now });
  }
  b.n = Math.min(rate[1], b.n + (now - b.at) / 1000 * rate[0] * (ease || 1));
  b.at = now;
  if (b.n < 1) return false;
  b.n--;
  return true;
}
function gdLinkId(link) { return link === 'p' ? 'p' : link.member ? 'm:' + link.member : 'x' + link.id; }
/* Red: the phone itself is late, measured, not guessed. It stays red 8 s, so nothing flickers. */
function gdHot() { return Date.now() - gdHotAt < 8000; }
function gdLight() { return gdHot() ? 2 : gdWait > 120 || loadLevel > 0 ? 1 : 0; }

/* Everything the others send comes in here. */
function gdIn(link, raw, run) {
  if (typeof raw !== 'string' || raw.length > 200000) return;
  let m;
  try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  napNote(m);
  const id = gdLinkId(link);
  if (link !== 'p' && link.out && m.t !== 'sos') return;
  /* In a group everyone is linked directly, so nobody speaks in another's name. */
  if (link !== 'p' && link.member && m.from && m.t !== 'sos') delete m.from;
  const who = m.from ? id + '|' + cleanList(m.from) : id;
  const rate = GD_RATE[m.t] || GD_OTHER;
  if (m.t !== 'fchunk' && m.t !== 'fend' && m.t !== 'hb' && m.t !== 'hbr' && m.t !== 'end' && m.t !== 'bye' && m.t !== 'removed') {
    /* Names can be made up on a passed-on message: the link as a whole has a limit too. */
    if (!gdTake(who + '#' + m.t, rate) || (m.from && !gdTake(id + '##' + m.t, [rate[0] * 4, rate[1] * 4]))) {
      if (GD_LAST.has(m.t)) { gdHold(link, who, m, run, rate); return; }
      gdDropped++;
      gdStrike(link, who, m);
      return;
    }
  }
  if (GD_LAST.has(m.t)) gdLate.delete(who + '#' + m.t);
  const p = gdPeople.get(who);
  if (p && p.until > Date.now() && GD_FUN.has(m.t) && !(m.t === 'ping' && m.level >= 2)) { gdDropped++; return; }
  gdGo(link, m, run);
}
/* The newest of its kind, a little later. */
function gdHold(link, who, m, run, rate) {
  const k = who + '#' + m.t, had = gdLate.has(k);
  gdLate.set(k, { link, m, run });
  if (had) return;
  const wake = () => {
    const l = gdLate.get(k);
    if (!l) return;
    if (!gdTake(k, rate)) { setTimeout(wake, 250); return; }
    gdLate.delete(k);
    gdGo(l.link, l.m, l.run);
  };
  setTimeout(wake, Math.min(1000, 1000 / rate[0]));
}
function gdGo(link, m, run) {
  if (gdMutedMsg(link, m)) {
    /* Quiet here, but the phones behind this one still get it. */
    if (RELAY_TYPES.has(m.t)) relay(link, m);
    return;
  }
  const all = m.t === 'react' || m.t === 'reactto' ? 'show' : m.t === 'note' || m.t === 'fx' || m.t === 'padhit' ? 'sound' : '';
  if (all && !gdTake('all#' + all, GD_ALL[all], [1, 0.8, 0.3][gdLight()])) { gdDropped++; if (RELAY_TYPES.has(m.t)) relay(link, m); return; }
  const c = m.t[0] === 'g' && GAME_TYPES.has(m.t) ? GD_QUICK : GD_CLASS[m.t] || GD_NOW;
  if (c === GD_NOW) { gdRun(m, run); return; }
  const now = performance.now();
  if (now - gdWinAt > 16) { gdWinAt = now; gdSpent = 0; }
  /* Room in this frame and nothing waiting before it: at once, as if there were no guard. */
  if (gdSpent < 7 && !gdQ[1].length && !gdQ[2].length && (c < 3 || !gdQ[3].length)) { gdRun(m, run); return; }
  gdQ[c].push({ link, m, run, at: now });
  if (!gdOn) gdOn = setTimeout(gdDrain, 8);
}
function gdRun(m, run) {
  const t0 = performance.now();
  gdIn1++;
  try { run(m); } catch (e) { setTimeout(() => { throw e; }); }
  gdIn1--;
  gdSpent += performance.now() - t0;
}
/* A few ms of what waits, then the screen gets its turn. */
function gdDrain() {
  gdOn = 0;
  const t0 = performance.now(), max = document.hidden ? 150 : 6;
  gdWinAt = t0; gdSpent = 0;
  let worst = 0;
  for (const c of [1, 2, 3]) {
    const q = gdQ[c];
    let i = 0, did = 0;
    /* Each kind moves a little every time, so a photo never waits for ever. */
    while (i < q.length && (performance.now() - t0 < max || !did)) {
      const e = q[i++], late = t0 - e.at;
      if (c < 3) worst = Math.max(worst, late);
      if (GD_STALE[e.m.t] && late > GD_STALE[e.m.t] || !channelUp && !GD_KEEP.has(e.m.t)) { gdDropped++; continue; }
      gdRun(e.m, e.run);
      did++;
    }
    if (i) q.splice(0, i);
  }
  gdWait = Math.max(worst, gdWait * 0.8);
  if (gdWait > 700 && !document.hidden) { const was = gdHot(); gdHotAt = Date.now(); if (!was) { glog('load', 'heavy: ' + Math.round(gdWait) + ' ms behind on messages'); loadCheck(); saverCheck(); } }
  if (gdQ[1].length || gdQ[2].length || gdQ[3].length) gdOn = setTimeout(gdDrain, 8);
  else gdWait = 0;
}
/* While messages run, the circles are redrawn once a frame however many ask for it. */
function gdDrawLater() {
  /* A finger is on an avatar: redrawn when it lets go. */
  if (avHeld) return true;
  if (!gdIn1) return false;
  if (!gdDrawT) {
    gdDrawT = 1;
    const go = () => { if (!gdDrawT) return; gdDrawT = 0; renderGroup(); };
    if (document.hidden) setTimeout(go, 250); else requestAnimationFrame(go);
  }
  return true;
}

/* ----- Too much, for too long ----- */
function gdStrike(link, who, m) {
  const now = Date.now();
  let p = gdPeople.get(who);
  if (!p) { if (gdPeople.size > 200) gdPeople.clear(); gdPeople.set(who, p = { n: 0, at: now, lvl: 0, until: 0 }); }
  p.n = Math.max(0, p.n - (now - p.at) / 1000 * 2) + 1;
  p.at = now;
  if (p.n < 25 || p.until > now) return;
  const s = [30, 120, 600][Math.min(2, p.lvl++)];
  p.until = now + s * 1000;
  p.n = 0;
  const name = cleanList(m.from) || (link === 'p' ? peerName : link.name) || 'Someone';
  glog('guard', 'too much (' + m.t + ') from one person: quiet ' + s + ' s');
  toast('\u{1F6A6} ' + name + ' is sending too much. Their sounds and reactions rest for ' + gdFor(s * 1000), 4000);
  if (!m.from) { if (link === 'p') sendCtl({ t: 'gslow', s }); else sendTo(link, { t: 'gslow', s }); }
}
function gdFor(ms) { const s = Math.max(1, Math.round(ms / 1000)); return s < 91 ? s + ' s' : Math.round(s / 60) + ' min'; }
/* This phone's own fun, before it leaves: a gentle stop, not a punishment. */
var GD_OUT = { fx: [3, 8], padhit: [3, 8], react: [2.5, 7] };
function gdMay(t) {
  const r = GD_OUT[t];
  if (!r || gdTake('me#' + t, r)) return true;
  if (Date.now() - gdToldAt > 4000) { gdToldAt = Date.now(); toast('\u{1F6A6} Easy! A little slower and everyone gets it', 2000); }
  return false;
}

/* ----- Mute a person, on this phone only -----
   v = voice, s = sounds, pings and reactions, w = messages and photos. In a group it is kept
   with the person; elsewhere it lasts for the call. SOS always comes through. */
function gdKey(p) { return p.member ? 'm:' + p.member : p.x ? 'x' + p.x.id : 'c:' + p.id; }
try { gdMutes = JSON.parse(prefGet('girgir-mutes', '{}')) || {}; } catch (e) { gdMutes = {}; }
function gdMuted(key, what) { const o = gdMutes[key]; return !!(o && o[what]) || gdHushed(key) > 0; }
function gdHushed(key) {
//#cell
  if (key.startsWith('m:') && house) { const u = ((gdHushes || {})[key.slice(2)] || 0) - Date.now(); return u > 0 ? u : 0; }
//#both
  return 0;
}
function gdMutedMsg(link, m) {
  const what = GD_SOUNDS.has(m.t) ? 's' : GD_WORDS.has(m.t) ? 'w' : '';
  if (!what || (m.t === 'ping' && m.level >= 2)) return false;
  if (m.from) return gdMuted('c:' + primaryCircleId(m), what);
  if (link !== 'p') return gdMuted(gdLinkId(link), what);
  return gdMuted('c:' + primaryCircleId(m), what);
}
/* Whose voice is shut here: read wherever incoming sound is switched. */
function gdVoiceOff(link) { return link === 'p' ? gdMuted('c:p', 'v') || gdMuted('c:them', 'v') : gdMuted(gdLinkId(link), 'v'); }
function gdVoiceSync() {
  syncDuck();
  const nv = window.girgirNativeVoice;
  if (nv && nv.mute) { if (pc) nv.mute(pc, gdVoiceOff('p')); extras.forEach(x => nv.mute(x.pc, gdVoiceOff(x))); }
}
function gdMuteSet(key, what, on) {
  const o = Object.assign({}, gdMutes[key]);
  if (on) o[what] = 1; else delete o[what];
  delete gdMutes[key];
  if (Object.keys(o).length) gdMutes[key] = o;
  prefSet('girgir-mutes', JSON.stringify(Object.fromEntries(Object.entries(gdMutes).filter(e => e[0].startsWith('m:')).slice(-100))));
  gdVoiceSync();
  renderGroup();
}
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && ev.detail.up) return;
  Object.keys(gdMutes).forEach(k => { if (!k.startsWith('m:')) delete gdMutes[k]; });
  gdBuckets.clear(); gdLate.clear(); gdPeople.clear();
  gdVotes = {};
  if (gdDropped) glog('guard', gdDropped + ' messages held back in this call');
  gdDropped = 0;
});

/* ----- Votes -----
   Most of the people on the channel, the person themselves counted among them. In a group
   every phone counts for itself, each vote coming straight from its voter; on a channel with
   a host (No internet) the host's phone counts. */
var gdVotes = {}, gdAskedAt = {};
function gdNeed() { return Math.floor(gdOnline() / 2) + 1; }
function gdOnline() { return (circlePeople() || []).filter(p => !p.away || p.x).length; }
function gdHost() { return joinedExtras().length > 0; }
function gdInGroup() {
//#cell
  if (house) return true;
//#both
  return false;
}
function gdVoteName(id) { const p = (circlePeople() || []).find(p => (gdInGroup() ? p.member : p.id) === id); return p ? p.name || 'Someone' : ''; }
function gdVoteCan(p) {
  if (!p || p.me || gdOnline() < 3) return false;
//#cell
  if (house) { const h = houseLoad(); return !!(h && h.kind !== 'friend' && p.member && p.x && !gdIsAdmin(h, p.member)); }
//#both
  return p.id !== 'h';
}
/* My vote. */
function gdVote(id) {
  const name = gdVoteName(id);
  if (!name) return;
  if (!gdInGroup() && !gdHost()) { sendCtl({ t: 'kv', id }); toast('\u{1F5F3}\uFE0F Your vote is in', 2000); return; }
  if (gdInGroup()) joinedExtras().forEach(x => { if (x.member !== id) sendTo(x, { t: 'kv', id }); });
  gdCount(id, 'me', true);
}
function gdCount(id, voter, mine) {
  const name = gdVoteName(id), now = Date.now();
  if (!name) return;
  let v = gdVotes[id];
  if (!v || now - v.at > 90000) v = gdVotes[id] = { at: now, by: {}, name };
  if (v.by[voter]) return;
  v.by[voter] = now;
  const n = Object.keys(v.by).length, need = gdNeed();
  if (n >= need) { delete gdVotes[id]; gdVotedOut(id, name, !!v.by.me); return; }
  if (mine) toast('\u{1F5F3}\uFE0F ' + n + ' of ' + need + ' votes to remove ' + name, 3000);
  if (!gdInGroup()) {
    /* The host tells everybody but the person it is about. */
    const o = { t: 'kvs', id, name, n, need };
    if (id !== 'p' && voter !== 'p') sendCtl(o);
    joinedExtras().forEach(x => { if ('x' + x.id !== id && 'x' + x.id !== voter) sendTo(x, o); });
  }
  if (!v.by.me) gdAskVote(id, name, n, need);
}
/* One short card; silence is a no. It waits for any other card: a vote never hides a call. */
function gdAskVote(id, name, n, need, tries) {
  if (Date.now() - (gdAskedAt[id] || 0) < 90000 && !tries) return;
  gdAskedAt[id] = Date.now();
  if (timedNow) { if ((tries || 0) < 5) setTimeout(() => gdAskVote(id, name, n, need, (tries || 0) + 1), 4000); return; }
  timedCard('\u{1F5F3}\uFE0F Remove ' + name + '?', n + ' of ' + need + ' votes so far', [{ label: 'Keep', value: '' }, { label: 'Remove', value: 'yes' }], 20000, '', true)
    .then(v => { if (v === 'yes') gdVote(id); });
}
function gdVotedOut(id, name, mine) {
  glog('guard', 'voted out');
//#cell
  if (house) { gdOutOfGroup(id, name, 'vote', mine); return; }
//#both
  const x = joinedExtras().find(e => 'x' + e.id === id);
  toast('\u{1F5F3}\uFE0F ' + name + ' was voted out', 4000);
  if (x) removeExtra(x);
  else if (id === 'p') { sendCtl({ t: 'removed' }); gdMutes['c:p'] = { v: 1, s: 1, w: 1 }; gdVoiceSync(); }
}
/* kv = a vote, kvs = the host's count, gslow = someone's phone asks for less. */
function gdMsg(link, m) {
  if (m.t === 'gslow') { toast('\u{1F6A6} Too much at once: your sounds and reactions rest for ' + gdFor(Math.max(1, Math.min(600, m.s | 0)) * 1000), 4000); return; }
//#cell
  if (m.t === 'act') { gdActIn(m); return; }
  if (m.t === 'kick') { gdKickIn(link); return; }
  if (house) { if (m.t === 'kv' && link !== 'p' && link.member) { const id = String(m.id || ''), h = houseLoad(); if (h && id !== h.me && id !== link.member && !gdIsAdmin(h, id)) gdCount(id, link.member); } return; }
//#both
  if (m.t === 'kv' && gdHost()) { const id = String(m.id || ''), by = link === 'p' ? 'p' : 'x' + link.id; if (id !== 'h' && id !== by) gdCount(id, by); }
  else if (m.t === 'kvs' && link === 'p' && !gdHost()) {
    const name = cleanName(m.name), n = Math.max(1, Math.min(99, m.n | 0)), need = Math.max(2, Math.min(99, m.need | 0));
    if (name && gdVoteName(String(m.id || ''))) gdAskVote(String(m.id), name, n, need);
  }
}
var GD_TYPES = new Set(['kv', 'kvs', 'gslow', 'act', 'kick']);

/* ----- On someone's card ----- */
function gdPersonUi(body, id) {
  const p = (circlePeople() || []).find(e => e.id === id);
  if (!p || p.me) return;
  const key = gdKey(p), mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const box = mk('div', 'gd-box'), direct = p.x || id === 'p' || id === 'them';
  let pair = false;
//#cell
  const h = house && houseLoad();
  pair = !!(h && h.kind === 'friend');
//#both
  box.append(mk('b', 'gd-h', 'Mute, only on your phone'));
  const row = mk('div', 'gd-row');
  [['v', '\u{1F5E3}\uFE0F', 'Voice', direct], ['s', '\u{1F389}', 'Reactions', true], ['w', '\u{1F4AC}', 'Messages', !pair]].forEach(([k, ic, label, show]) => {
    if (!show) return;
    const on = !!(gdMutes[key] && gdMutes[key][k]), b = mk('button', 'gd-m');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', 'Mute ' + (p.name || 'their') + ' ' + label.toLowerCase());
    b.append(mk('span', 'gd-ic', ic), mk('span', null, label), mk('small', null, on ? 'Muted' : 'On'));
    b.onclick = () => { gdMuteSet(key, k, !on); buzz(10); personShow(id); };
    row.append(b);
  });
  box.append(row);
  const act = (label, go, red) => { const b = mk('button', 'btn gd-act' + (red ? ' red' : ''), label); b.type = 'button'; b.onclick = go; box.append(b); return b; };
//#cell
  if (h && h.kind !== 'friend' && p.member) {
    if (gdIsAdmin(h, p.member)) box.append(mk('p', 'gd-note', '\u{1F451} Admin of ' + (h.name || 'the group')));
    if (gdIsAdmin(h, h.me)) {
      const left = gdHushed(key);
      act(left ? '\u{1F50A} Let them be heard again (' + gdFor(left) + ' left)' : '\u{1F507} Mute for everyone \u00b7 10 min', () => { gdAct({ do: 'hush', id: p.member, until: left ? 0 : Date.now() + 600000 }).then(() => personShow(id)); });
      if (p.x) act('\u{1F451} Make them the admin', () => gdPassAsk(p));
      act('Remove from the group', () => houseRemoveAsk(p.member, p.name), true);
      body.append(box);
      return;
    }
  }
//#both
  if (gdHost() && !gdInGroup() && p.x) act('Remove from the channel', () => { personClose(); removeExtra(p.x); }, true);
  else if (gdVoteCan(p)) act('\u{1F5F3}\uFE0F Vote to remove', () => { personClose(); gdVote(gdInGroup() ? p.member : p.id); }, true);
  body.append(box);
}
