/* ---------------- audio ---------------- */

function audio() {
  /* Whatever makes a sound wakes a resting call. */
  if (napOn === 2) napTouch();
  if (!channelUp) afterUse();
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    actx = new C();
  }
  /* iOS also has an "interrupted" state (a call, Siri, the microphone
     starting), and a context left in it sends silence. */
  if (actx.state !== 'running' && actx.state !== 'closed') actx.resume().catch(() => {});
  return actx;
}

function bell(ctx, f, t0) {
  [[f, 0.42, 0.62], [f * 2, 0.12, 0.34], [f * 3, 0.045, 0.18]].forEach(([freq, amp, dur]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  });
}

function blip(ctx, f, t0, dur, amp) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(amp, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/* The person being paged picks how a ping sounds and how hard it buzzes on
   their phone (Settings). Each sound is one burst of notes: a ping plays it
   once, an urgent ping three times, the alarm six. The vibration follows
   the very same notes, so each one is felt as it is heard. */
const PING_TONES = {
  bell:   { label: 'Bell',   icon: '\u{1F514}', kind: 'gentle', gap: 0.18,
            notes: [{ f: 880, at: 0, dur: 0.55, wave: 'bell', amp: 0.42 }] },
  chime:  { label: 'Chime',  icon: '\u{1F390}', kind: 'gentle', gap: 0.2,
            notes: [{ f: 1318.5, at: 0, dur: 0.3, wave: 'sine', amp: 0.32 },
                    { f: 987.8, at: 0.17, dur: 0.5, wave: 'sine', amp: 0.32 }] },
  beep:   { label: 'Beep',   icon: '\u{1F4DF}', kind: 'firm', gap: 0.14,
            notes: [{ f: 1250, at: 0, dur: 0.1, wave: 'square', amp: 0.16 },
                    { f: 1250, at: 0.16, dur: 0.1, wave: 'square', amp: 0.16 }] },
  buzzer: { label: 'Buzzer', icon: '\u{1F4EF}', kind: 'strong', gap: 0.12,
            notes: [{ f: 196, at: 0, dur: 0.42, wave: 'sawtooth', amp: 0.3 }] },
  siren:  { label: 'Siren',  icon: '\u{1F6A8}', kind: 'strong', gap: 0.04,
            notes: [{ f: 620, to: 1480, at: 0, dur: 0.48, wave: 'square', amp: 0.2 }] }
};
const PING_REPEATS = [1, 3, 6];
/* Five steps on a slider, Off first (0.94 / 0.41; the old keys keep their
   strength). */
const VIBES = {
  off:    { label: 'Off',    amp: 0 },
  light:  { label: 'Light',  amp: 70 },
  gentle: { label: 'Gentle', amp: 120 },
  strong: { label: 'Strong', amp: 200 },
  max:    { label: 'Max',    amp: 255 }
};
const TONE_KEY = 'girgir-ping-tone', VIBE_KEY = 'girgir-vibe';
const prefGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const prefSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
let pingTone = PING_TONES[prefGet(TONE_KEY, 'bell')] ? prefGet(TONE_KEY, 'bell') : 'bell';
let pingVibe = VIBES[prefGet(VIBE_KEY, 'strong')] ? prefGet(VIBE_KEY, 'strong') : 'strong';

/* Every note of a ping, in seconds from its start. */
function pingTimeline(level, toneName) {
  const tone = PING_TONES[toneName] || PING_TONES.bell;
  const burst = Math.max(...tone.notes.map(n => n.at + n.dur)) + tone.gap;
  const out = [];
  for (let r = 0; r < PING_REPEATS[Math.min(2, Math.max(0, level))]; r++) {
    tone.notes.forEach(n => out.push(Object.assign({}, n, { at: n.at + r * burst })));
  }
  return out;
}

function playNote(ctx, n, t0) {
  if (n.wave === 'bell') { bell(ctx, n.f, t0); return; }
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = n.wave;
  o.frequency.setValueAtTime(n.f, t0);
  if (n.to) o.frequency.linearRampToValueAtTime(n.to, t0 + n.dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(n.amp, t0 + 0.008);
  if (n.wave === 'sine') {
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
  } else {
    /* Square and sawtooth hold their level to the end: they are meant to
       be hard to miss. */
    g.gain.setValueAtTime(n.amp, Math.max(t0 + 0.01, t0 + n.dur - 0.02));
    g.gain.linearRampToValueAtTime(0.0001, t0 + n.dur);
  }
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + n.dur + 0.03);
}

/* The vibration for those notes: on for each note (at least 70 ms, so it
   can be felt), merged where notes touch. Max also fills most of each gap. */
function vibeFor(notes, vibeName) {
  const v = VIBES[vibeName] || VIBES.strong;
  if (!v.amp) return null;
  const spans = [];
  notes.forEach((n, i) => {
    const s = Math.round(n.at * 1000);
    let e = s + Math.max(70, Math.round(n.dur * 1000));
    if (vibeName === 'max') {
      const next = notes[i + 1];
      e = Math.max(e, next ? Math.round(next.at * 1000) - 40 : e + 150);
    }
    const last = spans[spans.length - 1];
    if (last && s <= last[1] + 20) last[1] = Math.max(last[1], e);
    else spans.push([s, e]);
  });
  const timings = [], amplitudes = [];
  let t = 0;
  spans.forEach(([s, e]) => {
    timings.push(Math.max(0, s - t), e - s);
    amplitudes.push(0, v.amp);
    t = e;
  });
  return { timings, amplitudes };
}

function vibrate(pattern) {
  if (!pattern) return;
  if (window.girgirVibrate && window.girgirVibrate(pattern.timings, pattern.amplitudes)) return;
  buzz(pattern.timings);
}

/* A ping as heard and felt on this phone. Returns how long it lasts (ms). */
function playPing(level, toneName, vibeName) {
  const notes = pingTimeline(level, toneName || pingTone);
  const ctx = audio();
  if (ctx) {
    const t0 = ctx.currentTime + 0.03;
    notes.forEach(n => playNote(ctx, n, t0 + n.at));
  }
  vibrate(vibeFor(notes, vibeName || pingVibe));
  const ms = Math.round(Math.max(...notes.map(n => n.at + n.dur)) * 1000) + 120;
  duck(ms);
  return ms;
}

/* Settings: Ping sound and Vibration, tapped to choose and to try. */
function renderPingPrefs() {
  const tones = $('toneChips'), vibes = $('vibeChips');
  if (tones) {
    tones.innerHTML = '';
    Object.entries(PING_TONES).forEach(([key, t]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(key === pingTone));
      b.innerHTML = '<span class="chip-ic">' + t.icon + '</span><b>' + t.label + '</b><small>' + t.kind + '</small>';
      b.onclick = () => { pingTone = key; prefSet(TONE_KEY, key); renderPingPrefs(); playPing(1); };
      tones.appendChild(b);
    });
  }
  /* Ringtone: only where GirGir calls can ring (the Android app). */
  const rings = $('ringChips');
  if (rings) {
    const row = rings.closest('.pref');
//#wifi
    if (row) row.hidden = !window.girgirPush;
//#cell
    if (row) row.hidden = !window.girgirPush || !!window.girgirPush.web;
//#both
    rings.innerHTML = '';
    Object.entries(RING_TONES).filter(([key]) => ringOk(key)).forEach(([key, t]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(key === ringTone));
      b.innerHTML = '<span class="chip-ic">' + t.icon + '</span><b>' + t.label + '</b><small>' + t.kind + '</small>';
      b.onclick = () => {
        ringTone = key;
        prefSet(RING_KEY, key);
        if (window.girgirPush && window.girgirPush.setRing) window.girgirPush.setRing(key);
        renderPingPrefs();
        ringStart(key, { once: true, preview: true });
      };
      rings.appendChild(b);
    });
  }
  if (vibes) {
    const row = vibes.closest('.pref');
    if (row) row.hidden = !(window.girgirVibrate || navigator.vibrate);
    const keys = Object.keys(VIBES);
    let inp = vibes.querySelector('input');
    if (!inp) {
      vibes.removeAttribute('role');
      vibes.classList.add('vibe-slider');
      vibes.innerHTML = '<div class="vibe-top"><b class="vibe-word"></b></div>' +
        '<input type="range" class="slick" min="0" max="' + (keys.length - 1) + '" step="1" aria-label="Vibration strength">' +
        '<div class="vibe-ticks">' + keys.map(k => '<span>' + VIBES[k].label + '</span>').join('') + '</div>';
      inp = vibes.querySelector('input');
      inp.addEventListener('input', () => {
        const key = keys[Number(inp.value)] || 'strong';
        if (key === pingVibe) return;
        pingVibe = key; prefSet(VIBE_KEY, key); renderPingPrefs();
        if (key !== 'off') vibrate(vibeFor(pingTimeline(1, pingTone), key));
      });
    }
    const i = Math.max(0, keys.indexOf(pingVibe));
    inp.value = String(i);
    inp.style.setProperty('--pct', (i / (keys.length - 1) * 100) + '%');
    inp.setAttribute('aria-valuetext', VIBES[pingVibe].label);
    vibes.querySelector('.vibe-word').textContent = VIBES[pingVibe].label;
    [...vibes.querySelectorAll('.vibe-ticks span')].forEach((s, j) => s.classList.toggle('on', j === i));
  }
}

