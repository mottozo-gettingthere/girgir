/* ----- The voice link, tuned (Wi-Fi 1.00, 5G 0.47) -----
   Every link this page makes goes through here:
   - Opus with in-band repair (FEC: a lost packet is rebuilt from the next
     one) and silence-saving (DTX: almost nothing is sent between words,
     which saves battery and data and leaves room for the voice);
   - the voice marked as high priority, so the phone marks its packets as
     voice (DSCP "expedited") and Wi-Fi routers send them ahead of video and
     downloads (WMM voice queue). */
function opusTune(sdp) {
  const m = /a=rtpmap:(\d+) opus\/48000/i.exec(sdp);
  if (!m) return sdp;
  const pt = m[1];
  const re = new RegExp('a=fmtp:' + pt + ' ([^\\r\\n]*)');
  const want = { useinbandfec: '1', usedtx: '1', maxaveragebitrate: '40000' };
  if (re.test(sdp)) {
    return sdp.replace(re, (all, params) => {
      const p = {};
      params.split(';').map(s => s.trim()).filter(Boolean).forEach(kv => { const [k, v] = kv.split('='); p[k] = v; });
      Object.assign(p, want);
      return 'a=fmtp:' + pt + ' ' + Object.keys(p).map(k => p[k] === undefined ? k : k + '=' + p[k]).join(';');
    });
  }
  return sdp.replace(m[0], m[0] + '\r\na=fmtp:' + pt + ' useinbandfec=1;usedtx=1;maxaveragebitrate=40000');
}
function voicePriority(pcx) {
  try {
    pcx.getSenders().forEach(s => {
      if (!s.track || s.track.kind !== 'audio' || !s.getParameters || !s.setParameters) return;
      const prm = s.getParameters();
      if (!prm.encodings || !prm.encodings.length) return;
      if (prm.encodings.every(e => e.networkPriority === 'high' && e.priority === 'high')) return;
      prm.encodings.forEach(e => { e.priority = 'high'; e.networkPriority = 'high'; });
      s.setParameters(prm).catch(() => {});
    });
  } catch (e) { /* not supported here */ }
}
(function tuneLinks() {
  const P = window.RTCPeerConnection && window.RTCPeerConnection.prototype;
  if (!P || P.__girgirTuned) return;
  P.__girgirTuned = true;
  const setLocal = P.setLocalDescription;
  P.setLocalDescription = function (d) {
    const pcx = this;
    let args = arguments;
    if (d && typeof d.sdp === 'string' && (d.type === 'offer' || d.type === 'answer')) {
      try { args = [{ type: d.type, sdp: opusTune(d.sdp) }]; } catch (e) { /* keep as is */ }
    }
    const r = setLocal.apply(pcx, args);
    if (r && r.then) r.then(() => voicePriority(pcx), () => {});
    return r;
  };
  const replace = window.RTCRtpSender && window.RTCRtpSender.prototype.replaceTrack;
  if (replace) window.RTCRtpSender.prototype.replaceTrack = function () {
    const s = this;
    return replace.apply(s, arguments).then(v => {
      try {
        if (s.track && s.track.kind === 'audio') {
          const prm = s.getParameters();
          if (prm.encodings && prm.encodings.length && !prm.encodings.every(e => e.networkPriority === 'high')) {
            prm.encodings.forEach(e => { e.priority = 'high'; e.networkPriority = 'high'; });
            s.setParameters(prm).catch(() => {});
          }
        }
      } catch (e) { /* not supported */ }
      return v;
    });
  };
})();

/* ----- Voice effects only when they cannot spoil the call (1.00 / 0.47) -----
   Effects are for fun; talking comes first. While the battery saver is on,
   the battery is low, the link is weak (round trip over 300 ms or more than
   8% of the sound lost) or the group is big (over four others), the effects
   are greyed out and your voice goes out straight; the one you picked comes
   back by itself when things are good again. Checked every 4 s in a call;
   two bad checks to pause, three good ones to resume, so it never flickers. */
