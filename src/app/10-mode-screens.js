/* ----- Each mode's own screen (owner, 2 December; step 4) -----
   Text: the search hides behind a magnifier and opens when pressed; while
   typing, the bar is a slim strip above the keyboard (End · Done · TALK).
   Music: a pad of six notes (higher is higher) and the instruments.
   Effects: the voices and the strength of the chosen one. Games: the
   buzzer and the answers as one big square pad (CSS). */
/* One touch system for the instruments and the game pad (owner, 3
   December: multitouch, haptics, touch intensity, long taps and swipes in
   every action pad). padTouch(el, {down, move, long, up}) follows each
   finger on its own (pointer capture, so a slide off the element still
   ends right); each gets p = {id, x, y, x0, y0, dx, dy, moved, speed (px
   per ms), vel, fingers, long}. long fires after TOUCH_LONG_MS without
   moving; up gets the swipe direction ('l' 'r' 'u' 'd') of a quick flick
   (TOUCH_SWIPE_PX in under TOUCH_SWIPE_MS), and true when cancelled. */
const TOUCH_LONG_MS = 380, TOUCH_SWIPE_PX = 36, TOUCH_SWIPE_MS = 320;
var touchArea = 0;
/* How hard a finger pressed, about 0.25 (a whisper) to 1.5 (hard), 1 normal
   (Settings → Touch strength off: always 1):
   the screen's pressure where it is real (not the 0 / 0.5 / 1 that most
   touch screens report), else how flat the finger is against the glass
   (a firmer press is a bigger contact patch), against this phone's own
   running average. */
