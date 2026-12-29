/* ----- Music: the loop, fun sounds and your own sounds (owner, 3 December) -----
   Three tabs on the Music screen: Play (the instruments, as before), Fun
   (sounds made here from oscillators and noise, and a few public domain
   recordings, 27b-recorded-sounds.js) and Mine (8 pads for your own sounds: hold Record, or pick a
   file). Above them the loop: ● records 2 or 4 bars of whatever this phone
   plays (notes, fun sounds, pads), 🎤 records them of your voice; up to 4
   layers, and every phone in the call plays it (only the notes travel; a
   voice or a pad's sound is sent once, then played there). The loop is
   shared: anyone can add, remove, pause or change it; the newest change
   wins (a counter `v`, then the phone id `by`). It ends with the call. */
/* `off`: no key in Fun (owner, 28 December: replacements come later). Saved
   tunes and older phones still play them, and `clap` is the held crowd. */
const FUN_SOUNDS = [
  { id: 'kiss', face: '💋', name: 'MWAH', c: '#ff5fa2' },
  { id: 'laugh', face: '🤣', name: 'LAUGH', c: '#ffd166' },
  { id: 'baby', face: '👶', name: 'GIGGLE', c: '#ff8a4c' },
  { id: 'fart', face: '💩', name: 'FART', c: '#9be15d' },
  { id: 'burp', face: '🤢', name: 'BURP', c: '#3ddcc4' },
  { id: 'woof', face: '🐶', name: 'WOOF', c: '#f2a93b' },
  { id: 'meow', face: '🐱', name: 'MEOW', c: '#ffd166' },
  { id: 'quack', face: '🦆', name: 'QUACK', c: '#6aa8ff' },
  { id: 'cow', face: '🐮', name: 'MOO', c: '#b68cff' },
  { id: 'goat', face: '🐐', name: 'GOAT', c: '#9be15d' },
  { id: 'rooster', face: '🐓', name: 'ROOSTER', c: '#ff6b6b' },
  { id: 'squeak', face: '🧸', name: 'SQUEAK', c: '#ff5fa2' },
  { id: 'horn', face: '📯', name: 'AIRHORN', c: '#ff6b6b' },
  { id: 'rim', face: '🥁', name: 'BA-DUM-TSS', c: '#f2a93b', off: true },
  { id: 'sad', face: '🎺', name: 'TROMBONE', c: '#b68cff' },
  { id: 'crick', face: '🦗', name: 'CRICKETS', c: '#9be15d' },
  { id: 'scratch', face: '💿', name: 'SCRATCH', c: '#6aa8ff', off: true },
  { id: 'clap', face: '👏', name: 'APPLAUSE', c: '#ff8a4c', off: true },
  { id: 'roll', face: '🪘', name: 'DRUMROLL', c: '#f2a93b' },
  { id: 'boing', face: '🌀', name: 'BOING', c: '#3ddcc4' },
  { id: 'dun', face: '😱', name: 'DUN DUN DUN', c: '#ff5fa2', off: true },
  { id: 'tada', face: '🎉', name: 'TA-DA', c: '#ffd166' },
  { id: 'wrong', face: '❌', name: 'WRONG', c: '#ff6b6b' },
  { id: 'ding', face: '🛎️', name: 'CORRECT', c: '#3ddcc4' },
  { id: 'boom', face: '💥', name: 'BOOM', c: '#ff8a4c' },
  { id: 'whoosh', face: '💨', name: 'WHOOSH', c: '#6aa8ff', off: true },
  { id: 'cash', face: '💰', name: 'CHA-CHING', c: '#9be15d', off: true },
  { id: 'zap', face: '⚡', name: 'LASER', c: '#b68cff' }
];
const MUS_PAD_ICONS = ['🎵', '🎤', '🔊', '🎶', '🎧', '📢', '🎙️', '💿'];
const MUS_PAD_COLORS = ['#3ddcc4', '#f2a93b', '#b68cff', '#ff5fa2', '#6aa8ff', '#9be15d', '#ff8a4c', '#ffd166'];
const MUS_INST_COLORS = { piano: '#f2a93b', guitar: '#ff8a4c', marimba: '#9be15d', trumpet: '#ffd166', drums: '#ff6b6b', clap: '#ff5fa2', cowbell: '#6aa8ff' };
const LOOP_MAX = 4, LOOP_EV_MAX = 128, LOOP_ASK_MS = 5 * 60 * 1000, LOOP_SAVED_MAX = 30, MUS_PADS = 8, MUS_RATE = 22050, MUS_MAX_S = 3, MUS_CHUNK = 16000;
const MUS_TYPES = new Set(['fx', 'loop', 'snd', 'sndwant', 'padhit', 'sndkept', 'react', 'reactto', 'padgift', 'padgot']);
const LOOP_MIX_GAP = 4000, LOOP_SND_MAX = 64 * MUS_CHUNK, METRO_ASK_SAVER_MS = 2 * 60 * 1000, METRO_AWAY_MS = 2 * 60 * 1000;
NOTE_COLORS.fx = '#ff8a4c';
NOTE_COLORS.mine = '#3ddcc4';
function loopEvery(from, to, step) { const a = []; for (let b = from; b < to - 1e-9; b += step) a.push(b); return a; }
const LOOP_BEATS = (() => {
  const D = (n, bs) => bs.map(b => ({ b, s: { k: 'i', kind: 'drums', n } }));
  const I = (kind, pairs) => pairs.map(x => ({ b: x[0], s: { k: 'i', kind, n: x[1] } }));
  return [
    { id: 'pop', face: '🥁', name: 'Pop beat', bpm: 96, layers: [
      D(0, [0, 2, 4, 6, 6.5]).concat(D(3, [1, 3, 5, 7])),
      D(5, loopEvery(0, 8, 0.5)),
      I('piano', [[0, 0], [1, 2], [2, 3], [3, 2], [4, 4], [5, 3], [6, 2], [7, 1]])
    ] },
    { id: 'hiphop', face: '🎤', name: 'Hip-hop', bpm: 88, layers: [
      D(0, [0, 0.75, 2.5, 4, 4.75, 6.5]).concat(D(3, [1, 3, 5, 7])),
      D(5, loopEvery(0, 8, 0.5)),
      I('clap', [[1.5, 5], [3.5, 5], [5.5, 5], [7.5, 5]])
    ] },
    { id: 'dembow', face: '💃', name: 'Dembow', bpm: 96, layers: [
      D(0, loopEvery(0, 8, 1)),
      D(3, [0.75, 1.5, 2.75, 3.5, 4.75, 5.5, 6.75, 7.5]),
      I('marimba', [[0, 0], [0.75, 2], [1.5, 3], [2, 2], [4, 4], [4.75, 3], [5.5, 2], [6, 1]])
    ] },
    { id: 'body', face: '🦶', name: 'Body beat', bpm: 84, layers: [
      I('clap', [[0, 0], [0.5, 0], [1, 4], [2, 0], [2.5, 0], [3, 4], [4, 0], [4.5, 0], [5, 4], [6, 0], [6.5, 0], [7, 4]]),
      I('clap', [[1.5, 2], [3.5, 5], [5.5, 2], [7.5, 5]])
    ] },
    { id: 'lull', face: '🌙', name: 'Lullaby', bpm: 72, layers: [
      I('marimba', [[0, 0], [1, 2], [2, 4], [3, 2], [4, 1], [5, 3], [6, 5], [7, 3]]),
      I('piano', [[0, 0], [4, 1]])
    ] },
    { id: 'march', face: '🐮', name: 'Cowbell', bpm: 112, layers: [
      D(0, [0, 2, 4, 6]).concat(D(3, [1, 3, 5, 7])),
      I('cowbell', loopEvery(0, 8, 0.5).map((b, i) => [b, i % 4 === 0 ? 3 : 1]))
    ] }
  ];
})();
var musTab = 'play';
const musMe = Math.random().toString(36).slice(2, 10);
/* The shared loop; `rec` (this phone's take in progress) is never sent. */
var loopS = { v: 0, by: '', bpm: 96, bars: 2, run: false, layers: [] };
var loopT0 = 0, loopSf = 0, loopRec = null, loopClk = null, loopTimer = 0, loopSnap = true, loopSeq = 0, loopBeatsOpen = false, loopSayT = 0, loopSaid = '';
/* loopAt: the last change to the loop (any phone); loopAsk: the "Still
   looping?" card while it is up; loopSaved: the loops kept on this phone. */
var loopAt = 0, loopAsk = null, loopSaved = [], loopDelArm = '', loopSavedV = '';
var loopPick = [], loopMixAt = 0, musKeptSeen = new Set();
var musRates = new Map(), keptLive = new Map(), reactAt = 0;
/* Safeguards for resources: sounds from the others (12 MB at most), saved
   loops (25 MB at most). */
const MUS_THEIRS_MAX = 12 * 1024 * 1024, LOOP_SAVED_BYTES = 25 * 1024 * 1024;
/* What pops on a circle when its person keeps a sound (owner: a heart, a star,
   a clap, raised hands, a thumbs up, each with its own move). */
const KEPT_POPS = [['\u2764\uFE0F', 'beat', '#ff6b9a'], ['\u2B50', 'spin', '#ffd25a'], ['\u{1F44F}', 'clap', '#ffb35a'], ['\u{1F64C}', 'raise', '#ffe07a'], ['\u{1F44D}', 'nod', '#4fd6c0']];
/* All that can be sent to everyone: the five pops (their places in the list
   travel, so they stay first), then the rest. [emoji, move, colour, name] */
const REACTS = KEPT_POPS.map((p, i) => p.concat(['Love', 'Star', 'Clap', 'Cheer', 'Nice'][i])).concat([
  ['\u270B', 'wave', '#ffd25a', 'Hand'], ['\u{1F602}', 'nod', '#ffd25a', 'Haha'], ['\u{1F62E}', 'beat', '#7aa5d8', 'Wow'], ['\u{1F622}', 'nod', '#6aa8ff', 'Sad'],
  ['\u{1F525}', 'beat', '#ff8a4c', 'Fire'], ['\u{1F389}', 'spin', '#b68cff', 'Party'], ['\u{1F64F}', 'nod', '#9be15d', 'Thanks'], ['\u{1F44B}', 'wave', '#4fd6c0', 'Hello'],
  ['\u{1F44E}', 'nod', '#8a97a3', 'No'], ['\u{1F914}', 'nod', '#f2a93b', 'Hmm'], ['\u{1F618}', 'beat', '#ff5fa2', 'Kiss'], ['\u{1F917}', 'raise', '#ffd25a', 'Hug']]);
const REACT_ORDER = [5, 2, 4, 0, 15, 16, 6, 3, 7, 9, 10, 11, 8, 12, 13, 14, 1];
const LOOP_TOUR_KEY = 'girgir-loop-tour';
/* Sounds by hash: { b64 (8-bit mu-law at r Hz), r, own, buf } */
const musSnd = new Map(), musParts = new Map(), musAsked = new Map(), musSent = new Map();
var musPads = [], musMic = null, musNoiseBuf = null, musDbP = null, mineSlot = -1, mineRec = null, mineTakes = 0;

/* ---------- sound ---------- */
/* Everything musical goes out through one level (musOut), and what the loop
   plays by itself through a second one before it. That is what lets a
   recording be clean (owner, 26 December: "recording loop while other beats
   are running makes weird results"): the phone's own speaker reached its
   microphone, so a sung part came back with the whole beat inside it. While
   the microphone records, the music and the call are silent (musHush); while
   notes record, the loop is only softer. */
var musBuses = null, musQuiet = false, musPhones = false;
function musOut(ctx, fromLoop) {
  if (!musBuses || musBuses.ctx !== ctx) {
    const all = ctx.createGain(), loop = ctx.createGain();
    all.gain.value = musQuiet ? 0 : 1;
    loop.connect(all); all.connect(ctx.destination);
    musBuses = { ctx, all, loop };
  }
  return fromLoop ? musBuses.loop : musBuses.all;
}
function musHush(on) {
  on = !!on;
  if (on === musQuiet) return;
  musQuiet = on;
  if (actx) { musOut(actx); musBuses.all.gain.setTargetAtTime(on ? 0 : 1, actx.currentTime, 0.012); }
  setIncomingMuted(musQuiet || phoneBusy);
  if (!musQuiet && !phoneBusy) syncDuck();
}
function musDuck(on) {
  if (actx) { musOut(actx); musBuses.loop.gain.setTargetAtTime(on ? 0.6 : 1, actx.currentTime, 0.05); }
}
/* How late this phone's sound is heard (Bluetooth: a lot). Someone playing
   along plays to what they hear, so a take is moved back by this much. */
