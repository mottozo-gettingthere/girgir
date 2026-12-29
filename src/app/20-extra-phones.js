/* ----- audio: one mix per link ----- */

function hubWire() {
  if (!extras.length) { hubStop(); return; }
  const ctx = audio();
  if (!ctx) return;
  if (!hub) {
    hub = {
      micStream: null, micSrc: null, micOut: ctx.createGain(),
      pStream: null, pSrc: null, pIn: ctx.createGain(),
      pDest: ctx.createMediaStreamDestination()
    };
  }
  const feed = (stream, holder, srcKey, streamKey, into) => {
    if (holder[streamKey] === stream) return;
    if (holder[srcKey]) { try { holder[srcKey].disconnect(); } catch (e) {} }
    holder[srcKey] = null;
    holder[streamKey] = stream;
    if (stream && stream.getAudioTracks().length) {
      try {
        holder[srcKey] = ctx.createMediaStreamSource(stream);
        holder[srcKey].connect(into);
      } catch (e) { holder[srcKey] = null; }
    }
  };
  /* The outgoing microphone stream is muted while this phone is not live, so
     taking it as the hub's microphone keeps the talk button in charge. */
  /* This phone's voice goes in node to node, not round through a stream
     (engine -> stream -> engine went silent on Android now and then), and a
     gate opens it only while talking. Sending the raw microphone (direct),
     the track itself is the gate. */
  if (micDest && !micDirect && micHead) {
    if (hub.micSrc) { try { hub.micSrc.disconnect(); } catch (e) {} hub.micSrc = null; hub.micStream = null; }
    if (hub.headLinked !== micHead) { try { micHead.connect(hub.micOut); } catch (e) {} hub.headLinked = micHead; }
    hub.micOut.gain.value = live ? 1 : 0;
  } else {
    hub.headLinked = null;
    hub.micOut.gain.value = 1;
    feed(micStream, hub, 'micSrc', 'micStream', hub.micOut);
  }
  feed(remoteStream, hub, 'pSrc', 'pStream', hub.pIn);
  extras.forEach(x => {
    if (!x.in) x.in = ctx.createGain();
    feed(x.stream, x, 'src', 'srcStream', x.in);
  });

  const inputs = [{ key: 'p', node: hub.pIn }].concat(extras.map(x => ({ key: x, node: x.in })));
  const outputs = [{ key: 'p', dest: hub.pDest }].concat(extras.map(x => ({ key: x, dest: x.dest })));
  [hub.micOut].concat(inputs.map(i => i.node)).forEach(n => { try { n.disconnect(); } catch (e) {} });
  outputs.forEach(o => {
    hub.micOut.connect(o.dest);
//#wifi
    inputs.forEach(i => { if (i.key !== o.key) i.node.connect(o.dest); });
//#cell
    /* In a household every phone links to every other, so nothing is
       passed on: each phone sends only its own voice. */
    if (!house) inputs.forEach(i => { if (i.key !== o.key) i.node.connect(o.dest); });
//#both
  });
  if (remoteAnalyser) extras.forEach(x => x.in.connect(remoteAnalyser));
  /* One analyser per voice, for the rings. */
  if (!hub.pAn) { hub.pAn = ctx.createAnalyser(); hub.pAn.fftSize = 512; }
  hub.pIn.connect(hub.pAn);
  extras.forEach(x => {
    if (!x.an) { x.an = ctx.createAnalyser(); x.an.fftSize = 512; }
    x.in.connect(x.an);
  });

  const sender = audioSender();
  const mixed = hub.pDest.stream.getAudioTracks()[0];
  if (sender && sender.track !== mixed) sender.replaceTrack(mixed).catch(() => {});
}

function hubStop() {
  if (!hub) return;
  [hub.micSrc, hub.micOut, hub.pSrc, hub.pIn].forEach(n => { if (n) { try { n.disconnect(); } catch (e) {} } });
  hub = null;
  /* Back to sending the microphone itself, as a two-phone link always has. */
  const sender = audioSender();
  if (sender && micTrack && micTrack.readyState === 'live') sender.replaceTrack(micTrack).catch(() => {});
}