/* ringtones:start (android-app/scripts/render-ringtones.mjs turns this
   section into the Android app's ring files, so it uses nothing from the
   rest of the page) */
/* GirGir's own ringtones, synthesised here (no sound files on the page).
   Glow (the default): soft glass bells, for quiet places. Beacon: CQ in
   Morse, the radio call "calling anyone", fast and bright, for when a call
   must not be missed. Phone: the phone's own ringtone (Android plays it; on
   screen, the urgent ping). GirGir, the signature, is kept for later
   (`later`: not offered, not rendered for Android; the owner's word,
   2 December): a neon pluck spelling GG in Morse (dah dah dit, dah dah dit)
   over a rising and falling arch, E A B | C# B A, with an echo on the Morse
   beat. Deleting `later` (and rendering the files again) brings it back.
   A tone is one cycle (`cycle` s, its pause included) that the ring repeats.
   Notes are [start s, length s, MIDI note, level]. */
function ringMorse(code, u, pitch) {
  const out = [];
  let t = 0, i = 0;
  for (const ch of code) {
    if (ch === ' ') { t += 2 * u; continue; }
    const d = ch === '-' ? 3 * u : u;
    out.push([t, d, typeof pitch === 'function' ? pitch(ch, i) : pitch[i % pitch.length], 1]);
    i++;
    t += d + u;
  }
  return out;
}
const RING_U = 0.1, BEACON_U = 0.065;
const RING_TONES = {
  girgir: { label: 'GirGir', icon: '\u{2728}', kind: 'signature', inst: 'neon', vol: 0.95, later: true,
            cycle: 2.1 + 7 * RING_U, echo: [3 * RING_U, 0.3, 0.3, 2600],
            pad: { notes: [57, 64, 71], amp: 0.018, cut: 1500 },
            notes: ringMorse('--. --.', RING_U, [76, 81, 83, 85, 83, 81]) },
  glow:   { label: 'Glow', icon: '\u{1F319}', kind: 'gentle', inst: 'glass', vol: 0.58, tap: 0.09,
            cycle: 4.2, echo: [0.36, 0.34, 0.3, 2200],
            pad: { notes: [62, 69], amp: 0.02, cut: 900 },
            notes: [[0, 0.5, 74, 0.8], [0.36, 0.5, 81, 0.75], [0.72, 0.5, 78, 0.75], [1.08, 0.5, 85, 0.75],
                    [1.44, 1.1, 88, 0.85], [2.52, 0.5, 83, 0.6], [2.88, 1.1, 81, 0.7]] },
  beacon: { label: 'Beacon', icon: '\u{1F4E1}', kind: 'alert', inst: 'laser', vol: 0.92,
            cycle: 27 * BEACON_U + 7 * BEACON_U, echo: [2 * BEACON_U, 0.18, 0.18, 5000],
            sweep: { from: 700, to: 2100, len: 0.26, amp: 0.22 },
            notes: ringMorse('-.-. --.-', BEACON_U, ch => ch === '-' ? 88 : 93) },
  phone:  { label: 'Phone', icon: '\u{1F4F1}', kind: 'phone\u{2019}s own' }
};
const RING_KEY = 'girgir-ringtone';
const ringHz = m => 440 * Math.pow(2, (m - 69) / 12);

