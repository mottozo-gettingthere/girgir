/* ---------------- storage ---------------- */

//#wifi
/* Girgir's own caches and worker only. Girgir 5G lives on the same origin
   under /cell/ with its own; clearing or updating here must not touch it. */
async function dropOwnCaches() {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('girgir-v')).map(k => caches.delete(k)));
  } catch (e) { /* no cache storage */ }
  try {
    if (navigator.serviceWorker) {
      const own = new URL('./', location.href).href;
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.filter(r => r.scope === own).map(r => r.unregister()));
    }
  } catch (e) { /* ignore */ }
}

//#both
async function renderStorage() {
  let text = '—';
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      if (est && est.usage != null) text = fmtBytes(est.usage);
    }
  } catch (e) { /* unsupported */ }
  ui.storeUsed.textContent = text;
}

let clearArmed = 0;
async function clearData() {
  if (Date.now() - clearArmed > 4000) {
    clearArmed = Date.now();
    ui.btnClear.textContent = 'Tap again to clear';
    setTimeout(() => {
      if (Date.now() - clearArmed >= 4000) ui.btnClear.textContent = 'Clear cache';
    }, 4100);
    return;
  }
  clearArmed = 0;
  ui.btnClear.textContent = 'Clear cache';
  await dropOwnCaches();
//#wifi
  try { localStorage.removeItem('girgir'); } catch (e) {}
  try { localStorage.removeItem(INSTALLED_KEY); } catch (e) {}
  try { localStorage.removeItem(NAME_KEY); } catch (e) {}
  try { localStorage.removeItem(LAST_KEY); } catch (e) {}
  toast('Cleared. Reload while online to reinstall.', 6000);
//#cell
  try {
    const drop = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(OWN_PREFIX)) drop.push(k);
    }
    drop.forEach(k => localStorage.removeItem(k));
  } catch (e) {}
  toast('Cleared Girgir 5G. Girgir (Wi-Fi) is left as it was.', 6000);
//#both
  renderStorage();
}

/* ---------------- input wiring ---------------- */

//#wifi
ui.btnCreate.onclick = () => createChannel().catch(oops('The channel could not be made'));
ui.btnJoin.onclick = () => joinChannel().catch(oops('Could not join'));
//#cell
ui.btnCreate.onclick = () => createChannel().catch(oops('The invite could not be made'));
/* Join: in the app, an invite already copied from a chat is picked up
   straight away (reading the clipboard asks nothing there). */
ui.btnJoin.onclick = async () => {
  /* An iPhone asks "Paste?" first; saying no opens the Join screen. */
  if (window.GIRGIR_NATIVE || (looksLikeIOS() && isStandalone())) {
    try {
      const text = await navigator.clipboard.readText();
      if (houseInviteIn(text) && !handled.has(houseInviteIn(text))) {
        handled.add(houseInviteIn(text));
        takeHouseInvite(text);
        return;
      }
      const code = extractCode(text);
      if (code && isInviteCode(code) && code !== shownCode && !handled.has(code)) {
        handled.add(code);
        return joinChannel(code, nameInLink(text)).catch(oops('Could not join'));
      }
    } catch (e) { /* nothing copied */ }
  }
  joinChannel().catch(oops('Could not join'));
};
//#both
ui.cancel1.onclick = hangUp;
ui.cancel2.onclick = () => { stopScanner(); hangUp(); };
ui.hangup.onclick = hangUp;

/* The ? on the call screen: what each control does, a picture and a line
   each, in the same card as the Morse key's ?. More help leads to How to. */
