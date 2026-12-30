/* ---------------- groups ---------------- */

/* More than two phones. The phone that adds someone becomes a hub: each new
   phone links to it with the ordinary two-scan pairing, so the phone joining
   needs nothing new, and the first link carries on exactly as before.

   The hub mixes for every link separately: its own microphone plus every
   other link's incoming voice, never the listener's own, so nobody hears
   themselves back. Morse, pings and long range are passed on the same way.
   A phone that is a member of one hub can be a hub for others; the links
   form a tree, so nothing loops. */
const GROUP_MAX = 5;
const RELAY_TYPES = new Set(['padgift', 'padgot', 'mword', 'mbreak', 'mclear', 'ping', 'note', 'noteoff', 'nbend', 'gbuzz', 'gbz', 'gbzwin', 'gq', 'gans', 'gres', 'gend', 'gset', 'ghi', 'gro', 'gpick', 'gtile', 'gpz', 'gover', 'tg', 'loc', 'txt', 'trep', 'fstart', 'fchunk', 'fend', 'prof', 'avwant', 'avpic', 'fx', 'loop', 'snd', 'sndwant', 'padhit', 'sndkept', 'react', 'sos', 'sosre']);

function cleanList(v) {
  return clipText(cleanText(v), 40, 160).trim();
}

function joinedExtras() { return extras.filter(x => x.joined); }
function primaryUp() { return !!(pc && dc && dc.readyState === 'open'); }
function anyLinkOpen() {
  return primaryUp() || extras.some(x => x.dc && x.dc.readyState === 'open');
}

function sendTo(x, obj) {
  napNote(obj);
  if (x.dc && x.dc.readyState === 'open') {
    try { x.dc.send(JSON.stringify(obj)); return true; } catch (e) { /* closing */ }
  }
  return false;
}
/* How many links took it. */
function sendAll(obj) {
  let n = sendCtl(obj) ? 1 : 0;
  extras.forEach(x => { if (sendTo(x, obj)) n++; });
  return n;
}

/* Passes a message on to every link but the one it came from, naming who
   sent it. A relayed ping gets its own id, so the acks it draws are not
   mistaken for replies to this phone's own pings. */
function relay(from, m) {
  if (m.one) return;
//#wifi
  if (!extras.length) return;
//#cell
  if (!extras.length || house) return;
//#both
  const out = Object.assign({}, m);
  out.from = cleanList(m.from) || (from === 'p' ? peerName : from.name) || '';
  if (out.t === 'ping') out.id = 'r' + (++relaySeq);
  if (from !== 'p') sendCtl(out);
  extras.forEach(x => { if (x !== from && x.joined) sendTo(x, out); });
}

/* Who is talking, as heard down one link: everyone except that link. */
function talkersFor(skip) {
  const names = [];
  let any = false;
  if (live) { any = true; names.push(myName); }
  if (skip !== 'p' && remoteLive) { any = true; names.push(peerTalker || peerName); }
  extras.forEach(x => {
    if (x !== skip && x.joined && x.live) { any = true; names.push(x.talker || x.name); }
  });
  return { live: any, who: cleanList(names.filter(Boolean).join(', ')) };
}

function sendMicState() {
//#cell
  if (house) { extras.forEach(x => sendTo(x, { t: 'mic', live })); return; }
//#both
  if (!extras.length) { sendCtl({ t: 'mic', live }); return; }
  sendCtl(Object.assign({ t: 'mic' }, talkersFor('p')));
  extras.forEach(x => sendTo(x, Object.assign({ t: 'mic' }, talkersFor(x))));
}

/* The status line names whoever is talking when it knows. */
function remoteTalkers() {
  const names = [];
  if (remoteLive) names.push(peerTalker || peerName);
  joinedExtras().forEach(x => { if (x.live) names.push(x.talker || x.name); });
  return { any: remoteLive || joinedExtras().some(x => x.live), who: cleanList(names.filter(Boolean).join(', ')) };
}

function groupCount() {
  return 1 + (primaryUp() ? 1 : 0) + joinedExtras().length;
}
function sendGroup() {
//#cell
  if (house) return;
//#both
  sendAll({ t: 'group', size: groupCount() });
}

