//#cell
/* ---------- Texts with friends, in a call or not (owner's list, item 1) ---------- */
/* One thread per friend (1-on-1 only; groups later). Kept on this phone
   (girgir5g-dm; 30 days unless the person keeps everything). Three ways a
   text travels, always locked with the friend link's key:
   - In a call with them: over the call (the call's Text chat is the same
     thread; each text carries an id, so nothing shows twice).
   - Not in a call, when both have "Texts when not in a call" on (Settings;
     off until asked, the first time a friend is added): a note in the
     friend link's room on the Worker, addressed to the friend's text box
     (an id made from the link and their member id, so the call's own notes
     never replace it), holding every text they have not confirmed yet, plus
     which of theirs this phone has and has read. The Worker keeps the
     latest note a day. A wake-up (k msg, the text sealed inside when it
     fits 2 KB) tells their phone at once; it then opens the room, takes
     the note and confirms.
   - Otherwise the text waits and goes when the two next link up.
   Opening a thread never links the voice: that is a slide (owner). */
var DM_KEY = OWN_PREFIX + 'dm', DM_AWAY_KEY = OWN_PREFIX + 'dmaway', DM_ASKED_KEY = OWN_PREFIX + 'dmasked', DM_KEEP_KEY = OWN_PREFIX + 'dmkeep';
var DM_MAX = 400, DM_DAYS = 30, DM_NOTE_MAX = 9000, DM_SWEEP_MS = 5 * 60000, DM_FAIL_MS = 3 * 86400000;
var dmRec = null, dmFlushing = false;
var dmOpenKey = '';
var dmSocks = {};
var dmKeyCache = {};
var dmSweptAt = 0;
function dmAll() {
  try { const o = JSON.parse(localStorage.getItem(DM_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}
function dmSaveAll(o) {
  try { localStorage.setItem(DM_KEY, JSON.stringify(o)); } catch (e) { /* full */ }
  dmPaintSoon();
}
function dmThread(o, key) {
  const t = o[key] || (o[key] = { m: [], rd: 0 });
  if (!Array.isArray(t.m)) t.m = [];
  return t;
}
/* On unless switched off (owner, 3 December): quiet alerts. */
function dmAway() { return localStorage.getItem(DM_AWAY_KEY) !== '0'; }
function dmAwaySet(on) {
  try { localStorage.setItem(DM_AWAY_KEY, on ? '1' : '0'); localStorage.setItem(DM_ASKED_KEY, '1'); } catch (e) {}
  glog('dm', 'texts when not in a call ' + (on ? 'on' : 'off'));
  dmSettingsPaint();
  /* Friends learn it with the next "here" (now, if a friend is linked). */
  if (house) houseHere();
  if (on) setTimeout(() => dmSweep(true), 300);
}
function dmNewId() { return b64u(crypto.getRandomValues(new Uint8Array(8))); }
function dmUnread(key) {
  const t = dmAll()[key];
  return t ? t.m.filter(x => !x.me && x.at > (t.rd || 0)).length : 0;
}
function dmUnreadAll() {
  const o = dmAll();
  let n = 0;
  for (const g of friendsLoad()) { const t = o[g.key]; if (t) n += t.m.filter(x => !x.me && x.at > (t.rd || 0)).length; }
  return n;
}
function dmCanAway(g) { return !!(g && dmAway() && g.dm === 1 && HOUSE_URL && houseOthers(g).length); }
function dmLinked(key) { return friendLinked(key) && anyLinkOpen(); }
/* Texts into the thread; returns how many were new. */
function dmTake(key, msgs, me) {
  const o = dmAll(), t = dmThread(o, key);
  const have = new Set(t.m.map(x => x.id));
  let n = 0;
  for (const x of msgs) {
    if (!x || typeof x.id !== 'string' || !x.id || have.has(x.id)) continue;
    const s = cleanText(String(x.s || '')).slice(0, 500);
    if (!s) continue;
    const e = { id: x.id.slice(0, 24), at: Number(x.at) || Date.now(), me: me ? 1 : 0, s };
    if (me) e.st = x.st || 'q';
    t.m.push(e);
    have.add(e.id);
    n++;
  }
  if (!n) return 0;
  t.m.sort((a, b) => a.at - b.at);
  if (t.m.length > DM_MAX) t.m.splice(0, t.m.length - DM_MAX);
  t.at = Date.now();
  dmSaveAll(o);
  return n;
}
function dmMark(key, ids, st) {
  const o = dmAll(), t = o[key];
  if (!t) return;
  const order = { f: 0, q: 0, s: 1, d: 2, r: 3 };
  let ch = false;
  for (const x of t.m) if (x.me && ids.includes(x.id) && (order[st] || 0) > (order[x.st] || 0)) { x.st = st; ch = true; }
  if (ch) dmSaveAll(o);
}
/* Theirs arrived (from the room, a wake-up or the call). */
function dmGot(g, msgs, how) {
  const n = dmTake(g.key, msgs, false);
  if (!n) return 0;
  glog('dm', 'in ' + n + ' (' + how + ')');
  if (dmOpenKey === g.key && !document.hidden) dmReadNow(g.key);
  else if (how !== 'call' && how !== 'app') {
    buzz(8);
    const last = msgs[msgs.length - 1];
    hapTell(friendName(g), clipText(cleanText(String(last.s || '')), 160, 400), { go: 'Reply', must: 1, page: 1, ic: 'text', run: () => dmOpen(g.key) });
  }
  return n;
}
function dmReadNow(key) {
  const o = dmAll(), t = o[key];
  if (!t) return;
  const top = t.m.filter(x => !x.me).reduce((a, x) => Math.max(a, x.at), 0);
  if (window.girgirPush && window.girgirPush.clear) wakeTag(key).then(tag => window.girgirPush.clear(tag, true));
  if (top > (t.rd || 0)) { t.rd = top; dmSaveAll(o); const g = friendByKey(key); if (g && dmCanAway(g)) dmSync(g); }
}
/* What this phone says to the friend in the room. */
function dmNoteFor(key) {
  const t = dmAll()[key] || { m: [], rd: 0 };
  const msgs = [];
  let size = 0;
  for (const x of t.m) {
    if (!x.me || x.k || (x.st !== 'q' && x.st !== 's')) continue;
    size += x.s.length * 3 + 60;
    if (size > DM_NOTE_MAX) break;
    msgs.push({ id: x.id, at: x.at, s: x.s });
  }
  const got = t.m.filter(x => !x.me).slice(-60).map(x => x.id);
  return { t: 'dm', v: 1, msgs, got, rd: t.rd || 0, name: myName || '' };
}
async function dmKeys(key) { return dmKeyCache[key] || (dmKeyCache[key] = await houseKeys(key)); }
async function dmBox(key, member) {
  return Array.from((await sha256('girgir-dm|' + key + '|' + member)).slice(0, 6), b => b.toString(16).padStart(2, '0')).join('');
}
async function dmSync(g, stayMs) {
  if (!g || !HOUSE_URL || !houseOthers(g).length) return null;
  const key = g.key;
  let s = dmSocks[key];
  if (s && !s.closed) {
    s.until = Math.max(s.until, Date.now() + (stayMs || 4000));
    if (s.open) dmPost(s); else s.want = true;
    dmTimer(s);
    return s;
  }
  s = dmSocks[key] = { key, until: Date.now() + (stayMs || 4000), want: true, open: false, closed: false, sig: '' };
  s.keys = await dmKeys(key);
  s.me = await dmBox(key, g.me);
  s.peers = await Promise.all(houseOthers(g).map(id => dmBox(key, id)));
  if (dmSocks[key] !== s) return null;
  let ws;
  try { ws = new WebSocket(HOUSE_URL + s.keys.room + '?id=' + s.me); }
  catch (e) { s.closed = true; delete dmSocks[key]; return null; }
  s.ws = ws;
  ws.onopen = () => {
    s.open = true;
    if (s.want) dmPost(s);
    clearInterval(s.ping);
    s.ping = setInterval(() => { try { ws.send('ping'); } catch (e) {} }, 30000);
  };
  ws.onmessage = ev => {
    if (typeof ev.data !== 'string' || ev.data === 'pong') return;
    s.until = Math.max(s.until, Date.now() + 2500);
    dmNote(s, ev.data);
  };
  ws.onclose = () => {
    s.open = false;
    s.closed = true;
    clearInterval(s.ping);
    clearTimeout(s.t);
    if (dmSocks[key] === s) delete dmSocks[key];
    /* The thread is on screen: stay reachable. */
    if (!s.ended && dmOpenKey === key) setTimeout(() => { const f = friendByKey(key); if (dmOpenKey === key && f && dmCanAway(f)) dmSync(f); }, 3000);
  };
  ws.onerror = () => {};
  dmTimer(s);
  return s;
}
function dmTimer(s) {
  clearTimeout(s.t);
  s.t = setTimeout(() => {
    if (Date.now() < s.until || dmOpenKey === s.key) { dmTimer(s); return; }
    dmEnd(s);
  }, Math.max(500, Math.min(30000, s.until - Date.now())));
}
function dmEnd(s) {
  s.ended = true;
  clearTimeout(s.t);
  clearInterval(s.ping);
  if (dmSocks[s.key] === s) delete dmSocks[s.key];
  if (s.ws) { try { s.ws.close(); } catch (e) {} }
}
async function dmPost(s, force) {
  s.want = false;
  if (!s.open) { s.want = true; return; }
  const note = dmNoteFor(s.key);
  const sig = JSON.stringify([note.msgs.map(x => x.id), note.got.slice(-3), note.got.length, note.rd]);
  if (!force && sig === s.sig) return;
  s.sig = sig;
  const body = await seal(s.keys, note);
  for (const to of s.peers) { try { s.ws.send(JSON.stringify({ to, body })); } catch (e) {} }
  const q = note.msgs.map(x => x.id);
  if (q.length) dmMark(s.key, q, 's');
}
async function dmNote(s, raw) {
  let env;
  try { env = JSON.parse(raw); } catch (e) { return; }
  if (!env || !s.peers.includes(env.from) || typeof env.body !== 'string') return;
  const n = await unseal(s.keys, env.body);
  if (!n || n.t !== 'dm') return;
  const g = friendByKey(s.key);
  if (!g) return;
  const msgs = Array.isArray(n.msgs) ? n.msgs.slice(0, 80) : [];
  const fresh = dmGot(g, msgs, 'room');
  /* Theirs: which of mine they have, and have read. */
  const got = Array.isArray(n.got) ? n.got.filter(x => typeof x === 'string').slice(0, 100) : [];
  if (got.length) dmMark(s.key, got, 'd');
  const rd = Number(n.rd) || 0;
  if (rd) {
    const t = dmAll()[s.key];
    if (t) dmMark(s.key, t.m.filter(x => x.me && x.at <= rd && got.includes(x.id)).map(x => x.id), 'r');
  }
  /* Say we have them (and read them, if the thread is open). */
  if (fresh) dmPost(s);
}
/* Wake their phone: the text sealed inside when it fits. */
async function dmWake(g, x) {
  if (!wakeTargets(g).length) return 0;
  let b = await seal(await dmKeys(g.key), { t: 'dm1', id: x.id, at: x.at, s: x.s });
  if (b.length > 2000) b = undefined;
  return wakeSend(g, 'msg', x.id, b);
}
/* Send a text from the thread. */
async function dmSend(key, text) {
  const g = friendByKey(key);
  const s = cleanText(String(text || '')).slice(0, 500);
  if (!g || !s) return false;
  const x = { id: dmNewId(), at: Date.now(), s, st: 'q' };
  dmTake(key, [x], true);
  if (dmLinked(key)) {
    if (sendAll({ t: 'txt', s, id: x.id, at: x.at })) dmMark(key, [x.id], 'd');
    chatAdd({ type: 'text', me: true, who: 'You', s });
  } else if (dmCanAway(g)) {
    dmSync(g, 20000);
    dmWake(g, x).then(n => { if (n) dmMark(key, [x.id], 's'); });
  }
  glog('dm', 'out');
  return true;
}
/* Linked with a friend: what waited goes over the call. */
function dmFlushCall() {
  const h = house && houseLoad();
  if (!h || h.kind !== 'friend' || !anyLinkOpen()) return;
  const t = dmAll()[h.key];
  if (!t) return;
  const wait = t.m.filter(x => x.me && !x.k && (x.st === 'q' || x.st === 's'));
  for (const x of wait) if (sendAll({ t: 'txt', s: x.s, id: x.id, at: x.at })) dmMark(h.key, [x.id], 'd');
  if (wait.length) glog('dm', 'sent ' + wait.length + ' waiting over the call');
  dmFlushMedia(h.key);
}
document.addEventListener('girgir:linked', ev => { if (ev.detail && ev.detail.on) setTimeout(dmFlushCall, 800); });
/* A text over the call, in a friend call: into the thread too. Returns
   false when it was already there. */
function dmFromCall(m) {
  const h = house && houseLoad();
  if (!h || h.kind !== 'friend' || typeof m.id !== 'string') return true;
  const n = dmGot(h, [{ id: m.id, at: m.at, s: m.s }], 'call');
  if (n && !document.hidden) dmReadNow(h.key);
  return n > 0;
}
/* A text over the call while GirGir is behind another app: the phone shows it. */
async function noteFromCall(m, who, s) {
  const h = house && houseLoad(), P = window.girgirPush;
  if (!h || !document.hidden || !P || !P.note) return;
  P.note({ t: await wakeTag(h.key), id: typeof m.id === 'string' ? m.id : dmNewId(), who, s });
}
/* Texts that came, or were answered, in a notification (Texts.java). */
async function textsFromApp() {
  const P = window.girgirPush;
  if (!P || !P.texts) return;
  const by = new Map();
  for (const x of await P.texts()) {
    const g = await friendByWakeTag(String(x.t || ''));
    if (!g || g.kind !== 'friend') continue;
    if (x.me) { if (dmTake(g.key, [{ id: x.id, at: x.at, s: x.s, st: x.ok ? 's' : 'q' }], true)) by.set(g, 1); }
    else if (dmGot(g, [x], 'app') && !by.has(g)) by.set(g, 0);
  }
  for (const [g, mine] of by) {
    /* Answered is read. */
    if (mine) { dmReadNow(g.key); if (dmLinked(g.key)) dmFlushCall(); }
    dmSync(g, 4000);
  }
  if (by.size) { dmPaintSoon(); peopleRender(); }
}
document.addEventListener('girgir:texts', textsFromApp);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(textsFromApp, 500); });
setTimeout(textsFromApp, 1300);
/* Look in every friend's room now and then (texts that came while this
   phone was off or without wake-ups). */
async function dmSweep(now) {
  dmExpire();
  if (!dmAway() || !HOUSE_URL || document.hidden || onAppleWeb()) return;
  if (!now && Date.now() - dmSweptAt < DM_SWEEP_MS) return;
  dmSweptAt = Date.now();
  const list = friendsLoad().filter(g => g.dm === 1 && houseOthers(g).length);
  for (let i = 0; i < list.length; i += 4) {
    await Promise.all(list.slice(i, i + 4).map(g => dmSync(g, 2500)));
    await new Promise(r => setTimeout(r, 2600));
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(dmSweep, 1200); });
setTimeout(dmSweep, 3000);
window.addEventListener('girgir:push', async ev => {
  const m = ev.detail || {};
  if (m.k !== 'msg') return;
  const g = await friendByWakeTag(String(m.t || ''));
  if (!g || g.kind !== 'friend') return;
  if (m.b) {
    const n = await unseal(await dmKeys(g.key), String(m.b));
    if (n && n.t === 'dm1') dmGot(g, [n], 'wake');
  }
  if (m.opened) { await textsFromApp(); dmOpen(g.key); }
  dmSync(g, 4000);
});

/* Asked once, the first time a friend is added (owner): ignored = off. */
function dmAskOnce(tries) {
  /* On by default now: nothing to ask. */
  return;
  if (localStorage.getItem(DM_ASKED_KEY)) return;
  if (timedNow || ringIn || ringOut) { if ((tries || 0) < 6) setTimeout(() => dmAskOnce((tries || 0) + 1), 20000); return; }
  try { localStorage.setItem(DM_ASKED_KEY, '1'); } catch (e) {}
  timedCard('\u{1F4AC} Texts when you’re not in a call?', 'Friends can leave you a text. Locked: only you two can read it.', [{ label: 'Yes', value: 'yes', primary: true }, { label: 'Not now', value: 'no' }], 12000, 'no', true)
    .then(v => { if (v === 'yes') dmAwaySet(true); else glog('dm', 'asked: not now'); });
}
/* Older than 30 days: asked once, then kept that way (Settings changes it). */
function dmPrune() {
  const o = dmAll();
  const old = Date.now() - DM_DAYS * 86400000;
  const any = Object.values(o).some(t => t && Array.isArray(t.m) && t.m.some(x => x.at < old));
  if (!any) return;
  const keep = localStorage.getItem(DM_KEEP_KEY);
  if (keep === 'all') return;
  const tidy = () => {
    const p = dmAll();
    for (const k of Object.keys(p)) {
      const t = p[k];
      if (t && Array.isArray(t.m)) { t.m.filter(x => x.k && x.at < old).forEach(x => dmFileDel(x.id)); t.m = t.m.filter(x => x.at >= old); }
    }
    dmSaveAll(p);
    glog('dm', 'tidied texts over 30 days');
  };
  if (keep === '30') { tidy(); return; }
  if (timedNow) return;
  timedCard('\u{1F4AC} Texts over 30 days old', 'Tidy them away, or keep every text?', [{ label: 'Tidy up', value: '30', primary: true }, { label: 'Keep all', value: 'all' }], 12000, '30', true)
    .then(v => { try { localStorage.setItem(DM_KEEP_KEY, v === 'all' ? 'all' : '30'); } catch (e) {} if (v !== 'all') tidy(); dmSettingsPaint(); });
}
setTimeout(dmPrune, 6000);

/* The thread on screen. */
function dmEl() {
  let w = $('dmSheet');
  if (w) return w;
  w = document.createElement('div');
  w.className = 'dm-sheet';
  w.id = 'dmSheet';
  w.hidden = true;
  w.innerHTML = '<div class="dm-card" role="dialog" aria-modal="true" aria-label="Texts">' +
    '<div class="dm-head"><button class="dm-back" id="dmBack" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
    '<span class="dm-face" id="dmFace"></span><span class="dm-who"><b id="dmName"></b><small id="dmSub"></small></span></div>' +
    '<div class="dm-slide" id="dmSlide"><span class="dm-track-txt" id="dmSlideTxt">Slide to talk</span><span class="dm-thumb" id="dmThumb">\u{1F4DE}</span></div>' +
    '<button class="btn primary dm-incall" id="dmInCall" hidden>\u{1F3A7} Back to the call</button>' +
    '<div class="dm-list" id="dmList"></div>' +
    '<p class="dm-note" id="dmNote" hidden></p>' +
    '<input type="file" id="dmPick" accept="image/*" hidden>' +
    '<form class="dm-form" id="dmForm"><button type="button" class="dm-att" id="dmPhoto" aria-label="Send a photo">\u{1F4F7}</button><button type="button" class="dm-att" id="dmMic" aria-label="Record a voice note">\u{1F399}\uFE0F</button><textarea id="dmIn" rows="1" maxlength="500" enterkeyhint="send" autocomplete="off"></textarea><button type="submit" class="dm-send" aria-label="Send">➤</button></form>' +
    '</div>';
  document.body.append(w);
  $('dmBack').onclick = dmClose;
  $('dmInCall').onclick = () => { dmClose(); show('live'); if (typeof setCleanMode === 'function') setCleanMode('chat', 'picked'); };
  $('dmForm').addEventListener('submit', e => {
    e.preventDefault();
    const inp = $('dmIn');
    if (dmOpenKey && inp.value.trim() && dmSend(dmOpenKey, inp.value)) { inp.value = ''; dmGrow(); }
    inp.focus();
  });
  $('dmIn').addEventListener('input', dmGrow);
  $('dmPhoto').onclick = () => $('dmPick').click();
  $('dmPick').onchange = async () => {
    const f = $('dmPick').files && $('dmPick').files[0];
    $('dmPick').value = '';
    if (!f || !dmOpenKey) return;
    const j = await heicToJpeg(f);
    dmSendMedia(dmOpenKey, j, j.name || 'photo.jpg');
  };
  $('dmMic').onclick = dmRecToggle;
  $('dmIn').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('dmForm').requestSubmit(); } });
  dmSlideBind();
  if (window.visualViewport) {
    let tall = 0, slid = 0;
    const fit = () => {
      const vv = window.visualViewport, on = document.activeElement === $('dmIn');
      if (!on) { tall = vv.height; slid = 0; }
      /* An iPhone that does not count its keyboard (see kbCover): the slide tells. */
      const up = vv.offsetTop + scrollY, blind = on && tall && vv.height > tall - 100;
      if (blind && up > 1) slid = Math.max(slid, Math.min(up, tall * 0.6));
      if (blind && up > 1) scrollTo(0, 0);
      const room = Math.round(vv.height - (blind ? slid : 0));
      w.style.setProperty('--vvh', room + 'px');
      /* A phone on its side with the keyboard up: the words and the box come first. */
      w.classList.toggle('short', on && room < 300);
      w.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
    };
    $('dmIn').addEventListener('blur', () => setTimeout(fit, 50));
    window.visualViewport.addEventListener('resize', fit);
    window.visualViewport.addEventListener('scroll', fit);
    fit();
  }
  return w;
}
function dmGrow() {
  const t = $('dmIn');
  if (!t) return;
  t.style.height = 'auto';
  t.style.height = Math.min(120, t.scrollHeight) + 'px';
}
/* Talking takes a deliberate slide (owner: never by accident). */
function dmSlideBind() {
  const track = $('dmSlide'), th = $('dmThumb');
  let x0 = 0, pid = null, max = 0;
  const set = dx => { th.style.transform = 'translateX(' + dx + 'px)'; track.style.setProperty('--sp', max ? dx / max : 0); };
  th.addEventListener('pointerdown', e => {
    pid = e.pointerId;
    x0 = e.clientX;
    max = track.clientWidth - th.offsetWidth - 8;
    th.setPointerCapture(pid);
    track.classList.add('sliding');
  });
  th.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    set(Math.max(0, Math.min(max, e.clientX - x0)));
  });
  const up = e => {
    if (e.pointerId !== pid) return;
    pid = null;
    track.classList.remove('sliding');
    const dx = Math.max(0, Math.min(max, e.clientX - x0));
    if (e.type === 'pointerup' && max > 0 && dx >= max * 0.85) {
      set(max);
      buzz(25);
      const key = dmOpenKey;
      glog('dm', 'slid to talk');
      setTimeout(() => { set(0); dmClose(); callFriend(key); }, 180);
    } else set(0);
  };
  th.addEventListener('pointerup', up);
  th.addEventListener('pointercancel', up);
}
function dmOpen(key) {
  const g = friendByKey(key);
  if (!g) return;
  dmOpenKey = key;
  dmExpire();
  const w = dmEl();
  w.hidden = false;
  document.body.classList.add('dm-on');
  dmPaint();
  dmReadNow(key);
  if (dmCanAway(g)) dmSync(g, 600000);
  requestAnimationFrame(() => { const l = $('dmList'); if (l) l.scrollTop = l.scrollHeight; });
  glog('dm', 'opened');
}
function dmRecAsk(key, ms, go) {
  if (document.hidden) {
    const back = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', back); setTimeout(() => dmRecAsk(key, ms, go), 600); };
    document.addEventListener('visibilitychange', back);
    return;
  }
  const g = friendByKey(key);
  if (g) timedCard('Send your voice note?', 'To ' + friendName(g) + ' \u00b7 ' + Math.max(1, Math.round(ms / 1000)) + ' s', [{ label: 'Send', value: 'send', primary: true }, { label: 'Throw away', value: 'no' }], 12000, 'no', true).then(k => { if (k === 'send') go(); });
}
function dmClose() {
  if (dmRec) dmRecStop(true);
  const w = $('dmSheet');
  if (w) w.hidden = true;
  document.body.classList.remove('dm-on');
  const s = dmSocks[dmOpenKey];
  dmOpenKey = '';
  if (s) { s.until = Date.now() + 3000; dmTimer(s); }
  if ($('dmIn')) $('dmIn').blur();
}
var dmPaintT = 0;
function dmPaintSoon() {
  if (dmPaintT) return;
  dmPaintT = setTimeout(() => {
    dmPaintT = 0;
    if (dmOpenKey && $('dmSheet') && !$('dmSheet').hidden) dmPaint();
    if (document.body.dataset.view !== 'live') renderFriends();
  }, 60);
}
function dmDay(at) {
  const d = new Date(at), now = new Date();
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86400000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString([], { weekday: days < 7 ? 'long' : undefined, day: 'numeric', month: 'short' });
}
function dmPaint() {
  const key = dmOpenKey, g = friendByKey(key);
  if (!g) { dmClose(); return; }
  const name = friendName(g);
  const face = $('dmFace');
  face.textContent = g.icon || String(name).trim().charAt(0).toUpperCase() || '?';
  face.style.setProperty('--c', g.color || RING_COLORS[[...g.key].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length]);
  $('dmName').textContent = name;
  const linked = dmLinked(key);
  $('dmSub').textContent = linked ? 'In a call now' : dmCanAway(g) ? 'Texts reach ' + name + ' any time' : 'Texts go when you next link up';
  $('dmSlide').hidden = linked;
  $('dmInCall').hidden = !linked;
  $('dmSlideTxt').textContent = (wakeTargets(g).length ? 'Slide to call ' : 'Slide to link up with ') + name;
  $('dmIn').placeholder = 'Text ' + name;
  const note = $('dmNote');
  note.innerHTML = '';
  if (!linked && !dmCanAway(g)) {
    note.append(document.createTextNode(!dmAway() ? 'Texts outside a call are off on this phone. ' : name + ' gets texts only in a call for now. '));
    if (!dmAway()) {
      const on = document.createElement('button');
      on.className = 'link';
      on.textContent = 'Turn on';
      on.onclick = () => { dmAwaySet(true); dmPaint(); };
      note.append(on);
    }
  }
  if (!linked) {
    if (note.childNodes.length) note.append(document.createElement('br'));
    note.append(document.createTextNode('\u{1F4F7} \u{1F399}\uFE0F Photos and voice notes go in your next call.'));
  }
  note.hidden = !note.childNodes.length;
  const list = $('dmList');
  const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  list.innerHTML = '';
  const t = dmAll()[key];
  const msgs = t ? t.m : [];
  if (!msgs.length) {
    const e = document.createElement('div');
    e.className = 'dm-empty';
    e.innerHTML = '<span class="big">\u{1F4AC}</span><b></b><small>Locked: only you two can read it.</small>';
    e.querySelector('b').textContent = 'Say hi to ' + name;
    list.append(e);
  }
  let lastDay = '';
  for (const x of msgs) {
    const day = dmDay(x.at);
    if (day !== lastDay) {
      lastDay = day;
      const d = document.createElement('div');
      d.className = 'dm-day';
      d.textContent = day;
      list.append(d);
    }
    const b = document.createElement('div');
    b.className = 'dm-msg ' + (x.me ? 'me' : 'them') + (x.k ? ' media' : '') + (x.st === 'f' ? ' failed' : '');
    if (x.k) b.append(dmMediaBody(key, x)); else b.append(chatTextNode(x.s));
    if (x.me && x.st === 'f') {
      const rs = document.createElement('button');
      rs.className = 'dm-resend';
      rs.textContent = 'Did not reach \u00b7 Send again';
      rs.onclick = () => dmResend(key);
      b.append(rs);
    }
    const meta = document.createElement('span');
    meta.className = 'dm-meta';
    meta.textContent = chatClock(x.at).replace(/^.* (?=\d\d:)/, '');
    if (x.me) {
      const tick = document.createElement('i');
      tick.className = 'dm-tick ' + (x.st || 'q');
      tick.textContent = x.st === 'f' ? '\u26A0\uFE0F' : x.st === 'q' ? '\u{1F552}' : x.st === 's' ? '\u2713' : '\u2713\u2713';
      tick.title = x.st === 'f' ? 'Did not reach them' : x.st === 'q' ? 'Waiting to go' : x.st === 's' ? 'Sent' : x.st === 'd' ? 'Delivered' : 'Read';
      meta.append(tick);
    }
    b.append(meta);
    list.append(b);
  }
  if (atEnd || msgs.length < 6) list.scrollTop = list.scrollHeight;
}