function extraBitrate(x) {
//#wifi
  const sender = x.pc.getSenders().find(s => s.track && s.track.kind === 'audio');
  if (!sender || !sender.getParameters) return;
  try {
    const p = sender.getParameters();
    p.encodings = (p.encodings && p.encodings.length) ? p.encodings : [{}];
    p.encodings[0].maxBitrate = rangeBps();
    sender.setParameters(p).catch(() => {});
  } catch (e) { /* not supported here */ }
//#cell
  linkRate(x.pc, x.pc.getSenders().find(s => s.track && s.track.kind === 'audio'));
//#both
}

/* All incoming sound off for a moment (a tone, half duplex, the speaker key); one muted
   person is apart from that. */
var incomingOff = false;
function syncExtrasOutput() {
  extras.forEach(x => {
    if (!x.el) return;
    x.el.muted = incomingOff || gdVoiceOff(x);
    if (volumeWorks) x.el.volume = volume / 100;
    if (ui.outSel.value && typeof x.el.setSinkId === 'function' && !ui.outSel.hidden) {
      x.el.setSinkId(ui.outSel.value).catch(() => {});
    }
  });
}

/* ----- links to the extra phones ----- */

//#wifi
function gathered(p, timeout = 2500) {
  if (addressesIn(p)) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => { clearTimeout(t); p.removeEventListener('icegatheringstatechange', check); resolve(); };
    const check = () => { if (addressesIn(p)) finish(); };
    const t = setTimeout(finish, timeout);
    p.addEventListener('icegatheringstatechange', check);
  });
}
//#cell
function gathered(p, timeout = GATHER_MS) { return gatherWait(p, timeout); }
//#both

//#wifi
function opusOnly(p) {
//#cell
function opusOnly(p, twice) {
//#both
  try {
    const caps = RTCRtpSender.getCapabilities('audio');
//#wifi
    const opus = caps ? caps.codecs.filter(c => /opus/i.test(c.mimeType)) : [];
    if (!opus.length) return;
    p.getTransceivers().forEach(t => { if (t.setCodecPreferences) t.setCodecPreferences(opus); });
  } catch (e) { /* not supported here */ }
//#cell
    const opus = caps ? opusFirst(caps.codecs) : [];
    if (!opus.length || (twice && opus.length < 2)) return false;
    if (twice) opus.reverse();
    p.getTransceivers().forEach(t => { if (t.setCodecPreferences && t.receiver.track.kind === 'audio') t.setCodecPreferences(opus); });
    return true;
  } catch (e) { return false; /* not supported here */ }
//#both
}

function makeExtra(offerer) {
  const ctx = audio();
//#wifi
  const p = new RTCPeerConnection({ iceServers: [], iceCandidatePoolSize: 0 });
//#cell
  /* A household linking over the Wi-Fi with no internet: no servers to
     wait for, the phones' own addresses are all there is. */
  const offline = house && !house.open && house.lan;
  const p = new RTCPeerConnection(offline ? { iceServers: [] } : iceConfig());
//#both
  const x = {
    id: ++extraSeq, pc: p, dc: null, offerer, joined: false, name: '', talker: '',
    live: false, stream: null, src: null, srcStream: null, in: null, el: null,
    dest: ctx.createMediaStreamDestination(), lastHeard: Date.now(),
    dropTimer: 0, restarting: false, code: ''
  };
  const out = x.dest.stream;
  p.addTrack(out.getAudioTracks()[0], out);
  p.ontrack = ev => {
    x.stream = ev.streams[0] || new MediaStream([ev.track]);
    /* Playing it is how this phone hears them; Chrome also feeds a remote
       stream into Web Audio only while a media element holds it. */
    if (!x.el) {
      x.el = new Audio();
      x.el.autoplay = true;
      x.el.setAttribute('playsinline', '');
    }
    x.el.srcObject = x.stream;
    x.el.play().catch(() => {});
    syncExtrasOutput();
    hubWire();
  };
  p.onconnectionstatechange = () => extraState(x);
  if (offerer) {
    x.dc = p.createDataChannel('ctl', { ordered: true });
    wireExtra(x);
  } else {
    p.ondatachannel = ev => { x.dc = ev.channel; wireExtra(x); };
  }
  return x;
}

