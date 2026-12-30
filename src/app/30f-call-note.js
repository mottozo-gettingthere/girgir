
/* ----- The phone's own notifications (Android app; owner, 30 December: "full call
   functionality and full notification support") -----
   The call: who it is with, its time, Mute, Speaker and Hang up (CallService.java draws it,
   `girgir:callact` brings a button back). Told only when something changed. */
var callNoteWas = '', callNoteAt = 0;
function callNote() {
  if (!window.girgirCallSay) return;
  if (!channelUp) { callNoteWas = ''; callNoteAt = 0; return; }
  const n = (primaryUp() ? 1 : 0) + joinedExtras().length;
  if (!n) callNoteAt = 0; else if (!callNoteAt) callNoteAt = Date.now();
  let name = $('chanName').textContent.trim(), color = '', loud = false, canRoute = false;
//#wifi
  if (!name || name === 'CHANNEL') name = peerName || 'GirGir';
//#cell
  const h = house && houseLoad();
  if (h) { name = ringName(h); color = personColor(h.key, h) || ''; }
  else if (!name || name === 'CHANNEL') name = peerName || 'GirGir';
  /* With a headset there is more to choose: that is in GirGir. */
  canRoute = !!(routeNow && routeNow.devices.length && !routeNow.devices.some(d => !/^(speaker|earpiece)$/.test(d.kind)));
  loud = canRoute && routeLoud();
//#both
  const muted = micOff || (mode === 'open' && openMuted);
  const o = { name, color, since: callNoteAt, canMute: mode === 'open' && !micOff, muted, canRoute, loud,
    text: !n ? 'Waiting for someone to join' : (muted ? 'You are muted' : 'GirGir call') + (n > 1 ? ' \u00b7 ' + (n + 1) + ' people' : '') };
  const s = JSON.stringify(o);
  if (s === callNoteWas) return;
  callNoteWas = s;
  window.girgirCallSay(o);
}
document.addEventListener('girgir:callact', ev => {
  const a = ev.detail && ev.detail.a;
  if (!channelUp) return;
  glog('note', a);
  if (a === 'mute' && mode === 'open') { openMuted = !openMuted; setLive(!openMuted); updateTalk(); sendProfileSoon(); }
//#cell
  else if (a === 'speaker') callRoute(routeLoud() ? 'earpiece' : 'speaker');
//#both
  setTimeout(callNote, 60);
});

/* ----- Settings > Alerts: can this phone ring? -----
   One line when all is well; else one row for each thing in the way, with its button. */
var RING_WHY = {
  notify: ['\u{1F515}', 'Notifications are off', 'Turn on'],
  ring: ['\u{1F507}', 'Calls are set to silent', 'Fix'],
  full: ['\u{1F512}', 'A locked phone shows no call', 'Allow'],
  back: ['\u{1FAAB}', 'Battery settings stop GirGir', 'Fix'],
  address: ['\u{1F4F6}', 'Not connected for calls yet', ''],
  loud: ['\u{1F4F3}', 'The phone is on silent', 'Sound'],
  dnd: ['\u{1F319}', 'Do Not Disturb is on', 'Open']
};
var ringBad = [];
function ringReadyLook() {
  const P = window.girgirPush;
  if (!P || !P.ready) return Promise.resolve();
  return P.ready().then(r => { ringBad = Object.keys(RING_WHY).filter(k => r[k] === false); ringReadyPaint(); if (typeof peopleRender === 'function') peopleRender(); }, () => {});
}
function ringReadyPaint() {
  const card = document.querySelector('#sheet .sheet-card');
  if (!card) return;
  let box = $('ringReady');
  if (!box) {
    box = musEl('div', 'rr');
    box.id = 'ringReady';
    $('setTabs').after(box);
  }
  box.innerHTML = '';
  const hard = ringBad.some(k => k !== 'loud' && k !== 'dnd');
  const top = musEl('div', 'rr-top' + (ringBad.length ? ' bad' : ''));
  const t = musEl('button', 'btn small', 'Test');
  t.type = 'button';
  t.onclick = () => {
    buzz(8);
    t.disabled = true;
    say.textContent = 'Rings in 5 seconds. Lock the phone to see it there';
    window.girgirPush.testRing().catch(() => {});
    setTimeout(ringReadyLook, 20000);
  };
  const w = musEl('span', 'rr-t');
  const say = musEl('span', '', ringBad.length ? '' : 'Even closed or locked');
  w.append(musEl('b', '', !ringBad.length ? 'Calls ring this phone' : hard ? 'Calls may not ring here' : 'Calls come in quietly now'), say);
  top.append(musEl('i', '', ringBad.length ? '\u26A0\uFE0F' : '\u2713'), w, t);
  box.append(top);
  ringBad.forEach(k => {
    const [ic, s, go] = RING_WHY[k], row = musEl('div', 'rr-row');
    row.append(musEl('i', '', ic), musEl('span', 'rr-t', s));
    if (go) {
      const b = musEl('button', 'btn small primary', go);
      b.type = 'button';
      b.onclick = () => { buzz(8); ringFix(k); };
      row.append(b);
    }
    box.append(row);
  });
}
function ringFix(k) {
  const P = window.girgirPush;
  const go = k === 'notify' ? P.state().then(s => s === 'prompt' ? P.ask() : P.settings('app')) : k === 'ring' ? P.settings('ring') : P.fix(k);
  go.then(ringReadyLook, () => toast('Open GirGir in the phone\u2019s Settings', 3500));
}
/* Texts: quiet unless chosen. */
function msgSoundRow() {
  if (!window.girgirPush || !window.girgirPush.setMsg || $('togMsgSound')) return;
  const b = document.createElement('button');
  b.className = 'sw';
  b.id = 'togMsgSound';
  b.innerHTML = '<span class="sw-text"><b>\u{1F4AC} Sound for texts</b><span>Off: a text shows quietly. On: it pops up with a sound.</span></span><span class="sw-knob" aria-hidden="true"></span>';
  $('ringReady').after(b);
  prefSwitch('togMsgSound', 'girgir-msg-sound', on => window.girgirPush.setMsg(on));
  window.girgirPush.setMsg(prefGet('girgir-msg-sound', '0') === '1');
}
setTimeout(() => {
  if (!window.girgirPush || !window.girgirPush.ready) return;
  ringReadyLook().then(() => { ringReadyPaint(); msgSoundRow(); });
}, 1200);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(ringReadyLook, 400); });
