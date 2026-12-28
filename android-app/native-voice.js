/* The native voice engine, the page's side (test, 1.00 / 0.47).
 *
 * When "New voice engine (test)" is on in Settings (localStorage
 * girgir-native-voice) and the Android app has the Voice plugin, every link
 * the pages make goes through the app's own WebRTC (VoicePlugin.java)
 * instead of the WebView's: this file replaces window.RTCPeerConnection with
 * a stand-in that forwards offers, answers, data channels and statistics to
 * the plugin. The pages stay as they are. The microphone and the speaker
 * belong to the app's engine, so the page gets a silent stand-in microphone
 * (after asking for the real one once, for Android's permission), and voice
 * effects pause (the effects rule says "new voice engine").
 *
 * Loaded right after native.js, before the page's own script.
 * window.girgirNativeVoice: { talk(on), incoming(muted), log }.
 */
(function () {
  'use strict';
  var C = window.Capacitor;
  var V = C && C.Plugins && C.Plugins.Voice;
  var wanted = false;
  try { wanted = localStorage.getItem('girgir-native-voice') === '1'; } catch (e) {}
  var android = !!(C && C.getPlatform && C.getPlatform() === 'android');
  if (!wanted || !V || !android || !window.RTCPeerConnection) return;

  var links = {};
  var seq = 0;
  var log = [];
  function note(s) { log.push(Date.now() + ' ' + s); if (log.length > 60) log.shift(); try { if (window.girgirVoiceLog) window.girgirVoiceLog(s); } catch (e) {} }

  /* A silent stand-in for the page's microphone and for incoming sound;
     the real sound is in the app's engine. */
  var sctx = null;
  function silentStream() {
    if (!sctx) { try { sctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return new MediaStream(); } }
    return sctx.createMediaStreamDestination().stream;
  }

  function fire(target, name, ev) {
    ev = ev || {};
    try { if (typeof target['on' + name] === 'function') target['on' + name](ev); } catch (e) { setTimeout(function () { throw e; }); }
    var ls = target._ls && target._ls[name];
    if (ls) ls.slice().forEach(function (f) { try { f.call(target, ev); } catch (e) { setTimeout(function () { throw e; }); } });
  }
  function Listeners() {}
  Listeners.prototype.addEventListener = function (n, f) { this._ls = this._ls || {}; (this._ls[n] = this._ls[n] || []).push(f); };
  Listeners.prototype.removeEventListener = function (n, f) { var a = this._ls && this._ls[n]; if (a) { var i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } };
  Listeners.prototype.dispatchEvent = function (ev) { fire(this, ev.type, ev); return true; };

  /* ----- Data channels ----- */
  function NDC(pc, label, ordered) {
    this._pc = pc; this.label = label; this.ordered = ordered !== false;
    this.readyState = 'connecting'; this.bufferedAmount = 0; this.binaryType = 'arraybuffer';
    this.bufferedAmountLowThreshold = 0; this.id = null; this.protocol = '';
  }
  NDC.prototype = Object.create(Listeners.prototype);
  NDC.prototype.send = function (data) {
    if (this.readyState !== 'open') { var err = new Error('The data channel is not open'); err.name = 'InvalidStateError'; throw err; }
    var s = typeof data === 'string' ? data : String(data);
    var self = this;
    self.bufferedAmount += s.length;
    V.dcSend({ id: self._pc._id, label: self.label, data: s }).then(function (r) {
      self.bufferedAmount = Math.max(0, (r && r.buffered) || 0);
      if (self.bufferedAmount <= self.bufferedAmountLowThreshold) fire(self, 'bufferedamountlow', {});
    }, function (e) { self.bufferedAmount = 0; note('send failed: ' + (e && e.message)); });
  };
  NDC.prototype.close = function () {
    if (this.readyState === 'closed') return;
    this.readyState = 'closing';
    V.dcClose({ id: this._pc._id, label: this.label }).catch(function () {});
  };

  /* ----- Senders, receivers, transceivers ----- */
  function Sender(pc) {
    this._pc = pc; this.track = null; this._enc = { priority: 'high', networkPriority: 'high' };
  }
  Sender.prototype.replaceTrack = function (t) { this.track = t; return Promise.resolve(); };
  Sender.prototype.getParameters = function () { return { encodings: [Object.assign({}, this._enc)], transactionId: 'n', codecs: [], headerExtensions: [], rtcp: {} }; };
  Sender.prototype.setParameters = function (p) {
    var e = (p && p.encodings && p.encodings[0]) || {};
    var before = this._enc.maxBitrate;
    this._enc = Object.assign({}, e);
    if (e.maxBitrate !== before) {
      var self = this;
      return this._pc._ready.then(function () { return V.bitrate({ id: self._pc._id, bps: e.maxBitrate || null }); }).catch(function () {});
    }
    return Promise.resolve();
  };
  Sender.prototype.getStats = function () { return this._pc.getStats(); };
  function Receiver(pc) { this._pc = pc; this.track = null; this.jitterBufferTarget = null; }
  Receiver.prototype.getStats = function () { return this._pc.getStats(); };

  /* ----- The link ----- */
  function NPC(cfg) {
    this._id = 'v' + (++seq) + '-' + Date.now().toString(36);
    this.connectionState = 'new'; this.iceConnectionState = 'new';
    this.iceGatheringState = 'new'; this.signalingState = 'stable';
    this.localDescription = null; this.remoteDescription = null;
    this.currentLocalDescription = null; this.currentRemoteDescription = null;
    this._dcs = {}; this._sender = new Sender(this); this._receiver = new Receiver(this);
    this._gatherWait = null;
    var ice = (cfg && cfg.iceServers) || [];
    links[this._id] = this;
    this._ready = V.create({ id: this._id, ice: JSON.parse(JSON.stringify(ice)) });
    note('link ' + this._id + ' made (' + ice.length + ' servers)');
  }
  NPC.prototype = Object.create(Listeners.prototype);
  NPC.prototype.addTrack = function (track) { this._sender.track = track; return this._sender; };
  NPC.prototype.addTransceiver = function () { return this.getTransceivers()[0]; };
  NPC.prototype.removeTrack = function () {};
  NPC.prototype.getSenders = function () { return [this._sender]; };
  NPC.prototype.getReceivers = function () { return this._receiver.track ? [this._receiver] : []; };
  NPC.prototype.getTransceivers = function () {
    var self = this;
    return [{ mid: '0', sender: self._sender, receiver: self._receiver, direction: 'sendrecv', currentDirection: 'sendrecv', stopped: false,
      setCodecPreferences: function () {}, stop: function () {} }];
  };
  NPC.prototype.createDataChannel = function (label, opts) {
    var dc = new NDC(this, label, !opts || opts.ordered !== false);
    this._dcs[label] = dc;
    var self = this;
    this._ready.then(function () { return V.dcCreate({ id: self._id, label: label, ordered: dc.ordered }); })
      .catch(function (e) { note('channel failed: ' + (e && e.message)); });
    return dc;
  };
  NPC.prototype.createOffer = function (opts) {
    var self = this;
    return this._ready.then(function () { return V.createOffer({ id: self._id, iceRestart: !!(opts && opts.iceRestart) }); })
      .then(function (d) { return { type: d.type, sdp: d.sdp }; });
  };
  NPC.prototype.createAnswer = function () {
    var self = this;
    return this._ready.then(function () { return V.createAnswer({ id: self._id }); })
      .then(function (d) { return { type: d.type, sdp: d.sdp }; });
  };
  NPC.prototype.setLocalDescription = function (d) {
    var self = this;
    var make = d && d.sdp ? Promise.resolve(d)
      : (this.signalingState === 'have-remote-offer' ? this.createAnswer() : this.createOffer());
    return make.then(function (desc) {
      return self._ready.then(function () { return V.setLocal({ id: self._id, type: desc.type, sdp: desc.sdp }); }).then(function (r) {
        /* The engine says what it holds now: with every address in it if
           gathering has already finished. */
        self.localDescription = self.currentLocalDescription = { type: (r && r.type) || desc.type, sdp: (r && r.sdp) || desc.sdp };
        self.signalingState = desc.type === 'offer' ? 'have-local-offer' : 'stable';
        fire(self, 'signalingstatechange', {});
        self._seq = (r && r.seq) || 0;
        var g = (r && r.gathering) || 'gathering';
        if (self.iceGatheringState !== g) { self.iceGatheringState = g; fire(self, 'icegatheringstatechange', {}); }
      });
    });
  };
  NPC.prototype.setRemoteDescription = function (d) {
    var self = this;
    return this._ready.then(function () { return V.setRemote({ id: self._id, type: d.type, sdp: d.sdp }); }).then(function () {
      self.remoteDescription = self.currentRemoteDescription = { type: d.type, sdp: d.sdp };
      self.signalingState = d.type === 'offer' ? 'have-remote-offer' : 'stable';
      fire(self, 'signalingstatechange', {});
    });
  };
  NPC.prototype.addIceCandidate = function () { return Promise.resolve(); };
  NPC.prototype.restartIce = function () {};
  NPC.prototype.getConfiguration = function () { return {}; };
  NPC.prototype.setConfiguration = function () {};
  NPC.prototype.close = function () {
    if (this.connectionState === 'closed') return;
    this.connectionState = 'closed'; this.signalingState = 'closed';
    var self = this;
    Object.keys(this._dcs).forEach(function (k) { var dc = self._dcs[k]; if (dc.readyState !== 'closed') { dc.readyState = 'closed'; fire(dc, 'close', {}); } });
    delete links[this._id];
    this._ready.then(function () { return V.close({ id: self._id }); }).catch(function () {});
    note('link ' + this._id + ' closed');
  };
  /* What the pages read: round trip, loss, levels, and the route. */
  NPC.prototype.getStats = function () {
    var self = this;
    return this._ready.then(function () { return V.stats({ id: self._id }); }).then(function (s) {
      var m = new Map();
      if (typeof s.rtt === 'number') m.set('CP', { id: 'CP', type: 'candidate-pair', state: 'succeeded', nominated: true, selected: true, currentRoundTripTime: s.rtt, localCandidateId: 'LC', remoteCandidateId: 'RC' });
      if (s.localType) m.set('LC', { id: 'LC', type: 'local-candidate', candidateType: s.localType });
      if (s.remoteType) m.set('RC', { id: 'RC', type: 'remote-candidate', candidateType: s.remoteType });
      m.set('IN', { id: 'IN', type: 'inbound-rtp', kind: 'audio', packetsLost: s.lost || 0, packetsReceived: s.recv || 0, audioLevel: s.level || 0,
        totalAudioEnergy: s.energy || 0, concealedSamples: s.concealed || 0, totalSamplesReceived: s.samples || 0 });
      if (typeof s.micLevel === 'number') m.set('MS', { id: 'MS', type: 'media-source', kind: 'audio', audioLevel: s.micLevel });
      return m;
    }).catch(function () { return new Map(); });
  };

  /* Events from the app's engine. */
  V.addListener('state', function (e) {
    var p = links[e.id]; if (!p || p.connectionState === 'closed') return;
    p.connectionState = e.state;
    p.iceConnectionState = e.state === 'connecting' ? 'checking' : e.state;
    note('link ' + e.id + ' ' + e.state);
    fire(p, 'iceconnectionstatechange', {});
    fire(p, 'connectionstatechange', {});
  });
  V.addListener('gather', function (e) {
    var p = links[e.id]; if (!p) return;
    /* Events can arrive after the answer to setLocal: never step back from
       complete within the same round, never take an older round. */
    if ((e.seq || 0) < (p._seq || 0)) return;
    if (e.state !== 'complete' && p.iceGatheringState === 'complete' && (e.seq || 0) === (p._seq || 0)) return;
    if (e.state === 'complete' && e.sdp) p.localDescription = p.currentLocalDescription = { type: e.type || (p.localDescription && p.localDescription.type), sdp: e.sdp };
    if (p.iceGatheringState !== e.state) { p.iceGatheringState = e.state; fire(p, 'icegatheringstatechange', {}); }
    if (e.state === 'complete') fire(p, 'icecandidate', { candidate: null });
  });
  V.addListener('track', function (e) {
    var p = links[e.id]; if (!p) return;
    var st = silentStream();
    var tr = st.getAudioTracks()[0] || null;
    p._receiver.track = tr;
    fire(p, 'track', { track: tr, streams: [st], receiver: p._receiver, transceiver: p.getTransceivers()[0] });
  });
  V.addListener('dcnew', function (e) {
    var p = links[e.id]; if (!p) return;
    if (!p._dcs[e.label]) {
      var dc = new NDC(p, e.label, true);
      p._dcs[e.label] = dc;
      fire(p, 'datachannel', { channel: dc });
    }
  });
  V.addListener('dcstate', function (e) {
    var p = links[e.id]; var dc = p && p._dcs[e.label]; if (!dc) return;
    var was = dc.readyState;
    dc.readyState = e.state;
    if (e.state === 'open' && was !== 'open') fire(dc, 'open', {});
    if (e.state === 'closed' && was !== 'closed') fire(dc, 'close', {});
  });
  V.addListener('dcmsg', function (e) {
    var p = links[e.id]; var dc = p && p._dcs[e.label]; if (!dc) return;
    fire(dc, 'message', { data: e.data });
  });

  NPC.generateCertificate = function () { return Promise.reject(new Error('not here')); };
  window.RTCPeerConnection = NPC;
  window.webkitRTCPeerConnection = NPC;

  /* The page's microphone: asked for once (Android's permission), then a
     silent stand-in; the engine records the real one. */
  var md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    var real = md.getUserMedia.bind(md);
    var asked = false;
    md.getUserMedia = function (c) {
      if (!c || !c.audio || c.video) return real(c);
      var ask = asked ? Promise.resolve() : real({ audio: true }).then(function (s) { asked = true; s.getTracks().forEach(function (t) { t.stop(); }); });
      return ask.then(function () { return silentStream(); });
    };
    /* Recording a sound for a pad (Music) needs the real microphone, not
       the stand-in: the page asks for it here and stops it when done. */
    window.girgirRealMic = function () {
      return real({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    };
  }

  window.girgirNativeVoice = {
    talk: function (on) { V.talk({ on: !!on }).catch(function () {}); },
    incoming: function (muted) { V.incoming({ muted: !!muted }).catch(function () {}); },
    /* One person, muted on this phone only. */
    mute: function (link, on) { if (link && link._id && !!link._hush !== !!on) { link._hush = !!on; V.incoming({ id: link._id, hush: !!on }).catch(function () {}); } },
    log: log
  };
  note('new voice engine on');
})();
