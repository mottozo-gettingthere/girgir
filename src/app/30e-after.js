
/* ----- After use the phone is its own again (owner, 30 December: "they don't leave the
   phone hanging when they finish ... phone goes back to normal") -----
   Microphone: `acquireMic` looks again once whoever asked has had it, so one that opened
   after the call had ended, or for a film, is closed. Camera: only while its picture is
   the live one. Sound engine: a running one keeps the phone's sound hardware awake even
   in silence, so with no call it sleeps soon after the last sound; `audio()` wakes it. */
var AFTER_MS = 15000;
var afterT = 0, scanAway = null;
/* A sound was asked for (`audio()`), or a call ended. */
function afterUse(ms) {
  clearTimeout(afterT);
  afterT = setTimeout(afterLook, ms || AFTER_MS);
}
function afterLook() {
  if (!actx || actx.state !== 'running' || channelUp) return;
  /* An iPhone may refuse to give the sound back without a tap. */
  if (hasAudioSession()) return;
  if (napBusy()) { afterUse(5000); return; }
  actx.suspend().catch(() => {});
  glog('sound', 'asleep, nothing plays');
}
function afterMic() {
  if (!channelUp && !live && (document.body.dataset.view || 'setup') === 'setup') micPolicy();
}
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && ev.detail.up) return;
  /* A photo already taken, or one for the emergency, stays. */
  if (camSt && !camSt.url && !camSt.only) camClose();
  setTimeout(afterMic, 0);
  afterUse(3000);
  /* No music card left behind in the phone's notifications. */
  try { if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) { /* not there */ }
});
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) {
    if (recSession) recStop();
    if (mineRec) mineRecUp();
//#cell
    if (dmRec) dmRecStop(true);
//#both
    /* The QR camera sleeps while another app is in front. */
    if (scanning && scanStream) {
      scanAway = { el: ui.cam.srcObject === scanStream ? ui.cam : ui.codeCam, epoch: camEpoch };
      scanStream.getTracks().forEach(t => t.stop());
    }
    return;
  }
  const a = scanAway;
  scanAway = null;
  if (!a || a.epoch !== camEpoch || !scanning) return;
  let s = null;
  try { s = await navigator.mediaDevices.getUserMedia(camConstraints(camChoice)); } catch (e) { /* taken by another app */ }
  if (a.epoch !== camEpoch || !scanning) { if (s) s.getTracks().forEach(t => t.stop()); return; }
  if (!s) { stopScanner(); toast('The camera is busy. Scan again in a moment', 3500); return; }
  scanStream = s;
  a.el.srcObject = s;
  a.el.play().catch(() => {});
  keepFocusing(s, a.el);
});
