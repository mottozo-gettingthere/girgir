/* ---------------- battery ---------------- */

let myBattery = null;

async function initBattery() {
  if (!navigator.getBattery) { ui.vBattYou.textContent = '—'; return; }
  try {
    const b = await navigator.getBattery();
    const push = () => {
      myBattery = { lvl: Math.round(b.level * 100), chg: !!b.charging };
      ui.vBattYou.textContent = myBattery.lvl + '%' + (myBattery.chg ? '+' : '');
      ui.vBattYou.classList.toggle('bad', myBattery.lvl <= 15 && !myBattery.chg);
      ui.vBattYou.classList.toggle('warn', myBattery.lvl > 15 && myBattery.lvl <= 30 && !myBattery.chg);
      sendCtl({ t: 'stat', batt: myBattery });
    };
    b.addEventListener('levelchange', push);
    b.addEventListener('chargingchange', push);
    push();
  } catch (e) { ui.vBattYou.textContent = '—'; }
}

/* ---------------- control channel ---------------- */

function sendCtl(obj) {
  napNote(obj);
  if (dc && dc.readyState === 'open') {
    try { dc.send(JSON.stringify(obj)); return true; } catch (e) { /* channel closing, or too big for this browser */ }
  }
  return false;
}

function wireChannel(channel) {
  dc = channel;
  dc.onopen = () => {
    setPill('linked', 'LINKED');
    sendMicState();
    sendCtl({ t: 'name', name: myName });
    loopShare(o => sendCtl(o));
    sosShare(o => sendCtl(o));
    if (extras.length) sendGroup();
    if (myBattery) sendCtl({ t: 'stat', batt: myBattery });
    startHeartbeat();
  };
  dc.onclose = () => stopHeartbeat();
  dc.onmessage = ev => {
    lastHeard = Date.now();
//#cell
    /* Over mobile data a phone can go quiet (a tunnel, an iPhone in the
       background) and come back on the same link. Pick up where it was. */
    if (!hbTimer && pc && pc.connectionState === 'connected') {
      startHeartbeat();
      ui.dropBar.hidden = true;
      clearTimeout(referTimer);
      settlePill();
    }
//#both
    gdIn('p', ev.data, primaryMsg);
  };
}
/* What the first link says, once the guard (12b-guard.js) lets it through. */
function primaryMsg(m) {
    if (m.t === 'mic') {
      const spoke = remoteLive;
      remoteLive = !!m.live;
      if (spoke !== remoteLive) document.dispatchEvent(new CustomEvent('girgir:hearing', { detail: { on: remoteLive } }));
      /* "Over" is for whoever is listening, so the beep belongs here - on the
         phone that just stopped receiving - not on the talker's own handset. */
      peerTalker = cleanList(m.who);
      if (spoke && !remoteLive && rogerBeep) playRoger();
      updateStatus();
      if (extras.length) { sendMicState(); renderGroup(); }
    }
    else if (m.t === 'note') { noteGlow(primaryCircleId(m), String(m.k || '')); noteIn(m, cleanList(m.from) || peerName || 'They', primaryCircleId(m)); songHeard(m.s); }
    else if (m.t === 'noteoff') noteOff(m);
    else if (m.t === 'nbend') noteBend(m);
    else if (MUS_TYPES.has(m.t)) musMsg(m, primaryCircleId(m));
    else if (GAME_TYPES.has(m.t)) gameMsg(m);
    else if (m.t === 'song' || m.t === 'songstop') songMsg(m, cleanList(m.from) || peerName || 'They');
    else if (m.t === 'sos' || m.t === 'sosre') sosIn(m, cleanList(m.from) || peerName, primaryCircleId(m));
    else if (m.t === 'loc') takeShared(m, cleanList(m.from) || peerName || 'They');
    else if (m.t === 'trep') replyIn('p', m);
    else if (m.t === 'txt') takeText(m, cleanList(m.from) || peerName || 'They');
    else if (m.t === 'fstart' || m.t === 'fchunk' || m.t === 'fend') takeFile(m, cleanList(m.from) || peerName || 'They', m.from ? null : sendCtl);
    else if (m.t === 'fgo' || m.t === 'fgot') mediaAck(m);
    else if (m.t === 'prof') takeProfile(m, primaryCircleId(m));
    else if (m.t === 'avwant' || m.t === 'avpic') avMsg(m);
//#cell
    else if (m.t === 'sig') sigIn('p', !!m.w, peerName || 'the other');
//#both
    else if ((m.t === 'frq' || m.t === 'fra' || m.t === 'frk' || m.t === 'grpgo') && typeof friendMsg === 'function') friendMsg(m, primaryCircleId(m));
    else if (m.t === 'ping') {
      const lvl = typeof m.level === 'number' ? m.level : (m.urgent ? 1 : 0);
      nudgeCircle(primaryCircleId(m), false, lvl);
      receivePing(Math.max(0, Math.min(2, lvl)), cleanList(m.from) || (extras.length ? peerName : ''));
      pulseEv(lvl >= 2 ? 'alarm' : 'ping', cleanList(m.from) || peerName);
      sendCtl({ t: 'ack', id: m.id });
    }
    else if (m.t === 'name') {
      peerName = cleanName(m.name);
      renderGroup();
      if (extras.length) sendRoster();
    }
    else if (m.t === 'roster') { takeRoster(m); }
    else if (m.t === 'lv') { takeLevels(m); }
//#wifi
    else if (m.t === 'reoffer') { takeReoffer(m.sdp); }
//#cell
    else if (m.t === 'reoffer') { takeReoffer(m.sdp, m.gen | 0); }
//#both
    else if (m.t === 'ask-reoffer') { attemptRecovery(true); }
//#wifi
    else if (m.t === 'reanswer') { takeReanswer(m.sdp); }
//#cell
    else if (m.t === 'reanswer') { takeReanswer(m.sdp, m.gen | 0); }
    else if (m.t === 'end') {
      if (pairLive()) { toast((peerName || 'They') + ' ended the call', 5000); hangUp(true); return; }
    }
//#both
    else if (m.t === 'bye') {
      toast((peerName || 'They') + ' are re-pairing - tap Join channel', 8000);
    }
    else if (m.t === 'ack') { /* the sender's circle shows it */ }
    else if (m.t === 'group') { groupSize = Math.max(0, Math.min(99, m.size | 0)); updateNames(); }
    else if (m.t === 'removed') { toast('You were taken off the channel', 5000); hangUp(); return; }
    else if (m.t === 'range') {
      const on = !!m.long;
      if (on !== longRange) {
        setLongRange(on, extras.length > 0);
        hapTell(cleanList(m.from) || peerName, on ? 'turned on long range' : 'turned long range off', { em: '\u{1F4E1}', c: '#4fd6c0' });
      }
    }
    else if (m.t === 'mword' || m.t === 'mbreak' || m.t === 'mclear') {
      showShared(m, cleanList(m.from) || peerName || 'They');
    }
    else if (m.t === 'away' || m.t === 'back') { peerAway = m.t === 'away'; peerSleeps = peerAway && !!m.z; updateStatus(); }
    else if (m.t === 'hb') { sendCtl({ t: 'hbr', ts: m.ts }); }
    else if (m.t === 'hbr') { rtt = Math.round(performance.now() - m.ts); }
    else if (m.t === 'stat' && m.batt) {
      ui.vBattThem.textContent = m.batt.lvl + '%' + (m.batt.chg ? '+' : '');
      ui.vBattThem.classList.toggle('bad', m.batt.lvl <= 15 && !m.batt.chg);
      ui.vBattThem.classList.toggle('warn', m.batt.lvl > 15 && m.batt.lvl <= 30 && !m.batt.chg);
    }
    else if (GD_TYPES.has(m.t)) gdMsg('p', m);
    if (RELAY_TYPES.has(m.t)) relay('p', m);
}

