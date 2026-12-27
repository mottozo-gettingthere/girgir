/* ---------------- peer connection ---------------- */

function newPeer() {
//#wifi
  pc = new RTCPeerConnection({ iceServers: [], iceCandidatePoolSize: 0 });
//#cell
  pc = new RTCPeerConnection(iceConfig());
//#both
  pc.ontrack = ev => {
    remoteStream = ev.streams[0] || new MediaStream([ev.track]);
    ui.remoteAudio.srcObject = remoteStream;
    ui.remoteAudio.play().catch(() => {});
    attachRemoteAnalyser();
    if (extras.length) hubWire();
  };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState;
    if (s === 'connected') {
      clearTimeout(recoverTimer);
      clearTimeout(standbyTimer);
//#cell
      clearTimeout(referTimer);
//#both
      recovering = false;
      ui.dropBar.hidden = true;
      setPill('linked', 'LINKED');
      goLive();
    } else if (s === 'failed' || s === 'disconnected') {
//#cell
      if (pair) { pair.upSince = 0; meetWake(pair); }
//#both
      setPill('lost', s === 'failed' ? 'LOST' : 'DROPPED');
//#wifi
      /* Say so when the cause is known, instead of a bare LOST. */
      if (s === 'failed') localNetState().then(st => { if (st === 'denied') toast(LNA_BLOCKED, 12000); });
//#both
      scheduleRecovery();
//#cell
      /* A blip heals itself over the data channel. One that lasts, or a
         link that has failed outright, is when Girgir on Wi-Fi is the way
         to keep talking. */
      clearTimeout(referTimer);
      if (s === 'failed') referToWifi(DROP_TEXT());
      else referTimer = setTimeout(() => {
        if (pc && pc.connectionState !== 'connected') referToWifi(DROP_TEXT());
      }, REFER_AFTER_MS);
//#both
    }
  };
  return pc;
}

/* Opus only: smaller SDP, and no chance of falling back to a narrowband codec. */
//#cell
function opusFirst(codecs) {
  /* RED (each packet also carries the one before) only as a second choice:
     put first while sound gets lost (askTwice). */
  const opus = codecs.filter(c => /opus/i.test(c.mimeType));
  return opus.length ? opus.concat(codecs.filter(c => /\/red$/i.test(c.mimeType))) : [];
}
//#both
function preferOpus() {
  try {
    const caps = RTCRtpSender.getCapabilities('audio');
    if (!caps) return;
//#wifi
    const opus = caps.codecs.filter(c => /opus/i.test(c.mimeType));
//#cell
    const opus = opusFirst(caps.codecs);
//#both
    if (!opus.length) return;
    pc.getTransceivers().forEach(t => {
      const kind = (t.receiver && t.receiver.track && t.receiver.track.kind)
        || (t.sender && t.sender.track && t.sender.track.kind);
      if (kind === 'audio' && t.setCodecPreferences) t.setCodecPreferences(opus);
    });
  } catch (e) { /* not supported here */ }
}

/* Long range: a thinner voice stream for links that only carry a trickle,
   such as Wi-Fi HaLow at the edge of its reach. Measured in Chrome, a 12 kbps
   cap gives about 18 kbps of voice against about 32 kbps normally; packets
   stay at 50 a second, since browsers ignore a longer packet time here. It is
   a setting for this session only, and both phones follow whichever of them
   turns it on or off. */
/* 1.00 / 0.47 (owner: the clearest voice first): normal is 40 kbps; the
   Data saver setting gives 20 kbps; long range stays 12 kbps. */
const NORMAL_BPS = 40000;
const SAVER_BPS = 20000;
const LONG_BPS = 12000;
//#wifi
let longRange = false;
//#cell
/* Off by default since 0.47 (owner: clear voice first; Data saver in
   Settings halves the data). Was on: mobile data costs money and a weak signal carries
   less. Either phone can turn it off for both. */
const DEFAULT_LONG = false;
let longRange = DEFAULT_LONG;
//#both
function rangeBps() { return longRange ? LONG_BPS : dataSaverOn() ? SAVER_BPS : NORMAL_BPS; }
function setLongRange(on, tell) {
  longRange = on;
  ui.togRange.setAttribute('aria-pressed', String(on));
//#wifi
  if (pc) capBitrate(rangeBps());
//#cell
  if (pc) capBitrate();
//#both
  extras.forEach(extraBitrate);
  if (tell) sendAll({ t: 'range', long: on });
}

//#wifi
async function capBitrate(bps) {
  if (!pc) return;
//#cell
async function capBitrate() {
//#both
  /* The transceiver's sender, found even while the microphone is released
     and the sender has no track. */
//#wifi
  const sender = audioSender();
  if (!sender || !sender.getParameters) return;
  try {
    const p = sender.getParameters();
    p.encodings = (p.encodings && p.encodings.length) ? p.encodings : [{}];
    p.encodings[0].maxBitrate = bps;
    await sender.setParameters(p);
  } catch (e) { /* not supported here */ }
//#cell
  if (pc) await linkRate(pc, audioSender());
//#both
}

/* On a restart the state still reads 'complete' from the last time for a
   moment, while the new description has no address in it yet. Taking that for
   done sent an empty offer, and relinking never worked (24 December). */
function addressesIn(p) {
  return p.iceGatheringState === 'complete' && /a=candidate:/.test((p.localDescription || {}).sdp || '');
}
//#wifi
function gatheringDone(timeout = 2500) {
  if (addressesIn(pc)) return Promise.resolve();
//#cell
/* Enough to link with: one unanswered server or network must not hold up a
   call, which it did for the whole GATHER_MS each time (measured: the
   addresses were there after 0.2 s, the offer left after 5). With a relay on
   offer its address has to be in, as that is the way through strict networks. */
const GATHER_QUIET_MS = 450;
function addressesEnough(p) {
  const sdp = (p.localDescription || {}).sdp || '';
  const relay = ((p.getConfiguration && p.getConfiguration().iceServers) || []).some(v => /turns?:/.test([].concat(v.urls || []).join(' ')));
  return relay ? / typ relay/.test(sdp) : / typ srflx/.test(sdp);
}
function gatherWait(conn, timeout) {
  if (!conn || addressesIn(conn)) return Promise.resolve();
//#both
  return new Promise(resolve => {
//#wifi
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', check); resolve(); };
    const check = () => { if (addressesIn(pc)) done(); };
//#cell
    let quiet = 0;
    const done = () => {
      clearTimeout(t); clearTimeout(quiet);
      conn.removeEventListener('icegatheringstatechange', check);
      conn.removeEventListener('icecandidate', check);
      resolve();
    };
    const check = () => {
      if (addressesIn(conn)) { done(); return; }
      clearTimeout(quiet);
      if (addressesEnough(conn)) quiet = setTimeout(done, GATHER_QUIET_MS);
    };
//#both
    const t = setTimeout(done, timeout);
//#wifi
    pc.addEventListener('icegatheringstatechange', check);
//#cell
    conn.addEventListener('icegatheringstatechange', check);
    conn.addEventListener('icecandidate', check);
    check();
//#both
  });
}
//#cell
/* Held here: Cancel can drop the connection while this waits. */
function gatheringDone(timeout = GATHER_MS) { return gatherWait(pc, timeout); }