function wireExtra(x) {
  x.dc.onopen = () => {
    x.lastHeard = Date.now();
    sendTo(x, { t: 'name', name: myName });
    loopShare(o => sendTo(x, o));
    sosShare(o => sendTo(x, o));
    if (longRange) sendTo(x, { t: 'range', long: true });
    sendMicState();
  };
  /* A phone that taps End closes its channel at once; no need to wait for
     the heartbeat to notice. */
  x.dc.onclose = () => { if (x.joined) dropExtra(x, 'left the channel'); };
  x.dc.onmessage = ev => {
    x.lastHeard = Date.now();
    gdIn(x, ev.data, m => extraMsg(x, m));
  };
}
/* What another link says, once the guard lets it through. */
function extraMsg(x, m) {
    const who = cleanList(m.from) || x.name || 'Someone';
    if (m.t === 'mic') {
      const was = x.live;
      x.live = !!m.live;
      x.talker = cleanList(m.who);
      if (was && !x.live && rogerBeep) playRoger();
      updateStatus();
//#wifi
      sendMicState();
//#cell
      /* A hub tells the others who is talking. In a household everyone hears
         everyone directly, and passing it on would bounce between phones. */
      if (!house) sendMicState();
//#both
      renderGroup();
//#cell
      if (house && x.live !== was) document.dispatchEvent(new CustomEvent('girgir:hearing', { detail: { on: remoteTalkers().any } }));
//#both
    }
    else if (m.t === 'name') { x.name = cleanName(m.name); renderGroup(); sendRoster(); }
    else if (m.t === 'hb') sendTo(x, { t: 'hbr', ts: m.ts });
    else if (m.t === 'away' || m.t === 'back') {
      x.away = m.t === 'away';
//#cell
      /* Kept by person: the link itself may not outlive their absence. */
      if (house && x.member) (house.gone = house.gone || {})[x.member] = x.away ? (m.z ? 2 : 1) : 0;
//#both
      renderGroup();
    }
    else if (m.t === 'note') { noteGlow('x' + x.id, String(m.k || '')); noteIn(m, who, 'x' + x.id); songHeard(m.s); }
    else if (m.t === 'noteoff') noteOff(m);
    else if (m.t === 'nbend') noteBend(m);
    else if (MUS_TYPES.has(m.t)) musMsg(m, 'x' + x.id);
    else if (GAME_TYPES.has(m.t)) gameMsg(m);
    else if (m.t === 'song' || m.t === 'songstop') songMsg(m, who);
    else if (m.t === 'sos' || m.t === 'sosre') sosIn(m, who, 'x' + x.id);
    else if (m.t === 'loc') takeShared(m, who);
    else if (m.t === 'trep') replyIn('x' + x.id, m);
    else if (m.t === 'txt') takeText(m, who);
    else if (m.t === 'fstart' || m.t === 'fchunk' || m.t === 'fend') takeFile(m, who, m.from ? null : o => sendTo(x, o));
    else if (m.t === 'fgo' || m.t === 'fgot') mediaAck(m);
    else if (m.t === 'prof') takeProfile(m, 'x' + x.id);
    else if (m.t === 'avwant' || m.t === 'avpic') avMsg(m);
//#cell
    else if (m.t === 'sig') sigIn('x' + x.id, !!m.w, who);
//#both
    else if ((m.t === 'frq' || m.t === 'fra' || m.t === 'frk' || m.t === 'grpgo') && typeof friendMsg === 'function') friendMsg(m, 'x' + x.id);
    else if (m.t === 'ping') {
      const lvl = typeof m.level === 'number' ? m.level : (m.urgent ? 1 : 0);
      nudgeCircle('x' + x.id, false, lvl);
      receivePing(Math.max(0, Math.min(2, lvl)), who);
      pulseEv(lvl >= 2 ? 'alarm' : 'ping', who);
      sendTo(x, { t: 'ack', id: m.id });
    }
    else if (m.t === 'ack') { /* the sender's circle shows it */ }
    else if (m.t === 'range') {
      const on = !!m.long;
      if (on !== longRange) {
        setLongRange(on, true);
        hapTell(who, on ? 'turned on long range' : 'turned long range off', { em: '\u{1F4E1}', c: '#4fd6c0' });
      }
    }
    else if (m.t === 'ask-reoffer') restartExtra(x);
    else if (m.t === 'reoffer') answerExtraRestart(x, m.sdp);
    else if (m.t === 'reanswer') {
      x.pc.setRemoteDescription({ type: 'answer', sdp: localOnly(m.sdp) }).catch(() => {});
      x.restarting = false;
    }
    else if (GD_TYPES.has(m.t)) gdMsg(x, m);
    else showShared(m, who);
    if (RELAY_TYPES.has(m.t)) relay(x, m);
}

