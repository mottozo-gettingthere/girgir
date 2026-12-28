//#wifi
/* Girgir — peer-to-peer LAN intercom. No server, no internet.
   Signalling is a two-step QR exchange; audio and control run over WebRTC. */
//#cell
/* Girgir 5G — the cellular version of Girgir, a separate app beside it.
   Audio and control still run phone to phone over WebRTC, but over any
   internet path: 4G, 5G or Wi-Fi. A public STUN server tells each phone its
   outside address, and an optional TURN relay carries the voice when a mobile
   network will not let the phones reach each other. Invites travel as links
   through the phone's share sheet - WhatsApp, AirDrop, Bluetooth - so the
   phones can be anywhere. With the Worker's meeting point an invite is one
   link with nothing sent back, and a dropped call relinks by itself; without
   it, pairing is the same two-step exchange as Girgir's.

   When the link drops for good, or the phone loses its data, the app sends
   people to Girgir, the Wi-Fi version, which needs no internet at all. */
//#both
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
//#wifi
const APP_VERSION = 120;
const CODE_OF = 12;
//#cell
const APP_VERSION = 67;
const CODE_OF = 56;
//#both

/* Shown as 0.NN. The updater still compares the whole number, so a phone on
   45 is offered 46 exactly as before. */
//#wifi
function verText(n) { return n >= 100 ? (n / 100).toFixed(2) : '0.' + String(n).padStart(2, '0'); }
//#cell
function verText(n) { return '5G 0.' + String(n).padStart(2, '0'); }
//#both

const REMEMBER_SETTINGS = false;
//#wifi
const INSTALLED_KEY = 'girgir-installed';
//#cell
/* Girgir and Girgir 5G share one origin, so they share localStorage. This
   app only ever touches its own keys (girgir5g-...) plus the name, which the
   two apps share on purpose so you are named the same in both. */
const OWN_PREFIX = 'girgir5g-';
const INSTALLED_KEY = 'girgir5g-installed';
//#both
const NAME_KEY = 'girgir-name';
//#wifi
const LAST_KEY = 'girgir-last';
/* Also kept: choices the person made that both modes share (ping sound,
   vibration, the floating talk button) and the app's update notes. They
   hold no call data. Without them every launch in this mode forgot them. */
const SHARED_KEEP_KEYS = ['girgir-news', 'girgir-agreed', 'girgir-mutes', 'girgir-av', 'girgir-avs', 'girgir-av-pic', 'girgir-av-pics', 'girgir-name-font', 'girgir-name-fonts', 'girgir-ping-tone', 'girgir-sos', 'girgir-pulse-view', 'girgir-fun-key', 'girgir-react-key', 'girgir-log', 'girgir-full-call', 'girgir-bar-reel', 'girgir-call-ear', 'girgir-native-voice', 'girgir-datasaver', 'girgir-show-call', 'girgir-vibe', 'girgir-bubble', 'girgir-bubble-asked',
  'girgir-morse-sort', 'girgir-morse-show', 'girgir-morse-guide', 'girgir-tour',
  'girgir-game', 'girgir-tables', 'girgir-words-seen', 'girgir-update-checked', 'girgir-update-auto', 'girgir-update-ready', 'girgir-people-view', 'girgir-replay', 'girgir-mood', 'girgir-show-batt', 'girgir-show-net', 'girgir-songs', 'girgir-voice-amt', 'girgir-songbook', 'girgir-clean', 'girgir-saver', 'girgir-holdhint', 'girgir-status', 'girgir-status-at', 'girgir-bio', 'girgir-friendable', 'girgir-ftag', 'girgir-push-token', 'girgir-beta', 'girgir-ear', 'girgir-lefty', 'girgir-follow', 'girgir-push-hand', 'girgir-links-asked', 'girgir-links-want', 'girgir-pad-shake', 'girgir-pad-words', 'girgir-piano-tune', 'girgir-guitar-tune', 'girgir-touch-strength', 'girgir-feel-keys', 'girgir-metro', 'girgir-ringtone', 'girgir-loop-mixok', 'girgir-loop-tour', 'girgir-trivia', 'girgir-trivia-seen'];
const KEEP_KEYS = [INSTALLED_KEY, NAME_KEY, LAST_KEY].concat(SHARED_KEEP_KEYS);
/* Girgir 5G (/cell/) is a separate app on this same origin, so it shares
   this storage. Its keys start with this and are left alone. */
