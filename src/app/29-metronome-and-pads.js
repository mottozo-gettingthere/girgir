/* ----- The metronome (owner, 3 December: "can the metronome be
   controlled?") -----
   Behind 🎛️ on the loop card (owner, 26 December: less technical): the speed
   slider, 👏 Tap the speed and 🔔 Tick-tock (clicking all the time); its ⚙️
   opens this card: SPEED, BEATS per bar 2 3 4 6 (the loud click), LOUDNESS,
   Click while recording. The speed is the loop's, shared with everyone, and
   so are the beats per bar; the clicks are this phone's only. The count of 4
   before a take always clicks. Kept in `girgir-metro` {vol, bar, rec};
   the 🔔 itself is not kept (it stops when the call ends). */
var metro = null, metroOn = false, metroTaps = [], metroAt = 0, metroAsk = null, metroAway = 0, metroAwaySaid = false;
function metroGet() {
  if (metro) return metro;
  let v = {};
  try { v = JSON.parse(prefGet('girgir-metro', '{}')) || {}; } catch (e) {}
  metro = {
    vol: Number.isFinite(v.vol) ? Math.max(0, Math.min(100, v.vol)) : 60,
    bar: [2, 3, 4, 6].includes(v.bar) ? v.bar : 4,
    rec: v.rec !== false
  };
  return metro;
}
function metroSave() { prefSet('girgir-metro', JSON.stringify(metroGet())); }
/* Beats per bar are shared like the speed (in the loop message), so everyone's
   loud click lands together; this phone's last choice starts each call. */
