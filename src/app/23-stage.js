/* ---------------- the stage ----------------
   One panel under the buttons that follows what is going on: the voice of
   whoever talks as a 3D ridge of pitches, the Morse messages, the replays
   (as sound waves) and shared locations, and the notes of Ping instruments
   as a little music book that can be played back. It switches by itself;
   a tab tapped by hand stays put for 15 s. Drawing runs only while there is
   something moving, to spare the battery. */
const STAGE_PIN_MS = 15000;
const stg = { tab: '', pinnedAt: 0, frames: [], voiceRaf: 0, quietSince: 0, notes: [], musicRaf: 0, shared: [], playT0: 0 };
function stageEl(q) { return document.querySelector(q); }
function stageShow(tab, auto) {
  if (!$('stage')) return;
  /* Pulse is one screen: all that is said, written and sent lands in it. A game
     or a song has its own screen, and leaves it (a waiting hands-free microphone
     stays off: walkieMode). */
  if (channelUp && pulseOn()) {
    if (!auto && (tab === 'games' || tab === 'music')) { cleanMode = tab; setClean(true); }
    else { if (auto && stg.tab === 'clips') return; tab = 'clips'; }
  }
  if (typeof cleanScreen !== 'undefined' && cleanScreen) {
    if (auto && !followOn()) return;
    if ((!cmodeOfTab(tab) && !(tab === 'fx' && !auto)) || tab === 'morse') tab = auto ? null : 'voice';
    if (!tab) return;
  }
  if (ui.views.live.classList.contains('morse-on')) tab = 'morse';
  if (auto && stg.tab && stg.tab !== tab && Date.now() - stg.pinnedAt < STAGE_PIN_MS) return;
  stg.tab = tab;
  document.querySelectorAll('.st-pane').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  if (tab === 'voice') stageVoiceKick();
  if (tab === 'clips') { renderClips(); }
  if (tab === 'chat') { renderChat(); }
  if (tab === 'games' && typeof gameRender === 'function') gameRender();
  if ($('stageTitle')) $('stageTitle').textContent = 'PULSE' + (saverOn ? ' \u00b7 SAVER' : '');
  if (tab === 'music') stageMusicKick();
  if (tab === 'fx') fxPaint();
  else if (typeof fxOpen !== 'undefined' && fxOpen) { fxOpen = false; paintMode(); }
  if (tab === 'music' && typeof musicInsts === 'function') { if (pingKind === 'ping' && lastInst !== 'piano') setPingKind(lastInst); musicInsts(); }
  if (tab === 'music' && typeof loopTourOffer === 'function' && !songRun) setTimeout(() => loopTourOffer(), 700);
  if (typeof cleanScreen !== 'undefined' && cleanScreen && cmodeOfTab(tab) && cleanMode !== cmodeOfTab(tab)) { cleanMode = cmodeOfTab(tab); paintMode(); }
}
function fitCanvas(c) {
  const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return { w, h, d };
}

/* Voices: who is talking, and their sound as a ridge of 32 pitch bands that
   steps back in time (newest at the front). */
