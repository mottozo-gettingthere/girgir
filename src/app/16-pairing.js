/* ---------------- pairing flow ---------------- */

/* Hosting is symmetric: this phone shows an offer and watches for a code at
   the same time, so both ends can do exactly this and still link up. That is
   what makes standby work - neither phone has to be told which one is
   hosting, and nothing has to be pressed in between. */
//#wifi
async function host(step, hint) {
//#cell
let hostRun = 0;
async function host(step, hint, oneLinkHint, secret) {
  const run = ++hostRun;
//#both
  try {
    await ensureMic();
  } catch (e) {
    toast(micBlockedText(), 5000);
    return;
  }
//#wifi
  checkLocalNetwork();
//#both
  teardownPeer();
//#wifi
  setPill('pairing', step === 'STANDBY' ? 'STANDBY' : 'PAIRING');
//#cell
  pairClose(false);
  setPill('pairing', 'PAIRING');
  /* Something on screen at once, while the link is made. */
  showMaking(step);
  /* The meeting point opens while this phone works out its addresses, and
     the link goes up as soon as the meeting point answers; the offer follows
     it there a few seconds later. Whoever opens the link in between simply
     waits for it. */
  const pairing = meetReady() ? startPair('O', secret).catch(() => null) : Promise.resolve(null);
  await refreshRelay();
  /* Cancelled while the relay answered. */
  if (run !== hostRun) { const q = await pairing; if (q && pair === q) pairClose(false); return; }
//#both
  amOfferer = true;
  newPeer();
//#cell
  const mine = pc;
//#both
  wireChannel(pc.createDataChannel('ctl', { ordered: true }));
  micStream.getTracks().forEach(t => pc.addTrack(t, micStream));
  preferOpus();
  await pc.setLocalDescription(await pc.createOffer({ offerToReceiveAudio: true }));
//#wifi
  await gatheringDone();
  standbyCode = await packDesc('O', pc.localDescription.sdp);
  showCode(standbyCode, step, hint, 'Scan full screen instead',
    () => openScanner(step, 'Scan the code the other phone shows.', takeStandby),
//#cell
  const gathered = gatheringDone();
  const p = await pairing;
  /* Cancelled meanwhile: Cancel has already closed everything. */
  if (pc !== mine) return;
  let code = '';
  if (p && pair === p) {
    code = PAIR_TAG + p.secret;
    hint = oneLinkHint || hint;
  } else {
    pairClose(false);
    await gathered;
    if (pc !== mine) return;
    code = await packDesc('O', pc.localDescription.sdp);
  }
  standbyCode = code;
  showCode(standbyCode, step, hint, 'Scan their code',
    () => openScanner(step, 'Scan the code the other phone shows.', takeStandby, '', true),
//#both
    takeStandby, standbyFilter);
//#cell
  if (isPairCode(code)) {
    await gathered;
    if (pc === mine && pair === p) {
      offerGen = 1;
      meetSend(p, { t: 'offer', gen: 1, sdp: localOnly(pc.localDescription.sdp), name: myName }).catch(() => {});
    }
  }
//#both
  /* The code already carries this phone's address, so a long wait - standby
     can last until the other person comes back - need not hold the
     microphone. A quick pairing finishes well before this. */
  scheduleMicRelease();
}

function createChannel() {
//#wifi
  return host('STEP 1 OF 2',
    'Let the other phone scan this \u2014 or just point the two phones at each other.');
//#cell
  return host('INVITE',
    'Send this to them by WhatsApp, AirDrop, Bluetooth or anything else. When their reply comes back, open it.',
    'Send this to them by WhatsApp, AirDrop, Bluetooth or anything else. You link up as soon as they open it.');
//#both
}

/* A page that has been closed takes its code with it: the ICE credentials and
   the DTLS fingerprint died with it, so something fresh has to cross the gap
   and no stored code can stand in. Standby makes that crossing as small as it
   can be. Both ends show a code and both watch through the camera, so you
   point the phones at each other and nothing else happens by hand. */
function standby() {
//#wifi
  return host('STANDBY',
    'Point the two phones at each other. Whichever is ready first waits for the other.');
//#cell
  return host('NEW INVITE',
    'Send this fresh invite. If they sent you one too, just paste or open theirs instead.',
    'Send this fresh invite. You link up as soon as they open it. If they sent you one too, just open theirs instead.');
//#both
}

/* Both phones see the other's offer, so they need the same rule for who gives
   way, settled with no exchange at all: the lower-sorting code answers. The
   codes carry random ICE credentials, so they can never tie. */
function standbyFilter(code) {
  if (!standbyCode || code === standbyCode) return false;
//#wifi
  if (code.charAt(2) === 'A') return true;
//#cell
  if (isReplyCode(code)) return true;
//#both
  return code > standbyCode;
}

async function takeStandby(code) {
//#wifi
  if (String(code).charAt(2) === 'A') return takeAnswer(code);
//#cell
  if (isReplyCode(code)) return takeAnswer(code);
//#both
  /* Giving way: drop this phone's own offer and answer theirs instead. */
  teardownPeer();
//#cell
  pairClose(false);
  if (isPairCode(code)) return joinPair(code);
//#both
  return takeOffer(code);
}

//#wifi
async function joinChannel() {
//#cell
let inviteFrom = '';
async function joinChannel(prefill, from) {
  inviteFrom = from || '';
  openScanner('JOIN', prefill
    ? (from ? from + ' invites you to talk.' : 'You are invited to talk.')
    : 'Open the invite link they sent you, or paste it here.', joinWith, prefill || '');
}

/* The join itself waits for a tap, so the microphone and audio start on a
   gesture - which iOS needs - even when the invite arrived as a link. */
async function joinWith(code) {
//#both
  try {
    await ensureMic();
  } catch (e) {
//#wifi
    toast(micBlockedText(), 5000);
    return;
//#cell
    throw new Error(micBlockedText());
//#both
  }
//#wifi
  checkLocalNetwork();
//#both
  setPill('pairing', 'PAIRING');
//#wifi
  openScanner('STEP 1 OF 2', 'Scan the code on the other phone.', takeOffer);
//#cell
  if (isPairCode(code)) return joinPair(code);
  return takeOffer(code);
//#both
}

async function takeOffer(code) {
  amOfferer = false;
//#cell
  pairClose(false);
//#both
  const { role, sdp } = await unpackDesc(code);
//#wifi
  if (role !== 'O') throw new Error('That is the wrong code — scan the one from "Create channel".');
//#cell
  if (role !== 'O') throw new Error('That is a reply, not an invite. Open the invite from "Create channel".');
  await refreshRelay();
//#both
  newPeer();
  pc.ondatachannel = ev => wireChannel(ev.channel);
  await pc.setRemoteDescription({ type: 'offer', sdp });
  micStream.getTracks().forEach(t => pc.addTrack(t, micStream));
  preferOpus();
  await pc.setLocalDescription(await pc.createAnswer());
  await gatheringDone();
  const answer = await packDesc('A', pc.localDescription.sdp);
//#wifi
  showCode(answer, 'STEP 2 OF 2', 'Let their phone scan this. You will connect automatically.',
    'Waiting for them…', () => { if (pc.connectionState !== 'connected') toast('Still waiting for them to scan'); });
//#cell
  showCode(answer, 'REPLY', 'Send this back to them the same way. You link up as soon as they open it.',
    'Waiting for them…', null);
//#both
  scheduleMicRelease();
}

async function takeAnswer(code) {
  const { role, sdp } = await unpackDesc(code);
//#wifi
  if (role !== 'A') throw new Error('That is the wrong code — scan their reply code.');
//#cell
  if (role !== 'A') throw new Error('That is an invite, not a reply. Paste the reply they sent back.');
  return applyAnswer(sdp);
}

async function applyAnswer(sdp) {
//#both
  /* The reply can be caught from either screen, so show the same thing on
     both rather than leaving the code screen sitting there. */
//#cell
  stopScanner();
//#both
  ui.camWrap.hidden = true;
//#cell
  ui.pasteBox.hidden = true;
//#both
  ui.scanStep.textContent = 'CONNECTING';
  ui.scanHint.textContent = 'Linking up…';
  show('scan');
  await pc.setRemoteDescription({ type: 'answer', sdp });
}

//#cell
/* An invite screen (it has a handler for the reply) offers Send invite and
   Paste reply; a reply screen only Send reply. The QR is still there, folded,
   for two phones that happen to be together. */
let shownCode = '', codeMadeAt = 0, ageTimer = 0;
let pendingHandler = null, pendingFilter = null;

//#both
function showCode(code, step, hint, nextLabel, onNext, watchHandler, watchFilter) {
//#cell
  const invite = !!watchHandler;
  stopScanner();
  shownCode = code;
  codeMadeAt = Date.now();
  pendingHandler = watchHandler || null;
  pendingFilter = watchFilter || null;
//#both
  ui.codeStep.textContent = step;
  ui.codeHint.textContent = hint;
//#wifi
  ui.codeText.value = code;
//#cell
  ui.codeText.value = linkFor(code);
  ui.btnShare.textContent = invite ? 'Send invite' : 'Send reply';
  ui.btnShare.disabled = false;
  ui.qrBox.hidden = false;
  ui.btnShare.onclick = () => shareCode(code, !invite);
  /* A one-link invite needs nothing back. */
  ui.replyRow.hidden = !invite || isPairCode(code);
  ui.btnPasteReply.onclick = () => pasteInto(watchHandler, true);
//#both
  ui.btnNext.textContent = nextLabel;
  ui.btnNext.onclick = onNext;
//#cell
  ui.btnNext.hidden = !(invite && onNext);
  ui.qrBox.open = false;
  ui.watching.hidden = true;
  ui.qrBox.ontoggle = () => {
    if (!ui.qrBox.open) return;
    try { drawQR(isPairCode(code) ? linkFor(code) : code, ui.qrCanvas); }
    catch (e) { /* too long for a QR: the link still works */ }
  };
//#both
  show('code');
//#cell
  tickAge();
}

/* The invite screen while its link is being made: a second or two, longer
   on a slow network. Nothing to tap yet except Cancel. */
function showMaking(step) {
  stopScanner();
  shownCode = '';
  pendingHandler = pendingFilter = null;
  ui.codeStep.textContent = step;
  ui.codeHint.textContent = 'Making your invite link…';
  ui.codeText.value = '';
  ui.btnShare.textContent = 'Making link…';
  ui.btnShare.disabled = true;
  ui.btnShare.onclick = null;
  ui.replyRow.hidden = true;
  ui.btnNext.hidden = true;
  ui.qrBox.open = false;
  ui.qrBox.hidden = true;
//#both
  ui.watching.hidden = true;
//#wifi
  requestAnimationFrame(() => {
    try { drawQR(code, ui.qrCanvas); }
    catch (e) { toast('Code too long for a QR — use the text option', 5000); }
  });
  if (watchHandler) watchForAnswer(watchHandler, watchFilter);
//#cell
  ui.codeAge.textContent = '';
  ui.codeAge.className = 'note wait-card making';
  clearInterval(ageTimer);
  show('code');
//#both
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

