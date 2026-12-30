/* ----- Tap, or hold and slide (Wi-Fi 0.91, 5G 0.38) -----
   The voice button and ♫ work the same way: a tap does the quick thing (the
   next voice; the instrument list), and holding a moment - or sliding off
   the button straight away - opens a strip of every choice above it. Slide
   the finger onto one and let go to pick it. Let go without sliding and the
   strip stays, to tap a choice; a tap anywhere else closes it. */
var holdPanel = null;
function holdPickClose() {
  if (!holdPanel) return false;
  const mix = holdPanel.classList.contains('lp-mixcard'), after = holdPanel.closed;
  holdPanel.remove();
  holdPanel = null;
  holdSayOff();
  if (after) after();
  if (mix) loopPaint();
  return true;
}
/* Hold hints (Wi-Fi 0.99, 5G 0.46): a button that does more when held has a
   small hold mark at its corner; pressing it, a ring fills round it until
   its choices open, so holding is something you can see coming. The mark
   pulses at the first few calls. */
function holdMark(btn) {
  btn.classList.add('hold-hint');
  if (btn.querySelector('.hold-mark')) return;
  const m = document.createElement('span');
  m.className = 'hold-mark';
  m.setAttribute('aria-hidden', 'true');
  m.innerHTML = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.4" class="solid"/><path d="M8 2.2a5.8 5.8 0 1 1-5.8 5.8"/></svg>';
  btn.append(m);
}
document.addEventListener('girgir:channel', ev => {
  if (!(ev.detail && ev.detail.up)) return;
  const n = Number(prefGet('girgir-holdhint', '0')) || 0;
  if (n >= 5) return;
  prefSet('girgir-holdhint', String(n + 1));
  document.body.classList.add('hold-teach');
  setTimeout(() => document.body.classList.remove('hold-teach'), 5000);
});
/* When a finger last let go after a strip was open: a circle is drawn anew at that
   moment, so the new one cannot know it was held. */
var holdUpAt = 0;
function holdPick(btn, opts) {
  if (!btn) return;
  if (!opts.plain) holdMark(btn);
  let timer = 0, hot = null, sx = 0, sy = 0, down = false, opened = false;
  const open = () => {
    btn.classList.remove('hold-charging');
    holdPickClose();
    opened = true;
    const p = document.createElement('div');
    p.className = 'hold-pick' + (opts.cls ? ' ' + opts.cls : '');
    p.setAttribute('role', 'listbox');
    p.setAttribute('aria-label', opts.label);
    if (opts.title) p.dataset.title = opts.title;
    opts.items().forEach(it => {
      const c = document.createElement('button');
      c.className = 'hp-it' + (it.id === opts.current() ? ' cur' : '') + (it.off ? ' off' : '');
      c.dataset.id = it.id;
      c.setAttribute('role', 'option');
      c.innerHTML = '<i>' + it.face + '</i><b></b>';
      c.querySelector('b').textContent = it.name;
      c.onclick = ev => { ev.stopPropagation(); holdPickClose(); opts.pick(it.id); };
      p.append(c);
    });
    document.body.append(p);
    holdPanel = p;
    const r = btn.getBoundingClientRect();
    const pw = p.offsetWidth, ph = p.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
    let y = r.top - ph - 12;
    if (y < 8) y = Math.min(innerHeight - ph - 8, r.bottom + 12);
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    buzz(10);
  };
  const over = e => {
    if (!holdPanel) return;
    let best = null;
    [...holdPanel.children].forEach(c => {
      const q = c.getBoundingClientRect();
      const inside = e.clientX >= q.left - 3 && e.clientX <= q.right + 3 && e.clientY >= q.top - 3 && e.clientY <= q.bottom + 3;
      c.classList.toggle('hot', inside);
      if (inside) best = c;
    });
    if (best !== hot) {
      hot = best;
      if (hot) { buzz(5); holdSay(btn, hot.querySelector('i').innerHTML, hot.querySelector('b').textContent, '', holdPanel); } else holdSayOff();
    }
  };
  btn.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    if (opts.skip && e.target.closest && e.target.closest(opts.skip)) return;
    down = true; opened = false; hot = null;
    if (opts.busy) opts.busy(true);
    sx = e.clientX; sy = e.clientY;
    if (holdPanel) { holdPickClose(); opened = true; return; }
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    clearTimeout(timer);
    if (!opts.plain) { btn.classList.remove('hold-charging'); void btn.offsetWidth; btn.classList.add('hold-charging'); }
    timer = setTimeout(open, 330);
  });
  btn.addEventListener('pointermove', e => {
    if (!down) return;
    if (!opened && Math.hypot(e.clientX - sx, e.clientY - sy) > 16) { clearTimeout(timer); open(); }
    over(e);
  });
  btn.addEventListener('pointerup', e => {
    btn.classList.remove('hold-charging');
    if (!down) return;
    down = false;
    if (opened || holdPanel) holdUpAt = Date.now();
    if (opts.busy) opts.busy(false);
    clearTimeout(timer);
    /* A press that opened the strip must not also count as a tap (the click
       that follows is ignored for a moment: see heldAt). */
    if (opened || holdPanel) btn.dataset.heldAt = String(Date.now());
    if (holdPanel) {
      over(e);
      const id = hot && hot.dataset.id;
      if (id) { holdPickClose(); opts.pick(id); }
      holdSayOff();
      /* Let go without a choice: the strip stays for a tap. */
    } else if (!opened) opts.tap(open);
  });
  btn.addEventListener('pointercancel', () => { if (down && opts.busy) opts.busy(false); down = false; clearTimeout(timer); btn.classList.remove('hold-charging'); holdSayOff(); });
  btn.addEventListener('contextmenu', e => e.preventDefault());
  /* A keyboard or screen reader "click" has no pointer: the tap. */
  btn.addEventListener('click', e => { if (e.detail === 0) opts.tap(open); });
}
document.addEventListener('pointerdown', e => {
  /* A panel may name what else it listens to (keepFor): the loop lanes pick
     for the join / mix card. */
  if (holdPanel && !holdPanel.contains(e.target) && !(holdPanel.keepFor && e.target.closest && e.target.closest(holdPanel.keepFor))) setTimeout(holdPickClose, 0);
}, true);

holdPick(ui.voice, {
  label: 'Voices',
  items: () => VOICES.map(v => ({ id: v.id, face: v.face, name: v.id === 'off' ? 'normal' : v.name, off: !!fxBlock && v.id !== 'off' })),
  current: () => voice,
  tap: cycleVoice,
  pick: id => setVoice(id)
});
/* ----- React: one key, one window (owner, 28 December) -----
   "Only one react button, that pops up a window for visual, sound and both
   together". Emoji grow out of the avatar that sent them, in the band; sounds
   are this phone's recordings (Music, Mine), an instrument's few notes or a fun
   one. Both has pairs ready, yours first, and Mix to make one. Opened by taps it
   stays for the next one: the key, a tap behind it or Back closes it. */