const OTHER_APP_PREFIX = 'girgir5g-';
//#cell
const LAST_KEY = 'girgir5g-last';
const WIFI_OK_KEY = 'girgir5g-wifi-ok';
const WIFI_INSTALLED_KEY = 'girgir-installed';
const KEEP_KEYS = [INSTALLED_KEY, LAST_KEY, WIFI_OK_KEY, OWN_PREFIX + 'house', OWN_PREFIX + 'groups', OWN_PREFIX + 'lastcall', OWN_PREFIX + 'calls', OWN_PREFIX + 'dm', OWN_PREFIX + 'dmaway', OWN_PREFIX + 'dmasked', OWN_PREFIX + 'dmkeep', OWN_PREFIX + 'backupat', OWN_PREFIX + 'huddle', OWN_PREFIX + 'rings', OWN_PREFIX + 'autoup', OWN_PREFIX + 'carry', OWN_PREFIX + 'webpush'];

/* The Worker: a small Cloudflare Worker (turn-worker/ in this repository)
   that hands out TURN relay credentials good for a few hours, and is the
   meeting point for one-link invites and relinking by itself. Empty means
   neither: direct links only, and invites that need a reply sent back. The
   credentials live in the Worker, never in this file. GIRGIR_ENDPOINT lets a
   local test point it elsewhere. */
const RELAY_ENDPOINT = window.GIRGIR_ENDPOINT || 'https://girgir-turn.mottozo.workers.dev';
const CACHE_PREFIX = 'girgir5g-';
//#both

const ui = {
  brandDot: $('brandDot'), pill: $('statePill'), bars: $('bars'), help: $('btnHelp'),
  views: {
    setup: $('viewSetup'), help: $('viewHelp'), code: $('viewCode'),
//#wifi
    scan: $('viewScan'), live: $('viewLive'), drill: $('viewDrill')
//#cell
    scan: $('viewScan'), live: $('viewLive'), drill: $('viewDrill'),
    landing: $('viewLanding')
//#both
  },
//#cell
  btnShare: $('btnShare'), btnPasteReply: $('btnPasteReply'), replyRow: $('replyRow'),
  codeAge: $('codeAge'), qrBox: $('qrBox'), pasteBox: $('pasteBox'),
  btnPasteClip: $('btnPasteClip'), btnScanQR: $('btnScanQR'),
  linkDropWifi: $('linkDropWifi'),
  landStep: $('landStep'), landHead: $('landHead'), landText: $('landText'),
  btnLandCopy: $('btnLandCopy'), btnLandHome: $('btnLandHome'),

//#both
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
//#wifi
  pasteText: $('pasteText'), btnPaste: $('btnPaste'),
//#cell
  pasteText: $('pasteText'), pasteRow: $('pasteRow'), btnPaste: $('btnPaste'), btnOpenApp: $('btnOpenApp'),
//#both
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
//#wifi
  flash: $('flash'), toast: $('toast'), remoteAudio: $('remoteAudio'),
  btnBack: $('btnBack'), pop: $('pop'), popTitle: $('popTitle'), popText: $('popText'), btnPopOk: $('btnPopOk')
//#cell
  flash: $('flash'), toast: $('toast'),
  joinSteps: $('joinSteps'), btnBack: $('btnBack'), pop: $('pop'), popTitle: $('popTitle'), popText: $('popText'), btnPopOk: $('btnPopOk'), remoteAudio: $('remoteAudio')
//#both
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
//#cell
      /* Only this app's own keys: the rest of the origin belongs to Girgir. */
//#both
      const drop = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
//#wifi
        if (k && !KEEP_KEYS.includes(k) && !k.startsWith(OTHER_APP_PREFIX)) drop.push(k);
//#cell
        if (k && k.startsWith(OWN_PREFIX) && !KEEP_KEYS.includes(k)) drop.push(k);
//#both
      }
      drop.forEach(k => localStorage.removeItem(k));
    }
    sessionStorage.clear();
  } catch (e) { /* storage blocked */ }