const CALL_HELP = [
  ['\u{1F5E3}\uFE0F', 'Talk', 'PTT: hold the big button while you speak. Hands-free: always on; tap it to mute.'],
  ['\u{1F39B}\uFE0F', 'The dial', 'Tap it to switch between PTT and Hands-free.'],
  ['\u{1F610}', 'Voice', 'Tap: the next voice. Hold and slide: pick one. Press the ring round it and slide sideways: how strong. \u21BA: back to normal.'],
  ['\u{1F514}', 'Ping', 'Tap the bell to get everyone\u2019s attention. Hold it for an urgent one, keep holding for the alarm. For one person, hold their circle and slide to the bell.'],
  ['\u{1F3B9}', 'Ping instruments', 'The round button beside the talk button turns Ping into piano, drums and more, live on every phone. Tap it for the list, or hold and slide to pick. Tap higher for higher notes; hold a note and piano, guitar and trumpet keep sounding, drums, marimba, claps and cowbell roll.'],
  ['\u{1F3B6}', 'Songs together', 'In the instrument list: Play a song together. Each phone plays its own notes, or everyone sings along.'],
  ['\u23FA', 'REC', 'Above the dial: a voice note with your voice effect. While it records, Pulse becomes the recorder, with Pause and Stop.'],
  ['\u{1F0CF}', 'The middle button', 'Tap it and pick a screen: Text, Pulse, Call, Games, Music or Morse.'],
  ['\u{1F4FB}', 'Pulse', 'The tab above Talk opens it. The last ten messages: tap one to hear it, then Reply, Save or Delete. Hold Reply to answer straight away.'],
  ['\u{1F399}\uFE0F', 'Hold to talk', 'Hold it while you speak. A quick tap keeps your microphone on; tap again to stop.'],
  ['\u{1F44F}', 'Reactions', 'Hold someone\u2019s circle and slide to send them a \u2764\uFE0F, \u2B50, \u{1F44F}, \u{1F64C} or \u{1F44D}. Hold the group\u2019s name at the top to send one to everyone. Works in every mode.'],
  ['\u21BB', 'Replay', 'The \u21BB on someone\u2019s circle plays their last message again (a red dot while it is new); on your own circle, yours, voice and all.'],
  ['\u{1F50A}', 'Sound', 'Microphone and speaker on or off, levels, tests, and where it plays.'],
  ['\u{1F504}', 'Relink', 'Top right: a QR code or link that brings someone back.'],
  ['\u{1F465}', 'Share', 'Invite someone, or send a photo, video or your location.'],
  ['\u{1F4DE}', 'The phone key', 'Mint arrow: tap, or slide a little that way, to go back to the call. Red arrow: slide that way to hang up.']
];
let callHelpEl = null;
function openCallHelp(on) {
  if (!callHelpEl) {
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    callHelpEl = mk('div', 'sheet kx-howsheet');
    callHelpEl.hidden = true;
    const card = mk('div', 'sheet-card kx-how');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'The call screen');
    const head = mk('div', 'sheet-head');
    const x = mk('button', 'icon-btn', '\u00d7');
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => openCallHelp(false);
    head.append(mk('h2', null, 'The call screen'), x);
    const dl = mk('dl', 'help-dl');
    CALL_HELP.forEach(([ic, what, why]) => {
      const dt = mk('dt', null, ic);
      dt.setAttribute('aria-hidden', 'true');
      const dd = mk('dd');
      dd.append(mk('b', null, what), mk('span', null, why));
      dl.append(dt, dd);
    });
    const foot = mk('div', 'help-foot');
    const tour = mk('button', 'btn primary', '\u2728 Show me around');
    tour.onclick = () => { openCallHelp(false); startTour(); };
    const more = mk('button', 'btn', 'More help');
    more.onclick = () => { openCallHelp(false); openHelp(); };
    foot.append(tour, more);
    card.append(head, dl, foot);
    callHelpEl.append(card);
    callHelpEl.addEventListener('click', e => { if (e.target === callHelpEl) openCallHelp(false); });
    document.body.append(callHelpEl);
  }
  callHelpEl.hidden = !on;
}

function openHelp() {
  if (!ui.views.help.hidden) { show(helpReturn); return; }
  helpReturn = Object.keys(ui.views).find(k => !ui.views[k].hidden) || 'setup';
  show('help');
  renderStorage();
}
ui.help.onclick = () => {
  if (!ui.views.live.hidden) {
    if (ui.views.live.classList.contains('morse-on') && callKeyer) callKeyer.openHelp();
    else openCallHelp(true);
    return;
  }
  openHelp();
};
ui.btnGuide.onclick = openHelp;
if (ui.helpBack) ui.helpBack.onclick = () => show(helpReturn);
if (ui.btnBack) ui.btnBack.onclick = () => goBack();
ui.btnClear.onclick = clearData;

ui.btnCopy.onclick = async () => {
//#wifi
  try { await navigator.clipboard.writeText(ui.codeText.value); toast('Code copied'); }
  catch (e) { ui.codeText.select(); toast('Select and copy the code'); }
//#cell
  try { await navigator.clipboard.writeText(ui.codeText.value); toast('Link copied'); }
  catch (e) { ui.codeText.select(); toast('Select and copy the link'); }
//#both
};

document.querySelectorAll('.mode').forEach(b => {
  b.onclick = () => setMode(b.dataset.mode);
});

/* The talk mode dial, two positions: PTT (talk while held) and Hands-free
   (always on; the big button mutes). Latch is gone; a saved one is PTT. */
const DIAL_ORDER = ['hold', 'open'];
const DIAL_NAMES = { hold: 'PTT', open: 'Hands-free' };
function updateDial() {
  const d = $('modeDial');
  if (!d) return;
  d.dataset.mode = mode;
  $('modeDialName').textContent = mode === 'open' ? 'HANDS-FREE' : 'PTT';
  d.setAttribute('aria-label', 'Talk mode: ' + DIAL_NAMES[mode] + '. Tap to change');
}
if ($('modeDial')) $('modeDial').onclick = () => {
  const next = DIAL_ORDER[(DIAL_ORDER.indexOf(mode) + 1) % DIAL_ORDER.length];
  setMode(next);
};
if ($('btnHelpCall')) $('btnHelpCall').onclick = () => openCallHelp(true);

/* Sound, from the call bar: the microphone and the speaker on or off (for
   this call only, so nobody is left wondering next time), and the levels and
   earpiece / loudspeaker moved here from Settings. */
var micOff = false, speakerOff = false;
function openSound(on) {
  if (!$('soundSheet')) return;
  $('soundSheet').hidden = !on;
  if (on) { paintSliders(); paintEngine(); paintHealth(); }
}
/* The sliders fill up to their value (a CSS variable, as no browser styles
   the filled part of a range on its own). */