function touchForce(e) {
  const p = e.pressure;
  if (prefGet('girgir-touch-strength', '1') !== '1') return 1;
  if (e.pointerType !== 'mouse' && p > 0 && p !== 0.5 && p !== 1) return Math.max(0.25, Math.min(1.5, 0.2 + p * 1.4));
  const a = (e.width || 0) * (e.height || 0);
  if (e.pointerType === 'touch' && a > 2) {
    const base = touchArea || a;
    touchArea = base * 0.85 + a * 0.15;
    return Math.max(0.25, Math.min(1.5, 1 + (a / base - 1) * 1.2));
  }
  return 1;
}
/* Settings → Feel TALK and the Morse key (owner: off by default). */
function feelKeys() { return prefGet('girgir-feel-keys', '0') === '1'; }
/* A tap you feel, stronger for a harder hit; follows the Vibration setting. */
function touchBuzz(vel) {
  const v = VIBES[pingVibe];
  if (!v || !v.amp) return;
  buzz(Math.max(3, Math.round((4 + (vel || 1) * 10) * v.amp / 200)));
}
function padTouch(el, h) {
  const live = new Map();
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moved: 0, speed: 0, t0: Date.now(), tm: Date.now(), vel: touchForce(e), fingers: live.size + 1, long: false, type: e.pointerType };
    live.set(e.pointerId, p);
    p.lt = setTimeout(() => { if (live.get(p.id) === p && p.moved < 12) { p.long = true; if (h.long) h.long(p); } }, TOUCH_LONG_MS);
    if (h.down) h.down(p, e);
  });
  el.addEventListener('pointermove', e => {
    const p = live.get(e.pointerId);
    if (!p) return;
    const now = Date.now(), d = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    p.speed = d / Math.max(8, now - p.tm);
    p.tm = now; p.x = e.clientX; p.y = e.clientY;
    p.dx = p.x - p.x0; p.dy = p.y - p.y0;
    p.moved = Math.max(p.moved, Math.hypot(p.dx, p.dy));
    if (h.move) h.move(p, e);
  });
  const end = e => {
    const p = live.get(e.pointerId);
    if (!p) return;
    live.delete(e.pointerId);
    clearTimeout(p.lt);
    const cancelled = e.type !== 'pointerup';
    let sw = null;
    if (!cancelled && Math.hypot(p.dx, p.dy) >= TOUCH_SWIPE_PX && Date.now() - p.t0 <= TOUCH_SWIPE_MS)
      sw = Math.abs(p.dx) > Math.abs(p.dy) ? (p.dx > 0 ? 'r' : 'l') : (p.dy > 0 ? 'd' : 'u');
    if (h.up) h.up(p, sw, cancelled);
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, end));
  return live;
}
var chatQuery = '';
(function bindModeScreens() {
  const find = $('chatFind'), q = $('chatQ'), head = $('chatHead');
  if (find && q) {
    const open = on => {
      q.hidden = !on;
      head.classList.toggle('searching', on);
      find.setAttribute('aria-expanded', String(on));
      if (on) q.focus();
      else { q.value = ''; if (chatQuery) { chatQuery = ''; renderChat(); } }
    };
    find.onclick = () => open(q.hidden);
    q.addEventListener('input', () => { chatQuery = q.value.trim().toLowerCase(); renderChat(); });
    q.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
    q.addEventListener('blur', () => { if (!q.value.trim()) setTimeout(() => { if (document.activeElement !== q) open(false); }, 150); });
  }
  if ($('cdDone')) $('cdDone').onclick = () => { const i = document.activeElement; if (i && i.tagName === 'INPUT') i.blur(); else if ($('chatIn')) $('chatIn').blur(); };
  const pad = $('musicPad');
  if (pad) {
    /* Six zones, high to low, and a seventh (the crash) only the drums show. */
    for (const n of [5, 4, 3, 2, 1, 0, 6]) {
      const z = document.createElement('i');
      z.dataset.n = String(n);
      pad.append(z);
    }
    pad.addEventListener('contextmenu', e => e.preventDefault());
    /* Owner: the pad should look and feel like the instrument. Each zone
       is drawn as the instrument (CSS by data-kind), a press moves it as
       the real thing would (a key goes down, a string shakes, a bar or a
       drum head bounces), with a spark where the finger lands; sliding
       onto the next zone plays it (a strum, a glissando). */
    const zoneAt = (x, y) => { const el = document.elementFromPoint(x, y); const z = el && el.closest ? el.closest('#musicPad > i') : null; return z && z.offsetParent ? z : null; };
    const strike = (z, e) => {
      const pid = 'm' + e.pointerId;
      z.classList.add('down');
      z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit');
      const zn = Number(z.dataset.n);
      padStrike(pid, pingKind === 'drums' ? DRUM_ZONES[zn][0] : zn, undefined, undefined, e.vel, padArtOf(z, pingKind, e.clientX, e.clientY));
      if (padHolds.get(pid)) padHolds.get(pid).mz = z;
      if (pingKind === 'trumpet') tpPaint(z);
      if (pingKind === 'clap' && z.dataset.n === '0') { pad.classList.remove('quake'); void pad.offsetWidth; pad.classList.add('quake'); }
      const r = pad.getBoundingClientRect();
      const s = document.createElement('span');
      s.className = pingKind === 'marimba' ? 'mp-mallet' : 'mp-spark k-' + pingKind;
      s.style.left = (e.clientX - r.left) + 'px';
      s.style.top = (e.clientY - r.top) + 'px';
      pad.append(s);
      setTimeout(() => s.remove(), 600);
    };
    /* Every finger on its own (chords, two-hand drums), as hard as it
       pressed (padTouch), sliding onto the next zone plays it; on a held
       guitar string a slide along it bends the note up, on a trumpet valve
       up or down bends it (the real moves). */
    padTouch(pad, {
      down(p) {
        const over = document.elementFromPoint(p.x, p.y);
        if (over && over.closest('.tp-mute')) { tpMuteSet(!tpMute); return; }
        const z = zoneAt(p.x, p.y);
        if (!z) return;
        if (pingKind === 'ping') { setPingKind('piano'); musicInsts(); }
        p.z = z; p.bx = p.x; p.by = p.y;
        strike(z, { pointerId: p.id, clientX: p.x, clientY: p.y, vel: p.vel });
      },
      move(p) {
        if (!p.z) return;
        const nz = zoneAt(p.x, p.y);
        if (nz && nz !== p.z) {
          p.z.classList.remove('down');
          padRelease('m' + p.id);
          p.z = nz; p.bx = p.x; p.by = p.y;
          strike(nz, { pointerId: p.id, clientX: p.x, clientY: p.y, vel: Math.min(1.25, 0.7 + p.speed * 0.35) });
          return;
        }
        if (pingKind === 'guitar') padBend('m' + p.id, Math.min(2, Math.abs(p.x - p.bx) / 45));
        else if (pingKind === 'trumpet') padBend('m' + p.id, Math.max(-2, Math.min(1, (p.by - p.y) / 45)));
      },
      long(p) { if (p.z) touchBuzz(0.3); },
      up(p) {
        if (!p.z) return;
        p.z.classList.remove('down');
        padRelease('m' + p.id);
        tpPaint();
      }
    });
  }
  /* A small phone, or a loop above it, leaves little height: one row then. */
  if (pad && window.ResizeObserver) new ResizeObserver(() => { const h = pad.clientHeight; if (h) pad.classList.toggle('short', h < 130); }).observe(pad);
  setTimeout(musicInsts, 0); /* PING_KINDS is defined further down */
})();
/* Piano tuning (owner, 3 December: tuning options so each instrument plays
   like the real one; piano first). Key (12), octave (-1..+1) and scale for
   the six keys, kept on this phone; the exact pitch goes with each note
   (`s`), so the others hear the same notes. The sustain pedal under the
   keys: hold it, or tap to lock it; while it is down a key let go keeps
   ringing (the others too: its noteoff waits for the pedal). */