/* A page that closes without saying goodbye leaves the data channel looking
   open from this side until it times out, which can take minutes. Silence is
   the reliable signal instead: nothing at all against a four-second heartbeat
   means the other app is gone, not merely quiet. */
const PEER_GONE_MS = 12000;

/* A phone in another app can be throttled or paused by its system, so its
   heartbeat stops while its connection is still perfectly alive: the
   browser keeps answering the network's own liveness checks, and the link
   would stay "connected". So silence alone no longer means gone. While the
   connection still reads connected, a quiet phone is given up to two
   minutes; one whose connection has actually dropped is gone after the
   usual twelve seconds. A phone that says it is going into another app
   ("away") is shown as such meanwhile. */
const AWAY_GRACE_MS = 120000;
let peerAway = false, peerSleeps = false;
function stillThere(p, heard) {
  return !!(p && p.connectionState === 'connected' && Date.now() - heard < AWAY_GRACE_MS);
}

/* Stay linked in the background: hold the microphone for the whole channel
   (nothing is sent unless you talk). On Android a page that is capturing is
   treated like a call and kept running; one that is not can be put to sleep
   as soon as you switch apps, which is what dropped links. Off brings back
   0.49's behaviour of freeing the microphone for other apps. */
let stayLinked = true;

/* In the Android app the call service (its "In a call" notification) keeps
   Girgir running, so the microphone is never held just to stay alive there:
   it opens only to talk, and other apps (calls, voice notes, the camera)
   can use it the rest of the time. */
const appKeepsAlive = !!window.GIRGIR_KEEPS_ALIVE;
/* With the floating talk button on, though, the microphone is kept ready
   during a link (muted until the button is held): Android does not let an
   app in the background start the microphone, so pressing the button from
   another app would send silence. A phone call still lets it go. */
function bubbleOn() { return !!(window.girgirBubbleOn && window.girgirBubbleOn()); }
/* In the app, leaving Girgir always frees the microphone (0.97 / 0.44: the
   floating button only opens Girgir); a web page has to keep it to stay
   alive ("Stay linked in the background"). */
function holdMicForBackground() { return !micYield && !appKeepsAlive && stayLinked; }
/* The iPhone's own call view (native.js): who is in the call, whether the sound
   still works, a repair, and its mute button (hands-free only: with push to
   talk the microphone is shut between talks anyway). */
window.girgirCallInfo = () => ({
  name: $('chanName').textContent.trim(),
  muted: mode === 'open' && openMuted,
  ok: !(micNeeded() && (!micRawTrack || micRawTrack.readyState !== 'live' || micRawTrack.muted)) && !(actx && actx.state !== 'running')
});
window.girgirSoundFix = why => soundFix(why);
document.addEventListener('girgir:sysmute', ev => {
  const on = !!(ev.detail && ev.detail.on);
  if (!channelUp || mode !== 'open' || on === openMuted) return;
  openMuted = on;
  setLive(!on); updateTalk(); sendProfileSoon();
});
document.addEventListener('girgir:bubble', () => { if (channelUp) micPolicy(); });

/* A phone call (ringing or talking) pauses Girgir: nothing is sent, nothing
   plays, the microphone is let go, and the others see this phone as away.
   It carries on when the phone call ends. (Android app only.) */
let phoneBusy = false;

/* The floating talk button and the phone button picked in Settings (Android
   app): held to talk, in any talk mode; Open mode is already live. */
document.addEventListener('girgir:ptt', ev => {
  if (!channelUp) return;
  const down = !!(ev.detail && ev.detail.down);
  if (mode === 'open') return;
  if (down) { audio(); setLive(true); } else setLive(false);
});
function micBlockedText() {
  return phoneBusy ? 'On a phone call. Girgir carries on when it ends.'
    : 'Microphone blocked. Allow it in site settings.';
}
function setIncomingMuted(on) {
  if (window.girgirNativeVoice) window.girgirNativeVoice.incoming(on);
  ui.remoteAudio.muted = on || speakerOff || gdVoiceOff('p');
  extras.forEach(x => { if (x.el) x.el.muted = on || speakerOff || gdVoiceOff(x); });
  /* The sound engine is not suspended (a phone may refuse to start it
     again, and then the voices and the circles stop): it is only muted. */
  if (!on) audio();
}
document.addEventListener('girgir:phonecall', ev => {
  const on = !!(ev.detail && ev.detail.active);
  if (on === phoneBusy) return;
  phoneBusy = on;
  if (prefGet('girgir-show-call', '0') === '1' && typeof sendProfileSoon === 'function') sendProfileSoon();
  if (on) {
    setLive(false);
    releaseMic();
    setIncomingMuted(true);
    if (channelUp) sendAll({ t: 'away' });
    return;
  }
  setIncomingMuted(false);
  if (!channelUp) return;
  sendAll({ t: 'back' });
  micPolicy();
  if (mode === 'open' && !openMuted) setLive(true);
  /* Owner: a phone call holds Girgir; afterwards a slim card in Pulse's look
     says it is back, with End as the other choice; nothing chosen = keep
     going (6 s). */
  timedCard('Back on Girgir', 'Phone call over', [{ label: 'Keep going', value: 'keep', primary: true }, { label: 'End', value: 'end' }], 6000, 'keep', true)
    .then(v => { glog('phone', 'after the call: ' + v); if (v === 'end' && channelUp) hangUp(); });
});

