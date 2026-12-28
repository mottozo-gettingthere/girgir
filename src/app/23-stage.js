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
  if (typeof cleanScreen !== 'undefined' && cleanScreen) {
    if (auto && !followOn()) return;
    /* Walkie is for talking: it stays while people do. */
    if (auto && tab === 'voice' && cleanMode === 'talk') return;
    if ((!cmodeOfTab(tab) && !(tab === 'fx' && !auto)) || tab === 'morse') tab = auto ? null : 'voice';
    if (!tab) return;
  }
  if (ui.views.live.classList.contains('morse-on')) tab = 'morse';
  if (auto && stg.tab && stg.tab !== tab && Date.now() - stg.pinnedAt < STAGE_PIN_MS) return;
  stg.tab = tab;
  document.querySelectorAll('.st-tab').forEach(b => {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
  });
  document.querySelectorAll('.st-pane').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  if (tab === 'voice') stageVoiceKick();
  if (tab === 'clips') { renderClips(); if ($('clipsDot')) $('clipsDot').hidden = true; }
  if (tab === 'chat') { renderChat(); if ($('chatDot')) $('chatDot').hidden = true; }
  if (tab === 'games' && typeof gameRender === 'function') gameRender();
  if ($('stageTitle')) $('stageTitle').textContent = 'PULSE \u00b7 ' + (STAGE_TITLES[tab] || '').toUpperCase() + (saverOn ? ' \u00b7 SAVER' : '');
  if (tab === 'music') stageMusicKick();
  if (tab === 'fx') fxPaint();
  else if (typeof fxOpen !== 'undefined' && fxOpen) { fxOpen = false; paintMode(); }
  if (tab === 'music' && typeof musicInsts === 'function') musicInsts();
  if (tab === 'music' && typeof loopTourOffer === 'function') setTimeout(() => loopTourOffer(), 700);
  if (typeof cleanScreen !== 'undefined' && cleanScreen && cmodeOfTab(tab) && cleanMode !== cmodeOfTab(tab)) { cleanMode = cmodeOfTab(tab); paintMode(); }
}
document.querySelectorAll('.st-tab').forEach(b => {
  b.onclick = () => { stg.pinnedAt = Date.now(); stageShow(b.dataset.tab); };
});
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
/* The Walkie screen (owner, 28 December; Clips among all the tools): the last ten
   messages like a chat, the newest by the thumb. A tap plays one and opens it:
   Reply, Save, Delete. The newest is open until another is picked. Hold Reply and
   it talks at once; tap it, and the Talk key says "Hold to reply". */