/* The voices. Each plays one note of length d at t0 into out. */
const RING_VOICES = {
  /* Two detuned saws and a square an octave down, through a resonant
     filter that closes fast: a bright pluck with a glassy edge. */
  neon(ctx, out, f, t0, d, lvl) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 5;
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(700, f * 1.7), t0 + 0.24);
    const end = t0 + d, rel = 0.38;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(lvl, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(lvl * 0.5, t0 + Math.min(d, 0.14));
    g.gain.setValueAtTime(lvl * 0.5, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
    [['sawtooth', 1, -9, 0.5], ['sawtooth', 1, 9, 0.5], ['square', 0.5, 0, 0.32]].forEach(([w, k, cents, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = w;
      o.frequency.value = f * k;
      o.detune.value = cents;
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t0);
      o.stop(end + rel + 0.05);
    });
    lp.connect(g).connect(out);
  },
  /* FM bells: a soft body (ratio 1) and a bright tine (ratio 7) that fades
     in a blink, like an electric piano heard through glass. */
  glass(ctx, out, f, t0, d, lvl) {
    const c = ctx.createOscillator(), g = ctx.createGain();
    c.type = 'sine';
    c.frequency.value = f;
    const len = Math.max(1.2, d + 1);
    [[1, 1.5, 0.08, len * 0.7], [7, 0.9, 0.001, 0.09]].forEach(([ratio, i0, i1, t]) => {
      const m = ctx.createOscillator(), mg = ctx.createGain();
      m.type = 'sine';
      m.frequency.value = f * ratio;
      mg.gain.setValueAtTime(f * i0, t0);
      mg.gain.exponentialRampToValueAtTime(f * i1, t0 + t);
      m.connect(mg).connect(c.frequency);
      m.start(t0);
      m.stop(t0 + len + 0.05);
    });
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(lvl * 0.6, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(lvl * 0.22, t0 + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    c.connect(g).connect(out);
    c.start(t0);
    c.stop(t0 + len + 0.05);
  },
  /* A square and a saw an octave up, each note starting a little sharp
     and dropping into tune in 20 ms: a laser blip, hard to miss. */
  laser(ctx, out, f, t0, d, lvl) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    const end = t0 + d;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(lvl * 0.5, t0 + 0.003);
    g.gain.setValueAtTime(lvl * 0.5, Math.max(t0 + 0.004, end - 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.02);
    [['square', 1, 0.6], ['sawtooth', 2.006, 0.28]].forEach(([w, k, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = w;
      o.frequency.setValueAtTime(f * k * 1.26, t0);
      o.frequency.exponentialRampToValueAtTime(f * k, t0 + 0.02);
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t0);
      o.stop(end + 0.05);
    });
    lp.connect(g).connect(out);
  }
};

/* A soft chord swelling under the cycle, and Beacon's rising sweep that
   leads back into the next cycle. */
function ringPad(ctx, out, tone, t0) {
  const p = tone.pad, len = tone.cycle;
  const g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = p.cut;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(p.amp, t0 + len * 0.3);
  g.gain.setValueAtTime(p.amp, t0 + len * 0.62);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  p.notes.forEach(m => [-12, 12].forEach(cents => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = ringHz(m);
    o.detune.value = cents;
    o.connect(lp);
    o.start(t0);
    o.stop(t0 + len + 0.05);
  }));
  lp.connect(g).connect(out);
}
function ringSweep(ctx, out, tone, t0) {
  const s = tone.sweep, at = t0 + tone.cycle - s.len - 0.03;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(s.from, at);
  o.frequency.exponentialRampToValueAtTime(s.to, at + s.len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(s.amp, at + s.len * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, at + s.len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + s.len + 0.05);
}

/* Where a ring plays: its level and the echo, into dest. */
function ringBus(ctx, dest, tone, gain) {
  const bus = ctx.createGain(), sq = ctx.createDynamicsCompressor(), master = ctx.createGain();
  /* Evens the plucks out so a ring is loud without peaks. */
  sq.threshold.value = -20;
  sq.knee.value = 8;
  sq.ratio.value = 4;
  sq.attack.value = 0.003;
  sq.release.value = 0.15;
  master.gain.value = tone.vol * gain;
  bus.connect(sq);
  sq.connect(master);
  master.connect(dest);
  if (tone.echo) {
    const [time, fb, wet, cut] = tone.echo;
    const d = ctx.createDelay(1), f = ctx.createGain(), lp = ctx.createBiquadFilter(), w = ctx.createGain();
    d.delayTime.value = time;
    f.gain.value = fb;
    lp.type = 'lowpass';
    lp.frequency.value = cut;
    w.gain.value = wet;
    bus.connect(d);
    d.connect(lp);
    lp.connect(f);
    f.connect(d);
    lp.connect(w);
    w.connect(sq);
  }
  return { bus, master };
}

/* One cycle of a ringtone from t0. */
function ringCycle(ctx, out, key, t0) {
  const tone = RING_TONES[key];
  tone.notes.forEach(n => RING_VOICES[tone.inst](ctx, out, ringHz(n[2]), t0 + n[0], n[1], n[3]));
  if (tone.pad) ringPad(ctx, out, tone, t0);
  if (tone.sweep) ringSweep(ctx, out, tone, t0);
}
/* When a ring buzzes, in ms: on for each note (at least 70 ms; a tone with
   `tap` gives each note a short tap instead), and the length of a cycle. */
function ringFeel(key) {
  const tone = RING_TONES[key], spans = [];
  tone.notes.forEach(n => {
    const s = Math.round(n[0] * 1000);
    const e = s + Math.max(70, Math.round((tone.tap || n[1]) * 1000));
    const last = spans[spans.length - 1];
    if (last && s <= last[1] + 20) last[1] = Math.max(last[1], e);
    else spans.push([s, e]);
  });
  return { spans, cycle: Math.round(tone.cycle * 1000) };
}
/* ringtones:end */

/* Ringing on this phone: the ringtone chosen in Settings (girgir-ringtone;
   Android's own ring follows it through girgirPush.setRing). ringStart
   repeats it, buzzing with its notes at the Vibration strength, until the
   stop it returns is called. {once}: one cycle that also quiets the call
   for that moment (a call arriving during a call, or trying a tone). */
const ringOk = k => !!(RING_TONES[k] && !RING_TONES[k].later);
let ringTone = ringOk(prefGet(RING_KEY, 'glow')) ? prefGet(RING_KEY, 'glow') : 'glow';
let ringNow = null;
function ringBuzz(key) {
  const v = VIBES[pingVibe] || VIBES.strong;
  if (!v.amp) return null;
  const timings = [], amplitudes = [];
  let t = 0;
  ringFeel(key).spans.forEach(([s, e]) => {
    timings.push(Math.max(0, s - t), e - s);
    amplitudes.push(0, v.amp);
    t = e;
  });
  return { timings, amplitudes };
}
function ringStart(key, opt) {
  opt = opt || {};
  ringStop();
  if (!ringOk(key)) key = ringTone;
  const tone = RING_TONES[key];
  /* The phone's own ringtone is Android's to play; on screen, the urgent
     ping as before. */
  if (!tone.notes) { if (!opt.preview) playPing(2); return () => {}; }
  const ctx = audio();
  if (!ctx) return () => {};
  const r = ringNow = { ctx, out: ringBus(ctx, ctx.destination, tone, opt.gain || 1), at: ctx.currentTime + 0.06, timers: [] };
  const feel = ringBuzz(key);
  if (opt.once) duck(Math.round(tone.cycle * 1000));
  const next = () => {
    if (ringNow !== r) return;
    ringCycle(ctx, r.out.bus, key, r.at);
    if (feel) r.timers.push(setTimeout(() => { if (ringNow === r) vibrate(feel); }, Math.max(0, (r.at - ctx.currentTime) * 1000)));
    r.at += tone.cycle;
    if (opt.once) r.timers.push(setTimeout(() => ringStop(r, true), (r.at - ctx.currentTime) * 1000 + 1500));
    else r.timers.push(setTimeout(next, Math.max(30, (r.at - ctx.currentTime - 0.5) * 1000)));
  };
  next();
  return () => ringStop(r);
}
function ringStop(r, quiet) {
  r = r || ringNow;
  if (!r || r.done) return;
  r.done = true;
  if (ringNow === r) ringNow = null;
  r.timers.forEach(clearTimeout);
  const g = r.out.master.gain, t = r.ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(0, t + 0.15);
  setTimeout(() => { try { r.out.master.disconnect(); } catch (e) { /* gone */ } }, 400);
  if (!quiet) vibrate({ timings: [0, 1], amplitudes: [0, 0] });
}

function playRoger() {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  blip(ctx, 700, t, 0.06, 0.14);
  blip(ctx, 540, t + 0.07, 0.09, 0.14);
}

function playSent() {
  const ctx = audio();
  if (!ctx) return;
  blip(ctx, 1200, ctx.currentTime, 0.05, 0.06);
}

/* Mute incoming audio briefly so a tone is not buried under speech. */
function duck(ms) {
  incomingOff = ui.remoteAudio.muted = true;
  syncExtrasOutput();
  clearTimeout(duckTimer);
  duckTimer = setTimeout(syncDuck, ms);
}
function syncDuck() {
  /* In open channel both sides transmit continuously, so ducking on `live`
     would mute the other person for the whole call. It only means anything
     while a press-to-talk gate is what opens the mic. */
  incomingOff = speakerOff || musQuiet || (halfDuplex && live && mode !== 'open');
  ui.remoteAudio.muted = incomingOff || gdVoiceOff('p');
  syncExtrasOutput();
}

/* iOS ignores volume on media elements. Detect it rather than show a dead slider. */
function initVolume() {
  const a = ui.remoteAudio;
  const prev = a.volume;
  try {
    a.volume = 0.42;
    volumeWorks = Math.abs(a.volume - 0.42) < 0.02;
  } catch (e) { volumeWorks = false; }
  a.volume = volumeWorks ? volume / 100 : prev;
  ui.volRow.hidden = !volumeWorks;
  ui.volNote.hidden = volumeWorks;
  if (volumeWorks) {
    ui.vol.value = String(volume);
    ui.volVal.textContent = String(volume);
    ui.vol.oninput = () => {
      volume = Number(ui.vol.value);
      ui.volVal.textContent = String(volume);
      a.volume = volume / 100;
      syncExtrasOutput();
      save();
    };
  }
}

/* Where sound comes out in a browser. On an iPhone Safari always plays a call out loud
   (WebKit asks for the loudspeaker whenever the microphone is open); the ear can only be
   chosen from its own list of outputs, setSinkId, on iOS 26 or later. navigator.audioSession
   cannot choose it, and its type 'playback' ENDS the microphone: never use that in a call.
   See docs/notes/sound.md, Speaker on an iPhone. */
function looksLikeIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
}

async function refreshOutputs() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outs = devices.filter(d => d.kind === 'audiooutput');
    if (!outs.length || typeof ui.remoteAudio.setSinkId !== 'function') { showDefaultRouting(); return; }
    const current = ui.outSel.value;
    ui.outSel.innerHTML = '';
    /* Safari's list has no entry for "as it is": without one, its first output looked chosen. */
    if (hasAudioSession() && !outs.some(d => d.deviceId === 'default')) outs.unshift({ deviceId: '', label: 'Automatic' });
    outs.forEach(d => {
      const o = document.createElement('option');
      o.value = d.deviceId;
      o.textContent = d.label || (d.deviceId === 'default' ? 'Default output' : 'Output');
      ui.outSel.appendChild(o);
    });
    if (current && outs.some(d => d.deviceId === current)) ui.outSel.value = current;
    ui.outSel.hidden = false;
    ui.outNote.hidden = true;
  } catch (e) { showDefaultRouting(); }