function startHeartbeat() {
  stopHeartbeat();
  lastHeard = Date.now();
  hbTimer = napInt(() => {
    if (lastHeard && Date.now() - lastHeard > PEER_GONE_MS && !stillThere(pc, lastHeard)) { peerGone(); return; }
    sendCtl({ t: 'hb', ts: performance.now() });
    if (myBattery) sendCtl({ t: 'stat', batt: myBattery });
  }, 4000, 10000);
  statsTimer = napInt(pollStats, 2000, 15000);
  pollStats();
}
function stopHeartbeat() {
  napClr(hbTimer);
  napClr(statsTimer);
  hbTimer = statsTimer = 0;
  ui.bars.dataset.q = '0';
  ui.vLink.textContent = '—';
}

/* ---------------- link quality ---------------- */

function scoreLink(rttMs, loss, jitterMs) {
  if (rttMs == null) return 0;
  if (rttMs > 260 || loss > 0.10 || jitterMs > 120) return 1;
  if (rttMs > 140 || loss > 0.04 || jitterMs > 60) return 2;
  if (rttMs > 70 || loss > 0.01 || jitterMs > 30) return 3;
  return 4;
}

async function pollStats() {
  if (!pc) return;
  let rttMs = null, lost = null, recv = null, jitterMs = 0;
  const cands = new Map();
  let localId = null, remoteId = null;
  try {
    const report = await pc.getStats();
    report.forEach(r => {
      if (r.type === 'local-candidate' || r.type === 'remote-candidate') cands.set(r.id, r);
      if (r.type === 'candidate-pair' && r.state === 'succeeded' &&
          (r.nominated || r.selected)) {
        localId = r.localCandidateId;
        remoteId = r.remoteCandidateId;
        if (typeof r.currentRoundTripTime === 'number') {
          rttMs = Math.round(r.currentRoundTripTime * 1000);
        }
      }
      if (r.type === 'inbound-rtp' && r.kind === 'audio') {
        lost = r.packetsLost;
        recv = r.packetsReceived;
        if (typeof r.jitter === 'number') jitterMs = r.jitter * 1000;
      }
    });
    /* getStats blanks candidate addresses until mic permission is granted,
       so fall back to the descriptions, which carry the same addresses. */
//#wifi
    const lc = cands.get(localId), rc = cands.get(remoteId);
    showNet(
      (lc && lc.address) || sdpHost(pc.localDescription && pc.localDescription.sdp),
      (rc && rc.address) || sdpHost(pc.remoteDescription && pc.remoteDescription.sdp));
//#cell
    showRoute(cands.get(localId), cands.get(remoteId));
//#both
  } catch (e) { /* stats unavailable */ }

  if (rttMs == null && rtt != null) rttMs = rtt;

  let loss = 0;
  if (lost != null && recv != null) {
    if (lastLost != null) {
      const dL = Math.max(0, lost - lastLost);
      const dR = Math.max(0, recv - lastRecv);
      if (dL + dR > 0) loss = dL / (dL + dR);
    }
    lastLost = lost;
    lastRecv = recv;
  }

  const q = scoreLink(rttMs, loss, jitterMs);
  ui.bars.dataset.q = String(q);
  ui.vLink.textContent = rttMs == null ? '—' : rttMs + 'ms ' + (loss * 100).toFixed(loss >= 0.01 ? 0 : 1) + '%';
  ui.vLink.classList.toggle('bad', q === 1);
  ui.vLink.classList.toggle('warn', q === 2 || q === 3);
}

/* No browser exposes the Wi-Fi name, so the subnet the two phones share is
   the closest honest answer to "are we on the same network?". */
function sdpHost(sdp) {
  if (!sdp) return null;
  const m = sdp.match(/a=candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ host/);
  return m ? m[1] : null;
}

//#cell
/* Over the internet the useful question is not which subnet but which way
   the voice goes: straight between the phones, or through the relay. */
function showRoute(lc, rc) {
  if (!lc || !rc) { ui.vNet.textContent = '\u2014'; ui.vNet.title = ''; return; }
  const relay = lc.candidateType === 'relay' || rc.candidateType === 'relay';
  const lan = lc.candidateType === 'host' && rc.candidateType === 'host';
  const net = lc.networkType && lc.networkType !== 'unknown' ? ' \u00b7 ' + lc.networkType : '';
  ui.vNet.textContent = (relay ? 'relay' : lan ? 'same Wi-Fi' : 'direct') + net;
  ui.vNet.title = (lc.protocol || '') + ' ' + lc.candidateType + ' \u25b8 ' + rc.candidateType;
  ui.vNet.classList.remove('warn');
}

//#both
function showNet(a, b) {
  if (!a || !b) { ui.vNet.textContent = '\u2014'; ui.vNet.title = ''; return; }
  ui.vNet.title = 'you ' + a + '  \u00b7  them ' + b;
  if (/\.local$/i.test(a) || /\.local$/i.test(b)) {
    ui.vNet.textContent = 'addresses hidden';
    ui.vNet.classList.remove('warn');
    return;
  }
  const pa = a.split('.'), pb = b.split('.');
  const sameLan = pa.length === 4 && pb.length === 4 &&
    pa[0] === pb[0] && pa[1] === pb[1] && pa[2] === pb[2];
  ui.vNet.textContent = sameLan
    ? pa.slice(0, 3).join('.') + '.x  \u00b7  ' + pa[3] + ' \u25b8 ' + pb[3]
    : a + ' \u25b8 ' + b;
  ui.vNet.classList.toggle('warn', !sameLan);
}

/* Tries the cheap repair first. While the control channel is alive the two
   sides renegotiate over it and nobody scans anything. Only a genuinely dead
   channel forces a fresh pairing, and a code cannot be reused for that - it
   carries one session's ICE credentials and DTLS fingerprint. */
