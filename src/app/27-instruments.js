/* ----- Ping as an instrument -----
   Ping can play an instrument instead: each tap plays a note on this phone
   and on every linked phone at once, so a group can keep a rhythm or play a
   tune. Higher on the button is a higher note (a pentatonic scale, so any
   order sounds right); for the drums, top to bottom is hi-hat, snare, kick.
   No urgent ping or alarm in this mode: tapping fast is the point. Not kept
   between calls; ↺ on the voice button goes back to the normal ping. */
const PING_KINDS = [
  { id: 'ping', face: '\u{1F514}', name: 'ping' },
  { id: 'piano', face: '\u{1F3B9}', name: 'piano', base: 261.63 },
  { id: 'guitar', face: '\u{1F3B8}', name: 'guitar', base: 164.81 },
  { id: 'marimba', face: '\u{1F3B6}', name: 'marimba', base: 523.25 },
  { id: 'trumpet', face: '\u{1F3BA}', name: 'trumpet', base: 392 },
  { id: 'drums', face: '\u{1F941}', name: 'drums' },
  { id: 'clap', face: '\u{1F44F}', name: 'clap' },
  { id: 'cowbell', face: '\u{1F42E}', name: 'cowbell' }
];
const PENTA = [0, 2, 4, 7, 9, 12];
var pingKind = 'ping';
function pingKindInfo(id) { return PING_KINDS.find(k => k.id === id) || PING_KINDS[0]; }
function setPingKind(id) {
  pingKind = pingKindInfo(id).id;
  updatePingBtn();
  if (typeof sendProfile === 'function') { sendProfile(); renderGroup(); }
}
function updatePingBtn() {
  const k = pingKindInfo(pingKind);
  if ($('pingIc')) $('pingIc').textContent = k.face;
  if ($('pingName')) $('pingName').textContent = k.id === 'ping' ? 'PING' : k.name.toUpperCase();
  if ($('pingSub')) $('pingSub').textContent = k.id === 'ping' ? 'hold = !' : '\u2191 higher';
  /* The instrument button shows what Ping plays (0.94 / 0.41): tap for the
     list, hold and slide to pick. */
  const kb = $('btnPingKinds');
  if (kb) {
    kb.innerHTML = '<i>' + (k.id === 'ping' ? '\u{1F3B5}' : k.face) + '</i><b aria-hidden="true">\u25BE</b>';
    kb.setAttribute('aria-label', 'Instrument: ' + (k.id === 'ping' ? 'none (Ping)' : k.name) + '. Tap for the list, hold and slide to pick');
    kb.classList.toggle('on', k.id !== 'ping');
  }
  /* Ping takes the look of what it plays: keys, strings, bars, pads, with
     a zone per note (top = highest), so where to tap is plain to see. */
  ui.ping.dataset.kind = k.id;
  let pz = ui.ping.querySelector('.pz');
  if (!pz) { pz = document.createElement('span'); pz.className = 'pz'; pz.setAttribute('aria-hidden', 'true'); ui.ping.prepend(pz); }
  const zones = k.id === 'ping' ? 0 : k.id === 'drums' ? 3 : 6;
  if (pz.childElementCount !== zones) { pz.innerHTML = ''; for (let i = 0; i < zones; i++) pz.append(document.createElement('i')); }
  ui.ping.classList.toggle('inst', k.id !== 'ping');
  ui.ping.setAttribute('aria-label', k.id === 'ping' ? 'Ping: tap to get attention, hold for urgent' : k.name + ': tap to play a note on every phone, higher on the button for a higher note');
  paintNormal();
}
function paintNormal() {
  const b = $('btnNormal');
  if (b) b.hidden = voice === 'off' && pingKind === 'ping';
}
if ($('btnNormal')) $('btnNormal').onclick = () => {
  setVoice('off');
  setPingKind('ping');
};
function instNoise(ctx, dur) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = b;
  return src;
}
function instEnv(g, t, attack, peak, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
/* ----- Plucked strings and body beats, worked out sample by sample (owner,
   26 December: "guitar more realistic ... improve claps") -----
   A guitar string is a burst of noise going round a loop as long as the note,
   losing its highs first (Karplus-Strong): that is why it starts bright and
   ends round, which no filtered saw-tooth does. Added: where the pick hits
   (a comb), how long each string rings (low ones longer), a wooden box that
   sings at three pitches (acoustic, ukulele), or a pickup into a driven amp
   (rock). The claps are real pairs of hands worked out the same way
   (clapOne), in a room, and never the same twice. No
   recordings are used. Made once per sound and kept (dspKeep, oldest out). */
const DSP_SR = 32000, DSP_MAX = 72, dspBufs = new Map();
function dspKeep(ctx, key, make) {
  let b = dspBufs.get(key);
  if (b) { dspBufs.delete(key); dspBufs.set(key, b); return b; }
  const d = make();
  b = ctx.createBuffer(1, d.length, DSP_SR);
  b.getChannelData(0).set(d);
  dspBufs.set(key, b);
  if (dspBufs.size > DSP_MAX) dspBufs.delete(dspBufs.keys().next().value);
  return b;
}
/* Adds x, band-passed at f, to out. */
function dspBand(x, out, f, q, g, from = 0, len = x.length) {
  const w = 2 * Math.PI * f / DSP_SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < len && from + i < out.length; i++) {
    const v = x[i] || 0, y = b0 * (v - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    out[from + i] += y * g;
  }
}
function dspLevel(d, pk) {
  let m = 0;
  for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; }
  if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= pk / m;
  const fd = Math.min(d.length, 480);
  for (let i = 0; i < fd; i++) d[d.length - 1 - i] *= i / fd;
  return d;
}
const GT_TONES = {
  wood: { name: 'Acoustic', face: '\u{1FAB5}', ring: 4.2, dull: 0.36, pick: 0.14, soft: 0.35, body: [[104, 6, 0.5], [208, 7, 0.42], [395, 6, 0.24]] },
  rock: { name: 'Rock', face: '\u{1F918}', ring: 7, dull: 0.22, pick: 0.09, soft: 0.2, body: [] },
  uke: { name: 'Ukulele', face: '\u{1F334}', ring: 1.5, dull: 0.5, pick: 0.24, soft: 0.62, body: [[270, 5, 0.5], [520, 6, 0.3]] }
};
function gtString(f, tone, mute) {
  const T = GT_TONES[tone], ring = (mute ? 0.22 : T.ring) * Math.min(1.25, Math.pow(196 / f, 0.35)), secs = mute ? 0.5 : Math.min(3.4, ring * 0.9);
  const n = Math.round(secs * DSP_SR), out = new Float32Array(n), dull = mute ? 0.5 : T.dull;
  /* The loop's length is the note; the averaging below is `dull` samples of
     it, and the part under one sample goes to an all-pass, or high notes
     would be out of tune. */
  const D = DSP_SR / f - dull, N = Math.floor(D - 0.2), fr = D - N, c = (1 - fr) / (1 + fr), g = Math.pow(10, -3 / (f * ring));
  const ex = new Float32Array(N);
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp += (1 - T.soft) * (Math.random() * 2 - 1 - lp); ex[i] = lp; mean += lp / N; }
  const pk = Math.max(1, Math.round(N * T.pick)), line = new Float32Array(N);
  for (let i = 0; i < N; i++) line[i] = ex[i] - mean - 0.85 * (ex[(i - pk + N) % N] - mean);
  let p = 0, prev = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) {
    const v = line[p];
    out[i] = v;
    const av = ((1 - dull) * v + dull * prev) * g;
    prev = v;
    const y = c * (av - ay) + ax;
    ax = av; ay = y;
    line[p] = y;
    if (++p === N) p = 0;
  }
  if (T.body.length) { const dry = out.slice(); T.body.forEach(b => dspBand(dry, out, b[0], b[1], b[2] * 2.2)); }
  return dspLevel(out, 0.9);
}
/* The rock amp: all strings go into one driven stage together, as they do in
   a real one (that is where a power chord's growl comes from). */