function metroBar() { return loopS.bar || metroGet().bar; }
function metroGain() { return Math.max(0.001, metroGet().vol / 60); }
/* Does a beat at time tt click, and is it the loud one? */
function metroClickAt(tt, j) {
  const m = metroGet();
  const counting = !!(loopRec && loopClk && tt >= loopClk.from - 1e-4 && tt < loopRec.start - 1e-4);
  const inTake = !!(loopClk && !counting && tt >= loopClk.from - 1e-4 && tt < loopClk.to - 1e-4);
  if (!(counting || metroOn || (inTake && m.rec))) return null;
  const bar = counting ? 4 : metroBar();
  return ((j % bar) + bar) % bar === 0;
}
function metroToggle() {
  const ctx = audio();
  if (!ctx) return;
  metroOn = !metroOn;
  metroAt = Date.now(); metroAway = 0;
  if (!metroOn) metroAskClose();
  buzz(8);
  if (metroOn && !loopS.run && !loopRec) { loopT0 = ctx.currentTime + 0.08; loopSf = ctx.currentTime; }
  loopTimerSet();
  metroPaint();
  loopPaint();
}
/* A new speed, keeping where the beat is. */
function loopBpmSet(nb, send) {
  nb = Math.max(40, Math.min(200, Math.round(nb)));
  if (nb === loopS.bpm) return true;
  if (loopRec) { loopSay('Finish recording first'); return false; }
  const ctx = audio();
  if (ctx && (loopS.run || metroOn)) {
    const now = ctx.currentTime, beats = (now - loopT0) / loopB();
    loopT0 = now - beats * 60 / nb; loopSf = now;
  }
  loopS.bpm = nb;
  metroAt = Date.now();
  if (send) loopSend();
  loopPaint();
  metroPaint();
  return true;
}
function metroTap() {
  const ctx = audio(), now = Date.now();
  if (metroTaps.length && now - metroTaps[metroTaps.length - 1] > 2000) metroTaps = [];
  metroTaps.push(now);
  if (metroTaps.length > 5) metroTaps.shift();
  buzz(10);
  if (ctx) loopClick(ctx.currentTime + 0.005, metroTaps.length === 1);
  if (metroTaps.length < 2) { metroPaint(); return; }
  const gaps = metroTaps.slice(1).map((t, i) => t - metroTaps[i]);
  loopBpmSet(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length), true);
}
function metroPaint() {
  const c = document.querySelector('.lp-metrocard');
  if (!c) return;
  const m = metroGet();
  c.querySelector('.mc-bpm').textContent = String(loopS.bpm);
  c.querySelectorAll('[data-a^="b:"]').forEach(b => b.classList.toggle('on', b.dataset.a === 'b:' + metroBar()));
  const r = c.querySelector('[data-a="rec"]');
  r.classList.toggle('on', m.rec); r.setAttribute('aria-pressed', String(m.rec));
  r.textContent = (m.rec ? '✓ ' : '') + 'While recording';
  const go = c.querySelector('[data-a="go"]');
  go.textContent = metroOn ? '■ Stop' : '🔔 All the time';
  go.classList.toggle('on', metroOn);
  const tp = c.querySelector('[data-a="tap"]');
  tp.textContent = metroTaps.length === 1 ? '🥁 Again…' : '🥁 Tap';
}
function metroOpen() {
  if (holdPanel && holdPanel.classList.contains('lp-metrocard')) { holdPickClose(); return; }
  holdPickClose();
  const card = $('loopCard');
  if (!card) return;
  metroTaps = [];
  const w = document.createElement('div');
  w.className = 'lp-metrocard';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Metronome');
  w.innerHTML =
    '<div class="mc-row"><i>SPEED</i><button type="button" data-a="-" aria-label="Slower">−</button><b class="mc-bpm"></b><button type="button" data-a="+" aria-label="Faster">+</button><button type="button" class="mc-tap" data-a="tap" aria-label="Tap in time to set the speed"></button></div>' +
    '<div class="mc-row"><i>BEATS</i>' + [2, 3, 4, 6].map(n => '<button type="button" class="mc-chip" data-a="b:' + n + '">' + n + '</button>').join('') + '</div>' +
    '<div class="mc-vol"></div>' +
    '<div class="mc-row mc-end"><button type="button" class="mc-chip mc-wide" data-a="rec" aria-label="Click while a take is recording"></button><button type="button" class="mc-chip mc-wide mc-go" data-a="go"></button></div>';
  w.querySelector('.mc-vol').append(smoothSlider('LOUDNESS', metroGet().vol, 100, v => { metroGet().vol = v; }, v => {
    metroGet().vol = v; metroSave();
    const ctx = audio(); if (ctx) loopClick(ctx.currentTime + 0.01, true);
  }, v => v ? v + '%' : 'Off'));
  w.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a || '', m = metroGet();
    metroAt = Date.now();
    if (a === '-' || a === '+') { buzz(6); loopBpmSet(loopS.bpm + (a === '+' ? 1 : -1), true); }
    else if (a === 'tap') metroTap();
    else if (a.startsWith('b:')) { buzz(6); m.bar = loopS.bar = Number(a.slice(2)); metroSave(); loopSend(); loopPaint(); }
    else if (a === 'rec') { buzz(6); m.rec = !m.rec; metroSave(); }
    else if (a === 'go') metroToggle();
    metroPaint();
  });
  card.append(w);
  const ch = card.querySelector('.lp-btns');
  if (ch) w.style.top = (ch.offsetTop + ch.offsetHeight + 6) + 'px';
  holdPanel = w;
  metroPaint();
  setTimeout(() => {
    const off = e => {
      if (holdPanel !== w) { document.removeEventListener('pointerdown', off, true); return; }
      if (w.contains(e.target)) return;
      document.removeEventListener('pointerdown', off, true);
      holdPickClose();
    };
    document.addEventListener('pointerdown', off, true);
  }, 0);
}
document.addEventListener('girgir:channel', ev => {
  if (!(ev.detail && ev.detail.up) && metroOn) metroStop();
});
/* The bell alone is this phone's own (owner, 3 December: "better put safe
   guards to save resources"): after LOOP_ASK_MS of bell alone (2 minutes
   with the battery saver) the same slim card asks, and no answer turns it
   off. Off screen nobody can answer: it stops after METRO_AWAY_MS. While
   the loop runs, the loop's own question covers it. */
function metroAskCheck() {
  if (!metroOn) return;
  const now = Date.now();
  if (loopS.run || loopRec) { metroAt = now; metroAway = 0; metroAskClose(); return; }
  if (document.hidden) {
    if (!metroAway) metroAway = now;
    else if (now - metroAway >= METRO_AWAY_MS) { metroStop(); metroAwaySaid = true; }
    return;
  }
  metroAway = 0;
  if (!metroAt) metroAt = now;
  if (metroAsk || loopAsk || timedNow) return;
  const idle = now - metroAt;
  if (idle < (saverOn ? METRO_ASK_SAVER_MS : LOOP_ASK_MS)) return;
  const mins = Math.max(1, Math.round(idle / 60000));
  const p = timedCard('Still ticking?', 'Tick-tock has played ' + mins + (mins === 1 ? ' minute' : ' minutes') + '. It stops unless you keep it.',
    [{ label: '🔔 Keep going', value: 'keep', primary: true }, { label: '⏹ Stop', value: 'stop' }], 12000, 'stop', true);
  metroAsk = timedNow;
  p.then(v => {
    metroAsk = null;
    if (v === 'later' || !metroOn) return;
    if (v === 'keep') { metroAt = Date.now(); return; }
    metroStop();
    loopSay('🔔 Tick-tock stopped');
  });
}
function metroAskClose() { const a = metroAsk; metroAsk = null; if (a && timedNow === a) a.done('later'); }
function metroStop() {
  metroAskClose();
  if (!metroOn) return;
  metroOn = false;
  metroAway = 0;
  loopTimerSet();
  metroPaint();
  loopPaint();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !metroAwaySaid) return;
  metroAwaySaid = false;
  loopSay('🔔 Tick-tock stopped while you were away');
});