async function relink() {
//#wifi
  if (pc && dc && dc.readyState === 'open') {
//#cell
  if (pc && ((dc && dc.readyState === 'open') || (pairLive() && pair.since))) {
//#both
    setPill('pairing', 'RELINKING');
    recovering = false;
    if (amOfferer) await attemptRecovery(true);
//#wifi
    else sendCtl({ t: 'ask-reoffer' });
//#cell
    else {
      sendCtl({ t: 'ask-reoffer' });
      if (pairLive()) meetSend(pair, { t: 'nudge' });
    }
//#both
    return;
  }

  await standby();
}

/* Drops everything that belonged to one session while keeping the microphone,
   so a fresh offer can be built on the spot. */
function teardownPeer() {
  stopHeartbeat();
  peerAway = false;
  lastHeard = 0;
  clearTimeout(recoverTimer);
  recovering = false;
//#cell
  offerGen = answeredGen = 0;
//#both
  if (dc) { try { dc.close(); } catch (e) {} dc = null; }
  if (pc) { try { pc.close(); } catch (e) {} pc = null; }
  remoteStream = null;
  remoteAnalyser = null;
  remoteLive = false;
  lastLost = lastRecv = null;
  ui.remoteAudio.srcObject = null;
  /* A member's view of the group came from this link. */
  roster = null;
  lvMap = {};
  renderGroup();
  ui.vBattThem.textContent = '\u2014';
  ui.vNet.textContent = '\u2014';
  ui.meterThem.style.width = '0%';
}

/* Android keeps a page alive in the background when it presents itself as an
   ongoing media session, and gives it a notification with controls. iOS
   accepts the metadata but still suspends the page, so this buys nothing
   there. */
/* Not on an iPhone or iPad: there it made GirGir look like music playing (owner,
   29 December). A call has no music card; the app shows a real call instead
   (CallsPlugin, native.js). */
function initMediaSession() {
  if (!('mediaSession' in navigator) || looksLikeIOS()) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'Voice channel',
      artist: 'Girgir',
      album: 'Offline'
    });
    navigator.mediaSession.setActionHandler('play', () => {
      if (mode === 'open') { openMuted = false; setLive(true); updateTalk(); sendProfileSoon(); }
    });
    navigator.mediaSession.setActionHandler('pause', () => {
      if (mode === 'open') { openMuted = true; setLive(false); updateTalk(); sendProfileSoon(); }
    });
  } catch (e) { /* older or partial implementation */ }
}

function setSessionState(playing) {
  if (!('mediaSession' in navigator) || looksLikeIOS()) return;
  try {
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  } catch (e) { /* ignore */ }
}

/* Android fires beforeinstallprompt, so installing is one tap from inside
   the page. iOS has no such event and no install API at all - WebKit has had
   the request open for years - so the best available there is pointing
   straight at the share sheet instead of letting people hunt for it. */
let installEvent = null;
//#wifi
let installFor5g = false;

/* Girgir 5G's "Install offline mode": say what this is and what to do, even
   before (or without) the browser offering its own install button. */
function showInstallFor5g() {
  ui.btnInstall.hidden = !installEvent;
  if (isStandalone() || alreadyInstalled()) {
    ui.installText.innerHTML = '<b>Offline mode is installed.</b> Go back to Girgir 5G.';
    ui.btnInstall.hidden = true;
  } else if (looksLikeIOS()) {
    ui.installText.innerHTML = '<b>Install offline mode:</b> tap <b>Share</b>, then ' +
      '<b>Add to Home Screen</b>. Then go back to Girgir 5G.';
  } else if (installEvent) {
    ui.installText.innerHTML = '<b>Install offline mode</b>, then go back to Girgir 5G.';
  } else {
    ui.installText.innerHTML = '<b>Install offline mode:</b> browser menu &rarr; ' +
      '<b>Install app</b> or <b>Add to Home screen</b>. Then go back to Girgir 5G.';
  }
  ui.installBar.hidden = false;
}
//#both

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true;
}

function markInstalled() {
  try { localStorage.setItem(INSTALLED_KEY, '1'); } catch (e) { /* blocked */ }
  ui.installBar.hidden = true;
}

function alreadyInstalled() {
  try { return localStorage.getItem(INSTALLED_KEY) === '1'; }
  catch (e) { return false; }
}

function initInstall() {
  /* Running from the home screen is proof it is installed, so record that
     now - a later visit in a browser tab then stays quiet. */
  if (isStandalone()) { markInstalled(); return; }
  if (alreadyInstalled()) return;
  if (looksLikeIOS()) {
    ui.installText.innerHTML =
      'Install it: tap <b>Share</b>, then <b>Add to Home Screen</b>. ' +
//#wifi
      'After that it opens from your home screen and needs no internet.';
//#cell
      'Do the same for Girgir (Wi-Fi), for when mobile data drops.';
//#both
    ui.installBar.hidden = false;
  }
}

/* The peer's name arrives over the data channel, so it is untrusted input:
   capped, stripped of control characters, and only ever written as text. */
/* Names can be any script or emoji, so they are counted and cut by what a
   reader sees as one character (a grapheme), never mid-emoji or mid-letter.
   Control characters go, and so do the direction overrides that could make
   a name display as something else; the joiners emoji and Arabic need stay. */
const segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter)
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function graphemes(v) {
  const s = String(v);
  return segmenter ? Array.from(segmenter.segment(s), x => x.segment) : Array.from(s);
}
function clipText(v, n, units = 96) {
  let g = graphemes(v).slice(0, n);
  while (g.length && g.join('').length > units) g.pop();
  return g.join('');
}
function cleanText(v) {
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim();
}
function cleanName(v) {
  return clipText(cleanText(v), 12, 64).trim();
}

function updateNames() {
  ui.labelYou.textContent = myName ? myName + ' (me)' : 'YOU';
  const people = joinedExtras();
  const first = (primaryUp() || !people.length) ? (peerName || 'THEM') : (people[0].name || 'THEM');
  const more = (primaryUp() ? people.length : Math.max(0, people.length - 1)) + Math.max(0, groupSize - 2);
  ui.labelThem.textContent = first + (more ? ' +' + more : '');
  ui.labelYou.title = myName ? myName + ' - you' : 'You';
  ui.labelThem.title = peerName ? peerName + ' - the other phone' : 'The other phone';
}

function setMyName(v, announce) {
  myName = cleanName(v);
  try {
    if (myName) localStorage.setItem(NAME_KEY, myName);
    else localStorage.removeItem(NAME_KEY);
  } catch (e) { /* storage blocked */ }
  updateNames();
  if (!ui.groupRow.hidden) renderGroup();
  if (announce) sendAll({ t: 'name', name: myName });
}

