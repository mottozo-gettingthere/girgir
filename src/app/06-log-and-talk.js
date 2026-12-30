/* ----- The load light (1.00 / 0.47) -----
   How hard this phone is working to keep the call going, as a traffic
   light on the link line: green Easy, amber Busy, red Heavy. It counts what
   plays and runs at once (links, people talking together, your voice
   effect, replays, instruments and songs, recording, running in the
   background) and how late the page's own clock ticks (a late tick means
   the phone is struggling). Red pauses the voice effect (as a weak link
   does) and the replay recordings; nothing else is limited, so any number
   of people can use effects while the phone copes. */
var loadLevel = 0, loadScore = 0, loadLag = 0, loadParts = [], loadLagT = 0, loadLagAt = 0;
function loadLagProbe(on) {
  napClr(loadLagT); loadLagT = 0;
  if (!on) return;
  loadLagAt = performance.now();
  loadLagT = napInt(() => {
    const n = performance.now(), d = Math.max(0, n - loadLagAt - 500);
    loadLagAt = n;
    if (!document.hidden && !napOn && d < 5000) loadLag = loadLag * 0.7 + d * 0.3;
  }, 500, 5000);
}
function loadCheck() {
  const parts = [];
  let s = 0;
  const links = (typeof joinedExtras === 'function' ? joinedExtras().length : 0) + (typeof primaryUp === 'function' && primaryUp() ? 1 : 0);
  if (links) { s += links; parts.push(links + (links > 1 ? ' links' : ' link')); }
  const talkers = ui.groupRow ? ui.groupRow.querySelectorAll('.pp.talking:not(.me)').length : 0;
  if (talkers) { s += talkers * 3; parts.push(talkers + ' talking'); }
  if (live) { s += 1; parts.push('you talking'); }
  if (voice !== 'off') { s += /slowmo|scary/.test(voice) ? 3 : 2; parts.push('voice effect'); }
  if (typeof replayingClip !== 'undefined' && replayingClip || typeof replayEl !== 'undefined' && replayEl) { s += 1; parts.push('replay'); }
  if (typeof songRun !== 'undefined' && songRun) { s += 2; parts.push('song'); }
  if (typeof recSession !== 'undefined' && recSession) { s += 1; parts.push('recording'); }
  if (document.hidden) { s += 2; parts.push('in the background'); }
  let lv = s >= 16 ? 2 : s >= 10 ? 1 : 0;
  if (loadLag > 200 && !document.hidden) gdHotAt = Date.now();
  if (gdHot()) parts.push('a lot at once');
  const lagLv = gdHot() ? 2 : loadLag > 80 ? 1 : 0;
  if (lagLv) parts.push('phone slow (' + Math.round(loadLag) + ' ms late)');
  lv = Math.max(lv, lagLv);
  loadScore = s; loadParts = parts;
  if (lv !== loadLevel) { glog('load', ['easy', 'busy', 'heavy'][lv] + ': ' + parts.join(', ')); loadLevel = lv; }
  paintLoad();
}
function paintLoad() {
  const b = typeof $ === 'function' && $('loadLight');
  if (!b) return;
  const w = ['Easy', 'Busy', 'Heavy'][loadLevel];
  if (b.dataset.l !== String(loadLevel)) b.dataset.l = loadLevel;
  const t = b.querySelector('b');
  if (t && t.textContent !== w) t.textContent = w;
  b.title = 'Phone load: ' + w + (loadParts.length ? ' (' + loadParts.join(', ') + ')' : '') + (loadLevel === 2 ? '. Voice effects pause until it eases.' : '');
}
if (typeof $ === 'function' && $('loadLight')) $('loadLight').onclick = () => {
  const w = ['Easy: the phone copes well', 'Busy: a lot is going on', 'Heavy: voice effects paused until it eases'][loadLevel];
  toast('\u{1F6A6} ' + w + (loadParts.length ? '. ' + loadParts.join(' · ') : ''), 3500);
};
document.addEventListener('girgir:channel', ev => loadLagProbe(!!(ev.detail && ev.detail.up)));

