/* ---------------- live session ---------------- */

function attachRemoteAnalyser() {
  const ctx = audio();
  if (!ctx || !remoteStream) return;
  try {
    remoteAnalyser = ctx.createAnalyser();
    remoteAnalyser.fftSize = 512;
    ctx.createMediaStreamSource(remoteStream).connect(remoteAnalyser);
  } catch (e) { remoteAnalyser = null; }
}

/* Remembers only which side you were on, so resuming puts each phone back on
   the right half of a fresh pairing. The old session itself cannot be
   restored - its codes die with the page. */
function rememberChannel() {
  try { localStorage.setItem(LAST_KEY, amOfferer ? 'O' : 'A'); } catch (e) {}
}

function forgetChannel() {
  try { localStorage.removeItem(LAST_KEY); } catch (e) {}
}

function initResume() {
  let last = '';
  try { last = localStorage.getItem(LAST_KEY) || ''; } catch (e) {}
  if (last !== 'O' && last !== 'A') return;
  ui.resumeText.textContent =
//#wifi
    'You were in a channel. Return puts this phone on standby \u2014 point the ' +
    'two phones at each other and they link up by themselves.';
//#cell
    'You were in a channel. Return makes a fresh invite to send them.';
//#both
  ui.resumeBar.hidden = false;
  ui.btnResume.onclick = () => {
    ui.resumeBar.hidden = true;
    standby().catch(e => toast(e.message || 'Could not start', 5000));
  };
  ui.btnResumeHide.onclick = () => { forgetChannel(); ui.resumeBar.hidden = true; };
}

function goLive() {
  rememberChannel();
//#cell
  lastCallKeep();
//#both
  channelUp = true;
//#cell
  if (pair) {
    pair.linked = true;
    clearTimeout(pair.referTimer);
    pair.referTimer = 0;
  }
//#both
  /* The Android app starts its call service on this (android-app/native.js). */
  document.dispatchEvent(new CustomEvent('girgir:channel', { detail: { up: true } }));
  armGuard();
  if (extras.length) afterGroupChange();
  else renderGroup();
  /* Linked: from here the microphone is held for the whole channel when
     staying linked in the background, otherwise only while talking. */
  micPolicy();
  if (liveUp()) return;
  stopScanner();
  show('live');
  firstLinkTip();
  setMode(mode);
  updateTalk();
  updateStatus();
  initVolume();
  initOutput();
//#wifi
  capBitrate(rangeBps());
//#cell
  capBitrate();
//#both
  if (longRange) sendCtl({ t: 'range', long: true });
  requestWakeLock();
  initMediaSession();
  setSessionState(true);
  startMeters();
}

function levelOf(analyser, buf) {
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128;
    sum += v * v;
  }
  return Math.sqrt(sum / buf.length);
}

/* The circles' rings. Fifteen pictures a second while someone talks, a look twice a second
   otherwise, nothing off screen: it ran sixty times a second all call long, which is
   what warmed the phone (30 December). `meterKick`: somebody started or stopped. */
let meterT = 0, meterOn = false;
function anyTalk() { return !!(live || remoteLive || extras.some(x => x.live) || onSet.size); }
function meterStep() {
  clearTimeout(meterT);
  if (!meterOn) return;
  if (!ui.views.live.hidden && !document.hidden) { try { updateRings(); } catch (e) { /* one bad frame must not stop the circles */ } }
  meterT = setTimeout(meterStep, document.hidden || napOn === 2 ? 2000 : !anyTalk() ? 500 : saverOn ? 250 : 66);
}
function meterKick() { if (meterOn) { clearTimeout(meterT); meterT = setTimeout(meterStep, 0); } }
document.addEventListener('visibilitychange', meterKick);
function startMeters() { meterOn = true; meterStep(); }

/* One at a time, and given back at once if the call ended or went to rest meanwhile. */
let wakeAsk = false;
function wakeWant() { return keepAwake && channelUp && !(napDeep() && appKeepsAlive); }
async function requestWakeLock() {
  if (wakeAsk || wakeLock || !navigator.wakeLock || !wakeWant()) return;
  wakeAsk = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (wakeWant()) {
      wakeLock = lock;
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
    } else lock.release().catch(() => {});
  } catch (e) { /* denied or unsupported */ }
  wakeAsk = false;
}

//#wifi
function hangUp() {
//#cell
/* byThem: they ended it (their goodbye came through the meeting point), so
   there is no goodbye to send back. */
function hangUp(byThem) {
  /* Whatever ends the call also stops their phone ringing. */
  if (ringOut) ringOutEnd('ended');
  hostRun++;
  if (house) { lastCallKeep(); houseStop(byThem !== true); }
  /* With a pairing the meeting point socket sleeps while the call is up, so
     the goodbye goes over the call too. */
  if (byThem !== true && pairLive() && pair.since) sendCtl({ t: 'end' });
  pairClose(byThem !== true);
  offerGen = answeredGen = 0;
//#both
  setLive(false);
  endGroup();
  releaseMic();
  stopHeartbeat();
  stopScanner();
  clearTimeout(standbyTimer);
  meterOn = false; clearTimeout(meterT);
  if (dc) { try { dc.close(); } catch (e) {} dc = null; }
  if (pc) { try { pc.close(); } catch (e) {} pc = null; }
//#wifi
  setLongRange(false, false);
//#cell
  setLongRange(DEFAULT_LONG, false);
  clearTimeout(referTimer);
  pendingHandler = pendingFilter = null;
  shownCode = '';
//#both
  if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
  remoteStream = null;
  remoteAnalyser = null;
  remoteLive = false;
//#cell
  lastCallKeep();
//#both
  peerName = '';
  peerAway = false;
  updateNames();
//#cell
  setTimeout(renderLastCall, 0);
//#both
  lastLost = lastRecv = null;
  ui.remoteAudio.srcObject = null;
  ui.codeText.value = '';
  ui.pasteText.value = '';
  ui.meterYou.style.width = '0%';
  ui.meterThem.style.width = '0%';
  ui.vBattThem.textContent = '—';
  ui.vNet.textContent = '—';
  forgetChannel();
  if (callKeyer) callKeyer.reset();
  openCallKeyer(false);
  ui.dropBar.hidden = true;
  setPill('idle', 'IDLE');
  show('setup');
  disarmGuard();
}