function loadName() {
  let stored = '';
  try { stored = localStorage.getItem(NAME_KEY) || ''; } catch (e) {}
  myName = cleanName(stored);
  ui.nameIn.value = myName;
  updateNames();
}

/* A dropped link usually means the network moved, not that anyone left. While
   the control channel is still up the two sides can renegotiate over it with
   no scanning at all - that is what an ICE restart is for. Only once that
   channel is gone does pairing have to start from scratch. */
/* A restart forced while the link is still up never changes connectionState,
   so onconnectionstatechange will not fire and nothing would clear the
   RELINKING pill. Settle it by hand once renegotiation finishes. */
function settlePill() {
  if (pc && pc.connectionState === 'connected') setPill('linked', 'LINKED');
}

/* The other app is gone for good, so there is nothing to renegotiate and no
   point waiting: this phone goes on standby by itself. */
function peerGone() {
  if (primaryLeftGroup()) return;
  stopHeartbeat();
  lastHeard = 0;
  if (!liveUp() && ui.views.code.hidden) return;
//#wifi
  ui.dropText.textContent = (peerName || 'They') +
    ' left the channel. Going on standby \u2014 point the two phones at each other.';
  ui.dropBar.hidden = false;
//#both
  setPill('lost', 'DROPPED');
//#wifi
  clearTimeout(standbyTimer);
  standbyTimer = setTimeout(() => { standby().catch(() => {}); }, 2500);
//#cell
  referToWifi((peerName || 'They') + ' left or lost signal. ' + DROP_HELP);
//#both
}

function scheduleRecovery() {
  clearTimeout(recoverTimer);
  recoverTimer = setTimeout(attemptRecovery, 2000);
}

