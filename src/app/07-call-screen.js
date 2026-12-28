/* ----- The clean call screen (owner's design, 1 December; 1.00 / 0.47) -----
   A call opens on a calm screen: the circles, the voice picture, who is
   talking and the round trip, a PTT | HANDS-FREE toggle, a full-width talk
   bar in PTT, and Mute · End · Speaker (End in the middle). Swipe up, or the
   arrow, for every tool (the screen as before); Back, or the chevron in
   Pulse's tabs, comes back. Setting "Start calls with all the tools" skips it.
   Everything here drives the same functions as the full screen. */
var cleanScreen = false, cleanInfoT = 0;
function fullCallPref() { return prefGet('girgir-full-call', '0') === '1'; }
function setClean(on) {
  const view = ui.views.live;
  on = !!on;
  if (on && typeof pulseBig !== 'undefined' && pulseBig) setPulseBig(false);
  if (on === cleanScreen && view.classList.contains('clean') === on) { paintClean(); return; }
  cleanScreen = on;
  if (on) replayLog.forEach(c => { c.miss = false; });
  if (on && cleanMode === 'pulse') { cleanMode = 'call'; walkieMode(false); }
  view.classList.toggle('clean', on);
  /* The call bar stays on every screen, all the tools included (owner). */
  if ($('cleanDeck')) $('cleanDeck').hidden = false;
  holdPickClose();
  clearInterval(cleanInfoT); cleanInfoT = 0;
  if (on) {
    stageShow('voice');
    cleanInfo();
    cleanInfoT = setInterval(cleanInfo, 800);
  }
  paintClean();
  if (typeof paintMode === 'function') paintMode();
  if (typeof glog === 'function') glog('screen', on ? 'clean call screen' : 'all the tools');
  if (typeof callFit === 'function') requestAnimationFrame(callFit);
}
function cleanInfo() {
  if (!cleanScreen) return;
  /* Straight from who talks: the voice picture stands still off the Call
     screen, so its own words may be old. */
  const t = live ? { who: 'You' } : stageTalker();
  if ($('cdWho')) $('cdWho').textContent = t ? t.who + (live ? ' \u{B7} live' : ' \u{B7} talking') : linkedTold ? 'Quiet' : 'Waiting for someone to join';
  if ($('cdLink')) $('cdLink').textContent = $('vLink') ? $('vLink').textContent.replace(/\u2014/, '') : '';
}
function paintClean() {
  if (!$('cleanDeck')) return;
  const free = mode === 'open';
  const talk = $('cdTalk');
  const on = free ? !openMuted && live : live;
  talk.classList.toggle('live', on);
  talk.classList.toggle('free', free);
  /* The key says what a finger does next, so nothing has to explain it. */
  const muted = free && !on, say = muted ? 'Tap to unmute' : free ? 'Tap to stop' : live ? 'Talking' : replyTo ? 'Hold to reply' : 'Hold to talk';
  if ($('cdTalkText').textContent !== say) $('cdTalkText').textContent = say;
  talk.classList.toggle('muted', muted);
  cleanInfo();
  talk.setAttribute('aria-label', muted ? 'Microphone off. Tap to unmute' : free ? 'Your microphone is on. Tap to stop' : 'Talk: hold to talk, or tap to keep the microphone on');
  paintEnd();
}
/* The call bar (owner, 27 and 28 December): the phone key, Share, the middle
   button, Settings, Talk (mirrored for left-handed people). Every key has one
   job on every screen: Talk talks, the middle button changes the screen, the
   phone key goes back to the call (or hangs up, slid). */
const LEFTY_KEY = 'girgir-lefty';
function paintLefty() { document.body.classList.toggle('lefty', prefGet(LEFTY_KEY, '0') === '1'); }
paintLefty();
/* A talk key (the bar's and the phone screen's). Talk only talks (owner, 28
   December): held, it talks, whatever the mode; a quick tap keeps the
   microphone on, or stops it again. A muted hands-free call is unmuted by a tap
   and talks for as long as the key is held. */
