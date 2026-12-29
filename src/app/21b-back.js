/* ----- Back, one step at a time (owner, 29 December) -----
   Any screen of a call -> Pulse -> the call screen -> a question: the main page with the
   call still on, or hang up. On the main page during a call: leave GirGir and keep
   talking, or hang up and close. With no call: Back twice closes. Back on a question only
   puts it away, so no number of presses ever ends a call. goBack is in 01-start.js.
   `callAside`: the main page is up while the call goes on behind it. */
var askedBack = null, backTwice = 0, asideT = 0;
function callOn() {
//#wifi
  return !!(channelUp || pc);
//#cell
  return !!(channelUp || house || pc || ringOut);
//#both
}
/* For code that used "the call screen is up" to mean "there is a call". */
function liveUp() { return !ui.views.live.hidden || callAside; }
function callPeer() {
  const g = bandGroup();
//#cell
  if (ringOut && ringByKey(ringOut.key)) return ringName(ringByKey(ringOut.key));
//#both
  return g ? (g.kind === 'friend' ? g.peer || g.name || 'your friend' : g.name || 'your group') : peerName || '';
}
function callSay() {
  const who = callPeer();
//#cell
  if (ringOut) return 'Calling ' + who;
//#both
  return anyLinkOpen() ? 'On a call' + (who ? ' with ' + who : '') : 'Waiting for ' + (who || 'someone to join');
}
const BK_PHONE = 'M6 3l3 5-2 2c1 3 4 6 7 7l2-2 5 3c0 2-2 3-4 3C10 21 3 14 3 7c0-2 1-4 3-4z';
const BK_HANG = 'M3 14.5c5-4.7 13-4.7 18 0l-2.2 2.6-3.6-1.6v-2.6a12 12 0 0 0-6.4 0v2.6l-3.6 1.6z';
const bkOn = (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><circle r="15" fill="#3ddcc4" stroke="#121a20" stroke-width="4"/><path transform="translate(-9 -9) scale(.75)" d="' + BK_PHONE + '" fill="#0a1113"/></g>';
const BK_ART = {
  home: '<path d="M22 42 50 17l28 25v32a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5z" fill="#dfe8ec"/><path d="M14 46 50 13l36 33" fill="none" stroke="#6aa8ff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 79V58a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v21z" fill="#6aa8ff"/>' + bkOn(80, 72),
  float: '<rect x="20" y="8" width="50" height="80" rx="10" fill="#0a0e11" stroke="#dfe8ec" stroke-width="5"/><g fill="#6aa8ff"><rect x="30" y="22" width="12" height="12" rx="3"/><rect x="48" y="22" width="12" height="12" rx="3" fill="#ffc94d"/><rect x="30" y="40" width="12" height="12" rx="3" fill="#ff7ab3"/><rect x="48" y="40" width="12" height="12" rx="3" fill="#b68cff"/></g><circle class="bk-wave" cx="72" cy="66" r="19" fill="none" stroke="#3ddcc4" stroke-width="3"/>' + bkOn(72, 66),
  hang: '<circle cx="50" cy="48" r="36" fill="#d8392f"/><path transform="translate(23 20) scale(2.25)" d="' + BK_HANG + '" fill="#fff"/>',
  close: '<rect x="25" y="8" width="50" height="80" rx="10" fill="#0a0e11" stroke="#dfe8ec" stroke-width="5"/><circle cx="50" cy="48" r="19" fill="#d8392f"/><path transform="translate(36.500 34) scale(1.12)" d="' + BK_HANG + '" fill="#fff"/>',
  talk: '<circle cx="50" cy="48" r="36" fill="#3ddcc4"/><path transform="translate(26 24) scale(2)" d="' + BK_PHONE + '" fill="#0a1113"/>',
  invite: '<rect x="14" y="24" width="72" height="50" rx="8" fill="#dfe8ec"/><path d="m18 30 32 24 32-24" fill="none" stroke="#6aa8ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
};
function backAskClose(v) {
  const a = askedBack;
  if (!a) return false;
  askedBack = null;
  a.el.remove();
  a.done(v || '');
  return true;
}
/* Two big pictures to pick from, and a way to stay. No clock runs, and everything but
   the two pictures changes nothing. tiles: [value, drawing, title, line, red] */
function backAsk(title, tiles, stay) {
  backAskClose();
  return new Promise(done => {
    const w = musEl('div', 'sheet back-ask'), card = musEl('div', 'sheet-card'), row = musEl('div', 'bk-row'), no = musEl('button', 'bk-stay', stay);
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', title);
    tiles.forEach(([v, art, t, s, red]) => {
      const b = musEl('button', 'bk-tile' + (red ? ' red' : ''));
      b.innerHTML = '<svg viewBox="0 0 100 96" aria-hidden="true">' + BK_ART[art] + '</svg>';
      b.append(musEl('b', '', t), musEl('small', '', s));
      b.onclick = () => { buzz(12); backAskClose(v); };
      row.append(b);
    });
    no.onclick = () => backAskClose();
    w.onclick = e => { if (e.target === w) backAskClose(); };
    card.append(musEl('h2', '', title), row, no);
    w.append(card);
    document.body.append(w);
    askedBack = { el: w, done };
    no.focus({ preventScroll: true });
  });
}
function backHang() {
  glog('call', 'hung up from the question');
//#cell
  if (ringOut) ringOutEnd('cancelled');
//#both
  hangUp();
//#cell
  if (phone && phone.st === 'out') phoneClose();
//#both
}
/* From the call screen. */
function backFromCall() {
  backAsk(callSay(), [
    ['home', 'home', 'Main page', 'The call stays on'],
    ['hang', 'hang', 'Hang up', 'End the call', 1]
  ], 'Stay here').then(v => {
    if (!v || !callOn()) return;
    if (v === 'home') asideSet(); else backHang();
  });
}
/* Android, from the main page (native.js): false when there is no call. */
window.girgirLeaveAsk = (keepLinked, quit) => {
  if (!callOn()) return false;
  backAsk(callSay(), [
    ['bg', 'float', 'Keep talking', 'Leave GirGir, the call stays on'],
    ['end', 'close', 'Close GirGir', 'Hang up and close', 1]
  ], 'Stay here').then(v => {
    if (v === 'bg') keepLinked();
    else if (v === 'end') { backHang(); setTimeout(quit, 300); }
  });
  return true;
};
/* Something on the main page that would end the call: ask first. */
function asideEnd() {
  if (!callAside || !callOn()) return Promise.resolve(true);
  return backAsk(callSay(), [
    ['', 'talk', 'Stay in the call', 'Nothing changes'],
    ['go', 'hang', 'Hang up', 'Then go on', 1]
  ], 'Cancel').then(v => { if (v === 'go') backHang(); return v === 'go'; });
}
function asideSet() {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  show('setup');
  callAside = true;
  document.body.classList.add('aside');
  let s = $('callStrip');
  if (!s) {
    s = musEl('div', 'cs');
    s.id = 'callStrip';
    s.innerHTML = '<button type="button" class="cs-go"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + BK_PHONE + '"/></svg></i><span><b></b><small></small></span></button><button type="button" class="cs-end" aria-label="Hang up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + BK_HANG + '"/></svg></button>';
    s.firstChild.onclick = () => { buzz(10); asideBack(); };
    s.lastChild.onclick = () => { buzz(8); backAsk('Hang up?', [['', 'talk', 'Keep talking', 'The call stays on'], ['go', 'hang', 'Hang up', 'End the call', 1]], 'Cancel').then(v => { if (v === 'go' && callOn()) backHang(); }); };
    document.querySelector('#viewSetup .stack').prepend(s);
  }
//#wifi
  homeRender();
//#cell
  phonePaint();
  updateHouseUi();
  peopleRender();
//#both
  clearInterval(asideT);
  asideT = setInterval(asidePaint, 1000);
  asidePaint();
}
/* The call again, on the screen it was left from. */
function asideBack() {
  show('live');
//#cell
  if (phone) phoneMin(false);
  phonePaint();
//#both
}
function asideOff() {
  if (!callAside) return;
  callAside = false;
  clearInterval(asideT);
  document.body.classList.remove('aside');
  hapPaint();
}
function asidePaint() {
  const s = $('callStrip');
  if (!s || !callAside) return;
  if (!callOn()) return asideOff();
  const on = anyLinkOpen(), who = callPeer() || 'Your call';
  let say = on ? 'On the call' : 'Waiting';
//#cell
  if (ringOut) say = 'Calling\u2026';
  else if (phone && phone.st === 'talk') say = on && phone.since ? phoneClock(Date.now() - phone.since) : phone.was ? 'Reconnecting\u2026' : 'Waiting';
//#both
  if (on && live) say += ' \u00b7 they hear you';
  const set = (q, t) => { const e = s.querySelector(q); if (e.textContent !== t) e.textContent = t; };
  set('b', who);
  set('small', say + ' \u00b7 tap to go back');
  s.classList.toggle('on', on);
  hapPaint();
  s.firstChild.setAttribute('aria-label', 'Back to the call: ' + who);
}
document.addEventListener('girgir:channel', e => {
  if (e.detail && e.detail.up) return;
  asideOff();
  /* The call it asked about is over. */
  setTimeout(() => { if (askedBack && !callOn()) backAskClose(); }, 0);
});
/* Another page (No internet / Internet) would drop the call. */
document.addEventListener('click', e => {
  const a = callAside && e.target.closest && e.target.closest('a[href]:not([download])');
  if (!a || a.target === '_blank' || /^(#|mailto:|sms:|tel:)/.test(a.getAttribute('href'))) return;
  e.preventDefault();
  const to = a.href;
  asideEnd().then(ok => { if (ok) setTimeout(() => { location.href = to; }, 250); });
}, true);
