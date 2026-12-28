/* ---------------- voices ---------------- */

/* Played with on the way out, so it is the other person who hears it. Web
   Audio has no pitch shifter, so none of these transpose; they colour the
   voice with ring modulation, filtering and distortion instead, which is
   cheap, stable and still daft enough to be worth having. */
/* How strong each voice is (the ring around the voice button), 0 to 1,
   kept on this phone and shared by both modes; 0.5 is how the voices
   always sounded. */
const VOICE_AMT_KEY = 'girgir-voice-amt';
var voiceAmts = null;
var vrReady = false;
function voiceAmt(id) {
  if (!voiceAmts) {
    try { voiceAmts = JSON.parse(localStorage.getItem(VOICE_AMT_KEY)) || {}; } catch (e) { voiceAmts = {}; }
  }
  const v = voiceAmts[id];
  return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5;
}
function setVoiceAmt(id, k) {
  voiceAmt(id);
  voiceAmts[id] = k;
  try { localStorage.setItem(VOICE_AMT_KEY, JSON.stringify(voiceAmts)); } catch (e) { /* storage unavailable */ }
}

const VOICES = [
  { id: 'off',     face: '\u{1F610}', name: 'straight' },
  { id: 'robot',   face: '\u{1F916}', name: 'robot'    },
  { id: 'helium',  face: '\u{1F388}', name: 'helium'   },
  { id: 'radio',   face: '\u{1F4FB}', name: 'radio'    },
  { id: 'tuner',   face: '\u{1F3A4}', name: 'tuner'    },
  { id: 'wobble',  face: '\u{1F974}', name: 'wobble'   },
  { id: 'batman',  face: '\u{1F987}', name: 'batman'   },
  { id: 'scary',   face: '\u{1F47B}', name: 'scary'    },
  { id: 'slowmo',  face: '\u{1F422}', name: 'slow-mo'  }
];

/* Web Audio has no pitch shifter, so here is one: two delay lines whose delay
   is swept linearly and crossfaded into each other. Sweeping a delay changes
   playback rate, and therefore pitch; the crossfade hides the jump when each
   sweep restarts. Granular, so it sounds a bit grainy - which for a helium
   voice is no loss at all.

   The ratio works out as 1 + amount, measured against a 330 Hz tone through
   an OfflineAudioContext: 0.2 gave 1.18x and 0.5 gave 1.48x. */
const SHIFT_WINDOW = 0.100;
const SHIFT_FADE = 0.050;

function fadeBuffer(ctx) {
  const rate = ctx.sampleRate;
  const len1 = Math.floor(SHIFT_WINDOW * rate);
  const len2 = Math.floor((SHIFT_WINDOW - 2 * SHIFT_FADE) * rate);
  const buf = ctx.createBuffer(1, len1 + len2, rate);
  const p = buf.getChannelData(0);
  const fade = SHIFT_FADE * rate;
  const upTo = len1 - fade;
  for (let i = 0; i < len1; i++) {
    if (i < fade) p[i] = Math.sqrt(i / fade);
    else if (i >= upTo) p[i] = Math.sqrt(1 - (i - upTo) / fade);
    else p[i] = 1;
  }
  return buf;
}

function rampBuffer(ctx, up) {
  const rate = ctx.sampleRate;
  const len1 = Math.floor(SHIFT_WINDOW * rate);
  const len2 = Math.floor((SHIFT_WINDOW - 2 * SHIFT_FADE) * rate);
  const buf = ctx.createBuffer(1, len1 + len2, rate);
  const p = buf.getChannelData(0);
  for (let i = 0; i < len1; i++) p[i] = up ? (len1 - i) / len1 : i / len1;
  return buf;
}

/* amount is how far the delay is swept: bigger means a bigger shift. Positive
   raises the pitch, negative lowers it. */
function makeShifter(ctx, amount, nodes) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const d1 = ctx.createDelay(1);
  const d2 = ctx.createDelay(1);
  const m1 = ctx.createGain();
  const m2 = ctx.createGain();

  const fade = fadeBuffer(ctx);
  const ramp = rampBuffer(ctx, amount > 0);
  const srcs = [];
  const mk = (buffer, target) => {
    const n = ctx.createBufferSource();
    n.buffer = buffer;
    n.loop = true;
    n.connect(target);
    srcs.push(n);
    return n;
  };

  const sweep1 = ctx.createGain();
  const sweep2 = ctx.createGain();
  sweep1.gain.value = SHIFT_WINDOW * Math.abs(amount);
  sweep2.gain.value = SHIFT_WINDOW * Math.abs(amount);
  sweep1.connect(d1.delayTime);
  sweep2.connect(d2.delayTime);

  const r1 = mk(ramp, sweep1);
  const r2 = mk(ramp, sweep2);
  const f1 = mk(fade, m1.gain);
  const f2 = mk(fade, m2.gain);

  m1.gain.value = 0;
  m2.gain.value = 0;
  input.connect(d1); d1.connect(m1); m1.connect(output);
  input.connect(d2); d2.connect(m2); m2.connect(output);

  const t = ctx.currentTime + 0.05;
  const t2 = t + SHIFT_WINDOW - SHIFT_FADE;
  r1.start(t); f1.start(t);
  r2.start(t2); f2.start(t2);

  nodes.push(d1, d2, m1, m2, sweep1, sweep2);
  srcs.forEach(n => nodes.push(n));
  return { input: input, output: output, sweeps: [sweep1, sweep2] };
}