function paintSliders() {
  document.querySelectorAll('input.slick').forEach(inp => {
    const min = Number(inp.min) || 0, max = Number(inp.max) || 100;
    inp.style.setProperty('--pct', ((Number(inp.value) - min) / (max - min) * 100).toFixed(1) + '%');
    if (!inp.dataset.painted) { inp.dataset.painted = '1'; inp.addEventListener('input', paintSliders); }
  });
}
function paintSound() {
  const m = $('btnMicOff'), k = $('btnSpkOff'), bar = $('btnSound');
  if (m) {
    m.setAttribute('aria-pressed', String(micOff));
    m.setAttribute('aria-label', micOff ? 'Microphone off. Tap to turn it on' : 'Microphone on. Tap to turn it off');
    $('micOffText').textContent = micOff ? 'Off' : 'On';
  }
  if (k) {
    k.setAttribute('aria-pressed', String(speakerOff));
    k.setAttribute('aria-label', speakerOff ? 'Speaker off. Tap to turn it on' : 'Speaker on. Tap to turn it off');
    $('spkOffText').textContent = speakerOff ? 'Off' : 'On';
  }
  if (bar) {
    bar.classList.toggle('off', micOff || speakerOff);
    bar.querySelector('span').textContent = micOff && speakerOff ? 'All off' : micOff ? 'Mic off' : speakerOff ? 'Muted' : 'Sound';
  }
}

/* Test the microphone: 3 seconds with a live level in the slider, then it
   plays back what it heard (at the chosen level). Nothing is sent. */
var micTesting = false;
const MIC_TEST_HINT = 'How loud you are sent. Test: speak for 3 seconds, then hear yourself (with your voice effect).';
async function micTest() {
  const b = $('btnMicTest'), t = $('micTestText'), meter = $('micMeter');
  if (micTesting || !b) return;
  micTesting = true;
  b.disabled = true;
  const done = () => {
    micTesting = false;
    b.disabled = false;
    b.textContent = 'Test';
    b.classList.remove('busy');
    if (meter) meter.style.setProperty('--lv', '0');
    t.textContent = MIC_TEST_HINT;
  };
  /* The call's own microphone when it is open: an iPhone gives a page one
     microphone at a time, and asking for a second would cut the call's. */
  /* The one microphone (0.96 / 0.43): an iPhone gives a page one at a
     time, and a second would cut the call's. The rule lets it go after. */
  micTesting = true;
  try { await acquireMic(); } catch (e) { micTesting = false; done(); toast(micBlockedText(), 4000); micPolicy(); return; }
  const stream = micRaw;
  const letGo = () => { micTesting = false; setTimeout(micPolicy, 0); };
  const ctx = audio();
  if (!ctx) { letGo(); done(); return; }
  const src = ctx.createMediaStreamSource(stream);
  const g = ctx.createGain();
  g.gain.value = micGain / 100;
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  const dest = ctx.createMediaStreamDestination();
  /* Through the chosen voice, so the test sounds as they would hear it. */
  let tail = g, built = null;
  if (voice !== 'off' && !micDirect) {
    try { built = buildVoice(ctx, voice); if (built) { g.connect(built.input); tail = built.output; } } catch (e) { built = null; }
  }
  src.connect(g); tail.connect(an); tail.connect(dest);
  let mr = null;
  const chunks = [];
  try {
    mr = new MediaRecorder(dest.stream);
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.start();
  } catch (e) { mr = null; }
  b.classList.add('busy');
  const buf = new Float32Array(an.fftSize);
  let raf = 0;
  const draw = () => {
    an.getFloatTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
    if (meter) meter.style.setProperty('--lv', Math.min(1, peak * 1.6).toFixed(2));
    raf = requestAnimationFrame(draw);
  };
  draw();
  for (let n = 3; n > 0; n--) {
    t.textContent = 'Speak now\u2026 ' + n;
    b.textContent = String(n);
    await new Promise(r => setTimeout(r, 1000));
  }
  cancelAnimationFrame(raf);
  if (meter) meter.style.setProperty('--lv', '0');
  if (mr) await new Promise(r => { mr.onstop = r; try { mr.stop(); } catch (e) { r(); } });
  letGo();
  try { src.disconnect(); g.disconnect(); } catch (e) {}
  if (built) built.nodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
  if (!mr || !chunks.length) { done(); return; }
  t.textContent = 'Playing it back\u2026';
  b.textContent = '\u25b6';
  const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
  /* Played through Web Audio, which the tap already unlocked: an iPhone may
     refuse to start a media element this long after the tap. */
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const play = ctx.createBufferSource();
    play.buffer = decoded;
    const vol = ctx.createGain();
    vol.gain.value = volumeWorks ? volume / 100 : 1;
    play.connect(vol); vol.connect(ctx.destination);
    play.onended = () => { try { vol.disconnect(); } catch (e) {} done(); };
    play.start();
    return;
  } catch (e) { /* fall back to a media element */ }
  const url = URL.createObjectURL(blob);
  const a = new Audio(url);
  const end = () => { URL.revokeObjectURL(url); done(); };
  outputLike(a);
  a.onended = end;
  a.onerror = end;
  a.play().catch(end);
}

/* Test the speaker: a short three-note chime, at the incoming volume and
   through the chosen output where the browser allows choosing. */