async function attemptRecovery(force) {
  if (!pc || recovering) return;
  if (!force && pc.connectionState === 'connected') return;

//#wifi
  if (!dc || dc.readyState !== 'open') {
//#cell
  /* With a pairing, the meeting point carries the renegotiation when the
     call itself cannot. */
  if ((!dc || dc.readyState !== 'open') && !pairLive()) {
//#both
    if (primaryLeftGroup()) return;
    /* Nothing left to renegotiate over. Rather than asking for a decision,
       this phone goes on standby by itself - see standby() for why that is
       the whole procedure from here. */
//#wifi
    ui.dropText.textContent = (peerName || 'They') +
      ' left the channel. Going on standby \u2014 point the two phones at each other.';
    ui.dropBar.hidden = false;
    clearTimeout(standbyTimer);
    standbyTimer = setTimeout(() => {
      if (liveUp()) standby().catch(() => {});
    }, 4000);
//#cell
    referToWifi(DROP_TEXT());
    return;
  }
  /* Only one side may re-offer, or the two offers collide. The other one
     asks for it through the meeting point, in case the offering phone has
     not noticed the drop yet. */
  if (!amOfferer) {
    if (pairLive() && pair.since) meetSend(pair, { t: 'nudge' });
//#both
    return;
  }
//#wifi
  /* Only one side may re-offer, or the two offers collide. */
  if (!amOfferer) return;
//#both

  recovering = true;
  setPill('pairing', 'RELINKING');
  try {
    /* Safari reveals this phone's address only while it is capturing. */
    await acquireMic().catch(() => {});
    if (!live) scheduleMicRelease();
//#cell
    /* A restart may outlive the relay credentials it started with. */
    await refreshRelay();
    try { pc.setConfiguration(iceConfig()); } catch (e) { /* keep the old set */ }
//#both
    await pc.setLocalDescription(await pc.createOffer({ iceRestart: true }));
    await gatheringDone();
//#wifi
    sendCtl({ t: 'reoffer', sdp: localOnly(pc.localDescription.sdp) });
//#cell
    const gen = ++offerGen;
    const sdp = localOnly(pc.localDescription.sdp);
    sendCtl({ t: 'reoffer', sdp, gen });
    if (pairLive()) { pair.lastOffer = Date.now(); meetSend(pair, { t: 'offer', gen, sdp }); }
//#both
    /* If no reply comes back the flag would latch and block every later
       attempt, including the one that notices the peer has gone. */
    setTimeout(() => {
      if (recovering && pc && pc.connectionState !== 'connected') recovering = false;
    }, 8000);
  } catch (e) {
    recovering = false;
    toast('Could not relink by itself - tap Relink', 6000);
  }
}

//#wifi
async function takeReoffer(sdp) {
//#cell
async function takeReoffer(sdp, gen) {
//#both
  if (!pc) return;
//#cell
  if (gen) {
    if (gen <= answeredGen) return;
    answeredGen = gen;
  }
//#both
  recovering = true;
  setPill('pairing', 'RELINKING');
  try {
    await acquireMic().catch(() => {});
    if (!live) scheduleMicRelease();
    await pc.setRemoteDescription({ type: 'offer', sdp: localOnly(sdp) });
    await pc.setLocalDescription(await pc.createAnswer());
    await gatheringDone();
//#wifi
    sendCtl({ t: 'reanswer', sdp: localOnly(pc.localDescription.sdp) });
//#cell
    const answer = localOnly(pc.localDescription.sdp);
    sendCtl({ t: 'reanswer', sdp: answer, gen });
    if (gen && pairLive()) meetSend(pair, { t: 'answer', gen, sdp: answer });
//#both
  } catch (e) {
    toast('Could not relink by itself - tap Relink', 6000);
  }
  recovering = false;
  settlePill();
}

//#wifi
async function takeReanswer(sdp) {
//#cell
async function takeReanswer(sdp, gen) {
//#both
  if (!pc) return;
//#cell
  /* The same answer can come twice, and an old one can come late. */
  if (gen && gen !== offerGen) return;
  if (pc.signalingState !== 'have-local-offer') return;
//#both
  try { await pc.setRemoteDescription({ type: 'answer', sdp: localOnly(sdp) }); }
  catch (e) { toast('Could not relink by itself - tap Relink', 6000); }
  recovering = false;
  settlePill();
}

/* The installed build is whatever this script says it is. version.json is
   fetched past the service worker, so it reports what the site serves now
   rather than what was cached - otherwise the app could only ever confirm its
   own version to itself. */
function showUpdate(latest) {
  verUpShow('Update to ' + verText(latest));
}

/* Updates are a small button beside the version at the bottom of the start
   screen, never a card that sits over everything. */
function verUpShow(text) {
  const b = $('verUp');
  if (!b) return;
  b.textContent = text;
  b.disabled = false;
  b.onclick = () => applyUpdate();
  b.hidden = false;
}

async function checkVersion() {
  ui.verNow.textContent = verText(APP_VERSION);
  /* In the app the pages come with the app, and updates come as a whole
     new app (its own card). The website's check would compare against files
     it cannot replace, and nag for ever. */
  if (window.GIRGIR_NATIVE) { ui.verLatest.textContent = ''; ui.updateBar.hidden = true; return; }
  if (!navigator.onLine) { ui.verLatest.textContent = ' \u00b7 offline'; return null; }
  try {
    const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const data = await res.json();
    const latest = Number(data && data.version);
    if (!latest) return null;
    if (latest > APP_VERSION) {
      ui.verLatest.textContent = ' \u00b7 ' + verText(latest) + ' available';
      ui.verLatest.className = 'stale';
      showUpdate(latest);
    } else {
      ui.verLatest.textContent = ' \u00b7 up to date';
      ui.verLatest.className = '';
    }
    return latest;
  } catch (e) {
    ui.verLatest.textContent = ' \u00b7 could not check';
  }
  return null;
}

/* The small refresh beside the version: check now. A newer version shows
   the Update button; otherwise a little "✓ Latest" box fades away. (In the
   app, native.js checks the app's releases instead.) */
function verNote(text, bad) {
  const n = $('verNote');
  if (!n) return;
  n.textContent = text;
  n.classList.toggle('bad', !!bad);
  n.hidden = false;
  n.classList.remove('show');
  void n.offsetWidth;
  n.classList.add('show');
  clearTimeout(verNote.t);
  verNote.t = setTimeout(() => { n.hidden = true; n.classList.remove('show'); }, 2800);
}
if ($('verCheck') && !window.GIRGIR_NATIVE) $('verCheck').onclick = async () => {
  const b = $('verCheck');
  if (b.classList.contains('spin')) return;
  b.classList.add('spin');
  const latest = await checkVersion();
  b.classList.remove('spin');
  if (latest == null) verNote(navigator.onLine === false ? 'Offline' : 'Could not check', true);
  else if (latest <= APP_VERSION) verNote('\u2713 Latest');
};

/* Clearing the caches and dropping the worker is the only way to be certain
   the new files land rather than being served from the old set. */
async function applyUpdate() {
  try { sessionStorage.setItem(NEWS_ASKED, '1'); } catch (e) { /* no storage */ }
  ui.btnUpdate.disabled = true;
  ui.updateText.textContent = 'Updating\u2026';
  if ($('verUp')) { $('verUp').disabled = true; $('verUp').textContent = 'Updating\u2026'; }
  /* The new worker brings every file fresh with it. Dropping the old one is
     the last resort: it also ends this phone's ring address. */
  if (applyUpdate.again || !(await freshWorker())) await dropOwnCaches();
  location.reload();
}
/* Fetches the new version in the background and waits until it is in charge. */
async function freshWorker() {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;
    await reg.update();
    const sw = reg.installing || reg.waiting;
    if (!sw) return !!reg.active;
    return await new Promise(res => {
      const t = setTimeout(() => res(false), 25000);
      const see = () => {
        if (sw.state !== 'activated' && sw.state !== 'redundant') return;
        clearTimeout(t);
        res(sw.state === 'activated');
      };
      sw.addEventListener('statechange', see);
      see();
    });
  } catch (e) { return false; }
}
/* The website updates by itself (27 December: the iPhone's Home Screen app
   stays open for days and only looked when it was started). It looks again
   each time it comes back on screen, at most every 10 minutes, and moves to
   the new version only on a quiet start screen: no call, no card, no typing,
   no finger in the last seconds. Otherwise the small Update button waits.
   Each version is tried by itself once in 30 minutes, so it cannot loop. */
var autoUpAt = 0, autoUpSeen = 0, autoUpTouch = 0, autoUpBusy = false;
function quietNow() {
  const a = document.activeElement;
  return !document.hidden && !channelUp && !pc && !ui.views.setup.hidden && !timedNow && Date.now() - autoUpTouch > 2500 &&
//#wifi
    !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !document.querySelector('.sheet:not([hidden]):not(.ios-card), .ios-card.copied, .phone:not([hidden]), .wn-tour, #agree:not([hidden])');
//#cell
    !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !document.querySelector('.sheet:not([hidden]):not(.ios-card), .ios-card.copied, .phone:not([hidden]), .wn-tour, #agree:not([hidden])') && !house && !ringIn && !ringOut;
//#both
}
async function autoUpdate() {
  if (window.GIRGIR_NATIVE || !autoUpSeen || autoUpSeen <= APP_VERSION || autoUpBusy || !navigator.onLine) return;
  let last = {};
//#wifi
  try { last = JSON.parse(localStorage.getItem('girgir-update-auto') || '{}') || {}; } catch (e) {}
//#cell
  try { last = JSON.parse(localStorage.getItem(OWN_PREFIX + 'autoup') || '{}') || {}; } catch (e) {}
//#both
  applyUpdate.again = last.v === autoUpSeen;
  if (applyUpdate.again && Date.now() - last.at < 30 * 60000) return;
  if (!quietNow()) return;
  autoUpBusy = true;
//#wifi
  try { localStorage.setItem('girgir-update-auto', JSON.stringify({ v: autoUpSeen, at: Date.now() })); } catch (e) { autoUpBusy = false; return; }
//#cell
  try { localStorage.setItem(OWN_PREFIX + 'autoup', JSON.stringify({ v: autoUpSeen, at: Date.now() })); } catch (e) { autoUpBusy = false; return; }
//#both
  const ok = await freshWorker();
  autoUpBusy = false;
  /* Something may have started meanwhile: the button does it later. */
  if (ok && quietNow()) { glog('update', 'by itself to ' + verText(autoUpSeen)); location.reload(); }
}
async function autoUpLook(now) {
  if (window.GIRGIR_NATIVE || document.hidden) return;
  if (!now && Date.now() - autoUpAt < 10 * 60000) { autoUpdate(); return; }
  autoUpAt = Date.now();
  const latest = await checkVersion();
  if (latest) autoUpSeen = latest;
  setTimeout(autoUpdate, 600);
}
document.addEventListener('pointerdown', () => { autoUpTouch = Date.now(); }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(autoUpLook, 1500); });
document.addEventListener('girgir:channel', ev => { if (ev.detail && !ev.detail.up) setTimeout(autoUpLook, 6000); });

function watchWorkerUpdates() {
  if (!navigator.serviceWorker) return;
  navigator.serviceWorker.getRegistration().then(reg => {
    if (!reg) return;
    reg.update().catch(() => {});
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      if (!sw) return;
      sw.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller && !window.GIRGIR_NATIVE) {
          verUpShow('Update now');
        }
      });
    });
  }).catch(() => {});
}

