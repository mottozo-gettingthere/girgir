/* ----- The call screen's modes -----
   Each mode shows one of Pulse's panes on the calm screen, in its own
   colour: Call (the voice picture), Text, Games, Music; Morse opens the
   Morse screen, keyed on its own key. The middle button has them all
   (arcOpen); on it a swipe left or right is the next one, down is the effects
   (in Call) or back to Call. "Follow what I do" (Settings, on by default) lets
   messages, games and notes move the screen by themselves. */
var CMODES = [
  /* The interpreter is out until it comes back through Jisr (owner, 27 December). Its pane stays hidden:
     { id: 'interp', tab: 'interp', c: '#9be15d', label: 'INTERP', name: 'Interpreter', rank: 3 } */
  { id: 'chat', tab: 'chat', c: '#6aa8ff', label: 'TEXT', name: 'Text', rank: 2 },
  /* Pulse has its own screen: messages, chat and the rest over the buttons. */
  { id: 'pulse', tab: '', c: '#9be15d', label: 'PULSE', name: 'Pulse', rank: 1 },
  { id: 'call', tab: 'voice', c: '#3ddcc4', label: 'CALL', name: 'Call', rank: 0 },
  { id: 'games', tab: 'games', c: '#ff5fa2', label: 'GAMES', name: 'Games', rank: 1 },
  { id: 'music', tab: 'music', c: '#b68cff', label: 'MUSIC', name: 'Music', rank: 2 },
  { id: 'morse', tab: 'morse', c: '#f2a93b', label: 'MORSE', name: 'Morse', rank: 3 }
];
var cleanMode = 'call';
function followOn() { return prefGet('girgir-follow', '1') === '1'; }
function cmodeOfTab(tab) { const m = CMODES.find(x => x.tab === tab); return m ? m.id : null; }
/* Pulse is on screen (Morse has a screen of its own). */
function pulseOn() { return !cleanScreen && !ui.views.live.classList.contains('morse-on'); }
function paintMode() {
  const pulse = pulseOn();
  const m = CMODES.find(x => x.id === (pulse ? 'pulse' : cleanMode)) || CMODES.find(x => x.id === 'call');
  const nav = $('cdNav');
  if (!nav) return;
  const bar = $('cdBar'), lbl = nav.querySelector('.cd-navlbl'), ic = nav.querySelector('.cd-ic');
  const fx = fxOpen && m.id === 'call';
  const face = fx ? 'fx' : m.id;
  bar.style.setProperty('--mc', fx ? 'var(--orange)' : m.c);
  bar.dataset.look = barReel() ? 'reel' : 'cards';
  /* Three of the other screens' cards look out from behind the key: there is
     more in there. They are the ones that fan out when it opens. */
  const at = BAR_CENTRE.indexOf(m.id), n = BAR_CENTRE.length;
  document.querySelectorAll('.cd-peek i').forEach((c, i) => c.style.setProperty('--c', CMODES.find(x => x.id === BAR_CENTRE[(at + [n - 1, 1, 2][i]) % n]).c));
  if (lbl) lbl.textContent = fx ? 'Effects' : m.name;
  if (ic && ic.dataset.id !== face) {
    ic.innerHTML = barSvg(face);
    if (ic.dataset.id) barAnim(ic.parentNode, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240, { easing: 'cubic-bezier(.3, 1.45, .5, 1)' });
    ic.dataset.id = face;
  }
  nav.setAttribute('aria-label', 'Screen: ' + m.name + '. Opens Text, Pulse, Call, Games, Music and Morse');
  ui.views.live.dataset.cmode = m.id;
  paintEnd();
  if (cleanScreen) paintClean();
}
function setCleanMode(id, why) {
  const m = CMODES.find(x => x.id === id);
  if (!m) return;
  fxOpen = false;
  if (id === 'pulse' && why === 'auto') return;
  if (why !== 'auto') walkieMode(id === 'pulse');
  if (id === 'pulse') { pulseShow(why); return; }
  /* From Pulse, picking another screen leaves it. */
  if (!cleanScreen && why !== 'auto' && typeof setClean === 'function') setClean(true);
  if (id === 'morse') {
    /* Morse has its own screen with the key; the call bar stays, so the
       centre button leads back to every other mode (owner, 2 December). */
    if (typeof openCallKeyer === 'function' && ui.callKeyer && ui.callKeyer.hidden) openCallKeyer(true, true);
    cleanMode = 'morse';
    paintMode();
    if (why !== 'auto') { buzz(14); modeEnter('morse'); }
    glog('mode', 'morse' + (why ? ' (' + why + ')' : ''));
    return;
  }
  if (ui.views.live.classList.contains('morse-on') && typeof openCallKeyer === 'function') openCallKeyer(false, true);
//#cell
  if (id === 'call' && why === 'picked' && phone && phone.min) phoneMin(false);
//#both
  cleanMode = id;
  stg.pinnedAt = Date.now();
  stageShow(m.tab);
  paintMode();
  if (why !== 'auto') { buzz(14); modeEnter(id); }
  glog('mode', id + (why ? ' (' + why + ')' : ''));
}
/* Pulse (owner, 28 December: Walkie and all the tools in one): it opens on the
   last messages. */