function chimeUrl() {
  const rate = 22050, len = Math.round(rate * 0.75);
  const pcm = new Int16Array(len);
  [[660, 0], [880, 0.2], [1320, 0.4]].forEach(([f, at]) => {
    const s0 = Math.round(at * rate);
    for (let i = s0; i < len; i++) {
      const t = (i - s0) / rate;
      pcm[i] += Math.round(Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 7) * 9000);
    }
  });
  const buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
  const str = (o, x) => { for (let i = 0; i < x.length; i++) v.setUint8(o + i, x.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, len * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
function outputLike(a) {
  if (volumeWorks) a.volume = volume / 100;
  try { if (ui.outSel && !ui.outSel.hidden && ui.outSel.value && a.setSinkId) a.setSinkId(ui.outSel.value).catch(() => {}); } catch (e) {}
}
function spkTest() {
  const b = $('btnSpkTest');
  const url = chimeUrl();
  const a = new Audio(url);
  outputLike(a);
  if (b) { b.classList.add('busy'); b.textContent = '\u266a'; }
  const end = () => { URL.revokeObjectURL(url); if (b) { b.classList.remove('busy'); b.textContent = 'Test'; } };
  a.onended = end;
  a.onerror = end;
  a.play().catch(end);
  if (speakerOff) toast('The speaker is off for the call; this test plays anyway', 2600);
}
if ($('btnMicTest')) $('btnMicTest').onclick = () => micTest();
if ($('btnSpkTest')) $('btnSpkTest').onclick = () => spkTest();

//#cell
/* Hear myself (owner, 10 December): try a voice effect alone, live, with no
   one else in the call. The microphone goes through the chosen voice to this
   phone's speaker and stops by itself after a minute, when Girgir leaves the
   screen, or on a tap. It holds the microphone like the mic test does
   (micTesting), so the one-microphone rule still stands. Use headphones. */
var hearOn = false, hear = null;
const HEAR_MS = 60000;
function hearBuild() {
  if (!hear) return;
  const ctx = hear.ctx;
  if (hear.built) { hear.built.nodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }); hear.built = null; }
  try { hear.g.disconnect(); } catch (e) {}
  let tail = hear.g;
  if (voice !== 'off' && !micDirect) {
    try { hear.built = buildVoice(ctx, voice); if (hear.built) { hear.g.connect(hear.built.input); tail = hear.built.output; } } catch (e) { hear.built = null; }
  }
  tail.connect(hear.an);
  tail.connect(hear.out);
  hear.key = voice + '|' + (typeof voiceAmt === 'function' ? voiceAmt(voice) : '');
}
async function hearStop() {
  if (!hearOn) return;
  hearOn = false;
  const h = hear; hear = null;
  if (h) {
    clearTimeout(h.timer); clearInterval(h.watch); cancelAnimationFrame(h.raf);
    if (h.built) h.built.nodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
    try { h.src.disconnect(); h.g.disconnect(); h.out.disconnect(); } catch (e) {}
  }
  micTesting = false;
  document.body.classList.remove('hearing');
  setTimeout(micPolicy, 0);
  document.dispatchEvent(new CustomEvent('girgir:hear', { detail: { on: false } }));
}
async function hearStart() {
  if (hearOn || micTesting) return;
  micTesting = true;
  try { await acquireMic(); } catch (e) { micTesting = false; toast(micBlockedText(), 4000); micPolicy(); return; }
  const ctx = audio();
  if (!ctx || !micRaw) { micTesting = false; micPolicy(); return; }
  const g = ctx.createGain();
  g.gain.value = micGain / 100;
  const out = ctx.createGain();
  out.gain.value = volumeWorks ? volume / 100 : 1;
  out.connect(ctx.destination);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  const src = ctx.createMediaStreamSource(micRaw);
  src.connect(g);
  hearOn = true;
  hear = { ctx, g, out, an, src, built: null, key: '', raf: 0, timer: 0, watch: 0 };
  hearBuild();
  document.body.classList.add('hearing');
  /* A change of voice or strength rebuilds the sound at once. */
  hear.watch = setInterval(() => {
    if (!hear) return;
    if (hear.key !== voice + '|' + voiceAmt(voice)) hearBuild();
    if (hear.g.gain.value !== micGain / 100) hear.g.gain.value = micGain / 100;
  }, 250);
  hear.timer = setTimeout(hearStop, HEAR_MS);
  const buf = new Float32Array(an.fftSize);
  const draw = () => {
    if (!hear) return;
    an.getFloatTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
    document.body.style.setProperty('--hear', Math.min(1, peak * 1.6).toFixed(2));
    hear.raf = requestAnimationFrame(draw);
  };
  draw();
  document.dispatchEvent(new CustomEvent('girgir:hear', { detail: { on: true } }));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hearStop(); });

//#both
/* Where sound comes out, in the Android app: Auto, the loudspeaker, the
   earpiece (like a phone call), Bluetooth or headphones, from Android's own
   list (AudioRoutePlugin). The choice is kept. */