const PIANO_SCALES = {
  penta: { name: 'Easy', steps: [0, 2, 4, 7, 9, 12] },
  major: { name: 'Major', steps: [0, 2, 4, 5, 7, 9] },
  minor: { name: 'Minor', steps: [0, 3, 5, 7, 10, 12] },
  blues: { name: 'Blues', steps: [0, 3, 5, 6, 7, 10] }
};
const NOTE_NAMES = ['C', 'C\u266f', 'D', 'E\u266d', 'E', 'F', 'F\u266f', 'G', 'A\u266d', 'A', 'B\u266d', 'B'];
var pianoTune = null, pianoPedal = false, pedalLocked = false;
const pedalNotes = [];
function pianoTuneGet() {
  if (pianoTune) return pianoTune;
  let v = {};
  try { v = JSON.parse(prefGet('girgir-piano-tune', '{}')) || {}; } catch (e) {}
  pianoTune = {
    key: Math.max(0, Math.min(11, v.key | 0)),
    oct: Math.max(-1, Math.min(1, v.oct | 0)),
    scale: PIANO_SCALES[v.scale] ? v.scale : 'penta'
  };
  return pianoTune;
}
function pianoSemi(n) {
  const p = pianoTuneGet();
  return p.key + p.oct * 12 + PIANO_SCALES[p.scale].steps[Math.max(0, Math.min(5, n | 0))];
}
function pianoPaint() {
  const p = pianoTuneGet();
  const say = $('pianoTuneSay');
  if (say) say.textContent = NOTE_NAMES[p.key] + ' ' + PIANO_SCALES[p.scale].name + (p.oct ? (p.oct > 0 ? ' +1' : ' \u22121') : '');
  document.querySelectorAll('#musicPad > i').forEach(z => {
    const s = instSemi(padKind(), Number(z.dataset.n));
    z.dataset.note = s === null ? '\u00d7' : s === undefined ? '' : NOTE_NAMES[((s + (pingKind === 'guitar' ? 4 : 0)) % 12 + 12) % 12];
    z.classList.toggle('dead', s === null);
  });
  if (typeof guitarPaint === 'function') guitarPaint();
  const pd = $('pianoPedal'), ps = $('pianoPedalSay');
  if (pd) { pd.setAttribute('aria-pressed', String(pianoPedal)); pd.classList.toggle('locked', pedalLocked); }
  if (ps) ps.textContent = pedalLocked ? 'locked \u00b7 tap to lift' : 'hold \u00b7 tap to lock';
}
function noteEnd(h) {
  if (h.handle) h.handle.release();
  if (h.id && anyLinkOpen()) sendAll({ t: 'noteoff', id: h.id });
}
function pedalSet(on) {
  pianoPedal = !!on;
  if (!pianoPedal) { pedalLocked = false; pedalNotes.splice(0).forEach(noteEnd); }
  pianoPaint();
}
function pianoTuneOpen() {
  if (holdPanel && holdPanel.classList.contains('mp-tune')) { holdPickClose(); return; }
  holdPickClose();
  const row = $('pianoRow');
  if (!row) return;
  const w = document.createElement('div');
  w.className = 'mp-tune';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Piano tuning');
  const draw = () => {
    const p = pianoTuneGet();
    w.innerHTML = '<div class="mt-row"><i>KEY</i><button type="button" data-a="k-">\u25c0</button><b>' + NOTE_NAMES[p.key] + '</b><button type="button" data-a="k+">\u25b6</button></div>' +
      '<div class="mt-row"><i>OCTAVE</i><button type="button" data-a="o-"' + (p.oct <= -1 ? ' disabled' : '') + '>\u25c0</button><b>' + (p.oct > 0 ? '+1' : p.oct < 0 ? '\u22121' : '0') + '</b><button type="button" data-a="o+"' + (p.oct >= 1 ? ' disabled' : '') + '>\u25b6</button></div>' +
      '<div class="mt-row mt-scales"><i>SCALE</i>' + Object.keys(PIANO_SCALES).map(id => '<button type="button" class="mt-chip' + (id === p.scale ? ' on' : '') + '" data-a="s:' + id + '">' + PIANO_SCALES[id].name + '</button>').join('') + '</div>';
  };
  w.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a, p = pianoTuneGet();
    if (a === 'k-') p.key = (p.key + 11) % 12;
    else if (a === 'k+') p.key = (p.key + 1) % 12;
    else if (a === 'o-') p.oct = Math.max(-1, p.oct - 1);
    else if (a === 'o+') p.oct = Math.min(1, p.oct + 1);
    else if (a && a.startsWith('s:')) p.scale = a.slice(2);
    prefSet('girgir-piano-tune', JSON.stringify(p));
    draw(); pianoPaint();
    if (typeof buzz === 'function') buzz(4);
    playInstrument('piano', 0, undefined, true, pianoSemi(0));
  });
  draw();
  row.parentNode.append(w);
  holdPanel = w;
  setTimeout(() => {
    const off = e => {
      if (holdPanel !== w) { document.removeEventListener('pointerdown', off, true); return; }
      if (w.contains(e.target) || $('pianoTuneBtn').contains(e.target)) return;
      document.removeEventListener('pointerdown', off, true);
      holdPickClose();
    };
    document.addEventListener('pointerdown', off, true);
  }, 0);
}
(function bindPiano() {
  const tb = $('pianoTuneBtn'), pd = $('pianoPedal');
  if (tb) tb.onclick = pianoTuneOpen;
  if (pd) {
    let t0 = 0, wasLocked = false;
    pd.addEventListener('contextmenu', e => e.preventDefault());
    pd.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { pd.setPointerCapture(e.pointerId); } catch (err) {}
      t0 = Date.now(); wasLocked = pedalLocked;
      if (!pianoPedal) pedalSet(true);
      if (typeof buzz === 'function') buzz(6);
    });
    const up = () => {
      if (!t0) return;
      const quick = Date.now() - t0 < 260;
      t0 = 0;
      if (quick && !wasLocked) { pedalLocked = true; pianoPaint(); }
      else pedalSet(false);
    };
    pd.addEventListener('pointerup', up);
    pd.addEventListener('pointercancel', up);
  }
})();
/* Guitar tuning (owner, 3 December, after the piano). CHORDS (default):
   the six strings are a real chord shape (frets on the strings, low E at
   the bottom); tap a chord to strum it, slide across the strings to strum
   by hand; a × string is not played, as on a real guitar. The shape sits
   on the chosen TUNING (Standard, Drop D, Open G, Open D, DADGAD), so an
   open tuning changes how the chords ring, as it does for a player. NOTES:
   key and scale like the piano. CAPO raises everything 0-7 frets; PALM
   MUTE makes short, damped notes (sent as `pm`). Pitches are semitones
   from the guitar's base, E3 (MIDI 52). */