function musLat() { const c = actx; return c ? Math.min(0.5, c.outputLatency || c.baseLatency || 0.02) : 0; }
function musAudio() {
  if (speakerOff || phoneBusy) return null;
  const ctx = audio();
  if (!ctx) return null;
  if (!musNoiseBuf || musNoiseBuf.sampleRate !== ctx.sampleRate) {
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    musNoiseBuf = nb;
  }
  return ctx;
}
function musNoise(ctx, at, dur) { const s = ctx.createBufferSource(); s.buffer = musNoiseBuf; s.loop = true; s.start(at, Math.random() * 1.5); s.stop(at + dur); return s; }
function musShaper(ctx, k) { const ws = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n), d = Math.tanh(k); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = Math.tanh(k * x) / d; } ws.curve = c; return ws; }
function loopClick(t, acc) {
  const ctx = musAudio();
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = acc ? 1900 : 1300;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (acc ? 0.3 : 0.16) * metroGain()), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g); g.connect(musOut(ctx)); o.start(t); o.stop(t + 0.06);
}
/* The fun sounds, made here from oscillators and noise. */
function funPlay(id, at) {
  const ctx = musAudio();
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, at || 0) + 0.004;
  const out = ctx.createGain(); out.gain.value = 0.7; out.connect(musOut(ctx, !!at));
  const osc = (type, f, a, end) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, a); o.start(a); o.stop(end); return o; };
  const gn = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const flt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const env = (g, a, att, pk, hold, rel) => { g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(pk, a + att); g.gain.setValueAtTime(pk, a + att + hold); g.gain.exponentialRampToValueAtTime(0.0001, a + att + hold + rel); };
  const chain = (...ns) => { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; };
  const noise = (a, d) => musNoise(ctx, a, d);
  const kick = (a, pk, f0, f1) => { const o = osc('sine', f0 || 150, a, a + 0.45); o.frequency.exponentialRampToValueAtTime(f1 || 45, a + 0.3); const g = gn(0); env(g, a, 0.003, pk, 0.01, 0.35); chain(o, g, out); };
  const snare = (a, pk) => { const g = gn(0); env(g, a, 0.001, pk, 0.005, 0.15); chain(noise(a, 0.2), flt('highpass', 1400), g, out); const g2 = gn(0); env(g2, a, 0.002, pk * 0.5, 0.005, 0.08); chain(osc('triangle', 190, a, a + 0.12), g2, out); };
  const crash = (a, pk, len) => { const p = flt('peaking', 8000, 0.7); p.gain.value = 6; const g = gn(0); env(g, a, 0.003, pk, 0.02, len); chain(noise(a, len + 0.1), flt('highpass', 4500), p, g, out); };
  const bell = (a, f, pk) => [[1, 1, 1.2], [2.76, 0.4, 0.5], [5.4, 0.2, 0.25]].forEach(x => { const g = gn(0); env(g, a, 0.002, pk * x[1], 0.005, x[2]); chain(osc('sine', f * x[0], a, a + x[2] + 0.06), g, out); });
  if (REC_SOUNDS[id]) recPlay(ctx, id, t, out);
  else if (id === 'horn') {
    [[0, 0.12], [0.17, 0.12], [0.34, 0.62]].forEach(x => {
      const a = t + x[0], len = x[1], sh = musShaper(ctx, 3), bp = flt('peaking', 1400, 1), g = gn(0);
      bp.gain.value = 9;
      [415.3, 523.25, 622.25, 830.6].forEach((f, i) => {
        const o = osc('sawtooth', f * 0.96, a, a + len + 0.15);
        o.detune.value = i % 2 ? 6 : -6;
        o.frequency.linearRampToValueAtTime(f, a + 0.03); o.frequency.setValueAtTime(f, a + len); o.frequency.linearRampToValueAtTime(f * 0.93, a + len + 0.1);
        chain(o, gn(0.22), sh);
      });
      env(g, a, 0.012, 0.32, len, 0.09);
      chain(sh, bp, flt('lowpass', 4000), g, out);
    });
  } else if (id === 'rim') {
    const tom = (a, f0, f1, len) => { const o = osc('sine', f0, a, a + len + 0.05); o.frequency.exponentialRampToValueAtTime(f1, a + len); const g = gn(0); env(g, a, 0.004, 0.9, 0.01, len); chain(o, g, out); const g2 = gn(0); env(g2, a, 0.002, 0.22, 0.004, 0.04); chain(noise(a, 0.06), flt('bandpass', 1800, 1), g2, out); };
    tom(t, 200, 120, 0.2); tom(t + 0.15, 140, 82, 0.26); crash(t + 0.4, 0.5, 1.4); kick(t + 0.4, 0.8);
  } else if (id === 'sad') {
    [[293.66, 0, 0.36], [277.18, 0.42, 0.36], [261.63, 0.84, 0.36], [246.94, 1.26, 1.35]].forEach((x, i) => {
      const f = x[0], a = t + x[1], len = x[2], o = osc('sawtooth', f * 1.03, a, a + len + 0.2), lp = flt('lowpass', 500, 2), g = gn(0);
      o.frequency.exponentialRampToValueAtTime(f, a + 0.08);
      lp.frequency.setValueAtTime(450, a); lp.frequency.linearRampToValueAtTime(1500, a + 0.12); lp.frequency.linearRampToValueAtTime(800, a + len);
      env(g, a, 0.05, 0.32, len - 0.05, 0.12);
      if (i === 3) {
        o.frequency.setValueAtTime(f, a + 0.1); o.frequency.linearRampToValueAtTime(f * 0.94, a + len);
        const dg = gn(0); dg.gain.setValueAtTime(0, a); dg.gain.linearRampToValueAtTime(f * 0.04, a + 0.5);
        chain(osc('sine', 5.5, a, a + len + 0.2), dg); dg.connect(o.frequency);
      }
      chain(o, lp, g, out);
    });
  } else if (id === 'crick') {
    const chirp = (a, f, pk) => { for (let p = 0; p < 3; p++) { const b = a + p * 0.042, g = gn(0); env(g, b, 0.004, pk, 0.012, 0.02); chain(osc('sine', f, b, b + 0.045), g, out); } };
    for (let i = 0; i < 4; i++) chirp(t + i * 0.42, 4300, 0.14);
    for (let i = 0; i < 3; i++) chirp(t + 0.21 + i * 0.47, 4950, 0.07);
  } else if (id === 'scratch') {
    const len = 0.5, bp = flt('bandpass', 800, 3), g = gn(0);
    bp.frequency.setValueAtTime(300, t);
    [[0.1, 2600], [0.22, 500], [0.32, 2200], [0.48, 300]].forEach(x => bp.frequency.exponentialRampToValueAtTime(x[1], t + x[0]));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.02); g.gain.setValueAtTime(0.9, t + 0.2); g.gain.exponentialRampToValueAtTime(0.25, t + 0.24); g.gain.exponentialRampToValueAtTime(0.9, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    chain(noise(t, len + 0.05), bp, g, out);
    const o = osc('sawtooth', 150, t, t + len + 0.05), g2 = gn(0);
    [[0.1, 700], [0.22, 180], [0.32, 600], [0.48, 120]].forEach(x => o.frequency.exponentialRampToValueAtTime(x[1], t + x[0]));
    env(g2, t, 0.02, 0.16, 0.34, 0.12);
    chain(o, flt('lowpass', 1200), g2, out);
  } else if (id === 'clap') {
    const src = ctx.createBufferSource(), g = gn(0.85);
    src.buffer = dspKeep(ctx, 'applause', () => clapCrowd(2.6, 20));
    chain(src, g, out);
    src.start(t);
  } else if (id === 'roll') {
    const len = 1.5;
    for (let x = 0; x < len; x += 0.045) snare(t + x, 0.06 + 0.4 * x / len);
    crash(t + len, 0.5, 1.6); kick(t + len, 0.9);
  } else if (id === 'boing') {
    const o = osc('triangle', 140, t, t + 0.95), dg = gn(0), g = gn(0);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.35); o.frequency.exponentialRampToValueAtTime(380, t + 0.8);
    dg.gain.setValueAtTime(90, t); dg.gain.exponentialRampToValueAtTime(2, t + 0.8);
    chain(osc('sine', 14, t, t + 0.95), dg); dg.connect(o.frequency);
    env(g, t, 0.005, 0.55, 0.05, 0.75); chain(o, g, out);
  } else if (id === 'dun') {
    const stab = (a, len, fs, pk) => {
      const lp = flt('lowpass', 1600, 0.8), g = gn(0);
      lp.frequency.setValueAtTime(1800, a); lp.frequency.exponentialRampToValueAtTime(450, a + len);
      env(g, a, 0.012, pk, len * 0.55, len * 0.45);
      fs.forEach(f => chain(osc('sawtooth', f, a, a + len + 0.1), lp));
      chain(lp, g, out); kick(a, 0.75, 90, 38);
    };
    stab(t, 0.24, [98, 146.83, 196], 0.2); stab(t + 0.32, 0.24, [98, 146.83, 196], 0.2); stab(t + 0.66, 1.8, [77.78, 116.54, 155.56, 185], 0.2);
  } else if (id === 'tada') {
    const brass = (a, len, fs, pk) => fs.forEach(f => { const lp = flt('lowpass', f * 1.5), g = gn(0); lp.frequency.setValueAtTime(f * 1.5, a); lp.frequency.linearRampToValueAtTime(f * 6, a + 0.08); env(g, a, 0.025, pk, Math.max(0.01, len - 0.1), 0.25); chain(osc('sawtooth', f, a, a + len + 0.3), lp, g, out); });
    brass(t, 0.12, [523.25, 659.25], 0.11); brass(t + 0.17, 1.1, [523.25, 659.25, 783.99, 1046.5], 0.09); crash(t + 0.17, 0.22, 1.3);
  } else if (id === 'wrong') {
    [[0, 0.22], [0.28, 0.5]].forEach(x => { const a = t + x[0], len = x[1], lp = flt('lowpass', 1400), g = gn(0); env(g, a, 0.01, 0.22, len - 0.03, 0.04); [146, 151].forEach(f => chain(osc('square', f, a, a + len + 0.06), lp)); chain(lp, g, out); });
  } else if (id === 'ding') {
    bell(t, 1046.5, 0.32); bell(t + 0.13, 1568, 0.32);
  } else if (id === 'boom') {
    const o = osc('sine', 120, t, t + 1.7), g = gn(0), g2 = gn(0);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.0);
    env(g, t, 0.005, 0.95, 0.06, 1.4); chain(o, musShaper(ctx, 5), g, out);
    env(g2, t, 0.002, 0.7, 0.01, 0.22); chain(noise(t, 0.3), flt('lowpass', 320), g2, out);
  } else if (id === 'whoosh') {
    const len = 0.75, bp = flt('bandpass', 250, 1.8), g = gn(0);
    bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.4); bp.frequency.exponentialRampToValueAtTime(900, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.36); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    chain(noise(t, len + 0.05), bp, g, out);
  } else if (id === 'cash') {
    const clank = (a, pk) => [1800, 2650, 3900, 5200].forEach(f => { const g = gn(0); env(g, a, 0.001, pk, 0.002, 0.16); chain(osc('square', f, a, a + 0.22), flt('bandpass', f, 8), g, out); });
    clank(t, 0.3); clank(t + 0.1, 0.34);
    for (let i = 0; i < 9; i++) { const a = t + 0.22 + i * 0.045 + Math.random() * 0.03, g = gn(0); env(g, a, 0.001, 0.07, 0.002, 0.1); chain(osc('sine', 3000 + Math.random() * 3000, a, a + 0.13), g, out); }
    bell(t + 0.22, 2637, 0.22);
  } else if (id === 'zap') {
    [0, 0.16].forEach(d => { const a = t + d, o = osc('square', 1600, a, a + 0.22), g = gn(0); o.frequency.exponentialRampToValueAtTime(180, a + 0.18); env(g, a, 0.002, 0.16, 0.02, 0.15); chain(o, flt('lowpass', 3500), g, out); });
  }
  setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (t - ctx.currentTime) * 1000 + 4500);
}
/* A sound by its hash: decoded into the call's audio the first time. */
const MU_TAB = (() => { const a = new Float32Array(256); for (let u = 0; u < 256; u++) { const v = ~u & 0xff, sign = v & 0x80, ex = (v >> 4) & 7, man = v & 0x0f; const s = (((man << 3) + 132) << ex) - 132; a[u] = (sign ? -s : s) / 32768; } return a; })();
function musMuEnc(x) {
  let s = Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  const sign = s < 0 ? 0x80 : 0;
  if (s < 0) s = -s;
  s = Math.min(32635, s) + 132;
  let ex = 7;
  for (let m = 0x4000; (s & m) === 0 && ex > 0; m >>= 1) ex--;
  return ~(sign | (ex << 4) | ((s >> (ex + 3)) & 0x0f)) & 0xff;
}
function musB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function musHash(u8) {
  let a = 0x811c9dc5, b = 0x01000193 ^ u8.length;
  for (let i = 0; i < u8.length; i++) { a = Math.imul(a ^ u8[i], 16777619); b = Math.imul(b ^ u8[i] ^ (i & 0xff), 2246822519); }
  return ((a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'));
}
/* Mono floats at rate sr -> 8-bit mu-law at MUS_RATE (averaged, so no harsh
   aliasing), as base64, with its hash. */
function musEncode(mono, sr) {
  const ratio = sr / MUS_RATE, n = Math.max(1, Math.floor(mono.length / ratio)), u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), z = Math.max(a + 1, Math.min(mono.length, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = a; j < z; j++) sum += mono[j];
    u8[i] = musMuEnc(sum / (z - a));
  }
  return { b64: musB64(u8), h: musHash(u8), secs: n / MUS_RATE };
}
function musBufOf(h) {
  const e = musSnd.get(h);
  if (!e) return null;
  if (e.buf) return e.buf;
  const ctx = audio();
  if (!ctx) return null;
  try {
    const bin = atob(e.b64), n = bin.length, buf = ctx.createBuffer(1, n, e.r || MUS_RATE), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = MU_TAB[bin.charCodeAt(i)];
    e.buf = buf;
  } catch (err) { return null; }
  return e.buf;
}
function musPlaySnd(h, at) {
  const ctx = musAudio();
  if (!ctx) return;
  const buf = musBufOf(h);
  if (!buf) { musWant(h); return; }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = 0.9;
  src.connect(g); g.connect(musOut(ctx, !!at));
  src.start(Math.max(ctx.currentTime, at || 0) + 0.004);
  src.onended = () => { try { g.disconnect(); } catch (e) {} };
}
function musSound(s, at, by) {
  if (s.k === 'i') playInstrument(s.kind, s.n, undefined, false, s.s, { at, vel: s.v || 1, mute: !!s.pm, tone: s.g, by });
  else if (s.k === 'f') funPlay(s.id, at);
  else if (s.k === 'm') musPlaySnd(s.h, at);
}
function musCleanSrc(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.k === 'i' && typeof s.kind === 'string' && s.kind !== 'ping' && PING_KINDS.some(k => k.id === s.kind)) {
    const o = { k: 'i', kind: s.kind, n: Math.max(0, Math.min(5, s.n | 0)) };
    if (typeof s.s === 'number' && isFinite(s.s)) o.s = Math.max(-24, Math.min(36, s.s));
    if (typeof s.v === 'number' && isFinite(s.v) && s.v !== 1) o.v = Math.round(Math.max(0.25, Math.min(1.5, s.v)) * 100) / 100;
    if (s.pm) o.pm = 1;
    if (s.kind === 'guitar' && (s.g === 'rock' || s.g === 'uke')) o.g = s.g;
    return o;
  }
  if (s.k === 'f' && FUN_SOUNDS.some(f => f.id === s.id)) return { k: 'f', id: s.id };
  if (s.k === 'm' && /^[0-9a-f]{16}$/.test(String(s.h))) return { k: 'm', h: s.h };
  return null;
}

/* ---------- sending sounds: once a call, on first use or when asked ---------- */
function musWant(h) {
  if (!anyLinkOpen() || musParts.has(h)) return;
  const at = musAsked.get(h) || 0;
  if (Date.now() - at < 15000) return;
  musAsked.set(h, Date.now());
  sendAll({ t: 'sndwant', h });
}
/* To everyone, or to the one person who asked (x). */
async function musPush(h, x) {
  const e = musSnd.get(h);
  if (!e || !e.own || !e.b64 || !anyLinkOpen()) return;
  const sk = x ? h + '|' + x.id : h;
  if (Date.now() - Math.max(musSent.get(sk) || 0, musSent.get(h) || 0) < 10000) return;
  musSent.set(sk, Date.now());
  const n = Math.ceil(e.b64.length / MUS_CHUNK), pad = musPads.find(p => p && p.h === h);
  const links = () => x ? [x.dc].filter(c => c && c.readyState === 'open') : openLinks();
  for (let i = 0; i < n; i++) {
    const o = { t: 'snd', h, r: e.r, n, i, d: e.b64.slice(i * MUS_CHUNK, (i + 1) * MUS_CHUNK) };
    /* A pad's sound carries its name and who made it: a friend can keep it. */
    if (i === 0 && pad) { o.nm = pad.name; o.by = String(myName || '').slice(0, 24); }
    if (x) { if (!sendTo(x, o)) return; } else sendAll(o);
    /* A long sound leaves in steps, so a ping or a word is not stuck behind it. */
    if (i % 8 === 7 && links().some(c => c.bufferedAmount > LINK_ROOM)) await drainLinks();
  }
  if (typeof glog === 'function') glog('music', 'sent a sound (' + Math.round(e.b64.length / 1024) + ' KB)');
}
/* The sounds something still needs: a pad, a layer, the take in progress. */
function musUsed() {
  const u = new Set();
  musPads.forEach(p => { if (p) u.add(p.h); });
  padOut.forEach((o, h) => u.add(h));
  loopAll().forEach(l => { if (l.vh) u.add(l.vh); (l.ev || []).forEach(e => { if (e.s && e.s.k === 'm') u.add(e.s.h); }); });
  return u;
}
function musKeep(h, b64, r, own, meta) {
  musSnd.set(h, Object.assign({ b64, r, own: !!own, buf: null }, meta || {}));
  /* Sounds from the others stay for this call only: at most 32 and 12 MB,
     the oldest go first, never one a layer plays. */
  const theirs = [...musSnd.keys()].filter(k => !musSnd.get(k).own);
  let cnt = theirs.length, bytes = theirs.reduce((s, k) => s + (musSnd.get(k).b64 || '').length, 0);
  const used = musUsed();
  for (const k of theirs) {
    if (cnt <= 32 && bytes <= MUS_THEIRS_MAX) break;
    if (k === h || used.has(k)) continue;
    bytes -= (musSnd.get(k).b64 || '').length; cnt--;
    musSnd.delete(k);
  }
}
/* Frees this phone's own sounds (and their decoded buffers) that nothing
   uses any more: an old take, a layer that was removed or mixed. A saved
   loop keeps its own copy, so nothing is lost. */