/* ----- circles: one per person, ringed by their voice ----- */

/* With three or more phones the two level bars give way to a circle per
   person: their initial on a colour of their own, and a ring that swells
   with their voice. The hub can measure every voice; members cannot, since
   they get one mixed stream, so the hub sends them the list of people and
   about ten level readings a second. */
const RING_COLORS = ['#e07a5f', '#f2cc8f', '#81b29a', '#7aa5d8', '#c38fd6', '#e9a3b5', '#6cc4c4', '#d4a373'];
let roster = null, lvMap = {}, onSet = new Set(), lvTimer = 0;
const lvBuf = new Uint8Array(256);

/* The first thing a reader sees: a letter in any script, or a whole emoji
   (flags, skin tones and family sequences included). */
function initialOf(name, fallback) {
  const g = graphemes(cleanText(name))[0];
  if (!g) return fallback;
  const up = g.toUpperCase();
  return graphemes(up).length === 1 ? up : g;
}

/* The people to draw, or null when there is no link to draw. */
function circlePeople() {
//#cell
  if (house) return houseCircles();
//#both
  if (joinedExtras().length) {
    const list = [{ id: 'h', name: myName, me: true }];
    if (primaryUp()) list.push({ id: 'p', name: peerName });
    joinedExtras().forEach(x => list.push({ id: 'x' + x.id, name: x.name, x, away: !!x.away }));
    return list;
  }
  if (roster && roster.people.length >= 3) {
    return roster.people.map(p => ({ id: p.id, name: p.name, me: p.id === roster.you }));
  }
  /* Two phones: you first on each screen, but colours by role - the phone
     that created the channel takes the first colour - so both phones agree
     on who is which colour. */
  if (pc) {
    return [
      { id: 'me', name: myName, me: true, ci: amOfferer ? 0 : 1 },
      { id: 'them', name: peerName, ci: amOfferer ? 1 : 0 }
    ];
  }
  return null;
}

/* Levels as the hub measures them, 0 to 1, and who has their mic open. */
function hubLevels() {
  const lv = {}, on = [];
  const read = an => an ? Math.min(1, levelOf(an, lvBuf) * 4) : 0;
  lv.h = live ? read(micAnalyser) : 0;
  if (live) on.push('h');
  if (primaryUp()) { lv.p = read(hub && hub.pAn); if (remoteLive) on.push('p'); }
  joinedExtras().forEach(x => { lv['x' + x.id] = read(x.an); if (x.live) on.push('x' + x.id); });
  return { lv, on };
}

function sendRoster() {
//#cell
  if (house) return;
//#both
  if (!hub && !extras.length) {
    /* Back to two phones: tell the one left, so it drops its circles. */
    sendCtl({ t: 'roster', you: 'p', people: [] });
    return;
  }
  const people = [{ id: 'h', name: myName }];
  if (primaryUp()) people.push({ id: 'p', name: peerName });
  joinedExtras().forEach(x => people.push({ id: 'x' + x.id, name: x.name }));
  sendCtl({ t: 'roster', you: 'p', people });
  joinedExtras().forEach(x => sendTo(x, { t: 'roster', you: 'x' + x.id, people }));
}

function startLevels() {
//#cell
  /* In a group every phone hears, and measures, everyone itself: these levels were
     thrown away, ten a second to each person, and kept every radio awake (30 December). */
  if (house) return;
//#both
  if (lvTimer) return;
  let said = true;
  lvTimer = setInterval(() => {
    if (!joinedExtras().length) { stopLevels(); return; }
    if (!anyTalk() && !said) return;
    said = anyTalk();
    const { lv, on } = hubLevels();
    const l = {};
    Object.keys(lv).forEach(k => { l[k] = Math.round(lv[k] * 100); });
    sendAll({ t: 'lv', l, on });
  }, 100);
}
function stopLevels() { clearInterval(lvTimer); lvTimer = 0; }

function takeRoster(m) {
  const people = Array.isArray(m.people) ? m.people.slice(0, 12).map(p => ({
    id: String(p && p.id || '').slice(0, 8), name: cleanName(p && p.name)
  })) : [];
  roster = people.length >= 3 ? { you: String(m.you || '').slice(0, 8), people } : null;
  if (!roster) { lvMap = {}; onSet = new Set(); }
  renderGroup();
}

