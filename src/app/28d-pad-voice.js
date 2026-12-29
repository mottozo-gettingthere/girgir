/* ---------------- a pad in your voices ----------------
   Owner, 29 December: "recording pads should apply own user tuner's sound for extra fun".
   A take goes through one of the call's nine voices, the one you talk with unless another
   face is picked in the pad's card. The take is also kept as it was recorded (`dry`, mu-law
   at MUS_RATE in base64), so a tap on another face later remakes the same take and plays it.
   Works on any pad of yours, a picked file or a friend's sound too. */
var padVoice = 'off', padVoiceBusy = 0;
function padVoiceOpen(i) {
  const p = musPads[i];
  padVoice = p ? p.v || 'off' : voiceInfo(voice).id;
}
function padVoicePaint() {
  const box = $('padVoices');
  if (!box) return;
  if (!box.firstChild) VOICES.forEach(v => {
    const b = musEl('button', '', v.face);
    b.type = 'button';
    b.dataset.v = v.id;
    b.setAttribute('aria-label', v.id === 'off' ? 'Your own voice' : 'Voice: ' + v.name);
    b.onclick = () => padVoicePick(v.id);
    box.append(b);
  });
  [...box.children].forEach(b => { const on = b.dataset.v === padVoice; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
async function padVoicePick(id) {
  const i = mineSlot, p = musPads[i];
  if (mineRec || i < 0) return;
  buzz(6);
  padVoice = id;
  padVoicePaint();
  if (!p) return;
  if ((p.v || 'off') !== id) {
    const b64 = p.dry || (musSnd.get(p.h) || {}).b64;
    if (!b64) return;
    const bin = atob(b64), mono = new Float32Array(bin.length), old = p.h;
    for (let k = 0; k < mono.length; k++) mono[k] = MU_TAB[bin.charCodeAt(k)];
    const h = await padVoiceSet(i, { mono, sr: MUS_RATE }, p.name, id);
    if (!h) return;
    if (funKey === 'm:' + old) funKeySet('m:' + h);
  }
  if (mineSlot === i && musPads[i]) musPlaySnd(musPads[i].h);
}
/* The take `tr` on pad `i` through voice `id`; gives the sound's name (its hash), or
   nothing when a newer pick took over. */
async function padVoiceSet(i, tr, name, id) {
  const me = ++padVoiceBusy;
  let out = tr;
  if (id !== 'off') {
    const w = await padVoiceRender(tr, id).catch(() => null);
    if (me !== padVoiceBusy) return '';
    if (w) out = w; else { id = 'off'; if (mineSlot === i) padVoice = 'off'; }
  }
  mineSet(i, out, name, id === 'off' ? null : { dry: musEncode(tr.mono, tr.sr).b64, v: id });
  return musPads[i].h;
}
async function padVoiceRender(tr, id) {
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 44100, lead = 0.2;
  const k = voiceAmt(id), len = tr.mono.length / tr.sr, long = id === 'slowmo' ? len / (0.7 - 0.4 * k) : len;
  const ctx = new OC(1, Math.ceil((lead + long + 0.7) * sr), sr), v = buildVoice(ctx, id, k);
  if (!v) return null;
  const buf = ctx.createBuffer(1, tr.mono.length, tr.sr), src = ctx.createBufferSource();
  buf.getChannelData(0).set(tr.mono);
  src.buffer = buf;
  src.connect(v.input);
  v.output.connect(ctx.destination);
  /* Slow motion: the delay grows while the take is read, as in a call. */
  if (v.slow) { v.slow.dly.delayTime.setValueAtTime(0, lead); v.slow.dly.delayTime.linearRampToValueAtTime(long - len, lead + long); }
  src.start(lead);
  const done = await new Promise((res, rej) => { ctx.oncomplete = e => res(e.renderedBuffer); const p = ctx.startRendering(); if (p && p.catch) p.catch(rej); });
  return mineTrim(done);
}