var fxBlock = '', fxBad = 0, fxGood = 0, fxTick = 0;
//#wifi
const fxLoss = new WeakMap();
//#both
async function fxLinkWeak() {
//#wifi
  const pcs = [];
  if (typeof pc !== 'undefined' && pc) pcs.push(pc);
  if (typeof extras !== 'undefined') extras.forEach(x => { if (x.pc) pcs.push(x.pc); });
  let weak = false;
  for (const p of pcs) {
    try {
      const rep = await p.getStats();
      let rtt = null, lost = null, recv = null;
      rep.forEach(r => {
        if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected) && typeof r.currentRoundTripTime === 'number') rtt = r.currentRoundTripTime * 1000;
        if (r.type === 'inbound-rtp' && r.kind === 'audio') { lost = r.packetsLost; recv = r.packetsReceived; }
      });
      let loss = 0;
      const last = fxLoss.get(p);
      if (lost != null && recv != null) {
        if (last) { const dL = Math.max(0, lost - last.l), dR = Math.max(0, recv - last.r); if (dL + dR > 50) loss = dL / (dL + dR); }
        fxLoss.set(p, { l: lost, r: recv });
//#cell
  const ps = callPcs();
  await Promise.all(ps.map(linkSample));
  linkTell(ps);
  return ps.some(p => { const q = linkQ.get(p); return q && ((q.rtt != null && q.rtt > 300) || q.in > 0.08); });
}

/* ----- Call quality (24 December) -----
   Every 4 s each link is measured: the round trip, how much of their sound
   is lost on the way here (in) and of ours on the way there (out, from the
   other phone's own reports). Four things follow from it:
   - theirs gets lost: this phone asks for it twice (Opus RED: a lost packet's
     sound arrives with the next one), by putting RED first in its own
     description (askTwice; friends and groups). Setting the codec on the
     sender is accepted by Chrome and does nothing, and a lower rate alone
     only made losses worse. Measured at 12% lost: 7.9% of the sound made up
     before, about 1% after. The usual limit then covers both copies;
   - the link is slow or choking: ours goes down to 16 kbps, once. Good for
     12 s: back to normal. Each link on its own, never above what Data saver
     or Long range allow;
   - weak for 8 s (at once when it is bad): "Weak signal" on the call screen,
     with whose side it is. A phone on a weak link times its own way to the
     meeting point; only the phone that finds it slow says "mine" (sig);
   - one line a minute in the log, and one for the whole call at its end. */
const linkQ = new Map();
let sigWeak = false, sigMine = false, sigProbing = false, sigSaid = 0, qLogAt = 0;
const sigPeers = {};
function callPcs() {
  return (pc ? [pc] : []).concat(extras.map(x => x.pc)).filter(p => p && p.connectionState !== 'closed');
}
async function linkSample(p) {
  if (p.connectionState !== 'connected') return;
  let q = linkQ.get(p);
  if (!q) linkQ.set(p, q = { rtt: null, in: 0, out: 0, l: null, r: null, good: 0, bad: 0, weak: false, bps: 0, n: 0, sumRtt: 0, sumIn: 0, sumOut: 0, maxIn: 0, weakN: 0, route: '' });
  try {
    const rep = await p.getStats();
    let rtt = null, lost = null, recv = null, out = null, lc = null, rc = null;
    rep.forEach(r => {
      if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)) {
        if (typeof r.currentRoundTripTime === 'number') rtt = r.currentRoundTripTime * 1000;
        lc = rep.get && rep.get(r.localCandidateId); rc = rep.get && rep.get(r.remoteCandidateId);
//#both
      }
//#wifi
      if ((rtt != null && rtt > 300) || loss > 0.08) weak = true;
    } catch (e) { /* closed */ }
//#cell
      if (r.type === 'inbound-rtp' && r.kind === 'audio') { lost = r.packetsLost; recv = r.packetsReceived; }
      if (r.type === 'remote-inbound-rtp' && r.kind === 'audio' && typeof r.fractionLost === 'number') out = r.fractionLost;
    });
    if (rtt != null) q.rtt = rtt;
    if (lc && rc) q.route = lc.candidateType === 'relay' || rc.candidateType === 'relay' ? 'relay' : 'direct';
    /* Too few packets in a quiet moment say nothing: wait for more. */
    if (lost != null && recv != null) {
      if (q.l == null || lost + recv < q.l + q.r) { q.l = lost; q.r = recv; }
      const dL = Math.max(0, lost - q.l), dR = Math.max(0, recv - q.r);
      if (dL + dR > 40) { q.in = dL / (dL + dR); q.l = lost; q.r = recv; }
    }
    q.out = out == null ? 0 : out;
    q.n++; q.sumRtt += q.rtt || 0; q.sumIn += q.in; q.sumOut += q.out; q.maxIn = Math.max(q.maxIn, q.in);
    const loss = Math.max(q.in, q.out), slow = (q.rtt || 0) > 900 || (q.out > 0.1 && q.rtt > 500);
    const bad = loss > 0.08 || (q.rtt || 0) > 600;
    if (bad) { q.bad++; q.good = 0; } else { q.good++; if (q.good >= 2) q.bad = 0; }
    if (q.bad >= 2 || loss > 0.2) q.weak = true;
    else if (q.good >= 2) q.weak = false;
    if (q.weak) q.weakN++;
    if (slow) linkSend(p, 16000);
    else if (q.good >= 3 || q.bps < 0) linkSend(p, 0);
    if (slow || (q.good >= 3 && q.in < 0.01)) askTwice(p, false);
    else if (q.in > 0.03) askTwice(p, true);
  } catch (e) { /* closed */ }
}
/* What a link sends: the usual rate, or this lower one while it struggles. */
function linkSend(p, bps) {
  const q = linkQ.get(p);
  if (!q || q.bps === bps) return;
  q.bps = bps;
  glog('quality', bps ? 'sending ' + bps / 1000 + ' kbps' : 'sending normally');
  linkRate(p, p === pc ? audioSender() : p.getSenders().find(s => s.track && s.track.kind === 'audio'));
}
function askTwice(p, on) {
  const x = extras.find(e => e.pc === p);
  if (!x || !!x.twice === on || (on && longRange) || !house || !(house.open || house.lan) || p.signalingState !== 'stable' || Date.now() - (x.reAt || 0) < 8000) return;
  if (!opusOnly(p, on)) return;
  x.twice = on;
  glog('quality', on ? 'their sound gets lost: asking for it twice' : 'asking for normal sound');
  houseReroute(x, true);
}
async function linkRate(p, sender) {
  if (!sender || !sender.getParameters) return;
  const q = linkQ.get(p);
  try {
    const prm = sender.getParameters();
    prm.encodings = (prm.encodings && prm.encodings.length) ? prm.encodings : [{}];
    const e = prm.encodings[0];
    e.maxBitrate = q && q.bps ? Math.min(q.bps, rangeBps()) : rangeBps();
    await sender.setParameters(prm);
  } catch (err) { if (q) q.bps = -1; /* asked again at the next check */ }
}
function linkTell(ps) {
  [...linkQ.keys()].forEach(p => { if (!ps.includes(p)) { linkSum(linkQ.get(p)); linkQ.delete(p); } });
  const weak = ps.some(p => { const q = linkQ.get(p); return q && q.weak; });
  if (weak !== sigWeak) { sigWeak = weak; glog('quality', weak ? 'weak signal' : 'signal good again'); if (!weak) sigMineSet(false); }
  if (weak) sigProbe();
  if (Date.now() - qLogAt > 60000 && ps.length) {
    qLogAt = Date.now();
    ps.forEach(p => { const q = linkQ.get(p); if (q && q.n) glog('quality', linkLine(q.rtt, q.in, q.out) + ' \u00b7 ' + q.route + ' \u00b7 ' + (lastNet.gen || lastNet.kind || 'network unknown')); });
//#both
  }
//#wifi
  return weak;
//#both
}
//#cell
function linkLine(rtt, a, b) { return Math.round(rtt || 0) + ' ms \u00b7 lost here ' + (a * 100).toFixed(1) + '% \u00b7 lost there ' + (b * 100).toFixed(1) + '%'; }
function linkSum(q) {
  if (q && q.n > 1) glog('quality', 'whole link: ' + linkLine(q.sumRtt / q.n, q.sumIn / q.n, q.sumOut / q.n) + ' \u00b7 worst ' + Math.round(q.maxIn * 100) + '% \u00b7 weak ' + Math.round(q.weakN / q.n * 100) + '% of the time');
}
function sigMineSet(on) {
  if (on === sigMine && !(on && Date.now() - sigSaid > 7000)) return;
  sigMine = on;
  sigSaid = Date.now();
  sendAll({ t: 'sig', w: on ? 1 : 0 });
}
/* Is it this phone? The quickest of three trips to the meeting point: slow
   or not at all means this phone's own connection. Straight over the same
   Wi-Fi the internet says nothing, so nobody is named. */