function takeLevels(m) {
  lvMap = (m.l && typeof m.l === 'object') ? m.l : {};
  onSet = new Set(Array.isArray(m.on) ? m.on.map(String) : []);
}

/* ----- The call screen as one picture (Wi-Fi 0.99, 5G 0.46) -----
   Every phone shows the same call screen, scaled: the circles, the link
   line and the console shrink together (--ck, CSS zoom) until Pulse has
   the share of the height it has on the owner's phone (about 35%), and
   never more than the width allows. Taller phones keep full size and give
   Pulse the rest. Measured, not polled: when the view changes size. */
var CALL_SHARE = 0.355, callFitK = 1, bandK = 1;
/* The two bars keep one size on every screen of a call (owner, 28 December).
   The size comes from the phone; a keyboard that shortens the page (the
   Android app) does not change it, so it waits while someone types. */
var barHold = 0;
function barSize() {
  const b = document.body, m = q => matchMedia(q).matches;
  if (b.classList.contains('typing') || b.classList.contains('qr-on') || Date.now() < barHold) return;
  const s = m('(max-width: 379px), (max-height: 700px), (orientation: portrait) and (min-width: 600px) and (min-aspect-ratio: 4/5) and (max-width: 900px)');
  b.classList.toggle('bar-s', s);
  b.classList.toggle('bar-t', m('(min-width: 600px) and (max-aspect-ratio: 4/5)'));
  b.classList.toggle('bar-l', !s && m('(min-width: 600px) and (max-aspect-ratio: 4/5), (orientation: landscape) and (min-width: 900px) and (min-height: 561px)'));
}
barSize();
addEventListener('resize', barSize);
/* Half the height while a keyboard is up, or on a very short page (owner, 29
   December); the keys morph there and back. Never under a finger. */
var barMost = { w: 0, h: 0 }, barTightT = 0;
function barTight() {
  const b = document.body, vv = window.visualViewport;
  if (b.classList.contains('qr-on') || (vv && vv.scale > 1.02)) return;
  const w = innerWidth, h = Math.round(vv ? vv.height : innerHeight), on = b.classList.contains('bar-half');
  if (barMost.w !== w) barMost = { w, h };
  barMost.h = Math.max(barMost.h, h);
  const typing = b.classList.contains('typing');
  const half = (typing && barMost.h - h > 100) || (h < 480 && h > w) || (typing && h < 480);
  if (half === on) return;
  const bar = $('cdBar');
  clearTimeout(barTightT);
  if (bar && bar.matches(':active')) { barTightT = setTimeout(barTight, 200); return; }
  b.classList.toggle('bar-half', half);
  if (!bar || !bar.offsetParent) return;
  bar.querySelectorAll('.cd-face, .cd-tface, .cb2.end svg').forEach(e => barAnim(e, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 0, transform: 'scale(.7)', offset: .25 }, { opacity: 1, transform: 'none' }], 280));
}
if (window.visualViewport) window.visualViewport.addEventListener('resize', barTight);
addEventListener('resize', barTight);
function callFit() {
  const v = ui.views && ui.views.live, st = $('stage');
  if (!v || v.hidden || !st) return;
  if (v.classList.contains('morse-on') || document.body.classList.contains('typing') || document.body.classList.contains('qr-on') || Date.now() < barHold) return;
  const root = document.documentElement;
  /* The band follows the phone's width only: one size on every screen. */
  const bk = Math.floor(Math.min(1, innerWidth / 411) * 50) / 50;
  if (bk !== bandK) { bandK = bk; root.style.setProperty('--bk', String(bk)); circleFold(); }
  if (innerWidth > innerHeight && innerHeight <= 560) {
    if (callFitK !== 1) { callFitK = 1; root.style.removeProperty('--ck'); circleFold(); }
    return;
  }
  const els = ['.linkline', '.console'].map(s => v.querySelector(s)).filter(e => e && e.offsetParent !== null);
  const T = els.reduce((s, e) => s + e.getBoundingClientRect().height, 0);
  if (!T) return;
  const T1 = T / callFitK;
  const P = st.getBoundingClientRect().height - Math.max(0, v.scrollHeight - v.clientHeight);
  let k = (P + T - CALL_SHARE * v.clientHeight) / T1;
  k = Math.max(0.6, Math.min(1, innerWidth / 411, k));
  k = Math.floor(k * 50) / 50;
  if (k === callFitK) return;
  callFitK = k;
  if (k === 1) root.style.removeProperty('--ck'); else root.style.setProperty('--ck', String(k));
  circleFold();
}
if (window.ResizeObserver && ui.views && ui.views.live) {
  let fitRaf = 0;
  new ResizeObserver(() => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(callFit); }).observe(ui.views.live);
}
/* The Morse screen stands still like the others (owner, 28 December): the key
   and its letters are sized to the room there is, so nothing is left to
   scroll. Where the key has a column of its own the styles already fit it. */