function receivePing(level, who) {
  const ms = playPing(level);
  ui.flash.classList.toggle('urgent', level >= 1);
  ui.flash.classList.toggle('alarm', level >= 2);
  ui.flash.hidden = true;
  void ui.flash.offsetWidth;
  ui.flash.hidden = false;
  setTimeout(() => { ui.flash.hidden = true; }, Math.max(level >= 2 ? 1700 : 540, ms));
  if (level >= 2) toast((who ? who + ': ' : '') + 'SOS', 3000);
  else hapTell(who || peerName, level ? 'pinged you: urgent!' : 'pinged you', { em: level ? '\u{1F6A8}' : '\u{1F514}', c: level ? '#f2a93b' : '#4fd6c0', go: 'Ping back', at: 1, run: pingOne });
}

let lastPingAt = 0;
function sendPing(level) {
  const now = Date.now();
  /* The alarm is deliberate, so it is allowed to jump the rate limit. */
  if (level < 2 && now - lastPingAt < 900) return false;
  lastPingAt = now;
  if (!anyLinkOpen()) { toast('Not linked'); return false; }
  sendAll({ t: 'ping', level: level, urgent: level >= 1, id: ++pingSeq });
//#cell
  pingAsleep();
//#both
  playSent();
  buzz(level >= 2 ? [0, 90, 60, 90, 60, 90, 60, 300] : level === 1 ? [0, 60, 50, 60] : 25);
  ui.ping.classList.add('sent');
  setTimeout(() => ui.ping.classList.remove('sent'), 400);
  if (level === 0) pingRipple();
  ui.ping.classList.remove('nudge');
  void ui.ping.offsetWidth;
  ui.ping.classList.add('nudge');
  setTimeout(() => ui.ping.classList.remove('nudge'), 700);
  nudgeCircle('', true, level);
  pulseEv(level >= 2 ? 'alarm' : 'ping', 'You', true);
  if (level >= 2) sosStart();
  return true;
}
/* Ping's own sign (owner, 28 December: "change ping icon, because it has some
   functions and sos"): a siren with a ray for each strength, mint a ping, amber
   urgent, red SOS. A bell stays where a tap is all there is (Contacts). */
const SIREN = '<path class="sn-top" d="M7 17v-4a5 5 0 0 1 10 0v4"/><path d="M5 17h14v3.5H5z"/><path class="sn-1" d="M5.8 7.7 4 5.9"/><path class="sn-2" d="M12 5V2.5"/><path class="sn-3" d="M18.2 7.7 20 5.9"/>';
const sirenSvg = '<svg class="siren" viewBox="0 0 24 24" aria-hidden="true">' + SIREN + '</svg>';
/* Held: what went, and the count down to the SOS, said where no thumb is (holdSay),
   so nobody sends one by mistake. */
var pingTipT = [];
function pingTipOff(ms) {
  pingTipT.forEach(clearTimeout);
  pingTipT = ms ? [setTimeout(() => { holdSayOff(); sosFullOff(); }, ms)] : [];
  if (!ms) { holdSayOff(); sosFullOff(); }
}
/* The last ten seconds take the whole screen, the same one on every screen and every
   phone (owner, 29 December: the closing edges were "ugly like being trapped in a
   room .. make it more functional"): the seconds in a ring, who gets it, and what
   goes with it. Let go early and it stops. Held 11 seconds or more it was meant:
   letting go then asks Send or Cancel, and with no answer for 30 seconds it goes
   by itself. It is dark to the edges, so a bar the phone keeps on top (an iPad's)
   looks like part of it. */