/* Morse words, breaks and clears look the same wherever they came from. */
function showShared(m, who) {
  if (!callKeyer) return;
  if (m.t === 'mword') {
    const w = cleanWord(m.w);
    if (!w) return;
    pulseEv('morse', who);
    hapAdd({ k: 'morse', who, key: 'd' + who, ic: 'morse', t: who, s: 'is sending Morse', go: 'Listen' });
    /* The tones themselves announce it; the toast, for when the keyer is
       closed, waits until the word is whole so it does not give it away. */
    callKeyer.addWord(w, 'them', {
      onStart: () => buzz(30),
      onDone: () => { if (ui.callKeyer.hidden && callAside) toast(who + ' keyed: ' + w, 4000); }
    });
  }
  else if (m.t === 'mbreak') {
    if (callKeyer.addBreak('them') && ui.callKeyer.hidden) {
      hapTell(who, 'starts a new sentence', { em: '\u{1F4DF}', c: '#f2a93b' });
    }
  }
  else if (m.t === 'mclear') {
    callKeyer.clearPhrase(false);
  }
}

function extraState(x) {
  const s = x.pc.connectionState;
  if (s === 'connected') {
    clearTimeout(x.dropTimer);
    x.restarting = false;
    if (!x.joined) extraJoined(x);
  } else if (s === 'disconnected' && x.joined) {
    /* Usually the network moving under it. Try a restart over the data
       channel first; give up if nothing comes of it. */
    clearTimeout(x.dropTimer);
//#cell
    if (house && x.member) houseProbe();
//#both
    x.dropTimer = setTimeout(() => {
      if (x.pc.connectionState === 'connected') return;
      restartExtra(x);
      x.dropTimer = setTimeout(() => {
        if (x.pc.connectionState !== 'connected') dropExtra(x, 'dropped out');
      }, 10000);
//#wifi
    }, 2000);
//#cell
    }, house ? 700 : 2000);
//#both
  } else if (s === 'failed') {
    if (x.joined) dropExtra(x, 'dropped out');
//#wifi
    else if (adding === x) { toast('Could not link to the new phone. Same Wi-Fi? Try again.', 6000); cancelAdd(); }
//#cell
    else if (adding === x) { toast('Could not link to the new phone. Add a relay in settings, or try again.', 7000); cancelAdd(); }
//#both
  }
}

async function restartExtra(x) {
//#cell
  if (house && x.member && (house.open || house.lan)) { houseReroute(x); return; }
//#both
  if (!x.offerer || x.restarting || !x.dc || x.dc.readyState !== 'open') return;
  x.restarting = true;
  try {
    await x.pc.setLocalDescription(await x.pc.createOffer({ iceRestart: true }));
    await gathered(x.pc);
    sendTo(x, { t: 'reoffer', sdp: localOnly(x.pc.localDescription.sdp) });
  } catch (e) { /* the drop timer decides */ }
  setTimeout(() => { x.restarting = false; }, 8000);
}

async function answerExtraRestart(x, sdp) {
  try {
    await x.pc.setRemoteDescription({ type: 'offer', sdp: localOnly(sdp) });
    await x.pc.setLocalDescription(await x.pc.createAnswer());
    await gathered(x.pc);
    sendTo(x, { t: 'reanswer', sdp: localOnly(x.pc.localDescription.sdp) });
  } catch (e) { /* the drop timer decides */ }
}

