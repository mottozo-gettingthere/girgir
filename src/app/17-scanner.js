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
//#wifi
    s.src = 'vendor/jsQR.min.js';
//#cell
    s.src = '../vendor/jsQR.min.js';
//#both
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
//#wifi
        if (text && text.startsWith(PROTO) && (!filter || filter(text))) {
//#cell
        /* A one-link invite's QR holds the whole link, so a phone's own
           camera app can open it too. */
        /* A household invite (or rejoin) QR. */
        if (text && houseInviteIn(text)) {
//#both
          buzz(30);
//#wifi
          consume(text, handler);
//#cell
          stopScanner();
          takeHouseInvite(text);
          return;
        }
        const code = text ? (text.startsWith(PROTO) ? text : extractCode(text)) : '';
        if (code && (!filter || filter(code))) {
          buzz(30);
          consume(code, handler);
//#both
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

//#wifi
async function openScanner(step, hint, handler) {
//#cell
/* Paste first: over mobile data the code arrives as a message, not on a
   screen held up to the camera. The camera is one tap away for phones that
   are together. */
async function openScanner(step, hint, handler, prefill, camera) {
//#both
  /* The code screen may already be holding the camera. */
  stopScanner();
//#cell
  /* Joining with nothing yet: no instructions, just "Paste link" and its
     field (tapping it brings up the phone's own Paste), as the owner asked. */
  const bare = !prefill && step === 'JOIN';
//#both
  ui.scanStep.textContent = step;
//#wifi
  ui.scanHint.textContent = hint;
  ui.camWrap.hidden = false;
  ui.pasteText.value = '';
  ui.btnPaste.onclick = () => consume(ui.pasteText.value, handler);
//#cell
  ui.scanHint.textContent = bare ? '' : hint;
  ui.camWrap.hidden = true;
  ui.pasteBox.hidden = false;
  ui.pasteText.value = prefill ? linkFor(prefill) : '';
  ui.btnPaste.textContent = prefill ? 'Join' : 'Use this';
  ui.btnPaste.classList.toggle('primary', !!prefill);
  ui.btnPasteClip.hidden = !!prefill || bare;
  ui.pasteText.hidden = ui.btnScanQR.hidden = !!prefill;
  if (ui.pasteRow) ui.pasteRow.hidden = !!prefill;
  ui.scanHint.classList.toggle('headline', !!prefill);
  ui.scanHint.classList.toggle('prose', !prefill);
  ui.btnPaste.hidden = bare;
  if (ui.joinSteps) ui.joinSteps.hidden = true;
  /* An invite opened in Safari on an iPhone or iPad: offer to carry it into
     the Girgir app, where a call keeps going with the screen locked. The app
     answers girgir:// links; without it, Safari stays here and says so. */
  ui.btnOpenApp.hidden = !(prefill && looksLikeIOS() && !window.GIRGIR_NATIVE);
  ui.btnOpenApp.onclick = () => {
    const left = () => { clearTimeout(t); document.removeEventListener('visibilitychange', left); };
    const t = setTimeout(() => {
      document.removeEventListener('visibilitychange', left);
      if (!document.hidden) toast('The Girgir app is not on this device. Tap Join to talk here.', 5000);
    }, 2000);
    document.addEventListener('visibilitychange', left);
    location.href = 'girgir://invite#' + prefill + (inviteFrom ? '~' + encodeURIComponent(inviteFrom) : '');
  };
  joiningByLink = !!prefill;
  renderBackup();
  ui.btnPasteClip.onclick = () => pasteInto(handler, false);
  ui.btnPaste.onclick = () => {
    if (takeHouseInvite(ui.pasteText.value)) return;
    const code = extractCode(ui.pasteText.value);
    if (!code) { pop('Not a Girgir link', 'Copy the whole link they sent you, then paste it here.', 'err', 6000); return; }
    consume(code, handler);
  };
  ui.btnScanQR.onclick = () => startScanCam(handler);
  /* A link pasted (or typed) into the box is used straight away. */
  ui.pasteText.oninput = () => {
    if (!prefill && houseInviteIn(ui.pasteText.value)) { ui.pasteText.oninput = null; takeHouseInvite(ui.pasteText.value); return; }
    const code = extractCode(ui.pasteText.value);
    if (!code || prefill) return;
    ui.pasteText.oninput = null;
    ui.pasteText.blur();
    consume(code, handler);
  };
//#both
  show('scan');
//#cell
  if (camera) startScanCam(handler);
}
//#both

//#cell
async function startScanCam(handler) {
  ui.camWrap.hidden = false;
  ui.pasteBox.hidden = true;
//#both
  const started = await startCamera(ui.cam);
  if (!started.ok) {
//#wifi
    if (!started.cancelled) toast('Camera blocked — paste the code instead', 5000);
//#cell
    if (!started.cancelled) toast('Camera blocked \u2014 paste the code instead', 5000);
    ui.camWrap.hidden = true;
    ui.pasteBox.hidden = false;
//#both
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
//#wifi
    pop('That did not work', friendly(e, 'That code could not be used'), 'err');
//#cell
    pop('That did not work', friendly(e, 'That link could not be used'), 'err', 9000);
//#both
    show('setup');
    setPill('idle', 'IDLE');
  }
}