var rxTab = prefGet('girgir-react-tab', 'see'), funKey = prefGet('girgir-fun-key', 'horn'), reactKey = prefGet('girgir-react-key', '\u{1F602}');
/* [note, when (ms)] for each instrument. */
const RX_TONES = {
  piano: [[0, 0], [2, 110], [3, 220], [5, 330]], guitar: [[0, 0], [1, 45], [2, 90], [3, 135], [5, 180]], marimba: [[5, 0], [3, 110], [2, 220], [5, 360]], trumpet: [[0, 0], [2, 160], [5, 320]],
  drums: [[0, 0], [5, 130], [3, 260], [3, 350], [0, 470]], clap: [[4, 0], [4, 170], [4, 340]], cowbell: [[3, 0], [3, 160], [5, 320]]
};
function soundList() {
  /* People's own recordings first (owner, 28 December: "these should be handy"). */
  return musPads.map((p, i) => p && { id: 'm:' + p.h, face: '<span class="pd" style="--c:' + MUS_PAD_COLORS[i] + '">\u266A</span>', name: p.name, pad: i, k: 'mine' }).filter(Boolean)
    .concat(Object.keys(RX_TONES).map(id => ({ id: 'i:' + id, face: pingKindInfo(id).face, name: pingKindInfo(id).name, k: 'inst' })),
      FUN_SOUNDS.filter(f => !f.off).map(f => ({ id: f.id, face: f.face, name: f.name.toLowerCase(), k: 'fun' })));
}
const soundNow = () => { const l = soundList(); return l.find(f => f.id === funKey) || l.find(f => f.id === 'horn'); };
const reactNow = () => Math.max(0, REACTS.findIndex(r => r[0] === reactKey));
/* To everyone; `q`: an emoji goes with it. `here`: only to try it. */
function soundHit(s, q, here) {
  buzz(12);
  if (s.pad !== undefined) { if (here) musPlaySnd(musPads[s.pad].h); else mineHit(s.pad, null, q); return; }
  if (s.k !== 'inst') { if (here) funPlay(s.id); else funHit(s.id, null, q); return; }
  const kind = s.id.slice(2), ctx = musAudio(), t0 = ctx ? ctx.currentTime : 0, go = !here && anyLinkOpen() && gdMay('fx');
  RX_TONES[kind].forEach(([n, ms], i) => {
    if (ctx) playInstrument(kind, n, undefined, false, undefined, { at: t0 + ms / 1000 + 0.01, by: 'me' });
    if (go) setTimeout(() => sendAll({ t: 'note', k: kind, n, rx: i || q ? 2 : 1 }), ms);
  });
  if (here) return;
  noteGlow('', kind, true);
  if (!q) bandGrow('', true, s.face, NOTE_COLORS[kind]);
  eqMark('');
}
/* Favourites (owner, 29 December: "a quick release and favorited ones quick picks"): a hold
   opens only this row, next to the thumb. A place changes only when a favourite is added or
   taken away, never by use, so the thumb can learn it. 'e:' emoji, 's:' sound, 'b:' both. */