function closeExtra(x) {
  clearTimeout(x.dropTimer);
//#cell
  clearTimeout(x.offerTimer);
//#both
  if (x.dc) { try { x.dc.close(); } catch (e) {} }
  try { x.pc.close(); } catch (e) {}
  if (x.src) { try { x.src.disconnect(); } catch (e) {} }
  if (x.in) { try { x.in.disconnect(); } catch (e) {} }
  if (x.el) { x.el.srcObject = null; }
  extras = extras.filter(e => e !== x);
}

function afterGroupChange() {
  hubWire();
  sendMicState();
  sendGroup();
  sendRoster();
  if (joinedExtras().length) startLevels(); else stopLevels();
  renderGroup();
  updateStatus();
  if (!joinedExtras().length && !adding) stopHubBeat();
  /* Everyone else gone: do what a two-phone link does when the other side
     leaves, rather than sit on a live screen talking to no one. */
//#cell
  if (house) { updateHouseUi(); return; }
//#both
  if (!pc && !extras.length && channelUp && liveUp()) {
//#wifi
    ui.dropText.textContent = 'Everyone has left. Going on standby \u2014 point two phones at each other, or tap End.';
    ui.dropBar.hidden = false;
//#both
    setPill('lost', 'ALONE');
//#wifi
    clearTimeout(standbyTimer);
    standbyTimer = setTimeout(() => {
      if (!pc && !extras.length && liveUp()) standby().catch(() => {});
    }, 2500);
//#cell
    referToWifi('Everyone has left. ' + DROP_HELP);
//#both
  }
}

function dropExtra(x, why) {
  if (!extras.includes(x)) return;
  closeExtra(x);
//#cell
  if (house && x.member && why !== 'left' && why !== 'was removed') houseLost(x.member);
//#both
  hapTell(x.name || 'A phone', why, { em: '\u{1F44B}', c: '#9fb0b6', away: 1, must: 1 });
  afterGroupChange();
}

function removeExtra(x) {
  sendTo(x, { t: 'removed' });
  /* A moment for the message to leave before the link closes. */
  setTimeout(() => dropExtra(x, 'removed'), 200);
}

function extraJoined(x) {
  x.joined = true;
  gdVoiceSync();
  setTimeout(() => padOutGo(x), 2500);
//#cell
  /* Who this call has linked with, known at once (callTalk is up to 2 s late). */
  if (house && x.member) { (house.met = house.met || {})[x.member] = true; if (house.gone) house.gone[x.member] = 0; }
//#both
  x.lastHeard = Date.now();
  if (adding === x) finishAdd();
  extraBitrate(x);
  startHubBeat();
  /* The name comes over the data channel a moment after the link. */
  afterGroupChange();
//#cell
  /* A household's first link-up offers the tour too. */
  if (house && !prefGet(TOUR_KEY, '')) setTimeout(firstLinkTip, 1500);
//#both
}

/* The same heartbeat as the first link, for the others: a member that hears
   nothing for twelve seconds assumes the hub is gone, and the hub drops a
   member it has not heard from in as long. */
function startHubBeat() {
  if (hubTimer) return;
  hubTimer = setInterval(() => {
    const now = Date.now();
    joinedExtras().forEach(x => {
      if (now - x.lastHeard > PEER_GONE_MS && !stillThere(x.pc, x.lastHeard)) { dropExtra(x, 'left the channel'); return; }
      sendTo(x, { t: 'hb', ts: performance.now() });
    });
  }, 4000);
}
function stopHubBeat() { clearInterval(hubTimer); hubTimer = 0; }

/* ----- adding a person ----- */

function holdCancels() {
  if (savedCancel1) return;
  savedCancel1 = ui.cancel1.onclick;
  savedCancel2 = ui.cancel2.onclick;
  ui.cancel1.onclick = cancelAdd;
  ui.cancel2.onclick = cancelAdd;
}
function restoreCancels() {
  if (!savedCancel1) return;
  ui.cancel1.onclick = savedCancel1;
  ui.cancel2.onclick = savedCancel2;
  savedCancel1 = savedCancel2 = null;
}