const GT_TUNINGS = {
  std: { name: 'Standard', open: [40, 45, 50, 55, 59, 64] },
  dropd: { name: 'Drop D', open: [38, 45, 50, 55, 59, 64] },
  openg: { name: 'Open G', open: [38, 43, 50, 55, 59, 62] },
  opend: { name: 'Open D', open: [38, 45, 50, 54, 57, 62] },
  dadgad: { name: 'DADGAD', open: [38, 45, 50, 55, 57, 62] }
};
const GT_CHORDS = {
  G: [3, 2, 0, 0, 0, 3], C: [null, 3, 2, 0, 1, 0], D: [null, null, 0, 2, 3, 2], Em: [0, 2, 2, 0, 0, 0],
  Am: [null, 0, 2, 2, 1, 0], F: [1, 3, 3, 2, 1, 1], E: [0, 2, 2, 1, 0, 0], A: [null, 0, 2, 2, 2, 0],
  Dm: [null, null, 0, 2, 3, 1], Open: [0, 0, 0, 0, 0, 0]
};
var guitarTune = null;
function guitarTuneGet() {
  if (guitarTune) return guitarTune;
  let v = {};
  try { v = JSON.parse(prefGet('girgir-guitar-tune', '{}')) || {}; } catch (e) {}
  guitarTune = {
    mode: v.mode === 'notes' ? 'notes' : 'chords',
    chord: GT_CHORDS[v.chord] ? v.chord : 'G',
    tuning: GT_TUNINGS[v.tuning] ? v.tuning : 'std',
    capo: Math.max(0, Math.min(7, v.capo | 0)),
    key: Math.max(0, Math.min(11, v.key | 0)),
    scale: PIANO_SCALES[v.scale] ? v.scale : 'penta',
    mute: !!v.mute,
    tone: GT_TONES[v.tone] ? v.tone : 'wood'
  };
  return guitarTune;
}
function guitarSave() { prefSet('girgir-guitar-tune', JSON.stringify(guitarTuneGet())); }
/* Semitones from E3 for string n (0 = low E), or null for a string the
   chord does not play. */