const RX_FAVS = ['e:\u{1F602}', 'e:\u2764\uFE0F', 'e:\u{1F44D}', 'b:\u{1F618}|kiss', 'b:\u{1F389}|tada', 'e:\u{1F44F}'];
var rxFull = false, rxFavMine = null;
function rxFavList() {
  if (!rxFavMine) { try { rxFavMine = JSON.parse(prefGet('girgir-react-favs', '[]')); } catch (e) {} if (!Array.isArray(rxFavMine)) rxFavMine = []; }
  return rxFavMine;
}
function rxFavTile(id) {
  const v = String(id).slice(2), k = String(id)[0], l = soundList(), [e, x] = k === 'b' ? v.split('|') : [v, v];
  const i = REACTS.findIndex(q => q[0] === e), snd = l.find(q => q.id === x);
  const t = k === 'e' && i >= 0 ? rxTile(REACTS[i][0], '', REACTS[i][3], () => rxSee(i), ' big')
    : k === 's' && snd ? rxTile(snd.face, '', snd.name, () => rxHear(snd), ' big snd')
    : k === 'b' && i >= 0 && snd ? rxTile(REACTS[i][0], '', REACTS[i][3] + ' + ' + snd.name, () => rxBoth(i, snd), ' big', snd) : null;
  return t && rxFavHold(t, id);
}
/* Hold a tile: it joins the favourites, or leaves them. */
function rxFavHold(t, id) {
  let hT = 0, x = 0, y = 0, took = 0;
  const off = () => clearTimeout(hT);
  t.classList.toggle('fav', rxFavList().includes(id));
  t.addEventListener('contextmenu', e => e.preventDefault());
  t.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; off(); hT = setTimeout(() => { took = Date.now(); rxFavFlip(id, t); }, 480); });
  t.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) off(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => t.addEventListener(n, off));
  t.addEventListener('click', e => { if (took && Date.now() - took < 1500) { took = 0; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  return t;
}
function rxFavFlip(id, t) {
  const l = rxFavList(), had = l.includes(id);
  rxFavMine = had ? l.filter(q => q !== id) : l.concat(id).slice(-5);
  prefSet('girgir-react-favs', JSON.stringify(rxFavMine));
  buzz(had ? 8 : [10, 40, 14]);
  /* The tiles stay as they are under the finger; only the stars change. */
  $('rxBox').querySelectorAll('.rx-t').forEach(q => { if (q._fav) q.classList.toggle('fav', rxFavMine.includes(q._fav)); });
  t.classList.toggle('fav', !had);
  barAnim(t, [{ transform: 'none' }, { transform: 'scale(1.16)' }, { transform: 'none' }], 300);
}
/* From the row to everything: the same bubble grows up. */
function rxMore() {
  const w = $('rxBox');
  if (rxFull) return;
  const h = w.offsetHeight, foc = w.contains(document.activeElement);
  rxFull = true; rxMix = false;
  buzz(8);
  rxPaint(true);
  barAnim(w, [{ clipPath: 'inset(' + Math.max(0, w.offsetHeight - h) + 'px -40px -1px round 28px)' }, { clipPath: 'inset(0px -40px -1px round 28px)' }], 240);
  if (foc) { const t = w.querySelector('.rx-t'); if (t) t.focus(); }
}
function rxOn() { const w = $('rxBox'); return !!w && !w.hidden; }
var rxFrom = null;
/* Where the tab and its window are: on the edge of the screen across from Hold to talk,
   just over the bar. A phone on its side has the bar in a column of its own: there the
   tab hangs from the edge next to it, below the bar. */
function rxPlace() {
  const b = $('btnReact'), w = $('rxBox'), bar = $('cdBar'), q = bar && bar.getBoundingClientRect();
  if (!b || !w || !q.width) return;
  const W = innerWidth, H = innerHeight, v = $('viewLive').getBoundingClientRect(), side = q.top < 300 && W > H, right = side ? q.left > W - q.right : document.body.classList.contains('lefty');
  const gap = Math.max(0, right ? v.right - q.right : q.left - v.left);
  b.style.setProperty('--gap', gap + 'px');
  b.classList.toggle('right', right);
  b.classList.toggle('side', side);
  const top = document.querySelector('#viewLive .people-box').getBoundingClientRect();
  const s = w.style;
  if (side) {
    const room = right ? q.left : W - q.right;
    s.left = right ? 'auto' : q.right + 12 + 'px'; s.right = right ? W - q.left + 12 + 'px' : 'auto';
    s.width = Math.min(440, room - 24) + 'px'; s.bottom = '8px'; s.maxHeight = H - 16 + 'px';
  } else {
    s.left = right ? 'auto' : v.left + 10 + 'px'; s.right = right ? W - v.right + 10 + 'px' : 'auto';
    s.width = Math.min(440, v.width - 20) + 'px'; s.bottom = H - q.top + 4 + 'px'; s.maxHeight = q.top - top.bottom - 8 + 'px';
  }
  w.classList.toggle('right', right);
  w.classList.toggle('side', side);
}
function rxOpen(on, key) {
  const w = $('rxBox'), b = on ? key || $('btnReact') : rxFrom;
  if (!w || on === rxOn()) return;
  holdSayOff();
  rxFrom = on ? b : null;
  if (b) { b.setAttribute('aria-expanded', String(on)); b.classList.remove('shut'); }
  document.body.classList.toggle('rx-on', on);
  /* The part of it that lies where the pressed tab is: it opens from there and closes to
     there, and the tab does the rest. A clip, not a scale: the corners stay round. */
  const part = wide => {
    const x = Math.max(0, w.offsetWidth + 10 - wide) + 'px', y = Math.max(0, w.offsetHeight - 76) + 'px';
    return 'inset(' + (w.classList.contains('right') ? [y, '-40px', '-1px', x] : [y, x, '-1px', '-40px']).join(' ') + ' round 16px)';
  }, whole = 'inset(' + (w.classList.contains('right') ? '0px -40px -1px 0px' : '0px 0px -1px -40px') + ' round 28px)';
  if (!on) {
    const to = part(58), side = w.classList.contains('side'), old = barMoves() && w.offsetWidth ? w.cloneNode(true) : null;
    if (old) {
      old.removeAttribute('id'); old.setAttribute('aria-hidden', 'true'); old.style.pointerEvents = 'none';
      w.after(old);
      old.querySelector('.rx-body').scrollTop = w.querySelector('.rx-body').scrollTop;
      /* Back into the tab, the way it came. */
      const an = barAnim(old, [{ clipPath: whole, opacity: 1 }, { clipPath: to, opacity: side ? 0 : 1 }], 190, { easing: 'cubic-bezier(.5, 0, .8, .6)', fill: 'forwards' });
      [...old.querySelectorAll('.rx-body, .rx-tabs')].forEach(q => barAnim(q, [{ opacity: 1 }, { opacity: 0 }], 130, { fill: 'forwards' }));
      if (b && !side) b.classList.add('shut');
      an.onfinish = an.oncancel = () => { old.remove(); if (b) b.classList.remove('shut'); };
    }
    w.hidden = true;
    w.querySelector('.rx-body').innerHTML = '';
    return;
  }
  rxPlace();
  rxFull = false;
  w.hidden = false;
  buzz(10);
  if (document.activeElement === $('pulseIn')) $('pulseIn').blur();
  rxPaint(true);
  barAnim(w, [{ clipPath: part(b ? b.offsetWidth : 58) }, { clipPath: whole }], 260, { easing: 'cubic-bezier(.2, .8, .25, 1)' });
  [...w.querySelectorAll('.rx-t')].slice(0, 24).forEach((t, i) => barAnim(t, [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], 160, { delay: 30 + i * 12, fill: 'backwards' }));
}
function rxTile(face, name, label, fn, cls, snd) {
  const b = wtMk('button', 'rx-t' + (cls || ''));
  b.type = 'button';
  const i = wtMk('i');
  i.setAttribute('aria-hidden', 'true');
  if (face[0] === '<') i.innerHTML = face; else i.textContent = face;
  b.append(i);
  if (snd) { const s = wtMk('em'); s.setAttribute('aria-hidden', 'true'); if (snd.face[0] === '<') s.innerHTML = snd.face; else s.textContent = snd.face; b.append(s); }
  if (name) b.append(wtMk('small', null, name));
  b._say = label || name;
  b.setAttribute('aria-label', label || name);
  b.onclick = () => { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); fn(); };
  return b;
}
/* Record one right here, or keep one a friend sent: both end on a free pad. */
function rxNew(h) {
  const free = musPads.findIndex(p => !p);
  if (free < 0) { toast('All 8 pads are full. Remove one in Music, Mine', 3000); return; }
  if (!h) { mineSheetOpen(free); mineForKey = true; return; }
  mineKeepGift(h, free).then(ok => { if (ok) { funKeySet('m:' + h); mineHit(free); } });
}
function funKeySet(id) { funKey = id; prefSet('girgir-fun-key', id); if (rxOn()) rxPaint(); }
function rxPaint(fresh) {
  const w = $('rxBox'), box = w.querySelector('.rx-body'), was = fresh ? {} : { t: box.scrollTop, l: [...box.querySelectorAll('.rx-strip')].map(s => s.scrollLeft) };
  if (!['see', 'hear', 'both'].includes(rxTab)) rxTab = 'see';
  w.dataset.tab = rxTab;
  w.querySelectorAll('.rx-tabs button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === rxTab)));
  box.innerHTML = '';
  w.classList.toggle('quick', !rxFull);
  if (!rxFull) {
    const n = innerWidth < 360 ? 4 : 5, row = wtMk('div', 'rx-quick'), l = rxFavList();
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Favourites');
    row.append(...l.slice().reverse().concat(RX_FAVS.filter(id => !l.includes(id))).map(rxFavTile).filter(Boolean).slice(0, n));
    const more = rxTile('<svg viewBox="0 0 24 24"><path d="M6 14.5l6-6 6 6"/></svg>', '', 'All of them', rxMore, ' more');
    more._keep = true;
    row.append(more);
    box.append(row);
    return;
  }
  const fav = (t, id) => { t._fav = id; return rxFavHold(t, id); };
  const grid = (label, tiles) => { const g = wtMk('div', 'rx-grid'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); g.append(...tiles); return g; };
  if (rxTab === 'see') box.append(grid('Emoji', reactItems(true).map(r => fav(rxTile(r.face, '', r.name, () => rxSee(Number(r.id)), ' big'), 'e:' + r.face))));
  else if (rxTab === 'hear') {
    const l = soundList(), of = k => l.filter(s => s.k === k).map(s => fav(rxTile(s.face, s.name, '', () => rxHear(s)), 's:' + s.id));
    /* One block with no headings, so a held finger reaches all of it: your own, the fun ones, the instruments. */
    box.append(grid('Sounds', of('mine').concat(of('fun'), of('inst'), mineGifts().slice(0, 4).map(g => rxTile('\u{1F381}', g.nm, 'Keep ' + g.nm + (g.by ? ' from ' + g.by : ''), () => rxNew(g.h), ' new')), rxTile('\u{1F399}\uFE0F', 'record', 'Record a sound', () => rxNew(), ' new'))));
  } else if (!rxMix) {
    const mine = rxPairs();
    box.append(grid('Emoji with a sound', mine.map(([r, x]) => fav(rxTile(REACTS[r][0], '', REACTS[r][3] + ' + ' + x.name, () => rxBoth(r, x), ' big', x), 'b:' + REACTS[r][0] + '|' + x.id)).concat(rxTile('\u{1F39B}\uFE0F', 'mix', 'Make your own pair', () => { rxMix = true; rxPaint(true); }, ' new'))));
  } else {
    const s = soundNow(), r = REACTS[reactNow()];
    const strip = (label, tiles) => { const g = wtMk('div', 'rx-strip'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); g.append(...tiles); return g; };
    const pick = (b, on) => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); return b; };
    const go = wtMk('button', 'rx-go');
    go.type = 'button';
    go.setAttribute('aria-label', 'Send ' + r[3] + ' with ' + s.name);
    const a = wtMk('i', null, r[0]), b = wtMk('i');
    if (s.face[0] === '<') b.innerHTML = s.face; else b.textContent = s.face;
    go.append(wtMk('span', null, 'Send'), a, b);
    go.onclick = () => { rxBoth(reactNow(), soundNow()); [a, b].forEach(e => barAnim(e, [{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.35)' }, { transform: 'none' }], 420)); };
    box.append(strip('Emoji', reactItems(true).map(x => pick(rxTile(x.face, '', x.name, () => { reactKeySet(x.face); buzz(8); rxPaint(); }, ' big'), x.face === r[0]))),
      strip('Sound', soundList().map(x => pick(rxTile(x.face, x.name, '', () => { funKeySet(x.id); soundHit(x, false, true); }), x.id === s.id))), go);
    box.querySelectorAll('.rx-strip').forEach((g, i) => {
      if (was.l && was.l[i] !== undefined) { g.scrollLeft = was.l[i]; return; }
      const on = g.querySelector('[aria-checked="true"]');
      if (on) g.scrollLeft = on.offsetLeft - g.offsetLeft - g.clientWidth / 2 + on.offsetWidth / 2;
    });
  }
  box.scrollTop = was.t || 0;
}
/* Emoji and sounds that go well together; yours, the last one sent, comes first. */
const RX_PAIRS = [['\u{1F618}', 'kiss'], ['\u{1F917}', 'meow'], ['\u{1F602}', 'laugh'], ['\u{1F389}', 'tada'], ['\u{1F44F}', 'i:clap'], ['\u{1F62E}', 'boom'], ['\u{1F622}', 'sad'], ['\u{1F44D}', 'ding'], ['\u{1F44E}', 'wrong'], ['\u{1F914}', 'crick'], ['\u{1F525}', 'zap'], ['\u{1F44B}', 'quack'], ['\u2764\uFE0F', 'i:piano'], ['\u2B50', 'i:marimba'], ['\u{1F64C}', 'i:trumpet'], ['\u270B', 'horn']];
function rxPairs() {
  const l = soundList(), out = [[reactNow(), soundNow()]];
  RX_PAIRS.forEach(([e, id]) => {
    const r = REACTS.findIndex(x => x[0] === e), s = l.find(x => x.id === id);
    if (r >= 0 && s && !out.some(o => o[0] === r && o[1].id === s.id)) out.push([r, s]);
  });
  return out;
}
var rxMix = false;
function reactKeySet(e) { reactKey = e; prefSet('girgir-react-key', e); }
/* Sent, and kept: the key's presses send the last ones again. */
function rxSee(r) { if (!reactSend('*', r)) return false; reactKeySet(REACTS[r][0]); return true; }
function rxHear(s) { funKey = s.id; prefSet('girgir-fun-key', s.id); soundHit(s); }
function rxBoth(r, s) { if (!rxSee(r)) return; funKey = s.id; prefSet('girgir-fun-key', s.id); soundHit(s, true); }
/* The key (owner, 29 December: "not fast, it should be hold and release between the 3
   types"; "one press is only visual, 2 press sound one, 3 is combo"). Pressed once,
   twice or three times: the last emoji, the last sound, both. Held: the window, and the
   same finger goes up through the kind it wants (they sit right above the key) to a
   tile; letting go sends it. Let go before choosing and the window stays for taps. */
const RX_TAP_MS = 240, RX_HOLD_MS = 190;
function rxBind(btn, on) {
  let id = null, x0 = 0, y0 = 0, holdT = 0, held = false, moved = false, hot = null, n = 0, tapT = 0, scrollT = 0, edge = 0, grew = null;
  const face = k => {
    const s = soundNow(), sf = s.face[0] === '<' ? '\u{1F3B5}' : s.face;
    let f = btn.querySelector('.rx-now');
    if (f) f.remove();
    if (!k) { btn.classList.remove('say'); return; }
    f = wtMk('span', 'rx-now', k === 1 ? REACTS[reactNow()][0] : k === 2 ? sf : REACTS[reactNow()][0] + sf);
    f.setAttribute('aria-hidden', 'true');
    btn.append(f);
    btn.classList.add('say');
    barAnim(f, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.15)' }, { opacity: 1, transform: 'none' }], 180, { delay: k === 1 ? 70 : 0, fill: 'backwards' });
  };
  const send = () => {
    const k = n;
    n = 0;
    clearTimeout(tapT);
    if (k === 1) rxSee(reactNow()); else if (k === 2) rxHear(soundNow()); else rxBoth(reactNow(), soundNow());
    setTimeout(() => { if (!n) face(0); }, 380);
  };
  const aim = t => {
    if (t === hot) return;
    if (hot) hot.classList.remove('hot');
    hot = t;
    if (!t) { holdSayOff(); return; }
    t.classList.add('hot');
    buzz(6);
    holdSay(btn, t.querySelector('i').innerHTML + (t.querySelector('em') ? t.querySelector('em').innerHTML : ''), t._say || '', '', $('rxBox'));
  };
  const roll = () => { const b = $('rxBox').querySelector('.rx-body'); if (edge && held) b.scrollTop += edge; else { clearInterval(scrollT); scrollT = 0; } };
  const over = (x, y, last) => {
    const w = $('rxBox');
    /* Up past the row, or onto its arrow: everything. The kinds then lie under the finger,
       so they wait until it has gone somewhere. */
    if (!rxFull && !last) {
      const q = w.getBoundingClientRect();
      if (y < q.top - 12 && x > q.left && x < q.right && !w.getAnimations().length) { rxMore(); grew = [x, y]; }
    }
    if (grew && Math.hypot(x - grew[0], y - grew[1]) > 26) grew = null;
    const e = document.elementFromPoint(x, y);
    if (!e || !w.contains(e)) { aim(null); edge = 0; return; }
    const tab = e.closest('.rx-tabs button'), b = w.querySelector('.rx-body'), r = b.getBoundingClientRect();
    if (tab) { aim(null); edge = 0; if (!grew && !last && tab.dataset.v !== rxTab) rxTabSet(tab.dataset.v); return; }
    const t = e.closest('.rx-t, .rx-go');
    if (t && t.classList.contains('more') && !last) { aim(null); rxMore(); grew = [x, y]; return; }
    aim(t);
    edge = b.scrollHeight - b.clientHeight < 4 ? 0 : y < r.top + 30 ? -5 : y > r.bottom - 22 && b.scrollTop > 0 ? 5 : 0;
    if (edge && !scrollT) scrollT = setInterval(roll, 16);
  };
  const open = () => {
    if (held || id === null) return;
    held = true;
    clearTimeout(holdT);
    n = 0; clearTimeout(tapT); face(0);
    rxMix = false;
    rxOpen(true, btn);
  };
  btn.style.touchAction = 'none';
  btn.addEventListener('contextmenu', e => e.preventDefault());
  btn.addEventListener('pointerdown', e => {
    if (!on() || id !== null || e.button > 0) return;
    e.preventDefault();
    if (rxOn()) { rxOpen(false); return; }
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; held = moved = false; grew = null;
    btn.classList.add('down');
    clearTimeout(tapT);
    holdT = setTimeout(open, RX_HOLD_MS);
  });
  btn.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 14) { moved = true; open(); }
    if (held && moved) over(e.clientX, e.clientY);
  });
  const end = (e, ok) => {
    if (e.pointerId !== id) return;
    id = null; edge = 0;
    btn.classList.remove('down');
    clearTimeout(holdT);
    if (!held) { if (ok) { buzz(6); n++; face(n); if (n >= 3) send(); else tapT = setTimeout(send, RX_TAP_MS); } else { n = 0; face(0); } return; }
    held = false;
    btn.dataset.up = Date.now();
    /* Let go while it was still growing: where the finger is once it is there. */
    if (ok && moved && !hot) { $('rxBox').getAnimations({ subtree: true }).forEach(a => a.finish()); over(e.clientX, e.clientY, true); edge = 0; }
    const t = hot;
    aim(null);
    if (!ok) { rxOpen(false); return; }
    if (t) { t.onclick(); if (!t._keep && !rxMix) setTimeout(() => rxOpen(false), 140); return; }
    /* Dragged off everything: never mind. */
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (moved && !(el && (btn.contains(el) || $('rxBox').contains(el)))) rxOpen(false);
  };
  btn.addEventListener('pointerup', e => end(e, true));
  btn.addEventListener('pointercancel', e => end(e, false));
  /* A keyboard or a screen reader: the window. */
  btn.addEventListener('click', e => { if (!on() || e.detail !== 0) return; if (rxOn()) { rxOpen(false); return; } rxMix = false; rxOpen(true, btn); const t = $('rxBox').querySelector('.rx-t'); if (t) t.focus(); });
}
function rxTabSet(v) { rxFull = true; rxTab = v; rxMix = false; prefSet('girgir-react-tab', v); buzz(8); rxPaint(true); }
(function rxInit() {
  const b = $('btnReact'), w = $('rxBox');
  if (!b || !w) return;
  b.innerHTML = barSvg('react');
  b.setAttribute('aria-label', 'React. Tap to send the last one again, hold for your favourites');
  rxBind(b, () => true);
  /* The bar takes a swipe up for itself; a finger that started here is React's. */
  ['pointerdown', 'pointermove'].forEach(n => b.addEventListener(n, e => e.stopPropagation()));
  const o = window.ResizeObserver && new ResizeObserver(rxPlace);
  if (o) { o.observe($('cdBar')); o.observe($('viewLive')); }
  addEventListener('resize', () => { if (rxOn() && document.activeElement !== $('pulseIn')) rxOpen(false); rxPlace(); });
  w.querySelectorAll('.rx-tabs button').forEach(t => { t.onclick = () => rxTabSet(t.dataset.v); });
  /* A tap on the screen behind it closes it and does nothing else (it would play a
     card); the message box, the bar and the avatars keep working. */
  let ate = 0;
  document.addEventListener('pointerdown', e => {
    if (!rxOn() || !e.target.closest || !e.target.closest('#stage, #callKeyer') || e.target.closest('#rxBox, #btnReact')) return;
    rxOpen(false);
    if (e.target.closest('.pl-foot')) return;
    ate = Date.now();
    e.preventDefault(); e.stopPropagation();
  }, true);
  document.addEventListener('click', e => { if (Date.now() - ate < 600 && e.detail) { ate = 0; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && rxOn() && (!$('padSheet') || $('padSheet').hidden)) { const k = rxFrom; rxOpen(false); if (k) k.focus(); } });
  document.addEventListener('focusin', e => { if (e.target === $('pulseIn')) rxOpen(false); });
})();

/* ----- How strong the voice is: a ring around the voice button -----
   Drag along the ring (clockwise is stronger). Kept per voice on this
   phone; the middle is how the voice always sounded. Hidden for the
   straight voice, which has nothing to turn. */
const VR_START = 135, VR_SWEEP = 270;
function vrPoint(k, r) {
  const a = (VR_START + VR_SWEEP * k) * Math.PI / 180;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
}
function vrArc(r) {
  const [x0, y0] = vrPoint(0, r), [x1, y1] = vrPoint(1, r);
  return 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + 'A' + r + ' ' + r + ' 0 1 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2);
}
var vring = null;
function makeVoiceRing() {
  const wrap = ui.voice && ui.voice.parentNode;
  if (!wrap || vring) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'vring');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('role', 'slider');
  svg.setAttribute('aria-label', 'How strong the voice is');
  svg.setAttribute('aria-valuemin', '0');
  svg.setAttribute('aria-valuemax', '100');
  svg.setAttribute('tabindex', '0');
  const d = vrArc(45);
  svg.innerHTML = '<path class="vr-track" d="' + d + '" pathLength="100"/>' +
    '<path class="vr-fill" d="' + d + '" pathLength="100"/>' +
    '<circle class="vr-knob" r="5.5"/>' +
    '<path class="vr-hit" d="' + d + '"/>';
  wrap.append(svg);
  vring = svg;
  const hit = svg.querySelector('.vr-hit');
  /* Wi-Fi 0.94 / 5G 0.41: the ring was hard to drag (a thin arc under the
     finger) and rebuilt the voice on every step, which crackled. Now pressing
     the ring opens a wide slider above the button: slide left and right
     along it, with the word and the ring following, and the voice is rebuilt
     once, when you let go. The slider stays for a moment to fine-tune. */
  let pop = null, popT = 0, dragging = false;
  const closePop = () => { clearTimeout(popT); if (pop) { pop.remove(); pop = null; } wrap.classList.remove('vr-drag'); updateVoiceBtn(); };
  const armClose = () => { clearTimeout(popT); popT = setTimeout(closePop, 2500); };
  const paintPop = () => {
    if (!pop) return;
    const k = voiceAmt(voice);
    pop.querySelector('input').value = String(Math.round(k * 100));
    pop.querySelector('input').style.setProperty('--pct', Math.round(k * 100) + '%');
    pop.querySelector('.vr-word').textContent = voiceStrengthWord(k);
  };
  const setK = k => {
    k = Math.round(Math.max(0, Math.min(1, k)) * 100) / 100;
    if (k === voiceAmt(voice)) return false;
    const step = Math.round(k * 10) !== Math.round(voiceAmt(voice) * 10);
    setVoiceAmt(voice, k);
    paintVoiceRing(); paintPop();
    if (step) buzz(3);
    return true;
  };
  const commit = () => setVoice(voice);
  const openPop = () => {
    if (pop) return pop;
    const v = VOICES.find(x => x.id === voice) || VOICES[0];
    pop = document.createElement('div');
    pop.className = 'vr-pop';
    pop.innerHTML = '<div class="vr-head"><i></i><b class="vr-word"></b></div>' +
      '<input type="range" class="slick" min="0" max="100" step="1" aria-label="How strong the voice is">' +
      '<div class="vr-ends"><span>subtle</span><span>max</span></div>';
    pop.querySelector('i').textContent = v.face + ' ' + v.name;
    document.body.append(pop);
    const r = wrap.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)) + 'px';
    let y = r.top - ph - 10;
    if (y < 8) y = r.bottom + 10;
    pop.style.top = y + 'px';
    const inp = pop.querySelector('input');
    inp.addEventListener('input', () => { setK(Number(inp.value) / 100); armClose(); });
    inp.addEventListener('change', () => { commit(); armClose(); });
    pop.addEventListener('pointerdown', e => e.stopPropagation());
    wrap.classList.add('vr-drag');
    paintPop();
    return pop;
  };
  let sx = 0, k0 = 0;
  hit.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    dragging = true; sx = e.clientX; k0 = voiceAmt(voice);
    try { hit.setPointerCapture(e.pointerId); } catch (_) {}
    openPop(); clearTimeout(popT);
  });
  /* Slide anywhere: the slider follows the finger's sideways movement from
     where it started, so the first touch never jumps the value. */
  hit.addEventListener('pointermove', e => {
    if (!dragging || !pop) return;
    const w = pop.querySelector('input').getBoundingClientRect().width - 24;
    setK(k0 + (e.clientX - sx) / Math.max(1, w));
    holdSay(hit, voiceInfo(voice).face, voiceStrengthWord(voiceAmt(voice)), '', pop);
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    holdSayOff();
    commit();
    armClose();
  };
  hit.addEventListener('pointerup', end);
  hit.addEventListener('pointercancel', end);
  document.addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && e.target !== hit) closePop(); }, true);
  svg.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.1 : 0;
    if (!step) return;
    e.preventDefault();
    if (setK(voiceAmt(voice) + step)) commit();
  });
  vrClose = closePop;
}
var vrClose = null;
function paintVoiceRing() {
  makeVoiceRing();
  if (!vring) return;
  const on = voice !== 'off';
  vring.parentNode.classList.toggle('v-on', on);
  const k = voiceAmt(voice);
  vring.querySelector('.vr-fill').style.strokeDasharray = (k * 100).toFixed(1) + ' 100';
  const [x, y] = vrPoint(k, 45);
  const knob = vring.querySelector('.vr-knob');
  knob.setAttribute('cx', x.toFixed(2));
  knob.setAttribute('cy', y.toFixed(2));
  vring.setAttribute('aria-valuenow', String(Math.round(k * 100)));
  vring.setAttribute('aria-valuetext', voiceStrengthWord(k));
  if (vring.parentNode.classList.contains('vr-drag')) ui.voiceName.textContent = voiceStrengthWord(k);
}
function voiceStrengthWord(k) {
  return k < 0.2 ? 'subtle' : k < 0.4 ? 'light' : k < 0.6 ? 'medium' : k < 0.8 ? 'strong' : 'max';
}
paintVoiceRing();