function musGc() {
  const used = musUsed();
  [...musSnd.keys()].forEach(k => { if (musSnd.get(k).own && !used.has(k)) { musSnd.delete(k); musSent.delete(k); } });
}
/* A busy phone must not be made busier by another: per sender, fun sounds,
   pad hits, kept notes and loop changes are let through at a sensible pace
   (a bucket of 20 refilling 10 a second; loop changes 10 and 5). */
function musRate(cid, kind) {
  const now = Date.now(), key = String(cid || '') + '|' + kind, per = kind === 'loop' ? 5 : 10, cap = kind === 'loop' ? 10 : 20;
  let b = musRates.get(key);
  if (!b) { if (musRates.size > 200) musRates.clear(); b = { n: cap, at: now }; musRates.set(key, b); }
  b.n = Math.min(cap, b.n + (now - b.at) / 1000 * per);
  b.at = now;
  if (b.n < 1) return false;
  b.n -= 1;
  return true;
}
function musMsg(m, cid) {
  if ((m.t === 'fx' || m.t === 'padhit' || m.t === 'sndkept' || m.t === 'loop' || m.t === 'react' || m.t === 'reactto') && !musRate(cid, m.t)) return;
  if (m.t === 'fx') {
    if (!FUN_SOUNDS.some(f => f.id === m.id)) return;
    funPlay(m.id);
    if (!m.q && tables && tables.heardRx) tables.heardRx(String(m.p || ''), '', m.id);
    if (cid) { noteGlow(cid, 'fx'); if (!m.q) bandGrow(cid, false, FUN_SOUNDS.find(f => f.id === m.id).face, NOTE_COLORS.fx); eqMark(circleName(cid)); }
  } else if (m.t === 'padhit') {
    const h = String(m.h || '');
    if (!/^[0-9a-f]{16}$/.test(h)) return;
    musPlaySnd(h);
    if (cid) { noteGlow(cid, 'mine'); if (!m.q) bandGrow(cid, false, '\u{1F3B5}', '#b68cff', 'beat', (musSnd.get(h) || {}).nm); eqMark(circleName(cid)); }
  } else if (m.t === 'sndwant') {
    const h = String(m.h || '');
    if (!/^[0-9a-f]{16}$/.test(h)) return;
    const x = gdInGroup() ? extras.find(e => 'x' + e.id === cid) : null;
    padOutSound(h).then(ok => { if (ok) musPush(h, x); });
  } else if (m.t === 'padgift') {
    giftIn(m, cid);
  } else if (m.t === 'padgot') {
    padGot(m, cid);
  } else if (m.t === 'snd') {
    const h = String(m.h || ''), n = m.n | 0, i = m.i | 0, r = m.r | 0;
    if (!/^[0-9a-f]{16}$/.test(h) || musSnd.has(h) || n < 1 || n > 64 || i < 0 || i >= n || r < 8000 || r > 48000 || typeof m.d !== 'string' || m.d.length > MUS_CHUNK) return;
    let p = musParts.get(h);
    if (!p || p.n !== n) { p = { n, got: 0, d: new Array(n) }; musParts.set(h, p); }
    if (i === 0 && typeof m.nm === 'string' && m.nm.trim()) { p.nm = m.nm.trim().slice(0, 14); p.by = String(m.by || '').slice(0, 24); }
    if (p.d[i] === undefined) { p.d[i] = m.d; p.got++; }
    if (p.got === n) { musParts.delete(h); musKeep(h, p.d.join(''), r, false, p.nm ? { nm: p.nm, by: p.by } : null); giftArrived(h, p, r); }
    if (musParts.size > 6) musParts.delete(musParts.keys().next().value);
  } else if (m.t === 'sndkept') {
    const h = String(m.h || '');
    if (!/^[0-9a-f]{16}$/.test(h)) return;
    const fin = circleKept(cid), pop = Math.max(0, Math.min(KEPT_POPS.length - 1, m.r | 0));
    if (fin) setTimeout(() => fin(true, pop), 900);
    const e = musSnd.get(h), pad = musPads.find(p => p && p.h === h), seen = cid + '|' + h;
    if (e && e.own && pad && !musKeptSeen.has(seen)) {
      musKeptSeen.add(seen);
      hapTell(String(m.by || '').trim().slice(0, 24) || 'A friend', 'kept your ' + pad.name, { em: '\u2764\uFE0F', c: HAP_C.music });
    }
  } else if (m.t === 'react' || m.t === 'reactto') {
    /* Someone's reaction (owner: global between modes): it pops on THEIR
       circle; one for everyone grows out of it over the band. */
    const r = Math.max(0, Math.min(REACTS.length - 1, (m.x || m.r) | 0));
    if (m.t === 'react') { bandGrow(cid, false, REACTS[r][0], REACTS[r][2], REACTS[r][1]); eqMark(circleName(cid)); }
    else avThrow(cid, 'me', r, FUN_SOUNDS.find(f => f.id === m.f));
    if (tables && tables.heardRx) tables.heardRx(String(m.p || ''), m.f ? '' : REACTS[r][0], m.f);
  } else if (m.t === 'loop') loopIn(m);
}
function musCallEnd() {
  musPhones = false;
  loopStop(true);
  loopS = { v: 0, by: '', bpm: loopS.bpm, bars: loopS.bars, run: false, layers: [] };
  loopAt = 0;
  musParts.clear(); musAsked.clear(); musSent.clear(); musRates.clear(); giftWait.clear(); padSaid.clear(); padCallEnd();
  [...musSnd.keys()].forEach(k => { if (!musSnd.get(k).own) musSnd.delete(k); });
  musGc();
  loopPaint();
}

/* ---------- the loop ---------- */
function loopB() { return 60 / loopS.bpm; }
/* The loop is 2 or 4 bars (owner: 4; longer ones later, in a paid pro
   mode). A layer keeps its own length (`n` beats): a 2-bar layer plays
   twice in a 4-bar loop. */
function loopBeats() { return loopS.bars === 4 ? 16 : 8; }
function loopLn(l) { return l && l.n === 16 ? 16 : 8; }
function loopLook(l) {
  if (l.vh) return { icon: '🎤', c: '#3ddcc4' };
  const s = l.ev && l.ev.length ? l.ev[0].s : null;
  if (!s) return { icon: '●', c: '#ff5f7a' };
  return loopSrcLook(s);
}
function loopSrcLook(s) {
  if (s.k === 'i') { const k = PING_KINDS.find(x => x.id === s.kind); return { icon: k ? k.face : '🎵', c: MUS_INST_COLORS[s.kind] || '#b68cff' }; }
  if (s.k === 'f') { const f = FUN_SOUNDS.find(x => x.id === s.id) || FUN_SOUNDS[0]; return { icon: f.face, c: f.c }; }
  const i = musPads.findIndex(p => p && p.h === s.h);
  return { icon: i >= 0 ? MUS_PAD_ICONS[i] : '🎛️', c: i >= 0 ? MUS_PAD_COLORS[i] : '#3ddcc4' };
}
function loopAll() { return loopRec ? loopS.layers.concat([loopRec.layer]) : loopS.layers; }
function loopMode() {
  if (loopRec) { const ctx = audio(); const now = ctx ? ctx.currentTime : 0; return now >= loopRec.start ? 'rec' : loopRec.fresh ? 'count' : 'armed'; }
  if (loopS.run) return 'play';
  return loopS.layers.length ? 'paused' : 'empty';
}
/* Plays what falls in the next moment (a lookahead scheduler: 40 ms ticks,
   0.16 s ahead; longer while GirGir is off screen, where timers are slow). */
function loopTick() {
  const ctx = audio();
  if (!ctx) return;
  const playing = loopS.run || loopRec || metroOn;
  if (playing) {
    const now = ctx.currentTime, until = now + (document.hidden ? 1.5 : 0.16), B = loopB(), L = loopBeats() * B;
    const from = Math.max(loopSf || 0, now);
    if (until > from) {
      const k0 = Math.max(0, Math.floor((from - loopT0) / L)), k1 = Math.floor((until - loopT0) / L);
      for (let k = k0; k <= k1; k++) {
        const base = loopT0 + k * L;
        const play = l => {
          if (l.z) return;
          if (l.vh) { if (base >= from && base < until) { musPlaySnd(l.vh, base); loopBop(l.id, base); } return; }
          for (const e of l.ev) { const tt = base + e.b * B; if (tt >= from && tt < until) { musSound(e.s, tt, l.id); loopBop(l.id, tt); } }
        };
        if (loopS.run) loopS.layers.forEach(play);
        /* The take's own next round starts before it is filed (it is kept
           open for the phone's delay): its first notes were lost once. */
        if (loopRec && !loopRec.voice && base >= loopRec.end - 1e-6) play(loopRec.layer);
      }
      if (loopClk || metroOn) {
        const j0 = Math.ceil((from - loopT0) / B - 1e-6), j1 = Math.floor((until - loopT0) / B - 1e-6);
        for (let j = j0; j <= j1; j++) {
          const tt = loopT0 + j * B;
          if (tt < from || tt >= until) continue;
          const acc = metroClickAt(tt, j);
          if (acc !== null) loopClick(tt, acc);
        }
      }
      loopSf = until;
    }
    if (loopRec && loopRec.quiet) musHush(now >= loopRec.start - 0.1 && now < loopRec.end - 0.005);
    if (loopRec && now >= loopRec.end + loopRec.lat + (loopRec.voice ? 0.06 : 0)) { loopFinishRec(); return; }
  }
  loopAskCheck();
  metroAskCheck();
  loopFrame();
}
/* A loop left running (owner): after 5 minutes with no change, the phone
   that changed it last asks "Still looping?" (the others only if it has
   said nothing 90 s later, as it may have left). No answer stops it. */