var gtAmps = null;
function gtAmp(ctx, fromLoop) {
  if (!gtAmps || gtAmps.ctx !== ctx) gtAmps = { ctx };
  const k = fromLoop ? 'loop' : 'live';
  if (!gtAmps[k]) {
    const inp = ctx.createGain(), hp = ctx.createBiquadFilter(), ws = musShaper(ctx, 7), cab = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), out = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 95;
    mid.type = 'peaking'; mid.frequency.value = 750; mid.gain.value = 4; mid.Q.value = 0.8;
    cab.type = 'lowpass'; cab.frequency.value = 3600; cab.Q.value = 0.9;
    inp.gain.value = 0.9; out.gain.value = 0.26;
    inp.connect(hp); hp.connect(ws); ws.connect(mid); mid.connect(cab); cab.connect(out); out.connect(musOut(ctx, fromLoop));
    gtAmps[k] = inp;
  }
  return gtAmps[k];
}
/* One string: plucking it again stops what it was sounding, as only one note
   fits on a string. `by` keeps the players apart (this phone, each friend,
   each part of the loop). */
const gtRing = new Map();
function gtChoke(key, t) {
  const v = gtRing.get(key);
  if (!v) return;
  gtRing.delete(key);
  try { v.g.gain.setTargetAtTime(0, t, 0.012); v.src.stop(t + 0.09); } catch (e) {}
}
function gtPluck(ctx, f, n, t, vel, opt) {
  const tone = GT_TONES[opt.tone] ? opt.tone : 'wood', mute = !!opt.mute, fromLoop = !!opt.at;
  if (tone === 'uke') while (f < 250) f *= 2;
  /* Three of each, so the same note twice is not a copy. */
  const take = Math.floor(Math.random() * 3), buf = dspKeep(ctx, 'g' + tone + (mute ? 'm' : '') + take + '|' + Math.round(f * 10), () => gtString(f, tone, mute));
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), key = (opt.by || 'me') + '|' + n;
  src.buffer = buf;
  /* Soft is round, hard is bright. */
  lp.type = 'lowpass'; lp.Q.value = 0.3; lp.frequency.value = 1300 + 5200 * Math.min(1.4, vel) * Math.min(1, vel);
  g.gain.value = (tone === 'rock' ? 0.42 : 0.4) * vel * (0.94 + Math.random() * 0.12);
  src.connect(lp); lp.connect(g); g.connect(tone === 'rock' ? gtAmp(ctx, fromLoop) : musOut(ctx, fromLoop));
  gtChoke(key, t);
  src.start(t);
  const v = { src, g };
  gtRing.set(key, v);
  src.onended = () => { if (gtRing.get(key) === v) gtRing.delete(key); try { g.disconnect(); } catch (e) {} };
  return {
    /* A plucked string rings on when the finger leaves it. */
    release() { if (mute) gtChoke(key, ctx.currentTime); },
    bend(s) { try { src.playbackRate.setTargetAtTime(Math.pow(2, Math.max(-3, Math.min(3, s)) / 12), ctx.currentTime, 0.015); } catch (e) {} }
  };
}
/* Building blocks for a sound worked out in `out`: a burst of noise through
   bands, a falling thud, a small room. */