function stageTalker() {
  if (live && micAnalyser) return { an: micAnalyser, who: 'You', color: '#f0a830' };
  if (remoteLive && remoteAnalyser) return { an: remoteAnalyser, who: peerTalker || peerName || 'They', color: '#4fb6a3' };
  const x = joinedExtras().find(x => x.live && x.an);
  if (x) return { an: x.an, who: x.talker || x.name || 'Someone', color: '#4fb6a3' };
  return null;
}
function stageTalk() {
  if (live || remoteTalkers().any) stageShow('voice', true);
  stageVoiceKick();
}
function stageVoiceKick() {
  if (stg.voiceRaf || stg.tab !== 'voice') return;
  stg.quietSince = 0;
  stg.voiceRaf = requestAnimationFrame(stageVoiceFrame);
}
const STAGE_BANDS = 32, STAGE_DEPTH = 22;
let stageBuf = null;
function stageVoiceFrame() {
  stg.voiceRaf = 0;
  const c = $('stageVoice');
  if (!c || stg.tab !== 'voice' || ui.views.live.hidden) return;
  if (saverOn) {
    const g = c.getContext('2d');
    if (g) g.clearRect(0, 0, c.width, c.height);
    if ($('stageWho')) $('stageWho').textContent = 'Battery saver: pictures paused, sound is on';
    return;
  }
  const t = stageTalker();
  const band = new Array(STAGE_BANDS).fill(0);
  if (t) {
    if (!stageBuf || stageBuf.length !== t.an.frequencyBinCount) stageBuf = new Uint8Array(t.an.frequencyBinCount);
    t.an.getByteFrequencyData(stageBuf);
    /* 80 Hz to about 5 kHz, on a curve so the voice's own range fills it. */
    const hz = (actx && actx.sampleRate || 48000) / 2 / stageBuf.length;
    for (let i = 0; i < STAGE_BANDS; i++) {
      const f0 = 80 * Math.pow(5000 / 80, i / STAGE_BANDS), f1 = 80 * Math.pow(5000 / 80, (i + 1) / STAGE_BANDS);
      let m = 0;
      for (let k = Math.floor(f0 / hz); k <= Math.ceil(f1 / hz) && k < stageBuf.length; k++) m = Math.max(m, stageBuf[k]);
      band[i] = m / 255;
    }
    stg.quietSince = 0;
    $('stageWho').textContent = t.who + (t.who === 'You' ? ' · live' : ' · talking');
    $('stageWho').style.color = t.color;
  } else if (!stg.quietSince) stg.quietSince = Date.now();
  stg.frames.unshift({ v: band, color: t ? t.color : (stg.frames[0] && stg.frames[0].color) || '#4fb6a3' });
  if (stg.frames.length > STAGE_DEPTH) stg.frames.length = STAGE_DEPTH;
  const { w, h } = fitCanvas(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  for (let j = stg.frames.length - 1; j >= 0; j--) {
    const fr = stg.frames[j], depth = j / STAGE_DEPTH;
    const scale = 1 - depth * 0.45, x0 = w * (1 - scale) / 2, base = h * (0.94 - depth * 0.62);
    g.beginPath();
    g.moveTo(x0, base);
    for (let i = 0; i < STAGE_BANDS; i++) {
      const x = x0 + (i + 0.5) / STAGE_BANDS * w * scale;
      g.lineTo(x, base - fr.v[i] * h * 0.55 * scale);
    }
    g.lineTo(x0 + w * scale, base);
    g.closePath();
    g.fillStyle = '#0d1417';
    g.fill();
    g.globalAlpha = 1 - depth * 0.85;
    g.strokeStyle = fr.color;
    g.lineWidth = Math.max(1, 2 * (1 - depth));
    g.stroke();
    g.globalAlpha = 1;
  }
  if (!t && stg.quietSince && Date.now() - stg.quietSince > 1500) {
    $('stageWho').textContent = stg.frames.length ? 'Quiet' : 'Voices show here as people talk';
    $('stageWho').style.color = '';
    return;
  }
  stg.voiceRaf = requestAnimationFrame(stageVoiceFrame);
}

/* Music: each note as a dot, higher notes higher, scrolling left over 8 s;
   the whole run is kept (up to 300 notes) to play back. */
const MUSIC_WINDOW = 8000;
function stageNote(kind, n, who, me) {
  stg.notes.push({ at: Date.now(), k: kind, n, who: who || '', me: !!me });
  if (stg.notes.length > 300) stg.notes.splice(0, stg.notes.length - 300);
  if (who || me) pulseEv('music', me ? 'You' : who, me, kind);
  stageShow('music', true);
  stageMusicKick();
}
function stageMusicKick() {
  const count = $('musicCount');
  if (count) {
    const people = new Set(stg.notes.map(x => x.me ? 'you' : x.who)).size;
    count.textContent = stg.notes.length
      ? stg.notes.length + ' note' + (stg.notes.length === 1 ? '' : 's') + (people > 1 ? ' · ' + people + ' players' : '')
      : 'Tap Ping on an instrument (♫) and the notes land here';
  }
  if ($('btnMusicPlay')) $('btnMusicPlay').hidden = !stg.notes.length;
  if ($('btnMusicClear')) $('btnMusicClear').hidden = !stg.notes.length;
  if ($('btnMusicSave')) $('btnMusicSave').hidden = !stg.notes.length;
  if (stg.musicRaf || stg.tab !== 'music') return;
  stg.musicRaf = requestAnimationFrame(stageMusicFrame);
}
const NOTE_COLORS = { piano: '#e8f0f2', guitar: '#f0a830', marimba: '#c9a0f0', trumpet: '#f2d872', drums: '#e2574c', clap: '#9cc0f0', cowbell: '#8fe0a8' };
function stageMusicFrame() {
  stg.musicRaf = 0;
  const c = $('stageMusic');
  if (!c || stg.tab !== 'music' || ui.views.live.hidden) return;
  const { w, h, d } = fitCanvas(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.strokeStyle = 'rgba(36, 52, 59, 0.9)';
  g.lineWidth = 1;
  for (let r = 0; r < 6; r++) {
    const y = h - (r + 0.5) / 6 * h;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
  }
  const now = stg.playT0 ? stg.playT0 : Date.now();
  let moving = false;
  stg.notes.forEach(x => {
    const age = now - x.at;
    if (age < 0 || age > MUSIC_WINDOW) return;
    moving = true;
    const px = w - age / MUSIC_WINDOW * w, py = h - (x.n + 0.5) / 6 * h;
    const fresh = Math.max(0, 1 - age / 400);
    g.beginPath();
    g.fillStyle = NOTE_COLORS[x.k] || '#4fb6a3';
    g.arc(px, py, (5 + fresh * 5) * d, 0, Math.PI * 2);
    g.fill();
    if (!x.me) { g.lineWidth = 2 * d; g.strokeStyle = '#4fb6a3'; g.stroke(); }
  });
  if (moving) stg.musicRaf = requestAnimationFrame(stageMusicFrame);
}
/* Play the last run back here (it is not sent): notes less than 4 s apart
   belong together. */
let musicTimers = [];
if ($('btnMusicPlay')) $('btnMusicPlay').onclick = () => {
  musicTimers.forEach(clearTimeout);
  musicTimers = [];
  if (!stg.notes.length) return;
  let i = stg.notes.length - 1;
  while (i > 0 && stg.notes[i].at - stg.notes[i - 1].at < 4000) i--;
  const run = stg.notes.slice(i), t0 = run[0].at;
  audio();
  run.forEach(x => musicTimers.push(setTimeout(() => playInstrument(x.k, x.n), x.at - t0)));
};
if ($('btnMusicClear')) $('btnMusicClear').onclick = () => { stg.notes = []; stageMusicKick(); const c = $('stageMusic'); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height); };

/* Clips: the replays as sound waves (a bar per slice of the message), and
   shared locations, newest first. */
function clipPeaks(clip) {
  if (clip.peaks || clip.peaking) return;
  if (clip.blob) { clipPrep(clip); return; }
  clip.peaking = true;
  fetch(clip.url).then(r => r.arrayBuffer()).then(b => audio().decodeAudioData(b)).then(buf => {
    const data = buf.getChannelData(0), bars = 48, step = Math.floor(data.length / bars) || 1;
    const p = [];
    for (let i = 0; i < bars; i++) {
      let m = 0;
      for (let k = i * step; k < (i + 1) * step && k < data.length; k++) m = Math.max(m, Math.abs(data[k]));
      p.push(m);
    }
    const top = Math.max(0.05, ...p);
    clip.peaks = p.map(v => v / top);
    renderClips();
  }).catch(() => { clip.peaks = []; });
}
/* ---------- Pulse: one stream, and the same as a tape (owner, 28 December) ----------
   Stream: what is said, written and sent in this call in one list, the newest by
   the thumb; a voice grows in it while someone talks. Tape: a line for each
   person, their voice drawn along it, the silences cut out; a tap plays a piece.
   A tap plays a message and opens Reply, Save, Delete under it; holding opens
   them without a sound; sliding it to the right answers it. */
var PULSE_VIEW_KEY = 'girgir-pulse-view', pulseView = prefGet(PULSE_VIEW_KEY, 'stream');
if (pulseView !== 'tape' && pulseView !== 'eq') pulseView = 'stream';
var clipOpen = 0, clipSig = '', clipHold = false;
const WT_IC = {
  play: '<path class="solid" d="M8 5.5v13l11-6.5z"/>', stop: '<rect class="solid" x="7" y="7" width="10" height="10" rx="2"/>',
  re: '<path d="M10 6L4 12l6 6M4 12h9a7 7 0 0 1 7 7"/>', save: '<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M5 20h14"/>', del: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  text: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', media: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M4.5 16l4.5-4.5 4 4 3-3 4 4"/>', loc: '<path d="M12 21c4.5-5 6.5-8 6.5-11a6.5 6.5 0 0 0-13 0c0 3 2 6 6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
  ping: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>', morse: '<circle class="solid" cx="6" cy="12" r="2.3"/><path d="M12 12h8"/>', music: '<path d="M9 18V5l11-2v13"/><circle class="solid" cx="6.5" cy="18" r="2.5"/><circle class="solid" cx="17.5" cy="16" r="2.5"/>'
};
WT_IC.alarm = WT_IC.ping; WT_IC.fx = WT_IC.music;
const wtSvg = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + WT_IC[k] + '</svg>';
const wtMk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

/* Who talked when: a piece for each go, its loudness read four times a second
   while Pulse is up. The recorded message, once there, gives the true wave. */
const SEG_MS = 250, SEG_MAX = 40, SEG_BARS = 160;
var talkSegs = [], pulseEvs = [], segTimer = 0, segHalf = 0;
const segBuf = new Uint8Array(256);
function segWatch() {
  if (!talkSegs) return;   // still loading
  const on = new Map(), t = Date.now();
  if (channelUp) {
    if (live) on.set('me', 'You');
    if (remoteLive) on.set('p', peerTalker || peerName || 'They');
    joinedExtras().forEach(x => { if (x.live) on.set('x' + x.id, x.talker || x.name || 'Someone'); });
  }
  let ch = false;
  talkSegs.forEach(s => { if (!s.t1 && !on.has(s.key)) { s.t1 = t; ch = true; } });
  on.forEach((who, key) => {
    if (talkSegs.some(s => s.key === key && !s.t1)) return;
    talkSegs.push({ key, who, me: key === 'me', t0: t, t1: 0, lv: [], n: 0 });
    ch = true;
  });
  if (!ch) return;
  talkSegs = talkSegs.filter(s => !s.t1 || s.t1 - s.t0 > 400).slice(-SEG_MAX);
  if (stg.tab === 'clips') renderClips();
  segRun();
}
function segRun() {
  const need = stg.tab === 'clips' && pulseOn() && !document.hidden && talkSegs.some(s => !s.t1);
  if (need && !segTimer) segTimer = setInterval(segTick, SEG_MS / 2);
  if (!need && segTimer) { clearInterval(segTimer); segTimer = 0; }
}
function segTick() {
  segRun();
  if (!segTimer) return;
  segHalf ^= 1;
  talkSegs.forEach(s => {
    if (s.t1) return;
    const x = s.key[0] === 'x' ? joinedExtras().find(e => 'x' + e.id === s.key) : null;
    const an = s.me ? micAnalyser : s.key === 'p' ? remoteAnalyser : x && x.an;
    let v = 0;
    try { v = an ? Math.min(1, levelOf(an, segBuf) * 4) : 0; } catch (e) { /* rebuilt a moment ago */ }
    s.hi = Math.max(s.hi || 0, v);
    if (segHalf) return;
    s.lv.push(s.hi);
    s.hi = 0;
    if (s.lv.length > SEG_BARS) s.lv.shift();
    const w = document.querySelector('#stageClips [data-k="l' + s.t0 + s.key + '"] .st-wave');
    if (w) segWave(w, s);
  });
  const tp = document.querySelector('#stageClips .tp-scroll'), go = tp && tp.querySelector('.tp-seg.live');
  if (go) tp.firstChild.style.setProperty('--tw', Math.max(...[...tp.querySelectorAll('.tp-seg')].map(b => b.offsetLeft + b.offsetWidth)) + 16 + 'px');
  if (tp && tp.dataset.end === '1') tp.scrollLeft = tp.scrollWidth;
}
const barH = v => Math.max(8, Math.round(v * 100)) + '%';
function segWave(w, s) {
  /* In the stream the last 48 pieces slide by; on the tape it grows. */
  const list = w.dataset.grow ? s.lv : Array(48).fill(0).concat(s.lv).slice(-48);
  while (w.children.length < list.length) w.append(document.createElement('i'));
  list.forEach((v, i) => { w.children[i].style.height = barH(v); });
}
/* The message kept from this go, if there is one. */
function segClip(s) { return replayLog.find(c => c.key === s.key && c.t0 && Math.abs(c.t0 - s.t0) < 900); }

/* Pings, fun sounds, Morse and played instruments: a small line in the middle. The same
   again within ten seconds only counts up. */
function pulseEv(k, who, me, id) {
  if (!channelUp || !who) return;
  eqMark(me ? '' : who);
  const last = pulseEvs[pulseEvs.length - 1], t = Date.now();
  if (last && last.k === k && last.who === who && last.id === id && t - last.at < 10000) {
    last.at = t; last.c++;
    if (k === 'music' || k === 'morse') return;
  } else pulseEvs.push({ k, who, me: !!me, id, at: t, c: 1, n: (stg.evN = (stg.evN || 0) + 1) });
  if (pulseEvs.length > 40) pulseEvs.shift();
  if (stg.tab === 'clips') renderClips();
}
function evText(e) {
  const f = e.k === 'fx' && FUN_SOUNDS.find(x => x.id === e.id);
  return e.who + (e.k === 'ping' ? ' pinged' : e.k === 'alarm' ? ' sent an alarm' : e.k === 'morse' ? ' sent Morse' : e.k === 'music' ? ' played ' + pingKindInfo(e.id).name : ' \u00b7 ' + (f ? f.face + ' ' + f.name.toLowerCase() : 'sound')) +
    (e.c > 1 && e.k !== 'music' && e.k !== 'morse' ? ' \u00d7' + e.c : '');
}
/* Everything in this call, oldest first. */
function pulseItems() {
  return replayLog.map(c => ({ at: c.at, c })).concat(stg.chat.map(it => ({ at: it.at, it })), stg.recs.map(r => ({ at: r.at, r })), pulseEvs.map(e => ({ at: e.at, e }))).sort((a, b) => a.at - b.at);
}

/* A voice message: a tap plays it. */
function clipCard(c, open) {
  const on = replayingClip === c, me = !!c.me, name = me ? 'You' : (c.who || 'Them'), secs = Math.max(1, Math.round(c.ms / 1000));
  const m = wtMk('div', 'wt-msg ' + (me ? 'me' : 'them') + (on ? ' playing' : '') + (open ? ' open' : '') + (replyTo === c ? ' picked' : ''));
  m.dataset.k = 'n' + c.n;
  if (c.gone) {
    m.classList.add('gone');
    const u = wtMk('button', 'wt-undo', 'Undo');
    u.onclick = () => clipKeep(c);
    m.append(wtMk('span', null, 'Deleted'), u);
    return m;
  }
  const p = wtMk('button', 'wt-play');
  p.dataset.f = 'p' + c.n;
  p.setAttribute('aria-label', (on ? 'Stop ' : 'Play ') + name + ', ' + secs + ' seconds' + (c.miss ? ', new' : ''));
  const ic = wtMk('span', 'wt-ic' + (c.miss ? ' fresh' : '')), body = wtMk('span', 'wt-body'), head = wtMk('span', 'wt-head');
  ic.innerHTML = wtSvg(on ? 'stop' : 'play');
  if (c.re) body.append(wtMk('span', 'wt-re', '\u21a9 ' + c.re.who + ' \u00b7 ' + c.re.s + ' s'));
  const age = wtMk('time', null, replayAge(c.at)), nm = wtMk('b', null, name + (c.voice && c.voice !== 'off' ? ' ' + voiceInfo(c.voice).face : ''));
  nm.dir = 'auto';
  age.dataset.at = c.at;
  head.append(nm, age);
  const wave = wtMk('span', 'st-wave');
  (c.peaks || []).forEach(v => { const bar = wtMk('i'); bar.style.height = barH(v); wave.append(bar); });
  if (!c.peaks) clipPeaks(c);
  body.append(head, wave);
  p.append(ic, body, wtMk('small', null, secs + ' s'));
  p.onclick = () => { if (Date.now() - (clipCard.held || 0) < 500) return; clipOpen = c.n; playClip('n' + c.n); renderClips(); };
  m.append(p);
  if (open) {
    const acts = wtMk('div', 'wt-acts');
    const act = (k, label, fn) => { const b = wtMk('button', 'wt-act ' + k); b.dataset.f = k + c.n; b.innerHTML = wtSvg(k); b.append(wtMk('span', null, label)); if (fn) b.onclick = fn; acts.append(b); return b; };
    if (!me) replyBind(act('re', 'Reply'), c);
    act('save', 'Save', () => { const f = clipFile(c); saveBlob(f.blob, f.name); });
    act('del', 'Delete', () => { buzz(10); clipDelete(c); });
    m.append(acts);
  }
  clipTouch(m, p, c);
  return m;
}
/* Held: its actions. Slid to the right: a reply. */
function clipTouch(m, p, c) {
  let q = null;
  const sw = wtMk('span', 'wt-sw');
  sw.innerHTML = wtSvg('re');
  m.append(sw);
  const end = go => {
    const was = q;
    q = null;
    if (!was) return;
    clearTimeout(was.t);
    if (!was.sw) return;
    clipHold = false;
    clipCard.held = Date.now();
    m.style.transform = '';
    m.classList.remove('sliding', 'ready');
    if (go && was.dx > 56) replyPick(replyTo === c ? null : c);
    renderClips();
  };
  p.addEventListener('contextmenu', e => e.preventDefault());
  p.addEventListener('pointerdown', e => {
    if (q || clipHold || e.button > 0) return;
    const me = q = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, sw: false };
    me.t = setTimeout(() => { if (q !== me) return; q = null; clipCard.held = Date.now() + 600; buzz(14); clipOpen = clipOpen === c.n ? 0 : c.n; renderClips(); }, 420);
  });
  p.addEventListener('pointermove', e => {
    if (!q || e.pointerId !== q.id) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (!q.sw) {
      if (Math.hypot(dx, dy) < 10) return;
      clearTimeout(q.t);
      if (c.me || dx < 0 || Math.abs(dy) > dx) { q = null; return; }
      q.sw = clipHold = true;
      try { p.setPointerCapture(e.pointerId); } catch (err) {}
      m.classList.add('sliding');
    }
    q.dx = Math.max(0, Math.min(84, dx));
    m.style.transform = 'translateX(' + q.dx + 'px)';
    if ((q.dx > 56) !== m.classList.contains('ready')) { m.classList.toggle('ready', q.dx > 56); if (q.dx > 56) buzz(12); }
  });
  p.addEventListener('pointerup', () => end(true));
  ['pointercancel', 'lostpointercapture'].forEach(n => p.addEventListener(n, () => end(false)));
}
function pulseSet(v) {
  if (v === pulseView) return;
  pulseView = v;
  prefSet(PULSE_VIEW_KEY, v);
  clipSig = '';
  buzz(8);
  $('stageClips').dataset.last = '';
  renderClips();
}
/* What came in while Pulse was not up, or the speaker was off: one after the
   other, waiting while someone talks. */