vrReady = true;

ui.togHalf.onclick = () => {
  halfDuplex = !halfDuplex;
  ui.togHalf.setAttribute('aria-pressed', String(halfDuplex));
  syncDuck();
  save();
};
/* A cached index.html from an older version can be missing a control that the
   newer script wires up. Standing in for it keeps one absent node from
   aborting setup and leaving a dead screen. */
['vNet', 'btnRelink', 'sheet', 'btnSettings', 'btnSheetClose', 'micLvl', 'micVal',
  'togAwake', 'togBg', 'installBar', 'installText', 'btnInstall', 'btnInstallHide',
  'nameIn', 'labelYou', 'labelThem',
  'resumeBar', 'resumeText', 'btnResume', 'btnResumeHide',
  'voice', 'voiceFace', 'voiceName', 'updateBar', 'updateText', 'btnUpdate',
  'verNow', 'verLatest', 'verFoot', 'dropBar', 'dropText', 'btnDropPair',
  'watching', 'codeCam', 'btnCamSwitch', 'btnCamSwitch2', 'btnDrill', 'drillPrompt', 'drillSub', 'drillPanel', 'drillSyms',
  'drillCands', 'drillChoices', 'drillKey', 'drillFeedback', 'drillScore', 'btnDrillSend',
  'btnDrillHear', 'btnDrillDigits', 'btnDrillMarks', 'btnDrillReplay', 'btnDrillSkip',
  'btnDrillBack', 'btnDrillChart', 'morseSheet', 'morseChart', 'btnMorseClose',
  'btnDrillLive', 'drillTogs', 'freeKeyer', 'freePhrase', 'btnMorse', 'callKeyer',
//#wifi
  'callPhrase', 'togRange', 'groupRow', 'btnAdd', 'meters'].forEach(k => {
//#cell
  'callPhrase', 'togRange', 'groupRow', 'btnAdd', 'meters',
  'btnShare', 'btnPasteReply', 'replyRow', 'codeAge', 'qrBox', 'pasteBox', 'btnPasteClip',
  'btnScanQR', 'linkDropWifi',
  'landStep', 'landHead', 'landText', 'btnLandCopy', 'btnLandHome'].forEach(k => {
//#both
  if (!ui[k]) ui[k] = document.createElement('span');
});

function openSheet(on) {
  ui.sheet.hidden = !on;
  if (on) { setTabsMark(); ringReadyLook(); }
}

/* ---- Settings in tabs (owner, 4 December) ----
   The sheet keeps every row it had; the tabs only decide which are shown,
   so nothing a row does, and no id anything else looks up, changes.
   Prototype: Settings.dc.html, six tabs with a sliding pill. */
var SET_TAB = 'you';
/* Where each row lives. A row that is not named here goes to More, so a
   new switch can never vanish — it just lands in the last tab. */
var SET_TABS = {
  you: ['nameBox', 'nameNote', 'btnYourCircle', 'btnSosSet', 'togShowCall'],
//#wifi
  sound: ['ringPref', 'tonePref', 'vibePref', 'prefNote', 'togReplay', 'togHalf', 'togRoger'],
//#cell
  sound: ['togCallEar', 'ringPref', 'tonePref', 'vibePref', 'prefNote', 'togReplay', 'togHalf', 'togRoger'],
//#both
  alerts: ['ringReady', 'togMsgSound', 'iosHead', 'togSysCall', 'pttHead', 'togBubble', 'pttKeyRow', 'linksRow'],
  data: ['togData', 'togRange', 'energyPref', 'togAwake', 'togBg'],
  tools: ['togEar', 'togCarKeys', 'togFollow', 'togBarReel', 'togLefty', 'togFullCall',
    'togPadShake', 'togPadWords', 'togTouchStrength', 'togFeelKeys'],
  more: ['togNativeVoice', 'togDmAway', 'btnDmExport', 'btnMove', 'btnNews', 'btnRules']
};
function setTabOf(el) {
  for (const t in SET_TABS) if (SET_TABS[t].indexOf(el.id) >= 0) return t;
  return '';
}
/* The boxes that only group rows: they show whenever any row inside them
   belongs to the tab you are on. */
var SET_WRAPS = '.switches, #pttBox, .ptt-box';
/* Give every row in the sheet its tab. Runs again whenever rows arrive
   (the app adds a box of its own after the page has loaded). */
function setTabsMark() {
  const card = document.querySelector('#sheet .sheet-card');
  if (!card) return;
  const box = $('pttBox');
  if (box) {
    const h = box.querySelector('h3');
    if (h && !h.id) h.id = 'pttHead';
    const k = box.querySelector('.ptt-key');
    if (k && !k.id) k.id = 'pttKeyRow';
  }
  const wraps = [...card.querySelectorAll(SET_WRAPS)];
  /* In the order they appear, with the grouping boxes seen through, so a
     heading really is followed by its own rows. */
  const rows = [];
  (function walk(parent) {
    [...parent.children].forEach(el => {
      if (el.classList.contains('sheet-head') || el.id === 'setTabs' || el.classList.contains('set-pill')) return;
      if (wraps.indexOf(el) >= 0) { walk(el); return; }
      rows.push(el);
    });
  })(card);
  /* 1. the rows a tab names. */
  rows.forEach(el => { const t = setTabOf(el); if (t) el.dataset.tab = t; });
  /* 2. the rest take the tab of the next named row, so a heading goes with
        what follows it; failing that, the row before. Nothing is left out:
        whatever is still loose lands in More. */
  rows.forEach((el, i) => {
    if (el.dataset.tab) return;
    let t = '';
    for (let j = i + 1; j < rows.length && !t; j++) t = rows[j].dataset.tab || '';
    for (let j = i - 1; j >= 0 && !t; j--) t = rows[j].dataset.tab || '';
    el.dataset.tab = t || 'more';
  });
  /* 3. a box shows for every tab its own rows are in: the inner boxes
        first, as the app's box sits inside another one (Alerts was empty
        the first time Settings opened). */
  wraps.reverse().forEach(w => {
    const ts = [];
    [...w.children].forEach(c => { const t = c.dataset.tab; if (t && ts.indexOf(t) < 0) ts.push(t); });
    w.dataset.tab = ts.join(' ') || 'more';
  });
  /* A tab with no rows on this phone (the app's own rows are not on the
     website) is not shown at all. */
  const strip = $('setTabs');
  if (strip) {
    strip.querySelectorAll('.set-tab').forEach(b => {
      b.hidden = !rows.some(r => (r.dataset.tab || '').split(' ').indexOf(b.dataset.stab) >= 0);
    });
    const live = [...strip.querySelectorAll('.set-tab')].filter(b => !b.hidden);
    strip.style.setProperty('--n', live.length);
    if (live.length && !live.some(b => b.dataset.stab === SET_TAB)) SET_TAB = live[0].dataset.stab;
    live.forEach((b, i) => {
      b.classList.toggle('on', b.dataset.stab === SET_TAB);
      b.setAttribute('aria-selected', b.dataset.stab === SET_TAB ? 'true' : 'false');
      if (b.dataset.stab === SET_TAB) strip.style.setProperty('--pill', i);
    });
  }
  card.dataset.stab = SET_TAB;
}
function setTabShow(id) {
  SET_TAB = id;
  const card = document.querySelector('#sheet .sheet-card');
  if (card) { card.dataset.stab = id; card.scrollTop = 0; }
  /* The pill counts only the tabs that are shown, so a tab this phone does
     not have (the app's own) does not push it along. */
  const strip = $('setTabs');
  const live = strip ? [...strip.querySelectorAll('.set-tab')].filter(b => !b.hidden) : [];
  live.forEach((b, i) => {
    const on = b.dataset.stab === id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on && strip) strip.style.setProperty('--pill', i);
  });
  buzz(6);
}
(function setTabsBind() {
  const strip = $('setTabs');
  if (!strip) return;
  strip.querySelectorAll('.set-tab').forEach(b => {
    b.onclick = ev => { ev.stopPropagation(); setTabShow(b.dataset.stab); };
  });
  strip.style.setProperty('--n', strip.querySelectorAll('.set-tab').length);
  strip.style.setProperty('--pill', 0);
  setTabsMark();
  /* Arrows move between tabs, as a tablist should. */
  strip.addEventListener('keydown', ev => {
    const all = [...strip.querySelectorAll('.set-tab')];
    const i = all.findIndex(b => b.dataset.stab === SET_TAB);
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      const j = (i + (ev.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length;
      setTabShow(all[j].dataset.stab);
      all[j].focus();
      ev.preventDefault();
    }
  });
})();
renderPingPrefs();
ui.btnSettings.onclick = () => openSheet(ui.sheet.hidden);
/* The start screen has no top bar: its tools row has a Settings key. */
if ($('btnStartSettings')) $('btnStartSettings').onclick = () => openSheet(true);
ui.btnSheetClose.onclick = () => openSheet(false);
/* Tapping the backdrop closes it; taps inside the card must not. */
ui.sheet.addEventListener('click', e => { if (e.target === ui.sheet) openSheet(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { openSheet(false); openMorseChart(false); }
});

freeKeyer = makeKeyer(ui.freeKeyer, {
  doneLabel: 'Word done',
  emptyText: 'Finished words build up here. Tap one to hide it and guess it by ear.',
  phraseEl: ui.freePhrase
});
callKeyer = makeKeyer(ui.callKeyer, {
  doneLabel: 'Send word',
  emptyText: 'Morse messages show here on every phone. Key: tap = dot, hold = dash.',
  phraseEl: ui.callPhrase,
  miniEl: $('barMini'),
  onWord: w => sendAll({ t: 'mword', w }),
  onClear: () => sendAll({ t: 'mclear' }),
  onBreak: () => sendAll({ t: 'mbreak' }),
  onPhrase: updateCallPhrase
});
ui.btnMorse.onclick = switchCallScreen;
if ($('btnBarSettings')) $('btnBarSettings').onclick = () => openSheet(true);
ui.btnAdd.onclick = () => openShare(true);

ui.btnDrill.onclick = openDrill;
ui.btnDrillLive.onclick = () => setDrillMode('live');
if (ui.btnDrillBack) ui.btnDrillBack.onclick = closeDrill;
ui.btnDrillSend.onclick = () => setDrillMode('send');
ui.btnDrillHear.onclick = () => setDrillMode('hear');
ui.btnDrillDigits.onclick = () => {
  drillDigits = !drillDigits;
  ui.btnDrillDigits.setAttribute('aria-pressed', String(drillDigits));
  nextDrill();
};
ui.btnDrillMarks.onclick = () => {
  drillMarks = !drillMarks;
  ui.btnDrillMarks.setAttribute('aria-pressed', String(drillMarks));
  nextDrill();
};
ui.btnDrillReplay.onclick = () => playMorseCode(MORSE[drillTarget]);
ui.btnDrillSkip.onclick = () => {
  drillStreak = 0;
  drillSay(drillTarget + '   ' + morsePretty(MORSE[drillTarget]));
  renderDrill();
  clearTimeout(drillNextTimer);
  drillNextTimer = setTimeout(nextDrill, 1400);
};
ui.btnDrillChart.onclick = () => openMorseChart(true);
ui.btnMorseClose.onclick = () => openMorseChart(false);
ui.morseSheet.addEventListener('click', e => { if (e.target === ui.morseSheet) openMorseChart(false); });

ui.drillKey.addEventListener('contextmenu', e => e.preventDefault());
ui.drillKey.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { ui.drillKey.setPointerCapture(e.pointerId); } catch (err) {}
  drillKeyDown();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
  ui.drillKey.addEventListener(type, () => drillKeyUp());
});

