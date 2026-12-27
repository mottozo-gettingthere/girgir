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
  if (!on && typeof cleanMode !== 'undefined' && cleanMode === 'morse') { cleanMode = 'call'; if (typeof cleanScreen !== 'undefined' && cleanScreen) { stageShow('voice'); paintMode(); } }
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