function dspTools(out) {
  const R = DSP_SR, rnd = (a, b) => a + Math.random() * (b - a);
  const burst = (at, ms, rise) => { const m = Math.round((ms * 6 + 2) * R / 1000), x = new Float32Array(m), a = Math.max(1, (rise || 0.4) * R / 1000); for (let i = 0; i < m; i++) x[i] = (Math.random() * 2 - 1) * Math.min(1, i / a) * Math.exp(-i / (ms * R / 1000)); return [x, Math.round(at * R)]; };
  const hit = (at, ms, bands, rise) => { const [x, o] = burst(at, ms, rise); bands.forEach(b => dspBand(x, out, b[0], b[1], b[2], o, x.length)); };
  const drop = (at, f0, f1, ms, g) => { let ph = 0; const m = Math.round(ms * 6 * R / 1000), o = Math.round(at * R); for (let i = 0; i < m && o + i < out.length; i++) { const k = i / (ms * R / 1000); ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-k * 2.2)) / R; out[o + i] += Math.sin(ph) * Math.min(1, i / 48) * Math.exp(-k) * g; } };
  const room = (g, ms, bright) => {
    const dry = out.slice(), wet = new Float32Array(out.length), K = 90;
    for (let k = 0; k < K; k++) { const d = Math.round(rnd(0.007, ms * 3.2 / 1000) * R), a = g * Math.exp(-d / (ms * R / 1000)) * (Math.random() < 0.5 ? -1 : 1); for (let i = d; i < out.length; i++) wet[i] += dry[i - d] * a; }
    let lp = 0;
    for (let i = 0; i < out.length; i++) { lp += bright * (wet[i] - lp); out[i] += lp; }
  };
  return { rnd, hit, drop, room };
}
/* One pair of hands (owner, 27 December: "like actual hands claps"). Skin meets
   in a few places within some thousandths of a second, not all at once: that
   is the crackle at the front. Then the pocket of air between the palms sings
   for a moment, low when the hands are cupped, high when they are flat, with
   the slap of the skin above it. Every pair of hands has its own cup, size
   and looseness, and no two claps by one person land quite the same. */