var playQ = [], playQOn = false, playQT = 0;
function playStop() { clearTimeout(playQT); playQ = []; playQOn = false; }
function playNew() {
  const l = replayLog.filter(c => c.miss && !c.gone && !c.me).reverse();
  if (playQOn) { const c = replayingClip; playStop(); if (c) playClip('n' + c.n); renderClips(); return; }
  if (!l.length) return;
  buzz(12);
  playQ = l;
  playQOn = true;
  playNext();
}
function playNext() {
  clearTimeout(playQT);
  if (!playQOn) return;
  if (live || remoteTalkers().any) { playQT = setTimeout(playNext, 400); return; }
  const c = playQ.shift();
  if (!c) { playStop(); if (stg.tab === 'clips') renderClips(); return; }
  if (c.gone || !replayLog.includes(c)) { playNext(); return; }
  playClip('n' + c.n, true);
}
function pulseHead() {
  document.querySelectorAll('#pulseView button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === pulseView)));
  $('pulseView').dataset.v = pulseView;
  $('pulseForm').hidden = pulseView !== 'stream';
  const b = $('btnPlayNew'), n = replayLog.filter(c => c.miss && !c.gone && !c.me).length, say = playQOn ? 'Stop' : n + ' new';
  b.hidden = !n && !playQOn;
  if (b.dataset.say === say) return;
  b.dataset.say = say;
  b.innerHTML = wtSvg(playQOn ? 'stop' : 'play');
  if (playQOn) b.append(wtMk('span', null, 'Stop')); else b.append(String(n), wtMk('span', null, 'new'));
  b.setAttribute('aria-label', playQOn ? 'Stop' : 'Play the ' + n + ' new message' + (n > 1 ? 's' : ''));
}
function renderClips() {
  const box = $('stageClips');
  /* Never pull a key out from under the finger that holds it. */
  if (!box || clipHold) return;
  pulseHead();
  segRun();
  if (pulseView === 'eq') { renderEq(box); return; }
  const items = pulseItems(), going = talkSegs.filter(s => !s.t1);
  const sig = JSON.stringify([pulseView, clipOpen, replayOn(), going.map(s => s.t0 + s.key), talkSegs.length, pulseView === 'tape' ? (circlePeople() || []).map(p => [p.name, !!p.away]) : 0,
    items.map(({ c, it, r, e }) => c ? [c.n, c.ms, !!c.gone, !!c.miss, !!c.peaks, replayingClip === c, replyTo === c] : it ? [it.at, it.state, it.size ? Math.round(it.got / it.size * 100) : 0] : r ? 'r' + r.n : [e.n, e.c])]);
  if (sig === clipSig && box.children.length) {
    box.querySelectorAll('.wt-msg time[data-at]').forEach(t => { t.textContent = replayAge(Number(t.dataset.at)); });
    return;
  }
  clipSig = sig;
  const had = box.contains(document.activeElement) ? document.activeElement.dataset.f : '';
  if (pulseView === 'tape') renderTape(box, items); else renderStream(box, items, going);
  if (had) { const f = box.querySelector('[data-f="' + had + '"]'); if (f) f.focus({ preventScroll: true }); }
}
function renderStream(box, items, going) {
  const mark = items.length + ':' + going.length, low = box.scrollHeight - box.scrollTop - box.clientHeight < 60 || !box.dataset.last;
  const top = box.scrollTop;
  box.dataset.last = mark;
  box.className = 'st-clips stream';
  box.innerHTML = '';
  items.forEach(({ c, it, r, e }) => {
    if (c) box.append(clipCard(c, c.n === clipOpen && !c.gone));
    else if (it) { const row = chatRow(it); if (row) { row.classList.toggle('me', !!it.me); box.append(row); } }
    else if (r) { const row = recRow(r); row.classList.add('me'); box.append(row); }
    else {
      const go = e.k === 'morse' || e.k === 'music' ? e.k : '', b = wtMk(go ? 'button' : 'div', 'pl-ev k-' + e.k);
      b.innerHTML = wtSvg(e.k);
      const t = wtMk('span', null, evText(e));
      t.dir = 'auto';
      b.append(t);
      if (go) b.onclick = () => setCleanMode(go, 'picked');
      box.append(b);
    }
  });
  going.forEach(s => {
    const m = wtMk('div', 'wt-msg live ' + (s.me ? 'me' : 'them')), row = wtMk('div', 'wt-play'), ic = wtMk('span', 'wt-ic'), body = wtMk('span', 'wt-body'), nm = wtMk('b', null, s.who), w = wtMk('span', 'st-wave');
    m.dataset.k = 'l' + s.t0 + s.key;
    nm.dir = 'auto';
    ic.innerHTML = barSvg('talk');
    segWave(w, s);
    body.append(nm, w);
    row.append(ic, body);
    m.append(row);
    box.append(m);
  });
  if (!box.children.length) {
    const e = wtMk('div', 'wt-none');
    e.innerHTML = barSvg('pulse');
    e.append(wtMk('p', null, 'What you all say and send lands here.'));
    if (!replayOn()) { const b = wtMk('button', 'wt-undo', 'Keep voice messages'); b.onclick = () => { $('togReplay').click(); renderClips(); }; e.append(b); }
    box.append(e);
  }
  box.scrollTop = low ? box.scrollHeight : top;
}
/* Who is here, in the colours of their circles. */
function pulsePeople() {
  return (circlePeople() || [{ name: myName, me: true }, { name: peerName }]).map((p, i) => ({ me: !!p.me, away: !!p.away, who: p.me ? 'You' : p.name || peerName || 'Them', c: RING_COLORS[(p.ci != null ? p.ci : i) % RING_COLORS.length] })).filter(p => !p.away);
}

/* ---------- The equalizer and the rhythm lines (owner, 28 December) ----------
   Above, the sound of whoever talks (or of the message that plays) as bars,
   low voices left, high ones right, in that person's colour. Below, a line for
   each person that beats as they talk; a ping or a fun sound is one hard beat.
   It draws only while there is something to see, then stands still. */
const EQ_BANDS = 24, EQ_STEP = 55;
var eqLines = new Map(), eqBand = [], eqRaf = 0, eqLast = 0, eqAcc = 0, eqEnd = 0;
const eqTime = new Uint8Array(512), eqFreq = new Uint8Array(256);
function renderEq(box) {
  if (!box.querySelector('canvas')) {
    box.dataset.last = '';
    box.className = 'st-clips eq';
    box.innerHTML = '';
    const c = document.createElement('canvas');
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'Equalizer, and a line for each person that beats as they talk');
    box.append(c);
  }
  eqKick();
}
function eqKick() {
  if (eqRaf || pulseView !== 'eq' || stg.tab !== 'clips' || !pulseOn() || document.hidden) return;
  eqLast = 0;
  eqRaf = requestAnimationFrame(eqFrame);
}
/* A ping or a fun sound: a heartbeat on that person's line. */
function eqMark(who) {
  if (pulseView !== 'eq' || stg.tab !== 'clips') return;
  eqLine(who || 'You').q.push(0.25, -0.35, 1, -0.9, 0.45, -0.15);
  eqEnd = Date.now() + 1600;
  eqKick();
}
function eqLine(who) {
  if (!eqLines.has(who)) eqLines.set(who, { v: [], q: [], up: 1, lv: 0 });
  return eqLines.get(who);
}
/* Who makes a sound now, by name, with the reader of their sound. */
function eqTalkers() {
  const l = [];
  if (live && micAnalyser) l.push(['You', micAnalyser]);
  if (remoteLive && remoteAnalyser) l.push([peerTalker || peerName || 'Them', remoteAnalyser]);
  joinedExtras().forEach(x => { if (x.live && x.an) l.push([x.talker || x.name || 'Someone', x.an]); });
  if (replayingClip && replayEl && replayEl.an) l.push([replayingClip.me ? 'You' : replayingClip.who || 'Them', replayEl.an]);
  return l;
}
function eqFrame(t) {
  eqRaf = 0;
  const box = $('stageClips'), c = box && box.querySelector('canvas');
  if (!c || pulseView !== 'eq' || stg.tab !== 'clips' || !pulseOn() || document.hidden) return;
  const slow = saverOn || matchMedia('(prefers-reduced-motion: reduce)').matches, gap = eqLast ? t - eqLast : 33;
  if (eqLast && gap < (slow ? 180 : 28)) { eqRaf = requestAnimationFrame(eqFrame); return; }
  eqLast = t;
  const dt = Math.min(250, gap), people = pulsePeople(), color = who => (people.find(p => p.who === who) || { c: '#4fb6a3' }).c;
  const now = eqTalkers(), hot = new Set(now.map(n => n[0])), next = Array.from({ length: EQ_BANDS }, () => ({ v: 0, c: '' }));
  people.forEach(p => { eqLine(p.who).lv = 0; });
  now.forEach(([who, an]) => {
    let lv = 0;
    try {
      lv = levelOf(an, eqTime);
      lv = lv < 0.006 ? 0 : Math.min(1, Math.sqrt(lv) * 1.7);   // a quiet voice beats too
      an.getByteFrequencyData(eqFreq);
    } catch (e) { return; /* rebuilt a moment ago */ }
    eqLine(who).lv = Math.max(eqLine(who).lv, lv);
    /* 90 Hz to 6 kHz on a curve; the low bands fall between two readings. */
    const hz = (actx && actx.sampleRate || 48000) / 2 / eqFreq.length;
    next.forEach((b, i) => {
      const f0 = 90 * Math.pow(66, i / EQ_BANDS) / hz, f1 = 90 * Math.pow(66, (i + 1) / EQ_BANDS) / hz, k0 = Math.floor(f0), m = f0 - k0;
      let v = eqFreq[k0] * (1 - m) + eqFreq[k0 + 1] * m;
      for (let k = k0 + 1; k <= f1 && k < eqFreq.length; k++) v = Math.max(v, eqFreq[k]);
      v = Math.max(0, Math.min(1, (v / 255 - 0.22) / 0.62));
      if (v > b.v) { b.v = v; b.c = color(who); }
    });
  });
  let moving = false;
  const fall = Math.pow(0.86, dt / 33);
  next.forEach((n, i) => {
    const b = eqBand[i] || (eqBand[i] = { v: 0, c: '#4fb6a3', cap: 0 });
    if (n.v >= b.v) { b.v = n.v; if (n.c) b.c = n.c; } else b.v = Math.max(n.v, b.v * fall - 0.004);
    b.cap = Math.max(b.v, b.cap - dt / 1500);
    if (b.cap > 0.01) moving = true;
  });
  if (hot.size) eqEnd = Date.now() + 1600;
  const run = hot.size || Date.now() < eqEnd;
  if (run) eqAcc += dt;
  while (eqAcc >= EQ_STEP) {
    eqAcc -= EQ_STEP;
    eqLines.forEach((l, who) => {
      l.up = -l.up;
      l.v.push(l.q.length ? l.q.shift() : hot.has(who) ? l.lv * l.up : 0);
      if (l.v.length > 400) l.v.shift();
    });
  }
  eqDraw(c, people, hot);
  if (run || moving) eqRaf = requestAnimationFrame(eqFrame);
}
function eqDraw(c, people, hot) {
  const { w, h, d } = fitCanvas(c), g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const each = Math.min(52 * d, h * 0.52 / Math.max(1, people.length)), low = h - each * people.length, top = low - 12 * d;
  /* The bars, in small blocks; the unlit ones show faintly. */
  const bw = w / EQ_BANDS, gapX = Math.max(2 * d, bw * 0.22), rows = Math.max(6, Math.min(24, Math.floor(top / (9 * d)))), rh = top / rows;
  eqBand.forEach((b, i) => {
    const lit = Math.round(b.v * rows), cap = Math.round(b.cap * rows), x = i * bw + gapX / 2;
    for (let r = 0; r < rows; r++) {
      const on = r < lit, top1 = !on && cap > 0 && r === cap - 1;
      g.globalAlpha = on ? 0.5 + 0.4 * r / rows : top1 ? 1 : 0.06;
      g.fillStyle = on || top1 ? b.c : '#ffffff';
      g.beginPath();
      if (g.roundRect) g.roundRect(x, top - (r + 1) * rh + 1.5 * d, bw - gapX, rh - 3 * d, 1.5 * d); else g.rect(x, top - (r + 1) * rh + 1.5 * d, bw - gapX, rh - 3 * d);
      g.fill();
    }
  });
  /* The lines: the newest at the right. */
  const rad = Math.min(17 * d, each * 0.4), x0 = rad * 2 + 8 * d, end = w - 8 * d, step = 5 * d, off = eqAcc / EQ_STEP * step;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = g.lineCap = 'round';
  people.forEach((p, n) => {
    const l = eqLine(p.who), y = low + each * (n + 0.5), amp = each * 0.44, on = hot.has(p.who);
    g.globalAlpha = 0.12;
    g.strokeStyle = '#ffffff';
    g.lineWidth = d;
    g.beginPath(); g.moveTo(x0, y); g.lineTo(end, y); g.stroke();
    g.save();
    g.beginPath(); g.rect(x0, y - each / 2, w - x0, each); g.clip();
    g.globalAlpha = on ? 1 : 0.6;
    g.strokeStyle = p.c;
    g.lineWidth = (on ? 2.5 : 2) * d;
    g.beginPath();
    let px = end, py = y;
    g.moveTo(px, py);
    for (let i = l.v.length - 1; i >= 0 && px > x0 - step; i--) {
      const nx = end - off - (l.v.length - 1 - i) * step, ny = y - l.v[i] * amp;
      g.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2);
      px = nx; py = ny;
    }
    g.lineTo(Math.min(px, x0), y);
    g.stroke();
    g.restore();
    if (on) { g.globalAlpha = 1; g.fillStyle = p.c; g.beginPath(); g.arc(end, y, 4 * d, 0, 7); g.fill(); }
    g.globalAlpha = on ? 1 : 0.75;
    g.fillStyle = p.c;
    g.beginPath(); g.arc(rad, y, rad, 0, 7); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = '#0d1417';
    g.font = '700 ' + Math.round(rad * 0.9) + 'px ' + getComputedStyle(c).fontFamily;
    g.fillText(p.me ? initialOf(myName, 'Y') : initialOf(p.who, 'T'), rad, y + d);
  });
}