ui.micLvl.addEventListener('input', () => setMicGain(+ui.micLvl.value));

ui.nameIn.addEventListener('input', () => setMyName(ui.nameIn.value, true));
ui.nameIn.addEventListener('blur', () => { ui.nameIn.value = myName; });

ui.togBg.onclick = () => {
  stayLinked = !stayLinked;
  ui.togBg.setAttribute('aria-pressed', String(stayLinked));
  if (!channelUp) return;
  micPolicy();
};

ui.togAwake.onclick = () => {
  keepAwake = !keepAwake;
  ui.togAwake.setAttribute('aria-pressed', String(keepAwake));
  if (keepAwake) requestWakeLock();
  else if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
};

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
//#wifi
  if (installFor5g) { showInstallFor5g(); return; }
//#both
  if (isStandalone() || alreadyInstalled()) return;
//#wifi
  ui.installText.textContent = 'Install it so it runs with no internet.';
//#cell
  ui.installText.textContent = 'Install Girgir 5G so it opens like an app.';
//#both
  ui.btnInstall.hidden = false;
  ui.installBar.hidden = false;
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  markInstalled();
//#wifi
  if (installFor5g) showInstallFor5g();
//#both
});

ui.btnInstall.onclick = async () => {
  if (!installEvent) return;
  installEvent.prompt();
  let outcome = 'dismissed';
  try { outcome = (await installEvent.userChoice).outcome; } catch (e) {}
  installEvent = null;
  ui.btnInstall.hidden = true;
  if (outcome === 'accepted') markInstalled();
//#wifi
  if (installFor5g) showInstallFor5g();
//#both
};