function clapPerson(rnd) { return { f: 620 * Math.pow(2.3, Math.random()), flat: rnd(0.55, 1.25), loose: rnd(0.7, 1.4) }; }
function clapOne(T, at, g, h) {
  const { rnd, hit } = T, f = h.f * rnd(0.95, 1.05), b = h.flat * rnd(0.85, 1.15), sp = h.loose * rnd(0.8, 1.2);
  let t = at, a = 1;
  for (let i = 0; i < 4; i++) {
    hit(t, rnd(0.35, 0.8), [[2300 * rnd(0.85, 1.2), 0.6, 0.95 * g * a * b], [6200, 0.6, 0.6 * g * a * b]], 0.06);
    t += rnd(0.0006, 0.0021) * sp;
    a *= rnd(0.45, 0.95);
  }
  hit(at + 0.0004, rnd(4.2, 6.2), [[f, 2.1, 3.1 * g], [f * rnd(1.75, 2.05), 2.4, 1.7 * g * b], [f * rnd(2.8, 3.3), 2, 1.1 * g * b]], 0.25);
  hit(at + 0.0006, 9, [[rnd(210, 290), 1.1, 0.7 * g]], 0.8);
  /* The fingers, a touch later and softer. */
  hit(at + rnd(0.004, 0.009) * sp, rnd(2, 3.5), [[f * 1.35, 1.3, 0.9 * g], [3400, 0.8, 0.55 * g * b]], 0.2);
}
/* The room those hands are in: a few walls first, then a smooth tail that
   loses its highs, as furniture and curtains do (eight delays feeding each
   other). `rt`: seconds to die away. */
function clapRoom(out, wet, rt, size) {
  const n = out.length, x = new Float32Array(n), D = [331, 419, 503, 607, 701, 823, 941, 1087].map(d => Math.round(d * size)), L = D.map(d => new Float32Array(d)), P = D.map(() => 0), lp = D.map(() => 0);
  const G = D.map(d => Math.pow(10, -3 * d / (rt * DSP_SR)));
  for (let k = 0; k < 7; k++) { const d = Math.round((0.0035 + 0.026 * Math.random()) * size * DSP_SR), a = 0.42 * Math.exp(-d / (0.02 * DSP_SR)) * (k % 2 ? -1 : 1); for (let i = d; i < n; i++) x[i] += out[i - d] * a; }
  for (let i = 0; i < n; i++) {
    let sum = 0, y = 0;
    const v = D.map((d, k) => { const q = L[k][P[k]]; sum += q; return q; });
    const inp = out[i] * 0.35 + x[i] * 0.65;
    for (let k = 0; k < 8; k++) {
      y += k & 1 ? -v[k] : v[k];
      lp[k] += 0.62 * ((v[k] - sum / 4) * G[k] - lp[k]);
      L[k][P[k]] = lp[k] + (k & 2 ? -inp : inp);
      if (++P[k] === D[k]) P[k] = 0;
    }
    out[i] += wet * (x[i] + 0.5 * y);
  }
}
/* A crowd: each person claps at their own steady pace, some start late and
   stop early, and the whole swells and thins out. */
function clapCrowd(secs, people) {
  const out = new Float32Array(Math.round((secs + 0.5) * DSP_SR)), T = dspTools(out), rnd = T.rnd;
  for (let p = 0; p < people; p++) {
    const h = clapPerson(rnd), step = rnd(0.2, 0.31), far = rnd(0.25, 1) * rnd(0.6, 1), end = secs * rnd(0.62, 1);
    for (let t = rnd(0, 0.32); t < end; t += step * rnd(0.95, 1.05)) clapOne(T, t, far * rnd(0.75, 1.1) * Math.min(1, 0.45 + t * 1.6) * Math.min(1, (secs - t) / 0.7), h);
  }
  clapRoom(out, 0.55, 0.7, 1.7);
  return dspLevel(out, 0.92);
}
/* The six body beats, low to high: stomp, chest thump, knee pat, a crowd,
   a clap, a snap. */