//#wifi
  try {
    if (indexedDB.databases) {
      indexedDB.databases()
        /* Your own sound pads (Music › Mine) are kept. */
        .then(dbs => dbs.forEach(db => db.name && db.name !== 'girgir-sounds' && db.name !== 'girgir-dmfiles' && indexedDB.deleteDatabase(db.name)))
        .catch(() => {});
    }
  } catch (e) { /* not supported */ }
//#both
}

function load() {
  if (!REMEMBER_SETTINGS) return;
  try {
//#wifi
    const s = JSON.parse(localStorage.getItem('girgir') || '{}');
//#cell
    const s = JSON.parse(localStorage.getItem('girgir5g-settings') || '{}');
//#both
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
//#wifi
    localStorage.setItem('girgir', JSON.stringify({ mode, halfDuplex, hd2: true, rogerBeep, volume }));
//#cell
    localStorage.setItem('girgir5g-settings', JSON.stringify({ mode, halfDuplex, hd2: true, rogerBeep, volume }));
//#both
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
//#cell
  if ($('dmSheet') && !$('dmSheet').hidden) { dmClose(); return true; }
  if ($('moveSheet') && !$('moveSheet').hidden) { moveClose(); return true; }
  if ($('callsSheet') && !$('callsSheet').hidden) { callsClose(); return true; }
  for (const id of ['friendQrSheet', 'personPlSheet', 'addSheet', 'moreSheet']) if ($(id) && !$(id).hidden) { $(id).hidden = true; return true; }
  if (phone && phone.st === 'end') { phoneClose(); return true; }
//#both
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
//#cell
  if ($('houseSheet') && !$('houseSheet').hidden) { $('houseSheet').hidden = true; return true; }
  if ($('groupSheet') && !$('groupSheet').hidden) { $('groupSheet').hidden = true; return true; }
  if ($('relinkSheet') && !$('relinkSheet').hidden) { $('relinkSheet').hidden = true; return true; }
//#both
  if (ui.morseSheet && !ui.morseSheet.hidden) { ui.btnMorseClose.click(); return true; }
//#wifi
  if ($('moreSheet') && !$('moreSheet').hidden) { $('moreSheet').hidden = true; return true; }
//#both
  const v = Object.keys(ui.views).find(k => !ui.views[k].hidden) || 'setup';
//#wifi
  if (v === 'setup' && homeTab !== 'calls') { homeSet('calls'); return true; }
//#both
  if (v === 'help') { show(helpReturn); return true; }
//#cell
  /* On the main page, Back goes to Calls first. */
  if (v === 'setup' && homeTab !== 'calls') { homeSet('calls'); return true; }
//#both
  if (v === 'drill') { closeDrill(); return true; }
  if (v === 'code') { ui.cancel1.click(); return true; }
  if (v === 'scan') { ui.cancel2.click(); return true; }
  if (v === 'landing' && ui.btnLandHome) { ui.btnLandHome.click(); return true; }
  if (v === 'live' && adding) { cancelAdd(); return true; }
  /* Back from Morse on the clean screen: the Call mode. */
  if (v === 'live' && typeof fxOpen !== 'undefined' && fxOpen) { fxToggle(false); return true; }
  if (v === 'live' && typeof cleanScreen !== 'undefined' && cleanScreen && ui.views.live.classList.contains('morse-on')) { setCleanMode('call'); return true; }
  /* In a call, Back from the full tools goes to the clean screen first. */
  if (v === 'live' && channelUp && typeof cleanScreen !== 'undefined' && !cleanScreen && !ui.views.live.classList.contains('morse-on') && !fullCallPref()) { setClean(true); return true; }
//#cell
  /* From the tools, back to the phone screen. */
  if (v === 'live' && phone && phone.min) return phoneMin(false);
//#both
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

//#wifi
/* A highlighted card for the steps that matter (connected, something went
   wrong). One that needs the person (kind 'err') stays until they tap OK;
   the others stay long enough to read in full, then go by themselves. */
//#cell
/* A highlighted card for the steps that matter (invite sent, connected,
   something went wrong). One that needs the person (kind 'err') stays until
   they tap OK; the others stay long enough to read in full, at an easy
   pace, then go by themselves (or on a tap). */
//#both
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
//#wifi
function oops(what) { return e => pop('Something went wrong', friendly(e, what), 'err'); }
//#cell
function oops(what) { return e => pop('Something went wrong', friendly(e, what), 'err', 9000); }
//#both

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

