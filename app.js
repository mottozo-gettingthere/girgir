/* Girgir — peer-to-peer LAN intercom. No server, no internet.
   Signalling is a two-step QR exchange; audio and control run over WebRTC. */
(() => {
'use strict';

const PROTO = 'E1';
const $ = id => document.getElementById(id);

/* This tool keeps no records: no history, no recordings, no settings carried
   between launches. Flip this to true if you would rather it remembered your
   mode, toggles and volume. */
/* Must match the number in version.json and the cache name in sw.js.

   This is version 12's code, shipped above 35. The number had to go up: the
   updater only ever offers a build newer than the installed one, and a phone
   running 35 would never be offered a 12, so a revert shipped as 12 would
   reach nobody. The settings line says which code is actually running. */
const APP_VERSION = 121;
const CODE_OF = 12;

/* Shown as 0.NN. The updater still compares the whole number, so a phone on
   45 is offered 46 exactly as before. */
function verText(n) { return n >= 100 ? (n / 100).toFixed(2) : '0.' + String(n).padStart(2, '0'); }

const REMEMBER_SETTINGS = false;
const INSTALLED_KEY = 'girgir-installed';
const NAME_KEY = 'girgir-name';
const LAST_KEY = 'girgir-last';
/* Also kept: choices the person made that both modes share (ping sound,
   vibration, the floating talk button) and the app's update notes. They
   hold no call data. Without them every launch in this mode forgot them. */
const SHARED_KEEP_KEYS = ['girgir-news', 'girgir-agreed', 'girgir-mutes', 'girgir-av', 'girgir-avs', 'girgir-av-pic', 'girgir-av-pics', 'girgir-name-font', 'girgir-name-fonts', 'girgir-ping-tone', 'girgir-sos', 'girgir-pulse-view', 'girgir-fun-key', 'girgir-react-key', 'girgir-react-tab', 'girgir-log', 'girgir-full-call', 'girgir-bar-reel', 'girgir-call-ear', 'girgir-native-voice', 'girgir-datasaver', 'girgir-show-call', 'girgir-vibe', 'girgir-bubble', 'girgir-bubble-asked',
  'girgir-morse-sort', 'girgir-morse-show', 'girgir-morse-guide', 'girgir-tour',
  'girgir-game', 'girgir-tables', 'girgir-words-seen', 'girgir-update-checked', 'girgir-update-auto', 'girgir-update-ready', 'girgir-people-view', 'girgir-replay', 'girgir-mood', 'girgir-show-batt', 'girgir-show-net', 'girgir-songs', 'girgir-voice-amt', 'girgir-songbook', 'girgir-clean', 'girgir-saver', 'girgir-holdhint', 'girgir-status', 'girgir-status-at', 'girgir-bio', 'girgir-friendable', 'girgir-ftag', 'girgir-push-token', 'girgir-beta', 'girgir-ear', 'girgir-lefty', 'girgir-follow', 'girgir-push-hand', 'girgir-links-asked', 'girgir-links-want', 'girgir-pad-shake', 'girgir-pad-words', 'girgir-piano-tune', 'girgir-guitar-tune', 'girgir-touch-strength', 'girgir-feel-keys', 'girgir-metro', 'girgir-ringtone', 'girgir-loop-mixok', 'girgir-loop-tour', 'girgir-trivia', 'girgir-trivia-seen'];
const KEEP_KEYS = [INSTALLED_KEY, NAME_KEY, LAST_KEY].concat(SHARED_KEEP_KEYS);
/* Girgir 5G (/cell/) is a separate app on this same origin, so it shares
   this storage. Its keys start with this and are left alone. */
const OTHER_APP_PREFIX = 'girgir5g-';

const ui = {
  brandDot: $('brandDot'), pill: $('statePill'), bars: $('bars'), help: $('btnHelp'),
  views: {
    setup: $('viewSetup'), help: $('viewHelp'), code: $('viewCode'),
    scan: $('viewScan'), live: $('viewLive'), drill: $('viewDrill')
  },
  btnDrill: $('btnDrill'), drillPrompt: $('drillPrompt'), drillSub: $('drillSub'),
  drillPanel: $('drillPanel'), drillSyms: $('drillSyms'), drillCands: $('drillCands'),
  drillChoices: $('drillChoices'), drillKey: $('drillKey'), drillFeedback: $('drillFeedback'),
  drillScore: $('drillScore'), btnDrillSend: $('btnDrillSend'), btnDrillHear: $('btnDrillHear'),
  btnDrillDigits: $('btnDrillDigits'), btnDrillMarks: $('btnDrillMarks'),
  btnDrillReplay: $('btnDrillReplay'), btnDrillSkip: $('btnDrillSkip'),
  btnDrillBack: $('btnDrillBack'), btnDrillChart: $('btnDrillChart'),
  morseSheet: $('morseSheet'), morseChart: $('morseChart'), btnMorseClose: $('btnMorseClose'),
  btnDrillLive: $('btnDrillLive'), drillTogs: $('drillTogs'), freeKeyer: $('freeKeyer'),
  freePhrase: $('freePhrase'), btnMorse: $('btnMorse'), callKeyer: $('callKeyer'),
  callPhrase: $('callPhrase'),
  btnCreate: $('btnCreate'), btnJoin: $('btnJoin'), btnGuide: $('btnGuide'),
  helpBack: $('btnHelpBack'), storeUsed: $('storeUsed'), btnClear: $('btnClear'),
  codeStep: $('codeStep'), codeHint: $('codeHint'), qrCanvas: $('qrCanvas'),
  btnNext: $('btnNext'), codeText: $('codeText'), btnCopy: $('btnCopy'),
  scanStep: $('scanStep'), scanHint: $('scanHint'), cam: $('cam'),
  camWrap: document.querySelector('.cam-wrap'),
  pasteText: $('pasteText'), btnPaste: $('btnPaste'),
  cancel1: $('btnCancel1'), cancel2: $('btnCancel2'),
  statusText: $('statusText'), liveBanner: $('liveBanner'),
  meterYou: $('meterYou'), meterThem: $('meterThem'),
  vLink: $('vLink'), vBattYou: $('vBattYou'), vBattThem: $('vBattThem'), vInput: $('vInput'),
  volRow: $('volRow'), vol: $('vol'), volVal: $('volVal'), volNote: $('volNote'),
  outRow: $('outRow'), outSel: $('outSel'), outNote: $('outNote'),
  talk: $('talkBtn'), talkLabel: $('talkLabel'),
  ping: $('pingBtn'),
  togHalf: $('togHalf'), togRoger: $('togRoger'), togRange: $('togRange'),
  groupRow: $('groupRow'), btnAdd: $('btnAdd'),
  meters: document.querySelector('#viewLive .meters'), hangup: $('btnHangup'),
  vNet: $('vNet'), btnRelink: $('btnRelink'),
  sheet: $('sheet'), btnSettings: $('btnSettings'), btnSheetClose: $('btnSheetClose'),
  installBar: $('installBar'), installText: $('installText'), btnInstall: $('btnInstall'),
  btnInstallHide: $('btnInstallHide'), nameIn: $('nameIn'),
  routeRow: $('routeRow'), btnEarpiece: $('btnEarpiece'), btnSpeaker: $('btnSpeaker'),
  voice: $('voiceBtn'), voiceFace: $('voiceFace'), voiceName: $('voiceName'),
  updateBar: $('updateBar'), updateText: $('updateText'), btnUpdate: $('btnUpdate'),
  verNow: $('verNow'), verLatest: $('verLatest'), verFoot: $('verFoot'),
  dropBar: $('dropBar'), dropText: $('dropText'), btnDropPair: $('btnDropPair'),
  watching: $('watching'), codeCam: $('codeCam'),
  btnCamSwitch: $('btnCamSwitch'), btnCamSwitch2: $('btnCamSwitch2'),
  resumeBar: $('resumeBar'), resumeText: $('resumeText'),
  btnResume: $('btnResume'), btnResumeHide: $('btnResumeHide'),
  labelYou: $('labelYou'), labelThem: $('labelThem'),
  micLvl: $('micLvl'), micVal: $('micVal'), togAwake: $('togAwake'), togBg: $('togBg'),
  flash: $('flash'), toast: $('toast'), remoteAudio: $('remoteAudio'),
  btnBack: $('btnBack'), pop: $('pop'), popTitle: $('popTitle'), popText: $('popText'), btnPopOk: $('btnPopOk')
};

/* ---------------- state ---------------- */

let pc = null, dc = null;
let micStream = null, micTrack = null, remoteStream = null;
let micRaw = null, micRawTrack = null, micGainNode = null, micGain = 100;
let myName = '', peerName = '';
let amOfferer = false, recoverTimer = 0, recovering = false;
let standbyCode = '', standbyTimer = 0, lastHeard = 0;
let route = 'earpiece';
let micDest = null, voice = 'off', voiceNodes = [], micHead = null;
let voiceTapTimer = 0, lastVoiceTap = 0, pingTaps = [];
let mode = 'hold', live = false, openMuted = false, remoteLive = false;
let halfDuplex = false, rogerBeep = true, volume = 100, keepAwake = true;
let actx = null, micAnalyser = null, remoteAnalyser = null, rafId = 0;
let scanning = false, scanStream = null, jsqrLoad = null;
let wakeLock = null, hbTimer = 0, statsTimer = 0, rtt = null;
let pingSeq = 0, duckTimer = 0, holdTimer = 0, alarmTimer = 0, urgentArmed = false;
let helpReturn = 'setup', volumeWorks = false;
let lastLost = null, lastRecv = null;
let extras = [], adding = null, hub = null, hubTimer = 0;
let extraSeq = 0, relaySeq = 0, groupSize = 0, peerTalker = '';
let savedCancel1 = null, savedCancel2 = null;

/* ---------------- settings ---------------- */

/* Wipe anything a previous version or session left on this device. */
function purgeStoredData() {
  try {
    if (!REMEMBER_SETTINGS) {
      /* The only thing carried between launches. iOS gives a page no way to
         tell it has already been added to the home screen, so without this
         the install hint would nag forever in a Safari tab. One boolean -
         no call data of any kind survives a launch. */
      const drop = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && !KEEP_KEYS.includes(k) && !k.startsWith(OTHER_APP_PREFIX)) drop.push(k);
      }
      drop.forEach(k => localStorage.removeItem(k));
    }
    sessionStorage.clear();
  } catch (e) { /* storage blocked */ }
  try {
    if (indexedDB.databases) {
      indexedDB.databases()
        /* Your own sound pads (Music › Mine) are kept. */
        .then(dbs => dbs.forEach(db => db.name && db.name !== 'girgir-sounds' && db.name !== 'girgir-dmfiles' && indexedDB.deleteDatabase(db.name)))
        .catch(() => {});
    }
  } catch (e) { /* not supported */ }
}

function load() {
  if (!REMEMBER_SETTINGS) return;
  try {
    const s = JSON.parse(localStorage.getItem('girgir') || '{}');
    if (s.mode) mode = s.mode;
    /* Half duplex was on by default until Wi-Fi 0.81 / 5G 0.27; the owner
       wants to hear everyone while talking (the floating button too), so a
       setting saved before then starts off. */
    if (typeof s.halfDuplex === 'boolean' && s.hd2) halfDuplex = s.halfDuplex;
    if (typeof s.rogerBeep === 'boolean') rogerBeep = s.rogerBeep;
    if (typeof s.volume === 'number') volume = s.volume;
  } catch (e) { /* storage unavailable */ }
}
function save() {
  if (!REMEMBER_SETTINGS) return;
  try {
    localStorage.setItem('girgir', JSON.stringify({ mode, halfDuplex, hd2: true, rogerBeep, volume }));
  } catch (e) { /* storage unavailable */ }
}

/* ---------------- small helpers ---------------- */

function show(name) {
  Object.entries(ui.views).forEach(([k, v]) => { v.hidden = (k !== name); });
  /* Which screen is up, for the header (it is tighter in a call). */
  document.body.dataset.view = name;
  /* The back arrow, top left, on every screen but the start and the call. */
  if (ui.btnBack) ui.btnBack.hidden = name === 'setup' || name === 'live';
  /* In a call, Relink takes the top right; Settings is in the bar below. */
  if (ui.btnRelink) ui.btnRelink.hidden = name !== 'live';
  if (ui.btnSettings) ui.btnSettings.hidden = name === 'live';
  /* The ? stays in the header on every screen; in a call it explains the
     call screen (or, on the Morse screen, keying). */
  if (ui.help) ui.help.hidden = false;
}

/* One step back: the top-left arrow, and Android's back button (through
   android-app/native.js). Says whether there was anywhere to go back to;
   on the start screen or in a call there is not, and the app then just
   goes to the background (a call keeps going). */
/* A card that asks once and goes by itself (0.99 / 0.46): a bar shows the
   time left; when it runs out, or the card is closed (×, a tap outside,
   Back), the default happens. Only one at a time. */
var timedNow = null;
function timedClose() { if (!timedNow) return false; timedNow.done(timedNow.def); return true; }
function timedCard(title, text, buttons, ms, def, slim) {
  if (timedNow) timedNow.done(timedNow.def);
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet ask-sheet timed-sheet' + (slim ? ' tc-slim' : '');
    const card = document.createElement('div');
    card.className = 'sheet-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', title);
    const head = document.createElement('div');
    head.className = 'sheet-head';
    const h = document.createElement('h2');
    h.className = 'ask-title';
    h.textContent = title;
    const x = document.createElement('button');
    x.className = 'icon-btn';
    x.setAttribute('aria-label', 'Skip');
    x.textContent = '\u00d7';
    head.append(h, x);
    card.append(head);
    if (text) { const p = document.createElement('p'); p.className = 'snd-hint'; p.textContent = text; card.append(p); }
    const row = document.createElement('div');
    row.className = 'help-foot';
    const me = { def, done: null };
    let t = 0;
    me.done = v => { if (timedNow !== me) return; timedNow = null; clearTimeout(t); wrap.remove(); resolve(v); };
    buttons.forEach(b => {
      const e = document.createElement('button');
      e.className = 'btn' + (b.primary ? ' primary' : '') + (b.value === def ? ' is-def' : '');
      e.textContent = b.label;
      e.onclick = () => me.done(b.value);
      row.append(e);
    });
    card.append(row);
    const bar = document.createElement('div');
    bar.className = 'tc-bar';
    const fill = document.createElement('i');
    fill.style.transitionDuration = ms + 'ms';
    bar.append(fill);
    card.append(bar);
    wrap.append(card);
    x.onclick = () => me.done(def);
    wrap.addEventListener('click', e => { if (e.target === wrap) me.done(def); });
    document.body.append(wrap);
    timedNow = me;
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = '0%'; }));
    t = setTimeout(() => me.done(def), ms);
  });
}
/* Android's Back with nothing left to close, during a call or a group
   link (owner, 0.99 / 0.46): ask before going to the background. Keep
   linked: native.js then asks about the floating button (or goes straight
   on when it is already on). End, or nothing chosen, or skipped: the call
   ends and Girgir closes, so nothing runs in the background unasked. */
window.girgirTimed = (title, text, buttons, ms, def) => timedCard(title, text, buttons, ms, def);
window.girgirEndCall = () => { try { hangUp(); } catch (e) { /* already ended */ } };
window.girgirLeaveAsk = (keepLinked, quit) => {
  const inCall = anyLinkOpen() || (typeof house !== 'undefined' && !!house);
  if (!inCall) return false;
  timedCard('Keep linked in the background?', 'Yes: the call carries on while you use other apps. If you do nothing, the call ends and Girgir closes.',
    [{ label: 'Yes, keep linked', value: 'bg', primary: true }, { label: 'End the call and close', value: 'end' }], 7000, 'end')
    .then(v => {
      if (v === 'bg') keepLinked();
      else { hangUp(); setTimeout(quit, 300); }
    });
  return true;
};

function goBack() {
  /* Leaving without agreeing is leaving. */
  if (agreeUp()) return false;
  if ($('agree') && !$('agree').hidden) { $('agree').remove(); return true; }
  if (newsTourClose()) return true;
  if (endSlideClose()) return true;
  if (timedClose()) return true;
  if (sosBack()) return true;
  if (musBack()) return true;
  if (holdPickClose()) return true;
  if (personOpen()) { personClose(); return true; }
  if (circlesOpen) { circlesOpenSet(false); return true; }
  if (vrClose && document.querySelector('.vr-pop')) { vrClose(); return true; }
  if (tourBox) { closeTour(); return true; }
  if ((callKeyer && callKeyer.closeHelp()) || (freeKeyer && freeKeyer.closeHelp())) return true;
  if (callHelpEl && !callHelpEl.hidden) { openCallHelp(false); return true; }
  const ask = document.querySelector('.tour-ask');
  if (ask) { ask.remove(); return true; }
  if (ui.pop && !ui.pop.hidden) { closePop(); return true; }
  if ($('newsSheet') && !$('newsSheet').hidden) { $('newsSheet').hidden = true; return true; }
  if (ui.sheet && !ui.sheet.hidden) { ui.sheet.hidden = true; return true; }
  if ($('soundSheet') && !$('soundSheet').hidden) { $('soundSheet').hidden = true; return true; }
  if ($('voiceSheet') && !$('voiceSheet').hidden) { $('voiceSheet').hidden = true; return true; }
  if ($('shareSheet') && !$('shareSheet').hidden) { $('shareSheet').hidden = true; return true; }
  if ($('profileSheet') && !$('profileSheet').hidden) { $('profileSheet').hidden = true; return true; }
  if ($('songAddSheet') && !$('songAddSheet').hidden) { $('songAddSheet').hidden = true; return true; }
  if ($('songsSheet') && !$('songsSheet').hidden) { $('songsSheet').hidden = true; return true; }
  const askOpen = document.querySelector('.ask-sheet');
  if (askOpen) { askOpen.remove(); return true; }
  if (ui.morseSheet && !ui.morseSheet.hidden) { ui.btnMorseClose.click(); return true; }
  if ($('moreSheet') && !$('moreSheet').hidden) { $('moreSheet').hidden = true; return true; }
  const v = Object.keys(ui.views).find(k => !ui.views[k].hidden) || 'setup';
  if (v === 'setup' && homeTab !== 'calls') { homeSet('calls'); return true; }
  if (v === 'help') { show(helpReturn); return true; }
  if (v === 'drill') { closeDrill(); return true; }
  if (v === 'code') { ui.cancel1.click(); return true; }
  if (v === 'scan') { ui.cancel2.click(); return true; }
  if (v === 'landing' && ui.btnLandHome) { ui.btnLandHome.click(); return true; }
  if (v === 'live' && adding) { cancelAdd(); return true; }
  if (v === 'live' && rxOn()) { rxOpen(false); return true; }
  /* From any other screen of the call, Pulse first. */
  if (v === 'live' && channelUp && !pulseOn()) { setCleanMode('pulse', 'back'); return true; }
  return false;
}
window.girgirBack = goBack;

function setPill(state, text) {
  ui.pill.dataset.state = state;
  ui.pill.textContent = text;
  ui.brandDot.classList.toggle('on', state === 'linked');
  paintBand();
}

/* The channel band (owner, 2 December): in a call there is no top bar; the
   circles sit in one band whose name tab rides its top edge. Its colours are
   the channel's own (a group's card colour; 1-on-1 amber, others teal), with a
   faint texture; while linked, slow waves (livelier while someone talks, in
   CSS); not linked, grey and still. Tap the tab: the group card, or Relink. */
var BAND_PAIRS = {
  teal: ['#3ddcc4', '#2a8fd8'], amber: ['#f2a93b', '#e2574c'], sky: ['#6aa8ff', '#8a6cff'], violet: ['#b68cff', '#ff7ab3'],
  coral: ['#ff7a6b', '#f2a93b'], lime: ['#9be15d', '#3ddcc4'], rose: ['#ff5fa2', '#b68cff']
};
var BAND_OF_COLOR = {
  '#c8644f': 'coral', '#d39b3a': 'amber', '#4fb6a3': 'teal', '#4f86c8': 'sky', '#8a6cc8': 'violet', '#c85f9c': 'rose', '#6a9c4f': 'lime',
  '#ff7a6b': 'coral', '#f2a93b': 'amber', '#3ddcc4': 'teal', '#6aa8ff': 'sky', '#b68cff': 'violet', '#ff5fa2': 'rose', '#9be15d': 'lime'
};
function bandGroup() {
  try { return (typeof houseLoad === 'function' && typeof house !== 'undefined' && house) ? houseLoad() : null; } catch (e) { return null; }
}
function paintBand() {
  const box = document.querySelector('#viewLive .people-box');
  const tab = document.getElementById('chanTab');
  if (!box || !tab) return;
  const st = ui.pill.dataset.state;
  const linked = st === 'linked';
  const h = bandGroup();
  const friend = !!(h && h.kind === 'friend');
  const name = h ? (friend ? (h.peer || h.name || 'Friend') : (h.name || 'Group')) : 'Channel';
  const pair = BAND_PAIRS[(h && BAND_OF_COLOR[String(h.color || '').toLowerCase()]) || (friend ? 'amber' : 'teal')];
  box.style.setProperty('--bc1', pair[0]);
  box.style.setProperty('--bc2', pair[1]);
  box.dataset.tex = (h && h.tex) || 'grid';
  box.classList.toggle('band-off', !linked);
  const bell = $('btnBandPing');
  if (bell && bell.hidden === linked) {
    bell.hidden = !linked;
    circleFold();
  }
  if (bell) bell.setAttribute('aria-label', friend ? 'Ping ' + name : 'Ping everyone');
  document.getElementById('chanName').textContent = name.toUpperCase();
  bandName = name;
  bandFriend = friend;
  bandSay();
}
/* What is going on, beside the channel's name and over the people it is about (owner,
   28 December: "should be better at top near the avatar space"): waiting, connected
   and over what, or relinking, in every mode. Who talks shows on the people themselves
   (`.pp-live`). Also called from the meter loop, so it only writes a change. */
var bandName = '', bandFriend = false;
function bandSay() {
  const tab = document.getElementById('chanTab');
  if (!tab || !bandName) return;
  const g5 = document.querySelector('.brand .g5'), net = g5 && !g5.hidden && g5.textContent.trim();
  const word = String(ui.pill.textContent || '').replace(/^.*·\s*/, '').replace(/^[^A-Z]+/, '');
  let say = word || 'NOT LINKED', is = '';
  if (ui.pill.dataset.state === 'linked' && anyLinkOpen()) say = 'CONNECTED' + (net ? ' \u{B7} ' + net.toUpperCase() : '');
  else if (ui.pill.dataset.state === 'linked' || word === 'WAITING' || word === 'ALONE') { say = bandFriend ? 'WAITING' : 'WAITING FOR OTHERS'; is = 'wait'; }
  const all = bandName + '|' + say;
  if (tab.dataset.all === all && (tab.dataset.is || '') === is) return;
  tab.dataset.all = all;
  tab.dataset.is = is;
  document.getElementById('chanSub').textContent = say;
  tab.setAttribute('aria-label', bandName + ', ' + say.toLowerCase() + '. Open the channel card');
}
document.addEventListener('click', ev => {
  if (!ev.target.closest || !ev.target.closest('#chanTab')) return;
  if (Date.now() - Number($('chanTab').dataset.heldAt || 0) < 700) return;
  const h = bandGroup();
  if (h && typeof openGroupSheet === 'function') { openGroupSheet(h.key); return; }
  if (ui.btnRelink && !ui.btnRelink.hidden) { ui.btnRelink.click(); return; }
  if (typeof openCallHelp === 'function') openCallHelp();
});

let toastTimer = 0;
/* What a held key has to say, in big letters and in the half of the screen the
   hand is not on (owner, 28 December: "make sure all pop ups messages are seen
   even though the thumb is obstructing the view"). `clear`: a menu that is open,
   never covered. Only our own faces come in as markup. */
var holdSayEl = null;
function holdSay(key, face, text, cls, clear) {
  if (!key) return;
  if (!holdSayEl) {
    holdSayEl = document.createElement('div');
    holdSayEl.setAttribute('role', 'status');
    holdSayEl.append(document.createElement('i'), document.createElement('b'));
    document.body.append(holdSayEl);
  }
  const el = holdSayEl, r = key.getBoundingClientRect(), H = innerHeight, W = innerWidth;
  el.className = 'hold-say ' + (cls || '');
  if (el.firstChild.dataset.f !== String(face)) { el.firstChild.dataset.f = face; el.firstChild.innerHTML = face; }
  el.lastChild.textContent = text || '';
  const w = el.offsetWidth, h = el.offsetHeight, low = r.top + r.height / 2 > H / 2;
  /* Low key: the upper part. High key: the hand reaches up past the rest, so
     the far side (for one in the middle, the side the hand does not come from). */
  const kx = r.left + r.width / 2, right = Math.abs(kx - W / 2) > W * 0.15 ? kx > W / 2 : !document.body.classList.contains('lefty');
  let y = (low ? 0.27 : 0.45) * H - h / 2, x = low ? W / 2 - w / 2 : right ? 12 : W - w - 12;
  const c = clear && clear.getBoundingClientRect();
  if (c && c.height && y < c.bottom + 10 && y + h > c.top - 10) {
    y = low ? c.top - h - 14 : c.bottom + 14;
    /* No room over or under it (a phone on its side): beside it. */
    if (y < 8 || y + h > H - 8) { y = Math.max(8, Math.min(H - h - 8, c.top)); x = c.left > W - c.right ? c.left - w - 14 : c.right + 14; }
  }
  el.style.left = Math.round(Math.max(8, Math.min(W - w - 8, x))) + 'px';
  el.style.top = Math.round(Math.max(8, Math.min(H - h - 8, y))) + 'px';
}
function holdSayOff() { if (holdSayEl) holdSayEl.remove(); holdSayEl = null; }

function toast(msg, ms = 2600) {
  ui.toast.textContent = msg;
  ui.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast.hidden = true; }, ms);
}

/* A highlighted card for the steps that matter (connected, something went
   wrong). One that needs the person (kind 'err') stays until they tap OK;
   the others stay long enough to read in full, then go by themselves. */
let popTimer = 0;
function pop(title, text, kind, ms) {
  if (!ui.pop) { toast(title + (text ? '. ' + text : ''), ms || 5000); return; }
  ui.popTitle.textContent = title;
  ui.popText.textContent = text || '';
  ui.popText.hidden = !text;
  ui.pop.dataset.kind = kind || 'info';
  ui.toast.hidden = true;
  ui.pop.hidden = false;
  clearTimeout(popTimer);
  if (kind === 'err') return;
  const words = (title + ' ' + (text || '')).split(/\s+/).length;
  popTimer = setTimeout(closePop, Math.max(ms || 0, 3000 + words * 400));
}
function closePop() {
  clearTimeout(popTimer);
  if (ui.pop) ui.pop.hidden = true;
}
if (ui.pop) {
  ui.pop.addEventListener('click', closePop);
  ui.btnPopOk.addEventListener('click', closePop);
}

/* What a person reads when something fails: the reason when it is one of
   ours, never a programming error. */
function friendly(e, what) {
  const msg = e && e.message ? String(e.message) : '';
  const internal = !msg || e instanceof TypeError || e instanceof ReferenceError ||
    /\b(null|undefined|propert(y|ies)|is not a function)\b/i.test(msg);
  return internal ? what + '. Try again; if it keeps happening, close Girgir and open it again.' : msg;
}
function oops(what) { return e => pop('Something went wrong', friendly(e, what), 'err'); }

/* The Vibration setting is the one switch for everything you feel: Off
   means nothing buzzes anywhere. The ping and ringtone patterns already
   looked at it (vibeFor, ringBuzz) and so did the instrument pads
   (touchBuzz), but the plain buzzes — the dial, the hold menus, picking a
   mode, TALK — went straight to the phone and ignored it. */
function buzz(pattern) {
  try {
    const v = VIBES[pingVibe];
    if (!v || !v.amp) return;
    navigator.vibrate && navigator.vibrate(pattern);
  } catch (e) { /* iOS has no vibration, and nothing buzzes before settings load */ }
}

function fmtBytes(n) {
  if (!n && n !== 0) return '—';
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

/* ---------------- code packing ---------------- */

const FORMATS = { D: 'deflate-raw', Z: 'deflate' };

function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function squeeze(bytes, format) {
  const cs = new CompressionStream(format);
  const w = cs.writable.getWriter();
  w.write(bytes); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
async function expand(bytes, format) {
  const ds = new DecompressionStream(format);
  const w = ds.writable.getWriter();
  w.write(bytes); w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

/* Header extensions and congestion feedback are optional on a LAN, and dropping
   them takes the QR down about three versions, which matters when one phone
   has to read the code off another phone's screen. */
function trimSdp(sdp) {
  return sdp.split('\r\n')
    .filter(l => !/^a=(extmap:|rtcp-fb:|msid-semantic)/.test(l))
    .join('\r\n');
}

/* Two phones on the same Wi-Fi only ever need their Wi-Fi addresses. A phone
   with mobile data on also offers its carrier address and a global IPv6 one,
   and the browser will happily try those, pick one that answers through the
   internet, and then lose it - which shows up as linking and dropping on that
   phone alone, while a phone on Wi-Fi only links every time. So every
   description that crosses between the phones, in either direction, keeps
   only UDP routes on a private IPv4 address (or a .local name standing in for
   one). A pair of private addresses can only work on a shared local network,
   so nothing that survives this can lead anywhere else. If a phone somehow
   has no such address, its description passes through untouched rather than
   being emptied. */
function isLocalAddr(a) {
  if (/\.local$/i.test(a)) return true;
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(a);
  if (!m) return false;
  const x = +m[1], y = +m[2];
  return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168);
}

function localOnly(sdp) {
  const lines = String(sdp).split('\r\n');
  const isCand = l => l.startsWith('a=candidate:');
  const keep = l => {
    const c = /^a=candidate:\S+ \d+ (\S+) \d+ (\S+) \d+ typ host/i.exec(l);
    return !!c && c[1].toLowerCase() === 'udp' && isLocalAddr(c[2]);
  };
  if (!lines.some(l => isCand(l) && keep(l))) return String(sdp);
  return lines.filter(l => !isCand(l) || keep(l)).join('\r\n');
}

/* A code is PROTO + role(O|A) + format(D|Z|P) + base64url payload. */
async function packDesc(role, sdp) {
  const bytes = new TextEncoder().encode(trimSdp(localOnly(sdp)));
  for (const tag of ['D', 'Z']) {
    try { return PROTO + role + tag + b64u(await squeeze(bytes, FORMATS[tag])); }
    catch (e) { /* this compression format is unavailable */ }
  }
  return PROTO + role + 'P' + b64u(bytes);
}

async function unpackDesc(code) {
  const text = String(code).trim();
  if (!text.startsWith(PROTO)) throw new Error('That is not a Girgir code.');
  const role = text[2], tag = text[3];
  const payload = unb64u(text.slice(4));
  if (role !== 'O' && role !== 'A') throw new Error('That code is malformed.');
  const bytes = tag === 'P' ? payload : await expand(payload, FORMATS[tag]);
  return { role, sdp: localOnly(new TextDecoder().decode(bytes)) };
}

/* ---------------- audio ---------------- */

function audio() {
  if (!actx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    actx = new C();
  }
  /* iOS also has an "interrupted" state (a call, Siri, the microphone
     starting), and a context left in it sends silence. */
  if (actx.state !== 'running' && actx.state !== 'closed') actx.resume().catch(() => {});
  return actx;
}

function bell(ctx, f, t0) {
  [[f, 0.42, 0.62], [f * 2, 0.12, 0.34], [f * 3, 0.045, 0.18]].forEach(([freq, amp, dur]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  });
}

function blip(ctx, f, t0, dur, amp) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(amp, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/* The person being paged picks how a ping sounds and how hard it buzzes on
   their phone (Settings). Each sound is one burst of notes: a ping plays it
   once, an urgent ping three times, the alarm six. The vibration follows
   the very same notes, so each one is felt as it is heard. */
const PING_TONES = {
  bell:   { label: 'Bell',   icon: '\u{1F514}', kind: 'gentle', gap: 0.18,
            notes: [{ f: 880, at: 0, dur: 0.55, wave: 'bell', amp: 0.42 }] },
  chime:  { label: 'Chime',  icon: '\u{1F390}', kind: 'gentle', gap: 0.2,
            notes: [{ f: 1318.5, at: 0, dur: 0.3, wave: 'sine', amp: 0.32 },
                    { f: 987.8, at: 0.17, dur: 0.5, wave: 'sine', amp: 0.32 }] },
  beep:   { label: 'Beep',   icon: '\u{1F4DF}', kind: 'firm', gap: 0.14,
            notes: [{ f: 1250, at: 0, dur: 0.1, wave: 'square', amp: 0.16 },
                    { f: 1250, at: 0.16, dur: 0.1, wave: 'square', amp: 0.16 }] },
  buzzer: { label: 'Buzzer', icon: '\u{1F4EF}', kind: 'strong', gap: 0.12,
            notes: [{ f: 196, at: 0, dur: 0.42, wave: 'sawtooth', amp: 0.3 }] },
  siren:  { label: 'Siren',  icon: '\u{1F6A8}', kind: 'strong', gap: 0.04,
            notes: [{ f: 620, to: 1480, at: 0, dur: 0.48, wave: 'square', amp: 0.2 }] }
};
const PING_REPEATS = [1, 3, 6];
/* Five steps on a slider, Off first (0.94 / 0.41; the old keys keep their
   strength). */
const VIBES = {
  off:    { label: 'Off',    amp: 0 },
  light:  { label: 'Light',  amp: 70 },
  gentle: { label: 'Gentle', amp: 120 },
  strong: { label: 'Strong', amp: 200 },
  max:    { label: 'Max',    amp: 255 }
};
const TONE_KEY = 'girgir-ping-tone', VIBE_KEY = 'girgir-vibe';
const prefGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const prefSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
let pingTone = PING_TONES[prefGet(TONE_KEY, 'bell')] ? prefGet(TONE_KEY, 'bell') : 'bell';
let pingVibe = VIBES[prefGet(VIBE_KEY, 'strong')] ? prefGet(VIBE_KEY, 'strong') : 'strong';

/* Every note of a ping, in seconds from its start. */
function pingTimeline(level, toneName) {
  const tone = PING_TONES[toneName] || PING_TONES.bell;
  const burst = Math.max(...tone.notes.map(n => n.at + n.dur)) + tone.gap;
  const out = [];
  for (let r = 0; r < PING_REPEATS[Math.min(2, Math.max(0, level))]; r++) {
    tone.notes.forEach(n => out.push(Object.assign({}, n, { at: n.at + r * burst })));
  }
  return out;
}

function playNote(ctx, n, t0) {
  if (n.wave === 'bell') { bell(ctx, n.f, t0); return; }
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = n.wave;
  o.frequency.setValueAtTime(n.f, t0);
  if (n.to) o.frequency.linearRampToValueAtTime(n.to, t0 + n.dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(n.amp, t0 + 0.008);
  if (n.wave === 'sine') {
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
  } else {
    /* Square and sawtooth hold their level to the end: they are meant to
       be hard to miss. */
    g.gain.setValueAtTime(n.amp, Math.max(t0 + 0.01, t0 + n.dur - 0.02));
    g.gain.linearRampToValueAtTime(0.0001, t0 + n.dur);
  }
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + n.dur + 0.03);
}

/* The vibration for those notes: on for each note (at least 70 ms, so it
   can be felt), merged where notes touch. Max also fills most of each gap. */
function vibeFor(notes, vibeName) {
  const v = VIBES[vibeName] || VIBES.strong;
  if (!v.amp) return null;
  const spans = [];
  notes.forEach((n, i) => {
    const s = Math.round(n.at * 1000);
    let e = s + Math.max(70, Math.round(n.dur * 1000));
    if (vibeName === 'max') {
      const next = notes[i + 1];
      e = Math.max(e, next ? Math.round(next.at * 1000) - 40 : e + 150);
    }
    const last = spans[spans.length - 1];
    if (last && s <= last[1] + 20) last[1] = Math.max(last[1], e);
    else spans.push([s, e]);
  });
  const timings = [], amplitudes = [];
  let t = 0;
  spans.forEach(([s, e]) => {
    timings.push(Math.max(0, s - t), e - s);
    amplitudes.push(0, v.amp);
    t = e;
  });
  return { timings, amplitudes };
}

function vibrate(pattern) {
  if (!pattern) return;
  if (window.girgirVibrate && window.girgirVibrate(pattern.timings, pattern.amplitudes)) return;
  buzz(pattern.timings);
}

/* A ping as heard and felt on this phone. Returns how long it lasts (ms). */
function playPing(level, toneName, vibeName) {
  const notes = pingTimeline(level, toneName || pingTone);
  const ctx = audio();
  if (ctx) {
    const t0 = ctx.currentTime + 0.03;
    notes.forEach(n => playNote(ctx, n, t0 + n.at));
  }
  vibrate(vibeFor(notes, vibeName || pingVibe));
  const ms = Math.round(Math.max(...notes.map(n => n.at + n.dur)) * 1000) + 120;
  duck(ms);
  return ms;
}

/* Settings: Ping sound and Vibration, tapped to choose and to try. */
function renderPingPrefs() {
  const tones = $('toneChips'), vibes = $('vibeChips');
  if (tones) {
    tones.innerHTML = '';
    Object.entries(PING_TONES).forEach(([key, t]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(key === pingTone));
      b.innerHTML = '<span class="chip-ic">' + t.icon + '</span><b>' + t.label + '</b><small>' + t.kind + '</small>';
      b.onclick = () => { pingTone = key; prefSet(TONE_KEY, key); renderPingPrefs(); playPing(1); };
      tones.appendChild(b);
    });
  }
  /* Ringtone: only where GirGir calls can ring (the Android app). */
  const rings = $('ringChips');
  if (rings) {
    const row = rings.closest('.pref');
    if (row) row.hidden = !window.girgirPush;
    rings.innerHTML = '';
    Object.entries(RING_TONES).filter(([key]) => ringOk(key)).forEach(([key, t]) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(key === ringTone));
      b.innerHTML = '<span class="chip-ic">' + t.icon + '</span><b>' + t.label + '</b><small>' + t.kind + '</small>';
      b.onclick = () => {
        ringTone = key;
        prefSet(RING_KEY, key);
        if (window.girgirPush && window.girgirPush.setRing) window.girgirPush.setRing(key);
        renderPingPrefs();
        ringStart(key, { once: true, preview: true });
      };
      rings.appendChild(b);
    });
  }
  if (vibes) {
    const row = vibes.closest('.pref');
    if (row) row.hidden = !(window.girgirVibrate || navigator.vibrate);
    const keys = Object.keys(VIBES);
    let inp = vibes.querySelector('input');
    if (!inp) {
      vibes.removeAttribute('role');
      vibes.classList.add('vibe-slider');
      vibes.innerHTML = '<div class="vibe-top"><b class="vibe-word"></b></div>' +
        '<input type="range" class="slick" min="0" max="' + (keys.length - 1) + '" step="1" aria-label="Vibration strength">' +
        '<div class="vibe-ticks">' + keys.map(k => '<span>' + VIBES[k].label + '</span>').join('') + '</div>';
      inp = vibes.querySelector('input');
      inp.addEventListener('input', () => {
        const key = keys[Number(inp.value)] || 'strong';
        if (key === pingVibe) return;
        pingVibe = key; prefSet(VIBE_KEY, key); renderPingPrefs();
        if (key !== 'off') vibrate(vibeFor(pingTimeline(1, pingTone), key));
      });
    }
    const i = Math.max(0, keys.indexOf(pingVibe));
    inp.value = String(i);
    inp.style.setProperty('--pct', (i / (keys.length - 1) * 100) + '%');
    inp.setAttribute('aria-valuetext', VIBES[pingVibe].label);
    vibes.querySelector('.vibe-word').textContent = VIBES[pingVibe].label;
    [...vibes.querySelectorAll('.vibe-ticks span')].forEach((s, j) => s.classList.toggle('on', j === i));
  }
}

/* ringtones:start (android-app/scripts/render-ringtones.mjs turns this
   section into the Android app's ring files, so it uses nothing from the
   rest of the page) */
/* GirGir's own ringtones, synthesised here (no sound files on the page).
   Glow (the default): soft glass bells, for quiet places. Beacon: CQ in
   Morse, the radio call "calling anyone", fast and bright, for when a call
   must not be missed. Phone: the phone's own ringtone (Android plays it; on
   screen, the urgent ping). GirGir, the signature, is kept for later
   (`later`: not offered, not rendered for Android; the owner's word,
   2 December): a neon pluck spelling GG in Morse (dah dah dit, dah dah dit)
   over a rising and falling arch, E A B | C# B A, with an echo on the Morse
   beat. Deleting `later` (and rendering the files again) brings it back.
   A tone is one cycle (`cycle` s, its pause included) that the ring repeats.
   Notes are [start s, length s, MIDI note, level]. */
function ringMorse(code, u, pitch) {
  const out = [];
  let t = 0, i = 0;
  for (const ch of code) {
    if (ch === ' ') { t += 2 * u; continue; }
    const d = ch === '-' ? 3 * u : u;
    out.push([t, d, typeof pitch === 'function' ? pitch(ch, i) : pitch[i % pitch.length], 1]);
    i++;
    t += d + u;
  }
  return out;
}
const RING_U = 0.1, BEACON_U = 0.065;
const RING_TONES = {
  girgir: { label: 'GirGir', icon: '\u{2728}', kind: 'signature', inst: 'neon', vol: 0.95, later: true,
            cycle: 2.1 + 7 * RING_U, echo: [3 * RING_U, 0.3, 0.3, 2600],
            pad: { notes: [57, 64, 71], amp: 0.018, cut: 1500 },
            notes: ringMorse('--. --.', RING_U, [76, 81, 83, 85, 83, 81]) },
  glow:   { label: 'Glow', icon: '\u{1F319}', kind: 'gentle', inst: 'glass', vol: 0.58, tap: 0.09,
            cycle: 4.2, echo: [0.36, 0.34, 0.3, 2200],
            pad: { notes: [62, 69], amp: 0.02, cut: 900 },
            notes: [[0, 0.5, 74, 0.8], [0.36, 0.5, 81, 0.75], [0.72, 0.5, 78, 0.75], [1.08, 0.5, 85, 0.75],
                    [1.44, 1.1, 88, 0.85], [2.52, 0.5, 83, 0.6], [2.88, 1.1, 81, 0.7]] },
  beacon: { label: 'Beacon', icon: '\u{1F4E1}', kind: 'alert', inst: 'laser', vol: 0.92,
            cycle: 27 * BEACON_U + 7 * BEACON_U, echo: [2 * BEACON_U, 0.18, 0.18, 5000],
            sweep: { from: 700, to: 2100, len: 0.26, amp: 0.22 },
            notes: ringMorse('-.-. --.-', BEACON_U, ch => ch === '-' ? 88 : 93) },
  phone:  { label: 'Phone', icon: '\u{1F4F1}', kind: 'phone\u{2019}s own' }
};
const RING_KEY = 'girgir-ringtone';
const ringHz = m => 440 * Math.pow(2, (m - 69) / 12);

/* The voices. Each plays one note of length d at t0 into out. */
const RING_VOICES = {
  /* Two detuned saws and a square an octave down, through a resonant
     filter that closes fast: a bright pluck with a glassy edge. */
  neon(ctx, out, f, t0, d, lvl) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 5;
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(700, f * 1.7), t0 + 0.24);
    const end = t0 + d, rel = 0.38;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(lvl, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(lvl * 0.5, t0 + Math.min(d, 0.14));
    g.gain.setValueAtTime(lvl * 0.5, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
    [['sawtooth', 1, -9, 0.5], ['sawtooth', 1, 9, 0.5], ['square', 0.5, 0, 0.32]].forEach(([w, k, cents, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = w;
      o.frequency.value = f * k;
      o.detune.value = cents;
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t0);
      o.stop(end + rel + 0.05);
    });
    lp.connect(g).connect(out);
  },
  /* FM bells: a soft body (ratio 1) and a bright tine (ratio 7) that fades
     in a blink, like an electric piano heard through glass. */
  glass(ctx, out, f, t0, d, lvl) {
    const c = ctx.createOscillator(), g = ctx.createGain();
    c.type = 'sine';
    c.frequency.value = f;
    const len = Math.max(1.2, d + 1);
    [[1, 1.5, 0.08, len * 0.7], [7, 0.9, 0.001, 0.09]].forEach(([ratio, i0, i1, t]) => {
      const m = ctx.createOscillator(), mg = ctx.createGain();
      m.type = 'sine';
      m.frequency.value = f * ratio;
      mg.gain.setValueAtTime(f * i0, t0);
      mg.gain.exponentialRampToValueAtTime(f * i1, t0 + t);
      m.connect(mg).connect(c.frequency);
      m.start(t0);
      m.stop(t0 + len + 0.05);
    });
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(lvl * 0.6, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(lvl * 0.22, t0 + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    c.connect(g).connect(out);
    c.start(t0);
    c.stop(t0 + len + 0.05);
  },
  /* A square and a saw an octave up, each note starting a little sharp
     and dropping into tune in 20 ms: a laser blip, hard to miss. */
  laser(ctx, out, f, t0, d, lvl) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 6500;
    const end = t0 + d;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(lvl * 0.5, t0 + 0.003);
    g.gain.setValueAtTime(lvl * 0.5, Math.max(t0 + 0.004, end - 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.02);
    [['square', 1, 0.6], ['sawtooth', 2.006, 0.28]].forEach(([w, k, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = w;
      o.frequency.setValueAtTime(f * k * 1.26, t0);
      o.frequency.exponentialRampToValueAtTime(f * k, t0 + 0.02);
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t0);
      o.stop(end + 0.05);
    });
    lp.connect(g).connect(out);
  }
};

/* A soft chord swelling under the cycle, and Beacon's rising sweep that
   leads back into the next cycle. */
function ringPad(ctx, out, tone, t0) {
  const p = tone.pad, len = tone.cycle;
  const g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = p.cut;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(p.amp, t0 + len * 0.3);
  g.gain.setValueAtTime(p.amp, t0 + len * 0.62);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  p.notes.forEach(m => [-12, 12].forEach(cents => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = ringHz(m);
    o.detune.value = cents;
    o.connect(lp);
    o.start(t0);
    o.stop(t0 + len + 0.05);
  }));
  lp.connect(g).connect(out);
}
function ringSweep(ctx, out, tone, t0) {
  const s = tone.sweep, at = t0 + tone.cycle - s.len - 0.03;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(s.from, at);
  o.frequency.exponentialRampToValueAtTime(s.to, at + s.len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(s.amp, at + s.len * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, at + s.len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + s.len + 0.05);
}

/* Where a ring plays: its level and the echo, into dest. */
function ringBus(ctx, dest, tone, gain) {
  const bus = ctx.createGain(), sq = ctx.createDynamicsCompressor(), master = ctx.createGain();
  /* Evens the plucks out so a ring is loud without peaks. */
  sq.threshold.value = -20;
  sq.knee.value = 8;
  sq.ratio.value = 4;
  sq.attack.value = 0.003;
  sq.release.value = 0.15;
  master.gain.value = tone.vol * gain;
  bus.connect(sq);
  sq.connect(master);
  master.connect(dest);
  if (tone.echo) {
    const [time, fb, wet, cut] = tone.echo;
    const d = ctx.createDelay(1), f = ctx.createGain(), lp = ctx.createBiquadFilter(), w = ctx.createGain();
    d.delayTime.value = time;
    f.gain.value = fb;
    lp.type = 'lowpass';
    lp.frequency.value = cut;
    w.gain.value = wet;
    bus.connect(d);
    d.connect(lp);
    lp.connect(f);
    f.connect(d);
    lp.connect(w);
    w.connect(sq);
  }
  return { bus, master };
}

/* One cycle of a ringtone from t0. */
function ringCycle(ctx, out, key, t0) {
  const tone = RING_TONES[key];
  tone.notes.forEach(n => RING_VOICES[tone.inst](ctx, out, ringHz(n[2]), t0 + n[0], n[1], n[3]));
  if (tone.pad) ringPad(ctx, out, tone, t0);
  if (tone.sweep) ringSweep(ctx, out, tone, t0);
}
/* When a ring buzzes, in ms: on for each note (at least 70 ms; a tone with
   `tap` gives each note a short tap instead), and the length of a cycle. */
function ringFeel(key) {
  const tone = RING_TONES[key], spans = [];
  tone.notes.forEach(n => {
    const s = Math.round(n[0] * 1000);
    const e = s + Math.max(70, Math.round((tone.tap || n[1]) * 1000));
    const last = spans[spans.length - 1];
    if (last && s <= last[1] + 20) last[1] = Math.max(last[1], e);
    else spans.push([s, e]);
  });
  return { spans, cycle: Math.round(tone.cycle * 1000) };
}
/* ringtones:end */

/* Ringing on this phone: the ringtone chosen in Settings (girgir-ringtone;
   Android's own ring follows it through girgirPush.setRing). ringStart
   repeats it, buzzing with its notes at the Vibration strength, until the
   stop it returns is called. {once}: one cycle that also quiets the call
   for that moment (a call arriving during a call, or trying a tone). */
const ringOk = k => !!(RING_TONES[k] && !RING_TONES[k].later);
let ringTone = ringOk(prefGet(RING_KEY, 'glow')) ? prefGet(RING_KEY, 'glow') : 'glow';
let ringNow = null;
function ringBuzz(key) {
  const v = VIBES[pingVibe] || VIBES.strong;
  if (!v.amp) return null;
  const timings = [], amplitudes = [];
  let t = 0;
  ringFeel(key).spans.forEach(([s, e]) => {
    timings.push(Math.max(0, s - t), e - s);
    amplitudes.push(0, v.amp);
    t = e;
  });
  return { timings, amplitudes };
}
function ringStart(key, opt) {
  opt = opt || {};
  ringStop();
  if (!ringOk(key)) key = ringTone;
  const tone = RING_TONES[key];
  /* The phone's own ringtone is Android's to play; on screen, the urgent
     ping as before. */
  if (!tone.notes) { if (!opt.preview) playPing(2); return () => {}; }
  const ctx = audio();
  if (!ctx) return () => {};
  const r = ringNow = { ctx, out: ringBus(ctx, ctx.destination, tone, opt.gain || 1), at: ctx.currentTime + 0.06, timers: [] };
  const feel = ringBuzz(key);
  if (opt.once) duck(Math.round(tone.cycle * 1000));
  const next = () => {
    if (ringNow !== r) return;
    ringCycle(ctx, r.out.bus, key, r.at);
    if (feel) r.timers.push(setTimeout(() => { if (ringNow === r) vibrate(feel); }, Math.max(0, (r.at - ctx.currentTime) * 1000)));
    r.at += tone.cycle;
    if (opt.once) r.timers.push(setTimeout(() => ringStop(r, true), (r.at - ctx.currentTime) * 1000 + 1500));
    else r.timers.push(setTimeout(next, Math.max(30, (r.at - ctx.currentTime - 0.5) * 1000)));
  };
  next();
  return () => ringStop(r);
}
function ringStop(r, quiet) {
  r = r || ringNow;
  if (!r || r.done) return;
  r.done = true;
  if (ringNow === r) ringNow = null;
  r.timers.forEach(clearTimeout);
  const g = r.out.master.gain, t = r.ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(0, t + 0.15);
  setTimeout(() => { try { r.out.master.disconnect(); } catch (e) { /* gone */ } }, 400);
  if (!quiet) vibrate({ timings: [0, 1], amplitudes: [0, 0] });
}

function playRoger() {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime;
  blip(ctx, 700, t, 0.06, 0.14);
  blip(ctx, 540, t + 0.07, 0.09, 0.14);
}

function playSent() {
  const ctx = audio();
  if (!ctx) return;
  blip(ctx, 1200, ctx.currentTime, 0.05, 0.06);
}

/* Mute incoming audio briefly so a tone is not buried under speech. */
function duck(ms) {
  incomingOff = ui.remoteAudio.muted = true;
  syncExtrasOutput();
  clearTimeout(duckTimer);
  duckTimer = setTimeout(syncDuck, ms);
}
function syncDuck() {
  /* In open channel both sides transmit continuously, so ducking on `live`
     would mute the other person for the whole call. It only means anything
     while a press-to-talk gate is what opens the mic. */
  incomingOff = speakerOff || musQuiet || (halfDuplex && live && mode !== 'open');
  ui.remoteAudio.muted = incomingOff || gdVoiceOff('p');
  syncExtrasOutput();
}

/* iOS ignores volume on media elements. Detect it rather than show a dead slider. */
function initVolume() {
  const a = ui.remoteAudio;
  const prev = a.volume;
  try {
    a.volume = 0.42;
    volumeWorks = Math.abs(a.volume - 0.42) < 0.02;
  } catch (e) { volumeWorks = false; }
  a.volume = volumeWorks ? volume / 100 : prev;
  ui.volRow.hidden = !volumeWorks;
  ui.volNote.hidden = volumeWorks;
  if (volumeWorks) {
    ui.vol.value = String(volume);
    ui.volVal.textContent = String(volume);
    ui.vol.oninput = () => {
      volume = Number(ui.vol.value);
      ui.volVal.textContent = String(volume);
      a.volume = volume / 100;
      syncExtrasOutput();
      save();
    };
  }
}

/* Output routing. Safari exposes navigator.audioSession, and its type decides
   where sound lands: play-and-record goes to the receiver, playback to the
   loudspeaker. It is reportedly not reliable on every iOS build, so the choice
   is offered rather than assumed. Chrome has no equivalent, so on Android the
   loudspeaker really is the only option, and setSinkId only ever offers whole
   devices rather than the two outputs inside the phone. */
function looksLikeIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
}

async function refreshOutputs() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const outs = devices.filter(d => d.kind === 'audiooutput');
    if (!outs.length) { showDefaultRouting(); return; }
    const current = ui.outSel.value;
    ui.outSel.innerHTML = '';
    outs.forEach(d => {
      const o = document.createElement('option');
      o.value = d.deviceId;
      o.textContent = d.label || (d.deviceId === 'default' ? 'Default output' : 'Output');
      ui.outSel.appendChild(o);
    });
    if (current) ui.outSel.value = current;
    ui.outSel.hidden = false;
    ui.outNote.hidden = true;
  } catch (e) { showDefaultRouting(); }
}

function hasAudioSession() {
  try { return !!(navigator.audioSession && 'type' in navigator.audioSession); }
  catch (e) { return false; }
}

function setRoute(r) {
  if (!hasAudioSession()) return;
  try {
    navigator.audioSession.type = (r === 'speaker') ? 'playback' : 'play-and-record';
    route = r;
  } catch (e) {
    toast('This phone would not switch output', 4000);
  }
  ui.btnEarpiece.setAttribute('aria-pressed', String(route === 'earpiece'));
  ui.btnSpeaker.setAttribute('aria-pressed', String(route === 'speaker'));
}

function showDefaultRouting() {
  ui.outSel.hidden = true;
  ui.outNote.hidden = false;
  ui.outNote.textContent = looksLikeIOS() ? 'EARPIECE — hold to ear' : 'LOUDSPEAKER';
}

async function initOutput() {
  if (typeof nativeRoutes === 'function' && nativeRoutes()) return;
  if (hasAudioSession()) {
    ui.routeRow.hidden = false;
    ui.outSel.hidden = true;
    ui.outNote.hidden = false;
    ui.outNote.textContent = 'switching can take a moment';
    ui.btnEarpiece.onclick = () => setRoute('earpiece');
    ui.btnSpeaker.onclick = () => setRoute('speaker');
    setRoute(route);
    return;
  }
  if (typeof ui.remoteAudio.setSinkId !== 'function') { showDefaultRouting(); return; }
  await refreshOutputs();
  ui.outSel.onchange = async () => {
    try { await ui.remoteAudio.setSinkId(ui.outSel.value); syncExtrasOutput(); }
    catch (e) { toast('This phone will not switch output'); }
  };
}

function classifyInput(label) {
  if (!label) return '—';
  if (/airpod|buds?|bluetooth|headset|hands-?free|earphone|\bbt\b/i.test(label)) return 'EARBUD';
  if (/headphone|wired|external|usb/i.test(label)) return 'WIRED';
  return 'BUILT-IN';
}

/* Which microphone is actually open, so a headset that failed to connect is
   obvious rather than silent. The full device name goes in the tooltip. */
function showInput() {
  const label = micRawTrack ? micRawTrack.label : '';
  ui.vInput.textContent = classifyInput(label);
  ui.vInput.title = label || '';
}

/* The microphone is held only while it is needed. A page that keeps it open
   keeps it from every other app on the phone - voice notes, calls, the
   camera - even while muted, because muting only silences what is sent. So
   the link stays up the whole time but the microphone itself is opened for
   pairing and for talking, and let go MIC_IDLE_MS after you stop; leaving
   the app, another app taking the microphone, or ending the call let go at
   once. Pressing to talk takes it back, which needs no new permission.

   What goes out is the Web Audio graph's own track (for the mic level and
   voices), which stays put; only the source feeding it comes and goes, so
   nothing is renegotiated. When the graph is unavailable, or has been
   bypassed, the sender's track is swapped instead. */
const MIC_IDLE_MS = 15000;
const MIC_CONSTRAINTS = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  video: false
};
let graphReady = false, micSource = null, micOpening = null, micReleaseTimer = 0;
/* Wind and noise cleaner (Wi-Fi 0.99, 5G 0.46): a high-pass filter takes out
   wind rumble, traffic and handling noise below the voice, a low-pass the
   hiss above it. Switched in Sound; off, both filters pass everything. */
var micClean = null, micHiss = null;
var cleanOn = prefGet('girgir-clean', '0') === '1';
function micInput() { return micClean || micGainNode; }
function setCleanFilters() {
  if (!micClean || !micHiss) return;
  const t = micClean.context.currentTime;
  micClean.frequency.setTargetAtTime(cleanOn ? 170 : 20, t, 0.05);
  micHiss.frequency.setTargetAtTime(cleanOn ? 6500 : 20000, t, 0.05);
}

function audioSender() {
  if (!pc) return null;
  const t = pc.getTransceivers().find(tr =>
    (tr.sender.track && tr.sender.track.kind === 'audio') ||
    (tr.receiver && tr.receiver.track && tr.receiver.track.kind === 'audio'));
  return t ? t.sender : null;
}

function micIsOpen() {
  return !!(micRawTrack && micRawTrack.readyState === 'live');
}

function buildGraph() {
  graphReady = true;
  const ctx = audio();
  if (!ctx) return;
  try {
    micGainNode = ctx.createGain();
    micGainNode.gain.value = micGain / 100;
    micClean = ctx.createBiquadFilter();
    micClean.type = 'highpass'; micClean.Q.value = 0.7; micClean.frequency.value = 20;
    micHiss = ctx.createBiquadFilter();
    micHiss.type = 'lowpass'; micHiss.Q.value = 0.7; micHiss.frequency.value = 20000;
    micClean.connect(micHiss); micHiss.connect(micGainNode);
    setCleanFilters();
    micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 512;
    micDest = ctx.createMediaStreamDestination();
    micGainNode.connect(micAnalyser);
    micGainNode.connect(micDest);
    micHead = micGainNode;
    /* What the microphone gives, before any voice: the check for a stalled
       graph listens here (a voice can add a faint constant of its own). */
    micTap = ctx.createAnalyser();
    micTap.fftSize = 512;
    micGainNode.connect(micTap);
    micStream = micDest.stream;
    micTrack = micStream.getAudioTracks()[0];
    micTrack.enabled = live;
  } catch (e) {
    micGainNode = null;
    micAnalyser = null;
    micDest = null;
  }
}

function attachCapture() {
  if (micDest && !micDirect) {
    micSource = actx.createMediaStreamSource(micRaw);
    micSource.connect(micInput());
    return;
  }
  micStream = micRaw;
  micTrack = micRawTrack;
  micTrack.enabled = live;
  const sender = audioSender();
  if (sender) sender.replaceTrack(micRawTrack).catch(() => {});
}

function acquireMic() {
  clearTimeout(micReleaseTimer);
  if (phoneBusy) {
    toast('On a phone call. Girgir carries on when it ends.', 4000);
    return Promise.reject(new Error('On a phone call. Girgir carries on when it ends.'));
  }
  if (micIsOpen()) return Promise.resolve();
  if (micOpening) return micOpening;
  micOpening = (async () => {
    /* Android sometimes refuses a microphone it has just let go of; a
       second try a moment later usually gets it. */
    let s;
    try { s = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS); }
    catch (e) {
      if (e && e.name === 'NotAllowedError') { micProblem = 'blocked'; sendProfileSoon(); throw e; }
      await new Promise(r => setTimeout(r, 450));
      try { s = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS); }
      catch (e2) { micProblem = 'busy'; sendProfileSoon(); soundLog('microphone would not open (' + (e2 && e2.name) + ')'); throw e2; }
    }
    if (micProblem) { micProblem = ''; sendProfileSoon(); }
    micWorked = true;
    micOpenedAway = document.hidden;
    micRaw = s;
    micRawTrack = s.getAudioTracks()[0];
    /* A microphone that ends (iPhone: after an interruption, a Bluetooth
       change, another app) used to stay dead until the call was restarted:
       it is opened again by itself while it is needed (0.95 / 0.42). */
    const myTrack = micRawTrack;
    myTrack.addEventListener('ended', () => {
      if (myTrack !== micRawTrack) return;
      if (micNeeded()) renewMic('it ended'); else paintMicChip();
    });
    /* The phone paused the microphone (an iPhone interruption, another app):
       the chip says so; pressing talk, or tapping the chip, opens it again
       (Wi-Fi 0.96, 5G 0.43: no timers). */
    /* Silent repair (0.97 / 0.44, the owner: "auto fix it asap silently"):
       a microphone the phone pauses while it is needed and Girgir is on
       screen is replaced at once if it is still paused a moment later (an
       iPhone interruption ends by itself within that moment); off screen,
       it is replaced on coming back (micPolicy). */
    myTrack.addEventListener('mute', () => {
      if (myTrack !== micRawTrack) return;
      micMutedAt = Date.now();
      setTimeout(() => { if (myTrack === micRawTrack && myTrack.muted && micNeeded() && !document.hidden) renewMic('the phone paused it'); }, 700);
    });
    myTrack.addEventListener('unmute', () => { if (myTrack === micRawTrack) { micMutedAt = 0; paintMicChip(); } });
    micMutedAt = myTrack.muted ? Date.now() : 0;
    setTimeout(paintMicChip, 0);
    showInput();
    if (!graphReady) buildGraph();
    attachCapture();
    if (extras.length) hubWire();
  })().finally(() => {
    micOpening = null;
    /* The phone rang while it was opening: the phone call has it now. */
    if (phoneBusy) releaseMic();
    /* What Android said meanwhile about who records was skipped: look now. */
    else if (micYield) otherMicCheck();
  });
  return micOpening;
}

function releaseMic() {
  clearTimeout(micReleaseTimer);
  if (!micIsOpen()) { paintMicChip(); return; }
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  if (!micDest || micDirect) {
    const sender = audioSender();
    if (sender) sender.replaceTrack(null).catch(() => {});
  }
  micRaw.getTracks().forEach(t => t.stop());
  ui.vInput.textContent = '\u2014';
  ui.vInput.title = 'Microphone released - other apps can use it. Press to talk takes it back.';
  paintMicChip();
}

/* ----- The microphone, kept healthy and shared (Wi-Fi 0.95, 5G 0.42) ----- */
let micMutedAt = 0, micRenewing = false, micYield = false, recCount = 0, recSilenced = 0;
/* ----- One microphone, one rule (Wi-Fi 0.96, 5G 0.42 -> 0.43) -----
   The microphone is in one of a few states, shown on the call screen's chip:
   Free (other apps can use it), Ready (Girgir holds it, muted), Live (you
   are talking), Other app (lent while another app records), Phone call,
   Off (you turned it off), or a problem to fix. It changes only when
   something happens - you press or let go, Girgir comes on or leaves the
   screen, a call starts or ends, the floating button is turned on or off,
   another app records, a phone call - never on a timer:
   - in a call with Girgir on screen: Ready (talking is instant);
   - Girgir off screen: Free, unless the floating button is on (Android)
     or "Stay linked in the background" (website), which keep it Ready;
   - no call: Free. Talking, REC and the microphone test always get it. */
function micNeeded() {
  if (micOff || phoneBusy || micYield) return false;
  return live || (channelUp && (!document.hidden || holdMicForBackground()));
}
function micPolicy() {
  if (micOpening || micRenewing) return;
  /* A paused or stopped microphone that is needed: replace it quietly. */
  if (micNeeded() && !document.hidden && micRawTrack && (micRawTrack.readyState === 'ended' || micRawTrack.muted || micOpenedAway)) { renewMic('found it paused'); return; }
  const busy = live || micTesting || (typeof recSession !== 'undefined' && recSession) || (typeof musMic !== 'undefined' && musMic);
  if (micNeeded() && !micIsOpen()) {
    acquireMic().then(() => { if (micTrack) micTrack.enabled = live; }).catch(() => {}).finally(paintMicChip);
  } else if (!micNeeded() && !busy && micIsOpen()) releaseMic();
  paintMicChip();
}
/* Needed, on screen, and not there: try again until it is (28 December: after
   a phone call everything worked but the microphone). The phone often still
   has it for some seconds after its call, and one refusal used to be the end of
   it. Quietly, and further apart each time. A microphone that was never
   allowed is not asked for again. */
let micWorked = false, micOpenedAway = false, micMends = 0, micMendAt = 0;
function micMend() {
  if (!micNeeded() || document.hidden || micOpening || micRenewing || window.girgirNativeVoice) return;
  if (micIsOpen() && !micRawTrack.muted) { micMends = 0; return; }
  if (micProblem === 'blocked' && !micWorked) return;
  if (Date.now() - micMendAt < [0, 1500, 3500, 7500][Math.min(micMends, 3)]) return;
  micMends++;
  micMendAt = Date.now();
  renewMic('still missing');
}
/* What the chip says, and what a tap on it does. */
function micState() {
  if (micOff) return ['off', 'Mic off', 'Your microphone is off. Tap for Sound.'];
  if (phoneBusy) return ['busy', 'Phone call', 'On a phone call: Girgir carries on when it ends.'];
  if (micYield) return ['lent', 'Other app', 'Another app is recording. Girgir takes the microphone back when it is done, or when you talk.'];
  if (micProblem === 'blocked') return ['bad', 'Mic blocked', 'The microphone is not allowed for Girgir. Tap for help.'];
  if (micProblem) return ['bad', 'Mic · Fix', 'The microphone would not open. Tap to try again.'];
  if (live) return ['live', 'Live', 'You are talking.'];
  if (micIsOpen() || micRenewing || micOpening) return ['ready', 'Ready', 'Girgir holds the microphone, muted, so talking starts at once.'];
  return ['free', 'Free', 'Other apps can use the microphone. It opens when you talk.'];
}
function paintMicChip() {
  const c = $('micChip');
  if (!c) return;
  const [k, text, why] = micState();
  if (c.dataset.state !== k) { if (typeof glog === 'function') glog('mic', k + (why ? ' (' + why + ')' : '')); c.dataset.state = k; }
  const b = c.querySelector('b');
  if (b.textContent !== text) b.textContent = text;
  c.title = why;
  c.setAttribute('aria-label', 'Microphone: ' + text + '. ' + why);
  if (typeof paintClean === 'function') paintClean();
}
/* Fix everything a restart used to fix: a new microphone and a new engine,
   with the call kept. */
function soundFix(why) {
  micProblem = '';
  audio();
  const ok = audioRebuild(why || 'by hand', true);
  if (micNeeded() || live) renewMic(why || 'by hand'); else paintMicChip();
  return ok;
}
if ($('micChip')) $('micChip').onclick = () => {
  const k = micState()[0];
  if (k === 'bad' || k === 'warn') { soundFix('tapped Fix'); toast('Sound restarted. Try talking.', 2200); return; }
  if ($('btnSound')) $('btnSound').click();
};
document.addEventListener('visibilitychange', () => { micPolicy(); });
/* Close the microphone and open it again (an iPhone allows one at a time,
   so the old one goes first). Everything downstream follows: attachCapture
   connects the new one to the engine or straight to the call. */
function renewMic(why) {
  if (micRenewing || micOpening) return;
  micRenewing = true;
  soundLog('microphone reopened (' + why + ')');
  if (micSource) { try { micSource.disconnect(); } catch (e) {} micSource = null; }
  try { if (micRaw) micRaw.getTracks().forEach(t => t.stop()); } catch (e) {}
  micRaw = null; micRawTrack = null; micMutedAt = 0;
  setTimeout(() => {
    acquireMic()
      .then(() => { if (micTrack) micTrack.enabled = live; })
      .catch(() => {})
      .finally(() => { micRenewing = false; micPolicy(); });
  }, 300);
}
/* Pressing talk with a microphone the phone has paused or ended: open a
   fresh one first (the iPhone case where only a restart helped). */
function micCheckOnPress() {
  if (micRenewing || micOpening || !micRawTrack) return false;
  if (micRawTrack.readyState === 'ended' || micRawTrack.muted) { renewMic('pressed talk with it paused'); return true; }
  return false;
}
/* Another app records (Android tells): while we are not talking, let go of
   the microphone and of the phone's call mode so that app records properly;
   take it back when nothing else is recording. */
function otherMicCheck() {
  if (micOpening || micRenewing) return;
  const others = recCount - (micIsOpen() ? 1 : 0);
  const want = !live && channelUp && (others > 0 || (recSilenced > 0 && micIsOpen()));
  if (want && !micYield) {
    micYield = true;
    soundLog('microphone lent to another app');
    releaseMic();
    document.dispatchEvent(new CustomEvent('girgir:micyield', { detail: { on: true } }));
  } else if (!want && micYield && (live || others <= 0)) {
    /* Ours is not counted: opened again after a phone call, it kept this
       waiting for ever. */
    micYield = false;
    soundLog('microphone back from another app');
    document.dispatchEvent(new CustomEvent('girgir:micyield', { detail: { on: false } }));
    micPolicy();
  }
  paintMicChip();
}
document.addEventListener('girgir:recording', ev => {
  recCount = (ev.detail && ev.detail.count) | 0;
  recSilenced = (ev.detail && ev.detail.silenced) | 0;
  otherMicCheck();
});
/* Kept for the many places that called it: no timer any more, the rule
   decides. */
function scheduleMicRelease() { micPolicy(); }

async function ensureMic() {
  await acquireMic();
  return micStream;
}

function setMicGain(v) {
  micGain = Math.max(0, Math.min(200, v | 0));
  if (micGainNode) micGainNode.gain.value = micGain / 100;
  ui.micLvl.value = String(micGain);
  ui.micVal.textContent = String(micGain);
}

/* ---------------- voices ---------------- */

/* Played with on the way out, so it is the other person who hears it. Web
   Audio has no pitch shifter, so none of these transpose; they colour the
   voice with ring modulation, filtering and distortion instead, which is
   cheap, stable and still daft enough to be worth having. */
/* How strong each voice is (the ring around the voice button), 0 to 1,
   kept on this phone and shared by both modes; 0.5 is how the voices
   always sounded. */
const VOICE_AMT_KEY = 'girgir-voice-amt';
var voiceAmts = null;
var vrReady = false;
function voiceAmt(id) {
  if (!voiceAmts) {
    try { voiceAmts = JSON.parse(localStorage.getItem(VOICE_AMT_KEY)) || {}; } catch (e) { voiceAmts = {}; }
  }
  const v = voiceAmts[id];
  return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5;
}
function setVoiceAmt(id, k) {
  voiceAmt(id);
  voiceAmts[id] = k;
  try { localStorage.setItem(VOICE_AMT_KEY, JSON.stringify(voiceAmts)); } catch (e) { /* storage unavailable */ }
}

const VOICES = [
  { id: 'off',     face: '\u{1F610}', name: 'straight' },
  { id: 'robot',   face: '\u{1F916}', name: 'robot'    },
  { id: 'helium',  face: '\u{1F388}', name: 'helium'   },
  { id: 'radio',   face: '\u{1F4FB}', name: 'radio'    },
  { id: 'tuner',   face: '\u{1F3A4}', name: 'tuner'    },
  { id: 'wobble',  face: '\u{1F974}', name: 'wobble'   },
  { id: 'batman',  face: '\u{1F987}', name: 'batman'   },
  { id: 'scary',   face: '\u{1F47B}', name: 'scary'    },
  { id: 'slowmo',  face: '\u{1F422}', name: 'slow-mo'  }
];

/* Web Audio has no pitch shifter, so here is one: two delay lines whose delay
   is swept linearly and crossfaded into each other. Sweeping a delay changes
   playback rate, and therefore pitch; the crossfade hides the jump when each
   sweep restarts. Granular, so it sounds a bit grainy - which for a helium
   voice is no loss at all.

   The ratio works out as 1 + amount, measured against a 330 Hz tone through
   an OfflineAudioContext: 0.2 gave 1.18x and 0.5 gave 1.48x. */
const SHIFT_WINDOW = 0.100;
const SHIFT_FADE = 0.050;

function fadeBuffer(ctx) {
  const rate = ctx.sampleRate;
  const len1 = Math.floor(SHIFT_WINDOW * rate);
  const len2 = Math.floor((SHIFT_WINDOW - 2 * SHIFT_FADE) * rate);
  const buf = ctx.createBuffer(1, len1 + len2, rate);
  const p = buf.getChannelData(0);
  const fade = SHIFT_FADE * rate;
  const upTo = len1 - fade;
  for (let i = 0; i < len1; i++) {
    if (i < fade) p[i] = Math.sqrt(i / fade);
    else if (i >= upTo) p[i] = Math.sqrt(1 - (i - upTo) / fade);
    else p[i] = 1;
  }
  return buf;
}

function rampBuffer(ctx, up) {
  const rate = ctx.sampleRate;
  const len1 = Math.floor(SHIFT_WINDOW * rate);
  const len2 = Math.floor((SHIFT_WINDOW - 2 * SHIFT_FADE) * rate);
  const buf = ctx.createBuffer(1, len1 + len2, rate);
  const p = buf.getChannelData(0);
  for (let i = 0; i < len1; i++) p[i] = up ? (len1 - i) / len1 : i / len1;
  return buf;
}

/* amount is how far the delay is swept: bigger means a bigger shift. Positive
   raises the pitch, negative lowers it. */
function makeShifter(ctx, amount, nodes) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const d1 = ctx.createDelay(1);
  const d2 = ctx.createDelay(1);
  const m1 = ctx.createGain();
  const m2 = ctx.createGain();

  const fade = fadeBuffer(ctx);
  const ramp = rampBuffer(ctx, amount > 0);
  const srcs = [];
  const mk = (buffer, target) => {
    const n = ctx.createBufferSource();
    n.buffer = buffer;
    n.loop = true;
    n.connect(target);
    srcs.push(n);
    return n;
  };

  const sweep1 = ctx.createGain();
  const sweep2 = ctx.createGain();
  sweep1.gain.value = SHIFT_WINDOW * Math.abs(amount);
  sweep2.gain.value = SHIFT_WINDOW * Math.abs(amount);
  sweep1.connect(d1.delayTime);
  sweep2.connect(d2.delayTime);

  const r1 = mk(ramp, sweep1);
  const r2 = mk(ramp, sweep2);
  const f1 = mk(fade, m1.gain);
  const f2 = mk(fade, m2.gain);

  m1.gain.value = 0;
  m2.gain.value = 0;
  input.connect(d1); d1.connect(m1); m1.connect(output);
  input.connect(d2); d2.connect(m2); m2.connect(output);

  const t = ctx.currentTime + 0.05;
  const t2 = t + SHIFT_WINDOW - SHIFT_FADE;
  r1.start(t); f1.start(t);
  r2.start(t2); f2.start(t2);

  nodes.push(d1, d2, m1, m2, sweep1, sweep2);
  srcs.forEach(n => nodes.push(n));
  return { input: input, output: output, sweeps: [sweep1, sweep2] };
}

function distortionCurve(amount) {
  const n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

/* Multiplying the signal by an oscillator - the gain node's own value sits at
   zero and the oscillator drives it between -1 and 1. */
function ringMod(ctx, hz, nodes) {
  const g = ctx.createGain();
  g.gain.value = 0;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = hz;
  osc.connect(g.gain);
  osc.start();
  nodes.push(osc, g);
  return g;
}

/* k is how strong the voice is, 0 to 1, from the ring around the voice
   button (0.5, the middle, is how each voice always sounded). The ends are
   kept sensible on purpose: the mildest still sounds like the voice, the
   strongest is never painful or unintelligible. */
function buildVoice(ctx, id, k) {
  if (k === undefined) k = voiceAmt(id);
  k = Math.max(0, Math.min(1, Number(k) || 0));
  const nodes = [];
  let input, output, slow = null;

  if (id === 'robot') {
    /* Up to the middle, more of the ringing mixed in; past it, a higher,
       more metallic ring. */
    const inG = ctx.createGain();
    const dry = ctx.createGain();
    const mix = Math.min(1, 0.45 + k * 1.1);
    dry.gain.value = 1 - mix;
    const rm = ringMod(ctx, 48 + Math.max(0, k - 0.5) * 50, nodes);
    const wet = ctx.createGain();
    wet.gain.value = mix;
    const out = ctx.createGain();
    inG.connect(dry); dry.connect(out);
    inG.connect(rm); rm.connect(wet); wet.connect(out);
    nodes.push(inG, dry, wet, out);
    input = inG; output = out;

  } else if (id === 'helium') {
    /* Up about half again, which is squeaky and still intelligible. The
       highpass clears the rumble the sweep leaves at the bottom, and the
       shelf puts back the brightness that makes it read as helium rather
       than as a slowed-down tape played fast. */
    const sh = makeShifter(ctx, 0.35 + 0.3 * k, nodes);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 180;
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf'; shelf.frequency.value = 2200; shelf.gain.value = 3;
    /* 0.7 measures within a decibel of the straight voice at every input
       level from a whisper to a shout - two swept taps summing plus the
       shelf would otherwise come out several decibels hot. */
    const trim = ctx.createGain();
    trim.gain.value = 0.7;
    sh.output.connect(hp); hp.connect(shelf); shelf.connect(trim);
    nodes.push(hp, shelf, trim);
    input = sh.input; output = trim;

  } else if (id === 'radio') {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 250 + 300 * k;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3400 - 1600 * k;
    const ws = ctx.createWaveShaper();
    ws.curve = distortionCurve(4 + 16 * k);
    const trim = ctx.createGain();
    trim.gain.value = 0.7;
    hp.connect(lp); lp.connect(ws); ws.connect(trim);
    nodes.push(hp, lp, ws, trim);
    input = hp; output = trim;

  } else if (id === 'tuner') {
    /* Not real autotune - that needs pitch tracking and a scale to snap to,
       neither of which these nodes can do. What it does have is the part
       people actually recognise: the voice doubled a few semitones above
       itself. 0.2 is about three. The ring sets how loud the double is.

       The compressor is there for the other half of that sound, the squashed
       vocal: measured across a 20 dB range of input it holds the output
       inside 9 dB, so the double sits at one level however loudly you talk.
       It is not smoothing the crossfade - that ripple turned out to be about
       a decibel either way. */
    const dry = ctx.createGain();
    dry.gain.value = 0.75;
    const sh = makeShifter(ctx, 0.2, nodes);
    const wet = ctx.createGain();
    wet.gain.value = 0.5 + 0.8 * k;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.knee.value = 6;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.12;
    const trim = ctx.createGain();
    trim.gain.value = 1.0;
    dry.connect(comp);
    dry.connect(sh.input);
    sh.output.connect(wet); wet.connect(comp);
    comp.connect(trim);
    nodes.push(dry, wet, comp, trim);
    input = dry; output = trim;

  } else if (id === 'batman') {
    /* Deep but clear: down by about a fifth, the chest lifted, the words
       kept crisp (a presence lift where speech is understood), a touch of
       grit, then squashed so it growls evenly. */
    const sh = makeShifter(ctx, -(0.1 + 0.2 * k), nodes);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 70;
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = 200; low.gain.value = 2 + 4 * k;
    const pres = ctx.createBiquadFilter();
    pres.type = 'peaking'; pres.frequency.value = 2600; pres.Q.value = 0.9; pres.gain.value = 5;
    const ws = ctx.createWaveShaper();
    ws.curve = distortionCurve(0.5 + 2 * k);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.15;
    /* The strong end grows louder with the grit and the bass: held back to
       the middle's level (measured, a voice-like sweep through it). */
    const trim = ctx.createGain();
    trim.gain.value = 0.8 * (k > 0.5 ? 1 - 0.6 * (k - 0.5) : 1);
    sh.output.connect(hp); hp.connect(low); low.connect(pres); pres.connect(ws); ws.connect(comp); comp.connect(trim);
    nodes.push(hp, low, pres, ws, comp, trim);
    input = sh.input; output = trim;

  } else if (id === 'scary') {
    /* A monster in a cave: down by almost half, dark, with a short echo that
       feeds back on itself. */
    const sh = makeShifter(ctx, -(0.3 + 0.3 * k), nodes);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2200;
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = 160; low.gain.value = 5;
    const dly = ctx.createDelay(0.5);
    dly.delayTime.value = 0.11;
    const fb = ctx.createGain();
    fb.gain.value = 0.2 + 0.36 * k;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    /* 0.38: the echo and the lifted bass add up to well over the straight
       voice's level (it measured twice as loud at 0.85). */
    const trim = ctx.createGain();
    trim.gain.value = 0.38;
    sh.output.connect(lp); lp.connect(low); low.connect(trim);
    low.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(trim);
    nodes.push(lp, low, dly, fb, wet, trim);
    input = sh.input; output = trim;

  } else if (id === 'slowmo') {
    /* Slow motion for real (Wi-Fi 0.94 / 5G 0.41; the owner: "just slowed,
       smooth, -50% speed"). While you hold to talk, your voice goes out at
       half speed, like a tape slowed down (so also lower), and what is left
       when you let go carries on until it has all been heard. A delay whose
       length grows at (1 - speed) seconds a second plays its input at that
       speed. The ring sets the speed: 70% at the left, 50% in the middle,
       30% at the right. In Hands-free there is no end to catch up with, so
       it stays at normal speed there. */
    const speed = 0.7 - 0.4 * k;
    const dly = ctx.createDelay(SLOW_MAX);
    dly.delayTime.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 4200;
    const trim = ctx.createGain();
    trim.gain.value = 1.1;
    dly.connect(lp); lp.connect(trim);
    nodes.push(dly, lp, trim);
    input = dly; output = trim;
    slow = { speed, dly, ctx, t0: 0 };

  } else if (id === 'wobble') {
    /* Vibrato: a short delay whose length is wobbled by a slow oscillator. */
    const dly = ctx.createDelay(0.05);
    dly.delayTime.value = 0.012;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 4 + 3 * k;
    const depth = ctx.createGain();
    depth.gain.value = 0.0015 + 0.005 * k;
    lfo.connect(depth); depth.connect(dly.delayTime);
    lfo.start();
    nodes.push(dly, lfo, depth);
    input = output = dly;

  } else {
    return null;
  }
  return { input: input, output: output, nodes: nodes, slow: slow };
}

function voiceInfo(id) {
  for (let i = 0; i < VOICES.length; i++) if (VOICES[i].id === id) return VOICES[i];
  return VOICES[0];
}

function updateVoiceBtn() {
  const v = voiceInfo(voice);
  ui.voiceFace.textContent = v.face;
  ui.voiceName.textContent = v.id === 'off' ? 'voice' : v.name;
  /* A dot for each voice under the button, this one lit: there are more. */
  let dots = ui.voice.querySelector('.vdots');
  if (!dots) {
    dots = document.createElement('span');
    dots.className = 'vdots';
    dots.setAttribute('aria-hidden', 'true');
    VOICES.forEach(() => dots.append(document.createElement('i')));
    ui.voice.append(dots);
  }
  [...dots.children].forEach((d, i) => d.classList.toggle('on', VOICES[i].id === v.id));
  ui.voice.setAttribute('aria-label', 'Voice: ' + v.name + ' (' + (VOICES.indexOf(v) + 1) + ' of ' + VOICES.length + '). Tap for the next voice, hold to pick one');
  ui.voice.setAttribute('aria-pressed', String(voice !== 'off'));
  ui.voice.classList.toggle('fx-paused', !!fxBlock && voice !== 'off');
  ui.voice.title = fxBlock && voice !== 'off' ? 'Voice effect paused: ' + fxBlock + '. It comes back by itself.' : '';
  if (typeof paintNormal === 'function') paintNormal();
  if (typeof sendProfile === 'function' && channelUp) { sendProfile(); renderGroup(); }
  ui.voice.classList.toggle('on', voice !== 'off');
  if (vrReady) paintVoiceRing();
}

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
const fxLoss = new WeakMap();
async function fxLinkWeak() {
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
      }
      if ((rtt != null && rtt > 300) || loss > 0.08) weak = true;
    } catch (e) { /* closed */ }
  }
  return weak;
}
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
  document.body.classList.toggle('fx-block', !!why);
  setVoice(voice);
  if (typeof sendProfileSoon === 'function') sendProfileSoon();
}
function fxReset() { fxForce = false; voiceBufDeep = false; fxBlock = ''; fxBad = fxGood = 0; document.body.classList.remove('fx-block'); loadLevel = 0; loadLag = 0; paintLoad(); }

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
  clearInterval(loadLagT); loadLagT = 0;
  if (!on) return;
  loadLagAt = performance.now();
  loadLagT = setInterval(() => {
    const n = performance.now(), d = Math.max(0, n - loadLagAt - 500);
    loadLagAt = n;
    if (!document.hidden && d < 5000) loadLag = loadLag * 0.7 + d * 0.3;
  }, 500);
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
  profSoonT = setTimeout(() => { if (typeof sendProfile === 'function') { sendProfile(); renderGroup(); } }, 300);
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
/* Battery saver (Wi-Fi 0.99, 5G 0.46): after 10 minutes in a call, or on a
   battery of 30% or less that is not charging, the moving pictures stop
   (Pulse's voice picture, the circles' level rings, glows); sound and the
   buttons are untouched. Settings › Battery saver turns it off. Pulse's
   title says SAVER while it is on. */
var saverPref = prefGet('girgir-saver', '1') === '1', saverOn = false, callStartedAt = 0;
function saverCheck() {
  const low = myBattery && myBattery.lvl <= 30 && !myBattery.chg;
  if (channelUp && !callStartedAt) callStartedAt = Date.now();
  /* Red light: the decoration rests too, whatever the setting, until the phone keeps up. */
  const on = channelUp && (gdHot() || (saverPref && ((callStartedAt && Date.now() - callStartedAt > 600000) || !!low)));
  if (on === saverOn) return;
  saverOn = on;
  document.body.classList.toggle('saver', on);
  if (stg.tab) stageShow(stg.tab);
}
document.addEventListener('girgir:channel', ev => {
  callStartedAt = ev.detail && ev.detail.up ? Date.now() : 0;
  saverCheck();
});
/* ----- One pane to a screen: Text, Games, Music, Morse -----
   `cleanScreen` is off on Pulse, the call's own screen (08-call-modes.js), and
   on for the others. In the app and on the Internet page a call opens on the
   phone screen, with Pulse one key away; Settings, "Start calls in Pulse",
   skips it. */
var cleanScreen = false;
function setClean(on) {
  const view = ui.views.live;
  on = !!on;
  if (on === cleanScreen && view.classList.contains('clean') === on) { paintClean(); return; }
  cleanScreen = on;
  if (on) pulseLeft();
  view.classList.toggle('clean', on);
  holdPickClose();
  paintClean();
  if (typeof paintMode === 'function') paintMode();
  if (typeof glog === 'function') glog('screen', on ? 'one pane' : 'pulse');
  if (typeof callFit === 'function') requestAnimationFrame(callFit);
}
/* Leaving Pulse: what was there has been seen, and its window goes. */
function pulseLeft() {
  replayLog.forEach(c => { c.miss = false; });
  rxOpen(false);
}
function paintClean() {
  if (!$('cleanDeck')) return;
  const free = mode === 'open';
  const talk = $('cdTalk');
  const on = free ? !openMuted && live : live;
  talk.classList.toggle('live', on);
  talk.classList.toggle('free', free);
  /* The key says what a finger does next, so nothing has to explain it. */
  const muted = free && !on, say = muted ? 'Tap to unmute' : free ? 'Tap to stop' : live ? 'Talking' : replyTo ? 'Hold to reply' : 'Hold to talk';
  if ($('cdTalkText').textContent !== say) $('cdTalkText').textContent = say;
  talk.classList.toggle('muted', muted);
  talk.setAttribute('aria-label', muted ? 'Microphone off. Tap to unmute' : free ? 'Your microphone is on. Tap to stop' : 'Talk: hold to talk, or tap to keep the microphone on');
  paintEnd();
}
/* The call bar (owner, 27 and 28 December): the phone key, Share, the middle
   button, Settings, Talk (mirrored for left-handed people). Every key has one
   job on every screen: Talk talks, the middle button changes the screen, the
   phone key goes back to the call (or hangs up, slid). */
const LEFTY_KEY = 'girgir-lefty';
function paintLefty() { document.body.classList.toggle('lefty', prefGet(LEFTY_KEY, '0') === '1'); }
paintLefty();
/* A talk key (the bar's and the phone screen's). Talk only talks (owner, 28
   December): held, it talks, whatever the mode; a quick tap keeps the
   microphone on, or stops it again. A muted hands-free call is unmuted by a tap
   and talks for as long as the key is held. */
function talkBind(talk, paint, tap) {
  let holdT = 0, holding = '', t0 = null, talkAt = 0;
  const tapTalk = () => {
    if (tap && tap()) return;
    buzz(12);
    if (mode === 'open' && openMuted) talkRelease('pointerup');
    else setMode(mode === 'open' ? 'hold' : 'open');
    paint();
  };
  talk.addEventListener('contextmenu', e => e.preventDefault());
  talk.addEventListener('pointerdown', e => {
    if (t0 || e.button > 0) return;
    e.preventDefault();
    try { talk.setPointerCapture(e.pointerId); } catch (err) {}
    const me = t0 = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false };
    talkAt = Date.now();
    holding = '';
    clearTimeout(holdT);
    holdT = setTimeout(() => {
      if (t0 !== me || me.far) return;
      holding = talkHeld();
      if (feelKeys()) buzz(22);
      paint();
    }, 180);
  });
  /* A finger that only brushes past, on its way somewhere else, is not a tap:
     it must never switch a microphone on. */
  const drift = e => { if (t0 && e.pointerId === t0.id && !holding && Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > 24) t0.far = true; };
  talk.addEventListener('pointermove', drift);
  const up = e => {
    if (!t0 || (e.pointerId !== undefined && e.pointerId !== t0.id)) return;
    clearTimeout(holdT);
    if (e.type === 'pointerup') drift(e);
    const q = t0, was = holding;
    t0 = null;
    holding = '';
    talkAt = Date.now();
    if (was) {
      talkLetGo(was, e.type);
      if (feelKeys()) buzz([8, 60, 8]);
      paint();
      return;
    }
    if (!q.far && e.type === 'pointerup') tapTalk();
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => talk.addEventListener(type, up));
  /* A keyboard or a screen reader: no finger came with it. */
  talk.addEventListener('click', () => { if (Date.now() - talkAt > 700) tapTalk(); });
}
/* Talk while something is held; talkLetGo gets back what this answered. */
function talkHeld() {
  if (mode === 'open' && openMuted) { talkRelease('pointerup'); return 'open'; }
  if (mode === 'open') setMode('hold');
  talkDown();
  return 'hold';
}
function talkLetGo(was, type) {
  if (was === 'open') { if (mode === 'open' && !openMuted) talkRelease('pointerup'); } else talkRelease(type);
}
(function bindClean() {
  if (!$('cleanDeck')) return;
  talkBind($('cdTalk'), paintClean);
  $('cdPulse').onclick = () => setCleanMode('pulse', 'picked');
  pickBind($('cdShare'), 'share');
  pickBind($('cdSet'), 'set');
  /* A swipe up on the bar (not on its keys): every tool. The centre button's
     own gestures are in bindModes. */
  const deck = $('cleanDeck');
  let sy = null;
  deck.addEventListener('pointerdown', e => { sy = e.target.closest('.cd-talk, .cb2, .cd-nav') ? null : e.clientY; });
  deck.addEventListener('pointermove', e => { if (sy != null && sy - e.clientY > 40) { sy = null; setCleanMode('pulse', 'swipe'); } });
  ['pointerup', 'pointercancel'].forEach(t => deck.addEventListener(t, () => { sy = null; }));
  if ($('togLefty')) {
    $('togLefty').setAttribute('aria-pressed', String(prefGet(LEFTY_KEY, '0') === '1'));
    $('togLefty').onclick = () => {
      const now = prefGet(LEFTY_KEY, '0') !== '1';
      prefSet(LEFTY_KEY, now ? '1' : '0');
      $('togLefty').setAttribute('aria-pressed', String(now));
      paintLefty();
    };
  }
  document.addEventListener('girgir:channel', ev => {
    cleanMode = 'pulse';
    setClean(false);
  });
})();

/* ----- End: back to the call, or hang up -----
   One key, two jobs that cannot be mixed up (owner, 28 December; it replaces
   the "Back to call" pill, which took the room of the screens). Off the call
   screen a tap goes back to the call and nothing more. Hanging up is always a
   slide, a short one like the phone's own (owner): hold the key (or start
   sliding), everything behind goes out of focus and a pill grows from the key;
   the red phone at its far end hangs up. Let go sooner and it springs back and
   the call goes on; so does the round X beside it. The key shows both ways: a
   mint phone, and under it a red tab with arrows running across. On the call
   screen itself, where there is nothing to go back to, a tap opens the same track. */
var endUI = null;   // {el, dir, trav, x0, p, at, t, f, ready, held}
var endLast = 0;    // when a finger last touched or left either key
const END_HOLD_MS = 320, END_AT = 0.92, END_W = 264;
function endHome() {
  if (typeof phone !== 'undefined' && phone && phone.min) return 'phone';
  return pulseOn() ? '' : 'pulse';
}
function endBack() {
  const to = endHome();
  if (!to) return false;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (!pulseOn()) setCleanMode('pulse', 'back');
  paintEnd();
  return true;
}
function paintEnd() {
  const b = $('cdEnd');
  if (!b) return;
  const back = !!endHome(), face = back ? 'back' : 'end';
  if (b.dataset.face !== face) {
    b.dataset.face = face;
    b.classList.toggle('back', back);
    b.innerHTML = back
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l3 5-2 2c1 3 4 6 7 7l2-2 5 3c0 2-2 3-4 3C10 21 3 14 3 7c0-2 1-4 3-4z"/></svg>'
      : '<svg viewBox="0 0 30 44" aria-hidden="true"><path transform="translate(-.6 -1) scale(1.3)" d="M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.6v-2.6a12 12 0 0 0-6.4 0v2.6l-3.6 1.6z"/><g class="ce-ch" transform="translate(-28 21)"><path d="M34 9l4 4-4 4"/><path d="M41 9l4 4-4 4"/><path d="M48 9l4 4-4 4"/></g></svg>';
    $('cdHang').hidden = !back;
    b.setAttribute('aria-label', back ? 'Back to the call' : 'Hang up. Opens a slider to confirm');
  }
}
function endSlideClose() {
  const u = endUI;
  if (!u) return false;
  endUI = null;
  clearTimeout(u.t);
  clearTimeout(u.f);
  u.el.classList.add('out');
  setTimeout(() => u.el.remove(), 180);
  return true;
}
/* Left alone, it goes away and the call goes on. */
function endRest(ms) {
  const u = endUI;
  if (!u) return;
  u.held = false;
  u.el.classList.remove('held');
  endAt(u.x0);
  clearTimeout(u.t);
  u.t = setTimeout(() => { if (endUI === u) endSlideClose(); }, ms);
}
function endAt(x) {
  const u = endUI;
  if (!u) return;
  u.p = Math.max(0, Math.min(1, (x - u.x0) * u.dir / u.trav));
  u.el.style.setProperty('--p', u.p.toFixed(3));
  u.el.style.setProperty('--tx', (u.p * u.trav * u.dir).toFixed(1) + 'px');
  const ready = u.p >= END_AT;
  if (ready === u.ready) return;
  u.ready = ready;
  u.el.classList.toggle('ready', ready);
  clearTimeout(u.f);
  /* The far end hangs up at once, but not for a flick across that was over
     before it could be read: that one has to stay there a moment. */
  if (ready) u.f = setTimeout(() => { if (endUI === u && u.ready && u.held) endNow(); }, Math.max(0, 250 - (Date.now() - u.at)));
}
function endNow() {
  endSlideClose();
  if (!channelUp && !(typeof ringOut !== 'undefined' && ringOut)) return;
  buzz([20, 60, 30]);
  glog('call', 'hung up with the slider');
  ui.hangup.click();
}
/* Not at the end: the call goes on. A press that never moved leaves the pill
   up for a moment, so it can be tried again; so does a flick too fast to count. */
function endDrop(ok) {
  const u = endUI;
  if (!u) return;
  const moved = ok && !u.ready && u.p > 0.05;
  endRest(5000);
  if (moved) endSlideClose();
}
function endSlide(x, held) {
  if (endUI) endSlideClose();
  if (typeof holdPickClose === 'function') holdPickClose();
  const k = $('cdEnd').parentNode.getBoundingClientRect(), bar = $('cdBar').getBoundingClientRect();
  /* The way across: right, or left for left-handed people. */
  const dir = k.left + k.width / 2 < bar.left + bar.width / 2 ? 1 : -1;
  const d = Math.max(54, Math.min(62, k.width, k.height)), pad = 8, h = d + pad * 2, w = Math.min(END_W, bar.width - d - 12);
  const left = dir > 0 ? bar.left : bar.right - w, top = Math.min(bar.top + bar.height / 2 - h / 2, innerHeight - h - 8);
  const el = document.createElement('div');
  el.className = 'end-ui' + (dir < 0 ? ' rev' : '') + (held ? ' held' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Hang up?');
  el.style.cssText = '--p:0;--tx:0px;--d:' + d + 'px;--pad:' + pad + 'px;--l:' + left + 'px;--t:' + top + 'px;--w:' + w + 'px;--h:' + h + 'px;--x:' + (dir > 0 ? bar.left + Math.min(bar.width, 380) - d : bar.right - Math.min(bar.width, 380)) + 'px';
  const down = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.6v-2.6a12 12 0 0 0-6.4 0v2.6l-3.6 1.6z"/></svg>';
  el.innerHTML = '<div class="eu-track"><i class="eu-fill"></i><span class="eu-t" aria-hidden="true"><svg viewBox="32 6 22 14"><g class="ce-ch"><path d="M34 9l4 4-4 4"/><path d="M41 9l4 4-4 4"/><path d="M48 9l4 4-4 4"/></g></svg></span>' +
    '<button type="button" class="eu-thumb" aria-label="Hang up">' + down + '</button></div>' +
    '<b class="eu-say" role="status">Slide to hang up</b><button type="button" class="eu-stay" aria-label="Stay in the call"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  /* The words over the bar, where no thumb is. */
  el.querySelector('.eu-say').style.cssText = 'left:' + (bar.left + bar.width / 2) + 'px;bottom:' + (innerHeight - Math.min(top, bar.top) + 22) + 'px';
  document.body.append(el);
  endUI = { el, dir, trav: w - d - pad * 2, x0: x, p: 0, at: Date.now(), t: 0, f: 0, ready: false, held: !!held };
  const thumb = el.querySelector('.eu-thumb');
  let id = null;
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    const u = endUI;
    if (!u || u.el !== el || u.held || id != null || e.button > 0) return;
    if (e.target.closest('.eu-stay')) return;
    endLast = Date.now();
    e.preventDefault();
    if (!e.target.closest('.eu-thumb')) { if (!e.target.closest('.eu-track')) id = -1; return; }
    try { thumb.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId;
    clearTimeout(u.t);
    u.x0 = e.clientX;
    u.at = Date.now();
    u.held = true;
    el.classList.add('held');
    buzz(8);
  });
  el.addEventListener('pointermove', e => { if (id === e.pointerId && endUI && endUI.el === el) endAt(e.clientX); });
  ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, e => {
    /* A tap beside the track: stay. Only one that began there, so the finger
       that opened it cannot close it. */
    if (id === -1) { id = null; if (t === 'pointerup') endSlideClose(); return; }
    if (id !== e.pointerId) return;
    id = null;
    endLast = Date.now();
    if (!endUI || endUI.el !== el) return;
    if (t === 'pointerup') endAt(e.clientX);
    endDrop(t === 'pointerup');
  }));
  /* A keyboard or a screen reader presses it: this is the second step already.
     A finger that lifts also clicks what is under it by then: never that. */
  thumb.onclick = () => { if (Date.now() - endLast > 700 && endUI && endUI.el === el && !endUI.held) endNow(); };
  el.querySelector('.eu-stay').onclick = () => { buzz(8); endSlideClose(); };
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); endSlideClose(); $('cdEnd').focus(); }
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === thumb ? el.querySelector('.eu-stay') : thumb).focus(); }
  });
  buzz(18);
  if (!held) endRest(6000);
}
/* The phone on top goes back to the call, the red tab tucked under it opens the slide
   (owner, 28 December). Held or slid, both do the same. */
[$('cdEnd'), $('cdHang')].forEach((b, hang) => {
  if (!b) return;
  const key = $('cdEnd');
  let q = null;
  const tap = keys => {
    buzz(10);
    if (!hang && endBack()) return;
    const r = key.getBoundingClientRect();
    endSlide(r.left + r.width / 2, false);
    if (keys && endUI) { clearTimeout(endUI.t); endUI.el.querySelector('.eu-thumb').focus(); }
  };
  const off = () => { if (q) clearTimeout(q.t); key.parentNode.classList.remove('charge'); };
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    if (q || e.button > 0) return;
    e.preventDefault();
    endLast = Date.now();
    try { b.setPointerCapture(e.pointerId); } catch (err) {}
    const me = q = { id: e.pointerId, x: e.clientX, y: e.clientY, off: false, t: 0 };
    key.parentNode.classList.add('charge');
    me.t = setTimeout(() => { if (q === me && !me.off) { key.parentNode.classList.remove('charge'); me.slid = true; endSlide(me.x, true); } }, END_HOLD_MS);
  });
  const move = e => {
    if (!q || e.pointerId !== q.id) return;
    if (endUI && endUI.held) { endAt(e.clientX); return; }
    if (q.off || q.slid || endUI) return;   // one slide a finger
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (Math.hypot(dx, dy) < 14) return;
    off();
    /* Each arrow is a way to slide: the red one hangs up (as the hold does),
       the other, a slight one, goes back to the call (owner, 28 December). */
    if (Math.abs(dx) <= Math.abs(dy)) { q.off = true; return; }
    q.slid = true;
    if ((dx > 0) !== document.body.classList.contains('lefty')) { endSlide(q.x, true); endAt(e.clientX); }
    else if (endBack()) buzz(10);
  };
  b.addEventListener('pointermove', move);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, e => {
    if (!q || e.pointerId !== q.id) return;
    if (t === 'pointerup') move(e);
    off();
    const was = q;
    q = null;
    endLast = Date.now();
    if (endUI && endUI.held) { endDrop(t === 'pointerup'); return; }
    if (!was.off && !was.slid && t === 'pointerup') tap(false);
  }));
  /* A keyboard or a screen reader: no finger came with it. */
  b.addEventListener('click', () => { if (Date.now() - endLast > 700) tap(true); });
});
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) endSlideClose(); });
paintEnd();

/* ----- The call screen's modes -----
   Pulse is the call's own screen (owner, 28 December: "merge call mode inside
   pulse mode"): what is said and sent, as a stream, a tape, an equalizer or
   the voice picture that Call used to be. Text, Games and Music show one pane
   each in their own colour; Morse opens the Morse screen, keyed on its own
   key. The middle button has them all (arcOpen); on it a swipe left or right
   is the next one, down is back to Pulse. "Follow what I do" (Settings, on by
   default) lets messages, games and notes move the screen by themselves. */
var CMODES = [
  /* The interpreter is out until it comes back through Jisr (owner, 27 December). Its pane stays hidden:
     { id: 'interp', tab: 'interp', c: '#9be15d', label: 'INTERP', name: 'Interpreter', rank: 3 } */
  { id: 'chat', tab: 'chat', c: '#6aa8ff', label: 'TEXT', name: 'Text', rank: 2 },
  { id: 'pulse', tab: '', c: '#9be15d', label: 'PULSE', name: 'Pulse', rank: 0 },
  { id: 'games', tab: 'games', c: '#ff5fa2', label: 'GAMES', name: 'Games', rank: 1 },
  { id: 'music', tab: 'music', c: '#b68cff', label: 'MUSIC', name: 'Music', rank: 2 },
  { id: 'morse', tab: 'morse', c: '#f2a93b', label: 'MORSE', name: 'Morse', rank: 3 }
];
var cleanMode = 'pulse';
function followOn() { return prefGet('girgir-follow', '1') === '1'; }
function cmodeOfTab(tab) { const m = CMODES.find(x => x.tab === tab); return m ? m.id : null; }
/* Pulse is on screen (Morse has a screen of its own). */
function pulseOn() { return !cleanScreen && !ui.views.live.classList.contains('morse-on'); }
/* ... and not under the phone screen: nothing is drawn there. */
function pulseSeen() {
  return pulseOn();
}
function paintMode() {
  const pulse = pulseOn();
  const m = CMODES.find(x => x.id === (pulse ? 'pulse' : cleanMode)) || CMODES.find(x => x.id === 'pulse');
  const nav = $('cdNav');
  if (!nav) return;
  const bar = $('cdBar'), lbl = nav.querySelector('.cd-navlbl'), ic = nav.querySelector('.cd-ic');
  bar.style.setProperty('--mc', m.c);
  bar.dataset.look = barReel() ? 'reel' : 'cards';
  /* Three of the other screens' cards look out from behind the key: there is
     more in there. They are the ones that fan out when it opens. */
  const at = BAR_CENTRE.indexOf(m.id), n = BAR_CENTRE.length;
  document.querySelectorAll('.cd-peek i').forEach((c, i) => c.style.setProperty('--c', CMODES.find(x => x.id === BAR_CENTRE[(at + [n - 1, 1, 2][i]) % n]).c));
  if (lbl) lbl.textContent = m.name;
  if (ic && ic.dataset.id !== m.id) {
    ic.innerHTML = barSvg(m.id);
    if (ic.dataset.id) barAnim(ic.parentNode, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240, { easing: 'cubic-bezier(.3, 1.45, .5, 1)' });
    ic.dataset.id = m.id;
  }
  nav.setAttribute('aria-label', 'Screen: ' + m.name + '. Opens Text, Games, Pulse, Music and Morse');
  ui.views.live.dataset.cmode = m.id;
  paintEnd();
  if (cleanScreen) paintClean();
}
function setCleanMode(id, why) {
  const m = CMODES.find(x => x.id === id);
  if (!m) return;
  if (id === 'pulse') { if (why !== 'auto') pulseShow(why); return; }
  if (id === 'morse') {
    /* Morse has its own screen with the key; the call bar stays, so the
       centre button leads back to every other mode (owner, 2 December). */
    if (typeof openCallKeyer === 'function' && ui.callKeyer && ui.callKeyer.hidden) openCallKeyer(true, true);
    if (why !== 'auto') setClean(true);
    cleanMode = 'morse';
    paintMode();
    if (why !== 'auto') { buzz(14); modeEnter('morse'); }
    glog('mode', 'morse' + (why ? ' (' + why + ')' : ''));
    return;
  }
  if (ui.views.live.classList.contains('morse-on') && typeof openCallKeyer === 'function') openCallKeyer(false, true);
  /* From Pulse, picking another screen leaves it. */
  if (why !== 'auto') setClean(true);
  cleanMode = id;
  stg.pinnedAt = Date.now();
  stageShow(m.tab);
  paintMode();
  if (why !== 'auto') { buzz(14); modeEnter(id); }
  glog('mode', id + (why ? ' (' + why + ')' : ''));
}
/* Pulse (owner, 28 December: Walkie and all the tools in one): it opens on the
   last messages. */
function pulseShow(why) {
  if (ui.views.live.classList.contains('morse-on')) openCallKeyer(false, true);
  cleanMode = 'pulse';
  setClean(false);
  if (pingKind !== 'ping') setPingKind('ping');
  stg.pinnedAt = Date.now();
  stageShow('clips');
  paintMode();
  buzz(14);
  modeEnter('pulse');
  glog('mode', 'pulse' + (why ? ' (' + why + ')' : ''));
}
var fxForce = false;   // effects on a weak link, asked for in Settings, MIC
function arcClose() {
  const a = document.querySelector('.mode-arc');
  if (!a) return false;
  a.remove();
  if (holdPanel === a) holdPanel = null;
  return true;
}
/* ----- The middle button's picker (owner, 27 December) -----
   Two looks, one choice in Settings: a hand of cards (the bar in the mode's
   own colour) or a reel (a dark bar with a thin light line). Hold and slide,
   then let go; or tap, then tap one. Every screen is here, Pulse in the middle. */
var BAR_CENTRE = ['chat', 'games', 'pulse', 'music', 'morse'];
var BAR_ICONS = {
  chat: '<path d="M4 5h16v11H10l-4 4v-4H4z"/>',
  pulse: '<path d="M3 10v4M7.5 7v10M12 3.5v17M16.5 7v10M21 10v4"/>',
  talk: '<rect x="6.5" y="7.5" width="11" height="14" rx="2.5"/><path d="M9.5 7.5V2.5M10 11.5h4M10 14.5h4"/>',
  games: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  morse: '<path d="M3 9h7M15 9h6M3 15h.01M8 15h6M20 15h.01"/>',
  /* Pulse's voice picture, and the key that reacts. */
  wave: '<path d="M2.5 19l5-3 4-7 4 7 6 3M5 13l4-3 3-5.5 3 5.5 4 3"/>',
  react: '<circle cx="10.5" cy="13.5" r="8"/><path d="M7 15.2a4 4 0 0 0 7 0M7.9 11.2h.01M13.1 11.2h.01M19.5 2.5v6M16.5 5.5h6"/>'
};
function barSvg(id) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + BAR_ICONS[id] + '</svg>'; }
function barReel() { return prefGet('girgir-bar-reel', '0') === '1'; }
/* Movement only for someone who has not asked for less, and not while the
   battery saver is on. */
function barMoves() { return !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('saver'); }
function barAnim(el, frames, ms, more) {
  if (!el || !el.animate || !barMoves()) return null;
  return el.animate(frames, Object.assign({ duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' }, more || {}));
}
function arcOpen(touch) {
  arcClose();
  holdPickClose();
  const nav = $('cdNav'), r = nav.getBoundingClientRect(), bar = $('cdBar').getBoundingClientRect();
  if (!r.width) return null;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, reel = barReel(), cur = pulseOn() ? 'pulse' : cleanMode;
  const list = BAR_CENTRE.map(id => CMODES.find(m => m.id === id)), n = list.length;
  const wrap = document.createElement('div');
  wrap.className = 'mode-arc bar-pick ' + (reel ? 'reel' : 'cards');
  wrap.setAttribute('role', 'listbox');
  wrap.setAttribute('aria-label', 'Screens');
  wrap.style.setProperty('--bt', bar.top + 'px');
  /* A flat hand that fits between the edges, however narrow the phone. */
  const step = Math.min(reel ? 0 : 74, (Math.min(innerWidth, 480) - 84) / (n - 1)), half = step * (n - 1) / 2 + 40;
  const hx = Math.max(half + 2, Math.min(innerWidth - half - 2, cx)), hy = Math.max(92, cy - 132);
  if (!reel) wrap.style.setProperty('--cw', Math.min(72, step + 2) + 'px');
  let off = Math.max(0, BAR_CENTRE.indexOf(cur)), hot = -1;
  const place = i => {
    if (!reel) {
      const d = i - (n - 1) / 2;
      return { x: hx + d * step, y: hy + d * d * 4, r: d * 5, k: 1, o: 1 };
    }
    const t = (i - off) * 0.56, k = Math.max(0, Math.cos(t));
    return { x: cx + Math.sin(t) * (Math.min(bar.width, 412) / 2 - 24), y: Math.max(48, cy - 122) + (1 - Math.cos(t)) * 36, r: 0, k: 0.45 + 0.6 * k, o: k < 0.1 ? 0 : 1 };
  };
  const at = p => 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + p.r.toFixed(1) + 'deg) scale(' + p.k.toFixed(2) + ')';
  const els = list.map((m, i) => {
    const b = document.createElement('button');
    b.className = 'bp-it' + (m.id === cur ? ' now' : '');
    b.dataset.id = m.id;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', m.name);
    b.setAttribute('aria-selected', String(m.id === cur));
    b.style.setProperty('--c', m.c);
    b.innerHTML = '<span class="bp-in">' + barSvg(m.id) + '<b></b></span>';
    b.querySelector('b').textContent = m.name;
    b.style.transform = at(place(i));
    b.style.visibility = place(i).o ? '' : 'hidden';
    b.addEventListener('focus', () => { if (reel) turn(i); setHot(i); });
    b.addEventListener('click', e => { if (e.detail === 0) hide(i); });
    wrap.append(b);
    return b;
  });
  /* The spring in: out of the button, one after another. */
  const inn = els.map((b, i) => barAnim(b, [{ transform: 'translate(' + cx + 'px,' + cy + 'px) scale(.2)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: at(place(i)), opacity: 1 }],
    300, { delay: Math.abs(i - (n - 1) / 2) * 22, fill: 'backwards', easing: 'cubic-bezier(.3, 1.45, .5, 1)' }));
  const cardsBox = { getBoundingClientRect() {
    const l = els.filter(b => b.style.visibility !== 'hidden').map(b => b.firstChild.getBoundingClientRect()), min = k => Math.min(...l.map(q => q[k])), max = k => Math.max(...l.map(q => q[k]));
    return { left: min('left'), top: min('top') - 34, right: max('right'), bottom: max('bottom'), height: 1 };
  } };
  const setHot = i => {
    if (i === hot) return;
    hot = i;
    els.forEach((b, j) => b.classList.toggle('hot', j === i));
    if (i >= 0) buzz(6);
    /* Under the finger, so its name is said where the hand is not. */
    if (i >= 0 && g) holdSay(nav, els[i].querySelector('svg') ? els[i].querySelector('svg').outerHTML : '', list[i].name, '', cardsBox); else holdSayOff();
  };
  const turn = v => {
    inn.forEach(a => a && a.cancel());
    off = Math.max(0, Math.min(n - 1, v));
    els.forEach((b, i) => { b.style.transform = at(place(i)); b.style.visibility = place(i).o ? '' : 'hidden'; });
    return Math.round(off);
  };
  /* Close with a little life; the sheet stays for that moment so the lifting
     finger's click cannot land on what is underneath. */
  const hide = (i = -1) => {
    holdSayOff();
    if (!wrap.classList.contains('mode-arc')) return;
    wrap.classList.remove('mode-arc');
    wrap.classList.add('out');
    if (holdPanel === wrap) holdPanel = null;
    els.forEach((b, j) => {
      const from = getComputedStyle(b).transform;
      barAnim(b, j === i ? [{ transform: from }, { transform: 'translate(' + cx + 'px,' + cy + 'px) scale(.4)', opacity: 0.2 }] : [{ transform: from, opacity: 1 }, { transform: from, opacity: 0 }], j === i ? 200 : 120, { fill: 'forwards' });
    });
    setTimeout(() => wrap.remove(), 220);
    nav.setAttribute('aria-expanded', 'false');
    if (i >= 0) setCleanMode(list[i].id, 'picked');
  };
  const cardAt = (x, y) => { const e = document.elementFromPoint(x, y), b = e && e.closest ? e.closest('.bp-it') : null; return els.indexOf(b); };
  /* One finger drives it, whether it held the button or landed here. */
  let g = null;
  wrap._down = (x, y, held) => { g = { x, y, off, held, moved: false }; if (!held && !reel) setHot(cardAt(x, y)); };
  wrap._move = (x, y) => {
    if (!g) return;
    if (Math.hypot(x - g.x, y - g.y) > 9) g.moved = true;
    if (!g.moved) return;
    if (reel) { setHot(turn(g.off - (x - g.x) / 52)); return; }
    let b = -1;
    if (y < cy - 52) { b = 0; els.forEach((e, i) => { if (Math.abs(place(i).x - x) < Math.abs(place(b).x - x)) b = i; }); }
    setHot(b);
  };
  wrap._up = (x, y) => {
    const q = g;
    g = null;
    if (!q) return;
    if (q.held && !q.moved) return; /* held and let go: it stays for a tap */
    if (q.moved) { if (hot >= 0 || !q.held) hide(hot); return; }
    hide(cardAt(x, y));
  };
  wrap.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault();
    try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
    wrap._down(e.clientX, e.clientY, false);
  });
  wrap.addEventListener('pointermove', e => wrap._move(e.clientX, e.clientY));
  wrap.addEventListener('pointerup', e => { if (g && !g.held) wrap._up(e.clientX, e.clientY); });
  wrap.addEventListener('pointercancel', () => { if (g && !g.held) g = null; });
  wrap.addEventListener('contextmenu', e => e.preventDefault());
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { hide(); nav.focus(); } });
  document.body.append(wrap);
  holdPanel = wrap;
  nav.setAttribute('aria-expanded', 'true');
  if (reel) setHot(Math.round(off));
  wrap.tabIndex = -1;
  (touch ? wrap : els[Math.max(0, BAR_CENTRE.indexOf(cur))]).focus({ preventScroll: true });
  buzz(10);
  return wrap;
}
/* The finger that held a button open lifts with a click on the dimmed
   backdrop under it; mark the moment so that click does not close it. */
function markUp() { const w = document.querySelector('.mode-arc'); if (w) w.dataset.up = Date.now(); }
/* The new screen opens out of the key that called it. */
function modeEnter(id) {
  const el = id === 'morse' ? ui.callKeyer : document.querySelector('#stage .st-pane:not([hidden])');
  const key = $('cdNav');
  if (!el || !key) return;
  if (barReel()) { barAnim(el, [{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260); return; }
  const a = el.getBoundingClientRect(), k = key.getBoundingClientRect();
  const p = (k.left + k.width / 2 - a.left).toFixed(0) + 'px ' + (k.top + k.height / 2 - a.top).toFixed(0) + 'px';
  barAnim(el, [{ clipPath: 'circle(24px at ' + p + ')' }, { clipPath: 'circle(' + Math.round(Math.hypot(a.width, a.height) + 160) + 'px at ' + p + ')' }], 380);
}
/* ----- Share and Settings: one picker each (owner, 27 December) -----
   Press the key and a card of big tiles opens right above it. Lift and tap a
   tile, or keep holding, slide onto one and let go: the same card and the
   same choices either way. A tile opens its page in the card (← goes back) or
   does its job at once. The bar stays lit and in use; the same key, a tap
   outside or Back closes. */
var PICK_SHARE = [
  { id: 'invite', n: 'Invite', ic: '\u{1F517}', c: '#3ddcc4', act: () => { const b = $('shareInvite'); if (b) b.click(); } },
  { id: 'photo', n: 'Photo', ic: '\u{1F5BC}\u{FE0F}', c: '#5ab8ff' },
  { id: 'video', n: 'Video', ic: '\u{1F3AC}', c: '#b68cff' },
  { id: 'place', n: 'Location', ic: '\u{1F4CD}', c: '#ff5fa2' },
  { id: 'note', n: 'Voice note', ic: '\u{1F399}\u{FE0F}', c: '#ff8a4c', act: () => { const b = $('shareVoice'); if (b) b.click(); } }
];
var PICK_SET = [
  { id: 'fx', n: 'Voice effect', ic: () => { const v = VOICES.find(x => x.id === voice); return v && voice !== 'off' ? v.face : '\u{1F3AD}'; }, c: '#b68cff' },
  { id: 'tones', n: 'Sounds', ic: '\u{1F3B5}', c: '#ff5fa2' },
  { id: 'all', n: 'All settings', ic: '\u{2699}\u{FE0F}', c: '#8aa19e', act: () => openSheet(true) },
  { id: 'out', n: 'Speaker', ic: '\u{1F50A}', c: '#3ddcc4' },
  { id: 'mic', n: 'Microphone', ic: () => micOff ? '\u{1F507}' : '\u{1F399}\u{FE0F}', c: '#ff8a4c' },
  { id: 'vol', n: 'Volume', ic: '\u{1F39A}\u{FE0F}', c: '#f2a93b' }
];
/* A smooth slider (owner: "volume should have a smooth slider"): a thick
   track filled to the value in the page's colour, a big thumb, the value
   beside it, fine steps, and a light tick every quarter. onMove runs while
   dragging (throttled by the caller if heavy), onDone on letting go. */
function smoothSlider(label, value, max, onMove, onDone, fmt) {
  const d = document.createElement('label');
  d.className = 'fz-row';
  d.innerHTML = '<span></span><input type="range" class="fz-range" min="0" step="1"><i></i>';
  d.querySelector('span').textContent = label;
  const inp = d.querySelector('input'), val = d.querySelector('i');
  inp.max = String(max);
  inp.value = String(value);
  inp.setAttribute('aria-label', label);
  const show = () => {
    const v = Number(inp.value);
    inp.style.setProperty('--pct', (max ? v / max * 100 : 0) + '%');
    val.textContent = fmt ? fmt(v) : String(v);
  };
  let q = Math.round(Number(inp.value) / max * 4);
  show();
  inp.addEventListener('input', () => {
    show();
    const nq = Math.round(Number(inp.value) / max * 4);
    if (nq !== q) { q = nq; buzz(4); }
    if (onMove) onMove(Number(inp.value));
  });
  inp.addEventListener('change', () => { if (onDone) onDone(Number(inp.value)); });
  return d;
}
/* The voice effect's strength, live while dragging (rebuilt at most every
   220 ms, as the old strength ring did) and once more on letting go. */
function strengthSlider(label) {
  let t = 0, last = 0;
  const apply = v => { setVoiceAmt(voice, v / 100); setVoice(voice); last = Date.now(); };
  return smoothSlider(label, Math.round(voiceAmt(voice) * 100), 100, v => {
    clearTimeout(t);
    const wait = 220 - (Date.now() - last);
    if (wait <= 0) apply(v); else t = setTimeout(() => apply(v), wait);
  }, v => { clearTimeout(t); apply(v); }, v => v + '%');
}
function pickIs(which) { const w = document.querySelector('.mode-arc.pick'); return w && w.dataset.w === which ? w : null; }
function pickOpen(which) {
  arcClose();
  holdPickClose();
  const btn = $(which === 'set' ? 'cdSet' : 'cdShare'), bar = $('cdBar').getBoundingClientRect(), r = btn.getBoundingClientRect();
  if (!r.width) return null;
  const list = which === 'set' ? PICK_SET : PICK_SHARE, name = which === 'set' ? 'Settings' : 'Share';
  const W = innerWidth, H = innerHeight, big = H > 560 && bar.width >= 440, gap = 12;
  /* No room above the bar (a phone on its side): the card goes beside it. */
  const side = bar.top < 300, left = side && bar.left < W - bar.right;
  const wide = Math.min(big ? 480 : 420, side ? (left ? W - bar.right : bar.left) - 2 * gap : bar.width);
  const cx = r.left + r.width / 2;
  const x = side ? (left ? bar.right + gap : bar.left - gap - wide) : Math.max(bar.left, Math.min(bar.right - wide, cx - wide / 2));
  const wrap = document.createElement('div');
  wrap.className = 'mode-arc pick' + (big ? ' big' : '') + (side ? ' side' : '');
  wrap.dataset.w = which;
  wrap.dataset.at = Date.now();
  wrap.keepFor = '#cdShare, #cdSet';
  /* The dimming leaves the bar out, so it stays bright and its keys work. */
  const q = parseFloat(getComputedStyle($('cdBar')).borderTopLeftRadius) || 30, a = ' a' + q + ' ' + q + ' 0 0 1 ';
  const dim = document.createElement('div');
  dim.className = 'pk-dim';
  dim.style.clipPath = "path(evenodd, 'M0 0H" + W + 'V' + H + 'H0Z M' + (bar.left + q) + ' ' + bar.top + 'H' + (bar.right - q) + a + q + ' ' + q + 'V' + (bar.bottom - q) + a + -q + ' ' + q
    + 'H' + (bar.left + q) + a + -q + ' ' + -q + 'V' + (bar.top + q) + a + q + ' ' + -q + "Z')";
  dim.addEventListener('click', () => { if (Date.now() - Number(wrap.dataset.at) > 450) arcClose(); });
  const card = document.createElement('div');
  card.className = 'pk-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', name);
  card.style.cssText = 'left:' + x + 'px;width:' + wide + 'px;bottom:' + (side ? gap : H - bar.top + gap) + 'px;max-height:' + (side ? H - 2 * gap : bar.top - gap - 56) + 'px;--px:' + (cx - x) + 'px';
  wrap.append(dim, card);
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { arcClose(); btn.focus(); } });
  document.body.append(wrap);
  holdPanel = wrap;
  pickTiles(wrap, list, name);
  barAnim(card, [{ transform: 'translateY(14px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240);
  buzz(10);
  return wrap;
}
function pickIcon(t) { return typeof t.ic === 'function' ? t.ic() : t.ic; }
function pickTiles(wrap, list, name) {
  const card = wrap.querySelector('.pk-card');
  card.textContent = '';
  const h = document.createElement('div');
  h.className = 'pk-head';
  h.innerHTML = '<b></b>';
  h.firstChild.textContent = name;
  const grid = document.createElement('div');
  grid.className = 'pk-grid n' + list.length;
  list.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'pk-tile';
    b.style.setProperty('--c', t.c);
    b.innerHTML = '<span></span><b></b>';
    b.firstChild.textContent = pickIcon(t);
    b.lastChild.textContent = t.n;
    const n = t.num ? t.num() : 0;
    if (n) { const s = document.createElement('i'); s.textContent = n > 9 ? '9+' : n; b.append(s); }
    b._go = () => {
      buzz(8);
      if (t.act) { arcClose(); t.act(); } else pickPage(wrap, list, name, t);
    };
    b.onclick = b._go;
    grid.append(b);
  });
  card.append(h, grid);
}
function pickPage(wrap, list, name, t) {
  const card = wrap.querySelector('.pk-card'), again = () => { if (wrap.isConnected) pickPage(wrap, list, name, t); };
  const same = card.dataset.p === t.id, top = same ? card.scrollTop : 0;
  card.dataset.p = t.id;
  card.textContent = '';
  card.style.setProperty('--c', t.c);
  const h = document.createElement('div');
  h.className = 'pk-head';
  h.innerHTML = '<button class="pk-back" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span></span><b></b>';
  h.children[0].onclick = () => { card.dataset.p = ''; pickTiles(wrap, list, name); };
  h.children[1].textContent = pickIcon(t);
  h.children[2].textContent = t.n;
  const body = pickBody(t.id, again);
  card.append(h, body);
  card.scrollTop = top;
  if (!same) barAnim(body, [{ transform: 'translateX(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200);
}
function pickBody(id, again) {
  const box = document.createElement('div');
  const push = window.girgirPush && window.girgirPush.settings ? window.girgirPush : null;
  const close = () => arcClose();
  const chip = (label, cur, fn, parent) => {
    const c = document.createElement('button');
    c.className = 'fz-chip' + (cur ? ' cur' : '');
    c.textContent = label;
    c.onclick = ev => { ev.stopPropagation(); fn(); };
    (parent || box).append(c);
    return c;
  };
  const row = () => { const d = document.createElement('div'); d.className = 'fz-chips'; box.append(d); return d; };
  const sub = text => { const s = document.createElement('div'); s.className = 'fz-sub'; s.textContent = text; box.append(s); };
  const slider = (label, src, max, fmt) => {
    if (!src) return;
    box.append(smoothSlider(label, Number(src.value) || 0, max,
      v => { src.value = String(v); src.dispatchEvent(new Event('input', { bubbles: true })); },
      () => src.dispatchEvent(new Event('change', { bubbles: true })), fmt));
  };
  const go = (label, fn, note) => {
    const b = document.createElement('button');
    b.className = 'fz-go';
    b.textContent = label;
    b.onclick = ev => { ev.stopPropagation(); fn(); };
    box.append(b);
    if (note) { const n = document.createElement('div'); n.className = 'fz-hint'; n.textContent = note; box.append(n); }
  };
  const pick = (accept, cam) => {
    const p = $('mediaPick');
    if (!p) return;
    close();
    p.accept = accept;
    if (cam) p.setAttribute('capture', 'environment'); else p.removeAttribute('capture');
    p.click();
    setTimeout(() => p.removeAttribute('capture'), 1000);
  };
  const soundCard = () => { close(); const b = $('btnSound'); if (b) b.click(); };
  if (id === 'out') {
    const chips = [...document.querySelectorAll('#outChips .chip')];
    if (!chips.length) {
      sub('Plays through');
      chip('Choose in Sound', false, soundCard, row());
      return box;
    }
    const r = row();
    chips.forEach(c => chip((((c.querySelector('.chip-ic') || {}).textContent || '') + ' ' + (c.querySelector('b') || c).textContent).trim(),
      c.getAttribute('aria-checked') === 'true', () => { c.click(); setTimeout(again, 120); }, r));
  } else if (id === 'mic') {
    const r = row();
    chip(micOff ? '\u{1F507} Mic off: turn on' : '\u{1F399}\u{FE0F} Mic on', !micOff, () => { const b = $('btnMicOff'); if (b) b.click(); again(); }, r);
    chip('\u{1F9EA} Test', false, () => { close(); const b = $('btnMicTest'); if (b) b.click(); }, r);
  } else if (id === 'fx') {
    if (fxBlock && voice !== 'off') {
      const n = document.createElement('div');
      n.className = 'fz-note';
      n.textContent = 'Paused (' + fxBlock + '): your voice goes out plain.';
      box.append(n);
      if (fxBlock !== 'new voice engine') chip('Use anyway', false, () => { fxForce = true; fxBlock = ''; fxBad = fxGood = 0; document.body.classList.remove('fx-block'); glog('effects', 'used anyway'); setVoice(voice); again(); }, row());
    }
    const v = row();
    VOICES.forEach(x => chip(x.face + ' ' + x.name.charAt(0).toUpperCase() + x.name.slice(1), x.id === voice, () => { setVoice(x.id); again(); }, v));
    if (voice && voice !== 'off') box.append(strengthSlider('Strength'));
  } else if (id === 'vol') {
    slider('My voice', $('micLvl'), 200, v => v + '%');
    slider('Others', $('vol'), 100, v => v + '%');
    chip('All sound settings', false, soundCard, row());
  } else if (id === 'tones') {
    /* GirGir's ringtones (the chips in Settings, Android app only); with
       the phone's own, Android's screen picks which of the phone's. */
    const rings = [...document.querySelectorAll('#ringChips .chip')];
    const android = () => { close(); push.settings('ring').catch(() => openSheet(true)); };
    if (push && rings.length) {
      sub('Ringtone');
      const r = row();
      rings.forEach(c => chip((((c.querySelector('.chip-ic') || {}).textContent || '') + ' ' + (c.querySelector('b') || c).textContent).trim(),
        c.getAttribute('aria-checked') === 'true', () => { c.click(); again(); }, r));
      if (ringTone === 'phone') chip('\u{1F4F1} Choose in Android', false, android, r);
    } else if (push) chip('\u{1F4DE} Ringtone', false, android, row());
    sub('Ping');
    const p = row();
    [...document.querySelectorAll('#toneChips .chip')].forEach(c => chip((((c.querySelector('.chip-ic') || {}).textContent || '') + ' ' + (c.querySelector('b') || c).textContent).trim(),
      c.getAttribute('aria-checked') === 'true', () => { c.click(); again(); }, p));
    const vib = document.querySelector('#vibeChips input');
    if (vib && !(vib.closest('.pref') || {}).hidden) slider('Vibration', vib, Number(vib.max) || 4, v => ['Off', 'Light', 'Gentle', 'Strong', 'Max'][v] || String(v));
    if (push) chip('\u{1F514} Phone notifications', false, () => { close(); push.settings('app').catch(() => openSheet(true)); }, row());
  } else if (id === 'photo') {
    go('\u{1F5BC}\u{FE0F} Pick photos', () => pick('image/*'));
    go('\u{1F4F8} Take a photo', () => pick('image/*', true), 'Goes to everyone in the call, saved straight to their phone.');
  } else if (id === 'video') {
    go('\u{1F3AC} Pick a video', () => pick('video/*'));
    go('\u{1F3A5} Record a video', () => pick('video/*', true), 'On mobile data you are asked first.');
  } else if (id === 'place') {
    go('\u{1F4CD} Send where I am', () => { close(); const b = $('shareLoc'); if (b) b.click(); }, 'Opens in Maps on their phone. Live location: soon.');
  }
  return box;
}
/* The key opens its card the moment it is pressed, so a tap and a hold are the
   same thing; a finger that slides onto a tile picks it on letting go. */
function pickBind(btn, which) {
  if (!btn) return;
  let id = null, x0 = 0, y0 = 0, moved = false, hot = null;
  const aim = t => {
    if (t === hot) return;
    if (hot) hot.classList.remove('hot');
    hot = t;
    if (t) { t.classList.add('hot'); buzz(6); holdSay(btn, t.querySelector('span').textContent, t.querySelector('b').textContent, '', t.closest('.pk-card')); } else holdSayOff();
  };
  btn.style.touchAction = 'none';
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.addEventListener('contextmenu', e => e.preventDefault());
  btn.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0) return;
    e.preventDefault();
    if (pickIs(which)) { arcClose(); return; }
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; moved = false; hot = null;
    pickOpen(which);
  });
  btn.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 12) moved = true;
    const el = moved && document.elementFromPoint(e.clientX, e.clientY);
    aim(el && el.closest ? el.closest('.pk-tile') : null);
  });
  btn.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    id = null;
    if (hot && hot.isConnected) { const t = hot; aim(null); t._go(); }
  });
  btn.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; aim(null); } });
  /* A keyboard or a screen reader. */
  btn.addEventListener('click', e => {
    if (e.detail !== 0) return;
    if (pickIs(which)) { arcClose(); return; }
    const w = pickOpen(which), t = w && w.querySelector('.pk-tile');
    if (t) t.focus();
  });
}
/* Turned or resized: the card's place is no longer right. */
addEventListener('resize', () => { if (document.querySelector('.mode-arc.pick')) arcClose(); });
(function bindModes() {
  const nav = $('cdNav');
  if (!nav) return;
  let sx = 0, sy = 0, id = null, held = false, t = 0, w = null;
  const open = () => { held = true; w = arcOpen(true); if (w) w._down(sx, sy, true); };
  nav.addEventListener('contextmenu', e => e.preventDefault());
  nav.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0) return;
    e.preventDefault();
    try { nav.setPointerCapture(e.pointerId); } catch (err) {}
    id = e.pointerId; held = false; w = null; sx = e.clientX; sy = e.clientY;
    clearTimeout(t);
    t = setTimeout(open, 190);
  });
  nav.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    if (held) { if (w) w._move(e.clientX, e.clientY); return; }
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (dy < -16 && -dy > Math.abs(dx)) { clearTimeout(t); open(); }
    else if (Math.hypot(dx, dy) > 16) clearTimeout(t);
  });
  nav.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return;
    id = null;
    clearTimeout(t);
    if (held) { if (w) w._up(e.clientX, e.clientY); return; }
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.hypot(dx, dy) < 24) { arcOpen(true); return; }
    if (Math.abs(dx) > Math.abs(dy)) {
      const i = BAR_CENTRE.indexOf(pulseOn() ? 'pulse' : cleanMode), n = BAR_CENTRE.length;
      setCleanMode(BAR_CENTRE[i < 0 ? 0 : (i + (dx < 0 ? 1 : -1) + n) % n], 'swipe');
    } else if (dy > 0) setCleanMode('pulse', 'swipe');
    else arcOpen(true);
  });
  nav.addEventListener('pointercancel', () => { id = null; clearTimeout(t); });
  nav.addEventListener('click', e => { if (e.detail === 0) arcOpen(); });
  /* Music pad extras (owner: off by default, a switch each). */
  [['togPadShake', 'girgir-pad-shake', 'pad-shake'], ['togPadWords', 'girgir-pad-words', 'pad-bigwords'],
   ['togTouchStrength', 'girgir-touch-strength', 'touch-strength', '1'], ['togFeelKeys', 'girgir-feel-keys', 'feel-keys']].forEach(([id, key, cls, def = '0']) => {
    const b = $(id), paint = () => { const v = prefGet(key, def) === '1'; document.body.classList.toggle(cls, v); if (b) b.setAttribute('aria-pressed', String(v)); };
    paint();
    if (b) b.onclick = () => { prefSet(key, prefGet(key, def) === '1' ? '0' : '1'); paint(); };
  });
  if ($('togBarReel')) {
    $('togBarReel').setAttribute('aria-pressed', String(barReel()));
    $('togBarReel').onclick = () => {
      prefSet('girgir-bar-reel', barReel() ? '0' : '1');
      $('togBarReel').setAttribute('aria-pressed', String(barReel()));
      paintMode();
    };
  }
  if ($('togFollow')) {
    $('togFollow').setAttribute('aria-pressed', String(followOn()));
    $('togFollow').onclick = () => {
      const now = !followOn();
      prefSet('girgir-follow', now ? '1' : '0');
      $('togFollow').setAttribute('aria-pressed', String(now));
    };
  }
  document.addEventListener('girgir:channel', ev => { if (ev.detail && ev.detail.up) { cleanMode = 'pulse'; paintMode(); } else arcClose(); });
  paintMode();
})();

/* ----- Each mode's own screen (owner, 2 December; step 4) -----
   Text: the search hides behind a magnifier and opens when pressed; while
   typing, the bar keeps its size and stands above the keyboard.
   Music: a pad of six notes (higher is higher) and the instruments.
   Effects: the voices and the strength of the chosen one. Games: the
   buzzer and the answers as one big square pad (CSS). */
/* One touch system for the instruments and the game pad (owner, 3
   December: multitouch, haptics, touch intensity, long taps and swipes in
   every action pad). padTouch(el, {down, move, long, up}) follows each
   finger on its own (pointer capture, so a slide off the element still
   ends right); each gets p = {id, x, y, x0, y0, dx, dy, moved, speed (px
   per ms), vel, fingers, long}. long fires after TOUCH_LONG_MS without
   moving; up gets the swipe direction ('l' 'r' 'u' 'd') of a quick flick
   (TOUCH_SWIPE_PX in under TOUCH_SWIPE_MS), and true when cancelled. */
const TOUCH_LONG_MS = 380, TOUCH_SWIPE_PX = 36, TOUCH_SWIPE_MS = 320;
var touchArea = 0;
/* How hard a finger pressed, about 0.25 (a whisper) to 1.5 (hard), 1 normal
   (Settings → Touch strength off: always 1):
   the screen's pressure where it is real (not the 0 / 0.5 / 1 that most
   touch screens report), else how flat the finger is against the glass
   (a firmer press is a bigger contact patch), against this phone's own
   running average. */
function touchForce(e) {
  const p = e.pressure;
  if (prefGet('girgir-touch-strength', '1') !== '1') return 1;
  if (e.pointerType !== 'mouse' && p > 0 && p !== 0.5 && p !== 1) return Math.max(0.25, Math.min(1.5, 0.2 + p * 1.4));
  const a = (e.width || 0) * (e.height || 0);
  if (e.pointerType === 'touch' && a > 2) {
    const base = touchArea || a;
    touchArea = base * 0.85 + a * 0.15;
    return Math.max(0.25, Math.min(1.5, 1 + (a / base - 1) * 1.2));
  }
  return 1;
}
/* Settings → Feel TALK and the Morse key (owner: off by default). */
function feelKeys() { return prefGet('girgir-feel-keys', '0') === '1'; }
/* A tap you feel, stronger for a harder hit; follows the Vibration setting. */
function touchBuzz(vel) {
  const v = VIBES[pingVibe];
  if (!v || !v.amp) return;
  buzz(Math.max(3, Math.round((4 + (vel || 1) * 10) * v.amp / 200)));
}
function padTouch(el, h) {
  const live = new Map();
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moved: 0, speed: 0, t0: Date.now(), tm: Date.now(), vel: touchForce(e), fingers: live.size + 1, long: false, type: e.pointerType };
    live.set(e.pointerId, p);
    p.lt = setTimeout(() => { if (live.get(p.id) === p && p.moved < 12) { p.long = true; if (h.long) h.long(p); } }, TOUCH_LONG_MS);
    if (h.down) h.down(p, e);
  });
  el.addEventListener('pointermove', e => {
    const p = live.get(e.pointerId);
    if (!p) return;
    const now = Date.now(), d = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    p.speed = d / Math.max(8, now - p.tm);
    p.tm = now; p.x = e.clientX; p.y = e.clientY;
    p.dx = p.x - p.x0; p.dy = p.y - p.y0;
    p.moved = Math.max(p.moved, Math.hypot(p.dx, p.dy));
    if (h.move) h.move(p, e);
  });
  const end = e => {
    const p = live.get(e.pointerId);
    if (!p) return;
    live.delete(e.pointerId);
    clearTimeout(p.lt);
    const cancelled = e.type !== 'pointerup';
    let sw = null;
    if (!cancelled && Math.hypot(p.dx, p.dy) >= TOUCH_SWIPE_PX && Date.now() - p.t0 <= TOUCH_SWIPE_MS)
      sw = Math.abs(p.dx) > Math.abs(p.dy) ? (p.dx > 0 ? 'r' : 'l') : (p.dy > 0 ? 'd' : 'u');
    if (h.up) h.up(p, sw, cancelled);
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, end));
  return live;
}
var chatQuery = '';
(function bindModeScreens() {
  const find = $('chatFind'), q = $('chatQ'), head = $('chatHead');
  if (find && q) {
    const open = on => {
      q.hidden = !on;
      head.classList.toggle('searching', on);
      find.setAttribute('aria-expanded', String(on));
      if (on) q.focus();
      else { q.value = ''; if (chatQuery) { chatQuery = ''; renderChat(); } }
    };
    find.onclick = () => open(q.hidden);
    q.addEventListener('input', () => { chatQuery = q.value.trim().toLowerCase(); renderChat(); });
    q.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
    q.addEventListener('blur', () => { if (!q.value.trim()) setTimeout(() => { if (document.activeElement !== q) open(false); }, 150); });
  }
  const pad = $('musicPad');
  if (pad) {
    /* Six zones, high to low, and a seventh (the crash) only the drums show. */
    for (const n of [5, 4, 3, 2, 1, 0, 6]) {
      const z = document.createElement('i');
      z.dataset.n = String(n);
      pad.append(z);
    }
    pad.addEventListener('contextmenu', e => e.preventDefault());
    /* Owner: the pad should look and feel like the instrument. Each zone
       is drawn as the instrument (CSS by data-kind), a press moves it as
       the real thing would (a key goes down, a string shakes, a bar or a
       drum head bounces), with a spark where the finger lands; sliding
       onto the next zone plays it (a strum, a glissando). */
    const zoneAt = (x, y) => { const el = document.elementFromPoint(x, y); const z = el && el.closest ? el.closest('#musicPad > i') : null; return z && z.offsetParent ? z : null; };
    const strike = (z, e) => {
      const pid = 'm' + e.pointerId;
      z.classList.add('down');
      z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit');
      const zn = Number(z.dataset.n);
      padStrike(pid, pingKind === 'drums' ? DRUM_ZONES[zn][0] : zn, undefined, undefined, e.vel, padArtOf(z, pingKind, e.clientX, e.clientY));
      if (padHolds.get(pid)) padHolds.get(pid).mz = z;
      if (pingKind === 'trumpet') tpPaint(z);
      if (pingKind === 'clap' && z.dataset.n === '0') { pad.classList.remove('quake'); void pad.offsetWidth; pad.classList.add('quake'); }
      const r = pad.getBoundingClientRect();
      const s = document.createElement('span');
      s.className = pingKind === 'marimba' ? 'mp-mallet' : 'mp-spark k-' + pingKind;
      s.style.left = (e.clientX - r.left) + 'px';
      s.style.top = (e.clientY - r.top) + 'px';
      pad.append(s);
      setTimeout(() => s.remove(), 600);
    };
    /* Every finger on its own (chords, two-hand drums), as hard as it
       pressed (padTouch), sliding onto the next zone plays it; on a held
       guitar string a slide along it bends the note up, on a trumpet valve
       up or down bends it (the real moves). */
    padTouch(pad, {
      down(p) {
        const over = document.elementFromPoint(p.x, p.y);
        if (over && over.closest('.tp-mute')) { tpMuteSet(!tpMute); return; }
        const z = zoneAt(p.x, p.y);
        if (!z) return;
        if (pingKind === 'ping') { setPingKind(lastInst); musicInsts(); }
        p.z = z; p.bx = p.x; p.by = p.y;
        strike(z, { pointerId: p.id, clientX: p.x, clientY: p.y, vel: p.vel });
      },
      move(p) {
        if (!p.z) return;
        const nz = zoneAt(p.x, p.y);
        if (nz && nz !== p.z) {
          p.z.classList.remove('down');
          padRelease('m' + p.id);
          p.z = nz; p.bx = p.x; p.by = p.y;
          strike(nz, { pointerId: p.id, clientX: p.x, clientY: p.y, vel: Math.min(1.25, 0.7 + p.speed * 0.35) });
          return;
        }
        if (pingKind === 'guitar') padBend('m' + p.id, Math.min(2, Math.abs(p.x - p.bx) / 45));
        else if (pingKind === 'trumpet') padBend('m' + p.id, Math.max(-2, Math.min(1, (p.by - p.y) / 45)));
      },
      long(p) { if (p.z) touchBuzz(0.3); },
      up(p) {
        if (!p.z) return;
        p.z.classList.remove('down');
        padRelease('m' + p.id);
        tpPaint();
      }
    });
  }
  /* A small phone, or a loop above it, leaves little height: one row then. */
  if (pad && window.ResizeObserver) new ResizeObserver(() => { const h = pad.clientHeight; if (h) pad.classList.toggle('short', h < 130); }).observe(pad);
  setTimeout(musicInsts, 0); /* PING_KINDS is defined further down */
})();
/* Piano tuning (owner, 3 December: tuning options so each instrument plays
   like the real one; piano first). Key (12), octave (-1..+1) and scale for
   the six keys, kept on this phone; the exact pitch goes with each note
   (`s`), so the others hear the same notes. The sustain pedal under the
   keys: hold it, or tap to lock it; while it is down a key let go keeps
   ringing (the others too: its noteoff waits for the pedal). */
const PIANO_SCALES = {
  penta: { name: 'Easy', steps: [0, 2, 4, 7, 9, 12] },
  major: { name: 'Major', steps: [0, 2, 4, 5, 7, 9] },
  minor: { name: 'Minor', steps: [0, 3, 5, 7, 10, 12] },
  blues: { name: 'Blues', steps: [0, 3, 5, 6, 7, 10] }
};
const NOTE_NAMES = ['C', 'C\u266f', 'D', 'E\u266d', 'E', 'F', 'F\u266f', 'G', 'A\u266d', 'A', 'B\u266d', 'B'];
var pianoTune = null, pianoPedal = false, pedalLocked = false;
const pedalNotes = [];
function pianoTuneGet() {
  if (pianoTune) return pianoTune;
  let v = {};
  try { v = JSON.parse(prefGet('girgir-piano-tune', '{}')) || {}; } catch (e) {}
  pianoTune = {
    key: Math.max(0, Math.min(11, v.key | 0)),
    oct: Math.max(-1, Math.min(1, v.oct | 0)),
    scale: PIANO_SCALES[v.scale] ? v.scale : 'penta'
  };
  return pianoTune;
}
function pianoSemi(n) {
  const p = pianoTuneGet();
  return p.key + p.oct * 12 + PIANO_SCALES[p.scale].steps[Math.max(0, Math.min(5, n | 0))];
}
function pianoPaint() {
  const p = pianoTuneGet();
  const say = $('pianoTuneSay');
  if (say) say.textContent = NOTE_NAMES[p.key] + ' ' + PIANO_SCALES[p.scale].name + (p.oct ? (p.oct > 0 ? ' +1' : ' \u22121') : '');
  document.querySelectorAll('#musicPad > i').forEach(z => {
    const s = instSemi(padKind(), Number(z.dataset.n));
    z.dataset.note = s === null ? '\u00d7' : s === undefined ? '' : NOTE_NAMES[((s + (pingKind === 'guitar' ? 4 : 0)) % 12 + 12) % 12];
    z.classList.toggle('dead', s === null);
  });
  if (typeof guitarPaint === 'function') guitarPaint();
  const pd = $('pianoPedal'), ps = $('pianoPedalSay');
  if (pd) { pd.setAttribute('aria-pressed', String(pianoPedal)); pd.classList.toggle('locked', pedalLocked); }
  if (ps) ps.textContent = pedalLocked ? 'locked \u00b7 tap to lift' : 'hold \u00b7 tap to lock';
}
function noteEnd(h) {
  if (h.handle) h.handle.release();
  if (h.id && anyLinkOpen()) sendAll({ t: 'noteoff', id: h.id });
}
function pedalSet(on) {
  pianoPedal = !!on;
  if (!pianoPedal) { pedalLocked = false; pedalNotes.splice(0).forEach(noteEnd); }
  pianoPaint();
}
/* The settings of an instrument (owner, 28 December: "clunky music menus").
   They take the place of the tune's card and the instruments, never of the
   instrument itself: every pick is seen and heard at once, and the strings,
   keys and chords still play with them open. `rows()` gives rows of parts,
   each { k: label, set: [[action, word, on]...] } (one of a set), { k, tog }
   (on or off) or { k, dn, v, up } (a step down or up; '' = no further). */
function tuneCard(btn, cls, label, rows, hit) {
  const mine = holdPanel && holdPanel.classList.contains('mp-tune');
  holdPickClose();
  const pad = $('musicPad');
  if (mine || !pad) return;
  const w = document.createElement('div');
  w.className = 'mp-tune ' + cls;
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', label);
  let shape = '';
  const key = (a, word, more) => '<button type="button" data-a="' + a + '"' + (more || '') + '>' + word + '</button>';
  const paint = () => {
    const R = rows(), sh = JSON.stringify(R.map(r => r.map(p => p.set ? p.set.map(x => x[0]) : p.tog ? p.tog[0] : p.k)));
    if (sh !== shape) {
      shape = sh;
      w.innerHTML = R.map(r => '<div class="mt-row">' + r.map(p =>
        p.tog ? key(p.tog[0], p.tog[1], ' class="mt-tog"')
          : '<div class="mt-part"><i>' + p.k + '</i><div class="mt-seg' + (p.set ? '' : ' step') + '" role="group" aria-label="' + p.k + '">' +
            (p.set ? p.set.map(x => key(x[0], x[1])).join('') : key('dn', '\u25c0', ' aria-label="Down"') + '<b aria-live="polite"></b>' + key('up', '\u25b6', ' aria-label="Up"')) + '</div></div>').join('') + '</div>').join('');
    }
    const on = (b, y) => { b.classList.toggle('on', !!y); b.setAttribute('aria-pressed', String(!!y)); };
    R.forEach((r, i) => r.forEach((p, j) => {
      const el = w.children[i].children[j];
      if (p.tog) on(el, p.tog[2]);
      else if (p.set) p.set.forEach((x, n) => on(el.lastChild.children[n], x[2]));
      else {
        const [d, v, u] = el.lastChild.children;
        v.textContent = p.v; d.dataset.a = p.dn; u.dataset.a = p.up; d.disabled = !p.dn; u.disabled = !p.up;
      }
    }));
  };
  w.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b || !b.dataset.a) return;
    buzz(6);
    hit(b.dataset.a);
    paint();
  });
  paint();
  pad.before(w);
  btn.setAttribute('aria-expanded', 'true');
  w.closed = () => btn.setAttribute('aria-expanded', 'false');
  w.keepFor = '#musicPad, #guitarRow, #pianoRow';
  holdPanel = w;
}
const scaleSet = cur => Object.keys(PIANO_SCALES).map(id => ['s:' + id, PIANO_SCALES[id].name, id === cur]);
function pianoTuneOpen() {
  tuneCard($('pianoTuneBtn'), 'pn', 'Piano tuning', () => {
    const p = pianoTuneGet();
    return [
      [{ k: 'KEY', dn: 'k-', v: NOTE_NAMES[p.key], up: 'k+' }],
      [{ k: 'OCTAVE', set: [['o:-1', 'Low', p.oct < 0], ['o:0', 'Middle', !p.oct], ['o:1', 'High', p.oct > 0]] }],
      [{ k: 'SCALE', set: scaleSet(p.scale) }]
    ];
  }, a => {
    const p = pianoTuneGet();
    if (a === 'k-') p.key = (p.key + 11) % 12;
    else if (a === 'k+') p.key = (p.key + 1) % 12;
    else if (a.startsWith('o:')) p.oct = Number(a.slice(2));
    else if (a.startsWith('s:')) p.scale = a.slice(2);
    prefSet('girgir-piano-tune', JSON.stringify(p));
    pianoPaint();
    playInstrument('piano', 0, undefined, true, pianoSemi(0));
  });
}
(function bindPiano() {
  const tb = $('pianoTuneBtn'), pd = $('pianoPedal');
  if (tb) tb.onclick = pianoTuneOpen;
  if (pd) {
    let t0 = 0, wasLocked = false;
    pd.addEventListener('contextmenu', e => e.preventDefault());
    pd.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { pd.setPointerCapture(e.pointerId); } catch (err) {}
      t0 = Date.now(); wasLocked = pedalLocked;
      if (!pianoPedal) pedalSet(true);
      if (typeof buzz === 'function') buzz(6);
    });
    const up = () => {
      if (!t0) return;
      const quick = Date.now() - t0 < 260;
      t0 = 0;
      if (quick && !wasLocked) { pedalLocked = true; pianoPaint(); }
      else pedalSet(false);
    };
    pd.addEventListener('pointerup', up);
    pd.addEventListener('pointercancel', up);
  }
})();
/* Guitar tuning (owner, 3 December, after the piano). CHORDS (default):
   the six strings are a real chord shape (frets on the strings, low E at
   the bottom); tap a chord to strum it, slide across the strings to strum
   by hand; a × string is not played, as on a real guitar. The shape sits
   on the chosen TUNING (Standard, Drop D, Open G, Open D, DADGAD), so an
   open tuning changes how the chords ring, as it does for a player. NOTES:
   key and scale like the piano. CAPO raises everything 0-7 frets; PALM
   MUTE makes short, damped notes (sent as `pm`). Pitches are semitones
   from the guitar's base, E3 (MIDI 52). */
const GT_TUNINGS = {
  std: { name: 'Standard', open: [40, 45, 50, 55, 59, 64] },
  dropd: { name: 'Drop D', open: [38, 45, 50, 55, 59, 64] },
  openg: { name: 'Open G', open: [38, 43, 50, 55, 59, 62] },
  opend: { name: 'Open D', open: [38, 45, 50, 54, 57, 62] },
  dadgad: { name: 'DADGAD', open: [38, 45, 50, 55, 57, 62] }
};
const GT_CHORDS = {
  G: [3, 2, 0, 0, 0, 3], C: [null, 3, 2, 0, 1, 0], D: [null, null, 0, 2, 3, 2], Em: [0, 2, 2, 0, 0, 0],
  Am: [null, 0, 2, 2, 1, 0], F: [1, 3, 3, 2, 1, 1], E: [0, 2, 2, 1, 0, 0], A: [null, 0, 2, 2, 2, 0],
  Dm: [null, null, 0, 2, 3, 1], Open: [0, 0, 0, 0, 0, 0]
};
var guitarTune = null;
function guitarTuneGet() {
  if (guitarTune) return guitarTune;
  let v = {};
  try { v = JSON.parse(prefGet('girgir-guitar-tune', '{}')) || {}; } catch (e) {}
  guitarTune = {
    mode: v.mode === 'notes' ? 'notes' : 'chords',
    chord: GT_CHORDS[v.chord] ? v.chord : 'G',
    tuning: GT_TUNINGS[v.tuning] ? v.tuning : 'std',
    capo: Math.max(0, Math.min(7, v.capo | 0)),
    key: Math.max(0, Math.min(11, v.key | 0)),
    scale: PIANO_SCALES[v.scale] ? v.scale : 'penta',
    mute: !!v.mute,
    tone: GT_TONES[v.tone] ? v.tone : 'wood'
  };
  return guitarTune;
}
function guitarSave() { prefSet('girgir-guitar-tune', JSON.stringify(guitarTuneGet())); }
/* Semitones from E3 for string n (0 = low E), or null for a string the
   chord does not play. */
function guitarSemi(n) {
  const g = guitarTuneGet();
  n = Math.max(0, Math.min(5, n | 0));
  if (g.mode === 'notes') return g.key - 4 + g.capo + PIANO_SCALES[g.scale].steps[n];
  const fr = GT_CHORDS[g.chord][n];
  return fr === null ? null : GT_TUNINGS[g.tuning].open[n] + fr + g.capo - 52;
}
/* The exact pitch an instrument's pad plays: undefined = the old notes. */
function instSemi(kind, n) {
  if (kind === 'piano') return pianoSemi(n);
  if (kind === 'guitar') return guitarSemi(n);
  return undefined;
}
/* Down (low to high) or up. A down-stroke leans on the low strings, an
   up-stroke catches only the high four; strings the chord leaves out are
   stopped, as the hand stops them. */
function guitarStrum(up, vel) {
  const g = guitarTuneGet(), linked = anyLinkOpen(), gap = (vel || 1) < 0.9 ? 12 : 16;
  const order = up ? [5, 4, 3, 2] : [0, 1, 2, 3, 4, 5];
  let i = 0;
  order.forEach(n => {
    const s = guitarSemi(n);
    if (s === null) { if (actx) gtChoke('me|' + n, actx.currentTime); return; }
    const first = i === 0, k = i++, v = Math.round((vel || 1) * (up ? 0.8 : 1.05 - k * 0.05) * 100) / 100;
    setTimeout(() => {
      playInstrument('guitar', n, first ? 'You' : undefined, true, s, { mute: g.mute, vel: v, tone: g.tone });
      if (linked) sendAll(Object.assign({ t: 'note', k: 'guitar', n, s, v }, g.mute ? { pm: 1 } : {}, g.tone !== 'wood' ? { g: g.tone } : {}));
      const z = document.querySelector('#musicPad > i[data-n="' + n + '"]');
      if (z) { z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit'); }
    }, k * gap);
  });
  noteGlow('', 'guitar', true);
}
/* Hold a chord and it keeps strumming, in time with the loop: down, down up,
   up down up, the strum under most songs. Sliding off or letting go stops. */
const GT_PATTERN = [[0, 0, 1.05], [2, 0, 0.85], [3, 1, 0.8], [5, 1, 0.8], [6, 0, 0.95], [7, 1, 0.8]];
var gtJam = null;
function guitarJam(on) {
  if (gtJam) { clearTimeout(gtJam.t); gtJam = null; }
  if (!on) return;
  const ctx = audio();
  if (!ctx) return;
  const me = gtJam = { t: 0 }, H = () => loopB() / 2, t0 = loopS.run || loopRec || metroOn ? loopT0 : ctx.currentTime + H() * 2;
  let k = Math.ceil((ctx.currentTime - t0) / H() + 0.2);
  const step = () => {
    if (gtJam !== me || !channelUp) return;
    const p = GT_PATTERN.find(x => x[0] === ((k % 8) + 8) % 8);
    if (p) { guitarStrum(!!p[1], p[2]); buzz(6); }
    k++;
    arm();
  };
  const arm = () => { me.t = setTimeout(step, Math.max(0, (t0 + k * H() - ctx.currentTime) * 1000)); };
  arm();
}
function guitarPaint() {
  const g = guitarTuneGet(), say = $('guitarTuneSay'), box = $('guitarChords'), row = $('guitarRow'), pad = $('musicPad');
  if (say) { say.textContent = GT_TONES[g.tone].name; say.parentNode.firstChild.textContent = GT_TONES[g.tone].face + ' '; }
  if (row) row.classList.toggle('notes', g.mode === 'notes');
  if (pad) {
    pad.dataset.gt = g.tone;
    /* The chord's fingers on the neck. */
    pad.querySelectorAll(':scope > i').forEach(z => {
      const fr = pingKind === 'guitar' && g.mode === 'chords' ? GT_CHORDS[g.chord][Number(z.dataset.n)] : 0;
      z.style.setProperty('--fr', String(fr || 0));
      z.classList.toggle('fing', !!fr);
    });
  }
  if (!box) return;
  if (box.dataset.drawn !== '1') {
    box.dataset.drawn = '1';
    Object.keys(GT_CHORDS).forEach(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'gt-chord'; b.dataset.c = c; b.textContent = c;
      b.setAttribute('role', 'radio');
      const pick = () => { if (g.chord !== c) { g.chord = c; guitarSave(); pianoPaint(); } };
      b.setAttribute('aria-label', c + ' chord: tap to strum, hold to keep strumming');
      b.onclick = e => { if (e.detail === 0) { pick(); guitarStrum(false); } };
      b.addEventListener('contextmenu', e => e.preventDefault());
      /* Strums as the finger lands; the row still slides sideways. */
      b.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        const v = touchForce(e);
        pick(); touchBuzz(v); guitarStrum(false, v);
        clearTimeout(b.jt);
        b.jt = setTimeout(() => { b.classList.add('jam'); guitarJam(true); }, 420);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { clearTimeout(b.jt); if (b.classList.contains('jam')) { b.classList.remove('jam'); guitarJam(false); } }));
      box.append(b);
    });
  }
  box.querySelectorAll('.gt-chord').forEach(b => { const on = b.dataset.c === g.chord; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
}
function guitarTuneOpen() {
  tuneCard($('guitarTuneBtn'), 'gt', 'Guitar settings', () => {
    const g = guitarTuneGet(), chords = g.mode === 'chords';
    const top = [
      [{ k: 'SOUND', set: Object.keys(GT_TONES).map(id => ['g:' + id, GT_TONES[id].face + ' ' + GT_TONES[id].name, id === g.tone]) }],
      [{ k: 'PLAY', set: [['m:chords', 'Chords', chords], ['m:notes', 'Notes', !chords]] }, { tog: ['pm', '\u270b Mute', g.mute] }]
    ];
    return top.concat(chords ? [
      [{ k: 'TUNING', set: Object.keys(GT_TUNINGS).map(id => ['t:' + id, GT_TUNINGS[id].name, id === g.tuning]) }],
      [{ k: 'CAPO', set: [0, 1, 2, 3, 4, 5, 6, 7].map(n => ['c:' + n, n || 'Off', n === g.capo]) }]
    ] : [
      [{ k: 'SCALE', set: scaleSet(g.scale) }],
      [{ k: 'KEY', dn: 'k-', v: NOTE_NAMES[g.key], up: 'k+' }, { k: 'CAPO', dn: g.capo > 0 ? 'c:' + (g.capo - 1) : '', v: g.capo || 'Off', up: g.capo < 7 ? 'c:' + (g.capo + 1) : '' }]
    ]);
  }, a => {
    const g = guitarTuneGet(), v = a.slice(2);
    if (a.startsWith('g:')) g.tone = v;
    else if (a.startsWith('m:')) g.mode = v;
    else if (a.startsWith('t:')) g.tuning = v;
    else if (a.startsWith('s:')) g.scale = v;
    else if (a.startsWith('c:')) g.capo = Number(v);
    else if (a === 'k-') g.key = (g.key + 11) % 12;
    else if (a === 'k+') g.key = (g.key + 1) % 12;
    else if (a === 'pm') g.mute = !g.mute;
    guitarSave(); pianoPaint();
    if (g.mode === 'chords') guitarStrum(false);
    else playInstrument('guitar', 0, undefined, true, guitarSemi(0), { mute: g.mute, tone: g.tone });
  });
}
if ($('guitarTuneBtn')) $('guitarTuneBtn').onclick = guitarTuneOpen;
/* ----- Pads drawn as the real thing (owner, 27 December) -----
   Drums: a seven-piece kit (hold the hi-hat and it opens; the edge of the
   snare is a rim click). Trumpet: its three valves move with real
   fingerings, six pearl keys under it, and a mute. Marimba: wooden bars over
   tubes that light up, a mallet where you tap. Claps: two hands that meet,
   and a crowd that joins in while you keep going. The finer sound of a hit
   travels as the note's `s`, which older phones ignore: they hear the
   nearest plain drum or clap. */
/* A drum by its zone on the pad: [the plain note, the finer sound]. */
const DRUM_ZONES = { 6: [4, 10], 5: [5, 5], 4: [5, 11], 3: [3, 3], 2: [2, 8], 1: [1, 1], 0: [0, 9] };
const TP_FINGERS = [[1, 3], [3], [2], [1], [1, 2], []];
var tpMute = false, padArtKind = '';
function padKind() { return pingKind === 'ping' ? 'piano' : pingKind; }
function drumSvg(n) {
  const cym = (y, c) => '<g class="' + c + '"><ellipse cx="50" cy="' + y + '" rx="48" ry="15" fill="url(#pdGold)" stroke="#7a5a17"/><path d="M50 ' + y + 'L14 ' + (y - 9) + 'L32 ' + (y - 13) + 'ZM50 ' + y + 'L86 ' + (y + 9) + 'L68 ' + (y + 13) + 'Z" fill="#fff6cf" opacity=".5"/>' +
    [40, 32, 24].map(r => '<ellipse cx="50" cy="' + y + '" rx="' + r + '" ry="' + r * 0.31 + '" fill="none" stroke="#6b4c10" stroke-opacity=".4"/>').join('') + '<ellipse cx="50" cy="' + (y - 3) + '" rx="11" ry="5" fill="url(#pdBell)"/><circle cx="50" cy="' + (y - 7) + '" r="2.4" fill="#dfe4e8"/></g>';
  if (n === 6 || n === 4) return '<svg viewBox="0 0 100 60">' + cym(22, 'cy') + '</svg>';
  if (n === 5) return '<svg viewBox="0 0 100 60">' + cym(31, 'lo') + cym(23, 'cy') + '</svg>';
  if (n === 1) return '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="url(#pdShell)"/><circle cx="50" cy="50" r="42.5" fill="#d8dde2"/><g class="skin"><circle cx="50" cy="50" r="40" fill="url(#pdKick)"/><circle cx="50" cy="50" r="31" fill="none" stroke="#3ddfc6" stroke-width="1.6"/><text x="50" y="55" text-anchor="middle" font-size="15" font-weight="800" font-family="system-ui, sans-serif" fill="#f4f7f8">GirGir</text></g>' +
    [22, 67, 113, 158, 202, 247, 293, 338].map(a => '<rect x="47.5" y="1" width="5" height="10" rx="2" fill="#eef1f3" stroke="#6b737a" stroke-width=".6" transform="rotate(' + a + ' 50 50)"/>').join('') + '</svg>';
  return '<svg viewBox="0 0 100 84"><path d="M4 26V58A46 22 0 0 0 96 58V26Z" fill="url(#' + (n === 3 ? 'pdSteel' : 'pdShell') + ')"/><path d="M4 57A46 22 0 0 0 96 57" fill="none" stroke="#e6eaed" stroke-width="4"/>' +
    [[18, 44], [50, 50], [82, 44]].map(p => '<rect x="' + (p[0] - 2.5) + '" y="' + p[1] + '" width="5" height="17" rx="2" fill="#f4f6f7" stroke="#59616a" stroke-width=".7"/>').join('') +
    '<ellipse cx="50" cy="26" rx="47.5" ry="23" fill="url(#pdSteel)" stroke="#59616a" stroke-width=".8"/><g class="skin"><ellipse cx="50" cy="25" rx="42" ry="19" fill="url(#pdHead)"/><ellipse cx="50" cy="25" rx="17" ry="7.5" fill="#cfcac0" opacity=".35"/></g></svg>';
}
/* What the kit stands on (owner, 28 December: "proper stands instead of
   hovering"), in the kit's own unit, the middle of the pad at 0 0: booms for the
   two cymbals, the hi-hat's stand and pedal, a snare stand, the tom on the kick,
   legs, spurs and a rug. One drawing for the full kit, one for the single row
   of a short pad; the places are the ones in 19-drawn-pads.css. */
function drumStands() {
  const rod = (d, w) => '<path d="' + d + '" stroke="#2b3138" stroke-width="' + (w + 0.4) + '"/><path d="' + d + '" stroke="#aab3bb" stroke-width="' + w + '"/><path d="' + d + '" stroke="#f3f6f8" stroke-width="' + w * 0.32 + '" transform="translate(-' + w * 0.2 + ' 0)"/>';
  const foot = (x, y, k) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + 1.1 * k + '" ry="' + 0.6 * k + '" fill="#0a0c0f" stroke="#4a525a" stroke-width=".15"/>';
  const knob = (x, y, k) => '<rect x="' + (x - 0.9 * k) + '" y="' + (y - 0.75 * k) + '" width="' + 1.8 * k + '" height="' + 1.5 * k + '" rx=".4" fill="#d9dfe4" stroke="#2b3138" stroke-width=".25"/>';
  const tripod = (x, y, s, F, k) => rod('M' + x + ' ' + y + 'L' + (x - s) + ' ' + F + 'M' + x + ' ' + y + 'L' + (x + s) + ' ' + F + 'M' + (x - s * 0.55) + ' ' + (y + (F - y) * 0.55) + 'L' + x + ' ' + (F - 0.6) + 'L' + (x + s * 0.55) + ' ' + (y + (F - y) * 0.55), 0.6 * k) + knob(x, y, k) + foot(x - s, F, k) + foot(x + s, F, k);
  const legs = (xs, F, k) => xs.map(p => rod('M' + p[0] + ' ' + p[1] + 'V' + (F - 0.8 * k) + 'l' + p[2] + ' ' + 0.8 * k, 0.7 * k) + foot(p[0] + p[2], F, k)).join('');
  const rug = (y, rx, ry) => '<ellipse cx="0" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#5a2230"/><ellipse cx="0" cy="' + y + '" rx="' + rx * 0.965 + '" ry="' + ry * 0.86 + '" fill="none" stroke="#d1a03a" stroke-width=".35" stroke-dasharray="1.6 .9"/><ellipse cx="0" cy="' + y + '" rx="' + rx * 0.9 + '" ry="' + ry * 0.68 + '" fill="#6d2c3b"/>';
  const wrap = (cls, box, inner) => '<svg class="' + cls + '" viewBox="' + box + '"><g fill="none" stroke-linecap="round" stroke-linejoin="round">' + inner + '</g></svg>';
  const F = 25, f = 7;
  return wrap('dr-full', '-50 -27 100 54',
    rug(24.2, 49, 3.4) +
    /* The crash on its boom, behind the kick; the ride on its own stand. */
    rod('M-11 -7V14', 1.1) + rod('M-8.6 -5.4L-23 -16.4', 0.8) + knob(-11, -7.2, 1) +
    rod('M44 -6V19', 1.1) + rod('M47.4 -4.2L29 -15.6', 0.8) + knob(44, -6.2, 1) + tripod(44, 17, 5, F, 1) +
    /* Hi-hat: the rod through both plates, the pedal at its foot. */
    rod('M-39 -2.2V21', 0.9) + tripod(-39, 16, 6.4, F, 1) + '<path d="M-40.6 20.6h3.2l1.3 5.2h-5.8z" fill="#c4ccd3" stroke="#2b3138" stroke-width=".3"/><path d="M-40.6 22.2h3.2M-41 23.7h4" stroke="#59616a" stroke-width=".3"/>' +
    /* Snare: three arms that hold it, and its own three feet. */
    rod('M-23 21V16M-23 20.4L-32 14.6V12.4M-23 20.4L-14 14.6V12.4', 0.9) + tripod(-23, 20.4, 7, F, 1) +
    /* Floor tom's legs, the kick's spurs, the tom's holder on the kick. */
    legs([[14.4, 7, -0.7], [27, 17, 0], [39.6, 7, 0.7]], F, 1.15) +
    rod('M-9 17L-15 ' + F + 'M11 17L17 ' + F, 0.9) + foot(-15, F, 1) + foot(17, F, 1) +
    rod('M1 -8V-1', 1.7) + '<rect x="-2.4" y="-5" width="6.8" height="1.7" rx=".5" fill="#d9dfe4" stroke="#2b3138" stroke-width=".25"/>') +
  wrap('dr-row', '-50 -8 100 16',
    rug(6.7, 49.6, 1.25) +
    rod('M-42 -4.2V6', 0.5) + tripod(-42, 3.6, 3.4, f, 0.6) + rod('M-28.5 -4.6V6', 0.5) + tripod(-28.5, 3.6, 3.4, f, 0.6) + rod('M42 -4.6V6', 0.5) + tripod(42, 3.6, 3.4, f, 0.6) +
    rod('M-14 5.2V3M-14 5L-18.6 2.4M-14 5L-9.4 2.4', 0.5) + tripod(-14, 5, 4, f, 0.6) +
    legs([[8, 0, -0.3], [14, 3, 0], [20, 0, 0.3]], f, 0.65) + legs([[21.6, 0, -0.3], [28, 3, 0], [34.4, 0, 0.3]], f, 0.65) +
    rod('M-3.6 3L-6 ' + f + 'M3.6 3L6 ' + f, 0.5) + foot(-6, f, 0.6) + foot(6, f, 0.6));
}
const PAD_DEFS = '<svg width="0" height="0" class="pd-defs"><defs>' +
  '<linearGradient id="pdGold" x1="0" x2="1" y1="0" y2=".4"><stop stop-color="#a8791f"/><stop offset=".35" stop-color="#f7dd86"/><stop offset=".6" stop-color="#d1a03a"/><stop offset="1" stop-color="#8a6118"/></linearGradient>' +
  '<radialGradient id="pdBell" cx=".4" cy=".3"><stop stop-color="#fff5cd"/><stop offset="1" stop-color="#a87c25"/></radialGradient>' +
  '<linearGradient id="pdShell"><stop stop-color="#43217a"/><stop offset=".3" stop-color="#b68cff"/><stop offset=".55" stop-color="#7a4bd0"/><stop offset="1" stop-color="#2c1456"/></linearGradient>' +
  '<linearGradient id="pdSteel"><stop stop-color="#777f87"/><stop offset=".3" stop-color="#f6f8f9"/><stop offset=".6" stop-color="#b4bbc2"/><stop offset="1" stop-color="#656d75"/></linearGradient>' +
  '<radialGradient id="pdHead" cx=".42" cy=".3"><stop stop-color="#ffffff"/><stop offset=".7" stop-color="#efece4"/><stop offset="1" stop-color="#cbc6ba"/></radialGradient>' +
  '<radialGradient id="pdKick" cx=".4" cy=".3"><stop stop-color="#343b45"/><stop offset="1" stop-color="#0c0f13"/></radialGradient>' +
  '<linearGradient id="pdBrass" x2="0" y2="1"><stop stop-color="#fff2bd"/><stop offset=".35" stop-color="#eebf4c"/><stop offset="1" stop-color="#8d5f14"/></linearGradient>' +
  '<linearGradient id="pdTube"><stop stop-color="#8d5f14"/><stop offset=".35" stop-color="#fff0b8"/><stop offset=".6" stop-color="#e3ae3c"/><stop offset="1" stop-color="#7a4f0e"/></linearGradient></defs></svg>';
function trumpetSvg() {
  const tube = d => '<path d="' + d + '" fill="none" stroke="#80540f" stroke-width="10"/><path d="' + d + '" fill="none" stroke="#e5b041" stroke-width="8"/><path d="' + d + '" fill="none" stroke="#fff0b5" stroke-width="2.2" transform="translate(0 -1.8)"/>';
  return '<svg class="tp-art" viewBox="0 0 360 112">' + tube('M24 62H262A12 12 0 0 1 262 88H206') + '<path d="M3 51L12 57H32V67H12L3 73Z" fill="url(#pdSteel)" stroke="#59616a"/>' +
    tube('M146 88H92A20 20 0 0 1 92 46H214') + '<path d="M204 41C262 41 292 34 318 8V88C292 60 262 51 204 51Z" fill="url(#pdBrass)" stroke="#80540f"/>' +
    '<g class="tp-puff">' + [0, 1, 2].map(i => '<path d="M' + (332 + i * 9) + ' ' + (32 - i * 7) + 'Q' + (342 + i * 10) + ' 48 ' + (332 + i * 9) + ' ' + (64 + i * 7) + '" fill="none" stroke="#3ddfc6" stroke-width="3.4" stroke-linecap="round"/>').join('') + '</g>' +
    '<ellipse class="tp-bell" cx="319" cy="48" rx="8" ry="41" fill="#5b3b09" stroke="#fbe19a" stroke-width="3"/><g class="tp-cup"><path d="M306 30L330 20V76L306 66Z" fill="#d8334a"/><ellipse cx="330" cy="48" rx="6" ry="28" fill="#ff6b7c"/></g>' +
    [0, 1, 2].map(i => { const x = 146 + i * 23; return '<g class="tp-v" data-v="' + (i + 1) + '"><rect x="' + (x + 7) + '" y="16" width="5" height="28" fill="#dfe4e8"/><ellipse cx="' + (x + 9.5) + '" cy="15" rx="10" ry="5.5" fill="#f7f3e8" stroke="#b9862a" stroke-width="2"/></g><rect x="' + x + '" y="37" width="19" height="62" rx="4" fill="url(#pdTube)" stroke="#80540f"/><path d="M' + x + ' 46h19M' + x + ' 90h19" stroke="#80540f" stroke-width="2"/><rect x="' + (x + 4) + '" y="99" width="11" height="6" rx="2" fill="#c08c2a"/>'; }).join('') + '</svg>';
}
/* What each zone holds, drawn when an instrument is chosen. */
function padArt(kind) {
  const pad = $('musicPad');
  if (!pad || padArtKind === kind) return;
  padArtKind = kind;
  pad.querySelectorAll('.pd-x').forEach(e => e.remove());
  const zones = [...pad.querySelectorAll(':scope > i')];
  zones.forEach(z => { z.innerHTML = ''; z.classList.remove('down', 'hit', 'open'); });
  const each = f => zones.forEach(z => { z.innerHTML = f(Number(z.dataset.n)); });
  const extra = html => { const d = document.createElement('div'); d.className = 'pd-x'; d.innerHTML = html; pad.append(d); return d; };
  if (kind === 'drums') { extra(PAD_DEFS); extra(drumStands()).classList.add('dr-hw'); each(drumSvg); }
  else if (kind === 'marimba') each(() => '<b class="mb-tube"></b><b class="mb-bar"></b>');
  else if (kind === 'trumpet') {
    extra(PAD_DEFS + trumpetSvg());
    each(n => '<b class="tk">' + [1, 2, 3].map(v => '<u' + ((TP_FINGERS[n] || []).includes(v) ? ' class="on"' : '') + '></u>').join('') + '</b>');
    const m = document.createElement('button');
    m.type = 'button';
    m.className = 'pd-x tp-mute';
    m.textContent = 'Mute';
    m.setAttribute('aria-pressed', String(tpMute));
    m.addEventListener('click', e => { if (e.detail === 0) tpMuteSet(!tpMute); });
    pad.append(m);
  } else if (kind === 'clap') {
    const H = '\u270B';
    const T = [['\u{1F45F}', ''], ['\u{1F455}', '\u270A'], ['\u{1F9B5}', H], ['\u{1F64C}', '\u{1F64C}'], [H, H], ['\u{1FAF0}', '\u2728']];
    each(n => T[n] ? '<b class="a">' + T[n][0] + '</b><b class="b">' + T[n][1] + '</b>' : '');
    extra('<svg class="cr" viewBox="0 0 450 36" preserveAspectRatio="xMidYMax meet">' + Array.from({ length: 15 }, (x, i) => '<g transform="translate(' + i * 30 + ' 0)"><g><path class="arm" d="M7 26L3 8M23 26L27 8"/><circle cx="15" cy="15" r="6.5"/><path d="M3 36C3 25 8 23 15 23S27 25 27 36Z"/></g></g>').join('') + '</svg>');
  }
  if (kind === 'drums' || kind === 'clap') setTimeout(() => padWarm(kind), 60);
  tpPaint();
  clapPaint();
}
function tpMuteSet(on) {
  tpMute = !!on;
  const b = document.querySelector('.tp-mute');
  if (b) b.setAttribute('aria-pressed', String(tpMute));
  touchBuzz(0.5);
  tpPaint();
}
/* The valves for the newest key held, the bell while any is. */
function tpPaint(z) {
  const pad = $('musicPad'), art = pad && pad.querySelector('.tp-art');
  if (!art) return;
  const on = z && z.classList.contains('down') ? z : pad.querySelector('i.down');
  const f = on ? TP_FINGERS[Number(on.dataset.n)] || [] : [];
  art.querySelectorAll('.tp-v').forEach(v => v.classList.toggle('in', f.includes(Number(v.dataset.v))));
  art.classList.toggle('blow', !!on);
  art.classList.toggle('muted', tpMute);
}
/* The crowd: every hit warms it up, a pause lets it cool. It joins in on the
   next hits (level 1-3), and a full house roars, at most every 9 s. */
var clapHype = 0, clapAt = 0, clapRoarAt = 0, clapT = 0;
function clapNow() { return Math.max(0, clapHype - Math.max(0, Date.now() - clapAt - 500) / 4500); }
function clapPaint() {
  const h = clapNow();
  document.querySelectorAll('#musicPad .cr > g').forEach((g, i) => g.classList.toggle('in', h * 7.6 > Math.abs(i - 7)));
  clearTimeout(clapT);
  if (h > 0) clapT = setTimeout(clapPaint, 300);
}
function clapHit() {
  clapHype = Math.min(1, clapNow() + 0.085);
  clapAt = Date.now();
  clapPaint();
  const cr = document.querySelector('#musicPad .cr');
  if (cr) { cr.classList.remove('hop'); void cr.getBoundingClientRect(); cr.classList.add('hop'); }
  if (clapHype >= 1 && Date.now() - clapRoarAt > 9000) { clapRoarAt = Date.now(); setTimeout(clapRoar, 120); }
  return clapHype < 0.3 ? 0 : clapHype < 0.6 ? 1 : clapHype < 0.92 ? 2 : 3;
}
function clapRoar() {
  playInstrument('clap', 3, 'You', true, 4, { vel: 0.9 });
  if (anyLinkOpen()) sendAll({ t: 'note', k: 'clap', n: 3, s: 4, v: 0.9 });
  const pad = $('musicPad');
  if (!pad || !barMoves()) return;
  for (let i = 0; i < 22; i++) {
    const s = document.createElement('span');
    s.className = 'pd-conf';
    s.style.cssText = 'left:' + (4 + Math.random() * 92) + '%;background:' + ['#3ddfc6', '#ffd25a', '#ff9ad5', '#b68cff', '#8fe6ff'][i % 5] + ';--dx:' + Math.round(Math.random() * 60 - 30) + 'px;animation-delay:' + Math.round(Math.random() * 260) + 'ms';
    pad.append(s);
    setTimeout(() => s.remove(), 1700);
  }
}
/* Which finer sound a hit makes (undefined: the plain one). */
function padArtOf(z, kind, x, y) {
  if (kind === 'clap') return clapHit();
  if (kind !== 'drums') return undefined;
  const n = Number(z.dataset.n);
  if (n === 3) {
    const sk = z.querySelector('.skin'), r = sk && sk.getBoundingClientRect();
    if (r && r.width && y < r.bottom + 4 && Math.hypot((x - r.left - r.width / 2) / (r.width / 2), (y - r.top - r.height / 2) / (r.height / 2)) > 0.8) return 6;
  }
  return DRUM_ZONES[n][1];
}
function musicInsts() {
  const box = $('musicInsts'), pad = $('musicPad');
  if (!box) return;
  if (padKind() !== 'piano' && pianoPedal) pedalSet(false);
  pianoPaint();
  /* Drawn once, then only marked: every instrument is in sight, and a pick
     moves nothing (owner, 28 December). */
  if (!box.children.length) PING_KINDS.filter(k => k.id !== 'ping').forEach(k => {
    const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('span');
    b.type = 'button';
    b.className = 'mi-chip';
    b.dataset.k = k.id;
    b.setAttribute('role', 'radio');
    i.textContent = k.face || ''; i.setAttribute('aria-hidden', 'true');
    n.textContent = (k.name || k.id).replace(/^./, c => c.toUpperCase());
    b.append(i, n);
    b.onclick = () => { buzz(6); setPingKind(k.id); musicInsts(); };
    box.append(b);
  });
  [...box.children].forEach(b => { const on = b.dataset.k === padKind(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  /* Nothing chosen yet: the piano, not blank bars. */
  if (pad) { pad.dataset.kind = padKind(); padArt(padKind()); }
  if (pingKind !== 'guitar') guitarJam(false);
}

/* Data saver (owner, 1 December): the voice at about half the data (20 kbps
   while talking instead of up to 40), a little less clear; applied to every
   link at once, no reconnect. Show when on a phone call: a 📞 on your circle
   for the others while a phone call holds Girgir. Both off by default. */
function dataSaverOn() { return prefGet('girgir-datasaver', '0') === '1'; }
function prefSwitch(id, key, after) {
  const b = $(id);
  if (!b) return;
  b.setAttribute('aria-pressed', String(prefGet(key, '0') === '1'));
  b.onclick = () => {
    const on = prefGet(key, '0') !== '1';
    prefSet(key, on ? '1' : '0');
    b.setAttribute('aria-pressed', String(on));
    glog('setting', key + ' ' + (on ? 'on' : 'off'));
    if (after) after(on);
  };
}
prefSwitch('togData', 'girgir-datasaver', () => {
  if (typeof pc !== 'undefined' && pc) capBitrate(rangeBps());
  if (typeof extras !== 'undefined') extras.forEach(x => { if (x.pc) extraBitrate(x); });
});
prefSwitch('togFullCall', 'girgir-full-call');
prefSwitch('togShowCall', 'girgir-show-call', () => { if (typeof sendProfileSoon === 'function') sendProfileSoon(); });
if ($('togSaver')) {
  $('togSaver').setAttribute('aria-pressed', String(saverPref));
  $('togSaver').onclick = () => {
    saverPref = !saverPref;
    prefSet('girgir-saver', saverPref ? '1' : '0');
    $('togSaver').setAttribute('aria-pressed', String(saverPref));
    saverCheck();
  };
}
if ($('togClean')) {
  $('togClean').setAttribute('aria-pressed', String(cleanOn));
  $('togClean').onclick = () => {
    cleanOn = !cleanOn;
    prefSet('girgir-clean', cleanOn ? '1' : '0');
    $('togClean').setAttribute('aria-pressed', String(cleanOn));
    setCleanFilters();
  };
}
function healthCheck() {
  if (!channelUp || rebuilding) return;
  paintMicChip();
  micMend();
  /* Someone's sound stopped by the phone (another app, a phone call). */
  if (!document.hidden) voicesPlay();
  saverCheck();
  loadCheck();
  fxCheck();
  if (!actx || actx.state !== 'running') {
    audio();
    if (!engineDownSince) engineDownSince = Date.now();
    else if (Date.now() - engineDownSince > 3000 && audioRebuild('the phone stopped it')) engineDownSince = 0;
    return;
  }
  engineDownSince = 0;
  /* Someone talking whose level reads nothing at all: their level reader
     went dead (the voice itself is played by the phone, not the engine). */
  if (remoteLive && remoteAnalyser && remoteStream && deadAnalyser(remoteAnalyser)) {
    healthCheck.pDead = (healthCheck.pDead || 0) + 1;
    if (healthCheck.pDead >= 2) { healthCheck.pDead = 0; attachRemoteAnalyser(); soundLog('their level reader reconnected'); }
  } else healthCheck.pDead = 0;
  extras.forEach(x => {
    if (x.live && x.an && x.stream && deadAnalyser(x.an)) {
      x.deadN = (x.deadN || 0) + 1;
      if (x.deadN >= 2) { x.deadN = 0; x.srcStream = null; hubWire(); soundLog((x.name || 'someone') + '’s level reader reconnected'); }
    } else x.deadN = 0;
  });
  /* Talking with a voice on, sound going in but none coming out of the
     voice: rebuild the voice, then the engine. */
  if (live && !micDirect && micTap && micAnalyser && !deadAnalyser(micTap) && deadAnalyser(micAnalyser)) {
    healthCheck.vDead = (healthCheck.vDead || 0) + 1;
    if (healthCheck.vDead === 2) { setVoice(voice); soundLog('voice rewired'); }
    else if (healthCheck.vDead >= 4) { healthCheck.vDead = 0; audioRebuild('voice went silent'); }
  } else healthCheck.vDead = 0;
}
document.addEventListener('girgir:channel', ev => {
  clearInterval(healthTimer);
  if (ev.detail && ev.detail.up) healthTimer = setInterval(healthCheck, 2000);
});
/* A headset or Bluetooth coming or going changes the sound devices under
   the engine: rebuild it so nothing is left pointing at the old one. */
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
  let devT = 0;
  navigator.mediaDevices.addEventListener('devicechange', () => {
    clearTimeout(devT);
    devT = setTimeout(() => { if (channelUp) audioRebuild('sound devices changed'); }, 1500);
  });
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (channelUp && hiddenAt && Date.now() - hiddenAt > 60000) setTimeout(healthCheck, 800);
  hiddenAt = 0;
});
function paintHealth() {
  const h = $('soundHealth');
  if (!h) return;
  const engine = actx ? actx.state : 'not started';
  const mic = micOff ? 'off (you)' : micProblem === 'blocked' ? 'blocked' : micProblem ? 'would not open' : micYield ? 'lent to another app (back when it is done)' : micIsOpen() ? 'open' : 'free (opens when you talk)';
  const last = soundEvents[0];
  const ago = last ? Math.max(0, Math.round((Date.now() - last.at) / 60000)) : 0;
  h.textContent = 'Engine ' + engine + ' · microphone ' + mic + (micDirect ? ' · voices paused' : '') + ' · load ' + ['easy', 'busy', 'heavy'][loadLevel] +
    (last ? ' · last: ' + last.what + ' (' + (ago ? ago + ' min ago' : 'just now') + ')' : '');
  h.classList.toggle('warn', engine !== 'running' || !!micProblem || micDirect);
}
if ($('btnFixSound')) $('btnFixSound').onclick = () => {
  const ok = soundFix('by hand');
  paintHealth();
  toast(ok ? 'Sound rebuilt. Try talking again.' : 'Could not rebuild the sound here', 2500);
};

function paintEngine() {
  const n = $('engineNote');
  if (!n) return;
  n.hidden = !micDirect;
  if (micDirect) n.textContent = '\u26a0\ufe0f Voices paused: the phone stopped the sound engine (' + micGoDirectWhy + '). They come back next time you talk.';
}

function releaseHold() {
  if (mode !== 'open') setLive(false);
}

function setMode(m) {
  mode = m;
  save();
  document.querySelectorAll('.mode').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  if (typeof sendProfile === 'function' && channelUp) { sendProfile(); renderGroup(); }
  if (m === 'open') { openMuted = false; setLive(true); }
  else setLive(false);
  if (typeof sendProfileSoon === 'function') sendProfileSoon();
  updateTalk();
}

function updateTalk() {
  if (typeof paintClean === 'function') paintClean();
  ui.talk.classList.toggle('live', live);
  ui.talk.classList.toggle('muted', mode === 'open' && openMuted);
  ui.liveBanner.hidden = !live;
  ui.brandDot.classList.toggle('tx', live);
  if (mode === 'open') ui.talkLabel.textContent = openMuted ? 'MUTED · TAP TO TALK' : 'HANDS-FREE · TAP TO MUTE';
  else if (mode === 'latch') ui.talkLabel.textContent = live ? 'LIVE — TAP TO STOP' : 'TAP TO TALK';
  else ui.talkLabel.textContent = live ? 'LIVE' : 'HOLD TO TALK';
  if (typeof updateBarMain === 'function') updateBarMain();
}

function updateStatus() {
  if (typeof replayWatch === 'function') { replayWatch(); segWatch(); }
  if (typeof stageTalk === 'function') stageTalk();
  const s = ui.statusText;
  s.classList.remove('tx', 'rx');
  if (live) { s.textContent = "YOU'RE LIVE"; s.classList.add('tx'); }
  else {
    const r = remoteTalkers();
    if (r.any) {
      if (r.who) {
        s.textContent = '';
        const b = document.createElement('bdi');
        b.textContent = clipText(r.who.toUpperCase(), 22);
        s.append(b, ' TALKING');
      } else s.textContent = 'THEY’RE TALKING';
      s.classList.add('rx');
    } else if (peerAway) {
      s.textContent = '';
      const b = document.createElement('bdi');
      b.textContent = clipText((peerName || 'THEY').toUpperCase(), 22);
      s.append(b, peerName ? ' IS IN ANOTHER APP' : '\u2019RE IN ANOTHER APP');
    } else s.textContent = '';
  }
}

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
    else if (m.t === 'fstart' || m.t === 'fchunk' || m.t === 'fend') takeFile(m, cleanList(m.from) || peerName || 'They');
    else if (m.t === 'prof') takeProfile(m, primaryCircleId(m));
    else if (m.t === 'avwant' || m.t === 'avpic') avMsg(m);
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
    else if (m.t === 'reoffer') { takeReoffer(m.sdp); }
    else if (m.t === 'ask-reoffer') { attemptRecovery(true); }
    else if (m.t === 'reanswer') { takeReanswer(m.sdp); }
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
        toast((cleanList(m.from) || peerName || 'They') + (on ? ' turned on long range' : ' turned long range off'), 3000);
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
  hbTimer = setInterval(() => {
    if (lastHeard && Date.now() - lastHeard > PEER_GONE_MS && !stillThere(pc, lastHeard)) { peerGone(); return; }
    sendCtl({ t: 'hb', ts: performance.now() });
    if (myBattery) sendCtl({ t: 'stat', batt: myBattery });
  }, 4000);
  statsTimer = setInterval(pollStats, 2000);
  pollStats();
}
function stopHeartbeat() {
  clearInterval(hbTimer);
  clearInterval(statsTimer);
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
    const lc = cands.get(localId), rc = cands.get(remoteId);
    showNet(
      (lc && lc.address) || sdpHost(pc.localDescription && pc.localDescription.sdp),
      (rc && rc.address) || sdpHost(pc.remoteDescription && pc.remoteDescription.sdp));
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
  if (pc && dc && dc.readyState === 'open') {
    setPill('pairing', 'RELINKING');
    recovering = false;
    if (amOfferer) await attemptRecovery(true);
    else sendCtl({ t: 'ask-reoffer' });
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
function initMediaSession() {
  if (!('mediaSession' in navigator)) return;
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
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  } catch (e) { /* ignore */ }
}

/* Android fires beforeinstallprompt, so installing is one tap from inside
   the page. iOS has no such event and no install API at all - WebKit has had
   the request open for years - so the best available there is pointing
   straight at the share sheet instead of letting people hunt for it. */
let installEvent = null;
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
      'After that it opens from your home screen and needs no internet.';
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
  if (ui.views.live.hidden && ui.views.code.hidden) return;
  ui.dropText.textContent = (peerName || 'They') +
    ' left the channel. Going on standby \u2014 point the two phones at each other.';
  ui.dropBar.hidden = false;
  setPill('lost', 'DROPPED');
  clearTimeout(standbyTimer);
  standbyTimer = setTimeout(() => { standby().catch(() => {}); }, 2500);
}

function scheduleRecovery() {
  clearTimeout(recoverTimer);
  recoverTimer = setTimeout(attemptRecovery, 2000);
}

async function attemptRecovery(force) {
  if (!pc || recovering) return;
  if (!force && pc.connectionState === 'connected') return;

  if (!dc || dc.readyState !== 'open') {
    if (primaryLeftGroup()) return;
    /* Nothing left to renegotiate over. Rather than asking for a decision,
       this phone goes on standby by itself - see standby() for why that is
       the whole procedure from here. */
    ui.dropText.textContent = (peerName || 'They') +
      ' left the channel. Going on standby \u2014 point the two phones at each other.';
    ui.dropBar.hidden = false;
    clearTimeout(standbyTimer);
    standbyTimer = setTimeout(() => {
      if (!ui.views.live.hidden) standby().catch(() => {});
    }, 4000);
    return;
  }
  /* Only one side may re-offer, or the two offers collide. */
  if (!amOfferer) return;

  recovering = true;
  setPill('pairing', 'RELINKING');
  try {
    /* Safari reveals this phone's address only while it is capturing. */
    await acquireMic().catch(() => {});
    if (!live) scheduleMicRelease();
    await pc.setLocalDescription(await pc.createOffer({ iceRestart: true }));
    await gatheringDone();
    sendCtl({ t: 'reoffer', sdp: localOnly(pc.localDescription.sdp) });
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

async function takeReoffer(sdp) {
  if (!pc) return;
  recovering = true;
  setPill('pairing', 'RELINKING');
  try {
    await acquireMic().catch(() => {});
    if (!live) scheduleMicRelease();
    await pc.setRemoteDescription({ type: 'offer', sdp: localOnly(sdp) });
    await pc.setLocalDescription(await pc.createAnswer());
    await gatheringDone();
    sendCtl({ t: 'reanswer', sdp: localOnly(pc.localDescription.sdp) });
  } catch (e) {
    toast('Could not relink by itself - tap Relink', 6000);
  }
  recovering = false;
  settlePill();
}

async function takeReanswer(sdp) {
  if (!pc) return;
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
    !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !document.querySelector('.sheet:not([hidden]):not(.ios-card), .ios-card.copied, .phone:not([hidden]), .wn-tour, #agree:not([hidden])');
}
async function autoUpdate() {
  if (window.GIRGIR_NATIVE || !autoUpSeen || autoUpSeen <= APP_VERSION || autoUpBusy || !navigator.onLine) return;
  let last = {};
  try { last = JSON.parse(localStorage.getItem('girgir-update-auto') || '{}') || {}; } catch (e) {}
  applyUpdate.again = last.v === autoUpSeen;
  if (applyUpdate.again && Date.now() - last.at < 30 * 60000) return;
  if (!quietNow()) return;
  autoUpBusy = true;
  try { localStorage.setItem('girgir-update-auto', JSON.stringify({ v: autoUpSeen, at: Date.now() })); } catch (e) { autoUpBusy = false; return; }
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
  if (level >= 1) toast((who ? who + ': ' : '') + (level >= 2 ? 'SOS' : 'Urgent ping'), level >= 2 ? 3000 : 2500);
}

let lastPingAt = 0;
function sendPing(level) {
  const now = Date.now();
  /* The alarm is deliberate, so it is allowed to jump the rate limit. */
  if (level < 2 && now - lastPingAt < 900) return false;
  lastPingAt = now;
  if (!anyLinkOpen()) { toast('Not linked'); return false; }
  sendAll({ t: 'ping', level: level, urgent: level >= 1, id: ++pingSeq });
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
  pingTipT = ms ? [setTimeout(() => { holdSayOff(); sosCloseOff(); }, ms)] : [];
  if (!ms) { holdSayOff(); sosCloseOff(); }
}
/* The last ten seconds take the whole screen (owner, 28 December: "edges closes in to
   center with sos on center"): red comes in from all four edges and meets in the
   middle as the SOS goes. Let go, and it draws back. */
var sosCloseEl = null;
/* The page's own ground and the browser's bar go red with it, so no strip stays dark. */
function sosRed(on) {
  document.documentElement.classList.toggle('sos-red', on);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = on ? '#c9251c' : '#0a0e10';
}
function sosClose(big, small) {
  let el = sosCloseEl;
  if (!el) {
    el = sosCloseEl = document.createElement('div');
    el.className = 'sos-close';
    el.innerHTML = '<u></u><u></u><u></u><u></u><div class="sc-mid"><b>SOS</b><i></i><span role="status"></span></div>';
    document.body.append(el);
    sosRed(true);
    void el.offsetWidth;
    el.classList.add('in');
  }
  const n = el.querySelector('i'), t = el.querySelector('span');
  n.innerHTML = big;
  n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '';
  if (t.textContent !== small) t.textContent = small;
  return el;
}
function sosCloseOff() {
  const el = sosCloseEl;
  if (!el) return;
  sosCloseEl = null;
  sosRed(false);
  el.classList.remove('in');
  setTimeout(() => el.remove(), 300);
}
function pingHoldOn(b) {
  pingTipT.forEach(clearTimeout);
  holdSayOff();
  if (!anyLinkOpen()) return;
  pingTipT = [setTimeout(() => holdSay(b, sirenSvg, 'Urgent ping', 'urgent'), 560)].concat([10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => setTimeout(() => { buzz(n === 10 ? [0, 60, 60, 60] : 8); if (n === 10) holdSayOff(); sosClose(n, 'Sure? Keep holding'); }, ALARM_HOLD_MS - n * 1000)));
}
/* Let go after the "Sure?" (or ten quick taps): asked once, so someone who cannot
   hold for 15 seconds still can send it, and nobody does by mistake. */
function pingAskSos(b, send) {
  sosCloseOff();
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
  sosClose(sirenSvg, 'Sent').classList.add('sent');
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
   half a second an urgent one, held fifteen seconds the SOS (from five on it asks "Sure?"); a ring fills round
   it meanwhile. send(level) answers whether it went. */
function pingBind(b, send) {
  let id = null, t1 = 0, t2 = 0, sent = false, at = 0;
  const go = level => { if (b.offsetParent && send(level)) { bellSwing(b); if (level > 1) pingSos(b); } };
  const off = () => { clearTimeout(t1); clearTimeout(t2); b.classList.remove('holding', 'urgent'); };
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    if (id != null || e.button > 0) return;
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
    if (held >= SOS_ASK_MS && held < ALARM_HOLD_MS) pingAskSos(b, send);
    if (!b.classList.contains('sos')) pingTipOff(sent ? 500 : 0);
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

/* ----- The guard (owner, 28 December) -----
   "Save the phone when many users spam a lot of things at the same instant, like a traffic
   light for priorities, never hang or freeze; block abusers; a majority or the admin can
   kick; mute a person's voice, reactions..."
   1. Traffic light: every message from the others passes gdIn(). Voice (its own channel),
      call control and SOS go at once; the rest shares a few ms per frame, in order of
      importance (GD_CLASS), and what is late and only decoration is dropped.
   2. Limits: each person has a bucket per kind (GD_RATE). Too much for long = their fun
      stops for 30 s, then 2 min, then 10 min. Never their voice, never SOS.
   3. Mute a person, on this phone only (gdMutes), or for everyone by the admin.
   4. Take someone out: the admin's signed word, or the votes of most people on the channel. */
var GD_NOW = 0, GD_QUICK = 1, GD_LATER = 2, GD_BULK = 3;
var GD_CLASS = { prof: 2, loc: 2, loop: 2, snd: 2, sndwant: 2, sndkept: 2, padgift: 2, song: 2, avwant: 2, avpic: 2, mword: 2, mbreak: 2, mclear: 2, range: 2, fstart: 3, fchunk: 3, fend: 3,
  ping: 1, note: 1, noteoff: 1, nbend: 1, react: 1, reactto: 1, fx: 1, padhit: 1, txt: 1, trep: 1, tg: 1, frq: 1, fra: 1, frk: 1, grpgo: 1 };
/* [a second, at once]: far above what a person does with their hands. */
var GD_RATE = { ping: [0.7, 5], sos: [4, 30], sosre: [2, 10], note: [25, 50], noteoff: [60, 200], nbend: [30, 60], fx: [4, 10], padhit: [4, 10], react: [3, 8], reactto: [3, 8],
  txt: [1.5, 10], trep: [2, 8], fstart: [0.3, 20], loc: [0.5, 5], song: [0.3, 4], songstop: [1, 5], loop: [5, 12], sndkept: [1, 5], padgift: [0.5, 20], padgot: [3, 40], sndwant: [3, 20], snd: [60, 420],
  prof: [2, 8], name: [0.5, 4], mic: [8, 24], away: [1, 6], back: [1, 6], avwant: [2, 12], avpic: [0.5, 5], range: [0.2, 3], frq: [0.1, 3], grpgo: [0.05, 2],
  reoffer: [0.5, 6], 'ask-reoffer': [0.5, 6], kv: [0.1, 6], gslow: [0.1, 3], roster: [4, 20] };
var GD_OTHER = [20, 60];
/* Only the last one counts: too many of these wait for their turn, none is lost. */
var GD_LAST = new Set(['prof', 'name', 'mic', 'loop', 'roster']);
var GD_FUN = new Set(['note', 'nbend', 'fx', 'padhit', 'react', 'reactto', 'loop', 'song', 'ping', 'sndkept', 'padgift', 'loc', 'range', 'fstart', 'frq', 'grpgo']);
var GD_SOUNDS = new Set(['note', 'nbend', 'fx', 'padhit', 'react', 'reactto', 'loop', 'song', 'ping', 'sndkept', 'padgift']);
var GD_WORDS = new Set(['txt', 'trep', 'loc', 'fstart', 'fchunk', 'fend', 'mword', 'mbreak', 'mclear', 'frq', 'grpgo']);
/* Decoration that means nothing late, and how late is too late (ms). */
var GD_STALE = { note: 400, nbend: 250, react: 1500, reactto: 1500, fx: 900, padhit: 900 };
/* Everybody together: what one phone can draw and play. */
var GD_ALL = { sound: [60, 90], show: [14, 24] };
var GD_KEEP = new Set(['txt', 'trep', 'loc', 'fstart', 'fchunk', 'fend']);
var gdQ = [[], [], [], []], gdOn = 0, gdWinAt = 0, gdSpent = 0, gdWait = 0, gdHotAt = 0, gdIn1 = 0, gdDrawT = 0;
var gdBuckets = new Map(), gdLate = new Map(), gdPeople = new Map(), gdDropped = 0, gdMutes = {}, gdToldAt = 0;

/* One bucket: true when there is room for one more. */
function gdTake(key, rate, ease) {
  const now = performance.now();
  let b = gdBuckets.get(key);
  if (!b) {
    if (gdBuckets.size > 1500) gdBuckets.clear();
    gdBuckets.set(key, b = { n: rate[1], at: now });
  }
  b.n = Math.min(rate[1], b.n + (now - b.at) / 1000 * rate[0] * (ease || 1));
  b.at = now;
  if (b.n < 1) return false;
  b.n--;
  return true;
}
function gdLinkId(link) { return link === 'p' ? 'p' : link.member ? 'm:' + link.member : 'x' + link.id; }
/* Red: the phone itself is late, measured, not guessed. It stays red 8 s, so nothing flickers. */
function gdHot() { return Date.now() - gdHotAt < 8000; }
function gdLight() { return gdHot() ? 2 : gdWait > 120 || loadLevel > 0 ? 1 : 0; }

/* Everything the others send comes in here. */
function gdIn(link, raw, run) {
  if (typeof raw !== 'string' || raw.length > 200000) return;
  let m;
  try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  const id = gdLinkId(link);
  if (link !== 'p' && link.out && m.t !== 'sos') return;
  /* In a group everyone is linked directly, so nobody speaks in another's name. */
  if (link !== 'p' && link.member && m.from && m.t !== 'sos') delete m.from;
  const who = m.from ? id + '|' + cleanList(m.from) : id;
  const rate = GD_RATE[m.t] || GD_OTHER;
  if (m.t !== 'fchunk' && m.t !== 'fend' && m.t !== 'hb' && m.t !== 'hbr' && m.t !== 'end' && m.t !== 'bye' && m.t !== 'removed') {
    /* Names can be made up on a passed-on message: the link as a whole has a limit too. */
    if (!gdTake(who + '#' + m.t, rate) || (m.from && !gdTake(id + '##' + m.t, [rate[0] * 4, rate[1] * 4]))) {
      if (GD_LAST.has(m.t)) { gdHold(link, who, m, run, rate); return; }
      gdDropped++;
      gdStrike(link, who, m);
      return;
    }
  }
  if (GD_LAST.has(m.t)) gdLate.delete(who + '#' + m.t);
  const p = gdPeople.get(who);
  if (p && p.until > Date.now() && GD_FUN.has(m.t) && !(m.t === 'ping' && m.level >= 2)) { gdDropped++; return; }
  gdGo(link, m, run);
}
/* The newest of its kind, a little later. */
function gdHold(link, who, m, run, rate) {
  const k = who + '#' + m.t, had = gdLate.has(k);
  gdLate.set(k, { link, m, run });
  if (had) return;
  const wake = () => {
    const l = gdLate.get(k);
    if (!l) return;
    if (!gdTake(k, rate)) { setTimeout(wake, 250); return; }
    gdLate.delete(k);
    gdGo(l.link, l.m, l.run);
  };
  setTimeout(wake, Math.min(1000, 1000 / rate[0]));
}
function gdGo(link, m, run) {
  if (gdMutedMsg(link, m)) {
    /* Quiet here, but the phones behind this one still get it. */
    if (RELAY_TYPES.has(m.t)) relay(link, m);
    return;
  }
  const all = m.t === 'react' || m.t === 'reactto' ? 'show' : m.t === 'note' || m.t === 'fx' || m.t === 'padhit' ? 'sound' : '';
  if (all && !gdTake('all#' + all, GD_ALL[all], [1, 0.8, 0.3][gdLight()])) { gdDropped++; if (RELAY_TYPES.has(m.t)) relay(link, m); return; }
  const c = m.t[0] === 'g' && GAME_TYPES.has(m.t) ? GD_QUICK : GD_CLASS[m.t] || GD_NOW;
  if (c === GD_NOW) { gdRun(m, run); return; }
  const now = performance.now();
  if (now - gdWinAt > 16) { gdWinAt = now; gdSpent = 0; }
  /* Room in this frame and nothing waiting before it: at once, as if there were no guard. */
  if (gdSpent < 7 && !gdQ[1].length && !gdQ[2].length && (c < 3 || !gdQ[3].length)) { gdRun(m, run); return; }
  gdQ[c].push({ link, m, run, at: now });
  if (!gdOn) gdOn = setTimeout(gdDrain, 8);
}
function gdRun(m, run) {
  const t0 = performance.now();
  gdIn1++;
  try { run(m); } catch (e) { setTimeout(() => { throw e; }); }
  gdIn1--;
  gdSpent += performance.now() - t0;
}
/* A few ms of what waits, then the screen gets its turn. */
function gdDrain() {
  gdOn = 0;
  const t0 = performance.now(), max = document.hidden ? 150 : 6;
  gdWinAt = t0; gdSpent = 0;
  let worst = 0;
  for (const c of [1, 2, 3]) {
    const q = gdQ[c];
    let i = 0, did = 0;
    /* Each kind moves a little every time, so a photo never waits for ever. */
    while (i < q.length && (performance.now() - t0 < max || !did)) {
      const e = q[i++], late = t0 - e.at;
      if (c < 3) worst = Math.max(worst, late);
      if (GD_STALE[e.m.t] && late > GD_STALE[e.m.t] || !channelUp && !GD_KEEP.has(e.m.t)) { gdDropped++; continue; }
      gdRun(e.m, e.run);
      did++;
    }
    if (i) q.splice(0, i);
  }
  gdWait = Math.max(worst, gdWait * 0.8);
  if (gdWait > 700 && !document.hidden) { const was = gdHot(); gdHotAt = Date.now(); if (!was) { glog('load', 'heavy: ' + Math.round(gdWait) + ' ms behind on messages'); loadCheck(); saverCheck(); } }
  if (gdQ[1].length || gdQ[2].length || gdQ[3].length) gdOn = setTimeout(gdDrain, 8);
  else gdWait = 0;
}
/* While messages run, the circles are redrawn once a frame however many ask for it. */
function gdDrawLater() {
  if (!gdIn1) return false;
  if (!gdDrawT) {
    gdDrawT = 1;
    const go = () => { if (!gdDrawT) return; gdDrawT = 0; renderGroup(); };
    if (document.hidden) setTimeout(go, 250); else requestAnimationFrame(go);
  }
  return true;
}

/* ----- Too much, for too long ----- */
function gdStrike(link, who, m) {
  const now = Date.now();
  let p = gdPeople.get(who);
  if (!p) { if (gdPeople.size > 200) gdPeople.clear(); gdPeople.set(who, p = { n: 0, at: now, lvl: 0, until: 0 }); }
  p.n = Math.max(0, p.n - (now - p.at) / 1000 * 2) + 1;
  p.at = now;
  if (p.n < 25 || p.until > now) return;
  const s = [30, 120, 600][Math.min(2, p.lvl++)];
  p.until = now + s * 1000;
  p.n = 0;
  const name = cleanList(m.from) || (link === 'p' ? peerName : link.name) || 'Someone';
  glog('guard', 'too much (' + m.t + ') from one person: quiet ' + s + ' s');
  toast('\u{1F6A6} ' + name + ' is sending too much. Their sounds and reactions rest for ' + gdFor(s * 1000), 4000);
  if (!m.from) { if (link === 'p') sendCtl({ t: 'gslow', s }); else sendTo(link, { t: 'gslow', s }); }
}
function gdFor(ms) { const s = Math.max(1, Math.round(ms / 1000)); return s < 91 ? s + ' s' : Math.round(s / 60) + ' min'; }
/* This phone's own fun, before it leaves: a gentle stop, not a punishment. */
var GD_OUT = { fx: [3, 8], padhit: [3, 8], react: [2.5, 7] };
function gdMay(t) {
  const r = GD_OUT[t];
  if (!r || gdTake('me#' + t, r)) return true;
  if (Date.now() - gdToldAt > 4000) { gdToldAt = Date.now(); toast('\u{1F6A6} Easy! A little slower and everyone gets it', 2000); }
  return false;
}

/* ----- Mute a person, on this phone only -----
   v = voice, s = sounds, pings and reactions, w = messages and photos. In a group it is kept
   with the person; elsewhere it lasts for the call. SOS always comes through. */
function gdKey(p) { return p.member ? 'm:' + p.member : p.x ? 'x' + p.x.id : 'c:' + p.id; }
try { gdMutes = JSON.parse(prefGet('girgir-mutes', '{}')) || {}; } catch (e) { gdMutes = {}; }
function gdMuted(key, what) { const o = gdMutes[key]; return !!(o && o[what]) || gdHushed(key) > 0; }
function gdHushed(key) {
  return 0;
}
function gdMutedMsg(link, m) {
  const what = GD_SOUNDS.has(m.t) ? 's' : GD_WORDS.has(m.t) ? 'w' : '';
  if (!what || (m.t === 'ping' && m.level >= 2)) return false;
  if (m.from) return gdMuted('c:' + primaryCircleId(m), what);
  if (link !== 'p') return gdMuted(gdLinkId(link), what);
  return gdMuted('c:' + primaryCircleId(m), what);
}
/* Whose voice is shut here: read wherever incoming sound is switched. */
function gdVoiceOff(link) { return link === 'p' ? gdMuted('c:p', 'v') || gdMuted('c:them', 'v') : gdMuted(gdLinkId(link), 'v'); }
function gdVoiceSync() {
  syncDuck();
  const nv = window.girgirNativeVoice;
  if (nv && nv.mute) { if (pc) nv.mute(pc, gdVoiceOff('p')); extras.forEach(x => nv.mute(x.pc, gdVoiceOff(x))); }
}
function gdMuteSet(key, what, on) {
  const o = Object.assign({}, gdMutes[key]);
  if (on) o[what] = 1; else delete o[what];
  delete gdMutes[key];
  if (Object.keys(o).length) gdMutes[key] = o;
  prefSet('girgir-mutes', JSON.stringify(Object.fromEntries(Object.entries(gdMutes).filter(e => e[0].startsWith('m:')).slice(-100))));
  gdVoiceSync();
  renderGroup();
}
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && ev.detail.up) return;
  Object.keys(gdMutes).forEach(k => { if (!k.startsWith('m:')) delete gdMutes[k]; });
  gdBuckets.clear(); gdLate.clear(); gdPeople.clear();
  gdVotes = {};
  if (gdDropped) glog('guard', gdDropped + ' messages held back in this call');
  gdDropped = 0;
});

/* ----- Votes -----
   Most of the people on the channel, the person themselves counted among them. In a group
   every phone counts for itself, each vote coming straight from its voter; on a channel with
   a host (No internet) the host's phone counts. */
var gdVotes = {}, gdAskedAt = {};
function gdNeed() { return Math.floor(gdOnline() / 2) + 1; }
function gdOnline() { return (circlePeople() || []).filter(p => !p.away || p.x).length; }
function gdHost() { return joinedExtras().length > 0; }
function gdInGroup() {
  return false;
}
function gdVoteName(id) { const p = (circlePeople() || []).find(p => (gdInGroup() ? p.member : p.id) === id); return p ? p.name || 'Someone' : ''; }
function gdVoteCan(p) {
  if (!p || p.me || gdOnline() < 3) return false;
  return p.id !== 'h';
}
/* My vote. */
function gdVote(id) {
  const name = gdVoteName(id);
  if (!name) return;
  if (!gdInGroup() && !gdHost()) { sendCtl({ t: 'kv', id }); toast('\u{1F5F3}\uFE0F Your vote is in', 2000); return; }
  if (gdInGroup()) joinedExtras().forEach(x => { if (x.member !== id) sendTo(x, { t: 'kv', id }); });
  gdCount(id, 'me', true);
}
function gdCount(id, voter, mine) {
  const name = gdVoteName(id), now = Date.now();
  if (!name) return;
  let v = gdVotes[id];
  if (!v || now - v.at > 90000) v = gdVotes[id] = { at: now, by: {}, name };
  if (v.by[voter]) return;
  v.by[voter] = now;
  const n = Object.keys(v.by).length, need = gdNeed();
  if (n >= need) { delete gdVotes[id]; gdVotedOut(id, name, !!v.by.me); return; }
  if (mine) toast('\u{1F5F3}\uFE0F ' + n + ' of ' + need + ' votes to remove ' + name, 3000);
  if (!gdInGroup()) {
    /* The host tells everybody but the person it is about. */
    const o = { t: 'kvs', id, name, n, need };
    if (id !== 'p' && voter !== 'p') sendCtl(o);
    joinedExtras().forEach(x => { if ('x' + x.id !== id && 'x' + x.id !== voter) sendTo(x, o); });
  }
  if (!v.by.me) gdAskVote(id, name, n, need);
}
/* One short card; silence is a no. It waits for any other card: a vote never hides a call. */
function gdAskVote(id, name, n, need, tries) {
  if (Date.now() - (gdAskedAt[id] || 0) < 90000 && !tries) return;
  gdAskedAt[id] = Date.now();
  if (timedNow) { if ((tries || 0) < 5) setTimeout(() => gdAskVote(id, name, n, need, (tries || 0) + 1), 4000); return; }
  timedCard('\u{1F5F3}\uFE0F Remove ' + name + '?', n + ' of ' + need + ' votes so far', [{ label: 'Keep', value: '' }, { label: 'Remove', value: 'yes' }], 20000, '', true)
    .then(v => { if (v === 'yes') gdVote(id); });
}
function gdVotedOut(id, name, mine) {
  glog('guard', 'voted out');
  const x = joinedExtras().find(e => 'x' + e.id === id);
  toast('\u{1F5F3}\uFE0F ' + name + ' was voted out', 4000);
  if (x) removeExtra(x);
  else if (id === 'p') { sendCtl({ t: 'removed' }); gdMutes['c:p'] = { v: 1, s: 1, w: 1 }; gdVoiceSync(); }
}
/* kv = a vote, kvs = the host's count, gslow = someone's phone asks for less. */
function gdMsg(link, m) {
  if (m.t === 'gslow') { toast('\u{1F6A6} Too much at once: your sounds and reactions rest for ' + gdFor(Math.max(1, Math.min(600, m.s | 0)) * 1000), 4000); return; }
  if (m.t === 'kv' && gdHost()) { const id = String(m.id || ''), by = link === 'p' ? 'p' : 'x' + link.id; if (id !== 'h' && id !== by) gdCount(id, by); }
  else if (m.t === 'kvs' && link === 'p' && !gdHost()) {
    const name = cleanName(m.name), n = Math.max(1, Math.min(99, m.n | 0)), need = Math.max(2, Math.min(99, m.need | 0));
    if (name && gdVoteName(String(m.id || ''))) gdAskVote(String(m.id), name, n, need);
  }
}
var GD_TYPES = new Set(['kv', 'kvs', 'gslow', 'act', 'kick']);

/* ----- On someone's card ----- */
function gdPersonUi(body, id) {
  const p = (circlePeople() || []).find(e => e.id === id);
  if (!p || p.me) return;
  const key = gdKey(p), mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const box = mk('div', 'gd-box'), direct = p.x || id === 'p' || id === 'them';
  let pair = false;
  box.append(mk('b', 'gd-h', 'Mute, only on your phone'));
  const row = mk('div', 'gd-row');
  [['v', '\u{1F5E3}\uFE0F', 'Voice', direct], ['s', '\u{1F389}', 'Reactions', true], ['w', '\u{1F4AC}', 'Messages', !pair]].forEach(([k, ic, label, show]) => {
    if (!show) return;
    const on = !!(gdMutes[key] && gdMutes[key][k]), b = mk('button', 'gd-m');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', 'Mute ' + (p.name || 'their') + ' ' + label.toLowerCase());
    b.append(mk('span', 'gd-ic', ic), mk('span', null, label), mk('small', null, on ? 'Muted' : 'On'));
    b.onclick = () => { gdMuteSet(key, k, !on); buzz(10); personShow(id); };
    row.append(b);
  });
  box.append(row);
  const act = (label, go, red) => { const b = mk('button', 'btn gd-act' + (red ? ' red' : ''), label); b.type = 'button'; b.onclick = go; box.append(b); return b; };
  if (gdHost() && !gdInGroup() && p.x) act('Remove from the channel', () => { personClose(); removeExtra(p.x); }, true);
  else if (gdVoteCan(p)) act('\u{1F5F3}\uFE0F Vote to remove', () => { personClose(); gdVote(gdInGroup() ? p.member : p.id); }, true);
  body.append(box);
}
/* ---------------- the tour ---------------- */

/* The first time a call links up, Girgir offers a short tour of the call
   screen instead of a tip every time: one button lit at a time, a line on
   what it does, Back / Next and a progress bar. After that a link-up is a
   quiet "Connected". The How to page can start it again. */
const TOUR_KEY = 'girgir-tour';
let tourBox = null, tourStep = 0, tourSteps = [], tourKey = TOUR_KEY;

function tourList() {
  const relinkText = $('relinkSheet')
    ? 'Someone dropped out? This shows a QR code and a link that bring them back.'
    : 'If the link drops, tap here to link up again.';
  return [
    ['#groupRow', 'People', 'Double-tap someone\u2019s circle to see their card: their mood, status and bio, and their last message. Tap your own circle to set yours.'],
    ['#talkBtn', 'Hold to talk', 'Hold the big button while you speak, and let go when you are done. They hear a short beep when you finish.'],
    ['#pingBtn', 'Ping \u{1F6A8}', 'Tap to get their attention. Hold for an urgent ping. Keep holding for SOS: it asks if you are sure, then goes at 15 seconds, the loudest, to everyone in the call.'],
    ['#btnBandPing', 'Ping \u{1F6A8}', 'Tap to get everyone\u2019s attention. Hold for urgent, keep holding for SOS: the loudest, to everyone in the call.'],
    ['#cdTalk', 'Talk', 'Hold it while you speak. A quick tap keeps your microphone on; tap again to stop.'],
    ['#cdNav', 'The middle button', 'Tap it and pick a screen: Text, Games, Pulse, Music or Morse.'],
    ['#btnReact', 'React', 'An emoji, a sound, or both at once. Everyone sees and hears it.'],
    ['#btnSound', 'Sound', 'Turn your microphone or the speaker off, set the levels, earpiece or loudspeaker.'],
    ['#btnAdd', 'Share', 'Bring someone into this call, or send a photo, video or your location.'],
    ['#btnRelink', 'Relink', relinkText],
    ['#btnBarSettings', 'Settings', 'Your name, the ping sound, vibration and the floating talk button.'],
    ['#cdEnd', 'The phone key', 'The phone goes back to the call screen. Hold the red tab under it and swipe to hang up. That is the tour: How to can show it again.']
  ].map(([sel, title, text]) => ({ el: document.querySelector(sel), title, text }))
   .filter(s => s.el && !s.el.hidden && s.el.offsetParent !== null);
}

/* The first link-up: ask. Later ones: just a quiet note. */
function firstLinkTip() {
  if (prefGet(TOUR_KEY, '')) return;
  prefSet(TOUR_KEY, 'offered');
  const box = document.createElement('div');
  box.className = 'pop tour-ask';
  box.dataset.kind = 'ok';
  box.innerHTML = '<div class="pop-card"><b class="pop-title">Connected</b>' +
    '<p class="pop-text">New to Girgir? A quick tour shows what each button does.</p>' +
    '<div class="tour-btns"><button class="btn" data-a="no">No thanks</button>' +
    '<button class="btn primary" data-a="yes">Show me around</button></div></div>';
  box.querySelector('[data-a="no"]').onclick = () => box.remove();
  box.querySelector('[data-a="yes"]').onclick = () => { box.remove(); startTour(); };
  document.body.appendChild(box);
}

/* Also other tours (the loop's): a list of {el, title, text}, the key that
   remembers it was seen, and a name for screen readers. */
function startTour(list, key, label) {
  closeTour();
  tourSteps = Array.isArray(list) ? list : tourList();
  tourKey = Array.isArray(list) && key ? key : TOUR_KEY;
  if (!tourSteps.length) return;
  tourStep = 0;
  tourBox = document.createElement('div');
  tourBox.className = 'tour';
  tourBox.setAttribute('role', 'dialog');
  tourBox.setAttribute('aria-label', Array.isArray(list) && label ? label : 'Tour of the call screen');
  tourBox.innerHTML = '<div class="tour-hole"></div><div class="tour-card">' +
    '<button class="icon-btn tour-x" aria-label="Skip the tour">×</button>' +
    '<div class="tour-bar"><i></i></div><span class="tour-n"></span>' +
    '<b class="tour-title"></b><p class="tour-text"></p>' +
    '<div class="tour-btns"><button class="btn" data-a="back">Back</button>' +
    '<button class="btn primary" data-a="next">Next</button></div></div>';
  tourBox.querySelector('.tour-x').onclick = closeTour;
  tourBox.querySelector('[data-a="back"]').onclick = () => showTourStep(tourStep - 1);
  tourBox.querySelector('[data-a="next"]').onclick = () => {
    if (tourStep >= tourSteps.length - 1) { prefSet(tourKey, 'done'); closeTour(); return; }
    showTourStep(tourStep + 1);
  };
  document.body.appendChild(tourBox);
  showTourStep(0);
}

function showTourStep(i) {
  if (!tourBox) return;
  tourStep = Math.max(0, Math.min(tourSteps.length - 1, i));
  const s = tourSteps[tourStep];
  const n = tourSteps.length;
  tourBox.querySelector('.tour-title').textContent = s.title;
  tourBox.querySelector('.tour-text').textContent = s.text;
  tourBox.querySelector('.tour-n').textContent = (tourStep + 1) + ' of ' + n;
  tourBox.querySelector('.tour-bar i').style.width = Math.round((tourStep + 1) / n * 100) + '%';
  tourBox.querySelector('[data-a="back"]').hidden = tourStep === 0;
  tourBox.querySelector('[data-a="next"]').textContent = tourStep === n - 1 ? 'Done' : 'Next';
  try { s.el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (e) { /* old browser */ }
  requestAnimationFrame(() => {
    if (!tourBox) return;
    const r = s.el.getBoundingClientRect();
    const pad = 6;
    const hole = tourBox.querySelector('.tour-hole');
    hole.style.left = (r.left - pad) + 'px';
    hole.style.top = (r.top - pad) + 'px';
    hole.style.width = (r.width + pad * 2) + 'px';
    hole.style.height = (r.height + pad * 2) + 'px';
    /* The card goes where the lit button is not. */
    tourBox.classList.toggle('card-top', r.top + r.height / 2 > innerHeight / 2);
  });
}

function closeTour() {
  if (tourBox) { tourBox.remove(); tourBox = null; }
}

if ($('btnTourAgain')) $('btnTourAgain').onclick = () => {
  if (channelUp) { show('live'); setTimeout(startTour, 120); return; }
  prefSet(TOUR_KEY, '');
  pop('Tour', 'It starts the next time you link up with someone.', 'ok');
};

/* ---------------- peer connection ---------------- */

function newPeer() {
  pc = new RTCPeerConnection({ iceServers: [], iceCandidatePoolSize: 0 });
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
      recovering = false;
      ui.dropBar.hidden = true;
      setPill('linked', 'LINKED');
      goLive();
    } else if (s === 'failed' || s === 'disconnected') {
      setPill('lost', s === 'failed' ? 'LOST' : 'DROPPED');
      /* Say so when the cause is known, instead of a bare LOST. */
      if (s === 'failed') localNetState().then(st => { if (st === 'denied') toast(LNA_BLOCKED, 12000); });
      scheduleRecovery();
    }
  };
  return pc;
}

/* Opus only: smaller SDP, and no chance of falling back to a narrowband codec. */
function preferOpus() {
  try {
    const caps = RTCRtpSender.getCapabilities('audio');
    if (!caps) return;
    const opus = caps.codecs.filter(c => /opus/i.test(c.mimeType));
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
let longRange = false;
function rangeBps() { return longRange ? LONG_BPS : dataSaverOn() ? SAVER_BPS : NORMAL_BPS; }
function setLongRange(on, tell) {
  longRange = on;
  ui.togRange.setAttribute('aria-pressed', String(on));
  if (pc) capBitrate(rangeBps());
  extras.forEach(extraBitrate);
  if (tell) sendAll({ t: 'range', long: on });
}

async function capBitrate(bps) {
  if (!pc) return;
  /* The transceiver's sender, found even while the microphone is released
     and the sender has no track. */
  const sender = audioSender();
  if (!sender || !sender.getParameters) return;
  try {
    const p = sender.getParameters();
    p.encodings = (p.encodings && p.encodings.length) ? p.encodings : [{}];
    p.encodings[0].maxBitrate = bps;
    await sender.setParameters(p);
  } catch (e) { /* not supported here */ }
}

/* On a restart the state still reads 'complete' from the last time for a
   moment, while the new description has no address in it yet. Taking that for
   done sent an empty offer, and relinking never worked (24 December). */
function addressesIn(p) {
  return p.iceGatheringState === 'complete' && /a=candidate:/.test((p.localDescription || {}).sdp || '');
}
function gatheringDone(timeout = 2500) {
  if (addressesIn(pc)) return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', check); resolve(); };
    const check = () => { if (addressesIn(pc)) done(); };
    const t = setTimeout(done, timeout);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

/* ---------------- pairing flow ---------------- */

/* Hosting is symmetric: this phone shows an offer and watches for a code at
   the same time, so both ends can do exactly this and still link up. That is
   what makes standby work - neither phone has to be told which one is
   hosting, and nothing has to be pressed in between. */
async function host(step, hint) {
  try {
    await ensureMic();
  } catch (e) {
    toast(micBlockedText(), 5000);
    return;
  }
  checkLocalNetwork();
  teardownPeer();
  setPill('pairing', step === 'STANDBY' ? 'STANDBY' : 'PAIRING');
  amOfferer = true;
  newPeer();
  wireChannel(pc.createDataChannel('ctl', { ordered: true }));
  micStream.getTracks().forEach(t => pc.addTrack(t, micStream));
  preferOpus();
  await pc.setLocalDescription(await pc.createOffer({ offerToReceiveAudio: true }));
  await gatheringDone();
  standbyCode = await packDesc('O', pc.localDescription.sdp);
  showCode(standbyCode, step, hint, 'Scan full screen instead',
    () => openScanner(step, 'Scan the code the other phone shows.', takeStandby),
    takeStandby, standbyFilter);
  /* The code already carries this phone's address, so a long wait - standby
     can last until the other person comes back - need not hold the
     microphone. A quick pairing finishes well before this. */
  scheduleMicRelease();
}

function createChannel() {
  return host('STEP 1 OF 2',
    'Let the other phone scan this \u2014 or just point the two phones at each other.');
}

/* A page that has been closed takes its code with it: the ICE credentials and
   the DTLS fingerprint died with it, so something fresh has to cross the gap
   and no stored code can stand in. Standby makes that crossing as small as it
   can be. Both ends show a code and both watch through the camera, so you
   point the phones at each other and nothing else happens by hand. */
function standby() {
  return host('STANDBY',
    'Point the two phones at each other. Whichever is ready first waits for the other.');
}

/* Both phones see the other's offer, so they need the same rule for who gives
   way, settled with no exchange at all: the lower-sorting code answers. The
   codes carry random ICE credentials, so they can never tie. */
function standbyFilter(code) {
  if (!standbyCode || code === standbyCode) return false;
  if (code.charAt(2) === 'A') return true;
  return code > standbyCode;
}

async function takeStandby(code) {
  if (String(code).charAt(2) === 'A') return takeAnswer(code);
  /* Giving way: drop this phone's own offer and answer theirs instead. */
  teardownPeer();
  return takeOffer(code);
}

async function joinChannel() {
  try {
    await ensureMic();
  } catch (e) {
    toast(micBlockedText(), 5000);
    return;
  }
  checkLocalNetwork();
  setPill('pairing', 'PAIRING');
  openScanner('STEP 1 OF 2', 'Scan the code on the other phone.', takeOffer);
}

async function takeOffer(code) {
  amOfferer = false;
  const { role, sdp } = await unpackDesc(code);
  if (role !== 'O') throw new Error('That is the wrong code — scan the one from "Create channel".');
  newPeer();
  pc.ondatachannel = ev => wireChannel(ev.channel);
  await pc.setRemoteDescription({ type: 'offer', sdp });
  micStream.getTracks().forEach(t => pc.addTrack(t, micStream));
  preferOpus();
  await pc.setLocalDescription(await pc.createAnswer());
  await gatheringDone();
  const answer = await packDesc('A', pc.localDescription.sdp);
  showCode(answer, 'STEP 2 OF 2', 'Let their phone scan this. You will connect automatically.',
    'Waiting for them…', () => { if (pc.connectionState !== 'connected') toast('Still waiting for them to scan'); });
  scheduleMicRelease();
}

async function takeAnswer(code) {
  const { role, sdp } = await unpackDesc(code);
  if (role !== 'A') throw new Error('That is the wrong code — scan their reply code.');
  /* The reply can be caught from either screen, so show the same thing on
     both rather than leaving the code screen sitting there. */
  ui.camWrap.hidden = true;
  ui.scanStep.textContent = 'CONNECTING';
  ui.scanHint.textContent = 'Linking up…';
  show('scan');
  await pc.setRemoteDescription({ type: 'answer', sdp });
}

function showCode(code, step, hint, nextLabel, onNext, watchHandler, watchFilter) {
  ui.codeStep.textContent = step;
  ui.codeHint.textContent = hint;
  ui.codeText.value = code;
  ui.btnNext.textContent = nextLabel;
  ui.btnNext.onclick = onNext;
  show('code');
  ui.watching.hidden = true;
  requestAnimationFrame(() => {
    try { drawQR(code, ui.qrCanvas); }
    catch (e) { toast('Code too long for a QR — use the text option', 5000); }
  });
  if (watchHandler) watchForAnswer(watchHandler, watchFilter);
}

function drawQR(text, canvas) {
  const qr = qrcode(0, 'L');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 2;
  const total = n + quiet * 2;
  const target = Math.min(canvas.clientWidth || 340, 420);
  const scale = Math.max(2, Math.floor(target * Math.min(window.devicePixelRatio || 1, 3) / total));
  const size = scale * total;
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#000000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    }
  }
}

/* ---------------- scanner ---------------- */

/* Chrome on Android decodes QR natively, so the 130KB decoder is only
   downloaded — and only ever cached — on phones that actually need it. */
async function nativeDetector() {
  if (!('BarcodeDetector' in window)) return null;
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats();
    if (!formats.includes('qr_code')) return null;
    return new window.BarcodeDetector({ formats: ['qr_code'] });
  } catch (e) { return null; }
}

function loadJsQR() {
  if (window.jsQR) return Promise.resolve();
  if (jsqrLoad) return jsqrLoad;
  jsqrLoad = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'vendor/jsQR.min.js';
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
  return jsqrLoad;
}

/* Some phones open the camera for a web page with focus fixed wherever it
   started, so a screen held close stays blurred. Where the browser exposes
   focus control, ask for continuous autofocus, and let a tap on the picture
   force a fresh focus. Where it does not, nothing changes. */
function keepFocusing(stream, videoEl) {
  const track = stream.getVideoTracks()[0];
  let modes = [];
  try { modes = (track.getCapabilities && track.getCapabilities().focusMode) || []; }
  catch (e) { modes = []; }
  const set = mode => track.applyConstraints({ advanced: [{ focusMode: mode }] }).catch(() => {});
  if (modes.includes('continuous')) set('continuous');
  videoEl.onclick = !modes.includes('single-shot') ? null : () => {
    set('single-shot').then(() => setTimeout(() => {
      if (modes.includes('continuous') && track.readyState === 'live') set('continuous');
    }, 1500));
  };
}

/* Asking for the back camera gets whichever one the browser lists first, and
   on the Galaxy S25 Chrome hands over the wide-angle lens, which cannot focus
   on a screen held close. So the scanner offers a switch through the back
   cameras, and keeps the one picked for the rest of this session - in memory
   only, so the next launch starts from the browser's choice again. */
let camChoice = null;

function camConstraints(deviceId) {
  const video = { width: { ideal: 1280 }, height: { ideal: 720 } };
  if (deviceId) video.deviceId = { exact: deviceId };
  else video.facingMode = { ideal: 'environment' };
  return { video };
}

async function backCameras() {
  let devs = [];
  try {
    devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  } catch (e) { devs = []; }
  const back = devs.filter(d => /back|rear|environment/i.test(d.label));
  return back.length >= 2 ? back : devs;
}

function focusModesOf(stream) {
  try {
    const t = stream.getVideoTracks()[0];
    const m = t.getCapabilities && t.getCapabilities().focusMode;
    return Array.isArray(m) ? m : null;
  } catch (e) { return null; }
}

/* On the S25 the camera Chrome opens reports manual focus only, and the next
   back camera reports autofocus and reads at once. So when the browser's pick
   offers focus modes but not autofocus, try the other cameras labelled as
   back ones, in the order listed, and keep the first that autofocuses. A
   browser that reports no focus modes at all is left alone, and so is any
   phone whose cameras are not labelled front and back - a front camera must
   never be picked for this. If none does better, the original is reopened. */
let camEpoch = 0;
async function preferFocusing(stream) {
  const modes = focusModesOf(stream);
  if (!modes || !modes.length || modes.includes('continuous')) return stream;
  let devs = [];
  try {
    devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  } catch (e) { devs = []; }
  const cur = stream.getVideoTracks()[0].getSettings().deviceId;
  const others = devs.filter(d => d.deviceId !== cur && /back|rear|environment/i.test(d.label));
  if (!others.length) return stream;
  stream.getTracks().forEach(t => t.stop());
  for (const d of others) {
    let s = null;
    try { s = await navigator.mediaDevices.getUserMedia(camConstraints(d.deviceId)); }
    catch (e) { s = null; }
    if (!s) continue;
    const m = focusModesOf(s);
    if (m && m.includes('continuous')) { camChoice = d.deviceId; return s; }
    s.getTracks().forEach(t => t.stop());
  }
  try { return await navigator.mediaDevices.getUserMedia(camConstraints(cur)); }
  catch (e) {
    try { return await navigator.mediaDevices.getUserMedia(camConstraints(null)); }
    catch (e2) { return null; }
  }
}

function switchButtonFor(videoEl) {
  return videoEl === ui.cam ? ui.btnCamSwitch : ui.btnCamSwitch2;
}

async function offerSwitch(videoEl) {
  const btn = switchButtonFor(videoEl);
  const list = await backCameras();
  if (!scanning || !scanStream) return;
  btn.hidden = list.length < 2;
  btn.onclick = e => { e.stopPropagation(); switchCamera(videoEl); };
}

let switching = false;
async function switchCamera(videoEl) {
  if (switching || !scanning || !scanStream) return;
  switching = true;
  try {
    const list = await backCameras();
    if (list.length < 2) return;
    const cur = scanStream.getVideoTracks()[0].getSettings().deviceId;
    const at = list.findIndex(d => d.deviceId === cur);
    const next = list[(at + 1) % list.length];
    /* Phones often cannot run two cameras at once, so close this one first. */
    scanStream.getTracks().forEach(t => t.stop());
    let s = null, picked = null;
    try {
      s = await navigator.mediaDevices.getUserMedia(camConstraints(next.deviceId));
      picked = next.deviceId;
    } catch (e) {
      try { s = await navigator.mediaDevices.getUserMedia(camConstraints(camChoice)); }
      catch (e2) { s = null; }
    }
    if (!scanning) { if (s) s.getTracks().forEach(t => t.stop()); return; }
    if (!s) {
      scanStream = null;
      toast('The camera could not be reopened - paste the code instead', 5000);
      return;
    }
    scanStream = s;
    if (picked) camChoice = picked;
    videoEl.srcObject = s;
    await videoEl.play().catch(() => {});
    keepFocusing(s, videoEl);
    if (picked) toast('Camera ' + (list.indexOf(next) + 1) + ' of ' + list.length, 1500);
  } finally {
    switching = false;
  }
}

/* The camera and the decode loop are shared, because the creator watches for
   the reply from the code screen while the joiner scans from the scan screen.
   Only one of those is ever on, so a single stream is enough. */
async function startCamera(videoEl) {
  const epoch = camEpoch;
  const detector = await nativeDetector();
  if (!detector) {
    try { await loadJsQR(); }
    catch (e) { toast('QR reader unavailable - paste the code instead', 5000); }
  }
  if (epoch !== camEpoch) return { ok: false, detector: null, cancelled: true };
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia(camConstraints(camChoice));
  } catch (e) {
    if (!camChoice) return { ok: false, detector: null };
    camChoice = null;
    try { stream = await navigator.mediaDevices.getUserMedia(camConstraints(null)); }
    catch (e2) { return { ok: false, detector: null }; }
  }
  if (!camChoice) stream = await preferFocusing(stream);
  /* The scanner may have been closed while the cameras were being tried. */
  if (epoch !== camEpoch) {
    if (stream) stream.getTracks().forEach(t => t.stop());
    return { ok: false, detector: null, cancelled: true };
  }
  if (!stream) return { ok: false, detector: null };
  scanStream = stream;
  videoEl.srcObject = scanStream;
  await videoEl.play().catch(() => {});
  /* Closed while the picture was starting: stopScanner freed the camera. */
  if (epoch !== camEpoch) return { ok: false, detector: null, cancelled: true };
  keepFocusing(scanStream, videoEl);
  offerSwitch(videoEl);
  scanning = true;
  return { ok: true, detector: detector };
}

/* Paced by a timer rather than requestAnimationFrame. Decoding does not need
   to line up with frames, ten looks a second is plenty, and rAF stops
   entirely whenever the page is not being painted - which would silently
   freeze scanning. */
const SCAN_INTERVAL_MS = 100;

/* A filter lets the loop pass over a code it is not meant to act on - the
   other phone's offer when this one is staying host - and keep looking
   instead of stopping on it. */
function runScanLoop(videoEl, detector, handler, filter) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d', { willReadFrequently: true });
  let busy = false;

  const tick = async () => {
    if (!scanning) return;
    const v = videoEl;
    if (!busy && v.readyState >= 2 && v.videoWidth) {
      busy = true;
      try {
        const side = Math.min(v.videoWidth, v.videoHeight);
        const sz = Math.min(side, 760);
        canvas.width = sz;
        canvas.height = sz;
        g.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2,
                    side, side, 0, 0, sz, sz);
        let text = null;
        if (detector) {
          const codes = await detector.detect(canvas);
          if (codes && codes.length) text = codes[0].rawValue;
        } else if (window.jsQR) {
          const img = g.getImageData(0, 0, sz, sz);
          const found = jsQR(img.data, sz, sz, { inversionAttempts: 'dontInvert' });
          if (found) text = found.data;
        }
        if (text && text.startsWith(PROTO) && (!filter || filter(text))) {
          buzz(30);
          consume(text, handler);
          return;
        }
      } catch (e) { /* skip this frame */ }
      busy = false;
    }
    rafId = setTimeout(tick, SCAN_INTERVAL_MS);
  };
  rafId = setTimeout(tick, 0);
}

/* Watching for the reply from behind the code, so the creator never has to
   press anything between the two scans. There is no way to know the other
   phone has scanned - no channel exists until its answer arrives - so the
   camera simply stays open and waits. */
async function watchForAnswer(handler, filter) {
  const started = await startCamera(ui.codeCam);
  if (!started.ok) { ui.watching.hidden = true; return; }
  ui.watching.hidden = false;
  runScanLoop(ui.codeCam, started.detector, handler, filter);
}

async function openScanner(step, hint, handler) {
  /* The code screen may already be holding the camera. */
  stopScanner();
  ui.scanStep.textContent = step;
  ui.scanHint.textContent = hint;
  ui.camWrap.hidden = false;
  ui.pasteText.value = '';
  ui.btnPaste.onclick = () => consume(ui.pasteText.value, handler);
  show('scan');

  const started = await startCamera(ui.cam);
  if (!started.ok) {
    if (!started.cancelled) toast('Camera blocked — paste the code instead', 5000);
    return;
  }
  runScanLoop(ui.cam, started.detector, handler);
}

function stopScanner() {
  camEpoch++;
  scanning = false;
  clearTimeout(rafId);
  if (scanStream) {
    scanStream.getTracks().forEach(t => t.stop());
    scanStream = null;
  }
  ui.cam.srcObject = null;
  ui.codeCam.srcObject = null;
  ui.watching.hidden = true;
  ui.btnCamSwitch.hidden = ui.btnCamSwitch2.hidden = true;
}

async function consume(code, handler) {
  stopScanner();
  try {
    await handler(String(code).trim());
  } catch (e) {
    pop('That did not work', friendly(e, 'That code could not be used'), 'err');
    show('setup');
    setPill('idle', 'IDLE');
  }
}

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
    'You were in a channel. Return puts this phone on standby \u2014 point the ' +
    'two phones at each other and they link up by themselves.';
  ui.resumeBar.hidden = false;
  ui.btnResume.onclick = () => {
    ui.resumeBar.hidden = true;
    standby().catch(e => toast(e.message || 'Could not start', 5000));
  };
  ui.btnResumeHide.onclick = () => { forgetChannel(); ui.resumeBar.hidden = true; };
}

function goLive() {
  rememberChannel();
  channelUp = true;
  /* The Android app starts its call service on this (android-app/native.js). */
  document.dispatchEvent(new CustomEvent('girgir:channel', { detail: { up: true } }));
  armGuard();
  if (extras.length) afterGroupChange();
  else renderGroup();
  /* Linked: from here the microphone is held for the whole channel when
     staying linked in the background, otherwise only while talking. */
  micPolicy();
  if (!ui.views.live.hidden) return;
  stopScanner();
  show('live');
  firstLinkTip();
  setMode(mode);
  updateTalk();
  updateStatus();
  initVolume();
  initOutput();
  capBitrate(rangeBps());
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

let meterRaf = 0;
function startMeters() {
  const bufA = new Uint8Array(256), bufB = new Uint8Array(256);
  const step = () => {
    if (!ui.views.live.hidden) try {
      if (micAnalyser) {
        const l = live ? levelOf(micAnalyser, bufA) : 0;
        ui.meterYou.style.width = Math.min(100, l * 320) + '%';
      }
      if (remoteAnalyser) {
        const l = levelOf(remoteAnalyser, bufB);
        ui.meterThem.style.width = Math.min(100, l * 320) + '%';
      }
    } catch (e) { /* keep going */ }
    /* Battery saver: the circles' rings move four times a second, not sixty. */
    if (!ui.views.live.hidden && (!saverOn || performance.now() - (step.last || 0) > 250)) {
      step.last = performance.now();
      try { updateRings(); } catch (e) { /* one bad frame must not stop the circles */ }
    }
    meterRaf = requestAnimationFrame(step);
  };
  cancelAnimationFrame(meterRaf);
  meterRaf = requestAnimationFrame(step);
}

async function requestWakeLock() {
  try {
    if (keepAwake && navigator.wakeLock && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) { /* denied or unsupported */ }
}

function hangUp() {
  setLive(false);
  endGroup();
  releaseMic();
  stopHeartbeat();
  stopScanner();
  clearTimeout(standbyTimer);
  cancelAnimationFrame(meterRaf);
  if (dc) { try { dc.close(); } catch (e) {} dc = null; }
  if (pc) { try { pc.close(); } catch (e) {} pc = null; }
  setLongRange(false, false);
  if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
  remoteStream = null;
  remoteAnalyser = null;
  remoteLive = false;
  peerName = '';
  peerAway = false;
  updateNames();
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

/* ---------------- groups ---------------- */

/* More than two phones. The phone that adds someone becomes a hub: each new
   phone links to it with the ordinary two-scan pairing, so the phone joining
   needs nothing new, and the first link carries on exactly as before.

   The hub mixes for every link separately: its own microphone plus every
   other link's incoming voice, never the listener's own, so nobody hears
   themselves back. Morse, pings and long range are passed on the same way.
   A phone that is a member of one hub can be a hub for others; the links
   form a tree, so nothing loops. */
const GROUP_MAX = 5;
const RELAY_TYPES = new Set(['padgift', 'padgot', 'mword', 'mbreak', 'mclear', 'ping', 'note', 'noteoff', 'nbend', 'gbuzz', 'gbz', 'gbzwin', 'gq', 'gans', 'gres', 'gend', 'gset', 'ghi', 'gro', 'gpick', 'gtile', 'gpz', 'gover', 'tg', 'loc', 'txt', 'trep', 'fstart', 'fchunk', 'fend', 'prof', 'avwant', 'avpic', 'fx', 'loop', 'snd', 'sndwant', 'padhit', 'sndkept', 'react', 'sos', 'sosre']);

function cleanList(v) {
  return clipText(cleanText(v), 40, 160).trim();
}

function joinedExtras() { return extras.filter(x => x.joined); }
function primaryUp() { return !!(pc && dc && dc.readyState === 'open'); }
function anyLinkOpen() {
  return primaryUp() || extras.some(x => x.dc && x.dc.readyState === 'open');
}

function sendTo(x, obj) {
  if (x.dc && x.dc.readyState === 'open') {
    try { x.dc.send(JSON.stringify(obj)); return true; } catch (e) { /* closing */ }
  }
  return false;
}
/* How many links took it. */
function sendAll(obj) {
  let n = sendCtl(obj) ? 1 : 0;
  extras.forEach(x => { if (sendTo(x, obj)) n++; });
  return n;
}

/* Passes a message on to every link but the one it came from, naming who
   sent it. A relayed ping gets its own id, so the acks it draws are not
   mistaken for replies to this phone's own pings. */
function relay(from, m) {
  if (m.one) return;
  if (!extras.length) return;
  const out = Object.assign({}, m);
  out.from = cleanList(m.from) || (from === 'p' ? peerName : from.name) || '';
  if (out.t === 'ping') out.id = 'r' + (++relaySeq);
  if (from !== 'p') sendCtl(out);
  extras.forEach(x => { if (x !== from && x.joined) sendTo(x, out); });
}

/* Who is talking, as heard down one link: everyone except that link. */
function talkersFor(skip) {
  const names = [];
  let any = false;
  if (live) { any = true; names.push(myName); }
  if (skip !== 'p' && remoteLive) { any = true; names.push(peerTalker || peerName); }
  extras.forEach(x => {
    if (x !== skip && x.joined && x.live) { any = true; names.push(x.talker || x.name); }
  });
  return { live: any, who: cleanList(names.filter(Boolean).join(', ')) };
}

function sendMicState() {
  if (!extras.length) { sendCtl({ t: 'mic', live }); return; }
  sendCtl(Object.assign({ t: 'mic' }, talkersFor('p')));
  extras.forEach(x => sendTo(x, Object.assign({ t: 'mic' }, talkersFor(x))));
}

/* The status line names whoever is talking when it knows. */
function remoteTalkers() {
  const names = [];
  if (remoteLive) names.push(peerTalker || peerName);
  joinedExtras().forEach(x => { if (x.live) names.push(x.talker || x.name); });
  return { any: remoteLive || joinedExtras().some(x => x.live), who: cleanList(names.filter(Boolean).join(', ')) };
}

function groupCount() {
  return 1 + (primaryUp() ? 1 : 0) + joinedExtras().length;
}
function sendGroup() {
  sendAll({ t: 'group', size: groupCount() });
}

/* ----- circles: one per person, ringed by their voice ----- */

/* With three or more phones the two level bars give way to a circle per
   person: their initial on a colour of their own, and a ring that swells
   with their voice. The hub can measure every voice; members cannot, since
   they get one mixed stream, so the hub sends them the list of people and
   about ten level readings a second. */
const RING_COLORS = ['#e07a5f', '#f2cc8f', '#81b29a', '#7aa5d8', '#c38fd6', '#e9a3b5', '#6cc4c4', '#d4a373'];
let roster = null, lvMap = {}, onSet = new Set(), lvTimer = 0;
const lvBuf = new Uint8Array(256);

/* The first thing a reader sees: a letter in any script, or a whole emoji
   (flags, skin tones and family sequences included). */
function initialOf(name, fallback) {
  const g = graphemes(cleanText(name))[0];
  if (!g) return fallback;
  const up = g.toUpperCase();
  return graphemes(up).length === 1 ? up : g;
}

/* The people to draw, or null when there is no link to draw. */
function circlePeople() {
  if (joinedExtras().length) {
    const list = [{ id: 'h', name: myName, me: true }];
    if (primaryUp()) list.push({ id: 'p', name: peerName });
    joinedExtras().forEach(x => list.push({ id: 'x' + x.id, name: x.name, x, away: !!x.away }));
    return list;
  }
  if (roster && roster.people.length >= 3) {
    return roster.people.map(p => ({ id: p.id, name: p.name, me: p.id === roster.you }));
  }
  /* Two phones: you first on each screen, but colours by role - the phone
     that created the channel takes the first colour - so both phones agree
     on who is which colour. */
  if (pc) {
    return [
      { id: 'me', name: myName, me: true, ci: amOfferer ? 0 : 1 },
      { id: 'them', name: peerName, ci: amOfferer ? 1 : 0 }
    ];
  }
  return null;
}

/* Levels as the hub measures them, 0 to 1, and who has their mic open. */
function hubLevels() {
  const lv = {}, on = [];
  const read = an => an ? Math.min(1, levelOf(an, lvBuf) * 4) : 0;
  lv.h = live ? read(micAnalyser) : 0;
  if (live) on.push('h');
  if (primaryUp()) { lv.p = read(hub && hub.pAn); if (remoteLive) on.push('p'); }
  joinedExtras().forEach(x => { lv['x' + x.id] = read(x.an); if (x.live) on.push('x' + x.id); });
  return { lv, on };
}

function sendRoster() {
  if (!hub && !extras.length) {
    /* Back to two phones: tell the one left, so it drops its circles. */
    sendCtl({ t: 'roster', you: 'p', people: [] });
    return;
  }
  const people = [{ id: 'h', name: myName }];
  if (primaryUp()) people.push({ id: 'p', name: peerName });
  joinedExtras().forEach(x => people.push({ id: 'x' + x.id, name: x.name }));
  sendCtl({ t: 'roster', you: 'p', people });
  joinedExtras().forEach(x => sendTo(x, { t: 'roster', you: 'x' + x.id, people }));
}

function startLevels() {
  if (lvTimer) return;
  lvTimer = setInterval(() => {
    if (!joinedExtras().length) { stopLevels(); return; }
    const { lv, on } = hubLevels();
    const l = {};
    Object.keys(lv).forEach(k => { l[k] = Math.round(lv[k] * 100); });
    sendAll({ t: 'lv', l, on });
  }, 100);
}
function stopLevels() { clearInterval(lvTimer); lvTimer = 0; }

function takeRoster(m) {
  const people = Array.isArray(m.people) ? m.people.slice(0, 12).map(p => ({
    id: String(p && p.id || '').slice(0, 8), name: cleanName(p && p.name)
  })) : [];
  roster = people.length >= 3 ? { you: String(m.you || '').slice(0, 8), people } : null;
  if (!roster) { lvMap = {}; onSet = new Set(); }
  renderGroup();
}

function takeLevels(m) {
  lvMap = (m.l && typeof m.l === 'object') ? m.l : {};
  onSet = new Set(Array.isArray(m.on) ? m.on.map(String) : []);
}

/* ----- The call screen as one picture (Wi-Fi 0.99, 5G 0.46) -----
   Every phone shows the same call screen, scaled: the circles, the link
   line and the console shrink together (--ck, CSS zoom) until Pulse has
   the share of the height it has on the owner's phone (about 35%), and
   never more than the width allows. Taller phones keep full size and give
   Pulse the rest. Measured, not polled: when the view changes size. */
var CALL_SHARE = 0.355, callFitK = 1, bandK = 1;
/* The two bars keep one size on every screen of a call (owner, 28 December).
   The size comes from the phone; a keyboard that shortens the page (the
   Android app) does not change it, so it waits while someone types. */
var barHold = 0;
function barSize() {
  const b = document.body, m = q => matchMedia(q).matches;
  if (b.classList.contains('typing') || Date.now() < barHold) return;
  const s = m('(max-width: 379px), (max-height: 700px), (orientation: portrait) and (min-width: 600px) and (min-aspect-ratio: 4/5) and (max-width: 900px)');
  b.classList.toggle('bar-s', s);
  b.classList.toggle('bar-t', m('(min-width: 600px) and (max-aspect-ratio: 4/5)'));
  b.classList.toggle('bar-l', !s && m('(min-width: 600px) and (max-aspect-ratio: 4/5), (orientation: landscape) and (min-width: 900px) and (min-height: 561px)'));
}
barSize();
addEventListener('resize', barSize);
function callFit() {
  const v = ui.views && ui.views.live, st = $('stage');
  if (!v || v.hidden || !st) return;
  if (v.classList.contains('morse-on') || document.body.classList.contains('typing') || Date.now() < barHold) return;
  const root = document.documentElement;
  /* The band follows the phone's width only: one size on every screen. */
  const bk = Math.floor(Math.min(1, innerWidth / 411) * 50) / 50;
  if (bk !== bandK) { bandK = bk; root.style.setProperty('--bk', String(bk)); circleFold(); }
  if (innerWidth > innerHeight && innerHeight <= 560) {
    if (callFitK !== 1) { callFitK = 1; root.style.removeProperty('--ck'); circleFold(); }
    return;
  }
  const els = ['.linkline', '.console'].map(s => v.querySelector(s)).filter(e => e && e.offsetParent !== null);
  const T = els.reduce((s, e) => s + e.getBoundingClientRect().height, 0);
  if (!T) return;
  const T1 = T / callFitK;
  const P = st.getBoundingClientRect().height - Math.max(0, v.scrollHeight - v.clientHeight);
  let k = (P + T - CALL_SHARE * v.clientHeight) / T1;
  k = Math.max(0.6, Math.min(1, innerWidth / 411, k));
  k = Math.floor(k * 50) / 50;
  if (k === callFitK) return;
  callFitK = k;
  if (k === 1) root.style.removeProperty('--ck'); else root.style.setProperty('--ck', String(k));
  circleFold();
}
if (window.ResizeObserver && ui.views && ui.views.live) {
  let fitRaf = 0;
  new ResizeObserver(() => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(callFit); }).observe(ui.views.live);
}
/* The Morse screen stands still like the others (owner, 28 December): the key
   and its letters are sized to the room there is, so nothing is left to
   scroll. Where the key has a column of its own the styles already fit it. */
function morseFit() {
  const v = ui.views && ui.views.live, k = ui.callKeyer;
  if (!v || !k || v.hidden || k.hidden || !v.classList.contains('clean')) return;
  k.style.zoom = '';
  v.scrollTop = 0;
  if (getComputedStyle(v).display === 'grid') return;
  const base = parseFloat(getComputedStyle(k).zoom) || 1;
  let z = 1;
  for (let i = 0; i < 3; i++) {
    const over = v.scrollHeight - v.clientHeight, h = k.getBoundingClientRect().height;
    if (over <= 0 || !h) break;
    z = Math.max(0.55, z * (h - over - 1) / h);
    k.style.zoom = String(Math.floor(base * z * 100) / 100);
  }
}
if (window.ResizeObserver && ui.views && ui.views.live) {
  let morseRaf = 0;
  new ResizeObserver(() => { cancelAnimationFrame(morseRaf); morseRaf = requestAnimationFrame(morseFit); }).observe(ui.views.live);
}
/* A list of saved things shows its first few (the one in use first) and
   "+N more" to open the rest (0.99 / 0.46). */
function listFold(list, n) {
  const cur = list.querySelector(':scope > .current');
  if (cur && cur !== list.firstElementChild) list.prepend(cur);
  const old = list.querySelector(':scope > .list-more');
  if (old) old.remove();
  const rows = [...list.children];
  const open = list.dataset.open === "1";
  rows.forEach((r, i) => r.classList.toggle('fold-hide', !open && i >= n));
  if (rows.length <= n) return;
  const b = document.createElement('button');
  b.className = 'list-more';
  b.textContent = open ? 'Show less' : '+' + (rows.length - n) + ' more';
  b.setAttribute('aria-expanded', String(open));
  b.onclick = () => { list.dataset.open = open ? "" : "1"; listFold(list, n); };
  list.append(b);
}

/* Not here yet: a hollow, dashed circle; its three dots move while you are alone. */
function waitSeat(d, face) {
  const dots = document.createElement('span');
  dots.className = 'pp-dots';
  dots.setAttribute('aria-hidden', 'true');
  dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  d.classList.add('wait');
  face.append(dots);
}
function renderGroup() {
  if (gdDrawLater()) return;
  gdDrawT = 0;
  requestAnimationFrame(paintBand);
  const row = ui.groupRow;
  const list = circlePeople();
  row.hidden = !list;
  ui.meters.hidden = !!list;
  row.innerHTML = '';
  updateNames();
  const viewBtn = $('btnPeopleView');
  if (viewBtn) viewBtn.hidden = true;
  if (!list) return;
  /* One fixed box: the circles shrink as people join, so up to 20 fit
     without scrolling; more scroll inside it. Or a list, if chosen. */
  const n = list.length;
  row.classList.toggle('duo', n === 2);
  row.dataset.size = n <= 2 ? 'xl' : n <= 4 ? 'l' : n <= 10 ? 'm' : 's';
  /* The list view is off for now (owner): circles only. */
  const asList = false;
  row.classList.toggle('as-list', asList);
  if (viewBtn) {
    viewBtn.setAttribute('aria-pressed', String(asList));
    viewBtn.setAttribute('aria-label', asList ? 'Show people as circles' : 'Show people as a list');
  }
  list.forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'pp' + (p.me ? ' me' : '');
    d.dataset.id = p.id;
    /* By place in the hub's list, which every phone gets in the same order:
       the same colour for a person on every screen, and no two alike. */
    d.style.setProperty('--c', RING_COLORS[(p.ci != null ? p.ci : i) % RING_COLORS.length]);
    const label = p.me ? (p.name ? p.name + ' (me)' : 'You')
      : (p.name || (list.length === 2 ? 'Them' : 'Phone ' + (i + 1)));
    const ring = document.createElement('span');
    ring.className = 'pp-ring';
    const face = document.createElement('span');
    face.className = 'pp-face';
    avPaint(d, face, p, initialOf(p.name, p.me ? 'Y' : list.length === 2 ? 'T' : String(i + 1)));
    const name = document.createElement('span');
    name.className = 'pp-name';
    /* In its own font and direction, sized to fit; yours is always the first circle. */
    const nf = nameFontOf(p), said = p.name || (p.me ? 'You' : label);
    nameInto(name, said, nf);
    const st = document.createElement('span');
    st.className = 'pp-st';
    /* While they talk, their name turns into a pill with bars that follow the voice
       (owner, 28 December: "inside avatar's box ... as texts or live shapes"). */
    const lit = document.createElement('span'), says = document.createElement('span');
    lit.className = 'pp-live';
    lit.setAttribute('aria-hidden', 'true');
    says.className = 'nl';
    /* A long name takes the bars' place; the ring still shows the voice. */
    if (p.me) nameInto(says, 'Live', 'clean', 36);
    else if (nameInto(says, said, nf, 36).cut) { nameInto(says, said, nf, 60, 0.9); lit.classList.add('nobars'); }
    lit.append(document.createElement('i'), document.createElement('i'), document.createElement('i'), says);
    d.append(ring, face, name, st, lit);
    if (p.member && !p.x) waitSeat(d, face);
    d.setAttribute('aria-label', label);
    if (typeof circleBadges === 'function') circleBadges(d, p);
    setTimeout(paintReplayBadges, 0);
    if (p.x) {
      const b = document.createElement('button');
      b.className = 'pp-x';
      b.textContent = '×';
      b.setAttribute('aria-label', 'Remove ' + label + ' from the channel');
      b.onclick = () => removeExtra(p.x);
      d.append(b);
    }
    row.append(d);
  });
  /* Nobody known yet: an empty seat beside yours. */
  if (n === 1 && list[0].me) {
    const d = document.createElement('div'), face = document.createElement('span'), name = document.createElement('span');
    d.className = 'pp seat';
    d.dataset.id = 'seat';
    face.className = 'pp-face';
    name.className = 'pp-name';
    nameInto(name, 'Waiting', 'clean');
    d.append(face, name);
    waitSeat(d, face);
    row.append(d);
  }
  row.classList.toggle('roll', !!window.girgirNativeVoice);
  circleFold();
  requestAnimationFrame(callFit);
}

const PEOPLE_VIEW_KEY = 'girgir-people-view';
if ($('btnPeopleView')) $('btnPeopleView').onclick = () => {
  prefSet(PEOPLE_VIEW_KEY, prefGet(PEOPLE_VIEW_KEY, 'circles') === 'list' ? 'circles' : 'list');
  renderGroup();
};

/* Whether anyone else is linked right now (the floating talk button shows
   only then): checked every 2 s while a channel is open. */
let linkedTold = null, linkedTimer = 0;
function tellLinked() {
  const on = !!(primaryUp() || joinedExtras().length);
  if (on === linkedTold) return;
  linkedTold = on;
  document.dispatchEvent(new CustomEvent('girgir:linked', { detail: { on } }));
}
document.addEventListener('girgir:channel', ev => {
  clearInterval(linkedTimer);
  if (ev.detail && ev.detail.up) { linkedTimer = setInterval(tellLinked, 2000); tellLinked(); return; }
  linkedTold = false;
  document.dispatchEvent(new CustomEvent('girgir:linked', { detail: { on: false } }));
});

/* Called from the meter loop, about sixty times a second. */
/* The tab behind Talk (owner, 28 December: "appear when needed or active, also make it
   dynamic to indicate active voice input"): up while this microphone is open or someone
   talks, amber for you and teal for them, its bars the real level, the newest in the
   middle. Flat bars with the microphone open: it is not hearing you. */
var voiceTabS = { who: '', off: 0, at: 0, me: 0, bars: [0, 0, 0] };
function voiceTab(me, them, theyTalk) {
  const b = $('cdPulse'), s = voiceTabS, now = performance.now();
  if (!b) return;
  /* The louder of the two; it changes hands only after a short quiet. */
  if (live && me > 0.08) s.me = now;
  const who = live && (!theyTalk || now - s.me < 900) ? 'me' : theyTalk ? 'them' : '';
  if (who) s.off = now + (who === 'me' ? 700 : 3500);
  const show = who || (now < s.off && channelUp ? s.who : '');
  if (show !== s.who) { s.who = show; b.dataset.who = show; b.classList.toggle('up', !!show); }
  if (!show || now - s.at < 55) return;
  s.at = now;
  const lv = who === 'me' ? me : who ? them : 0;
  s.bars = [Math.max(lv, s.bars[0] * 0.55), s.bars[0], s.bars[1]];
  [2, 1, 0, 1, 2].forEach((k, i) => { b.children[i].style.transform = 'scaleY(' + (0.16 + 0.84 * Math.pow(Math.min(1, s.bars[k]), 0.6)).toFixed(2) + ')'; });
  /* The app's own voice engine keeps the levels to itself: the bars just roll. */
  b.classList.toggle('roll', !!who && !!window.girgirNativeVoice);
}
function updateRings() {
  bandSay();
  if (ui.groupRow.hidden) { voiceTab(0, 0, false); return; }
  let meLv = 0, themLv = 0, theyTalk = false;
  const isHub = joinedExtras().length > 0;
  const mine = isHub ? hubLevels() : null;
  ui.groupRow.querySelectorAll('.pp').forEach(d => {
    const id = d.dataset.id;
    let lv, on;
    if (d.classList.contains('me')) {
      lv = live && micAnalyser ? Math.min(1, levelOf(micAnalyser, lvBuf) * 4) : 0;
      on = live;
    } else if (mine) {
      lv = mine.lv[id] || 0;
      on = mine.on.includes(id);
    } else if (id === 'them') {
      lv = remoteAnalyser ? Math.min(1, levelOf(remoteAnalyser, lvBuf) * 4) : 0;
      on = remoteLive;
    } else {
      lv = (lvMap[id] || 0) / 100;
      on = onSet.has(id);
    }
    d.style.setProperty('--lv', lv.toFixed(2));
    d.classList.toggle('talking', on);
    if (on) circleTalk(d);
    if (d.classList.contains('me')) meLv = lv; else if (on) { theyTalk = true; themLv = Math.max(themLv, lv); }
  });
  voiceTab(meLv, themLv, theyTalk);
}

/* ----- Circles: the most important in one fixed row, the rest when the
   row is opened (Wi-Fi 0.99, 5G 0.46) -----
   The row never scrolls or shrinks. As many circles as fit are shown:
   yours first, then whoever talked last; the last place becomes "+N", which
   opens the whole group over the console. Someone hidden who starts talking
   takes the place of whoever has been quiet longest (never yours), so the
   row changes only when it has to. */
var circleAt = {};
var circleShown = [], circlesOpen = false;
function circleSlots(row) {
  const w = row.clientWidth || (row.parentNode && row.parentNode.clientWidth) || 360;
  /* The bell keeps its own place at the end of the row. */
  const bell = $('btnBandPing');
  return Math.max(3, Math.floor((w - (bell && !bell.hidden ? 78 : 24) + 8) / 70));
}
function circlesClose() {
  circlesOpen = false;
  const box = ui.groupRow && ui.groupRow.closest('.people-box');
  if (box) box.classList.remove('open');
  document.removeEventListener('pointerdown', circlesAway, true);
}
function circlesAway(e) {
  if (e.target.closest && e.target.closest('.people-box')) return;
  circlesClose(); circleFold();
}
function circlesOpenSet(on) {
  if (!on) { circlesClose(); circleFold(); return; }
  circlesOpen = true;
  const box = ui.groupRow && ui.groupRow.closest('.people-box');
  if (box) box.classList.add('open');
  setTimeout(() => { if (circlesOpen) document.addEventListener('pointerdown', circlesAway, true); }, 0);
  circleFold();
}
function circleFold() {
  const row = ui.groupRow;
  if (!row) return;
  const all = [...row.querySelectorAll(':scope > .pp')];
  let more = row.querySelector(':scope > .pp-more');
  const k = circleSlots(row);
  const fits = all.length <= k;
  const room = fits ? all.length : k - 1;
  const ids = all.map(d => d.dataset.id);
  const now = Date.now();
  ids.forEach(id => { if (!circleAt[id]) circleAt[id] = now; });
  let keep = circleShown.filter(id => ids.includes(id));
  const me = all.find(d => d.classList.contains('me'));
  if (me) keep = [me.dataset.id].concat(keep.filter(id => id !== me.dataset.id));
  const rest = ids.filter(id => !keep.includes(id)).sort((a, b) => (circleAt[b] || 0) - (circleAt[a] || 0));
  keep = keep.concat(rest).slice(0, room);
  circleShown = keep;
  /* Opened: you first, then whoever talked or joined last. */
  const byNew = ids.filter(id => !me || id !== me.dataset.id).sort((a, b) => (circleAt[b] || 0) - (circleAt[a] || 0));
  all.forEach(d => {
    const i = keep.indexOf(d.dataset.id);
    d.classList.toggle('folded', i < 0);
    d.style.order = circlesOpen ? (d === me ? 0 : 1 + byNew.indexOf(d.dataset.id)) : i < 0 ? 100 : i;
  });
  if (fits) { if (more) more.remove(); if (circlesOpen) circlesClose(); return; }
  if (!more) {
    more = document.createElement('button');
    more.className = 'pp-more';
    more.onclick = e => { e.stopPropagation(); circlesOpenSet(!circlesOpen); };
    row.append(more);
  }
  more.style.order = circlesOpen ? 200 : 99;
  more.innerHTML = '';
  const face = document.createElement('span');
  face.className = 'pm-face';
  face.textContent = circlesOpen ? '\u25B4' : '+' + (all.length - room);
  const name = document.createElement('span');
  name.className = 'pm-name';
  nameInto(name, circlesOpen ? 'Less' : 'All ' + all.length, 'clean');
  more.append(face, name);
  more.setAttribute('aria-expanded', String(circlesOpen));
  more.setAttribute('aria-label', circlesOpen ? 'Show fewer people' : 'Show all ' + all.length + ' people');
}
function circleTalk(d) {
  const id = d.dataset.id;
  circleAt[id] = Date.now();
  if (circlesOpen || !d.classList.contains('folded')) return;
  const row = ui.groupRow;
  const quiet = circleShown.filter(x => {
    const e = [...row.querySelectorAll(':scope > .pp')].find(n => n.dataset.id === x);
    return e && !e.classList.contains('me') && !e.classList.contains('talking');
  });
  if (!quiet.length) return;
  quiet.sort((a, b) => (circleAt[a] || 0) - (circleAt[b] || 0));
  circleShown[circleShown.indexOf(quiet[0])] = id;
  circleFold();
}
window.addEventListener('resize', () => { if (ui.groupRow && !ui.groupRow.hidden) circleFold(); });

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
    inputs.forEach(i => { if (i.key !== o.key) i.node.connect(o.dest); });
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
  const sender = x.pc.getSenders().find(s => s.track && s.track.kind === 'audio');
  if (!sender || !sender.getParameters) return;
  try {
    const p = sender.getParameters();
    p.encodings = (p.encodings && p.encodings.length) ? p.encodings : [{}];
    p.encodings[0].maxBitrate = rangeBps();
    sender.setParameters(p).catch(() => {});
  } catch (e) { /* not supported here */ }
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

function gathered(p, timeout = 2500) {
  if (addressesIn(p)) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => { clearTimeout(t); p.removeEventListener('icegatheringstatechange', check); resolve(); };
    const check = () => { if (addressesIn(p)) finish(); };
    const t = setTimeout(finish, timeout);
    p.addEventListener('icegatheringstatechange', check);
  });
}

function opusOnly(p) {
  try {
    const caps = RTCRtpSender.getCapabilities('audio');
    const opus = caps ? caps.codecs.filter(c => /opus/i.test(c.mimeType)) : [];
    if (!opus.length) return;
    p.getTransceivers().forEach(t => { if (t.setCodecPreferences) t.setCodecPreferences(opus); });
  } catch (e) { /* not supported here */ }
}

function makeExtra(offerer) {
  const ctx = audio();
  const p = new RTCPeerConnection({ iceServers: [], iceCandidatePoolSize: 0 });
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
      sendMicState();
      renderGroup();
    }
    else if (m.t === 'name') { x.name = cleanName(m.name); renderGroup(); sendRoster(); }
    else if (m.t === 'hb') sendTo(x, { t: 'hbr', ts: m.ts });
    else if (m.t === 'away' || m.t === 'back') {
      x.away = m.t === 'away';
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
    else if (m.t === 'fstart' || m.t === 'fchunk' || m.t === 'fend') takeFile(m, who);
    else if (m.t === 'prof') takeProfile(m, 'x' + x.id);
    else if (m.t === 'avwant' || m.t === 'avpic') avMsg(m);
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
        toast(who + (on ? ' turned on long range' : ' turned long range off'), 3000);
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
    stageShow('morse', true);
    /* The tones themselves announce it; the toast, for when the keyer is
       closed, waits until the word is whole so it does not give it away. */
    callKeyer.addWord(w, 'them', {
      onStart: () => buzz(30),
      onDone: () => { if (ui.callKeyer.hidden) toast(who + ' keyed: ' + w, 4000); }
    });
  }
  else if (m.t === 'mbreak') {
    if (callKeyer.addBreak('them') && ui.callKeyer.hidden) {
      toast(who + ' started a new sentence (BT)', 3000);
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
    x.dropTimer = setTimeout(() => {
      if (x.pc.connectionState === 'connected') return;
      restartExtra(x);
      x.dropTimer = setTimeout(() => {
        if (x.pc.connectionState !== 'connected') dropExtra(x, 'dropped out');
      }, 10000);
    }, 2000);
  } else if (s === 'failed') {
    if (x.joined) dropExtra(x, 'dropped out');
    else if (adding === x) { toast('Could not link to the new phone. Same Wi-Fi? Try again.', 6000); cancelAdd(); }
  }
}

async function restartExtra(x) {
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
  if (!pc && !extras.length && channelUp && !ui.views.live.hidden) {
    ui.dropText.textContent = 'Everyone has left. Going on standby \u2014 point two phones at each other, or tap End.';
    ui.dropBar.hidden = false;
    setPill('lost', 'ALONE');
    clearTimeout(standbyTimer);
    standbyTimer = setTimeout(() => {
      if (!pc && !extras.length && !ui.views.live.hidden) standby().catch(() => {});
    }, 2500);
  }
}

function dropExtra(x, why) {
  if (!extras.includes(x)) return;
  closeExtra(x);
  toast((x.name || 'A phone') + ' ' + why, 4000);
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
  x.lastHeard = Date.now();
  if (adding === x) finishAdd();
  extraBitrate(x);
  startHubBeat();
  /* The name comes over the data channel a moment after the link. */
  afterGroupChange();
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
      ui.scanStep.textContent = 'ADDING';
      ui.scanHint.textContent = 'Linking up…';
      show('scan');
      await x.pc.setRemoteDescription({ type: 'answer', sdp });
      return;
    }
    /* Their offer: answer it instead of our own. */
    closeExtra(x);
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
  toast((name || 'A phone') + ' left the channel', 4000);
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

/* ---------------- leaving guard ---------------- */

/* A closed page cannot get its link back without a fresh code swap, so while
   a channel is up - linked, or on standby after a drop - leaving has to be a
   choice. The back gesture pops a placeholder history entry instead of
   leaving, and asks; closing or reloading gets the browser's own "Leave
   site?" check. iOS ignores the latter, so there only the back swipe is
   caught. Nothing is stored: the placeholder lives in this page's history. */
let channelUp = false, guardArmed = false;

function armGuard() {
  if (guardArmed) return;
  try { history.pushState({ girgir: 'channel' }, ''); guardArmed = true; }
  catch (e) { guardArmed = false; }
}

function disarmGuard() {
  channelUp = false;
  document.dispatchEvent(new CustomEvent('girgir:channel', { detail: { up: false } }));
  if (guardArmed) {
    guardArmed = false;
    /* Take the placeholder back off, so the next back press leaves as usual.
       The popstate this causes finds the guard disarmed and does nothing. */
    try { if (history.state && history.state.girgir === 'channel') history.back(); }
    catch (e) { /* ignore */ }
  }
}

window.addEventListener('popstate', () => {
  if (!guardArmed) return;
  guardArmed = false;
  if (!channelUp) return;
  if (!ui.views.help.hidden) { show(helpReturn); armGuard(); return; }
  if (adding) { cancelAdd(); armGuard(); return; }
  if (window.confirm('Leave the channel? The link ends, and getting back means pairing again.')) {
    hangUp();
  } else {
    armGuard();
  }
});

window.addEventListener('beforeunload', ev => {
  if (!channelUp) return;
  ev.preventDefault();
  ev.returnValue = '';
});

/* ---------------- local network permission ---------------- */

/* Android 17 keeps an app off the local network unless it holds the "nearby
   devices" permission, and Chrome is adding a matching per-site "local
   network" permission. A web page cannot grant either one; it can only ask,
   the way it asks for the microphone. Chrome asks when a page makes a request
   marked as bound for the local network, so this makes one such request - to
   this phone's own Wi-Fi address, where nothing is listening - purely to bring
   the question up. A browser without the permission ignores the marking and
   the request simply fails, which costs nothing. */
const LNA_NAMES = ['local-network', 'local-network-access'];
let lnaAsked = false;

async function localNetState() {
  if (!navigator.permissions || !navigator.permissions.query) return 'unknown';
  for (const name of LNA_NAMES) {
    try { return (await navigator.permissions.query({ name })).state; } catch (e) { /* not this name */ }
  }
  return 'unknown';
}

/* The phone's own private IPv4 address, read from a throwaway connection.
   With the microphone allowed, browsers show the real address rather than a
   .local name. */
async function ownPrivateAddr() {
  let probe;
  try {
    probe = new RTCPeerConnection({ iceServers: [] });
    probe.createDataChannel('probe');
    const found = new Promise(resolve => {
      probe.onicecandidate = ev => {
        if (!ev.candidate) { resolve(''); return; }
        const m = / (\d+\.\d+\.\d+\.\d+) \d+ typ host/.exec(ev.candidate.candidate);
        if (m && isLocalAddr(m[1])) resolve(m[1]);
      };
      setTimeout(() => resolve(''), 2000);
    });
    await probe.setLocalDescription(await probe.createOffer());
    return await found;
  } catch (e) {
    return '';
  } finally {
    try { probe && probe.close(); } catch (e) {}
  }
}

async function askLocalNetwork() {
  const state = await localNetState();
  if (state === 'granted' || state === 'denied' || lnaAsked) return state;
  lnaAsked = true;
  const ip = await ownPrivateAddr();
  if (ip) {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 30000);
    try {
      await fetch('http://' + ip + '/', {
        targetAddressSpace: 'local', mode: 'no-cors', cache: 'no-store', signal: stop.signal
      });
    } catch (e) { /* nothing listens there; only the question mattered */ }
    clearTimeout(t);
  }
  return localNetState();
}

const LNA_BLOCKED = 'Could not reach the other phone, and this site’s "Local network" ' +
  'permission is off. Allow it in the browser’s site settings, then pair again.';

/* Asked alongside the microphone, without holding pairing up: the code can
   be shown and scanned while the question is on screen. A "denied" is not
   reported here - some browsers connect with it off - only once a
   connection has actually failed. */
function checkLocalNetwork() {
  askLocalNetwork().catch(() => {});
}

/* ---------------- morse ---------------- */

/* The full international chart, plus the handful of marks that are not ITU
   but that every chart prints anyway (! & _ $). Each pattern is unique, so a
   pattern always names exactly one character. */
const MORSE_GROUPS = [
  ['Letters', {
    A: '.-',    B: '-...',  C: '-.-.',  D: '-..',   E: '.',     F: '..-.',
    G: '--.',   H: '....',  I: '..',    J: '.---',  K: '-.-',   L: '.-..',
    M: '--',    N: '-.',    O: '---',   P: '.--.',  Q: '--.-',  R: '.-.',
    S: '...',   T: '-',     U: '..-',   V: '...-',  W: '.--',   X: '-..-',
    Y: '-.--',  Z: '--..'
  }],
  ['Numbers', {
    '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
    '6': '-....', '7': '--...', '8': '---..', '9': '----.', '0': '-----'
  }],
  ['Punctuation', {
    '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
    '/': '-..-.',  '(': '-.--.',  ')': '-.--.-', '&': '.-...',  ':': '---...',
    ';': '-.-.-.', '=': '-...-',  '+': '.-.-.',  '-': '-....-', '_': '..--.-',
    '"': '.-..-.', '$': '...-..-', '@': '.--.-.',
    /* Not in standard Morse: added here so <3 can be sent. A mirrored pair,
       on patterns nothing else uses. */
    '<': '-.-..', '>': '..-.-'
  }]
];
const MORSE = Object.assign({}, ...MORSE_GROUPS.map(g => g[1]));

/* Real Morse puts a dash at three dots and a letter gap at three. These keep
   that ratio around a deliberately slow 260 ms dot, which is about as fast as
   a thumb can be accurate. */
const DOT_MAX = 260;
const LETTER_GAP = 820;
/* After a character lands, this much more quiet finishes the word: about
   two and a half seconds of silence in all, the long gap Morse already
   uses between words. Off, a word only goes on Send word. */
const WORD_GAP = 1600;
let autoSpace = true;
/* BT, the prosign for a break in thought. Keyed on its own it starts a new
   sentence; inside a word it stays '='. */
const BT = '-...-';

function morseLetter(syms) {
  for (const k in MORSE) if (MORSE[k] === syms) return k;
  return '';
}

function morseCandidates(prefix, pool) {
  return pool.filter(k => MORSE[k].indexOf(prefix) === 0);
}

function morsePretty(syms) {
  return syms.replace(/\./g, '·').replace(/-/g, '–');
}

/* For running text, where letter-spacing does not apply: a thin space keeps
   two dashes from merging into one long line. */
function morseSpaced(syms) {
  return morsePretty(syms).split('').join('\u2009');
}

let keyOsc = null, keyGain = null;

/* Held down, so it lasts exactly as long as the thumb does - that is the
   whole point of a key. */
function keyToneOn() {
  const ctx = audio();
  if (!ctx) return;
  keyToneOff();
  keyOsc = ctx.createOscillator();
  keyGain = ctx.createGain();
  keyOsc.type = 'sine';
  keyOsc.frequency.value = 620;
  keyGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  keyGain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.008);
  keyOsc.connect(keyGain).connect(ctx.destination);
  keyOsc.start();
}

function keyToneOff() {
  if (feelKeys()) buzz(0);
  if (!keyOsc) return;
  const o = keyOsc, g = keyGain;
  keyOsc = keyGain = null;
  const ctx = audio();
  if (!ctx) return;
  try {
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.02);
    o.stop(ctx.currentTime + 0.06);
  } catch (e) { /* already stopped */ }
}

/* A whole character at a steady speed, which is the only way the rhythm of a
   letter ever becomes recognisable. */
function playMorseCode(code) {
  playMorsePatterns([code]);
}

function playMorsePatterns(codes) {
  const ctx = audio();
  if (!ctx) return;
  const unit = 0.09;
  let t = ctx.currentTime + 0.06;
  codes.forEach((code, i) => {
  if (i) t += unit * 2;
  for (const sym of code) {
    const dur = sym === '-' ? unit * 3 : unit;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 620;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
    g.gain.setValueAtTime(0.12, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
    t += dur + unit;
  }
  });
}

/* ---- live playback: letters arrive the way they would on the air ----
   Each letter starts as a blur when its tone starts, sharpens while the dots
   and dashes play, and lands clear only when its last tone ends. That leaves
   the listener the length of the letter to guess it by ear. Characters go at
   the usual speed with an extra beat between them, so each clear letter can
   be read before the next one starts (spaced the way learners are taught). */
const TX_UNIT = 0.09;      // one dot, in seconds
const TX_LETTER_GAP = 4;   // units between letters (3 on the air)
const TX_WORD_GAP = 8;     // units between words (7 on the air)
let txQueue = [], txCur = null, txRaf = 0;

function txTone(ctx, t, dur) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = 620;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
  g.gain.setValueAtTime(0.12, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
  return g;
}

/* Words are buttons holding one span per letter, so each can be revealed on
   its own. Screen readers get the word whole, once. */
function txFill(node, text) {
  node.textContent = '';
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'tx-ch';
    s.textContent = ch;
    s.setAttribute('aria-hidden', 'true');
    node.append(s);
  }
}
function txItem(node, text) {
  const spans = node.querySelectorAll('.tx-ch');
  return { node, letters: [...text].map((ch, i) => ({ el: spans[i] || node, code: MORSE[ch] || '' })) };
}

/* A job is a run of words (and BT marks) played back to back.
   'in' jobs are what the other phone keyed: the letters grow out of nothing.
   're' jobs are replays: the word keeps its place and refills letter by
   letter. A replay never holds up incoming Morse. */
function txPlay(job) {
  job.oscs = [];
  if (job.kind === 're') txQueue = txQueue.filter(j => j.kind !== 're');
  if (txCur && txCur.kind === 're') txStop(txCur);
  txQueue.push(job);
  if (!txCur) txNext();
}

function txNext() {
  txCur = null;
  const j = txQueue.shift();
  if (j) txStart(j);
}

function txStart(job) {
  txCur = job;
  const ctx = audio();
  /* A context not yet allowed to run has a frozen clock; go by the page
     clock then, silently, rather than not at all. */
  const live = ctx && ctx.state === 'running' ? ctx : null;
  job.now = live ? () => live.currentTime : () => performance.now() / 1000;
  let t = job.now() + 0.08;
  job.letters = [];
  job.items.forEach((it, i) => {
    if (i) t += TX_UNIT * (TX_WORD_GAP - 1);
    it.node.classList.remove('tx-queued');
    if (job.kind === 'in') it.node.classList.add('tx-live');
    it.letters.forEach((L, j) => {
      if (j) t += TX_UNIT * (TX_LETTER_GAP - 1);
      L.start = t;
      L.syms = [];
      L.done = false;
      for (const sym of L.code) {
        const d = sym === '-' ? TX_UNIT * 3 : TX_UNIT;
        L.syms.push({ s: t, e: t + d, sym });
        if (live) job.oscs.push(txTone(live, t, d));
        t += d + TX_UNIT;
      }
      L.end = L.code ? t - TX_UNIT : t;
      clearTimeout(L.el._txT);
      delete L.el.dataset.sy;
      L.el.classList.remove('tx-done', 'tx-on', 'tx-key');
      L.el.classList.add(job.kind === 'in' ? 'tx-hidden' : 'tx-ghost');
      job.letters.push(L);
    });
  });
  job.end = t;
  if (job.onStart) job.onStart();
  /* Animation frames stop with the screen off; the timer still ends the job
     so whatever is queued behind it is not stuck. */
  job.timer = setTimeout(txTick, (job.end - job.now()) * 1000 + 60);
  txTick();
}

function txTick() {
  cancelAnimationFrame(txRaf);
  const job = txCur;
  if (!job) return;
  const now = job.now();
  for (const L of job.letters) {
    if (L.done || now < L.start) continue;
    if (now >= L.end) { txReveal(L, true); continue; }
    const el = L.el;
    if (!el.classList.contains('tx-on')) {
      el.classList.remove('tx-hidden', 'tx-ghost');
      el.classList.add('tx-on');
    }
    el.style.setProperty('--p', ((now - L.start) / (L.end - L.start)).toFixed(3));
    const heard = L.syms.filter(x => x.s <= now);
    el.dataset.sy = morsePretty(heard.map(x => x.sym).join(''));
    el.classList.toggle('tx-key', heard.some(x => now < x.e));
  }
  if (now >= job.end) { txFinish(job); return; }
  txRaf = requestAnimationFrame(txTick);
}

function txReveal(L, pop) {
  L.done = true;
  const el = L.el;
  el.classList.remove('tx-hidden', 'tx-ghost', 'tx-on', 'tx-key');
  el.style.removeProperty('--p');
  if (!pop || !L.code) { delete el.dataset.sy; return; }
  el.dataset.sy = morsePretty(L.code);
  void el.offsetWidth;
  el.classList.add('tx-done');
  clearTimeout(el._txT);
  el._txT = setTimeout(() => {
    if (el.classList.contains('tx-on')) return;
    el.classList.remove('tx-done');
    delete el.dataset.sy;
  }, 1800);
}

function txWrapUp(job, pop) {
  clearTimeout(job.timer);
  job.letters.forEach(L => { if (!L.done) txReveal(L, pop); });
  job.items.forEach(it => it.node.classList.remove('tx-live', 'tx-queued'));
}

function txFinish(job) {
  txWrapUp(job, true);
  if (job.onDone) job.onDone();
  txNext();
}

/* Cut short: silence what is still scheduled and show everything. */
function txStop(job) {
  job.oscs.forEach(g => {
    try { g.gain.cancelScheduledValues(0); g.gain.value = 0; g.disconnect(); } catch (e) { /* gone */ }
  });
  if (job.letters) txWrapUp(job, false);
  if (job.onDone && job.kind === 'in') job.onDone();
  if (txCur === job) {
    cancelAnimationFrame(txRaf);
    txCur = null;
  }
}

/* Everything one keyer has queued or playing, e.g. when its phrase clears. */
function txCancel(owner, kind) {
  const hit = j => j.owner === owner && (!kind || j.kind === kind);
  txQueue.filter(hit).forEach(j => { j.oscs = j.oscs || []; j.items.forEach(it => it.node.classList.remove('tx-queued')); });
  txQueue = txQueue.filter(j => !hit(j));
  if (txCur && hit(txCur)) { txStop(txCur); txNext(); }
}

/* Every character, grouped the way charts print them. Tapping one plays it,
   because a chart you can hear teaches the rhythm and not just the shape. */
function morseEase(code) { return code.length * 2 + (code.match(/-/g) || []).length; }
const MORSE_SORT_KEY = 'girgir-morse-sort', MORSE_SHOW_KEY = 'girgir-morse-show';
const MORSE_ALL = MORSE_GROUPS.map(g => g[0]);
let morseSort = ['az', 'za', 'easy'].includes(prefGet(MORSE_SORT_KEY, 'az')) ? prefGet(MORSE_SORT_KEY, 'az') : 'az';
let morseShow = prefGet(MORSE_SHOW_KEY, MORSE_ALL.join(',')).split(',').filter(g => MORSE_ALL.includes(g));
if (!morseShow.length) morseShow = MORSE_ALL.slice();

/* The whole chart on one screen: letters, numbers and symbols in that order,
   a faint line between groups, each group sorted A-Z, Z-A, or easiest first
   (shortest, then fewest dashes: E T I A N M S U R W D K G O ...). */
function renderMorseChart() {
  document.querySelectorAll('.mc-sort').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sort === morseSort)));
  document.querySelectorAll('.mc-filter').forEach(b => b.setAttribute('aria-pressed', String(morseShow.includes(b.dataset.group))));
  ui.morseChart.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'morse-grid';
  let first = true;
  MORSE_GROUPS.forEach(([title, table]) => {
    if (!morseShow.includes(title)) return;
    if (!first) {
      const rule = document.createElement('div');
      rule.className = 'mg-rule';
      rule.setAttribute('aria-hidden', 'true');
      grid.appendChild(rule);
    }
    first = false;
    const keys = Object.keys(table);
    const abc = (a, b) => a.localeCompare(b, undefined, { numeric: true });
    if (morseSort === 'easy') keys.sort((a, b) => morseEase(table[a]) - morseEase(table[b]) || abc(a, b));
    else keys.sort(morseSort === 'za' ? (a, b) => abc(b, a) : abc);
    keys.forEach(k => {
      const b = document.createElement('button');
      b.className = 'mg g-' + title.toLowerCase();
      b.setAttribute('aria-label', k + ', ' + table[k].replace(/\./g, 'dot ').replace(/-/g, 'dash ').trim());
      const c = document.createElement('b');
      c.textContent = k;
      const s = document.createElement('span');
      s.textContent = morsePretty(table[k]);
      b.appendChild(c);
      b.appendChild(s);
      b.onclick = () => playMorseCode(table[k]);
      grid.appendChild(b);
    });
  });
  ui.morseChart.appendChild(grid);
}
document.querySelectorAll('.mc-sort').forEach(b => {
  b.onclick = () => { morseSort = b.dataset.sort; prefSet(MORSE_SORT_KEY, morseSort); renderMorseChart(); };
});
document.querySelectorAll('.mc-filter').forEach(b => {
  b.onclick = () => {
    const g = b.dataset.group;
    const next = morseShow.includes(g) ? morseShow.filter(x => x !== g) : morseShow.concat(g);
    if (!next.length) return;
    morseShow = MORSE_ALL.filter(x => next.includes(x));
    prefSet(MORSE_SHOW_KEY, morseShow.join(','));
    renderMorseChart();
  };
});

function openMorseChart(on) {
  if (on) renderMorseChart();
  ui.morseSheet.hidden = !on;
}

/* ---------------- morse practice ---------------- */

/* Learning Morse needs both directions and neither needs a second phone, so
   practice lives outside the channel entirely: it never touches the data
   channel and works with nothing paired. Nothing about it is kept - the
   streak starts at zero every time. */
let drillMode = 'send', drillDigits = false, drillMarks = false, drillTarget = '';
let drillSyms = '', drillDownAt = 0, drillTimer = 0, drillNextTimer = 0;
let drillStreak = 0, drillBest = 0;

function drillPool() {
  return MORSE_GROUPS
    .filter(([title]) => title === 'Letters' ||
      (title === 'Numbers' && drillDigits) || (title === 'Punctuation' && drillMarks))
    .flatMap(([, table]) => Object.keys(table));
}

function renderDrill() {
  ui.drillSyms.textContent = drillSyms ? morsePretty(drillSyms) : '';
  /* Only once something has been keyed, and only from what is being
     practised: before the first tap the whole pool is just noise. */
  const hint = drillMode === 'send' && !!drillSyms;
  /* Hidden but still taking its room, so the key stays put. */
  ui.drillCands.style.visibility = hint ? '' : 'hidden';
  if (hint) {
    const left = morseCandidates(drillSyms, drillPool());
    ui.drillCands.textContent = left.length
      ? left.join(' ')
      : 'nothing has that pattern — pause to clear it';
  }
  ui.drillScore.textContent = 'streak ' + drillStreak + ' · best ' + drillBest;
}

function drillSay(msg, kind) {
  ui.drillFeedback.textContent = msg;
  ui.drillFeedback.className = 'drill-feedback' + (kind ? ' ' + kind : '');
}

function drillRight() {
  drillStreak++;
  if (drillStreak > drillBest) drillBest = drillStreak;
  drillSay('✓ ' + drillTarget + '   ' + morseSpaced(MORSE[drillTarget]), 'good');
  renderDrill();
  clearTimeout(drillNextTimer);
  drillNextTimer = setTimeout(nextDrill, 900);
}

function drillWrong(msg) {
  drillStreak = 0;
  drillSay('✗ ' + msg, 'bad');
  renderDrill();
  clearTimeout(drillNextTimer);
  drillNextTimer = setTimeout(nextDrill, 2600);
}

function drillJudgeKeyed() {
  if (!drillSyms) return;
  const sent = drillSyms;
  drillSyms = '';
  if (sent === MORSE[drillTarget]) { drillRight(); return; }
  const was = morseLetter(sent);
  drillWrong('you keyed ' + morseSpaced(sent) + (was ? ' (' + was + ')' : ' (no character)') +
             '.  ' + drillTarget + ' is ' + morseSpaced(MORSE[drillTarget]));
}

function drillKeyDown() {
  clearTimeout(drillTimer);
  drillDownAt = Date.now();
  keyToneOn();
}

function drillKeyUp() {
  if (!drillDownAt) return;
  const held = Date.now() - drillDownAt;
  drillDownAt = 0;
  keyToneOff();
  drillSyms += held > DOT_MAX ? '-' : '.';
  renderDrill();
  drillTimer = setTimeout(drillJudgeKeyed, LETTER_GAP);
}

function drillChoose(pick, btn) {
  Array.from(ui.drillChoices.children).forEach(b => { b.disabled = true; });
  if (pick === drillTarget) drillRight();
  else {
    if (btn) btn.style.borderColor = 'var(--bad)';
    drillWrong('it was ' + drillTarget + '   ' + morseSpaced(MORSE[drillTarget]));
  }
}

function buildChoices() {
  const pool = drillPool().filter(k => k !== drillTarget);
  const picks = [drillTarget];
  while (picks.length < 4 && pool.length) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = picks[i]; picks[i] = picks[j]; picks[j] = t;
  }
  ui.drillChoices.innerHTML = '';
  picks.forEach(k => {
    const b = document.createElement('button');
    b.textContent = k;
    b.onclick = () => drillChoose(k, b);
    ui.drillChoices.appendChild(b);
  });
}

function nextDrill() {
  clearTimeout(drillTimer);
  clearTimeout(drillNextTimer);
  drillSyms = '';
  if (drillMode === 'live') { if (freeKeyer) freeKeyer.refresh(); return; }
  const pool = drillPool();
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1) {
    while (next === drillTarget) next = pool[Math.floor(Math.random() * pool.length)];
  }
  drillTarget = next;
  drillSay('');

  const sending = drillMode === 'send';
  ui.drillPrompt.textContent = sending ? drillTarget : '?';
  ui.drillSub.textContent = sending ? 'key this one' : 'which one was that?';
  ui.drillPanel.hidden = !sending;
  ui.drillKey.hidden = !sending;
  ui.btnDrillReplay.hidden = sending;
  ui.drillChoices.hidden = sending;
  if (!sending) {
    buildChoices();
    setTimeout(() => playMorseCode(MORSE[drillTarget]), 260);
  }
  renderDrill();
}

function setDrillMode(m) {
  drillMode = m;
  ui.btnDrillSend.setAttribute('aria-pressed', String(m === 'send'));
  ui.btnDrillHear.setAttribute('aria-pressed', String(m === 'hear'));
  ui.btnDrillLive.setAttribute('aria-pressed', String(m === 'live'));
  const liveKey = m === 'live';
  document.querySelectorAll('#viewDrill .drill-only').forEach(el => { el.hidden = liveKey; });
  ui.freeKeyer.hidden = !liveKey;
  ui.freePhrase.hidden = !liveKey;
  /* Live has its own abc / 123 / .,? row. */
  ui.drillTogs.hidden = liveKey;
  if (!liveKey && freeKeyer) freeKeyer.stop();
  if (liveKey) {
    ui.drillPanel.hidden = ui.drillKey.hidden = ui.drillChoices.hidden = true;
    ui.btnDrillReplay.hidden = true;
  }
  drillStreak = 0;
  nextDrill();
}

function openDrill() {
  show('drill');
  /* A tap got us here, so the context is allowed to start now. */
  audio();
  setDrillMode(drillMode);
}

function closeDrill() {
  clearTimeout(drillTimer);
  clearTimeout(drillNextTimer);
  drillDownAt = 0;
  keyToneOff();
  if (freeKeyer) freeKeyer.reset();
  openMorseChart(false);
  show('setup');
}

/* ---------------- live keyer ---------------- */

/* Free keying with the chart folded in. As each dot or dash goes in, the
   guide narrows to the characters still possible and shows, for each, what is
   left to key. A pause commits the character to the word; the done button
   moves the word into the phrase. The same keyer serves practice (Live) and
   the call (Morse), where every finished word goes to the other phone too.

   The phrase lives in memory only: it is gone when the call ends, practice is
   closed or the page goes away. Nothing is written anywhere. */
const PHRASE_MAX = 80;
/* At this many entries the message box asks to be cleared. */
const PHRASE_SOFT = 60;
const GUIDE_ORDER_KEY = 'girgir-morse-guide';
const WORD_MAX = 40;

let freeKeyer = null, callKeyer = null;

function cleanWord(w) {
  return String(w || '').toUpperCase().split('').filter(c => MORSE[c]).join('').slice(0, WORD_MAX);
}

function makeKeyer(root, opts) {
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  root.classList.add('kx');
  root.innerHTML = '';
  /* Who owns a playback, so clearing this keyer stops only its own. */
  const me = {};

  const panel = el('div', 'morse kx-panel');
  const line = el('div', 'kx-line');
  const wordEl = el('span', 'kx-word');
  const symsEl = el('span', 'kx-syms');
  line.append(wordEl, symsEl);
  const nextEl = el('p', 'kx-next');
  const guideEl = el('div', 'kx-guide');
  panel.append(line, nextEl, guideEl);

  /* Which characters the guide offers. Keying always decodes everything;
     these only choose what the hints show, and with none on the guide is
     out of the way. All turns the three on, or back to letters only. */
  const row = el('div', 'kx-row');
  const sets = { Letters: true, Numbers: false, Punctuation: false };
  /* The letters button goes round: easiest first, then A–Z, then off. */
  let letterOrder = prefGet(GUIDE_ORDER_KEY, 'easy') === 'az' ? 'az' : 'easy';
  const setBtns = [['Letters', 'abc'], ['Numbers', '123'], ['Punctuation', '.,?']].map(([k, label]) => {
    const b = el('button', 'tog tiny g-' + k.toLowerCase(), label);
    b.setAttribute('aria-label', 'Show ' + k.toLowerCase() + ' in the guide');
    b.onclick = () => {
      if (k !== 'Letters') { sets[k] = !sets[k]; render(); return; }
      if (sets.Letters && letterOrder === 'easy') letterOrder = 'az';
      else if (sets.Letters) sets.Letters = false;
      else { sets.Letters = true; letterOrder = 'easy'; }
      prefSet(GUIDE_ORDER_KEY, letterOrder);
      render();
    };
    row.append(b);
    return [k, b];
  });
  const togAll = el('button', 'tog tiny', 'All');
  togAll.setAttribute('aria-label', 'Show every character in the guide');
  togAll.onclick = () => {
    const all = Object.values(sets).every(Boolean);
    Object.keys(sets).forEach(k => { sets[k] = !all || k === 'Letters'; });
    render();
  };
  row.append(togAll);
  const togAuto = el('button', 'tog tiny kx-auto-tog', 'Auto ␣');
  togAuto.setAttribute('aria-label', 'Send the word by itself after a long pause');
  togAuto.onclick = () => {
    autoSpace = !autoSpace;
    if (!autoSpace) stopWordGap();
    else if (word && !syms) startWordGap();
    render();
    toast(autoSpace ? 'A long pause sends the word' : 'Words go only when you tap ➤', 2200);
  };
  row.append(togAuto);

  /* The key in the middle: delete on its left, send on its right, and a
     small ? at its corner for how it works. */
  const key = el('button', 'talk kx-key');
  const glyphs = el('span', 'talk-label kx-glyphs');
  glyphs.append(el('b', null, '·'), el('span', null, 'tap'), el('b', null, '–'), el('span', null, 'hold'));
  key.append(glyphs);
  key.setAttribute('aria-label', 'Morse key: tap for a dot, hold for a dash');
  const keyRow = el('div', 'kx-keyrow');
  const btnBack = el('button', 'kx-side kx-back', '⌫');
  btnBack.setAttribute('aria-label', 'Delete the last character');
  const btnDone = el('button', 'kx-side kx-send', '➤');
  btnDone.setAttribute('aria-label', opts.doneLabel);
  btnDone.title = opts.doneLabel;
  const keyWrap = el('div', 'kx-keywrap');
  const btnHow = el('button', 'corner-q kx-q', '?');
  btnHow.setAttribute('aria-label', 'How keying works');
  keyWrap.append(key, btnHow);
  keyRow.append(btnBack, keyWrap, btnDone);

  /* Clear sits on the message box itself. */
  const CLEAR_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>';
  const btnClear = el('button', 'kx-clear');
  btnClear.innerHTML = CLEAR_ICON;
  btnClear.setAttribute('aria-label', 'Clear the messages');

  /* How it works, in a card opened by the ?: each move, and in grey why. */
  const dl = el('dl', 'help-dl');
  [
    ['\u{1F446}', 'Dot · dash', 'A tap is a dot, a hold is a dash.'],
    ['\u23F8\uFE0F', 'Letter lands', 'A short pause turns the dots and dashes into a letter.'],
    ['\u23F3', 'Word goes', 'About 2½ s of quiet sends it, like the longer gap between words in real Morse. With Auto off, tap ➤.'],
    ['\u232B', 'Delete · send', '⌫ takes back the last dot, dash or letter. ➤ sends the word now.'],
    ['\u00B6', 'New sentence (– · · · –)', 'On its own this is BT, the operator\'s break sign. Starts a new line' + (opts.onWord ? ' on both phones' : '') + '. Inside a word it is still =.'],
    ['\u{1F648}', 'Guess it by ear', 'A tap hides the word and plays it; guess, then tap again to see it. ▶ plays the whole sentence; tap a letter you are keying to hear just that one.'],
    ['\u{1F5D1}\uFE0F', 'Clear', 'Empties the message box' + (opts.onWord ? ' on both phones' : '') + '. Tap it twice.'],
    ['\u{1F524}', 'Guide only', 'Choose what the guide suggests. Every character decodes either way.']
  ].forEach(([k, what, why]) => {
    const dt = el('dt', null, k);
    const dd = el('dd');
    dd.append(el('b', null, what), el('span', null, why));
    dl.append(dt, dd);
  });
  const howSheet = el('div', 'sheet kx-howsheet');
  howSheet.hidden = true;
  const howCard = el('div', 'sheet-card kx-how');
  howCard.setAttribute('role', 'dialog');
  howCard.setAttribute('aria-modal', 'true');
  howCard.setAttribute('aria-label', 'How keying works');
  const howHead = el('div', 'sheet-head');
  const howX = el('button', 'icon-btn', '×');
  howX.setAttribute('aria-label', 'Close');
  howX.onclick = () => { howSheet.hidden = true; };
  howHead.append(el('h2', null, 'How keying works'), howX);
  howCard.append(howHead, dl);
  howSheet.append(howCard);
  howSheet.addEventListener('click', e => { if (e.target === howSheet) howSheet.hidden = true; });
  document.body.append(howSheet);
  btnHow.onclick = () => { howSheet.hidden = false; };

  root.append(panel, row, keyRow);

  /* Elsewhere (the voice screen): what is being keyed, with ⌫ and ➤. */
  const sendBtns = [btnDone];
  let miniWord = null, miniSyms = null;
  if (opts.miniEl) {
    const mb = el('button', 'kx-side kx-back', '⌫');
    mb.setAttribute('aria-label', 'Delete the last character');
    mb.onclick = () => backspace();
    const ms = el('button', 'kx-side kx-send', '➤');
    ms.setAttribute('aria-label', opts.doneLabel);
    ms.onclick = () => done();
    miniWord = el('span', 'bm-word');
    miniSyms = el('span', 'bm-syms');
    const txt = el('span', 'bm-text');
    txt.append(miniWord, miniSyms);
    opts.miniEl.append(mb, txt, ms);
    sendBtns.push(ms);
  }

  /* The message box grows, then scrolls; near its limit it asks to be
     cleared (past the limit the oldest words go). */
  const fullBar = el('div', 'kx-full');
  fullBar.hidden = true;
  const fullClear = el('button', 'btn small', 'Clear');
  fullClear.onclick = () => clearPhrase(true);
  fullBar.append(el('span', null, 'The message box is full.'), fullClear);
  if (opts.phraseEl && opts.phraseEl.parentNode) {
    const wrap = el('div', 'kx-phrase-wrap');
    opts.phraseEl.before(wrap);
    wrap.append(opts.phraseEl, btnClear);
    wrap.after(fullBar);
  }

  let syms = '', word = '', phrase = [], note = '';
  let downAt = 0, gapTimer = 0, wordTimer = 0, clearArmed = 0;

  /* The send button fills while the word gap runs, so the pause has a face. */
  function startWordGap() {
    stopWordGap();
    if (!autoSpace || !word) return;
    sendBtns.forEach(b => {
      b.style.setProperty('--gap', WORD_GAP + 'ms');
      void b.offsetWidth;
      b.classList.add('kx-filling');
    });
    wordTimer = setTimeout(() => { wordTimer = 0; done(); }, WORD_GAP);
  }
  function stopWordGap() {
    clearTimeout(wordTimer);
    wordTimer = 0;
    sendBtns.forEach(b => b.classList.remove('kx-filling'));
  }

  function pool() {
    return MORSE_GROUPS.filter(([t]) => sets[t]).flatMap(([, table]) => Object.keys(table));
  }

  function chip(ch) {
    const code = MORSE[ch];
    const grp = MORSE_GROUPS.find(([, t]) => Object.prototype.hasOwnProperty.call(t, ch));
    const b = el('button', 'kx-chip g-' + (grp ? grp[0].toLowerCase() : 'letters'));
    const isBreak = code === BT && !word;
    b.append(el('b', null, isBreak ? '¶' : ch));
    if (isBreak) b.title = 'On its own this is BT: a new sentence';
    if (syms) b.append(el('span', 'done', morsePretty(syms)));
    const rest = code.slice(syms.length);
    if (rest) b.append(el('span', 'left', morsePretty(rest)));
    else { b.classList.add('now'); b.append(el('span', 'left', 'pause')); }
    b.setAttribute('aria-label', ch + (rest ? ', then ' + rest.replace(/\./g, 'dot ').replace(/-/g, 'dash ').trim() : ', pause now'));
    b.onclick = () => playMorseCode(code);
    return b;
  }

  /* The word being keyed, a letter per button: tap one to hear it again. */
  function renderWord() {
    if (wordEl.dataset.w === word) return;
    wordEl.dataset.w = word;
    wordEl.textContent = '';
    [...word].forEach(ch => {
      const b = el('button', 'kx-lt', ch);
      b.setAttribute('aria-label', ch + ', tap to hear it');
      b.onclick = () => txPlay({ kind: 're', owner: me, items: [{ node: b, letters: [{ el: b, code: MORSE[ch] || '' }] }] });
      wordEl.append(b);
    });
  }

  function render() {
    renderWord();
    symsEl.textContent = syms ? morsePretty(syms) : '';
    line.classList.toggle('empty', !word && !syms);
    if (opts.miniEl) {
      miniWord.textContent = word;
      miniSyms.textContent = syms ? morsePretty(syms) : '';
      opts.miniEl.hidden = !word && !syms;
    }

    const guideOn = Object.values(sets).some(Boolean);
    panel.classList.toggle('no-guide', !guideOn);
    setBtns.forEach(([k, b]) => b.setAttribute('aria-pressed', String(sets[k])));
    setBtns[0][1].textContent = sets.Letters ? (letterOrder === 'az' ? 'abc · A–Z' : 'abc · easy') : 'abc';
    togAll.setAttribute('aria-pressed', String(Object.values(sets).every(Boolean)));
    togAuto.setAttribute('aria-pressed', String(autoSpace));

    const order = pool();
    let cands = order.filter(k => MORSE[k].indexOf(syms) === 0);
    /* Keying a number with numbers switched off still works; the guide just
       follows along once nothing in the chosen set fits. */
    if (!cands.length) cands = Object.keys(MORSE).filter(k => MORSE[k].indexOf(syms) === 0);
    cands.sort(letterOrder === 'az'
      ? (a, b) => order.indexOf(a) - order.indexOf(b)
      : (a, b) => morseEase(MORSE[a]) - morseEase(MORSE[b]) || order.indexOf(a) - order.indexOf(b));

    nextEl.textContent = '';
    if (note) {
      nextEl.textContent = note;
    } else if (!syms) {
      nextEl.textContent = word
        ? (autoSpace ? 'Next character, or pause to send the word'
                     : 'Next character, or ➤ to send the word')
        : (phrase.length && !phrase[phrase.length - 1].br
          ? 'Next word, or – · · · – for a new sentence'
          : '');
    } else if (syms === BT && !word) {
      nextEl.append(el('b', null, 'pause'), ' → new sentence (BT)');
    } else if (!cands.length) {
      nextEl.textContent = 'No character starts ' + morseSpaced(syms) + ' — pause to drop it';
    } else {
      const exact = morseLetter(syms);
      /* What each next move leads to: the characters themselves while they
         fit on the line, a count once there are too many to read. */
      const after = s => {
        const list = cands.filter(k => MORSE[k].indexOf(syms + s) === 0);
        return list.length <= 5 ? list.join(' ') : list.length + ' more';
      };
      const dot = after('.'), dash = after('-');
      const bits = [];
      if (exact) bits.push(['pause', exact]);
      if (dot) bits.push(['·', dot]);
      if (dash) bits.push(['–', dash]);
      bits.forEach(([k, v], i) => {
        if (i) nextEl.append('   ');
        nextEl.append(el('b', null, k), ' → ' + v);
      });
    }

    guideEl.innerHTML = '';
    if (guideOn) cands.forEach(k => guideEl.append(chip(k)));
  }

  /* Each entry keeps its own nodes, and the phrase only ever appends or trims
     what changed: rebuilding it would restart any letter still playing. */
  const emptyEl = el('span', 'empty', opts.emptyText);

  function entryNodes(e) {
    if (!e.nodes) {
      if (e.br) {
        const m = el('button', 'kx-br ' + e.who, '¶ BT');
        m.setAttribute('aria-label', (e.who === 'them' ? 'they' : 'you') + ' started a new sentence, tap to hear BT');
        m.onclick = () => replay([e]);
        e.nodes = [m, el('br')];
      } else {
        const b = el('button', 'kx-w ' + e.who);
        txFill(b, e.w);
        const whose = e.who === 'them' ? 'their word' : 'your word';
        b.setAttribute('aria-label', whose + ' ' + e.w + ', tap to hide it and hear it');
        /* Guessing by ear: a tap hides the word and plays it; another tap
           shows it again. */
        b.onclick = () => {
          e.masked = !e.masked;
          b.classList.toggle('kx-masked', e.masked);
          b.setAttribute('aria-label', e.masked ? whose + ', hidden: tap to see it' : whose + ' ' + e.w + ', tap to hide it and hear it');
          if (e.masked) replay([e]);
        };
        e.nodes = [b, document.createTextNode(' ')];
      }
      if (e.queued) e.nodes.forEach(n => n.nodeType === 1 && n.classList.add('tx-queued'));
    }
    return e.nodes;
  }

  /* A sentence runs from its first word up to and including its BT. */
  function playBtn(e) {
    if (!e.play) {
      const b = el('button', 'kx-play');
      b.setAttribute('aria-label', 'Play this sentence');
      b.onclick = () => {
        const i = phrase.indexOf(e);
        if (i < 0) return;
        const list = [];
        for (let k = i; k < phrase.length; k++) {
          list.push(phrase[k]);
          if (phrase[k].br) break;
        }
        replay(list);
      };
      e.play = b;
    }
    return e.play;
  }

  function replay(list) {
    const items = list
      .filter(e => e.nodes && !e.nodes[0].classList.contains('tx-queued'))
      .map(e => e.br ? { node: e.nodes[0], letters: [{ el: e.nodes[0], code: BT }] } : txItem(e.nodes[0], e.w));
    if (items.length) txPlay({ kind: 're', owner: me, items });
  }

  function renderPhrase() {
    const p = opts.phraseEl;
    const want = [];
    if (!phrase.length) want.push(emptyEl);
    phrase.forEach((e, i) => {
      if (!e.br && (i === 0 || phrase[i - 1].br)) want.push(playBtn(e));
      want.push(...entryNodes(e));
    });
    const kids = p.childNodes;
    let i = 0;
    while (i < want.length && kids[i] === want[i]) i++;
    while (kids.length > i) p.lastChild.remove();
    const added = i < want.length;
    for (; i < want.length; i++) p.append(want[i]);
    if (added) p.scrollTop = p.scrollHeight;
    fullBar.hidden = phrase.length < PHRASE_SOFT;
    btnClear.hidden = !phrase.length;
    if (opts.onPhrase) opts.onPhrase(phrase.length);
    /* The hint line depends on the phrase too (BT only after a word). */
    if (!syms) render();
  }

  function commit() {
    clearTimeout(gapTimer);
    if (!syms) return;
    if (syms === BT && !word) {
      syms = '';
      if (addBreak('you') && opts.onBreak) opts.onBreak();
      render();
      return;
    }
    const ch = morseLetter(syms);
    if (ch && word.length < WORD_MAX) { word += ch; note = ''; }
    else if (!ch) note = morseSpaced(syms) + ' is not a character — dropped';
    syms = '';
    render();
    startWordGap();
  }

  /* A break only means something after a word, and two in a row say no more
     than one. */
  function addBreak(who) {
    const last = phrase[phrase.length - 1];
    if (!last || last.br) {
      if (who === 'you') note = phrase.length ? 'Already on a new sentence' : 'Key a word first, then BT';
      return false;
    }
    const e = { br: true, who, queued: who === 'them' };
    phrase.push(e);
    if (phrase.length > PHRASE_MAX) phrase.splice(0, phrase.length - PHRASE_MAX);
    renderPhrase();
    /* Theirs plays in turn behind any word still arriving. */
    if (e.queued && e.nodes) {
      txPlay({
        kind: 'in', owner: me,
        items: [{ node: e.nodes[0], letters: [{ el: e.nodes[0], code: BT }] }],
        onStart() { e.queued = false; e.nodes[1].classList.remove('tx-queued'); }
      });
    }
    return true;
  }

  function down() {
    txCancel(me, 're');
    clearTimeout(gapTimer);
    stopWordGap();
    note = '';
    downAt = Date.now();
    keyToneOn();
    if (feelKeys()) buzz(4000);
  }

  function up() {
    if (!downAt) return;
    const held = Date.now() - downAt;
    downAt = 0;
    keyToneOff();
    syms += held > DOT_MAX ? '-' : '.';
    render();
    gapTimer = setTimeout(commit, LETTER_GAP);
  }

  /* Your own words land whole: you just keyed them. Theirs arrive live. */
  function addWord(w, who, cb = {}) {
    const e = { w, who, queued: who === 'them' };
    phrase.push(e);
    if (phrase.length > PHRASE_MAX) phrase.splice(0, phrase.length - PHRASE_MAX);
    renderPhrase();
    if (!e.queued) return;
    if (!e.nodes) { if (cb.onDone) cb.onDone(); return; }
    txPlay({
      kind: 'in', owner: me,
      items: [txItem(e.nodes[0], w)],
      onStart() { e.queued = false; if (cb.onStart) cb.onStart(); },
      onDone: cb.onDone
    });
  }

  function done() {
    stopWordGap();
    commit();
    stopWordGap();
    if (!word) return;
    const w = word;
    word = '';
    addWord(w, 'you');
    if (opts.onWord) opts.onWord(w);
    render();
  }

  function clearPhrase(tell) {
    txCancel(me);
    phrase = [];
    renderPhrase();
    if (tell && opts.onClear) opts.onClear();
  }

  function stop() {
    clearTimeout(gapTimer);
    stopWordGap();
    downAt = 0;
    keyToneOff();
  }

  key.addEventListener('contextmenu', e => e.preventDefault());
  key.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { key.setPointerCapture(e.pointerId); } catch (err) {}
    down();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => key.addEventListener(t, up));

  function backspace() {
    clearTimeout(gapTimer);
    note = '';
    if (syms) syms = '';
    else word = word.slice(0, -1);
    render();
    if (!syms) startWordGap();
  }
  btnBack.onclick = backspace;
  btnDone.onclick = done;
  /* Clearing reaches the other phone too, so it takes a second tap. */
  btnClear.onclick = () => {
    if (!phrase.length) return;
    if (Date.now() - clearArmed > 3000) {
      clearArmed = Date.now();
      btnClear.textContent = 'Sure?';
      btnClear.classList.add('armed');
      setTimeout(() => {
        if (Date.now() - clearArmed < 3000) return;
        btnClear.innerHTML = CLEAR_ICON;
        btnClear.classList.remove('armed');
      }, 3100);
      return;
    }
    clearArmed = 0;
    btnClear.innerHTML = CLEAR_ICON;
    btnClear.classList.remove('armed');
    clearPhrase(true);
  };

  render();
  renderPhrase();

  return {
    refresh: render,
    stop,
    addWord,
    addBreak,
    clearPhrase,
    count: () => phrase.length,
    keyDown: down,
    settle() {
      downAt = 0;
      keyToneOff();
      clearTimeout(gapTimer);
      if (syms) gapTimer = setTimeout(commit, LETTER_GAP);
      else startWordGap();
    },
    keyUp: up,
    /* A press that turned into a swipe: no dot or dash. */
    keyCancel() {
      if (!downAt) return;
      downAt = 0;
      keyToneOff();
      if (syms) gapTimer = setTimeout(commit, LETTER_GAP);
      else startWordGap();
    },
    reset() { stop(); txCancel(me); syms = ''; word = ''; note = ''; phrase = []; render(); renderPhrase(); },
    closeHelp() { if (howSheet.hidden) return false; howSheet.hidden = true; return true; },
    openHelp() { howSheet.hidden = false; }
  };
}

/* The message box is always on the call screen: the middle button keys
   into it from the voice screen too. */
function updateCallPhrase() {
  ui.callPhrase.hidden = false;
}

function openCallKeyer(on, switching) {
  ui.callKeyer.hidden = !on;
  /* Morse mode: the call screen folds down to the people, the messages and
     the key, so all three are in view at once. */
  ui.views.live.classList.toggle('morse-on', on);
  if (on && typeof cleanMode !== 'undefined' && cleanMode !== 'morse') { cleanMode = 'morse'; if (typeof paintMode === 'function') paintMode(); }
  if (!on && typeof cleanMode !== 'undefined' && cleanMode === 'morse') { cleanMode = 'pulse'; setClean(false); }
  if (typeof stageShow === 'function') stageShow('morse');
  ui.btnMorse.setAttribute('aria-pressed', String(on));
  updateBarMain();
  /* Switching screens keeps a word being keyed going (the middle button
     keys on the voice screen); ending the call stops it. */
  if (!on && callKeyer) { if (switching) callKeyer.settle(); else callKeyer.stop(); }
  updateCallPhrase();
  if (on) {
    audio();
    if (!cleanScreen) ui.callPhrase.scrollIntoView({ block: 'start', behavior: 'smooth' });
    requestAnimationFrame(morseFit);
  }
}

/* ---------------- storage ---------------- */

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
  try { localStorage.removeItem('girgir'); } catch (e) {}
  try { localStorage.removeItem(INSTALLED_KEY); } catch (e) {}
  try { localStorage.removeItem(NAME_KEY); } catch (e) {}
  try { localStorage.removeItem(LAST_KEY); } catch (e) {}
  toast('Cleared. Reload while online to reinstall.', 6000);
  renderStorage();
}

/* ---------------- input wiring ---------------- */

ui.btnCreate.onclick = () => createChannel().catch(oops('The channel could not be made'));
ui.btnJoin.onclick = () => joinChannel().catch(oops('Could not join'));
ui.cancel1.onclick = hangUp;
ui.cancel2.onclick = () => { stopScanner(); hangUp(); };
ui.hangup.onclick = hangUp;

/* The ? on the call screen: what each control does, a picture and a line
   each, in the same card as the Morse key's ?. More help leads to How to. */
const CALL_HELP = [
  ['\u{1F610}', 'Voice effects', 'Hold Settings and slide to Mic: a robot, a giant and the rest, and how strong.'],
  ['\u{1F6A8}', 'Ping', 'Tap it to get everyone\u2019s attention. Hold it for an urgent one, keep holding for SOS: from 5 seconds it asks if you are sure, at 15 it goes, the loudest, to everyone in the call. For one person, hold their circle and slide to the bell.'],
  ['\u{1F198}', 'After an SOS', 'It asks what happened, and you can add photos, your location and your last meal. Blood type, age and the rest: fill them in once in Settings \u203a You \u203a SOS details.'],
  ['\u{1F602}', 'React', 'Emoji, sound, or both at once: it grows out of your picture and everyone hears it. Sounds: your own recordings, an instrument, or a fun one.'],
  ['\u23FA', 'Voice note', 'In Share. While it records, Pulse becomes the recorder, with Pause and Stop.'],
  ['\u{1F0CF}', 'The middle button', 'Tap it and pick a screen: Text, Games, Pulse, Music or Morse.'],
  ['\u{1F4FB}', 'Pulse', 'The call\u2019s own screen: the Pulse key on the phone screen, the middle button, or the tab that comes up above Talk with a voice. Stream: everything said, written and sent, in one list. Tape: who talked when. EQ: the voices as bars, and a line for each person that beats as they talk. Wave: the voice as hills. Tap a message to hear it, slide it to the right to reply, hold it to save or delete. The key with a number plays what you missed.'],
  ['\u{1F399}\uFE0F', 'Hold to talk', 'Hold it while you speak. A quick tap keeps your microphone on; tap again to stop.'],
  ['\u{1F44F}', 'Reactions', 'Hold someone\u2019s circle and slide to send them a \u2764\uFE0F, \u2B50, \u{1F44F}, \u{1F64C} or \u{1F44D}. Hold the group\u2019s name at the top to send one to everyone. Works in every mode.'],
  ['\u21BB', 'Replay', 'The \u21BB on someone\u2019s circle plays their last message again (a red dot while it is new); on your own circle, yours, voice and all.'],
  ['\u{1F50A}', 'Sound', 'Microphone and speaker on or off, levels, tests, and where it plays.'],
  ['\u{1F504}', 'Relink', 'Top right: a QR code or link that brings someone back.'],
  ['\u{1F465}', 'Share', 'Invite someone, or send a photo, video or your location.'],
  ['\u{1F4DE}', 'The phone key', 'The phone goes back to the call. Hold the red tab under it and swipe to hang up.']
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
  try { await navigator.clipboard.writeText(ui.codeText.value); toast('Code copied'); }
  catch (e) { ui.codeText.select(); toast('Select and copy the code'); }
};

document.querySelectorAll('.mode').forEach(b => {
  b.onclick = () => setMode(b.dataset.mode);
});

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
function renderRoutes(st) {
  const box = $('outChips');
  if (!box || !st || !Array.isArray(st.devices)) return;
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
  return loadLevel < 2 && !gdHot();
}
/* The last message of each person, kept on their circle (0.97 / 0.44): a
   ↻ badge on the circle plays it; a dot while it is new. */
var msgBy = new Map();
function replayWatch() {
  if (typeof MediaRecorder === 'undefined') return;
  let src = null;
  if (replayRecOk()) {
    if (remoteLive && remoteStream && !gdVoiceOff('p')) src = { key: 'p', who: peerTalker || peerName, stream: remoteStream };
    else {
      const x = joinedExtras().find(x => x.live && x.stream && !gdVoiceOff(x));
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
    lastMsg = { url: URL.createObjectURL(blob), blob, who: r.who, ms, at: Date.now(), t0: r.start, fresh: true, miss: !pulseSeen() || speakerOff, n: ++replaySeq, key: r.key, re: r.re };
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
    lastOwn = { url: URL.createObjectURL(blob), blob, ms, voice: r.voice, me: true, who: 'You', at: Date.now(), t0: r.start, n: ++replaySeq, key: 'me', re: r.re };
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
  const an = ctx.createAnalyser();   // for the equalizer
  an.fftSize = 512;
  src.connect(an);
  const t0 = ctx.currentTime;
  const el = { an, pause() { try { src.stop(); } catch (e) { /* done */ } }, get currentTime() { return ctx.currentTime - t0; } };
  src.onended = () => {
    try { g.disconnect(); } catch (e) { /* gone */ }
    if (replayEl === el) { replayEl = null; replaying = ''; replayingClip = null; paintReplay(); playNext(); }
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
  playStop();
  replayingClip = null;
  if (lastOwn) URL.revokeObjectURL(lastOwn.url);
  lastMsg = null;
  lastOwn = null;
  paintReplay();
}
/* which: 'me', 'them' (the latest message), or a circle's id. */
function playClip(which, next) {
  if (!next) playStop();
  const clip = which === 'me' ? lastOwn : which === 'them' ? lastMsg
    : /^n\d+$/.test(which) ? replayLog.find(c => 'n' + c.n === which) : msgBy.get(which);
  if (clip && which !== 'me') clip.fresh = clip.miss = false;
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
  a.onended = a.onerror = () => { if (replayEl === a) { replayEl = null; replaying = ''; replayingClip = null; paintReplay(); playNext(); } };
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

/* ---------------- the stage ----------------
   One panel under the circles that shows what is going on: Pulse, the chat, a
   game, the music, the Morse messages. It switches by itself; a tab tapped by
   hand stays put for 15 s. Drawing runs only while there is something moving,
   to spare the battery. */
const STAGE_PIN_MS = 15000;
const stg = { tab: '', pinnedAt: 0, frames: [], notes: [], musicRaf: 0, shared: [], playT0: 0 };
function stageEl(q) { return document.querySelector(q); }
function stageShow(tab, auto) {
  if (!$('stage')) return;
  /* Pulse is one screen: all that is said, written and sent lands in it. A game
     or a song has its own screen, and leaves it. */
  if (channelUp && pulseOn()) {
    if (!auto && (tab === 'games' || tab === 'music')) { cleanMode = tab; setClean(true); }
    else { if (auto && stg.tab === 'clips') return; tab = 'clips'; }
  }
  if (typeof cleanScreen !== 'undefined' && cleanScreen) {
    if (auto && !followOn()) return;
    if (!cmodeOfTab(tab) || tab === 'morse') return;
  }
  if (ui.views.live.classList.contains('morse-on')) tab = 'morse';
  if (auto && stg.tab && stg.tab !== tab && Date.now() - stg.pinnedAt < STAGE_PIN_MS) return;
  stg.tab = tab;
  if (tab !== 'music') loopTourGone();
  document.querySelectorAll('.st-pane').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  if (tab === 'clips') { renderClips(); }
  if (tab === 'chat') { renderChat(); }
  if (tab === 'games' && typeof gameRender === 'function') gameRender();
  if ($('stageTitle')) $('stageTitle').textContent = 'PULSE' + (saverOn ? ' \u00b7 SAVER' : '');
  if (tab === 'music') stageMusicKick();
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

/* ----- Wave: the voice picture (it was the Call screen) -----
   Whoever talks, or the message that plays, as a ridge of 32 pitch bands that
   steps back in time, the newest at the front, in that person's colour. */
const STAGE_BANDS = 32, STAGE_DEPTH = 22;
let stageBuf = null, waveRaf = 0, waveAt = 0, waveQuiet = 0;
function stageTalk() { waveKick(); }
function waveKick() {
  if (waveRaf || pulseView !== 'wave' || stg.tab !== 'clips' || !pulseSeen() || document.hidden) return;
  waveQuiet = 0;
  waveAt = 0;
  waveRaf = requestAnimationFrame(waveFrame);
}
function renderWave(box) { pulseCanvas(box, 'The voice of whoever talks, as hills'); waveKick(); }
function waveFrame(t) {
  waveRaf = 0;
  const box = $('stageClips'), c = box && box.querySelector('canvas');
  if (!c || pulseView !== 'wave' || stg.tab !== 'clips' || !pulseSeen() || document.hidden) return;
  /* The battery saver, or a wish for less movement: a few steps a second. */
  const slow = saverOn || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (waveAt && t - waveAt < (slow ? 200 : 15)) { waveRaf = requestAnimationFrame(waveFrame); return; }
  waveAt = t;
  const who = eqTalkers()[0], band = new Array(STAGE_BANDS).fill(0);
  let color = '';
  if (who) {
    const an = who[1];
    if (!stageBuf || stageBuf.length !== an.frequencyBinCount) stageBuf = new Uint8Array(an.frequencyBinCount);
    try { an.getByteFrequencyData(stageBuf); } catch (e) { stageBuf.fill(0); }
    /* 80 Hz to about 5 kHz, on a curve so the voice's own range fills it. */
    const hz = (actx && actx.sampleRate || 48000) / 2 / stageBuf.length;
    for (let i = 0; i < STAGE_BANDS; i++) {
      const f0 = 80 * Math.pow(5000 / 80, i / STAGE_BANDS), f1 = 80 * Math.pow(5000 / 80, (i + 1) / STAGE_BANDS);
      let m = 0;
      for (let k = Math.floor(f0 / hz); k <= Math.ceil(f1 / hz) && k < stageBuf.length; k++) m = Math.max(m, stageBuf[k]);
      band[i] = m / 255;
    }
    color = (pulsePeople().find(p => p.who === who[0]) || { c: '#4fb6a3' }).c;
    waveQuiet = 0;
  } else if (!waveQuiet) waveQuiet = Date.now();
  stg.frames.unshift({ v: band, color: color || (stg.frames[0] && stg.frames[0].color) || '#4fb6a3' });
  stg.frames.length = STAGE_DEPTH;
  const { w, h } = fitCanvas(c), g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  for (let j = STAGE_DEPTH - 1; j >= 0; j--) {
    const fr = stg.frames[j] || { v: new Array(STAGE_BANDS).fill(0), color: '#4fb6a3' }, depth = j / STAGE_DEPTH;
    const scale = 1 - depth * 0.45, x0 = w * (1 - scale) / 2, base = h * (0.94 - depth * 0.62);
    g.beginPath();
    g.moveTo(x0, base);
    for (let i = 0; i < STAGE_BANDS; i++) g.lineTo(x0 + (i + 0.5) / STAGE_BANDS * w * scale, base - fr.v[i] * h * 0.55 * scale);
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
  if (waveQuiet && Date.now() - waveQuiet > 1500) return;
  waveRaf = requestAnimationFrame(waveFrame);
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
if (!['tape', 'eq', 'wave'].includes(pulseView)) pulseView = 'stream';
var clipOpen = 0, clipSig = '', clipHold = false;
const WT_IC = {
  play: '<path class="solid" d="M8 5.5v13l11-6.5z"/>', stop: '<rect class="solid" x="7" y="7" width="10" height="10" rx="2"/>',
  re: '<path d="M10 6L4 12l6 6M4 12h9a7 7 0 0 1 7 7"/>', save: '<path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M5 20h14"/>', del: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  text: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', media: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M4.5 16l4.5-4.5 4 4 3-3 4 4"/>', loc: '<path d="M12 21c4.5-5 6.5-8 6.5-11a6.5 6.5 0 0 0-13 0c0 3 2 6 6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
  ping: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"/>', morse: '<circle class="solid" cx="6" cy="12" r="2.3"/><path d="M12 12h8"/>', music: '<path d="M9 18V5l11-2v13"/><circle class="solid" cx="6.5" cy="18" r="2.5"/><circle class="solid" cx="17.5" cy="16" r="2.5"/>'
};
WT_IC.ping = WT_IC.alarm = SIREN;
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
  const need = stg.tab === 'clips' && pulseSeen() && !document.hidden && talkSegs.some(s => !s.t1);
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

/* Pings, Morse and played instruments: a small line in the middle. The same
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
  return e.who + (e.k === 'ping' ? ' pinged' : e.k === 'alarm' ? ' sent SOS' : e.k === 'morse' ? ' sent Morse' : ' played ' + pingKindInfo(e.id).name) +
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
  segRun();
  if (!pulseSeen()) return;
  pulseHead();
  if (pulseView === 'eq') { renderEq(box); return; }
  if (pulseView === 'wave') { renderWave(box); return; }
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
function pulseCanvas(box, label) {
  const old = box.querySelector('canvas');
  if (old && old.dataset.v === pulseView) return;
  box.dataset.last = '';
  box.className = 'st-clips eq';
  box.innerHTML = '';
  const c = document.createElement('canvas');
  c.dataset.v = pulseView;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', label);
  box.append(c);
}
function renderEq(box) { pulseCanvas(box, 'Equalizer, and a line for each person that beats as they talk'); eqKick(); }
function eqKick() {
  if (eqRaf || pulseView !== 'eq' || stg.tab !== 'clips' || !pulseSeen() || document.hidden) return;
  eqLast = 0;
  eqRaf = requestAnimationFrame(eqFrame);
}
/* A ping or a fun sound: a heartbeat on that person's line. */
function eqMark(who) {
  if (pulseView !== 'eq' || stg.tab !== 'clips' || !pulseSeen()) return;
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
  if (!c || pulseView !== 'eq' || stg.tab !== 'clips' || !pulseSeen() || document.hidden) return;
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
document.addEventListener('visibilitychange', () => { if (!document.hidden) { segRun(); pulseWake(); } });
/* Pulse came into view (the phone screen went, or the app is back). */
function pulseWake() { if (stg.tab === 'clips' && pulseSeen()) renderClips(); else segRun(); }
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) { talkSegs = []; pulseEvs = []; tapePick = null; clipOpen = 0; eqLines.clear(); eqBand = []; segRun(); } });
/* Turned round or made smaller: still at the newest, if it was. */
if (window.ResizeObserver && $('stageClips')) {
  let low = true;
  const box = $('stageClips');
  box.addEventListener('scroll', () => { low = box.scrollHeight - box.scrollTop - box.clientHeight < 60; }, { passive: true });
  new ResizeObserver(() => { eqKick(); waveKick(); if (low && pulseView === 'stream') box.scrollTop = box.scrollHeight; const t = box.querySelector('.tp-scroll'); if (t && t.dataset.end === '1') t.scrollLeft = t.scrollWidth; }).observe(box);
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
  if (on && $('shareInviteText')) $('shareInviteText').textContent = 'Add a person';
  $('shareSheet').hidden = !on;
}
/* Share in the call bar (0.94 / 0.41) took the place of + Person: inviting
   is its first button. */
if ($('shareInvite')) $('shareInvite').onclick = () => {
  openShare(false);
  addPerson().catch(e => { toast(e.message || 'Could not add', 5000); cancelAdd(); });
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
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && ev.detail.up) { if (!stg.tab) stageShow('clips'); return; }
  rxOpen(false);
  stg.notes = []; stg.shared = []; stg.frames = []; stg.tab = ''; stg.pinnedAt = 0;
  stg.chat = []; stg.incoming = {};
  if (typeof recSession !== 'undefined' && recSession) recStop();
});

/* ----- Pulse: chat, photos / videos / voice notes, recording ----- */

/* ----- Games in Pulse -----
   Whoever starts a game is its host: their phone asks, keeps the time and
   the score, and moves everyone on. Two games:
   - Quiz buzzer: everyone gets a big BUZZ; the first buzz the host receives
     wins (gbuzz / gbz / gbzwin).
   - Trivia (owner, 27 December: a full trivia game, never the same question
     twice, fun from start to winner). Three ways to play: race (fast right
     answers are worth more, the last question counts double), board (pick a
     topic and a value in turns, your own pick counts double) and hearts
     (three lives, the last one standing wins). One show on every phone:
     3-2-1 -> topic card -> question -> reveal -> leaderboard -> ... ->
     podium, all by itself; the host can pause or skip.
   The questions are in vendor/trivia.js (loaded when Games opens). Each
   phone keeps the keys of every question it was ever shown
   (girgir-trivia-seen) and tells the host at the start (ghi), so nobody in
   the call gets one they had before, in any call.
   Messages: gset (a game starts), ghi (I'm in + my seen keys), gro (who is
   in), gpick / gtile (the board), gq / gans / gres (a question; phones on
   1.12 and older understand these three), gpz (paused), gover, gend. All
   relayed in a Wi-Fi hub. */
const GAME_TYPES = new Set(['gbuzz', 'gbz', 'gbzwin', 'gq', 'gans', 'gres', 'gend', 'gset', 'ghi', 'gro', 'gpick', 'gtile', 'gpz', 'gover', 'tg']);
const GM_LOBBY_MS = 4300, GM_INTRO_MS = 1500, GM_SHOWN_MS = 3000, GM_RANK_MS = 3600, GM_PICK_MS = 15000, GM_SECS = 15;
const GM_MODES = {
  race: { icon: '\u{1F3C1}', name: 'Race', tip: 'Fast and right wins', c: '#ff5fa2' },
  board: { icon: '\u{1F3AF}', name: 'Board', tip: 'Pick topics in turns', c: '#6aa8ff' },
  hearts: { icon: '\u2764\uFE0F', name: 'Hearts', tip: 'Three lives each', c: '#ff8a4c' }
};
const GM_LEVELS = ['\u{1F3B2} Mixed', '\u{1F642} Easy', '\u{1F914} Medium', '\u{1F525} Hard'];
const GM_COLORS = ['#ff5fa2', '#6aa8ff', '#f2a93b', '#9be15d', '#b68cff', '#3ddcc4', '#ff8a4c', '#ffd98a'];
var game = null, gameScores = {}, gameSeen = null, gameLeft = '', gameLib = null, gameT = 0, gameWd = 0, gameTick = 0, gameStepT = 0;
const gameId = Math.random().toString(36).slice(2, 10);
function gameMe() { return myName || 'Me'; }
function gamePlayers() { return 1 + (primaryUp() ? 1 : 0) + joinedExtras().length; }
function gameSend(m) { if (anyLinkOpen()) sendAll(m); }
function gmk(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function gmBtn(cls, text, fn) { const b = gmk('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }

/* ---- what this phone has seen ---- */
function gameSeenLoad() {
  if (gameSeen) return gameSeen;
  gameSeen = { b: new Set(), e: new Set() };
  try {
    const o = JSON.parse(prefGet('girgir-trivia-seen', '{}')) || {};
    ['b', 'e'].forEach(k => gameKeys(o[k]).forEach(x => gameSeen[k].add(x)));
  } catch (e) {}
  return gameSeen;
}
function gameKeys(s) { return typeof s === 'string' && s.length <= 60000 && /^[\w-]*$/.test(s) ? s.match(/.{4}/g) || [] : []; }
function gameSaw(k, endless) {
  if (typeof k !== 'string' || !/^[\w-]{4}$/.test(k)) return;
  const s = gameSeenLoad(), set = endless ? s.e : s.b;
  if (set.has(k)) return;
  set.add(k);
  /* The endless kind is picked from millions: the last 4000 are plenty. */
  if (s.e.size > 4000) s.e = new Set([...s.e].slice(-3500));
  prefSet('girgir-trivia-seen', JSON.stringify({ b: [...s.b].join(''), e: [...s.e].join('') }));
}
function gameSeenText() { const s = gameSeenLoad(); return [...s.b].join('') + [...s.e].slice(-1500).join(''); }
function gameLoad() {
  if (window.GirGirTrivia) return Promise.resolve(window.GirGirTrivia);
  if (gameLib) return gameLib;
  gameLib = new Promise((ok, no) => {
    const qr = document.querySelector('script[src*="vendor/qrcode.js"]');
    const s = document.createElement('script');
    s.src = (qr ? qr.getAttribute('src').split('?')[0] : 'vendor/qrcode.js').replace('qrcode.js', 'trivia.js');
    s.onload = () => window.GirGirTrivia ? ok(window.GirGirTrivia) : no(new Error('empty'));
    s.onerror = () => { gameLib = null; s.remove(); no(new Error('not loaded')); };
    document.head.append(s);
  });
  return gameLib;
}
/* ----- Table games (owner, 28 December): What's my word?, Ludo, Carioca -----
   All of it is in vendor/tablegames.js, loaded like the questions; this is
   what it borrows from GirGir. `game.kind` is 'tg' while a table is open. */
var tableLib = null, tables = null;
function tableLoad() {
  if (tables) return Promise.resolve(tables);
  if (tableLib) return tableLib;
  tableLib = new Promise((ok, no) => {
    const qr = document.querySelector('script[src*="vendor/qrcode.js"]'), s = document.createElement('script');
    s.src = (qr ? qr.getAttribute('src').split('?')[0] : 'vendor/qrcode.js').replace('qrcode.js', 'tablegames.js');
    s.onload = () => {
      if (!window.GirGirTables) return no(new Error('empty'));
      if (!tables) tables = window.GirGirTables.create({
        id: gameId, me: gameMe, send: gameSend, clean: x => clipText(cleanText(x), 24, 96).trim(), box: () => $('gameBox'),
        sound: gameSound, feel: gameFeel, toast, show: gameShow, redraw: gameRender, confetti: gameConfetti,
        state: o => {
          if (!o) { if (game && game.kind === 'tg') game = null; gameRender(); return; }
          if (!game || game.kind !== 'tg') { gameClear(); game = { kind: 'tg', host: false, hostName: '', phase: 'lobby', P: new Map(), step: 0 }; }
          if (o.host !== undefined) game.host = o.host;
          if (o.name) game.hostName = o.name;
          if (o.ph) game.phase = o.ph;
        },
        pref: (k, d) => { try { return JSON.parse(prefGet(k, '')) || d; } catch (e) { return d; } },
        set: (k, v) => prefSet(k, JSON.stringify(v))
      });
      ok(tables);
    };
    s.onerror = () => { tableLib = null; s.remove(); no(new Error('not loaded')); };
    document.head.append(s);
  });
  return tableLib;
}
/* The row that picks the game, on top of every setup page. */
const TABLE_PICK = [['trivia', '\u{1F9E0}', 'Trivia', '#ff5fa2'], ['word', '\u{1F92B}', 'My word', '#b68cff'], ['ludo', '\u{1F3B2}', 'Ludo', '#ff6b6b'], ['carioca', '\u{1F0CF}', 'Carioca', '#4fd08a']];
function tablePick(box) {
  let at = prefGet('girgir-game', 'trivia');
  if (!TABLE_PICK.some(x => x[0] === at)) at = 'trivia';
  const row = gmk('div', 'tg-pick');
  TABLE_PICK.forEach(([id, ic, name, c]) => {
    const b = gmBtn('', '', () => { prefSet('girgir-game', id); gameFeel(8); gameSound('go'); gameRender(); });
    b.style.setProperty('--c', c); b.setAttribute('aria-pressed', String(id === at));
    b.append(gmk('i', '', ic), gmk('span', '', name));
    row.append(b);
  });
  box.append(row);
  return at;
}
function gamePrefs() {
  let o = {};
  try { o = JSON.parse(prefGet('girgir-trivia', '{}')) || {}; } catch (e) {}
  return { m: GM_MODES[o.m] ? o.m : 'race', l: [0, 1, 2, 3].includes(o.l) ? o.l : 0, of: [10, 15, 25].includes(o.of) ? o.of : 10, tp: Array.isArray(o.tp) ? o.tp.filter(x => typeof x === 'string').slice(0, 10) : [], snd: o.snd !== 0 };
}
function gamePref(ch) { prefSet('girgir-trivia', JSON.stringify(Object.assign(gamePrefs(), ch))); }

/* ---- sounds: short, quiet enough to talk over, made here ---- */
function gameSound(kind, n) {
  if (!gamePrefs().snd) return;
  const ctx = typeof musAudio === 'function' ? musAudio() : null;
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const tone = (type, f, at, dur, amp, to) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t + at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + dur);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(amp, t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
  };
  const swish = (at, dur, amp, a, b) => {
    if (!musNoiseBuf) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = musNoiseBuf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(a, t + at); f.frequency.exponentialRampToValueAtTime(b, t + at + dur);
    g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(amp, t + at + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    s.connect(f).connect(g).connect(ctx.destination); s.start(t + at); s.stop(t + at + dur + 0.02);
  };
  /* Paper: a burst of noise with a hard start. `body` is the table under it. */
  const paper = (at, f0, dur, amp, body) => {
    if (musNoiseBuf) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = musNoiseBuf; f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(amp, t + at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      s.connect(f).connect(g).connect(ctx.destination); s.start(t + at, Math.random()); s.stop(t + at + dur + 0.02);
    }
    if (body) tone('sine', 170, at, 0.07, body, 80);
  };
  const vary = 0.9 + Math.random() * 0.2;
  /* The cards of vendor/tablegames.js. */
  if (kind === 'slide') swish(0, 0.17, 0.42, 1500 * vary, 4200 * vary);
  else if (kind === 'flip') { paper(0, 3400 * vary, 0.035, 0.34); paper(0.045, 2100 * vary, 0.05, 0.22); }
  else if (kind === 'slap') { paper(0, 2300 * vary, 0.06, n ? 0.2 : 0.4, n ? 0.12 : 0.26); }
  else if (kind === 'tap') paper(0, 1700 * vary, 0.04, 0.24, 0.12);
  else if (kind === 'deal1') { swish(0, 0.09, 0.2, 2400 * vary, 5200 * vary); paper(0.3, 2600 * vary, 0.035, 0.26, 0.07); }
  else if (kind === 'fan') for (let i = 0; i < Math.min(12, n || 6); i++) paper(i * 0.045, (2400 + i * 160) * vary, 0.03, 0.15);
  else if (kind === 'riffle') { for (let i = 0; i < 20; i++) paper(0.36 * Math.pow(i / 20, 0.8), 2500 + (i % 2) * 900 + i * 40, 0.022, 0.06 + i * 0.005); paper(0.4, 1500, 0.07, 0.26, 0.18); }
  else if (kind === 'turn') { tone('triangle', 587, 0.16, 0.12, 0.13); tone('triangle', 880, 0.28, 0.22, 0.13); }
  else if (kind === 'buzz') { tone('triangle', 196, 0, 0.28, 0.32); tone('triangle', 147, 0.05, 0.26, 0.28); }
  else if (kind === 'win') { tone('triangle', 784, 0, 0.12, 0.2); tone('triangle', 1047, 0.12, 0.2, 0.2); }
  else if (kind === 'go') tone('triangle', 660, 0, 0.08, 0.15);
  else if (kind === 'join') tone('sine', 520 + 90 * (n || 0), 0, 0.12, 0.14, 780 + 90 * (n || 0));
  else if (kind === 'count') { tone('square', 440, 0, 0.09, 0.07); tone('sine', 220, 0, 0.16, 0.2); }
  else if (kind === 'start') { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, i * 0.05, 0.32, 0.14)); swish(0, 0.4, 0.12, 500, 5000); }
  else if (kind === 'card') { swish(0, 0.32, 0.14, 700, 3600); tone('sine', 392, 0.18, 0.2, 0.12); tone('sine', 587, 0.26, 0.24, 0.12); }
  else if (kind === 'deal') for (let i = 0; i < 4; i++) tone('triangle', 520 + i * 70, i * 0.07, 0.06, 0.08);
  else if (kind === 'lock') { tone('square', 180, 0, 0.05, 0.08); tone('sine', 360, 0.03, 0.09, 0.16); }
  else if (kind === 'tick') tone('square', n <= 3 ? 1180 : 900, 0, 0.035, n <= 3 ? 0.07 : 0.045);
  else if (kind === 'drum') for (let i = 0; i < 9; i++) tone('triangle', 120 + i * 8, i * 0.055, 0.06, 0.07 + i * 0.012, 80);
  else if (kind === 'right') { const up = Math.min(6, n || 0); [0, 4, 7, 12].forEach((s, i) => tone('triangle', 523 * Math.pow(2, (s + up) / 12), i * 0.075, 0.24, 0.17)); }
  else if (kind === 'wrong') { tone('sawtooth', 233, 0, 0.16, 0.07, 208); tone('sawtooth', 175, 0.17, 0.32, 0.08, 130); }
  else if (kind === 'up') { swish(0, 0.25, 0.08, 900, 4200); tone('triangle', 698, 0.1, 0.12, 0.12); tone('triangle', 932, 0.18, 0.16, 0.12); }
  else if (kind === 'score') for (let i = 0; i < 7; i++) tone('sine', 700 + i * 55, i * 0.07, 0.04, 0.05);
  else if (kind === 'third') tone('triangle', 392, 0, 0.3, 0.16);
  else if (kind === 'second') { tone('triangle', 523, 0, 0.3, 0.16); tone('triangle', 659, 0, 0.3, 0.1); }
  else if (kind === 'first') {
    [[523, 0], [523, 0.13], [523, 0.26], [698, 0.39], [880, 0.6], [784, 0.75], [1047, 0.9]].forEach(([f, a], i) => { tone('triangle', f, a, i === 6 ? 0.9 : 0.16, 0.18); tone('sine', f / 2, a, i === 6 ? 0.9 : 0.16, 0.12); });
    if (typeof funPlay === 'function') setTimeout(() => { if (game && game.phase === 'over') funPlay('clap'); }, 900);
  }
}
/* Felt too; follows Settings -> Vibration. */
function gameFeel(p) { if (document.visibilityState === 'visible') buzz(p); }

/* ---- the quiz buzzer ---- */
function gameStartBuzz() {
  gameClear();
  game = { kind: 'buzz', id: Math.random().toString(36).slice(2, 9), host: true, hostName: gameMe(), phase: 'open', mine: false, win: '' };
  gameSend({ t: 'gbuzz', id: game.id, host: gameMe() });
  gameSound('go');
  gameShow();
}
function gameBuzz() {
  if (!game || game.kind !== 'buzz' || game.phase !== 'open' || game.mine) return;
  game.mine = true;
  gameFeel(25);
  gameSound('buzz');
  if (game.host) gameTakeBuzz(gameMe());
  else gameSend({ t: 'gbz', id: game.id, who: gameMe() });
  gameRender();
}
function gameTakeBuzz(who) {
  if (!game || !game.host || game.kind !== 'buzz' || game.phase !== 'open') return;
  game.phase = 'won'; game.win = who;
  gameScores[who] = (gameScores[who] || 0) + 1;
  gameSend({ t: 'gbzwin', id: game.id, who, scores: gameScores });
  gameSound('win');
  gameRender();
}

/* ---- trivia: the host's side ---- */
function gameClear() { clearTimeout(gameT); clearTimeout(gameWd); clearTimeout(gameStepT); clearInterval(gameTick); }
function gameNew(o) {
  return Object.assign({ kind: 'trivia', phase: 'lobby', n: 0, P: new Map(), done: new Set(), pick: -1, a: [], hid: [], cut: true, dbl: true, x2: false, paused: false, at: Date.now() }, o);
}
function gamePlayer(g, n) { return { g, n, s: 0, d: 0, st: 0, best: 0, h: 3, ok: 0, i: -1, tot: 0, cnt: 0, miss: 0 }; }
function gameTrivia() {
  gameLoad().then(() => {
    const p = gamePrefs();
    gameClear();
    game = gameNew({ host: true, hostName: gameMe(), s: Math.random().toString(36).slice(2, 9), mode: p.m, lv: p.l, of: p.m === 'board' ? 12 : p.of, tp: p.tp, used: new Set(), seen: new Set(gameKeys(gameSeenText())), quiet: 0 });
    game.P.set(gameId, gamePlayer(gameId, gameMe()));
    gameLeft = '';
    gameSend(gameSetMsg());
    gameShow();
    gameCount();
    gameT = setTimeout(() => game && game.mode === 'board' ? gameBoard() : gameAsk(), GM_LOBBY_MS);
  }).catch(() => toast('Could not load the questions. Try again.'));
}
function gameSetMsg() { return { t: 'gset', s: game.s, host: gameMe(), g: gameId, m: game.mode, of: game.of, l: game.lv, n: game.n }; }
function gameRoster() { return [...game.P.values()].map(p => ({ g: p.g, n: p.n, s: p.s, d: p.d, st: p.st, h: p.h, ok: p.ok, i: p.i })); }
function gameJoin(m, name) {
  const g = String(m.g || '').slice(0, 12);
  if (!g || !game.P) return;
  gameKeys(m.k).forEach(k => game.seen.add(k));
  if (!game.P.has(g) && game.P.size < 12) {
    const p = gamePlayer(g, name);
    /* Late to a game of hearts: as many as the weakest still has. */
    if (game.mode === 'hearts' && game.n > 1) p.h = Math.max(1, Math.min(...[...game.P.values()].filter(x => x.h > 0).map(x => x.h), 3));
    game.P.set(g, p);
    gameSound('join', game.P.size);
    gamePaintWho();
  }
  gameSend({ t: 'gro', s: game.s, P: gameRoster() });
}
function gameAsk(tile) {
  const lib = window.GirGirTrivia;
  if (!game || !game.host || game.kind !== 'trivia' || !lib) return;
  clearTimeout(gameT);
  if (game.paused) gamePause(false, true);
  game.n++;
  const hearts = game.mode === 'hearts';
  const lv = tile ? tile.l : hearts && !game.lv ? (game.n < 5 ? 1 : game.n < 11 ? 2 : 3) : game.lv;
  const q = lib.pick({ topics: tile ? [tile.t] : game.tp, level: lv, seen: game.seen, used: game.used, last: game.cat });
  game.used.add(q.f); game.seen.add(q.k);
  const last = game.mode === 'race' && game.n === game.of && game.of > 1;
  const m = { t: 'gq', s: game.s, id: Math.random().toString(36).slice(2, 9), n: game.n, of: hearts ? 0 : game.of, m: game.mode, q: q.q, a: q.a, h: q.h, k: q.k, e: q.e, cat: q.t, l: q.l, v: tile ? tile.v : last ? 2 : 1, pk: tile ? game.turn : '', host: gameMe(), g: gameId, secs: GM_SECS + (q.q.length > 70 ? 5 : 0) };
  gameSend(m);
  game.c = q.c;
  gameTakeQ(m);
  gameT = setTimeout(gameReveal, GM_INTRO_MS + m.secs * 1000 + 900);
}
/* Who is still being waited for: not someone who let two go by. */
function gameWaits() { return [...game.P.values()].filter(p => (game.mode !== 'hearts' || p.h > 0) && p.miss < 2); }
function gameTakeAnswer(m, name) {
  if (!game || !game.host || game.kind !== 'trivia' || (game.phase !== 'ask' && game.phase !== 'intro')) return;
  /* Phones on 1.12 and older send only a name. */
  const g = m.g ? String(m.g).slice(0, 12) : 'n:' + name;
  if (!game.P.has(g)) { if (game.P.size >= 12) return; game.P.set(g, gamePlayer(g, name)); }
  const p = game.P.get(g);
  if (game.done.has(g) || (game.mode === 'hearts' && p.h <= 0)) return;
  game.done.add(g);
  p.i = Math.max(0, Math.min(3, Number(m.i) | 0));
  p.ms = Math.max(200, Math.min(game.secs * 1000, Number(m.ms) || Date.now() - game.t0 || 9000));
  p.x2 = !!m.x2 && !p.usedX2 && game.mode === 'race';
  if (p.x2) p.usedX2 = true;
  p.miss = 0;
  gamePaintWho();
  if (gameWaits().every(x => game.done.has(x.g)) && game.done.size >= Math.min(gamePlayers(), game.P.size)) { clearTimeout(gameT); gameT = setTimeout(gameReveal, 450); }
}
function gameReveal() {
  clearTimeout(gameT);
  if (!game || game.kind !== 'trivia' || !game.host || game.phase !== 'ask') return;
  let fast = null;
  game.P.forEach(p => {
    const in_ = game.done.has(p.g), out = game.mode === 'hearts' && p.h <= 0;
    p.d = 0; p.ok = 0;
    if (!in_) { p.i = -1; if (!out) p.miss++; }
    if (out) return;
    if (in_ && p.i === game.c) {
      p.ok = 1; p.st++; p.best = Math.max(p.best, p.st); p.tot += p.ms; p.cnt++;
      if (!fast || p.ms < fast.ms) fast = p;
      if (game.mode === 'board') p.d = game.v * (game.pk === p.g ? 2 : 1);
      else {
        const base = 500 + 500 * (1 - p.ms / (game.secs * 1000)) + (p.st >= 3 ? Math.min(p.st - 2, 4) * 50 : 0);
        p.d = Math.round(base / 10) * 10 * (game.v > 1 ? game.v : 1) * (p.x2 ? 2 : 1);
      }
      p.s += p.d;
    } else { p.st = 0; if (game.mode === 'hearts') p.h--; }
    p.x2 = false;
  });
  game.quiet = game.done.size ? 0 : game.quiet + 1;
  const scores = {}; game.P.forEach(p => { scores[p.n] = p.s; });
  const m = { t: 'gres', s: game.s, id: game.id, c: game.c, win: fast ? fast.n : '', fast: fast ? fast.g : '', scores, P: gameRoster() };
  gameSend(m);
  gameTakeRes(m);
  /* What comes next, by itself. */
  const solo = game.P.size < 2, alive = [...game.P.values()].filter(p => p.h > 0).length;
  const over = game.mode === 'hearts' ? alive <= (solo ? 0 : 1) : game.n >= game.of;
  game.over = over;
  if (!over && game.quiet >= 3) { gamePause(true); return; }
  gameT = setTimeout(over ? gameFinish : gameNext, GM_SHOWN_MS + (solo || over ? 0 : GM_RANK_MS));
}
function gameNext() {
  if (!game || !game.host || game.kind !== 'trivia') return;
  clearTimeout(gameT);
  if (game.over) gameFinish();
  else if (game.mode === 'board') gameBoard();
  else gameAsk();
}
function gamePause(on, quiet) {
  if (!game || !game.host) return;
  game.paused = on;
  clearTimeout(gameT);
  gameSend({ t: 'gpz', s: game.s, on: on ? 1 : 0 });
  if (!quiet) { if (on) gameRender(); else gameNext(); }
}
function gameBoard() {
  if (!game || !game.host) return;
  const lib = window.GirGirTrivia;
  if (!game.tiles) {
    const ids = game.tp.length ? game.tp.slice() : lib.topics.map(t => t.id);
    lib.topics.map(t => t.id).filter(x => !ids.includes(x)).sort(() => Math.random() - 0.5).forEach(x => { if (ids.length < 4) ids.push(x); });
    const cats = ids.sort(() => Math.random() - 0.5).slice(0, 4);
    game.tiles = [100, 300, 500].flatMap((v, r) => cats.map(t => ({ t, v, l: r + 1, x: 0 })));
    game.order = [...game.P.keys()].sort(() => Math.random() - 0.5);
  }
  game.P.forEach((p, g) => { if (!game.order.includes(g)) game.order.push(g); });
  const able = game.order.filter(g => game.P.get(g).miss < 2 && !g.startsWith('n:'));
  const list = able.length ? able : [gameId];
  game.turn = list[game.n % list.length];
  const m = { t: 'gpick', s: game.s, tiles: game.tiles.map(x => ({ t: x.t, v: x.v, x: x.x })), turn: game.turn, n: game.n, P: gameRoster() };
  gameSend(m);
  gameTakePick(m);
  gameT = setTimeout(() => { const free = game.tiles.map((x, i) => i).filter(i => !game.tiles[i].x); gameTile(free[Math.floor(Math.random() * free.length)]); }, GM_PICK_MS);
}
function gameTile(i) {
  if (!game || !game.host || game.phase !== 'pick' || game.took >= 0 || !game.tiles[i] || game.tiles[i].x) return;
  clearTimeout(gameT);
  game.tiles[i].x = 1;
  gameSend({ t: 'gtile', s: game.s, i });
  gameTakeTile(i);
  gameT = setTimeout(() => gameAsk(game.tiles[i]), 750);
}
function gameTap(i) {
  if (!game || game.phase !== 'pick' || game.took >= 0 || game.turn !== gameId) return;
  gameFeel(18);
  if (game.host) gameTile(i);
  else { gameSend({ t: 'gtile', s: game.s, i, ask: 1, g: gameId }); game.turn = ''; }
}
function gameFinish() {
  if (!game || !game.host || game.kind !== 'trivia') return;
  clearTimeout(gameT);
  const P = [...game.P.values()], aw = [];
  if (P.length > 1) {
    const st = P.slice().sort((a, b) => b.best - a.best)[0];
    if (st.best >= 3) aw.push(['\u{1F525}', st.n, st.best + ' in a row']);
    const f = P.filter(p => p.cnt >= 2).sort((a, b) => a.tot / a.cnt - b.tot / b.cnt)[0];
    if (f) aw.push(['\u26A1', f.n, 'fastest, ' + (f.tot / f.cnt / 1000).toFixed(1) + ' s']);
  }
  const m = { t: 'gover', s: game.s, P: gameRoster(), aw, n: game.n };
  gameSend(m);
  gameTakeOver(m);
}
function gameEnd(send) {
  if (game && game.kind === 'tg') return tables.leave();
  gameClear();
  if (send && game && game.host) gameSend({ t: 'gend', s: game.s });
  else if (game && !game.host && game.s) gameLeft = game.s;
  game = null;
  gameRender();
}

/* ---- trivia: every phone's side ---- */
function gameWatch(ms) {
  clearTimeout(gameWd);
  if (!game || game.host) return;
  gameWd = setTimeout(() => { if (game && !game.host) { game.lost = true; gameRender(); } }, ms);
}
function gameCount() {
  clearInterval(gameTick);
  gameTick = setInterval(() => {
    if (!game || game.phase !== 'lobby') { clearInterval(gameTick); return; }
    const left = Math.ceil((game.at + GM_LOBBY_MS - 500 - Date.now()) / 1000), el = document.querySelector('#gameBox .gm-count');
    if (left === game.shownCount || left > 3) return;
    game.shownCount = left;
    if (el) { el.textContent = left > 0 ? String(left) : 'GO!'; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    gameSound(left > 0 ? 'count' : 'start'); gameFeel(left > 0 ? 12 : 35);
    if (left <= 0) clearInterval(gameTick);
  }, 60);
}
function gameTakeQ(m) {
  clearInterval(gameTick); clearTimeout(gameStepT);
  Object.assign(game, { phase: 'intro', id: m.id, n: m.n, of: m.of, q: m.q, a: m.a, hx: m.h, cat: m.cat, l: m.l, v: m.v, pk: m.pk, secs: m.secs, pick: -1, hid: [], x2: false, done: new Set(), win: '', fast: '', lost: false, paused: false, t0: 0, hop: 0 });
  gameSaw(m.k, m.e);
  gameSound('card'); gameFeel(10);
  gameWatch(GM_INTRO_MS + m.secs * 1000 + 9000);
  gameRender();
  gameStepT = setTimeout(() => {
    if (!game || game.id !== m.id || game.phase !== 'intro') return;
    game.phase = 'ask'; game.t0 = Date.now(); game.ends = game.t0 + game.secs * 1000;
    gameSound('deal');
    gameRender();
    let lastS = 99;
    gameTick = setInterval(() => {
      if (!game || game.phase !== 'ask') { clearInterval(gameTick); return; }
      const s = Math.ceil((game.ends - Date.now()) / 1000);
      if (s !== lastS && s <= 5 && s > 0) {
        lastS = s;
        const bar = document.querySelector('#gameBox .gm-time'); if (bar) bar.classList.add('hurry');
        if (game.pick < 0 && gameAlive()) { gameSound('tick', s); if (s <= 3) gameFeel(8); }
      }
      if (s <= 0) { clearInterval(gameTick); if (game.pick < 0) gameRender(); }
    }, 120);
  }, GM_INTRO_MS);
}
function gameAlive() { const p = game && game.P && game.P.get(gameId); return !(game.mode === 'hearts' && p && p.h <= 0); }
function gameAnswer(i) {
  if (!game || game.kind !== 'trivia' || game.phase !== 'ask' || game.pick >= 0 || game.hid.includes(i) || Date.now() > game.ends || !gameAlive()) return;
  game.pick = i;
  game.ms = Date.now() - game.t0;
  gameSound('lock'); gameFeel([12, 30, 18]);
  const m = { t: 'gans', id: game.id, s: game.s, i, who: gameMe(), g: gameId, ms: game.ms, x2: game.x2 ? 1 : 0 };
  if (game.x2) game.dbl = false;
  if (game.host) gameTakeAnswer(m, gameMe());
  else { gameSend(m); game.done.add(gameId); }
  document.querySelectorAll('#gameBox .gm-a').forEach((b, j) => { b.disabled = true; b.classList.add(j === i ? 'picked' : 'dim'); });
  const pow = document.querySelector('#gameBox .gm-pow'); if (pow) pow.classList.add('off');
  gamePaintWho();
}
function gameCut() {
  if (!game || game.phase !== 'ask' || !game.cut || game.pick >= 0 || !Array.isArray(game.hx)) return;
  game.cut = false; game.hid = game.hx.slice(0, 2);
  gameSound('up'); gameFeel(20);
  document.querySelectorAll('#gameBox .gm-a').forEach((b, j) => { if (game.hid.includes(j)) { b.classList.add('cut'); b.disabled = true; } });
  gamePaintWho();
}
function gameDouble() {
  if (!game || game.phase !== 'ask' || !game.dbl || game.pick >= 0) return;
  game.x2 = !game.x2;
  gameSound('up'); gameFeel(15);
  gamePaintWho();
}
function gameSetP(list) {
  const old = game.P;
  game.P = new Map();
  (Array.isArray(list) ? list : []).slice(0, 12).forEach(r => {
    const g = String(r && r.g || '').slice(0, 30);
    if (!g) return;
    const n = v => Math.max(0, Math.min(999999, Number(v) | 0));
    game.P.set(g, Object.assign(old.get(g) || {}, { g, n: cleanName(String(r.n || '')) || 'Someone', s: n(r.s), d: n(r.d), st: n(r.st), h: Math.min(3, n(r.h)), ok: r.ok ? 1 : 0, i: Math.max(-1, Math.min(3, Number(r.i) | 0)) }));
  });
}
function gameTakeRes(m) {
  clearInterval(gameTick); clearTimeout(gameStepT);
  game.phase = 'shown'; game.c = m.c; game.fast = m.fast; game.win = m.win; game.shownAt = Date.now(); game.opened = false;
  gameWatch(26000);
  /* A breath of suspense, then the answer. */
  gameSound('drum');
  gameRender();
  gameStepT = setTimeout(() => {
    if (!game || game.phase !== 'shown') return;
    game.opened = true;
    const me = game.P.get(gameId);
    if (me && me.ok) { gameSound('right', me.st); gameFeel([18, 40, 30]); }
    else if (game.pick >= 0 || gameAlive()) { gameSound('wrong'); gameFeel(70); }
    gameRender();
    if (game.P.size > 1) gameStepT = setTimeout(() => {
      if (!game || game.phase !== 'shown' || game.over) return;
      game.phase = 'rank'; gameSound('score'); gameRender();
    }, GM_SHOWN_MS - 650);
  }, 600);
}
function gameTakePick(m) {
  clearInterval(gameTick); clearTimeout(gameStepT);
  Object.assign(game, { phase: 'pick', turn: m.turn, took: -1, lost: false, pickEnds: Date.now() + GM_PICK_MS });
  if (!game.host) game.tiles = m.tiles;
  gameWatch(GM_PICK_MS + 9000);
  gameSound(m.turn === gameId ? 'up' : 'go'); if (m.turn === gameId) gameFeel([15, 50, 15]);
  gameRender();
}
function gameTakeTile(i) {
  if (!game || !game.tiles || !game.tiles[i]) return;
  game.tiles[i].x = 1; game.took = i;
  gameSound('lock');
  const el = document.querySelectorAll('#gameBox .gm-tile')[i]; if (el) el.classList.add('took');
}
function gameTakeOver(m) {
  gameClear();
  Object.assign(game, { phase: 'over', aw: m.aw, n: m.n, over: true, step: 0 });
  gameRender();
  const n = Math.min(3, game.P.size), gap = musCalmSafe() ? 200 : 850;
  const steps = n > 2 ? ['third', 'second', 'first'] : n > 1 ? ['second', 'first'] : ['first'];
  gameSound('drum');
  steps.forEach((s, i) => setTimeout(() => {
    if (!game || game.phase !== 'over') return;
    gameSound(s);
    const el = document.querySelector('#gameBox .gm-pod.p' + (s === 'first' ? 1 : s === 'second' ? 2 : 3)); if (el) el.classList.add('up');
    if (s === 'first') { gameFeel([30, 60, 30, 60, 90]); gameConfetti(); const f = document.querySelector('#gameBox .gm-fin'); if (f) f.classList.add('up'); game.step = 9; }
  }, 500 + i * gap));
}
function musCalmSafe() { return typeof musCalm === 'function' && musCalm(); }
function gameConfetti() {
  const box = $('gameBox');
  if (!box || musCalmSafe()) return;
  const w = gmk('div', 'gm-conf'); w.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 44; i++) {
    const p = gmk('i');
    p.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + GM_COLORS[i % 8] + ';animation-delay:' + (Math.random() * 0.7).toFixed(2) + 's;animation-duration:' + (1.8 + Math.random() * 1.6).toFixed(2) + 's;--dx:' + Math.round(Math.random() * 120 - 60) + 'px;--rz:' + Math.round(Math.random() * 900 - 450) + 'deg';
    w.append(p);
  }
  box.append(w);
  setTimeout(() => w.remove(), 4600);
}
function gameMsg(m) {
  const id = String(m.id || '').slice(0, 12), s = String(m.s || '').slice(0, 12);
  const name = x => cleanName(String(x || '')).slice(0, 24) || 'Someone';
  const num = (v, a, b, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, x | 0)) : d; };
  const mine = game && game.kind === 'trivia' && game.s === s;
  if (m.t === 'tg') {
    /* In another game: it is not interrupted. */
    if (game && game.kind !== 'tg' && game.phase !== 'over' && !(game.kind === 'buzz' && game.phase === 'won')) return;
    if (tables) return tables.msg(m);
    if (m.k === 'st') tableLoad().then(t => t.msg(m)).catch(() => {});
    return;
  }
  if (game && game.kind === 'tg') {
    if (tables.busy() || !['gset', 'gbuzz', 'gq'].includes(m.t)) return;
    tables.stop(); game = null;
  }
  if (m.t === 'gbuzz') {
    gameClear();
    game = { kind: 'buzz', id, host: false, hostName: name(m.host), phase: 'open', mine: false, win: '' };
    gameSound('go');
    gameShow(true);
  } else if (m.t === 'gbz') { if (game && game.kind === 'buzz' && game.id === id) gameTakeBuzz(name(m.who)); }
  else if (m.t === 'gbzwin') {
    if (!game || game.kind !== 'buzz' || game.id !== id) return;
    game.phase = 'won'; game.win = name(m.who);
    const o = {}; if (m.scores && typeof m.scores === 'object') Object.keys(m.scores).slice(0, 30).forEach(k => { o[name(k)] = num(m.scores[k], 0, 999, 0); });
    gameScores = o;
    gameSound(game.win === gameMe() ? 'win' : 'buzz');
    gameRender();
  } else if (m.t === 'gset') {
    if (!s) return;
    /* Two games at once: the one further on stays, on every phone. */
    if (game && game.host && game.kind === 'trivia' && game.phase !== 'over' && s !== game.s) {
      const at = num(m.n, 0, 999, 0);
      if (game.n > at || (game.n === at && game.s < s)) { gameSend(gameSetMsg()); return; }
    }
    gameLeft = '';
    gameJoinIn(s, m);
    gameShow(true);
    gameSound('join', 0); gameFeel([15, 40, 15]);
    gameCount();
    gameWatch(GM_LOBBY_MS + 9000);
  } else if (m.t === 'ghi') { if (mine && game.host) gameJoin(m, name(m.n)); }
  else if (m.t === 'gro') { if (mine && !game.host) { const had = game.P.size; gameSetP(m.P); if (game.P.size > had && game.phase === 'lobby') gameSound('join', game.P.size); gamePaintWho(); } }
  else if (m.t === 'gq') {
    const a = Array.isArray(m.a) ? m.a.slice(0, 4).map(x => clipText(cleanText(String(x)), 40, 80)) : [];
    if (a.length < 2) return;
    const sid = s || 'old';
    if (gameLeft === sid) return;
    if (game && game.host && game.kind === 'trivia' && game.phase !== 'over' && game.s !== sid) return;
    if (!game || game.kind !== 'trivia' || game.s !== sid) { gameClear(); gameJoinIn(sid, m); gameShow(true); }
    gameTakeQ({ id, n: num(m.n, 0, 999, 1), of: num(m.of, 0, 99, 0), q: clipText(cleanText(String(m.q || '')), 120, 240), a, h: Array.isArray(m.h) ? m.h.map(x => num(x, 0, 3, 0)) : null, cat: String(m.cat || '').slice(0, 12), l: num(m.l, 0, 3, 0), v: num(m.v, 1, 500, 1), pk: String(m.pk || '').slice(0, 12), k: m.k, e: m.e, secs: num(m.secs, 5, 40, 15) });
  } else if (m.t === 'gans') {
    if (!game || game.kind !== 'trivia' || game.id !== id) return;
    if (game.host) gameTakeAnswer(m, name(m.who));
    else { game.done.add(String(m.g || '').slice(0, 12)); gamePaintWho(); }
  } else if (m.t === 'gres') {
    if (!game || game.kind !== 'trivia' || game.host || game.id !== id) return;
    if (Array.isArray(m.P)) gameSetP(m.P);
    else {
      /* A host on 1.12 or older: names and points only. */
      const o = m.scores && typeof m.scores === 'object' ? m.scores : {};
      gameSetP(Object.keys(o).map(k => ({ g: name(k) === gameMe() ? gameId : 'n:' + k, n: k, s: o[k], h: 3, ok: k === m.win, i: -1 })));
    }
    gameTakeRes({ c: num(m.c, 0, 3, 0), fast: String(m.fast || '').slice(0, 12), win: m.win ? name(m.win) : '' });
  } else if (m.t === 'gpick') {
    if (!mine || game.host || !Array.isArray(m.tiles)) return;
    gameSetP(m.P);
    gameTakePick({ turn: String(m.turn || '').slice(0, 12), tiles: m.tiles.slice(0, 12).map(x => ({ t: String(x.t || '').slice(0, 12), v: num(x.v, 0, 999, 0), x: x.x ? 1 : 0 })) });
  } else if (m.t === 'gtile') {
    if (!mine) return;
    const i = num(m.i, 0, 11, 0);
    if (game.host) { if (m.ask && String(m.g) === game.turn) gameTile(i); }
    else if (!m.ask) gameTakeTile(i);
  } else if (m.t === 'gpz') {
    if (!mine || game.host) return;
    game.paused = !!m.on;
    if (game.paused) clearTimeout(gameWd); else gameWatch(26000);
    gameRender();
  } else if (m.t === 'gover') {
    if (!mine || game.host) return;
    gameSetP(m.P);
    gameTakeOver({ n: num(m.n, 0, 999, 0), aw: (Array.isArray(m.aw) ? m.aw : []).slice(0, 3).map(x => [String(x[0] || '').slice(0, 4), name(x[1]), cleanText(String(x[2] || '')).slice(0, 24)]) });
  } else if (m.t === 'gend') { if (game && !game.host && (!m.s || game.s === s)) { gameClear(); game = null; gameRender(); } }
}
function gameJoinIn(s, m) {
  gameClear();
  game = gameNew({ host: false, s, hostName: cleanName(String(m.host || '')) || 'Someone', mode: GM_MODES[m.m] ? m.m : 'race', of: Number(m.of) | 0, lv: Number(m.l) | 0 });
  const g = String(m.g || '').slice(0, 12);
  if (g) game.P.set(g, gamePlayer(g, game.hostName));
  game.P.set(gameId, gamePlayer(gameId, gameMe()));
  if (s !== 'old') gameSend({ t: 'ghi', s, g: gameId, n: gameMe(), k: gameSeenText() });
}

/* ---- what is on the screen ---- */
function gameShow(called) {
  /* A friend's game opens by itself, also over the plain call screen. */
  if (typeof phone !== 'undefined' && phone && !phone.min && typeof phoneMin === 'function' && channelUp) phoneMin(true);
  if (called && ui.views.live.classList.contains('morse-on')) return toast('\u{1F3B2} ' + game.hostName + ' started a game: open Games');
  stg.pinnedAt = Date.now(); stageShow('games'); gameRender();
}
function gmColor(g) { const k = [...game.P.keys()].sort().indexOf(g); return GM_COLORS[(k < 0 ? 0 : k) % GM_COLORS.length]; }
function gmFace(p, cls) { const e = gmk('b', 'gm-face' + (cls ? ' ' + cls : ''), [...p.n][0].toUpperCase()); e.style.setProperty('--pc', gmColor(p.g)); e.title = p.n; return e; }
function gmTopic(id) { const lib = window.GirGirTrivia, t = lib && lib.topics.find(x => x.id === id); return t || GM_TOPIC_NAMES[id] && { id, icon: GM_TOPIC_NAMES[id][0], name: GM_TOPIC_NAMES[id][1] } || { id, icon: '\u2753', name: 'Question' }; }
/* The same names as in vendor/trivia.js, for a guest who has not loaded it. */
const GM_TOPIC_NAMES = { world: ['\u{1F30D}', 'World'], science: ['\u{1F52C}', 'Science'], animals: ['\u{1F43E}', 'Animals'], history: ['\u{1F3DB}\uFE0F', 'History'], sport: ['\u26BD', 'Sport'], screen: ['\u{1F3AC}', 'Movies'], arts: ['\u{1F3A8}', 'Arts'], food: ['\u{1F355}', 'Food'], arabia: ['\u{1F42A}', 'Arabia'], brain: ['\u{1F9E0}', 'Brain'] };
/* Small changes without drawing the whole screen again (a finger may be on it). */
function gamePaintWho() {
  const box = $('gameBox');
  if (!box || !game || game.kind !== 'trivia') return;
  const lobby = box.querySelector('.gm-in');
  if (lobby) {
    const have = new Set([...lobby.children].map(x => x.dataset.g));
    game.P.forEach(p => { if (!have.has(p.g)) { const c = gmk('span', 'gm-who'); c.dataset.g = p.g; c.append(gmFace(p), document.createTextNode(p.g === gameId ? 'You' : p.n)); lobby.append(c); } });
  }
  const row = box.querySelector('.gm-dots');
  if (row) {
    row.textContent = '';
    game.P.forEach(p => {
      const out = game.mode === 'hearts' && p.h <= 0;
      const f = gmFace(p, (game.done.has(p.g) ? 'done' : '') + (out ? ' out' : ''));
      row.append(f);
      if (game.mode === 'hearts' && p.g === gameId) row.append(gmk('span', 'gm-hearts', out ? '\u{1F47B}' : '\u2764\uFE0F'.repeat(p.h)));
    });
  }
  const say = box.querySelector('.gm-say');
  if (say && game.phase === 'ask') {
    const rest = [...game.P.values()].filter(p => !game.done.has(p.g) && p.g !== gameId && !(game.mode === 'hearts' && p.h <= 0));
    say.textContent = game.pick >= 0 ? '\u{1F512} ' + (game.ms / 1000).toFixed(1) + ' s' + (rest.length === 1 ? ' \u00b7 waiting for ' + rest[0].n : rest.length ? ' \u00b7 waiting for ' + rest.length : '')
      : !gameAlive() ? '\u{1F47B} Out of hearts: watch and cheer' : '';
  }
  const cut = box.querySelector('.gm-cut'), x2 = box.querySelector('.gm-x2');
  if (cut) cut.disabled = !game.cut || game.pick >= 0;
  if (x2) { x2.disabled = !game.dbl || game.pick >= 0; x2.classList.toggle('on', game.x2); x2.setAttribute('aria-pressed', String(game.x2)); }
}
function gameSetup(box) {
  if (!tables) tableLoad().then(() => { if (!game) gameRender(); }).catch(() => {});
  const at = tables ? tablePick(box) : 'trivia';
  if (at !== 'trivia') return tables.setup(box, at);
  const p = gamePrefs(), lib = window.GirGirTrivia;
  if (!lib) gameLoad().then(() => { if (!game) gameRender(); }).catch(() => {});
  const modes = gmk('div', 'gm-modes');
  Object.keys(GM_MODES).forEach(k => {
    const o = GM_MODES[k], b = gmBtn('gm-mode', '', () => { gamePref({ m: k }); gameFeel(8); gameSound('go'); gameRender(); });
    b.style.setProperty('--c', o.c); b.setAttribute('aria-pressed', String(p.m === k));
    b.append(gmk('i', '', o.icon), gmk('b', '', o.name), gmk('small', '', o.tip));
    modes.append(b);
  });
  const chips = gmk('div', 'gm-topics');
  const all = Object.keys(GM_TOPIC_NAMES), on = p.tp.filter(x => all.includes(x));
  all.forEach(id => {
    const b = gmBtn('gm-topic', '', () => {
      const set = new Set(on); if (set.has(id)) set.delete(id); else set.add(id);
      gamePref({ tp: set.size === all.length ? [] : [...set] }); gameFeel(6); gameSound('go'); gameRender();
    });
    b.setAttribute('aria-pressed', String(on.includes(id)));
    b.append(gmk('i', '', GM_TOPIC_NAMES[id][0]), gmk('small', '', GM_TOPIC_NAMES[id][1]));
    chips.append(b);
  });
  chips.classList.toggle('all', !on.length);
  const opts = gmk('div', 'gm-opts');
  if (p.m !== 'board') opts.append(gmBtn('gm-opt', GM_LEVELS[p.l], () => { gamePref({ l: (p.l + 1) % 4 }); gameFeel(6); gameRender(); }));
  if (p.m === 'race') opts.append(gmBtn('gm-opt', p.of + ' questions', () => { gamePref({ of: { 10: 15, 15: 25, 25: 10 }[p.of] }); gameFeel(6); gameRender(); }));
  const snd = gmBtn('gm-opt ic', p.snd ? '\u{1F50A}' : '\u{1F507}', () => { gamePref({ snd: p.snd ? 0 : 1 }); gameRender(); gameSound('go'); });
  snd.setAttribute('aria-label', 'Game sounds'); snd.setAttribute('aria-pressed', String(p.snd));
  const bz = gmBtn('gm-opt', '\u{1F6CE}\uFE0F Buzzer', gameStartBuzz);
  bz.title = 'You ask out loud, the first to buzz wins';
  opts.append(bz, snd);
  const go = gmBtn('gm-play', '', () => { gameFeel(20); gameTrivia(); });
  go.append(gmk('b', '', '\u25B6 Play'), gmk('small', '', gamePlayers() > 1 ? gamePlayers() + ' players, everyone joins by itself' : 'On your own, or with whoever joins'));
  let line = 'Loading the questions\u2026';
  if (lib) {
    const s = gameSeenLoad(), n = lib.left(s.b, on, p.m === 'board' ? 0 : p.l);
    line = n > 0 ? '\u267E\uFE0F ' + n.toLocaleString('en') + ' questions new to you, then endless' : '\u267E\uFE0F You have seen them all: endless ones from here';
  }
  box.append(modes, chips, opts, go, gmk('p', 'gm-hint', line));
}
function gameTop(box) {
  const top = gmk('div', 'gm-top');
  const m = GM_MODES[game.mode];
  top.append(gmk('span', '', m.icon + ' ' + (game.phase === 'lobby' ? m.name : game.of ? Math.min(game.n || 1, game.of) + ' / ' + game.of : 'Question ' + game.n)));
  const r = gmk('span', 'gm-topr');
  if (game.host && ['shown', 'rank'].includes(game.phase) && !game.over) {
    const z = gmBtn('gm-ib', game.paused ? '\u25B6' : '\u23F8', () => gamePause(!game.paused)); z.setAttribute('aria-label', game.paused ? 'Go on' : 'Pause');
    const nx = gmBtn('gm-ib', '\u23ED', () => { gameFeel(10); gameNext(); }); nx.setAttribute('aria-label', 'Next question');
    r.append(z, nx);
  }
  const x = gmBtn('gm-ib', '\u2715', () => {
    /* Two taps to stop it for everyone. */
    if (game && game.host && game.P.size > 1 && x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'End for all?'; x.classList.add('sure'); setTimeout(() => { if (x.isConnected) { x.dataset.sure = ''; x.textContent = '\u2715'; x.classList.remove('sure'); } }, 2500); return; }
    gameEnd(true);
  });
  x.setAttribute('aria-label', game.host ? 'End the game' : 'Leave the game');
  r.append(x); top.append(r); box.append(top);
}
function gameRender() {
  const box = $('gameBox');
  if (!box) return;
  if (game && game.kind === 'tg') return tables.draw();
  box.textContent = '';
  box.dataset.ph = game ? game.kind === 'buzz' ? 'buzz' : game.phase : 'setup';
  box.style.setProperty('--gc', game && game.kind === 'trivia' ? GM_MODES[game.mode].c : '#ff5fa2');
  if (!game) return gameSetup(box);
  if (game.kind === 'buzz') return gameRenderBuzz(box);
  gameTop(box);
  if (game.lost) {
    const w = gmk('div', 'gm-mid');
    w.append(gmk('div', 'gm-big', '\u{1F4F4}'), gmk('div', 'gm-win', game.hostName + '\u2019s phone went quiet'), gmBtn('gm-next', 'Leave the game', () => gameEnd(false)));
    box.append(w);
    return;
  }
  if (game.phase === 'lobby') {
    const w = gmk('div', 'gm-mid');
    const left = Math.ceil((game.at + GM_LOBBY_MS - 500 - Date.now()) / 1000);
    w.append(gmk('div', 'gm-count', left > 3 ? 'Ready?' : left > 0 ? String(left) : 'GO!'), gmk('div', 'gm-in'), gmk('p', 'gm-hint', { race: 'Fast and right wins. The last question counts double.', board: 'Take turns to pick. Your own pick counts double.', hearts: 'A wrong answer costs a heart. Last one standing wins.' }[game.mode]));
    box.append(w);
    gamePaintWho();
  } else if (game.phase === 'pick') gameRenderPick(box);
  else if (game.phase === 'rank') gameRenderRank(box);
  else if (game.phase === 'over') gameRenderOver(box);
  else gameRenderQ(box);
}
function gameRenderBuzz(box) {
  const board = () => {
    const names = Object.keys(gameScores).sort((a, b) => gameScores[b] - gameScores[a]);
    return names.length ? gmk('div', 'gm-score', names.map(n => n + ' ' + gameScores[n]).join('  \u00b7  ')) : null;
  };
  box.append(gmk('div', 'gm-top', '\u{1F6CE}\uFE0F Buzzer \u00b7 ' + (game.host ? 'ask out loud' : game.hostName + ' asks')));
  if (game.phase === 'open') {
    const b = gmBtn('gm-buzz' + (game.mine ? ' done' : ''), game.mine ? 'BUZZED!' : 'BUZZ', e => { if (e.detail === 0) gameBuzz(); });
    /* Any finger, at once, felt as hard as it was hit. */
    padTouch(b, { down(p) { b.classList.add('press'); touchBuzz(p.vel * 1.4); gameBuzz(); }, up() { b.classList.remove('press'); } });
    box.append(b);
  } else box.append(gmk('div', 'gm-win gm-popin', '\u{1F3C6} ' + (game.win === gameMe() ? 'You were first!' : game.win + ' was first')));
  const b = board(); if (b) box.append(b);
  if (game.host && game.phase !== 'open') {
    const row = gmk('div', 'gm-pick');
    row.append(gmBtn('gm-next', 'Next round', gameStartBuzz), gmBtn('gm-stop', 'End game', () => gameEnd(true)));
    box.append(row);
  } else if (!game.host && game.phase !== 'open') box.append(gmk('p', 'gm-hint', 'Waiting for ' + game.hostName + '\u2026'));
}
function gameRenderQ(box) {
  const t = gmTopic(game.cat), me = game.P.get(gameId);
  if (game.phase === 'intro') {
    const c = gmk('div', 'gm-card');
    c.append(gmk('i', '', t.icon), gmk('b', '', t.name));
    const extra = game.mode === 'board' ? game.v + ' points' + (game.pk ? ' \u00b7 double for ' + (game.pk === gameId ? 'you' : (game.P.get(game.pk) || { n: 'the picker' }).n) : '')
      : game.v > 1 ? '\u2B50 Last one: double points' : ['', '\u25CF\u25CB\u25CB', '\u25CF\u25CF\u25CB', '\u25CF\u25CF\u25CF'][game.l] || '';
    c.append(gmk('small', '', extra));
    if (game.v > 1 && game.mode !== 'board') c.classList.add('gold');
    const w = gmk('div', 'gm-mid'); w.append(c); box.append(w);
    return;
  }
  const flag = game.q.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
  const q = gmk('div', 'gm-q', flag ? game.q.replace(flag[0], '').trim() : game.q);
  if (game.q.length > 70) q.classList.add('long');
  if (flag) q.append(gmk('span', 'gm-flag', flag[0]));
  box.append(q);
  const grid = gmk('div', 'gm-ans' + (game.phase === 'shown' && !game.opened ? ' drum' : '')), open = game.phase === 'shown' && game.opened;
  game.a.forEach((s, i) => {
    let cls = 'gm-a';
    if (game.phase === 'ask' && game.pick < 0) cls += ' deal';
    if (game.pick === i) cls += ' picked';
    else if (game.phase === 'ask' && game.pick >= 0) cls += ' dim';
    if (game.hid.includes(i)) cls += ' cut';
    if (open) cls += i === game.c ? ' right' : game.pick === i ? ' wrong' : ' dim';
    const b = gmBtn(cls, s, e => { if (e.detail === 0) gameAnswer(i); });
    if (s.length > 22) b.classList.add('small');
    b.dataset.i = String(i);
    b.disabled = game.phase !== 'ask' || game.pick >= 0 || game.hid.includes(i) || Date.now() > game.ends || !gameAlive();
    if (open) {
      const who = [...game.P.values()].filter(p => p.i === i);
      if (who.length && game.P.size > 1) { const r = gmk('span', 'gm-picks'); who.slice(0, 5).forEach(p => r.append(gmFace(p))); b.append(r); }
    }
    grid.append(b);
  });
  /* The answer pad: press one (you feel it), slide to another to change
     your mind, let go to answer; or flick from where you pressed toward
     an answer (up-left = top left, down = the one below...). */
  const ansAt = (x, y) => { const el = document.elementFromPoint(x, y); const a = el && el.closest ? el.closest('.gm-a') : null; return a && grid.contains(a) && !a.disabled ? a : null; };
  padTouch(grid, {
    down(p) { const a = ansAt(p.x, p.y); p.a = a; p.a0 = a; if (a) { a.classList.add('press'); touchBuzz(p.vel); } },
    move(p) {
      const a = ansAt(p.x, p.y);
      if (a && a !== p.a) { if (p.a) p.a.classList.remove('press'); p.a = a; a.classList.add('press'); touchBuzz(0.5); }
    },
    up(p, sw, cancelled) {
      if (p.a) p.a.classList.remove('press');
      if (cancelled || !game || game.phase !== 'ask') return;
      let i = p.a ? Number(p.a.dataset.i) : -1;
      if (p.a0 && (sw || (p.moved >= TOUCH_SWIPE_PX && Date.now() - p.t0 <= TOUCH_SWIPE_MS))) {
        const s0 = Number(p.a0.dataset.i);
        const ax = Math.abs(p.dx), ay = Math.abs(p.dy);
        const col = ax < ay * 0.45 ? s0 % 2 : (p.dx > 0 ? 1 : 0);
        const row = ay < ax * 0.45 ? (s0 >> 1) : (p.dy > 0 ? 1 : 0);
        i = row * 2 + col;
      }
      if (i >= 0 && i < game.a.length) gameAnswer(i);
    }
  });
  if (game.phase === 'ask') {
    const bar = gmk('i', 'gm-time');
    bar.style.animationDuration = game.secs + 's';
    bar.style.animationDelay = -(Date.now() - game.t0) / 1000 + 's';
    if (game.ends - Date.now() < 5000) bar.classList.add('hurry');
    box.append(bar, grid);
    const foot = gmk('div', 'gm-foot');
    foot.append(gmk('div', 'gm-dots'), gmk('span', 'gm-say'));
    if (gameAlive()) {
      const pow = gmk('div', 'gm-pow' + (game.pick >= 0 ? ' off' : ''));
      if (game.hx) { const c = gmBtn('gm-cut', '\u2702\uFE0F 50:50', gameCut); c.title = 'Take two wrong ones away, once a game'; pow.append(c); }
      if (game.mode === 'race' && game.s !== 'old') { const d = gmBtn('gm-x2', '\u2716\uFE0F2', gameDouble); d.setAttribute('aria-label', 'Double points for this one, once a game'); pow.append(d); }
      foot.append(pow);
    }
    box.append(foot);
    gamePaintWho();
  } else {
    box.append(grid);
    const w = gmk('div', 'gm-foot gm-res');
    if (open) {
      const ok = me && me.ok;
      const out = game.mode === 'hearts' && me;
      w.append(gmk('div', 'gm-win gm-popin' + (ok ? ' good' : ''), ok ? ['Yes!', 'Correct!', 'Brilliant!', 'You got it!', 'Spot on!'][game.n % 5] + (me.d ? ' +' + me.d.toLocaleString('en') : '')
        : game.pick >= 0 ? (out ? (me.h > 0 ? '\u{1F494} One heart gone' : '\u{1F47B} Out of hearts!') : 'Not this time') : out && !gameAlive() ? '\u{1F47B} ' + game.a[game.c] : '\u23F0 Time\u2019s up'));
      if (ok && me.st >= 3) w.append(gmk('span', 'gm-streak', '\u{1F525} ' + me.st + ' in a row'));
      else if (ok && game.fast === gameId && game.P.size > 1) w.append(gmk('span', 'gm-streak', '\u26A1 Fastest'));
      else if (!ok && game.win) w.append(gmk('span', 'gm-hint', '\u26A1 ' + game.win + ' was fastest'));
      if (game.paused) w.append(gmk('span', 'gm-hint', game.host ? 'Paused: \u25B6 to go on' : 'Paused by ' + game.hostName));
    }
    box.append(w);
  }
}
function gameReacts() {
  const r = gmk('div', 'gm-reacts');
  if (game.P.size < 2 || typeof reactSend !== 'function') return r;
  KEPT_POPS.forEach((p, i) => { const b = gmBtn('', p[0], () => { reactSend('*', i); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }); b.setAttribute('aria-label', 'Send ' + p[0] + ' to everyone'); r.append(b); });
  return r;
}
function gmSorted(key) { return [...game.P.values()].sort((a, b) => (game.mode === 'hearts' ? (b.h > 0) - (a.h > 0) || b.h - a.h : 0) || b[key] - a[key] || a.n.localeCompare(b.n)); }
function gameRenderRank(box) {
  game.P.forEach(p => { p.was = p.s - p.d; });
  const now = gmSorted('s'), old = gmSorted('was'), max = Math.max(1, now[0].s, ...now.map(p => p.s));
  const list = gmk('div', 'gm-rank');
  const first = !game.hop; game.hop = 1;
  now.slice(0, 6).forEach((p, i) => {
    const r = gmk('div', 'gm-row' + (p.g === gameId ? ' me' : '') + (game.mode === 'hearts' && p.h <= 0 ? ' out' : ''));
    r.style.setProperty('--pc', gmColor(p.g));
    r.style.setProperty('--w0', (first ? p.was : p.s) / max * 100 + '%'); r.style.setProperty('--w1', p.s / max * 100 + '%');
    const pts = gmk('span', 'gm-pts', (first ? p.was : p.s).toLocaleString('en'));
    r.append(gmk('i', 'gm-no', i === 0 ? '\u{1F451}' : String(i + 1)), gmFace(p), gmk('span', 'gm-nm', p.g === gameId ? 'You' : p.n));
    if (game.mode === 'hearts') r.append(gmk('span', 'gm-hearts', p.h > 0 ? '\u2764\uFE0F'.repeat(p.h) : '\u{1F47B}'));
    if (p.st >= 3) r.append(gmk('span', 'gm-streak', '\u{1F525}' + p.st));
    if (p.d) r.append(gmk('span', 'gm-plus', '+' + p.d.toLocaleString('en')));
    r.append(pts);
    list.append(r);
    if (first && !musCalmSafe()) {
      const from = old.indexOf(p) - i;
      requestAnimationFrame(() => {
        if (from && r.animate) { const h = r.offsetHeight + 6; r.animate([{ transform: 'translateY(' + from * h + 'px)' }, { transform: 'translateY(' + from * h + 'px)', offset: 0.45 }, { transform: 'translateY(0) scale(1.03)', offset: 0.85 }, { transform: 'none' }], { duration: 1300, easing: 'cubic-bezier(.3,1.2,.4,1)' }); if (from > 0 && p.g === gameId) setTimeout(() => { if (game && game.phase === 'rank') { gameSound('up'); gameFeel([10, 40, 20]); } }, 620); }
        const t0 = performance.now(), run = t => { const k = Math.min(1, Math.max(0, (t - t0) / 700)); pts.textContent = Math.round(p.was + (p.s - p.was) * k).toLocaleString('en'); if (k < 1 && pts.isConnected) requestAnimationFrame(run); };
        run(t0);
      });
    } else pts.textContent = p.s.toLocaleString('en');
  });
  box.append(list);
  const rest = now.length - 6; if (rest > 0) box.append(gmk('p', 'gm-hint', '+' + rest + ' more'));
  box.append(gameReacts());
  if (game.paused) box.append(gmk('p', 'gm-hint', game.host ? (game.quiet >= 3 ? 'Still playing? ' : 'Paused. ') + '\u25B6 to go on' : 'Paused by ' + game.hostName));
  else { const b = gmk('i', 'gm-time thin'); b.style.animationDuration = GM_RANK_MS + 'ms'; box.append(b); }
}
function gameRenderPick(box) {
  const mine = game.turn === gameId, p = game.P.get(game.turn);
  const say = gmk('div', 'gm-win gm-popin', mine ? '\u{1F449} Your pick, worth double' : (p ? p.n : 'Someone') + ' is picking\u2026');
  const g = gmk('div', 'gm-tiles' + (mine ? ' mine' : ''));
  game.tiles.slice(0, 4).forEach(t => { const x = gmTopic(t.t), h = gmk('div', 'gm-th'); h.append(gmk('i', '', x.icon), gmk('small', '', x.name)); g.append(h); });
  game.tiles.forEach((t, i) => {
    const b = gmBtn('gm-tile', t.x ? '' : String(t.v), () => gameTap(i));
    b.disabled = !!t.x || !mine; b.dataset.v = t.v; if (t.x) b.classList.add('gone');
    b.setAttribute('aria-label', gmTopic(t.t).name + ' for ' + t.v);
    b.style.animationDelay = (game.n ? 0 : i * 45) + 'ms';
    g.append(b);
  });
  const bar = gmk('i', 'gm-time thin'); bar.style.animationDuration = GM_PICK_MS + 'ms'; bar.style.animationDelay = -(GM_PICK_MS - (game.pickEnds - Date.now())) + 'ms';
  box.append(say, g, bar, gmScores());
}
function gmScores() { const r = gmk('div', 'gm-dots'); gmSorted('s').slice(0, 6).forEach(p => { const s = gmk('span', 'gm-mini'); s.append(gmFace(p), document.createTextNode(p.s.toLocaleString('en'))); r.append(s); }); r.classList.add('gm-minis'); r.dataset.keep = '1'; return r; }
function gameRenderOver(box) {
  const now = gmSorted('s'), done = game.step === 9;
  const pod = gmk('div', 'gm-podium');
  [1, 0, 2].forEach(i => {
    const p = now[i];
    if (!p) return;
    const c = gmk('div', 'gm-pod p' + (i + 1) + (done ? ' up' : ''));
    const bar = gmk('div', 'gm-step'); bar.append(gmk('b', '', ['\u{1F947}', '\u{1F948}', '\u{1F949}'][i]), gmk('span', '', p.s.toLocaleString('en')));
    c.append(gmFace(p), gmk('span', 'gm-nm', p.g === gameId ? 'You' : p.n), bar);
    pod.append(c);
  });
  const w = now[0], solo = now.length < 2, tie = now[1] && now[1].s === w.s && (game.mode !== 'hearts' || now[1].h === w.h);
  const f = gmk('div', 'gm-fin' + (done ? ' up' : ''));
  f.append(gmk('div', 'gm-win', solo ? '\u{1F3C6} ' + w.s.toLocaleString('en') + ' points in ' + game.n + ' questions' : tie ? '\u{1F91D} It\u2019s a tie!' : '\u{1F3C6} ' + (w.g === gameId ? 'You win!' : w.n + ' wins!')));
  const aw = (game.aw || []).map(a => a[0] + ' ' + a[1] + ': ' + a[2]);
  if (aw.length) { const r = gmk('div', 'gm-awards'); aw.forEach(x => r.append(gmk('span', '', x))); f.append(r); }
  f.append(gameReacts());
  const row = gmk('div', 'gm-pick');
  /* Anyone can start the next one: whoever taps hosts it. */
  row.append(gmBtn('gm-next', '\u25B6 Play again', () => { gameFeel(20); if (game && !game.host) gamePref({ m: game.mode }); gameTrivia(); }), gmBtn('gm-stop', 'Change game', () => { gameClear(); game = null; gameRender(); }));
  f.append(row);
  box.append(pod, f);
}
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) { gameClear(); if (tables) tables.stop(); game = null; gameLeft = ''; gameScores = {}; gameRender(); } });
setTimeout(gameRender, 0);
stg.chat = [];
stg.recs = [];
stg.incoming = {};
let chatRenderT = 0;
function renderChatSoon() { if (!chatRenderT) chatRenderT = setTimeout(() => { chatRenderT = 0; renderChat(); }, 250); }
function chatAdd(item) {
  item.at = item.at || Date.now();
  stg.chat.push(item);
  if (stg.chat.length > 80) stg.chat.shift();
  if (stg.tab === 'chat' || stg.tab === 'clips') renderChat();
}
function fmtSize(b) { return b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
const MEDIA_ICON = { photo: '\u{1F5BC}️', video: '\u{1F3AC}', voice: '\u{1F399}️' };
/* Chat filter (owner, 1 December): small chips over the chat - All, Text,
   Media (photos, videos, voice notes), Links (messages with a web address),
   Places (shared locations). Only the kinds present are offered; kept for
   this call. Web addresses in messages are tappable. */
var chatFilter = 'all';
const CHAT_URL = /\bhttps?:\/\/[^\s<>"']+/gi;
function chatKinds(it) {
  if (it.type === 'loc') return ['places'];
  if (it.type === 'media') return ['media'];
  if (it.type === 'text') { CHAT_URL.lastIndex = 0; return CHAT_URL.test(it.s) ? ['text', 'links'] : ['text']; }
  return ['other'];
}
function chatTextNode(s) {
  const span = document.createElement('span');
  span.dir = 'auto';
  let last = 0;
  CHAT_URL.lastIndex = 0;
  let m;
  while ((m = CHAT_URL.exec(s))) {
    let url = m[0].replace(/[).,!?;:]+$/, '');
    if (m.index > last) span.append(s.slice(last, m.index));
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'st-link';
    a.textContent = url.replace(/^https?:\/\//, '').slice(0, 60) + (url.length > 68 ? '\u2026' : '');
    span.append(a);
    last = m.index + url.length;
    CHAT_URL.lastIndex = last;
  }
  if (last < s.length) span.append(s.slice(last));
  return span;
}
function paintChatFilter() {
  const bar = $('chatFilter');
  if (!bar) return;
  const have = new Set();
  stg.chat.forEach(it => chatKinds(it).forEach(k => have.add(k)));
  const kinds = [['all', 'All'], ['text', 'Text'], ['media', 'Media'], ['links', 'Links'], ['places', 'Places']].filter(([k]) => k === 'all' || have.has(k));
  if (chatFilter !== 'all' && !have.has(chatFilter)) chatFilter = 'all';
  bar.hidden = kinds.length < 3;
  bar.innerHTML = '';
  kinds.forEach(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cf-chip';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(chatFilter === k));
    b.onclick = () => { chatFilter = k; renderChat(); };
    bar.append(b);
  });
}
/* One text, place, photo, video or voice note as a row (Text and Pulse).
   Compact (0.98 / 0.45): name, text and a small time at the end. */
function chatRow(it) {
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const tm = it => mk('time', 'st-time', chatClock(it.at));
  if (it.type === 'text') {
    const row = mk('div', 'st-msg' + (it.me ? ' me' : ''));
    if (!it.me) row.append(mk('b', null, it.who));
    row.append(chatTextNode(it.s), tm(it));
    return row;
  } else if (it.type === 'loc') {
    const a = mk('a', 'st-clip shared');
    a.href = 'https://maps.google.com/?q=' + it.lat.toFixed(6) + ',' + it.lng.toFixed(6);
    a.target = '_blank';
    a.rel = 'noopener';
    a.append(mk('span', 'st-clip-ic', '\u{1F4CD}'), mk('b', null, it.me ? 'Your location' : it.who + '’s location'), mk('small', null, 'Open in Maps'), tm(it));
    return a;
  } else if (it.type === 'media') {
    const row = mk('div', 'st-clip shared file');
    const pct = it.size ? Math.min(100, Math.round(it.got / it.size * 100)) : 0;
    const what = (it.me ? 'You' : it.who) + ' · ' + it.kind;
    const state = it.state === 'sending' ? 'Sending ' + pct + '%'
      : it.state === 'receiving' ? 'Getting ' + pct + '% of ' + fmtSize(it.size)
      : it.state === 'sent' ? 'Sent · ' + fmtSize(it.size)
      : it.state === 'saved' ? 'Saved' + (it.where ? ' in ' + it.where : '')
      : it.state === 'ready' ? fmtSize(it.size)
      : it.state === 'saving' ? 'Saving\u2026'
      : it.state === 'notsaved' ? 'Not saved'
      : 'Did not arrive';
    row.append(mk('span', 'st-clip-ic', MEDIA_ICON[it.kind] || '\u{1F4CE}'), mk('b', null, what), mk('small', null, state), tm(it));
    if ((it.state === 'saved' || it.state === 'ready' || it.state === 'sent' || it.state === 'notsaved') && (it.uri || it.url)) {
      const open = mk('button', 'st-mini', it.kind === 'voice' && it.url ? '▶' : 'Open');
      open.onclick = () => openMedia(it);
      row.append(open);
      if (it.kind === 'voice' && it.blob) {
        const pd = mk('button', 'st-mini', '\u{1F3B5}');
        pd.setAttribute('aria-label', 'Use as a sound in calls');
        pd.title = 'Use as a sound in calls';
        pd.onclick = () => soundToPad(it.blob, cleanText(it.who || '').slice(0, 14) || 'Voice');
        row.append(pd);
      }
      if (!it.me && it.kind === 'voice' && it.blob) {
        const sv = mk('button', 'st-mini', '\u{1F4BE}');
        sv.setAttribute('aria-label', 'Save this voice note on the phone');
        sv.onclick = () => saveBlob(it.blob, it.name);
        row.append(sv);
      } else if (!it.me && !it.uri && it.blob && navigator.canShare) {
        const sv = mk('button', 'st-mini', 'Save');
        sv.onclick = () => saveByShare(it);
        row.append(sv);
      }
    }
    if (it.state === 'notsaved' && it.blob) {
      const again = mk('button', 'st-mini', 'Retry');
      again.title = it.err || '';
      again.onclick = () => mediaSaveAgain(it);
      row.append(again);
    }
    if (it.state === 'sending' || it.state === 'receiving') {
      const bar = mk('i', 'st-prog');
      bar.style.width = pct + '%';
      row.append(bar);
    }
    return row;
  }
}
function renderChat() {
  const box = $('stageChat');
  if (!box) return;
  if (stg.tab === 'clips') { renderClips(); return; }
  paintChatFilter();
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
  box.innerHTML = '';
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const shown = chatFilter === 'all' ? stg.chat : stg.chat.filter(it => chatKinds(it).includes(chatFilter));
  const qy = typeof chatQuery === 'string' ? chatQuery : '';
  const found = qy ? shown.filter(it => [it.s, it.who, it.kind, it.name].some(v => v && String(v).toLowerCase().includes(qy))) : shown;
  found.forEach(it => { const row = chatRow(it); if (row) box.append(row); });
  if (!stg.chat.length) box.append(mk('p', 'st-empty', 'Write to everyone below, or Share a photo, video, voice note or your location.'));
  else if (!shown.length) box.append(mk('p', 'st-empty', 'Nothing of that kind yet.'));
  if (atEnd || stg.chat.length < 4) box.scrollTop = box.scrollHeight;
}
/* 24-hour clock, or the day too if it was not today. */
function chatClock(at) {
  const d = new Date(at || Date.now());
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return d.toDateString() === new Date().toDateString() ? hm : d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hm;
}
function openMedia(it) {
  if (it.kind === 'voice' && it.url) { new Audio(it.url).play().catch(() => {}); return; }
  const S = saverPlugin();
  if (it.uri && S) { S.open({ uri: it.uri, mime: it.mime }).catch(() => toast('No app here opens it', 3000)); return; }
  if (it.url) { const a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); }
}
function saveByShare(it) {
  try { navigator.share({ files: [new File([it.blob], it.name, { type: it.mime })] }).catch(() => {}); } catch (e) { openMedia(it); }
}
/* Typing a chat message: the bars stay as they are (owner, 28 December), the
   messages between them give the room; when the keyboard covers the page
   instead of shrinking it, the page leaves room for it (--kb). */
var kbLeast = { w: 0, h: 0 };
function chatKb() {
  const vv = window.visualViewport;
  const zoomed = vv && vv.scale > 1.02;
  /* From the screen's own bottom edge: an iPhone changes innerHeight as its
     keyboard comes, the page keeps its height. */
  const end = ui.views.live.getBoundingClientRect().bottom + scrollY;
  /* An iPhone (iOS 26 on) stops counting its strip with the tick a second
     after the keyboard is up, though it still covers the page: the least
     height seen in one go of typing is the true one. No jump either. */
  if (vv && !zoomed) {
    const w = Math.round(vv.width);
    if (kbLeast.w !== w || vv.height < kbLeast.h || vv.height > kbLeast.h + 160) kbLeast = { w, h: vv.height };
  }
  const kb = vv && !zoomed ? Math.max(0, Math.round(end - kbLeast.h)) : 0;
  document.body.style.setProperty('--kb', kb + 'px');
  /* An iPhone slides the page up to show the box, and the top bar with it.
     The box already has its room, so the page goes back where it was. */
  if (vv && !zoomed && (vv.offsetTop > 1 || scrollY > 0)) scrollTo(0, 0);
}
/* The table games' text boxes get the same room (a guess, my own word). */
const typeBox = t => (!t ? '' : t.id === 'chatIn' ? 'chat' : t.id === 'pulseIn' ? 'clips' : t.matches && t.matches('.tg-key, .tg-in') ? 'games' : '');
document.addEventListener('focusin', e => {
  const tab = typeBox(e.target);
  if (!tab) return;
  document.body.classList.add('typing');
  stg.pinnedAt = Date.now();
  kbLeast = { w: 0, h: 0 };
  if (tab !== 'games') stageShow(tab);
  chatKb();
});
document.addEventListener('focusout', e => {
  if (!typeBox(e.target)) return;
  document.body.classList.remove('typing');
  document.body.style.removeProperty('--kb');
  /* The page grows back a moment after the keyboard goes. */
  barHold = Date.now() + 450;
  setTimeout(() => { barSize(); callFit(); }, 480);
});
/* A tap beside the box puts the keyboard away. It goes by where the finger
   went down: the page can move under it as the keyboard comes. */
let tapBeside = false;
document.addEventListener('pointerdown', e => {
  tapBeside = !!typeBox(document.activeElement) && !!e.target.closest('#viewLive .stage, #viewLive .people-box') && !e.target.closest('input, button, a, label, form, .tg-mask');
}, true);
document.addEventListener('click', () => { if (tapBeside && typeBox(document.activeElement)) document.activeElement.blur(); tapBeside = false; });
if (window.visualViewport) ['resize', 'scroll'].forEach(n => window.visualViewport.addEventListener(n, () => { if (document.body.classList.contains('typing')) chatKb(); }));
[['chatForm', 'chatIn'], ['pulseForm', 'pulseIn']].forEach(([form, box]) => {
  if ($(form)) $(form).addEventListener('submit', e => { e.preventDefault(); if (!chatSay($(box).value)) return; $(box).value = ''; if (box === 'pulseIn') pulseSet('stream'); });
});
/* Text to everyone; true when it went. */
function chatSay(v) {
  const s = cleanText(v).slice(0, 500);
  if (!s) return false;
  if (!anyLinkOpen()) { toast('Not linked'); return false; }
  sendAll({ t: 'txt', s });
  chatAdd({ type: 'text', me: true, who: 'You', s });
  return true;
}
function takeText(m, who) {
  const s = cleanText(m.s).slice(0, 500);
  if (!s) return;
  chatAdd({ type: 'text', who, s });
  buzz(20);
  stageShow('chat', true);
  if (stg.tab !== 'chat' && stg.tab !== 'clips') toast('\u{1F4AC} ' + who + ': ' + clipText(s, 40), 3500);
}

/* Sending: in pieces over the call (phone to phone, Wi-Fi or not), waiting
   whenever a link has half a megabyte still to go, so talking keeps up. */
/* 16 KB a piece (0.98 / 0.45): Safari refuses to send a message of 64 KB
   or more over a call, and 48 KB of photo is over 64 KB once written as
   text, so photos from an iPhone never arrived. 16 KB is what every
   browser takes. */
const FT_CHUNK = 16 * 1024;
function onMobileData() {
  const b = document.querySelector('.brand .g5');
  if (b && b.dataset.kind) return b.dataset.kind === 'cell';
  const c = navigator.connection;
  return !!(c && c.type === 'cellular');
}
function openLinks() { return [dc].concat(extras.map(x => x.dc)).filter(c => c && c.readyState === 'open'); }
async function drainLinks() {
  for (let n = 0; n < 4000; n++) {
    if (!openLinks().some(c => c.bufferedAmount > 512 * 1024)) return;
    await new Promise(r => setTimeout(r, 25));
  }
}
function b64of(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
/* An iPhone photo in HEIC: sent as JPEG, which every phone can save and
   open. Left as it is if this browser cannot read it. */
async function heicToJpeg(f) {
  if (!/^image\/hei[cf]/i.test(f.type || '') && !/\.hei[cf]$/i.test(f.name || '')) return f;
  try {
    const bmp = await createImageBitmap(f);
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    if (!out) return f;
    return new File([out], String(f.name || 'photo').replace(/\.hei[cf]$/i, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return f; }
}
function mediaKind(mime) { return /^image\//.test(mime) ? 'photo' : /^video\//.test(mime) ? 'video' : /^audio\//.test(mime) ? 'voice' : ''; }
async function sendMedia(blob, name) {
  const kind = mediaKind(blob.type || '');
  if (!kind) { pop('Not sent', 'Only photos, videos and voice notes can be sent.', 'err'); return; }
  if (!anyLinkOpen()) { toast('Not linked'); return; }
  if (onMobileData() && blob.size > 1048576) {
    const ok = await askCard('\u{1F4F6} On mobile data', 'This ' + kind + ' is ' + fmtSize(blob.size) + '. It uses that much of your data, and of everyone who gets it. On Wi-Fi it is free.', 'Send anyway', 'Not now');
    if (!ok) return;
  }
  const id = Math.random().toString(36).slice(2, 10);
  const item = { type: 'media', me: true, who: 'You', kind, name, size: blob.size, got: 0, state: 'sending', url: URL.createObjectURL(blob), mime: blob.type };
  chatAdd(item);
  stg.pinnedAt = Date.now();
  if (!sosSend) stageShow('chat');
  sendAll({ t: 'fstart', id, name: String(name || kind).slice(0, 80), mime: blob.type, size: blob.size, sos: sosSend || undefined });
  for (let off = 0, i = 0; off < blob.size; off += FT_CHUNK, i++) {
    if (!anyLinkOpen()) { item.state = 'failed'; renderChat(); return; }
    await drainLinks();
    if (!sendAll({ t: 'fchunk', id, i, d: b64of(await blob.slice(off, off + FT_CHUNK).arrayBuffer()) })) {
      soundLog('a ' + kind + ' could not be sent');
      item.state = 'failed'; renderChat(); return;
    }
    item.got = Math.min(blob.size, off + FT_CHUNK);
    renderChatSoon();
  }
  sendAll({ t: 'fend', id });
  item.state = 'sent';
  renderChat();
}
/* Keeps something on this phone: the app puts it in the Girgir folder
   (Music for sound, Pictures or Movies); a browser downloads it. */
async function saveBlob(blob, name) {
  const S = saverPlugin();
  if (!S) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    return;
  }
  try {
    const { id } = await S.start({ name, mime: (blob.type || 'audio/webm').split(';')[0] });
    for (let off = 0; off < blob.size; off += FT_CHUNK) await S.append({ id, b64: b64of(await blob.slice(off, off + FT_CHUNK).arrayBuffer()) });
    const r = await S.finish({ id });
    toast('Saved in ' + (r.where || 'the phone') + ' \u203a Girgir', 2500);
  } catch (e) { toast('Could not save it on this phone', 3000); }
}
const FT_KEEP_MAX = 25 * 1048576;
/* Save a received photo or video from its copy (after the first try failed,
   or from Retry). */
async function mediaSaveAgain(item) {
  const S = saverPlugin();
  if (!S || !item.blob) { item.state = 'ready'; renderChat(); return; }
  item.state = 'saving';
  renderChat();
  try {
    const { id } = await S.start({ name: item.name, mime: item.mime });
    for (let off = 0; off < item.blob.size; off += FT_CHUNK) await S.append({ id, b64: b64of(await item.blob.slice(off, off + FT_CHUNK).arrayBuffer()) });
    const r = await S.finish({ id });
    item.state = 'saved'; item.uri = r.uri; item.where = r.where;
  } catch (e) {
    item.err = String((e && e.message) || e || '');
    item.state = 'notsaved';
  }
  renderChat();
}
function saverPlugin() {
  const c = window.Capacitor;
  return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Saver;
}
/* Receiving: saved straight to the phone as it arrives (the app: Pictures,
   Movies or Music / Girgir; a browser: a download), never shown here. */
function takeFile(m, who) {
  const S = saverPlugin();
  if (m.t === 'fstart') {
    const mime = String(m.mime || ''), kind = mediaKind(mime);
    if (!kind || !m.id || stg.incoming[m.id]) return;
    const item = { type: 'media', who, kind, name: cleanText(m.name).replace(/[\\/]/g, '_').slice(0, 80) || kind, size: Number(m.size) || 0, got: 0, state: 'receiving', mime, sos: String(m.sos || '').slice(0, 16) };
    const inc = { item, parts: [], chain: Promise.resolve(), nid: null, failed: false };
    stg.incoming[m.id] = inc;
    /* Photos and videos save straight to the phone; a voice note stays in
       Girgir (▶ in Chat) unless they tap Save: quieter for the phone. */
    if (S && kind !== 'voice') inc.chain = S.start({ name: item.name, mime }).then(r => { inc.nid = r.id; }).catch(() => { inc.failed = true; });
    chatAdd(item);
    stageShow('chat', true);
    toast(MEDIA_ICON[kind] + ' ' + who + ' is sending a ' + (kind === 'voice' ? 'voice note' : kind), 2500);
  } else if (m.t === 'fchunk') {
    const inc = stg.incoming[m.id];
    if (!inc || inc.failed) return;
    const d = String(m.d || '');
    inc.item.got += Math.floor(d.length * 3 / 4);
    if (S && inc.item.kind !== 'voice') inc.chain = inc.chain.then(() => inc.failed ? null : S.append({ id: inc.nid, b64: d })).catch(e => { inc.failed = true; inc.err = String((e && e.message) || e); });
    /* A copy is kept as it arrives (up to 25 MB, 0.98 / 0.45): a photo that
       came through is never lost because saving it on the phone failed. */
    if (!S || inc.item.kind === 'voice' || inc.item.size <= FT_KEEP_MAX) inc.parts.push(d);
    renderChatSoon();
  } else if (m.t === 'fend') {
    const inc = stg.incoming[m.id];
    if (!inc) return;
    delete stg.incoming[m.id];
    const item = inc.item;
    /* Pieces missing (the sender's browser refused them): say so, rather
       than save half a photo. */
    if (item.size && item.got < item.size) {
      item.state = 'failed';
      if (S && inc.nid) S.cancel({ id: inc.nid }).catch(() => {});
      soundLog('a ' + item.kind + ' arrived incomplete (' + item.got + ' of ' + item.size + ')');
      renderChat();
      return;
    }
    if (inc.parts.length) {
      const blob = new Blob(inc.parts.map(b => Uint8Array.from(atob(b), c => c.charCodeAt(0))), { type: item.mime });
      item.blob = blob;
      item.url = URL.createObjectURL(blob);
      if (item.sos && item.kind === 'photo') sosPhotoIn(item);
    }
    if (S && item.kind !== 'voice') {
      inc.chain.then(() => { if (inc.failed) throw new Error(inc.err || 'failed'); return S.finish({ id: inc.nid }); })
        .then(r => { item.state = 'saved'; item.uri = r.uri; item.where = r.where; buzz(30); renderChat(); })
        .catch(e => {
          if (inc.nid) S.cancel({ id: inc.nid }).catch(() => {});
          item.err = String((e && e.message) || e || '');
          soundLog('saving a ' + item.kind + ' failed (' + item.err + ')');
          /* Try once more in one go from the copy; only then say so. */
          if (item.blob) mediaSaveAgain(item);
          else { item.state = 'failed'; renderChat(); }
        });
    } else {
      item.state = 'ready';
      if (item.kind !== 'voice' && item.url) {
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.name;
        document.body.append(a);
        a.click();
        a.remove();
        item.state = 'saved';
        item.where = 'Downloads';
      }
      buzz(30);
      renderChat();
    }
  }
}
if ($('sharePhoto')) $('sharePhoto').onclick = () => { const p = $('mediaPick'); p.accept = 'image/*'; p.click(); };
if ($('shareVideo')) $('shareVideo').onclick = () => { const p = $('mediaPick'); p.accept = 'video/*'; p.click(); };
if ($('mediaPick')) $('mediaPick').onchange = async () => {
  const files = [...$('mediaPick').files];
  $('mediaPick').value = '';
  openShare(false);
  for (const f of files) {
    const j = await heicToJpeg(f);
    await sendMedia(j, j.name || f.name);
  }
};
if ($('shareVoice')) $('shareVoice').onclick = () => { openShare(false); recToggle(); };

/* A small question card: two buttons, or a box to type in. */
function askCard(title, text, yes, no, input) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet ask-sheet';
    const card = document.createElement('div');
    card.className = 'sheet-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    const h = document.createElement('h2');
    h.className = 'ask-title';
    h.textContent = title;
    card.append(h);
    if (text) { const p = document.createElement('p'); p.className = 'snd-hint'; p.textContent = text; card.append(p); }
    let box = null;
    if (input != null) {
      box = document.createElement('input');
      box.type = 'text'; box.maxLength = 40; box.value = input; box.dir = 'auto';
      box.className = 'ask-in';
      card.append(box);
    }
    const row = document.createElement('div');
    row.className = 'help-foot';
    const b1 = document.createElement('button'); b1.className = 'btn primary'; b1.textContent = yes;
    const b2 = document.createElement('button'); b2.className = 'btn'; b2.textContent = no;
    const done = v => { wrap.remove(); resolve(v); };
    b1.onclick = () => done(box ? (cleanText(box.value).slice(0, 40) || input) : true);
    b2.onclick = () => done(box ? null : false);
    wrap.addEventListener('click', e => { if (e.target === wrap) done(box ? null : false); });
    row.append(b1, b2);
    card.append(row);
    wrap.append(card);
    document.body.append(wrap);
    if (box) setTimeout(() => { box.focus(); box.select(); }, 50);
  });
}

/* Record: ⏺ under Ping records a voice note (with your voice effect) on
   this phone; it lands in Clips to play, send to everyone or delete. */
var recSession = null;
const REC_MAX_MS = 5 * 60 * 1000;
async function recToggle() {
  if (recSession) { recStop(); return; }
  if (typeof MediaRecorder === 'undefined') { pop('No recording here', 'This browser cannot record.', 'err'); return; }
  /* The one microphone (0.96 / 0.43), never a second one. */
  try { await acquireMic(); } catch (e) { toast(micBlockedText(), 4000); return; }
  const stream = micRaw, own = false;
  const ctx = audio();
  const src = ctx.createMediaStreamSource(stream), g = ctx.createGain(), dest = ctx.createMediaStreamDestination();
  g.gain.value = micGain / 100;
  let tail = g, built = null;
  if (voice !== 'off' && !micDirect) { try { built = buildVoice(ctx, voice); if (built) { g.connect(built.input); tail = built.output; } } catch (e) { built = null; } }
  src.connect(g);
  tail.connect(dest);
  /* A level reader for the recorder's moving wave (0.94 / 0.41). */
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  tail.connect(an);
  const chunks = [];
  let mr;
  try { mr = new MediaRecorder(dest.stream); } catch (e) { if (own) stream.getTracks().forEach(t => t.stop()); return; }
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.start(500);
  recSession = { mr, chunks, start: Date.now(), stream, own, src, g, built, voice, an, paused: false, pausedMs: 0, pausedAt: 0 };
  recSession.tick = setInterval(() => { renderClips(); recDeckPaint(); if (recElapsed(recSession) > REC_MAX_MS) recStop(); }, 500);
  const b = $('btnRec');
  if (b) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', 'Stop recording'); }
  stg.pinnedAt = Date.now();
  stageShow('clips');
  recDeckShow(true);
}
/* How long it has recorded, leaving out the pauses. */
function recElapsed(r) { return (r.paused ? r.pausedAt : Date.now()) - r.start - r.pausedMs; }
function recPause() {
  const r = recSession;
  if (!r) return;
  try {
    if (r.paused) { r.mr.resume(); r.pausedMs += Date.now() - r.pausedAt; r.paused = false; }
    else { r.mr.pause(); r.pausedAt = Date.now(); r.paused = true; }
  } catch (e) { return; }
  buzz(8);
  recDeckPaint();
  renderClips();
}
/* The recorder deck (0.94 / 0.41): while recording, Pulse is all recorder:
   a blinking REC light and the time on the left, the sound as a moving wave
   in the middle, Pause and Stop on the right. */
let recRaf = 0;
function recDeckShow(on) {
  const stage = $('stage');
  if (!stage) return;
  let d = $('recDeck');
  if (on && !d) {
    d = document.createElement('div');
    d.id = 'recDeck';
    d.className = 'rec-deck-pane';
    d.innerHTML = '<div class="rd-left"><span class="rd-light" aria-hidden="true"></span><b class="rd-state">REC</b><span class="rd-time" id="recDeckTime">0:00</span></div>' +
      '<canvas class="rd-wave" id="recDeckWave" aria-hidden="true"></canvas>' +
      '<div class="rd-btns"><button class="rd-btn" id="btnRecPause" aria-label="Pause recording"></button>' +
      '<button class="rd-btn stop" id="btnRecStop" aria-label="Stop recording"><i></i></button></div>';
    stage.append(d);
    $('btnRecPause').onclick = recPause;
    $('btnRecStop').onclick = () => recStop();
  }
  if (d) d.hidden = !on;
  stage.classList.toggle('recording', !!on);
  cancelAnimationFrame(recRaf);
  if (on) { recDeckPaint(); recRaf = requestAnimationFrame(recDeckFrame); }
}
function recDeckPaint() {
  const r = recSession, d = $('recDeck');
  if (!r || !d) return;
  const s = Math.floor(recElapsed(r) / 1000);
  $('recDeckTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  d.classList.toggle('paused', r.paused);
  d.querySelector('.rd-state').textContent = r.paused ? 'PAUSED' : 'REC';
  const pb = $('btnRecPause');
  pb.innerHTML = r.paused ? '<i class="play"></i>' : '<i class="bars"></i>';
  pb.setAttribute('aria-label', r.paused ? 'Carry on recording' : 'Pause recording');
}
function recDeckFrame() {
  const r = recSession, c = $('recDeckWave');
  if (!r || !c) return;
  const { w, h } = fitCanvas(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const buf = new Float32Array(r.an.fftSize);
  r.an.getFloatTimeDomainData(buf);
  g.lineWidth = Math.max(2, h / 60);
  g.strokeStyle = r.paused ? 'rgba(240, 168, 48, 0.5)' : '#e2574c';
  g.beginPath();
  for (let i = 0; i < buf.length; i += 4) {
    const x = i / (buf.length - 1) * w, y = h / 2 + (r.paused ? 0 : buf[i]) * h * 0.9;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke();
  recRaf = requestAnimationFrame(recDeckFrame);
}
function recStop() {
  const r = recSession;
  recSession = null;
  if (!r) return;
  clearInterval(r.tick);
  recDeckShow(false);
  setTimeout(micPolicy, 0);
  const ms = recElapsed(r);
  r.mr.onstop = () => {
    if (r.own) r.stream.getTracks().forEach(t => t.stop());
    try { r.src.disconnect(); r.g.disconnect(); } catch (e) {}
    if (r.built) r.built.nodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
    if (ms < 500 || !r.chunks.length) { renderClips(); return; }
    const blob = new Blob(r.chunks, { type: (r.mr.mimeType || 'audio/webm').split(';')[0] });
    stg.recs.unshift({ blob, url: URL.createObjectURL(blob), ms, voice: r.voice, at: Date.now(), n: (stg.recN = (stg.recN || 0) + 1) });
    if (stg.recs.length > 8) { const old = stg.recs.pop(); URL.revokeObjectURL(old.url); }
    renderClips();
  };
  try { r.mr.stop(); } catch (e) {}
  const b = $('btnRec');
  if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Record a voice note'); }
}
if ($('btnRec')) $('btnRec').onclick = () => recToggle();
function recRow(r) {
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const mmss = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const ext = /mp4/.test(r.blob.type) ? 'm4a' : 'webm', row = mk('div', 'st-clip rec');
  const key = (t, label, fn) => { const b = mk('button', 'st-mini', t); b.setAttribute('aria-label', label); b.onclick = fn; return b; };
  const face = r.voice && r.voice !== 'off' ? ' ' + voiceInfo(r.voice).face : '';
  row.append(mk('b', null, 'Recording' + face + ' \u00b7 ' + mmss(r.ms)),
    key('\u25B6', 'Play recording ' + r.n, () => { new Audio(r.url).play().catch(() => {}); }),
    key('Send', 'Send recording ' + r.n, () => sendMedia(new File([r.blob], 'voice-note-' + r.n + '.' + ext, { type: r.blob.type }), 'voice note ' + r.n)),
    key('\u{1F4BE}', 'Save recording ' + r.n + ' on this phone', () => saveBlob(r.blob, 'recording-' + r.n + '.' + ext)),
    key('\u2715', 'Delete recording ' + r.n, () => { stg.recs = stg.recs.filter(x => x !== r); URL.revokeObjectURL(r.url); renderClips(); }));
  return row;
}

/* ----- circles: moods, talk mode, battery and network; a nudge on a ping ----- */
const MOODS = ['', '\u{1F600}', '\u{1F60E}', '\u{1F634}', '\u{1F914}', '\u{1F973}', '\u{1F637}', '\u{1F3C3}', '\u{1F37D}️', '\u{1F4BC}', '\u{1F697}', '\u{1F3AE}', '❤️', '\u{1F515}'];
const profiles = {};
function myNetText() {
  const b = document.querySelector('.brand .g5');
  if (b && !b.hidden && b.textContent) return b.textContent;
  return document.querySelector('.brand .g5') ? '' : 'Wi-Fi';
}
function myProfile() {
  return {
    mood: MOODS.includes(prefGet('girgir-mood', '')) ? prefGet('girgir-mood', '') : '',
    mode: mode === 'open' ? 'free' : 'ptt',
    batt: prefGet('girgir-show-batt', '0') === '1' && typeof myBattery !== 'undefined' && myBattery ? myBattery : null,
    net: prefGet('girgir-show-net', '0') === '1' ? myNetText() : '',
    voice: fxBlock ? 'off' : voice,
    inst: pingKind,
    mic: micOff ? 'off' : micProblem ? 'err' : 'on',
    spk: speakerOff ? 'off' : 'on',
    status: statusLive(),
    bio: bioClean(prefGet(BIO_KEY, '')),
    fr: prefGet(FRIENDABLE_KEY, '1') === '1' && typeof friendTag === 'function' ? 1 : 0,
    ft: typeof friendTag === 'function' ? friendTag() : '',
    ph: phoneBusy && prefGet('girgir-show-call', '0') === '1' ? 1 : 0,
    mu: mode === 'open' && openMuted ? 1 : 0,
    nf: nameFontOf({ me: true }),
    av: avMine()
  };
}
/* ----- Names in their own font, always fitting (owner, 28 December) -----
   Everyone picks the font of their own name; it travels in their profile (nf), and each
   phone remembers it per member for when they are away. A name is measured: the biggest
   size that fits its place, down to one that still reads; only then is it cut with an
   ellipsis. cap / min: the height of a capital, in px, at its biggest and smallest. */
var NAME_SANS = "'Harmattan', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
var NAME_FONTS = [
  { id: 'clean', name: 'Clean', cap: 9.4, min: 7.9 },
  { id: 'slim', name: 'Slim', cap: 9.8, min: 8.2 },
  { id: 'round', name: 'Round', cap: 9.2, min: 7.6 },
  { id: 'hand', name: 'Hand', cap: 10.6, min: 9 },
  { id: 'comic', name: 'Comic', cap: 10, min: 8.2 },
  { id: 'tech', name: 'Tech', cap: 9.6, min: 8 },
  { id: 'pixel', name: 'Pixel', cap: 10, min: 8.6 },
  { id: 'book', name: 'Book', cap: 9.8, min: 8.4 }
];
var NAME_BOX = 66, nameCtx = null, nameFits = {}, nameLoads = {};
function nameFontInfo(id) { return NAME_FONTS.find(f => f.id === id) || NAME_FONTS[0]; }
function nameFace(f) { return f.id === 'clean' ? NAME_SANS : "'Name " + f.id + "', " + NAME_SANS; }
function nameFontsKept() { try { return JSON.parse(prefGet('girgir-name-fonts', '{}')) || {}; } catch (e) { return {}; } }
function nameFontOf(p) {
  if (p.me) return nameFontInfo(prefGet('girgir-name-font', 'clean')).id;
  const prof = profiles[p.id];
  return nameFontInfo(prof ? prof.nf : p.member ? nameFontsKept()[p.member] : '').id;
}
/* Sizes in px, for a place `box` wide: {text, size, cut, most}; most = about how many
   letters like these fit. */
function nameFit(text, id, box = NAME_BOX, squeeze = 1) {
  const f = nameFontInfo(id), key = id + '|' + box + '|' + squeeze + '|' + text;
  if (nameFits[key]) return nameFits[key];
  nameCtx = nameCtx || document.createElement('canvas').getContext('2d');
  /* Measured at a real size: system fonts space small letters wider. */
  const face = '600 12px ' + nameFace(f), g = graphemes(text);
  nameCtx.font = face;
  const m = s => nameCtx.measureText(s), wide = s => { const x = m(s); return Math.max(x.width, x.actualBoundingBoxRight + Math.max(0, x.actualBoundingBoxLeft)) / 12; };
  const up = Math.max(m(/[\u0600-\u08ff]/.test(text) ? '\u0644' : 'H').actualBoundingBoxAscent, m(text).actualBoundingBoxAscent) / 12 || 0.7;
  /* A deep tail makes a name smaller, but only its width can cut it short. */
  const low = Math.max(f.min / up, /[\u0600-\u08ff]/.test(text) ? 13 : 0) * squeeze, all = wide(text), deep = Math.max(low, 8.5 / (m(text).actualBoundingBoxDescent / 12 || 0.01)), size = Math.min(Math.max(f.cap / up, low), deep, box / (all || 1));
  const one = g.length > 2 ? all / g.length : wide('Mariana') / 7;
  const fit = { text, up, size: Math.max(low, size), cut: size < low - 0.05, most: Math.min(12, Math.floor(box / (one * low))) };
  if (fit.cut) {
    let n = g.length - 1;
    while (n > 1 && wide(g.slice(0, n).join('').trim() + '\u{2026}') * low > box) n--;
    fit.text = g.slice(0, n).join('').trim() + '\u{2026}';
  }
  /* A font's first reading can be of the font it replaces, even when the browser calls it
     ready: always measured again once it is loaded. */
  const ar = /[\u0600-\u08ff]/.test(text), k = id + ar;
  if ((id !== 'clean' || ar) && document.fonts && nameLoads[k] !== 2) {
    if (!nameLoads[k]) {
      nameLoads[k] = 1;
      document.fonts.load(face, text).then(() => { nameLoads[k] = 2; nameFits = {}; renderGroup(); namePaint(); }).catch(() => {});
    }
    return fit;
  }
  return nameFits[key] = fit;
}
/* Writes a name into its place, on the shared line. */
function nameInto(el, text, id, box, squeeze) {
  const fit = nameFit(text, id, box, squeeze), b = document.createElement('bdi');
  b.className = 'nt';
  b.textContent = fit.text;
  b.style.fontFamily = nameFace(nameFontInfo(id));
  b.style.fontSize = fit.size.toFixed(2) + 'px';
  /* Tall Arabic names sit lower, clear of the avatar. */
  const over = squeeze ? 0 : fit.up * fit.size - 10.8;
  if (over > 0) { b.style.position = 'relative'; b.style.top = over.toFixed(1) + 'px'; }
  el.textContent = '';
  el.append(b);
  return fit;
}
/* Your circle: the name as everyone sees it, how much fits, and the fonts. */
function namePaint() {
  const box = $('nameFonts');
  if (!box || $('profileSheet').hidden) return;
  const name = myName || 'You', id = nameFontOf({ me: true }), n = graphemes(name).length;
  avPicker();
  const fit = nameInto($('nameSee'), name, id), say = $('nameSay');
  say.classList.toggle('cut', fit.cut);
  say.textContent = fit.cut ? 'Cut short: about ' + fit.most + ' letters fit' : n > 1 && myName ? '\u2713 Fits' + (fit.most > n ? ', room for about ' + fit.most : '') : 'About ' + fit.most + ' letters fit';
  const better = fit.cut && NAME_FONTS.find(f => !nameFit(name, f.id).cut);
  if (better) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Use ' + better.name;
    b.onclick = () => nameFontSet(better.id);
    say.append(b);
  }
  box.innerHTML = '';
  NAME_FONTS.forEach(f => {
    const b = document.createElement('button'), s = document.createElement('span'), l = document.createElement('small');
    b.type = 'button';
    b.className = 'nf-pick';
    s.className = 'nf-name';
    const ft = nameInto(s, name, f.id);
    b.classList.toggle('cut', ft.cut);
    l.textContent = f.name;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(f.id === id));
    b.setAttribute('aria-label', f.name + (ft.cut ? ', your name is cut short' : ', your name fits'));
    b.onclick = () => nameFontSet(f.id);
    b.append(s, l);
    box.append(b);
  });
}
function nameFontSet(id) {
  prefSet('girgir-name-font', nameFontInfo(id).id);
  buzz(8);
  namePaint();
  renderGroup();
  sendProfile();
}
if ($('nameMine')) {
  $('nameMine').addEventListener('input', () => { setMyName($('nameMine').value, true); ui.nameIn.value = myName; namePaint(); });
  $('nameMine').addEventListener('blur', () => { $('nameMine').value = myName; });
}
/* Bio: a fixed line about you. Status: what you are up to now; it clears
   itself after three hours (owner, 0.99 / 0.46). */
var BIO_KEY = 'girgir-bio', STATUS_AT_KEY = 'girgir-status-at', FRIENDABLE_KEY = 'girgir-friendable';
var STATUS_MS = 3 * 3600 * 1000;
function bioClean(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 120); }
function statusLive() {
  const s = statusClean(prefGet(STATUS_KEY, ''));
  if (!s) return '';
  const at = Number(prefGet(STATUS_AT_KEY, '0')) || 0;
  if (Date.now() - at > STATUS_MS) { prefSet(STATUS_KEY, ''); return ''; }
  return s;
}
/* A line about yourself (0.99 / 0.46): "driving, back at 6". Shown on your
   card on everyone's phone (double-tap a circle). */
var STATUS_KEY = 'girgir-status';
function statusClean(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 80); }
let profTimer = 0;
function sendProfile() { if (anyLinkOpen()) sendAll(Object.assign({ t: 'prof' }, myProfile())); }
document.addEventListener('girgir:channel', ev => {
  clearInterval(profTimer);
  if (ev.detail && ev.detail.up) { profTimer = setInterval(sendProfile, 20000); setTimeout(sendProfile, 1500); }
});
function primaryCircleId(m) {
  if (m && m.from) {
    const name = cleanList(m.from);
    const d = [...document.querySelectorAll('#groupRow .pp')].find(e => e.dataset.name === name);
    if (d) return d.dataset.id;
  }
  if (joinedExtras().length) return 'p';
  if (roster) { const p = roster.people.find(p => p.name === peerName && p.id !== roster.you); return p ? p.id : 'them'; }
  return 'them';
}
function takeProfile(m, id) {
  if (!id) return;
  const lvl = m.batt && typeof m.batt === 'object' ? Number(m.batt.lvl) : NaN;
  profiles[id] = {
    mood: MOODS.includes(m.mood) ? m.mood : '',
    mode: m.mode === 'free' ? 'free' : m.mode === 'ptt' ? 'ptt' : '',
    batt: isFinite(lvl) && lvl >= 0 && lvl <= 100 ? { lvl: Math.round(lvl), chg: !!m.batt.chg } : null,
    net: /^[\w+. -]{1,8}$/.test(String(m.net || '')) ? String(m.net) : '',
    voice: VOICES.some(v => v.id === m.voice) ? m.voice : 'off',
    inst: PING_KINDS.some(k => k.id === m.inst) ? m.inst : 'ping',
    mic: m.mic === 'off' || m.mic === 'err' ? m.mic : 'on',
    spk: m.spk === 'off' ? 'off' : 'on',
    status: statusClean(m.status),
    bio: bioClean(m.bio),
    fr: m.fr === 1 ? 1 : 0,
    ft: /^[a-z0-9]{12}$/.test(String(m.ft || '')) ? String(m.ft) : '',
    ph: m.ph === 1 ? 1 : 0,
    mu: m.mu === 1 ? 1 : 0,
    nf: nameFontInfo(m.nf).id,
    av: avClean(m.av)
  };
  avKeep(id, profiles[id].av);
  const who = (circlePeople() || []).find(p => p.id === id), kept = nameFontsKept();
  if (who && who.member && (kept[who.member] || 'clean') !== profiles[id].nf) {
    kept[who.member] = profiles[id].nf;
    prefSet('girgir-name-fonts', JSON.stringify(Object.fromEntries(Object.entries(kept).slice(-200))));
  }
  renderGroup();
  if (personOpen() === id) personShow(id);
}
function circleBadges(d, p) {
  const prof = p.me ? myProfile() : profiles[p.id];
  d.dataset.name = p.name || '';
  if (typeof reactLive === 'function') reactLive(d, p.me ? 'me' : p.id);
  if (p.me) {
    d.classList.add('mine');
    d.addEventListener('click', e => { if (!e.target.closest('.pp-x')) openProfile(true); });
  } else {
    /* Double-tap someone's circle: their card. */
    d.addEventListener('click', e => {
      if (e.target.closest('.pp-x, .pp-rp')) return;
      if (Date.now() - Number(d.dataset.heldAt || 0) < 700) return;
      const t = Date.now();
      if (t - (d.tapAt || 0) < 380) { d.tapAt = 0; personShow(p.id); } else d.tapAt = t;
    });
    if (typeof reactBindCircle === 'function') reactBindCircle(d, p);
  }
  if (!prof) return;
  const mk = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
  if (prof.mood) d.append(mk('pp-mood', prof.mood));
  /* The voice and the instrument they picked, under the circle's left
     edge; they light up while in use. */
  const fx = [];
  if (prof.voice && prof.voice !== 'off') fx.push(['v', voiceInfo(prof.voice).face, voiceInfo(prof.voice).name]);
  if (prof.inst && prof.inst !== 'ping') fx.push(['i', pingKindInfo(prof.inst).face, pingKindInfo(prof.inst).name]);
  if (fx.length) {
    const box = mk('pp-fx', '');
    fx.forEach(([k, face, name]) => { const e = mk('fx-' + k, face); e.title = name; box.append(e); });
    d.append(box);
  }
  if (prof.mode) {
    const s = mk('pp-mode', prof.mode === 'free' ? '\u{1F3A7}' : '✋');
    s.title = prof.mode === 'free' ? 'Hands-free' : 'PTT';
    d.append(s);
  }
  /* Sound trouble shows plainly, so a silent person is easy to explain:
     their microphone off or not opening, or their speaker off. */
  const warn = [];
  d.classList.toggle('shh', !!prof.mu || prof.mic === 'off');
  if (prof.mic === 'off' || prof.mu) warn.push(['\u{1F399}\uFE0F', 'Microphone off']);
  if (prof.mic === 'err') warn.push(['\u26A0\uFE0F', 'Microphone not opening']);
  if (!p.me && ['v', 's', 'w'].some(k => gdMuted(gdKey(p), k))) warn.push(['\u{1F515}', 'Muted on your phone']);
  if (prof.spk === 'off') warn.push(['\u{1F507}', 'Speaker off']);
  if (warn.length) {
    const w = mk('pp-warn', '');
    warn.forEach(([ic, t]) => { const e = mk(ic === '\u{1F399}\uFE0F' ? 'mic-off' : '', ic); e.title = t; w.append(e); });
    w.title = warn.map(x => x[1]).join(', ');
    d.append(w);
  }
  if (prof.ph) { const c = mk('pp-call', '\u{1F4DE}'); c.title = 'On a phone call'; d.append(c); }
  /* Hands-free and muted: the circle dims for everyone (owner, 1 December). */
  d.classList.toggle('hf-muted', !!prof.mu);
  if (prof.mu) d.title = (p.me ? 'You are' : (p.name || 'They') + ' is') + ' muted';
  if (p.me && !prof.mood) d.append(mk('pp-edit', '\u270E'));
  const bits = [];
  if (prof.batt) bits.push((prof.batt.chg ? '⚡' : '\u{1F50B}') + prof.batt.lvl + '%');
  if (prof.net) bits.push(prof.net);
  if (bits.length) d.append(mk('pp-stat' + (prof.batt && prof.batt.lvl <= 15 && !prof.batt.chg ? ' low' : ''), bits.join(' · ')));
}
/* A note played: the player's circle flashes in the instrument's colour
   and its instrument badge jumps. */
function noteGlow(id, kind, me) {
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return;
  d.style.setProperty('--nc', NOTE_COLORS[kind] || '#4fb6a3');
  d.classList.remove('noted');
  void d.offsetWidth;
  d.classList.add('noted');
  clearTimeout(d.notedT);
  d.notedT = setTimeout(() => d.classList.remove('noted'), 420);
}
function nudgeCircle(id, me, level) {
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return;
  d.classList.remove('nudged');
  void d.offsetWidth;
  d.classList.add('nudged');
  setTimeout(() => d.classList.remove('nudged'), 900);
  bandGrow(id, me, sirenSvg, level > 1 ? '#ff6b62' : level ? '#ffb020' : '#3ddcc4', level > 1 ? 'nod' : 'beat', level > 1 ? 'SOS' : '');
}
function openProfile(on) {
  const sh = $('profileSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  if (document.activeElement !== $('nameMine')) $('nameMine').value = myName;
  namePaint();
  const box = $('moodChips');
  box.innerHTML = '';
  const cur = prefGet('girgir-mood', '');
  MOODS.forEach(mo => {
    const b = document.createElement('button');
    b.className = 'chip mood-chip';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(mo === cur));
    b.textContent = mo || '∅';
    b.setAttribute('aria-label', mo ? 'Mood ' + mo : 'No mood');
    b.onclick = () => { prefSet('girgir-mood', mo); openProfile(true); renderGroup(); sendProfile(); };
    box.append(b);
  });
  const si = $('statusIn');
  if (si && document.activeElement !== si) si.value = statusLive();
  const bi = $('bioIn');
  if (bi && document.activeElement !== bi) bi.value = prefGet(BIO_KEY, '');
  if ($('statusLeft')) {
    const at = Number(prefGet(STATUS_AT_KEY, '0')) || 0, left = STATUS_MS - (Date.now() - at);
    $('statusLeft').textContent = statusLive() ? 'Clears by itself in ' + (left > 3600000 ? Math.ceil(left / 3600000) + ' h' : Math.max(1, Math.ceil(left / 60000)) + ' min') + '.' : 'Clears by itself after 3 hours.';
  }
  if ($('togFriendable')) {
    $('togFriendable').hidden = typeof friendTag !== 'function';
    $('togFriendable').setAttribute('aria-pressed', String(prefGet(FRIENDABLE_KEY, '1') === '1'));
  }
  $('togShowBatt').setAttribute('aria-pressed', String(prefGet('girgir-show-batt', '0') === '1'));
  $('togShowNet').setAttribute('aria-pressed', String(prefGet('girgir-show-net', '0') === '1'));
}
if ($('btnProfileClose')) $('btnProfileClose').onclick = () => openProfile(false);
if ($('statusIn')) {
  let stT = 0;
  $('statusIn').addEventListener('input', () => {
    clearTimeout(stT);
    stT = setTimeout(statusTake, 700);
  });
  $('statusIn').addEventListener('change', () => { clearTimeout(stT); statusTake(); });
}
function statusTake() {
  prefSet(STATUS_KEY, statusClean($('statusIn').value));
  prefSet(STATUS_AT_KEY, String(Date.now()));
  sendProfile();
  if ($('statusLeft')) $('statusLeft').textContent = statusLive() ? 'Clears by itself in 3 h.' : 'Clears by itself after 3 hours.';
}
if ($('bioIn')) {
  let bT = 0;
  const take = () => { prefSet(BIO_KEY, bioClean($('bioIn').value)); sendProfile(); };
  $('bioIn').addEventListener('input', () => { clearTimeout(bT); bT = setTimeout(take, 700); });
  $('bioIn').addEventListener('change', () => { clearTimeout(bT); take(); });
}
if ($('togFriendable')) $('togFriendable').onclick = () => {
  prefSet(FRIENDABLE_KEY, prefGet(FRIENDABLE_KEY, '1') === '1' ? '0' : '1');
  openProfile(true);
  sendProfile();
};

/* ----- Someone's card (0.99 / 0.46): double-tap their circle -----
   Their name, mood and the line they wrote, whether they are talking, their
   voice and instrument, sound trouble, battery and network if they share
   them, and their last message to play again. */
var personId = '';
function personOpen() { const s = $('personSheet'); return s && !s.hidden ? personId : ''; }
function personClose() { const s = $('personSheet'); if (s) s.hidden = true; personId = ''; }
function personShow(id) {
  let sh = $('personSheet');
  if (!sh) {
    sh = document.createElement('div');
    sh.className = 'sheet';
    sh.id = 'personSheet';
    sh.innerHTML = '<div class="sheet-card person-card" role="dialog" aria-modal="true"><div class="sheet-head"><h2 id="personName"></h2>' +
      '<button class="icon-btn" id="btnPersonClose" aria-label="Close">&times;</button></div><div id="personBody"></div></div>';
    document.body.append(sh);
    sh.addEventListener('click', e => { if (e.target === sh) personClose(); });
    $('btnPersonClose').onclick = personClose;
  }
  const d = [...document.querySelectorAll('#groupRow .pp')].find(e => e.dataset.id === id);
  if (!d) return;
  personId = id;
  const prof = profiles[id] || {};
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  $('personName').textContent = d.dataset.name || (d.querySelector('.pp-name') || {}).textContent || 'Someone';
  sh.querySelector('.sheet-card').setAttribute('aria-label', $('personName').textContent);
  const body = $('personBody');
  body.innerHTML = '';
  const top = mk('div', 'pc-top');
  const face = mk('span', 'pc-face');
  const avp = (circlePeople() || []).find(p => p.id === id) || { id, name: d.dataset.name };
  avInto(face, avOf(avp), avp.name || '', nameFontOf(avp));
  face.style.setProperty('--c', d.style.getPropertyValue('--c') || '#4fb6a3');
  if (prof.mood) face.append(mk('i', 'pc-mood', prof.mood));
  const talking = d.classList.contains('talking'), away = d.classList.contains('away');
  top.append(face, mk('span', 'pc-state ' + (talking ? 'talk' : away ? 'away' : ''), talking ? '\u{1F399}\uFE0F Talking now' : away ? '\u{1F4A4} Away' : '\u25CF Linked'));
  body.append(top);
  if (prof.status || !prof.bio) body.append(mk('p', 'pc-status' + (prof.status ? '' : ' empty'), prof.status ? '\u201C' + prof.status + '\u201D' : 'No status yet.'));
  if (prof.bio) body.append(mk('p', 'pc-bio', prof.bio));
  const rows = [];
  if (prof.voice && prof.voice !== 'off') rows.push([voiceInfo(prof.voice).face, 'Voice: ' + voiceInfo(prof.voice).name]);
  if (prof.inst && prof.inst !== 'ping') rows.push([pingKindInfo(prof.inst).face, 'Plays: ' + pingKindInfo(prof.inst).name]);
  if (prof.mode) rows.push([prof.mode === 'free' ? '\u{1F3A7}' : '\u270B', prof.mode === 'free' ? 'Hands-free' : 'Push to talk']);
  if (prof.mic === 'off') rows.push(['\u{1F399}\uFE0F', 'Microphone off']);
  if (prof.mic === 'err') rows.push(['\u26A0\uFE0F', 'Microphone not opening']);
  if (prof.spk === 'off') rows.push(['\u{1F507}', 'Speaker off: they cannot hear']);
  if (prof.batt) rows.push([prof.batt.chg ? '\u26A1' : '\u{1F50B}', 'Battery ' + prof.batt.lvl + '%']);
  if (prof.net) rows.push(['\u{1F4F6}', prof.net]);
  if (rows.length) {
    const dl = mk('div', 'pc-rows');
    rows.forEach(([ic, t]) => { const r = mk('div', 'pc-row'); r.append(mk('span', 'pc-ic', ic), mk('span', null, t)); dl.append(r); });
    body.append(dl);
  }
  const clip = msgBy.get(id) || (id === 'them' && lastMsg);
  if (clip) {
    const b = mk('button', 'btn pc-play', '\u21BB Last message \u00b7 ' + Math.max(1, Math.round(clip.ms / 1000)) + ' s');
    b.onclick = () => playClip(msgBy.get(id) ? id : 'them');
    body.append(b);
  }
  if (typeof friendButton === 'function') friendButton(body, id, prof);
  gdPersonUi(body, id);
  sh.hidden = false;
}
if ($('profileSheet')) $('profileSheet').addEventListener('click', e => { if (e.target === $('profileSheet')) openProfile(false); });
if ($('btnYourCircle')) $('btnYourCircle').onclick = () => { openSheet(false); openProfile(true); };
[['togShowBatt', 'girgir-show-batt'], ['togShowNet', 'girgir-show-net']].forEach(([id, key]) => {
  if ($(id)) $(id).onclick = () => { prefSet(key, prefGet(key, '0') === '1' ? '0' : '1'); openProfile(true); renderGroup(); sendProfile(); };
});

/* ----- Avatars people make (owner, 28 December: "all six styles") -----
   Living face, little radio, emoji, big letter, Morse ring, photo. Each is one drawing with
   its four looks inside: quiet (.q), talking (.t), muted (.m) and not here (.z); the circle's
   own classes (talking, shh, away) pick one, and --lv, the voice, moves it. The choice
   travels in the profile (av), and each phone remembers it per member. */
var AV_KINDS = [['face', 'Face'], ['radio', 'Radio'], ['emoji', 'Emoji'], ['letter', 'Letter'], ['morse', 'Morse'], ['photo', 'Photo']];
var AV_COLORS = ['#ff7a5c', '#ffc94d', '#4fd1a5', '#6aa8ff', '#c58bff', '#ff8fb3', '#5fd0dc', '#d9a47a'];
var AV_EMOJI = ['\u{1F98A}', '\u{1F42A}', '\u{1F981}', '\u{1F43C}', '\u{1F431}', '\u{1F985}', '\u{1F422}', '\u{1F40B}', '\u{1F335}', '\u{1F338}', '\u{1F319}', '\u{26A1}', '\u{1F680}', '\u{26BD}', '\u{1F3AE}', '\u{1F3B8}', '\u{1F355}', '\u{2615}'];
var AV_EYES = ['Dots', 'Happy', 'Big', 'Shades', 'Glasses', 'Lashes'];
var AV_WEAR = ['Nothing', 'Headphones', 'Cap', 'Ghutra', 'Hijab', 'Bow', 'Crown', 'Beanie', 'Cat ears'];
var AV_PATS = ['Plain', 'Sun', 'Dots', 'Waves', 'Stripes'];
var AV_RADIOS = ['Classic', 'Round', 'Rugged'];
var AV_PIC_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]{200,20000}={0,2}$/;
/* Arabic Morse, for names in Arabic letters. */
var AV_AR = { '\u0627': '.-', '\u0628': '-...', '\u062A': '-', '\u0629': '-', '\u062B': '-.-.', '\u062C': '.---', '\u062D': '....', '\u062E': '---', '\u062F': '-..', '\u0630': '--..', '\u0631': '.-.', '\u0632': '---.', '\u0633': '...', '\u0634': '----', '\u0635': '-..-', '\u0636': '...-', '\u0637': '..-', '\u0638': '-.--', '\u0639': '.-.-', '\u063A': '--.', '\u0641': '..-.', '\u0642': '--.-', '\u0643': '-.-', '\u0644': '.-..', '\u0645': '--', '\u0646': '-.', '\u0647': '..-..', '\u0648': '.--', '\u064A': '..', '\u0649': '..', '\u0621': '.', '\u0623': '.-', '\u0625': '.-', '\u0622': '.-', '\u0624': '.--', '\u0626': '..' };
var avIds = 0, avAsked = {}, avSentAt = 0, avTab = 'av';
function avNum(v, n, d) { return Number.isInteger(v) && v >= 0 && v < n ? v : d; }
function avClean(o) {
  o = o && typeof o === 'object' ? o : {};
  const t = graphemes(cleanText(typeof o.t === 'string' ? o.t.slice(0, 40) : ''))[0] || '';
  return {
    k: AV_KINDS.some(k => k[0] === o.k) ? o.k : 'face', c: avNum(o.c, AV_COLORS.length, -1),
    e: avNum(o.e, AV_EYES.length, 0), a: avNum(o.a, AV_WEAR.length, 0), p: avNum(o.p, AV_PATS.length, 1), r: avNum(o.r, AV_RADIOS.length, 0),
    t: t.length <= 24 && t ? t : AV_EMOJI[0], h: /^[0-9a-f]{16}$/.test(String(o.h || '')) ? String(o.h) : ''
  };
}
function avStore(key) { try { return JSON.parse(prefGet(key, '{}')) || {}; } catch (e) { return {}; } }
function avMine() { return avClean(avStore('girgir-av')); }
function avOfMember(id) { const o = id && avStore('girgir-avs')[id]; return o ? avClean(o) : null; }
function avOf(p) {
  if (p.me) return avMine();
  const prof = profiles[p.id];
  return (prof && prof.av) || avOfMember(p.member) || avClean();
}
function avPic(h) { return h && h === avMine().h ? prefGet('girgir-av-pic', '') : avStore('girgir-av-pics')[h] || ''; }
function avKeep(id, av) {
  const who = (circlePeople() || []).find(p => p.id === id), kept = avStore('girgir-avs');
  if (who && who.member && JSON.stringify(kept[who.member]) !== JSON.stringify(av)) {
    delete kept[who.member];
    kept[who.member] = av;
    prefSet('girgir-avs', JSON.stringify(Object.fromEntries(Object.entries(kept).slice(-120))));
  }
  if (av.k === 'photo' && av.h && !avPic(av.h) && Date.now() - (avAsked[av.h] || 0) > 8000) {
    avAsked[av.h] = Date.now();
    sendAll({ t: 'avwant', h: av.h });
  }
}
/* A photo goes from phone to phone only when somebody lacks it, once for everybody. */
function avMsg(m) {
  const h = String(m.h || '');
  if (m.t === 'avwant') {
    const d = prefGet('girgir-av-pic', '');
    if (h && avMine().h === h && AV_PIC_RE.test(d) && Date.now() - avSentAt > 2500) { avSentAt = Date.now(); sendAll({ t: 'avpic', h, d }); }
    return;
  }
  if (!avAsked[h] || typeof m.d !== 'string' || !AV_PIC_RE.test(m.d) || avHash(m.d) !== h) return;
  const all = avStore('girgir-av-pics');
  delete all[h];
  all[h] = m.d;
  prefSet('girgir-av-pics', JSON.stringify(Object.fromEntries(Object.entries(all).slice(-30))));
  renderGroup();
}
function avHash(s) { return musHash(new TextEncoder().encode(s)); }

/* ---- drawings, in a 48 x 48 box ---- */
var AV_INK = '#0a1113', AV_LINE = 'fill="none" stroke="#0a1113" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
function avPattern(p) {
  const n = k => Array.from({ length: k }, (_, i) => i), id = 'avc' + (++avIds);
  const d = [
    () => '',
    () => n(12).map(i => { const a = i * 0.5236, q = x => (24 + 40 * Math.cos(x)).toFixed(1) + ' ' + (24 + 40 * Math.sin(x)).toFixed(1); return '<path d="M24 24L' + q(a) + 'L' + q(a + 0.262) + 'z" opacity=".28"/>'; }).join(''),
    () => n(36).map(i => '<circle cx="' + (i % 6 * 9 + 1.5 + (i / 6 | 0) % 2 * 4.5) + '" cy="' + ((i / 6 | 0) * 9 + 1.5) + '" r="2.3" opacity=".38"/>').join(''),
    () => [6, 16, 26, 36, 46].map(y => '<path d="M-2 ' + y + 'q6.5-7 13 0t13 0 13 0 13 0" fill="none" stroke="#fff" stroke-width="3" opacity=".33"/>').join(''),
    () => [-30, -16, -2, 12, 26, 40].map(x => '<path d="M' + x + ' 50L' + (x + 34) + ' -2" stroke="#fff" stroke-width="6" opacity=".25"/>').join('')
  ][p]();
  return '<g class="qtm"><circle class="bd" cx="24" cy="24" r="24"/>' + (d ? '<clipPath id="' + id + '"><circle cx="24" cy="24" r="24"/></clipPath><g clip-path="url(#' + id + ')" fill="#fff">' + d + '</g>' : '') + '</g>';
}
function avFace(o) {
  const eyes = [
    '<circle cx="17" cy="22" r="2.7"/><circle cx="31" cy="22" r="2.7"/>',
    '<path d="M13.5 23q3.5-5 7 0M27.5 23q3.5-5 7 0" ' + AV_LINE + '/>',
    '<g fill="#fff"><circle cx="17" cy="21.5" r="5.2"/><circle cx="31" cy="21.5" r="5.2"/></g><circle cx="18" cy="22" r="2.5"/><circle cx="30" cy="22" r="2.5"/>',
    '<path d="M9.5 18.5h29l-1.5 6.5q-1 2.5-4 2.5h-3q-3 0-4-3l-.8-2.5h-2.4l-.8 2.5q-1 3-4 3h-3q-3 0-4-2.5z"/>',
    '<g fill="#fff" fill-opacity=".55" stroke="#0a1113" stroke-width="2"><circle cx="16.5" cy="22" r="5.6"/><circle cx="31.5" cy="22" r="5.6"/></g><path d="M22 21q2-1.5 4 0" fill="none" stroke="#0a1113" stroke-width="2"/><circle cx="17" cy="22" r="2.2"/><circle cx="31" cy="22" r="2.2"/>',
    '<circle cx="17" cy="22.5" r="2.7"/><circle cx="31" cy="22.5" r="2.7"/><path d="M13.5 19.5l-2.5-2M15.5 18l-1.3-2.6M34.5 19.5l2.5-2M32.5 18l1.3-2.6" fill="none" stroke="#0a1113" stroke-width="1.8" stroke-linecap="round"/>'
  ][o.e];
  const wear = [
    '',
    '<path d="M3 25a21 21 0 0 1 42 0" fill="none" stroke="#e9efec" stroke-width="3.6"/><g fill="#ffb020"><rect x="-2" y="20" width="9" height="15" rx="4"/><rect x="41" y="20" width="9" height="15" rx="4"/></g>',
    '<path d="M4 15Q8-3 25-3t19 18z" fill="#3b6fe0"/><path d="M3 15h48q1 4-5 4H4z" fill="#274ea6"/>',
    '<path d="M24-3C8-3 0 8-1 24l-1 18q6 3 9-1 0-18 2-23 3-6 15-6t15 6q2 5 2 23 3 4 9 1L49 24C48 8 40-3 24-3z" fill="#f4f4f0"/><path d="M4 8Q24-.5 44 8M3.5 11.5Q24 3 44.5 11.5" stroke="#14191b" stroke-width="2.6" fill="none"/>',
    '<path fill-rule="evenodd" d="M24-3C7-3-1 9-1 25q0 18 12 24h26q12-6 12-24C49 9 41-3 24-3zM24 9.5q14.5 0 14.5 16T24 41.5 9.5 41.5 9.5 25.5 9.5 9.5 24 9.5z" fill="#3f5fae"/><path d="M8 38q16 11 33-1" fill="none" stroke="#2c4687" stroke-width="2"/>',
    '<path d="M24 1l-13-5.5v11.5zM24 1l13-5.5v11.5z" fill="#ff5d9e"/><circle cx="24" cy="1" r="3.4" fill="#d93a7c"/>',
    '<path d="M10 11l-2-13 8.5 6L24-4l7.5 8L40-2l-2 13q-14-5-28 0z" fill="#ffd34d"/><g fill="#e0483c"><circle cx="24" cy="4.5" r="1.8"/><circle cx="15.5" cy="6.5" r="1.4"/><circle cx="32.5" cy="6.5" r="1.4"/></g>',
    '<path d="M4 14Q6-3 24-3t20 17z" fill="#d9483b"/><rect x="2" y="11" width="44" height="7" rx="3.5" fill="#fff3e0"/><circle cx="24" cy="-3" r="3.6" fill="#fff3e0"/>',
    '<path class="bd" d="M4 17L5-3l14 7zM44 17L43-3 29 4z"/><path d="M8 9l.5-7 6 3.5zM40 9l-.5-7-6 3.5z" fill="#ff9db4"/>'
  ][o.a];
  /* The hijab goes round the face, so the face itself is drawn a little smaller in it. */
  const s = o.a === 4 ? '<g transform="translate(24 26) scale(.86) translate(-24 -26)">' : '<g>';
  return '<circle class="bd qtm" cx="24" cy="24" r="24"/>' + s + '<g class="qtm" fill="' + AV_INK + '">' + eyes + '</g>' +
    '<path class="q" d="M17 31.5q7 6.5 14 0" ' + AV_LINE + '/>' +
    '<g class="t av-jaw"><path d="M15.5 29.5h17q-.5 10-8.5 10t-8.5-10z" fill="' + AV_INK + '"/><path d="M19.5 37q4.5-4.5 9 0-2 2.5-4.5 2.5t-4.5-2.5z" fill="#ff6b62"/></g>' +
    '<path class="m" d="M16 33.5h16M19 31v5M24 31v5M29 31v5" ' + AV_LINE + '/></g><g class="qtm">' + wear + '</g>' +
    '<g class="z"><path class="ln" d="M13.5 21.5q3.5 4 7 0M27.5 21.5q3.5 4 7 0M21 33h6" stroke-width="2.6"/><text class="bd av-zz" x="35" y="12" font-size="13" font-weight="800">z</text></g>';
}
function avRadio(o, ch) {
  const box = ['<rect x="9" y="8" width="30" height="41" rx="8"/>', '<rect x="8" y="8" width="32" height="41" rx="16"/>', '<path d="M12 8h24l3 5v12l-2 3v16l-3 5H14l-3-5V28l-2-3V13z"/>'][o.r];
  const top = ['', '<rect x="29" y="4" width="7" height="6" rx="2" fill="#8b9a97"/>', '<rect x="25" y="3" width="4.5" height="7" rx="1.5" fill="#8b9a97"/><rect x="31" y="5" width="4.5" height="5" rx="1.5" fill="#8b9a97"/>'][o.r];
  const sp = o.r === 1 ? '<g fill="' + AV_INK + '" opacity=".75">' + [[17, 34], [24, 34], [31, 34], [20.5, 39], [27.5, 39], [24, 44]].map(c => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.9"/>').join('') + '</g>' : '<path d="M16 33.5h16M16 38h16M16 42.5h16" stroke="' + AV_INK + '" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>';
  return '<g transform="translate(24 48.5) scale(.89) translate(-24 -49.5)"><g class="qtm"><rect x="13" y="-5" width="5" height="16" rx="2.5" fill="#cfd8d5"/>' + top + '<g class="bd">' + box + '</g><rect class="av-lcd" x="13" y="12" width="22" height="16" rx="4"/>' +
    ch('av-ch', 24, 20, 10, 18) + sp + '</g><path class="t av-wave" d="M21.5-5.5q3.5 4 0 8.5M26-8q6 7 0 14M9.5-5.5q-3.5 4 0 8.5M5-8q-6 7 0 14" fill="none" stroke="#ffe28a" stroke-width="2.4" stroke-linecap="round"/>' +
    '<g class="z ln" stroke-width="2" stroke-dasharray="4 3">' + box + '<path d="M13 8v-10q2.5-4 5 0V8"/></g><g class="z bd">' + ch('', 24, 28, 12, 20) + '</g></g>';
}
function avMorse(name, ch) {
  const el = [];
  for (const c of graphemes(name).map(g => g.toUpperCase())) {
    const w = MORSE[c] || AV_AR[c[0]];
    if (!w) continue;
    if (el.length && el.length + w.length > 14) break;
    if (el.length) el.push(0);
    for (const x of w) el.push(x === '-' ? 3 : 1);
  }
  if (!el.length) el.push(1, 1, 1, 0, 3, 3, 3);
  const un = 2 * Math.PI / (el.reduce((s, x) => s + (x ? x + 2.1 : 1.7), 1.7)), R = 22, at = t => (24 + R * Math.cos(t)).toFixed(2) + ' ' + (24 + R * Math.sin(t)).toFixed(2);
  let a = -Math.PI / 2, g = '', i = 0;
  for (const x of el) {
    if (!x) { a += 1.7 * un; continue; }
    g += '<path style="--i:' + (i++) + '" d="M' + at(a) + 'A' + R + ' ' + R + ' 0 0 1 ' + at(a + x * un) + '"/>';
    a += (x + 2.1) * un;
  }
  return '<circle class="bd qtm" cx="24" cy="24" r="16.5"/><g class="av-code">' + g + '</g><g class="qtm">' + ch('', 24, 24, 13, 20) + '</g><g class="z bd">' + ch('', 24, 24, 13, 20) + '</g>';
}
/* Draws an avatar into a round place; `name` gives the letter and the Morse. */
function avInto(el, av, name, nf, initial) {
  const letter = initial || initialOf(name, '?'), pic = av.k === 'photo' ? avPic(av.h) : '', kind = av.k === 'photo' && !pic ? 'letter' : av.k;
  const f = nameFontInfo(nf);
  nameFit(name || letter, f.id);
  /* A letter, its ink centred on x, y whatever the font. */
  const ch = (cls, x, y, h, w) => {
    nameCtx.font = '600 40px ' + nameFace(f);
    const m = nameCtx.measureText(letter), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
    const k = Math.min(h / ((up + dn) || 30), w / ((l + r) || 30));
    return '<text class="' + cls + '" data-l="1" x="' + (x - (r - l) / 2 * k).toFixed(2) + '" y="' + (y + (up - dn) / 2 * k).toFixed(2) + '" font-size="' + (40 * k).toFixed(2) + '" font-weight="600"></text>';
  };
  const id = 'avc' + (++avIds);
  el.innerHTML = '<svg class="av" viewBox="0 0 48 48" aria-hidden="true">' + (
    kind === 'face' ? avFace(av) : kind === 'radio' ? avRadio(av, ch) : kind === 'morse' ? avMorse(name || letter, ch) :
    kind === 'photo' ? '<clipPath id="' + id + '"><circle cx="24" cy="24" r="24"/></clipPath><g clip-path="url(#' + id + ')"><image class="av-pop av-pic" href="' + pic + '" width="48" height="48" preserveAspectRatio="xMidYMid slice"/></g>' :
    avPattern(av.p) + '<g class="av-pop">' + (kind === 'emoji' ? '<text class="av-em" x="24" y="34.5" text-anchor="middle" font-size="29"></text>' : '<g class="qtm">' + ch('', 24, 24, 23, 32) + '</g><g class="z bd">' + ch('', 24, 24, 23, 32) + '</g>') + '</g>') + '</svg>';
  el.querySelectorAll('[data-l]').forEach(t => { t.textContent = letter; t.style.fontFamily = nameFace(f); });
  const em = el.querySelector('.av-em');
  if (em) em.textContent = av.t;
  el.dataset.av = kind;
}
function avPaint(d, face, p, initial) {
  const av = avOf(p);
  if (av.c >= 0) d.style.setProperty('--c', AV_COLORS[av.c]);
  d.classList.add('av-on');
  d.dataset.av = av.k;
  avInto(face, av, p.name || '', nameFontOf(p), initial);
}

/* ---- picker, in Your circle ---- */
function avSet(o) {
  prefSet('girgir-av', JSON.stringify(Object.assign(avMine(), o)));
  buzz(8);
  namePaint();
  renderGroup();
  sendProfile();
}
function avPicker() {
  const box = $('avPanel'), me = avMine(), name = myName || 'You', nf = nameFontOf({ me: true });
  $('nameFonts').hidden = avTab !== 'font';
  box.hidden = avTab !== 'av';
  document.querySelectorAll('.nf-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === avTab)));
  const see = $('nameSeeFace');
  see.parentNode.style.setProperty('--c', me.c >= 0 ? AV_COLORS[me.c] : RING_COLORS[0]);
  see.parentNode.dataset.av = me.k;
  avInto(see, me, name, nf, initialOf(name, 'Y'));
  if (box.hidden) return;
  box.innerHTML = '';
  const row = (label, cls) => { const r = document.createElement('div'); r.className = 'av-row ' + cls; r.setAttribute('role', 'radiogroup'); r.setAttribute('aria-label', label); box.append(r); return r; };
  const key = (r, label, on, go, paint) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(!!on));
    b.setAttribute('aria-label', label);
    b.onclick = go;
    paint(b);
    r.append(b);
    return b;
  };
  const mini = (b, av) => { const s = document.createElement('span'); s.className = 'av-mini'; s.style.setProperty('--c', me.c >= 0 ? AV_COLORS[me.c] : RING_COLORS[0]); avInto(s, avClean(av), name, nf, initialOf(name, 'Y')); b.append(s); };
  const kinds = row('Style', 'av-kinds');
  AV_KINDS.forEach(([k, label]) => key(kinds, label, me.k === k, () => { if (k === 'photo' && !me.h) $('avPick').click(); else avSet({ k }); }, b => {
    if (k === 'photo' && !me.h) { const s = document.createElement('span'); s.className = 'av-mini av-add'; s.textContent = '\u{1F4F7}'; b.append(s); } else mini(b, Object.assign({}, me, { k }));
    const l = document.createElement('small'); l.textContent = label; b.append(l);
  }));
  if (me.k !== 'photo') {
    const cs = row('Colour', 'av-cols');
    AV_COLORS.forEach((c, i) => key(cs, 'Colour ' + (i + 1), me.c === i, () => avSet({ c: i }), b => { b.style.background = c; }));
  }
  const list = (label, names, f) => { const r = row(label, 'av-opts'); names.forEach((n, i) => key(r, n, me[f] === i, () => avSet({ [f]: i }), b => mini(b, Object.assign({}, me, { [f]: i })))); };
  if (me.k === 'face') { list('Eyes', AV_EYES, 'e'); list('Wear', AV_WEAR, 'a'); }
  if (me.k === 'radio') list('Shape', AV_RADIOS, 'r');
  if (me.k === 'emoji') {
    const r = row('Emoji', 'av-emos');
    AV_EMOJI.forEach(t => key(r, t, me.t === t, () => avSet({ t }), b => { b.textContent = t; }));
    const i = document.createElement('input');
    i.className = 'status-in av-any';
    i.placeholder = 'Or type any emoji';
    i.setAttribute('aria-label', 'Any emoji');
    i.autocomplete = 'off';
    i.onchange = () => { const g = graphemes(cleanText(i.value))[0]; if (g) avSet({ t: g }); };
    i.oninput = () => { if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(i.value)) { clearTimeout(i.wait); i.wait = setTimeout(i.onchange, 500); } };
    box.append(i);
  }
  if (me.k === 'emoji' || me.k === 'letter') list('Pattern', AV_PATS, 'p');
  if (me.k === 'photo') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn av-new';
    b.textContent = '\u{1F4F7} Another photo';
    b.onclick = () => $('avPick').click();
    box.append(b);
  }
}
/* The middle of the photo, small enough to send in one go. */
async function avPhoto(file) {
  try {
    const bmp = await createImageBitmap(await heicToJpeg(file)), side = Math.min(bmp.width, bmp.height), c = document.createElement('canvas');
    c.width = c.height = 144;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#10201f';
    g.fillRect(0, 0, 144, 144);
    g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 144, 144);
    let d = '';
    for (const q of [0.82, 0.65, 0.45]) { d = c.toDataURL('image/jpeg', q); if (AV_PIC_RE.test(d)) break; }
    if (!AV_PIC_RE.test(d)) throw new Error('size');
    prefSet('girgir-av-pic', d);
    avSentAt = 0;
    avSet({ k: 'photo', h: avHash(d) });
  } catch (e) { toast('That picture could not be opened'); }
}
if ($('avPick')) $('avPick').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) avPhoto(f); });
document.querySelectorAll('.nf-tabs button').forEach(b => { b.onclick = () => { avTab = b.dataset.t; namePaint(); }; });
/* While the card is open the avatar in it talks now and then, to show what it does. */
setInterval(() => {
  const sh = $('profileSheet'), s = $('nameSeeFace');
  if (!sh || sh.hidden || !s || document.hidden) return;
  const on = Date.now() % 4200 < 2200 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  s.parentNode.classList.toggle('talking', on);
  s.parentNode.style.setProperty('--lv', on ? (0.1 + Math.random() * 0.4).toFixed(2) : '0');
}, 130);
/* ----- songs: Ping music kept on this phone, by name ----- */
const SONGS_KEY = 'girgir-songs';
function songsLoad() { try { const l = JSON.parse(localStorage.getItem(SONGS_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function songsKeep(list) { try { localStorage.setItem(SONGS_KEY, JSON.stringify(list.slice(0, 30))); return true; } catch (e) { toast('No room to save on this phone', 3000); return false; } }
function lastRun() {
  if (!stg.notes.length) return [];
  let i = stg.notes.length - 1;
  while (i > 0 && stg.notes[i].at - stg.notes[i - 1].at < 4000) i--;
  return stg.notes.slice(i);
}
let songTimers = [];
function playSong(notes, toAll) {
  songTimers.forEach(clearTimeout);
  songTimers = [];
  audio();
  notes.forEach(([d, k, n]) => songTimers.push(setTimeout(() => {
    playInstrument(k, n, 'You', true);
    if (toAll && anyLinkOpen()) sendAll({ t: 'note', k, n });
  }, d)));
}
if ($('btnMusicSave')) $('btnMusicSave').onclick = async () => {
  const run = lastRun();
  if (!run.length) return;
  const list = songsLoad();
  const name = await askCard('\u{1F4BE} Save this song', run.length + ' notes. Give it a name:', 'Save', 'Cancel', 'Song ' + (list.length + 1));
  if (!name) return;
  const t0 = run[0].at;
  list.unshift({ name, at: Date.now(), notes: run.map(x => [x.at - t0, x.k, x.n]) });
  if (songsKeep(list)) toast('Saved: ' + name, 1800);
};
function openSongs(on) {
  const sh = $('songsSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  /* Group songs: everyone plays a part, or everyone sings along. */
  const gbox = $('groupSongsList');
  if ($('btnSongAdd')) $('btnSongAdd').hidden = !SONGS_READY;
  if (gbox && !SONGS_READY) {
    gbox.innerHTML = '';
    const soon = mk('div', 'song-soon');
    soon.append(mk('b', null, '\u{1F3B6} Songs together \u00b7 coming soon'), mk('span', null, 'Play a song as a group, each phone its own notes, or sing along with the words.'));
    gbox.append(soon);
  } else if (gbox) {
    gbox.innerHTML = '';
    const mineList = songbookLoad();
    songsAll().forEach(s => {
      const row = mk('div', 'st-clip song gsong');
      const beats = s.notes.reduce((a, x) => a + x[1], 0);
      const play = mk('button', 'st-mini gs-play', '\u{1F514}');
      play.setAttribute('aria-label', 'Play ' + s.name + ' together: each phone plays some of the notes');
      play.title = 'Play together';
      play.onclick = () => songStart(s, 'play');
      const sing = mk('button', 'st-mini gs-sing', '\u{1F3A4}');
      sing.setAttribute('aria-label', 'Sing ' + s.name + ' along: the tune plays and the words light up');
      sing.title = 'Sing along';
      sing.onclick = () => songStart(s, 'sing');
      row.append(mk('span', 'st-clip-ic', s.builtIn ? '\u{1F3B6}' : '✨'), mk('b', null, s.name), mk('small', null, Math.round(beats * 60 / s.bpm) + ' s'), play, sing);
      if (!s.builtIn) {
        const del = mk('button', 'st-mini', '✕');
        del.setAttribute('aria-label', 'Delete ' + s.name);
        del.onclick = () => { const l = songbookLoad(); const i = l.findIndex(x => x.name === s.name && x.notes.length === s.notes.length); if (i >= 0) { l.splice(i, 1); songbookKeep(l); } openSongs(true); };
        row.append(del);
      }
      gbox.append(row);
    });
    if (!mineList.length) gbox.append(mk('p', 'st-empty', '\u{1F514} each phone plays its notes when Ping lights up. \u{1F3A4} plays the tune with the words to sing.'));
  }
  const box = $('songsList');
  box.innerHTML = '';
  const list = songsLoad();
  if (!list.length) box.append(mk('p', 'st-empty', 'Play Ping on an instrument, then \u{1F4BE} Save in Music.'));
  list.forEach((s, i) => {
    const row = mk('div', 'st-clip song');
    const len = s.notes.length ? Math.round(s.notes[s.notes.length - 1][0] / 1000) : 0;
    const here = mk('button', 'st-mini', '▶');
    here.setAttribute('aria-label', 'Play ' + s.name + ' here');
    here.onclick = () => playSong(s.notes, false);
    const all = mk('button', 'st-mini', '\u{1F4E2}');
    all.setAttribute('aria-label', 'Play ' + s.name + ' to everyone');
    all.onclick = () => { if (!anyLinkOpen()) { toast('Not linked'); return; } playSong(s.notes, true); };
    const del = mk('button', 'st-mini', '✕');
    del.setAttribute('aria-label', 'Delete ' + s.name);
    del.onclick = () => { const l = songsLoad(); l.splice(i, 1); songsKeep(l); openSongs(true); };
    row.append(mk('span', 'st-clip-ic', '\u{1F3B5}'), mk('b', null, s.name), mk('small', null, s.notes.length + ' notes · ' + len + ' s'), here, all, del);
    box.append(row);
  });
}
if ($('btnSongs')) $('btnSongs').onclick = () => openSongs(true);
if ($('btnSongsClose')) $('btnSongsClose').onclick = () => openSongs(false);
if ($('songsSheet')) $('songsSheet').addEventListener('click', e => { if (e.target === $('songsSheet')) openSongs(false); });

/* ----- Group songs: a tune played together, or sung along (Wi-Fi 0.92, 5G 0.39) -----
   Like a handbell choir: whoever starts a song splits its notes between the
   phones in the call by pitch, so each phone owns a few notes. Every phone
   shows the tune coming (its own notes in amber), Ping lights up when one
   of yours is due, and a tap on Ping plays it, on every phone. "Sing along"
   instead plays the whole tune quietly on every phone with the words lit
   up, karaoke style. Songs are text (NOTE-BEATS:syllable), so new ones can
   be written by any AI chat from a prompt Girgir copies; the ones built in
   are old songs free for anyone to use. */
/* Off until the song picker and adding songs with an AI are ready (owner:
   later, with the AI linked in). Everything below works; true shows it. */
const SONGS_READY = true;
const SONG_NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SONG_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SONGBOOK_KEY = 'girgir-songbook';
const SONG_MAX_NOTES = 400;
const SONGS_BUILTIN = [
  `title: Twinkle Twinkle Little Star
bpm: 100
C4-1:Twin- C4-1:kle G4-1:twin- G4-1:kle A4-1:lit- A4-1:tle G4-2:star, F4-1:how F4-1:I E4-1:won- E4-1:der D4-1:what D4-1:you C4-2:are. G4-1:Up G4-1:a- F4-1:bove F4-1:the E4-1:world E4-1:so D4-2:high, G4-1:like G4-1:a F4-1:dia- F4-1:mond E4-1:in E4-1:the D4-2:sky. C4-1:Twin- C4-1:kle G4-1:twin- G4-1:kle A4-1:lit- A4-1:tle G4-2:star, F4-1:how F4-1:I E4-1:won- E4-1:der D4-1:what D4-1:you C4-2:are.`,
  `title: Happy Birthday
bpm: 120
G3-0.75:Hap- G3-0.25:py A3-1:birth- G3-1:day C4-1:to B3-2:you, G3-0.75:hap- G3-0.25:py A3-1:birth- G3-1:day D4-1:to C4-2:you, G3-0.75:hap- G3-0.25:py G4-1:birth- E4-1:day C4-1:dear B3-1:Gir- A3-2:gir, F4-0.75:hap- F4-0.25:py E4-1:birth- C4-1:day D4-1:to C4-3:you!`,
  `title: Jingle Bells
bpm: 140
E4-1:Jin- E4-1:gle E4-2:bells, E4-1:jin- E4-1:gle E4-2:bells, E4-1:jin- G4-1:gle C4-1.5:all D4-0.5:the E4-4:way. F4-1:Oh F4-1:what F4-1.5:fun F4-0.5:it F4-1:is E4-1:to E4-1:ride E4-0.5:in E4-0.5:a E4-1:one D4-1:horse D4-1:o- E4-1:pen D4-2:sleigh, G4-2:hey! E4-1:Jin- E4-1:gle E4-2:bells, E4-1:jin- E4-1:gle E4-2:bells, E4-1:jin- G4-1:gle C4-1.5:all D4-0.5:the E4-4:way. F4-1:Oh F4-1:what F4-1:fun F4-1:it F4-1:is E4-1:to E4-1:ride E4-0.5:in E4-0.5:a G4-1:one G4-1:horse F4-1:o- D4-1:pen C4-4:sleigh!`,
  `title: Frère Jacques (Are You Sleeping)
bpm: 110
C4-1:Are D4-1:you E4-1:sleep- C4-1:ing, C4-1:are D4-1:you E4-1:sleep- C4-1:ing, E4-1:Bro- F4-1:ther G4-2:John? E4-1:Bro- F4-1:ther G4-2:John? G4-0.5:Morn- A4-0.5:ing G4-0.5:bells F4-0.5:are E4-1:ring- C4-1:ing, G4-0.5:morn- A4-0.5:ing G4-0.5:bells F4-0.5:are E4-1:ring- C4-1:ing. C4-1:Ding G3-1:dang C4-2:dong, C4-1:ding G3-1:dang C4-2:dong.`,
  `title: Ode to Joy
bpm: 112
E4-1:Freu- E4-1:de, F4-1:schö- G4-1:ner G4-1:Göt- F4-1:ter- E4-1:fun- D4-1:ken, C4-1:Toch- C4-1:ter D4-1:aus E4-1:E- E4-1.5:ly- D4-0.5:si- D4-2:um, E4-1:wir E4-1:be- F4-1:tre- G4-1:ten G4-1:feu- F4-1:er- E4-1:trun- D4-1:ken, C4-1:himm- C4-1:li- D4-1:sche, E4-1:dein D4-1.5:Hei- C4-0.5:lig- C4-2:tum!`,
  `title: Mary Had a Little Lamb
bpm: 110
E4-1:Ma- D4-1:ry C4-1:had D4-1:a E4-1:lit- E4-1:tle E4-2:lamb, D4-1:lit- D4-1:tle D4-2:lamb, E4-1:lit- G4-1:tle G4-2:lamb. E4-1:Ma- D4-1:ry C4-1:had D4-1:a E4-1:lit- E4-1:tle E4-1:lamb, E4-1:its D4-1:fleece D4-1:was E4-1:white D4-1:as C4-4:snow.`,
  `title: Row, Row, Row Your Boat
bpm: 100
C4-1.5:Row, C4-1.5:row, C4-1:row D4-0.5:your E4-1.5:boat, E4-1:gent- D4-0.5:ly E4-1:down F4-0.5:the G4-3:stream. C5-0.5:Mer- C5-0.5:ri- C5-0.5:ly, G4-0.5:mer- G4-0.5:ri- G4-0.5:ly, E4-0.5:mer- E4-0.5:ri- E4-0.5:ly, C4-0.5:mer- C4-0.5:ri- C4-0.5:ly, G4-1:life F4-0.5:is E4-1:but D4-0.5:a C4-3:dream.`,
  `title: Old MacDonald Had a Farm
bpm: 120
G4-1:Old G4-1:Mac- G4-1:Don- D4-1:ald E4-1:had E4-1:a D4-2:farm, B4-1:E- B4-1:I A4-1:E- A4-1:I G4-3:O. D4-1:And G4-1:on G4-1:his G4-1:farm D4-1:he E4-1:had E4-1:a D4-2:cow, B4-1:E- B4-1:I A4-1:E- A4-1:I G4-3:O. D4-0.5:With D4-0.5:a G4-1:moo G4-1:moo G4-2:here, D4-0.5:and D4-0.5:a G4-1:moo G4-1:moo G4-2:there, G4-0.5:here G4-0.5:a G4-1:moo, G4-0.5:there G4-0.5:a G4-1:moo, G4-0.5:ev- G4-0.5:ery- G4-0.5:where G4-0.5:a G4-1:moo G4-1:moo! G4-1:Old G4-1:Mac- G4-1:Don- D4-1:ald E4-1:had E4-1:a D4-2:farm, B4-1:E- B4-1:I A4-1:E- A4-1:I G4-3:O.`,
  `title: London Bridge Is Falling Down
bpm: 120
G4-1.5:Lon- A4-0.5:don G4-1:Bridge F4-1:is E4-1:fall- F4-1:ing G4-2:down, D4-1:fall- E4-1:ing F4-2:down, E4-1:fall- F4-1:ing G4-2:down. G4-1.5:Lon- A4-0.5:don G4-1:Bridge F4-1:is E4-1:fall- F4-1:ing G4-2:down, D4-2:my G4-2:fair E4-1:la- C4-3:dy.`,
  `title: Hot Cross Buns
bpm: 100
E4-1:Hot D4-1:cross C4-2:buns, E4-1:hot D4-1:cross C4-2:buns, C4-0.5:one C4-0.5:a C4-0.5:pen- C4-0.5:ny, D4-0.5:two D4-0.5:a D4-0.5:pen- D4-0.5:ny, E4-1:hot D4-1:cross C4-2:buns!`
];
function songNoteName(s) { return SONG_NAMES[((s % 12) + 12) % 12]; }
/* Text to a song: "title:", "bpm:", then NOTE-BEATS:syllable items. Anything
   it cannot read is skipped, so a chatty AI reply still works. */
function songParse(text) {
  const t = String(text || '');
  const title = (t.match(/title\s*:\s*(.+)/i) || [])[1];
  const bpm = Number((t.match(/bpm\s*:\s*(\d+(?:\.\d+)?)/i) || [])[1]) || 100;
  const notes = [];
  t.replace(/(?:^|\s)(R|[A-Ga-g][#b♯♭]?\d)(?:-(\d+(?:\.\d+)?|\.\d+))?(?::(\S+))?(?=\s|$)/g, (all, n, b, syl) => {
    if (notes.length >= SONG_MAX_NOTES) return all;
    let s = null;
    if (!/^r$/i.test(n)) {
      const m = n.match(/^([A-Ga-g])([#b♯♭]?)(\d)$/);
      if (!m) return all;
      s = SONG_NOTE[m[1].toUpperCase()] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] ? -1 : 0) + (Number(m[3]) - 4) * 12;
      if (s < -24 || s > 36) return all;
    }
    const beats = Math.max(0.125, Math.min(8, Number(b) || 1));
    notes.push([s, beats, cleanText(syl || '').slice(0, 16)]);
    return all;
  });
  if (!notes.some(x => x[0] !== null)) return null;
  return { name: clipText(cleanText(title || 'New song'), 40, 80).trim() || 'New song', bpm: Math.max(40, Math.min(220, bpm)), notes };
}
/* A song that came over the call: checked like anything else from outside. */
function songClean(m) {
  if (!m || !Array.isArray(m.notes) || !m.notes.length || m.notes.length > SONG_MAX_NOTES) return null;
  const notes = [];
  for (const x of m.notes) {
    if (!Array.isArray(x)) return null;
    const s = x[0] === null ? null : Math.round(Number(x[0]));
    if (s !== null && !(s >= -24 && s <= 36)) return null;
    notes.push([s, Math.max(0.125, Math.min(8, Number(x[1]) || 1)), cleanText(String(x[2] || '')).slice(0, 16)]);
  }
  return { name: clipText(cleanText(String(m.name || 'Song')), 40, 80).trim() || 'Song', bpm: Math.max(40, Math.min(220, Number(m.bpm) || 100)), notes };
}
function songbookLoad() {
  try { const l = JSON.parse(localStorage.getItem(SONGBOOK_KEY) || '[]'); return Array.isArray(l) ? l.map(songClean).filter(Boolean) : []; } catch (e) { return []; }
}
function songbookKeep(list) {
  try { localStorage.setItem(SONGBOOK_KEY, JSON.stringify(list.slice(0, 40))); return true; } catch (e) { toast('No room to save on this phone', 3000); return false; }
}
function songsAll() { return SONGS_BUILTIN.map(songParse).filter(Boolean).map(s => Object.assign(s, { builtIn: true })).concat(songbookLoad()); }
/* The instrument a song is played on: Ping's, if it plays notes; else piano. */
function songInstrument() {
  const k = pingKindInfo(pingKind);
  return k.base ? k.id : 'piano';
}
/* The nearest of Ping's six notes to a pitch, for phones from before songs. */
function songPentaIndex(s) {
  const r = ((s % 12) + 12) % 12;
  let best = 0;
  PENTA.forEach((p, i) => { if (Math.abs(p - r) < Math.abs(PENTA[best] - r)) best = i; });
  return best;
}

var songRun = null, songSeq = 0;
/* Who plays which pitch: the song's pitches low to high, dealt out in turn. */
function songParts(song, of) {
  const pitches = [...new Set(song.notes.map(x => x[0]).filter(s => s !== null))].sort((a, b) => a - b);
  const owner = {};
  const n = Math.max(1, Math.min(of, pitches.length));
  pitches.forEach((p, i) => { owner[p] = i % n; });
  return owner;
}
/* Start a song for everyone in the call. Each linked phone is told its part
   (a part each, this phone first); "sing" needs no parts. */
function songStart(song, mode) {
  audio();
  const links = [];
  if (primaryUp()) links.push(null);
  extras.forEach(x => { if (x.joined && x.dc && x.dc.readyState === 'open') links.push(x); });
  const of = 1 + links.length;
  const k = songInstrument();
  const id = Date.now().toString(36) + (++songSeq);
  const base = { t: 'song', id, name: song.name, bpm: song.bpm, notes: song.notes, k, mode, of, in: 3200, from: myName };
  links.forEach((x, i) => {
    const m = Object.assign({}, base, { part: i + 1 });
    if (x) sendTo(x, m); else sendCtl(m);
  });
  openSongs(false);
  songBegin(song, { id, k, mode, part: 0, of, delay: 3200, by: 'You' });
}
function songMsg(m, who) {
  if (m.t === 'songstop') { if (songRun && songRun.id === String(m.id || '')) songEnd(true, who + ' stopped the song'); return; }
  const song = songClean(m);
  if (!song) return;
  const k = PING_KINDS.find(x => x.id === m.k && x.base) ? m.k : 'piano';
  const of = Math.max(1, Math.min(32, Number(m.of) || 1));
  const part = Math.max(0, Math.min(of - 1, Number(m.part) || 0));
  audio();
  songBegin(song, { id: String(m.id || ''), k, mode: m.mode === 'sing' ? 'sing' : 'play', part, of, delay: Math.max(800, Math.min(6000, Number(m.in) || 3000)), by: who });
}
function songBegin(song, o) {
  songEnd(false);
  const beatMs = 60000 / song.bpm;
  const starts = [];
  let b = 0;
  song.notes.forEach(x => { starts.push(b); b += x[1]; });
  const owner = songParts(song, o.of);
  const mine = new Set();
  if (o.mode === 'play') song.notes.forEach((x, i) => { if (x[0] !== null && owner[x[0]] === o.part) mine.add(i); });
  /* The words: lines end after , . ; ! ? and syllables ending in - join. */
  const lineOf = [], lines = [[]];
  song.notes.forEach((x, i) => {
    lineOf.push(lines.length - 1);
    if (x[2]) { lines[lines.length - 1].push(i); if (/[,.;!?]$/.test(x[2]) && i < song.notes.length - 1) lines.push([]); }
  });
  songRun = {
    id: o.id, song, k: o.k, mode: o.mode, part: o.part, of: o.of, by: o.by,
    beatMs, starts, total: b, mine, played: new Set(), heard: new Set(), lineOf, lines,
    t0: performance.now() + o.delay, timers: [], raf: 0, done: false, hits: 0, lineShown: -1
  };
  /* Sing along: the tune plays itself, quietly, on every phone. */
  if (o.mode === 'sing') {
    song.notes.forEach((x, i) => {
      if (x[0] === null) return;
      songRun.timers.push(setTimeout(() => { playInstrument(o.k, songPentaIndex(x[0]), undefined, false, x[0]); if (songRun) songRun.heard.add(i); }, o.delay + starts[i] * beatMs));
    });
  }
  /* A count-in: three soft ticks before the first note. */
  [3, 2, 1].forEach(n => {
    const at = o.delay - n * beatMs;
    if (at > 0) songRun.timers.push(setTimeout(() => songTick(n === 1), at));
  });
  songRun.timers.push(setTimeout(() => songEnd(true), o.delay + b * beatMs + 1800));
  const lane = $('songLane');
  if (lane) lane.hidden = false;
  if ($('songName')) $('songName').textContent = song.name;
  const pitches = [...new Set([...mine].map(i => song.notes[i][0]))].sort((a, c) => a - c);
  if ($('songPart')) {
    $('songPart').textContent = o.mode === 'sing'
      ? '\u{1F3A4} Sing along' + (mode === 'hold' ? ': hold talk to sing' : '')
      : pitches.length ? 'Tap when lit: ' + pitches.map(songNoteName).join(' ') : '\u{1F3A4} No notes for you: sing!';
  }
  ui.ping.classList.toggle('songmode', o.mode === 'play' && mine.size > 0);
  stg.pinnedAt = Date.now();
  stageShow('music');
  if (o.by && o.by !== 'You') toast('\u{1F3B6} ' + o.by + ' started ' + song.name, 2600);
  songRun.raf = requestAnimationFrame(songFrame);
}
function songTick(last) {
  const ctx = audio();
  if (!ctx || speakerOff) return;
  const t = ctx.currentTime + 0.005, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = last ? 1320 : 990;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + 0.1);
}
function songEnd(show, why) {
  const r = songRun;
  if (!r) return;
  songRun = null;
  r.timers.forEach(clearTimeout);
  cancelAnimationFrame(r.raf);
  ui.ping.classList.remove('songmode', 'cue');
  if ($('songLane')) $('songLane').classList.remove('cue');
  updatePingBtn();
  const lane = $('songLane');
  if (!lane) return;
  if (show && !why && r.mode === 'play' && r.mine.size) {
    if ($('songPart')) $('songPart').textContent = '\u{1F389} Well played! ' + r.hits + ' of ' + r.mine.size + ' notes';
    setTimeout(() => { if (!songRun) lane.hidden = true; }, 3500);
  } else {
    lane.hidden = true;
    if (why) toast(why, 2200);
  }
}
/* A tap on the song (or Ping) plays this phone's note nearest the beat. */
if ($('songLane')) $('songLane').addEventListener('pointerdown', e => {
  if (!songRun || songRun.mode !== 'play' || !songRun.mine.size || e.target.closest('button')) return;
  e.preventDefault();
  audio();
  songTap();
});
function songTap() {
  const r = songRun;
  if (!r) return;
  const b = (performance.now() - r.t0) / r.beatMs;
  let best = -1, gap = 1e9;
  r.mine.forEach(i => {
    if (r.played.has(i)) return;
    const d = b - r.starts[i];
    if (d < -0.75 || d > Math.max(0.6, r.song.notes[i][1] * 0.8)) return;
    if (Math.abs(d) < gap) { gap = Math.abs(d); best = i; }
  });
  pingRipple('note');
  if (best < 0) return;
  r.played.add(best);
  if (gap < 0.35) r.hits++;
  const s = r.song.notes[best][0];
  const n = songPentaIndex(s);
  playInstrument(r.k, n, 'You', true, s);
  noteGlow('', r.k, true);
  if (anyLinkOpen()) sendAll({ t: 'note', k: r.k, n, s });
}
/* Someone else's note: light it up in the lane. */
function songHeard(s) {
  const r = songRun;
  if (!r || typeof s !== 'number') return;
  const b = (performance.now() - r.t0) / r.beatMs;
  let best = -1, gap = 1e9;
  r.song.notes.forEach((x, i) => {
    if (x[0] !== s || r.heard.has(i) || r.mine.has(i)) return;
    const d = Math.abs(b - r.starts[i]);
    if (d < 2 && d < gap) { gap = d; best = i; }
  });
  if (best >= 0) r.heard.add(best);
}
function songFrame() {
  const r = songRun;
  if (!r) return;
  r.raf = requestAnimationFrame(songFrame);
  const c = $('songCanvas');
  if (!c || c.offsetParent === null) return;
  const { w, h, d } = fitCanvas(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const b = (performance.now() - r.t0) / r.beatMs;
  const ppb = w / 7, nowX = w * 0.2;
  const ss = r.song.notes.map(x => x[0]).filter(s => s !== null);
  const lo = Math.min(...ss), hi = Math.max(...ss);
  const top = 6 * d, bot = h - 6 * d;
  const yOf = s => hi === lo ? (top + bot) / 2 : bot - (s - lo) / (hi - lo) * (bot - top);
  const bh = Math.max(6 * d, Math.min(14 * d, (bot - top) / Math.max(4, hi - lo + 1) * 1.6));
  /* The "now" line. */
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(nowX - d, 0, 2 * d, h);
  r.song.notes.forEach((x, i) => {
    if (x[0] === null) return;
    const x0 = nowX + (r.starts[i] - b) * ppb;
    const len = Math.max(4 * d, x[1] * ppb - 4 * d);
    if (x0 + len < 0 || x0 > w) return;
    const mine = r.mine.has(i);
    const done = r.played.has(i) || r.heard.has(i);
    const y = yOf(x[0]) - bh / 2;
    g.fillStyle = mine ? (done ? '#ffd27a' : 'rgba(240,168,48,0.9)') : (done ? 'rgba(160,240,225,0.95)' : 'rgba(79,182,163,0.45)');
    if (mine && !done && Math.abs(b - r.starts[i]) < 0.35) { g.shadowColor = '#f0a830'; g.shadowBlur = 14 * d; }
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, y, len, bh, bh / 2); else g.rect(x0, y, len, bh);
    g.fill();
    g.shadowBlur = 0;
    if (mine && len > 16 * d) {
      g.fillStyle = '#1a1206';
      g.font = '700 ' + Math.round(bh * 0.72) + 'px system-ui, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(songNoteName(x[0]), x0 + 4 * d, y + bh / 2 + d * 0.5);
    }
  });
  /* The count-in, big. */
  if (b < 0) {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = '800 ' + Math.round(42 * d) + 'px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(Math.min(3, Math.ceil(-b))), w / 2, h / 2);
    g.textAlign = 'start';
  }
  /* Ping lights up when one of this phone's notes is due. */
  let cue = false;
  r.mine.forEach(i => { if (!r.played.has(i) && b - r.starts[i] > -0.3 && b - r.starts[i] < 0.3) cue = true; });
  ui.ping.classList.toggle('cue', cue);
  $('songLane').classList.toggle('cue', cue);
  /* The words: the line being sung, the syllable now in bright. */
  let cur = -1;
  r.song.notes.forEach((x, i) => { if (r.starts[i] <= b + 0.05) cur = i; });
  const li = cur < 0 ? 0 : r.lineOf[cur];
  const box = $('songLyrics');
  if (box && (li !== r.lineShown || cur !== r.cur)) {
    r.cur = cur;
    if (li !== r.lineShown) {
      r.lineShown = li;
      box.innerHTML = '';
      [li, li + 1].forEach((L, row) => {
        const line = document.createElement('div');
        line.className = 'sl-line' + (row ? ' next' : '');
        (r.lines[L] || []).forEach(i => {
          const sp = document.createElement('span');
          const syl = r.song.notes[i][2];
          sp.textContent = syl.replace(/-$/, '') + (/-$/.test(syl) ? '' : ' ');
          sp.dataset.i = i;
          if (r.mine.has(i)) sp.className = 'mine';
          line.append(sp);
        });
        box.append(line);
      });
      if (!box.textContent.trim()) box.textContent = '♪';
    }
    box.querySelectorAll('.sl-line:first-child span').forEach(sp => {
      const i = Number(sp.dataset.i);
      sp.classList.toggle('sung', i < cur);
      sp.classList.toggle('now', i === cur);
    });
  }
}
if ($('btnSongStop')) $('btnSongStop').onclick = () => {
  const r = songRun;
  if (!r) { if ($('songLane')) $('songLane').hidden = true; return; }
  if (anyLinkOpen()) sendAll({ t: 'songstop', id: r.id });
  songEnd(false);
};

/* Adding a song: name it, let an AI chat write the notes from Girgir's
   prompt (Ask Claude opens it ready; Copy works with any AI), paste the
   answer back. */
function songPrompt(name) {
  return 'Write the melody and words of the song "' + (name || 'Twinkle Twinkle Little Star') + '" for the Girgir app. ' +
    'Reply with only this, no other text:\n' +
    'title: <the song name>\nbpm: <tempo, 60 to 180>\n' +
    'then every note of the main tune, separated by spaces, each written NOTE-BEATS:syllable. ' +
    'NOTE is a letter A to G, an optional # or b, and the octave (from G3 to C6), or R for a rest. ' +
    'BEATS is how long it lasts in quarter notes (1, 0.5, 1.5, 2...). The syllable is the bit of the words sung on that note; ' +
    'end it with - when the word carries on to the next note, and keep the commas and full stops at the ends of lines. ' +
    'Example: C4-1:Twin- C4-1:kle G4-1:twin- G4-1:kle A4-1:lit- A4-1:tle G4-2:star,\n' +
    'Keep it under 300 notes.';
}
function openSongAdd(on) {
  const sh = $('songAddSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  $('songAddName').value = '';
  $('songAddText').value = '';
  $('songAddNote').textContent = '';
}
if ($('btnSongAdd')) $('btnSongAdd').onclick = () => openSongAdd(true);
if ($('btnSongAddClose')) $('btnSongAddClose').onclick = () => openSongAdd(false);
if ($('songAddSheet')) $('songAddSheet').addEventListener('click', e => { if (e.target === $('songAddSheet')) openSongAdd(false); });
if ($('btnSongAskAi')) $('btnSongAskAi').onclick = () => {
  const p = songPrompt($('songAddName').value.trim());
  try { if (navigator.clipboard) navigator.clipboard.writeText(p).catch(() => {}); } catch (e) { /* no clipboard */ }
  window.open('https://claude.ai/new?q=' + encodeURIComponent(p), '_blank', 'noopener');
};
if ($('btnSongCopy')) $('btnSongCopy').onclick = async () => {
  const p = songPrompt($('songAddName').value.trim());
  try { await navigator.clipboard.writeText(p); $('songAddNote').textContent = '✓ Copied. Paste it into any AI chat, then paste its answer below.'; }
  catch (e) { $('songAddText').value = p; $('songAddNote').textContent = 'Copy the text below into an AI chat, then replace it with the answer.'; }
};
if ($('btnSongSave')) $('btnSongSave').onclick = () => {
  const s = songParse($('songAddText').value);
  if (!s) { $('songAddNote').textContent = 'No notes found. Paste the AI’s answer (lines like C4-1:Twin-).'; return; }
  const typed = cleanText($('songAddName').value.trim());
  if (typed && s.name === 'New song') s.name = clipText(typed, 40, 80);
  const list = songbookLoad();
  list.unshift(s);
  if (songbookKeep(list)) { openSongAdd(false); openSongs(true); toast('Added: ' + s.name + ' (' + s.notes.length + ' notes)', 2200); }
};

/* The middle of the call bar: the Morse key on the voice screen, the talk
   button on the Morse screen. Swiping it up switches screens; the lever
   beside it shows that, and tapping the lever switches too. */
function morseScreen() { return !ui.callKeyer.hidden; }
var barFaceKey = '';
function updateBarMain() {
  const b = $('barMain');
  if (!b) return;
  const m = morseScreen();
  b.classList.toggle('as-talk', m);
  b.classList.toggle('live', m && live);
  b.classList.toggle('muted', m && mode === 'open' && openMuted);
  const label = !m ? 'MORSE' : mode === 'open' ? (openMuted ? 'MUTED' : 'FREE') : live ? 'LIVE' : 'PTT';
  const key = (m ? 't' : 'k') + label;
  if (key !== barFaceKey) {
    barFaceKey = key;
    $('barMainFace').innerHTML = m
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><small>' + label + '</small>'
      : '<b>\u00b7\u2013</b><small>MORSE</small>';
    b.setAttribute('aria-label', m
      ? 'Talk (' + (mode === 'open' ? 'Hands-free' : 'PTT') + '). Swipe up for the voice screen'
      : 'Morse key: tap for a dot, hold for a dash. Swipe up for the Morse screen');
  }
  if ($('leverText')) $('leverText').textContent = m ? 'Voice' : 'Morse';
  ui.btnMorse.setAttribute('aria-label', m
    ? 'Switch to the voice screen (or swipe the middle button up)'
    : 'Switch to the Morse screen (or swipe the middle button up)');
}
function switchCallScreen() {
  openCallKeyer(ui.callKeyer.hidden, true);
  ui.btnMorse.classList.remove('shift');
  void ui.btnMorse.offsetWidth;
  ui.btnMorse.classList.add('shift');
  setTimeout(() => ui.btnMorse.classList.remove('shift'), 450);
}
(function bindBarMain() {
  const b = $('barMain');
  if (!b) return;
  let startY = 0, active = false, asTalk = false;
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (err) {}
    startY = e.clientY;
    active = true;
    asTalk = morseScreen();
    audio();
    if (asTalk) talkDown();
    else if (callKeyer) { callKeyer.keyDown(); stageShow('morse', true); }
    b.classList.add('pressed');
  });
  b.addEventListener('pointermove', e => {
    if (!active || startY - e.clientY < 40) return;
    active = false;
    b.classList.remove('pressed');
    if (asTalk) talkRelease('swipe');
    else if (callKeyer) callKeyer.keyCancel();
    switchCallScreen();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => b.addEventListener(type, () => {
    if (!active) return;
    active = false;
    b.classList.remove('pressed');
    if (asTalk) talkRelease(type);
    else if (callKeyer) callKeyer.keyUp();
  }));
})();

/* Talk button. Hold mode must treat every possible interruption as a release,
   or the microphone can be left open without anyone noticing. */
ui.talk.addEventListener('contextmenu', e => e.preventDefault());
/* Shared by the big talk button and, on the Morse screen, the middle of the
   call bar. */
function talkDown() {
  /* A press is a user gesture, the moment iOS lets audio restart. */
  audio();
  if (mode === 'hold') setLive(true);
}
function talkRelease(type) {
  if (mode === 'hold') { setLive(false); return; }
  if (type !== 'pointerup') return;
  if (mode === 'latch') setLive(!live);
  else if (mode === 'open') { openMuted = !openMuted; setLive(!openMuted); updateTalk(); sendProfileSoon(); }
}
ui.talk.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { ui.talk.setPointerCapture(e.pointerId); } catch (err) {}
  talkDown();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
  ui.talk.addEventListener(type, () => talkRelease(type));
});

/* Ping has three strengths: a tap, a half-second hold for the urgent triple,
   and SOS - which needs either 15 seconds of holding, or a yes after five of them or ten quick
   jabs, so it cannot be set off by accident. */
const ALARM_HOLD_MS = 15000, SOS_ASK_MS = 5000;   // owner, 28 December: 15 s, asking from 5
const ALARM_TAPS = 10;
const ALARM_TAP_WINDOW = 5000;

var pingDownAt = 0;
function countRapidTap() {
  const now = Date.now();
  pingTaps = pingTaps.filter(t => now - t < ALARM_TAP_WINDOW);
  pingTaps.push(now);
  if (pingTaps.length >= ALARM_TAPS) {
    pingTaps = [];
    return true;
  }
  return false;
}

ui.ping.addEventListener('contextmenu', e => e.preventDefault());
ui.ping.addEventListener('pointerdown', e => {
  e.preventDefault();
  ui.ping.classList.add('pressed');
  if (songRun && songRun.mode === 'play' && songRun.mine.size) {
    /* In a song, Ping plays this phone's next note, wherever it is tapped. */
    audio();
    songTap();
    setTimeout(() => ui.ping.classList.remove('pressed'), 140);
    return;
  }
  if (pingKind !== 'ping') {
    /* An instrument: a note now, here and on every phone; held, it carries
       on the way the real one would (padStrike). */
    const r = ui.ping.getBoundingClientRect();
    const n = Math.max(0, Math.min(5, Math.floor((1 - (e.clientY - r.top) / r.height) * 6)));
    try { ui.ping.setPointerCapture(e.pointerId); } catch (err) {}
    audio();
    padStrike(e.pointerId, n, e.clientX - r.left, e.clientY - r.top, touchForce(e));
    setTimeout(() => ui.ping.classList.remove('pressed'), 140);
    return;
  }
  try { ui.ping.setPointerCapture(e.pointerId); } catch (err) {}
  urgentArmed = false;
  clearTimeout(holdTimer);
  clearTimeout(alarmTimer);
  holdTimer = setTimeout(() => { urgentArmed = true; sendPing(1); if (ui.ping.parentNode) ui.ping.parentNode.classList.add('urgent'); pingRipple('urgent'); }, 550);
  pingHoldOn(ui.ping);
  if (ui.ping.parentNode) { ui.ping.parentNode.classList.remove('urgent'); ui.ping.parentNode.classList.add('holding'); }
  alarmTimer = setTimeout(() => {
    urgentArmed = true;
    ui.ping.classList.remove('arming');
    if (sendPing(2)) pingSos(ui.ping);
  }, ALARM_HOLD_MS);
  ui.ping.classList.add('arming');
  pingDownAt = Date.now();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
  ui.ping.addEventListener(type, e => {
    padRelease(e.pointerId);
    ui.ping.classList.remove('pressed');
    if (ui.ping.parentNode) ui.ping.parentNode.classList.remove('holding', 'urgent');
    if (pingKind !== 'ping' || (songRun && songRun.mode === 'play' && songRun.mine.size)) return;
    clearTimeout(holdTimer);
    clearTimeout(alarmTimer);
    ui.ping.classList.remove('arming');
    if (!ui.ping.classList.contains('sos')) pingTipOff(urgentArmed ? 500 : 0);
    const held = pingDownAt ? Date.now() - pingDownAt : 0;
    pingDownAt = 0;
    if (held >= SOS_ASK_MS && held < ALARM_HOLD_MS) pingAskSos(ui.ping, sendPing);
    if (type === 'pointerup' && !urgentArmed) {
      if (countRapidTap()) pingAskSos(ui.ping, sendPing);
      else sendPing(0);
    }
    urgentArmed = false;
  });
});

/* ----- Ping as an instrument -----
   Ping can play an instrument instead: each tap plays a note on this phone
   and on every linked phone at once, so a group can keep a rhythm or play a
   tune. Higher on the button is a higher note (a pentatonic scale, so any
   order sounds right); for the drums, top to bottom is hi-hat, snare, kick.
   No urgent ping or alarm in this mode: tapping fast is the point. Not kept
   between calls; ↺ on the voice button goes back to the normal ping. */
const PING_KINDS = [
  { id: 'ping', face: '\u{1F514}', name: 'ping' },
  { id: 'piano', face: '\u{1F3B9}', name: 'piano', base: 261.63 },
  { id: 'guitar', face: '\u{1F3B8}', name: 'guitar', base: 164.81 },
  { id: 'marimba', face: '\u{1F3B6}', name: 'marimba', base: 523.25 },
  { id: 'trumpet', face: '\u{1F3BA}', name: 'trumpet', base: 392 },
  { id: 'drums', face: '\u{1F941}', name: 'drums' },
  { id: 'clap', face: '\u{1F44F}', name: 'clap' },
  { id: 'cowbell', face: '\u{1F42E}', name: 'cowbell' }
];
const PENTA = [0, 2, 4, 7, 9, 12];
var pingKind = 'ping';
function pingKindInfo(id) { return PING_KINDS.find(k => k.id === id) || PING_KINDS[0]; }
/* The instrument last played on the Music screen: Pulse's Ping is always the
   bell, and Music has it back (stageShow). */
var lastInst = 'piano';
function setPingKind(id) {
  if (id !== 'ping') lastInst = pingKindInfo(id).id;
  pingKind = pingKindInfo(id).id;
  updatePingBtn();
  if (typeof sendProfile === 'function') { sendProfile(); renderGroup(); }
}
function updatePingBtn() {
  const k = pingKindInfo(pingKind);
  if ($('pingIc')) { if (k.id === 'ping') $('pingIc').innerHTML = sirenSvg; else $('pingIc').textContent = k.face; }
  if ($('pingName')) $('pingName').textContent = k.id === 'ping' ? 'PING' : k.name.toUpperCase();
  if ($('pingSub')) $('pingSub').textContent = k.id === 'ping' ? 'hold = !' : '\u2191 higher';
  /* Ping takes the look of what it plays: keys, strings, bars, pads, with
     a zone per note (top = highest), so where to tap is plain to see. */
  ui.ping.dataset.kind = k.id;
  let pz = ui.ping.querySelector('.pz');
  if (!pz) { pz = document.createElement('span'); pz.className = 'pz'; pz.setAttribute('aria-hidden', 'true'); ui.ping.prepend(pz); }
  const zones = k.id === 'ping' ? 0 : k.id === 'drums' ? 3 : 6;
  if (pz.childElementCount !== zones) { pz.innerHTML = ''; for (let i = 0; i < zones; i++) pz.append(document.createElement('i')); }
  ui.ping.classList.toggle('inst', k.id !== 'ping');
  ui.ping.setAttribute('aria-label', k.id === 'ping' ? 'Ping: tap to get attention, hold for urgent, keep holding for SOS' : k.name + ': tap to play a note on every phone, higher on the button for a higher note');
  paintNormal();
}
function paintNormal() {
  const b = $('btnNormal');
  if (b) b.hidden = voice === 'off' && pingKind === 'ping';
}
if ($('btnNormal')) $('btnNormal').onclick = () => {
  setVoice('off');
  setPingKind('ping');
};
function instNoise(ctx, dur) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = b;
  return src;
}
function instEnv(g, t, attack, peak, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
/* ----- Plucked strings and body beats, worked out sample by sample (owner,
   26 December: "guitar more realistic ... improve claps") -----
   A guitar string is a burst of noise going round a loop as long as the note,
   losing its highs first (Karplus-Strong): that is why it starts bright and
   ends round, which no filtered saw-tooth does. Added: where the pick hits
   (a comb), how long each string rings (low ones longer), a wooden box that
   sings at three pitches (acoustic, ukulele), or a pickup into a driven amp
   (rock). The claps are real pairs of hands worked out the same way
   (clapOne), in a room, and never the same twice. No
   recordings are used. Made once per sound and kept (dspKeep, oldest out). */
const DSP_SR = 32000, DSP_MAX = 72, dspBufs = new Map();
function dspKeep(ctx, key, make) {
  let b = dspBufs.get(key);
  if (b) { dspBufs.delete(key); dspBufs.set(key, b); return b; }
  const d = make();
  b = ctx.createBuffer(1, d.length, DSP_SR);
  b.getChannelData(0).set(d);
  dspBufs.set(key, b);
  if (dspBufs.size > DSP_MAX) dspBufs.delete(dspBufs.keys().next().value);
  return b;
}
/* Adds x, band-passed at f, to out. */
function dspBand(x, out, f, q, g, from = 0, len = x.length) {
  const w = 2 * Math.PI * f / DSP_SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < len && from + i < out.length; i++) {
    const v = x[i] || 0, y = b0 * (v - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    out[from + i] += y * g;
  }
}
function dspLevel(d, pk) {
  let m = 0;
  for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; }
  if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= pk / m;
  const fd = Math.min(d.length, 480);
  for (let i = 0; i < fd; i++) d[d.length - 1 - i] *= i / fd;
  return d;
}
const GT_TONES = {
  wood: { name: 'Acoustic', face: '\u{1FAB5}', ring: 4.2, dull: 0.36, pick: 0.14, soft: 0.35, body: [[104, 6, 0.5], [208, 7, 0.42], [395, 6, 0.24]] },
  rock: { name: 'Rock', face: '\u{1F918}', ring: 7, dull: 0.22, pick: 0.09, soft: 0.2, body: [] },
  uke: { name: 'Ukulele', face: '\u{1F334}', ring: 1.5, dull: 0.5, pick: 0.24, soft: 0.62, body: [[270, 5, 0.5], [520, 6, 0.3]] }
};
function gtString(f, tone, mute) {
  const T = GT_TONES[tone], ring = (mute ? 0.22 : T.ring) * Math.min(1.25, Math.pow(196 / f, 0.35)), secs = mute ? 0.5 : Math.min(3.4, ring * 0.9);
  const n = Math.round(secs * DSP_SR), out = new Float32Array(n), dull = mute ? 0.5 : T.dull;
  /* The loop's length is the note; the averaging below is `dull` samples of
     it, and the part under one sample goes to an all-pass, or high notes
     would be out of tune. */
  const D = DSP_SR / f - dull, N = Math.floor(D - 0.2), fr = D - N, c = (1 - fr) / (1 + fr), g = Math.pow(10, -3 / (f * ring));
  const ex = new Float32Array(N);
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp += (1 - T.soft) * (Math.random() * 2 - 1 - lp); ex[i] = lp; mean += lp / N; }
  const pk = Math.max(1, Math.round(N * T.pick)), line = new Float32Array(N);
  for (let i = 0; i < N; i++) line[i] = ex[i] - mean - 0.85 * (ex[(i - pk + N) % N] - mean);
  let p = 0, prev = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) {
    const v = line[p];
    out[i] = v;
    const av = ((1 - dull) * v + dull * prev) * g;
    prev = v;
    const y = c * (av - ay) + ax;
    ax = av; ay = y;
    line[p] = y;
    if (++p === N) p = 0;
  }
  if (T.body.length) { const dry = out.slice(); T.body.forEach(b => dspBand(dry, out, b[0], b[1], b[2] * 2.2)); }
  return dspLevel(out, 0.9);
}
/* The rock amp: all strings go into one driven stage together, as they do in
   a real one (that is where a power chord's growl comes from). */
var gtAmps = null;
function gtAmp(ctx, fromLoop) {
  if (!gtAmps || gtAmps.ctx !== ctx) gtAmps = { ctx };
  const k = fromLoop ? 'loop' : 'live';
  if (!gtAmps[k]) {
    const inp = ctx.createGain(), hp = ctx.createBiquadFilter(), ws = musShaper(ctx, 7), cab = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), out = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 95;
    mid.type = 'peaking'; mid.frequency.value = 750; mid.gain.value = 4; mid.Q.value = 0.8;
    cab.type = 'lowpass'; cab.frequency.value = 3600; cab.Q.value = 0.9;
    inp.gain.value = 0.9; out.gain.value = 0.26;
    inp.connect(hp); hp.connect(ws); ws.connect(mid); mid.connect(cab); cab.connect(out); out.connect(musOut(ctx, fromLoop));
    gtAmps[k] = inp;
  }
  return gtAmps[k];
}
/* One string: plucking it again stops what it was sounding, as only one note
   fits on a string. `by` keeps the players apart (this phone, each friend,
   each part of the loop). */
const gtRing = new Map();
function gtChoke(key, t) {
  const v = gtRing.get(key);
  if (!v) return;
  gtRing.delete(key);
  try { v.g.gain.setTargetAtTime(0, t, 0.012); v.src.stop(t + 0.09); } catch (e) {}
}
function gtPluck(ctx, f, n, t, vel, opt) {
  const tone = GT_TONES[opt.tone] ? opt.tone : 'wood', mute = !!opt.mute, fromLoop = !!opt.at;
  if (tone === 'uke') while (f < 250) f *= 2;
  /* Three of each, so the same note twice is not a copy. */
  const take = Math.floor(Math.random() * 3), buf = dspKeep(ctx, 'g' + tone + (mute ? 'm' : '') + take + '|' + Math.round(f * 10), () => gtString(f, tone, mute));
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), key = (opt.by || 'me') + '|' + n;
  src.buffer = buf;
  /* Soft is round, hard is bright. */
  lp.type = 'lowpass'; lp.Q.value = 0.3; lp.frequency.value = 1300 + 5200 * Math.min(1.4, vel) * Math.min(1, vel);
  g.gain.value = (tone === 'rock' ? 0.42 : 0.4) * vel * (0.94 + Math.random() * 0.12);
  src.connect(lp); lp.connect(g); g.connect(tone === 'rock' ? gtAmp(ctx, fromLoop) : musOut(ctx, fromLoop));
  gtChoke(key, t);
  src.start(t);
  const v = { src, g };
  gtRing.set(key, v);
  src.onended = () => { if (gtRing.get(key) === v) gtRing.delete(key); try { g.disconnect(); } catch (e) {} };
  return {
    /* A plucked string rings on when the finger leaves it. */
    release() { if (mute) gtChoke(key, ctx.currentTime); },
    bend(s) { try { src.playbackRate.setTargetAtTime(Math.pow(2, Math.max(-3, Math.min(3, s)) / 12), ctx.currentTime, 0.015); } catch (e) {} }
  };
}
/* Building blocks for a sound worked out in `out`: a burst of noise through
   bands, a falling thud, a small room. */
function dspTools(out) {
  const R = DSP_SR, rnd = (a, b) => a + Math.random() * (b - a);
  const burst = (at, ms, rise) => { const m = Math.round((ms * 6 + 2) * R / 1000), x = new Float32Array(m), a = Math.max(1, (rise || 0.4) * R / 1000); for (let i = 0; i < m; i++) x[i] = (Math.random() * 2 - 1) * Math.min(1, i / a) * Math.exp(-i / (ms * R / 1000)); return [x, Math.round(at * R)]; };
  const hit = (at, ms, bands, rise) => { const [x, o] = burst(at, ms, rise); bands.forEach(b => dspBand(x, out, b[0], b[1], b[2], o, x.length)); };
  const drop = (at, f0, f1, ms, g) => { let ph = 0; const m = Math.round(ms * 6 * R / 1000), o = Math.round(at * R); for (let i = 0; i < m && o + i < out.length; i++) { const k = i / (ms * R / 1000); ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-k * 2.2)) / R; out[o + i] += Math.sin(ph) * Math.min(1, i / 48) * Math.exp(-k) * g; } };
  const room = (g, ms, bright) => {
    const dry = out.slice(), wet = new Float32Array(out.length), K = 90;
    for (let k = 0; k < K; k++) { const d = Math.round(rnd(0.007, ms * 3.2 / 1000) * R), a = g * Math.exp(-d / (ms * R / 1000)) * (Math.random() < 0.5 ? -1 : 1); for (let i = d; i < out.length; i++) wet[i] += dry[i - d] * a; }
    let lp = 0;
    for (let i = 0; i < out.length; i++) { lp += bright * (wet[i] - lp); out[i] += lp; }
  };
  return { rnd, hit, drop, room };
}
/* One pair of hands (owner, 27 December: "like actual hands claps"). Skin meets
   in a few places within some thousandths of a second, not all at once: that
   is the crackle at the front. Then the pocket of air between the palms sings
   for a moment, low when the hands are cupped, high when they are flat, with
   the slap of the skin above it. Every pair of hands has its own cup, size
   and looseness, and no two claps by one person land quite the same. */
function clapPerson(rnd) { return { f: 620 * Math.pow(2.3, Math.random()), flat: rnd(0.55, 1.25), loose: rnd(0.7, 1.4) }; }
function clapOne(T, at, g, h) {
  const { rnd, hit } = T, f = h.f * rnd(0.95, 1.05), b = h.flat * rnd(0.85, 1.15), sp = h.loose * rnd(0.8, 1.2);
  let t = at, a = 1;
  for (let i = 0; i < 4; i++) {
    hit(t, rnd(0.35, 0.8), [[2300 * rnd(0.85, 1.2), 0.6, 0.95 * g * a * b], [6200, 0.6, 0.6 * g * a * b]], 0.06);
    t += rnd(0.0006, 0.0021) * sp;
    a *= rnd(0.45, 0.95);
  }
  hit(at + 0.0004, rnd(4.2, 6.2), [[f, 2.1, 3.1 * g], [f * rnd(1.75, 2.05), 2.4, 1.7 * g * b], [f * rnd(2.8, 3.3), 2, 1.1 * g * b]], 0.25);
  hit(at + 0.0006, 9, [[rnd(210, 290), 1.1, 0.7 * g]], 0.8);
  /* The fingers, a touch later and softer. */
  hit(at + rnd(0.004, 0.009) * sp, rnd(2, 3.5), [[f * 1.35, 1.3, 0.9 * g], [3400, 0.8, 0.55 * g * b]], 0.2);
}
/* The room those hands are in: a few walls first, then a smooth tail that
   loses its highs, as furniture and curtains do (eight delays feeding each
   other). `rt`: seconds to die away. */
function clapRoom(out, wet, rt, size) {
  const n = out.length, x = new Float32Array(n), D = [331, 419, 503, 607, 701, 823, 941, 1087].map(d => Math.round(d * size)), L = D.map(d => new Float32Array(d)), P = D.map(() => 0), lp = D.map(() => 0);
  const G = D.map(d => Math.pow(10, -3 * d / (rt * DSP_SR)));
  for (let k = 0; k < 7; k++) { const d = Math.round((0.0035 + 0.026 * Math.random()) * size * DSP_SR), a = 0.42 * Math.exp(-d / (0.02 * DSP_SR)) * (k % 2 ? -1 : 1); for (let i = d; i < n; i++) x[i] += out[i - d] * a; }
  for (let i = 0; i < n; i++) {
    let sum = 0, y = 0;
    const v = D.map((d, k) => { const q = L[k][P[k]]; sum += q; return q; });
    const inp = out[i] * 0.35 + x[i] * 0.65;
    for (let k = 0; k < 8; k++) {
      y += k & 1 ? -v[k] : v[k];
      lp[k] += 0.62 * ((v[k] - sum / 4) * G[k] - lp[k]);
      L[k][P[k]] = lp[k] + (k & 2 ? -inp : inp);
      if (++P[k] === D[k]) P[k] = 0;
    }
    out[i] += wet * (x[i] + 0.5 * y);
  }
}
/* A crowd: each person claps at their own steady pace, some start late and
   stop early, and the whole swells and thins out. */
function clapCrowd(secs, people) {
  const out = new Float32Array(Math.round((secs + 0.5) * DSP_SR)), T = dspTools(out), rnd = T.rnd;
  for (let p = 0; p < people; p++) {
    const h = clapPerson(rnd), step = rnd(0.2, 0.31), far = rnd(0.25, 1) * rnd(0.6, 1), end = secs * rnd(0.62, 1);
    for (let t = rnd(0, 0.32); t < end; t += step * rnd(0.95, 1.05)) clapOne(T, t, far * rnd(0.75, 1.1) * Math.min(1, 0.45 + t * 1.6) * Math.min(1, (secs - t) / 0.7), h);
  }
  clapRoom(out, 0.55, 0.7, 1.7);
  return dspLevel(out, 0.92);
}
/* The six body beats, low to high: stomp, chest thump, knee pat, a crowd,
   a clap, a snap. */
/* `crowd`: 0 alone, 1-3 more and more people doing it with you, 4 (on the
   crowd) a full house cheering. */
function bodyBeat(n, crowd) {
  const L = crowd || 0, cheer = n === 3 && L === 4, secs = cheer ? 2.3 : [0.62, 0.42, 0.34, 1.0, 0.5, 0.36][n] + L * 0.07, out = new Float32Array(Math.round(secs * DSP_SR));
  const T = dspTools(out), { rnd, hit, drop, room } = T;
  const one = [
    (at, g) => { drop(at, rnd(105, 118), 44, 85, g); hit(at, 9, [[rnd(210, 250), 1.4, 2.4 * g], [rnd(560, 680), 2, 1.1 * g]]); hit(at + 0.004, 2, [[1800, 1, 0.5 * g]]); hit(at + 0.02, 26, [[330, 3, 0.7 * g]]); },
    (at, g) => { drop(at, rnd(150, 170), 74, 42, g); hit(at, 6, [[rnd(320, 380), 1.2, 2.2 * g], [900, 1.3, 0.7 * g]]); },
    (at, g) => { const f = rnd(640, 760); hit(at, 7, [[f, 1.3, 2.6 * g], [f * 2.1, 1.4, 1.1 * g], [f * 0.42, 1.4, 1.4 * g]]); drop(at, 230, 140, 14, 0.4 * g); hit(at + 0.005, 14, [[3200, 0.7, 0.3 * g]]); },
    (at, g) => clapOne(T, at, g, clapPerson(rnd)),
    (at, g) => clapOne(T, at, g, { f: rnd(860, 1180), flat: rnd(0.85, 1.15), loose: rnd(0.7, 1.2) }),
    (at, g) => { const f = rnd(1750, 2100); hit(at, 0.7, [[f * 2, 0.8, 1.3 * g]], 0.1); hit(at + 0.0007, 3.6, [[f, 5, 5 * g], [f * 1.7, 5, 1.8 * g]]); hit(at + 0.004, 5, [[620, 2.2, 0.9 * g]]); }
  ][n];
  if (cheer) {
    for (let p = 0; p < 16; p++) { const h = clapPerson(rnd), st = rnd(0.2, 0.31), a = rnd(0.2, 0.6); for (let t = Math.abs(rnd(-0.03, 0.09)); t < 1.75; t += st * rnd(0.95, 1.05)) clapOne(T, t, a * Math.min(1, (1.9 - t) / 0.6), h); }
  } else if (n === 3) {
    for (let i = 0; i < 16 + L * 5; i++) one(Math.abs(rnd(-0.03, 0.075) + rnd(-0.03, 0.075)), rnd(0.25, 0.6));
    for (let i = 0; i < 5 + L * 3; i++) one(rnd(0.14, 0.34 + L * 0.06), rnd(0.08, 0.2));
  } else {
    one(0, 1);
    /* The others land close to you, never exactly with you. */
    for (let i = 0; i < [0, 3, 7, 12][Math.min(3, L)]; i++) one(Math.abs(rnd(-0.014, 0.03) + rnd(-0.008, 0.014)), rnd(0.35, 0.8));
  }
  if (cheer) {
    /* Voices: a "whoo!" each, rising, through the shape of an open mouth. */
    const x = new Float32Array(out.length);
    for (let v = 0; v < 9; v++) {
      const f0 = rnd(190, 430), up = rnd(1.25, 1.7), at = rnd(0, 0.35), len = rnd(0.7, 1.4), o = Math.round(at * DSP_SR), m = Math.round(len * DSP_SR);
      let ph = Math.random();
      for (let i = 0; i < m && o + i < x.length; i++) { const k = i / m; ph += f0 * (1 + (up - 1) * Math.sin(Math.min(1, k * 1.4) * Math.PI / 2)) * (1 + 0.012 * Math.sin(i * 0.0011 + v)) / DSP_SR; ph -= Math.floor(ph); x[o + i] += (ph * 2 - 1 + (Math.random() - 0.5) * 0.5) * Math.sin(Math.PI * Math.sqrt(k)) * 0.3; }
    }
    [[620, 4, 1.6], [1050, 5, 1.1], [2500, 5, 0.35]].forEach(b => dspBand(x, out, b[0], b[1], b[2]));
  }
  const R0 = [[0.05, 55, 0.25], [0.035, 30, 0.2], [0.05, 28, 0.4], [0.09, 120, 0.55], [0.085, 62, 0.6], [0.09, 48, 0.75]][n];
  if (n === 3) clapRoom(out, 0.5, 0.55, 1.5);
  else if (n === 4) clapRoom(out, 0.42 + L * 0.04, 0.3 + L * 0.06, 1 + L * 0.15);
  else room(R0[0], R0[1] + L * 8, R0[2]);
  return dspLevel(out, 0.92);
}
function bodyBeatPlay(ctx, n, t, out, crowd) {
  const L = Math.max(0, Math.min(n === 3 ? 4 : 3, crowd | 0));
  const buf = dspKeep(ctx, 'b' + n + L + '|' + Math.floor(Math.random() * (L === 4 ? 1 : L ? 2 : n === 4 ? 7 : 4)), () => bodyBeat(n, L)), src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = 0.96 + Math.random() * 0.08;
  g.gain.value = [1.25, 1.1, 0.85, 0.85, 0.95, 0.75][n] * (1 + Math.min(3, L) * 0.14);
  src.connect(g); g.connect(out);
  src.start(t);
}
/* The kit's finer sounds: 6 rim click, 7 open hi-hat, 8 tom, 9 floor tom,
   10 crash, 11 ride. Metal is a few dozen notes that do not agree with each
   other, the high ones dying first. */
function drumPiece(p) {
  const R = DSP_SR, secs = { 6: 0.16, 7: 0.75, 8: 0.5, 9: 0.8, 10: 2.2, 11: 1.6 }[p], out = new Float32Array(Math.round(secs * R)), T = dspTools(out), rnd = T.rnd;
  const metal = (count, lo, hi, ms, g) => {
    for (let k = 0; k < count; k++) {
      const f = lo * Math.pow(hi / lo, Math.random()), w = 2 * Math.PI * f / R, c = 2 * Math.cos(w), d = Math.exp(-1 / (ms * Math.pow(lo / f, 0.45) * rnd(0.6, 1.3) * R / 1000)), a = g * rnd(0.4, 1) / Math.sqrt(count);
      let y1 = Math.sin(rnd(0, 6)) * a, y2 = Math.sin(rnd(0, 6)) * a;
      for (let i = 0; i < out.length; i++) { const y = c * d * y1 - d * d * y2; y2 = y1; y1 = y; out[i] += y; }
    }
  };
  if (p === 6) { T.hit(0, 1.6, [[1750, 4, 4], [2700, 5, 2]], 0.1); T.hit(0, 5, [[820, 3, 1.4]]); }
  else if (p === 7) { metal(26, 3500, 12500, 330, 1); T.hit(0, 95, [[9000, 0.7, 1.5]], 0.2); }
  else if (p === 8) { T.drop(0, rnd(225, 240), 138, 62, 1); T.hit(0, 4, [[1500, 1, 0.8], [420, 1.3, 1]]); T.room(0.03, 40, 0.3); }
  else if (p === 9) { T.drop(0, rnd(140, 150), 78, 105, 1); T.hit(0, 5, [[900, 1, 0.8], [240, 1.3, 1.1]]); T.room(0.03, 55, 0.25); }
  else if (p === 10) { metal(34, 420, 12000, 680, 1); T.hit(0, 230, [[6500, 0.5, 1.9], [2600, 0.8, 0.8]], 1.5); }
  else { metal(14, 520, 7000, 480, 0.5); T.hit(0, 2, [[4200, 2.5, 5], [2900, 4, 3]], 0.1); T.hit(0, 60, [[8000, 0.8, 0.35]]); }
  return dspLevel(out, 0.9);
}
/* An open hi-hat stops when its two halves meet again. */
const hatOpen = new Map();
function hatShut(by, t) {
  const g = hatOpen.get(by);
  if (!g) return;
  hatOpen.delete(by);
  try { g.gain.setTargetAtTime(0, t, 0.012); } catch (e) {}
}
function drumPlay(ctx, p, t, out, by) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = dspKeep(ctx, 'd' + p + Math.floor(Math.random() * 2), () => drumPiece(p));
  src.playbackRate.value = 0.985 + Math.random() * 0.03;
  g.gain.value = { 6: 0.6, 7: 0.4, 8: 0.95, 9: 1.05, 10: 0.55, 11: 0.42 }[p];
  src.connect(g); g.connect(out);
  if (p === 7) { hatShut(by, t); hatOpen.set(by, g); }
  src.start(t);
}
/* Worked out ahead, one at a time, so the first hit is not late. */
function padWarm(kind) {
  const ctx = typeof audio === 'function' && !speakerOff ? audio() : null;
  if (!ctx) return;
  const todo = kind === 'drums' ? [6, 7, 8, 9, 10, 11].map(p => ['d' + p + '0', () => drumPiece(p)]) : [0, 1, 2, 3, 4, 5].map(n => ['b' + n + '0|0', () => bodyBeat(n, 0)]);
  const next = () => { const x = todo.shift(); if (!x || padKind() !== kind) return; dspKeep(ctx, x[0], x[1]); setTimeout(next, 30); };
  next();
}
/* Held notes (Wi-Fi 0.95, 5G 0.42): piano, guitar and trumpet sound for as
   long as they are held, the way the real ones do (a piano string rings on
   while its key is down and stops when it is let go; a trumpet holds its
   note); opt.hold returns a handle whose release() ends the note. The
   others repeat while held instead (padStrike): a marimba or drum roll,
   claps, a shaken cowbell. */
const INST_SUSTAIN = { piano: 1, guitar: 1, trumpet: 1 };
const INST_HOLD_MAX = 8;
function playInstrument(kind, n, who, me, semi, opt) {
  const k = PING_KINDS.find(x => x.id === kind);
  if (!k || k.id === 'ping') return null;
  n = Math.max(0, Math.min(5, n | 0));
  if (me && loopRec && !(opt && opt.at)) loopRecEv({ k: 'i', kind, n, s: semi, v: opt && opt.vel, pm: opt && opt.mute ? 1 : 0, g: opt && opt.tone });
  if (who !== undefined && typeof stageNote === 'function') stageNote(kind, n, who, me);
  if (speakerOff || phoneBusy) return null;
  const ctx = audio();
  if (!ctx) return null;
  const hold = !!(opt && opt.hold) && !!INST_SUSTAIN[kind];
  /* opt.at: a time ahead (the loop plays its notes on the beat). */
  const t = Math.max(ctx.currentTime, (opt && opt.at) || 0) + 0.005;
  const out = ctx.createGain();
  out.gain.value = 0.6 * (opt && opt.vel ? opt.vel : 1);
  out.connect(musOut(ctx, !!(opt && opt.at)));
  /* semi: an exact pitch (a song's note), in semitones from the base. */
  const step = typeof semi === 'number' && isFinite(semi) ? Math.max(-24, Math.min(36, semi)) : PENTA[n];
  const f = k.base ? k.base * Math.pow(2, step / 12) : 0;
  const tone = (type, freq, peak, decay, at = t) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    instEnv(g, at, 0.005, peak, decay);
    o.connect(g); g.connect(out);
    o.start(at); o.stop(at + decay + 0.05);
  };
  const hiss = (type, freq, peak, decay, at = t, q = 1) => {
    const src = instNoise(ctx, decay + 0.05), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
    instEnv(g, at, 0.002, peak, decay);
    src.connect(flt); flt.connect(g); g.connect(out);
    src.start(at); src.stop(at + decay + 0.05);
  };
  if (kind === 'guitar') { out.disconnect(); return gtPluck(ctx, f, n, t, opt && opt.vel ? opt.vel : 1, Object.assign({ by: me ? 'me' : 'them' }, opt)); }
  if (kind === 'clap') bodyBeatPlay(ctx, n, t, out, semi);
  if (hold) return heldNote(ctx, kind, f, t, out, opt);
  if (kind === 'piano') {
    tone('triangle', f, 0.5, 1.4); tone('sine', f * 2, 0.18, 0.8); tone('sine', f * 3, 0.06, 0.4);
  } else if (kind === 'marimba') {
    tone('sine', f, 0.6, 0.5); tone('sine', f * 4, 0.12, 0.08);
  } else if (kind === 'trumpet') {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 2, t); lp.frequency.linearRampToValueAtTime(f * 6, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.04);
    g.gain.setValueAtTime(0.35, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(lp); lp.connect(g); g.connect(opt && opt.mute ? tpWah(ctx, t, out) : out);
    o.start(t); o.stop(t + 0.5);
  } else if (kind === 'drums') {
    const by = (opt && opt.by) || (me ? 'me' : 'them' + (who || ''));
    if (semi >= 6 && semi <= 11) drumPlay(ctx, Math.round(semi), t, out, by);
    else if (n >= 4) { hatShut(by, t); hiss('highpass', 7000, 0.35, 0.05); }
    else if (n >= 2) { hiss('highpass', 1200, 0.5, 0.18); tone('triangle', 190, 0.3, 0.1); }
    else {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
      instEnv(g, t, 0.003, 0.9, 0.35);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 0.4);
    }
  } else if (kind === 'cowbell') {
    const r = Math.pow(2, (PENTA[n] - 4) / 12);
    const bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 800 * r; bp.Q.value = 1;
    instEnv(g, t, 0.002, 0.35, 0.35);
    [540, 800].forEach(fr => {
      const o = ctx.createOscillator();
      o.type = 'square'; o.frequency.value = fr * r;
      o.connect(bp); o.start(t); o.stop(t + 0.4);
    });
    bp.connect(g); g.connect(out);
  }
  setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 2700 + Math.max(0, (t - ctx.currentTime) * 1000));
  return null;
}
/* A note that lasts until release(): a piano string ringing down slowly
   with the key held, a trumpet holding its note
   with a little vibrato. Released, it stops as the real one would (the
   piano's damper, the player's breath), but never
   before it has sounded a moment, so a quick tap still sounds full. */
/* A plunger mute: the note goes "wah", and again while it is held. */
function tpWah(ctx, t, out) {
  const bp = ctx.createBiquadFilter(), g = ctx.createGain(), q = bp.frequency;
  bp.type = 'bandpass'; bp.Q.value = 2.2; g.gain.value = 2.1;
  q.setValueAtTime(480, t);
  for (let i = 0; i < 16; i++) { q.exponentialRampToValueAtTime(1900, t + i * 0.5 + 0.2); q.exponentialRampToValueAtTime(520, t + i * 0.5 + 0.5); }
  bp.connect(g); g.connect(out);
  return bp;
}
function heldNote(ctx, kind, f, t, out, opt) {
  const gs = [], os = [];
  const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; os.push(o); return o; };
  const amp = () => { const g = ctx.createGain(); gs.push(g); return g; };
  let minDur = 0.3, fade = 0.15;
  if (kind === 'piano') {
    [['triangle', 1, 0.5, 6], ['sine', 2, 0.18, 3.5], ['sine', 3, 0.06, 1.6]].forEach(([type, m, peak, decay]) => {
      const o = osc(type, f * m), g = amp();
      instEnv(g, t, 0.005, peak, decay);
      o.connect(g); g.connect(out);
    });
    minDur = 0.45; fade = 0.18;
  } else {
    const o = osc('sawtooth', f), lp = ctx.createBiquadFilter(), g = amp();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 2, t); lp.frequency.linearRampToValueAtTime(f * 6, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.04);
    g.gain.setValueAtTime(0.35, t + 0.3);
    g.gain.linearRampToValueAtTime(0.3, t + INST_HOLD_MAX);
    const lfo = osc('sine', 5.5), depth = ctx.createGain();
    lfo.noBend = true;
    depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.008, t + 0.6);
    lfo.connect(depth); depth.connect(o.frequency);
    o.connect(lp); lp.connect(g); g.connect(opt && opt.mute ? tpWah(ctx, t, out) : out);
    minDur = 0.25; fade = 0.08;
  }
  os.forEach(o => { o.start(t); o.stop(t + INST_HOLD_MAX + 0.5); });
  let done = false;
  const release = () => {
    if (done) return;
    done = true;
    const at = Math.max(ctx.currentTime, t + minDur);
    /* Fade the note's own output: its envelope keeps decaying until then. */
    try { out.gain.setValueAtTime(out.gain.value, at); out.gain.setTargetAtTime(0.0001, at, fade / 3); } catch (e) {}
    os.forEach(o => { try { o.stop(at + fade * 2 + 0.05); } catch (e) {} });
    setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (at - ctx.currentTime + fade * 2 + 0.3) * 1000);
  };
  setTimeout(release, INST_HOLD_MAX * 1000);
  const bend = s => {
    const c = Math.max(-300, Math.min(300, s * 100));
    os.forEach(o => { if (!o.noBend) try { o.detune.setTargetAtTime(c, ctx.currentTime, 0.015); } catch (e) {} });
  };
  return { release, bend };
}

/* ----- Music: the loop, fun sounds and your own sounds (owner, 3 December) -----
   Three tabs on the Music screen: Play (the instruments, as before), Fun (16
   sounds made here from oscillators and noise: nothing copied, so nothing to
   license) and Mine (8 pads for your own sounds: hold Record, or pick a
   file). Above them the loop: ● records 2 or 4 bars of whatever this phone
   plays (notes, fun sounds, pads), 🎤 records them of your voice; up to 4
   layers, and every phone in the call plays it (only the notes travel; a
   voice or a pad's sound is sent once, then played there). The loop is
   shared: anyone can add, remove, pause or change it; the newest change
   wins (a counter `v`, then the phone id `by`). It ends with the call. */
/* `off`: no key in Fun (owner, 28 December: replacements come later). Saved
   tunes and older phones still play them, and `clap` is the held crowd. */
const FUN_SOUNDS = [
  { id: 'horn', face: '📯', name: 'AIRHORN', c: '#ff6b6b' },
  { id: 'rim', face: '🥁', name: 'BA-DUM-TSS', c: '#f2a93b', off: true },
  { id: 'sad', face: '🎺', name: 'SAD TROMBONE', c: '#b68cff' },
  { id: 'crick', face: '🦗', name: 'CRICKETS', c: '#9be15d' },
  { id: 'scratch', face: '💿', name: 'SCRATCH', c: '#6aa8ff', off: true },
  { id: 'clap', face: '👏', name: 'APPLAUSE', c: '#ff8a4c', off: true },
  { id: 'roll', face: '🪘', name: 'DRUMROLL', c: '#f2a93b' },
  { id: 'boing', face: '🌀', name: 'BOING', c: '#3ddcc4' },
  { id: 'dun', face: '😱', name: 'DUN DUN DUN', c: '#ff5fa2', off: true },
  { id: 'tada', face: '🎉', name: 'TA-DA', c: '#ffd166' },
  { id: 'wrong', face: '❌', name: 'WRONG', c: '#ff6b6b' },
  { id: 'ding', face: '🛎️', name: 'CORRECT', c: '#3ddcc4' },
  { id: 'boom', face: '💥', name: 'BOOM', c: '#ff8a4c' },
  { id: 'whoosh', face: '💨', name: 'WHOOSH', c: '#6aa8ff', off: true },
  { id: 'cash', face: '💰', name: 'CHA-CHING', c: '#9be15d', off: true },
  { id: 'zap', face: '⚡', name: 'LASER', c: '#b68cff' },
  { id: 'quack', face: '🪿', name: 'QUACK', c: '#ffd166' }
];
const MUS_PAD_ICONS = ['🎵', '🎤', '🔊', '🎶', '🎧', '📢', '🎙️', '💿'];
const MUS_PAD_COLORS = ['#3ddcc4', '#f2a93b', '#b68cff', '#ff5fa2', '#6aa8ff', '#9be15d', '#ff8a4c', '#ffd166'];
const MUS_INST_COLORS = { piano: '#f2a93b', guitar: '#ff8a4c', marimba: '#9be15d', trumpet: '#ffd166', drums: '#ff6b6b', clap: '#ff5fa2', cowbell: '#6aa8ff' };
const LOOP_MAX = 4, LOOP_EV_MAX = 128, LOOP_ASK_MS = 5 * 60 * 1000, LOOP_SAVED_MAX = 30, MUS_PADS = 8, MUS_RATE = 22050, MUS_MAX_S = 3, MUS_CHUNK = 16000;
const MUS_TYPES = new Set(['fx', 'loop', 'snd', 'sndwant', 'padhit', 'sndkept', 'react', 'reactto', 'padgift', 'padgot']);
const LOOP_MIX_GAP = 4000, LOOP_SND_MAX = 64 * MUS_CHUNK, METRO_ASK_SAVER_MS = 2 * 60 * 1000, METRO_AWAY_MS = 2 * 60 * 1000;
NOTE_COLORS.fx = '#ff8a4c';
NOTE_COLORS.mine = '#3ddcc4';
function loopEvery(from, to, step) { const a = []; for (let b = from; b < to - 1e-9; b += step) a.push(b); return a; }
const LOOP_BEATS = (() => {
  const D = (n, bs) => bs.map(b => ({ b, s: { k: 'i', kind: 'drums', n } }));
  const I = (kind, pairs) => pairs.map(x => ({ b: x[0], s: { k: 'i', kind, n: x[1] } }));
  return [
    { id: 'pop', face: '🥁', name: 'Pop beat', bpm: 96, layers: [
      D(0, [0, 2, 4, 6, 6.5]).concat(D(3, [1, 3, 5, 7])),
      D(5, loopEvery(0, 8, 0.5)),
      I('piano', [[0, 0], [1, 2], [2, 3], [3, 2], [4, 4], [5, 3], [6, 2], [7, 1]])
    ] },
    { id: 'hiphop', face: '🎤', name: 'Hip-hop', bpm: 88, layers: [
      D(0, [0, 0.75, 2.5, 4, 4.75, 6.5]).concat(D(3, [1, 3, 5, 7])),
      D(5, loopEvery(0, 8, 0.5)),
      I('clap', [[1.5, 5], [3.5, 5], [5.5, 5], [7.5, 5]])
    ] },
    { id: 'dembow', face: '💃', name: 'Dembow', bpm: 96, layers: [
      D(0, loopEvery(0, 8, 1)),
      D(3, [0.75, 1.5, 2.75, 3.5, 4.75, 5.5, 6.75, 7.5]),
      I('marimba', [[0, 0], [0.75, 2], [1.5, 3], [2, 2], [4, 4], [4.75, 3], [5.5, 2], [6, 1]])
    ] },
    { id: 'body', face: '🦶', name: 'Body beat', bpm: 84, layers: [
      I('clap', [[0, 0], [0.5, 0], [1, 4], [2, 0], [2.5, 0], [3, 4], [4, 0], [4.5, 0], [5, 4], [6, 0], [6.5, 0], [7, 4]]),
      I('clap', [[1.5, 2], [3.5, 5], [5.5, 2], [7.5, 5]])
    ] },
    { id: 'lull', face: '🌙', name: 'Lullaby', bpm: 72, layers: [
      I('marimba', [[0, 0], [1, 2], [2, 4], [3, 2], [4, 1], [5, 3], [6, 5], [7, 3]]),
      I('piano', [[0, 0], [4, 1]])
    ] },
    { id: 'march', face: '🐮', name: 'Cowbell', bpm: 112, layers: [
      D(0, [0, 2, 4, 6]).concat(D(3, [1, 3, 5, 7])),
      I('cowbell', loopEvery(0, 8, 0.5).map((b, i) => [b, i % 4 === 0 ? 3 : 1]))
    ] }
  ];
})();
var musTab = 'play';
const musMe = Math.random().toString(36).slice(2, 10);
/* The shared loop; `rec` (this phone's take in progress) is never sent. */
var loopS = { v: 0, by: '', bpm: 96, bars: 2, run: false, layers: [] };
var loopT0 = 0, loopSf = 0, loopRec = null, loopClk = null, loopTimer = 0, loopSnap = true, loopSeq = 0, loopBeatsOpen = false, loopSayT = 0, loopSaid = '';
/* loopAt: the last change to the loop (any phone); loopAsk: the "Still
   looping?" card while it is up; loopSaved: the loops kept on this phone. */
var loopAt = 0, loopAsk = null, loopSaved = [], loopDelArm = '', loopSavedV = '';
var loopPick = [], loopMixAt = 0, musKeptSeen = new Set();
var musRates = new Map(), keptLive = new Map(), reactAt = 0;
/* Safeguards for resources: sounds from the others (12 MB at most), saved
   loops (25 MB at most). */
const MUS_THEIRS_MAX = 12 * 1024 * 1024, LOOP_SAVED_BYTES = 25 * 1024 * 1024;
/* What pops on a circle when its person keeps a sound (owner: a heart, a star,
   a clap, raised hands, a thumbs up, each with its own move). */
const KEPT_POPS = [['\u2764\uFE0F', 'beat', '#ff6b9a'], ['\u2B50', 'spin', '#ffd25a'], ['\u{1F44F}', 'clap', '#ffb35a'], ['\u{1F64C}', 'raise', '#ffe07a'], ['\u{1F44D}', 'nod', '#4fd6c0']];
/* All that can be sent to everyone: the five pops (their places in the list
   travel, so they stay first), then the rest. [emoji, move, colour, name] */
const REACTS = KEPT_POPS.map((p, i) => p.concat(['Love', 'Star', 'Clap', 'Cheer', 'Nice'][i])).concat([
  ['\u270B', 'wave', '#ffd25a', 'Hand'], ['\u{1F602}', 'nod', '#ffd25a', 'Haha'], ['\u{1F62E}', 'beat', '#7aa5d8', 'Wow'], ['\u{1F622}', 'nod', '#6aa8ff', 'Sad'],
  ['\u{1F525}', 'beat', '#ff8a4c', 'Fire'], ['\u{1F389}', 'spin', '#b68cff', 'Party'], ['\u{1F64F}', 'nod', '#9be15d', 'Thanks'], ['\u{1F44B}', 'wave', '#4fd6c0', 'Hello'],
  ['\u{1F44E}', 'nod', '#8a97a3', 'No'], ['\u{1F914}', 'nod', '#f2a93b', 'Hmm']]);
const REACT_ORDER = [5, 2, 4, 0, 6, 3, 7, 9, 10, 11, 8, 12, 13, 14, 1];
const LOOP_TOUR_KEY = 'girgir-loop-tour';
/* Sounds by hash: { b64 (8-bit mu-law at r Hz), r, own, buf } */
const musSnd = new Map(), musParts = new Map(), musAsked = new Map(), musSent = new Map();
var musPads = [], musMic = null, musNoiseBuf = null, musDbP = null, mineSlot = -1, mineRec = null, mineTakes = 0;

/* ---------- sound ---------- */
/* Everything musical goes out through one level (musOut), and what the loop
   plays by itself through a second one before it. That is what lets a
   recording be clean (owner, 26 December: "recording loop while other beats
   are running makes weird results"): the phone's own speaker reached its
   microphone, so a sung part came back with the whole beat inside it. While
   the microphone records, the music and the call are silent (musHush); while
   notes record, the loop is only softer. */
var musBuses = null, musQuiet = false, musPhones = false;
function musOut(ctx, fromLoop) {
  if (!musBuses || musBuses.ctx !== ctx) {
    const all = ctx.createGain(), loop = ctx.createGain();
    all.gain.value = musQuiet ? 0 : 1;
    loop.connect(all); all.connect(ctx.destination);
    musBuses = { ctx, all, loop };
  }
  return fromLoop ? musBuses.loop : musBuses.all;
}
function musHush(on) {
  on = !!on;
  if (on === musQuiet) return;
  musQuiet = on;
  if (actx) { musOut(actx); musBuses.all.gain.setTargetAtTime(on ? 0 : 1, actx.currentTime, 0.012); }
  setIncomingMuted(musQuiet || phoneBusy);
  if (!musQuiet && !phoneBusy) syncDuck();
}
function musDuck(on) {
  if (actx) { musOut(actx); musBuses.loop.gain.setTargetAtTime(on ? 0.6 : 1, actx.currentTime, 0.05); }
}
/* How late this phone's sound is heard (Bluetooth: a lot). Someone playing
   along plays to what they hear, so a take is moved back by this much. */
function musLat() { const c = actx; return c ? Math.min(0.5, c.outputLatency || c.baseLatency || 0.02) : 0; }
function musAudio() {
  if (speakerOff || phoneBusy) return null;
  const ctx = audio();
  if (!ctx) return null;
  if (!musNoiseBuf || musNoiseBuf.sampleRate !== ctx.sampleRate) {
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    musNoiseBuf = nb;
  }
  return ctx;
}
function musNoise(ctx, at, dur) { const s = ctx.createBufferSource(); s.buffer = musNoiseBuf; s.loop = true; s.start(at, Math.random() * 1.5); s.stop(at + dur); return s; }
function musShaper(ctx, k) { const ws = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n), d = Math.tanh(k); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = Math.tanh(k * x) / d; } ws.curve = c; return ws; }
function loopClick(t, acc) {
  const ctx = musAudio();
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = acc ? 1900 : 1300;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (acc ? 0.3 : 0.16) * metroGain()), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g); g.connect(musOut(ctx)); o.start(t); o.stop(t + 0.06);
}
/* The fun sounds, made here from oscillators and noise. */
function funPlay(id, at) {
  const ctx = musAudio();
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, at || 0) + 0.004;
  const out = ctx.createGain(); out.gain.value = 0.7; out.connect(musOut(ctx, !!at));
  const osc = (type, f, a, end) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, a); o.start(a); o.stop(end); return o; };
  const gn = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const flt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const env = (g, a, att, pk, hold, rel) => { g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(pk, a + att); g.gain.setValueAtTime(pk, a + att + hold); g.gain.exponentialRampToValueAtTime(0.0001, a + att + hold + rel); };
  const chain = (...ns) => { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; };
  const noise = (a, d) => musNoise(ctx, a, d);
  const kick = (a, pk, f0, f1) => { const o = osc('sine', f0 || 150, a, a + 0.45); o.frequency.exponentialRampToValueAtTime(f1 || 45, a + 0.3); const g = gn(0); env(g, a, 0.003, pk, 0.01, 0.35); chain(o, g, out); };
  const snare = (a, pk) => { const g = gn(0); env(g, a, 0.001, pk, 0.005, 0.15); chain(noise(a, 0.2), flt('highpass', 1400), g, out); const g2 = gn(0); env(g2, a, 0.002, pk * 0.5, 0.005, 0.08); chain(osc('triangle', 190, a, a + 0.12), g2, out); };
  const crash = (a, pk, len) => { const p = flt('peaking', 8000, 0.7); p.gain.value = 6; const g = gn(0); env(g, a, 0.003, pk, 0.02, len); chain(noise(a, len + 0.1), flt('highpass', 4500), p, g, out); };
  const bell = (a, f, pk) => [[1, 1, 1.2], [2.76, 0.4, 0.5], [5.4, 0.2, 0.25]].forEach(x => { const g = gn(0); env(g, a, 0.002, pk * x[1], 0.005, x[2]); chain(osc('sine', f * x[0], a, a + x[2] + 0.06), g, out); });
  if (id === 'quack') {
    /* A buzzing reed through a mouth that opens and shuts: qu-A-ck, three
       times, each a little lower and softer. */
    [[0, 0.2, 1], [0.27, 0.15, 0.8], [0.48, 0.17, 0.62]].forEach(([d, len, pk], i) => {
      const a = t + d, end = a + len, f = 300 - i * 18, o = osc('sawtooth', f * 0.82, a, end + 0.06), sh = musShaper(ctx, 4), g = gn(0), rough = gn(0.35), body = gn(1);
      o.frequency.linearRampToValueAtTime(f * 1.12, a + 0.035); o.frequency.linearRampToValueAtTime(f * 0.78, end);
      osc('square', 74, a, end + 0.06).connect(rough); rough.connect(body.gain);
      chain(o, body, sh);
      [[520, 1250, 760, 5, 1], [1150, 2050, 1500, 6, 0.75], [2700, 3100, 2800, 7, 0.4]].forEach(([f0, f1, f2, q, v]) => {
        const b = flt('bandpass', f0, q);
        b.frequency.setValueAtTime(f0, a); b.frequency.exponentialRampToValueAtTime(f1, a + 0.05); b.frequency.setValueAtTime(f1, a + len * 0.55); b.frequency.exponentialRampToValueAtTime(f2, end);
        chain(sh, b, gn(v), g);
      });
      env(g, a, 0.014, pk * 1.1, Math.max(0.02, len - 0.055), 0.04);
      g.connect(out);
      const k = gn(0); env(k, end - 0.012, 0.002, pk * 0.16, 0.003, 0.022); chain(noise(end - 0.012, 0.04), flt('bandpass', 2300, 1.5), k, out);
    });
  } else if (id === 'horn') {
    [[0, 0.12], [0.17, 0.12], [0.34, 0.62]].forEach(x => {
      const a = t + x[0], len = x[1], sh = musShaper(ctx, 3), bp = flt('peaking', 1400, 1), g = gn(0);
      bp.gain.value = 9;
      [415.3, 523.25, 622.25, 830.6].forEach((f, i) => {
        const o = osc('sawtooth', f * 0.96, a, a + len + 0.15);
        o.detune.value = i % 2 ? 6 : -6;
        o.frequency.linearRampToValueAtTime(f, a + 0.03); o.frequency.setValueAtTime(f, a + len); o.frequency.linearRampToValueAtTime(f * 0.93, a + len + 0.1);
        chain(o, gn(0.22), sh);
      });
      env(g, a, 0.012, 0.32, len, 0.09);
      chain(sh, bp, flt('lowpass', 4000), g, out);
    });
  } else if (id === 'rim') {
    const tom = (a, f0, f1, len) => { const o = osc('sine', f0, a, a + len + 0.05); o.frequency.exponentialRampToValueAtTime(f1, a + len); const g = gn(0); env(g, a, 0.004, 0.9, 0.01, len); chain(o, g, out); const g2 = gn(0); env(g2, a, 0.002, 0.22, 0.004, 0.04); chain(noise(a, 0.06), flt('bandpass', 1800, 1), g2, out); };
    tom(t, 200, 120, 0.2); tom(t + 0.15, 140, 82, 0.26); crash(t + 0.4, 0.5, 1.4); kick(t + 0.4, 0.8);
  } else if (id === 'sad') {
    [[293.66, 0, 0.36], [277.18, 0.42, 0.36], [261.63, 0.84, 0.36], [246.94, 1.26, 1.35]].forEach((x, i) => {
      const f = x[0], a = t + x[1], len = x[2], o = osc('sawtooth', f * 1.03, a, a + len + 0.2), lp = flt('lowpass', 500, 2), g = gn(0);
      o.frequency.exponentialRampToValueAtTime(f, a + 0.08);
      lp.frequency.setValueAtTime(450, a); lp.frequency.linearRampToValueAtTime(1500, a + 0.12); lp.frequency.linearRampToValueAtTime(800, a + len);
      env(g, a, 0.05, 0.32, len - 0.05, 0.12);
      if (i === 3) {
        o.frequency.setValueAtTime(f, a + 0.1); o.frequency.linearRampToValueAtTime(f * 0.94, a + len);
        const dg = gn(0); dg.gain.setValueAtTime(0, a); dg.gain.linearRampToValueAtTime(f * 0.04, a + 0.5);
        chain(osc('sine', 5.5, a, a + len + 0.2), dg); dg.connect(o.frequency);
      }
      chain(o, lp, g, out);
    });
  } else if (id === 'crick') {
    const chirp = (a, f, pk) => { for (let p = 0; p < 3; p++) { const b = a + p * 0.042, g = gn(0); env(g, b, 0.004, pk, 0.012, 0.02); chain(osc('sine', f, b, b + 0.045), g, out); } };
    for (let i = 0; i < 4; i++) chirp(t + i * 0.42, 4300, 0.14);
    for (let i = 0; i < 3; i++) chirp(t + 0.21 + i * 0.47, 4950, 0.07);
  } else if (id === 'scratch') {
    const len = 0.5, bp = flt('bandpass', 800, 3), g = gn(0);
    bp.frequency.setValueAtTime(300, t);
    [[0.1, 2600], [0.22, 500], [0.32, 2200], [0.48, 300]].forEach(x => bp.frequency.exponentialRampToValueAtTime(x[1], t + x[0]));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.02); g.gain.setValueAtTime(0.9, t + 0.2); g.gain.exponentialRampToValueAtTime(0.25, t + 0.24); g.gain.exponentialRampToValueAtTime(0.9, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    chain(noise(t, len + 0.05), bp, g, out);
    const o = osc('sawtooth', 150, t, t + len + 0.05), g2 = gn(0);
    [[0.1, 700], [0.22, 180], [0.32, 600], [0.48, 120]].forEach(x => o.frequency.exponentialRampToValueAtTime(x[1], t + x[0]));
    env(g2, t, 0.02, 0.16, 0.34, 0.12);
    chain(o, flt('lowpass', 1200), g2, out);
  } else if (id === 'clap') {
    const src = ctx.createBufferSource(), g = gn(0.85);
    src.buffer = dspKeep(ctx, 'applause', () => clapCrowd(2.6, 20));
    chain(src, g, out);
    src.start(t);
  } else if (id === 'roll') {
    const len = 1.5;
    for (let x = 0; x < len; x += 0.045) snare(t + x, 0.06 + 0.4 * x / len);
    crash(t + len, 0.5, 1.6); kick(t + len, 0.9);
  } else if (id === 'boing') {
    const o = osc('triangle', 140, t, t + 0.95), dg = gn(0), g = gn(0);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.35); o.frequency.exponentialRampToValueAtTime(380, t + 0.8);
    dg.gain.setValueAtTime(90, t); dg.gain.exponentialRampToValueAtTime(2, t + 0.8);
    chain(osc('sine', 14, t, t + 0.95), dg); dg.connect(o.frequency);
    env(g, t, 0.005, 0.55, 0.05, 0.75); chain(o, g, out);
  } else if (id === 'dun') {
    const stab = (a, len, fs, pk) => {
      const lp = flt('lowpass', 1600, 0.8), g = gn(0);
      lp.frequency.setValueAtTime(1800, a); lp.frequency.exponentialRampToValueAtTime(450, a + len);
      env(g, a, 0.012, pk, len * 0.55, len * 0.45);
      fs.forEach(f => chain(osc('sawtooth', f, a, a + len + 0.1), lp));
      chain(lp, g, out); kick(a, 0.75, 90, 38);
    };
    stab(t, 0.24, [98, 146.83, 196], 0.2); stab(t + 0.32, 0.24, [98, 146.83, 196], 0.2); stab(t + 0.66, 1.8, [77.78, 116.54, 155.56, 185], 0.2);
  } else if (id === 'tada') {
    const brass = (a, len, fs, pk) => fs.forEach(f => { const lp = flt('lowpass', f * 1.5), g = gn(0); lp.frequency.setValueAtTime(f * 1.5, a); lp.frequency.linearRampToValueAtTime(f * 6, a + 0.08); env(g, a, 0.025, pk, Math.max(0.01, len - 0.1), 0.25); chain(osc('sawtooth', f, a, a + len + 0.3), lp, g, out); });
    brass(t, 0.12, [523.25, 659.25], 0.11); brass(t + 0.17, 1.1, [523.25, 659.25, 783.99, 1046.5], 0.09); crash(t + 0.17, 0.22, 1.3);
  } else if (id === 'wrong') {
    [[0, 0.22], [0.28, 0.5]].forEach(x => { const a = t + x[0], len = x[1], lp = flt('lowpass', 1400), g = gn(0); env(g, a, 0.01, 0.22, len - 0.03, 0.04); [146, 151].forEach(f => chain(osc('square', f, a, a + len + 0.06), lp)); chain(lp, g, out); });
  } else if (id === 'ding') {
    bell(t, 1046.5, 0.32); bell(t + 0.13, 1568, 0.32);
  } else if (id === 'boom') {
    const o = osc('sine', 120, t, t + 1.7), g = gn(0), g2 = gn(0);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.0);
    env(g, t, 0.005, 0.95, 0.06, 1.4); chain(o, musShaper(ctx, 5), g, out);
    env(g2, t, 0.002, 0.7, 0.01, 0.22); chain(noise(t, 0.3), flt('lowpass', 320), g2, out);
  } else if (id === 'whoosh') {
    const len = 0.75, bp = flt('bandpass', 250, 1.8), g = gn(0);
    bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.4); bp.frequency.exponentialRampToValueAtTime(900, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.36); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    chain(noise(t, len + 0.05), bp, g, out);
  } else if (id === 'cash') {
    const clank = (a, pk) => [1800, 2650, 3900, 5200].forEach(f => { const g = gn(0); env(g, a, 0.001, pk, 0.002, 0.16); chain(osc('square', f, a, a + 0.22), flt('bandpass', f, 8), g, out); });
    clank(t, 0.3); clank(t + 0.1, 0.34);
    for (let i = 0; i < 9; i++) { const a = t + 0.22 + i * 0.045 + Math.random() * 0.03, g = gn(0); env(g, a, 0.001, 0.07, 0.002, 0.1); chain(osc('sine', 3000 + Math.random() * 3000, a, a + 0.13), g, out); }
    bell(t + 0.22, 2637, 0.22);
  } else if (id === 'zap') {
    [0, 0.16].forEach(d => { const a = t + d, o = osc('square', 1600, a, a + 0.22), g = gn(0); o.frequency.exponentialRampToValueAtTime(180, a + 0.18); env(g, a, 0.002, 0.16, 0.02, 0.15); chain(o, flt('lowpass', 3500), g, out); });
  }
  setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (t - ctx.currentTime) * 1000 + 4500);
}
/* A sound by its hash: decoded into the call's audio the first time. */
const MU_TAB = (() => { const a = new Float32Array(256); for (let u = 0; u < 256; u++) { const v = ~u & 0xff, sign = v & 0x80, ex = (v >> 4) & 7, man = v & 0x0f; const s = (((man << 3) + 132) << ex) - 132; a[u] = (sign ? -s : s) / 32768; } return a; })();
function musMuEnc(x) {
  let s = Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  const sign = s < 0 ? 0x80 : 0;
  if (s < 0) s = -s;
  s = Math.min(32635, s) + 132;
  let ex = 7;
  for (let m = 0x4000; (s & m) === 0 && ex > 0; m >>= 1) ex--;
  return ~(sign | (ex << 4) | ((s >> (ex + 3)) & 0x0f)) & 0xff;
}
function musB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function musHash(u8) {
  let a = 0x811c9dc5, b = 0x01000193 ^ u8.length;
  for (let i = 0; i < u8.length; i++) { a = Math.imul(a ^ u8[i], 16777619); b = Math.imul(b ^ u8[i] ^ (i & 0xff), 2246822519); }
  return ((a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'));
}
/* Mono floats at rate sr -> 8-bit mu-law at MUS_RATE (averaged, so no harsh
   aliasing), as base64, with its hash. */
function musEncode(mono, sr) {
  const ratio = sr / MUS_RATE, n = Math.max(1, Math.floor(mono.length / ratio)), u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), z = Math.max(a + 1, Math.min(mono.length, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = a; j < z; j++) sum += mono[j];
    u8[i] = musMuEnc(sum / (z - a));
  }
  return { b64: musB64(u8), h: musHash(u8), secs: n / MUS_RATE };
}
function musBufOf(h) {
  const e = musSnd.get(h);
  if (!e) return null;
  if (e.buf) return e.buf;
  const ctx = audio();
  if (!ctx) return null;
  try {
    const bin = atob(e.b64), n = bin.length, buf = ctx.createBuffer(1, n, e.r || MUS_RATE), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = MU_TAB[bin.charCodeAt(i)];
    e.buf = buf;
  } catch (err) { return null; }
  return e.buf;
}
function musPlaySnd(h, at) {
  const ctx = musAudio();
  if (!ctx) return;
  const buf = musBufOf(h);
  if (!buf) { musWant(h); return; }
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = 0.9;
  src.connect(g); g.connect(musOut(ctx, !!at));
  src.start(Math.max(ctx.currentTime, at || 0) + 0.004);
  src.onended = () => { try { g.disconnect(); } catch (e) {} };
}
function musSound(s, at, by) {
  if (s.k === 'i') playInstrument(s.kind, s.n, undefined, false, s.s, { at, vel: s.v || 1, mute: !!s.pm, tone: s.g, by });
  else if (s.k === 'f') funPlay(s.id, at);
  else if (s.k === 'm') musPlaySnd(s.h, at);
}
function musCleanSrc(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.k === 'i' && typeof s.kind === 'string' && s.kind !== 'ping' && PING_KINDS.some(k => k.id === s.kind)) {
    const o = { k: 'i', kind: s.kind, n: Math.max(0, Math.min(5, s.n | 0)) };
    if (typeof s.s === 'number' && isFinite(s.s)) o.s = Math.max(-24, Math.min(36, s.s));
    if (typeof s.v === 'number' && isFinite(s.v) && s.v !== 1) o.v = Math.round(Math.max(0.25, Math.min(1.5, s.v)) * 100) / 100;
    if (s.pm) o.pm = 1;
    if (s.kind === 'guitar' && (s.g === 'rock' || s.g === 'uke')) o.g = s.g;
    return o;
  }
  if (s.k === 'f' && FUN_SOUNDS.some(f => f.id === s.id)) return { k: 'f', id: s.id };
  if (s.k === 'm' && /^[0-9a-f]{16}$/.test(String(s.h))) return { k: 'm', h: s.h };
  return null;
}

/* ---------- sending sounds: once a call, on first use or when asked ---------- */
function musWant(h) {
  if (!anyLinkOpen() || musParts.has(h)) return;
  const at = musAsked.get(h) || 0;
  if (Date.now() - at < 15000) return;
  musAsked.set(h, Date.now());
  sendAll({ t: 'sndwant', h });
}
/* To everyone, or to the one person who asked (x). */
async function musPush(h, x) {
  const e = musSnd.get(h);
  if (!e || !e.own || !e.b64 || !anyLinkOpen()) return;
  const sk = x ? h + '|' + x.id : h;
  if (Date.now() - Math.max(musSent.get(sk) || 0, musSent.get(h) || 0) < 10000) return;
  musSent.set(sk, Date.now());
  const n = Math.ceil(e.b64.length / MUS_CHUNK), pad = musPads.find(p => p && p.h === h);
  const links = () => x ? [x.dc].filter(c => c && c.readyState === 'open') : openLinks();
  for (let i = 0; i < n; i++) {
    const o = { t: 'snd', h, r: e.r, n, i, d: e.b64.slice(i * MUS_CHUNK, (i + 1) * MUS_CHUNK) };
    /* A pad's sound carries its name and who made it: a friend can keep it. */
    if (i === 0 && pad) { o.nm = pad.name; o.by = String(myName || '').slice(0, 24); }
    if (x) { if (!sendTo(x, o)) return; } else sendAll(o);
    /* A long sound leaves in steps, so a ping or a word is not stuck behind it. */
    if (i % 8 === 7 && links().some(c => c.bufferedAmount > 512 * 1024)) await drainLinks();
  }
  if (typeof glog === 'function') glog('music', 'sent a sound (' + Math.round(e.b64.length / 1024) + ' KB)');
}
/* The sounds something still needs: a pad, a layer, the take in progress. */
function musUsed() {
  const u = new Set();
  musPads.forEach(p => { if (p) u.add(p.h); });
  padOut.forEach((o, h) => u.add(h));
  loopAll().forEach(l => { if (l.vh) u.add(l.vh); (l.ev || []).forEach(e => { if (e.s && e.s.k === 'm') u.add(e.s.h); }); });
  return u;
}
function musKeep(h, b64, r, own, meta) {
  musSnd.set(h, Object.assign({ b64, r, own: !!own, buf: null }, meta || {}));
  /* Sounds from the others stay for this call only: at most 32 and 12 MB,
     the oldest go first, never one a layer plays. */
  const theirs = [...musSnd.keys()].filter(k => !musSnd.get(k).own);
  let cnt = theirs.length, bytes = theirs.reduce((s, k) => s + (musSnd.get(k).b64 || '').length, 0);
  const used = musUsed();
  for (const k of theirs) {
    if (cnt <= 32 && bytes <= MUS_THEIRS_MAX) break;
    if (k === h || used.has(k)) continue;
    bytes -= (musSnd.get(k).b64 || '').length; cnt--;
    musSnd.delete(k);
  }
}
/* Frees this phone's own sounds (and their decoded buffers) that nothing
   uses any more: an old take, a layer that was removed or mixed. A saved
   loop keeps its own copy, so nothing is lost. */
function musGc() {
  const used = musUsed();
  [...musSnd.keys()].forEach(k => { if (musSnd.get(k).own && !used.has(k)) { musSnd.delete(k); musSent.delete(k); } });
}
/* A busy phone must not be made busier by another: per sender, fun sounds,
   pad hits, kept notes and loop changes are let through at a sensible pace
   (a bucket of 20 refilling 10 a second; loop changes 10 and 5). */
function musRate(cid, kind) {
  const now = Date.now(), key = String(cid || '') + '|' + kind, per = kind === 'loop' ? 5 : 10, cap = kind === 'loop' ? 10 : 20;
  let b = musRates.get(key);
  if (!b) { if (musRates.size > 200) musRates.clear(); b = { n: cap, at: now }; musRates.set(key, b); }
  b.n = Math.min(cap, b.n + (now - b.at) / 1000 * per);
  b.at = now;
  if (b.n < 1) return false;
  b.n -= 1;
  return true;
}
function musMsg(m, cid) {
  if ((m.t === 'fx' || m.t === 'padhit' || m.t === 'sndkept' || m.t === 'loop' || m.t === 'react' || m.t === 'reactto') && !musRate(cid, m.t)) return;
  if (m.t === 'fx') {
    if (!FUN_SOUNDS.some(f => f.id === m.id)) return;
    funPlay(m.id);
    if (cid) { noteGlow(cid, 'fx'); if (!m.q) bandGrow(cid, false, FUN_SOUNDS.find(f => f.id === m.id).face, NOTE_COLORS.fx); eqMark(circleName(cid)); }
  } else if (m.t === 'padhit') {
    const h = String(m.h || '');
    if (!/^[0-9a-f]{16}$/.test(h)) return;
    musPlaySnd(h);
    if (cid) { noteGlow(cid, 'mine'); if (!m.q) bandGrow(cid, false, '\u{1F3B5}', '#b68cff', 'beat', (musSnd.get(h) || {}).nm); eqMark(circleName(cid)); }
  } else if (m.t === 'sndwant') {
    const h = String(m.h || '');
    if (!/^[0-9a-f]{16}$/.test(h)) return;
    const x = gdInGroup() ? extras.find(e => 'x' + e.id === cid) : null;
    padOutSound(h).then(ok => { if (ok) musPush(h, x); });
  } else if (m.t === 'padgift') {
    giftIn(m, cid);
  } else if (m.t === 'padgot') {
    padGot(m, cid);
  } else if (m.t === 'snd') {
    const h = String(m.h || ''), n = m.n | 0, i = m.i | 0, r = m.r | 0;
    if (!/^[0-9a-f]{16}$/.test(h) || musSnd.has(h) || n < 1 || n > 64 || i < 0 || i >= n || r < 8000 || r > 48000 || typeof m.d !== 'string' || m.d.length > MUS_CHUNK) return;
    let p = musParts.get(h);
    if (!p || p.n !== n) { p = { n, got: 0, d: new Array(n) }; musParts.set(h, p); }
    if (i === 0 && typeof m.nm === 'string' && m.nm.trim()) { p.nm = m.nm.trim().slice(0, 14); p.by = String(m.by || '').slice(0, 24); }
    if (p.d[i] === undefined) { p.d[i] = m.d; p.got++; }
    if (p.got === n) { musParts.delete(h); musKeep(h, p.d.join(''), r, false, p.nm ? { nm: p.nm, by: p.by } : null); giftArrived(h, p, r); }
    if (musParts.size > 6) musParts.delete(musParts.keys().next().value);
  } else if (m.t === 'sndkept') {
    const h = String(m.h || '');
    if (!/^[0-9a-f]{16}$/.test(h)) return;
    const fin = circleKept(cid), pop = Math.max(0, Math.min(KEPT_POPS.length - 1, m.r | 0));
    if (fin) setTimeout(() => fin(true, pop), 900);
    const e = musSnd.get(h), pad = musPads.find(p => p && p.h === h), seen = cid + '|' + h;
    if (e && e.own && pad && !musKeptSeen.has(seen)) {
      musKeptSeen.add(seen);
      toast((String(m.by || '').trim().slice(0, 24) || 'A friend') + ' kept your ' + pad.name + ' \u2764\uFE0F');
    }
  } else if (m.t === 'react' || m.t === 'reactto') {
    /* Someone's reaction (owner: global between modes): it pops on THEIR
       circle; one for everyone grows out of it over the band. */
    const r = Math.max(0, Math.min(REACTS.length - 1, m.r | 0));
    if (m.t === 'react') { bandGrow(cid, false, REACTS[r][0], REACTS[r][2], REACTS[r][1]); eqMark(circleName(cid)); }
    else { reactShow(cid, false, r); buzz(10); }
  } else if (m.t === 'loop') loopIn(m);
}
function musCallEnd() {
  musPhones = false;
  loopStop(true);
  loopS = { v: 0, by: '', bpm: loopS.bpm, bars: loopS.bars, run: false, layers: [] };
  loopAt = 0;
  musParts.clear(); musAsked.clear(); musSent.clear(); musRates.clear(); giftWait.clear(); padSaid.clear(); padCallEnd();
  [...musSnd.keys()].forEach(k => { if (!musSnd.get(k).own) musSnd.delete(k); });
  musGc();
  loopPaint();
}

/* ---------- the loop ---------- */
function loopB() { return 60 / loopS.bpm; }
/* The loop is 2 or 4 bars (owner: 4; longer ones later, in a paid pro
   mode). A layer keeps its own length (`n` beats): a 2-bar layer plays
   twice in a 4-bar loop. */
function loopBeats() { return loopS.bars === 4 ? 16 : 8; }
function loopLn(l) { return l && l.n === 16 ? 16 : 8; }
function loopLook(l) {
  if (l.vh) return { icon: '🎤', c: '#3ddcc4' };
  const s = l.ev && l.ev.length ? l.ev[0].s : null;
  if (!s) return { icon: '●', c: '#ff5f7a' };
  return loopSrcLook(s);
}
function loopSrcLook(s) {
  if (s.k === 'i') { const k = PING_KINDS.find(x => x.id === s.kind); return { icon: k ? k.face : '🎵', c: MUS_INST_COLORS[s.kind] || '#b68cff' }; }
  if (s.k === 'f') { const f = FUN_SOUNDS.find(x => x.id === s.id) || FUN_SOUNDS[0]; return { icon: f.face, c: f.c }; }
  const i = musPads.findIndex(p => p && p.h === s.h);
  return { icon: i >= 0 ? MUS_PAD_ICONS[i] : '🎛️', c: i >= 0 ? MUS_PAD_COLORS[i] : '#3ddcc4' };
}
function loopAll() { return loopRec ? loopS.layers.concat([loopRec.layer]) : loopS.layers; }
function loopMode() {
  if (loopRec) { const ctx = audio(); const now = ctx ? ctx.currentTime : 0; return now >= loopRec.start ? 'rec' : loopRec.fresh ? 'count' : 'armed'; }
  if (loopS.run) return 'play';
  return loopS.layers.length ? 'paused' : 'empty';
}
/* Plays what falls in the next moment (a lookahead scheduler: 40 ms ticks,
   0.16 s ahead; longer while GirGir is off screen, where timers are slow). */
function loopTick() {
  const ctx = audio();
  if (!ctx) return;
  const playing = loopS.run || loopRec || metroOn;
  if (playing) {
    const now = ctx.currentTime, until = now + (document.hidden ? 1.5 : 0.16), B = loopB(), L = loopBeats() * B;
    const from = Math.max(loopSf || 0, now);
    if (until > from) {
      const k0 = Math.max(0, Math.floor((from - loopT0) / L)), k1 = Math.floor((until - loopT0) / L);
      for (let k = k0; k <= k1; k++) {
        const base = loopT0 + k * L;
        const play = l => {
          if (l.z) return;
          if (l.vh) { if (base >= from && base < until) { musPlaySnd(l.vh, base); loopBop(l.id, base); } return; }
          for (const e of l.ev) { const tt = base + e.b * B; if (tt >= from && tt < until) { musSound(e.s, tt, l.id); loopBop(l.id, tt); } }
        };
        if (loopS.run) loopS.layers.forEach(play);
        /* The take's own next round starts before it is filed (it is kept
           open for the phone's delay): its first notes were lost once. */
        if (loopRec && !loopRec.voice && base >= loopRec.end - 1e-6) play(loopRec.layer);
      }
      if (loopClk || metroOn) {
        const j0 = Math.ceil((from - loopT0) / B - 1e-6), j1 = Math.floor((until - loopT0) / B - 1e-6);
        for (let j = j0; j <= j1; j++) {
          const tt = loopT0 + j * B;
          if (tt < from || tt >= until) continue;
          const acc = metroClickAt(tt, j);
          if (acc !== null) loopClick(tt, acc);
        }
      }
      loopSf = until;
    }
    if (loopRec && loopRec.quiet) musHush(now >= loopRec.start - 0.1 && now < loopRec.end - 0.005);
    if (loopRec && now >= loopRec.end + loopRec.lat + (loopRec.voice ? 0.06 : 0)) { loopFinishRec(); return; }
  }
  loopAskCheck();
  metroAskCheck();
  loopFrame();
}
/* A loop left running (owner): after 5 minutes with no change, the phone
   that changed it last asks "Still looping?" (the others only if it has
   said nothing 90 s later, as it may have left). No answer stops it. */
function loopAskCheck() {
  if (!loopS.run || loopRec || loopAsk || !loopAt) return;
  const idle = Date.now() - loopAt;
  if (idle < LOOP_ASK_MS || (loopS.by !== musMe && idle < LOOP_ASK_MS + 90000)) return;
  const p = timedCard('Still playing?', 'The tune has played ' + Math.round(idle / 60000) + ' minutes. It stops unless you keep it.',
    [{ label: '🔁 Keep going', value: 'keep', primary: true }, { label: '⏹ Stop', value: 'stop' }], 12000, 'stop', true);
  loopAsk = timedNow;
  p.then(v => {
    loopAsk = null;
    if (v === 'later' || !loopS.run) return;
    if (v === 'keep') { loopSend(); loopSay('🔁 On we go!'); return; }
    loopS.run = false;
    loopSend();
    const bell = metroOn;
    if (bell) metroStop();
    loopTimerSet();
    loopSay('Paused. ▶ brings it back');
  });
}
/* Someone changed the loop, or it ended: the question is moot. */
function loopAskClose() { const a = loopAsk; loopAsk = null; if (a && timedNow === a) a.done('later'); }
function loopTimerSet() {
  const want = !!(loopS.run || loopRec || metroOn);
  if (want && !loopTimer) loopTimer = setInterval(loopTick, 40);
  else if (!want && loopTimer) { clearInterval(loopTimer); loopTimer = 0; }
}
/* The moving parts of the card, only while it is on screen. */
function loopFrame() {
  const box = $('loopCard');
  if (!box || !box.offsetParent) return;
  const ctx = audio();
  const m = loopMode();
  if (box.dataset.mode !== m) loopPaint();
  const cnt = $('loopCount'), beads = box.querySelector('.lp-beads'), on = !!(ctx && (loopS.run || loopRec || metroOn));
  /* What is heard now, not what the phone has already sent out. */
  const now = ctx ? ctx.currentTime - musLat() : 0, B = loopB(), beat = on ? Math.floor((now - loopT0) / B + 1e-6) : -1;
  const at = beat < 0 ? -1 : beat % loopBeats();
  if (beads.dataset.at !== String(at)) {
    beads.dataset.at = String(at);
    [...beads.children].forEach((b, i) => { b.classList.toggle('now', i === at); b.classList.toggle('past', m === 'rec' && i <= at); });
  }
  if (loopRec) box.style.setProperty('--rec', (Math.max(0, Math.min(1, (now - loopRec.start) / (loopRec.end - loopRec.start))) * 100).toFixed(1) + '%');
  if (cnt) {
    /* 4 3 2 1; then, while the music is quiet for a singer, the beat itself. */
    const left = loopRec ? Math.ceil((loopRec.start - now) / B - 1e-6) : 0, soft = !!(loopRec && loopRec.quiet && left <= 0);
    const c = loopRec && left > 0 && left <= 4 ? String(left) : soft ? String(((beat % 4) + 4) % 4 + 1) : '';
    cnt.hidden = !c;
    cnt.classList.toggle('soft', soft);
    if (c && cnt.textContent !== c) {
      cnt.textContent = c;
      if (!musCalm() && cnt.animate) cnt.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
    }
  }
}
function musCalm() { return saverOn || matchMedia('(prefers-reduced-motion: reduce)').matches; }
function loopBud(id) { return [...document.querySelectorAll('#loopCard .lp-bud')].find(e => e.dataset.id === id); }
/* Each of the band hops when its own sound plays. */
const loopBopAt = new Map();
function loopBop(id, tt) {
  const box = $('loopCard');
  if (!actx || document.hidden || !box || !box.offsetParent || musCalm()) return;
  if (Math.abs(tt - (loopBopAt.get(id) || -9)) < 0.11) return;
  if (loopBopAt.size > 40) loopBopAt.clear();
  loopBopAt.set(id, tt);
  setTimeout(() => {
    const e = loopBud(id), f = e && e.firstChild;
    if (f && f.animate) f.animate([{ transform: 'none' }, { transform: 'translateY(-5px) scale(1.1, 1.06)', offset: 0.35 }, { transform: 'scale(1.05, .94)', offset: 0.75 }, { transform: 'none' }], { duration: 210, easing: 'ease-out' });
  }, Math.max(0, (tt - actx.currentTime + musLat()) * 1000));
}
/* A new one drops in. */
function loopJoin(id, wait) {
  const e = loopBud(id);
  if (e && e.animate && !musCalm()) e.animate([{ transform: 'translateY(-26px) scale(.5)', opacity: 0 }, { transform: 'translateY(0) scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: wait || 0, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'backwards' });
}
function loopSay(t) {
  loopSaid = t;
  clearTimeout(loopSayT);
  loopSayT = setTimeout(() => { loopSaid = ''; loopPaint(); }, 3600);
  loopPaint();
}
function loopStartRec(voice) {
  const ctx = audio();
  if (!ctx) return false;
  if (loopS.layers.length >= LOOP_MAX) { loopSay('The band is full: hold one to take it off'); return false; }
  const B = loopB(), L = loopBeats() * B, now = ctx.currentTime;
  let start, fresh = false;
  loopAt = Date.now();
  if (!loopS.run) {
    /* A count of four, then the take; an existing loop starts with it. */
    loopT0 = now + 0.15 + 4 * B; loopSf = now; start = loopT0; fresh = true;
    if (loopS.layers.length) { loopS.run = true; loopSend(); }
  } else { const k = Math.floor((now - loopT0) / L) + 1; start = loopT0 + k * L; }
  loopRec = { layer: { id: musMe + (++loopSeq), n: loopBeats(), ev: [] }, start, end: start + L, voice, fresh, quiet: voice && !musPhones, lat: musLat() };
  if (!voice) musDuck(true);
  loopClk = { from: start - 4 * B, to: start + L };
  loopBeatsOpen = false;
  loopTimerSet();
  loopPaint();
  return true;
}
function loopCancelRec(why) {
  if (!loopRec) return;
  if (loopRec.voice) musCapStop();
  loopRec = null; loopClk = null;
  musHush(false); musDuck(false);
  loopTimerSet();
  if (why) loopSay(why); else loopPaint();
}
function loopFinishRec() {
  const r = loopRec;
  if (!r) return;
  loopRec = null; loopClk = null;
  musHush(false); musDuck(false);
  const ctx = audio();
  if (r.voice) {
    musCapStop();
    const d = r.data;
    let pk = 0;
    if (d) for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
    if (!d || pk < 0.01) { loopTimerSet(); loopSay('🎤 I heard nothing. Try once more?'); return; }
    const g = Math.min(4, 0.7 / pk), fd = Math.round(0.006 * r.sr);
    for (let i = 0; i < d.length; i++) { let v = d[i] * g; if (i < fd) v *= i / fd; if (i > d.length - fd) v *= (d.length - i) / fd; d[i] = v; }
    const enc = musEncode(d, r.sr);
    musKeep(enc.h, enc.b64, MUS_RATE, true);
    r.layer.vh = enc.h;
    musPush(enc.h);
    /* Heard at once from where the loop is now, then each round. */
    const L = loopBeats() * loopB(), now = ctx.currentTime;
    const buf = musBufOf(enc.h);
    if (buf && now < r.end + L - 0.05) {
      const src = ctx.createBufferSource(), gg = ctx.createGain();
      src.buffer = buf; gg.gain.value = 0.9; src.connect(gg); gg.connect(musOut(ctx, true));
      src.start(Math.max(now, r.end) + 0.005, Math.max(0, now - r.end));
    }
  } else if (!r.layer.ev.length) { loopTimerSet(); loopSay('Nothing played yet. Try once more?'); return; }
  loopS.layers = loopS.layers.concat([r.layer]).slice(-LOOP_MAX);
  if (!loopS.run) {
    /* The first take: the loop runs from its start. */
    loopS.run = true;
  }
  loopSend();
  loopTimerSet();
  loopSay(r.voice ? '🎤 Your voice joined the band!' : loopLook(r.layer).icon + ' joined the band!');
  loopJoin(r.layer.id);
}
/* Something played on this phone while a take records (notes, fun sounds,
   pads): it lands on the beat (snapped to a quarter beat). */
function loopRecEv(s) {
  const r = loopRec, ctx = actx;
  if (!r || r.voice || !ctx) return;
  const src = musCleanSrc(s);
  if (!src) return;
  const B = loopB(), n = loopLn(r.layer), now = ctx.currentTime, last = r.strum;
  let b = (now - r.lat - r.start) / B;
  if (b < -0.35 || b >= n) return;
  if (b < 0) b = 0;
  /* The strings of one strum keep their little gaps: tidied one by one they
     all landed together, and a strum became a block. */
  if (src.kind === 'guitar' && last && now - last.at < 0.14 && !last.n.has(src.n)) { b = last.b + (now - last.at) / B; last.n.add(src.n); }
  else {
    if (loopSnap) b = Math.round(b * 4) / 4;
    r.strum = src.kind === 'guitar' ? { at: now, b, n: new Set([src.n]) } : null;
  }
  if (b >= n) b -= n;
  if (r.layer.ev.length >= LOOP_EV_MAX) return;
  r.layer.ev.push({ b: Math.round(b * 1000) / 1000, s: src });
  loopPaint();
}
function loopRecTap() {
  buzz(8);
  if (loopRec) {
    if (loopMode() === 'rec' && !loopRec.voice) loopFinishRec(); else loopCancelRec('Never mind!');
    return;
  }
  loopStartRec(false);
}
async function loopMicTap() {
  buzz(8);
  if (loopRec) { loopCancelRec('Never mind!'); return; }
  if (loopS.layers.length >= LOOP_MAX) { loopSay('The band is full: hold one to take it off'); return; }
  const ok = await musCapStart();
  if (!ok) { loopSay('🎤 The microphone would not open.'); return; }
  if (!loopStartRec(true)) { musCapStop(); return; }
  const r = loopRec, ctx = audio(), sr = ctx.sampleRate, n = Math.round((r.end - r.start) * sr);
  r.sr = sr;
  r.data = new Float32Array(n);
  /* Where a sample sits in the loop: when it was heard, less the phone's
     own delay (the singer hears the loop late, and the microphone is late). */
  const lat = r.lat + 0.02;
  musMic.fn = (d, pt) => {
    if (loopRec !== r) return;
    const off = Math.round((pt - d.length / sr - lat - r.start) * sr);
    for (let i = 0; i < d.length; i++) { const j = off + i; if (j >= 0 && j < n) r.data[j] = d[i]; }
  };
  loopPaint();
}
function loopPlayTap() {
  buzz(8);
  if (!loopS.layers.length) return;
  const ctx = audio();
  if (!ctx) return;
  if (loopRec) loopCancelRec();
  if (loopS.run) loopS.run = false;
  else { loopT0 = ctx.currentTime + 0.08; loopSf = ctx.currentTime; loopS.run = true; }
  loopSend();
  loopTimerSet();
  loopPaint();
}
/* Short or long: 2 or 4 bars. Short sounds stay in the first half of a long
   tune; back to short only when nothing in it is long. */
function loopBarsSet(n) {
  if (n === loopS.bars) return;
  if (loopRec) { loopSay('Finish recording first'); return; }
  if (n === 2 && loopS.layers.some(l => loopLn(l) === 16)) { loopSay('One of them is long: take it off first'); return; }
  loopS.bars = n;
  loopSend();
  loopPaint();
}
/* One of the band rests, or plays again (owner, 26 December: playful, less
   technical). Shared, like every change; older phones keep playing it. */
function loopNap(id) {
  const l = loopS.layers.find(x => x.id === id);
  if (!l) return;
  buzz(8);
  if (l.z) delete l.z; else l.z = 1;
  loopSend();
  loopSay(loopLook(l).icon + (l.z ? ' is having a rest' : ' is back!'));
}
function loopPreset(id) {
  const P = LOOP_BEATS.find(x => x.id === id), ctx = audio();
  if (!P || !ctx) return;
  buzz(8);
  if (loopRec) loopCancelRec();
  loopS.layers = P.layers.map(ev => ({ id: musMe + (++loopSeq), ev: ev.map(e => ({ b: e.b, s: Object.assign({}, e.s) })) }));
  loopS.bpm = P.bpm;
  loopT0 = ctx.currentTime + 0.1; loopSf = ctx.currentTime; loopS.run = true;
  loopBeatsOpen = false;
  loopSend();
  loopTimerSet();
  loopSay(P.face + ' ' + P.name + '! Now add your own');
  loopS.layers.forEach((l, i) => loopJoin(l.id, i * 90));
}
function loopRemove(id) {
  buzz(8);
  if (loopRec && loopRec.layer.id === id) { loopCancelRec('Never mind!'); return; }
  loopS.layers = loopS.layers.filter(l => l.id !== id);
  if (!loopS.layers.length) loopS.run = false;
  loopSend();
  loopTimerSet();
  loopPaint();
}
function loopStop(silent) {
  loopAskClose();
  if (loopRec) loopCancelRec();
  loopS.run = false;
  loopTimerSet();
  if (!silent) loopPaint();
}
/* ---------- the loop on every phone ---------- */
function loopMsg() {
  const ctx = actx;
  const o = { t: 'loop', v: loopS.v, by: loopS.by, bpm: loopS.bpm, bars: loopS.bars, bar: metroBar(), run: !!loopS.run, L: loopS.layers.map(l => Object.assign(l.vh ? { id: l.id, vh: l.vh } : { id: l.id, ev: l.ev }, l.n === 16 ? { n: 16 } : {}, l.z ? { z: 1 } : {})) };
  if (loopS.run && ctx) o.ph = Math.round((ctx.currentTime - loopT0) / loopB() * 1000) / 1000;
  return o;
}
function loopSend() {
  loopS.v++;
  loopS.by = musMe;
  loopAt = Date.now();
  if (anyLinkOpen()) sendAll(loopMsg());
  musGc();
}
/* A new link: it hears the loop as it is now. */
function loopShare(send) {
  if (!loopS.v) return;
  try { send(loopMsg()); } catch (e) {}
  musPads.forEach(p => { if (p) musSent.delete(p.h); });
}
/* Layers from another phone or a saved loop, checked. */
function loopClean(L) {
  const layers = [];
  (Array.isArray(L) ? L.slice(0, LOOP_MAX) : []).forEach(l => {
    if (!l || typeof l !== 'object') return;
    const id = String(l.id || '').slice(0, 24) || 'r' + (++loopSeq), n = l.n === 16 ? 16 : 8;
    if (/^[0-9a-f]{16}$/.test(String(l.vh))) { layers.push(Object.assign({ id, n, vh: l.vh, ev: [] }, l.z ? { z: 1 } : {})); return; }
    const ev = [];
    (Array.isArray(l.ev) ? l.ev.slice(0, LOOP_EV_MAX) : []).forEach(e => {
      const b = Number(e && e.b), s = musCleanSrc(e && e.s);
      if (s && isFinite(b) && b >= 0 && b < n) ev.push({ b, s });
    });
    if (ev.length) layers.push(Object.assign({ id, n, ev }, l.z ? { z: 1 } : {}));
  });
  return layers;
}
function loopIn(m) {
  const v = m.v | 0, by = String(m.by || '').slice(0, 24);
  if (v < loopS.v || (v === loopS.v && by <= loopS.by)) return;
  const layers = loopClean(m.L);
  const bpm = Math.max(40, Math.min(200, m.bpm | 0 || 96));
  const bars = m.bars === 4 || layers.some(l => l.n === 16) ? 4 : 2;
  const ctx = audio();
  if (loopRec && (bpm !== loopS.bpm || bars !== loopS.bars || !m.run || layers.length >= LOOP_MAX)) loopCancelRec('Someone changed the tune. Try again!');
  loopAskClose();
  loopAt = Date.now();
  const wasRun = loopS.run, wasBpm = loopS.bpm;
  loopS = { v, by, bpm, bars, bar: [2, 3, 4, 6].includes(m.bar) ? m.bar : loopS.bar, run: !!m.run && layers.length > 0, layers };
  if (loopS.run && ctx) {
    const B = 60 / bpm, ph = Number(m.ph), LB = bars * 4;
    const want = ctx.currentTime - (isFinite(ph) ? ph : 0) * B;
    /* Line up with the phone that sent it, unless already close. */
    let off = (loopT0 - want) / B;
    off = ((off % LB) + LB * 1.5) % LB - LB / 2;
    if (!wasRun || wasBpm !== bpm || Math.abs(off) > 0.3) {
      if (loopRec) loopCancelRec();
      loopT0 = want; loopSf = ctx.currentTime;
    }
  }
  layers.forEach(l => { if (l.vh && !musSnd.has(l.vh)) musWant(l.vh); l.ev && l.ev.forEach(e => { if (e.s.k === 'm' && !musSnd.has(e.s.h)) musWant(e.s.h); }); });
  musGc();
  loopTimerSet();
  loopPaint();
  metroPaint();
}

/* ---------- saved loops (owner: keep a loop you like, bring it back) ----------
   Kept on this phone in IndexedDB (girgir-sounds, store `loops`), with the
   sounds a voice layer or a pad needs, so a loop comes back whole in any
   call. Loading one plays it for everyone, as a change of the loop. */
function loopSavedLoad() {
  musDb().then(db => {
    const q = db.transaction('loops').objectStore('loops').getAll();
    q.onsuccess = () => {
      loopSaved = (q.result || []).filter(x => x && typeof x.id === 'string' && Array.isArray(x.layers)).sort((a, b) => (b.at || 0) - (a.at || 0));
      loopPaint();
    };
  }).catch(() => {});
}
function loopSaveTap() {
  buzz(8);
  if (!loopS.layers.length) return;
  const sig = loopS.v + '|' + loopS.by;
  const was = loopSavedV.split('#');
  if (was[0] === sig && loopSaved.some(x => x.id === was[1])) { loopSay('💾 Already saved as ' + loopSaved.find(x => x.id === was[1]).name); return; }
  if (loopSaved.length >= LOOP_SAVED_MAX) { loopSay('Your shelf is full: ✕ an old one'); return; }
  const snd = {};
  const keep = h => { const e = musSnd.get(h); if (e && e.b64 && !snd[h]) snd[h] = { b64: e.b64, r: e.r || MUS_RATE }; };
  loopS.layers.forEach(l => { if (l.vh) keep(l.vh); (l.ev || []).forEach(e => { if (e.s.k === 'm') keep(e.s.h); }); });
  const bytesOf = x => Object.keys(x.snd || {}).reduce((s, k) => s + (x.snd[k] && x.snd[k].b64 ? x.snd[k].b64.length : 0), 0);
  if (loopSaved.reduce((s, x) => s + bytesOf(x), 0) + bytesOf({ snd }) > LOOP_SAVED_BYTES) { loopSay('Your shelf is full: ✕ an old one'); return; }
  let num = 1;
  loopSaved.forEach(x => { const k = /^(?:Loop|Tune) (\d+)$/.exec(x.name || ''); if (k) num = Math.max(num, Number(k[1]) + 1); });
  const rec = {
    id: 'l' + Date.now().toString(36), name: 'Tune ' + num, at: Date.now(), bpm: loopS.bpm, bars: loopS.bars,
    layers: loopS.layers.map(l => Object.assign(l.vh ? { n: loopLn(l), vh: l.vh } : { n: loopLn(l), ev: l.ev.map(e => ({ b: e.b, s: Object.assign({}, e.s) })) }, l.z ? { z: 1 } : {})),
    snd
  };
  loopSaved.unshift(rec);
  loopSavedV = sig + '#' + rec.id;
  musDb().then(db => { db.transaction('loops', 'readwrite').objectStore('loops').put(rec, rec.id); }).catch(() => {});
  loopSay('💾 Saved as ' + rec.name);
}
function loopLoad(id) {
  const x = loopSaved.find(s => s.id === id), ctx = audio();
  if (!x || !ctx) return;
  buzz(8);
  const layers = loopClean(x.layers);
  if (!layers.length) { loopSay('That one is empty'); return; }
  if (loopRec) loopCancelRec();
  Object.keys(x.snd || {}).forEach(h => {
    const s = x.snd[h];
    if (!/^[0-9a-f]{16}$/.test(h) || !s || typeof s.b64 !== 'string') return;
    const e = musSnd.get(h);
    if (!e) musKeep(h, s.b64, s.r || MUS_RATE, true); else e.own = true;
  });
  loopS.layers = layers.map(l => Object.assign(l, { id: musMe + (++loopSeq) }));
  loopS.bpm = Math.max(40, Math.min(200, x.bpm | 0 || 96));
  loopS.bars = x.bars === 4 || layers.some(l => l.n === 16) ? 4 : 2;
  loopT0 = ctx.currentTime + 0.1; loopSf = ctx.currentTime; loopS.run = true;
  loopBeatsOpen = false;
  loopSend();
  loopSavedV = loopS.v + '|' + loopS.by + '#' + x.id;
  Object.keys(x.snd || {}).forEach(musPush);
  loopTimerSet();
  loopSay('💾 ' + x.name + ' is back!');
  loopS.layers.forEach((l, i) => loopJoin(l.id, i * 90));
}
/* Two taps: the first asks, the second deletes. */
function loopDelTap(id) {
  buzz(8);
  if (loopDelArm !== id) {
    loopDelArm = id;
    setTimeout(() => { if (loopDelArm === id) { loopDelArm = ''; loopPaint(); } }, 3000);
    loopPaint();
    return;
  }
  loopDelArm = '';
  loopSaved = loopSaved.filter(x => x.id !== id);
  musDb().then(db => { db.transaction('loops', 'readwrite').objectStore('loops').delete(id); }).catch(() => {});
  loopPaint();
}
/* The Beats list: Songs and Save on top, your loops, then the ready
   beats. Redrawn only when it changes, so a tap is never lost to a redraw. */
function loopListPaint(bl) {
  const saved = loopSaved.map(x => x.id + ':' + (loopDelArm === x.id ? 1 : 0)).join(',');
  const sig = saved + '|' + (loopS.layers.length ? 1 : 0);
  if (bl.dataset.sig === sig) return;
  bl.dataset.sig = sig;
  bl.textContent = '';
  const sg = musEl('button', 'lp-bt lp-songs' + (loopS.layers.length ? '' : ' lp-wide'));
  sg.type = 'button';
  const si = musEl('i', '', '📖'); si.setAttribute('aria-hidden', 'true');
  sg.append(si, musEl('b', '', loopS.layers.length ? 'Songs' : 'Songs to play together'));
  sg.onclick = () => { loopBeatsOpen = false; loopPaint(); const b = $('btnSongs'); if (b) b.click(); };
  bl.append(sg);
  if (loopS.layers.length) {
    const sv = musEl('button', 'lp-bt lp-save');
    sv.type = 'button';
    const i = musEl('i', '', '💾'); i.setAttribute('aria-hidden', 'true');
    sv.append(i, musEl('b', '', 'Keep this tune'));
    sv.setAttribute('aria-label', 'Save this loop on this phone');
    sv.onclick = loopSaveTap;
    bl.append(sv);
  }
  if (loopSaved.length) bl.append(musEl('div', 'lp-bl-h', 'YOUR TUNES'));
  loopSaved.forEach(x => {
    const row = musEl('div', 'lp-sv');
    const b = musEl('button', 'lp-bt');
    b.type = 'button';
    const ics = (x.layers || []).slice(0, 4).map(l => l.vh ? '🎤' : loopLook({ ev: (l.ev || []).filter(e => musCleanSrc(e.s)) }).icon).join('');
    const i = musEl('i', '', ics || '🔁'); i.setAttribute('aria-hidden', 'true');
    b.append(i, musEl('b', '', x.name || 'Loop'), musEl('small', '', loopSpeedWord(x.bpm | 0)));
    b.setAttribute('aria-label', 'Play ' + (x.name || 'Loop') + ' for everyone');
    b.onclick = () => loopLoad(x.id);
    const del = musEl('button', 'lp-svx' + (loopDelArm === x.id ? ' arm' : ''), loopDelArm === x.id ? 'Delete?' : '✕');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete ' + (x.name || 'Loop'));
    del.onclick = () => loopDelTap(x.id);
    row.append(b, del);
    bl.append(row);
  });
  bl.append(musEl('div', 'lp-bl-h', 'READY BEATS'));
  LOOP_BEATS.forEach(P => {
    const b = musEl('button', 'lp-bt lp-pre');
    b.type = 'button';
    const i = musEl('i', '', P.face); i.setAttribute('aria-hidden', 'true');
    b.append(i, musEl('b', '', P.name), musEl('small', '', loopSpeedWord(P.bpm)));
    b.onclick = () => loopPreset(P.id);
    bl.append(b);
  });
}

/* ---------- the microphone, borrowed for a take (never a second one) ---------- */
async function musCapStart() {
  if (musMic) return true;
  /* With the new voice engine the page's microphone is silent: record
     from a real one of our own (stopped again in musCapStop). */
  let real = null;
  if (window.girgirRealMic) { try { real = await window.girgirRealMic(); } catch (e) { return false; } }
  else { try { await acquireMic(); } catch (e) { return false; } }
  const ctx = audio();
  if (!ctx || (!real && !micRaw)) { if (real) real.getTracks().forEach(t => t.stop()); return false; }
  try {
    const src = ctx.createMediaStreamSource(real || micRaw), sp = ctx.createScriptProcessor(2048, 1, 1), z = ctx.createGain();
    z.gain.value = 0;
    src.connect(sp); sp.connect(z); z.connect(ctx.destination);
    musMic = { src, sp, z, fn: null, lvl: 0, real };
    sp.onaudioprocess = e => {
      const mm = musMic;
      if (!mm) return;
      const d = e.inputBuffer.getChannelData(0);
      let pk = 0;
      for (let i = 0; i < d.length; i += 4) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
      mm.lvl = pk;
      if (mm.fn) mm.fn(d, e.playbackTime);
    };
    return true;
  } catch (e) { musMic = null; if (real) real.getTracks().forEach(t => t.stop()); return false; }
}
function musCapStop() {
  const mm = musMic;
  if (!mm) return;
  musMic = null;
  try { mm.sp.onaudioprocess = null; mm.src.disconnect(); mm.sp.disconnect(); mm.z.disconnect(); } catch (e) {}
  if (mm.real) mm.real.getTracks().forEach(t => t.stop());
  micPolicy();
}

/* ---------- your own sounds: 8 pads, kept on this phone ---------- */
function musDb() {
  if (!musDbP) musDbP = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('no storage')); return; }
    const q = indexedDB.open('girgir-sounds', 3);
    q.onupgradeneeded = () => {
      const db = q.result;
      if (!db.objectStoreNames.contains('pads')) db.createObjectStore('pads');
      if (!db.objectStoreNames.contains('loops')) db.createObjectStore('loops');
      if (!db.objectStoreNames.contains('gifts')) db.createObjectStore('gifts');
    };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
  return musDbP;
}
function musDbPut(slot, val) {
  return musDb().then(db => new Promise(res => {
    const tx = db.transaction('pads', 'readwrite'), st = tx.objectStore('pads');
    if (val) st.put(val, slot); else st.delete(slot);
    tx.oncomplete = () => res(true);
    tx.onerror = tx.onabort = () => res(false);
  })).catch(() => false);
}
function musDbLoad() {
  musDb().then(db => {
    const q = db.transaction('pads').objectStore('pads').openCursor();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) { minePaint(); return; }
      const v = c.value, i = Number(c.key);
      if (v && i >= 0 && i < MUS_PADS && typeof v.b64 === 'string' && /^[0-9a-f]{16}$/.test(v.h)) {
        musPads[i] = { h: v.h, name: String(v.name || 'Sound').slice(0, 14), secs: Number(v.secs) || 0 };
        musKeep(v.h, v.b64, v.r || MUS_RATE, true);
        const tk = /^Take (\d+)$/.exec(musPads[i].name);
        if (tk) mineTakes = Math.max(mineTakes, Number(tk[1]));
      }
      c.continue();
    };
  }).catch(() => {});
}
/* Silence cut from both ends, at most MUS_MAX_S (owner, 28 December: "short, like 3 seconds
   max"; pads made before keep their length), brought to a good level. */
function mineTrim(buf) {
  const sr = buf.sampleRate, chs = buf.numberOfChannels, n = buf.length, mono = new Float32Array(n);
  for (let c = 0; c < chs; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / chs; }
  let pk = 0;
  for (let i = 0; i < n; i++) { const a = Math.abs(mono[i]); if (a > pk) pk = a; }
  if (pk < 0.004) return null;
  const th = Math.max(0.008, pk * 0.06);
  let a = 0, z = n - 1;
  while (a < n && Math.abs(mono[a]) < th) a++;
  while (z > a && Math.abs(mono[z]) < th) z--;
  a = Math.max(0, a - Math.round(0.02 * sr)); z = Math.min(n, z + Math.round(0.15 * sr));
  let cut = false;
  if (z - a > MUS_MAX_S * sr) { z = a + MUS_MAX_S * sr; cut = true; }
  const len = Math.max(1, z - a), out = new Float32Array(len), g = Math.min(4, Math.max(0.6, 0.85 / pk)), fd = Math.min(len, Math.round((cut ? 0.12 : 0.01) * sr));
  for (let i = 0; i < len; i++) out[i] = Math.max(-1, Math.min(1, mono[a + i] * g));
  for (let i = 0; i < fd; i++) out[len - 1 - i] *= i / fd;
  return { mono: out, sr, cut };
}
function mineSet(i, tr, name) {
  const enc = musEncode(tr.mono, tr.sr);
  musKeep(enc.h, enc.b64, MUS_RATE, true);
  musPads[i] = { h: enc.h, name, secs: Math.round(enc.secs * 10) / 10 };
  musDbPut(i, { h: enc.h, name, b64: enc.b64, r: MUS_RATE, secs: musPads[i].secs });
  musGc();
  minePaint();
  mineSheetPaint();
}
/* `q`: with an emoji (React, Both), which grows in the band instead. */
function mineHit(i, el, q) {
  const p = musPads[i];
  if (!p) return;
  musPlaySnd(p.h);
  if (anyLinkOpen()) {
    if (!musSent.has(p.h)) musPush(p.h);
    if (gdMay('padhit')) sendAll(q ? { t: 'padhit', h: p.h, q: 1 } : { t: 'padhit', h: p.h });
  }
  loopRecEv({ k: 'm', h: p.h });
  noteGlow('', 'mine', true);
  if (!q) bandGrow('', true, '\u{1F3B5}', MUS_PAD_COLORS[i], 'beat', p.name);
  eqMark('');
  if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}
/* Sounds friends shared or played on a pad, not on a pad here yet: the shared ones first,
   then the newest. They stay after the call (28b-pad-share.js). */
var musGifts = new Map(), mineForKey = false;
/* A voice note becomes a pad: its first seconds, ready to play in any call. */
async function soundToPad(blob, name) {
  const i = musPads.findIndex(p => !p), ctx = audio();
  if (i < 0) { toast('All 8 pads are full. Remove one in Music, Mine', 3000); return; }
  if (!ctx || !blob) return;
  try {
    const ab = await blob.arrayBuffer();
    const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
    const tr = mineTrim(buf);
    if (!tr) { toast('That one is silent', 2500); return; }
    mineSet(i, tr, name);
    funKeySet('m:' + musPads[i].h);
    toast('\u{1F3B5} ' + name + ' is on pad ' + (i + 1) + ', and in React', 3500);
  } catch (e) { toast('It will not play here', 2500); }
}
function mineGifts() {
  return [...musGifts].filter(([h]) => !musPads.some(p => p && p.h === h)).map(([h, e]) => ({ h, nm: e.nm, by: e.by, secs: e.secs, at: e.at, g: e.g }))
    .sort((a, b) => b.g - a.g || b.at - a.at);
}
/* On this pad when it is empty, else on the first empty one. */
async function mineKeepGift(h, slot) {
  const g = musGifts.get(h);
  let i = slot === undefined ? mineSlot : slot;
  if (i < 0 || !g || !await giftSound(h)) return;
  if (musPads[i]) {
    const free = musPads.findIndex(p => !p);
    if (free >= 0) i = free;
    else if (!await askCard('All pads are full', 'Put ' + g.nm + ' in place of ' + musPads[i].name + '?', 'Replace', 'Keep mine')) return;
  }
  const e = musSnd.get(h);
  if (!e || !e.b64) return;
  buzz(10);
  e.own = true;
  const r = e.r || MUS_RATE;
  musPads[i] = { h, name: g.nm, secs: g.secs };
  const fin = circleKept('', true), t0 = Date.now(), pop = Math.floor(Math.random() * KEPT_POPS.length);
  musDbPut(i, { h, name: g.nm, b64: e.b64, r, secs: g.secs }).then(ok => {
    if (ok) giftDrop(h);
    setTimeout(() => { if (fin) fin(ok, pop); }, Math.max(0, 900 - (Date.now() - t0)));
  });
  /* The friend hears of it: their note, and the 💾 ❤️ on this circle everywhere. */
  if (anyLinkOpen()) sendAll({ t: 'sndkept', h, by: String(myName || '').slice(0, 24), r: pop });
  musGc();
  minePaint();
  mineSheetPaint();
  if (slot !== undefined) return true;
  musPlaySnd(h);
  $('padSay').textContent = 'Kept ' + (g.by ? g.by + '\u2019s ' : '') + g.nm + ' on ' + (i === mineSlot ? 'this pad.' : 'pad ' + (i + 1) + '.');
}
function funHit(id, el, q) {
  funPlay(id);
  if (anyLinkOpen() && gdMay('fx')) sendAll(q ? { t: 'fx', id, q: 1 } : { t: 'fx', id });
  loopRecEv({ k: 'f', id });
  noteGlow('', 'fx', true);
  if (!q) bandGrow('', true, FUN_SOUNDS.find(f => f.id === id).face, NOTE_COLORS.fx);
  eqMark('');
  if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}

/* ---------- the screen ---------- */
function musEl(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function musTabSet(t) {
  musTab = t;
  const pane = document.querySelector('.st-pane[data-pane="music"]');
  if (pane) pane.dataset.mtab = t;
  document.querySelectorAll('.mus-tabs button').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  if (t === 'mine') minePaint();
}
function loopPaint() {
  const box = $('loopCard');
  if (!box) return;
  const m = loopMode(), n = loopS.layers.length, voice = !!(loopRec && loopRec.voice), recOn = m === 'rec';
  box.dataset.mode = m;
  box.classList.toggle('recb', recOn || m === 'count' || m === 'armed');
  const say = {
    empty: 'Let\u{2019}s make a tune!',
    paused: 'Paused. \u{25B6} brings it back',
    play: n >= LOOP_MAX ? 'What a band! Tap one to rest it' : 'Tap one to rest it, or add another',
    count: voice ? 'Get ready to sing\u{2026}' : 'Get ready to play\u{2026}',
    armed: 'Wait for it\u{2026}',
    rec: voice ? (loopRec.quiet ? '\u{1F92B} Music\u{2019}s quiet. Sing now!' : 'Sing now!') : 'Play now!'
  }[m];
  const tx = box.querySelector('.lp-say b'), line = loopRec ? say : loopSaid || say;
  if (tx.textContent !== line) tx.textContent = line;
  const label = (b, ic, word, aria) => { b.firstChild.textContent = ic; b.lastChild.textContent = word; b.setAttribute('aria-label', aria); };
  const rb = box.querySelector('.lp-rec');
  rb.classList.toggle('armed', !voice && (m === 'count' || m === 'armed'));
  rb.classList.toggle('recing', recOn && !voice);
  if (loopRec && !voice) label(rb, recOn ? '\u{25A0}' : '\u{2715}', recOn ? 'Done' : 'Stop', recOn ? 'Done recording' : 'Never mind, do not record');
  else label(rb, '\u{25CF}', 'Record', 'Record what you play');
  rb.disabled = voice;
  const mb = box.querySelector('.lp-mic');
  mb.classList.toggle('on', voice);
  label(mb, voice ? '\u{2715}' : '\u{1F3A4}', voice ? 'Stop' : 'Sing', voice ? 'Stop singing' : 'Record your voice');
  mb.disabled = !!loopRec && !voice;
  const pb = box.querySelector('.lp-play');
  pb.hidden = !n;
  pb.disabled = !!loopRec;
  label(pb, loopS.run ? '\u{23F8}' : '\u{25B6}', loopS.run ? 'Pause' : 'Play', loopS.run ? 'Pause the tune' : 'Play the tune');
  const bt = box.querySelector('.lp-beats');
  bt.classList.toggle('on', loopBeatsOpen);
  bt.setAttribute('aria-expanded', String(loopBeatsOpen));
  bt.disabled = !!loopRec;
  const bl = box.querySelector('.lp-beatlist');
  bl.hidden = !loopBeatsOpen;
  if (loopBeatsOpen) {
    loopListPaint(bl);
    /* Just under the buttons (so 🥁 closes it again), ending inside the
       Music area (nothing there scrolls); the list scrolls inside. */
    const btns = box.querySelector('.lp-btns'), pane = box.closest('.st-pane');
    bl.style.top = (btns.offsetTop + btns.offsetHeight + 6) + 'px';
    const lim = (pane ? pane.getBoundingClientRect().bottom : innerHeight) - bl.getBoundingClientRect().top - 4;
    bl.style.maxHeight = Math.max(120, Math.round(lim)) + 'px';
  }
  /* One light a beat, a bigger one where the count starts again. */
  const beads = box.querySelector('.lp-beads'), sig = loopBeats() + '/' + metroBar();
  if (beads.dataset.sig !== sig) {
    beads.dataset.sig = sig; beads.dataset.at = '';
    beads.textContent = '';
    for (let i = 0; i < loopBeats(); i++) beads.append(musEl('i', i % metroBar() ? '' : 'one'));
  }
  loopBand(box.querySelector('.lp-band'));
  if (holdPanel && holdPanel.classList.contains('lp-mixcard')) loopMixPaint(holdPanel);
  if (holdPanel && holdPanel.classList.contains('lp-morecard')) loopMorePaint(holdPanel);
  /* On a short phone the card slides up over the buttons instead of being cut off. */
  if (holdPanel && holdPanel.classList.contains('lp-panel')) {
    const w = holdPanel, pane = box.closest('.st-pane'), over = w.getBoundingClientRect().bottom - (pane ? pane.getBoundingClientRect().bottom : innerHeight) + 2;
    if (over > 0) w.style.top = Math.round(w.offsetTop - over) + 'px';
  }
  loopFrame();
}
/* The band: four places. Kept from one paint to the next, so a hop, or a
   finger holding one, is never cut short by a redraw. */
function loopBand(row) {
  const all = loopAll(), have = new Map([...row.querySelectorAll('.lp-bud')].map(e => [e.dataset.id, e]));
  row.querySelectorAll('.lp-spot').forEach(e => e.remove());
  all.forEach(l => {
    const recl = !!(loopRec && loopRec.layer === l), lk = loopLook(l);
    let e = have.get(l.id);
    have.delete(l.id);
    if (!e) {
      e = musEl('button', 'lp-bud');
      e.type = 'button';
      e.dataset.id = l.id;
      e.append(musEl('i'), musEl('small', '', '\u{1F4A4}'));
      e.lastChild.setAttribute('aria-hidden', 'true');
      loopBudBind(e, l.id);
    }
    const ic = recl ? (loopRec.voice ? '\u{1F3A4}' : l.ev.length ? lk.icon : '\u{1F3B5}') : lk.icon;
    if (e.firstChild.textContent !== ic) e.firstChild.textContent = ic;
    e.style.setProperty('--c', recl && !l.ev.length ? '#ff5f7a' : lk.c);
    e.classList.toggle('recl', recl);
    e.classList.toggle('nap', !!l.z);
    e.classList.toggle('sung', !!l.vh);
    e.classList.toggle('picked', !!(holdPanel && holdPanel.classList.contains('lp-mixcard')) && loopPick.includes(l.id));
    e.setAttribute('aria-pressed', String(!l.z));
    e.setAttribute('aria-label', recl ? 'Recording. Tap to stop' : 'Sound ' + (loopS.layers.indexOf(l) + 1) + (l.z ? ', resting. Tap to wake it' : ', playing. Tap to rest it') + ', hold for more');
    row.append(e);
  });
  have.forEach(e => e.remove());
  for (let i = all.length; i < LOOP_MAX; i++) row.append(musEl('span', 'lp-spot'));
}
function loopBudBind(e, id) {
  let t = 0, held = false;
  const tap = () => {
    if (loopRec && loopRec.layer.id === id) { buzz(8); loopCancelRec('Never mind!'); return; }
    if (holdPanel && holdPanel.classList.contains('lp-mixcard')) { loopMixOpen(id); return; }
    loopNap(id);
  };
  e.addEventListener('pointerdown', () => { held = false; clearTimeout(t); t = setTimeout(() => { held = true; buzz(12); loopBudOpen(id); }, 420); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => e.addEventListener(ev, () => clearTimeout(t)));
  e.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!held) { clearTimeout(t); held = true; loopBudOpen(id); } });
  e.addEventListener('click', () => { if (held) { held = false; return; } tap(); });
}
/* A small card under the buttons, closed by a tap elsewhere or Back. */
function loopPanel(cls, label) {
  const card = $('loopCard'), btns = card && card.querySelector('.lp-btns');
  if (!card) return null;
  holdPickClose();
  loopBeatsOpen = false;
  const w = musEl('div', 'lp-panel ' + cls);
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', label);
  w.style.top = (btns.offsetTop + btns.offsetHeight + 6) + 'px';
  card.append(w);
  holdPanel = w;
  return w;
}
/* Held one of the band: rest, team up, take off. */
function loopBudOpen(id) {
  const l = loopS.layers.find(x => x.id === id);
  if (!l || loopRec) return;
  const w = loopPanel('lp-budcard', 'This sound'), lk = loopLook(l);
  if (!w) return;
  const add = (ic, word, fn, cls) => { const b = musEl('button', 'lp-act' + (cls ? ' ' + cls : '')); b.type = 'button'; const i = musEl('i', '', ic); i.setAttribute('aria-hidden', 'true'); b.append(i, musEl('b', '', word)); b.onclick = () => { holdPickClose(); fn(); }; w.append(b); };
  w.append(musEl('span', 'lp-face', lk.icon));
  add(l.z ? '\u{23F0}' : '\u{1F4A4}', l.z ? 'Wake up' : 'Rest', () => loopNap(id));
  add('\u{1F91D}', 'Team up', () => loopMixOpen(id));
  add('\u{1F44B}', 'Take off', () => loopRemove(id), 'bye');
  loopPaint();
}
/* Speed in words: nobody needs to know what a BPM is. */
function loopSpeedWord(b) { return b < 80 ? 'Chill' : b < 100 ? 'Easy' : b < 118 ? 'Groovy' : b < 140 ? 'Dance' : 'Wild'; }
/* 🎛️: how the tune goes, in plain words. The old metronome card (beats in a
   count, loudness) is behind Tick-tock's own button. */
function loopMoreOpen() {
  if (holdPanel && holdPanel.classList.contains('lp-morecard')) { holdPickClose(); return; }
  const w = loopPanel('lp-morecard', 'How the tune goes');
  if (!w) return;
  w.keepFor = '.lp-more'; /* its own key closes it: closed on the touch, the click opened it again */
  metroTaps = [];
  const to = v => Math.round(50 + v * 1.3), from = b => Math.max(0, Math.min(100, Math.round((b - 50) / 1.3)));
  const sp = musEl('div', 'lp-speed'), a = musEl('span', '', '\u{1F422}'), z = musEl('span', '', '\u{1F407}');
  a.setAttribute('aria-hidden', 'true'); z.setAttribute('aria-hidden', 'true');
  const sl = smoothSlider('', from(loopS.bpm), 100, v => { loopBpmSet(to(v), false); }, () => { if (!loopRec) loopSend(); }, v => loopSpeedWord(to(v)));
  sl.querySelector('input').setAttribute('aria-label', 'Speed');
  sp.append(a, sl, z);
  const row = (...bs) => { const d = musEl('div', 'lp-mrow'); d.append(...bs); w.append(d); };
  const btn = (k, ic, word, fn) => { const b = musEl('button', 'lp-act'); b.type = 'button'; b.dataset.k = k; const i = musEl('i', '', ic); i.setAttribute('aria-hidden', 'true'); b.append(i, musEl('b', '', word)); b.onclick = () => { fn(); loopPaint(); }; return b; };
  w.append(sp);
  row(btn('tap', '\u{1F44F}', 'Tap the speed', metroTap), btn('short', '\u{1F401}', 'Short', () => { buzz(6); loopBarsSet(2); }), btn('long', '\u{1F40D}', 'Long', () => { buzz(6); loopBarsSet(4); }));
  row(btn('tidy', '\u{2728}', 'Tidy timing', () => { buzz(6); loopSnap = !loopSnap; }), btn('tick', '\u{1F514}', 'Tick-tock', metroToggle), btn('tickset', '\u{2699}\u{FE0F}', '', metroOpen));
  row(btn('phones', '\u{1F3A7}', 'I\u{2019}m wearing headphones', () => { buzz(6); musPhones = !musPhones; }));
  w.querySelector('[data-k="tickset"]').setAttribute('aria-label', 'Tick-tock: loudness and count');
  w.append(musEl('small', 'lp-note', 'With headphones on, the music keeps playing while you sing.'));
  loopPaint();
}
function loopMorePaint(w) {
  const on = { short: loopS.bars !== 4, long: loopS.bars === 4, tidy: loopSnap, tick: metroOn, phones: musPhones };
  Object.keys(on).forEach(k => { const b = w.querySelector('[data-k="' + k + '"]'); b.classList.toggle('on', on[k]); b.setAttribute('aria-pressed', String(on[k])); });
  w.querySelector('[data-k="tap"] b').textContent = metroTaps.length ? loopSpeedWord(loopS.bpm) + '! Again' : 'Tap the speed';
  const inp = w.querySelector('.lp-speed input');
  if (document.activeElement !== inp || metroTaps.length) {
    const v = Math.max(0, Math.min(100, Math.round((loopS.bpm - 50) / 1.3)));
    if (Number(inp.value) !== v) { inp.value = String(v); inp.style.setProperty('--pct', v + '%'); w.querySelector('.lp-speed i').textContent = loopSpeedWord(loopS.bpm); }
  }
}
/* ---------- joining and mixing layers (owner, 3 December) ----------
   Tap a layer: a card lists every layer; pick a second one (on the card or
   on the lanes). ⛓ Join plays the first, then the second: two 2-bar takes
   become one 4-bar part. 🔀 Mix plays both at once as one layer, which frees
   a place. Kept small on purpose ("block abuse"): never longer than 4 bars,
   at most LOOP_EV_MAX notes, a sung layer only with a sung layer and within
   what a call sends (LOOP_SND_MAX), one every LOOP_MIX_GAP, never during a
   take. It asks first, as it can't be undone, unless "Don't show this
   again" was ticked (girgir-loop-mixok). The new layer travels like any. */
function loopMixWhy(a, b, join) {
  if (!a || !b) return 'Pick one more';
  if (!!a.vh !== !!b.vh) return 'Singing only goes with singing';
  if (join && (loopLn(a) !== 8 || loopLn(b) !== 8)) return 'One is already long';
  if (a.vh) {
    const n = join ? 16 : Math.max(loopLn(a), loopLn(b));
    if (!musSnd.has(a.vh) || !musSnd.has(b.vh)) return 'That singing has not arrived yet';
    if (Math.ceil(n * loopB() * MUS_RATE / 3) * 4 > LOOP_SND_MAX) return 'Too long to send at this speed';
    return '';
  }
  return loopMixEv(a, b, join).length > LOOP_EV_MAX ? 'Too many notes for one' : '';
}
/* The notes of the joined or mixed layer (a 2-bar layer stays in bars 1-2 of a
   4-bar one); the same sound at the same moment once. */
function loopMixEv(a, b, join) {
  const n = join ? 16 : Math.max(loopLn(a), loopLn(b)), ev = [], seen = new Set();
  const add = (l, from, to) => {
    const ln = loopLn(l);
    for (let q = from; q < to; q += ln) for (const e of l.ev) {
      const bb = Math.round((q + e.b) * 1000) / 1000, k = bb + '|' + JSON.stringify(e.s);
      if (bb >= n || seen.has(k)) continue;
      seen.add(k);
      ev.push({ b: bb, s: Object.assign({}, e.s) });
    }
  };
  if (join) { add(a, 0, 8); add(b, 8, 16); } else { add(a, 0, loopLn(a)); add(b, 0, loopLn(b)); }
  return ev.sort((x, y) => x.b - y.b);
}
/* A sung layer as it plays, at MUS_RATE, cut at `beats` of the tempo now
   (a short fade where it is cut). */
function loopVoiceMono(h, beats) {
  const e = musSnd.get(h);
  if (!e || !e.b64) return null;
  let bin;
  try { bin = atob(e.b64); } catch (err) { return null; }
  const r = e.r || MUS_RATE, full = Math.floor(bin.length * MUS_RATE / r), m = Math.min(Math.round(beats * loopB() * MUS_RATE), full), out = new Float32Array(m);
  for (let i = 0; i < m; i++) out[i] = MU_TAB[bin.charCodeAt(Math.min(bin.length - 1, Math.floor(i * r / MUS_RATE)))];
  if (m < full) { const fd = Math.min(m, Math.round(0.006 * MUS_RATE)); for (let i = 0; i < fd; i++) out[m - 1 - i] *= i / fd; }
  return out;
}
function loopMixBuild(a, b, join) {
  const why = loopMixWhy(a, b, join);
  if (why) return { why };
  const n = join ? 16 : Math.max(loopLn(a), loopLn(b)), id = musMe + (++loopSeq);
  if (!a.vh) return { layer: { id, n, ev: loopMixEv(a, b, join) } };
  const B = loopB(), len = Math.round(n * B * MUS_RATE), out = new Float32Array(len);
  const put = (l, from, to) => {
    const ln = loopLn(l), d = loopVoiceMono(l.vh, ln);
    if (!d) return false;
    for (let q = from; q < to; q += ln) { const s0 = Math.round(q * B * MUS_RATE); for (let i = 0; i < d.length && s0 + i < len; i++) out[s0 + i] += d[i]; }
    return true;
  };
  if (!(join ? put(a, 0, 8) && put(b, 8, 16) : put(a, 0, loopLn(a)) && put(b, 0, loopLn(b)))) return { why: 'That singing has not arrived yet' };
  let pk = 0;
  for (let i = 0; i < len; i++) { const v = Math.abs(out[i]); if (v > pk) pk = v; }
  if (pk > 0.85) { const g = 0.85 / pk; for (let i = 0; i < len; i++) out[i] *= g; }
  const enc = musEncode(out, MUS_RATE);
  if (enc.b64.length > LOOP_SND_MAX) return { why: 'Too long to send at this speed' };
  musKeep(enc.h, enc.b64, MUS_RATE, true);
  return { layer: { id, n, vh: enc.h, ev: [] } };
}
function loopMixDo(a, b, join) {
  if (loopRec) { loopSay('Finish recording first'); return; }
  if (!a || !b || !loopS.layers.includes(a) || !loopS.layers.includes(b)) { holdPickClose(); loopPaint(); return; }
  if (Date.now() - loopMixAt < LOOP_MIX_GAP) { loopSay('One at a time: try again in a moment'); return; }
  const r = loopMixBuild(a, b, join);
  if (!r.layer) { loopSay(r.why); return; }
  loopMixAt = Date.now();
  buzz(12);
  const at = loopS.layers.slice(0, loopS.layers.indexOf(a)).filter(l => l !== b).length, rest = loopS.layers.filter(l => l !== a && l !== b);
  rest.splice(at, 0, r.layer);
  loopS.layers = rest;
  const grew = r.layer.n === 16 && loopS.bars !== 4;
  if (grew) loopS.bars = 4;
  if (r.layer.vh) musPush(r.layer.vh);
  loopPick = [];
  holdPickClose();
  loopSend();
  loopTimerSet();
  loopSay(join ? '➡️ One long part now!' : '🤝 They teamed up: a place is free');
  loopJoin(r.layer.id);
  if (typeof glog === 'function') glog('music', (join ? 'joined' : 'mixed') + ' two layers');
}
function loopMixOpen(id) {
  const w0 = holdPanel && holdPanel.classList.contains('lp-mixcard') ? holdPanel : null;
  if (w0) {
    /* The card is open: a lane picks or unpicks, like the card's rows. */
    const k = loopPick.indexOf(id);
    if (k === 0 && loopPick.length === 1) { holdPickClose(); loopPaint(); return; }
    if (k >= 0) loopPick.splice(k, 1); else if (loopPick.length < 2) loopPick.push(id); else loopPick[1] = id;
    delete w0.dataset.ask;
    buzz(6);
    loopPaint();
    return;
  }
  if (loopRec) { loopSay('Finish recording first'); return; }
  if (loopS.layers.length < 2) { loopSay('Add one more first: it takes two'); return; }
  const card = $('loopCard');
  if (!card) return;
  holdPickClose();
  buzz(8);
  loopBeatsOpen = false;
  loopPick = [id];
  const w = musEl('div', 'lp-mixcard');
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Team up two sounds');
  w.addEventListener('change', e => { if (e.target.type === 'checkbox') w.dataset.chk = e.target.checked ? '1' : ''; });
  w.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button');
    if (!t || !w.contains(t)) return;
    const [a, b] = loopPick.map(x => loopS.layers.find(l => l.id === x));
    if (t.dataset.id) {
      buzz(6);
      const k = loopPick.indexOf(t.dataset.id);
      if (k >= 0) loopPick.splice(k, 1); else if (loopPick.length < 2) loopPick.push(t.dataset.id); else loopPick[1] = t.dataset.id;
    } else if (t.dataset.a === 'join' || t.dataset.a === 'mix') {
      if (prefGet('girgir-loop-mixok', '') === '1') { loopMixDo(a, b, t.dataset.a === 'join'); return; }
      buzz(6);
      w.dataset.ask = t.dataset.a;
      w.dataset.chk = '';
    } else if (t.dataset.a === 'cancel') { buzz(6); delete w.dataset.ask; }
    else if (t.dataset.a === 'do') {
      if (w.dataset.chk === '1') prefSet('girgir-loop-mixok', '1');
      loopMixDo(a, b, w.dataset.ask === 'join');
      return;
    }
    loopPaint();
  });
  /* A tap elsewhere closes it (the hold panels' rule); the lanes pick. */
  w.keepFor = '.lp-bud';
  card.append(w);
  holdPanel = w;
  loopPaint();
}
function loopMixPaint(w) {
  loopPick = loopPick.filter(id => loopS.layers.some(l => l.id === id));
  if (loopS.layers.length < 2 || loopRec || !loopPick.length) { loopPick = []; holdPickClose(); return; }
  const [a, b] = loopPick.map(id => loopS.layers.find(l => l.id === id));
  const ask = a && b && (w.dataset.ask === 'join' || w.dataset.ask === 'mix') ? w.dataset.ask : '';
  if (!ask) delete w.dataset.ask;
  w.textContent = '';
  if (ask) {
    const j = ask === 'join', ia = loopLook(a).icon, ib = loopLook(b).icon;
    w.append(musEl('b', 'mx-q', j ? ia + ' then ' + ib + ', as one?' : ia + ' and ' + ib + ' together, as one?'));
    w.append(musEl('small', 'mx-t', 'For everyone in the call. This can’t be undone.'));
    const lb = musEl('label', 'mx-chk'), cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = w.dataset.chk === '1';
    lb.append(cb, document.createTextNode('Don’t show this again'));
    const go = musEl('div', 'mx-go'), c = musEl('button', 'mx-b', 'Cancel'), d = musEl('button', 'mx-b primary', '🤝 Team up');
    c.type = d.type = 'button';
    c.dataset.a = 'cancel'; d.dataset.a = 'do';
    go.append(c, d);
    w.append(lb, go);
  } else {
    w.append(musEl('div', 'mx-h', b ? 'TEAM UP THESE TWO' : 'WHO WITH?'));
    loopS.layers.forEach(l => {
      const k = loopPick.indexOf(l.id), lk = loopLook(l), ln = loopLn(l);
      const r = musEl('button', 'mx-l' + (k >= 0 ? ' on' : ''));
      r.type = 'button';
      r.dataset.id = l.id;
      r.setAttribute('aria-pressed', String(k >= 0));
      const tr = musEl('span', 'lp-tr');
      tr.style.setProperty('--bs', (metroBar() / ln * 100) + '%');
      tr.style.backgroundSize = (100 / ln) + '% 100%';
      if (l.vh) { const wv = musEl('span', 'lp-wave'); wv.style.color = lk.c; tr.append(wv); }
      (l.ev || []).forEach(e => { const d = musEl('span', 'lp-dot'); d.style.left = (e.b / ln * 100).toFixed(2) + '%'; d.style.background = loopSrcLook(e.s).c; tr.append(d); });
      const ic = musEl('i', '', lk.icon);
      ic.setAttribute('aria-hidden', 'true');
      r.append(musEl('b', 'mx-n', k >= 0 ? String(k + 1) : ''), ic, tr, musEl('small', '', ln === 16 ? 'LONG' : 'SHORT'));
      w.append(r);
    });
    const wj = loopMixWhy(a, b, true), wm = loopMixWhy(a, b, false);
    const go = musEl('div', 'mx-go'), bj = musEl('button', 'mx-b', '➡️ One, then the other'), bm = musEl('button', 'mx-b', '🤝 Both at once');
    bj.type = bm.type = 'button';
    bj.dataset.a = 'join'; bm.dataset.a = 'mix';
    bj.disabled = !!wj; bm.disabled = !!wm;
    go.append(bj, bm);
    w.append(musEl('small', 'mx-t', !b ? 'Two become one, and a place is free' : (wj && wm) ? wj : 'Two become one, and a place is free'), go);
  }
  /* Just under the buttons, like the Beats list, ending inside the Music area. */
  const card = $('loopCard'), ch = card && card.querySelector('.lp-btns'), pane = card && card.closest('.st-pane');
  if (ch) w.style.top = (ch.offsetTop + ch.offsetHeight + 6) + 'px';
  const lim = (pane ? pane.getBoundingClientRect().bottom : innerHeight) - w.getBoundingClientRect().top - 4;
  w.style.maxHeight = Math.max(120, Math.round(lim)) + 'px';
}
/* Someone kept a sound on a pad (owner, 3 December): on their circle a 💾
   with a ring turning while it saves, then a ❤️. Gives finish(ok). */
function circleKept(id, me) {
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return null;
  const old = d.querySelector('.pp-kept');
  if (old) { clearTimeout(old.t); old.remove(); }
  keptLive.delete(me ? 'me' : id);
  const k = musEl('span', 'pp-kept'), key = me ? 'me' : id;
  k.setAttribute('aria-hidden', 'true');
  k.append(musEl('i'), musEl('b', '', '\u{1F4BE}'));
  d.append(k);
  /* The circles are redrawn now and then (a new profile, a link change);
     a pop in flight is put back on its circle (reactLive). */
  keptLive.set(key, k);
  const gone = () => { k.remove(); if (keptLive.get(key) === k) keptLive.delete(key); };
  k.t = setTimeout(gone, 8000);
  return (ok, r) => {
    if (!k.isConnected) return;
    const p = REACTS[Math.max(0, Math.min(REACTS.length - 1, r | 0))];
    k.classList.add('done');
    k.dataset.pop = ok === false ? 'fail' : p[1];
    k.style.setProperty('--kc', ok === false ? '#ffb35a' : p[2]);
    k.querySelector('b').textContent = ok === false ? '\u26A0\uFE0F' : p[0];
    clearTimeout(k.t);
    k.t = setTimeout(gone, 1800);
  };
}
/* ---------- the loop's tour (owner, 3 December: "quite overwhelming ... not
   aware of some features, such as the bell and snap") ----------
   The call screen's tour, lighting one part of the loop card at a time with
   a line on what it does. Offered once, the first time Music opens (a slim
   timed card, nothing chosen = no); the ? by LOOP starts it any time. */
/* ---------- reactions (owner, 3 December: "animated reactions should be global
   between modes ... hold a circle and also hold the group name") ----------
   The five pops of "kept your sound" are now a way to say something, in every
   mode (the circles and the band are on every call screen, on both pages).
   Hold someone's circle: a strip of five; slide, let go. Only the two of you
   see it, on each other's circle. Hold the group's name (the tab on the band):
   the picker for everyone, like Pulse's key; it grows out of your avatar over the
   band on every phone (bandGrow). */
function reactItems(all) { return (all ? REACT_ORDER : [0, 1, 2, 3, 4]).map(i => ({ id: String(i), face: REACTS[i][0], name: REACTS[i][3] })); }
/* The pop on a circle ('me' = your own). */
function reactShow(cid, me, r) {
  const f = circleKept(cid, me);
  if (f) f(true, r);
}
/* A circle redrawn while its pop plays gets the pop back. */
function reactLive(d, key) {
  const k = keptLive.get(key);
  if (k && !k.isConnected) d.append(k);
}
/* What someone sends everyone grows out of their avatar, and stays inside the band
   (owner, 28 December). Placed over the row, so a redrawn circle cannot cut it. */
function circleName(id) { return ((circlePeople() || []).find(p => p.id === id) || {}).name || peerName; }
function bandGrow(cid, me, face, color, pop, name) {
  const box = document.querySelector('#viewLive .people-box');
  let d = box && (me ? box.querySelector('.pp.me') : box.querySelector('.pp[data-id="' + cid + '"]'));
  if (d && !d.offsetParent) d = box.querySelector('.pp-more');
  const at = d && (d.querySelector('.pp-face, .pm-face') || d), w = box && box.getBoundingClientRect(), r = at && at.getBoundingClientRect();
  if (!r || !w.width || !r.width) return;
  let fx = box.querySelector('.band-fx');
  if (!fx) { fx = musEl('div', 'band-fx'); fx.setAttribute('aria-hidden', 'true'); box.append(fx); }
  const key = me ? 'me' : String(cid);
  [...fx.children].forEach(x => { if (x.dataset.who === key) x.remove(); });
  const e = musEl('div', 'bf');
  e.dataset.who = key;
  e.dataset.pop = pop || 'beat';
  e.style.setProperty('--kc', color || '#4fd6c0');
  e.style.left = (r.left + r.width / 2 - w.left) / w.width * 100 + '%';
  e.style.top = (r.top + r.height / 2 - w.top) / w.height * 100 + '%';
  e.append(musEl('i'));
  const put = n => { if (face[0] === '<') n.innerHTML = face; else n.textContent = face; return n; };   // our own drawing, or an emoji
  [-1, 1, -2, 2].forEach(n => { const s = put(musEl('s')); s.style.setProperty('--n', n); e.append(s); });
  const b = musEl('b');
  b.append(put(musEl('span')));
  e.append(b);
  if (name) e.append(musEl('small', '', name));
  fx.append(e);
  setTimeout(() => e.remove(), 2300);
}
/* One person: straight to them (never relayed). */
function reactTo(id, obj) {
  if (id === 'p' || id === 'them') return sendCtl(obj);
  const x = extras.find(e => 'x' + e.id === id);
  return x ? sendTo(x, obj) : false;
}
function reactSend(to, r) {
  r = Math.max(0, Math.min(REACTS.length - 1, r | 0));
  const now = Date.now();
  if (now - reactAt < 220 || !gdMay('react')) return false;
  reactAt = now;
  const by = String(myName || '').slice(0, 24);
  if (to === '*') {
    if (anyLinkOpen()) sendAll({ t: 'react', r, by });
    bandGrow('', true, REACTS[r][0], REACTS[r][2], REACTS[r][1]);
    eqMark('');
  } else if (reactTo(to, { t: 'reactto', r, by })) reactShow(to, false, r);
  else { toast('Could not reach them just now'); return false; }
  buzz(12);
  return true;
}
/* Hold someone else's circle (called for each circle as it is drawn). */
function reactBindCircle(d, p) {
  if (p.me) return;
  holdPick(d, {
    label: 'React to ' + (p.name || 'them'),
    title: 'TO ' + String(p.name || 'THEM').toUpperCase().slice(0, 14),
    plain: true,
    skip: '.pp-x, .pp-rp, .pp-edit',
    items: () => [{ id: 'ping', face: '\u{1F514}', name: 'Ping' }].concat(reactItems()),
    current: () => '',
    tap: () => {},
    pick: id => id === 'ping' ? pingOne(p.id) : reactSend(p.id, Number(id))
  });
}
/* Hold the group's name: one for everyone. */
function reactInit() {
  const tab = $('chanTab');
  if (!tab || tab.dataset.react) return;
  tab.dataset.react = '1';
  holdPick(tab, {
    label: 'React to everyone',
    title: 'TO EVERYONE',
    plain: true,
    items: () => reactItems(true),
    current: () => '',
    tap: () => {},
    pick: id => reactSend('*', Number(id))
  });
}
setTimeout(reactInit, 0);
function loopTourList() {
  const card = $('loopCard');
  if (!card) return [];
  return [
    ['.lp-beats', '\u{1F941} Beats', 'Start here: pick a beat and it plays for everyone. Your saved tunes and songs are here too.'],
    ['.lp-rec', '\u{25CF} Record', 'Tap it, wait for 4 3 2 1, then play something below. It joins the band.'],
    ['.lp-mic', '\u{1F3A4} Sing', 'The same with your voice. The music goes quiet so only you are recorded: follow the numbers.'],
    ['.lp-band', 'Your band', 'Up to 4 sounds. Tap one to rest it, tap again to wake it. Hold it to take it off, or team up two.'],
    ['.lp-play', '\u{25B6} Play or pause', 'Starts or stops the tune on every phone.'],
    ['.lp-more', '\u{1F39B}\u{FE0F} More', 'Slower or faster, short or long, and a tick-tock to keep time.']
  ].map(([sel, title, text]) => ({ el: card.querySelector(sel), title, text }))
    .concat([{ el: document.querySelector('.mus-tabs'), title: 'Play · Fun · Mine', text: 'Instruments, funny noises and your own sounds. Anything here can join the band.' }])
    .filter(s => s.el && !s.el.hidden && s.el.offsetParent !== null);
}
function loopTour() {
  holdPickClose();
  if (loopBeatsOpen) { loopBeatsOpen = false; loopPaint(); }
  prefSet(LOOP_TOUR_KEY, 'seen');
  startTour(loopTourList(), LOOP_TOUR_KEY, 'How to make a tune');
}
/* Offered when Music opens, but never over another notice (the "connected"
   one, a call card): it waits and tries again, up to three times. */
function loopTourOffer(retry) {
  const card = $('loopCard');
  retry = typeof retry === 'number' ? retry : 0;
  if (!card || !card.offsetParent || prefGet(LOOP_TOUR_KEY, '') || tourBox) return;
  if (songRun) return;   // never over a song; the next time Music opens
  if (timedNow || loopRec || holdPanel || (ui.pop && !ui.pop.hidden)) {
    if (retry < 3) setTimeout(() => loopTourOffer(retry + 1), 4000);
    return;
  }
  prefSet(LOOP_TOUR_KEY, 'offered');
  timedCard('Make a tune together?', 'A short tour shows how.',
    [{ label: '👀 Show me', value: 'yes', primary: true }, { label: 'Not now', value: 'no' }], 9000, 'no', true)
    .then(v => { if (v === 'yes') loopTour(); });
  tourAsk = timedNow;
}
/* Left Music: the offer goes with it, and comes again next time. */
var tourAsk = null;
function loopTourGone() {
  const a = tourAsk;
  tourAsk = null;
  if (a && timedNow === a) { prefSet(LOOP_TOUR_KEY, ''); a.done('later'); }
}
function minePaint() {
  if (typeof rxPaint === 'function' && rxOn()) rxPaint();
  const box = $('musMine');
  if (!box) return;
  const gifts = mineGifts();
  const gl = box.querySelector('.mine-gift');
  if (gl) {
    gl.hidden = !gifts.length;
    const mx = box.querySelector('.mine-mix');
    if (mx) mx.hidden = !!gifts.length;
    if (gifts.length) gl.querySelector('span:last-child').textContent = (gifts[0].by || 'A friend') + ' shared ' + gifts[0].nm + (gifts.length > 1 ? ' and ' + (gifts.length - 1) + ' more' : '') + ': tap to keep it';
  }
  box.querySelectorAll('.mine-pad').forEach((b, i) => {
    const p = musPads[i], c = MUS_PAD_COLORS[i];
    b.classList.toggle('has', !!p);
    b.style.color = c;
    b.style.borderColor = p ? c : c + '66';
    b.style.background = p ? c + '24' : 'transparent';
    b.querySelector('i').textContent = p ? MUS_PAD_ICONS[i] : '+';
    b.querySelector('b').textContent = p ? p.name : 'Pad ' + (i + 1);
    b.querySelector('small').textContent = p ? p.secs.toFixed(1) + ' s' : gifts.length ? '🎁 add' : 'add';
    b.setAttribute('aria-label', p ? 'Play ' + p.name + '. Hold to change it' : 'Pad ' + (i + 1) + ': add a sound');
  });
}
function mineSheetOpen(i) {
  const sh = $('padSheet');
  if (!sh) return;
  if (i < 0) { if (mineRec) mineRecStop(); sh.hidden = true; mineSlot = -1; return; }
  mineSlot = i;
  mineForKey = false;
  sh.dataset.at = String(Date.now());
  sh.hidden = false;
  padShareOpen(false);
  $('padSay').textContent = '';
  mineSheetPaint();
}
function mineSheetPaint() {
  const sh = $('padSheet');
  if (!sh || sh.hidden || mineSlot < 0) return;
  const i = mineSlot, p = musPads[i], c = MUS_PAD_COLORS[i];
  const ic = $('padIcon');
  ic.textContent = MUS_PAD_ICONS[i];
  ic.style.color = c; ic.style.borderColor = c;
  $('padTitle').textContent = p ? p.name : 'Pad ' + (i + 1);
  $('padSub').textContent = p ? p.secs.toFixed(1) + ' s · tap the pad to play' : 'Empty: add a sound';
  $('padHas').hidden = !p;
  if (!p && padSharing) padShareOpen(false);
  const gifts = mineGifts(), gb = $('padGifts');
  gb.hidden = !gifts.length;
  const sig = gifts.map(g => g.h).join(',');
  if (gb.dataset.sig !== sig) {
    gb.dataset.sig = sig;
    const list = $('padGiftList');
    list.textContent = '';
    gifts.forEach(g => {
      const b = musEl('div', 'pad-gift'), mk = (txt, label, cls, go) => { const k = musEl('button', cls, txt); k.type = 'button'; k.setAttribute('aria-label', label); k.onclick = go; b.append(k); };
      mk('▶', 'Listen to ' + g.nm, 'pg-play', () => giftSound(g.h).then(ok => { if (ok) musPlaySnd(g.h); }));
      const t = musEl('span', 'pg-t');
      t.append(musEl('b', '', g.nm), musEl('small', '', (g.by ? g.by + ' · ' : '') + g.secs.toFixed(1) + ' s'));
      b.append(t);
      mk('Keep', 'Keep ' + g.nm + (g.by ? ' from ' + g.by : ''), 'pg-keep', () => mineKeepGift(g.h));
      mk('×', 'Throw ' + g.nm + ' away', 'pg-x', () => giftDrop(g.h));
      list.append(b);
    });
  }
  const rb = $('padRec');
  rb.classList.toggle('on', !!mineRec);
  $('padRecTxt').textContent = mineRec ? '● Recording… ' + mineRec.secs.toFixed(1) + ' of ' + MUS_MAX_S + ' s' : '🎙️ Hold to record';
  $('padLvl').style.width = mineRec ? Math.min(100, Math.round(mineRec.lvl * 140)) + '%' : '0';
}
async function mineRecDown(e) {
  if (e) e.preventDefault();
  if (mineSlot < 0) return;
  const btn = $('padRec');
  try { btn.setPointerCapture(e.pointerId); } catch (err) {}
  btn.dataset.hold = '1';
  if (loopRec && loopRec.voice) { $('padSay').textContent = 'The loop is recording your voice. Try after it.'; return; }
  const had = !!musMic;
  const ok = await musCapStart();
  if (!ok) { $('padSay').textContent = '🎙️ The microphone would not open.'; return; }
  if (btn.dataset.hold !== '1') { if (!had) musCapStop(); $('padSay').textContent = 'Mic ready. Hold Record while you make the sound.'; return; }
  const ctx = audio();
  const chunks = [];
  mineRec = { chunks, at: ctx.currentTime, sr: ctx.sampleRate, secs: 0, lvl: 0 };
  musHush(true);
  musMic.fn = d => chunks.push(new Float32Array(d));
  mineRec.tick = setInterval(() => {
    if (!mineRec || !musMic) return;
    mineRec.secs = ctx.currentTime - mineRec.at;
    mineRec.lvl = musMic.lvl;
    holdSay(btn, '\u{1F399}\uFE0F', 'Recording ' + mineRec.secs.toFixed(1) + ' s', 'sos');
    if (mineRec.secs >= MUS_MAX_S) { mineRecStop(); return; }
    mineSheetPaint();
  }, 100);
  buzz(10);
  mineSheetPaint();
}
function mineRecUp() {
  const btn = $('padRec');
  if (btn) btn.dataset.hold = '';
  if (mineRec) mineRecStop();
}
function mineRecStop() {
  const r = mineRec;
  if (!r) return;
  mineRec = null;
  holdSayOff();
  clearInterval(r.tick);
  musCapStop();
  musHush(false);
  let n = 0;
  r.chunks.forEach(c => { n += c.length; });
  mineSheetPaint();
  if (mineSlot < 0 || n < r.sr * 0.08) { $('padSay').textContent = 'Too short. Hold Record while you make the sound.'; return; }
  const ctx = audio(), buf = ctx.createBuffer(1, n, r.sr), ch = buf.getChannelData(0);
  let o = 0;
  r.chunks.forEach(c => { ch.set(c, o); o += c.length; });
  const tr = mineTrim(buf);
  if (!tr) { $('padSay').textContent = 'Nothing heard. Try again closer to the mic.'; return; }
  mineSet(mineSlot, tr, 'Take ' + (++mineTakes));
  if (mineForKey) { funKeySet('m:' + musPads[mineSlot].h); $('padSay').textContent = 'Saved. It is in React too.'; }
  else $('padSay').textContent = 'Saved. Tap the pad to play it.';
}
async function minePickFile(e) {
  const inp = e && e.target, f = inp && inp.files && inp.files[0], i = mineSlot;
  if (inp) inp.value = '';
  if (!f || i < 0) return;
  if (f.size > 25e6) { $('padSay').textContent = 'That file is too big. Pick one under 25 MB.'; return; }
  const ctx = audio();
  if (!ctx) return;
  $('padSay').textContent = 'Opening ' + (f.name || 'the file') + '…';
  let buf;
  try {
    const ab = await f.arrayBuffer();
    buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  } catch (err) { $('padSay').textContent = 'This file will not play here. Try MP3, M4A or WAV.'; return; }
  const tr = mineTrim(buf);
  if (!tr) { $('padSay').textContent = 'That file is silent.'; return; }
  const name = (f.name || 'Sound').replace(/\.[^.]+$/, '').slice(0, 14) || 'Sound';
  mineSet(i, tr, name);
  $('padSay').textContent = tr.cut ? 'Kept the first ' + MUS_MAX_S + ' s of ' + name + '.' : 'Added ' + name + '.';
}
function mineRemove() {
  const i = mineSlot, p = musPads[i];
  if (!p) return;
  musPads[i] = null;
  musDbPut(i, null);
  musGc();
  if (!musPads.some(q => q && q.h === p.h)) {
    const e = musSnd.get(p.h);
    if (e) e.own = false;
    if (loopS.layers.some(l => l.ev && l.ev.some(x => x.s.k === 'm' && x.s.h === p.h))) {
      loopS.layers = loopS.layers.map(l => l.vh ? l : Object.assign({}, l, { ev: l.ev.filter(x => !(x.s.k === 'm' && x.s.h === p.h)) })).filter(l => l.vh || l.ev.length);
      if (!loopS.layers.length) loopS.run = false;
      loopSend();
      loopTimerSet();
      loopPaint();
    }
  }
  minePaint();
  mineSheetOpen(-1);
}
/* Back closes the pad card, then the beats list. */
function musBack() {
  const sh = $('padSheet');
  if (sh && !sh.hidden) { mineSheetOpen(-1); return true; }
  if (loopBeatsOpen) { loopBeatsOpen = false; loopPaint(); return true; }
  return false;
}
function musInit() {
  const pane = document.querySelector('.st-pane[data-pane="music"]'), insts = $('musicInsts');
  if (!pane || !insts || $('loopCard')) return;
  pane.dataset.mtab = musTab;
  const top = musEl('div', 'mus-top mus-keep');
  const tabs = musEl('div', 'mus-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Music');
  [['play', '🎹', 'Play'], ['fun', '🎉', 'Fun'], ['mine', '🎛️', 'Mine']].forEach(([t, ic, lb]) => {
    const b = musEl('button');
    b.type = 'button';
    b.dataset.t = t;
    b.setAttribute('role', 'tab');
    const s = musEl('span', '', ic);
    s.setAttribute('aria-hidden', 'true');
    b.append(s, document.createTextNode(lb));
    b.onclick = () => { buzz(6); musTabSet(t); };
    tabs.append(b);
  });
  const card = musEl('div', 'lp-card');
  card.id = 'loopCard';
  card.innerHTML =
    '<div class="lp-say"><b aria-live="polite"></b><button type="button" class="lp-help" aria-label="How to make a tune: a short tour">?</button></div>' +
    '<div class="lp-band" role="group" aria-label="The band"></div>' +
    '<div class="lp-beads" aria-hidden="true"></div>' +
    '<div class="lp-btns"><button type="button" class="lp-b lp-beats"><i>\u{1F941}</i><b>Beats</b></button>' +
    '<button type="button" class="lp-b lp-rec"><i></i><b></b></button>' +
    '<button type="button" class="lp-b lp-mic"><i></i><b></b></button>' +
    '<button type="button" class="lp-b lp-play" hidden><i></i><b></b></button>' +
    '<button type="button" class="lp-b lp-more" aria-label="Speed, length and more"><i>\u{1F39B}\u{FE0F}</i><b>More</b></button></div>' +
    '<div class="lp-beatlist" hidden></div>';
  card.querySelector('.lp-rec').onclick = loopRecTap;
  card.querySelector('.lp-mic').onclick = loopMicTap;
  card.querySelector('.lp-play').onclick = loopPlayTap;
  card.querySelector('.lp-help').onclick = () => { buzz(6); loopTour(); };
  card.querySelector('.lp-beats').onclick = () => { buzz(6); holdPickClose(); loopBeatsOpen = !loopBeatsOpen; loopPaint(); };
  const mr = card.querySelector('.lp-more');
  mr.onclick = () => { buzz(6); loopMoreOpen(); };
  top.append(tabs, card);
  pane.insertBefore(top, insts);
  const cnt = musEl('div', 'lp-count');
  cnt.id = 'loopCount';
  cnt.hidden = true;
  cnt.setAttribute('aria-hidden', 'true');
  pane.append(cnt);
  /* Fun: a tap plays it for everyone. */
  const fun = musEl('div', 'mus-fun mus-keep');
  fun.id = 'musFun';
  FUN_SOUNDS.filter(f => !f.off).forEach(f => {
    const b = musEl('button', 'fun-t');
    b.type = 'button';
    b.style.color = f.c;
    b.style.borderColor = f.c + '88';
    b.style.background = f.c + '1a';
    b.setAttribute('aria-label', f.name);
    const i = musEl('i', '', f.face); i.setAttribute('aria-hidden', 'true');
    b.append(i, musEl('b', '', f.name));
    b.addEventListener('pointerdown', e => { e.preventDefault(); funHit(f.id, b); });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); funHit(f.id, b); } });
    fun.append(b);
  });
  /* Mine: 8 pads. Empty: a tap adds a sound; full: a tap plays, holding
     opens its card. */
  const mine = musEl('div', 'mus-mine mus-keep');
  mine.id = 'musMine';
  const grid = musEl('div', 'mine-grid');
  for (let i = 0; i < MUS_PADS; i++) {
    const b = musEl('button', 'mine-pad');
    b.type = 'button';
    const ic = musEl('i'); ic.setAttribute('aria-hidden', 'true');
    b.append(ic, musEl('b'), musEl('small'));
    let holdT = 0;
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!musPads[i]) { mineSheetOpen(i); return; }
      mineHit(i, b);
      clearTimeout(holdT);
      holdT = setTimeout(() => { buzz(12); mineSheetOpen(i); }, 550);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => clearTimeout(holdT)));
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (musPads[i]) mineHit(i, b); else mineSheetOpen(i); } });
    b.addEventListener('contextmenu', e => e.preventDefault());
    grid.append(b);
  }
  const tips = musEl('ul', 'icon-list mine-tips');
  tips.innerHTML = '<li><span class="ic" aria-hidden="true">🎙️</span><span>Tap a pad, hold Record, make any sound</span></li>' +
    '<li><span class="ic" aria-hidden="true">📁</span><span>Or pick a file: MP3, M4A, WAV, OGG</span></li>' +
    '<li class="mine-mix"><span class="ic" aria-hidden="true">🎛️</span><span>Mixer? Plug it in by USB-C</span></li>' +
    '<li class="mine-gift" hidden><span class="ic" aria-hidden="true">🎁</span><span></span></li>';
  mine.append(grid, tips);
  const lane = $('songLane');
  pane.insertBefore(fun, lane || null);
  pane.insertBefore(mine, lane || null);
  if (lane) lane.classList.add('mus-keep');
  /* The pad's card. */
  const sh = musEl('div', 'sheet pad-sheet');
  sh.id = 'padSheet';
  sh.hidden = true;
  sh.innerHTML =
    '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="Sound pad">' +
    '<div class="pad-head"><span class="pad-icon" id="padIcon" aria-hidden="true"></span>' +
    '<div class="pad-t"><b id="padTitle"></b><small id="padSub"></small></div>' +
    '<button class="icon-btn" id="padClose" aria-label="Close">&times;</button></div>' +
    '<button type="button" class="pad-big rec" id="padRec"><span id="padRecTxt">🎙️ Hold to record</span><i class="pad-lvl" id="padLvl"></i></button>' +
    '<label class="pad-big"><span aria-hidden="true">📁</span>Pick a file<input type="file" id="padFile" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" aria-label="Pick a sound file"></label>' +
    '<div class="pad-row" id="padHas" hidden><button type="button" id="padPlay">▶ Play</button><button type="button" id="padShareBtn" aria-expanded="false">📤 Share</button><button type="button" class="del" id="padDel">🗑 Remove</button></div>' +
    '<div class="pad-share" id="padShare" hidden></div>' +
    '<div class="pad-gifts" id="padGifts" hidden><b>🎁 From your friends</b><div class="pad-gl" id="padGiftList"></div></div>' +
    '<p class="pad-say" id="padSay" aria-live="polite"></p>' +
    '<ul class="icon-list pad-tips"><li><span class="ic" aria-hidden="true">⏱️</span><span>Up to ' + MUS_MAX_S + ' s · silence at the ends is cut</span></li>' +
    '<li><span class="ic" aria-hidden="true">🎛️</span><span>Mixer: plug it in by USB-C, then hold Record</span></li>' +
    '<li><span class="ic" aria-hidden="true">📤</span><span>Share it any time; it can wait for your next call</span></li></ul></div>';
  document.body.append(sh);
  sh.addEventListener('click', e => { if (e.target === sh && Date.now() - Number(sh.dataset.at || 0) > 450) mineSheetOpen(-1); });
  $('padClose').onclick = () => mineSheetOpen(-1);
  const pr = $('padRec');
  pr.addEventListener('pointerdown', mineRecDown);
  pr.addEventListener('pointerup', mineRecUp);
  pr.addEventListener('pointercancel', mineRecUp);
  pr.addEventListener('contextmenu', e => e.preventDefault());
  $('padFile').addEventListener('change', minePickFile);
  $('padPlay').onclick = () => { if (mineSlot >= 0) mineHit(mineSlot); };
  $('padDel').onclick = mineRemove;
  $('padShareBtn').onclick = () => padShareOpen(!padSharing);
  mine.querySelector('.mine-gift').onclick = () => mineSheetOpen(Math.max(0, musPads.findIndex(p => !p)));
  for (let i = 0; i < MUS_PADS; i++) musPads[i] = musPads[i] || null;
  musTabSet(musTab);
  loopPaint();
  minePaint();
  musDbLoad();
  musGiftLoad();
  loopSavedLoad();
}
setTimeout(musInit, 0);
/* The loop and the sounds from the others end with the call. */
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) musCallEnd(); });

/* ----- Sharing a pad at any time (owner, 28 December: "make recorded pads shareable even
   the dedicated window to share is expired") -----
   Out: a pad's card, Share. Everyone in this call gets it now; a friend or a group not in
   this call gets it the next time you link up, each person once, however long that takes
   (padOut, with its own copy, so the pad may change or go meanwhile). Or as a sound file.
   In: a sound someone shared, or played on a pad, waits in musGifts after the call too,
   until it is kept or thrown away.
     padgift {h, nm, by}: "I have this for you"   sndwant {h}: "send it"   padgot {h}: "I have it"
   Both live in IndexedDB girgir-sounds, store `gifts`: "in:<hash>" and "out:<hash>". */
var GIFT_MAX = 16, padOut = new Map(), giftWait = new Map(), padSaid = new Map(), padSharing = false;
function musGiftDb(mode, fn) {
  return musDb().then(db => new Promise(res => {
    const tx = db.transaction('gifts', mode), q = fn(tx.objectStore('gifts'));
    tx.oncomplete = () => res(q && q.result);
    tx.onerror = tx.onabort = () => res(null);
  })).catch(() => null);
}
function musGiftLoad() {
  return musDb().then(db => {
    const q = db.transaction('gifts').objectStore('gifts').openCursor();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) { minePaint(); mineSheetPaint(); joinedExtras().forEach(padOutGo); return; }
      const [dir, h] = String(c.key).split(':'), v = c.value;
      if (/^[0-9a-f]{16}$/.test(h) && v && typeof v.b64 === 'string') {
        const o = { nm: String(v.nm || 'Sound').slice(0, 14), by: String(v.by || '').slice(0, 24), secs: Number(v.secs) || 0, at: Number(v.at) || 0 };
        if (dir === 'in' && !musGifts.has(h)) musGifts.set(h, Object.assign(o, { g: !!v.g }));
        if (dir === 'out' && !padOut.has(h)) padOut.set(h, Object.assign(o, { to: v.to || {} }));
      }
      c.continue();
    };
  }).catch(() => {});
}
/* ---- in ---- */
function giftAdd(h, nm, by, b64, r, g) {
  if (!b64 || musPads.some(p => p && p.h === h)) return;
  const old = musGifts.get(h), secs = Math.round(Math.floor(b64.length * 3 / 4) / (r || MUS_RATE) * 10) / 10;
  const o = { nm: nm || 'Sound', by: by || '', secs, at: Date.now(), g: !!(g || (old && old.g)) };
  musGifts.set(h, o);
  musGiftDb('readwrite', s => s.put(Object.assign({ b64, r: r || MUS_RATE }, o), 'in:' + h));
  /* Full: what was only played goes first, then the oldest. */
  if (musGifts.size > GIFT_MAX) {
    const k = [...musGifts].filter(e => e[0] !== h).sort((a, b) => a[1].g - b[1].g || a[1].at - b[1].at)[0][0];
    giftDrop(k);
  }
  minePaint();
  mineSheetPaint();
}
function giftDrop(h) {
  musGifts.delete(h);
  musGiftDb('readwrite', s => s.delete('in:' + h));
  minePaint();
  mineSheetPaint();
}
async function giftSound(h) {
  if (musSnd.has(h)) return true;
  const v = await musGiftDb('readonly', s => s.get('in:' + h));
  if (!v || typeof v.b64 !== 'string') return false;
  musKeep(h, v.b64, v.r || MUS_RATE, false);
  return true;
}
function giftTell(o) { buzz(12); toast('\u{1F381} ' + (o.by || 'A friend') + ' sent you ' + o.nm + '. It is in Music, Mine', 3500); }
function giftIn(m, cid) {
  const h = String(m.h || '');
  if (!/^[0-9a-f]{16}$/.test(h)) return;
  const o = { nm: cleanText(String(m.nm || '')).trim().slice(0, 14) || 'Sound', by: cleanText(String(m.by || '')).trim().slice(0, 24), cid, n: 0 }, had = musGifts.get(h);
  if (musPads.some(p => p && p.h === h)) { giftSay(cid, { t: 'padgot', h }); return; }
  if (had) {
    giftSay(cid, { t: 'padgot', h });
    if (!had.g) giftSound(h).then(ok => { const e = musSnd.get(h); if (ok && e) { giftAdd(h, o.nm, o.by, e.b64, e.r, true); giftTell(o); } });
    return;
  }
  const e = musSnd.get(h);
  if (e && e.b64) { giftAdd(h, o.nm, o.by, e.b64, e.r, true); giftSay(cid, { t: 'padgot', h }); giftTell(o); return; }
  if (giftWait.has(h) || giftWait.size > 20) return;
  giftWait.set(h, o);
  giftAsk(h);
}
function giftSay(cid, o) { if (!reactTo(cid, o)) sendAll(o); }
/* Asks for it, and again if it stops half way. */
function giftAsk(h) {
  const o = giftWait.get(h);
  if (!o) return;
  if (!anyLinkOpen() || o.n > 5) { giftWait.delete(h); return; }
  const p = musParts.get(h), got = p ? p.got : 0;
  if (!p || got === o.got) { o.n++; giftSay(o.cid, { t: 'sndwant', h }); }
  o.got = got;
  setTimeout(() => giftAsk(h), 11000);
}
/* A whole sound has arrived (from musMsg). */
function giftArrived(h, p, r) {
  const w = giftWait.get(h);
  giftWait.delete(h);
  if (!w && !p.nm) return;
  giftAdd(h, w ? w.nm : p.nm, w ? w.by : p.by, p.d.join(''), r, !!w);
  if (w) { giftSay(w.cid, { t: 'padgot', h }); giftTell(w); }
}
/* ---- out ---- */
async function padOutSound(h) {
  const e = musSnd.get(h);
  if (e && e.own) return true;
  if (!padOut.has(h)) return false;
  const v = await musGiftDb('readonly', s => s.get('out:' + h));
  if (!v || typeof v.b64 !== 'string') return false;
  musKeep(h, v.b64, v.r || MUS_RATE, true);
  return true;
}
async function padOutSave(h) {
  const o = padOut.get(h), e = musSnd.get(h);
  if (!o || !Object.keys(o.to).length) { padOut.delete(h); await musGiftDb('readwrite', s => s.delete('out:' + h)); musGc(); return true; }
  let b64 = e && e.b64, r = e && e.r;
  if (!b64) { const v = await musGiftDb('readonly', s => s.get('out:' + h)); if (!v) return false; b64 = v.b64; r = v.r; }
  return (await musGiftDb('readwrite', s => s.put(Object.assign({ b64, r }, o), 'out:' + h))) !== null;
}
/* What waits for this person, a moment after linking so the voice comes first. */
function padOutGo(x) {
}
/* They have it. */
function padGot(m, cid) {
  const h = String(m.h || ''), o = padOut.get(h);
  if (padSaid.has(h + '|*')) padSaid.set(h + '|*', 'sent');
  padSharePaint();
}
function padCallEnd() {
  padOut.forEach((o, h) => { if (o.star) { delete o.to[o.star]; delete o.star; padOutSave(h); } });
}
/* Everyone the pad can go to: this call first. */
function padTargets() {
  const l = [];
  if (anyLinkOpen() && !gdInGroup()) l.unshift({ key: '*', name: 'Everyone here', ic: '\u{1F4E2}', now: true });
  return l;
}
async function padShareTo(key) {
  const p = musPads[mineSlot];
  if (!p) return;
  buzz(10);
  if (key === '*') {
    padSaid.set(p.h + '|*', 'now');
    sendAll({ t: 'padgift', h: p.h, nm: p.name, by: String(myName || '').slice(0, 24) });
    padSharePaint();
    return;
  }
  padSharePaint();
}
/* A plain WAV: any app plays it, and Pick a file on another phone takes it. */
function padWav(h) {
  const e = musSnd.get(h);
  if (!e || !e.b64) return null;
  const s = atob(e.b64), n = s.length, sr = e.r || MUS_RATE, v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(MU_TAB[s.charCodeAt(i)] * 32768))), true);
  return new Blob([v], { type: 'audio/wav' });
}
async function padShareFile() {
  const p = musPads[mineSlot], blob = p && padWav(p.h);
  if (!blob) return;
  const name = (p.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'Sound') + '.wav', f = new File([blob], name, { type: 'audio/wav' });
  if (!saverPlugin() && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: p.name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  saveBlob(blob, name);
}
function padShareOpen(on) {
  padSharing = !!on;
  $('padSheet').querySelector('.sheet-card').classList.toggle('sharing', padSharing);
  $('padShareBtn').setAttribute('aria-expanded', String(padSharing));
  $('padSay').textContent = '';
  padSharePaint();
}
function padSharePaint() {
  const box = $('padShare'), p = musPads[mineSlot];
  if (!box) return;
  box.hidden = !padSharing || !p;
  if (box.hidden) return;
  box.textContent = '';
  const row = (ic, name, small, go, cls) => {
    const b = musEl('button', 'pad-to' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    b.append(musEl('span', 'pad-to-ic', ic), musEl('b', '', name), musEl('small', '', small));
    b.onclick = go;
    box.append(b);
  };
  padTargets().forEach(t => {
    const o = padOut.get(p.h), waits = !!(o && o.to[t.key] && o.star !== t.key), s = padSaid.get(p.h + '|' + t.key);
    const now = t.now && (waits || s === 'now') && s !== 'sent';
    row(t.ic, t.name, s === 'sent' && !waits ? '\u2713 Sent' : now ? 'Sending\u2026' : waits ? s === 'sent' ? '\u2713 Some have it' : '\u{1F552} Next call' : t.now ? 'In this call' : 'Send', () => padShareTo(t.key), s === 'sent' && !waits ? 'ok' : waits ? 'wait' : '');
  });
  row('\u{1F4C1}', 'As a sound file', saverPlugin() ? 'Save' : 'Other apps', padShareFile);
}
/* ----- The metronome (owner, 3 December: "can the metronome be
   controlled?") -----
   Behind 🎛️ on the loop card (owner, 26 December: less technical): the speed
   slider, 👏 Tap the speed and 🔔 Tick-tock (clicking all the time); its ⚙️
   opens this card: SPEED, BEATS per bar 2 3 4 6 (the loud click), LOUDNESS,
   Click while recording. The speed is the loop's, shared with everyone, and
   so are the beats per bar; the clicks are this phone's only. The count of 4
   before a take always clicks. Kept in `girgir-metro` {vol, bar, rec};
   the 🔔 itself is not kept (it stops when the call ends). */
var metro = null, metroOn = false, metroTaps = [], metroAt = 0, metroAsk = null, metroAway = 0, metroAwaySaid = false;
function metroGet() {
  if (metro) return metro;
  let v = {};
  try { v = JSON.parse(prefGet('girgir-metro', '{}')) || {}; } catch (e) {}
  metro = {
    vol: Number.isFinite(v.vol) ? Math.max(0, Math.min(100, v.vol)) : 60,
    bar: [2, 3, 4, 6].includes(v.bar) ? v.bar : 4,
    rec: v.rec !== false
  };
  return metro;
}
function metroSave() { prefSet('girgir-metro', JSON.stringify(metroGet())); }
/* Beats per bar are shared like the speed (in the loop message), so everyone's
   loud click lands together; this phone's last choice starts each call. */
function metroBar() { return loopS.bar || metroGet().bar; }
function metroGain() { return Math.max(0.001, metroGet().vol / 60); }
/* Does a beat at time tt click, and is it the loud one? */
function metroClickAt(tt, j) {
  const m = metroGet();
  const counting = !!(loopRec && loopClk && tt >= loopClk.from - 1e-4 && tt < loopRec.start - 1e-4);
  const inTake = !!(loopClk && !counting && tt >= loopClk.from - 1e-4 && tt < loopClk.to - 1e-4);
  if (!(counting || metroOn || (inTake && m.rec))) return null;
  const bar = counting ? 4 : metroBar();
  return ((j % bar) + bar) % bar === 0;
}
function metroToggle() {
  const ctx = audio();
  if (!ctx) return;
  metroOn = !metroOn;
  metroAt = Date.now(); metroAway = 0;
  if (!metroOn) metroAskClose();
  buzz(8);
  if (metroOn && !loopS.run && !loopRec) { loopT0 = ctx.currentTime + 0.08; loopSf = ctx.currentTime; }
  loopTimerSet();
  metroPaint();
  loopPaint();
}
/* A new speed, keeping where the beat is. */
function loopBpmSet(nb, send) {
  nb = Math.max(40, Math.min(200, Math.round(nb)));
  if (nb === loopS.bpm) return true;
  if (loopRec) { loopSay('Finish recording first'); return false; }
  const ctx = audio();
  if (ctx && (loopS.run || metroOn)) {
    const now = ctx.currentTime, beats = (now - loopT0) / loopB();
    loopT0 = now - beats * 60 / nb; loopSf = now;
  }
  loopS.bpm = nb;
  metroAt = Date.now();
  if (send) loopSend();
  loopPaint();
  metroPaint();
  return true;
}
function metroTap() {
  const ctx = audio(), now = Date.now();
  if (metroTaps.length && now - metroTaps[metroTaps.length - 1] > 2000) metroTaps = [];
  metroTaps.push(now);
  if (metroTaps.length > 5) metroTaps.shift();
  buzz(10);
  if (ctx) loopClick(ctx.currentTime + 0.005, metroTaps.length === 1);
  if (metroTaps.length < 2) { metroPaint(); return; }
  const gaps = metroTaps.slice(1).map((t, i) => t - metroTaps[i]);
  loopBpmSet(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length), true);
}
function metroPaint() {
  const c = document.querySelector('.lp-metrocard');
  if (!c) return;
  const m = metroGet();
  c.querySelector('.mc-bpm').textContent = String(loopS.bpm);
  c.querySelectorAll('[data-a^="b:"]').forEach(b => b.classList.toggle('on', b.dataset.a === 'b:' + metroBar()));
  const r = c.querySelector('[data-a="rec"]');
  r.classList.toggle('on', m.rec); r.setAttribute('aria-pressed', String(m.rec));
  r.textContent = (m.rec ? '✓ ' : '') + 'While recording';
  const go = c.querySelector('[data-a="go"]');
  go.textContent = metroOn ? '■ Stop' : '🔔 All the time';
  go.classList.toggle('on', metroOn);
  const tp = c.querySelector('[data-a="tap"]');
  tp.textContent = metroTaps.length === 1 ? '🥁 Again…' : '🥁 Tap';
}
function metroOpen() {
  if (holdPanel && holdPanel.classList.contains('lp-metrocard')) { holdPickClose(); return; }
  holdPickClose();
  const card = $('loopCard');
  if (!card) return;
  metroTaps = [];
  const w = document.createElement('div');
  w.className = 'lp-metrocard';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Metronome');
  w.innerHTML =
    '<div class="mc-row"><i>SPEED</i><button type="button" data-a="-" aria-label="Slower">−</button><b class="mc-bpm"></b><button type="button" data-a="+" aria-label="Faster">+</button><button type="button" class="mc-tap" data-a="tap" aria-label="Tap in time to set the speed"></button></div>' +
    '<div class="mc-row"><i>BEATS</i>' + [2, 3, 4, 6].map(n => '<button type="button" class="mc-chip" data-a="b:' + n + '">' + n + '</button>').join('') + '</div>' +
    '<div class="mc-vol"></div>' +
    '<div class="mc-row mc-end"><button type="button" class="mc-chip mc-wide" data-a="rec" aria-label="Click while a take is recording"></button><button type="button" class="mc-chip mc-wide mc-go" data-a="go"></button></div>';
  w.querySelector('.mc-vol').append(smoothSlider('LOUDNESS', metroGet().vol, 100, v => { metroGet().vol = v; }, v => {
    metroGet().vol = v; metroSave();
    const ctx = audio(); if (ctx) loopClick(ctx.currentTime + 0.01, true);
  }, v => v ? v + '%' : 'Off'));
  w.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a || '', m = metroGet();
    metroAt = Date.now();
    if (a === '-' || a === '+') { buzz(6); loopBpmSet(loopS.bpm + (a === '+' ? 1 : -1), true); }
    else if (a === 'tap') metroTap();
    else if (a.startsWith('b:')) { buzz(6); m.bar = loopS.bar = Number(a.slice(2)); metroSave(); loopSend(); loopPaint(); }
    else if (a === 'rec') { buzz(6); m.rec = !m.rec; metroSave(); }
    else if (a === 'go') metroToggle();
    metroPaint();
  });
  card.append(w);
  const ch = card.querySelector('.lp-btns');
  if (ch) w.style.top = (ch.offsetTop + ch.offsetHeight + 6) + 'px';
  holdPanel = w;
  metroPaint();
  setTimeout(() => {
    const off = e => {
      if (holdPanel !== w) { document.removeEventListener('pointerdown', off, true); return; }
      if (w.contains(e.target)) return;
      document.removeEventListener('pointerdown', off, true);
      holdPickClose();
    };
    document.addEventListener('pointerdown', off, true);
  }, 0);
}
document.addEventListener('girgir:channel', ev => {
  if (!(ev.detail && ev.detail.up) && metroOn) metroStop();
});
/* The bell alone is this phone's own (owner, 3 December: "better put safe
   guards to save resources"): after LOOP_ASK_MS of bell alone (2 minutes
   with the battery saver) the same slim card asks, and no answer turns it
   off. Off screen nobody can answer: it stops after METRO_AWAY_MS. While
   the loop runs, the loop's own question covers it. */
function metroAskCheck() {
  if (!metroOn) return;
  const now = Date.now();
  if (loopS.run || loopRec) { metroAt = now; metroAway = 0; metroAskClose(); return; }
  if (document.hidden) {
    if (!metroAway) metroAway = now;
    else if (now - metroAway >= METRO_AWAY_MS) { metroStop(); metroAwaySaid = true; }
    return;
  }
  metroAway = 0;
  if (!metroAt) metroAt = now;
  if (metroAsk || loopAsk || timedNow) return;
  const idle = now - metroAt;
  if (idle < (saverOn ? METRO_ASK_SAVER_MS : LOOP_ASK_MS)) return;
  const mins = Math.max(1, Math.round(idle / 60000));
  const p = timedCard('Still ticking?', 'Tick-tock has played ' + mins + (mins === 1 ? ' minute' : ' minutes') + '. It stops unless you keep it.',
    [{ label: '🔔 Keep going', value: 'keep', primary: true }, { label: '⏹ Stop', value: 'stop' }], 12000, 'stop', true);
  metroAsk = timedNow;
  p.then(v => {
    metroAsk = null;
    if (v === 'later' || !metroOn) return;
    if (v === 'keep') { metroAt = Date.now(); return; }
    metroStop();
    loopSay('🔔 Tick-tock stopped');
  });
}
function metroAskClose() { const a = metroAsk; metroAsk = null; if (a && timedNow === a) a.done('later'); }
function metroStop() {
  metroAskClose();
  if (!metroOn) return;
  metroOn = false;
  metroAway = 0;
  loopTimerSet();
  metroPaint();
  loopPaint();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !metroAwaySaid) return;
  metroAwaySaid = false;
  loopSay('🔔 Tick-tock stopped while you were away');
});

/* ----- The pad: strike, hold, let go (Wi-Fi 0.95, 5G 0.42) ----- */
/* How fast a held pad repeats, in ms (0: it does not). */
function instRollMs(kind, n, art) {
  if (kind === 'drums' && art >= 5) return { 6: 90, 8: 85, 9: 100, 11: 190 }[art] || 0;
  if (kind === 'marimba') return 85;
  if (kind === 'cowbell') return 130;
  if (kind === 'clap') return n === 0 ? 380 : n === 5 ? 200 : n === 3 ? 150 : 260;
  if (kind === 'drums') return n >= 4 ? 105 : n >= 2 ? 62 : 0;
  return 0;
}
/* The zone a note lives in (top = highest), for its animation. */
function padZone(kind, n) {
  const pz = ui.ping.querySelector('.pz');
  if (!pz || !pz.children.length) return null;
  const zones = pz.children.length;
  const fromBottom = zones === 3 ? Math.floor(n / 2) : n;
  return pz.children[zones - 1 - fromBottom] || null;
}
/* What a strike looks like: the key goes down, the string shakes, the bar
   bounces, the drum skin gives, the cowbell rattles; and a mark where the
   finger landed. */
function padHit(h, x, y) {
  const z = h.zone;
  if (z) { z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit'); }
  if (h.kind === 'cowbell') { ui.ping.classList.remove('shake'); void ui.ping.offsetWidth; ui.ping.classList.add('shake'); }
  if (typeof x === 'number') {
    const s = document.createElement('span');
    s.className = 'pad-spark k-' + h.kind;
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    ui.ping.append(s);
    setTimeout(() => s.remove(), 600);
  }
}
const padHolds = new Map();
function padStrike(pid, n, x, y, vel, art) {
  const kind = pingKind;
  vel = Math.max(0.25, Math.min(1.5, Number(vel) || 1));
  const v2 = Math.round(vel * 100) / 100;
  touchBuzz(vel);
  const h = { kind, n, zone: padZone(kind, n), roll: 0 };
  const linked = anyLinkOpen();
  if (INST_SUSTAIN[kind]) {
    h.id = Math.random().toString(36).slice(2, 10);
    const semi = instSemi(kind, n);
    const pm = kind === 'guitar' ? guitarTuneGet().mute : kind === 'trumpet' && tpMute;
    if (semi !== null) {
      const gt = kind === 'guitar' ? guitarTuneGet().tone : '';
      h.handle = playInstrument(kind, n, 'You', true, semi, { hold: true, mute: pm, vel, tone: gt });
      const m = { t: 'note', k: kind, n, id: h.id, hold: 1 };
      if (semi !== undefined) m.s = semi;
      if (v2 !== 1) m.v = v2;
      if (pm) m.pm = 1;
      if (gt && gt !== 'wood') m.g = gt;
      if (linked) sendAll(m);
    }
  } else {
    h.one = (nn, a, v, who) => {
      playInstrument(kind, nn, who, true, a, { vel: v });
      if (!anyLinkOpen()) return;
      const m = { t: 'note', k: kind, n: nn };
      if (a !== undefined) m.s = a;
      if (v !== 1) m.v = Math.round(v * 100) / 100;
      sendAll(m);
    };
    h.one(n, art, v2, 'You');
  }
  noteGlow('', kind, true);
  pingRipple('note');
  if (h.zone) h.zone.classList.add('held');
  padHit(h, x, y);
  /* The hi-hat opens while it is held, and shuts when let go. */
  if (kind === 'drums' && art === 5) h.roll = setTimeout(() => { h.open = true; h.one(4, 7, 0.9 * vel); padHat(true); }, 260);
  const every = instRollMs(kind, n, art);
  if (kind === 'clap' && n === 3) {
    /* The crowd held: real applause, kept going until let go. */
    h.roll = setTimeout(() => {
      let i = 0;
      const go = () => {
        funPlay('clap');
        if (anyLinkOpen()) sendAll({ t: 'fx', id: 'clap' });
        loopRecEv({ k: 'f', id: 'clap' });
      };
      go();
      h.roll = setInterval(() => {
        if (++i * every > INST_HOLD_MAX * 1000) { padRelease(pid); return; }
        if (i % 13 === 0) go();
        padAgain(h);
        padHit(h);
      }, every);
    }, 280);
  } else if (every) {
    /* Held past a quick tap: a roll, softer strokes so it stays even. */
    h.roll = setTimeout(() => {
      let i = 0;
      h.roll = setInterval(() => {
        if (++i * every > INST_HOLD_MAX * 1000) { padRelease(pid); return; }
        h.one(n, art, (0.7 + (i % 2) * 0.15) * vel);
        padAgain(h);
        padHit(h);
      }, every);
    }, 280);
  }
  padHolds.set(pid, h);
}
function padHat(open) { const z = document.querySelector('#musicPad > i[data-n="5"]'); if (z) z.classList.toggle('open', open); }
/* A roll shows on the Music pad too. */
function padAgain(h) {
  const z = h.mz;
  if (!z || !z.isConnected) return;
  z.classList.remove('hit'); void z.offsetWidth; z.classList.add('hit');
}
function padRelease(pid) {
  const h = padHolds.get(pid);
  if (!h) return;
  padHolds.delete(pid);
  clearTimeout(h.roll); clearInterval(h.roll);
  if (h.open) { h.one(5, 5, 0.45); padHat(false); }
  if (h.handle && h.kind === 'piano' && pianoPedal) {
    pedalNotes.push(h);
    while (pedalNotes.length > 16) noteEnd(pedalNotes.shift());
  } else noteEnd(h);
  if (h.zone) h.zone.classList.remove('held');
  ui.ping.classList.remove('shake');
}
/* Bend a held note by semitones (guitar along the string, trumpet up or
   down); the others get it as `nbend`, at most every 60 ms and the last. */
function padBend(pid, b) {
  const h = padHolds.get(pid);
  if (!h || !h.handle || !h.handle.bend) return;
  b = Math.round(b * 20) / 20;
  if (b === (h.bend || 0)) return;
  h.bend = b;
  h.handle.bend(b);
  if (!h.id || !anyLinkOpen()) return;
  const send = () => { h.bendT = 0; sendAll({ t: 'nbend', id: h.id, b: h.bend }); h.bendAt = Date.now(); };
  if (Date.now() - (h.bendAt || 0) >= 60) send();
  else if (!h.bendT) h.bendT = setTimeout(send, 60);
}
function noteBend(m) {
  const hd = heldIn.get(String(m.id || '').slice(0, 24));
  if (hd && hd.bend) hd.bend(Math.max(-3, Math.min(3, Number(m.b) || 0)));
}
/* Held notes from the others, until their release (or 8 s). */
const heldIn = new Map();
function noteIn(m, who, cid) {
  const kind = String(m.k || '');
  const semi = typeof m.s === 'number' ? m.s : undefined;
  const hold = !!m.hold && typeof m.id === 'string' && !!INST_SUSTAIN[kind];
  const vel = Math.max(0.25, Math.min(1.5, Number(m.v) || 1));
  /* From React (`rx`): only heard, it is no playing along; the first one shows. */
  if (m.rx) { who = undefined; if (m.rx === 1 && cid) bandGrow(cid, false, pingKindInfo(kind).face, NOTE_COLORS[kind]); }
  const hd = playInstrument(kind, Number(m.n) || 0, who, false, semi, { hold, mute: !!m.pm, vel, tone: m.g, by: 'f' + who });
  if (!hold || !hd) return;
  const id = m.id.slice(0, 24);
  const old = heldIn.get(id);
  if (old) old.release();
  heldIn.set(id, hd);
  setTimeout(() => { if (heldIn.get(id) === hd) { hd.release(); heldIn.delete(id); } }, INST_HOLD_MAX * 1000);
}
function noteOff(m) {
  const id = String(m.id || '').slice(0, 24);
  const hd = heldIn.get(id);
  if (hd) { hd.release(); heldIn.delete(id); }
}
/* A ring that spreads out from Ping on each tap and note, outside the
   button where a thumb does not hide it. */
function pingRipple(cls) {
  const w = ui.ping.parentNode;
  if (!w) return;
  const r = document.createElement('span');
  r.className = 'ping-ripple' + (cls ? ' ' + cls : '');
  w.append(r);
  setTimeout(() => r.remove(), 700);
}


/* ----- Tap, or hold and slide (Wi-Fi 0.91, 5G 0.38) -----
   The voice button and ♫ work the same way: a tap does the quick thing (the
   next voice; the instrument list), and holding a moment - or sliding off
   the button straight away - opens a strip of every choice above it. Slide
   the finger onto one and let go to pick it. Let go without sliding and the
   strip stays, to tap a choice; a tap anywhere else closes it. */
var holdPanel = null;
function holdPickClose() {
  if (!holdPanel) return false;
  const mix = holdPanel.classList.contains('lp-mixcard'), after = holdPanel.closed;
  holdPanel.remove();
  holdPanel = null;
  holdSayOff();
  if (after) after();
  if (mix) loopPaint();
  return true;
}
/* Hold hints (Wi-Fi 0.99, 5G 0.46): a button that does more when held has a
   small hold mark at its corner; pressing it, a ring fills round it until
   its choices open, so holding is something you can see coming. The mark
   pulses at the first few calls. */
function holdMark(btn) {
  btn.classList.add('hold-hint');
  if (btn.querySelector('.hold-mark')) return;
  const m = document.createElement('span');
  m.className = 'hold-mark';
  m.setAttribute('aria-hidden', 'true');
  m.innerHTML = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.4" class="solid"/><path d="M8 2.2a5.8 5.8 0 1 1-5.8 5.8"/></svg>';
  btn.append(m);
}
document.addEventListener('girgir:channel', ev => {
  if (!(ev.detail && ev.detail.up)) return;
  const n = Number(prefGet('girgir-holdhint', '0')) || 0;
  if (n >= 5) return;
  prefSet('girgir-holdhint', String(n + 1));
  document.body.classList.add('hold-teach');
  setTimeout(() => document.body.classList.remove('hold-teach'), 5000);
});
function holdPick(btn, opts) {
  if (!btn) return;
  if (!opts.plain) holdMark(btn);
  let timer = 0, hot = null, sx = 0, sy = 0, down = false, opened = false;
  const open = () => {
    btn.classList.remove('hold-charging');
    holdPickClose();
    opened = true;
    const p = document.createElement('div');
    p.className = 'hold-pick';
    p.setAttribute('role', 'listbox');
    p.setAttribute('aria-label', opts.label);
    if (opts.title) p.dataset.title = opts.title;
    opts.items().forEach(it => {
      const c = document.createElement('button');
      c.className = 'hp-it' + (it.id === opts.current() ? ' cur' : '') + (it.off ? ' off' : '');
      c.dataset.id = it.id;
      c.setAttribute('role', 'option');
      c.innerHTML = '<i>' + it.face + '</i><b></b>';
      c.querySelector('b').textContent = it.name;
      c.onclick = ev => { ev.stopPropagation(); holdPickClose(); opts.pick(it.id); };
      p.append(c);
    });
    document.body.append(p);
    holdPanel = p;
    const r = btn.getBoundingClientRect();
    const pw = p.offsetWidth, ph = p.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
    let y = r.top - ph - 12;
    if (y < 8) y = Math.min(innerHeight - ph - 8, r.bottom + 12);
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    buzz(10);
  };
  const over = e => {
    if (!holdPanel) return;
    let best = null;
    [...holdPanel.children].forEach(c => {
      const q = c.getBoundingClientRect();
      const inside = e.clientX >= q.left - 3 && e.clientX <= q.right + 3 && e.clientY >= q.top - 3 && e.clientY <= q.bottom + 3;
      c.classList.toggle('hot', inside);
      if (inside) best = c;
    });
    if (best !== hot) {
      hot = best;
      if (hot) { buzz(5); holdSay(btn, hot.querySelector('i').innerHTML, hot.querySelector('b').textContent, '', holdPanel); } else holdSayOff();
    }
  };
  btn.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    if (opts.skip && e.target.closest && e.target.closest(opts.skip)) return;
    down = true; opened = false; hot = null;
    sx = e.clientX; sy = e.clientY;
    if (holdPanel) { holdPickClose(); opened = true; return; }
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    clearTimeout(timer);
    if (!opts.plain) { btn.classList.remove('hold-charging'); void btn.offsetWidth; btn.classList.add('hold-charging'); }
    timer = setTimeout(open, 330);
  });
  btn.addEventListener('pointermove', e => {
    if (!down) return;
    if (!opened && Math.hypot(e.clientX - sx, e.clientY - sy) > 16) { clearTimeout(timer); open(); }
    over(e);
  });
  btn.addEventListener('pointerup', e => {
    btn.classList.remove('hold-charging');
    if (!down) return;
    down = false;
    clearTimeout(timer);
    /* A press that opened the strip must not also count as a tap (the click
       that follows is ignored for a moment: see heldAt). */
    if (opened || holdPanel) btn.dataset.heldAt = String(Date.now());
    if (holdPanel) {
      over(e);
      const id = hot && hot.dataset.id;
      if (id) { holdPickClose(); opts.pick(id); }
      holdSayOff();
      /* Let go without a choice: the strip stays for a tap. */
    } else if (!opened) opts.tap(open);
  });
  btn.addEventListener('pointercancel', () => { down = false; clearTimeout(timer); btn.classList.remove('hold-charging'); holdSayOff(); });
  btn.addEventListener('contextmenu', e => e.preventDefault());
  /* A keyboard or screen reader "click" has no pointer: the tap. */
  btn.addEventListener('click', e => { if (e.detail === 0) opts.tap(open); });
}
document.addEventListener('pointerdown', e => {
  /* A panel may name what else it listens to (keepFor): the loop lanes pick
     for the join / mix card. */
  if (holdPanel && !holdPanel.contains(e.target) && !(holdPanel.keepFor && e.target.closest && e.target.closest(holdPanel.keepFor))) setTimeout(holdPickClose, 0);
}, true);

holdPick(ui.voice, {
  label: 'Voices',
  items: () => VOICES.map(v => ({ id: v.id, face: v.face, name: v.id === 'off' ? 'normal' : v.name, off: !!fxBlock && v.id !== 'off' })),
  current: () => voice,
  tap: cycleVoice,
  pick: id => setVoice(id)
});
/* ----- React: one key, one window (owner, 28 December) -----
   "Only one react button, that pops up a window for visual, sound and both
   together". Emoji grow out of the avatar that sent them, in the band; sounds
   are this phone's recordings (Music, Mine), an instrument's few notes or a fun
   one. Both keeps a pair, ready to go again. The window stays for the next one:
   the key, a tap on the list behind it or Back closes it. */
var rxTab = prefGet('girgir-react-tab', 'see'), funKey = prefGet('girgir-fun-key', 'horn'), reactKey = prefGet('girgir-react-key', '\u{1F602}');
/* [note, when (ms)] for each instrument. */
const RX_TONES = {
  piano: [[0, 0], [2, 110], [3, 220], [5, 330]], guitar: [[0, 0], [1, 45], [2, 90], [3, 135], [5, 180]], marimba: [[5, 0], [3, 110], [2, 220], [5, 360]], trumpet: [[0, 0], [2, 160], [5, 320]],
  drums: [[0, 0], [5, 130], [3, 260], [3, 350], [0, 470]], clap: [[4, 0], [4, 170], [4, 340]], cowbell: [[3, 0], [3, 160], [5, 320]]
};
function soundList() {
  /* People's own recordings first (owner, 28 December: "these should be handy"). */
  return musPads.map((p, i) => p && { id: 'm:' + p.h, face: '<span class="pd" style="--c:' + MUS_PAD_COLORS[i] + '">\u266A</span>', name: p.name, pad: i, k: 'mine' }).filter(Boolean)
    .concat(Object.keys(RX_TONES).map(id => ({ id: 'i:' + id, face: pingKindInfo(id).face, name: pingKindInfo(id).name, k: 'inst' })),
      FUN_SOUNDS.filter(f => !f.off).map(f => ({ id: f.id, face: f.face, name: f.name.toLowerCase(), k: 'fun' })));
}
const soundNow = () => { const l = soundList(); return l.find(f => f.id === funKey) || l.find(f => f.id === 'horn'); };
const reactNow = () => Math.max(0, REACTS.findIndex(r => r[0] === reactKey));
/* To everyone; `q`: an emoji goes with it. `here`: only to try it. */
function soundHit(s, q, here) {
  buzz(12);
  if (s.pad !== undefined) { if (here) musPlaySnd(musPads[s.pad].h); else mineHit(s.pad, null, q); return; }
  if (s.k !== 'inst') { if (here) funPlay(s.id); else funHit(s.id, null, q); return; }
  const kind = s.id.slice(2), ctx = musAudio(), t0 = ctx ? ctx.currentTime : 0, go = !here && anyLinkOpen() && gdMay('fx');
  RX_TONES[kind].forEach(([n, ms], i) => {
    if (ctx) playInstrument(kind, n, undefined, false, undefined, { at: t0 + ms / 1000 + 0.01, by: 'me' });
    if (go) setTimeout(() => sendAll({ t: 'note', k: kind, n, rx: i || q ? 2 : 1 }), ms);
  });
  if (here) return;
  noteGlow('', kind, true);
  if (!q) bandGrow('', true, s.face, NOTE_COLORS[kind]);
  eqMark('');
}
function rxOn() { const w = $('rxBox'); return !!w && !w.hidden; }
function rxOpen(on) {
  const w = $('rxBox'), b = $('btnReact');
  if (!w || !b || on === rxOn()) return;
  w.hidden = !on;
  b.setAttribute('aria-expanded', String(on));
  if (!on) { w.querySelector('.rx-body').innerHTML = ''; return; }
  buzz(10);
  if (document.activeElement === $('pulseIn')) $('pulseIn').blur();
  rxPaint(true);
  barAnim(w, [{ transform: 'translateY(16px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220);
}
function rxTile(face, name, label, fn, cls) {
  const b = wtMk('button', 'rx-t' + (cls || ''));
  b.type = 'button';
  const i = wtMk('i');
  i.setAttribute('aria-hidden', 'true');
  if (face[0] === '<') i.innerHTML = face; else i.textContent = face;
  b.append(i);
  if (name) b.append(wtMk('small', null, name));
  b.setAttribute('aria-label', label || name);
  b.onclick = () => { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); fn(); };
  return b;
}
/* Record one right here, or keep one a friend sent: both end on a free pad. */
function rxNew(h) {
  const free = musPads.findIndex(p => !p);
  if (free < 0) { toast('All 8 pads are full. Remove one in Music, Mine', 3000); return; }
  if (!h) { mineSheetOpen(free); mineForKey = true; return; }
  mineKeepGift(h, free).then(ok => { if (ok) { funKeySet('m:' + h); mineHit(free); } });
}
function funKeySet(id) { funKey = id; prefSet('girgir-fun-key', id); if (rxOn()) rxPaint(); }
function rxPaint(fresh) {
  const w = $('rxBox'), box = w.querySelector('.rx-body'), was = fresh ? {} : { t: box.scrollTop, l: [...box.querySelectorAll('.rx-strip')].map(s => s.scrollLeft) };
  if (!['see', 'hear', 'both'].includes(rxTab)) rxTab = 'see';
  w.dataset.tab = rxTab;
  w.querySelectorAll('.rx-tabs button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === rxTab)));
  box.innerHTML = '';
  const grid = (label, tiles) => { const g = wtMk('div', 'rx-grid'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); g.append(...tiles); return g; };
  if (rxTab === 'see') box.append(grid('Emoji', reactItems(true).map(r => rxTile(r.face, '', r.name, () => reactSend('*', Number(r.id)), ' big'))));
  else if (rxTab === 'hear') {
    const l = soundList(), of = k => l.filter(s => s.k === k).map(s => rxTile(s.face, s.name, '', () => soundHit(s)));
    [['Yours', [rxTile('\u{1F399}\uFE0F', 'record', 'Record a sound', () => rxNew(), ' new')].concat(of('mine'), mineGifts().slice(0, 4).map(g => rxTile('\u{1F381}', g.nm, 'Keep ' + g.nm + (g.by ? ' from ' + g.by : ''), () => rxNew(g.h), ' new')))], ['Instruments', of('inst')], ['Fun', of('fun')]]
      .forEach(([name, tiles]) => box.append(wtMk('b', 'rx-h', name), grid(name, tiles)));
  } else {
    const s = soundNow(), r = REACTS[reactNow()];
    const strip = (label, tiles) => { const g = wtMk('div', 'rx-strip'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); g.append(...tiles); return g; };
    const pick = (b, on) => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); return b; };
    const go = wtMk('button', 'rx-go');
    go.type = 'button';
    go.setAttribute('aria-label', 'Send ' + r[3] + ' with ' + s.name);
    const a = wtMk('i', null, r[0]), b = wtMk('i');
    if (s.face[0] === '<') b.innerHTML = s.face; else b.textContent = s.face;
    go.append(wtMk('span', null, 'Send'), a, b);
    go.onclick = () => { if (!reactSend('*', reactNow())) return; soundHit(soundNow(), true); [a, b].forEach(e => barAnim(e, [{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.35)' }, { transform: 'none' }], 420)); };
    box.append(strip('Emoji', reactItems(true).map(x => pick(rxTile(x.face, '', x.name, () => { reactKey = x.face; prefSet('girgir-react-key', reactKey); buzz(8); rxPaint(); }, ' big'), x.face === r[0]))),
      strip('Sound', soundList().map(x => pick(rxTile(x.face, x.name, '', () => { funKeySet(x.id); soundHit(x, false, true); }), x.id === s.id))), go);
    box.querySelectorAll('.rx-strip').forEach((g, i) => {
      if (was.l && was.l[i] !== undefined) { g.scrollLeft = was.l[i]; return; }
      const on = g.querySelector('[aria-checked="true"]');
      if (on) g.scrollLeft = on.offsetLeft - g.offsetLeft - g.clientWidth / 2 + on.offsetWidth / 2;
    });
  }
  box.scrollTop = was.t || 0;
}
(function rxInit() {
  const b = $('btnReact'), w = $('rxBox');
  if (!b || !w) return;
  b.innerHTML = barSvg('react') + '<span>React</span>';
  b.onclick = () => rxOpen(!rxOn());
  w.querySelectorAll('.rx-tabs button').forEach(t => { t.onclick = () => { rxTab = t.dataset.v; prefSet('girgir-react-tab', rxTab); buzz(8); rxPaint(true); }; });
  /* A tap on Pulse behind it closes it; the bar and the avatars keep working. */
  document.addEventListener('pointerdown', e => { if (rxOn() && e.target.closest && e.target.closest('#stage') && !e.target.closest('#rxBox, #btnReact')) rxOpen(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && rxOn() && (!$('padSheet') || $('padSheet').hidden)) { rxOpen(false); b.focus(); } });
  document.addEventListener('focusin', e => { if (e.target === $('pulseIn')) rxOpen(false); });
})();

/* ----- How strong the voice is: a ring around the voice button -----
   Drag along the ring (clockwise is stronger). Kept per voice on this
   phone; the middle is how the voice always sounded. Hidden for the
   straight voice, which has nothing to turn. */
const VR_START = 135, VR_SWEEP = 270;
function vrPoint(k, r) {
  const a = (VR_START + VR_SWEEP * k) * Math.PI / 180;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
}
function vrArc(r) {
  const [x0, y0] = vrPoint(0, r), [x1, y1] = vrPoint(1, r);
  return 'M' + x0.toFixed(2) + ' ' + y0.toFixed(2) + 'A' + r + ' ' + r + ' 0 1 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2);
}
var vring = null;
function makeVoiceRing() {
  const wrap = ui.voice && ui.voice.parentNode;
  if (!wrap || vring) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'vring');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('role', 'slider');
  svg.setAttribute('aria-label', 'How strong the voice is');
  svg.setAttribute('aria-valuemin', '0');
  svg.setAttribute('aria-valuemax', '100');
  svg.setAttribute('tabindex', '0');
  const d = vrArc(45);
  svg.innerHTML = '<path class="vr-track" d="' + d + '" pathLength="100"/>' +
    '<path class="vr-fill" d="' + d + '" pathLength="100"/>' +
    '<circle class="vr-knob" r="5.5"/>' +
    '<path class="vr-hit" d="' + d + '"/>';
  wrap.append(svg);
  vring = svg;
  const hit = svg.querySelector('.vr-hit');
  /* Wi-Fi 0.94 / 5G 0.41: the ring was hard to drag (a thin arc under the
     finger) and rebuilt the voice on every step, which crackled. Now pressing
     the ring opens a wide slider above the button: slide left and right
     along it, with the word and the ring following, and the voice is rebuilt
     once, when you let go. The slider stays for a moment to fine-tune. */
  let pop = null, popT = 0, dragging = false;
  const closePop = () => { clearTimeout(popT); if (pop) { pop.remove(); pop = null; } wrap.classList.remove('vr-drag'); updateVoiceBtn(); };
  const armClose = () => { clearTimeout(popT); popT = setTimeout(closePop, 2500); };
  const paintPop = () => {
    if (!pop) return;
    const k = voiceAmt(voice);
    pop.querySelector('input').value = String(Math.round(k * 100));
    pop.querySelector('input').style.setProperty('--pct', Math.round(k * 100) + '%');
    pop.querySelector('.vr-word').textContent = voiceStrengthWord(k);
  };
  const setK = k => {
    k = Math.round(Math.max(0, Math.min(1, k)) * 100) / 100;
    if (k === voiceAmt(voice)) return false;
    const step = Math.round(k * 10) !== Math.round(voiceAmt(voice) * 10);
    setVoiceAmt(voice, k);
    paintVoiceRing(); paintPop();
    if (step) buzz(3);
    return true;
  };
  const commit = () => setVoice(voice);
  const openPop = () => {
    if (pop) return pop;
    const v = VOICES.find(x => x.id === voice) || VOICES[0];
    pop = document.createElement('div');
    pop.className = 'vr-pop';
    pop.innerHTML = '<div class="vr-head"><i></i><b class="vr-word"></b></div>' +
      '<input type="range" class="slick" min="0" max="100" step="1" aria-label="How strong the voice is">' +
      '<div class="vr-ends"><span>subtle</span><span>max</span></div>';
    pop.querySelector('i').textContent = v.face + ' ' + v.name;
    document.body.append(pop);
    const r = wrap.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2)) + 'px';
    let y = r.top - ph - 10;
    if (y < 8) y = r.bottom + 10;
    pop.style.top = y + 'px';
    const inp = pop.querySelector('input');
    inp.addEventListener('input', () => { setK(Number(inp.value) / 100); armClose(); });
    inp.addEventListener('change', () => { commit(); armClose(); });
    pop.addEventListener('pointerdown', e => e.stopPropagation());
    wrap.classList.add('vr-drag');
    paintPop();
    return pop;
  };
  let sx = 0, k0 = 0;
  hit.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    dragging = true; sx = e.clientX; k0 = voiceAmt(voice);
    try { hit.setPointerCapture(e.pointerId); } catch (_) {}
    openPop(); clearTimeout(popT);
  });
  /* Slide anywhere: the slider follows the finger's sideways movement from
     where it started, so the first touch never jumps the value. */
  hit.addEventListener('pointermove', e => {
    if (!dragging || !pop) return;
    const w = pop.querySelector('input').getBoundingClientRect().width - 24;
    setK(k0 + (e.clientX - sx) / Math.max(1, w));
    holdSay(hit, voiceInfo(voice).face, voiceStrengthWord(voiceAmt(voice)), '', pop);
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    holdSayOff();
    commit();
    armClose();
  };
  hit.addEventListener('pointerup', end);
  hit.addEventListener('pointercancel', end);
  document.addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && e.target !== hit) closePop(); }, true);
  svg.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.1 : 0;
    if (!step) return;
    e.preventDefault();
    if (setK(voiceAmt(voice) + step)) commit();
  });
  vrClose = closePop;
}
var vrClose = null;
function paintVoiceRing() {
  makeVoiceRing();
  if (!vring) return;
  const on = voice !== 'off';
  vring.parentNode.classList.toggle('v-on', on);
  const k = voiceAmt(voice);
  vring.querySelector('.vr-fill').style.strokeDasharray = (k * 100).toFixed(1) + ' 100';
  const [x, y] = vrPoint(k, 45);
  const knob = vring.querySelector('.vr-knob');
  knob.setAttribute('cx', x.toFixed(2));
  knob.setAttribute('cy', y.toFixed(2));
  vring.setAttribute('aria-valuenow', String(Math.round(k * 100)));
  vring.setAttribute('aria-valuetext', voiceStrengthWord(k));
  if (vring.parentNode.classList.contains('vr-drag')) ui.voiceName.textContent = voiceStrengthWord(k);
}
function voiceStrengthWord(k) {
  return k < 0.2 ? 'subtle' : k < 0.4 ? 'light' : k < 0.6 ? 'medium' : k < 0.8 ? 'strong' : 'max';
}
paintVoiceRing();

vrReady = true;

ui.togHalf.onclick = () => {
  halfDuplex = !halfDuplex;
  ui.togHalf.setAttribute('aria-pressed', String(halfDuplex));
  syncDuck();
  save();
};
/* A cached index.html from an older version can be missing a control that the
   newer script wires up. Standing in for it keeps one absent node from
   aborting setup and leaving a dead screen. */
['vNet', 'btnRelink', 'sheet', 'btnSettings', 'btnSheetClose', 'micLvl', 'micVal',
  'togAwake', 'togBg', 'installBar', 'installText', 'btnInstall', 'btnInstallHide',
  'nameIn', 'labelYou', 'labelThem', 'routeRow', 'btnEarpiece', 'btnSpeaker',
  'resumeBar', 'resumeText', 'btnResume', 'btnResumeHide',
  'voice', 'voiceFace', 'voiceName', 'updateBar', 'updateText', 'btnUpdate',
  'verNow', 'verLatest', 'verFoot', 'dropBar', 'dropText', 'btnDropPair',
  'watching', 'codeCam', 'btnCamSwitch', 'btnCamSwitch2', 'btnDrill', 'drillPrompt', 'drillSub', 'drillPanel', 'drillSyms',
  'drillCands', 'drillChoices', 'drillKey', 'drillFeedback', 'drillScore', 'btnDrillSend',
  'btnDrillHear', 'btnDrillDigits', 'btnDrillMarks', 'btnDrillReplay', 'btnDrillSkip',
  'btnDrillBack', 'btnDrillChart', 'morseSheet', 'morseChart', 'btnMorseClose',
  'btnDrillLive', 'drillTogs', 'freeKeyer', 'freePhrase', 'btnMorse', 'callKeyer',
  'callPhrase', 'togRange', 'groupRow', 'btnAdd', 'meters'].forEach(k => {
  if (!ui[k]) ui[k] = document.createElement('span');
});

function openSheet(on) {
  ui.sheet.hidden = !on;
  if (on) setTabsMark();
}

/* ---- Settings in tabs (owner, 4 December) ----
   The sheet keeps every row it had; the tabs only decide which are shown,
   so nothing a row does, and no id anything else looks up, changes.
   Prototype: Settings.dc.html, six tabs with a sliding pill. */
var SET_TAB = 'you';
/* Where each row lives. A row that is not named here goes to More, so a
   new switch can never vanish — it just lands in the last tab. */
var SET_TABS = {
  you: ['nameBox', 'nameNote', 'btnYourCircle', 'btnSosSet', 'togShowCall'],
  sound: ['ringPref', 'tonePref', 'vibePref', 'prefNote', 'togHalf', 'togRoger'],
  alerts: ['pttHead', 'togBubble', 'pttKeyRow', 'linksRow'],
  data: ['togData', 'togRange', 'togSaver', 'togAwake', 'togReplay', 'togBg'],
  tools: ['togEar', 'togCarKeys', 'togFollow', 'togBarReel', 'togLefty', 'togFullCall',
    'togPadShake', 'togPadWords', 'togTouchStrength', 'togFeelKeys'],
  more: ['togNativeVoice', 'togDmAway', 'btnDmExport', 'btnMove', 'btnNews', 'btnRules']
};
function setTabOf(el) {
  for (const t in SET_TABS) if (SET_TABS[t].indexOf(el.id) >= 0) return t;
  return '';
}
/* The boxes that only group rows: they show whenever any row inside them
   belongs to the tab you are on. */
var SET_WRAPS = '.switches, #pttBox, .ptt-box';
/* Give every row in the sheet its tab. Runs again whenever rows arrive
   (the app adds a box of its own after the page has loaded). */
function setTabsMark() {
  const card = document.querySelector('#sheet .sheet-card');
  if (!card) return;
  const box = $('pttBox');
  if (box) {
    const h = box.querySelector('h3');
    if (h && !h.id) h.id = 'pttHead';
    const k = box.querySelector('.ptt-key');
    if (k && !k.id) k.id = 'pttKeyRow';
  }
  const wraps = [...card.querySelectorAll(SET_WRAPS)];
  /* In the order they appear, with the grouping boxes seen through, so a
     heading really is followed by its own rows. */
  const rows = [];
  (function walk(parent) {
    [...parent.children].forEach(el => {
      if (el.classList.contains('sheet-head') || el.id === 'setTabs' || el.classList.contains('set-pill')) return;
      if (wraps.indexOf(el) >= 0) { walk(el); return; }
      rows.push(el);
    });
  })(card);
  /* 1. the rows a tab names. */
  rows.forEach(el => { const t = setTabOf(el); if (t) el.dataset.tab = t; });
  /* 2. the rest take the tab of the next named row, so a heading goes with
        what follows it; failing that, the row before. Nothing is left out:
        whatever is still loose lands in More. */
  rows.forEach((el, i) => {
    if (el.dataset.tab) return;
    let t = '';
    for (let j = i + 1; j < rows.length && !t; j++) t = rows[j].dataset.tab || '';
    for (let j = i - 1; j >= 0 && !t; j--) t = rows[j].dataset.tab || '';
    el.dataset.tab = t || 'more';
  });
  /* 3. a box shows for every tab its own rows are in: the inner boxes
        first, as the app's box sits inside another one (Alerts was empty
        the first time Settings opened). */
  wraps.reverse().forEach(w => {
    const ts = [];
    [...w.children].forEach(c => { const t = c.dataset.tab; if (t && ts.indexOf(t) < 0) ts.push(t); });
    w.dataset.tab = ts.join(' ') || 'more';
  });
  /* A tab with no rows on this phone (the app's own rows are not on the
     website) is not shown at all. */
  const strip = $('setTabs');
  if (strip) {
    strip.querySelectorAll('.set-tab').forEach(b => {
      b.hidden = !rows.some(r => (r.dataset.tab || '').split(' ').indexOf(b.dataset.stab) >= 0);
    });
    const live = [...strip.querySelectorAll('.set-tab')].filter(b => !b.hidden);
    strip.style.setProperty('--n', live.length);
    if (live.length && !live.some(b => b.dataset.stab === SET_TAB)) SET_TAB = live[0].dataset.stab;
    live.forEach((b, i) => {
      b.classList.toggle('on', b.dataset.stab === SET_TAB);
      b.setAttribute('aria-selected', b.dataset.stab === SET_TAB ? 'true' : 'false');
      if (b.dataset.stab === SET_TAB) strip.style.setProperty('--pill', i);
    });
  }
  card.dataset.stab = SET_TAB;
}
function setTabShow(id) {
  SET_TAB = id;
  const card = document.querySelector('#sheet .sheet-card');
  if (card) { card.dataset.stab = id; card.scrollTop = 0; }
  /* The pill counts only the tabs that are shown, so a tab this phone does
     not have (the app's own) does not push it along. */
  const strip = $('setTabs');
  const live = strip ? [...strip.querySelectorAll('.set-tab')].filter(b => !b.hidden) : [];
  live.forEach((b, i) => {
    const on = b.dataset.stab === id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on && strip) strip.style.setProperty('--pill', i);
  });
  buzz(6);
}
(function setTabsBind() {
  const strip = $('setTabs');
  if (!strip) return;
  strip.querySelectorAll('.set-tab').forEach(b => {
    b.onclick = ev => { ev.stopPropagation(); setTabShow(b.dataset.stab); };
  });
  strip.style.setProperty('--n', strip.querySelectorAll('.set-tab').length);
  strip.style.setProperty('--pill', 0);
  setTabsMark();
  /* Arrows move between tabs, as a tablist should. */
  strip.addEventListener('keydown', ev => {
    const all = [...strip.querySelectorAll('.set-tab')];
    const i = all.findIndex(b => b.dataset.stab === SET_TAB);
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      const j = (i + (ev.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length;
      setTabShow(all[j].dataset.stab);
      all[j].focus();
      ev.preventDefault();
    }
  });
})();
renderPingPrefs();
ui.btnSettings.onclick = () => openSheet(ui.sheet.hidden);
/* The start screen has no top bar: its tools row has a Settings key. */
if ($('btnStartSettings')) $('btnStartSettings').onclick = () => openSheet(true);
ui.btnSheetClose.onclick = () => openSheet(false);
/* Tapping the backdrop closes it; taps inside the card must not. */
ui.sheet.addEventListener('click', e => { if (e.target === ui.sheet) openSheet(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { openSheet(false); openMorseChart(false); }
});

freeKeyer = makeKeyer(ui.freeKeyer, {
  doneLabel: 'Word done',
  emptyText: 'Finished words build up here. Tap one to hide it and guess it by ear.',
  phraseEl: ui.freePhrase
});
callKeyer = makeKeyer(ui.callKeyer, {
  doneLabel: 'Send word',
  emptyText: 'Morse messages show here on every phone. Key: tap = dot, hold = dash.',
  phraseEl: ui.callPhrase,
  miniEl: $('barMini'),
  onWord: w => sendAll({ t: 'mword', w }),
  onClear: () => sendAll({ t: 'mclear' }),
  onBreak: () => sendAll({ t: 'mbreak' }),
  onPhrase: updateCallPhrase
});
ui.btnMorse.onclick = switchCallScreen;
if ($('btnBarSettings')) $('btnBarSettings').onclick = () => openSheet(true);
ui.btnAdd.onclick = () => openShare(true);

ui.btnDrill.onclick = openDrill;
ui.btnDrillLive.onclick = () => setDrillMode('live');
if (ui.btnDrillBack) ui.btnDrillBack.onclick = closeDrill;
ui.btnDrillSend.onclick = () => setDrillMode('send');
ui.btnDrillHear.onclick = () => setDrillMode('hear');
ui.btnDrillDigits.onclick = () => {
  drillDigits = !drillDigits;
  ui.btnDrillDigits.setAttribute('aria-pressed', String(drillDigits));
  nextDrill();
};
ui.btnDrillMarks.onclick = () => {
  drillMarks = !drillMarks;
  ui.btnDrillMarks.setAttribute('aria-pressed', String(drillMarks));
  nextDrill();
};
ui.btnDrillReplay.onclick = () => playMorseCode(MORSE[drillTarget]);
ui.btnDrillSkip.onclick = () => {
  drillStreak = 0;
  drillSay(drillTarget + '   ' + morsePretty(MORSE[drillTarget]));
  renderDrill();
  clearTimeout(drillNextTimer);
  drillNextTimer = setTimeout(nextDrill, 1400);
};
ui.btnDrillChart.onclick = () => openMorseChart(true);
ui.btnMorseClose.onclick = () => openMorseChart(false);
ui.morseSheet.addEventListener('click', e => { if (e.target === ui.morseSheet) openMorseChart(false); });

ui.drillKey.addEventListener('contextmenu', e => e.preventDefault());
ui.drillKey.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { ui.drillKey.setPointerCapture(e.pointerId); } catch (err) {}
  drillKeyDown();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
  ui.drillKey.addEventListener(type, () => drillKeyUp());
});

ui.micLvl.addEventListener('input', () => setMicGain(+ui.micLvl.value));

ui.nameIn.addEventListener('input', () => setMyName(ui.nameIn.value, true));
ui.nameIn.addEventListener('blur', () => { ui.nameIn.value = myName; });

ui.togBg.onclick = () => {
  stayLinked = !stayLinked;
  ui.togBg.setAttribute('aria-pressed', String(stayLinked));
  if (!channelUp) return;
  micPolicy();
};

ui.togAwake.onclick = () => {
  keepAwake = !keepAwake;
  ui.togAwake.setAttribute('aria-pressed', String(keepAwake));
  if (keepAwake) requestWakeLock();
  else if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
};

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
  if (installFor5g) { showInstallFor5g(); return; }
  if (isStandalone() || alreadyInstalled()) return;
  ui.installText.textContent = 'Install it so it runs with no internet.';
  ui.btnInstall.hidden = false;
  ui.installBar.hidden = false;
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  markInstalled();
  if (installFor5g) showInstallFor5g();
});

ui.btnInstall.onclick = async () => {
  if (!installEvent) return;
  installEvent.prompt();
  let outcome = 'dismissed';
  try { outcome = (await installEvent.userChoice).outcome; } catch (e) {}
  installEvent = null;
  ui.btnInstall.hidden = true;
  if (outcome === 'accepted') markInstalled();
  if (installFor5g) showInstallFor5g();
};

ui.btnInstallHide.onclick = markInstalled;

ui.btnUpdate.onclick = () => applyUpdate();
ui.btnDropPair.onclick = () => {
  ui.dropBar.hidden = true;
  clearTimeout(standbyTimer);
  standby().catch(e => toast(e.message || 'Could not start', 5000));
};

ui.btnRelink.onclick = () =>
  relink().catch(e => toast(e.message || 'Could not relink', 5000));

ui.togRange.onclick = () => {
  setLongRange(!longRange, true);
  toast(longRange ? 'Long range on, both phones' : 'Normal voice, both phones', 2600);
};

ui.togRoger.onclick = () => {
  rogerBeep = !rogerBeep;
  ui.togRoger.setAttribute('aria-pressed', String(rogerBeep));
  save();
};

/* Safety releases. */
window.addEventListener('blur', releaseHold);
/* ----- back in a call after another app (28 December, an iPhone) -----
   iOS stops a Home Screen app a moment after it leaves the screen: its sound,
   its microphone and its link. Nothing a web page does can prevent that, so
   the others are told (z), and on coming back everything is started again at
   once instead of waiting for each part to be found broken: the others'
   sound, the engine, the microphone (micPolicy, on this same event) and the
   way to the room, whose socket often looks open and is dead. */
let awayFrom = 0;
function sleepsAway() { return looksLikeIOS() && !window.GIRGIR_NATIVE; }
function voiceEls() { return [ui.remoteAudio].concat(extras.map(x => x.el)).filter(e => e && e.srcObject); }
function voicesPlay(again) {
  voiceEls().forEach(e => {
    if (again) { const s = e.srcObject; e.srcObject = null; e.srcObject = s; }
    else if (!e.paused) return;
    e.play().catch(() => {
      /* The phone wants a finger first: the next touch does it. */
      window.addEventListener('pointerdown', () => { audio(); voicesPlay(); }, { once: true, capture: true });
    });
  });
}
function soundBack(gone) {
  if (!channelUp) return;
  const long = gone > 3000;
  audio();
  voicesPlay(long && looksLikeIOS());
  [700, 2500].forEach(ms => setTimeout(() => { if (channelUp && !document.hidden) { audio(); voicesPlay(); micPolicy(); } }, ms));
  if (long) glog('screen', 'back after ' + Math.round(gone / 1000) + ' s: sound ' + voiceEls().map(e => (e.paused ? 'was stopped' : 'playing')).join(', ') + ', microphone ' + (micRawTrack ? micRawTrack.readyState + (micRawTrack.muted ? ' paused' : '') : 'closed'));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseHold();
    awayFrom = Date.now();
    if (channelUp) sendAll({ t: 'away', z: sleepsAway() ? 1 : 0 });
    /* Without "stay linked", switching to another app frees the microphone
       for it straight away - unless this phone is live in Open mode, which
       is meant to carry on from a pocket. */
    /* The microphone follows the rule (micPolicy, on this same event). */
  } else {
    requestWakeLock();
    if (channelUp) {
      sendAll({ t: 'back' });
      soundBack(awayFrom ? Date.now() - awayFrom : 0);
      /* Back on screen: the rule makes it Ready again (micPolicy). */
    }
  }
});

if (navigator.mediaDevices && 'ondevicechange' in navigator.mediaDevices) {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    if (micIsOpen()) showInput();
    if (!ui.views.live.hidden) refreshOutputs();
  });
}

/* ---- SOS details (owner, 28 December: "add in setting to add more details with
   sos, (location, blood type, age..) then prompt the emergency cause or suspected
   cause / add pictures / last meals"). The SOS itself goes first, always; this only
   adds to it. What is filled in stays on this phone and goes out with an SOS only,
   to the people in that call; other phones show it and never store it. Health
   details are never written to the log. ---- */
var SOS_KEY = 'girgir-sos';
const SOS_BLOOD = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const SOS_CAUSES = [['fall', '\u{1F915}', 'Fall, injury'], ['bleed', '\u{1FA78}', 'Bleeding'], ['chest', '\u{1F494}', 'Chest pain'], ['breath', '\u{1FAC1}', 'Can\u2019t breathe'],
  ['allergy', '\u{1F927}', 'Allergy'], ['faint', '\u{1F635}', 'Fainted'], ['crash', '\u{1F697}', 'Car accident'], ['burn', '\u{1F525}', 'Fire, burn'],
  ['sick', '\u{1F922}', 'Sick, poison'], ['lost', '\u{1F9ED}', 'Lost'], ['danger', '\u26A0\uFE0F', 'In danger'], ['other', '\u2753', 'Something else']];
const SOS_ATE = ['Under 1 h', '1 to 4 h', '4 to 8 h', 'Over 8 h'];
/* [key, title, hint, most letters]: text the owner of the phone fills in. */
const SOS_FIELDS = [['al', 'Allergies', 'Penicillin, nuts\u2026', 120], ['co', 'Conditions', 'Diabetes, asthma, pregnant\u2026', 120], ['me', 'Medicines', 'What you take, and how much', 120], ['nt', 'Anything else', 'Doctor, hospital, language\u2026', 160]];
var sosMine = null, sosOthers = new Map(), sosShown = '', sosSend = '', sosNoteT = 0;
const sosMk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const sosBlood = b => b.replace('-', '\u2212');
const sosTel = v => cleanText(v).replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660).replace(/[^\d+*#]/g, '').slice(0, 20);
function sosSaved() { try { const o = JSON.parse(prefGet(SOS_KEY, '{}')); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function sosKeep(k, v) { const o = sosSaved(); if (v) o[k] = v; else delete o[k]; prefSet(SOS_KEY, JSON.stringify(o)); }
/* What others get about this phone's owner. */
function sosDetails() {
  const o = sosSaved(), d = {}, age = new Date().getFullYear() - Number(o.born);
  if (o.blood) d.blood = o.blood;
  if (o.born && age >= 0 && age < 121) d.age = age;
  SOS_FIELDS.forEach(([k]) => { if (o[k]) d[k] = o[k]; });
  if (o.cp) { d.cp = o.cp; d.cn = o.cn || ''; }
  return Object.keys(d).length ? d : null;
}
/* A sheet of our own making, closed by its x, a tap outside or Back. */
function sosSheet(id, label, cls, close) {
  let sh = $(id);
  if (sh) return sh;
  sh = sosMk('div', 'sheet sos-sheet ' + cls);
  sh.id = id; sh.hidden = true;
  const card = sosMk('div', 'sheet-card'), head = sosMk('div', 'sheet-head'), x = sosMk('button', 'icon-btn', '\u00d7');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', label);
  x.setAttribute('aria-label', 'Close'); x.onclick = close;
  head.append(sosMk('h2', '', label), x);
  card.append(head, sosMk('div', 'sos-body'));
  sh.append(card);
  sh.addEventListener('click', e => { if (e.target === sh && Date.now() - (sh.at || 0) > 700) close(); });
  document.body.append(sh);
  return sh;
}
function sosHide(id) { const s = $(id); if (!s || s.hidden) return false; s.hidden = true; sosBar(); return true; }
function sosBack() { return sosHide('sosAsk') || sosHide('sosCard') || sosHide('sosSet'); }

/* ---- Settings: filled in once ---- */
function sosSetOpen() {
  const sh = sosSheet('sosSet', 'SOS details', 'sos-set', () => sosHide('sosSet')), body = sh.querySelector('.sos-body'), o = sosSaved();
  body.innerHTML = '';
  body.append(sosMk('p', 'snd-hint', 'Sent only when you send an SOS, to the people in that call. Kept on this phone. Fill in what you like.'));
  const loc = sosMk('button', 'sw');
  loc.id = 'togSosLoc';
  loc.innerHTML = '<span class="sw-text"><b>\u{1F4CD} Send my location</b><span>Goes with every SOS, by itself.</span></span><span class="sw-knob" aria-hidden="true"></span>';
  const say = loc.querySelector('.sw-text span'), paint = () => loc.setAttribute('aria-pressed', String(!!sosSaved().loc));
  loc.onclick = () => {
    if (sosSaved().loc) { sosKeep('loc', 0); paint(); return; }
    if (!navigator.geolocation) { say.textContent = 'This phone cannot tell where it is.'; return; }
    /* The phone's own question comes now, not in the middle of an emergency. */
    sosKeep('loc', 1); paint();
    navigator.geolocation.getCurrentPosition(() => {}, e => { if (e && e.code === 1) { sosKeep('loc', 0); paint(); say.textContent = 'Not allowed. Turn on location for GirGir in the phone\u2019s settings, then try again.'; } }, { timeout: 15000, maximumAge: 600000 });
  };
  paint();
  body.append(loc, sosMk('span', 'snd-label', 'Blood type'));
  const bl = sosMk('div', 'sos-blood');
  SOS_BLOOD.forEach(b => {
    const c = sosMk('button', 'sos-pick', sosBlood(b));
    c.setAttribute('aria-pressed', String(o.blood === b));
    c.onclick = () => { const on = sosSaved().blood === b; sosKeep('blood', on ? '' : b); bl.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === c && !on))); };
    bl.append(c);
  });
  body.append(bl);
  const field = (k, title, hint, max, take, mode) => {
    const l = sosMk('label', 'sos-field'), i = sosMk('input', 'status-in');
    i.maxLength = max; i.placeholder = hint; i.dir = 'auto'; i.autocomplete = 'off'; i.value = o[k] || ''; i.dataset.k = k;
    if (mode) i.inputMode = mode;
    i.oninput = () => sosKeep(k, take ? take(i.value) : cleanText(i.value).slice(0, max));
    l.append(sosMk('span', 'snd-label', title), i);
    return l;
  };
  body.append(field('born', 'Born in (year)', '1990', 4, v => { const y = Number(sosTel(v)); return y > 1900 && y <= new Date().getFullYear() ? y : ''; }, 'numeric'));
  SOS_FIELDS.forEach(f => body.append(field(...f)));
  const two = sosMk('div', 'sos-two');
  two.append(field('cn', 'Who to call', 'Mum', 40), field('cp', 'Their number', '+966\u2026', 24, sosTel, 'tel'));
  const del = sosMk('button', 'btn', '\u{1F5D1}\uFE0F Clear all of it');
  del.onclick = () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Tap again to clear it'; return; } prefSet(SOS_KEY, '{}'); sosSetOpen(); };
  body.append(two, del);
  sh.at = Date.now();
  sh.hidden = false;
}
if ($('btnSosSet')) $('btnSosSet').onclick = () => { openSheet(false); sosSetOpen(); };

/* ---- The sender: what happened? ---- */
function sosMsg() {
  const s = sosMine, m = { t: 'sos', id: s.id, v: s.v, c: s.c, sus: s.sus ? 1 : 0, o: s.o ? 1 : 0 };
  if (s.loc) m.loc = s.loc;
  if (s.ate) m.ate = s.ate;
  if (s.food) m.food = s.food;
  if (s.note) m.note = s.note;
  const d = s.o ? null : sosDetails();   // someone else is hurt: my blood type would mislead
  if (d) m.d = d;
  return m;
}
function sosTell() { if (!sosMine) return; sosMine.v++; sendAll(sosMsg()); sosAskPaint(); }
function sosStart() {
  if (!sosMine) sosMine = { id: Math.random().toString(36).slice(2, 12), v: 0, c: [], at: Date.now(), re: new Map(), pics: 0 };
  sosTell();
  if (sosSaved().loc) sosLocate();
  /* After the "SOS sent" word, and once the finger is off the key. */
  setTimeout(() => { if (sosMine) sosAskOpen(); }, 1300);
}
function sosLocate() {
  const s = sosMine;
  if (!s || s.finding) return;
  if (!navigator.geolocation) { s.locErr = 'Not here'; sosAskPaint(); return; }
  s.finding = true; s.locErr = '';
  sosAskPaint();
  const got = p => {
    s.finding = false;
    if (sosMine !== s) return;
    s.loc = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) };
    sosTell();
  };
  const bad = e => { s.finding = false; s.locErr = e && e.code === 1 ? 'Not allowed' : 'Try again'; sosAskPaint(); };
  navigator.geolocation.getCurrentPosition(got, e => {
    if (e && e.code === 1) { bad(e); return; }
    /* No satellite fix (indoors): roughly is better than nothing. */
    navigator.geolocation.getCurrentPosition(got, bad, { timeout: 10000, maximumAge: 300000 });
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 });
}
/* Small enough to get through on a weak link, big enough to see. */
async function sosShrink(f) {
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
    return out || f;
  } catch (e) { return f; }
}
async function sosPhotos(files) {
  const s = sosMine;
  for (const f of files.slice(0, 6)) {
    const b = await sosShrink(f);
    if (sosMine !== s) return;
    sosSend = s.id;
    const p = sendMedia(b, 'SOS photo ' + (s.pics + 1) + '.jpg');
    sosSend = '';
    await p;
    s.pics++;
    sosAskPaint();
  }
}
function sosAskOpen() {
  const sh = sosSheet('sosAsk', 'SOS sent', 'sos-ask', () => sosHide('sosAsk')), body = sh.querySelector('.sos-body');
  if (sh.dataset.id !== sosMine.id) {
    sh.dataset.id = sosMine.id;
    body.innerHTML = '';
    const seen = sosMk('p', 'sos-seen');
    seen.setAttribute('role', 'status');
    const who = sosMk('div', 'sos-who');
    [['Me', false], ['Someone else', true]].forEach(([t, o]) => { const b = sosMk('button', 'sos-pick', t); b.dataset.o = o ? 1 : 0; b.onclick = () => { sosMine.o = o; buzz(8); sosTell(); }; who.append(b); });
    const grid = sosMk('div', 'sos-grid');
    SOS_CAUSES.forEach(([id, ic, t]) => {
      const b = sosMk('button', 'sos-pick sos-cause');
      b.dataset.c = id;
      b.append(sosMk('i', '', ic), sosMk('span', '', t));
      b.onclick = () => { const c = sosMine.c; sosMine.c = c.includes(id) ? c.filter(x => x !== id) : c.concat(id).slice(-4); buzz(8); sosTell(); };
      grid.append(b);
    });
    const sus = sosMk('button', 'sos-pick sos-sus', 'I\u2019m only guessing');
    sus.onclick = () => { sosMine.sus = !sosMine.sus; buzz(8); sosTell(); };
    const add = sosMk('div', 'sos-add'), pick = sosMk('input'), meal = sosMk('div', 'sos-meal');
    pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true; pick.hidden = true; pick.id = 'sosPick';
    pick.onchange = () => { const l = [...pick.files]; pick.value = ''; sosPhotos(l); };
    const tile = (k, ic, t, go) => { const b = sosMk('button', 'sos-pick sos-cause'); b.dataset.a = k; b.append(sosMk('i', '', ic), sosMk('span', '', t)); b.onclick = go; add.append(b); };
    tile('loc', '\u{1F4CD}', 'Location', sosLocate);
    tile('cam', '\u{1F4F7}', 'Take photo', () => { pick.setAttribute('capture', 'environment'); pick.click(); });
    tile('pic', '\u{1F5BC}\uFE0F', 'Add photos', () => { pick.removeAttribute('capture'); pick.click(); });
    tile('ate', '\u{1F37D}\uFE0F', 'Last meal', () => { meal.hidden = !meal.hidden; if (!meal.hidden) meal.scrollIntoView({ block: 'nearest' }); });
    meal.hidden = true;
    SOS_ATE.forEach((t, i) => { const b = sosMk('button', 'sos-pick', t); b.dataset.ate = i + 1; b.onclick = () => { sosMine.ate = sosMine.ate === i + 1 ? 0 : i + 1; buzz(8); sosTell(); }; meal.append(b); });
    const typed = (k, hint) => {
      const i = sosMk('input', 'status-in');
      i.placeholder = hint; i.setAttribute('aria-label', hint); i.maxLength = 160; i.dir = 'auto'; i.autocomplete = 'off'; i.enterKeyHint = 'done'; i.dataset.t = k;
      const take = () => { clearTimeout(sosNoteT); const v = cleanText(i.value).slice(0, 160); if (sosMine && (sosMine[k] || '') !== v) { sosMine[k] = v; sosTell(); } };
      i.oninput = () => { clearTimeout(sosNoteT); sosNoteT = setTimeout(take, 900); };
      i.onchange = take;
      i.onkeydown = e => { if (e.key === 'Enter') i.blur(); };
      return i;
    };
    meal.append(typed('food', 'What did you eat or drink?'));
    const foot = sosMk('div', 'sos-foot'), ok = sosMk('button', 'btn', '\u{1F44D} I\u2019m OK now'), done = sosMk('button', 'btn primary', 'Done');
    ok.onclick = () => {
      if (!ok.dataset.sure) { ok.dataset.sure = 1; ok.textContent = 'Tap again: I\u2019m OK'; setTimeout(() => { delete ok.dataset.sure; ok.textContent = '\u{1F44D} I\u2019m OK now'; }, 3000); return; }
      sendAll({ t: 'sos', id: sosMine.id, v: sosMine.v + 1, ok: 1 });
      sosEnd();
    };
    done.onclick = () => sosHide('sosAsk');
    foot.append(ok, done);
    body.append(seen, sosMk('span', 'snd-label', 'Who needs help?'), who, sosMk('span', 'snd-label', 'What happened?'), grid, sus, sosMk('span', 'snd-label', 'Add'), add, pick, meal, typed('note', 'Anything else they should know?'), foot);
  }
  sh.at = Date.now();
  sh.hidden = false;
  sosAskPaint();
}
function sosAskPaint() {
  sosBar();
  const sh = $('sosAsk'), s = sosMine;
  if (!sh || !s || sh.hidden) return;
  const on = (b, v) => b.setAttribute('aria-pressed', String(!!v));
  const re = [...s.re], coming = re.filter(r => r[1] === 'coming').map(r => r[0]), saw = re.filter(r => r[1] !== 'coming').map(r => r[0]);
  sh.querySelector('.sos-seen').textContent = re.length ? [coming.length && '\u{1F3C3} ' + coming.join(', ') + (coming.length > 1 ? ' are coming' : ' is coming'), saw.length && '\u{1F441}\uFE0F Seen by ' + saw.join(', ')].filter(Boolean).join(' \u00b7 ') : 'Everyone in the call was alerted. Each tap here goes to them at once.';
  sh.querySelectorAll('[data-o]').forEach(b => on(b, !!Number(b.dataset.o) === !!s.o));
  sh.querySelectorAll('[data-c]').forEach(b => on(b, s.c.includes(b.dataset.c)));
  sh.querySelectorAll('[data-ate]').forEach(b => on(b, s.ate === Number(b.dataset.ate)));
  on(sh.querySelector('.sos-sus'), s.sus);
  const a = (k, v, t) => { const b = sh.querySelector('[data-a="' + k + '"]'); on(b, v); b.querySelector('span').textContent = t; };
  a('loc', s.loc, s.finding ? 'Finding\u2026' : s.locErr || (s.loc ? '\u2713 Sent' : 'Location'));
  a('pic', s.pics, s.pics ? '\u2713 ' + s.pics + ' sent' : 'Add photos');
  a('ate', s.ate || s.food, 'Last meal');
}
function sosEnd() { sosMine = null; clearTimeout(sosNoteT); sosHide('sosAsk'); sosBar(); }

/* ---- Everyone else: who, what, where ---- */
function sosIn(m, who, cid) {
  const id = String(m.id || '').slice(0, 16);
  if (!id) return;
  who = who || 'Someone';
  if (m.t === 'sosre') {
    if (!sosMine || sosMine.id !== id) return;
    const was = sosMine.re.get(who), k = m.k === 'coming' ? 'coming' : 'seen';
    if (was === k || was === 'coming' || (!was && sosMine.re.size > 30)) return;
    sosMine.re.set(who, k);
    if (k === 'coming') { buzz([0, 40, 60, 40]); if (!$('sosAsk') || $('sosAsk').hidden) toast('\u{1F3C3} ' + who + ' is coming', 3500); }
    sosAskPaint();
    return;
  }
  /* One a person: a new one takes the place of theirs before. */
  const key = cid + '|' + who, old = sosOthers.get(key), v = Number(m.v) || 0;
  if (old && old.id === id && v <= old.v) return;
  if (m.ok) {
    if (!old || old.id !== id) return;
    sosOthers.delete(key);
    if (sosShown === key) sosHide('sosCard');
    toast('\u{1F44D} ' + who + ' is OK now', 4000);
    sosBar();
    return;
  }
  const txt = (x, n) => cleanText(x).slice(0, n || 160), d = m.d && typeof m.d === 'object' ? m.d : {}, lat = Number(m.loc && m.loc.lat), lng = Number(m.loc && m.loc.lng);
  const s = {
    id, v, who, cid, raw: m, at: old && old.id === id ? old.at : Date.now(), pics: old && old.id === id ? old.pics : [], going: !!(old && old.id === id && old.going),
    c: (Array.isArray(m.c) ? m.c : []).slice(0, 4).map(c => SOS_CAUSES.find(x => x[0] === c)).filter(Boolean), sus: !!m.sus, o: !!m.o,
    loc: m.loc && isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, acc: Math.min(99999, Math.max(0, Math.round(Number(m.loc.acc)) || 0)) } : null,
    ate: SOS_ATE[Number(m.ate) - 1] || '', food: txt(m.food), note: txt(m.note), blood: SOS_BLOOD.includes(d.blood) ? d.blood : '', age: d.age >= 0 && d.age < 121 ? Math.round(d.age) : null,
    f: SOS_FIELDS.map(([k, t]) => [t, txt(d[k])]).filter(x => x[1]), cn: txt(d.cn, 40), cp: sosTel(d.cp)
  };
  sosOthers.delete(key);
  sosOthers.set(key, s);
  if (sosOthers.size > 8) sosOthers.delete(sosOthers.keys().next().value);
  if (!old || (old.id !== id && Date.now() - old.at > 10000)) {
    sosTo(s, { t: 'sosre', id, k: 'seen' });
    if (!sosMine) sosCardOpen(key);
  } else if (sosShown === key && $('sosCard') && !$('sosCard').hidden) sosCardOpen(key);
  else buzz(30);
  sosBar();
}
function sosTo(s, m) { reactTo(s.cid, m) || sendAll(m); }
function sosPhotoIn(item) {
  const s = [...sosOthers.values()].find(x => x.id === item.sos);
  if (!s || s.pics.length > 11) return;
  s.pics.push(item.url);
  const sh = $('sosCard');
  if (sh && !sh.hidden && sosOthers.get(sosShown) === s) sosCardOpen(sosShown);
}
function sosCardOpen(key) {
  const s = sosOthers.get(key);
  if (!s) return;
  const sh = sosSheet('sosCard', 'SOS', 'sos-card', () => sosHide('sosCard')), body = sh.querySelector('.sos-body');
  sosShown = key;
  sh.querySelector('h2').textContent = s.o ? s.who + ' found someone who needs help' : s.who + ' needs help';
  sh.querySelector('.sheet-card').setAttribute('aria-label', 'SOS from ' + s.who);
  body.innerHTML = '';
  const what = sosMk('div', 'sos-what');
  if (s.c.length && s.sus) what.append(sosMk('b', 'sos-maybe', 'Suspected'));
  s.c.forEach(c => { const p = sosMk('span'); p.append(sosMk('i', '', c[1]), sosMk('b', '', c[2])); what.append(p); });
  if (!s.c.length) what.append(sosMk('p', 'snd-hint', 'No cause given yet. Ask them.'));
  body.append(what);
  if (s.note) body.append(sosMk('p', 'sos-note', s.note));
  if (s.loc) {
    const a = sosMk('a', 'btn sos-map', '\u{1F4CD} Open where they are' + (s.loc.acc ? ' \u00b7 within ' + (s.loc.acc > 950 ? Math.round(s.loc.acc / 1000) + ' km' : s.loc.acc + ' m') : ''));
    a.href = 'https://maps.google.com/?q=' + s.loc.lat.toFixed(6) + ',' + s.loc.lng.toFixed(6);
    a.target = '_blank'; a.rel = 'noopener';
    body.append(a);
  }
  if (s.pics.length) { const g = sosMk('div', 'sos-pics'); s.pics.forEach((u, i) => { const a = sosMk('a'), im = sosMk('img'); im.src = u; im.alt = 'Photo ' + (i + 1) + ' from ' + s.who; a.href = u; a.target = '_blank'; a.append(im); g.append(a); }); body.append(g); }
  const rows = [];
  if (s.blood) rows.push(['Blood type', sosBlood(s.blood)]);
  if (s.age != null) rows.push(['Age', String(s.age)]);
  if (s.ate || s.food) rows.push(['Last meal', [s.ate && s.ate + ' before the SOS', s.food].filter(Boolean).join(' \u00b7 ')]);
  s.f.forEach(f => rows.push(f));
  if (rows.length) { const dl = sosMk('dl', 'sos-rows'); rows.forEach(([t, v]) => { const dd = sosMk('dd', '', v); dd.dir = 'auto'; dl.append(sosMk('dt', '', t), dd); }); body.append(dl); }
  if (s.cp) { const a = sosMk('a', 'btn', '\u{1F4DE} Call ' + (s.cn || 'their contact') + ' \u00b7 '), n = sosMk('bdi', '', s.cp); a.append(n); a.href = 'tel:' + s.cp.replace(/#/g, '%23'); body.append(a); }
  const foot = sosMk('div', 'sos-foot'), go = sosMk('button', 'btn primary', s.going ? '\u2713 ' + s.who + ' knows you\u2019re coming' : '\u{1F3C3} I\u2019m coming');
  go.disabled = s.going;
  go.onclick = () => { s.going = true; sosTo(s, { t: 'sosre', id: s.id, k: 'coming' }); buzz(20); sosCardOpen(key); };
  foot.append(go);
  body.append(foot);
  if (sh.hidden) sh.at = Date.now();
  sh.hidden = false;
}
/* While an SOS is on, a red strip at the top brings its card back, in every mode. */
function sosBar() {
  let b = $('sosBar');
  const key = [...sosOthers.keys()].pop(), s = key && sosOthers.get(key);
  if (!s && !sosMine) { if (b) b.remove(); return; }
  if (!b) {
    b = sosMk('div'); b.id = 'sosBar';
    const go = sosMk('button', 'sos-go'), x = sosMk('button', 'sos-x', '\u00d7');
    x.setAttribute('aria-label', 'Close this SOS');
    b.append(go, x);
    document.body.append(b);
  }
  const go = b.querySelector('.sos-go'), x = b.querySelector('.sos-x');
  go.textContent = s ? 'SOS \u00b7 ' + s.who + (s.c.length ? ' \u00b7 ' + s.c[0][2] : '') : 'Your SOS is on \u00b7 add details';
  go.onclick = () => { if (s) sosCardOpen(key); else sosAskOpen(); };
  x.hidden = !s;
  x.onclick = () => { sosOthers.delete(key); sosBar(); };
}
/* Someone who links up later gets it too. A phone that passes messages on also hands over the others'. */
function sosShare(send) {
  if (sosMine) send(sosMsg());
  sosOthers.forEach(s => send(Object.assign({}, s.raw, { from: s.who })));
}
/* The call over: this phone's SOS and its details are not carried into another one.
   Someone else's stays until it is closed: the call may be what broke. */
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up) && sosMine) sosEnd(); });
/* ----- The agreement on first use (owner, 28 December: "some disclaimer to be given and
   agreed by users when first using app") -----
   Shown once, before anything else, to new people and to those who had GirGir before it.
   Raise AGREE_V when what it says changes: everyone is asked again. A ringing or running
   call always comes first; the card waits until it is over. Every line here must stay true
   of the app. Read again from Settings, More. */
var AGREE_V = 1;
var AGREE_ROWS = [
  ['\u{1F91D}', 'Be good to each other', 'No abuse, threats, hate or spam.'],
  ['\u2696\uFE0F', 'Keep it legal', 'You are responsible for what you say and send, and for any channel you open.'],
  ['\u{1F399}\uFE0F', 'Ask before you share', 'Others can replay and keep what you send. Ask before you keep or pass on theirs.'],
  ['\u{1F6E1}\uFE0F', 'You can be removed', 'By a group\u{2019}s admin, or by most people on a channel.'],
  ['\u{1F198}', 'Not an emergency service', 'In danger, call your local emergency number first. An SOS here may not arrive.'],
  ['\u{1F9EA}', 'Still being built', 'Calls and messages can fail. Do not depend on it for anything critical.']
];
var AGREE_DATA = ['No account, no ads, no tracking.', 'Calls are locked and go straight between phones when they can, or through a relay that cannot listen.',
  'Texts and photos stay on the phones, and in the phone\u{2019}s own backup if that is on. Locked notes, like a text that could not arrive, wait on GirGir\u{2019}s server for up to 3 days.',
  'To ring a closed phone, a wake-up goes through Google, Apple or your browser\u{2019}s maker.'];
function ruleRows(rows) {
  const ul = document.createElement('ul');
  ul.className = 'rules';
  rows.forEach(([ic, t, s]) => {
    const li = document.createElement('li'), i = document.createElement('span'), d = document.createElement('div'), b = document.createElement('b'), p = document.createElement('span');
    i.className = 'rules-ic'; i.setAttribute('aria-hidden', 'true'); i.textContent = ic;
    b.textContent = t; p.textContent = s;
    d.append(b, p); li.append(i, d); ul.append(li);
  });
  return ul;
}
function agreed() { try { return (JSON.parse(prefGet('girgir-agreed', '{}')) || {}).v >= AGREE_V; } catch (e) { return false; } }
function agreeUp() { const a = $('agree'); return !!a && !a.hidden && !agreed(); }
function agreeOpen(read) {
  let w = $('agree');
  if (w) w.remove();
  w = document.createElement('div');
  w.id = 'agree';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-modal', 'true');
  w.setAttribute('aria-labelledby', 'agreeT');
  w.innerHTML = '<div class="ag-in"><h2 id="agreeT" tabindex="-1"></h2><div class="ag-body"></div><div class="ag-foot"><p></p><button type="button" class="btn primary" id="btnAgree"></button></div></div>';
  w.querySelector('h2').textContent = read ? 'GirGir\u{2019}s rules' : 'Before you start';
  const more = document.createElement('details'), sum = document.createElement('summary');
  sum.textContent = '\u{1F512} Your data';
  more.append(sum);
  AGREE_DATA.forEach(t => { const p = document.createElement('p'); p.textContent = t; more.append(p); });
  w.querySelector('.ag-body').append(ruleRows(AGREE_ROWS), more);
  w.querySelector('.ag-foot p').textContent = 'Under 18? Ask a parent first.';
  const b = w.querySelector('button');
  b.textContent = read ? 'Close' : 'I agree';
  b.onclick = () => {
    if (!read) { prefSet('girgir-agreed', JSON.stringify({ v: AGREE_V, at: Date.now() })); glog('app', 'rules agreed, version ' + AGREE_V); }
    w.remove();
    buzz(10);
  };
  document.body.append(w);
  agreePaint();
  w.querySelector('h2').focus({ preventScroll: true });
}
/* Out of the way of a call, back after it. */
function agreePaint() {
  const w = $('agree');
  if (!w) return;
  let busy = channelUp;
  w.hidden = busy;
}
/* agreeWait: an invite may be on its way to the app, which asks by itself. */
var agreeWait = false;
function agreeAsk() {
  if (agreed() || agreeWait || $('agree')) return;
  agreeOpen(false);
}
document.addEventListener('girgir:channel', () => setTimeout(agreePaint, 60));
(function agreeInit() {
  const card = document.querySelector('#sheet .sheet-card');
  if (!card) return;
  const b = document.createElement('button');
  b.className = 'btn your-circle';
  b.id = 'btnRules';
  b.textContent = '\u{1F4DC} GirGir\u{2019}s rules and your data';
  b.onclick = () => agreeOpen(true);
  card.append(b);
})();
setTimeout(agreeAsk, 0);
/* ----- What's new (owner, 28 December: "a new mechanism for what's new ... get it from the
   commons") -----
   The Commons' what's-new kit (~/claude-commons/kits/whats-new) in GirGir's own code and
   colours. After a big update: a short tour with moving drawings, once. After a small one: a
   slim card. Someone new sees nothing. Every update stays readable in Settings, More.
   Getting the update itself stays with autoUpdate (12-messages.js) and native.js.

   For every release put an entry at the TOP: n and c are the two pages' versions (npm run
   check asks for it). Kinds: new, rework, fix, patch. `tour` only for big ones, 2 to 4
   slides: [drawing, title, one or two short sentences]. */
var NEWS = [
  { n: 121, c: 68, d: '2026-12-28', name: 'Pulse mode', items: [
    ['rework', 'Call mode is now part of Pulse: its moving picture is called Wave'],
    ['new', 'One React button: send an emoji, a sound, or both together'],
    ['new', 'Carioca cards move: see them dealt, drawn, dropped and laid down'],
    ['rework', 'The drums stand on real stands'],
    ['rework', 'Pulse is cleaner. Voice notes are in Share, voice effects in Settings, Mic'],
    ['fix', 'The red SOS frame reaches past every edge of the screen']
  ] },
  { n: 120, c: 67, d: '2026-12-28', name: 'Make it yours', items: [
    ['new', 'Your own avatar: a face, radio, emoji, letter, Morse ring or photo, and a font for your name'],
    ['new', 'Pulse shows the call as a stream, a live tape or an equalizer'],
    ['new', 'Two quick keys in Pulse: one for a picture, one for a sound'],
    ['new', 'Share a recorded pad at any time, and keep what friends send'],
    ['new', 'Mute one person. Groups can have an admin, and people can vote someone out'],
    ['new', 'SOS details: blood type and more, filled in once in Settings'],
    ['rework', 'SOS now takes a 15 second hold, so nobody sends one by mistake'],
    ['rework', 'Carioca: drag the cards, and see how many the others hold'],
    ['fix', 'The microphone comes back after a phone call'],
    ['fix', 'Calls on iPhone recover after you use another app'],
    ['fix', 'What\u{2019}s my word: typing works again']
  ], tour: [
    ['avatar', 'Make your avatar', 'A face, a radio, an emoji or your photo. In a call, tap your own circle.'],
    ['react', 'React in one tap', 'Tap React in Pulse and send an emoji, a sound or both.'],
    ['sound', 'Share your sounds', 'Record up to 3 seconds in Music, then share it. It can wait for your next call.'],
    ['sos', 'A safer SOS', 'Hold Ping for 15 seconds. Red closes in from the edges. Let go to stop.']
  ] },
  { n: 119, c: 66, d: '2026-12-28', name: 'Small fixes', items: [
    ['fix', 'Alerts in Settings is never empty'],
    ['fix', 'The iPhone steps for the Home Screen fit your iOS']
  ] },
  { n: 118, c: 65, d: '2026-12-28', name: 'Camera fix', items: [
    ['fix', 'The camera turns off when you close the code scanner early']
  ] },
  { n: 117, c: 64, d: '2026-12-28', name: 'Easier on iPhone', items: [
    ['new', 'Add a friend with a QR code'],
    ['rework', 'On iPhone, GirGir lives on the Home Screen'],
    ['rework', 'Hang up with a short slide'],
    ['patch', 'The website updates by itself']
  ] },
  { n: 116, c: 63, d: '2026-12-27', name: 'Table games', items: [
    ['new', 'What\u{2019}s my word, Ludo and Carioca'],
    ['rework', 'Share and Settings open the same way'],
    ['patch', 'Claps sound like real hands']
  ] },
  { n: 115, c: 62, d: '2026-12-27', name: 'One look', items: [
    ['rework', 'Both start pages share one design, with the bar at the bottom']
  ] },
  { n: 114, c: 61, d: '2026-12-27', name: 'Faster calls', items: [
    ['fix', 'Calls connect sooner'],
    ['fix', 'End always ends the call on both phones'],
    ['patch', 'A better layout on iPad']
  ] },
  { n: 113, c: 60, d: '2026-12-27', name: 'Music and Trivia', items: [
    ['new', 'Trivia: a full game, with questions that never repeat'],
    ['new', 'Instruments that look and play more like the real ones'],
    ['rework', 'A new call bar'],
    ['rework', 'A simpler loop page']
  ] }
];
var NEWS_KEY = 'girgir-news', NEWS_ASKED = 'girgir-news-asked', NEWS_KINDS = { new: 'New', rework: 'Better', fix: 'Fixed', patch: 'Polish' };
function newsVer(u) {
  return u.n;
}

/* The drawings: 320 x 240, no words. Only the slide on show moves (27-news.css). */
var newsTick = '<path class="nq-tick" d="M-5 .5l3.4 3.4 7-7.2"/>';
var newsFace = (x, y, r, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (r / 24) + ')"><circle r="24" fill="' + c + '"/><circle cx="-8" cy="-4" r="3" class="nq-ink"/><circle cx="8" cy="-4" r="3" class="nq-ink"/><path d="M-9 6q9 9 18 0" class="nq-smile"/></g>';
var newsTip = '<g class="nq-finger"><circle class="nq-ring" r="16"/><circle class="nq-tip" r="12"/></g>';
var NEWS_ART = {
  avatar: () => '<svg viewBox="0 0 320 240" class="n-avatar"><circle class="nq-halo" cx="160" cy="98" r="72"/>' +
    '<g class="nq-v nq-v0">' + newsFace(160, 98, 58, 'var(--mint)') + '</g>' +
    '<g class="nq-v nq-v1"><circle cx="160" cy="98" r="58" fill="var(--amber)"/><path class="nq-line" d="M178 66l10-20"/><rect class="nq-ink" x="130" y="70" width="60" height="58" rx="10"/><path class="nq-grille" d="M140 84h22M140 94h22M140 104h22"/><circle cx="176" cy="94" r="7" fill="var(--amber)"/></g>' +
    '<g class="nq-v nq-v2"><circle cx="160" cy="98" r="58" fill="var(--violet)"/><path fill="var(--sun)" d="M160 62l10.6 22.4 24.6 3.2-18 17 4.6 24.4-21.8-12-21.8 12 4.6-24.4-18-17 24.6-3.2z"/></g>' +
    '<g class="nq-v nq-v3"><circle cx="160" cy="98" r="40" fill="var(--sky)"/><circle class="nq-morse" cx="160" cy="98" r="54"/></g>' +
    [0, 1, 2, 3].map(i => '<g class="nq-pick nq-k' + i + '" transform="translate(' + (91 + i * 46) + ' 202)"><rect x="-17" y="-17" width="34" height="34" rx="11"/><circle r="9" fill="var(--' + ['mint', 'amber', 'violet', 'sky'][i] + ')"/></g>').join('') + newsTip + '</svg>',
  react: () => '<svg viewBox="0 0 320 240" class="n-react"><rect class="nq-panel" x="34" y="26" width="252" height="92" rx="20"/>' +
    '<g class="nq-waves">' + [34, 42, 50].map((r, i) => '<circle class="nq-w nq-w' + i + '" cx="110" cy="72" r="' + r + '"/>').join('') + '</g>' + newsFace(110, 72, 27, 'var(--orange)') + newsFace(210, 72, 27, 'var(--mint)') +
    '<g class="nq-heart"><path d="M0 12C-22-3-13-19 0-8 13-19 22-3 0 12z"/></g>' +
    '<g class="nq-key nq-key0"><rect x="70" y="160" width="80" height="54" rx="15"/><path class="nq-hk" d="M110 199c-20-13-12-28 0-18 12-10 20 5 0 18z"/></g>' +
    '<g class="nq-key nq-key1"><rect x="170" y="160" width="80" height="54" rx="15"/><path class="nq-sk" d="M196 182h7l9-8v26l-9-8h-7zM219 180q6 7 0 14M225 175q10 12 0 24"/></g>' + newsTip + '</svg>',
  sound: () => '<svg viewBox="0 0 320 240" class="n-sound"><path class="nq-path" d="M122 120H206"/>' +
    '<g class="nq-pad"><rect x="30" y="74" width="92" height="92" rx="20"/>' + [14, 34, 52, 28, 44, 18].map((h, i) => '<rect class="nq-bar nq-b' + i + '" x="' + (46 + i * 11) + '" y="' + (120 - h / 2) + '" width="6" height="' + h + '" rx="3"/>').join('') + '</g>' +
    newsFace(246, 120, 38, 'var(--sky)') + '<g class="nq-note"><circle r="17"/><path d="M-4 7V-8l9-2v14"/><circle class="nq-nh" cx="-6.500" cy="7" r="3.200"/><circle class="nq-nh" cx="2.500" cy="4.500" r="3.200"/></g>' +
    '<g transform="translate(274 90)"><g class="nq-got"><circle r="13"/>' + newsTick + '</g></g></svg>',
  sos: () => '<svg viewBox="0 0 320 240" class="n-sos"><defs><clipPath id="nqPh"><rect x="104" y="14" width="112" height="212" rx="20"/></clipPath></defs><rect class="nq-panel" x="104" y="14" width="112" height="212" rx="20"/>' +
    '<g clip-path="url(#nqPh)"><rect class="nq-e nq-et" x="104" y="14" width="112" height="106"/><rect class="nq-e nq-eb" x="104" y="120" width="112" height="106"/><rect class="nq-e nq-el" x="104" y="14" width="56" height="212"/><rect class="nq-e nq-er" x="160" y="14" width="56" height="212"/></g>' +
    '<g class="nq-count" transform="translate(160 104)"><circle class="nq-ct" r="27"/><circle class="nq-cf" r="27" pathLength="100" transform="rotate(-90)"/><path class="nq-siren" d="M-9 8V1a9 9 0 0 1 18 0v7M-13 8h26v6h-26zM0-14v-5M-13-9l-4-4M13-9l4-4"/></g>' +
    '<rect class="nq-ping" x="136" y="176" width="48" height="34" rx="12"/>' + newsTip + '</svg>'
};

/* A row of slides that follows the finger; a flick's speed carries into the settle. */
function newsPager(view, track, count, onAt) {
  const wide = () => view.clientWidth || 1, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = wide(), at = 0, pos = 0, raf = 0, drag = null, near = 0;
  const put = p => {
    pos = p;
    track.style.transform = 'translate3d(' + p + 'px,0,0)';
    const n = Math.max(0, Math.min(count - 1, Math.round(-p / w)));
    if (n !== near) { near = n; onAt(n); }
  };
  const go = (i, v) => {
    at = Math.max(0, Math.min(count - 1, i));
    cancelAnimationFrame(raf);
    const to = -at * w;
    if (still) { put(to); return; }
    let x = pos, vel = v || 0, last = performance.now();
    const step = now => {
      const dt = Math.min(0.032, (now - last) / 1000) / 4;
      last = now;
      for (let k = 0; k < 4; k++) { vel += (-220 * (x - to) - 26 * vel) * dt; x += vel * dt; }
      if (Math.abs(vel) < 2 && Math.abs(x - to) < 0.3) { put(to); return; }
      put(x);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  view.addEventListener('pointerdown', e => {
    if (e.button || drag) return;
    cancelAnimationFrame(raf);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos, way: '', s: [[e.clientX, performance.now()]] };
  });
  view.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
    if (!drag.way && Math.hypot(dx, dy) > 6) {
      drag.way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.way === 'x') try { view.setPointerCapture(drag.id); } catch (err) { /* already lifted */ }
    }
    drag.s.push([e.clientX, now]);
    while (now - drag.s[0][1] > 100) drag.s.shift();
    if (drag.way !== 'x') return;
    e.preventDefault();
    const min = -(count - 1) * w, soft = d => (1 - 1 / (Math.abs(d) * 0.55 / (w * 0.35) + 1)) * w * 0.35 * Math.sign(d);
    let p = drag.from + dx;
    if (p > 0) p = soft(p); else if (p < min) p = min + soft(p - min);
    put(p);
  }, { passive: false });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, a = d.s[0], b = d.s[d.s.length - 1], v = b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) * 1000 : 0;
    drag = null;
    if (d.way !== 'x') { go(at); return; }
    const from = Math.round(-d.from / w);
    go(Math.max(from - 1, Math.min(from + 1, Math.round(-(pos + v * 0.22) / w))), v);
  };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  const ro = new ResizeObserver(() => { w = wide(); cancelAnimationFrame(raf); put(-at * w); });
  ro.observe(view);
  return { go, at: () => at, end() { ro.disconnect(); cancelAnimationFrame(raf); } };
}

/* The tour: one window of one size; Next never moves. */
var newsTour = null;
function newsTourClose() { if (!newsTour) return false; newsTour(); return true; }
/* A call coming in or going on goes first. */
function newsInCall() {
  let on = channelUp;
  return on;
}
function newsTourOpen(slides) {
  slides = (slides || []).filter(s => NEWS_ART[s[0]]);
  if (!slides.length || newsTour) return false;
  const n = slides.length, was = document.activeElement, root = document.createElement('div'), free = !newsInCall();
  root.className = 'wn-tour';
  root.innerHTML = '<div class="wn-dim"></div><div class="wn-box" tabindex="-1" role="dialog" aria-modal="true" aria-label="What\u{2019}s new">' +
    '<div class="wn-head"><b>What\u{2019}s new</b><button type="button" class="wn-x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="wn-view"><div class="wn-track">' + slides.map(s => '<section class="wn-slide" role="group"><div class="wn-art" aria-hidden="true">' + NEWS_ART[s[0]]() + '</div><div class="wn-text"><h3></h3><p></p></div></section>').join('') + '</div></div>' +
    '<div class="wn-foot"><button type="button" class="wn-prev" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><div class="wn-dots" aria-hidden="true">' + slides.map(() => '<i></i>').join('') + '</div>' +
    '<button type="button" class="wn-next"></button></div><p class="wn-live" aria-live="polite"></p></div>';
  const q = s => root.querySelector(s), secs = [...root.querySelectorAll('.wn-slide')], dots = [...root.querySelectorAll('.wn-dots i')];
  secs.forEach((s, i) => { s.setAttribute('aria-label', (i + 1) + ' of ' + n); s.querySelector('h3').textContent = slides[i][1]; s.querySelector('p').textContent = slides[i][2]; });
  const show = i => {
    secs.forEach((s, j) => { s.classList.toggle('on', j === i); s.setAttribute('aria-hidden', String(j !== i)); });
    dots.forEach((d, j) => d.classList.toggle('on', j === i));
    q('.wn-prev').classList.toggle('off', !i);
    q('.wn-next').textContent = i === n - 1 ? 'Got it' : 'Next';
  };
  document.body.append(root);
  show(0);
  const pg = newsPager(q('.wn-view'), q('.wn-track'), n, i => { show(i); q('.wn-live').textContent = (i + 1) + ' of ' + n + ': ' + slides[i][1]; buzz(6); });
  const watch = setInterval(() => { if (free && newsInCall()) close(); }, 400);
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pg.go(pg.at() + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Tab') {
      const b = [...root.querySelectorAll('button:not(.off)')], i = b.indexOf(document.activeElement);
      e.preventDefault();
      b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  };
  function close() {
    if (newsTour !== close) return;
    newsTour = null;
    clearInterval(watch);
    pg.end();
    removeEventListener('keydown', key, true);
    root.classList.remove('in');
    setTimeout(() => root.remove(), 260);
    if (was && was.focus) was.focus({ preventScroll: true });
  }
  newsTour = close;
  addEventListener('keydown', key, true);
  q('.wn-prev').onclick = () => pg.go(pg.at() - 1);
  q('.wn-next').onclick = () => { if (pg.at() === n - 1) { buzz(10); close(); } else pg.go(pg.at() + 1); };
  q('.wn-x').onclick = q('.wn-dim').onclick = close;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.classList.add('in');
    q('.wn-box').focus({ preventScroll: true });
    if (n > 1) setTimeout(() => root.classList.add('peek'), 700);
  }));
  return true;
}

/* Every update, newest first (Settings, More). */
function newsOpen() {
  let w = $('newsSheet');
  if (!w) {
    w = document.createElement('div');
    w.className = 'sheet';
    w.id = 'newsSheet';
    w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="What\u{2019}s new"><div class="sheet-head"><h2>What\u{2019}s new</h2><button class="icon-btn" aria-label="Close">\u{D7}</button></div></div>';
    w.querySelector('.icon-btn').onclick = () => { w.hidden = true; };
    w.onclick = e => { if (e.target === w) w.hidden = true; };
    const card = w.querySelector('.sheet-card');
    NEWS.forEach((u, i) => {
      const s = document.createElement('section'), h = document.createElement('h3'), m = document.createElement('small'), ul = document.createElement('ul');
      s.className = 'wn-up' + (i ? '' : ' now');
      h.textContent = u.name;
      const [y, mo, d] = u.d.split('-');
      m.textContent = verText(newsVer(u)) + ' \u{B7} ' + new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, mo - 1, d));
      u.items.forEach(([k, t]) => {
        const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('span');
        b.className = 'wn-k k-' + k; b.textContent = NEWS_KINDS[k]; p.textContent = t;
        li.append(b, p); ul.append(li);
      });
      s.append(h, m, ul);
      if (u.tour) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn wn-how'; b.textContent = 'See how it works';
        b.onclick = () => { buzz(10); newsTourOpen(u.tour); };
        s.append(b);
      }
      card.append(s);
    });
    document.body.append(w);
  }
  w.hidden = false;
  w.querySelector('.sheet-card').scrollTop = 0;
}

/* Right after an update. `s` is the last version whose news was shown. GirGir had no such
   mark before 1.20: a phone that already has a name, friends or groups counts as 1.19,
   a phone with nothing is someone new. */
(function newsInit() {
  const card = document.querySelector('#sheet .sheet-card');
  if (card) {
    const b = document.createElement('button');
    b.className = 'btn your-circle';
    b.id = 'btnNews';
    b.textContent = '\u{2728} What\u{2019}s new';
    b.onclick = newsOpen;
    card.append(b);
  }
  const now = NEWS[0].n;
  let seen = Number(prefGet(NEWS_KEY, '')) || 0;
  if (!seen) {
    const had = ['girgir-name', 'girgir-tour', 'girgir5g-groups', 'girgir5g-house'].some(k => prefGet(k, ''));
    seen = had ? 119 : now;
    prefSet(NEWS_KEY, String(seen));
  }
  let asked = false;
  try { asked = sessionStorage.getItem(NEWS_ASKED) === '1'; sessionStorage.removeItem(NEWS_ASKED); } catch (e) { /* no storage */ }
  if (seen >= now) return;
  const missed = NEWS.filter(u => u.n > seen), slides = [].concat(...missed.map(u => u.tour || [])).slice(0, 6);
  const tell = () => {
    /* The other page may have shown it meanwhile. */
    if ((Number(prefGet(NEWS_KEY, '')) || 0) >= now) return;
    if (newsTour || agreeUp() || !agreed() || newsInCall() || !quietNow()) { setTimeout(tell, 1500); return; }
    /* Marked when it is shown, so closing GirGir too early loses nothing. */
    prefSet(NEWS_KEY, String(now));
    glog('app', 'what is new shown, ' + verText(newsVer(NEWS[0])));
    if (slides.length) newsTourOpen(slides);
    else if (asked) newsOpen();
    else timedCard('GirGir is updated', NEWS[0].name, [{ label: 'What\u{2019}s new', value: 'see', primary: true }], 9000, 'no', true).then(v => { if (v === 'see') newsOpen(); });
  };
  setTimeout(tell, asked ? 300 : 1500);
})();
/* ---------------- boot ---------------- */

purgeStoredData();
load();
if (mode !== 'open') mode = 'hold';
ui.verFoot.textContent = 'v' + verText(APP_VERSION);
document.querySelectorAll('.mode').forEach(b =>
  b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
setMicGain(micGain);
updateVoiceBtn();
autoUpLook(true);
watchWorkerUpdates();
loadName();
initInstall();
initResume();
ui.togAwake.setAttribute('aria-pressed', String(keepAwake));
ui.togBg.setAttribute('aria-pressed', String(stayLinked));
ui.togHalf.setAttribute('aria-pressed', String(halfDuplex));
ui.togRoger.setAttribute('aria-pressed', String(rogerBeep));
updateTalk();
setPill('idle', 'IDLE');
initBattery();

/* ----- The start page, like the Internet one (owner, 27 December) -----
   The same pill bar: Calls (Create, Join, friends), Messages, Groups, Settings.
   Friends and groups saved on this phone link up here over the Wi-Fi or a
   hotspot with no codes, in the Android app; texts live on the Internet page. */
var homeTab = 'calls';
var HOME_TITLE = { calls: 'Calls', msgs: 'Messages', groups: 'Groups' };
function homeSaved() {
  try {
    let l = JSON.parse(localStorage.getItem('girgir5g-groups') || '[]');
    if (!Array.isArray(l)) l = [];
    const hh = JSON.parse(localStorage.getItem('girgir5g-house') || 'null');
    if (hh && hh.key && !l.some(g => g.key === hh.key)) l.unshift(hh);
    return l.filter(g => g && g.key && g.me).sort((x, y) => (y.usedAt || 0) - (x.usedAt || 0));
  } catch (e) { return []; }
}
function homePaint() {
  const bar = $('homeBar');
  if (!bar) return;
  const set = ui.sheet && !ui.sheet.hidden, keys = [...bar.querySelectorAll('.hm-k')];
  const at = keys.findIndex(b => set ? b.id === 'btnStartSettings' : b.dataset.home === homeTab);
  bar.style.setProperty('--at', at);
  keys.forEach((b, i) => { b.classList.toggle('on', i === at); if (i === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('homeTitle').textContent = HOME_TITLE[homeTab];
  $('homeTip').hidden = homeTab === 'msgs';
  homeLift();
}
/* Where notices sit: just above the bar, wherever this screen puts it. */
function homeLift() {
  const r = $('homeBar') && $('homeBar').getBoundingClientRect();
  if (r && r.height) $('viewSetup').style.setProperty('--hm-top', Math.round(innerHeight - r.top + 10) + 'px');
}
function homeSet(t) {
  if (!HOME_TITLE[t]) return;
  if (t !== homeTab) $('startLists').scrollTop = 0;
  homeTab = t;
  homeRender();
}
function homeEmpty(ic, title, sub, label, href) {
  const w = document.createElement('div');
  w.className = 'hm-empty';
  w.innerHTML = '<span aria-hidden="true"></span><b></b><small></small><a class="btn primary"></a>';
  w.children[0].textContent = ic; w.children[1].textContent = title; w.children[2].textContent = sub;
  w.children[3].textContent = label; w.children[3].href = href;
  return w;
}
function homeTile(ic, c, title, sub, fn) {
  const el = document.createElement('div');
  el.className = 'pl big hm-start';
  el.style.setProperty('--pc', c);
  el.innerHTML = '<button class="pl-who"><span class="pl-face" aria-hidden="true"></span><span class="pl-txt"><b></b><small></small></span></button>';
  el.querySelector('.pl-face').textContent = ic;
  el.querySelector('b').textContent = title;
  el.querySelector('small').textContent = sub;
  el.firstChild.onclick = () => { buzz(8); fn(); };
  return el;
}
/* A saved friend or group: a tap anywhere links up over this Wi-Fi. */
function homeCard(g, big) {
  const fr = g.kind === 'friend';
  const others = Object.keys(g.members || {}).filter(id => id !== g.me && !(g.removed || []).includes(id));
  const name = fr ? others.map(id => g.members[id] && g.members[id].name).find(Boolean) || g.peer || g.name || 'Friend' : g.name || 'Group';
  const sub = fr ? 'Over this Wi-Fi' : others.length ? (others.length + 1) + ' people' : 'Just you so far';
  const el = document.createElement('div');
  el.className = 'pl' + (big ? ' big' : '') + (fr ? '' : ' is-group');
  el.style.setProperty('--pc', g.color || RING_COLORS[[...g.key].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length]);
  el.innerHTML = '<a class="pl-who"><span class="pl-face"></span><span class="pl-txt"><b></b><small></small></span></a><a class="pl-call" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="solid" d="M6.6 3.5h3l1.6 4.4-2.1 1.4a10.5 10.5 0 0 0 5.6 5.6l1.4-2.1 4.4 1.6v3a2 2 0 0 1-2.2 2A15.6 15.6 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/></svg></a>';
  el.querySelector('.pl-face').textContent = g.icon || [...String(name).trim()][0].toUpperCase();
  el.querySelector('b').textContent = name;
  el.querySelector('small').textContent = sub;
  el.firstChild.setAttribute('aria-label', (fr ? 'Call ' : 'Join ') + name + ' over this Wi-Fi');
  el.querySelectorAll('a').forEach(a => { a.href = 'cell/index.html?house=1&via=wifi&g=' + encodeURIComponent(g.me); });
  return el;
}
function homeRender() {
  const list = $('plList');
  if (!list) return;
  homePaint();
  const lan = !!window.girgirLan, saved = homeSaved();
  list.innerHTML = '';
  if (homeTab === 'msgs') {
    list.append(homeEmpty('\u{1F4AC}', 'Messages', 'Your texts with friends are on the Internet page.', 'Open messages', 'cell/index.html?home=msgs'));
    return;
  }
  const mine = lan ? saved.filter(g => (g.kind === 'friend') === (homeTab === 'calls')) : [];
  if (homeTab === 'calls') {
    list.append(homeTile('\u{1F4E1}', '#5fd6c3', 'Create', 'Start a channel', () => ui.btnCreate.click()),
      homeTile('\u{1F4F7}', '#8fb4ef', 'Join', 'Scan their code', () => ui.btnJoin.click()));
  } else if (!mine.length) {
    list.append(lan
      ? homeEmpty('\u{1F3E0}', 'No groups yet', 'Make one on the Internet page. After that it links here too.', 'Make a group', 'cell/index.html?home=groups')
      : homeEmpty('\u{1F3E0}', 'Groups', 'Without internet, groups link up only in the Android app.', 'Open Internet groups', 'cell/index.html?home=groups'));
  }
  mine.forEach((g, i) => list.append(homeCard(g, i < 4 && mine.length > 1)));
}
/* How to, Morse and the phone test. */
function moreOpen() {
  let w = $('moreSheet');
  if (!w) {
    w = document.createElement('div');
    w.className = 'sheet pl-sheet';
    w.id = 'moreSheet';
    w.hidden = true;
    w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="More"><div class="sheet-head"><h2>More</h2><button class="icon-btn" aria-label="Close">&times;</button></div><div class="pl-tiles"></div></div>';
    const close = () => { w.hidden = true; };
    w.onclick = e => { if (e.target === w) close(); };
    w.querySelector('.icon-btn').onclick = close;
    [['\u{1F4D6}', 'How to', 'Pictures and help', () => ui.btnGuide.click()],
      ['\u{1F4DF}', 'Morse', 'Learn and practise', () => ui.btnDrill.click()],
      ['\u{1FA7A}', 'Test phone', 'Sound, camera, link', () => $('linkDiag').click()]
    ].forEach(([ic, t, s, fn]) => {
      const b = document.createElement('button');
      b.innerHTML = '<span aria-hidden="true">' + ic + '</span><b>' + t + '</b><small>' + s + '</small>';
      b.onclick = () => { close(); fn(); };
      w.querySelector('.pl-tiles').append(b);
    });
    document.body.append(w);
  }
  w.hidden = false;
}
if ($('homeBar')) {
  $('btnMorePlus').onclick = moreOpen;
  $('homeBar').addEventListener('click', e => {
    const b = e.target.closest('[data-home]');
    if (b) { buzz(8); homeSet(b.dataset.home); }
  });
  if (ui.sheet) new MutationObserver(homePaint).observe(ui.sheet, { attributes: true, attributeFilter: ['hidden'] });
  if (window.ResizeObserver) { const o = new ResizeObserver(homeLift); o.observe($('homeBar')); o.observe($('viewSetup')); }
  homeRender();
}

/* Sent here by Girgir 5G: to switch because mobile data dropped
   (?from=5g), or to install this app as its offline mode (?install=5g). */
try {
  const q = new URLSearchParams(location.search);
  if (q.get('from') === '5g') {
    history.replaceState(null, '', location.pathname);
    toast('Offline mode. Pair again here: Create on one phone, Join on the other, ' +
      'both on the same Wi-Fi or hotspot.', 9000);
  } else if (q.get('install') === '5g') {
    history.replaceState(null, '', location.pathname);
    installFor5g = true;
    showInstallFor5g();
  }
} catch (e) { /* ignore */ }

if (!navigator.mediaDevices || !window.RTCPeerConnection) {
  ui.btnCreate.disabled = ui.btnJoin.disabled = true;
  toast('This browser cannot do WebRTC. Open the page over HTTPS.', 8000);
}

/* Phones without a native QR decoder fetch the fallback now, while there is
   still a network, so that pairing works offline later. */
nativeDetector().then(d => { if (!d) loadJsQR().catch(() => {}); });

/* isSecureContext is the browser's own verdict, so it also covers a LAN
   origin whitelisted for testing, which a protocol/hostname check misses. */
const secureHere = window.isSecureContext === true;
if ('serviceWorker' in navigator && window === window.top && secureHere) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

})();
