/* ----- Share and Settings: one picker each (owner, 27 December) -----
   Press the key and a card of big tiles opens right above it. Lift and tap a
   tile, or keep holding, slide onto one and let go: the same card and the
   same choices either way. A tile opens its page in the card (← goes back) or
   does its job at once. The bar stays lit and in use; the same key, a tap
   outside or Back closes. */
var PICK_SHARE = [
//#cell
  { id: 'texts', n: 'Texts', ic: '\u{1F4AC}', c: '#ffd34d', num: () => friendsLoad().reduce((n, g) => n + dmUnread(g.key), 0) },
  { id: 'friends', n: 'Friends', ic: '\u{1F464}', c: '#8de06a' },
  { id: 'groups', n: 'Groups', ic: '\u{1F3E0}', c: '#7aa5d8' },
//#both
  { id: 'invite', n: 'Invite', ic: '\u{1F517}', c: '#3ddcc4', act: () => { const b = $('shareInvite'); if (b) b.click(); } },
  { id: 'photo', n: 'Photo', ic: '\u{1F5BC}\u{FE0F}', c: '#5ab8ff' },
  { id: 'video', n: 'Video', ic: '\u{1F3AC}', c: '#b68cff' },
  { id: 'place', n: 'Location', ic: '\u{1F4CD}', c: '#ff5fa2' },
  { id: 'note', n: 'Voice note', ic: '\u{1F399}\u{FE0F}', c: '#ff8a4c', act: () => { const b = $('shareVoice'); if (b) b.click(); } }
];
//#cell
/* The person or group whose card the Friends / Groups page is showing. */
var fzWho = '';
/* A call put aside to ring someone else (owner, 3 December). A phone holds
   one link at a time, so this only remembers where to go back to. */
var heldCall = null;
//#both
var PICK_SET = [
  { id: 'fx', n: 'Voice effect', ic: () => { const v = VOICES.find(x => x.id === voice); return v && voice !== 'off' ? v.face : '\u{1F3AD}'; }, c: '#b68cff' },
  { id: 'tones', n: 'Sounds', ic: '\u{1F3B5}', c: '#ff5fa2' },
  { id: 'all', n: 'All settings', ic: '\u{2699}\u{FE0F}', c: '#8aa19e', act: () => openSheet(true) },
  { id: 'out', n: 'Speaker', ic: '\u{1F50A}', c: '#3ddcc4' },
  { id: 'mic', n: 'Microphone', ic: () => micOff ? '\u{1F507}' : '\u{1F399}\u{FE0F}', c: '#ff8a4c' },
  { id: 'vol', n: 'Volume', ic: '\u{1F39A}\u{FE0F}', c: '#f2a93b' }
];
/* A smooth slider (owner: "volume should have a smooth slider"): a thick
   track filled to the value in the page's colour, a big thumb, the value
   beside it, fine steps, and a light tick every quarter. onMove runs while
   dragging (throttled by the caller if heavy), onDone on letting go. */
function smoothSlider(label, value, max, onMove, onDone, fmt) {
  const d = document.createElement('label');
  d.className = 'fz-row';
  d.innerHTML = '<span></span><input type="range" class="fz-range" min="0" step="1"><i></i>';
  d.querySelector('span').textContent = label;
  const inp = d.querySelector('input'), val = d.querySelector('i');
  inp.max = String(max);
  inp.value = String(value);
  inp.setAttribute('aria-label', label);
  const show = () => {
    const v = Number(inp.value);
    inp.style.setProperty('--pct', (max ? v / max * 100 : 0) + '%');
    val.textContent = fmt ? fmt(v) : String(v);
  };
  let q = Math.round(Number(inp.value) / max * 4);
  show();
  inp.addEventListener('input', () => {
    show();
    const nq = Math.round(Number(inp.value) / max * 4);
    if (nq !== q) { q = nq; buzz(4); }
    if (onMove) onMove(Number(inp.value));
  });
  inp.addEventListener('change', () => { if (onDone) onDone(Number(inp.value)); });
  return d;
}
/* The voice effect's strength, live while dragging (rebuilt at most every
   220 ms, as the old strength ring did) and once more on letting go. */
