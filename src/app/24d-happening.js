/* ---- what is going on elsewhere in the call (owner, 29 December) ----
   Something from a friend that is not on this screen (a text, a photo, Morse, music,
   a game that wants people, your turn) opens as a bubble under their avatar, then
   waits as a symbol in one tab that grows out of Hold to talk. Both take you to it. Nothing moves you off
   the screen you are on. hapAdd() tells of it, hapPaint() draws (call it freely). */
const HAP_ART = {
  cards: '<rect x="7" y="9" width="13" height="19" rx="3" fill="#3f78d6" stroke="#0a0e11" stroke-width="1.5" transform="rotate(-14 13 28)"/><rect x="16" y="8" width="13" height="19" rx="3" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5" transform="rotate(12 22 27)"/><path transform="rotate(12 22 27)" fill="#d3182e" d="M22.5 21.5c-3-2.3-4.3-3.6-4.3-5.2 0-2.4 3.2-3 4.3-.8 1.1-2.2 4.3-1.6 4.3.8 0 1.6-1.3 2.9-4.3 5.200z"/>',
  dice: '<rect x="8" y="8" width="20" height="20" rx="5" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5" transform="rotate(-10 18 18)"/><g fill="#d3182e" transform="rotate(-10 18 18)"><circle cx="13" cy="13" r="2"/><circle cx="23" cy="13" r="2"/><circle cx="18" cy="18" r="2"/><circle cx="13" cy="23" r="2"/><circle cx="23" cy="23" r="2"/></g>',
  marble: '<circle cx="18" cy="18" r="10.5" fill="#ffb35a" stroke="#0a0e11" stroke-width="1.5"/><path d="M10 21c4-7 9 1 16-6-1 9-10 13-16 6z" fill="#c2461f"/><circle cx="14.5" cy="13" r="2.6" fill="#fff" opacity=".85"/>',
  word: '<path d="M8 9h20a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H17l-6 5v-5H8a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5"/><g fill="#7a4fd0"><circle cx="12" cy="17" r="2.1"/><circle cx="18" cy="17" r="2.1"/><circle cx="24" cy="17" r="2.1"/></g>',
  ask: '<circle cx="18" cy="18" r="11.5" fill="#fffdf6" stroke="#0a0e11" stroke-width="1.5"/><path d="M14.5 15c0-4.5 7-4.5 7-.3 0 2.8-3.4 2.9-3.4 5.6" fill="none" stroke="#d3182e" stroke-width="2.6" stroke-linecap="round"/><circle cx="18.1" cy="24.6" r="1.7" fill="#d3182e"/>'
};
const HAP_OF = { carioca: 'cards', jak: 'marble', ludo: 'dice', word: 'word' };
const HAP_IC = {
  at: '<circle class="ln" cx="18" cy="18" r="4.5"/><path class="ln" d="M22.5 13.5v6a3.5 3.5 0 0 0 7 0V18A11.5 11.5 0 1 0 24.5 27.5"/>',
  text: '<path class="ln" d="M7 9h22v15H17l-6 6v-6H7z"/>',
  photo: '<rect class="ln" x="6" y="11" width="24" height="17" rx="4"/><path class="ln" d="M13 11l2-4h6l2 4"/><circle class="ln" cx="18" cy="19.5" r="4.5"/>',
  file: '<path class="ln" d="M10 5h11l6 6v20H10zM21 5v6h6"/>',
  voice: '<rect class="ln" x="14" y="5" width="8" height="15" rx="4"/><path class="ln" d="M9 17a9 9 0 0 0 18 0M18 26v5"/>',
  loc: '<path class="ln" d="M18 31c7-8 9-11 9-15a9 9 0 0 0-18 0c0 4 2 7 9 15z"/><circle class="ln" cx="18" cy="16" r="3"/>',
  morse: '<path class="ln fat" d="M6 18h.01M14 18h.01M22 18h8"/>'
};
const HAP_C = { game: '#ff5fa2', join: '#ff5fa2', music: '#b68cff', morse: '#f2a93b' };
/* Playing and Morse are over this long after the last note or word: no tab to nowhere. */
const HAP_OVER = { music: 15000, morse: 30000 };
var hapL = [], hapEl = null, hapT = 0, hapMine = false, hapBub = null, hapBubT = 0, hapSkip = '', hapNo = '', hapJoin = '', hapBubAt = 0, hapNext = null, hapLiveT = 0;
/* {ic, t, me} of the game I am in, or null. */
function gameTurn() {
  if (!game || !channelUp) return null;
  if (game.kind === 'tg') { const o = tables && tables.turn(); return o && { ic: HAP_OF[o.g], t: o.t, me: o.me, s: o.say }; }
  if (game.kind === 'buzz') return { ic: 'ask', t: game.phase === 'open' && !game.mine ? 'Buzz!' : 'Buzzer', me: game.phase === 'open' && !game.mine && !game.host };
  if (game.phase === 'over' || game.lost) return null;
  if (game.phase === 'pick') { const p = game.P.get(game.turn), me = game.turn === gameId; return { ic: 'ask', t: me ? 'Your pick' : (p ? p.n : 'Someone') + ' picks', me }; }
  const me = game.phase === 'ask' && game.pick < 0 && gameAlive();
  return { ic: 'ask', t: me ? 'Answer now' : 'Trivia', me };
}
/* On the screen of the call, not on the call screen or the main page. */
function hapInside() {
//#cell
  if (phone && !phone.min) return false;
//#both
  return !callAside && !ui.views.live.hidden;
}
function hapSeen(k) {
  if (k === 'tell' || !hapInside()) return false;
  const morse = ui.views.live.classList.contains('morse-on');
  if (k === 'morse') return morse;
  if (morse) return false;
  return stg.tab === (k === 'music' ? 'music' : k === 'game' || k === 'join' ? 'games' : 'clips');
}
/* o: {k, who, key, t: the words of its row on the call screen, s: the bubble's, ic or em, it}. The same key
   again only says it anew. */
