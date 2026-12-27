//#wifi
/* ---------------- boot ---------------- */

purgeStoredData();
load();
if (mode !== 'open') mode = 'hold';
ui.verFoot.textContent = 'v' + verText(APP_VERSION);
document.querySelectorAll('.mode').forEach(b =>
  b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
updateDial();
setMicGain(micGain);
updateVoiceBtn();
autoUpLook(true);
watchWorkerUpdates();
loadName();
initInstall();
initResume();
ui.togAwake.setAttribute('aria-pressed', String(keepAwake));
ui.togBg.setAttribute('aria-pressed', String(stayLinked));
ui.togHalf.setAttribute('aria-pressed', String(halfDuplex));
ui.togRoger.setAttribute('aria-pressed', String(rogerBeep));
updateTalk();
setPill('idle', 'IDLE');
initBattery();

/* ----- The start page, like the Internet one (owner, 27 December) -----
   The same pill bar: Calls (Create, Join, friends), Messages, Groups, Settings.
   Friends and groups saved on this phone link up here over the Wi-Fi or a
   hotspot with no codes, in the Android app; texts live on the Internet page. */
//#cell