ui.btnInstallHide.onclick = markInstalled;

ui.btnUpdate.onclick = () => applyUpdate();
ui.btnDropPair.onclick = () => {
  ui.dropBar.hidden = true;
//#cell
  clearTimeout(referTimer);
//#both
  clearTimeout(standbyTimer);
  standby().catch(e => toast(e.message || 'Could not start', 5000));
};

//#wifi
ui.btnRelink.onclick = () =>
//#cell
/* Relink (top right in a call): a QR code and a link that bring someone
   back, for them to scan or open (in a household, everyone in it can use
   it), and Reconnect now to try by itself. Without a link to share (the
   two-way codes) it makes a fresh invite, as before. */
function rejoinLink() {
  if (house) { const h = houseLoad(); return h ? houseLink(h.key) : ''; }
  if (pair && pair.secret && !pair.closed) return linkFor(PAIR_TAG + pair.secret);
  return '';
}
function reconnectNow() {
  if (house) { houseRelink(); return; }
//#both
  relink().catch(e => toast(e.message || 'Could not relink', 5000));
//#cell
}
function openRelink() {
  const url = rejoinLink();
  const sheet = $('relinkSheet');
  if (!url || !sheet) { reconnectNow(); return; }
  const h = house ? houseLoad() : null;
  $('relinkText').textContent = h
    ? 'Someone in ' + (h.name || 'the group') + ' dropped out? Let them scan this, or send them the link. Opening it brings them back.'
    : 'They dropped out? Let them scan this, or send them the link. Opening it links you up again.';
  try { drawQR(url, $('relinkQR')); } catch (e) { /* too long for a QR: the link still works */ }
  $('btnRelinkSend').onclick = async () => {
    const text = 'Girgir: tap to link up again';
    try {
      if (navigator.share) { await navigator.share({ title: 'Girgir', text, url }); pop('Link sent', 'They link up again as soon as they open it.', 'ok'); return; }
      await navigator.clipboard.writeText(text + '\n' + url);
      pop('Link copied', 'Paste it into WhatsApp or any chat and send it.', 'ok');
    } catch (e) { if (!(e && e.name === 'AbortError')) window.prompt('Copy this link', url); }
  };
  $('btnRelinkNow').onclick = () => { sheet.hidden = true; reconnectNow(); };
  sheet.hidden = false;
}
ui.btnRelink.onclick = openRelink;
if ($('btnRelinkClose')) $('btnRelinkClose').onclick = () => { $('relinkSheet').hidden = true; };