function strengthSlider(label) {
  let t = 0, last = 0;
  const apply = v => { setVoiceAmt(voice, v / 100); setVoice(voice); last = Date.now(); };
  return smoothSlider(label, Math.round(voiceAmt(voice) * 100), 100, v => {
    clearTimeout(t);
    const wait = 220 - (Date.now() - last);
    if (wait <= 0) apply(v); else t = setTimeout(() => apply(v), wait);
  }, v => { clearTimeout(t); apply(v); }, v => v + '%');
}
function pickIs(which) { const w = document.querySelector('.mode-arc.pick'); return w && w.dataset.w === which ? w : null; }
function pickOpen(which) {
  arcClose();
  holdPickClose();
  const btn = $(which === 'set' ? 'cdSet' : 'cdShare'), bar = $('cdBar').getBoundingClientRect(), r = btn.getBoundingClientRect();
  if (!r.width) return null;
//#cell
  fzWho = '';
//#both
  const list = which === 'set' ? PICK_SET : PICK_SHARE, name = which === 'set' ? 'Settings' : 'Share';
  const W = innerWidth, H = innerHeight, big = H > 560 && bar.width >= 440, gap = 12;
  /* No room above the bar (a phone on its side): the card goes beside it. */
  const side = bar.top < 300, left = side && bar.left < W - bar.right;
  const wide = Math.min(big ? 480 : 420, side ? (left ? W - bar.right : bar.left) - 2 * gap : bar.width);
  const cx = r.left + r.width / 2;
  const x = side ? (left ? bar.right + gap : bar.left - gap - wide) : Math.max(bar.left, Math.min(bar.right - wide, cx - wide / 2));
  const wrap = document.createElement('div');
  wrap.className = 'mode-arc pick' + (big ? ' big' : '') + (side ? ' side' : '');
  wrap.dataset.w = which;
  wrap.dataset.at = Date.now();
  wrap.keepFor = '#cdShare, #cdSet';
  /* The dimming leaves the bar out, so it stays bright and its keys work. */
  const q = parseFloat(getComputedStyle($('cdBar')).borderTopLeftRadius) || 30, a = ' a' + q + ' ' + q + ' 0 0 1 ';
  const dim = document.createElement('div');
  dim.className = 'pk-dim';
  dim.style.clipPath = "path(evenodd, 'M0 0H" + W + 'V' + H + 'H0Z M' + (bar.left + q) + ' ' + bar.top + 'H' + (bar.right - q) + a + q + ' ' + q + 'V' + (bar.bottom - q) + a + -q + ' ' + q
    + 'H' + (bar.left + q) + a + -q + ' ' + -q + 'V' + (bar.top + q) + a + q + ' ' + -q + "Z')";
  dim.addEventListener('click', () => { if (Date.now() - Number(wrap.dataset.at) > 450) arcClose(); });
  const card = document.createElement('div');
  card.className = 'pk-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', name);
  card.style.cssText = 'left:' + x + 'px;width:' + wide + 'px;bottom:' + (side ? gap : H - bar.top + gap) + 'px;max-height:' + (side ? H - 2 * gap : bar.top - gap - 56) + 'px;--px:' + (cx - x) + 'px';
  wrap.append(dim, card);
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { arcClose(); btn.focus(); } });
  document.body.append(wrap);
  holdPanel = wrap;
  pickTiles(wrap, list, name);
  barAnim(card, [{ transform: 'translateY(14px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240);
  buzz(10);
  return wrap;
}
function pickIcon(t) { return typeof t.ic === 'function' ? t.ic() : t.ic; }
function pickTiles(wrap, list, name) {
  const card = wrap.querySelector('.pk-card');
  card.textContent = '';
  const h = document.createElement('div');
  h.className = 'pk-head';
  h.innerHTML = '<b></b>';
  h.firstChild.textContent = name;
  const grid = document.createElement('div');
  grid.className = 'pk-grid n' + list.length;
  list.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'pk-tile';
    b.style.setProperty('--c', t.c);
    b.innerHTML = '<span></span><b></b>';
    b.firstChild.textContent = pickIcon(t);
    b.lastChild.textContent = t.n;
    const n = t.num ? t.num() : 0;
    if (n) { const s = document.createElement('i'); s.textContent = n > 9 ? '9+' : n; b.append(s); }
    b._go = () => {
      buzz(8);
      if (t.act) { arcClose(); t.act(); } else pickPage(wrap, list, name, t);
    };
    b.onclick = b._go;
    grid.append(b);
  });
  card.append(h, grid);
}
function pickPage(wrap, list, name, t) {
  const card = wrap.querySelector('.pk-card'), again = () => { if (wrap.isConnected) pickPage(wrap, list, name, t); };
  const same = card.dataset.p === t.id, top = same ? card.scrollTop : 0;
  card.dataset.p = t.id;
  card.textContent = '';
  card.style.setProperty('--c', t.c);
  const h = document.createElement('div');
  h.className = 'pk-head';
  h.innerHTML = '<button class="pk-back" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span></span><b></b>';
//#wifi
  h.children[0].onclick = () => { card.dataset.p = ''; pickTiles(wrap, list, name); };
//#cell
  h.children[0].onclick = () => { card.dataset.p = ''; fzWho = ''; pickTiles(wrap, list, name); };
//#both
  h.children[1].textContent = pickIcon(t);
  h.children[2].textContent = t.n;
  const body = pickBody(t.id, again);
  card.append(h, body);
  card.scrollTop = top;
  if (!same) barAnim(body, [{ transform: 'translateX(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200);
}
function pickBody(id, again) {
  const box = document.createElement('div');
  const push = window.girgirPush && window.girgirPush.settings ? window.girgirPush : null;
  const close = () => arcClose();
  const chip = (label, cur, fn, parent) => {
    const c = document.createElement('button');
    c.className = 'fz-chip' + (cur ? ' cur' : '');
    c.textContent = label;
    c.onclick = ev => { ev.stopPropagation(); fn(); };
    (parent || box).append(c);
    return c;
  };
  const row = () => { const d = document.createElement('div'); d.className = 'fz-chips'; box.append(d); return d; };
  const sub = text => { const s = document.createElement('div'); s.className = 'fz-sub'; s.textContent = text; box.append(s); };
  const slider = (label, src, max, fmt) => {
    if (!src) return;
    box.append(smoothSlider(label, Number(src.value) || 0, max,
      v => { src.value = String(v); src.dispatchEvent(new Event('input', { bubbles: true })); },
      () => src.dispatchEvent(new Event('change', { bubbles: true })), fmt));
  };
  const go = (label, fn, note) => {
    const b = document.createElement('button');
    b.className = 'fz-go';
    b.textContent = label;
    b.onclick = ev => { ev.stopPropagation(); fn(); };
    box.append(b);
    if (note) { const n = document.createElement('div'); n.className = 'fz-hint'; n.textContent = note; box.append(n); }
  };
  const pick = (accept, cam) => {
    const p = $('mediaPick');
    if (!p) return;
    close();
    p.accept = accept;
    if (cam) p.setAttribute('capture', 'environment'); else p.removeAttribute('capture');
    p.click();
    setTimeout(() => p.removeAttribute('capture'), 1000);
  };
  const soundCard = () => { close(); const b = $('btnSound'); if (b) b.click(); };
  if (id === 'out') {
    const chips = [...document.querySelectorAll('#outChips .chip')];
    if (!chips.length) {
      sub('Plays through');
      chip('Choose in Sound', false, soundCard, row());
      return box;
    }
    const r = row();
    chips.forEach(c => chip((((c.querySelector('.chip-ic') || {}).textContent || '') + ' ' + (c.querySelector('b') || c).textContent).trim(),
      c.getAttribute('aria-checked') === 'true', () => { c.click(); setTimeout(again, 120); }, r));
  } else if (id === 'mic') {
    const r = row();
    chip(micOff ? '\u{1F507} Mic off: turn on' : '\u{1F399}\u{FE0F} Mic on', !micOff, () => { const b = $('btnMicOff'); if (b) b.click(); again(); }, r);
    chip('\u{1F9EA} Test', false, () => { close(); const b = $('btnMicTest'); if (b) b.click(); }, r);
//#cell
    chip(hearOn ? '\u{1F3A7} Stop hearing me' : '\u{1F3A7} Hear myself', hearOn, () => { (hearOn ? hearStop() : hearStart()).then(again); }, r);
    if (hearOn) {
      const n = document.createElement('div');
      n.className = 'fz-note hear-meter';
      n.textContent = 'You hear yourself live. Use headphones. It stops in a minute.';
      box.append(n);
    }
//#both
  } else if (id === 'fx') {
    if (fxBlock && voice !== 'off') {
      const n = document.createElement('div');
      n.className = 'fz-note';
      n.textContent = 'Paused (' + fxBlock + '): your voice goes out plain.';
      box.append(n);
    }
    const v = row();
    VOICES.forEach(x => chip(x.face + ' ' + x.name.charAt(0).toUpperCase() + x.name.slice(1), x.id === voice, () => { setVoice(x.id); again(); }, v));
    if (voice && voice !== 'off') box.append(strengthSlider('Strength'));
  } else if (id === 'vol') {
    slider('My voice', $('micLvl'), 200, v => v + '%');
    slider('Others', $('vol'), 100, v => v + '%');
    chip('All sound settings', false, soundCard, row());
  } else if (id === 'tones') {
    /* GirGir's ringtones (the chips in Settings, Android app only); with
       the phone's own, Android's screen picks which of the phone's. */
    const rings = [...document.querySelectorAll('#ringChips .chip')];
    const android = () => { close(); push.settings('ring').catch(() => openSheet(true)); };
    if (push && rings.length) {
      sub('Ringtone');
      const r = row();
      rings.forEach(c => chip((((c.querySelector('.chip-ic') || {}).textContent || '') + ' ' + (c.querySelector('b') || c).textContent).trim(),
        c.getAttribute('aria-checked') === 'true', () => { c.click(); again(); }, r));
      if (ringTone === 'phone') chip('\u{1F4F1} Choose in Android', false, android, r);
    } else if (push) chip('\u{1F4DE} Ringtone', false, android, row());
    sub('Ping');
    const p = row();
    [...document.querySelectorAll('#toneChips .chip')].forEach(c => chip((((c.querySelector('.chip-ic') || {}).textContent || '') + ' ' + (c.querySelector('b') || c).textContent).trim(),
      c.getAttribute('aria-checked') === 'true', () => { c.click(); again(); }, p));
    const vib = document.querySelector('#vibeChips input');
    if (vib && !(vib.closest('.pref') || {}).hidden) slider('Vibration', vib, Number(vib.max) || 4, v => ['Off', 'Light', 'Gentle', 'Strong', 'Max'][v] || String(v));
    if (push) chip('\u{1F514} Phone notifications', false, () => { close(); push.settings('app').catch(() => openSheet(true)); }, row());
//#cell
  } else if (id === 'texts') {
    /* Reach a friend's texts without leaving the call (owner, 3 December). */
    const all = dmAll();
    const rows = friendsLoad().map(g => {
      const t = all[g.key];
      const last = t && t.m.length ? t.m[t.m.length - 1] : null;
      return { g: g, at: last ? last.at || 0 : 0, un: dmUnread(g.key) };
    }).sort((a, b) => b.at - a.at);
    const live = rows.filter(x => x.at > 0);
    const list = live.length ? live.slice(0, 6) : rows.slice(0, 6);
    if (!list.length) {
      go('\u{1F465} Add a friend', () => { close(); const b = $('btnAdd'); if (b) b.click(); },
        'Texts need a friend in GirGir first.');
      return box;
    }
    if (!live.length) sub('No texts yet');
    for (const x of list) {
      const un = x.un ? '  · ' + x.un + ' new' : '';
      go('\u{1F4AC} ' + friendName(x.g) + un, () => { close(); dmOpen(x.g.key); });
    }
    const h = document.createElement('div');
    h.className = 'fz-hint';
    h.textContent = 'Your call keeps running while you text.';
    box.append(h);
  } else if (id === 'friends' || id === 'groups') {
    const fr = id === 'friends';
    /* Where a held call comes back (one tap; the link is made again). */
    if (heldCall && !fzWho) {
      go('\u{21A9}\u{FE0F} Back to ' + heldCall.name, () => {
        close();
        const k = heldCall.key;
        heldCall = null;
        groupUse(k);
      }, 'Links that call up again.');
    }
    const who = fzWho ? ringByKey(fzWho) : null;
    if (!who || (who.kind === 'friend') !== fr) {
      fzWho = '';
      const list = (fr ? friendsLoad() : groupsLoad().filter(g => g.kind !== 'friend'))
        .slice().sort((a, b) => (b.usedAt || 0) - (a.usedAt || 0));
      if (!list.length) {
        go(fr ? '\u{1F465} Add a friend' : '\u{1F465} Start a group',
          () => { close(); const b = $('btnAdd'); if (b) b.click(); },
          fr ? 'Friends you add show up here.' : 'Groups you join show up here.');
        return box;
      }
      for (const g of list.slice(0, 8)) {
        const un = fr ? dmUnread(g.key) : 0;
        go(ringName(g) + (un ? '  · ' + un + ' new' : ''), () => { fzWho = g.key; again(); });
      }
      return box;
    }
    /* Their card: who they are, then what you can do about it. */
    const name = ringName(who);
    sub(name);
    const det = [];
    if (friendLinked(who.key)) det.push('In this call');
    else det.push(wakeTargets(who).length
      ? (fr ? 'Can be rung' : 'Everyone can be rung')
      : 'Link once to enable ringing');
    if (!fr && who.members) det.push(Object.keys(who.members).length + ' people');
    const un = fr ? dmUnread(who.key) : 0;
    if (un) det.push(un + ' new text' + (un > 1 ? 's' : ''));
    const lastC = callsLoad().find(e => e.key === who.key);
    if (lastC) det.push(callLine(lastC).word + ' ' + callWhen(lastC.at));
    const d = document.createElement('div');
    d.className = 'fz-hint';
    d.textContent = det.join(' · ');
    box.append(d);
    if (fr) go('\u{1F4AC} Text ' + name, () => { close(); dmOpen(who.key); },
      'Opens their texts. Your call carries on.');
    go('\u{1F514} Ping ' + name, () => { close(); pingFriend(who.key); },
      fr ? 'A buzz on their phone.' : 'A buzz for everyone in the group.');
    go((fr ? '\u{1F4DE} Call ' : '\u{1F4DE} Ring everyone in ') + name,
      () => { close(); callSwitch(who.key); });
    go('\u{2190} Everyone', () => { fzWho = ''; again(); });
//#both
  } else if (id === 'photo') {
    go('\u{1F5BC}\u{FE0F} Pick photos', () => pick('image/*'));
    go('\u{1F4F8} Take a photo', () => pick('image/*', true), 'Goes to everyone in the call, saved straight to their phone.');
  } else if (id === 'video') {
    go('\u{1F3AC} Pick a video', () => pick('video/*'));
    go('\u{1F3A5} Record a video', () => pick('video/*', true), 'On mobile data you are asked first.');
  } else if (id === 'place') {
    go('\u{1F4CD} Send where I am', () => { close(); const b = $('shareLoc'); if (b) b.click(); }, 'Opens in Maps on their phone. Live location: soon.');
  }
  return box;
}
/* The key opens its card the moment it is pressed, so a tap and a hold are the
   same thing; a finger that slides onto a tile picks it on letting go. */
function pickBind(btn, which) {
  if (!btn) return;
  let id = null, x0 = 0, y0 = 0, moved = false, hot = null;
  const aim = t => {
    if (t === hot) return;
    if (hot) hot.classList.remove('hot');
    hot = t;
    if (t) { t.classList.add('hot'); buzz(6); holdSay(btn, t.querySelector('span').textContent, t.querySelector('b').textContent, '', t.closest('.pk-card')); } else holdSayOff();
  };
  btn.style.touchAction = 'none';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.addEventListener('contextmenu', e => e.preventDefault());
  btn.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0) return;
    e.preventDefault();
    if (pickIs(which)) { arcClose(); return; }
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; moved = false; hot = null;
    pickOpen(which);
  });
  btn.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 12) moved = true;
    const el = moved && document.elementFromPoint(e.clientX, e.clientY);
    aim(el && el.closest ? el.closest('.pk-tile') : null);
  });
  btn.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    id = null;
    if (hot && hot.isConnected) { const t = hot; aim(null); t._go(); }
  });
  btn.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; aim(null); } });
  /* A keyboard or a screen reader. */
  btn.addEventListener('click', e => {
    if (e.detail !== 0) return;
    if (pickIs(which)) { arcClose(); return; }
    const w = pickOpen(which), t = w && w.querySelector('.pk-tile');
    if (t) t.focus();
  });
}
/* Turned or resized: the card's place is no longer right. */
addEventListener('resize', () => { if (document.querySelector('.mode-arc.pick')) arcClose(); });
(function bindModes() {
  const nav = $('cdNav');
  if (!nav) return;
  let sx = 0, sy = 0, id = null, held = false, t = 0, w = null;
  const open = () => { held = true; w = arcOpen(true); if (w) w._down(sx, sy, true); };
  nav.addEventListener('contextmenu', e => e.preventDefault());
  nav.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0) return;
    e.preventDefault();
    try { nav.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId; held = false; w = null; sx = e.clientX; sy = e.clientY;
    clearTimeout(t);
    t = setTimeout(open, 190);
  });
  nav.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (held) { if (w) w._move(e.clientX, e.clientY); return; }
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (dy < -16 && -dy > Math.abs(dx)) { clearTimeout(t); open(); }
    else if (Math.hypot(dx, dy) > 16) clearTimeout(t);
  });
  nav.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    id = null;
    clearTimeout(t);
    if (held) { if (w) w._up(e.clientX, e.clientY); return; }
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < 24) { arcOpen(true); return; }
    if (Math.abs(dx) > Math.abs(dy)) {
      const i = BAR_CENTRE.indexOf(pulseOn() ? 'pulse' : cleanMode), n = BAR_CENTRE.length;
      setCleanMode(BAR_CENTRE[i < 0 ? 0 : (i + (dx < 0 ? 1 : -1) + n) % n], 'swipe');
    } else if (dy > 0) { if (cleanMode === 'call' && cleanScreen) fxToggle(); else setCleanMode('call', 'swipe'); }
    else arcOpen(true);
  });
  nav.addEventListener('pointercancel', () => { id = null; clearTimeout(t); });
  nav.addEventListener('click', e => { if (e.detail === 0) arcOpen(); });
  /* Music pad extras (owner: off by default, a switch each). */
  [['togPadShake', 'girgir-pad-shake', 'pad-shake'], ['togPadWords', 'girgir-pad-words', 'pad-bigwords'],
   ['togTouchStrength', 'girgir-touch-strength', 'touch-strength', '1'], ['togFeelKeys', 'girgir-feel-keys', 'feel-keys']].forEach(([id, key, cls, def = '0']) => {
    const b = $(id), paint = () => { const v = prefGet(key, def) === '1'; document.body.classList.toggle(cls, v); if (b) b.setAttribute('aria-pressed', String(v)); };
    paint();
    if (b) b.onclick = () => { prefSet(key, prefGet(key, def) === '1' ? '0' : '1'); paint(); };
  });
  if ($('togBarReel')) {
    $('togBarReel').setAttribute('aria-pressed', String(barReel()));
    $('togBarReel').onclick = () => {
      prefSet('girgir-bar-reel', barReel() ? '0' : '1');
      $('togBarReel').setAttribute('aria-pressed', String(barReel()));
      paintMode();
    };
  }
  if ($('togFollow')) {
    $('togFollow').setAttribute('aria-pressed', String(followOn()));
    $('togFollow').onclick = () => {
      const now = !followOn();
      prefSet('girgir-follow', now ? '1' : '0');
      $('togFollow').setAttribute('aria-pressed', String(now));
    };
  }
  document.addEventListener('girgir:channel', ev => { if (ev.detail && ev.detail.up) { cleanMode = 'call'; fxOpen = false; paintMode(); } else arcClose(); });
  /* Effects live under Call (owner): a swipe down on the call picture opens
     them, a swipe up closes them. */
  const st = $('stage');
  if (st) {
    let y0 = null, x0 = 0;
    st.addEventListener('pointerdown', e => { y0 = cleanScreen && cleanMode === 'call' ? e.clientY : null; x0 = e.clientX; });
    st.addEventListener('pointerup', e => {
      if (y0 === null) return;
      const dy = e.clientY - y0, dx = e.clientX - x0; y0 = null;
      if (Math.abs(dy) < 50 || Math.abs(dx) > Math.abs(dy)) return;
      if (dy > 0 && !fxOpen) fxToggle(true);
      else if (dy < 0 && fxOpen) fxToggle(false);
    });
  }
  paintMode();
})();