function loopAskCheck() {
  if (!loopS.run || loopRec || loopAsk || !loopAt) return;
  const idle = Date.now() - loopAt;
  if (idle < LOOP_ASK_MS || (loopS.by !== musMe && idle < LOOP_ASK_MS + 90000)) return;
  const p = timedCard('Still playing?', 'The tune has played ' + Math.round(idle / 60000) + ' minutes. It stops unless you keep it.',
    [{ label: '🔁 Keep going', value: 'keep', primary: true }, { label: '⏹ Stop', value: 'stop' }], 12000, 'stop', true);
  loopAsk = timedNow;
  p.then(v => {
    loopAsk = null;
    if (v === 'later' || !loopS.run) return;
    if (v === 'keep') { loopSend(); loopSay('🔁 On we go!'); return; }
    loopS.run = false;
    loopSend();
    const bell = metroOn;
    if (bell) metroStop();
    loopTimerSet();
    loopSay('Paused. ▶ brings it back');
  });
}
/* Someone changed the loop, or it ended: the question is moot. */
function loopAskClose() { const a = loopAsk; loopAsk = null; if (a && timedNow === a) a.done('later'); }
function loopTimerSet() {
  const want = !!(loopS.run || loopRec || metroOn);
  if (want && !loopTimer) loopTimer = setInterval(loopTick, 40);
  else if (!want && loopTimer) { clearInterval(loopTimer); loopTimer = 0; }
}
/* The moving parts of the card, only while it is on screen. */
function loopFrame() {
  const box = $('loopCard');
  if (!box || !box.offsetParent) return;
  const ctx = audio();
  const m = loopMode();
  if (box.dataset.mode !== m) loopPaint();
  const cnt = $('loopCount'), beads = box.querySelector('.lp-beads'), on = !!(ctx && (loopS.run || loopRec || metroOn));
  /* What is heard now, not what the phone has already sent out. */
  const now = ctx ? ctx.currentTime - musLat() : 0, B = loopB(), beat = on ? Math.floor((now - loopT0) / B + 1e-6) : -1;
  const at = beat < 0 ? -1 : beat % loopBeats();
  if (beads.dataset.at !== String(at)) {
    beads.dataset.at = String(at);
    [...beads.children].forEach((b, i) => { b.classList.toggle('now', i === at); b.classList.toggle('past', m === 'rec' && i <= at); });
  }
  if (loopRec) box.style.setProperty('--rec', (Math.max(0, Math.min(1, (now - loopRec.start) / (loopRec.end - loopRec.start))) * 100).toFixed(1) + '%');
  if (cnt) {
    /* 4 3 2 1; then, while the music is quiet for a singer, the beat itself. */
    const left = loopRec ? Math.ceil((loopRec.start - now) / B - 1e-6) : 0, soft = !!(loopRec && loopRec.quiet && left <= 0);
    const c = loopRec && left > 0 && left <= 4 ? String(left) : soft ? String(((beat % 4) + 4) % 4 + 1) : '';
    cnt.hidden = !c;
    cnt.classList.toggle('soft', soft);
    if (c && cnt.textContent !== c) {
      cnt.textContent = c;
      if (!musCalm() && cnt.animate) cnt.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
    }
  }
}
function musCalm() { return saverOn || matchMedia('(prefers-reduced-motion: reduce)').matches; }
function loopBud(id) { return [...document.querySelectorAll('#loopCard .lp-bud')].find(e => e.dataset.id === id); }
/* Each of the band hops when its own sound plays. */
const loopBopAt = new Map();
function loopBop(id, tt) {
  const box = $('loopCard');
  if (!actx || document.hidden || !box || !box.offsetParent || musCalm()) return;
  if (Math.abs(tt - (loopBopAt.get(id) || -9)) < 0.11) return;
  if (loopBopAt.size > 40) loopBopAt.clear();
  loopBopAt.set(id, tt);
  setTimeout(() => {
    const e = loopBud(id), f = e && e.firstChild;
    if (f && f.animate) f.animate([{ transform: 'none' }, { transform: 'translateY(-5px) scale(1.1, 1.06)', offset: 0.35 }, { transform: 'scale(1.05, .94)', offset: 0.75 }, { transform: 'none' }], { duration: 210, easing: 'ease-out' });
  }, Math.max(0, (tt - actx.currentTime + musLat()) * 1000));
}
/* A new one drops in. */
function loopJoin(id, wait) {
  const e = loopBud(id);
  if (e && e.animate && !musCalm()) e.animate([{ transform: 'translateY(-26px) scale(.5)', opacity: 0 }, { transform: 'translateY(0) scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: wait || 0, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'backwards' });
}
function loopSay(t) {
  loopSaid = t;
  clearTimeout(loopSayT);
  loopSayT = setTimeout(() => { loopSaid = ''; loopPaint(); }, 3600);
  loopPaint();
}
function loopStartRec(voice) {
  const ctx = audio();
  if (!ctx) return false;
  if (loopS.layers.length >= LOOP_MAX) { loopSay('The band is full: hold one to take it off'); return false; }
  const B = loopB(), L = loopBeats() * B, now = ctx.currentTime;
  let start, fresh = false;
  loopAt = Date.now();
  if (!loopS.run) {
    /* A count of four, then the take; an existing loop starts with it. */
    loopT0 = now + 0.15 + 4 * B; loopSf = now; start = loopT0; fresh = true;
    if (loopS.layers.length) { loopS.run = true; loopSend(); }
  } else { const k = Math.floor((now - loopT0) / L) + 1; start = loopT0 + k * L; }
  loopRec = { layer: { id: musMe + (++loopSeq), n: loopBeats(), ev: [] }, start, end: start + L, voice, fresh, quiet: voice && !musPhones, lat: musLat() };
  if (!voice) musDuck(true);
  loopClk = { from: start - 4 * B, to: start + L };
  loopBeatsOpen = false;
  loopTimerSet();
  loopPaint();
  return true;
}
function loopCancelRec(why) {
  if (!loopRec) return;
  if (loopRec.voice) musCapStop();
  loopRec = null; loopClk = null;
  musHush(false); musDuck(false);
  loopTimerSet();
  if (why) loopSay(why); else loopPaint();
}
function loopFinishRec() {
  const r = loopRec;
  if (!r) return;
  loopRec = null; loopClk = null;
  musHush(false); musDuck(false);
  const ctx = audio();
  if (r.voice) {
    musCapStop();
    const d = r.data;
    let pk = 0;
    if (d) for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
    if (!d || pk < 0.01) { loopTimerSet(); loopSay('🎤 I heard nothing. Try once more?'); return; }
    const g = Math.min(4, 0.7 / pk), fd = Math.round(0.006 * r.sr);
    for (let i = 0; i < d.length; i++) { let v = d[i] * g; if (i < fd) v *= i / fd; if (i > d.length - fd) v *= (d.length - i) / fd; d[i] = v; }
    const enc = musEncode(d, r.sr);
    musKeep(enc.h, enc.b64, MUS_RATE, true);
    r.layer.vh = enc.h;
    musPush(enc.h);
    /* Heard at once from where the loop is now, then each round. */
    const L = loopBeats() * loopB(), now = ctx.currentTime;
    const buf = musBufOf(enc.h);
    if (buf && now < r.end + L - 0.05) {
      const src = ctx.createBufferSource(), gg = ctx.createGain();
      src.buffer = buf; gg.gain.value = 0.9; src.connect(gg); gg.connect(musOut(ctx, true));
      src.start(Math.max(now, r.end) + 0.005, Math.max(0, now - r.end));
    }
  } else if (!r.layer.ev.length) { loopTimerSet(); loopSay('Nothing played yet. Try once more?'); return; }
  loopS.layers = loopS.layers.concat([r.layer]).slice(-LOOP_MAX);
  if (!loopS.run) {
    /* The first take: the loop runs from its start. */
    loopS.run = true;
  }
  loopSend();
  loopTimerSet();
  loopSay(r.voice ? '🎤 Your voice joined the band!' : loopLook(r.layer).icon + ' joined the band!');
  loopJoin(r.layer.id);
}
/* Something played on this phone while a take records (notes, fun sounds,
   pads): it lands on the beat (snapped to a quarter beat). */
function loopRecEv(s) {
  const r = loopRec, ctx = actx;
  if (!r || r.voice || !ctx) return;
  const src = musCleanSrc(s);
  if (!src) return;
  const B = loopB(), n = loopLn(r.layer), now = ctx.currentTime, last = r.strum;
  let b = (now - r.lat - r.start) / B;
  if (b < -0.35 || b >= n) return;
  if (b < 0) b = 0;
  /* The strings of one strum keep their little gaps: tidied one by one they
     all landed together, and a strum became a block. */
  if (src.kind === 'guitar' && last && now - last.at < 0.14 && !last.n.has(src.n)) { b = last.b + (now - last.at) / B; last.n.add(src.n); }
  else {
    if (loopSnap) b = Math.round(b * 4) / 4;
    r.strum = src.kind === 'guitar' ? { at: now, b, n: new Set([src.n]) } : null;
  }
  if (b >= n) b -= n;
  if (r.layer.ev.length >= LOOP_EV_MAX) return;
  r.layer.ev.push({ b: Math.round(b * 1000) / 1000, s: src });
  loopPaint();
}
function loopRecTap() {
  buzz(8);
  if (loopRec) {
    if (loopMode() === 'rec' && !loopRec.voice) loopFinishRec(); else loopCancelRec('Never mind!');
    return;
  }
  loopStartRec(false);
}
async function loopMicTap() {
  buzz(8);
  if (loopRec) { loopCancelRec('Never mind!'); return; }
  if (loopS.layers.length >= LOOP_MAX) { loopSay('The band is full: hold one to take it off'); return; }
  const ok = await musCapStart();
  if (!ok) { loopSay('🎤 The microphone would not open.'); return; }
  if (!loopStartRec(true)) { musCapStop(); return; }
  const r = loopRec, ctx = audio(), sr = ctx.sampleRate, n = Math.round((r.end - r.start) * sr);
  r.sr = sr;
  r.data = new Float32Array(n);
  /* Where a sample sits in the loop: when it was heard, less the phone's
     own delay (the singer hears the loop late, and the microphone is late). */
  const lat = r.lat + 0.02;
  musMic.fn = (d, pt) => {
    if (loopRec !== r) return;
    const off = Math.round((pt - d.length / sr - lat - r.start) * sr);
    for (let i = 0; i < d.length; i++) { const j = off + i; if (j >= 0 && j < n) r.data[j] = d[i]; }
  };
  loopPaint();
}
function loopPlayTap() {
  buzz(8);
  if (!loopS.layers.length) return;
  const ctx = audio();
  if (!ctx) return;
  if (loopRec) loopCancelRec();
  if (loopS.run) loopS.run = false;
  else { loopT0 = ctx.currentTime + 0.08; loopSf = ctx.currentTime; loopS.run = true; }
  loopSend();
  loopTimerSet();
  loopPaint();
}
/* Short or long: 2 or 4 bars. Short sounds stay in the first half of a long
   tune; back to short only when nothing in it is long. */
function loopBarsSet(n) {
  if (n === loopS.bars) return;
  if (loopRec) { loopSay('Finish recording first'); return; }
  if (n === 2 && loopS.layers.some(l => loopLn(l) === 16)) { loopSay('One of them is long: take it off first'); return; }
  loopS.bars = n;
  loopSend();
  loopPaint();
}
/* One of the band rests, or plays again (owner, 26 December: playful, less
   technical). Shared, like every change; older phones keep playing it. */
function loopNap(id) {
  const l = loopS.layers.find(x => x.id === id);
  if (!l) return;
  buzz(8);
  if (l.z) delete l.z; else l.z = 1;
  loopSend();
  loopSay(loopLook(l).icon + (l.z ? ' is having a rest' : ' is back!'));
}
function loopPreset(id) {
  const P = LOOP_BEATS.find(x => x.id === id), ctx = audio();
  if (!P || !ctx) return;
  buzz(8);
  if (loopRec) loopCancelRec();
  loopS.layers = P.layers.map(ev => ({ id: musMe + (++loopSeq), ev: ev.map(e => ({ b: e.b, s: Object.assign({}, e.s) })) }));
  loopS.bpm = P.bpm;
  loopT0 = ctx.currentTime + 0.1; loopSf = ctx.currentTime; loopS.run = true;
  loopBeatsOpen = false;
  loopSend();
  loopTimerSet();
  loopSay(P.face + ' ' + P.name + '! Now add your own');
  loopS.layers.forEach((l, i) => loopJoin(l.id, i * 90));
}
function loopRemove(id) {
  buzz(8);
  if (loopRec && loopRec.layer.id === id) { loopCancelRec('Never mind!'); return; }
  loopS.layers = loopS.layers.filter(l => l.id !== id);
  if (!loopS.layers.length) loopS.run = false;
  loopSend();
  loopTimerSet();
  loopPaint();
}
function loopStop(silent) {
  loopAskClose();
  if (loopRec) loopCancelRec();
  loopS.run = false;
  loopTimerSet();
  if (!silent) loopPaint();
}
/* ---------- the loop on every phone ---------- */
function loopMsg() {
  const ctx = actx;
  const o = { t: 'loop', v: loopS.v, by: loopS.by, bpm: loopS.bpm, bars: loopS.bars, bar: metroBar(), run: !!loopS.run, L: loopS.layers.map(l => Object.assign(l.vh ? { id: l.id, vh: l.vh } : { id: l.id, ev: l.ev }, l.n === 16 ? { n: 16 } : {}, l.z ? { z: 1 } : {})) };
  if (loopS.run && ctx) o.ph = Math.round((ctx.currentTime - loopT0) / loopB() * 1000) / 1000;
  return o;
}
function loopSend() {
  loopS.v++;
  loopS.by = musMe;
  loopAt = Date.now();
  if (anyLinkOpen()) sendAll(loopMsg());
  musGc();
}
/* A new link: it hears the loop as it is now. */
function loopShare(send) {
  if (!loopS.v) return;
  try { send(loopMsg()); } catch (e) {}
  musPads.forEach(p => { if (p) musSent.delete(p.h); });
}
/* Layers from another phone or a saved loop, checked. */
function loopClean(L) {
  const layers = [];
  (Array.isArray(L) ? L.slice(0, LOOP_MAX) : []).forEach(l => {
    if (!l || typeof l !== 'object') return;
    const id = String(l.id || '').slice(0, 24) || 'r' + (++loopSeq), n = l.n === 16 ? 16 : 8;
    if (/^[0-9a-f]{16}$/.test(String(l.vh))) { layers.push(Object.assign({ id, n, vh: l.vh, ev: [] }, l.z ? { z: 1 } : {})); return; }
    const ev = [];
    (Array.isArray(l.ev) ? l.ev.slice(0, LOOP_EV_MAX) : []).forEach(e => {
      const b = Number(e && e.b), s = musCleanSrc(e && e.s);
      if (s && isFinite(b) && b >= 0 && b < n) ev.push({ b, s });
    });
    if (ev.length) layers.push(Object.assign({ id, n, ev }, l.z ? { z: 1 } : {}));
  });
  return layers;
}
function loopIn(m) {
  const v = m.v | 0, by = String(m.by || '').slice(0, 24);
  if (v < loopS.v || (v === loopS.v && by <= loopS.by)) return;
  const layers = loopClean(m.L);
  const bpm = Math.max(40, Math.min(200, m.bpm | 0 || 96));
  const bars = m.bars === 4 || layers.some(l => l.n === 16) ? 4 : 2;
  const ctx = audio();
  if (loopRec && (bpm !== loopS.bpm || bars !== loopS.bars || !m.run || layers.length >= LOOP_MAX)) loopCancelRec('Someone changed the tune. Try again!');
  loopAskClose();
  loopAt = Date.now();
  const wasRun = loopS.run, wasBpm = loopS.bpm;
  loopS = { v, by, bpm, bars, bar: [2, 3, 4, 6].includes(m.bar) ? m.bar : loopS.bar, run: !!m.run && layers.length > 0, layers };
  if (loopS.run && ctx) {
    const B = 60 / bpm, ph = Number(m.ph), LB = bars * 4;
    const want = ctx.currentTime - (isFinite(ph) ? ph : 0) * B;
    /* Line up with the phone that sent it, unless already close. */
    let off = (loopT0 - want) / B;
    off = ((off % LB) + LB * 1.5) % LB - LB / 2;
    if (!wasRun || wasBpm !== bpm || Math.abs(off) > 0.3) {
      if (loopRec) loopCancelRec();
      loopT0 = want; loopSf = ctx.currentTime;
    }
  }
  layers.forEach(l => { if (l.vh && !musSnd.has(l.vh)) musWant(l.vh); l.ev && l.ev.forEach(e => { if (e.s.k === 'm' && !musSnd.has(e.s.h)) musWant(e.s.h); }); });
  musGc();
  loopTimerSet();
  loopPaint();
  metroPaint();
}

/* ---------- saved loops (owner: keep a loop you like, bring it back) ----------
   Kept on this phone in IndexedDB (girgir-sounds, store `loops`), with the
   sounds a voice layer or a pad needs, so a loop comes back whole in any
   call. Loading one plays it for everyone, as a change of the loop. */
function loopSavedLoad() {
  musDb().then(db => {
    const q = db.transaction('loops').objectStore('loops').getAll();
    q.onsuccess = () => {
      loopSaved = (q.result || []).filter(x => x && typeof x.id === 'string' && Array.isArray(x.layers)).sort((a, b) => (b.at || 0) - (a.at || 0));
      loopPaint();
    };
  }).catch(() => {});
}
function loopSaveTap() {
  buzz(8);
  if (!loopS.layers.length) return;
  const sig = loopS.v + '|' + loopS.by;
  const was = loopSavedV.split('#');
  if (was[0] === sig && loopSaved.some(x => x.id === was[1])) { loopSay('💾 Already saved as ' + loopSaved.find(x => x.id === was[1]).name); return; }
  if (loopSaved.length >= LOOP_SAVED_MAX) { loopSay('Your shelf is full: ✕ an old one'); return; }
  const snd = {};
  const keep = h => { const e = musSnd.get(h); if (e && e.b64 && !snd[h]) snd[h] = { b64: e.b64, r: e.r || MUS_RATE }; };
  loopS.layers.forEach(l => { if (l.vh) keep(l.vh); (l.ev || []).forEach(e => { if (e.s.k === 'm') keep(e.s.h); }); });
  const bytesOf = x => Object.keys(x.snd || {}).reduce((s, k) => s + (x.snd[k] && x.snd[k].b64 ? x.snd[k].b64.length : 0), 0);
  if (loopSaved.reduce((s, x) => s + bytesOf(x), 0) + bytesOf({ snd }) > LOOP_SAVED_BYTES) { loopSay('Your shelf is full: ✕ an old one'); return; }
  let num = 1;
  loopSaved.forEach(x => { const k = /^(?:Loop|Tune) (\d+)$/.exec(x.name || ''); if (k) num = Math.max(num, Number(k[1]) + 1); });
  const rec = {
    id: 'l' + Date.now().toString(36), name: 'Tune ' + num, at: Date.now(), bpm: loopS.bpm, bars: loopS.bars,
    layers: loopS.layers.map(l => Object.assign(l.vh ? { n: loopLn(l), vh: l.vh } : { n: loopLn(l), ev: l.ev.map(e => ({ b: e.b, s: Object.assign({}, e.s) })) }, l.z ? { z: 1 } : {})),
    snd
  };
  loopSaved.unshift(rec);
  loopSavedV = sig + '#' + rec.id;
  musDb().then(db => { db.transaction('loops', 'readwrite').objectStore('loops').put(rec, rec.id); }).catch(() => {});
  loopSay('💾 Saved as ' + rec.name);
}
function loopLoad(id) {
  const x = loopSaved.find(s => s.id === id), ctx = audio();
  if (!x || !ctx) return;
  buzz(8);
  const layers = loopClean(x.layers);
  if (!layers.length) { loopSay('That one is empty'); return; }
  if (loopRec) loopCancelRec();
  Object.keys(x.snd || {}).forEach(h => {
    const s = x.snd[h];
    if (!/^[0-9a-f]{16}$/.test(h) || !s || typeof s.b64 !== 'string') return;
    const e = musSnd.get(h);
    if (!e) musKeep(h, s.b64, s.r || MUS_RATE, true); else e.own = true;
  });
  loopS.layers = layers.map(l => Object.assign(l, { id: musMe + (++loopSeq) }));
  loopS.bpm = Math.max(40, Math.min(200, x.bpm | 0 || 96));
  loopS.bars = x.bars === 4 || layers.some(l => l.n === 16) ? 4 : 2;
  loopT0 = ctx.currentTime + 0.1; loopSf = ctx.currentTime; loopS.run = true;
  loopBeatsOpen = false;
  loopSend();
  loopSavedV = loopS.v + '|' + loopS.by + '#' + x.id;
  Object.keys(x.snd || {}).forEach(musPush);
  loopTimerSet();
  loopSay('💾 ' + x.name + ' is back!');
  loopS.layers.forEach((l, i) => loopJoin(l.id, i * 90));
}
/* Two taps: the first asks, the second deletes. */
function loopDelTap(id) {
  buzz(8);
  if (loopDelArm !== id) {
    loopDelArm = id;
    setTimeout(() => { if (loopDelArm === id) { loopDelArm = ''; loopPaint(); } }, 3000);
    loopPaint();
    return;
  }
  loopDelArm = '';
  loopSaved = loopSaved.filter(x => x.id !== id);
  musDb().then(db => { db.transaction('loops', 'readwrite').objectStore('loops').delete(id); }).catch(() => {});
  loopPaint();
}
/* The Beats list: Songs and Save on top, your loops, then the ready
   beats. Redrawn only when it changes, so a tap is never lost to a redraw. */
function loopListPaint(bl) {
  const saved = loopSaved.map(x => x.id + ':' + (loopDelArm === x.id ? 1 : 0)).join(',');
  const sig = saved + '|' + (loopS.layers.length ? 1 : 0);
  if (bl.dataset.sig === sig) return;
  bl.dataset.sig = sig;
  bl.textContent = '';
  const sg = musEl('button', 'lp-bt lp-songs' + (loopS.layers.length ? '' : ' lp-wide'));
  sg.type = 'button';
  const si = musEl('i', '', '📖'); si.setAttribute('aria-hidden', 'true');
  sg.append(si, musEl('b', '', loopS.layers.length ? 'Songs' : 'Songs to play together'));
  sg.onclick = () => { loopBeatsOpen = false; loopPaint(); const b = $('btnSongs'); if (b) b.click(); };
  bl.append(sg);
  if (loopS.layers.length) {
    const sv = musEl('button', 'lp-bt lp-save');
    sv.type = 'button';
    const i = musEl('i', '', '💾'); i.setAttribute('aria-hidden', 'true');
    sv.append(i, musEl('b', '', 'Keep this tune'));
    sv.setAttribute('aria-label', 'Save this loop on this phone');
    sv.onclick = loopSaveTap;
    bl.append(sv);
  }
  if (loopSaved.length) bl.append(musEl('div', 'lp-bl-h', 'YOUR TUNES'));
  loopSaved.forEach(x => {
    const row = musEl('div', 'lp-sv');
    const b = musEl('button', 'lp-bt');
    b.type = 'button';
    const ics = (x.layers || []).slice(0, 4).map(l => l.vh ? '🎤' : loopLook({ ev: (l.ev || []).filter(e => musCleanSrc(e.s)) }).icon).join('');
    const i = musEl('i', '', ics || '🔁'); i.setAttribute('aria-hidden', 'true');
    b.append(i, musEl('b', '', x.name || 'Loop'), musEl('small', '', loopSpeedWord(x.bpm | 0)));
    b.setAttribute('aria-label', 'Play ' + (x.name || 'Loop') + ' for everyone');
    b.onclick = () => loopLoad(x.id);
    const del = musEl('button', 'lp-svx' + (loopDelArm === x.id ? ' arm' : ''), loopDelArm === x.id ? 'Delete?' : '✕');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete ' + (x.name || 'Loop'));
    del.onclick = () => loopDelTap(x.id);
    row.append(b, del);
    bl.append(row);
  });
  bl.append(musEl('div', 'lp-bl-h', 'READY BEATS'));
  LOOP_BEATS.forEach(P => {
    const b = musEl('button', 'lp-bt lp-pre');
    b.type = 'button';
    const i = musEl('i', '', P.face); i.setAttribute('aria-hidden', 'true');
    b.append(i, musEl('b', '', P.name), musEl('small', '', loopSpeedWord(P.bpm)));
    b.onclick = () => loopPreset(P.id);
    bl.append(b);
  });
}

/* ---------- the microphone, borrowed for a take (never a second one) ---------- */
async function musCapStart() {
  if (musMic) return true;
  /* With the new voice engine the page's microphone is silent: record
     from a real one of our own (stopped again in musCapStop). */
  let real = null;
  if (window.girgirRealMic) { try { real = await window.girgirRealMic(); } catch (e) { return false; } }
  else { try { await acquireMic(); } catch (e) { return false; } }
  const ctx = audio();
  if (!ctx || (!real && !micRaw)) { if (real) real.getTracks().forEach(t => t.stop()); return false; }
  try {
    const src = ctx.createMediaStreamSource(real || micRaw), sp = ctx.createScriptProcessor(2048, 1, 1), z = ctx.createGain();
    z.gain.value = 0;
    src.connect(sp); sp.connect(z); z.connect(ctx.destination);
    musMic = { src, sp, z, fn: null, lvl: 0, real };
    sp.onaudioprocess = e => {
      const mm = musMic;
      if (!mm) return;
      const d = e.inputBuffer.getChannelData(0);
      let pk = 0;
      for (let i = 0; i < d.length; i += 4) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
      mm.lvl = pk;
      if (mm.fn) mm.fn(d, e.playbackTime);
    };
    return true;
  } catch (e) { musMic = null; if (real) real.getTracks().forEach(t => t.stop()); return false; }
}
function musCapStop() {
  const mm = musMic;
  if (!mm) return;
  musMic = null;
  try { mm.sp.onaudioprocess = null; mm.src.disconnect(); mm.sp.disconnect(); mm.z.disconnect(); } catch (e) {}
  if (mm.real) mm.real.getTracks().forEach(t => t.stop());
  micPolicy();
}

/* ---------- your own sounds: 8 pads, kept on this phone ---------- */
function musDb() {
  if (!musDbP) musDbP = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('no storage')); return; }
    const q = indexedDB.open('girgir-sounds', 3);
    q.onupgradeneeded = () => {
      const db = q.result;
      if (!db.objectStoreNames.contains('pads')) db.createObjectStore('pads');
      if (!db.objectStoreNames.contains('loops')) db.createObjectStore('loops');
      if (!db.objectStoreNames.contains('gifts')) db.createObjectStore('gifts');
    };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
  return musDbP;
}
function musDbPut(slot, val) {
  return musDb().then(db => new Promise(res => {
    const tx = db.transaction('pads', 'readwrite'), st = tx.objectStore('pads');
    if (val) st.put(val, slot); else st.delete(slot);
    tx.oncomplete = () => res(true);
    tx.onerror = tx.onabort = () => res(false);
  })).catch(() => false);
}
function musDbLoad() {
  musDb().then(db => {
    const q = db.transaction('pads').objectStore('pads').openCursor();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) { minePaint(); return; }
      const v = c.value, i = Number(c.key);
      if (v && i >= 0 && i < MUS_PADS && typeof v.b64 === 'string' && /^[0-9a-f]{16}$/.test(v.h)) {
        musPads[i] = Object.assign({ h: v.h, name: String(v.name || 'Sound').slice(0, 14), secs: Number(v.secs) || 0 }, typeof v.dry === 'string' && v.dry ? { dry: v.dry, v: voiceInfo(v.v).id } : null);
        musKeep(v.h, v.b64, v.r || MUS_RATE, true);
        const tk = /^Take (\d+)$/.exec(musPads[i].name);
        if (tk) mineTakes = Math.max(mineTakes, Number(tk[1]));
      }
      c.continue();
    };
  }).catch(() => {});
}
/* Silence cut from both ends, at most MUS_MAX_S (owner, 28 December: "short, like 3 seconds
   max"; pads made before keep their length), brought to a good level. */