function morseFit() {
  const v = ui.views && ui.views.live, k = ui.callKeyer;
  if (!v || !k || v.hidden || k.hidden || !v.classList.contains('clean')) return;
  k.style.zoom = '';
  v.scrollTop = 0;
  if (getComputedStyle(v).display === 'grid') return;
  const base = parseFloat(getComputedStyle(k).zoom) || 1;
  let z = 1;
  for (let i = 0; i < 3; i++) {
    const over = v.scrollHeight - v.clientHeight, h = k.getBoundingClientRect().height;
    if (over <= 0 || !h) break;
    z = Math.max(0.55, z * (h - over - 1) / h);
    k.style.zoom = String(Math.floor(base * z * 100) / 100);
  }
}
if (window.ResizeObserver && ui.views && ui.views.live) {
  let morseRaf = 0;
  new ResizeObserver(() => { cancelAnimationFrame(morseRaf); morseRaf = requestAnimationFrame(morseFit); }).observe(ui.views.live);
}
/* A list of saved things shows its first few (the one in use first) and
   "+N more" to open the rest (0.99 / 0.46). */
function listFold(list, n) {
  const cur = list.querySelector(':scope > .current');
  if (cur && cur !== list.firstElementChild) list.prepend(cur);
  const old = list.querySelector(':scope > .list-more');
  if (old) old.remove();
  const rows = [...list.children];
  const open = list.dataset.open === "1";
  rows.forEach((r, i) => r.classList.toggle('fold-hide', !open && i >= n));
  if (rows.length <= n) return;
  const b = document.createElement('button');
  b.className = 'list-more';
  b.textContent = open ? 'Show less' : '+' + (rows.length - n) + ' more';
  b.setAttribute('aria-expanded', String(open));
  b.onclick = () => { list.dataset.open = open ? "" : "1"; listFold(list, n); };
  list.append(b);
}