const ROUTE_LABELS = {
  auto: ['\u2728', 'Auto'], speaker: ['\u{1F4E2}', 'Loudspeaker'], earpiece: ['\u{1F4DE}', 'Earpiece'],
  bluetooth: ['\u{1F3A7}', 'Bluetooth'], wired: ['\u{1F3A7}', 'Headphones'], usb: ['\u{1F3A7}', 'USB'],
  hearing: ['\u{1F9BB}', 'Hearing aid']
};
function audioRoutePlugin() {
  const c = window.Capacitor;
  return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.AudioRoute;
}
//#cell
/* This call only; the choice in Sound stays as it was. '' = back to it. */
let routeNow = null;
function callRoute(kind) {
  const AR = audioRoutePlugin();
  if (AR && AR.callRoute) AR.callRoute({ kind }).then(renderRoutes).catch(() => {});
}
/* Is it coming out loud? Auto means the loudspeaker unless a headset is on. */
function routeLoud() {
  const c = routeNow && routeNow.chosen;
  return c === 'speaker' || (c === 'auto' && !routeNow.devices.some(d => !/^(speaker|earpiece)$/.test(d.kind)));
}
if (audioRoutePlugin()) {
  $('togCallEar').hidden = false;
  prefSwitch('togCallEar', 'girgir-call-ear', on => { const AR = audioRoutePlugin(); if (AR.callEar) AR.callEar({ on }).catch(() => {}); });
  /* The setting can come from an old phone (Move to a new phone): tell Android too. */
  try { audioRoutePlugin().callEar({ on: prefGet('girgir-call-ear', '0') === '1' }).catch(() => {}); } catch (e) {}
}
//#both
function renderRoutes(st) {
  const box = $('outChips');
  if (!box || !st || !Array.isArray(st.devices)) return;
//#cell
  routeNow = st;
//#both
  box.hidden = false;
  if (ui.outRow) ui.outRow.hidden = true;
  box.innerHTML = '';
  const seen = new Set();
  [{ kind: 'auto' }].concat(st.devices).forEach(d => {
    if (!ROUTE_LABELS[d.kind] || seen.has(d.kind)) return;
    seen.add(d.kind);
    const [ic, label] = ROUTE_LABELS[d.kind];
    const b = document.createElement('button');
    b.className = 'chip';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String((st.chosen || 'auto') === d.kind));
    b.innerHTML = '<span class="chip-ic">' + ic + '</span><b></b>';
    b.querySelector('b').textContent = d.kind === 'bluetooth' && d.name ? d.name : label;
    b.onclick = () => {
      audioRoutePlugin().set({ kind: d.kind })
        .then(r => renderRoutes(r))
        .catch(() => toast('This phone would not switch output', 3000));
    };
    box.append(b);
  });
}
function nativeRoutes() {
  const AR = audioRoutePlugin();
  if (!AR) return false;
  try {
    if (!nativeRoutes.wired) { nativeRoutes.wired = true; AR.addListener('routes', renderRoutes); }
    AR.list().then(renderRoutes).catch(() => {});
    return true;
  } catch (e) { return false; }
}
if ($('btnSound')) $('btnSound').onclick = () => { openSound(true); const AR = audioRoutePlugin(); if (AR) AR.list().then(renderRoutes).catch(() => {}); };
if ($('btnSoundClose')) $('btnSoundClose').onclick = () => openSound(false);
if ($('soundSheet')) $('soundSheet').addEventListener('click', e => { if (e.target === $('soundSheet')) openSound(false); });
if ($('btnMicOff')) $('btnMicOff').onclick = () => {
  micOff = !micOff;
  sendProfileSoon();
  if (micOff) setLive(false);
  else if (mode === 'open' && !openMuted && channelUp) setLive(true);
  micPolicy();
  paintSound();
};
if ($('btnSpkOff')) $('btnSpkOff').onclick = () => {
  speakerOff = !speakerOff;
  sendProfileSoon();
  syncDuck();
  paintSound();
};

/* Replay: each message someone sends (from pressing to letting go) is kept
   on this phone until the next one replaces it, so it can be heard again.
   Long open-mic stretches (hands-free) are not kept. */
var REPLAY_KEY = 'girgir-replay';
var REPLAY_MAX_MS = 60000;
var replaySeq = 0, replayAgeTimer = 0;
var rec = null, recSkip = '', lastMsg = null, replayEl = null, ownRec = null, lastOwn = null, replaying = '';
function replayOn() { return prefGet(REPLAY_KEY, '1') === '1'; }
/* Replay records only when it is cheap (0.97 / 0.44): not on a low battery
   (20% or less, not charging), not while Girgir is off screen, not in a
   big group (over six others). */
function replayRecOk() {
  if (!replayOn() || document.hidden) return false;
  if (myBattery && myBattery.lvl <= 20 && !myBattery.chg) return false;
  return loadLevel < 2;
}
/* The last message of each person, kept on their circle (0.97 / 0.44): a
   ↻ badge on the circle plays it; a dot while it is new. */