/* Relink in a household: back to the room, and link again with everyone
   seen there who is not linked. */
function houseRelink() {
  const hs = house;
  if (!hs) return;
  if (!hs.open) { hs.tries = 0; houseConnect(); toast('Linking up again\u2026', 2500); return; }
  houseHere();
  const h = houseLoad();
  Object.keys(hs.seen).forEach(id => {
    const x = houseExtra(id);
    if (x && x.joined) return;
    if (x) closeExtra(x);
    if (h && h.me < id) houseOffer(id, hs.seen[id]);
  });
  toast('Linking up again\u2026', 2500);
}
//#both

ui.togRange.onclick = () => {
  setLongRange(!longRange, true);
  toast(longRange ? 'Long range on, both phones' : 'Normal voice, both phones', 2600);
};

ui.togRoger.onclick = () => {
  rogerBeep = !rogerBeep;
  ui.togRoger.setAttribute('aria-pressed', String(rogerBeep));
  save();
};

/* Safety releases. */
window.addEventListener('blur', releaseHold);
/* ----- back in a call after another app (28 December, an iPhone) -----
   iOS stops a Home Screen app a moment after it leaves the screen: its sound,
   its microphone and its link. Nothing a web page does can prevent that, so
   the others are told (z), and on coming back everything is started again at
   once instead of waiting for each part to be found broken: the others'
   sound, the engine, the microphone (micPolicy, on this same event) and the
   way to the room, whose socket often looks open and is dead. */