/* Not here yet: a hollow, dashed circle; its three dots move while you are alone. */
function waitSeat(d, face) {
  const dots = document.createElement('span');
  dots.className = 'pp-dots';
  dots.setAttribute('aria-hidden', 'true');
  dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  d.classList.add('wait');
  face.append(dots);
}
function renderGroup() {
  if (gdDrawLater()) return;
  gdDrawT = 0;
  requestAnimationFrame(paintBand);
  hapPaint();
  const row = ui.groupRow;
  const list = circlePeople();
  row.hidden = !list;
  ui.meters.hidden = !!list;
  row.innerHTML = '';
  updateNames();
  const viewBtn = $('btnPeopleView');
  if (viewBtn) viewBtn.hidden = true;
  if (!list) return;
  /* One fixed box: the circles shrink as people join, so up to 20 fit
     without scrolling; more scroll inside it. Or a list, if chosen. */
  const n = list.length;
  row.classList.toggle('duo', n === 2);
  row.dataset.size = n <= 2 ? 'xl' : n <= 4 ? 'l' : n <= 10 ? 'm' : 's';
  /* The list view is off for now (owner): circles only. */
  const asList = false;
  row.classList.toggle('as-list', asList);
  if (viewBtn) {
    viewBtn.setAttribute('aria-pressed', String(asList));
    viewBtn.setAttribute('aria-label', asList ? 'Show people as circles' : 'Show people as a list');
  }
  list.forEach((p, i) => {
    const d = document.createElement('div');
//#wifi
    d.className = 'pp' + (p.me ? ' me' : '');
//#cell
    d.className = 'pp' + (p.me ? ' me' : '') + (p.away ? ' away' : '');
//#both
    d.dataset.id = p.id;
    /* By place in the hub's list, which every phone gets in the same order:
       the same colour for a person on every screen, and no two alike. */
    d.style.setProperty('--c', RING_COLORS[(p.ci != null ? p.ci : i) % RING_COLORS.length]);
    const label = p.me ? (p.name ? p.name + ' (me)' : 'You')
      : (p.name || (list.length === 2 ? 'Them' : 'Phone ' + (i + 1)));
    const ring = document.createElement('span');
    ring.className = 'pp-ring';
    const face = document.createElement('span');
    face.className = 'pp-face';
    avPaint(d, face, p, initialOf(p.name, p.me ? 'Y' : list.length === 2 ? 'T' : String(i + 1)));
    const name = document.createElement('span');
    name.className = 'pp-name';
    /* In its own font and direction, sized to fit; yours is always the first circle. */
    const nf = nameFontOf(p), said = p.name || (p.me ? 'You' : label);
    nameInto(name, said, nf);
    const st = document.createElement('span');
    st.className = 'pp-st';
    /* While they talk, their name turns into a pill with bars that follow the voice
       (owner, 28 December: "inside avatar's box ... as texts or live shapes"). */
    const lit = document.createElement('span'), says = document.createElement('span');
    lit.className = 'pp-live';
    lit.setAttribute('aria-hidden', 'true');
    says.className = 'nl';
    /* A long name takes the bars' place; the ring still shows the voice. */
    if (p.me) nameInto(says, 'Live', 'clean', 36);
    else if (nameInto(says, said, nf, 36).cut) { nameInto(says, said, nf, 60, 0.9); lit.classList.add('nobars'); }
    lit.append(document.createElement('i'), document.createElement('i'), document.createElement('i'), says);
    d.append(ring, face, name, st, lit);
    if (p.member && !p.x) waitSeat(d, face);
    d.setAttribute('aria-label', label);
    if (typeof circleBadges === 'function') circleBadges(d, p);
    setTimeout(paintReplayBadges, 0);
//#wifi
    if (p.x) {
//#cell
    if (p.x || p.member) {
//#both
      const b = document.createElement('button');
      b.className = 'pp-x';
      b.textContent = '×';
//#wifi
      b.setAttribute('aria-label', 'Remove ' + label + ' from the channel');
      b.onclick = () => removeExtra(p.x);
//#cell
      b.setAttribute('aria-label', 'Remove ' + label + (p.member ? ' from the group' : ' from the channel'));
      b.onclick = () => p.member ? houseRemoveAsk(p.member, p.name || label) : removeExtra(p.x);
//#both
      d.append(b);
    }
    row.append(d);
  });
  /* Nobody known yet: an empty seat beside yours. */
  if (n === 1 && list[0].me) {
    const d = document.createElement('div'), face = document.createElement('span'), name = document.createElement('span');
    d.className = 'pp seat';
    d.dataset.id = 'seat';
    face.className = 'pp-face';
    name.className = 'pp-name';
    nameInto(name, 'Waiting', 'clean');
    d.append(face, name);
    waitSeat(d, face);
    row.append(d);
  }
  row.classList.toggle('roll', !!window.girgirNativeVoice);
  circleFold();
  requestAnimationFrame(callFit);
}

const PEOPLE_VIEW_KEY = 'girgir-people-view';
if ($('btnPeopleView')) $('btnPeopleView').onclick = () => {
  prefSet(PEOPLE_VIEW_KEY, prefGet(PEOPLE_VIEW_KEY, 'circles') === 'list' ? 'circles' : 'list');
  renderGroup();
};

/* Whether anyone else is linked right now (the floating talk button shows
   only then): checked every 2 s while a channel is open. */
let linkedTold = null, linkedTimer = 0;
function tellLinked() {
  const on = !!(primaryUp() || joinedExtras().length);
//#cell
  if (on) callTalkSeen();
//#both
  callNote();
  if (on === linkedTold) return;
  linkedTold = on;
  document.dispatchEvent(new CustomEvent('girgir:linked', { detail: { on } }));
}
document.addEventListener('girgir:channel', ev => {
  napClr(linkedTimer);
  if (ev.detail && ev.detail.up) { linkedTimer = napInt(tellLinked, 2000, 10000); tellLinked(); return; }
  linkedTold = false;
  document.dispatchEvent(new CustomEvent('girgir:linked', { detail: { on: false } }));
});

/* Called from the meter loop (18-live.js), fifteen times a second while someone talks. */
/* The tab below the middle key, where a swipe down goes to Pulse (owner, 28 December: "appear when needed or active, also make it
   dynamic to indicate active voice input"): up while this microphone is open or someone
   talks, amber for you and teal for them, its bars the real level, the newest in the
   middle. Flat bars with the microphone open: it is not hearing you. */
var voiceTabS = { who: '', off: 0, at: 0, me: 0, bars: [0, 0, 0] };
function voiceTab(me, them, theyTalk) {
  const b = $('cdPulse'), s = voiceTabS, now = performance.now();
  if (!b) return;
  /* The louder of the two; it changes hands only after a short quiet. */
  if (live && me > 0.08) s.me = now;
  const who = live && (!theyTalk || now - s.me < 900) ? 'me' : theyTalk ? 'them' : '';
  if (who) s.off = now + (who === 'me' ? 700 : 3500);
  const show = who || (now < s.off && channelUp ? s.who : '');
  if (show !== s.who) { s.who = show; b.dataset.who = show; b.classList.toggle('up', !!show); }
  if (!show || now - s.at < 55) return;
  s.at = now;
  const lv = who === 'me' ? me : who ? them : 0;
  s.bars = [Math.max(lv, s.bars[0] * 0.55), s.bars[0], s.bars[1]];
  [2, 1, 0, 1, 2].forEach((k, i) => { b.children[i].style.transform = 'scaleY(' + (0.16 + 0.84 * Math.pow(Math.min(1, s.bars[k]), 0.6)).toFixed(2) + ')'; });
  /* The app's own voice engine keeps the levels to itself: the bars just roll. */
  b.classList.toggle('roll', !!who && !!window.girgirNativeVoice);
}
function updateRings() {
  bandSay();
  if (ui.groupRow.hidden) { voiceTab(0, 0, false); return; }
  let meLv = 0, themLv = 0, theyTalk = false;
  const isHub = joinedExtras().length > 0;
  const mine = isHub ? hubLevels() : null;
  ui.groupRow.querySelectorAll('.pp').forEach(d => {
    const id = d.dataset.id;
    let lv, on;
    if (d.classList.contains('me')) {
      lv = live && micAnalyser ? Math.min(1, levelOf(micAnalyser, lvBuf) * 4) : 0;
      on = live;
    } else if (mine) {
      lv = mine.lv[id] || 0;
      on = mine.on.includes(id);
    } else if (id === 'them') {
      lv = remoteAnalyser ? Math.min(1, levelOf(remoteAnalyser, lvBuf) * 4) : 0;
      on = remoteLive;
    } else {
      lv = (lvMap[id] || 0) / 100;
      on = onSet.has(id);
    }
    /* Written only when it changes: each write redraws the circle. */
    const v = on ? Math.round(lv * 20) / 20 : 0;
    if (d._lv !== v) { d._lv = v; d.style.setProperty('--lv', v); }
    if (d.classList.contains('talking') !== on) d.classList.toggle('talking', on);
    if (on) circleTalk(d);
    if (d.classList.contains('me')) meLv = lv; else if (on) { theyTalk = true; themLv = Math.max(themLv, lv); }
  });
  voiceTab(meLv, themLv, theyTalk);
  /* An open microphone with something to hear is not a quiet call. */
  if (meLv > 0.12 || themLv > 0.12) napTouch();
}

/* ----- Circles: the most important in one fixed row, the rest when the
   row is opened (Wi-Fi 0.99, 5G 0.46) -----
   The row never scrolls or shrinks. As many circles as fit are shown:
   yours first, then whoever talked last; the last place becomes "+N", which
   opens the whole group over the console. Someone hidden who starts talking
   takes the place of whoever has been quiet longest (never yours), so the
   row changes only when it has to. */
var circleAt = {};
var circleShown = [], circlesOpen = false;
function circleSlots(row) {
  const w = row.clientWidth || (row.parentNode && row.parentNode.clientWidth) || 360;
  /* The bell keeps its own place at the end of the row. */
  const bell = $('btnBandPing');
  return Math.max(3, Math.floor((w - (bell && !bell.hidden ? 78 : 24) + 8) / 70));
}
function circlesClose() {
  circlesOpen = false;
  const box = ui.groupRow && ui.groupRow.closest('.people-box');
  if (box) box.classList.remove('open');
  document.removeEventListener('pointerdown', circlesAway, true);
}
function circlesAway(e) {
  if (e.target.closest && e.target.closest('.people-box')) return;
  circlesClose(); circleFold();
}
function circlesOpenSet(on) {
  if (!on) { circlesClose(); circleFold(); return; }
  circlesOpen = true;
  const box = ui.groupRow && ui.groupRow.closest('.people-box');
  if (box) box.classList.add('open');
  setTimeout(() => { if (circlesOpen) document.addEventListener('pointerdown', circlesAway, true); }, 0);
  circleFold();
}
function circleFold() {
  const row = ui.groupRow;
  if (!row) return;
  const all = [...row.querySelectorAll(':scope > .pp')];
  let more = row.querySelector(':scope > .pp-more');
  const k = circleSlots(row);
  const fits = all.length <= k;
  const room = fits ? all.length : k - 1;
  const ids = all.map(d => d.dataset.id);
  const now = Date.now();
  ids.forEach(id => { if (!circleAt[id]) circleAt[id] = now; });
  let keep = circleShown.filter(id => ids.includes(id));
  const me = all.find(d => d.classList.contains('me'));
  if (me) keep = [me.dataset.id].concat(keep.filter(id => id !== me.dataset.id));
  const rest = ids.filter(id => !keep.includes(id)).sort((a, b) => (circleAt[b] || 0) - (circleAt[a] || 0));
  keep = keep.concat(rest).slice(0, room);
  circleShown = keep;
  /* Opened: you first, then whoever talked or joined last. */
  const byNew = ids.filter(id => !me || id !== me.dataset.id).sort((a, b) => (circleAt[b] || 0) - (circleAt[a] || 0));
  all.forEach(d => {
    const i = keep.indexOf(d.dataset.id);
    d.classList.toggle('folded', i < 0);
    d.style.order = circlesOpen ? (d === me ? 0 : 1 + byNew.indexOf(d.dataset.id)) : i < 0 ? 100 : i;
  });
  if (fits) { if (more) more.remove(); if (circlesOpen) circlesClose(); return; }
  if (!more) {
    more = document.createElement('button');
    more.className = 'pp-more';
    more.onclick = e => { e.stopPropagation(); circlesOpenSet(!circlesOpen); };
    row.append(more);
  }
  more.style.order = circlesOpen ? 200 : 99;
  more.innerHTML = '';
  const face = document.createElement('span');
  face.className = 'pm-face';
  face.textContent = circlesOpen ? '\u25B4' : '+' + (all.length - room);
  const name = document.createElement('span');
  name.className = 'pm-name';
  nameInto(name, circlesOpen ? 'Less' : 'All ' + all.length, 'clean');
  more.append(face, name);
  more.setAttribute('aria-expanded', String(circlesOpen));
  more.setAttribute('aria-label', circlesOpen ? 'Show fewer people' : 'Show all ' + all.length + ' people');
}
function circleTalk(d) {
  const id = d.dataset.id;
  circleAt[id] = Date.now();
  if (circlesOpen || !d.classList.contains('folded')) return;
  const row = ui.groupRow;
  const quiet = circleShown.filter(x => {
    const e = [...row.querySelectorAll(':scope > .pp')].find(n => n.dataset.id === x);
    return e && !e.classList.contains('me') && !e.classList.contains('talking');
  });
  if (!quiet.length) return;
  quiet.sort((a, b) => (circleAt[a] || 0) - (circleAt[b] || 0));
  circleShown[circleShown.indexOf(quiet[0])] = id;
  circleFold();
}
window.addEventListener('resize', () => { if (ui.groupRow && !ui.groupRow.hidden) circleFold(); });