/* `crowd`: 0 alone, 1-3 more and more people doing it with you, 4 (on the
   crowd) a full house cheering. */
function bodyBeat(n, crowd) {
  const L = crowd || 0, cheer = n === 3 && L === 4, secs = cheer ? 2.3 : [0.62, 0.42, 0.34, 1.0, 0.5, 0.36][n] + L * 0.07, out = new Float32Array(Math.round(secs * DSP_SR));
  const T = dspTools(out), { rnd, hit, drop, room } = T;
  const one = [
    (at, g) => { drop(at, rnd(105, 118), 44, 85, g); hit(at, 9, [[rnd(210, 250), 1.4, 2.4 * g], [rnd(560, 680), 2, 1.1 * g]]); hit(at + 0.004, 2, [[1800, 1, 0.5 * g]]); hit(at + 0.02, 26, [[330, 3, 0.7 * g]]); },
    (at, g) => { drop(at, rnd(150, 170), 74, 42, g); hit(at, 6, [[rnd(320, 380), 1.2, 2.2 * g], [900, 1.3, 0.7 * g]]); },
    (at, g) => { const f = rnd(640, 760); hit(at, 7, [[f, 1.3, 2.6 * g], [f * 2.1, 1.4, 1.1 * g], [f * 0.42, 1.4, 1.4 * g]]); drop(at, 230, 140, 14, 0.4 * g); hit(at + 0.005, 14, [[3200, 0.7, 0.3 * g]]); },
    (at, g) => clapOne(T, at, g, clapPerson(rnd)),
    (at, g) => clapOne(T, at, g, { f: rnd(860, 1180), flat: rnd(0.85, 1.15), loose: rnd(0.7, 1.2) }),
    (at, g) => { const f = rnd(1750, 2100); hit(at, 0.7, [[f * 2, 0.8, 1.3 * g]], 0.1); hit(at + 0.0007, 3.6, [[f, 5, 5 * g], [f * 1.7, 5, 1.8 * g]]); hit(at + 0.004, 5, [[620, 2.2, 0.9 * g]]); }
  ][n];
  if (cheer) {
    for (let p = 0; p < 16; p++) { const h = clapPerson(rnd), st = rnd(0.2, 0.31), a = rnd(0.2, 0.6); for (let t = Math.abs(rnd(-0.03, 0.09)); t < 1.75; t += st * rnd(0.95, 1.05)) clapOne(T, t, a * Math.min(1, (1.9 - t) / 0.6), h); }
  } else if (n === 3) {
    for (let i = 0; i < 16 + L * 5; i++) one(Math.abs(rnd(-0.03, 0.075) + rnd(-0.03, 0.075)), rnd(0.25, 0.6));
    for (let i = 0; i < 5 + L * 3; i++) one(rnd(0.14, 0.34 + L * 0.06), rnd(0.08, 0.2));
  } else {
    one(0, 1);
    /* The others land close to you, never exactly with you. */
    for (let i = 0; i < [0, 3, 7, 12][Math.min(3, L)]; i++) one(Math.abs(rnd(-0.014, 0.03) + rnd(-0.008, 0.014)), rnd(0.35, 0.8));
  }
  if (cheer) {
    /* Voices: a "whoo!" each, rising, through the shape of an open mouth. */
    const x = new Float32Array(out.length);
    for (let v = 0; v < 9; v++) {
      const f0 = rnd(190, 430), up = rnd(1.25, 1.7), at = rnd(0, 0.35), len = rnd(0.7, 1.4), o = Math.round(at * DSP_SR), m = Math.round(len * DSP_SR);
      let ph = Math.random();
      for (let i = 0; i < m && o + i < x.length; i++) { const k = i / m; ph += f0 * (1 + (up - 1) * Math.sin(Math.min(1, k * 1.4) * Math.PI / 2)) * (1 + 0.012 * Math.sin(i * 0.0011 + v)) / DSP_SR; ph -= Math.floor(ph); x[o + i] += (ph * 2 - 1 + (Math.random() - 0.5) * 0.5) * Math.sin(Math.PI * Math.sqrt(k)) * 0.3; }
    }
    [[620, 4, 1.6], [1050, 5, 1.1], [2500, 5, 0.35]].forEach(b => dspBand(x, out, b[0], b[1], b[2]));
  }
  const R0 = [[0.05, 55, 0.25], [0.035, 30, 0.2], [0.05, 28, 0.4], [0.09, 120, 0.55], [0.085, 62, 0.6], [0.09, 48, 0.75]][n];
  if (n === 3) clapRoom(out, 0.5, 0.55, 1.5);
  else if (n === 4) clapRoom(out, 0.42 + L * 0.04, 0.3 + L * 0.06, 1 + L * 0.15);
  else room(R0[0], R0[1] + L * 8, R0[2]);
  return dspLevel(out, 0.92);
}
function bodyBeatPlay(ctx, n, t, out, crowd) {
  const L = Math.max(0, Math.min(n === 3 ? 4 : 3, crowd | 0));
  const buf = dspKeep(ctx, 'b' + n + L + '|' + Math.floor(Math.random() * (L === 4 ? 1 : L ? 2 : n === 4 ? 7 : 4)), () => bodyBeat(n, L)), src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = 0.96 + Math.random() * 0.08;
  g.gain.value = [1.25, 1.1, 0.85, 0.85, 0.95, 0.75][n] * (1 + Math.min(3, L) * 0.14);
  src.connect(g); g.connect(out);
  src.start(t);
}
/* The kit's finer sounds: 6 rim click, 7 open hi-hat, 8 tom, 9 floor tom,
   10 crash, 11 ride. Metal is a few dozen notes that do not agree with each
   other, the high ones dying first. */