var msgBy = new Map();
function replayWatch() {
  if (typeof MediaRecorder === 'undefined') return;
  let src = null;
  if (replayRecOk()) {
    if (remoteLive && remoteStream) src = { key: 'p', who: peerTalker || peerName, stream: remoteStream };
    else {
      const x = joinedExtras().find(x => x.live && x.stream);
      if (x) src = { key: 'x' + x.id, who: x.talker || x.name, stream: x.stream };
    }
  }
  if (!src || src.key !== recSkip) recSkip = src ? recSkip : '';
  if (rec && (!src || src.key !== rec.key)) finishRec(false);
  if (src && !rec && src.key !== recSkip) startRec(src);
}
function startRec(src) {
  let mr;
  try { mr = new MediaRecorder(new MediaStream(src.stream.getAudioTracks())); } catch (e) { return; }
  const r = { key: src.key, who: src.who || '', mr, chunks: [], start: Date.now() };
  mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); };
  r.cap = setTimeout(() => { if (rec === r) { recSkip = r.key; finishRec(true); } }, REPLAY_MAX_MS);
  try { mr.start(); } catch (e) { return; }
  if (replyFrom && replyFrom.key === src.key && Date.now() - replyFrom.at < 4000) r.re = replyFrom;
  replyFrom = null;
  rec = r;
}
function finishRec(drop) {
  const r = rec;
  rec = null;
  if (!r) return;
  clearTimeout(r.cap);
  const ms = Date.now() - r.start;
  r.mr.onstop = () => {
    if (drop || ms < 500 || !r.chunks.length) return;
    const blob = new Blob(r.chunks, { type: r.mr.mimeType || 'audio/webm' });
    const old = msgBy.get(r.key);
    lastMsg = { url: URL.createObjectURL(blob), blob, who: r.who, ms, at: Date.now(), fresh: true, n: ++replaySeq, key: r.key, re: r.re };
    msgBy.set(r.key, lastMsg);
    replayKeep(lastMsg, old);
    paintReplay();
    replayFlash();
  };
  try { r.mr.stop(); } catch (e) { /* already stopped */ }
}
/* Your own last message too, as they heard it (with the voice), to check
   how a voice sounds. Recorded from what is sent while you talk. */
function ownRecStart() {
  if (!replayRecOk() || ownRec || !live || typeof MediaRecorder === 'undefined' || !micTrack) return;
  let mr;
  try { mr = new MediaRecorder(new MediaStream([micTrack])); } catch (e) { return; }
  const r = { mr, chunks: [], start: Date.now(), voice: voice, re: replyNow };
  mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); };
  r.cap = setTimeout(() => { if (ownRec === r) ownRecStop(true); }, REPLAY_MAX_MS);
  try { mr.start(); } catch (e) { return; }
  ownRec = r;
}
function ownRecStop(drop) {
  const r = ownRec;
  ownRec = null;
  if (!r) return;
  clearTimeout(r.cap);
  const ms = Date.now() - r.start;
  r.mr.onstop = () => {
    if (drop || ms < 500 || !r.chunks.length) return;
    const blob = new Blob(r.chunks, { type: r.mr.mimeType || 'audio/webm' });
    const old = lastOwn;
    lastOwn = { url: URL.createObjectURL(blob), blob, ms, voice: r.voice, me: true, who: 'You', at: Date.now(), n: ++replaySeq, key: 'me', re: r.re };
    replayKeep(lastOwn, old);
    paintReplay();
  };
  try { r.mr.stop(); } catch (e) { /* already stopped */ }
}
/* The last ten messages (0.99 / 0.46), anyone's and yours, newest first,
   in Pulse's Clips: each plays again and can be saved. Each clip is decoded
   once as it arrives and trimmed to its sound: the recorder starts before
   the voice reaches this phone, which left about a second of silence at the
   start of every replay. A replay then starts on the first word at once
   (Web Audio from the decoded clip, no media element to wait for). */
var REPLAY_LOG_MAX = 10, replayLog = [], replayingClip = null;
/* A reply (Walkie): replyTo is the message picked, replyNow what the words being
   said now answer. The others hear about it just before the voice comes, so their
   phone writes it on that message. */