//#cell
  phonePaint();
//#both
}

function hasAudioSession() {
  try { return !!(navigator.audioSession && 'type' in navigator.audioSession); }
  catch (e) { return false; }
}

/* An iPhone's outputs in a browser: its ear and its loudspeaker, and how many others.
   `none`: it cannot choose. Null on anything else. */
function iphoneOuts() {
  if (!/iPhone/.test(navigator.userAgent) || audioRoutePlugin()) return null;
  const l = ui.outSel.hidden ? [] : [...ui.outSel.options].filter(o => o.value && o.value !== 'default');
  const ear = l.find(o => /receiver|earpiece/i.test(o.textContent)), loud = l.find(o => o !== ear && /speaker/i.test(o.textContent));
  return { none: l.length < 2, ear, loud, simple: !!(ear && loud && l.length === 2), atEar: !!ear && ui.outSel.value === ear.value };
}

/* From a tap: Safari refuses it otherwise. */
async function outputUse(id) {
  try {
    await Promise.all([ui.remoteAudio].concat(extras.map(x => x.el)).filter(e => e && e.setSinkId).map(e => e.setSinkId(id)));
    ui.outSel.value = id;
  } catch (e) {
    ui.outSel.value = ui.remoteAudio.sinkId || '';
    toast('This phone will not switch output');
  }
//#cell
  phonePaint();
//#both
}