function pulseShow(why) {
  if (ui.views.live.classList.contains('morse-on')) openCallKeyer(false, true);
  cleanMode = 'pulse';
  setClean(false);
  if (pingKind !== 'ping') setPingKind('ping');
  stg.pinnedAt = Date.now();
  stageShow('clips');
  paintMode();
  buzz(14);
  modeEnter('pulse');
  glog('mode', 'pulse' + (why ? ' (' + why + ')' : ''));
}
/* Pulse is push-to-talk: a live hands-free microphone waits while
   it is up, and is on again when this person leaves it (never because of
   something that came in). A muted one is left as it is. */
var walkieWas = false;
function walkieMode(on) {
  if (on) { if (channelUp && mode === 'open' && !openMuted) { walkieWas = true; setMode('hold'); } return; }
  if (!walkieWas) return;
  walkieWas = false;
  if (channelUp && mode === 'hold') setMode('open');
}
document.addEventListener('girgir:channel', ev => {
  if ((ev.detail && ev.detail.up) || !walkieWas) return;
  walkieWas = false;
  mode = 'open';
  save();
});
var fxOpen = false, fxForce = false;
/* Effects under Call: open or close the effects over the call picture. */
function fxToggle(on) {
  on = on === undefined ? !fxOpen : !!on;
  if (on === fxOpen) return;
  fxOpen = on;
  stg.pinnedAt = Date.now();
  stageShow(on ? 'fx' : 'voice');
  paintMode();
  buzz(12);
  glog('mode', on ? 'effects opened' : 'effects closed');
}
function fxPaint() {
  const box = $('fxPane');
  if (!box) return;
  box.innerHTML = '';
  /* Say why an effect is not heard, instead of chips that seem dead. */
  if (fxBlock && voice && voice !== 'off') {
    const n = document.createElement('div');
    n.className = 'fx-note';
    n.innerHTML = '<span></span>';
    n.querySelector('span').textContent = 'Paused (' + fxBlock + '): your voice goes out plain.';
    if (fxBlock !== 'new voice engine') {
      const go = document.createElement('button');
      go.textContent = 'Use anyway';
      go.onclick = () => { fxForce = true; fxBlock = ''; fxBad = fxGood = 0; document.body.classList.remove('fx-block'); glog('effects', 'used anyway'); setVoice(voice); fxPaint(); };
      n.append(go);
    }
    box.append(n);
  }
  VOICES.forEach(v => {
    const b = document.createElement('button');
    b.className = 'fx-chip' + (v.id === voice ? ' on' : '');
    b.innerHTML = '<i></i><b></b>';
    b.querySelector('i').textContent = v.face;
    b.querySelector('b').textContent = v.name;
    b.onclick = () => { setVoice(v.id); fxPaint(); };
    box.append(b);
  });
  if (voice && voice !== 'off') {
    const row = strengthSlider('STRENGTH');
    row.classList.add('fx-amt');
    box.append(row);
  }
}
function arcClose() {
  const a = document.querySelector('.mode-arc');
  if (!a) return false;
  a.remove();
  if (holdPanel === a) holdPanel = null;
  return true;
}
/* ----- The middle button's picker (owner, 27 December) -----
   Two looks, one choice in Settings: a hand of cards (the bar in the mode's
   own colour) or a reel (a dark bar with a thin light line). Hold and slide,
   then let go; or tap, then tap one. Every screen is here, Call in the middle. */