/* ----- The log (1.00 / 0.47) -----
   What happened, for finding faults: sound repairs, the microphone's
   states, links coming and going, the load light, the voice effect pausing,
   phone calls, errors. Kept on this phone only (the last 300 lines, shared
   by both pages); Sound -> Copy log or Share log sends it to whoever you
   choose. No messages, names of files or what was said are kept. */
var glogLines = [], glogSaveT = 0;
try { glogLines = JSON.parse(localStorage.getItem('girgir-log') || '[]'); if (!Array.isArray(glogLines)) glogLines = []; } catch (e) { glogLines = []; }
function glog(kind, what) {
  glogLines.push([Date.now(), location.pathname.indexOf('/cell/') >= 0 ? 'I' : 'W', kind, String(what).slice(0, 240)]);
  if (glogLines.length > 300) glogLines.splice(0, glogLines.length - 300);
  clearTimeout(glogSaveT);
  glogSaveT = setTimeout(() => { try { localStorage.setItem('girgir-log', JSON.stringify(glogLines)); } catch (e) {} }, 1500);
}
function glogText() {
  const p = n => String(n).padStart(2, '0');
  const head = 'Girgir log · ' + (location.pathname.indexOf('/cell/') >= 0 ? 'Internet ' : 'No internet ') + APP_VERSION +
    (window.GIRGIR_NATIVE ? ' · app' : ' · website') + ' · ' + navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120) + '\n';
  return head + glogLines.map(([t, pg, k, w]) => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + ' ' + pg + ' ' + k + ': ' + w; }).join('\n');
}
window.addEventListener('error', e => glog('error', (e.message || 'error') + (e.lineno ? ' @' + e.lineno + ':' + e.colno : '')));
window.addEventListener('unhandledrejection', e => glog('error', 'promise: ' + ((e.reason && (e.reason.message || e.reason.name)) || e.reason)));
document.addEventListener('girgir:channel', ev => glog('link', ev.detail && ev.detail.up ? 'channel up' : 'channel down'));
document.addEventListener('girgir:phonecall', ev => glog('phone', ev.detail && ev.detail.active ? 'phone call: Girgir paused' : 'phone call over'));
document.addEventListener('visibilitychange', () => glog('screen', document.hidden ? 'left the screen' : 'back on screen'));
glog('start', 'page opened ' + APP_VERSION + (window.girgirNativeVoice ? ' · new voice engine' : ''));
window.girgirVoiceLog = s => glog('engine', s);
if (typeof $ === 'function' && $('btnLogCopy')) $('btnLogCopy').onclick = async () => {
  try { await navigator.clipboard.writeText(glogText()); toast('Log copied', 1800); } catch (e) { toast('Could not copy the log', 2000); }
};
if (typeof $ === 'function' && $('btnLogShare')) $('btnLogShare').onclick = async () => {
  const text = glogText();
  if (navigator.share) { try { await navigator.share({ title: 'Girgir log', text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Log copied: paste it in a message', 2500); } catch (e) { toast('Could not share the log', 2000); }
};
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) fxReset(); });

function setVoice(id) {
  voice = id;
  updateVoiceBtn();
  if (!micGainNode || !micDest) return;

  try { micGainNode.disconnect(); } catch (e) {}
  voiceNodes.forEach(n => {
    try { if (n.stop) n.stop(); } catch (e) {}
    try { n.disconnect(); } catch (e) {}
  });
  voiceNodes = [];
  slowCtl = null;
  clearTimeout(slowTailT);

  let head = micGainNode;
  if (id !== 'off' && !fxBlock) {
    const built = buildVoice(actx, id);
    if (built) {
      micGainNode.connect(built.input);
      head = built.output;
      voiceNodes = built.nodes;
      slowCtl = built.slow || null;
    }
  }
  head.connect(micDest);
  if (micAnalyser) head.connect(micAnalyser);
  /* Disconnecting the level node above also cut the stall check's tap; left
     cut, the check heard silence and dropped the voices (Wi-Fi 0.81-0.88). */
  if (micTap) micGainNode.connect(micTap);
  micHead = head;
  /* The disconnect above also cut the way into the calls. With no effect the
     head is the same node as before, so hubWire took it for still linked: any
     rewiring (a weak link pausing the effects) silenced this phone for the
     rest of the call (0.89 / 0.35 to 24 December). */
  if (hub) { hub.headLinked = null; hubWire(); }
}

function cycleVoice() {
  const i = VOICES.findIndex(v => v.id === voice);
  setVoice(VOICES[(i + 1) % VOICES.length].id);
}

/* ---------------- transmit gate ---------------- */

/* What leaves this phone: on while talking. Slow-mo keeps it open after
   you let go until the slowed words have all gone out (0.94 / 0.41). */
const SLOW_MAX = 120;
var slowCtl = null, slowTailT = 0;
function gateOut(on) {
  clearTimeout(slowTailT);
  const s = slowCtl;
  const shut = () => {
    if (micTrack) micTrack.enabled = live;
    if (hub && hub.headLinked) hub.micOut.gain.value = live ? 1 : 0;
    if (s && !live) { try { s.dly.delayTime.cancelScheduledValues(0); s.dly.delayTime.setValueAtTime(0, s.ctx.currentTime); } catch (e) {} s.t0 = 0; }
  };
  if (on) {
    if (micTrack) micTrack.enabled = true;
    if (hub && hub.headLinked) hub.micOut.gain.value = 1;
    if (s) {
      const t = s.ctx.currentTime, p = s.dly.delayTime;
      try { p.cancelScheduledValues(0); p.setValueAtTime(0, t); } catch (e) {}
      if (mode === 'hold') {
        /* The delay grows by (1 - speed) a second: the voice plays at speed. */
        const top = SLOW_MAX * 0.98;
        try { p.linearRampToValueAtTime(top, t + top / (1 - s.speed)); } catch (e) {}
        s.t0 = t;
      } else s.t0 = 0;
    }
    return;
  }
  if (s && s.t0) {
    /* Let what was said finish: talked for T, it takes T / speed to play. */
    const talked = s.ctx.currentTime - s.t0;
    const tail = Math.min(talked * (1 / s.speed - 1), SLOW_MAX * 0.98);
    if (tail > 0.05) { slowTailT = setTimeout(shut, tail * 1000 + 80); return; }
  }
  shut();
}
function setLive(on) {
  on = !!on;
//#cell
  if (on && !live && house) { const h = houseLoad(), s = h ? gdHushed('m:' + h.me) : 0; if (s) { toast('\u{1F507} The admin muted you for ' + gdFor(s), 2200); on = false; } }
//#both
  if (on && micOff) { if (!live) toast('Your microphone is off (Sound)', 1800); on = false; }
  if (on === live) return;
  const wasLive = live;
  live = on;
  if (window.girgirNativeVoice) window.girgirNativeVoice.talk(on);
  gateOut(on);
  if (on) {
    audio();
    leaveDirect();
    /* A microphone the phone paused is replaced first (0.96 / 0.43). */
    if (!micCheckOnPress()) {
      acquireMic()
        .then(() => { if (micTrack) micTrack.enabled = live; ownRecStart(); })
        .catch(() => toast(micBlockedText(), 5000))
        .finally(paintMicChip);
    }
    watchMic();
  } else {
    clearInterval(micWatch);
    ownRecStop(false);
    if (pc && pc.connectionState === 'connected') scheduleMicRelease();
  }
  syncDuck();
  if (typeof replySend === 'function') replySend(on);
  sendMicState();
  paintMicChip();
  if (on) buzz(12);
  setSessionState(on || mode === 'open');
  updateTalk();
  updateStatus();
}

/* What you say reaches the call through Web Audio (for the mic level and the
   voices). An iPhone can stop that graph - Safari suspends or interrupts the
   context, and some versions feed silence into a context made before the
   microphone opened - and then the other phone hears nothing while this one
   shows LIVE. So while live, check the graph is running and producing sound.
   If it stays dead for a few seconds while the microphone itself is fine,
   send the microphone straight to the call instead, for the rest of this
   page's life. Mic level and voices stop applying, and a toast says so. */
let micReopened = false, micDirect = false, micWatch = 0, micDeadSince = 0, micRetried = false, micGoDirectWhy = '', micTap = null;

function watchMic() {
  if (window.girgirNativeVoice) return; // the app's engine has the microphone
  clearInterval(micWatch);
  micDeadSince = 0;
  if (micDirect || !micDest || !micRawTrack) return;
  const tap = micTap || micAnalyser;
  const buf = tap ? new Float32Array(tap.fftSize) : null;
  micWatch = setInterval(() => {
    if (!live || micDirect) { clearInterval(micWatch); return; }
    let dead = !actx || actx.state !== 'running';
    if (dead && actx) actx.resume().catch(() => {});
    /* A real microphone never gives exact zeros, even in a silent room;
       a stalled graph gives nothing else. A level of 0 is a deliberate
       silence, so it is left alone. */
    if (!dead && buf && micGain > 0) {
      tap.getFloatTimeDomainData(buf);
      dead = buf.every(v => v === 0);
    }
    if (!dead) micReopened = false;
    if (!dead || !micRawTrack || micRawTrack.readyState !== 'live' || micRawTrack.muted) { micDeadSince = 0; return; }
    if (!micDeadSince) micDeadSince = Date.now();
    else if (Date.now() - micDeadSince > 2500) {
      /* First try a fresh connection from the microphone (a phone can leave
         the old one silent); only then send the microphone straight. */
      if (!micRetried && actx && actx.state === 'running' && micSource) {
        micRetried = true;
        micDeadSince = 0;
        try { micSource.disconnect(); } catch (e) {}
        try { micSource = actx.createMediaStreamSource(micRaw); micSource.connect(micInput()); } catch (e) {}
        return;
      }
      /* Then a new microphone: Android hands out a silent one when it is opened
         off screen or while a phone call is still ending. */
      if (!micReopened && actx && actx.state === 'running') {
        micReopened = true;
        micDeadSince = 0;
        renewMic('it gave only silence');
        return;
      }
      micGoDirectWhy = actx ? 'engine ' + actx.state : 'no engine';
      soundLog('voices paused (' + micGoDirectWhy + ')');
      micGoDirect();
    }
  }, 500);
}

function micGoDirect() {
  clearInterval(micWatch);
  micDirect = true;
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  micStream = micRaw;
  micTrack = micRawTrack;
  micTrack.enabled = live;
  const sender = audioSender();
  if (sender) sender.replaceTrack(micRawTrack).catch(() => {});
  if (extras.length) hubWire();
  /* Your plain voice goes out meanwhile; the engine is rebuilt at once so
     the voice effect comes back without anyone noticing (0.97 / 0.44). */
  paintEngine();
  setTimeout(() => { if (micDirect && audioRebuild('voices paused')) soundLog('voices back'); }, 400);
}

/* Back from sending the microphone straight: the next press tries the
   sound engine (voices, level) again, so a hiccup never lasts the call. */
function leaveDirect() {
  if (!micDirect || !micDest || !actx) return false;
  audio();
  if (actx.state !== 'running') return false;
  micDirect = false;
  micRetried = false;
  micStream = micDest.stream;
  micTrack = micStream.getAudioTracks()[0];
  micTrack.enabled = live;
  if (micIsOpen()) {
    try { micSource = actx.createMediaStreamSource(micRaw); micSource.connect(micInput()); } catch (e) {}
  }
  const sender = audioSender();
  if (sender) sender.replaceTrack(micTrack).catch(() => {});
  if (extras.length) hubWire();
  paintEngine();
  return true;
}
/* ----- keeping the sound engine healthy -----
   Everything Girgir sends and every level the circles show goes through one
   sound engine (the AudioContext). When a phone stalls it (switching to a
   headset, a call, a long time in the background), reopening Girgir fixed
   it because that builds a new one. This does the same in place, with the
   call kept up: a new engine, the microphone, voice, levels and every
   link's outgoing sound rewired to it. Run when the engine will not run,
   when the microphone's path or someone's level goes dead while they talk,
   when audio devices change, and from Sound -> Fix sound. */
var micProblem = '';
const soundEvents = [];
function soundLog(what) {
  if (typeof glog === 'function') glog('sound', what);
  soundEvents.unshift({ at: Date.now(), what });
  if (soundEvents.length > 12) soundEvents.length = 12;
  if (typeof paintHealth === 'function') paintHealth();
}
let profSoonT = 0;
function sendProfileSoon() {
  clearTimeout(profSoonT);
  profSoonT = setTimeout(() => { if (typeof sendProfile === 'function') { sendProfile(); renderGroup(); callNote(); } }, 300);
}
let rebuilding = false, lastRebuild = 0;
function audioRebuild(why, force) {
  if (rebuilding || (!force && Date.now() - lastRebuild < 8000)) return false;
  rebuilding = true;
  lastRebuild = Date.now();
  try {
    const old = actx;
    if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
    voiceNodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} });
    voiceNodes = [];
    hub = null;
    actx = null;
    graphReady = false;
    micGainNode = micAnalyser = micDest = micTap = micHead = null;
    micClean = micHiss = null;
    micDirect = false; micRetried = false; micDeadSince = 0;
    /* The plain-voice fallback gates the raw microphone itself; the engine
       needs it running (talking is gated further on). */
    if (micRawTrack) micRawTrack.enabled = true;
    remoteAnalyser = null;
    const ctx = audio();
    if (!ctx) return false;
    buildGraph();
    if (micIsOpen()) attachCapture();
    setVoice(voice);
    if (micTrack) micTrack.enabled = live;
    if (!extras.length) {
      const snd = audioSender();
      if (snd && micTrack) snd.replaceTrack(micTrack).catch(() => {});
    }
    attachRemoteAnalyser();
    extras.forEach(x => {
      x.in = null; x.src = null; x.srcStream = null; x.an = null;
      x.dest = ctx.createMediaStreamDestination();
      const tr = x.pc.getTransceivers().find(t => (t.sender.track && t.sender.track.kind === 'audio') || (t.receiver && t.receiver.track && t.receiver.track.kind === 'audio'));
      if (tr) tr.sender.replaceTrack(x.dest.stream.getAudioTracks()[0]).catch(() => {});
    });
    if (extras.length) hubWire();
    try { if (old && old.state !== 'closed') old.close(); } catch (e) {}
    soundLog('sound engine rebuilt (' + why + ')');
    paintEngine();
    return true;
  } catch (e) {
    soundLog('rebuild failed');
    return false;
  } finally {
    rebuilding = false;
  }
}
/* Every 2 s during a call: is the engine running, and do the levels of
   whoever says they are talking actually move? */