/* ----- The pad: strike, hold, let go (Wi-Fi 0.95, 5G 0.42) ----- */
/* How fast a held pad repeats, in ms (0: it does not). */
function instRollMs(kind, n, art) {
  if (kind === 'drums' && art >= 5) return { 6: 90, 8: 85, 9: 100, 11: 190 }[art] || 0;
  if (kind === 'marimba') return 85;
  if (kind === 'cowbell') return 130;
  if (kind === 'clap') return n === 0 ? 380 : n === 5 ? 200 : n === 3 ? 150 : 260;
  if (kind === 'drums') return n >= 4 ? 105 : n >= 2 ? 62 : 0;
  return 0;
}
/* The zone a note lives in (top = highest), for its animation. */
function padZone(kind, n) {
  const pz = ui.ping.querySelector('.pz');
  if (!pz || !pz.children.length) return null;
  const zones = pz.children.length;
  const fromBottom = zones === 3 ? Math.floor(n / 2) : n;
  return pz.children[zones - 1 - fromBottom] || null;
}
/* What a strike looks like: the key goes down, the string shakes, the bar
   bounces, the drum skin gives, the cowbell rattles; and a mark where the
   finger landed. */
function padHit(h, x, y) {
  const z = h.zone;
  if (z) { z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit'); }
  if (h.kind === 'cowbell') { ui.ping.classList.remove('shake'); void ui.ping.offsetWidth; ui.ping.classList.add('shake'); }
  if (typeof x === 'number') {
    const s = document.createElement('span');
    s.className = 'pad-spark k-' + h.kind;
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    ui.ping.append(s);
    setTimeout(() => s.remove(), 600);
  }
}
const padHolds = new Map();
function padStrike(pid, n, x, y, vel, art) {
  const kind = pingKind;
  vel = Math.max(0.25, Math.min(1.5, Number(vel) || 1));
  const v2 = Math.round(vel * 100) / 100;
  touchBuzz(vel);
  const h = { kind, n, zone: padZone(kind, n), roll: 0 };
  const linked = anyLinkOpen();
  if (INST_SUSTAIN[kind]) {
    h.id = Math.random().toString(36).slice(2, 10);
    const semi = instSemi(kind, n);
    const pm = kind === 'guitar' ? guitarTuneGet().mute : kind === 'trumpet' && tpMute;
    if (semi !== null) {
      const gt = kind === 'guitar' ? guitarTuneGet().tone : '';
      h.handle = playInstrument(kind, n, 'You', true, semi, { hold: true, mute: pm, vel, tone: gt });
      const m = { t: 'note', k: kind, n, id: h.id, hold: 1 };
      if (semi !== undefined) m.s = semi;
      if (v2 !== 1) m.v = v2;
      if (pm) m.pm = 1;
      if (gt && gt !== 'wood') m.g = gt;
      if (linked) sendAll(m);
    }
  } else {
    h.one = (nn, a, v, who) => {
      playInstrument(kind, nn, who, true, a, { vel: v });
      if (!anyLinkOpen()) return;
      const m = { t: 'note', k: kind, n: nn };
      if (a !== undefined) m.s = a;
      if (v !== 1) m.v = Math.round(v * 100) / 100;
      sendAll(m);
    };
    h.one(n, art, v2, 'You');
  }
  noteGlow('', kind, true);
  pingRipple('note');
  if (h.zone) h.zone.classList.add('held');
  padHit(h, x, y);
  /* The hi-hat opens while it is held, and shuts when let go. */
  if (kind === 'drums' && art === 5) h.roll = setTimeout(() => { h.open = true; h.one(4, 7, 0.9 * vel); padHat(true); }, 260);
  const every = instRollMs(kind, n, art);
  if (kind === 'clap' && n === 3) {
    /* The crowd held: real applause, kept going until let go. */
    h.roll = setTimeout(() => {
      let i = 0;
      const go = () => {
        funPlay('clap');
        if (anyLinkOpen()) sendAll({ t: 'fx', id: 'clap' });
        loopRecEv({ k: 'f', id: 'clap' });
      };
      go();
      h.roll = setInterval(() => {
        if (++i * every > INST_HOLD_MAX * 1000) { padRelease(pid); return; }
        if (i % 13 === 0) go();
        padAgain(h);
        padHit(h);
      }, every);
    }, 280);
  } else if (every) {
    /* Held past a quick tap: a roll, softer strokes so it stays even. */
    h.roll = setTimeout(() => {
      let i = 0;
      h.roll = setInterval(() => {
        if (++i * every > INST_HOLD_MAX * 1000) { padRelease(pid); return; }
        h.one(n, art, (0.7 + (i % 2) * 0.15) * vel);
        padAgain(h);
        padHit(h);
      }, every);
    }, 280);
  }
  padHolds.set(pid, h);
}
function padHat(open) { const z = document.querySelector('#musicPad > i[data-n="5"]'); if (z) z.classList.toggle('open', open); }
/* A roll shows on the Music pad too. */
function padAgain(h) {
  const z = h.mz;
  if (!z || !z.isConnected) return;
  z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit');
}
function padRelease(pid) {
  const h = padHolds.get(pid);
  if (!h) return;
  padHolds.delete(pid);
  clearTimeout(h.roll); clearInterval(h.roll);
  if (h.open) { h.one(5, 5, 0.45); padHat(false); }
  if (h.handle && h.kind === 'piano' && pianoPedal) {
    pedalNotes.push(h);
    while (pedalNotes.length > 16) noteEnd(pedalNotes.shift());
  } else noteEnd(h);
  if (h.zone) h.zone.classList.remove('held');
  ui.ping.classList.remove('shake');
}
/* Bend a held note by semitones (guitar along the string, trumpet up or
   down); the others get it as `nbend`, at most every 60 ms and the last. */
function padBend(pid, b) {
  const h = padHolds.get(pid);
  if (!h || !h.handle || !h.handle.bend) return;
  b = Math.round(b * 20) / 20;
  if (b === (h.bend || 0)) return;
  h.bend = b;
  h.handle.bend(b);
  if (!h.id || !anyLinkOpen()) return;
  const send = () => { h.bendT = 0; sendAll({ t: 'nbend', id: h.id, b: h.bend }); h.bendAt = Date.now(); };
  if (Date.now() - (h.bendAt || 0) >= 60) send();
  else if (!h.bendT) h.bendT = setTimeout(send, 60);
}
function noteBend(m) {
  const hd = heldIn.get(String(m.id || '').slice(0, 24));
  if (hd && hd.bend) hd.bend(Math.max(-3, Math.min(3, Number(m.b) || 0)));
}
/* Held notes from the others, until their release (or 8 s). */
const heldIn = new Map();
function noteIn(m, who) {
  const kind = String(m.k || '');
  const semi = typeof m.s === 'number' ? m.s : undefined;
  const hold = !!m.hold && typeof m.id === 'string' && !!INST_SUSTAIN[kind];
  const vel = Math.max(0.25, Math.min(1.5, Number(m.v) || 1));
  const hd = playInstrument(kind, Number(m.n) || 0, who, false, semi, { hold, mute: !!m.pm, vel, tone: m.g, by: 'f' + who });
  if (!hold || !hd) return;
  const id = m.id.slice(0, 24);
  const old = heldIn.get(id);
  if (old) old.release();
  heldIn.set(id, hd);
  setTimeout(() => { if (heldIn.get(id) === hd) { hd.release(); heldIn.delete(id); } }, INST_HOLD_MAX * 1000);
}
function noteOff(m) {
  const id = String(m.id || '').slice(0, 24);
  const hd = heldIn.get(id);
  if (hd) { hd.release(); heldIn.delete(id); }
}
/* A ring that spreads out from Ping on each tap and note, outside the
   button where a thumb does not hide it. */
function pingRipple(cls) {
  const w = ui.ping.parentNode;
  if (!w) return;
  const r = document.createElement('span');
  r.className = 'ping-ripple' + (cls ? ' ' + cls : '');
  w.append(r);
  setTimeout(() => r.remove(), 700);
}

/* The instruments for Ping, as a list (a tap on \u266b). The voices have
   their own strip: hold the voice button. */
function openVoices(on, focus) {
  const sh = $('voiceSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  const pbox = $('pingChips');
  if (pbox) {
    pbox.innerHTML = '';
    PING_KINDS.forEach(k => {
      const b = document.createElement('button');
      b.className = 'chip voice-chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(k.id === pingKind));
      b.innerHTML = '<span class="chip-ic">' + k.face + '</span><b></b>';
      b.querySelector('b').textContent = k.name;
      b.onclick = () => {
        setPingKind(k.id);
        if (k.id !== 'ping') playInstrument(k.id, 2);
        openVoices(false);
      };
      pbox.append(b);
    });
  }
}
if ($('btnVoiceClose')) $('btnVoiceClose').onclick = () => openVoices(false);
if ($('voiceSheet')) $('voiceSheet').addEventListener('click', e => { if (e.target === $('voiceSheet')) openVoices(false); });