/* The inbox: one row per friend you have texts with, under the circles. */

/* ----- Photos and voice notes in a thread (owner: yes). They travel over a
   call (the same pipeline as Share, full quality; the room's notes are too
   small for pictures), so outside a call one waits (🕒) on this phone and
   goes when the two next link up; 3 days waiting = "did not reach". The
   files themselves are kept in IndexedDB girgir-dmfiles (photos and voice
   notes up to 25 MB), so a photo or a voice note can be opened again; a
   received photo or video is also saved in the Gallery as always. */
function dmFiles() {
  return new Promise((res, rej) => {
    const q = indexedDB.open('girgir-dmfiles', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('f');
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
async function dmFilePut(id, blob) {
  try { const db = await dmFiles(); await new Promise(r => { const tx = db.transaction('f', 'readwrite'); tx.objectStore('f').put(blob, id); tx.oncomplete = tx.onerror = tx.onabort = r; }); } catch (e) { /* no room */ }
}
async function dmFileGet(id) {
  try { const db = await dmFiles(); return await new Promise(r => { const q = db.transaction('f').objectStore('f').get(id); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); } catch (e) { return null; }
}
async function dmFileDel(id) {
  try { const db = await dmFiles(); await new Promise(r => { const tx = db.transaction('f', 'readwrite'); tx.objectStore('f').delete(id); tx.oncomplete = tx.onerror = tx.onabort = r; }); } catch (e) {}
}
function dmPutRaw(key, e) {
  const o = dmAll(), t = dmThread(o, key);
  t.m.push(e);
  t.m.sort((a, b) => a.at - b.at);
  if (t.m.length > DM_MAX) t.m.splice(0, t.m.length - DM_MAX);
  t.at = Date.now();
  dmSaveAll(o);
}
function dmLabel(x) { return x.k ? (x.k === 'voice' ? '\u{1F399}\uFE0F Voice note' : x.k === 'video' ? '\u{1F3AC} Video' : '\u{1F5BC}\uFE0F Photo') : x.s; }
/* A thread entry for something sent; the file is kept for opening. */
function dmMediaOut(key, blob, name, kind) {
  const e = { id: dmNewId(), at: Date.now(), me: 1, k: kind, n: String(name || kind).slice(0, 80), mime: blob.type || '', size: blob.size, st: 'q' };
  dmPutRaw(key, e);
  if (kind !== 'video' && blob.size <= FT_KEEP_MAX) dmFilePut(e.id, blob);
  return { key, id: e.id };
}
/* Something arrived in a friend call: into their thread. */
function dmMediaIn(key, item) {
  const e = { id: dmNewId(), at: Date.now(), me: 0, k: item.kind, n: item.name, mime: item.mime || '', size: item.size || 0 };
  dmPutRaw(key, e);
  if (item.blob && item.kind !== 'video' && item.blob.size <= FT_KEEP_MAX) dmFilePut(e.id, item.blob);
  if (dmOpenKey === key && !document.hidden) dmReadNow(key);
  return e.id;
}
function dmMediaSaved(item) {
  if (!item.dmId) return;
  const o = dmAll();
  for (const t of Object.values(o)) for (const x of t.m) if (x.id === item.dmId) { x.uri = item.uri; x.where = item.where; dmSaveAll(o); return; }
}
function dmMediaBody(key, x) {
  const w = document.createElement('span');
  w.className = 'dm-media';
  const ic = document.createElement('span');
  ic.className = 'dm-media-ic';
  ic.textContent = x.k === 'voice' ? '\u{1F399}\uFE0F' : x.k === 'video' ? '\u{1F3AC}' : '\u{1F5BC}\uFE0F';
  const tx = document.createElement('span');
  tx.className = 'dm-media-tx';
  const b = document.createElement('b');
  b.textContent = x.k === 'voice' ? 'Voice note' : x.k === 'video' ? 'Video' : 'Photo';
  const sm = document.createElement('small');
  sm.textContent = (x.size ? fmtSize(x.size) : '') + (x.me ? (x.st === 'q' ? ' \u00b7 goes in your next call' : '') : (x.where ? ' \u00b7 in ' + x.where : ''));
  tx.append(b, sm);
  w.append(ic, tx);
  const open = document.createElement('button');
  open.className = 'dm-media-open';
  open.textContent = x.k === 'voice' ? '\u25B6' : 'Open';
  open.onclick = () => dmMediaOpen(x);
  if (!(x.me && x.st === 'f')) w.append(open);
  if (x.k === 'voice') {
    const p = document.createElement('button');
    p.className = 'dm-media-open';
    p.textContent = '\u{1F3B5}';
    p.setAttribute('aria-label', 'Use as a sound in calls');
    p.title = 'Use as a sound in calls';
    p.onclick = async () => { const bl = await dmFileGet(x.id); if (bl) soundToPad(bl, x.me ? 'My note' : cleanText(friendName(friendByKey(key))).slice(0, 14)); else toast('Not on this phone any more', 2500); };
    w.append(p);
  }
  return w;
}
async function dmMediaOpen(x) {
  if (x.k === 'voice') {
    const bl = await dmFileGet(x.id);
    if (bl) soundView({ kind: 'voice', url: URL.createObjectURL(bl), own: true, blob: bl, me: x.me, who: x.me ? '' : friendName(friendByKey(dmOpenKey)), name: x.n, mime: x.mime }); else toast('Not on this phone any more', 2500);
    return;
  }
  const bl = await dmFileGet(x.id);
  if (bl) mediaView({ kind: x.k, url: URL.createObjectURL(bl), own: true, blob: bl, uri: x.uri, me: x.me, name: x.n, mime: x.mime });
  else if (x.uri && saverPlugin()) mediaView({ kind: x.k, uri: x.uri, me: x.me, mime: x.mime }); else toast('Not on this phone any more', 2500);
}
/* From the thread: in a call it goes now, else it waits. */
async function dmSendMedia(key, blob, name) {
  const kind = mediaKind(blob.type || '');
  if (kind !== 'photo' && kind !== 'voice') { toast('Photos and voice notes only here', 2500); return; }
  if (blob.size > FT_KEEP_MAX) { toast('That is too big for a text (25 MB at most)', 3000); return; }
  if (dmLinked(key)) { await sendMedia(blob, name); return; }
  dmMediaOut(key, blob, name, kind);
  toast('\u{1F552} It goes in your next call with ' + friendName(friendByKey(key)), 3500);
}
async function dmFlushMedia(key) {
  if (dmFlushing) return;
  dmFlushing = true;
  try {
    const t = dmAll()[key];
    for (const x of (t ? t.m : []).filter(y => y.me && y.k && y.st === 'q')) {
      if (!dmLinked(key)) break;
      /* Already on its way in this call: it finds the link again by itself. */
      if (mediaOut.some(q => q.dm && q.dm.id === x.id)) continue;
      const bl = await dmFileGet(x.id);
      if (!bl) { const o = dmAll(); const y = o[key].m.find(z => z.id === x.id); if (y) { y.st = 'f'; dmSaveAll(o); } continue; }
      await sendMedia(bl, x.n, { key, id: x.id });
    }
  } finally { dmFlushing = false; }
}
/* A voice note from the thread: the plain voice, up to a minute; tap the
   microphone again to stop. */
async function dmRecToggle() {
  if (dmRec) { dmRecStop(); return; }
  if (typeof MediaRecorder === 'undefined') { pop('No recording here', 'This browser cannot record.', 'err'); return; }
  if (micTesting || recSession) { toast('The microphone is busy', 2500); return; }
  const key = dmOpenKey;
  micTesting = true;
  try { await acquireMic(); } catch (e) { micTesting = false; toast(micBlockedText(), 4000); micPolicy(); return; }
  const ctx = audio();
  if (!ctx) { micTesting = false; setTimeout(micPolicy, 0); return; }
  const src = ctx.createMediaStreamSource(micRaw), g = ctx.createGain(), dest = ctx.createMediaStreamDestination();
  g.gain.value = micGain / 100;
  src.connect(g);
  g.connect(dest);
  const chunks = [];
  let mr;
  /* The thread was left while the microphone opened. */
  if (document.hidden || dmOpenKey !== key) { micTesting = false; setTimeout(micPolicy, 0); return; }
  try { mr = new MediaRecorder(dest.stream); } catch (e) { micTesting = false; setTimeout(micPolicy, 0); return; }
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.start(500);
  dmRec = { mr, chunks, src, g, key, start: Date.now() };
  const b = $('dmMic');
  b.classList.add('rec');
  dmRec.tick = setInterval(() => {
    const s = Math.floor((Date.now() - dmRec.start) / 1000);
    b.textContent = '\u23F9 ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    if (s >= 60) dmRecStop();
  }, 250);
  b.textContent = '\u23F9 0:00';
  buzz(15);
}
/* left: the thread or GirGir was left while it recorded. It stops there, and nothing is
   sent without asking. */
function dmRecStop(left) {
  const r = dmRec;
  dmRec = null;
  if (!r) return;
  clearInterval(r.tick);
  const b = $('dmMic');
  if (b) { b.classList.remove('rec'); b.textContent = '\u{1F399}\uFE0F'; }
  const ms = Date.now() - r.start;
  r.mr.onstop = () => {
    try { r.src.disconnect(); r.g.disconnect(); } catch (e) {}
    micTesting = false;
    setTimeout(micPolicy, 0);
    if (ms < 700 || !r.chunks.length) return;
    const blob = new Blob(r.chunks, { type: (r.mr.mimeType || 'audio/webm').split(';')[0] });
    const go = () => dmSendMedia(r.key, blob, 'Voice note.' + (/mp4|aac/.test(blob.type) ? 'm4a' : 'webm'));
    if (left) dmRecAsk(r.key, ms, go); else go();
  };
  try { r.mr.stop(); } catch (e) { micTesting = false; }
}
/* Waiting 3 days with nobody to hand it to: it did not reach them (the
   sender is told once, gently, and can send again). */
function dmExpire() {
  const o = dmAll(), lim = Date.now() - DM_FAIL_MS, by = {};
  let n = 0;
  for (const g of friendsLoad()) {
    const t = o[g.key];
    if (!t) continue;
    for (const x of t.m) if (x.me && (x.st === 'q' || x.st === 's') && (x.rt || x.at) < lim) { x.st = 'f'; by[g.key] = (by[g.key] || 0) + 1; n++; }
  }
  if (!n) return;
  dmSaveAll(o);
  glog('dm', n + ' did not reach them in 3 days');
  const keys = Object.keys(by);
  const names = keys.map(k => friendName(friendByKey(k))).join(', ');
  const show = () => {
    if (timedNow || ringIn || ringOut) { setTimeout(show, 15000); return; }
    timedCard('\u{1F4AC} Did not reach ' + names, n + (n === 1 ? ' message' : ' messages') + ' waited 3 days and never arrived. Their phone may be off.', [{ label: 'Send again', value: 'again', primary: true }, { label: 'OK', value: 'ok' }], 12000, 'ok', true)
      .then(v => { if (v === 'again') keys.forEach(dmResend); });
  };
  setTimeout(show, 1500);
}
function dmResend(key) {
  const o = dmAll(), t = o[key];
  if (!t) return;
  let any = false;
  for (const x of t.m) if (x.me && x.st === 'f') { x.st = 'q'; x.rt = Date.now(); any = true; }
  if (!any) return;
  dmSaveAll(o);
  const g = friendByKey(key);
  if (!g) return;
  if (dmLinked(key)) dmFlushCall();
  else if (dmCanAway(g)) {
    dmSync(g, 20000);
    t.m.filter(x => x.me && !x.k && x.st === 'q').slice(-5).forEach(x => dmWake(g, x));
  }
  glog('dm', 'sent again');
}
setTimeout(dmExpire, 6000);

/* Settings: Texts. */
function dmSettingsPaint() {
  const sw = $('togDmAway');
  if (sw) sw.setAttribute('aria-pressed', String(dmAway()));
  const keep = localStorage.getItem(DM_KEEP_KEY) === 'all' ? 'all' : '30';
  document.querySelectorAll('#dmKeepChips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === keep)));
}
function dmExport() {
  const o = dmAll();
  const out = [];
  for (const g of friendsLoad()) {
    const t = o[g.key];
    if (!t || !t.m.length) continue;
    out.push('== ' + friendName(g) + ' ==');
    for (const x of t.m) {
      const d = new Date(x.at);
      out.push('[' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' + chatClock(x.at).replace(/^.* /, '') + '] ' + (x.me ? 'You' : friendName(g)) + ': ' + dmLabel(x));
    }
    out.push('');
  }
  if (!out.length) { toast('No texts yet', 2000); return; }
  backupWrite(new Blob([out.join('\n')], { type: 'text/plain' }), 'GirGir texts ' + new Date().toISOString().slice(0, 10) + '.txt', 'text/plain')
    .then(where => { if (where) toast('\u{1F4E4} Texts saved: ' + where, 3000); });
}
function dmInit() {
  const card = document.querySelector('#sheet .sheet-card');
  if (card && !$('togDmAway')) {
    const h = document.createElement('h3');
    h.className = 'sub';
    h.textContent = 'Texts';
    const sw = document.createElement('button');
    sw.className = 'sw';
    sw.id = 'togDmAway';
    sw.innerHTML = '<span class="sw-text"><b>\u{1F4AC} Texts when not in a call</b><span>Friends can leave you a text, and yours reach them. Locked: only you two can read it.</span></span><span class="sw-knob" aria-hidden="true"></span>';
    sw.onclick = () => dmAwaySet(!dmAway());
    const keep = document.createElement('div');
    keep.className = 'dm-keep';
    keep.innerHTML = '<span>\u{1F5C2}️ Keep texts</span><span class="dm-keep-chips" id="dmKeepChips" role="group" aria-label="Keep texts"><button data-v="30">30 days</button><button data-v="all">Always</button></span>';
    keep.querySelectorAll('button').forEach(b => b.onclick = () => { try { localStorage.setItem(DM_KEEP_KEY, b.dataset.v); } catch (e) {} dmSettingsPaint(); if (b.dataset.v === '30') dmPrune(); });
    const ex = document.createElement('button');
    ex.className = 'btn your-circle';
    ex.id = 'btnDmExport';
    ex.textContent = '\u{1F4E4} Save my texts as a file';
    ex.onclick = dmExport;
    card.append(h, sw, keep, ex);
  }
  dmSettingsPaint();
  /* People who had friends before texts came: asked once too. */
  if (!localStorage.getItem(DM_ASKED_KEY) && friendsLoad().length) setTimeout(dmAskOnce, 9000);
}
dmInit();