function drumPiece(p) {
  const R = DSP_SR, secs = { 6: 0.16, 7: 0.75, 8: 0.5, 9: 0.8, 10: 2.2, 11: 1.6 }[p], out = new Float32Array(Math.round(secs * R)), T = dspTools(out), rnd = T.rnd;
  const metal = (count, lo, hi, ms, g) => {
    for (let k = 0; k < count; k++) {
      const f = lo * Math.pow(hi / lo, Math.random()), w = 2 * Math.PI * f / R, c = 2 * Math.cos(w), d = Math.exp(-1 / (ms * Math.pow(lo / f, 0.45) * rnd(0.6, 1.3) * R / 1000)), a = g * rnd(0.4, 1) / Math.sqrt(count);
      let y1 = Math.sin(rnd(0, 6)) * a, y2 = Math.sin(rnd(0, 6)) * a;
      for (let i = 0; i < out.length; i++) { const y = c * d * y1 - d * d * y2; y2 = y1; y1 = y; out[i] += y; }
    }
  };
  if (p === 6) { T.hit(0, 1.6, [[1750, 4, 4], [2700, 5, 2]], 0.1); T.hit(0, 5, [[820, 3, 1.4]]); }
  else if (p === 7) { metal(26, 3500, 12500, 330, 1); T.hit(0, 95, [[9000, 0.7, 1.5]], 0.2); }
  else if (p === 8) { T.drop(0, rnd(225, 240), 138, 62, 1); T.hit(0, 4, [[1500, 1, 0.8], [420, 1.3, 1]]); T.room(0.03, 40, 0.3); }
  else if (p === 9) { T.drop(0, rnd(140, 150), 78, 105, 1); T.hit(0, 5, [[900, 1, 0.8], [240, 1.3, 1.1]]); T.room(0.03, 55, 0.25); }
  else if (p === 10) { metal(34, 420, 12000, 680, 1); T.hit(0, 230, [[6500, 0.5, 1.9], [2600, 0.8, 0.8]], 1.5); }
  else { metal(14, 520, 7000, 480, 0.5); T.hit(0, 2, [[4200, 2.5, 5], [2900, 4, 3]], 0.1); T.hit(0, 60, [[8000, 0.8, 0.35]]); }
  return dspLevel(out, 0.9);
}
/* An open hi-hat stops when its two halves meet again. */
const hatOpen = new Map();
function hatShut(by, t) {
  const g = hatOpen.get(by);
  if (!g) return;
  hatOpen.delete(by);
  try { g.gain.setTargetAtTime(0, t, 0.012); } catch (e) {}
}
function drumPlay(ctx, p, t, out, by) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = dspKeep(ctx, 'd' + p + Math.floor(Math.random() * 2), () => drumPiece(p));
  src.playbackRate.value = 0.985 + Math.random() * 0.03;
  g.gain.value = { 6: 0.6, 7: 0.4, 8: 0.95, 9: 1.05, 10: 0.55, 11: 0.42 }[p];
  src.connect(g); g.connect(out);
  if (p === 7) { hatShut(by, t); hatOpen.set(by, g); }
  src.start(t);
}
/* Worked out ahead, one at a time, so the first hit is not late. */
function padWarm(kind) {
  const ctx = typeof audio === 'function' && !speakerOff ? audio() : null;
  if (!ctx) return;
  const todo = kind === 'drums' ? [6, 7, 8, 9, 10, 11].map(p => ['d' + p + '0', () => drumPiece(p)]) : [0, 1, 2, 3, 4, 5].map(n => ['b' + n + '0|0', () => bodyBeat(n, 0)]);
  const next = () => { const x = todo.shift(); if (!x || padKind() !== kind) return; dspKeep(ctx, x[0], x[1]); setTimeout(next, 30); };
  next();
}
/* Held notes (Wi-Fi 0.95, 5G 0.42): piano, guitar and trumpet sound for as
   long as they are held, the way the real ones do (a piano string rings on
   while its key is down and stops when it is let go; a trumpet holds its
   note); opt.hold returns a handle whose release() ends the note. The
   others repeat while held instead (padStrike): a marimba or drum roll,
   claps, a shaken cowbell. */