var BAR_CENTRE = ['chat', 'pulse', 'call', 'games', 'music', 'morse'];
var BAR_ICONS = {
  call: '<path d="M6 3l3 5-2 2c1 3 4 6 7 7l2-2 5 3c0 2-2 3-4 3C10 21 3 14 3 7c0-2 1-4 3-4z"/>',
  chat: '<path d="M4 5h16v11H10l-4 4v-4H4z"/>',
  pulse: '<path d="M3 10v4M7.5 7v10M12 3.5v17M16.5 7v10M21 10v4"/>',
  talk: '<rect x="6.5" y="7.5" width="11" height="14" rx="2.5"/><path d="M9.5 7.5V2.5M10 11.5h4M10 14.5h4"/>',
  games: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  morse: '<path d="M3 9h7M15 9h6M3 15h.01M8 15h6M20 15h.01"/>',
  fx: '<path d="M4 12h2l2-6 4 13 3-9 2 2h3"/>'
};
function barSvg(id) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + BAR_ICONS[id] + '</svg>'; }
function barReel() { return prefGet('girgir-bar-reel', '0') === '1'; }
/* Movement only for someone who has not asked for less, and not while the
   battery saver is on. */
function barMoves() { return !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('saver'); }
function barAnim(el, frames, ms, more) {
  if (!el || !el.animate || !barMoves()) return null;
  return el.animate(frames, Object.assign({ duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' }, more || {}));
}
function arcOpen(touch) {
  arcClose();
  holdPickClose();
  const nav = $('cdNav'), r = nav.getBoundingClientRect(), bar = $('cdBar').getBoundingClientRect();
  if (!r.width) return null;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, reel = barReel(), cur = pulseOn() ? 'pulse' : cleanMode;
  const list = BAR_CENTRE.map(id => CMODES.find(m => m.id === id)), n = list.length;
  const wrap = document.createElement('div');
  wrap.className = 'mode-arc bar-pick ' + (reel ? 'reel' : 'cards');
  wrap.setAttribute('role', 'listbox');
  wrap.setAttribute('aria-label', 'Screens');
  wrap.style.setProperty('--bt', bar.top + 'px');
  /* A flat hand that fits between the edges, however narrow the phone. */
  const step = Math.min(reel ? 0 : 74, (Math.min(innerWidth, 480) - 84) / (n - 1)), half = step * (n - 1) / 2 + 40;
  const hx = Math.max(half + 2, Math.min(innerWidth - half - 2, cx)), hy = Math.max(92, cy - 132);
  if (!reel) wrap.style.setProperty('--cw', Math.min(72, step + 2) + 'px');
  let off = Math.max(0, BAR_CENTRE.indexOf(cur)), hot = -1;
  const place = i => {
    if (!reel) {
      const d = i - (n - 1) / 2;
      return { x: hx + d * step, y: hy + d * d * 4, r: d * 5, k: 1, o: 1 };
    }
    const t = (i - off) * 0.56, k = Math.max(0, Math.cos(t));
    return { x: cx + Math.sin(t) * (Math.min(bar.width, 412) / 2 - 24), y: Math.max(48, cy - 122) + (1 - Math.cos(t)) * 36, r: 0, k: 0.45 + 0.6 * k, o: k < 0.1 ? 0 : 1 };
  };
  const at = p => 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + p.r.toFixed(1) + 'deg) scale(' + p.k.toFixed(2) + ')';
  const els = list.map((m, i) => {
    const b = document.createElement('button');
    b.className = 'bp-it' + (m.id === cur ? ' now' : '');
    b.dataset.id = m.id;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', m.name);
    b.setAttribute('aria-selected', String(m.id === cur));
    b.style.setProperty('--c', m.c);
    b.innerHTML = '<span class="bp-in">' + barSvg(m.id) + '<b></b></span>';
    b.querySelector('b').textContent = m.name;
    b.style.transform = at(place(i));
    b.style.visibility = place(i).o ? '' : 'hidden';
    b.addEventListener('focus', () => { if (reel) turn(i); setHot(i); });
    b.addEventListener('click', e => { if (e.detail === 0) hide(i); });
    wrap.append(b);
    return b;
  });
  /* The spring in: out of the button, one after another. */
  const inn = els.map((b, i) => barAnim(b, [{ transform: 'translate(' + cx + 'px,' + cy + 'px) scale(.2)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: at(place(i)), opacity: 1 }],
    300, { delay: Math.abs(i - (n - 1) / 2) * 22, fill: 'backwards', easing: 'cubic-bezier(.3, 1.45, .5, 1)' }));
  const cardsBox = { getBoundingClientRect() {
    const l = els.filter(b => b.style.visibility !== 'hidden').map(b => b.firstChild.getBoundingClientRect()), min = k => Math.min(...l.map(q => q[k])), max = k => Math.max(...l.map(q => q[k]));
    return { left: min('left'), top: min('top') - 34, right: max('right'), bottom: max('bottom'), height: 1 };
  } };
  const setHot = i => {
    if (i === hot) return;
    hot = i;
    els.forEach((b, j) => b.classList.toggle('hot', j === i));
    if (i >= 0) buzz(6);
    /* Under the finger, so its name is said where the hand is not. */
    if (i >= 0 && g) holdSay(nav, els[i].querySelector('svg') ? els[i].querySelector('svg').outerHTML : '', list[i].name, '', cardsBox); else holdSayOff();
  };
  const turn = v => {
    inn.forEach(a => a && a.cancel());
    off = Math.max(0, Math.min(n - 1, v));
    els.forEach((b, i) => { b.style.transform = at(place(i)); b.style.visibility = place(i).o ? '' : 'hidden'; });
    return Math.round(off);
  };
  /* Close with a little life; the sheet stays for that moment so the lifting
     finger's click cannot land on what is underneath. */
  const hide = (i = -1) => {
    holdSayOff();
    if (!wrap.classList.contains('mode-arc')) return;
    wrap.classList.remove('mode-arc');
    wrap.classList.add('out');
    if (holdPanel === wrap) holdPanel = null;
    els.forEach((b, j) => {
      const from = getComputedStyle(b).transform;
      barAnim(b, j === i ? [{ transform: from }, { transform: 'translate(' + cx + 'px,' + cy + 'px) scale(.4)', opacity: 0.2 }] : [{ transform: from, opacity: 1 }, { transform: from, opacity: 0 }], j === i ? 200 : 120, { fill: 'forwards' });
    });
    setTimeout(() => wrap.remove(), 220);
    nav.setAttribute('aria-expanded', 'false');
    if (i >= 0) setCleanMode(list[i].id, 'picked');
  };
  const cardAt = (x, y) => { const e = document.elementFromPoint(x, y), b = e && e.closest ? e.closest('.bp-it') : null; return els.indexOf(b); };
  /* One finger drives it, whether it held the button or landed here. */
  let g = null;
  wrap._down = (x, y, held) => { g = { x, y, off, held, moved: false }; if (!held && !reel) setHot(cardAt(x, y)); };
  wrap._move = (x, y) => {
    if (!g) return;
    if (Math.hypot(x - g.x, y - g.y) > 9) g.moved = true;
    if (!g.moved) return;
    if (reel) { setHot(turn(g.off - (x - g.x) / 52)); return; }
    let b = -1;
    if (y < cy - 52) { b = 0; els.forEach((e, i) => { if (Math.abs(place(i).x - x) < Math.abs(place(b).x - x)) b = i; }); }
    setHot(b);
  };
  wrap._up = (x, y) => {
    const q = g;
    g = null;
    if (!q) return;
    if (q.held && !q.moved) return; /* held and let go: it stays for a tap */
    if (q.moved) { if (hot >= 0 || !q.held) hide(hot); return; }
    hide(cardAt(x, y));
  };
  wrap.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault();
    try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
    wrap._down(e.clientX, e.clientY, false);
  });
  wrap.addEventListener('pointermove', e => wrap._move(e.clientX, e.clientY));
  wrap.addEventListener('pointerup', e => { if (g && !g.held) wrap._up(e.clientX, e.clientY); });
  wrap.addEventListener('pointercancel', () => { if (g && !g.held) g = null; });
  wrap.addEventListener('contextmenu', e => e.preventDefault());
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { hide(); nav.focus(); } });
  document.body.append(wrap);
  holdPanel = wrap;
  nav.setAttribute('aria-expanded', 'true');
  if (reel) setHot(Math.round(off));
  wrap.tabIndex = -1;
  (touch ? wrap : els[Math.max(0, BAR_CENTRE.indexOf(cur))]).focus({ preventScroll: true });
  buzz(10);
  return wrap;
}
/* The finger that held a button open lifts with a click on the dimmed
   backdrop under it; mark the moment so that click does not close it. */
function markUp() { const w = document.querySelector('.mode-arc'); if (w) w.dataset.up = Date.now(); }
/* The new screen opens out of the key that called it. */
function modeEnter(id) {
  const el = id === 'morse' ? ui.callKeyer : document.querySelector('#stage .st-pane:not([hidden])');
  const key = $('cdNav');
  if (!el || !key) return;
  if (barReel()) { barAnim(el, [{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260); return; }
  const a = el.getBoundingClientRect(), k = key.getBoundingClientRect();
  const p = (k.left + k.width / 2 - a.left).toFixed(0) + 'px ' + (k.top + k.height / 2 - a.top).toFixed(0) + 'px';
  barAnim(el, [{ clipPath: 'circle(24px at ' + p + ')' }, { clipPath: 'circle(' + Math.round(Math.hypot(a.width, a.height) + 160) + 'px at ' + p + ')' }], 380);
}