function mineTrim(buf) {
  const sr = buf.sampleRate, chs = buf.numberOfChannels, n = buf.length, mono = new Float32Array(n);
  for (let c = 0; c < chs; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / chs; }
  let pk = 0;
  for (let i = 0; i < n; i++) { const a = Math.abs(mono[i]); if (a > pk) pk = a; }
  if (pk < 0.004) return null;
  const th = Math.max(0.008, pk * 0.06);
  let a = 0, z = n - 1;
  while (a < n && Math.abs(mono[a]) < th) a++;
  while (z > a && Math.abs(mono[z]) < th) z--;
  a = Math.max(0, a - Math.round(0.02 * sr)); z = Math.min(n, z + Math.round(0.15 * sr));
  let cut = false;
  if (z - a > MUS_MAX_S * sr) { z = a + MUS_MAX_S * sr; cut = true; }
  const len = Math.max(1, z - a), out = new Float32Array(len), g = Math.min(4, Math.max(0.6, 0.85 / pk)), fd = Math.min(len, Math.round((cut ? 0.12 : 0.01) * sr));
  for (let i = 0; i < len; i++) out[i] = Math.max(-1, Math.min(1, mono[a + i] * g));
  for (let i = 0; i < fd; i++) out[len - 1 - i] *= i / fd;
  return { mono: out, sr, cut };
}
/* `as`: {dry, v}, the sound as it was recorded and the voice it was put through
   (28d-pad-voice.js). */
function mineSet(i, tr, name, as) {
  const enc = musEncode(tr.mono, tr.sr);
  musKeep(enc.h, enc.b64, MUS_RATE, true);
  musPads[i] = Object.assign({ h: enc.h, name, secs: Math.round(enc.secs * 10) / 10 }, as || null);
  musDbPut(i, Object.assign({ b64: enc.b64, r: MUS_RATE }, musPads[i]));
  musGc();
  minePaint();
  mineSheetPaint();
}
/* `q`: with an emoji (React, Both), which grows in the band instead. */
function mineHit(i, el, q) {
  const p = musPads[i];
  if (!p) return;
  musPlaySnd(p.h);
  if (anyLinkOpen()) {
    if (!musSent.has(p.h)) musPush(p.h);
    if (gdMay('padhit')) sendAll(q ? { t: 'padhit', h: p.h, q: 1 } : { t: 'padhit', h: p.h });
  }
  loopRecEv({ k: 'm', h: p.h });
  noteGlow('', 'mine', true);
  if (!q) bandGrow('', true, '\u{1F3B5}', MUS_PAD_COLORS[i], 'beat', p.name);
  eqMark('');
  if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}
/* Sounds friends shared or played on a pad, not on a pad here yet: the shared ones first,
   then the newest. They stay after the call (28b-pad-share.js). */
var musGifts = new Map(), mineForKey = false;
/* A voice note becomes a pad: its first seconds, ready to play in any call. */
async function soundToPad(blob, name) {
  const i = musPads.findIndex(p => !p), ctx = audio();
  if (i < 0) { toast('All 8 pads are full. Remove one in Music, Mine', 3000); return; }
  if (!ctx || !blob) return;
  try {
    const ab = await blob.arrayBuffer();
    const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
    const tr = mineTrim(buf);
    if (!tr) { toast('That one is silent', 2500); return; }
    mineSet(i, tr, name);
    funKeySet('m:' + musPads[i].h);
    toast('\u{1F3B5} ' + name + ' is on pad ' + (i + 1) + ', and in React', 3500);
  } catch (e) { toast('It will not play here', 2500); }
}
function mineGifts() {
  return [...musGifts].filter(([h]) => !musPads.some(p => p && p.h === h)).map(([h, e]) => ({ h, nm: e.nm, by: e.by, secs: e.secs, at: e.at, g: e.g }))
    .sort((a, b) => b.g - a.g || b.at - a.at);
}
/* On this pad when it is empty, else on the first empty one. */
async function mineKeepGift(h, slot) {
  const g = musGifts.get(h);
  let i = slot === undefined ? mineSlot : slot;
  if (i < 0 || !g || !await giftSound(h)) return;
  if (musPads[i]) {
    const free = musPads.findIndex(p => !p);
    if (free >= 0) i = free;
    else if (!await askCard('All pads are full', 'Put ' + g.nm + ' in place of ' + musPads[i].name + '?', 'Replace', 'Keep mine')) return;
  }
  const e = musSnd.get(h);
  if (!e || !e.b64) return;
  buzz(10);
  e.own = true;
  const r = e.r || MUS_RATE;
  musPads[i] = { h, name: g.nm, secs: g.secs };
  const fin = circleKept('', true), t0 = Date.now(), pop = Math.floor(Math.random() * KEPT_POPS.length);
  musDbPut(i, { h, name: g.nm, b64: e.b64, r, secs: g.secs }).then(ok => {
    if (ok) giftDrop(h);
    setTimeout(() => { if (fin) fin(ok, pop); }, Math.max(0, 900 - (Date.now() - t0)));
  });
  /* The friend hears of it: their note, and the 💾 ❤️ on this circle everywhere. */
  if (anyLinkOpen()) sendAll({ t: 'sndkept', h, by: String(myName || '').slice(0, 24), r: pop });
  musGc();
  minePaint();
  mineSheetPaint();
  if (slot !== undefined) return true;
  musPlaySnd(h);
  $('padSay').textContent = 'Kept ' + (g.by ? g.by + '\u2019s ' : '') + g.nm + ' on ' + (i === mineSlot ? 'this pad.' : 'pad ' + (i + 1) + '.');
}
function funHit(id, el, q) {
  funPlay(id);
  if (anyLinkOpen() && gdMay('fx')) sendAll(q ? { t: 'fx', id, q: 1 } : { t: 'fx', id, p: gameId });
  if (!q && tables && tables.heardRx) tables.heardRx(gameId, '', id);
  loopRecEv({ k: 'f', id });
  noteGlow('', 'fx', true);
  if (!q) bandGrow('', true, FUN_SOUNDS.find(f => f.id === id).face, NOTE_COLORS.fx);
  eqMark('');
  if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}