let healthTimer = 0, engineDownSince = 0;
const healthBuf = new Float32Array(512);
function deadAnalyser(an) {
  if (!an) return false;
  an.getFloatTimeDomainData(healthBuf);
  for (let i = 0; i < healthBuf.length; i++) if (healthBuf[i] !== 0) return false;
  return true;
}
/* The pictures' part of Energy saving (30d-rest.js; it was "Battery saver", Wi-Fi 0.99,
   5G 0.46): while the call rests, always with Max; with Auto after 10 minutes in a call, or on a
   battery of 30% or less that is not charging, the moving pictures stop
   (Pulse's voice picture, the circles' level rings, glows); sound and the
   buttons are untouched. Pulse's
   title says SAVER while it is on. */
var saverOn = false, callStartedAt = 0;
function saverCheck() {
  const low = myBattery && myBattery.lvl <= 30 && !myBattery.chg;
  if (channelUp && !callStartedAt) callStartedAt = Date.now();
  /* Red light: the decoration rests too, whatever the setting, until the phone keeps up. */
  const on = channelUp && (napOn || gdHot() || napPref === 'on' || (napPref === 'auto' && ((callStartedAt && Date.now() - callStartedAt > 600000) || !!low)));
  if (on === saverOn) return;
  saverOn = on;
  document.body.classList.toggle('saver', on);
  if (stg.tab) stageShow(stg.tab);
}
document.addEventListener('girgir:channel', ev => {
  callStartedAt = ev.detail && ev.detail.up ? Date.now() : 0;
  saverCheck();
});