const INST_SUSTAIN = { piano: 1, guitar: 1, trumpet: 1 };
const INST_HOLD_MAX = 8;
function playInstrument(kind, n, who, me, semi, opt) {
  const k = PING_KINDS.find(x => x.id === kind);
  if (!k || k.id === 'ping') return null;
  n = Math.max(0, Math.min(5, n | 0));
  if (me && loopRec && !(opt && opt.at)) loopRecEv({ k: 'i', kind, n, s: semi, v: opt && opt.vel, pm: opt && opt.mute ? 1 : 0, g: opt && opt.tone });
  if (who !== undefined && typeof stageNote === 'function') stageNote(kind, n, who, me);
  if (speakerOff || phoneBusy) return null;
  const ctx = audio();
  if (!ctx) return null;
  const hold = !!(opt && opt.hold) && !!INST_SUSTAIN[kind];
  /* opt.at: a time ahead (the loop plays its notes on the beat). */
  const t = Math.max(ctx.currentTime, (opt && opt.at) || 0) + 0.005;
  const out = ctx.createGain();
  out.gain.value = 0.6 * (opt && opt.vel ? opt.vel : 1);
  out.connect(musOut(ctx, !!(opt && opt.at)));
  /* semi: an exact pitch (a song's note), in semitones from the base. */
  const step = typeof semi === 'number' && isFinite(semi) ? Math.max(-24, Math.min(36, semi)) : PENTA[n];
  const f = k.base ? k.base * Math.pow(2, step / 12) : 0;
  const tone = (type, freq, peak, decay, at = t) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    instEnv(g, at, 0.005, peak, decay);
    o.connect(g); g.connect(out);
    o.start(at); o.stop(at + decay + 0.05);
  };
  const hiss = (type, freq, peak, decay, at = t, q = 1) => {
    const src = instNoise(ctx, decay + 0.05), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
    instEnv(g, at, 0.002, peak, decay);
    src.connect(flt); flt.connect(g); g.connect(out);
    src.start(at); src.stop(at + decay + 0.05);
  };
  if (kind === 'guitar') { out.disconnect(); return gtPluck(ctx, f, n, t, opt && opt.vel ? opt.vel : 1, Object.assign({ by: me ? 'me' : 'them' }, opt)); }
  if (kind === 'clap') bodyBeatPlay(ctx, n, t, out, semi);
  if (hold) return heldNote(ctx, kind, f, t, out, opt);
  if (kind === 'piano') {
    tone('triangle', f, 0.5, 1.4); tone('sine', f * 2, 0.18, 0.8); tone('sine', f * 3, 0.06, 0.4);
  } else if (kind === 'marimba') {
    tone('sine', f, 0.6, 0.5); tone('sine', f * 4, 0.12, 0.08);
  } else if (kind === 'trumpet') {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 2, t); lp.frequency.linearRampToValueAtTime(f * 6, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.04);
    g.gain.setValueAtTime(0.35, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(lp); lp.connect(g); g.connect(opt && opt.mute ? tpWah(ctx, t, out) : out);
    o.start(t); o.stop(t + 0.5);
  } else if (kind === 'drums') {
    const by = (opt && opt.by) || (me ? 'me' : 'them' + (who || ''));
    if (semi >= 6 && semi <= 11) drumPlay(ctx, Math.round(semi), t, out, by);
    else if (n >= 4) { hatShut(by, t); hiss('highpass', 7000, 0.35, 0.05); }
    else if (n >= 2) { hiss('highpass', 1200, 0.5, 0.18); tone('triangle', 190, 0.3, 0.1); }
    else {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
      instEnv(g, t, 0.003, 0.9, 0.35);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 0.4);
    }
  } else if (kind === 'cowbell') {
    const r = Math.pow(2, (PENTA[n] - 4) / 12);
    const bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 800 * r; bp.Q.value = 1;
    instEnv(g, t, 0.002, 0.35, 0.35);
    [540, 800].forEach(fr => {
      const o = ctx.createOscillator();
      o.type = 'square'; o.frequency.value = fr * r;
      o.connect(bp); o.start(t); o.stop(t + 0.4);
    });
    bp.connect(g); g.connect(out);
  }
  setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 2700 + Math.max(0, (t - ctx.currentTime) * 1000));
  return null;
}
/* A note that lasts until release(): a piano string ringing down slowly
   with the key held, a trumpet holding its note
   with a little vibrato. Released, it stops as the real one would (the
   piano's damper, the player's breath), but never
   before it has sounded a moment, so a quick tap still sounds full. */