var replyTo = null, replyNow = null, replyFrom = null;
function replyPick(c) {
  replyTo = c || null;
  paintClean();
  if (stg.tab === 'clips') renderClips();
}
function replySend(on) {
  if (!on) { replyNow = null; if (replyTo && replyTo.said) { delete replyTo.said; replyPick(null); } return; }
  if (!replyTo) return;
  replyTo.said = true;
  replyNow = { who: replyTo.who || 'Them', s: Math.max(1, Math.round(replyTo.ms / 1000)) };
  sendAll({ t: 'trep', who: replyNow.who, s: replyNow.s });
}
function replyIn(key, m) {
  const who = cleanList(m.who), s = Math.max(1, Math.min(60, Number(m.s) | 0));
  if (who) replyFrom = { key, who: who === myName ? 'you' : who, s, at: Date.now() };
}
/* Deleting waits six seconds for an Undo, then the message is gone. */
function clipDelete(c) {
  if (replayingClip === c) playClip('n' + c.n);
  if (replyTo === c) replyPick(null);
  c.gone = setTimeout(() => clipDrop(c), 6000);
  paintReplay();
}
function clipKeep(c) { clearTimeout(c.gone); c.gone = 0; paintReplay(); }
function clipDrop(c) {
  if (!c.gone) return;
  replayLog = replayLog.filter(x => x !== c);
  msgBy.forEach((v, k) => { if (v === c) msgBy.delete(k); });
  if (lastOwn === c) lastOwn = null;
  if (lastMsg === c) lastMsg = null;
  URL.revokeObjectURL(c.url);
  paintReplay();
}
function clipInUse(c) { return replayLog.includes(c) || lastOwn === c || [...msgBy.values()].includes(c); }
function replayKeep(clip, old) {
  replayLog.unshift(clip);
  while (replayLog.length > REPLAY_LOG_MAX) { const gone = replayLog.pop(); if (!clipInUse(gone)) URL.revokeObjectURL(gone.url); }
  if (old && !clipInUse(old)) URL.revokeObjectURL(old.url);
  clipPrep(clip);
}
function clipPrep(clip) {
  if (clip.prep) return clip.prep;
  const ctx = audio();
  if (!ctx || !clip.blob) return Promise.resolve(null);
  clip.prep = clip.blob.arrayBuffer().then(b => ctx.decodeAudioData(b)).then(buf => {
    const d = buf.getChannelData(0), sr = buf.sampleRate;
    let peak = 0;
    for (let i = 0; i < d.length; i += 4) { const v = Math.abs(d[i]); if (v > peak) peak = v; }
    const thr = Math.max(0.012, peak * 0.06);
    let a = 0, z = d.length - 1;
    while (a < d.length && Math.abs(d[a]) < thr) a++;
    while (z > a && Math.abs(d[z]) < thr) z--;
    if (a >= d.length) { a = 0; z = d.length - 1; }
    clip.buf = buf;
    clip.lead = Math.max(0, a / sr - 0.06);
    clip.end = Math.min(buf.duration, z / sr + 0.25);
    clip.ms = Math.max(300, Math.round((clip.end - clip.lead) * 1000));
    const bars = 48, i0 = Math.floor(clip.lead * sr), i1 = Math.floor(clip.end * sr);
    const step = Math.max(1, Math.floor((i1 - i0) / bars)), p = [];
    for (let i = 0; i < bars; i++) {
      let m = 0;
      for (let k = i0 + i * step; k < i0 + (i + 1) * step && k < i1; k++) { const v = Math.abs(d[k]); if (v > m) m = v; }
      p.push(m);
    }
    const top = Math.max(0.05, ...p);
    clip.peaks = p.map(v => v / top);
    if (stg.tab === 'clips') renderClips();
    paintReplay();
    return buf;
  }).catch(() => { clip.peaks = clip.peaks || []; return null; });
  return clip.prep;
}
function clipPlayBuf(clip, which) {
  const ctx = audio();
  if (!ctx) return false;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = clip.buf;
  g.gain.value = typeof volume === 'number' ? volume / 100 : 1;
  src.connect(g);
  g.connect(ctx.destination);
  const t0 = ctx.currentTime;
  const el = { pause() { try { src.stop(); } catch (e) { /* done */ } }, get currentTime() { return ctx.currentTime - t0; } };
  src.onended = () => {
    try { g.disconnect(); } catch (e) { /* gone */ }
    if (replayEl === el) { replayEl = null; replaying = ''; replayingClip = null; paintReplay(); }
  };
  src.start(0, clip.lead || 0, Math.max(0.1, (clip.end || clip.buf.duration) - (clip.lead || 0)));
  replayEl = el;
  replaying = which;
  replayingClip = clip;
  paintReplay();
  /* On the call screen a replay plays where you are. */
  if (!cleanScreen) { stg.pinnedAt = Date.now(); stageShow('clips'); }
  requestAnimationFrame(clipProgress);
  return true;
}
/* What is saved: the trimmed sound as a WAV once decoded, else the clip as
   recorded. */