function hapAdd(o) {
  if (!channelUp || hapSeen(o.k)) return false;
  const was = hapL.find(x => x.key === o.key);
  o.at = Date.now();
  hapL = hapL.filter(x => x.key !== o.key);
  hapL.push(o);
  if (hapL.length > 30) hapL.shift();
  hapPaint();
  if (!(o.k === 'music' && was)) hapSay(o);
  return true;
}
function hapList() {
  const now = Date.now(), g = gameTurn(), j = !g && tables && tables.invite ? tables.invite() : null;
  hapL = hapL.filter(o => !hapSeen(o.k) && !(HAP_OVER[o.k] && (now - o.at > HAP_OVER[o.k] || !hapWho(o))));
  /* What names me goes before the rest. */
  const r = hapL.slice().reverse(), l = r.filter(o => o.you).concat(r.filter(o => !o.you));
  if (j && anyLinkOpen() && j.id !== hapNo && !hapSeen('join')) l.unshift({ k: 'join', key: 'j' + j.id, id: j.id, who: j.who, ic: HAP_OF[j.g], t: 'Join ' + j.who, s: 'wants to play ' + j.name, go: 'Join' });
  if (g && !hapSeen('game')) {
    const o = { k: 'game', key: 'g' + g.t, me: g.me, ic: g.ic, t: g.t, s: g.s, go: 'Play' };
    if (hapSkip !== o.key) l[g.me ? 'unshift' : 'push'](o); else hapSkip = o.key;
    if (hapSkip && hapSkip !== o.key) hapSkip = '';
  }
  return l;
}
function hapPic(o) { return o.em ? '<i>' + o.em + '</i>' : '<svg viewBox="4 4 28 28" aria-hidden="true">' + (HAP_ART[o.ic] || HAP_IC[o.ic] || HAP_IC.text) + '</svg>'; }
/* Where the tab is now: [parent, before this, kind]. */
function hapAt() {
  if (callAside) { const s = $('callStrip'); return s && [s, s.lastChild, 'sm']; }
//#cell
  if (phone && !phone.min) { const k = phone.st === 'talk' && document.querySelector('#phone .ph-keys'); return k && [k.parentNode, k, 'row']; }
//#both
  return ui.views.live.hidden ? null : [$('cdTalk').parentNode, null, 'tab'];
}
function hapPaint() { if (!hapT) hapT = setTimeout(hapPaintNow, 0); }
function hapPaintNow() {
  hapT = 0;
  if (!channelUp) hapL = [];
  const l = channelUp ? hapList() : [], o = l[0], at = o && hapAt();
  /* Whose turn it is changed to me. */
  const g = gameTurn(), mine = !!(g && g.me);
  if (mine && !hapMine && !hapSeen('game')) {
    /* The tables buzz on a turn by themselves; the others say it here. */
    if (game.kind !== 'tg' || g.ic === 'word') gameFeel(18);
    hapSay({ k: 'game', who: g.t, ic: g.ic, s: g.s || 'It is waiting for you', go: 'Play', key: 'turn' });
  }
  hapMine = mine;
  const j = o && l.find(x => x.k === 'join');
  if (j && j.id !== hapJoin) { hapJoin = j.id; buzz(20); hapSay(j); }
  if (hapBub && (hapSeen(hapBub._o.k) || (hapBub._ph !== '' && (hapBub._ph ? hapInside() || callAside : !hapInside())) ||
    (hapBub._o.k === 'join' && !(j && j.id === hapBub._o.id)) || (hapBub._o.k === 'game' && !mine))) hapHush();
  document.querySelectorAll('.pp.hap-on').forEach(e => { if (!o || e.dataset.id !== hapWho(o)) e.classList.remove('hap-on'); });
  if (!at) { clearInterval(hapLiveT); hapLiveT = 0; if (hapEl) hapEl.remove(); return; }
  const c = HAP_C[o.k] || '#9be15d', face = hapWho(o), p = face && ui.groupRow.querySelector('.pp[data-id="' + CSS.escape(face) + '"]');
  if (p) { p.classList.add('hap-on'); p.style.setProperty('--hk', c); }
  if (!hapEl) {
    hapEl = document.createElement('button');
    hapEl.type = 'button';
    hapEl.innerHTML = '<span class="hp-ic"></span><span class="hp-t"></span><em></em>';
    hapDrag(hapEl, () => hapGo(hapEl._o), () => hapDrop(hapEl._o));
  }
  const quiet = o.k === 'game' && !o.me, cls = 'hap ' + at[2] + (quiet ? ' calm' : '') + (o.k === 'game' && o.me ? ' me' : '');
  const words = o.t, n = l.length > 1 ? '+' + (l.length - 1) : '', sig = [o.key, o.ic, o.em, words].join('|');
  if (hapEl.className !== cls) hapEl.className = cls;
  hapEl.style.setProperty('--hk', c);
  if (hapEl._sig !== sig) {
    const other = hapEl._o && hapEl._o.key !== o.key && hapEl.isConnected;
    hapEl._sig = sig;
    hapEl.children[0].innerHTML = hapPic(o);
    hapEl.children[1].textContent = words;
    if (other) barAnim(hapEl.children[1], [{ transform: 'translateY(9px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200);
  }
  hapEl._o = o;
  if (hapEl.children[2].textContent !== n) hapEl.children[2].textContent = n;
  hapEl.setAttribute('aria-label', (o.k === 'game' || o.k === 'join' ? o.t : o.who + ' ' + (o.say || o.s || '')) + (n ? ', ' + (l.length - 1) + ' more' : '') + '. Opens it');
  if (hapEl.parentNode !== at[0]) {
    at[0].insertBefore(hapEl, at[1]);
    if (at[2] === 'tab') barAnim(hapEl, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 300, { easing: 'cubic-bezier(.3, 1.4, .5, 1)', pseudoElement: '::before' });
    hapWobble(120);
  }
  if (!hapLiveT) hapLiveT = setInterval(() => { hapPaint(); hapWobble(30); }, 4500);
}
/* A little shake of its picture and words every few seconds: it is live. Someone
   else's turn stays still. */
function hapWobble(wait) {
  if (!hapEl || !hapEl.isConnected || document.hidden || hapEl.classList.contains('calm')) return;
  const go = (el, r, y, d) => barAnim(el, [0, -r, r, -r * .7, r * .5, 0].map((a, i) => ({ transform: 'translateY(' + (i % 2 ? -y : 0) + 'px) rotate(' + a + 'deg)' })), 620, { delay: d, easing: 'ease-in-out' });
  go(hapEl.children[0].firstElementChild, 16, 2, wait);
  go(hapEl.children[1], 3, 1.5, wait + 70);
}
/* The circle of the one it came from. */
function hapWho(o) {
  if (!o || o.k === 'game' || o.away) return '';
  const p = (circlePeople() || []).find(x => !x.me && (o.cid ? String(x.id) === String(o.cid) : x.name === o.who));
  return p ? String(p.id) : '';
}
/* A tap opens, a swipe aside puts away. */
function hapDrag(el, tap, away) {
  let x = 0, y = 0, off = false;
  el.addEventListener('pointerdown', e => { e.stopPropagation(); x = e.clientX; y = e.clientY; off = false; });
  el.addEventListener('pointermove', e => {
    if (off || !x) return;
    const dx = e.clientX - x, dy = e.clientY - y;
    if (Math.abs(dx) > 28 || Math.abs(dy) > 28) { off = true; x = 0; buzz(6); away(dx, dy); }
  });
  ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, () => { x = 0; }));
  el.addEventListener('click', () => { if (off) { off = false; return; } tap(); });
}
function hapDrop(o) {
  if (!o) return;
  if (o.k === 'join') hapNo = o.id; else if (o.k === 'game') hapSkip = o.key; else hapL = hapL.filter(x => x.key !== o.key);
  hapPaint();
}
/* ---- the bubble ----
   Everything that someone does reaches you in this one look (owner, 29 December: "how
   notifications should look like, make them fleeting"): hapTell(who, what, more) for what
   needs no way back, hapAdd() for what does. In the call it points at their avatar, on
   other pages it sits at the top. more: {em, c: colour, go: a key's word, run: what the
   key does (gets their circle's id), must: a plain notice when a bubble cannot show}. */
function hapTell(who, what, more) {
  const o = Object.assign({ k: 'tell', key: 'tell', who: who || 'Someone', s: what }, more);
  if (hapBub && hapBub._o.who === o.who && hapBub._o.s === o.s) { clearTimeout(hapBubT); hapBubT = setTimeout(hapEnd, 3500); return; }
  /* What was just said stays long enough to read. */
  if (hapBub && hapBub._o.k !== 'tell' && Date.now() - hapBubAt < 2500) { hapNext = o; return; }
  if (!hapSay(o) && o.must) toast((o.em ? o.em + ' ' : '') + o.who + ': ' + o.s, 3500, o.run && (() => o.run('')));
}
function hapEnd() {
  const o = hapNext;
  hapNext = null;
  hapHush();
  if (o) hapTell(o.who, o.s, o);
}
function hapHush() {
  clearTimeout(hapBubT);
  const b = hapBub;
  hapBub = null;
  if (!b) return;
  const a = barAnim(b, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) scale(.96)', opacity: 0 }], 150);
  if (a) a.onfinish = () => b.remove(); else b.remove();
}
function hapSay(o) {
  hapHush();
//#cell
  const onPhone = !!(phone && !phone.min && phone.st === 'talk');
//#wifi
  const onPhone = false;
//#both
  const onTop = !onPhone && !hapInside();
  if (document.hidden || (onTop && o.k !== 'tell') || sosAskT) return false;
  /* On the table with cards to play, or a keyboard on a small phone: the tab is enough. */
  if (!onPhone && hapSeen('game') && hapMine) return false;
  const v = window.visualViewport, high = document.body.classList.contains('typing') && v ? v.height : innerHeight;
  if (high < 420 || document.body.classList.contains('qr-on')) return false;
  ui.toast.hidden = true;
  const b = document.createElement('button'), face = hapWho(o);
  b.type = 'button';
  b.className = 'hap-b' + (onPhone ? ' on-ph' : onTop ? ' on-top' : '');
  b.style.setProperty('--hk', o.c || HAP_C[o.k] || '#9be15d');
  const pic = document.createElement('span'), txt = document.createElement('span'), nm = document.createElement('b'), say = document.createElement('span');
  pic.className = 'hb-ic'; txt.className = 'hb-t'; say.className = 'hb-s'; say.dir = 'auto';
  if (o.it && o.it.kind === 'photo' && o.it.url) { const i = document.createElement('img'); i.alt = ''; i.src = o.it.url; i.onerror = () => { pic.innerHTML = hapPic(o); }; pic.append(i); }
  else if (o.k !== 'text' && (o.k !== 'tell' || o.em)) pic.innerHTML = hapPic(o);
  nm.textContent = o.you ? o.who + ' to you' : o.who;
  if (o.k === 'text') atInto(say, o.s); else say.textContent = o.s;
  txt.append(nm, say);
  if (o.sub) { const s = document.createElement('small'); s.textContent = o.sub; txt.append(s); }
  if (pic.firstChild) b.append(pic);
  b.append(txt);
  if (o.go && (o.k !== 'tell' || !o.at || face)) { const g = document.createElement('span'); g.className = 'hb-go'; g.textContent = o.go; b.append(g); }
  b._o = o; b._ph = onTop ? '' : onPhone;
  hapDrag(b, () => hapGo(o), hapHush);
  if (onPhone) {
    const k = document.querySelector('#phone .ph-keys').getBoundingClientRect();
    b.style.bottom = Math.round(innerHeight - k.top + 74) + 'px';
  } else if (onTop) {
    const c = callAside && $('callStrip');
    if (c) b.style.top = Math.round(c.getBoundingClientRect().bottom + 6) + 'px';
  } else {
    const box = document.querySelector('#viewLive .people-box').getBoundingClientRect(), f = face && ui.groupRow.querySelector('.pp[data-id="' + CSS.escape(face) + '"]'), r = f && f.getBoundingClientRect();
    b.style.top = Math.round(box.bottom + 5) + 'px';
    b.style.left = Math.round(box.left + 4) + 'px';
    b.style.width = Math.round(Math.min(box.width - 8, 460)) + 'px';
    if (r && r.width && r.left + r.width / 2 - box.left < 440) b.style.setProperty('--px', Math.round(r.left + r.width / 2 - box.left - 4) + 'px'); else b.classList.add('flat');
  }
  document.body.append(b);
  hapBub = b;
  barAnim(b, [{ transform: 'translateY(-14px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 280, { easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  hapBubAt = Date.now();
  hapBubT = setTimeout(hapEnd, Math.min(8500, (o.k === 'tell' && !o.go ? 2800 : 4000) + String(o.s || '').length * 45));
  return true;
}
/* ---- going there ---- */
function hapOpen(id) {
  if (callAside) asideBack();
//#cell
  if (phone && !phone.min) phoneMin(true);
//#both
  setCleanMode(id);
}
function hapGo(o) {
  if (!o) return;
  const id = o.k === 'tell' ? hapWho(o) : '';
  hapHush();
  if (o.k === 'tell') { if (o.run && (!o.at || id)) { buzz(12); o.run(id); } return; }
  buzz(12);
  if (o.k === 'game') hapOpen('games');
  else if (o.k === 'join') { hapOpen('games'); if (o.id && tables) tables.sit(o.id); }
  else if (o.k === 'music') hapOpen('music');
  else if (o.k === 'morse') hapOpen('morse');
  else if (o.k === 'media' && o.it) { hapL = hapL.filter(x => x.key !== o.key); openMedia(o.it); }
  /* Mid-game a text is answered over the table. */
  else if (o.k === 'text' && game && hapSeen('game')) qrOpen(o);
  else { hapOpen('pulse'); pulseSet(o.k === 'text' ? 'text' : 'stream'); }
  hapPaint();
}
/* ---- a reply over the table ----
   The table keeps its size: the box floats on the keyboard. */
var qrBox = null, qrLow = 0;
/* o: the text tapped; none for a new one (textTo), which starts with `at`. */
function qrOpen(o, at) {
  qrClose();
  hapHush();
  const all = o ? hapL.filter(x => x.k === 'text') : [];
  if (o) hapL = hapL.filter(x => x.k !== 'text');
  document.body.style.height = document.body.getBoundingClientRect().height + 'px';
  document.body.classList.add('qr-on');
  const f = document.createElement('form');
  f.className = 'qr';
  f.autocomplete = 'off';
  f.innerHTML = '<div class="qr-in" role="log"></div><div class="qr-row"><button type="button" class="qr-x" aria-label="Close">&times;</button><input type="text" id="qrIn" maxlength="500" dir="auto" enterkeyhint="send" placeholder="Reply" aria-label="Reply to everyone"><button type="submit" class="st-send" aria-label="Send">&#10148;</button></div>';
  document.body.append(f);
  qrBox = f;
  qrLow = innerHeight;
  (all.length || !o ? all : [o]).slice(-3).forEach(qrSay);
  const i = f.querySelector('input');
  f.querySelector('.qr-x').onclick = qrClose;
  f.onsubmit = e => { e.preventDefault(); if (chatSay(i.value)) { buzz(10); qrClose(); } };
  i.onblur = () => setTimeout(() => { if (qrBox === f && document.activeElement !== i) qrClose(); }, 150);
  if (at) i.value = at;
  if (!o) i.placeholder = 'Write to everyone';
  i.focus({ preventScroll: true });
  i.setSelectionRange(i.value.length, i.value.length);
  qrPlace();
}
function qrSay(o) {
  const l = qrBox.querySelector('.qr-in'), p = document.createElement('p'), b = document.createElement('b');
  b.textContent = o.who; p.dir = 'auto';
  p.append(b, ' ');
  atInto(p, o.s);
  l.append(p);
  while (l.children.length > 3) l.firstChild.remove();
  l.scrollTop = l.scrollHeight;
}
function qrPlace() {
  if (!qrBox) return;
  const v = window.visualViewport, h = v ? v.height : innerHeight, top = v ? v.offsetTop : 0;
  /* The keyboard was put away without leaving the box (Back on Android). */
  if (h < qrLow - 80) qrLow = h; else if (h > qrLow + 120) return qrClose();
  qrBox.style.top = Math.round(top + h - qrBox.offsetHeight) + 'px';
  if (scrollY > 0) scrollTo(0, 0);
}
function qrClose() {
  if (!qrBox) return false;
  const f = qrBox;
  qrBox = null;
  if (f.contains(document.activeElement)) document.activeElement.blur();
  f.remove();
  document.body.classList.remove('qr-on');
  document.body.style.height = '';
  setTimeout(() => { barSize(); barTight(); hapPaint(); }, 480);
  return true;
}
if (window.visualViewport) ['resize', 'scroll'].forEach(n => window.visualViewport.addEventListener(n, qrPlace));
document.addEventListener('girgir:channel', () => { hapL = []; hapSkip = hapNo = ''; hapNext = null; if (hapBub && hapBub._ph !== '') hapHush(); qrClose(); hapPaint(); });