/* A plunger mute: the note goes "wah", and again while it is held. */
function tpWah(ctx, t, out) {
  const bp = ctx.createBiquadFilter(), g = ctx.createGain(), q = bp.frequency;
  bp.type = 'bandpass'; bp.Q.value = 2.2; g.gain.value = 2.1;
  q.setValueAtTime(480, t);
  for (let i = 0; i < 16; i++) { q.exponentialRampToValueAtTime(1900, t + i * 0.5 + 0.2); q.exponentialRampToValueAtTime(520, t + i * 0.5 + 0.5); }
  bp.connect(g); g.connect(out);
  return bp;
}
function heldNote(ctx, kind, f, t, out, opt) {
  const gs = [], os = [];
  const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; os.push(o); return o; };
  const amp = () => { const g = ctx.createGain(); gs.push(g); return g; };
  let minDur = 0.3, fade = 0.15;
  if (kind === 'piano') {
    [['triangle', 1, 0.5, 6], ['sine', 2, 0.18, 3.5], ['sine', 3, 0.06, 1.6]].forEach(([type, m, peak, decay]) => {
      const o = osc(type, f * m), g = amp();
      instEnv(g, t, 0.005, peak, decay);
      o.connect(g); g.connect(out);
    });
    minDur = 0.45; fade = 0.18;
  } else {
    const o = osc('sawtooth', f), lp = ctx.createBiquadFilter(), g = amp();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 2, t); lp.frequency.linearRampToValueAtTime(f * 6, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.04);
    g.gain.setValueAtTime(0.35, t + 0.3);
    g.gain.linearRampToValueAtTime(0.3, t + INST_HOLD_MAX);
    const lfo = osc('sine', 5.5), depth = ctx.createGain();
    lfo.noBend = true;
    depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.008, t + 0.6);
    lfo.connect(depth); depth.connect(o.frequency);
    o.connect(lp); lp.connect(g); g.connect(opt && opt.mute ? tpWah(ctx, t, out) : out);
    minDur = 0.25; fade = 0.08;
  }
  os.forEach(o => { o.start(t); o.stop(t + INST_HOLD_MAX + 0.5); });
  let done = false;
  const release = () => {
    if (done) return;
    done = true;
    const at = Math.max(ctx.currentTime, t + minDur);
    /* Fade the note's own output: its envelope keeps decaying until then. */
    try { out.gain.setValueAtTime(out.gain.value, at); out.gain.setTargetAtTime(0.0001, at, fade / 3); } catch (e) {}
    os.forEach(o => { try { o.stop(at + fade * 2 + 0.05); } catch (e) {} });
    setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (at - ctx.currentTime + fade * 2 + 0.3) * 1000);
  };
  setTimeout(release, INST_HOLD_MAX * 1000);
  const bend = s => {
    const c = Math.max(-300, Math.min(300, s * 100));
    os.forEach(o => { if (!o.noBend) try { o.detune.setTargetAtTime(c, ctx.currentTime, 0.015); } catch (e) {} });
  };
  return { release, bend };
}