/* ---------- the screen ---------- */
function musEl(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function musTabSet(t) {
  musTab = t;
  const pane = document.querySelector('.st-pane[data-pane="music"]');
  if (pane) pane.dataset.mtab = t;
  document.querySelectorAll('.mus-tabs button').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  if (t === 'mine') minePaint();
}
function loopPaint() {
  const box = $('loopCard');
  if (!box) return;
  const m = loopMode(), n = loopS.layers.length, voice = !!(loopRec && loopRec.voice), recOn = m === 'rec';
  box.dataset.mode = m;
  box.classList.toggle('recb', recOn || m === 'count' || m === 'armed');
  const say = {
    empty: 'Let\u{2019}s make a tune!',
    paused: 'Paused. \u{25B6} brings it back',
    play: n >= LOOP_MAX ? 'What a band! Tap one to rest it' : 'Tap one to rest it, or add another',
    count: voice ? 'Get ready to sing\u{2026}' : 'Get ready to play\u{2026}',
    armed: 'Wait for it\u{2026}',
    rec: voice ? (loopRec.quiet ? '\u{1F92B} Music\u{2019}s quiet. Sing now!' : 'Sing now!') : 'Play now!'
  }[m];
  const tx = box.querySelector('.lp-say b'), line = loopRec ? say : loopSaid || say;
  if (tx.textContent !== line) tx.textContent = line;
  const label = (b, ic, word, aria) => { b.firstChild.textContent = ic; b.lastChild.textContent = word; b.setAttribute('aria-label', aria); };
  const rb = box.querySelector('.lp-rec');
  rb.classList.toggle('armed', !voice && (m === 'count' || m === 'armed'));
  rb.classList.toggle('recing', recOn && !voice);
  if (loopRec && !voice) label(rb, recOn ? '\u{25A0}' : '\u{2715}', recOn ? 'Done' : 'Stop', recOn ? 'Done recording' : 'Never mind, do not record');
  else label(rb, '\u{25CF}', 'Record', 'Record what you play');
  rb.disabled = voice;
  const mb = box.querySelector('.lp-mic');
  mb.classList.toggle('on', voice);
  label(mb, voice ? '\u{2715}' : '\u{1F3A4}', voice ? 'Stop' : 'Sing', voice ? 'Stop singing' : 'Record your voice');
  mb.disabled = !!loopRec && !voice;
  const pb = box.querySelector('.lp-play');
  pb.hidden = !n;
  pb.disabled = !!loopRec;
  label(pb, loopS.run ? '\u{23F8}' : '\u{25B6}', loopS.run ? 'Pause' : 'Play', loopS.run ? 'Pause the tune' : 'Play the tune');
  const bt = box.querySelector('.lp-beats');
  bt.classList.toggle('on', loopBeatsOpen);
  bt.setAttribute('aria-expanded', String(loopBeatsOpen));
  bt.disabled = !!loopRec;
  const bl = box.querySelector('.lp-beatlist');
  bl.hidden = !loopBeatsOpen;
  if (loopBeatsOpen) {
    loopListPaint(bl);
    /* Just under the buttons (so 🥁 closes it again), ending inside the
       Music area (nothing there scrolls); the list scrolls inside. */
    const btns = box.querySelector('.lp-btns'), pane = box.closest('.st-pane');
    bl.style.top = (btns.offsetTop + btns.offsetHeight + 6) + 'px';
    const lim = (pane ? pane.getBoundingClientRect().bottom : innerHeight) - bl.getBoundingClientRect().top - 4;
    bl.style.maxHeight = Math.max(120, Math.round(lim)) + 'px';
  }
  /* One light a beat, a bigger one where the count starts again. */
  const beads = box.querySelector('.lp-beads'), sig = loopBeats() + '/' + metroBar();
  if (beads.dataset.sig !== sig) {
    beads.dataset.sig = sig; beads.dataset.at = '';
    beads.textContent = '';
    for (let i = 0; i < loopBeats(); i++) beads.append(musEl('i', i % metroBar() ? '' : 'one'));
  }
  loopBand(box.querySelector('.lp-band'));
  if (holdPanel && holdPanel.classList.contains('lp-mixcard')) loopMixPaint(holdPanel);
  if (holdPanel && holdPanel.classList.contains('lp-morecard')) loopMorePaint(holdPanel);
  /* On a short phone the card slides up over the buttons instead of being cut off. */
  if (holdPanel && holdPanel.classList.contains('lp-panel')) {
    const w = holdPanel, pane = box.closest('.st-pane'), over = w.getBoundingClientRect().bottom - (pane ? pane.getBoundingClientRect().bottom : innerHeight) + 2;
    if (over > 0) w.style.top = Math.round(w.offsetTop - over) + 'px';
  }
  loopFrame();
}
/* The band: four places. Kept from one paint to the next, so a hop, or a
   finger holding one, is never cut short by a redraw. */
function loopBand(row) {
  const all = loopAll(), have = new Map([...row.querySelectorAll('.lp-bud')].map(e => [e.dataset.id, e]));
  row.querySelectorAll('.lp-spot').forEach(e => e.remove());
  all.forEach(l => {
    const recl = !!(loopRec && loopRec.layer === l), lk = loopLook(l);
    let e = have.get(l.id);
    have.delete(l.id);
    if (!e) {
      e = musEl('button', 'lp-bud');
      e.type = 'button';
      e.dataset.id = l.id;
      e.append(musEl('i'), musEl('small', '', '\u{1F4A4}'));
      e.lastChild.setAttribute('aria-hidden', 'true');
      loopBudBind(e, l.id);
    }
    const ic = recl ? (loopRec.voice ? '\u{1F3A4}' : l.ev.length ? lk.icon : '\u{1F3B5}') : lk.icon;
    if (e.firstChild.textContent !== ic) e.firstChild.textContent = ic;
    e.style.setProperty('--c', recl && !l.ev.length ? '#ff5f7a' : lk.c);
    e.classList.toggle('recl', recl);
    e.classList.toggle('nap', !!l.z);
    e.classList.toggle('sung', !!l.vh);
    e.classList.toggle('picked', !!(holdPanel && holdPanel.classList.contains('lp-mixcard')) && loopPick.includes(l.id));
    e.setAttribute('aria-pressed', String(!l.z));
    e.setAttribute('aria-label', recl ? 'Recording. Tap to stop' : 'Sound ' + (loopS.layers.indexOf(l) + 1) + (l.z ? ', resting. Tap to wake it' : ', playing. Tap to rest it') + ', hold for more');
    row.append(e);
  });
  have.forEach(e => e.remove());
  for (let i = all.length; i < LOOP_MAX; i++) row.append(musEl('span', 'lp-spot'));
}
function loopBudBind(e, id) {
  let t = 0, held = false;
  const tap = () => {
    if (loopRec && loopRec.layer.id === id) { buzz(8); loopCancelRec('Never mind!'); return; }
    if (holdPanel && holdPanel.classList.contains('lp-mixcard')) { loopMixOpen(id); return; }
    loopNap(id);
  };
  e.addEventListener('pointerdown', () => { held = false; clearTimeout(t); t = setTimeout(() => { held = true; buzz(12); loopBudOpen(id); }, 420); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => e.addEventListener(ev, () => clearTimeout(t)));
  e.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!held) { clearTimeout(t); held = true; loopBudOpen(id); } });
  e.addEventListener('click', () => { if (held) { held = false; return; } tap(); });
}
/* A small card under the buttons, closed by a tap elsewhere or Back. */
function loopPanel(cls, label) {
  const card = $('loopCard'), btns = card && card.querySelector('.lp-btns');
  if (!card) return null;
  holdPickClose();
  loopBeatsOpen = false;
  const w = musEl('div', 'lp-panel ' + cls);
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', label);
  w.style.top = (btns.offsetTop + btns.offsetHeight + 6) + 'px';
  card.append(w);
  holdPanel = w;
  return w;
}
/* Held one of the band: rest, team up, take off. */
function loopBudOpen(id) {
  const l = loopS.layers.find(x => x.id === id);
  if (!l || loopRec) return;
  const w = loopPanel('lp-budcard', 'This sound'), lk = loopLook(l);
  if (!w) return;
  const add = (ic, word, fn, cls) => { const b = musEl('button', 'lp-act' + (cls ? ' ' + cls : '')); b.type = 'button'; const i = musEl('i', '', ic); i.setAttribute('aria-hidden', 'true'); b.append(i, musEl('b', '', word)); b.onclick = () => { holdPickClose(); fn(); }; w.append(b); };
  w.append(musEl('span', 'lp-face', lk.icon));
  add(l.z ? '\u{23F0}' : '\u{1F4A4}', l.z ? 'Wake up' : 'Rest', () => loopNap(id));
  add('\u{1F91D}', 'Team up', () => loopMixOpen(id));
  add('\u{1F44B}', 'Take off', () => loopRemove(id), 'bye');
  loopPaint();
}
/* Speed in words: nobody needs to know what a BPM is. */
function loopSpeedWord(b) { return b < 80 ? 'Chill' : b < 100 ? 'Easy' : b < 118 ? 'Groovy' : b < 140 ? 'Dance' : 'Wild'; }
/* 🎛️: how the tune goes, in plain words. The old metronome card (beats in a
   count, loudness) is behind Tick-tock's own button. */
function loopMoreOpen() {
  if (holdPanel && holdPanel.classList.contains('lp-morecard')) { holdPickClose(); return; }
  const w = loopPanel('lp-morecard', 'How the tune goes');
  if (!w) return;
  w.keepFor = '.lp-more'; /* its own key closes it: closed on the touch, the click opened it again */
  metroTaps = [];
  const to = v => Math.round(50 + v * 1.3), from = b => Math.max(0, Math.min(100, Math.round((b - 50) / 1.3)));
  const sp = musEl('div', 'lp-speed'), a = musEl('span', '', '\u{1F422}'), z = musEl('span', '', '\u{1F407}');
  a.setAttribute('aria-hidden', 'true'); z.setAttribute('aria-hidden', 'true');
  const sl = smoothSlider('', from(loopS.bpm), 100, v => { loopBpmSet(to(v), false); }, () => { if (!loopRec) loopSend(); }, v => loopSpeedWord(to(v)));
  sl.querySelector('input').setAttribute('aria-label', 'Speed');
  sp.append(a, sl, z);
  const row = (...bs) => { const d = musEl('div', 'lp-mrow'); d.append(...bs); w.append(d); };
  const btn = (k, ic, word, fn) => { const b = musEl('button', 'lp-act'); b.type = 'button'; b.dataset.k = k; const i = musEl('i', '', ic); i.setAttribute('aria-hidden', 'true'); b.append(i, musEl('b', '', word)); b.onclick = () => { fn(); loopPaint(); }; return b; };
  w.append(sp);
  row(btn('tap', '\u{1F44F}', 'Tap the speed', metroTap), btn('short', '\u{1F401}', 'Short', () => { buzz(6); loopBarsSet(2); }), btn('long', '\u{1F40D}', 'Long', () => { buzz(6); loopBarsSet(4); }));
  row(btn('tidy', '\u{2728}', 'Tidy timing', () => { buzz(6); loopSnap = !loopSnap; }), btn('tick', '\u{1F514}', 'Tick-tock', metroToggle), btn('tickset', '\u{2699}\u{FE0F}', '', metroOpen));
  row(btn('phones', '\u{1F3A7}', 'I\u{2019}m wearing headphones', () => { buzz(6); musPhones = !musPhones; }));
  w.querySelector('[data-k="tickset"]').setAttribute('aria-label', 'Tick-tock: loudness and count');
  w.append(musEl('small', 'lp-note', 'With headphones on, the music keeps playing while you sing.'));
  loopPaint();
}
function loopMorePaint(w) {
  const on = { short: loopS.bars !== 4, long: loopS.bars === 4, tidy: loopSnap, tick: metroOn, phones: musPhones };
  Object.keys(on).forEach(k => { const b = w.querySelector('[data-k="' + k + '"]'); b.classList.toggle('on', on[k]); b.setAttribute('aria-pressed', String(on[k])); });
  w.querySelector('[data-k="tap"] b').textContent = metroTaps.length ? loopSpeedWord(loopS.bpm) + '! Again' : 'Tap the speed';
  const inp = w.querySelector('.lp-speed input');
  if (document.activeElement !== inp || metroTaps.length) {
    const v = Math.max(0, Math.min(100, Math.round((loopS.bpm - 50) / 1.3)));
    if (Number(inp.value) !== v) { inp.value = String(v); inp.style.setProperty('--pct', v + '%'); w.querySelector('.lp-speed i').textContent = loopSpeedWord(loopS.bpm); }
  }
}
/* ---------- joining and mixing layers (owner, 3 December) ----------
   Tap a layer: a card lists every layer; pick a second one (on the card or
   on the lanes). ⛓ Join plays the first, then the second: two 2-bar takes
   become one 4-bar part. 🔀 Mix plays both at once as one layer, which frees
   a place. Kept small on purpose ("block abuse"): never longer than 4 bars,
   at most LOOP_EV_MAX notes, a sung layer only with a sung layer and within
   what a call sends (LOOP_SND_MAX), one every LOOP_MIX_GAP, never during a
   take. It asks first, as it can't be undone, unless "Don't show this
   again" was ticked (girgir-loop-mixok). The new layer travels like any. */
function loopMixWhy(a, b, join) {
  if (!a || !b) return 'Pick one more';
  if (!!a.vh !== !!b.vh) return 'Singing only goes with singing';
  if (join && (loopLn(a) !== 8 || loopLn(b) !== 8)) return 'One is already long';
  if (a.vh) {
    const n = join ? 16 : Math.max(loopLn(a), loopLn(b));
    if (!musSnd.has(a.vh) || !musSnd.has(b.vh)) return 'That singing has not arrived yet';
    if (Math.ceil(n * loopB() * MUS_RATE / 3) * 4 > LOOP_SND_MAX) return 'Too long to send at this speed';
    return '';
  }
  return loopMixEv(a, b, join).length > LOOP_EV_MAX ? 'Too many notes for one' : '';
}
/* The notes of the joined or mixed layer (a 2-bar layer stays in bars 1-2 of a
   4-bar one); the same sound at the same moment once. */
function loopMixEv(a, b, join) {
  const n = join ? 16 : Math.max(loopLn(a), loopLn(b)), ev = [], seen = new Set();
  const add = (l, from, to) => {
    const ln = loopLn(l);
    for (let q = from; q < to; q += ln) for (const e of l.ev) {
      const bb = Math.round((q + e.b) * 1000) / 1000, k = bb + '|' + JSON.stringify(e.s);
      if (bb >= n || seen.has(k)) continue;
      seen.add(k);
      ev.push({ b: bb, s: Object.assign({}, e.s) });
    }
  };
  if (join) { add(a, 0, 8); add(b, 8, 16); } else { add(a, 0, loopLn(a)); add(b, 0, loopLn(b)); }
  return ev.sort((x, y) => x.b - y.b);
}
/* A sung layer as it plays, at MUS_RATE, cut at `beats` of the tempo now
   (a short fade where it is cut). */