async function sigProbe() {
  if (sigProbing || sameWifi || !RELAY_ENDPOINT || (house && house.via === 'wifi')) return;
  sigProbing = true;
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const ab = new AbortController(), t0 = performance.now(), t = setTimeout(() => ab.abort(), 2500);
    try { await fetch(RELAY_ENDPOINT, { mode: 'no-cors', cache: 'no-store', signal: ab.signal }); best = Math.min(best, performance.now() - t0); } catch (e) { /* too slow, or no way there */ }
    clearTimeout(t);
  }
  sigProbing = false;
  if (sigWeak && channelUp) sigMineSet(best > 600);
}
function sigIn(id, on, who) { if (on) sigPeers[id] = { at: Date.now(), who }; else delete sigPeers[id]; }
/* For the call screen: '' when all is well. */
function sigNote() {
  if (!sigWeak) return '';
  if (sigMine) return '\u{1F4F6} Weak signal on your side';
  const them = Object.values(sigPeers).find(v => Date.now() - v.at < 20000);
  return '\u{1F4F6} Weak signal' + (them ? ' on ' + them.who + '\u{2019}s side' : '');
}
document.addEventListener('girgir:channel', ev => {
  if (!ev.detail || !ev.detail.up) linkQ.forEach(linkSum);
  linkQ.clear();
  sigWeak = sigMine = false;
  qLogAt = Date.now();
  Object.keys(sigPeers).forEach(k => delete sigPeers[k]);
});