/* The tape. Places come from who began when, with the silences cut; two who
   talk at once lie over each other. */
const TAPE_BAR = 5;
function renderTape(box, items) {
  const old = box.querySelector('.tp-scroll'), wasEnd = !old || !box.dataset.last || old.dataset.end === '1', left = old ? old.scrollLeft : 0, topY = old ? old.scrollTop : 0;
  box.dataset.last = 'tape';
  box.className = 'st-clips tape';
  box.innerHTML = '';
  const lanes = new Map(), lane = (who, me) => {
    const k = me ? '' : who || 'Them';
    if (!lanes.has(k)) lanes.set(k, { who: me ? 'You' : k, face: me ? initialOf(myName, 'Y') : initialOf(k, 'T'), c: RING_COLORS[lanes.size % RING_COLORS.length], all: [], end: 0 });
    return lanes.get(k);
  };
  lane('', true);
  pulsePeople().forEach(p => { lane(p.who, p.me).c = p.c; });
  const oldest = replayLog.length >= REPLAY_LOG_MAX ? replayLog[replayLog.length - 1].t0 || 0 : 0;
  const all = [];
  talkSegs.forEach(s => {
    const c = s.t1 ? segClip(s) : null;
    if (c) s.had = true;
    if ((s.had && (!c || c.gone)) || s.t0 < oldest - 900) return;
    const bars = c && c.peaks && c.peaks.length ? Math.max(4, Math.min(SEG_BARS, Math.round(c.ms / SEG_MS))) : s.t1 ? Math.max(4, Math.min(SEG_BARS, Math.round((s.t1 - s.t0) / SEG_MS))) : 0;
    all.push({ t0: s.t0, t1: s.t1 || Date.now(), s, c, bars, w: s.t1 ? Math.max(44, bars * TAPE_BAR + 14) : 44, l: lane(c ? c.who : s.who, s.me) });
  });
  items.forEach(({ it, e }) => {
    if (it) all.push({ t0: it.at, t1: it.at, k: it.type, w: 40, it, l: lane(it.who, it.me) });
    else if (e && e.at > oldest) all.push({ t0: e.at, t1: e.at, k: e.k, w: 40, e, l: lane(e.who, e.me) });
  });
  all.sort((a, b) => a.t0 - b.t0);
  const times = [];
  let x = 0, last = null, end = 0;
  all.forEach(a => {
    const over = last && a.t0 < last.t1;
    let at = over ? last.x + (a.t0 - last.t0) / SEG_MS * TAPE_BAR : end + (end ? 8 : 0);
    if (!last || a.t0 - last.t1 > 60000) { if (last) at = end + 28; times.push([at, chatClock(a.t0)]); }
    a.x = Math.max(at, a.l.end ? a.l.end + 6 : 0);
    a.l.end = a.x + a.w;
    end = Math.max(end, a.l.end);
    a.l.all.push(a);
    if (!last || a.t1 >= last.t1) last = a;
  });
  const sc = wtMk('div', 'tp-scroll'), inn = wtMk('div', 'tp-in');
  inn.style.setProperty('--tw', Math.ceil(end + 16) + 'px');
  lanes.forEach(l => {
    const row = wtMk('div', 'tp-lane'), who = wtMk('b', 'tp-who', l.face), tr = wtMk('div', 'tp-track');
    row.style.setProperty('--c', l.c);
    who.setAttribute('aria-label', l.who);
    l.all.forEach(a => {
      const b = wtMk(a.c || a.k ? 'button' : 'span', 'tp-seg' + (a.k ? ' mark' : '') + (!a.s || a.s.t1 ? '' : ' live') + (a.c ? '' : a.s && a.s.t1 ? ' mute' : '') + (a.c && a.c.miss ? ' fresh' : '') + (a.c && a.c.n === clipOpen ? ' open' : '') + (a.c && replayingClip === a.c ? ' playing' : ''));
      b.style.left = a.x + 'px';
      if (a.s && a.s.t1 || a.k) b.style.width = a.w + 'px';
      if (a.k) {
        b.innerHTML = wtSvg(a.k);
        b.setAttribute('aria-label', a.e ? evText(a.e) : l.who + ': ' + (a.it.s || a.it.kind || 'a place'));
        b.onclick = () => { buzz(8); tapePick = a.e ? { e: a.e } : { it: a.it }; clipOpen = 0; renderClips(); };
      } else {
        const w = wtMk('span', 'st-wave');
        b.dataset.k = a.c ? 'n' + a.c.n : 'l' + a.t0 + a.s.key;
        if (a.bars) {
          const src = a.c && a.c.peaks && a.c.peaks.length ? a.c.peaks : a.s.lv.length ? a.s.lv : [0.25];
          for (let i = 0; i < a.bars; i++) { const bar = wtMk('i'); bar.style.height = barH(src[Math.floor(i / a.bars * src.length)]); w.append(bar); }
        } else { w.dataset.grow = '1'; segWave(w, a.s); }
        b.append(w);
        if (a.c) {
          b.dataset.f = 'p' + a.c.n;
          b.setAttribute('aria-label', 'Play ' + l.who + ', ' + Math.max(1, Math.round(a.c.ms / 1000)) + ' seconds' + (a.c.miss ? ', new' : ''));
          b.onclick = () => { tapePick = null; clipOpen = a.c.n; playClip('n' + a.c.n); renderClips(); };
        }
      }
      tr.append(b);
    });
    row.append(who, tr);
    inn.append(row);
  });
  const tm = wtMk('div', 'tp-times');
  times.forEach(([at, t]) => { const s = wtMk('span', null, t); s.style.left = at + 'px'; tm.append(s); });
  inn.append(tm);
  sc.append(inn);
  sc.addEventListener('scroll', () => { sc.dataset.end = sc.scrollWidth - sc.scrollLeft - sc.clientWidth < 40 ? '1' : '0'; }, { passive: true });
  box.append(sc);
  /* The piece that was tapped, under the tape. */
  const c = replayLog.find(v => v.n === clipOpen), t = tapePick;
  const card = c ? clipCard(c, !c.gone) : t && t.it && stg.chat.includes(t.it) ? chatRow(t.it) : t && t.e ? wtMk('div', 'pl-ev', evText(t.e)) : null;
  if (card) { const p = wtMk('div', 'tp-pick'); p.append(card); box.append(p); }
  sc.dataset.end = wasEnd ? '1' : '0';
  sc.scrollLeft = wasEnd ? sc.scrollWidth : left;
  sc.scrollTop = topY;
}
var tapePick = null;
document.querySelectorAll('#pulseView button').forEach(b => { b.onclick = () => pulseSet(b.dataset.v); });
if ($('btnPlayNew')) $('btnPlayNew').onclick = playNew;
document.addEventListener('visibilitychange', () => { if (!document.hidden) { segRun(); eqKick(); } });
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) { talkSegs = []; pulseEvs = []; tapePick = null; clipOpen = 0; eqLines.clear(); eqBand = []; segRun(); } });
/* Turned round or made smaller: still at the newest, if it was. */
if (window.ResizeObserver && $('stageClips')) {
  let low = true;
  const box = $('stageClips');
  box.addEventListener('scroll', () => { low = box.scrollHeight - box.scrollTop - box.clientHeight < 60; }, { passive: true });
  new ResizeObserver(() => { eqKick(); if (low && pulseView === 'stream') box.scrollTop = box.scrollHeight; const t = box.querySelector('.tp-scroll'); if (t && t.dataset.end === '1') t.scrollLeft = t.scrollWidth; }).observe(box);
}
function replyBind(b, c) {
  let at = 0;
  const tap = was => { buzz(10); replyPick(was ? null : c); };
  b.setAttribute('aria-pressed', String(replyTo === c));
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    if (clipHold || e.button > 0) return;
    e.preventDefault();
    const was = replyTo === c, id = e.pointerId, x = e.clientX, y = e.clientY;
    let talking = '', far = false;
    clipHold = true;
    if (replayingClip) playClip('n' + replayingClip.n);
    const t = setTimeout(() => { if (far) return; replyTo = c; talking = talkHeld(); b.classList.add('on'); if (feelKeys()) buzz(22); }, 180);
    const move = v => { if (v.pointerId === id && !talking && Math.hypot(v.clientX - x, v.clientY - y) > 14) far = true; };
    /* On the page, not the key: nothing may leave the microphone open. */
    const up = v => {
      if (v.pointerId !== undefined && v.pointerId !== id) return;
      clearTimeout(t);
      removeEventListener('pointermove', move, true);
      ['pointerup', 'pointercancel', 'blur'].forEach(n => removeEventListener(n, up, true));
      clipHold = false;
      at = Date.now();
      if (talking) { talkLetGo(talking, v.type); replyPick(null); } else if (!far && v.type === 'pointerup') tap(was);
      paintReplay();
    };
    addEventListener('pointermove', move, true);
    ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, up, true));
  });
  b.addEventListener('click', () => { if (Date.now() - at > 700) tap(replyTo === c); });
}
/* While a replay plays, its sound wave lights up as it goes. */
function clipProgress() {
  if (!replayEl || !replaying) return;
  const clip = replayingClip || (replaying === 'me' ? lastOwn : replaying === 'them' ? lastMsg : (msgBy.get(replaying) || lastMsg));
  if (clip) {
    const done = Math.min(1, (replayEl.currentTime * 1000) / clip.ms);
    document.querySelectorAll('#stageClips [data-k="n' + clip.n + '"] .st-wave').forEach(w => [...w.children].forEach((b, i, l) => b.classList.toggle('on', i / l.length <= done)));
  }
  requestAnimationFrame(clipProgress);
}