function showDefaultRouting() {
  ui.outSel.hidden = true;
  ui.outNote.hidden = false;
  ui.outNote.textContent = /iPhone/.test(navigator.userAgent) && typeof ui.remoteAudio.setSinkId !== 'function' ? 'Loudspeaker. The ear needs iOS 26' : 'Loudspeaker';
}

async function initOutput() {
  if (typeof nativeRoutes === 'function' && nativeRoutes()) return;
  if (hasAudioSession()) { try { navigator.audioSession.type = 'play-and-record'; } catch (e) {} }
  if (typeof ui.remoteAudio.setSinkId !== 'function') { showDefaultRouting(); return; }
  ui.outSel.onchange = () => outputUse(ui.outSel.value);
  await refreshOutputs();
}

function classifyInput(label) {
  if (!label) return '—';
  if (/airpod|buds?|bluetooth|headset|hands-?free|earphone|\bbt\b/i.test(label)) return 'EARBUD';
  if (/headphone|wired|external|usb/i.test(label)) return 'WIRED';
  return 'BUILT-IN';
}

/* Which microphone is actually open, so a headset that failed to connect is
   obvious rather than silent. The full device name goes in the tooltip. */
function showInput() {
  const label = micRawTrack ? micRawTrack.label : '';
  ui.vInput.textContent = classifyInput(label);
  ui.vInput.title = label || '';
}