function loopVoiceMono(h, beats) {
  const e = musSnd.get(h);
  if (!e || !e.b64) return null;
  let bin;
  try { bin = atob(e.b64); } catch (err) { return null; }
  const r = e.r || MUS_RATE, full = Math.floor(bin.length * MUS_RATE / r), m = Math.min(Math.round(beats * loopB() * MUS_RATE), full), out = new Float32Array(m);
  for (let i = 0; i < m; i++) out[i] = MU_TAB[bin.charCodeAt(Math.min(bin.length - 1, Math.floor(i * r / MUS_RATE)))];
  if (m < full) { const fd = Math.min(m, Math.round(0.006 * MUS_RATE)); for (let i = 0; i < fd; i++) out[m - 1 - i] *= i / fd; }
  return out;
}
function loopMixBuild(a, b, join) {
  const why = loopMixWhy(a, b, join);
  if (why) return { why };
  const n = join ? 16 : Math.max(loopLn(a), loopLn(b)), id = musMe + (++loopSeq);
  if (!a.vh) return { layer: { id, n, ev: loopMixEv(a, b, join) } };
  const B = loopB(), len = Math.round(n * B * MUS_RATE), out = new Float32Array(len);
  const put = (l, from, to) => {
    const ln = loopLn(l), d = loopVoiceMono(l.vh, ln);
    if (!d) return false;
    for (let q = from; q < to; q += ln) { const s0 = Math.round(q * B * MUS_RATE); for (let i = 0; i < d.length && s0 + i < len; i++) out[s0 + i] += d[i]; }
    return true;
  };
  if (!(join ? put(a, 0, 8) && put(b, 8, 16) : put(a, 0, loopLn(a)) && put(b, 0, loopLn(b)))) return { why: 'That singing has not arrived yet' };
  let pk = 0;
  for (let i = 0; i < len; i++) { const v = Math.abs(out[i]); if (v > pk) pk = v; }
  if (pk > 0.85) { const g = 0.85 / pk; for (let i = 0; i < len; i++) out[i] *= g; }
  const enc = musEncode(out, MUS_RATE);
  if (enc.b64.length > LOOP_SND_MAX) return { why: 'Too long to send at this speed' };
  musKeep(enc.h, enc.b64, MUS_RATE, true);
  return { layer: { id, n, vh: enc.h, ev: [] } };
}
function loopMixDo(a, b, join) {
  if (loopRec) { loopSay('Finish recording first'); return; }
  if (!a || !b || !loopS.layers.includes(a) || !loopS.layers.includes(b)) { holdPickClose(); loopPaint(); return; }
  if (Date.now() - loopMixAt < LOOP_MIX_GAP) { loopSay('One at a time: try again in a moment'); return; }
  const r = loopMixBuild(a, b, join);
  if (!r.layer) { loopSay(r.why); return; }
  loopMixAt = Date.now();
  buzz(12);
  const at = loopS.layers.slice(0, loopS.layers.indexOf(a)).filter(l => l !== b).length, rest = loopS.layers.filter(l => l !== a && l !== b);
  rest.splice(at, 0, r.layer);
  loopS.layers = rest;
  const grew = r.layer.n === 16 && loopS.bars !== 4;
  if (grew) loopS.bars = 4;
  if (r.layer.vh) musPush(r.layer.vh);
  loopPick = [];
  holdPickClose();
  loopSend();
  loopTimerSet();
  loopSay(join ? '➡️ One long part now!' : '🤝 They teamed up: a place is free');
  loopJoin(r.layer.id);
  if (typeof glog === 'function') glog('music', (join ? 'joined' : 'mixed') + ' two layers');
}
function loopMixOpen(id) {
  const w0 = holdPanel && holdPanel.classList.contains('lp-mixcard') ? holdPanel : null;
  if (w0) {
    /* The card is open: a lane picks or unpicks, like the card's rows. */
    const k = loopPick.indexOf(id);
    if (k === 0 && loopPick.length === 1) { holdPickClose(); loopPaint(); return; }
    if (k >= 0) loopPick.splice(k, 1); else if (loopPick.length < 2) loopPick.push(id); else loopPick[1] = id;
    delete w0.dataset.ask;
    buzz(6);
    loopPaint();
    return;
  }
  if (loopRec) { loopSay('Finish recording first'); return; }
  if (loopS.layers.length < 2) { loopSay('Add one more first: it takes two'); return; }
  const card = $('loopCard');
  if (!card) return;
  holdPickClose();
  buzz(8);
  loopBeatsOpen = false;
  loopPick = [id];
  const w = musEl('div', 'lp-mixcard');
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Team up two sounds');
  w.addEventListener('change', e => { if (e.target.type === 'checkbox') w.dataset.chk = e.target.checked ? '1' : ''; });
  w.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button');
    if (!t || !w.contains(t)) return;
    const [a, b] = loopPick.map(x => loopS.layers.find(l => l.id === x));
    if (t.dataset.id) {
      buzz(6);
      const k = loopPick.indexOf(t.dataset.id);
      if (k >= 0) loopPick.splice(k, 1); else if (loopPick.length < 2) loopPick.push(t.dataset.id); else loopPick[1] = t.dataset.id;
    } else if (t.dataset.a === 'join' || t.dataset.a === 'mix') {
      if (prefGet('girgir-loop-mixok', '') === '1') { loopMixDo(a, b, t.dataset.a === 'join'); return; }
      buzz(6);
      w.dataset.ask = t.dataset.a;
      w.dataset.chk = '';
    } else if (t.dataset.a === 'cancel') { buzz(6); delete w.dataset.ask; }
    else if (t.dataset.a === 'do') {
      if (w.dataset.chk === '1') prefSet('girgir-loop-mixok', '1');
      loopMixDo(a, b, w.dataset.ask === 'join');
      return;
    }
    loopPaint();
  });
  /* A tap elsewhere closes it (the hold panels' rule); the lanes pick. */
  w.keepFor = '.lp-bud';
  card.append(w);
  holdPanel = w;
  loopPaint();
}
function loopMixPaint(w) {
  loopPick = loopPick.filter(id => loopS.layers.some(l => l.id === id));
  if (loopS.layers.length < 2 || loopRec || !loopPick.length) { loopPick = []; holdPickClose(); return; }
  const [a, b] = loopPick.map(id => loopS.layers.find(l => l.id === id));
  const ask = a && b && (w.dataset.ask === 'join' || w.dataset.ask === 'mix') ? w.dataset.ask : '';
  if (!ask) delete w.dataset.ask;
  w.textContent = '';
  if (ask) {
    const j = ask === 'join', ia = loopLook(a).icon, ib = loopLook(b).icon;
    w.append(musEl('b', 'mx-q', j ? ia + ' then ' + ib + ', as one?' : ia + ' and ' + ib + ' together, as one?'));
    w.append(musEl('small', 'mx-t', 'For everyone in the call. This can’t be undone.'));
    const lb = musEl('label', 'mx-chk'), cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = w.dataset.chk === '1';
    lb.append(cb, document.createTextNode('Don’t show this again'));
    const go = musEl('div', 'mx-go'), c = musEl('button', 'mx-b', 'Cancel'), d = musEl('button', 'mx-b primary', '🤝 Team up');
    c.type = d.type = 'button';
    c.dataset.a = 'cancel'; d.dataset.a = 'do';
    go.append(c, d);
    w.append(lb, go);
  } else {
    w.append(musEl('div', 'mx-h', b ? 'TEAM UP THESE TWO' : 'WHO WITH?'));
    loopS.layers.forEach(l => {
      const k = loopPick.indexOf(l.id), lk = loopLook(l), ln = loopLn(l);
      const r = musEl('button', 'mx-l' + (k >= 0 ? ' on' : ''));
      r.type = 'button';
      r.dataset.id = l.id;
      r.setAttribute('aria-pressed', String(k >= 0));
      const tr = musEl('span', 'lp-tr');
      tr.style.setProperty('--bs', (metroBar() / ln * 100) + '%');
      tr.style.backgroundSize = (100 / ln) + '% 100%';
      if (l.vh) { const wv = musEl('span', 'lp-wave'); wv.style.color = lk.c; tr.append(wv); }
      (l.ev || []).forEach(e => { const d = musEl('span', 'lp-dot'); d.style.left = (e.b / ln * 100).toFixed(2) + '%'; d.style.background = loopSrcLook(e.s).c; tr.append(d); });
      const ic = musEl('i', '', lk.icon);
      ic.setAttribute('aria-hidden', 'true');
      r.append(musEl('b', 'mx-n', k >= 0 ? String(k + 1) : ''), ic, tr, musEl('small', '', ln === 16 ? 'LONG' : 'SHORT'));
      w.append(r);
    });
    const wj = loopMixWhy(a, b, true), wm = loopMixWhy(a, b, false);
    const go = musEl('div', 'mx-go'), bj = musEl('button', 'mx-b', '➡️ One, then the other'), bm = musEl('button', 'mx-b', '🤝 Both at once');
    bj.type = bm.type = 'button';
    bj.dataset.a = 'join'; bm.dataset.a = 'mix';
    bj.disabled = !!wj; bm.disabled = !!wm;
    go.append(bj, bm);
    w.append(musEl('small', 'mx-t', !b ? 'Two become one, and a place is free' : (wj && wm) ? wj : 'Two become one, and a place is free'), go);
  }
  /* Just under the buttons, like the Beats list, ending inside the Music area. */
  const card = $('loopCard'), ch = card && card.querySelector('.lp-btns'), pane = card && card.closest('.st-pane');
  if (ch) w.style.top = (ch.offsetTop + ch.offsetHeight + 6) + 'px';
  const lim = (pane ? pane.getBoundingClientRect().bottom : innerHeight) - w.getBoundingClientRect().top - 4;
  w.style.maxHeight = Math.max(120, Math.round(lim)) + 'px';
}
/* Someone kept a sound on a pad (owner, 3 December): on their circle a 💾
   with a ring turning while it saves, then a ❤️. Gives finish(ok). */
function circleKept(id, me) {
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return null;
  const old = d.querySelector('.pp-kept');
  if (old) { clearTimeout(old.t); old.remove(); }
  keptLive.delete(me ? 'me' : id);
  const k = musEl('span', 'pp-kept'), key = me ? 'me' : id;
  k.setAttribute('aria-hidden', 'true');
  k.append(musEl('i'), musEl('b', '', '\u{1F4BE}'));
  d.append(k);
  /* The circles are redrawn now and then (a new profile, a link change);
     a pop in flight is put back on its circle (reactLive). */
  keptLive.set(key, k);
  const gone = () => { k.remove(); if (keptLive.get(key) === k) keptLive.delete(key); };
  k.t = setTimeout(gone, 8000);
  return (ok, r) => {
    if (!k.isConnected) return;
    const p = REACTS[Math.max(0, Math.min(REACTS.length - 1, r | 0))];
    k.classList.add('done');
    k.dataset.pop = ok === false ? 'fail' : p[1];
    k.style.setProperty('--kc', ok === false ? '#ffb35a' : p[2]);
    k.querySelector('b').textContent = ok === false ? '\u26A0\uFE0F' : p[0];
    clearTimeout(k.t);
    k.t = setTimeout(gone, 1800);
  };
}
/* ---------- the loop's tour (owner, 3 December: "quite overwhelming ... not
   aware of some features, such as the bell and snap") ----------
   The call screen's tour, lighting one part of the loop card at a time with
   a line on what it does. Offered once, the first time Music opens (a slim
   timed card, nothing chosen = no); the ? by LOOP starts it any time. */
/* ---------- reactions (owner, 3 December: "animated reactions should be global
   between modes ... hold a circle and also hold the group name") ----------
   The five pops of "kept your sound" are now a way to say something, in every
   mode (the circles and the band are on every call screen, on both pages).
   Hold someone's circle: a strip of five; slide, let go. Only the two of you
   see it, on each other's circle. Hold the group's name (the tab on the band):
   the picker for everyone, like Pulse's key; it grows out of your avatar over the
   band on every phone (bandGrow). */
function reactItems(all) { return (all ? REACT_ORDER : [0, 1, 2, 3, 4]).map(i => ({ id: String(i), face: REACTS[i][0], name: REACTS[i][3] })); }
/* The pop on a circle ('me' = your own). */
function reactShow(cid, me, r) {
  const f = circleKept(cid, me);
  if (f) f(true, r);
}
/* A circle redrawn while its pop plays gets the pop back. */
function reactLive(d, key) {
  const k = keptLive.get(key);
  if (k && !k.isConnected) d.append(k);
}
/* What someone sends everyone grows out of their avatar, and stays inside the band
   (owner, 28 December). Placed over the row, so a redrawn circle cannot cut it. */
function circleName(id) { return ((circlePeople() || []).find(p => p.id === id) || {}).name || peerName; }
function bandGrow(cid, me, face, color, pop, name) {
  const box = document.querySelector('#viewLive .people-box');
  let d = box && (me ? box.querySelector('.pp.me') : box.querySelector('.pp[data-id="' + cid + '"]'));
  if (d && !d.offsetParent) d = box.querySelector('.pp-more');
  const at = d && (d.querySelector('.pp-face, .pm-face') || d), w = box && box.getBoundingClientRect(), r = at && at.getBoundingClientRect();
  if (!r || !w.width || !r.width) return;
  let fx = box.querySelector('.band-fx');
  if (!fx) { fx = musEl('div', 'band-fx'); fx.setAttribute('aria-hidden', 'true'); box.append(fx); }
  const key = me ? 'me' : String(cid);
  [...fx.children].forEach(x => { if (x.dataset.who === key) x.remove(); });
  const e = musEl('div', 'bf');
  e.dataset.who = key;
  e.dataset.pop = pop || 'beat';
  e.style.setProperty('--kc', color || '#4fd6c0');
  e.style.left = (r.left + r.width / 2 - w.left) / w.width * 100 + '%';
  e.style.top = (r.top + r.height / 2 - w.top) / w.height * 100 + '%';
  e.append(musEl('i'));
  const put = n => { if (face[0] === '<') n.innerHTML = face; else n.textContent = face; return n; };   // our own drawing, or an emoji
  [-1, 1, -2, 2].forEach(n => { const s = put(musEl('s')); s.style.setProperty('--n', n); e.append(s); });
  const b = musEl('b');
  b.append(put(musEl('span')));
  e.append(b);
  if (name) e.append(musEl('small', '', name));
  fx.append(e);
  setTimeout(() => e.remove(), 2300);
}
/* One person: straight to them (never relayed). */
function reactTo(id, obj) {
  if (id === 'p' || id === 'them') return sendCtl(obj);
  const x = extras.find(e => 'x' + e.id === id);
  return x ? sendTo(x, obj) : false;
}
/* `r` is the place in REACTS (older phones know the first 15 and show a heart for the
   rest); `f`: a fun sound thrown at one person. */
function reactSend(to, r, f) {
  r = Math.max(0, Math.min(REACTS.length - 1, r | 0));
  const now = Date.now();
  if (now - reactAt < 220 || !gdMay('react')) return false;
  reactAt = now;
  const o = { t: to === '*' ? 'react' : 'reactto', r: r > 14 ? 0 : r, by: String(myName || '').slice(0, 24), p: gameId };
  if (r > 14) o.x = r;
  if (to === '*') {
    if (anyLinkOpen()) sendAll(o);
    if (tables && tables.heardRx) tables.heardRx(gameId, REACTS[r][0]);
    bandGrow('', true, REACTS[r][0], REACTS[r][2], REACTS[r][1]);
    eqMark('');
  } else {
    if (f) o.f = f.id;
    if (!reactTo(to, o)) { toast('Could not reach them just now'); return false; }
    avThrow('me', to, r, f);
  }
  buzz(12);
  return true;
}
/* Hold the group's name: one for everyone. */
function reactInit() {
  const tab = $('chanTab');
  if (!tab || tab.dataset.react) return;
  tab.dataset.react = '1';
  holdPick(tab, {
    label: 'React to everyone',
    title: 'TO EVERYONE',
    plain: true,
    items: () => reactItems(true),
    current: () => '',
    tap: () => {},
    pick: id => reactSend('*', Number(id))
  });
}
setTimeout(reactInit, 0);
function loopTourList() {
  const card = $('loopCard');
  if (!card) return [];
  return [
    ['.lp-beats', '\u{1F941} Beats', 'Start here: pick a beat and it plays for everyone. Your saved tunes and songs are here too.'],
    ['.lp-rec', '\u{25CF} Record', 'Tap it, wait for 4 3 2 1, then play something below. It joins the band.'],
    ['.lp-mic', '\u{1F3A4} Sing', 'The same with your voice. The music goes quiet so only you are recorded: follow the numbers.'],
    ['.lp-band', 'Your band', 'Up to 4 sounds. Tap one to rest it, tap again to wake it. Hold it to take it off, or team up two.'],
    ['.lp-play', '\u{25B6} Play or pause', 'Starts or stops the tune on every phone.'],
    ['.lp-more', '\u{1F39B}\u{FE0F} More', 'Slower or faster, short or long, and a tick-tock to keep time.']
  ].map(([sel, title, text]) => ({ el: card.querySelector(sel), title, text }))
    .concat([{ el: document.querySelector('.mus-tabs'), title: 'Play · Fun · Mine', text: 'Instruments, funny noises and your own sounds. Anything here can join the band.' }])
    .filter(s => s.el && !s.el.hidden && s.el.offsetParent !== null);
}
function loopTour() {
  holdPickClose();
  if (loopBeatsOpen) { loopBeatsOpen = false; loopPaint(); }
  prefSet(LOOP_TOUR_KEY, 'seen');
  startTour(loopTourList(), LOOP_TOUR_KEY, 'How to make a tune');
}
/* Offered when Music opens, but never over another notice (the "connected"
   one, a call card): it waits and tries again, up to three times. */
