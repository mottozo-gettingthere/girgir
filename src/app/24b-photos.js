/* ---------------- photos and videos without leaving the call (owner, 28 December) ----------------
   Opening one used to hand it to another app, and taking one opened the phone's
   camera app: either way the person left GirGir. Now both happen on top of the
   call, which goes on underneath: a viewer (mediaView) and GirGir's own camera
   (camOpen). Picking still uses the phone's picker, which comes back by itself. */
function mvEl(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
let mvDone = null;
function mvClose() {
  if (!mvDone) return false;
  const f = mvDone;
  mvDone = null;
  f();
  return true;
}
/* it: {kind photo|video, url (a copy here) or uri (saved in the phone), blob, name, mime, own} */
function mediaView(it) {
  const S = saverPlugin(), cap = window.Capacitor;
  const src = it.url || (it.uri && cap && cap.convertFileSrc ? cap.convertFileSrc(it.uri) : '');
  const outside = () => S.open({ uri: it.uri, mime: it.mime }).catch(() => toast('No app here opens it', 3000));
  if (!src) { if (S && it.uri) outside(); return; }
  mvClose();
  const w = mvEl('div', 'mv'), box = mvEl('div', 'mv-box'), video = it.kind === 'video';
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-modal', 'true');
  w.setAttribute('aria-label', video ? 'Video' : 'Photo');
  const el = mvEl(video ? 'video' : 'img');
  if (video) { el.controls = true; el.autoplay = true; el.playsInline = true; el.setAttribute('playsinline', ''); }
  else { el.alt = 'Photo' + (it.who && !it.me ? ' from ' + it.who : ''); el.onclick = () => box.classList.toggle('big'); }
  el.onerror = () => {
    if (!w.isConnected || !mvDone) return;
    mvClose();
    if (S && it.uri) outside(); else toast('This ' + (video ? 'video' : 'photo') + ' does not open here', 3000);
  };
  el.src = src;
  box.append(el);
  const x = mvEl('button', 'mv-x', '\u2715');
  x.setAttribute('aria-label', 'Close');
  x.onclick = () => mvClose();
  w.append(box, x);
  const foot = mvEl('div', 'mv-foot');
  if (S && it.uri) { const b = mvEl('button', 'mv-key', 'Open in Gallery'); b.onclick = outside; foot.append(b); }
  else if (!it.me && it.blob) {
    const b = mvEl('button', 'mv-key', 'Save');
    b.onclick = () => { if (!S && looksLikeIOS() && navigator.share) saveByShare(it); else saveBlob(it.blob, it.name || 'GirGir photo.jpg'); };
    foot.append(b);
  }
  if (foot.childElementCount) w.append(foot);
  mvDone = () => {
    el.onerror = null;
    if (video) { el.pause(); el.removeAttribute('src'); el.load(); }
    w.remove();
    if (it.own && it.url) URL.revokeObjectURL(it.url);
  };
  document.body.append(w);
  x.focus({ preventScroll: true });
}

/* A sound on top of the call: play, stop, move along. */
function soundView(it) {
  if (!it.url) return;
  mvClose();
  const w = mvEl('div', 'mv snd'), card = mvEl('div', 'mv-card'), play = mvEl('button', 'mv-play'), bar = mvEl('input', 'mv-bar'), time = mvEl('span', 'mv-time', '0:00');
  const title = it.me || !it.who ? 'Your voice note' : 'Voice note from ' + it.who, a = new Audio(it.url);
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-modal', 'true');
  w.setAttribute('aria-label', title);
  bar.type = 'range'; bar.min = 0; bar.max = 1000; bar.value = 0;
  bar.setAttribute('aria-label', 'Where in the sound');
  a.preload = 'auto';
  let len = 0, held = false, raf = 0;
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const paint = () => {
    const at = held ? bar.value / 1000 * len : Math.min(a.currentTime, len || a.currentTime);
    if (!held && len) bar.value = at / len * 1000;
    bar.style.setProperty('--pct', bar.value / 10 + '%');
    time.textContent = clock(at) + (len ? ' / ' + clock(len) : '');
    const on = !a.paused && !a.ended;
    play.classList.toggle('on', on);
    play.setAttribute('aria-label', on ? 'Pause' : 'Play');
    cancelAnimationFrame(raf);
    if (on) raf = requestAnimationFrame(paint);
  };
  const know = () => { if (isFinite(a.duration) && a.duration > 0) { len = a.duration; paint(); } };
  /* A recording from a browser does not say how long it is: read it. */
  if (it.blob) it.blob.arrayBuffer().then(b => audio().decodeAudioData(b)).then(b => { len = b.duration; paint(); }).catch(() => {});
  a.onloadedmetadata = a.ondurationchange = know;
  a.onplay = a.onpause = a.onended = paint;
  a.onerror = () => { if (mvDone) { mvClose(); toast('This sound does not play here', 3000); } };
  play.onclick = () => { if (a.paused) { if (a.ended) a.currentTime = 0; a.play().catch(() => {}); } else a.pause(); };
  bar.oninput = () => { held = true; paint(); };
  bar.onchange = () => { if (len) a.currentTime = bar.value / 1000 * len; held = false; paint(); };
  const x = mvEl('button', 'mv-x', '\u2715');
  x.setAttribute('aria-label', 'Close');
  x.onclick = () => mvClose();
  w.onclick = e => { if (e.target === w) mvClose(); };
  card.append(mvEl('b', 'mv-name', title), x, play, bar, time);
  w.append(card);
  mvDone = () => { cancelAnimationFrame(raf); a.onerror = a.onpause = a.onended = null; a.pause(); a.removeAttribute('src'); w.remove(); if (it.own) URL.revokeObjectURL(it.url); };
  document.body.append(w);
  play.focus({ preventScroll: true });
  a.play().catch(() => {});
  paint();
}
/* A file opens in the phone's own app for it: GirGir only hands it over. */
function fileOpen(it) {
  const S = saverPlugin();
  if (S && it.uri) { S.open({ uri: it.uri, mime: it.mime }).catch(() => toast('No app on this phone opens it. It is in Downloads', 3500)); return; }
  if (!it.blob) return;
  const f = new File([it.blob], it.name, { type: it.mime });
  /* iPhone and iPad: the share sheet has the apps that open it, and Save to Files. */
  if (looksLikeIOS() && navigator.share && (!navigator.canShare || navigator.canShare({ files: [f] }))) { navigator.share({ files: [f] }).catch(() => {}); return; }
  if (it.mime === 'application/pdf' && !looksLikeIOS() && window.open(it.url, '_blank')) return;
  saveBlob(it.blob, it.name);
}

/* GirGir's own camera. want 'photo' or 'video'; only: no switch between them.
   got(file) when they tap Send. */
const CAM_MAX_S = 60;
let camSt = null;
function camClose() {
  const c = camSt;
  if (!c) return false;
  camSt = null;
  clearInterval(c.clock);
  if (c.rec && c.rec.state !== 'inactive') { c.rec.onstop = null; try { c.rec.stop(); } catch (e) {} }
  camHush(c);
  if (c.stream) c.stream.getTracks().forEach(t => t.stop());
  if (c.url) URL.revokeObjectURL(c.url);
  c.w.remove();
  return true;
}
/* Off while the picture taken is looked at. */
function camRest(c) { if (c.stream) c.stream.getTracks().forEach(t => t.stop()); c.stream = null; }
/* The microphone copies a video used. */
function camHush(c) { (c.ears || []).forEach(t => t.stop()); c.ears = []; }
async function camStart(c) {
  if (c.stream) c.stream.getTracks().forEach(t => t.stop());
  c.stream = null;
  const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: c.front ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  if (camSt !== c) { s.getTracks().forEach(t => t.stop()); return; }
  c.stream = s;
  c.view.srcObject = s;
  c.w.classList.toggle('front', c.front);
  c.view.play().catch(() => {});
}
async function camOpen(want, got, only, instead) {
  if (camSt) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { if (instead) instead(); return; }
  const w = mvEl('div', 'cm'), view = mvEl('video', 'cm-view');
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-modal', 'true');
  w.setAttribute('aria-label', 'Camera');
  view.muted = true; view.playsInline = true; view.setAttribute('playsinline', '');
  const x = mvEl('button', 'mv-x', '\u2715'), time = mvEl('span', 'cm-time'), foot = mvEl('div', 'cm-foot');
  x.setAttribute('aria-label', 'Close the camera');
  x.onclick = () => camClose();
  time.hidden = true;
  const seg = mvEl('div', 'cm-seg'), shoot = mvEl('button', 'cm-shoot'), flip = mvEl('button', 'cm-flip', '\u{1F504}');
  flip.setAttribute('aria-label', 'Turn the camera around');
  const c = camSt = { w, view, only: !!only, front: false, want, got, stream: null, rec: null, ears: [], clock: 0, url: '' };
  const paint = () => {
    w.dataset.want = c.want;
    [...seg.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === c.want)));
    shoot.setAttribute('aria-label', c.want === 'photo' ? 'Take the photo' : c.rec ? 'Stop' : 'Record');
    w.classList.toggle('rec', !!c.rec);
    seg.hidden = !!only || !!c.rec;
    flip.hidden = !!c.rec;
  };
  if (window.MediaRecorder) [['photo', 'Photo'], ['video', 'Video']].forEach(([k, t]) => { const b = mvEl('button', '', t); b.dataset.k = k; b.onclick = () => { c.want = k; buzz(6); paint(); }; seg.append(b); });
  else c.want = 'photo';
  flip.onclick = () => { c.front = !c.front; camStart(c).catch(() => { c.front = !c.front; camStart(c).catch(() => camClose()); }); };
  shoot.onclick = () => { if (!c.stream) return; buzz(12); if (c.want === 'photo') camSnap(c); else if (c.rec) c.rec.stop(); else camFilm(c, time, paint); };
  c.paint = paint;
  foot.append(seg, shoot, flip);
  w.append(view, x, time, foot);
  document.body.append(w);
  paint();
  try { await camStart(c); }
  catch (e) {
    if (camSt !== c) return;
    camClose();
    glog('camera', String((e && e.name) || e));
    if (instead) instead(); else toast('The camera is not allowed for GirGir', 3500);
  }
}
function camSnap(c) {
  const v = c.view;
  if (!v.videoWidth) return;
  const k = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement('canvas');
  cv.width = Math.round(v.videoWidth * k);
  cv.height = Math.round(v.videoHeight * k);
  cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
  cv.toBlob(b => { if (b && camSt === c) camShow(c, b, 'jpg'); }, 'image/jpeg', 0.88);
}
async function camFilm(c, time, paint) {
  if (c.rec || c.busy) return;
  c.busy = true;
  /* Their voice too: a copy of the call's microphone, so the call keeps it. */
  try {
    if (window.girgirRealMic) c.ears = (await window.girgirRealMic()).getAudioTracks();
    else { await acquireMic(); if (micRawTrack) { const t = micRawTrack.clone(); t.enabled = true; c.ears = [t]; } }
  } catch (e) { c.ears = []; }
  c.busy = false;
  if (camSt !== c || !c.stream) { camHush(c); return; }
  const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
  let rec;
  try { rec = new MediaRecorder(new MediaStream([...c.stream.getVideoTracks(), ...c.ears]), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 1800000, audioBitsPerSecond: 64000 }); rec.start(1000); }
  catch (e) { camHush(c); toast('This phone cannot record a video here', 3000); return; }
  const parts = [], t0 = Date.now();
  c.rec = rec;
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  rec.onstop = () => {
    clearInterval(c.clock);
    camHush(c);
    c.rec = null;
    time.hidden = true;
    if (camSt !== c) return;
    paint();
    const mime = (rec.mimeType || type || 'video/webm').split(';')[0], b = new Blob(parts, { type: mime });
    if (b.size) camShow(c, b, /mp4/.test(mime) ? 'mp4' : 'webm');
  };
  const tick = () => { const s = Math.floor((Date.now() - t0) / 1000); time.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (s >= CAM_MAX_S && rec.state !== 'inactive') rec.stop(); };
  time.hidden = false;
  tick();
  c.clock = setInterval(tick, 250);
  paint();
}
/* What came out: Send it, or once more. */
function camShow(c, blob, ext) {
  camRest(c);
  const video = ext !== 'jpg', el = mvEl(video ? 'video' : 'img', 'cm-shot');
  c.url = URL.createObjectURL(blob);
  if (video) { el.controls = true; el.playsInline = true; el.setAttribute('playsinline', ''); } else el.alt = 'Your photo';
  el.src = c.url;
  const row = mvEl('div', 'cm-ask'), again = mvEl('button', 'btn', 'Again'), send = mvEl('button', 'btn primary', 'Send');
  again.onclick = () => { el.remove(); row.remove(); URL.revokeObjectURL(c.url); c.url = ''; c.w.classList.remove('shown'); camStart(c).catch(() => { camClose(); toast('The camera would not open', 3000); }); };
  send.onclick = () => {
    const d = new Date(), n = v => String(v).padStart(2, '0'), got = c.got;
    const f = new File([blob], 'GirGir ' + d.getFullYear() + '-' + n(d.getMonth() + 1) + '-' + n(d.getDate()) + ' ' + n(d.getHours()) + '.' + n(d.getMinutes()) + '.' + n(d.getSeconds()) + '.' + ext, { type: blob.type });
    camClose();
    got(f);
  };
  row.append(again, send);
  c.w.classList.add('shown');
  c.w.append(el, row);
}
/* Not left running behind another app; the phone would stop it anyway. */
document.addEventListener('visibilitychange', () => { if (document.hidden && camSt && !camSt.url) camClose(); });