/* The microphone is held only while it is needed. A page that keeps it open
   keeps it from every other app on the phone - voice notes, calls, the
   camera - even while muted, because muting only silences what is sent. So
   the link stays up the whole time but the microphone itself is opened for
   pairing and for talking, and let go MIC_IDLE_MS after you stop; leaving
   the app, another app taking the microphone, or ending the call let go at
   once. Pressing to talk takes it back, which needs no new permission.

   What goes out is the Web Audio graph's own track (for the mic level and
   voices), which stays put; only the source feeding it comes and goes, so
   nothing is renegotiated. When the graph is unavailable, or has been
   bypassed, the sender's track is swapped instead. */
const MIC_IDLE_MS = 15000;
const MIC_CONSTRAINTS = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  video: false
};
let graphReady = false, micSource = null, micOpening = null, micReleaseTimer = 0;
/* Wind and noise cleaner (Wi-Fi 0.99, 5G 0.46): a high-pass filter takes out
   wind rumble, traffic and handling noise below the voice, a low-pass the
   hiss above it. Switched in Sound; off, both filters pass everything. */
var micClean = null, micHiss = null;
var cleanOn = prefGet('girgir-clean', '0') === '1';
function micInput() { return micClean || micGainNode; }
function setCleanFilters() {
  if (!micClean || !micHiss) return;
  const t = micClean.context.currentTime;
  micClean.frequency.setTargetAtTime(cleanOn ? 170 : 20, t, 0.05);
  micHiss.frequency.setTargetAtTime(cleanOn ? 6500 : 20000, t, 0.05);
}

function audioSender() {
  if (!pc) return null;
  const t = pc.getTransceivers().find(tr =>
    (tr.sender.track && tr.sender.track.kind === 'audio') ||
    (tr.receiver && tr.receiver.track && tr.receiver.track.kind === 'audio'));
  return t ? t.sender : null;
}

function micIsOpen() {
  return !!(micRawTrack && micRawTrack.readyState === 'live');
}

function buildGraph() {
  graphReady = true;
  const ctx = audio();
  if (!ctx) return;
  try {
    micGainNode = ctx.createGain();
    micGainNode.gain.value = micGain / 100;
    micClean = ctx.createBiquadFilter();
    micClean.type = 'highpass'; micClean.Q.value = 0.7; micClean.frequency.value = 20;
    micHiss = ctx.createBiquadFilter();
    micHiss.type = 'lowpass'; micHiss.Q.value = 0.7; micHiss.frequency.value = 20000;
    micClean.connect(micHiss); micHiss.connect(micGainNode);
    setCleanFilters();
    micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 512;
    micDest = ctx.createMediaStreamDestination();
    micGainNode.connect(micAnalyser);
    micGainNode.connect(micDest);
    micHead = micGainNode;
    /* What the microphone gives, before any voice: the check for a stalled
       graph listens here (a voice can add a faint constant of its own). */
    micTap = ctx.createAnalyser();
    micTap.fftSize = 512;
    micGainNode.connect(micTap);
    micStream = micDest.stream;
    micTrack = micStream.getAudioTracks()[0];
    micTrack.enabled = live;
  } catch (e) {
    micGainNode = null;
    micAnalyser = null;
    micDest = null;
  }
}

function attachCapture() {
  if (micDest && !micDirect) {
    micSource = actx.createMediaStreamSource(micRaw);
    micSource.connect(micInput());
    return;
  }
  micStream = micRaw;
  micTrack = micRawTrack;
  micTrack.enabled = live;
  const sender = audioSender();
  if (sender) sender.replaceTrack(micRawTrack).catch(() => {});
}