var clipOpen = 0, clipSig = '', clipHold = false;
const WT_IC = {
  play: '<path class="solid" d="M8 5.5v13l11-6.5z"/>', stop: '<rect class="solid" x="7" y="7" width="10" height="10" rx="2"/>',
  re: '<path d="M10 6L4 12l6 6M4 12h9a7 7 0 0 1 7 7"/>', save: '<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M5 20h14"/>', del: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'
};
function renderClips() {
  const box = $('stageClips');
  /* Never pull a key out from under the finger that holds it. */
  if (!box || clipHold) return;
  const list = replayLog.slice().reverse(), here = list.filter(c => !c.gone);
  const open = here.find(c => c.n === clipOpen) || here[here.length - 1];
  const sig = JSON.stringify([replayOn(), recSession ? Date.now() : 0, stg.recs.map(r => r.n), list.map(c => [c.n, c.ms, !!c.gone, !!c.fresh, !!c.peaks, c === open, replayingClip === c, replyTo === c])]);
  if (sig === clipSig && box.children.length) {
    box.querySelectorAll('.wt-msg time').forEach(t => { t.textContent = replayAge(Number(t.dataset.at)); });
    return;
  }
  const newest = here.length ? here[here.length - 1].n : 0, low = box.scrollHeight - box.scrollTop - box.clientHeight < 60 || box.dataset.last !== String(newest);
  const top = box.scrollTop, had = box.contains(document.activeElement) ? document.activeElement.dataset.f : '';
  box.dataset.last = newest;
  clipSig = sig;
  box.innerHTML = '';
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const svg = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + WT_IC[k] + '</svg>';
  recRows(box);
  list.forEach(c => {
    const on = replayingClip === c, me = !!c.me, name = me ? 'You' : (c.who || 'Them');
    const m = mk('div', 'wt-msg ' + (me ? 'me' : 'them') + (on ? ' playing' : '') + (c === open ? ' open' : '') + (replyTo === c ? ' picked' : ''));
    m.dataset.k = 'n' + c.n;
    if (c.gone) {
      m.classList.add('gone');
      const u = mk('button', 'wt-undo', 'Undo');
      u.onclick = () => clipKeep(c);
      m.append(mk('span', null, 'Deleted'), u);
      box.append(m);
      return;
    }
    const p = mk('button', 'wt-play');
    p.dataset.f = 'p' + c.n;
    p.setAttribute('aria-label', (on ? 'Stop ' : 'Play ') + name + ', ' + Math.max(1, Math.round(c.ms / 1000)) + ' seconds' + (c.fresh ? ', new' : ''));
    const ic = mk('span', 'wt-ic' + (c.fresh ? ' fresh' : ''));
    ic.innerHTML = svg(on ? 'stop' : 'play');
    const body = mk('span', 'wt-body'), head = mk('span', 'wt-head');
    if (c.re) body.append(mk('span', 'wt-re', '\u21a9 ' + c.re.who + ' \u00b7 ' + c.re.s + ' s'));
    const age = mk('time', null, replayAge(c.at)), nm = mk('b', null, name + (c.voice && c.voice !== 'off' ? ' ' + voiceInfo(c.voice).face : ''));
    nm.dir = 'auto';
    age.dataset.at = c.at;
    head.append(nm, age);
    const wave = mk('span', 'st-wave');
    (c.peaks || []).forEach((v, i) => { const bar = mk('i'); bar.style.height = Math.max(8, Math.round(v * 100)) + '%'; bar.dataset.i = i; wave.append(bar); });
    if (!c.peaks) clipPeaks(c);
    body.append(head, wave);
    p.append(ic, body, mk('small', null, Math.max(1, Math.round(c.ms / 1000)) + ' s'));
    p.onclick = () => { clipOpen = c.n; playClip('n' + c.n); renderClips(); };
    m.append(p);
    if (c === open) {
      const acts = mk('div', 'wt-acts');
      const act = (k, label, fn) => { const b = mk('button', 'wt-act ' + k); b.dataset.f = k + c.n; b.innerHTML = svg(k); b.append(mk('span', null, label)); if (fn) b.onclick = fn; acts.append(b); return b; };
      if (!me) replyBind(act('re', 'Reply'), c);
      act('save', 'Save', () => { const f = clipFile(c); saveBlob(f.blob, f.name); });
      act('del', 'Delete', () => { buzz(10); clipDelete(c); });
      m.append(acts);
    }
    box.append(m);
  });
  if (!box.children.length) {
    const e = mk('div', 'wt-none');
    e.innerHTML = barSvg('talk');
    e.append(mk('p', null, replayOn() ? 'The last ten messages wait here.' : 'Keeping messages is off.'));
    if (!replayOn()) { const b = mk('button', 'wt-undo', 'Turn on'); b.onclick = () => { $('togReplay').click(); renderClips(); }; e.append(b); }
    box.append(e);
  }
  box.scrollTop = low ? box.scrollHeight : top;
  if (had) { const f = box.querySelector('[data-f="' + had + '"]'); if (f) f.focus({ preventScroll: true }); }
}
/* Turned round or made smaller: still at the newest, if it was. */
if (window.ResizeObserver && $('stageClips')) {
  let low = true;
  const box = $('stageClips');
  box.addEventListener('scroll', () => { low = box.scrollHeight - box.scrollTop - box.clientHeight < 60; }, { passive: true });
  new ResizeObserver(() => { if (low) box.scrollTop = box.scrollHeight; }).observe(box);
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
  const row = clip && document.querySelector('.wt-msg[data-k="n' + clip.n + '"] .st-wave');
  if (clip && row) {
    const done = Math.min(1, (replayEl.currentTime * 1000) / clip.ms);
    row.querySelectorAll('i').forEach(b => b.classList.toggle('on', Number(b.dataset.i) / 48 <= done));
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
const STAGE_TITLES = { voice: 'Voices', morse: 'Morse', chat: 'Chat', clips: 'Walkie', music: 'Music', games: 'Games', fx: 'Effects', interp: 'Interpreter' };

