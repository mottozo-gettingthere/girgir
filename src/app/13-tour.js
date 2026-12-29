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
    ['#groupRow', 'People', 'Hold someone\u2019s circle to throw them a kiss, a clap or a hug. Hold your own and it goes to everyone. Double-tap shows their card.'],
    ['#talkBtn', 'Hold to talk', 'Hold the big button while you speak, and let go when you are done. They hear a short beep when you finish.'],
    ['#pingBtn', 'Ping \u{1F6A8}', 'Tap to get their attention. Hold for an urgent ping. Keep holding for SOS: it asks if you are sure, then goes at 15 seconds, the loudest, to everyone in the call.'],
    ['#btnBandPing', 'Ping \u{1F6A8}', 'Tap to get everyone\u2019s attention. Hold for urgent, keep holding for SOS: the loudest, to everyone in the call.'],
    ['#cdTalk', 'Talk', 'Hold it while you speak. A quick tap keeps your microphone on; tap again to stop.'],
    ['#cdNav', 'The middle button', 'Tap it and pick a screen: Games, Pulse, Music or Morse.'],
    ['#pulseView', 'Pulse', 'What you all say, write and send. Swipe down here for the texts alone.'],
    ['#btnReact', 'React', 'An emoji, a sound, or both at once. Everyone sees and hears it.'],
    ['#btnSound', 'Sound', 'Turn your microphone or the speaker off, set the levels, earpiece or loudspeaker.'],
//#wifi
    ['#btnAdd', 'Share', 'Bring someone into this call, or send a photo, video or your location.'],
//#cell
    ['#btnAdd', 'Share', house ? 'Invite someone to the group, or send a photo, video or your location.' : 'Bring someone into this call, or send a photo, video or your location.'],
//#both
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
//#cell
  /* The tour points at the call screen under the phone screen. */
  phoneMin(true);
//#both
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