function loopTourOffer(retry) {
  const card = $('loopCard');
  retry = typeof retry === 'number' ? retry : 0;
  if (!card || !card.offsetParent || prefGet(LOOP_TOUR_KEY, '') || tourBox) return;
  if (songRun) return;   // never over a song; the next time Music opens
  if (timedNow || loopRec || holdPanel || (ui.pop && !ui.pop.hidden)) {
    if (retry < 3) setTimeout(() => loopTourOffer(retry + 1), 4000);
    return;
  }
  prefSet(LOOP_TOUR_KEY, 'offered');
  timedCard('Make a tune together?', 'A short tour shows how.',
    [{ label: '👀 Show me', value: 'yes', primary: true }, { label: 'Not now', value: 'no' }], 9000, 'no', true)
    .then(v => { if (v === 'yes') loopTour(); });
  tourAsk = timedNow;
}
/* Left Music: the offer goes with it, and comes again next time. */
var tourAsk = null;
function loopTourGone() {
  const a = tourAsk;
  tourAsk = null;
  if (a && timedNow === a) { prefSet(LOOP_TOUR_KEY, ''); a.done('later'); }
}
function minePaint() {
  if (typeof rxPaint === 'function' && rxOn()) rxPaint();
  const box = $('musMine');
  if (!box) return;
  const gifts = mineGifts();
  const gl = box.querySelector('.mine-gift');
  if (gl) {
    gl.hidden = !gifts.length;
    const mx = box.querySelector('.mine-mix');
    if (mx) mx.hidden = !!gifts.length;
    if (gifts.length) gl.querySelector('span:last-child').textContent = (gifts[0].by || 'A friend') + ' shared ' + gifts[0].nm + (gifts.length > 1 ? ' and ' + (gifts.length - 1) + ' more' : '') + ': tap to keep it';
  }
  box.querySelectorAll('.mine-pad').forEach((b, i) => {
    const p = musPads[i], c = MUS_PAD_COLORS[i];
    b.classList.toggle('has', !!p);
    b.style.color = c;
    b.style.borderColor = p ? c : c + '66';
    b.style.background = p ? c + '24' : 'transparent';
    b.querySelector('i').textContent = p ? MUS_PAD_ICONS[i] : '+';
    b.querySelector('b').textContent = p ? p.name : 'Pad ' + (i + 1);
    b.querySelector('small').textContent = p ? p.secs.toFixed(1) + ' s' : gifts.length ? '🎁 add' : 'add';
    b.setAttribute('aria-label', p ? 'Play ' + p.name + '. Hold to change it' : 'Pad ' + (i + 1) + ': add a sound');
  });
}
function mineSheetOpen(i) {
  const sh = $('padSheet');
  if (!sh) return;
  if (i < 0) { if (mineRec) mineRecStop(); sh.hidden = true; mineSlot = -1; return; }
  mineSlot = i;
  mineForKey = false;
  padVoiceOpen(i);
  sh.dataset.at = String(Date.now());
  sh.hidden = false;
  padShareOpen(false);
  $('padSay').textContent = '';
  mineSheetPaint();
}
function mineSheetPaint() {
  const sh = $('padSheet');
  if (!sh || sh.hidden || mineSlot < 0) return;
  const i = mineSlot, p = musPads[i], c = MUS_PAD_COLORS[i];
  const ic = $('padIcon');
  ic.textContent = MUS_PAD_ICONS[i];
  ic.style.color = c; ic.style.borderColor = c;
  $('padTitle').textContent = p ? p.name : 'Pad ' + (i + 1);
  $('padSub').textContent = p ? p.secs.toFixed(1) + ' s · tap the pad to play' : 'Empty: add a sound';
  $('padHas').hidden = !p;
  padVoicePaint();
  if (!p && padSharing) padShareOpen(false);
  const gifts = mineGifts(), gb = $('padGifts');
  gb.hidden = !gifts.length;
  const sig = gifts.map(g => g.h).join(',');
  if (gb.dataset.sig !== sig) {
    gb.dataset.sig = sig;
    const list = $('padGiftList');
    list.textContent = '';
    gifts.forEach(g => {
      const b = musEl('div', 'pad-gift'), mk = (txt, label, cls, go) => { const k = musEl('button', cls, txt); k.type = 'button'; k.setAttribute('aria-label', label); k.onclick = go; b.append(k); };
      mk('▶', 'Listen to ' + g.nm, 'pg-play', () => giftSound(g.h).then(ok => { if (ok) musPlaySnd(g.h); }));
      const t = musEl('span', 'pg-t');
      t.append(musEl('b', '', g.nm), musEl('small', '', (g.by ? g.by + ' · ' : '') + g.secs.toFixed(1) + ' s'));
      b.append(t);
      mk('Keep', 'Keep ' + g.nm + (g.by ? ' from ' + g.by : ''), 'pg-keep', () => mineKeepGift(g.h));
      mk('×', 'Throw ' + g.nm + ' away', 'pg-x', () => giftDrop(g.h));
      list.append(b);
    });
  }
  const rb = $('padRec');
  rb.classList.toggle('on', !!mineRec);
  $('padRecTxt').textContent = mineRec ? '● Recording… ' + mineRec.secs.toFixed(1) + ' of ' + MUS_MAX_S + ' s' : '🎙️ Hold to record';
  $('padLvl').style.width = mineRec ? Math.min(100, Math.round(mineRec.lvl * 140)) + '%' : '0';
}
async function mineRecDown(e) {
  if (e) e.preventDefault();
  if (mineSlot < 0) return;
  const btn = $('padRec');
  try { btn.setPointerCapture(e.pointerId); } catch (err) {}
  btn.dataset.hold = '1';
  if (loopRec && loopRec.voice) { $('padSay').textContent = 'The loop is recording your voice. Try after it.'; return; }
  const had = !!musMic;
  const ok = await musCapStart();
  if (!ok) { $('padSay').textContent = '🎙️ The microphone would not open.'; return; }
  if (btn.dataset.hold !== '1') { if (!had) musCapStop(); $('padSay').textContent = 'Mic ready. Hold Record while you make the sound.'; return; }
  const ctx = audio();
  const chunks = [];
  mineRec = { chunks, at: ctx.currentTime, sr: ctx.sampleRate, secs: 0, lvl: 0 };
  musHush(true);
  musMic.fn = d => chunks.push(new Float32Array(d));
  mineRec.tick = setInterval(() => {
    if (!mineRec || !musMic) return;
    mineRec.secs = ctx.currentTime - mineRec.at;
    mineRec.lvl = musMic.lvl;
    holdSay(btn, '\u{1F399}\uFE0F', 'Recording ' + mineRec.secs.toFixed(1) + ' s', 'sos');
    if (mineRec.secs >= MUS_MAX_S) { mineRecStop(); return; }
    mineSheetPaint();
  }, 100);
  buzz(10);
  mineSheetPaint();
}
function mineRecUp() {
  const btn = $('padRec');
  if (btn) btn.dataset.hold = '';
  if (mineRec) mineRecStop();
}
function mineRecStop() {
  const r = mineRec;
  if (!r) return;
  mineRec = null;
  holdSayOff();
  clearInterval(r.tick);
  musCapStop();
  musHush(false);
  let n = 0;
  r.chunks.forEach(c => { n += c.length; });
  mineSheetPaint();
  if (mineSlot < 0 || n < r.sr * 0.08) { $('padSay').textContent = 'Too short. Hold Record while you make the sound.'; return; }
  const ctx = audio(), buf = ctx.createBuffer(1, n, r.sr), ch = buf.getChannelData(0);
  let o = 0;
  r.chunks.forEach(c => { ch.set(c, o); o += c.length; });
  const tr = mineTrim(buf);
  if (!tr) { $('padSay').textContent = 'Nothing heard. Try again closer to the mic.'; return; }
  padVoiceSet(mineSlot, tr, 'Take ' + (++mineTakes), padVoice).then(ok => {
    if (!ok) return;
    if (mineForKey) { funKeySet('m:' + ok); $('padSay').textContent = 'Saved. It is in React too.'; }
    else $('padSay').textContent = 'Saved. Tap a face to change the voice.';
  });
}
async function minePickFile(e) {
  const inp = e && e.target, f = inp && inp.files && inp.files[0], i = mineSlot;
  if (inp) inp.value = '';
  if (!f || i < 0) return;
  if (f.size > 25e6) { $('padSay').textContent = 'That file is too big. Pick one under 25 MB.'; return; }
  const ctx = audio();
  if (!ctx) return;
  $('padSay').textContent = 'Opening ' + (f.name || 'the file') + '…';
  let buf;
  try {
    const ab = await f.arrayBuffer();
    buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  } catch (err) { $('padSay').textContent = 'This file will not play here. Try MP3, M4A or WAV.'; return; }
  const tr = mineTrim(buf);
  if (!tr) { $('padSay').textContent = 'That file is silent.'; return; }
  const name = (f.name || 'Sound').replace(/\.[^.]+$/, '').slice(0, 14) || 'Sound';
  mineSet(i, tr, name);
  $('padSay').textContent = tr.cut ? 'Kept the first ' + MUS_MAX_S + ' s of ' + name + '.' : 'Added ' + name + '.';
}
function mineRemove() {
  const i = mineSlot, p = musPads[i];
  if (!p) return;
  musPads[i] = null;
  musDbPut(i, null);
  musGc();
  if (!musPads.some(q => q && q.h === p.h)) {
    const e = musSnd.get(p.h);
    if (e) e.own = false;
    if (loopS.layers.some(l => l.ev && l.ev.some(x => x.s.k === 'm' && x.s.h === p.h))) {
      loopS.layers = loopS.layers.map(l => l.vh ? l : Object.assign({}, l, { ev: l.ev.filter(x => !(x.s.k === 'm' && x.s.h === p.h)) })).filter(l => l.vh || l.ev.length);
      if (!loopS.layers.length) loopS.run = false;
      loopSend();
      loopTimerSet();
      loopPaint();
    }
  }
  minePaint();
  mineSheetOpen(-1);
}
/* Back closes the pad card, then the beats list. */
function musBack() {
  const sh = $('padSheet');
  if (sh && !sh.hidden) { mineSheetOpen(-1); return true; }
  if (loopBeatsOpen) { loopBeatsOpen = false; loopPaint(); return true; }
  return false;
}
function musInit() {
  const pane = document.querySelector('.st-pane[data-pane="music"]'), insts = $('musicInsts');
  if (!pane || !insts || $('loopCard')) return;
  pane.dataset.mtab = musTab;
  const top = musEl('div', 'mus-top mus-keep');
  const tabs = musEl('div', 'mus-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Music');
  [['play', '🎹', 'Play'], ['fun', '🎉', 'Fun'], ['mine', '🎛️', 'Mine']].forEach(([t, ic, lb]) => {
    const b = musEl('button');
    b.type = 'button';
    b.dataset.t = t;
    b.setAttribute('role', 'tab');
    const s = musEl('span', '', ic);
    s.setAttribute('aria-hidden', 'true');
    b.append(s, document.createTextNode(lb));
    b.onclick = () => { buzz(6); musTabSet(t); };
    tabs.append(b);
  });
  const card = musEl('div', 'lp-card');
  card.id = 'loopCard';
  card.innerHTML =
    '<div class="lp-say"><b aria-live="polite"></b><button type="button" class="lp-help" aria-label="How to make a tune: a short tour">?</button></div>' +
    '<div class="lp-band" role="group" aria-label="The band"></div>' +
    '<div class="lp-beads" aria-hidden="true"></div>' +
    '<div class="lp-btns"><button type="button" class="lp-b lp-beats"><i>\u{1F941}</i><b>Beats</b></button>' +
    '<button type="button" class="lp-b lp-rec"><i></i><b></b></button>' +
    '<button type="button" class="lp-b lp-mic"><i></i><b></b></button>' +
    '<button type="button" class="lp-b lp-play" hidden><i></i><b></b></button>' +
    '<button type="button" class="lp-b lp-more" aria-label="Speed, length and more"><i>\u{1F39B}\u{FE0F}</i><b>More</b></button></div>' +
    '<div class="lp-beatlist" hidden></div>';
  card.querySelector('.lp-rec').onclick = loopRecTap;
  card.querySelector('.lp-mic').onclick = loopMicTap;
  card.querySelector('.lp-play').onclick = loopPlayTap;
  card.querySelector('.lp-help').onclick = () => { buzz(6); loopTour(); };
  card.querySelector('.lp-beats').onclick = () => { buzz(6); holdPickClose(); loopBeatsOpen = !loopBeatsOpen; loopPaint(); };
  const mr = card.querySelector('.lp-more');
  mr.onclick = () => { buzz(6); loopMoreOpen(); };
  top.append(tabs, card);
  pane.insertBefore(top, insts);
  const cnt = musEl('div', 'lp-count');
  cnt.id = 'loopCount';
  cnt.hidden = true;
  cnt.setAttribute('aria-hidden', 'true');
  pane.append(cnt);
  /* Fun: a tap plays it for everyone. */
  const fun = musEl('div', 'mus-fun mus-keep');
  fun.id = 'musFun';
  FUN_SOUNDS.filter(f => !f.off).forEach(f => {
    const b = musEl('button', 'fun-t');
    b.type = 'button';
    b.style.color = f.c;
    b.style.borderColor = f.c + '88';
    b.style.background = f.c + '1a';
    b.setAttribute('aria-label', f.name);
    const i = musEl('i', '', f.face); i.setAttribute('aria-hidden', 'true');
    b.append(i, musEl('b', '', f.name));
    b.addEventListener('pointerdown', e => { e.preventDefault(); funHit(f.id, b); });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); funHit(f.id, b); } });
    fun.append(b);
  });
  /* Mine: 8 pads. Empty: a tap adds a sound; full: a tap plays, holding
     opens its card. */
  const mine = musEl('div', 'mus-mine mus-keep');
  mine.id = 'musMine';
  const grid = musEl('div', 'mine-grid');
  for (let i = 0; i < MUS_PADS; i++) {
    const b = musEl('button', 'mine-pad');
    b.type = 'button';
    const ic = musEl('i'); ic.setAttribute('aria-hidden', 'true');
    b.append(ic, musEl('b'), musEl('small'));
    let holdT = 0;
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!musPads[i]) { mineSheetOpen(i); return; }
      mineHit(i, b);
      clearTimeout(holdT);
      holdT = setTimeout(() => { buzz(12); mineSheetOpen(i); }, 550);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => clearTimeout(holdT)));
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (musPads[i]) mineHit(i, b); else mineSheetOpen(i); } });
    b.addEventListener('contextmenu', e => e.preventDefault());
    grid.append(b);
  }
  const tips = musEl('ul', 'icon-list mine-tips');
  tips.innerHTML = '<li><span class="ic" aria-hidden="true">🎙️</span><span>Tap a pad, hold Record, make any sound</span></li>' +
    '<li><span class="ic" aria-hidden="true">📁</span><span>Or pick a file: MP3, M4A, WAV, OGG</span></li>' +
    '<li class="mine-mix"><span class="ic" aria-hidden="true">🎛️</span><span>Mixer? Plug it in by USB-C</span></li>' +
    '<li class="mine-gift" hidden><span class="ic" aria-hidden="true">🎁</span><span></span></li>';
  mine.append(grid, tips);
  const lane = $('songLane');
  pane.insertBefore(fun, lane || null);
  pane.insertBefore(mine, lane || null);
  if (lane) lane.classList.add('mus-keep');
  /* The pad's card. */
  const sh = musEl('div', 'sheet pad-sheet');
  sh.id = 'padSheet';
  sh.hidden = true;
  sh.innerHTML =
    '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="Sound pad">' +
    '<div class="pad-head"><span class="pad-icon" id="padIcon" aria-hidden="true"></span>' +
    '<div class="pad-t"><b id="padTitle"></b><small id="padSub"></small></div>' +
    '<button class="icon-btn" id="padClose" aria-label="Close">&times;</button></div>' +
    '<button type="button" class="pad-big rec" id="padRec"><span id="padRecTxt">🎙️ Hold to record</span><i class="pad-lvl" id="padLvl"></i></button>' +
    '<div class="pad-voices" id="padVoices" role="group" aria-label="Voice for this pad"></div>' +
    '<label class="pad-big"><span aria-hidden="true">📁</span>Pick a file<input type="file" id="padFile" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" aria-label="Pick a sound file"></label>' +
    '<div class="pad-row" id="padHas" hidden><button type="button" id="padPlay">▶ Play</button><button type="button" id="padShareBtn" aria-expanded="false">📤 Share</button><button type="button" class="del" id="padDel">🗑 Remove</button></div>' +
    '<div class="pad-share" id="padShare" hidden></div>' +
    '<div class="pad-gifts" id="padGifts" hidden><b>🎁 From your friends</b><div class="pad-gl" id="padGiftList"></div></div>' +
    '<p class="pad-say" id="padSay" aria-live="polite"></p>' +
    '<ul class="icon-list pad-tips"><li><span class="ic" aria-hidden="true">⏱️</span><span>Up to ' + MUS_MAX_S + ' s · silence at the ends is cut</span></li>' +
    '<li><span class="ic" aria-hidden="true">🎛️</span><span>Mixer: plug it in by USB-C, then hold Record</span></li>' +
    '<li><span class="ic" aria-hidden="true">📤</span><span>Share it any time; it can wait for your next call</span></li></ul></div>';
  document.body.append(sh);
  sh.addEventListener('click', e => { if (e.target === sh && Date.now() - Number(sh.dataset.at || 0) > 450) mineSheetOpen(-1); });
  $('padClose').onclick = () => mineSheetOpen(-1);
  const pr = $('padRec');
  pr.addEventListener('pointerdown', mineRecDown);
  pr.addEventListener('pointerup', mineRecUp);
  pr.addEventListener('pointercancel', mineRecUp);
  pr.addEventListener('contextmenu', e => e.preventDefault());
  $('padFile').addEventListener('change', minePickFile);
  $('padPlay').onclick = () => { if (mineSlot >= 0) mineHit(mineSlot); };
  $('padDel').onclick = mineRemove;
  $('padShareBtn').onclick = () => padShareOpen(!padSharing);
  mine.querySelector('.mine-gift').onclick = () => mineSheetOpen(Math.max(0, musPads.findIndex(p => !p)));
  for (let i = 0; i < MUS_PADS; i++) musPads[i] = musPads[i] || null;
  musTabSet(musTab);
  loopPaint();
  minePaint();
  musDbLoad();
  musGiftLoad();
  loopSavedLoad();
}
setTimeout(musInit, 0);
/* The loop and the sounds from the others end with the call. */
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) musCallEnd(); });