function acquireMic() {
  clearTimeout(micReleaseTimer);
  if (phoneBusy) {
    toast('On a phone call. Girgir carries on when it ends.', 4000);
    return Promise.reject(new Error('On a phone call. Girgir carries on when it ends.'));
  }
  if (micIsOpen()) return Promise.resolve();
  if (micOpening) return micOpening;
  micOpening = (async () => {
    /* Android sometimes refuses a microphone it has just let go of; a
       second try a moment later usually gets it. */
    let s;
    try { s = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS); }
    catch (e) {
      if (e && e.name === 'NotAllowedError') { micProblem = 'blocked'; sendProfileSoon(); throw e; }
      await new Promise(r => setTimeout(r, 450));
      try { s = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS); }
      catch (e2) { micProblem = 'busy'; sendProfileSoon(); soundLog('microphone would not open (' + (e2 && e2.name) + ')'); throw e2; }
    }
    if (micProblem) { micProblem = ''; sendProfileSoon(); }
    micWorked = true;
    micOpenedAway = document.hidden;
    micRaw = s;
    micRawTrack = s.getAudioTracks()[0];
    /* A microphone that ends (iPhone: after an interruption, a Bluetooth
       change, another app) used to stay dead until the call was restarted:
       it is opened again by itself while it is needed (0.95 / 0.42). */
    const myTrack = micRawTrack;
    myTrack.addEventListener('ended', () => {
      if (myTrack !== micRawTrack) return;
      if (micNeeded()) renewMic('it ended'); else paintMicChip();
    });
    /* The phone paused the microphone (an iPhone interruption, another app):
       the chip says so; pressing talk, or tapping the chip, opens it again
       (Wi-Fi 0.96, 5G 0.43: no timers). */
    /* Silent repair (0.97 / 0.44, the owner: "auto fix it asap silently"):
       a microphone the phone pauses while it is needed and Girgir is on
       screen is replaced at once if it is still paused a moment later (an
       iPhone interruption ends by itself within that moment); off screen,
       it is replaced on coming back (micPolicy). */
    myTrack.addEventListener('mute', () => {
      if (myTrack !== micRawTrack) return;
      micMutedAt = Date.now();
      setTimeout(() => { if (myTrack === micRawTrack && myTrack.muted && micNeeded() && !document.hidden) renewMic('the phone paused it'); }, 700);
    });
    myTrack.addEventListener('unmute', () => { if (myTrack === micRawTrack) { micMutedAt = 0; paintMicChip(); } });
    micMutedAt = myTrack.muted ? Date.now() : 0;
    setTimeout(paintMicChip, 0);
    showInput();
    /* Safari names the outputs only once the microphone has been allowed. */
    if (hasAudioSession() && !audioRoutePlugin()) refreshOutputs();
    if (!graphReady) buildGraph();
    attachCapture();
    if (extras.length) hubWire();
  })().finally(() => {
    micOpening = null;
    /* The phone rang while it was opening: the phone call has it now. */
    if (phoneBusy) releaseMic();
    /* What Android said meanwhile about who records was skipped: look now. */
    else if (micYield) otherMicCheck();
    /* Not wanted any more by the time it opened: closed again. */
    setTimeout(afterMic, 0);
  });
  return micOpening;
}

function releaseMic() {
  clearTimeout(micReleaseTimer);
  if (!micIsOpen()) { paintMicChip(); return; }
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  if (!micDest || micDirect) {
    const sender = audioSender();
    if (sender) sender.replaceTrack(null).catch(() => {});
  }
  micRaw.getTracks().forEach(t => t.stop());
  ui.vInput.textContent = '\u2014';
  ui.vInput.title = 'Microphone released - other apps can use it. Press to talk takes it back.';
  paintMicChip();
}

/* ----- The microphone, kept healthy and shared (Wi-Fi 0.95, 5G 0.42) ----- */
let micMutedAt = 0, micRenewing = false, micYield = false, recCount = 0, recSilenced = 0;
/* ----- One microphone, one rule (Wi-Fi 0.96, 5G 0.42 -> 0.43) -----
   The microphone is in one of a few states, shown on the call screen's chip:
   Free (other apps can use it), Ready (Girgir holds it, muted), Live (you
   are talking), Other app (lent while another app records), Phone call,
   Off (you turned it off), or a problem to fix. It changes only when
   something happens - you press or let go, Girgir comes on or leaves the
   screen, a call starts or ends, the floating button is turned on or off,
   another app records, a phone call - never on a timer:
   - in a call with Girgir on screen: Ready (talking is instant);
   - Girgir off screen: Free, unless the floating button is on (Android)
     or "Stay linked in the background" (website), which keep it Ready;
   - no call: Free. Talking, REC and the microphone test always get it. */
function micNeeded() {
  if (micOff || phoneBusy || micYield) return false;
  if (napQuiet() && !live && !holdMicForBackground()) return false;
  return live || (channelUp && (!document.hidden || holdMicForBackground()));
}
function micPolicy() {
  if (micOpening || micRenewing) return;
  /* A paused or stopped microphone that is needed: replace it quietly. */
  if (micNeeded() && !document.hidden && micRawTrack && (micRawTrack.readyState === 'ended' || micRawTrack.muted || micOpenedAway)) { renewMic('found it paused'); return; }
  const busy = live || micTesting || (typeof recSession !== 'undefined' && recSession) || (typeof musMic !== 'undefined' && musMic);
  if (micNeeded() && !micIsOpen()) {
    acquireMic().then(() => { if (micTrack) micTrack.enabled = live; }).catch(() => {}).finally(paintMicChip);
  } else if (!micNeeded() && !busy && micIsOpen()) releaseMic();
  paintMicChip();
}
/* Needed, on screen, and not there: try again until it is (28 December: after
   a phone call everything worked but the microphone). The phone often still
   has it for some seconds after its call, and one refusal used to be the end of
   it. Quietly, and further apart each time. A microphone that was never
   allowed is not asked for again. */