let awayFrom = 0;
function sleepsAway() { return looksLikeIOS() && !window.GIRGIR_NATIVE; }
function voiceEls() { return [ui.remoteAudio].concat(extras.map(x => x.el)).filter(e => e && e.srcObject); }
function voicesPlay(again) {
  voiceEls().forEach(e => {
    if (again) { const s = e.srcObject; e.srcObject = null; e.srcObject = s; }
    else if (!e.paused) return;
    e.play().catch(() => {
      /* The phone wants a finger first: the next touch does it. */
      window.addEventListener('pointerdown', () => { audio(); voicesPlay(); }, { once: true, capture: true });
    });
  });
}
function soundBack(gone) {
  if (!channelUp) return;
  const long = gone > 3000;
  audio();
  voicesPlay(long && looksLikeIOS());
//#cell
  if (long && house) houseProbe();
//#both
  [700, 2500].forEach(ms => setTimeout(() => { if (channelUp && !document.hidden) { audio(); voicesPlay(); micPolicy(); } }, ms));
  if (long) glog('screen', 'back after ' + Math.round(gone / 1000) + ' s: sound ' + voiceEls().map(e => (e.paused ? 'was stopped' : 'playing')).join(', ') + ', microphone ' + (micRawTrack ? micRawTrack.readyState + (micRawTrack.muted ? ' paused' : '') : 'closed'));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseHold();
    awayFrom = Date.now();
    if (channelUp) sendAll({ t: 'away', z: sleepsAway() ? 1 : 0 });
    /* Without "stay linked", switching to another app frees the microphone
       for it straight away - unless this phone is live in Open mode, which
       is meant to carry on from a pocket. */
    /* The microphone follows the rule (micPolicy, on this same event). */
  } else {
    requestWakeLock();
    if (channelUp) {
      sendAll({ t: 'back' });
      soundBack(awayFrom ? Date.now() - awayFrom : 0);
      /* Back on screen: the rule makes it Ready again (micPolicy). */
    }
  }
});

if (navigator.mediaDevices && 'ondevicechange' in navigator.mediaDevices) {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    if (micIsOpen()) showInput();
    if (!ui.views.live.hidden) refreshOutputs();
  });
}

//#wifi