function guitarSemi(n) {
  const g = guitarTuneGet();
  n = Math.max(0, Math.min(5, n | 0));
  if (g.mode === 'notes') return g.key - 4 + g.capo + PIANO_SCALES[g.scale].steps[n];
  const fr = GT_CHORDS[g.chord][n];
  return fr === null ? null : GT_TUNINGS[g.tuning].open[n] + fr + g.capo - 52;
}
/* The exact pitch an instrument's pad plays: undefined = the old notes. */
function instSemi(kind, n) {
  if (kind === 'piano') return pianoSemi(n);
  if (kind === 'guitar') return guitarSemi(n);
  return undefined;
}
/* Down (low to high) or up. A down-stroke leans on the low strings, an
   up-stroke catches only the high four; strings the chord leaves out are
   stopped, as the hand stops them. */
function guitarStrum(up, vel) {
  const g = guitarTuneGet(), linked = anyLinkOpen(), gap = (vel || 1) < 0.9 ? 12 : 16;
  const order = up ? [5, 4, 3, 2] : [0, 1, 2, 3, 4, 5];
  let i = 0;
  order.forEach(n => {
    const s = guitarSemi(n);
    if (s === null) { if (actx) gtChoke('me|' + n, actx.currentTime); return; }
    const first = i === 0, k = i++, v = Math.round((vel || 1) * (up ? 0.8 : 1.05 - k * 0.05) * 100) / 100;
    setTimeout(() => {
      playInstrument('guitar', n, first ? 'You' : undefined, true, s, { mute: g.mute, vel: v, tone: g.tone });
      if (linked) sendAll(Object.assign({ t: 'note', k: 'guitar', n, s, v }, g.mute ? { pm: 1 } : {}, g.tone !== 'wood' ? { g: g.tone } : {}));
      const z = document.querySelector('#musicPad > i[data-n="' + n + '"]');
      if (z) { z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit'); }
    }, k * gap);
  });
  noteGlow('', 'guitar', true);
}
/* Hold a chord and it keeps strumming, in time with the loop: down, down up,
   up down up, the strum under most songs. Sliding off or letting go stops. */
const GT_PATTERN = [[0, 0, 1.05], [2, 0, 0.85], [3, 1, 0.8], [5, 1, 0.8], [6, 0, 0.95], [7, 1, 0.8]];
var gtJam = null;
function guitarJam(on) {
  if (gtJam) { clearTimeout(gtJam.t); gtJam = null; }
  if (!on) return;
  const ctx = audio();
  if (!ctx) return;
  const me = gtJam = { t: 0 }, H = () => loopB() / 2, t0 = loopS.run || loopRec || metroOn ? loopT0 : ctx.currentTime + H() * 2;
  let k = Math.ceil((ctx.currentTime - t0) / H() + 0.2);
  const step = () => {
    if (gtJam !== me || !channelUp) return;
    const p = GT_PATTERN.find(x => x[0] === ((k % 8) + 8) % 8);
    if (p) { guitarStrum(!!p[1], p[2]); buzz(6); }
    k++;
    arm();
  };
  const arm = () => { me.t = setTimeout(step, Math.max(0, (t0 + k * H() - ctx.currentTime) * 1000)); };
  arm();
}
function guitarPaint() {
  const g = guitarTuneGet(), say = $('guitarTuneSay'), box = $('guitarChords'), row = $('guitarRow'), pad = $('musicPad');
  if (say) { say.textContent = GT_TONES[g.tone].name; say.parentNode.firstChild.textContent = GT_TONES[g.tone].face + ' '; }
  if (row) row.classList.toggle('notes', g.mode === 'notes');
  if (pad) {
    pad.dataset.gt = g.tone;
    /* The chord's fingers on the neck. */
    pad.querySelectorAll(':scope > i').forEach(z => {
      const fr = pingKind === 'guitar' && g.mode === 'chords' ? GT_CHORDS[g.chord][Number(z.dataset.n)] : 0;
      z.style.setProperty('--fr', String(fr || 0));
      z.classList.toggle('fing', !!fr);
    });
  }
  if (!box) return;
  if (box.dataset.drawn !== '1') {
    box.dataset.drawn = '1';
    Object.keys(GT_CHORDS).forEach(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'gt-chord'; b.dataset.c = c; b.textContent = c;
      b.setAttribute('role', 'radio');
      const pick = () => { if (g.chord !== c) { g.chord = c; guitarSave(); pianoPaint(); } };
      b.setAttribute('aria-label', c + ' chord: tap to strum, hold to keep strumming');
      b.onclick = e => { if (e.detail === 0) { pick(); guitarStrum(false); } };
      b.addEventListener('contextmenu', e => e.preventDefault());
      /* Strums as the finger lands; the row still slides sideways. */
      b.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        const v = touchForce(e);
        pick(); touchBuzz(v); guitarStrum(false, v);
        clearTimeout(b.jt);
        b.jt = setTimeout(() => { b.classList.add('jam'); guitarJam(true); }, 420);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { clearTimeout(b.jt); if (b.classList.contains('jam')) { b.classList.remove('jam'); guitarJam(false); } }));
      box.append(b);
    });
  }
  box.querySelectorAll('.gt-chord').forEach(b => { const on = b.dataset.c === g.chord; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
}
function guitarTuneOpen() {
  if (holdPanel && holdPanel.classList.contains('mp-tune')) { holdPickClose(); return; }
  holdPickClose();
  const row = $('guitarRow');
  if (!row) return;
  const w = document.createElement('div');
  w.className = 'mp-tune gt';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Guitar tuning');
  const chips = (label, list, cur, pre) => '<div class="mt-row mt-scales"><i>' + label + '</i>' + list.map(([id, name]) => '<button type="button" class="mt-chip' + (id === cur ? ' on' : '') + '" data-a="' + pre + id + '">' + name + '</button>').join('') + '</div>';
  const draw = () => {
    const g = guitarTuneGet();
    w.innerHTML = chips('SOUND', Object.keys(GT_TONES).map(id => [id, GT_TONES[id].face + ' ' + GT_TONES[id].name]), g.tone, 'g:') +
      chips('PLAY', [['chords', 'Chords'], ['notes', 'Notes']], g.mode, 'm:') +
      (g.mode === 'chords'
        ? chips('TUNING', Object.keys(GT_TUNINGS).map(id => [id, GT_TUNINGS[id].name]), g.tuning, 't:')
        : '<div class="mt-row"><i>KEY</i><button type="button" data-a="k-">\u25c0</button><b>' + NOTE_NAMES[g.key] + '</b><button type="button" data-a="k+">\u25b6</button></div>' +
          chips('SCALE', Object.keys(PIANO_SCALES).map(id => [id, PIANO_SCALES[id].name]), g.scale, 's:')) +
      '<div class="mt-row"><i>CAPO</i><button type="button" data-a="c-"' + (g.capo <= 0 ? ' disabled' : '') + '>\u25c0</button><b>' + (g.capo || 'off') + '</b><button type="button" data-a="c+"' + (g.capo >= 7 ? ' disabled' : '') + '>\u25b6</button>' +
      '<button type="button" class="mt-chip mt-mute' + (g.mute ? ' on' : '') + '" data-a="pm">\u270b Palm mute</button></div>';
  };
  w.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a || '', g = guitarTuneGet();
    if (a.startsWith('g:')) g.tone = a.slice(2);
    else if (a.startsWith('m:')) g.mode = a.slice(2);
    else if (a.startsWith('t:')) g.tuning = a.slice(2);
    else if (a.startsWith('s:')) g.scale = a.slice(2);
    else if (a === 'k-') g.key = (g.key + 11) % 12;
    else if (a === 'k+') g.key = (g.key + 1) % 12;
    else if (a === 'c-') g.capo = Math.max(0, g.capo - 1);
    else if (a === 'c+') g.capo = Math.min(7, g.capo + 1);
    else if (a === 'pm') g.mute = !g.mute;
    guitarSave(); draw(); pianoPaint();
    if (typeof buzz === 'function') buzz(4);
    if (g.mode === 'chords') guitarStrum(false);
    else playInstrument('guitar', 0, undefined, true, guitarSemi(0), { mute: g.mute, tone: g.tone });
  });
  draw();
  row.parentNode.append(w);
  holdPanel = w;
  setTimeout(() => {
    const off = e => {
      if (holdPanel !== w) { document.removeEventListener('pointerdown', off, true); return; }
      if (w.contains(e.target) || $('guitarTuneBtn').contains(e.target)) return;
      document.removeEventListener('pointerdown', off, true);
      holdPickClose();
    };
    document.addEventListener('pointerdown', off, true);
  }, 0);
}
if ($('guitarTuneBtn')) $('guitarTuneBtn').onclick = guitarTuneOpen;