function talkBind(talk, paint, tap) {
  let holdT = 0, holding = '', t0 = null, talkAt = 0;
  const tapTalk = () => {
    if (tap && tap()) return;
    buzz(12);
    if (mode === 'open' && openMuted) talkRelease('pointerup');
    else setMode(mode === 'open' ? 'hold' : 'open');
    paint();
  };
  talk.addEventListener('contextmenu', e => e.preventDefault());
  talk.addEventListener('pointerdown', e => {
    if (t0 || e.button > 0) return;
    e.preventDefault();
    try { talk.setPointerCapture(e.pointerId); } catch (err) {}
    const me = t0 = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
    talkAt = Date.now();
    holding = '';
    clearTimeout(holdT);
    holdT = setTimeout(() => {
      if (t0 !== me || me.far) return;
      holding = talkHeld();
      if (feelKeys()) buzz(22);
      paint();
    }, 180);
  });
  /* A finger that only brushes past, on its way somewhere else, is not a tap:
     it must never switch a microphone on. */
  const drift = e => { if (t0 && e.pointerId === t0.id && !holding && Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > 24) t0.far = true; };
  talk.addEventListener('pointermove', drift);
  const up = e => {
    if (!t0 || (e.pointerId !== undefined && e.pointerId !== t0.id)) return;
    clearTimeout(holdT);
    if (e.type === 'pointerup') drift(e);
    const q = t0, was = holding;
    t0 = null;
    holding = '';
    talkAt = Date.now();
    if (was) {
      talkLetGo(was, e.type);
      if (feelKeys()) buzz([8, 60, 8]);
      paint();
      return;
    }
    if (!q.far && e.type === 'pointerup') tapTalk();
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => talk.addEventListener(type, up));
  /* A keyboard or a screen reader: no finger came with it. */
  talk.addEventListener('click', () => { if (Date.now() - talkAt > 700) tapTalk(); });
}
/* Talk while something is held; talkLetGo gets back what this answered. */
function talkHeld() {
  if (mode === 'open' && openMuted) { talkRelease('pointerup'); return 'open'; }
  if (mode === 'open') setMode('hold');
  talkDown();
  return 'hold';
}
function talkLetGo(was, type) {
  if (was === 'open') { if (mode === 'open' && !openMuted) talkRelease('pointerup'); } else talkRelease(type);
}
(function bindClean() {
  if (!$('cleanDeck')) return;
  talkBind($('cdTalk'), paintClean);
  $('cdPulse').onclick = () => setCleanMode('pulse', 'picked');
  pickBind($('cdShare'), 'share');
  pickBind($('cdSet'), 'set');
  /* A swipe up on the bar (not on its keys): every tool. The centre button's
     own gestures are in bindModes. */
  const deck = $('cleanDeck');
  let sy = null;
  deck.addEventListener('pointerdown', e => { sy = e.target.closest('.cd-talk, .cb2, .cd-nav') ? null : e.clientY; });
  deck.addEventListener('pointermove', e => { if (sy != null && sy - e.clientY > 40) { sy = null; setCleanMode('pulse', 'swipe'); } });
  ['pointerup', 'pointercancel'].forEach(t => deck.addEventListener(t, () => { sy = null; }));
  if ($('btnCleanBack')) $('btnCleanBack').onclick = () => setClean(true);
  if ($('togLefty')) {
    $('togLefty').setAttribute('aria-pressed', String(prefGet(LEFTY_KEY, '0') === '1'));
    $('togLefty').onclick = () => {
      const now = prefGet(LEFTY_KEY, '0') !== '1';
      prefSet(LEFTY_KEY, now ? '1' : '0');
      $('togLefty').setAttribute('aria-pressed', String(now));
      paintLefty();
    };
  }
  document.addEventListener('girgir:channel', ev => {
    if (ev.detail && ev.detail.up) setClean(!fullCallPref());
    else { cleanMode = 'call'; setClean(false); }
  });
})();

/* ----- End: back to the call, or hang up -----
   One key, two jobs that cannot be mixed up (owner, 28 December; it replaces
   the "Back to call" pill, which took the room of the screens). Off the call
   screen a tap goes back to the call and nothing more. Hanging up is always a
   slide, a short one like the phone's own (owner): hold the key (or start
   sliding), everything behind goes out of focus and a pill grows from the key;
   the red phone at its far end hangs up. Let go sooner and it springs back and
   the call goes on; so does the round X beside it. The key shows both ways: a
   mint phone, and under it a red tab with arrows running across. On the call
   screen itself, where there is nothing to go back to, a tap opens the same track. */