function clipFile(clip) {
  const stamp = new Date(clip.at || Date.now()).toTimeString().slice(0, 8).replace(/:/g, '');
  const base = 'girgir-' + (clip.me ? 'mine' : String(clip.who || 'message').replace(/[^\w-]+/g, '_')) + '-' + stamp;
  const b = clip.buf;
  if (!b) return { blob: clip.blob, name: base + (/mp4/.test(clip.blob.type) ? '.m4a' : '.webm') };
  const sr = b.sampleRate, i0 = Math.floor((clip.lead || 0) * sr), i1 = Math.floor((clip.end || b.duration) * sr);
  const d = b.getChannelData(0).subarray(i0, i1), n = d.length;
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return { blob: new Blob([v], { type: 'audio/wav' }), name: base + '.wav' };
}
/* The ↻ badge on each circle with a message to play again. */
function paintReplayBadges() {
  if (!ui.groupRow) return;
  ui.groupRow.querySelectorAll('.pp').forEach(d => {
    const key = d.classList.contains('me') ? 'me' : d.dataset.id;
    let clip = replayOn() ? (key === 'me' ? lastOwn : msgBy.get(key)) : null;
    if (clip && clip.gone) clip = null;
    let b = d.querySelector('.pp-rp');
    if (!clip) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('button');
      b.className = 'pp-rp';
      b.onclick = ev => { ev.stopPropagation(); playClip(key); };
      d.append(b);
    }
    const secs = Math.max(1, Math.round(clip.ms / 1000));
    const playing = replaying === key;
    const icon = playing ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" class="solid"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M5 4.5V9h4.5"/><path d="M10.5 9.5v5l4-2.5z" class="solid"/></svg>';
    if (b.dataset.icon !== String(playing)) { b.innerHTML = icon; b.dataset.icon = String(playing); }
    b.classList.toggle('fresh', !!clip.fresh);
    b.classList.toggle('playing', playing);
    b.setAttribute('aria-label', (playing ? 'Stop' : (clip.fresh ? 'New message. ' : '') + 'Play again') + ': ' +
      (key === 'me' ? 'your last message' : (clip.who || 'their last message')) + ', ' + secs + ' seconds');
  });
}
function paintReplay() {
  paintReplayBadges();
  if (typeof renderClips === 'function' && stg.tab === 'clips') renderClips();
  const on = replayOn();
  const b = $('btnReplay');
  if (b) {
    b.hidden = !lastMsg || !on;
    if (lastMsg) {
      const secs = Math.max(1, Math.round(lastMsg.ms / 1000));
      /* Which message this is: NEW until played, and how long ago it came
         (two messages of the same length otherwise look the same). */
      b.textContent = (replaying === 'them' ? '\u25a0 Stop' : '\u21bb Replay') + (lastMsg.who ? ' ' + lastMsg.who : '') + ' \u00b7 ' + secs + ' s \u00b7 ' + replayAge(lastMsg.at);
      if (lastMsg.fresh) { const nw = document.createElement('i'); nw.className = 'rp-new'; nw.textContent = 'NEW'; b.append(nw); }
      b.classList.toggle('fresh', !!lastMsg.fresh);
      b.classList.toggle('playing', replaying === 'them');
      b.setAttribute('aria-label', (lastMsg.fresh ? 'New message. ' : '') + 'Replay ' + (lastMsg.who || 'the last message') + ', ' + secs + ' seconds, ' + replayAge(lastMsg.at));
    }
  }
  const m = $('btnReplayMe');
  if (m) {
    m.hidden = !lastOwn || !on;
    if (lastOwn) {
      const secs = Math.max(1, Math.round(lastOwn.ms / 1000));
      const v = lastOwn.voice && lastOwn.voice !== 'off' ? ' ' + voiceInfo(lastOwn.voice).face : '';
      m.textContent = (replaying === 'me' ? '\u25a0 Stop' : '\u21bb Mine') + v + ' \u00b7 ' + secs + ' s';
      m.classList.toggle('playing', replaying === 'me');
    }
  }
}
function replayAge(at) {
  const s = Math.round((Date.now() - (at || Date.now())) / 1000);
  if (s < 10) return 'now';
  if (s < 60) return s + ' s ago';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
/* A new message: the chip pops once, and its age keeps itself up to date. */
function replayFlash() {
  const b = lastMsg && ui.groupRow && ui.groupRow.querySelector('.pp[data-id="' + lastMsg.key + '"] .pp-rp');
  if (b) { b.classList.remove('rp-in'); void b.offsetWidth; b.classList.add('rp-in'); }
  clearInterval(replayAgeTimer);
  replayAgeTimer = setInterval(() => { if (!lastMsg) { clearInterval(replayAgeTimer); return; } paintReplay(); }, 5000);
}
function clearReplay() {
  if (typeof songEnd === 'function') songEnd(false);
  if (rec) finishRec(true);
  if (ownRec) ownRecStop(true);
  if (replayEl) { replayEl.pause(); replayEl = null; }
  replaying = '';
  msgBy.forEach(c => URL.revokeObjectURL(c.url));
  msgBy.clear();
  replayLog.forEach(c => clearTimeout(c.gone));
  replyTo = replyNow = replyFrom = null;
  replayLog.forEach(c => URL.revokeObjectURL(c.url));
  replayLog = [];
  replayingClip = null;
  if (lastOwn) URL.revokeObjectURL(lastOwn.url);
  lastMsg = null;
  lastOwn = null;
  paintReplay();
}
/* which: 'me', 'them' (the latest message), or a circle's id. */
function playClip(which) {
  const clip = which === 'me' ? lastOwn : which === 'them' ? lastMsg
    : /^n\d+$/.test(which) ? replayLog.find(c => 'n' + c.n === which) : msgBy.get(which);
  if (clip && which !== 'me') clip.fresh = false;
  if (replayEl) {
    replayEl.pause();
    replayEl = null;
    const was = replaying, wasClip = replayingClip;
    replaying = '';
    replayingClip = null;
    paintReplay();
    if (was === which || (clip && wasClip === clip)) return;
  }
  if (!clip) return;
  if (clip.buf && clipPlayBuf(clip, which)) return;
  replayingClip = clip;
  const a = new Audio(clip.url);
  replayEl = a;
  a.onended = a.onerror = () => { if (replayEl === a) { replayEl = null; replaying = ''; replayingClip = null; paintReplay(); } };
  outputLike(a);
  a.play().then(() => {
    replaying = which;
    paintReplay();
    if (!cleanScreen) { stg.pinnedAt = Date.now(); stageShow('clips'); }
    requestAnimationFrame(clipProgress);
  }).catch(() => { replayEl = null; replaying = ''; replayingClip = null; paintReplay(); });
}
/* The replay chips live in the link line's place (that line is the least
   needed thing on the call screen), so they never cover the circles. */
(function () {
  const ll = document.querySelector('#viewLive .linkline'), rr = document.querySelector('#viewLive .replay-row');
  if (ll && rr) ll.after(rr);
})();
if ($('btnReplay')) $('btnReplay').onclick = () => playClip('them');
if ($('btnReplayMe')) $('btnReplayMe').onclick = () => playClip('me');
if ($('togReplay')) {
  $('togReplay').setAttribute('aria-pressed', String(replayOn()));
  $('togReplay').onclick = () => {
    prefSet(REPLAY_KEY, replayOn() ? '0' : '1');
    $('togReplay').setAttribute('aria-pressed', String(replayOn()));
    if (!replayOn()) clearReplay(); else paintReplay();
  };
}
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) clearReplay(); });