//#both
/* Clear voice before low delay (owner, 1 December): on a weak link every
   incoming voice gets a deeper jitter buffer (about 0.2 s more delay, far
   fewer gaps and robotic patches); back to the normal buffer when the link is
   good again. The voice itself is sent at up to 40 kbps (above Chrome's
   usual 32) so the repair data does not eat into its clarity. */
var voiceBufDeep = false;
function voiceBuffer(deep) {
  if (deep === voiceBufDeep) return;
  voiceBufDeep = deep;
  glog('link', deep ? 'weak link: deeper buffer for a clear voice' : 'link good: normal buffer');
  const pcs = [];
  if (typeof pc !== 'undefined' && pc) pcs.push(pc);
  if (typeof extras !== 'undefined') extras.forEach(x => { if (x.pc) pcs.push(x.pc); });
  pcs.forEach(p => { try { p.getReceivers().forEach(r => { if (r.track && r.track.kind === 'audio' && 'jitterBufferTarget' in r) r.jitterBufferTarget = deep ? 220 : null; }); } catch (e) {} });
}
async function fxCheck() {
  if (++fxTick % 2) return;
  const weakNow = await fxLinkWeak();
  voiceBuffer(weakNow);
  let why = '';
  const batt = typeof myBattery !== 'undefined' && myBattery;
  if (window.girgirNativeVoice) why = 'new voice engine';
  else if (document.body.classList.contains('saver')) why = 'battery saver';
  else if (batt && batt.lvl <= 20 && !batt.chg) why = 'low battery';
  else if (loadLevel >= 2) why = 'phone busy';
  else if (weakNow) why = 'weak connection';
  if (why && why !== 'new voice engine' && fxForce) why = '';
  if (why) { fxGood = 0; if (++fxBad < 2 && !fxBlock) return; }
  else { fxBad = 0; if (fxBlock && ++fxGood < 3) return; }
  if (why === fxBlock) return;
  glog('effects', why ? 'voice effect paused: ' + why : 'voice effect back');
  fxBlock = why;
  if (typeof fxOpen !== 'undefined' && fxOpen) fxPaint();
  document.body.classList.toggle('fx-block', !!why);
  setVoice(voice);
  if (typeof sendProfileSoon === 'function') sendProfileSoon();
}
function fxReset() { fxForce = false; voiceBufDeep = false; fxBlock = ''; fxBad = fxGood = 0; document.body.classList.remove('fx-block'); loadLevel = 0; loadLag = 0; paintLoad(); }

