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
var hapL = [], hapEl = null, hapT = 0, hapMine = false, hapBub = null, hapBubT = 0, hapSkip = '', hapNo = '', hapJoin = '', hapBubAt = 0, hapNext = null, hapLiveT = 0, hapFlow = null, hapFrom = null;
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
  return ui.views.live.hidden ? null : [$('cdTalk').parentNode, $('cdTalk'), 'tab'];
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
  if (!at) { clearInterval(hapLiveT); hapLiveT = 0; hapLeave(0); return; }
  const c = HAP_C[o.k] || '#9be15d', face = hapWho(o), p = face && ui.groupRow.querySelector('.pp[data-id="' + CSS.escape(face) + '"]');
  if (p) { p.classList.add('hap-on'); p.style.setProperty('--hk', c); }
  if (!hapEl) {
    hapEl = document.createElement('button');
    hapEl.type = 'button';
    hapEl.innerHTML = '<span class="hp-ic"></span><span class="hp-t"></span><em></em>';
    hapDrag(hapEl, () => hapGo(hapEl._o, hapEl), dx => { const o = hapEl._o; hapLeave(dx); hapDrop(o); });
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
    barAnim(hapEl, at[2] === 'tab' ? [{ transform: 'translateY(46px)' }, { transform: 'none' }] : [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
    hapWobble(120);
  }
  if (!hapLiveT) hapLiveT = setInterval(() => { hapPaint(); hapWobble(30); }, 4500);
}
/* The tab goes: back down behind Talk, or off the way it was swiped (dx). What leaves
   is a copy, so a new one can come up at once. */
function hapLeave(dx) {
  if (!hapEl || !hapEl.isConnected) return;
  if (hapFlow) { hapEl.remove(); return; }
  const g = hapEl.cloneNode(true), tab = hapEl.classList.contains('tab');
  g.removeAttribute('aria-label'); g.setAttribute('aria-hidden', 'true'); g.tabIndex = -1;
  g.classList.replace('hap', 'hap-x'); g.style.pointerEvents = 'none';
  const row = !tab && !dx ? null : barAnim(g, [{ transform: 'none', opacity: 1 }, { transform: dx ? 'translateX(' + (dx > 0 ? 70 : -70) + 'px)' : 'translateY(46px)', opacity: dx ? 0 : 1 }], 200, { easing: 'cubic-bezier(.5, 0, .9, .5)', fill: 'forwards' });
  if (row && tab) { hapEl.before(g); setTimeout(() => g.remove(), 210); }
  hapEl.remove();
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
    if (Math.abs(dx) > 28 || Math.abs(dy) > 28) { off = true; x = 0; buzz(6); away(Math.abs(dx) > Math.abs(dy) ? dx : 0, dy); }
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
  hapHush(1);
  if (o) hapTell(o.who, o.s, o);
}
/* fold: its time is up, so it goes where it can be found again: into its tab, or back
   to the avatar when it has none. dx: swiped off that way. */
function hapHush(fold, dx) {
  clearTimeout(hapBubT);
  const b = hapBub;
  hapBub = null;
  if (!b) return;
  b.style.pointerEvents = 'none';
  const t = fold && b._o.k !== 'tell' && hapEl && hapEl.isConnected && hapEl._o && hapEl._o.k === b._o.k && hapEl.getBoundingClientRect();
  let a;
  if (t && t.width) {
    const r = b.getBoundingClientRect(), x = t.left + t.width / 2 - r.left - r.width / 2, y = t.top + t.height / 2 - r.top - r.height / 2, s = Math.min(.3, t.width / r.width);
    b.style.transformOrigin = '50% 50%';
    a = barAnim(b, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.45, 0, .7, .6)' }, { transform: 'translate(' + x * .45 + 'px, ' + y * .6 + 'px) scale(' + (s + .28) + ')', opacity: .95, offset: .6, easing: 'cubic-bezier(.3, .5, .6, 1)' }, { transform: 'translate(' + x + 'px, ' + y + 'px) scale(' + s * .7 + ')', opacity: 0 }], 340);
    if (a) barAnim(hapEl.children[0].firstElementChild, [{ transform: 'none' }, { transform: 'scale(1.4)' }, { transform: 'none' }], 300, { delay: 290 });
  } else a = barAnim(b, [{ transform: 'none', opacity: 1 }, { transform: dx ? 'translateX(' + (dx > 0 ? 160 : -160) + 'px)' : fold ? 'scale(.2)' : 'translateY(-10px) scale(.96)', opacity: 0 }], fold || dx ? 220 : 150, { easing: 'cubic-bezier(.5, 0, .8, .5)' });
  if (a) a.onfinish = a.oncancel = () => b.remove(); else b.remove();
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
  hapDrag(b, () => hapGo(o, b), dx => hapHush(0, dx));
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
  barAnim(b, [{ transform: b.classList.contains('flat') || onTop || onPhone ? 'translateY(-14px) scale(.9)' : 'scale(.15)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], 340, { easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  hapBubAt = Date.now();
  hapBubT = setTimeout(hapEnd, Math.min(8500, (o.k === 'tell' && !o.go ? 2800 : 4000) + String(o.s || '').length * 45));
  return true;
}
/* ---- going there ---- */
/* What was tapped grows into the page it opens: a panel in its colour covers the old
   page, `run` changes the page under it, and it clears. full: over the whole screen. */
function hapGrow(el, o, full, run) {
  const r = el && el.isConnected && el.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  if (hapFlow) return;
  if (!r || !r.width || !barMoves() || document.hidden) { run(); return; }
  const bub = el === hapBub, bar = $('cdBar').getBoundingClientRect(), top = document.querySelector('#viewLive .people-box').getBoundingClientRect(), side = bar.top < top.bottom;
  const d = full || side || !bar.width ? { left: 0, top: 0, right: W, bottom: H } : { left: 0, top: top.bottom, right: W, bottom: bar.top - 2 };
  /* The tab shows down to Talk; the panel starts as just what is seen of it. */
  const s = { left: r.left, top: r.top, right: r.right, bottom: el.classList.contains('tab') ? $('cdTalk').getBoundingClientRect().top : r.bottom };
  const cut = (q, c) => 'inset(' + [q.top, W - q.right, H - q.bottom, q.left].map(v => Math.round(Math.max(0, v)) + 'px').join(' ') + ' round ' + c + ')';
  const p = document.createElement('div'), tint = document.createElement('i'), ic = document.createElement('span');
  p.className = 'hap-grow'; tint.className = 'hg-tint'; ic.className = 'hg-ic';
  p.setAttribute('aria-hidden', 'true');
  p.style.setProperty('--hk', el.style.getPropertyValue('--hk') || '#9be15d');
  const shot = bub && el.querySelector('img');
  if (shot) ic.append(shot.cloneNode()); else ic.innerHTML = hapPic(o);
  p.append(tint, ic);
  const from = (el.querySelector('.hp-ic > *, .hb-ic > *') || el).getBoundingClientRect(), cx = (d.left + d.right) / 2, cy = (d.top + d.bottom) / 2;
  ic.style.left = cx + 'px'; ic.style.top = cy + 'px';
  if (bub) {
    clearTimeout(hapBubT);
    hapBub = null;
    p.append(el);
    el.style.pointerEvents = 'none';
    barAnim(el, [{ opacity: 1 }, { opacity: 0 }], 130, { fill: 'forwards' });
  }
  document.body.append(p);
  hapFlow = p;
  if (!bub) el.style.visibility = 'hidden';
  const ease = 'cubic-bezier(.4, 0, .1, 1)', x = from.left + Math.min(from.width, 60) / 2 - cx, y = from.top + from.height / 2 - cy;
  barAnim(p, [{ clipPath: cut(s, '16px') }, { clipPath: cut(d, '22px') }], 240, { easing: ease, fill: 'forwards' });
  barAnim(tint, [{ opacity: bub ? .12 : 1 }, { opacity: .16 }], 240, { fill: 'forwards' });
  barAnim(ic, [{ transform: 'translate(-50%, -50%) translate(' + x + 'px, ' + y + 'px) scale(.38)', opacity: bub && !el.querySelector('.hb-ic') ? 0 : 1 }, { transform: 'translate(-50%, -50%)', opacity: 1 }], 260, { easing: ease, fill: 'forwards' });
  const clear = () => {
    barAnim(p, [{ opacity: 1 }, { opacity: 0 }], 220, { fill: 'forwards', easing: 'ease-out' });
    barAnim(ic, [{ transform: 'translate(-50%, -50%)' }, { transform: 'translate(-50%, -50%) scale(1.25)', opacity: 0 }], 120, { fill: 'forwards' });
    p.style.pointerEvents = 'none';
    hapFlow = null;
    setTimeout(() => p.remove(), 230);
  };
  setTimeout(() => {
    if (!bub) el.style.visibility = '';
    try { if (channelUp || o.k === 'tell') run(); } finally {
      /* The new page is laid out and painted before it is shown. */
      let done = false; const go = () => { if (!done) { done = true; clear(); } };
      requestAnimationFrame(() => requestAnimationFrame(go));
      setTimeout(go, 150);
    }
  }, 250);
}
/* The one that brought you here, lit for a moment. */
function hapLand() {
  setTimeout(() => {
    const e = [...document.querySelectorAll('#stage .st-msg, #stage .wt-msg')].filter(x => x.offsetWidth && !x.matches('.me')).pop();
    if (e) barAnim(e, [{ boxShadow: 'inset 0 0 0 0 #9be15d00' }, { boxShadow: 'inset 0 0 0 2px #9be15d', offset: .2 }, { boxShadow: 'inset 0 0 0 2px #9be15d', offset: .6 }, { boxShadow: 'inset 0 0 0 2px #9be15d00' }], 1200, { easing: 'ease' });
  }, 160);
}
function hapOpen(id, view) {
  if (callAside) asideBack();
//#cell
  if (phone && !phone.min) phoneMin(true);
//#both
  if (view) pulseShow('', view); else setCleanMode(id);
}
function hapGo(o, el) {
  if (!o || hapFlow) return;
  const id = o.k === 'tell' ? hapWho(o) : '';
  el = el || hapFrom;
  if (o.k === 'tell') {
    const run = o.run && (!o.at || id) ? () => o.run(id) : null;
    if (run) buzz(12);
    if (run && o.page) { hapGrow(el, o, true, run); return; }
    if (run) { hapFrom = el; try { run(); } finally { hapFrom = null; } }
    hapHush(1);
    return;
  }
  buzz(12);
  /* Mid-game a text is answered over the table; a file may open another app, which
     only the tap itself is allowed to do. */
  if ((o.k === 'text' && game && hapSeen('game')) || (o.k === 'media' && (!o.it || o.it.kind === 'file'))) { hapHush(); hapThere(o); return; }
  hapGrow(el, o, !hapInside() || o.k === 'media', () => { hapHush(); hapThere(o); });
}
function hapThere(o) {
  if (o.k === 'game') hapOpen('games');
  else if (o.k === 'join') { hapOpen('games'); if (o.id && tables) tables.sit(o.id); }
  else if (o.k === 'music') hapOpen('music');
  else if (o.k === 'morse') hapOpen('morse');
  else if (o.k === 'media' && o.it) { hapL = hapL.filter(x => x.key !== o.key); openMedia(o.it); }
  else if (o.k === 'text' && game && hapSeen('game')) qrOpen(o);
  else { hapOpen('pulse', o.k === 'text' ? 'text' : 'stream'); hapLand(); }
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
  barAnim(f, [{ transform: 'translateY(56px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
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