async function addPerson() {
  if (adding) return;
  if (joinedExtras().length >= GROUP_MAX) {
    toast('This phone can take ' + GROUP_MAX + ' more people at most. Another member can add more.', 5000);
    return;
  }
  try {
    /* Safari only shows its address while capturing. */
    await ensureMic();
  } catch (e) {
    toast(micBlockedText(), 5000);
    return;
  }
//#cell
  await refreshRelay();
//#both
  const x = makeExtra(true);
  extras.push(x);
  adding = x;
  holdCancels();
  try {
    opusOnly(x.pc);
    await x.pc.setLocalDescription(await x.pc.createOffer());
    await gathered(x.pc);
    x.code = await packDesc('O', x.pc.localDescription.sdp);
  } catch (e) {
    toast('Could not make a code. Try again.', 5000);
    cancelAdd();
    return;
  }
  if (adding !== x) return;
  hubWire();
  showAddCode();
  if (!live) scheduleMicRelease();
}

function showAddCode() {
  const x = adding;
  if (!x) return;
  showCode(x.code, 'ADD A PERSON',
    'On the new phone: Join channel, then scan this. Then let this phone scan their reply.',
    'Scan their reply',
    () => openScanner('ADD A PERSON', 'Scan the reply code on the new phone.', takeAddCode),
    takeAddCode, addFilter);
}

/* Someone coming back from standby shows an offer of their own. The rule for
   who gives way matches standby's - the lower-sorting code answers - so the
   two phones agree without talking. */
function addFilter(code) {
  if (!adding || !adding.code || code === adding.code) return false;
  if (code.charAt(2) === 'A') return true;
  return code > adding.code;
}

async function takeAddCode(code) {
  let x = adding;
  if (!x) return;
  try {
    const { role, sdp } = await unpackDesc(code);
    if (role === 'A') {
      if (!x.offerer) throw new Error('Scan the code on the new phone.');
      ui.camWrap.hidden = true;
//#cell
  ui.pasteBox.hidden = true;
//#both
      ui.scanStep.textContent = 'ADDING';
      ui.scanHint.textContent = 'Linking up…';
      show('scan');
      await x.pc.setRemoteDescription({ type: 'answer', sdp });
      return;
    }
    /* Their offer: answer it instead of our own. */
    closeExtra(x);
//#cell
    await refreshRelay();
//#both
    x = makeExtra(false);
    extras.push(x);
    adding = x;
    await x.pc.setRemoteDescription({ type: 'offer', sdp });
    opusOnly(x.pc);
    await x.pc.setLocalDescription(await x.pc.createAnswer());
    await gathered(x.pc);
    const answer = await packDesc('A', x.pc.localDescription.sdp);
    hubWire();
    showCode(answer, 'ADD A PERSON', 'Let their phone scan this. You will connect automatically.',
      'Waiting for them…', () => toast('Still waiting for them to scan'));
  } catch (e) {
    toast(e.message || 'That code could not be read', 5000);
    if (adding && adding.offerer) showAddCode();
    else cancelAdd();
  }
}

function finishAdd() {
  adding = null;
  restoreCancels();
  stopScanner();
  ui.camWrap.hidden = false;
  show('live');
}

function cancelAdd() {
  const x = adding;
  adding = null;
  if (x && !x.joined) closeExtra(x);
  restoreCancels();
  stopScanner();
  ui.camWrap.hidden = false;
  show('live');
  afterGroupChange();
}

/* The first link going for good while others remain: carry on with them
   rather than going on standby, which would take this phone off the call. */
function primaryLeftGroup() {
  if (!joinedExtras().length) return false;
  const name = peerName;
  teardownPeer();
  peerName = '';
  ui.dropBar.hidden = true;
  setPill('linked', 'LINKED');
  hapTell(name || 'A phone', 'left the channel', { em: '\u{1F44B}', c: '#9fb0b6', away: 1, must: 1 });
  afterGroupChange();
  return true;
}

function endGroup() {
  if (adding && !adding.joined) closeExtra(adding);
  adding = null;
  restoreCancels();
  extras.slice().forEach(closeExtra);
  extras = [];
  stopHubBeat();
  hubStop();
  stopLevels();
  groupSize = 0;
  peerTalker = '';
  roster = null;
  lvMap = {};
  onSet = new Set();
  renderGroup();
}