const SOS_AUTO_S = 30;
var sosFullEl = null, sosAskT = 0;
function sosFull() {
  let el = sosFullEl;
  if (el) return el;
  el = sosFullEl = sosMk('div', 'sos-full');
  el.innerHTML = '<div class="sf-top"><div class="sf-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle class="go" cx="60" cy="60" r="54" pathLength="100"/></svg><b>SOS</b><i></i></div></div>' +
    '<div class="sf-low"><p class="sf-say" role="status"></p><div class="sf-to"></div><div class="sf-with"></div><div class="sf-keys" hidden></div></div>';
  const to = el.querySelector('.sf-to'), others = (circlePeople() || [{ name: peerName }]).filter(p => !p.me && !p.away);
  others.slice(0, 5).forEach((p, i) => {
    const d = sosMk('span', 'sf-p'), f = sosMk('i'), av = avOf(p), n = sosMk('span', '', p.name || 'Them');
    f.style.setProperty('--c', av.c >= 0 ? AV_COLORS[av.c] : RING_COLORS[(p.ci != null ? p.ci : i + 1) % RING_COLORS.length]);
    avInto(f, av, p.name || '', nameFontOf(p));
    n.dir = 'auto';
    d.append(f, n);
    to.append(d);
  });
  if (others.length > 5) to.append(sosMk('span', 'sf-p sf-more', '+' + (others.length - 5)));
  const o = sosSaved(), w = el.querySelector('.sf-with');
  if (o.loc) w.append(sosMk('span', '', '\u{1F4CD} Location'));
  if (o.blood) w.append(sosMk('span', '', '\u{1FA78} ' + sosBlood(o.blood)));
  if (SOS_FIELDS.some(([k]) => o[k])) w.append(sosMk('span', '', '\u{1FA7A} Health'));
  if (o.cp) w.append(sosMk('span', '', '\u{1F4DE} ' + (o.cn || 'Who to call')));
  document.body.append(el);
  void el.offsetWidth;
  el.classList.add('in');
  return el;
}
/* n seconds left of `of`: the number, and the ring filled that far. */
function sosCount(n, of, say) {
  const el = sosFull(), i = el.querySelector('.sf-ring i'), t = el.querySelector('.sf-say');
  i.textContent = n;
  i.style.animation = 'none'; void i.offsetWidth; i.style.animation = '';
  el.querySelector('.go').style.strokeDashoffset = 100 * (n - 1) / of;
  if (t.textContent !== say) t.textContent = say;
  return el;
}
function sosFullOff(word) {
  const el = sosFullEl;
  clearInterval(sosAskT);
  sosAskT = 0;
  if (!el) return;
  sosFullEl = null;
  if (word) { el.classList.add('stopped'); el.querySelector('.sf-say').textContent = word; el.querySelector('.sf-keys').hidden = true; }
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, word ? 700 : 0);
}
function pingHoldOn(b) {
  if (sosAskT) return;
  pingTipT.forEach(clearTimeout);
  holdSayOff();
  if (!anyLinkOpen()) return;
  pingTipT = [setTimeout(() => holdSay(b, sirenSvg, 'Urgent ping', 'urgent'), 560)].concat([10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => setTimeout(() => {
    buzz(n === 10 ? [0, 60, 60, 60] : 8);
    if (n === 10) holdSayOff();
    sosCount(n, 10, n * 1000 > ALARM_HOLD_MS - SOS_ASK_MS ? 'Let go to stop' : 'Keep holding to send');
  }, ALARM_HOLD_MS - n * 1000)));
}
/* Let go: stopped, or, after 11 seconds, Send or Cancel. */
function pingLet(b, send, held) {
  if (sosAskT || !sosFullEl || held >= ALARM_HOLD_MS) return false;
  pingTipT.forEach(clearTimeout);
  pingTipT = [];
  if (held < SOS_ASK_MS) { buzz([0, 20, 60, 20]); sosFullOff('Stopped'); return true; }
  const el = sosFull(), keys = el.querySelector('.sf-keys'), go = sosMk('button', 'sf-go', 'Send now'), no = sosMk('button', 'sf-no', 'Cancel');
  const end = Date.now() + SOS_AUTO_S * 1000, up = Date.now();
  let last = 0;
  const fire = () => { if (send(2)) pingSos(b); else sosFullOff('Not linked'); };
  /* The finger that lets go, or a second one still tapping, must not answer. */
  go.onclick = () => { if (Date.now() - up > 600) { clearInterval(sosAskT); sosAskT = 0; fire(); } };
  no.onclick = () => { if (Date.now() - up > 600) { buzz(12); sosFullOff('Cancelled'); } };
  keys.append(no, go);
  keys.hidden = false;
  el.classList.add('ask');
  const tick = () => {
    const n = Math.ceil((end - Date.now()) / 1000);
    if (n > 0) { if (n !== last) { last = n; sosCount(n, SOS_AUTO_S, 'Sends by itself unless you cancel'); if (n % 5 === 0 || n < 5) buzz(n < 5 ? 25 : 12); } return; }
    /* Between two links (leaving Wi-Fi): it goes the moment someone is there again. */
    if (!anyLinkOpen()) { el.querySelector('.sf-say').textContent = 'Linking again, then it goes'; return; }
    clearInterval(sosAskT);
    sosAskT = 0;
    fire();
  };
  sosAskT = setInterval(tick, 200);
  tick();
  return true;
}
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) { pingTipOff(0); sosFullOff(); } });
/* Ten quick taps: someone who cannot hold can still send it; asked once. */
function pingAskSos(b, send) {
  sosFullOff();
  if (!anyLinkOpen()) return;
  /* A moment later, or the finger lifting would answer it. */
  setTimeout(async () => {
    const ask = timedCard('Send an SOS?', 'It rings loudly on every phone in the call.', [{ label: 'No', value: false }, { label: 'Yes, send SOS', value: true, primary: true }], 10000, false);
    /* Still tapping fast: those taps must not answer it either. */
    const w = document.querySelector('.timed-sheet');
    if (w) { w.style.pointerEvents = 'none'; setTimeout(() => { w.style.pointerEvents = ''; }, 700); }
    const yes = await ask;
    if (yes && send(2)) pingSos(b);
  }, 250);
}
function pingSos(b) {
  if (!anyLinkOpen()) return;
  const el = sosFull();
  el.classList.remove('ask');
  el.classList.add('sent');
  el.querySelector('.sf-ring i').innerHTML = sirenSvg;
  el.querySelector('.sf-say').textContent = 'SOS sent';
  el.querySelector('.sf-keys').hidden = true;
  pingTipOff(1200);
  b.classList.add('sos');
  setTimeout(() => b.classList.remove('sos'), 1600);
}
/* Every ping key (28 December): one tap pings, and its sign swings. */
function bellSwing(b) {
  b.classList.remove('rang');
  void b.offsetWidth;
  b.classList.add('rang');
}
/* A ping key with all three strengths, as on the old Ping pad: a tap, held for
   half a second an urgent one, held fifteen seconds the SOS (the last ten count down on the whole screen); a ring fills round
   it meanwhile. send(level) answers whether it went. */
function pingBind(b, send) {
  let id = null, t1 = 0, t2 = 0, sent = false, at = 0;
  const go = level => { if (b.offsetParent && send(level)) { bellSwing(b); if (level > 1) pingSos(b); } };
  const off = () => { clearTimeout(t1); clearTimeout(t2); b.classList.remove('holding', 'urgent'); };
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    if (id != null || e.button > 0 || sosAskT) return;
    e.preventDefault();
    id = e.pointerId;
    at = Date.now();
    sent = false;
    try { b.setPointerCapture(id); } catch (err) {}
    b.classList.add('holding');
    pingHoldOn(b);
    t1 = setTimeout(() => { sent = true; b.classList.add('urgent'); go(1); }, 550);
    t2 = setTimeout(() => { off(); go(2); }, ALARM_HOLD_MS);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, e => {
    if (id == null || e.pointerId !== id) return;
    id = null;
    const held = Date.now() - at;
    at = Date.now();
    off();
    if (pingLet(b, send, held)) return;
    if (!sosAskT && !b.classList.contains('sos')) pingTipOff(sent ? 500 : 0);
    const r = b.getBoundingClientRect();
    if (t === 'pointerup' && !sent && e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) go(0);
  }));
  /* A keyboard or a screen reader: no finger came with it. */
  b.addEventListener('click', () => { if (Date.now() - at > 700) go(0); });
}
/* One person in the call, from the strip on their circle. `one`: a phone
   that passes messages on keeps this one to itself. */
function pingOne(id) {
  const now = Date.now();
  if (now - lastPingAt < 900) return;
  lastPingAt = now;
  if (!reactTo(id, { t: 'ping', level: 0, urgent: false, one: 1, id: ++pingSeq })) { toast('Could not reach them just now'); return; }
  playSent();
  buzz(25);
  nudgeCircle(id);
}
if ($('btnBandPing')) pingBind($('btnBandPing'), level => { audio(); return sendPing(level); });