var endUI = null;   // {el, dir, trav, x0, p, at, t, f, ready, held}
var endLast = 0;    // when a finger last touched or left either key
const END_HOLD_MS = 320, END_AT = 0.92, END_W = 264;
function endHome() {
  if (typeof phone !== 'undefined' && phone && phone.min) return 'phone';
  const morse = ui.views.live.classList.contains('morse-on');
  if (morse || (cleanScreen && (cleanMode !== 'call' || fxOpen))) return 'call';
  return !cleanScreen && !fullCallPref() ? 'call' : '';
}
function endBack() {
  const to = endHome();
  if (!to) return false;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const morse = ui.views.live.classList.contains('morse-on');
  if (to === 'call' && morse && !cleanScreen && fullCallPref()) openCallKeyer(false, true);
  else if (to === 'call' || morse) setCleanMode('call', 'back');
  if (to === 'phone') phoneMin(false);
  paintEnd();
  return true;
}
function paintEnd() {
  const b = $('cdEnd');
  if (!b) return;
  const back = !!endHome(), face = back ? 'back' : 'end';
  if (b.dataset.face !== face) {
    b.dataset.face = face;
    b.classList.toggle('back', back);
    b.innerHTML = back
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l3 5-2 2c1 3 4 6 7 7l2-2 5 3c0 2-2 3-4 3C10 21 3 14 3 7c0-2 1-4 3-4z"/></svg>'
      : '<svg viewBox="0 0 30 44" aria-hidden="true"><path transform="translate(-.6 -1) scale(1.3)" d="M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.6v-2.6a12 12 0 0 0-6.4 0v2.6l-3.6 1.6z"/><g class="ce-ch" transform="translate(-28 21)"><path d="M34 9l4 4-4 4"/><path d="M41 9l4 4-4 4"/><path d="M48 9l4 4-4 4"/></g></svg>';
    $('cdHang').hidden = !back;
    b.setAttribute('aria-label', back ? 'Back to the call' : 'Hang up. Opens a slider to confirm');
  }
}
function endSlideClose() {
  const u = endUI;
  if (!u) return false;
  endUI = null;
  clearTimeout(u.t);
  clearTimeout(u.f);
  u.el.classList.add('out');
  setTimeout(() => u.el.remove(), 180);
  return true;
}
/* Left alone, it goes away and the call goes on. */
function endRest(ms) {
  const u = endUI;
  if (!u) return;
  u.held = false;
  u.el.classList.remove('held');
  endAt(u.x0);
  clearTimeout(u.t);
  u.t = setTimeout(() => { if (endUI === u) endSlideClose(); }, ms);
}
function endAt(x) {
  const u = endUI;
  if (!u) return;
  u.p = Math.max(0, Math.min(1, (x - u.x0) * u.dir / u.trav));
  u.el.style.setProperty('--p', u.p.toFixed(3));
  u.el.style.setProperty('--tx', (u.p * u.trav * u.dir).toFixed(1) + 'px');
  const ready = u.p >= END_AT;
  if (ready === u.ready) return;
  u.ready = ready;
  u.el.classList.toggle('ready', ready);
  clearTimeout(u.f);
  /* The far end hangs up at once, but not for a flick across that was over
     before it could be read: that one has to stay there a moment. */
  if (ready) u.f = setTimeout(() => { if (endUI === u && u.ready && u.held) endNow(); }, Math.max(0, 250 - (Date.now() - u.at)));
}
function endNow() {
  endSlideClose();
  if (!channelUp && !(typeof ringOut !== 'undefined' && ringOut)) return;
  buzz([20, 60, 30]);
  glog('call', 'hung up with the slider');
  ui.hangup.click();
}
/* Not at the end: the call goes on. A press that never moved leaves the pill
   up for a moment, so it can be tried again; so does a flick too fast to count. */
