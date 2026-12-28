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
/* Two keys that everyone sees and hears (owner, 28 December: "interaction
   buttons, one visual and one sounds that can be picked from music, even recorded
   under Mine"). A tap sends the one on the key; holding opens the picker. What
   is sent grows out of the avatar that sent it, in the band (bandGrow). */
var funKey = prefGet('girgir-fun-key', 'horn'), reactKey = prefGet('girgir-react-key', '\u270B');
/* A fun sound by its id, one of the Mine pads as 'm:' and its sound's hash. */
function soundList() {
  /* People's own recordings first (owner, 28 December: "these should be handy"). */
  return musPads.map((p, i) => p && { id: 'm:' + p.h, face: '<span class="pd" style="--c:' + MUS_PAD_COLORS[i] + '">\u266A</span>', name: p.name, pad: i }).filter(Boolean)
    .concat(FUN_SOUNDS.filter(f => !f.off).map(f => ({ id: f.id, face: f.face, name: f.name.toLowerCase() })));
}
const soundNow = () => { const l = soundList(); return l.find(f => f.id === funKey) || l.find(f => f.pad === undefined); };
const reactNow = () => Math.max(0, REACTS.findIndex(r => r[0] === reactKey));
function soundHit(s) { const b = $('btnFunKey'); if (s.pad !== undefined) mineHit(s.pad, b); else funHit(s.id, b); buzz(12); }
function funKeySet(id) { funKey = id; prefSet('girgir-fun-key', id); paintFunKey(); }
function paintFunKey() {
  const b = $('btnFunKey'), e = $('btnReact');
  if (!b || !e) return;
  const f = soundNow(), r = REACTS[reactNow()];
  b.querySelector('i').innerHTML = f.face;
  b.querySelector('small').textContent = f.name;
  b.setAttribute('aria-label', 'Sound: ' + f.name + '. Tap: everyone hears it. Hold to pick another');
  e.querySelector('i').textContent = r[0];
  e.querySelector('small').textContent = r[3].toLowerCase();
  e.setAttribute('aria-label', 'Reaction: ' + r[3].toLowerCase() + '. Tap: everyone sees it. Hold to pick another');
}
holdPick($('btnFunKey'), {
  label: 'Sounds',
  items: () => [{ id: 'go', face: '\u{1F399}\uFE0F', name: 'record' }]
    .concat(mineGifts().slice(0, 4).map(g => ({ id: 'g:' + g.h, face: '\u{1F381}', name: g.nm })), soundList()),
  current: () => soundNow().id,
  tap: () => soundHit(soundNow()),
  pick: id => {
    const free = musPads.findIndex(p => !p);
    /* Record one right here; it goes on this key. A sound a friend sent: the same. */
    if (id === 'go' || id.startsWith('g:')) {
      if (free < 0) { toast('All 8 pads are full. Remove one in Music, Mine', 3000); return; }
      if (id === 'go') { mineSheetOpen(free); mineForKey = true; }
      else mineKeepGift(id.slice(2), free).then(ok => { if (ok) { funKeySet('m:' + id.slice(2)); mineHit(free, $('btnFunKey')); } });
      return;
    }
    funKey = id; prefSet('girgir-fun-key', id); paintFunKey(); soundHit(soundNow());
  }
});
holdPick($('btnReact'), {
  label: 'Reactions',
  items: () => reactItems(true),
  current: () => String(reactNow()),
  tap: () => reactKeyHit(),
  pick: id => { reactKey = REACTS[Number(id)][0]; prefSet('girgir-react-key', reactKey); paintFunKey(); reactKeyHit(); }
});
function reactKeyHit() {
  const b = $('btnReact');
  reactSend('*', reactNow());
  b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
}
setTimeout(paintFunKey, 0);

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
//#wifi
  'callPhrase', 'togRange', 'groupRow', 'btnAdd', 'meters'].forEach(k => {
//#cell
  'callPhrase', 'togRange', 'groupRow', 'btnAdd', 'meters',
  'btnShare', 'btnPasteReply', 'replyRow', 'codeAge', 'qrBox', 'pasteBox', 'btnPasteClip',
  'btnScanQR', 'linkDropWifi',
  'landStep', 'landHead', 'landText', 'btnLandCopy', 'btnLandHome'].forEach(k => {
//#both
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
//#wifi
  sound: ['ringPref', 'tonePref', 'vibePref', 'prefNote', 'togHalf', 'togRoger'],
//#cell
  sound: ['togCallEar', 'ringPref', 'tonePref', 'vibePref', 'prefNote', 'togHalf', 'togRoger'],
//#both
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
//#wifi
  if (installFor5g) { showInstallFor5g(); return; }
//#both
  if (isStandalone() || alreadyInstalled()) return;
//#wifi
  ui.installText.textContent = 'Install it so it runs with no internet.';
//#cell
  ui.installText.textContent = 'Install Girgir 5G so it opens like an app.';
//#both
  ui.btnInstall.hidden = false;
  ui.installBar.hidden = false;
});

window.addEventListener('appinstalled', () => {
  installEvent = null;
  markInstalled();
//#wifi
  if (installFor5g) showInstallFor5g();
//#both
});

ui.btnInstall.onclick = async () => {
  if (!installEvent) return;
  installEvent.prompt();
  let outcome = 'dismissed';
  try { outcome = (await installEvent.userChoice).outcome; } catch (e) {}
  installEvent = null;
  ui.btnInstall.hidden = true;
  if (outcome === 'accepted') markInstalled();
//#wifi
  if (installFor5g) showInstallFor5g();
//#both
};

ui.btnInstallHide.onclick = markInstalled;

ui.btnUpdate.onclick = () => applyUpdate();
ui.btnDropPair.onclick = () => {
  ui.dropBar.hidden = true;
//#cell
  clearTimeout(referTimer);
//#both
  clearTimeout(standbyTimer);
  standby().catch(e => toast(e.message || 'Could not start', 5000));
};

//#wifi
ui.btnRelink.onclick = () =>
//#cell
/* Relink (top right in a call): a QR code and a link that bring someone
   back, for them to scan or open (in a household, everyone in it can use
   it), and Reconnect now to try by itself. Without a link to share (the
   two-way codes) it makes a fresh invite, as before. */
function rejoinLink() {
  if (house) { const h = houseLoad(); return h ? houseLink(h.key) : ''; }
  if (pair && pair.secret && !pair.closed) return linkFor(PAIR_TAG + pair.secret);
  return '';
}
function reconnectNow() {
  if (house) { houseRelink(); return; }
//#both
  relink().catch(e => toast(e.message || 'Could not relink', 5000));
//#cell
}
function openRelink() {
  const url = rejoinLink();
  const sheet = $('relinkSheet');
  if (!url || !sheet) { reconnectNow(); return; }
  const h = house ? houseLoad() : null;
  $('relinkText').textContent = h
    ? 'Someone in ' + (h.name || 'the group') + ' dropped out? Let them scan this, or send them the link. Opening it brings them back.'
    : 'They dropped out? Let them scan this, or send them the link. Opening it links you up again.';
  try { drawQR(url, $('relinkQR')); } catch (e) { /* too long for a QR: the link still works */ }
  $('btnRelinkSend').onclick = async () => {
    const text = 'Girgir: tap to link up again';
    try {
      if (navigator.share) { await navigator.share({ title: 'Girgir', text, url }); pop('Link sent', 'They link up again as soon as they open it.', 'ok'); return; }
      await navigator.clipboard.writeText(text + '\n' + url);
      pop('Link copied', 'Paste it into WhatsApp or any chat and send it.', 'ok');
    } catch (e) { if (!(e && e.name === 'AbortError')) window.prompt('Copy this link', url); }
  };
  $('btnRelinkNow').onclick = () => { sheet.hidden = true; reconnectNow(); };
  sheet.hidden = false;
}
ui.btnRelink.onclick = openRelink;
if ($('btnRelinkClose')) $('btnRelinkClose').onclick = () => { $('relinkSheet').hidden = true; };

/* Relink in a household: back to the room, and link again with everyone
   seen there who is not linked. */
function houseRelink() {
  const hs = house;
  if (!hs) return;
  if (!hs.open) { hs.tries = 0; houseConnect(); toast('Linking up again\u2026', 2500); return; }
  houseHere();
  const h = houseLoad();
  Object.keys(hs.seen).forEach(id => {
    const x = houseExtra(id);
    if (x && x.joined) return;
    if (x) closeExtra(x);
    if (h && h.me < id) houseOffer(id, hs.seen[id]);
  });
  toast('Linking up again\u2026', 2500);
}
//#both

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
//#cell
  if (long && house) houseProbe();
//#both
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

//#wifi