function distortionCurve(amount) {
  const n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

/* Multiplying the signal by an oscillator - the gain node's own value sits at
   zero and the oscillator drives it between -1 and 1. */
function ringMod(ctx, hz, nodes) {
  const g = ctx.createGain();
  g.gain.value = 0;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = hz;
  osc.connect(g.gain);
  osc.start();
  nodes.push(osc, g);
  return g;
}

/* k is how strong the voice is, 0 to 1, from the ring around the voice
   button (0.5, the middle, is how each voice always sounded). The ends are
   kept sensible on purpose: the mildest still sounds like the voice, the
   strongest is never painful or unintelligible. */
function buildVoice(ctx, id, k) {
  if (k === undefined) k = voiceAmt(id);
  k = Math.max(0, Math.min(1, Number(k) || 0));
  const nodes = [];
  let input, output, slow = null;

  if (id === 'robot') {
    /* Up to the middle, more of the ringing mixed in; past it, a higher,
       more metallic ring. */
    const inG = ctx.createGain();
    const dry = ctx.createGain();
    const mix = Math.min(1, 0.45 + k * 1.1);
    dry.gain.value = 1 - mix;
    const rm = ringMod(ctx, 48 + Math.max(0, k - 0.5) * 50, nodes);
    const wet = ctx.createGain();
    wet.gain.value = mix;
    const out = ctx.createGain();
    inG.connect(dry); dry.connect(out);
    inG.connect(rm); rm.connect(wet); wet.connect(out);
    nodes.push(inG, dry, wet, out);
    input = inG; output = out;

  } else if (id === 'helium') {
    /* Up about half again, which is squeaky and still intelligible. The
       highpass clears the rumble the sweep leaves at the bottom, and the
       shelf puts back the brightness that makes it read as helium rather
       than as a slowed-down tape played fast. */
    const sh = makeShifter(ctx, 0.35 + 0.3 * k, nodes);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 180;
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf'; shelf.frequency.value = 2200; shelf.gain.value = 3;
    /* 0.7 measures within a decibel of the straight voice at every input
       level from a whisper to a shout - two swept taps summing plus the
       shelf would otherwise come out several decibels hot. */
    const trim = ctx.createGain();
    trim.gain.value = 0.7;
    sh.output.connect(hp); hp.connect(shelf); shelf.connect(trim);
    nodes.push(hp, shelf, trim);
    input = sh.input; output = trim;

  } else if (id === 'radio') {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 250 + 300 * k;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3400 - 1600 * k;
    const ws = ctx.createWaveShaper();
    ws.curve = distortionCurve(4 + 16 * k);
    const trim = ctx.createGain();
    trim.gain.value = 0.7;
    hp.connect(lp); lp.connect(ws); ws.connect(trim);
    nodes.push(hp, lp, ws, trim);
    input = hp; output = trim;

  } else if (id === 'tuner') {
    /* Not real autotune - that needs pitch tracking and a scale to snap to,
       neither of which these nodes can do. What it does have is the part
       people actually recognise: the voice doubled a few semitones above
       itself. 0.2 is about three. The ring sets how loud the double is.

       The compressor is there for the other half of that sound, the squashed
       vocal: measured across a 20 dB range of input it holds the output
       inside 9 dB, so the double sits at one level however loudly you talk.
       It is not smoothing the crossfade - that ripple turned out to be about
       a decibel either way. */
    const dry = ctx.createGain();
    dry.gain.value = 0.75;
    const sh = makeShifter(ctx, 0.2, nodes);
    const wet = ctx.createGain();
    wet.gain.value = 0.5 + 0.8 * k;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.knee.value = 6;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    const trim = ctx.createGain();
    trim.gain.value = 1.0;
    dry.connect(comp);
    dry.connect(sh.input);
    sh.output.connect(wet); wet.connect(comp);
    comp.connect(trim);
    nodes.push(dry, wet, comp, trim);
    input = dry; output = trim;

  } else if (id === 'batman') {
    /* Deep but clear: down by about a fifth, the chest lifted, the words
       kept crisp (a presence lift where speech is understood), a touch of
       grit, then squashed so it growls evenly. */
    const sh = makeShifter(ctx, -(0.1 + 0.2 * k), nodes);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 70;
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = 200; low.gain.value = 2 + 4 * k;
    const pres = ctx.createBiquadFilter();
    pres.type = 'peaking'; pres.frequency.value = 2600; pres.Q.value = 0.9; pres.gain.value = 5;
    const ws = ctx.createWaveShaper();
    ws.curve = distortionCurve(0.5 + 2 * k);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.15;
    /* The strong end grows louder with the grit and the bass: held back to
       the middle's level (measured, a voice-like sweep through it). */
    const trim = ctx.createGain();
    trim.gain.value = 0.8 * (k > 0.5 ? 1 - 0.6 * (k - 0.5) : 1);
    sh.output.connect(hp); hp.connect(low); low.connect(pres); pres.connect(ws); ws.connect(comp); comp.connect(trim);
    nodes.push(hp, low, pres, ws, comp, trim);
    input = sh.input; output = trim;

  } else if (id === 'scary') {
    /* A monster in a cave: down by almost half, dark, with a short echo that
       feeds back on itself. */
    const sh = makeShifter(ctx, -(0.3 + 0.3 * k), nodes);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2200;
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = 160; low.gain.value = 5;
    const dly = ctx.createDelay(0.5);
    dly.delayTime.value = 0.11;
    const fb = ctx.createGain();
    fb.gain.value = 0.2 + 0.36 * k;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    /* 0.38: the echo and the lifted bass add up to well over the straight
       voice's level (it measured twice as loud at 0.85). */
    const trim = ctx.createGain();
    trim.gain.value = 0.38;
    sh.output.connect(lp); lp.connect(low); low.connect(trim);
    low.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(trim);
    nodes.push(lp, low, dly, fb, wet, trim);
    input = sh.input; output = trim;

  } else if (id === 'slowmo') {
    /* Slow motion for real (Wi-Fi 0.94 / 5G 0.41; the owner: "just slowed,
       smooth, -50% speed"). While you hold to talk, your voice goes out at
       half speed, like a tape slowed down (so also lower), and what is left
       when you let go carries on until it has all been heard. A delay whose
       length grows at (1 - speed) seconds a second plays its input at that
       speed. The ring sets the speed: 70% at the left, 50% in the middle,
       30% at the right. In Hands-free there is no end to catch up with, so
       it stays at normal speed there. */
    const speed = 0.7 - 0.4 * k;
    const dly = ctx.createDelay(SLOW_MAX);
    dly.delayTime.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 4200;
    const trim = ctx.createGain();
    trim.gain.value = 1.1;
    dly.connect(lp); lp.connect(trim);
    nodes.push(dly, lp, trim);
    input = dly; output = trim;
    slow = { speed, dly, ctx, t0: 0 };

  } else if (id === 'wobble') {
    /* Vibrato: a short delay whose length is wobbled by a slow oscillator. */
    const dly = ctx.createDelay(0.05);
    dly.delayTime.value = 0.012;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 4 + 3 * k;
    const depth = ctx.createGain();
    depth.gain.value = 0.0015 + 0.005 * k;
    lfo.connect(depth); depth.connect(dly.delayTime);
    lfo.start();
    nodes.push(dly, lfo, depth);
    input = output = dly;

  } else {
    return null;
  }
  return { input: input, output: output, nodes: nodes, slow: slow };
}

function voiceInfo(id) {
  for (let i = 0; i < VOICES.length; i++) if (VOICES[i].id === id) return VOICES[i];
  return VOICES[0];
}

function updateVoiceBtn() {
  const v = voiceInfo(voice);
  ui.voiceFace.textContent = v.face;
  ui.voiceName.textContent = v.id === 'off' ? 'voice' : v.name;
  /* A dot for each voice under the button, this one lit: there are more. */
  let dots = ui.voice.querySelector('.vdots');
  if (!dots) {
    dots = document.createElement('span');
    dots.className = 'vdots';
    dots.setAttribute('aria-hidden', 'true');
    VOICES.forEach(() => dots.append(document.createElement('i')));
    ui.voice.append(dots);
  }
  [...dots.children].forEach((d, i) => d.classList.toggle('on', VOICES[i].id === v.id));
  ui.voice.setAttribute('aria-label', 'Voice: ' + v.name + ' (' + (VOICES.indexOf(v) + 1) + ' of ' + VOICES.length + '). Tap for the next voice, hold to pick one');
  ui.voice.setAttribute('aria-pressed', String(voice !== 'off'));
  ui.voice.classList.toggle('fx-paused', !!fxBlock && voice !== 'off');
  ui.voice.title = fxBlock && voice !== 'off' ? 'Voice effect paused: ' + fxBlock + '. It comes back by itself.' : '';
  if (typeof paintNormal === 'function') paintNormal();
  if (typeof sendProfile === 'function' && channelUp) { sendProfile(); renderGroup(); }
  ui.voice.classList.toggle('on', voice !== 'off');
  if (vrReady) paintVoiceRing();
}