function endDrop(ok) {
  const u = endUI;
  if (!u) return;
  const moved = ok && !u.ready && u.p > 0.05;
  endRest(5000);
  if (moved) endSlideClose();
}
function endSlide(x, held) {
  if (endUI) endSlideClose();
  if (typeof holdPickClose === 'function') holdPickClose();
  const k = $('cdEnd').parentNode.getBoundingClientRect(), bar = $('cdBar').getBoundingClientRect();
  /* The way across: right, or left for left-handed people. */
  const dir = k.left + k.width / 2 < bar.left + bar.width / 2 ? 1 : -1;
  const d = Math.max(54, Math.min(62, k.width, k.height)), pad = 8, h = d + pad * 2, w = Math.min(END_W, bar.width - d - 12);
  const left = dir > 0 ? bar.left : bar.right - w, top = Math.min(bar.top + bar.height / 2 - h / 2, innerHeight - h - 8);
  const el = document.createElement('div');
  el.className = 'end-ui' + (dir < 0 ? ' rev' : '') + (held ? ' held' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Hang up?');
  el.style.cssText = '--p:0;--tx:0px;--d:' + d + 'px;--pad:' + pad + 'px;--l:' + left + 'px;--t:' + top + 'px;--w:' + w + 'px;--h:' + h + 'px;--x:' + (dir > 0 ? bar.left + Math.min(bar.width, 380) - d : bar.right - Math.min(bar.width, 380)) + 'px';
  const down = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.6v-2.6a12 12 0 0 0-6.4 0v2.6l-3.6 1.6z"/></svg>';
  el.innerHTML = '<div class="eu-track"><i class="eu-fill"></i><span class="eu-t" aria-hidden="true"><svg viewBox="32 6 22 14"><g class="ce-ch"><path d="M34 9l4 4-4 4"/><path d="M41 9l4 4-4 4"/><path d="M48 9l4 4-4 4"/></g></svg></span>' +
    '<button type="button" class="eu-thumb" aria-label="Hang up">' + down + '</button></div>' +
    '<b class="eu-say" role="status">Slide to hang up</b><button type="button" class="eu-stay" aria-label="Stay in the call"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  /* The words over the bar, where no thumb is. */
  el.querySelector('.eu-say').style.cssText = 'left:' + (bar.left + bar.width / 2) + 'px;bottom:' + (innerHeight - Math.min(top, bar.top) + 22) + 'px';
  document.body.append(el);
  endUI = { el, dir, trav: w - d - pad * 2, x0: x, p: 0, at: Date.now(), t: 0, f: 0, ready: false, held: !!held };
  const thumb = el.querySelector('.eu-thumb');
  let id = null;
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    const u = endUI;
    if (!u || u.el !== el || u.held || id != null || e.button > 0) return;
    if (e.target.closest('.eu-stay')) return;
    endLast = Date.now();
    e.preventDefault();
    if (!e.target.closest('.eu-thumb')) { if (!e.target.closest('.eu-track')) id = -1; return; }
    try { thumb.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId;
    clearTimeout(u.t);
    u.x0 = e.clientX;
    u.at = Date.now();
    u.held = true;
    el.classList.add('held');
    buzz(8);
  });
  el.addEventListener('pointermove', e => { if (id === e.pointerId && endUI && endUI.el === el) endAt(e.clientX); });
  ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, e => {
    /* A tap beside the track: stay. Only one that began there, so the finger
       that opened it cannot close it. */
    if (id === -1) { id = null; if (t === 'pointerup') endSlideClose(); return; }
    if (id !== e.pointerId) return;
    id = null;
    endLast = Date.now();
    if (!endUI || endUI.el !== el) return;
    if (t === 'pointerup') endAt(e.clientX);
    endDrop(t === 'pointerup');
  }));
  /* A keyboard or a screen reader presses it: this is the second step already.
     A finger that lifts also clicks what is under it by then: never that. */
  thumb.onclick = () => { if (Date.now() - endLast > 700 && endUI && endUI.el === el && !endUI.held) endNow(); };
  el.querySelector('.eu-stay').onclick = () => { buzz(8); endSlideClose(); };
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); endSlideClose(); $('cdEnd').focus(); }
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === thumb ? el.querySelector('.eu-stay') : thumb).focus(); }
  });
  buzz(18);
  if (!held) endRest(6000);
}
/* The phone on top goes back to the call, the red tab tucked under it opens the slide
   (owner, 28 December). Held or slid, both do the same. */
[$('cdEnd'), $('cdHang')].forEach((b, hang) => {
  if (!b) return;
  const key = $('cdEnd');
  let q = null;
  const tap = keys => {
    buzz(10);
    if (!hang && endBack()) return;
    const r = key.getBoundingClientRect();
    endSlide(r.left + r.width / 2, false);
    if (keys && endUI) { clearTimeout(endUI.t); endUI.el.querySelector('.eu-thumb').focus(); }
  };
  const off = () => { if (q) clearTimeout(q.t); key.parentNode.classList.remove('charge'); };
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    if (q || e.button > 0) return;
    e.preventDefault();
    endLast = Date.now();
    try { b.setPointerCapture(e.pointerId); } catch (err) {}
    const me = q = { id: e.pointerId, x: e.clientX, y: e.clientY, off: false, t: 0 };
    key.parentNode.classList.add('charge');
    me.t = setTimeout(() => { if (q === me && !me.off) { key.parentNode.classList.remove('charge'); me.slid = true; endSlide(me.x, true); } }, END_HOLD_MS);
  });
  const move = e => {
    if (!q || e.pointerId !== q.id) return;
    if (endUI && endUI.held) { endAt(e.clientX); return; }
    if (q.off || q.slid || endUI) return;   // one slide a finger
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (Math.hypot(dx, dy) < 14) return;
    off();
    /* Each arrow is a way to slide: the red one hangs up (as the hold does),
       the other, a slight one, goes back to the call (owner, 28 December). */
    if (Math.abs(dx) <= Math.abs(dy)) { q.off = true; return; }
    q.slid = true;
    if ((dx > 0) !== document.body.classList.contains('lefty')) { endSlide(q.x, true); endAt(e.clientX); }
    else if (endBack()) buzz(10);
  };
  b.addEventListener('pointermove', move);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, e => {
    if (!q || e.pointerId !== q.id) return;
    if (t === 'pointerup') move(e);
    off();
    const was = q;
    q = null;
    endLast = Date.now();
    if (endUI && endUI.held) { endDrop(t === 'pointerup'); return; }
    if (!was.off && !was.slid && t === 'pointerup') tap(false);
  }));
  /* A keyboard or a screen reader: no finger came with it. */
  b.addEventListener('click', () => { if (Date.now() - endLast > 700) tap(true); });
});
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) endSlideClose(); });
paintEnd();