let micWorked = false, micOpenedAway = false, micMends = 0, micMendAt = 0;
function micMend() {
  if (!micNeeded() || document.hidden || micOpening || micRenewing || window.girgirNativeVoice) return;
  if (micIsOpen() && !micRawTrack.muted) { micMends = 0; return; }
  if (micProblem === 'blocked' && !micWorked) return;
  if (Date.now() - micMendAt < [0, 1500, 3500, 7500][Math.min(micMends, 3)]) return;
  micMends++;
  micMendAt = Date.now();
  renewMic('still missing');
}
/* What the chip says, and what a tap on it does. */
function micState() {
  if (micOff) return ['off', 'Mic off', 'Your microphone is off. Tap for Sound.'];
  if (phoneBusy) return ['busy', 'Phone call', 'On a phone call: Girgir carries on when it ends.'];
  if (micYield) return ['lent', 'Other app', 'Another app is recording. Girgir takes the microphone back when it is done, or when you talk.'];
  if (micProblem === 'blocked') return ['bad', 'Mic blocked', 'The microphone is not allowed for Girgir. Tap for help.'];
  if (micProblem) return ['bad', 'Mic · Fix', 'The microphone would not open. Tap to try again.'];
  if (live) return ['live', 'Live', 'You are talking.'];
  if (micIsOpen() || micRenewing || micOpening) return ['ready', 'Ready', 'Girgir holds the microphone, muted, so talking starts at once.'];
  return ['free', 'Free', 'Other apps can use the microphone. It opens when you talk.'];
}
function paintMicChip() {
  const c = $('micChip');
  if (!c) return;
  const [k, text, why] = micState();
  if (c.dataset.state !== k) { if (typeof glog === 'function') glog('mic', k + (why ? ' (' + why + ')' : '')); c.dataset.state = k; }
  const b = c.querySelector('b');
  if (b.textContent !== text) b.textContent = text;
  c.title = why;
  c.setAttribute('aria-label', 'Microphone: ' + text + '. ' + why);
  if (typeof paintClean === 'function') paintClean();
}
/* Fix everything a restart used to fix: a new microphone and a new engine,
   with the call kept. */
function soundFix(why) {
  micProblem = '';
  audio();
  const ok = audioRebuild(why || 'by hand', true);
  if (micNeeded() || live) renewMic(why || 'by hand'); else paintMicChip();
  return ok;
}
if ($('micChip')) $('micChip').onclick = () => {
  const k = micState()[0];
  if (k === 'bad' || k === 'warn') { soundFix('tapped Fix'); toast('Sound restarted. Try talking.', 2200); return; }
  if ($('btnSound')) $('btnSound').click();
};
document.addEventListener('visibilitychange', () => { micPolicy(); });
/* Close the microphone and open it again (an iPhone allows one at a time,
   so the old one goes first). Everything downstream follows: attachCapture
   connects the new one to the engine or straight to the call. */
function renewMic(why) {
  if (micRenewing || micOpening) return;
  micRenewing = true;
  soundLog('microphone reopened (' + why + ')');
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  try { if (micRaw) micRaw.getTracks().forEach(t => t.stop()); } catch (e) {}
  micRaw = null; micRawTrack = null; micMutedAt = 0;
  setTimeout(() => {
    acquireMic()
      .then(() => { if (micTrack) micTrack.enabled = live; })
      .catch(() => {})
      .finally(() => { micRenewing = false; micPolicy(); });
  }, 300);
}
/* Pressing talk with a microphone the phone has paused or ended: open a
   fresh one first (the iPhone case where only a restart helped). */
function micCheckOnPress() {
  if (micRenewing || micOpening || !micRawTrack) return false;
  if (micRawTrack.readyState === 'ended' || micRawTrack.muted) { renewMic('pressed talk with it paused'); return true; }
  return false;
}
/* Another app records (Android tells): while we are not talking, let go of
   the microphone and of the phone's call mode so that app records properly;
   take it back when nothing else is recording. */
function otherMicCheck() {
  if (micOpening || micRenewing) return;
  const others = recCount - (micIsOpen() ? 1 : 0);
  const want = !live && channelUp && (others > 0 || (recSilenced > 0 && micIsOpen()));
  if (want && !micYield) {
    micYield = true;
    soundLog('microphone lent to another app');
    releaseMic();
    document.dispatchEvent(new CustomEvent('girgir:micyield', { detail: { on: true } }));
  } else if (!want && micYield && (live || others <= 0)) {
    /* Ours is not counted: opened again after a phone call, it kept this
       waiting for ever. */
    micYield = false;
    soundLog('microphone back from another app');
    document.dispatchEvent(new CustomEvent('girgir:micyield', { detail: { on: false } }));
    micPolicy();
  }
  paintMicChip();
}
document.addEventListener('girgir:recording', ev => {
  recCount = (ev.detail && ev.detail.count) | 0;
  recSilenced = (ev.detail && ev.detail.silenced) | 0;
  otherMicCheck();
});
/* Kept for the many places that called it: no timer any more, the rule
   decides. */
function scheduleMicRelease() { micPolicy(); }

async function ensureMic() {
  await acquireMic();
  return micStream;
}

function setMicGain(v) {
  micGain = Math.max(0, Math.min(200, v | 0));
  if (micGainNode) micGainNode.gain.value = micGain / 100;
  ui.micLvl.value = String(micGain);
  ui.micVal.textContent = String(micGain);
}

