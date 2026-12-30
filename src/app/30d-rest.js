/* ----- Energy saving: a quiet call rests (owner, 30 December: "couples who keep connection
   up all time ... keep some services till activity arises"; and friends' phones got warm) -----
   The link stays up; what serves nobody stops until something happens. A touch, a press on
   Talk, a voice or any message wakes it (`napWake`).
   1  somebody's microphone is open but it is quiet: the pictures stop, the checks slow down.
   2  nobody's is: also the microphone, the sound engine, the silent voice stream and the
      loudspeakers' streams stop, and in the Android app the screen may go dark.
   An iPhone never goes past the slow checks: it may refuse to give the sound back.
   Settings > Energy saving: Off, Auto (after 2 quiet minutes) or Max (after 20 seconds). */
var NAP_MS = { auto: 120000, on: 20000 };
/* What the phones tell each other by themselves: nobody did anything. */
var NAP_IDLE = new Set(['hb', 'hbr', 'stat', 'prof', 'lv', 'roster', 'range', 'sig', 'name']);
var napPref = prefGet('girgir-energy', prefGet('girgir-saver', '1') === '0' ? 'off' : 'auto');
var napOn = 0, napAt = Date.now(), napT = 0, napClocks = new Map(), napGame = '', napSends = 0;
if (napPref !== 'off' && napPref !== 'on') napPref = 'auto';

/* A clock that ticks slower while the call rests. `napClr` stops it. */
function napInt(fn, ms, slow) {
  const c = { fn, ms, slow, id: 0 };
  c.id = setInterval(fn, napOn ? slow : ms);
  napClocks.set(c, 1);
  return c;
}
function napClr(c) { if (c && c.fn) { clearInterval(c.id); napClocks.delete(c); } else clearInterval(c); }
function napClockSet() { napClocks.forEach((v, c) => { clearInterval(c.id); c.id = setInterval(c.fn, napOn ? c.slow : c.ms); }); }

/* A message came or went. */
function napNote(m) {
  if (!m || NAP_IDLE.has(m.t)) return;
  /* An open game table repeats itself every 5 seconds. */
  if (m.t === 'tg' && m.k === 'hi') return;
  if (m.t === 'tg' && m.k === 'st') { const k = m.id + '/' + (m.s && m.s.v); if (k === napGame) return; napGame = k; }
  napTouch();
}
function napTouch() { napAt = Date.now(); if (napOn) napWake(); }
['pointerdown', 'pointerup', 'keydown', 'input', 'wheel'].forEach(k => window.addEventListener(k, napTouch, { capture: true, passive: true }));
document.addEventListener('visibilitychange', napTouch);
document.addEventListener('girgir:linked', napTouch);
document.addEventListener('girgir:phonecall', napTouch);

/* Something of ours is running: nothing rests. */
function napBusy() {
  if (phoneBusy || micTesting || recSession || musMic || mineRec || songRun || metroOn || loopS.run || replayingClip || mediaOut.length || sosMine || sosOthers.size) return true;
//#cell
  if (hearOn || ringOut || ringIn || dmRec) return true;
//#both
  return false;
}
function napWait() { return napPref === 'auto' && myBattery && myBattery.lvl <= 30 && !myBattery.chg ? 45000 : NAP_MS[napPref]; }
function napCheck() {
  if (!channelUp || napPref === 'off') { if (napOn) napWake(); return; }
  const lv = anyTalk() ? 1 : 2;
  if (napOn) { if (napOn !== lv) napWake(); return; }
  if (Date.now() - napAt < napWait() || napBusy()) return;
  napGo(lv);
}
document.addEventListener('girgir:channel', ev => {
  clearInterval(napT);
  napAt = Date.now();
  if (ev.detail && ev.detail.up) napT = setInterval(napCheck, 5000);
  else if (napOn) napWake();
});

function napDeep() { return napOn === 2 && !hasAudioSession(); }
/* A web page is kept alive by its microphone and its sound: only the app may drop them off screen. */
function napQuiet() { return napDeep() && !window.girgirNativeVoice && (appKeepsAlive || !document.hidden); }
function napGo(lv) {
  napOn = lv;
  document.body.classList.add('resting');
  napClockSet();
  saverCheck();
  if (napDeep()) {
    napSend(false);
    if (napQuiet()) {
      voiceEls().forEach(e => { try { e.pause(); } catch (x) {} });
      micPolicy();
      if (actx && actx.state === 'running') actx.suspend().catch(() => {});
    }
    /* The app's call goes on with the screen dark; a web page's might not. */
    if (appKeepsAlive && wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
  }
  bandSay();
  glog('energy', lv === 2 ? 'resting' : 'resting, a microphone is open');
  document.dispatchEvent(new CustomEvent('girgir:rest', { detail: { on: napDeep() } }));
}
function napWake() {
  if (!napOn) return;
  napOn = 0; napAt = Date.now();
  document.body.classList.remove('resting');
  /* What is heard comes first. */
  if (channelUp) { voicesPlay(); napSend(true); audio(); }
  napClockSet();
  saverCheck();
  if (channelUp) { micPolicy(); if (!document.hidden) requestWakeLock(); }
  meterKick();
  bandSay();
  glog('energy', 'awake');
  document.dispatchEvent(new CustomEvent('girgir:rest', { detail: { on: false } }));
}
function napPcs() { return [pc].concat(extras.map(x => x.pc)).filter(p => p && p.connectionState !== 'closed'); }
/* The voice stream to each phone, on or off. On is tried until it is so: a stream left
   off would be a voice nobody hears. */
async function napSend(on) {
  const run = ++napSends;
  for (let n = 0; n < 12 && run === napSends; n++) {
    let left = 0;
    for (const p of napPcs()) for (const s of p.getSenders()) {
      if ((s.track && s.track.kind !== 'audio') || !s.getParameters) continue;
      try {
        const prm = s.getParameters(), e = prm.encodings && prm.encodings[0];
        if (!e || (e.active !== false) === on) continue;
        e.active = on;
        await s.setParameters(prm);
      } catch (e) { left++; }
    }
    if (!left) return;
    await new Promise(r => setTimeout(r, 60));
  }
}
function napSet(v) {
  napPref = v; prefSet('girgir-energy', v);
  glog('setting', 'girgir-energy ' + v);
  napTouch(); napPaint(); saverCheck();
}
function napPaint() {
  const row = $('energyChips');
  if (!row) return;
  const L = { off: ['Off', 'Everything stays ready all the time.'], auto: ['Auto', 'After 2 quiet minutes the call rests. A touch or a voice wakes it.'], on: ['Max', 'Rests after 20 seconds, with no moving pictures. The first word can come a moment late.'] };
  row.innerHTML = '';
  Object.keys(L).forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = L[k][0];
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === napPref));
    b.onclick = () => { buzz(6); napSet(k); };
    row.append(b);
  });
  $('energySay').textContent = L[napPref][1];
}
napPaint();