/* Share: a location goes to everyone and opens in their maps app. The
   rest are planned (see CLAUDE.md). */
function openShare(on) {
  if (!$('shareSheet')) return;
//#wifi
  if (on && $('shareInviteText')) $('shareInviteText').textContent = 'Add a person';
//#cell
  if (on && $('shareInviteText')) $('shareInviteText').textContent = (house ? 'Invite to ' + ((houseLoad() || {}).name || 'the group') : 'Invite someone');
//#both
  $('shareSheet').hidden = !on;
}
/* Share in the call bar (0.94 / 0.41) took the place of + Person: inviting
   is its first button. */
if ($('shareInvite')) $('shareInvite').onclick = () => {
  openShare(false);
//#wifi
  addPerson().catch(e => { toast(e.message || 'Could not add', 5000); cancelAdd(); });
//#cell
  if (house) { const h = houseLoad(); if (h && h.kind === 'friend') friendToGroup(h); else if (h) openGroupSheet(h.key); } else addPerson().catch(e => { toast(e.message || 'Could not add', 5000); cancelAdd(); });
//#both
};
if ($('btnStageShare')) $('btnStageShare').onclick = () => openShare(true);
if ($('btnShareClose')) $('btnShareClose').onclick = () => openShare(false);
if ($('shareSheet')) $('shareSheet').addEventListener('click', e => { if (e.target === $('shareSheet')) openShare(false); });
if ($('shareLoc')) $('shareLoc').onclick = () => {
  if (!anyLinkOpen()) { toast('Not linked'); return; }
  if (!navigator.geolocation) { pop('No location here', 'This phone cannot share where it is.', 'err'); return; }
  toast('Finding where you are…', 2500);
  navigator.geolocation.getCurrentPosition(p => {
    const lat = p.coords.latitude, lng = p.coords.longitude;
    sendAll({ t: 'loc', lat, lng, acc: Math.round(p.coords.accuracy || 0) });
    takeShared({ lat, lng }, 'You', true);
    openShare(false);
  }, err => {
    pop('Location not shared', err && err.code === 1 ? 'Girgir is not allowed to see your location. Allow it in the phone’s settings for Girgir, then try again.' : 'Could not find where you are. Try again outside or with Wi-Fi on.', 'err');
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
};
function takeShared(m, who, me) {
  const lat = Number(m.lat), lng = Number(m.lng);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
  if (!me) { buzz([0, 40, 60, 40]); toast('\u{1F4CD} ' + who + ' shared a location', 3000); }
  chatAdd({ type: 'loc', lat, lng, who: who || 'Someone', me: !!me });
  stageShow('chat', true);
}
if ($('btnPulseSize')) { $('btnPulseSize').onclick = () => setPulseBig(!pulseBig); setTimeout(() => setPulseBig(false), 0); }
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && ev.detail.up) { if (!stg.tab) stageShow('voice'); return; }
  if (pulseBig) setPulseBig(false);
  stg.notes = []; stg.shared = []; stg.frames = []; stg.tab = ''; stg.pinnedAt = 0;
  stg.chat = []; stg.incoming = {};
  if (typeof recSession !== 'undefined' && recSession) recStop();
});

/* ----- Pulse: chat, photos / videos / voice notes, recording ----- */

