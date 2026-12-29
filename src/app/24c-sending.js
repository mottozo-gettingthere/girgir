/* ---------------- photos, videos, voice notes and files over the call (owner, 29 December) ----------------
   "ios browser when sending to android photo media, it doesn't get sent": a link that
   dropped while the iPhone's picker was open threw the photo away, and one that
   dropped halfway left both phones on "Sending 12%" for good. Now:
   - Each person has their own line (mediaPump): a phone that is gone holds nobody up.
   - The other phone says it began (fgo) and that it has it all (fgot); only then
     "Arrived". A GirGir from before this says neither: "Sent", as it was.
   - No link, or one that broke: it waits and starts again by itself when they are
     back, for up to three minutes. Then "Did not reach Bob" with Send again. */
/* 16 KB a piece (0.98 / 0.45): Safari refuses to send a message of 64 KB
   or more over a call, and 48 KB of photo is over 64 KB once written as
   text. 16 KB is what every browser takes. */
const FT_CHUNK = 16 * 1024;
const FT_KEEP_MAX = 25 * 1048576, FT_GIVE_UP = 180000, FT_TRIES = 6,
  /* How much may wait on a line. Over about 200 KB the phone drops its own packets
     (measured: 140 to 780 a photo), and now and then the line then stays silent. */
  LINK_ROOM = 128 * 1024, FILE_MAX = 100 * 1048576;
/* Files that may be sent besides photos, videos and sound: papers, never programs or
   web pages. The type comes from the ending, not from what the sender says. */
const FILE_TYPES = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', odp: 'application/vnd.oasis.opendocument.presentation',
  rtf: 'application/rtf', epub: 'application/epub+zip', txt: 'text/plain', csv: 'text/csv', ics: 'text/calendar', vcf: 'text/x-vcard', gpx: 'application/gpx+xml', zip: 'application/zip'
};
function fileType(name) { const m = /\.([a-z0-9]{2,5})$/i.exec(String(name || '').trim()), e = m && m[1].toLowerCase(); return e && Object.prototype.hasOwnProperty.call(FILE_TYPES, e) ? FILE_TYPES[e] : ''; }
function mediaKind(mime, name) {
  return /^image\//.test(mime) ? 'photo' : /^video\//.test(mime) ? 'video' : /^audio\//.test(mime) ? 'voice' : fileType(name) ? 'file' : '';
}
function mediaWord(kind) { return kind === 'voice' ? 'voice note' : kind; }
function onMobileData() {
  const b = document.querySelector('.brand .g5');
  if (b && b.dataset.kind) return b.dataset.kind === 'cell';
  const c = navigator.connection;
  return !!(c && c.type === 'cellular');
}
function openLinks() { return [dc].concat(extras.map(x => x.dc)).filter(c => c && c.readyState === 'open'); }
async function drainLinks() {
  for (let n = 0; n < 4000; n++) {
    if (!openLinks().some(c => c.bufferedAmount > LINK_ROOM)) return;
    await new Promise(r => setTimeout(r, 25));
  }
}
function b64of(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
/* An iPhone photo in HEIC: sent as JPEG, which every phone can save and
   open. Left as it is if this browser cannot read it. */
async function heicToJpeg(f) {
  if (!/^image\/hei[cf]/i.test(f.type || '') && !/\.hei[cf]$/i.test(f.name || '')) return f;
  try {
    const bmp = await createImageBitmap(f);
    /* An iPhone draws nothing on a canvas over about 16 million dots. */
    const k = Math.min(1, Math.sqrt(16e6 / (bmp.width * bmp.height)));
    const c = document.createElement('canvas');
    c.width = Math.floor(bmp.width * k); c.height = Math.floor(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    if (!out) return f;
    return new File([out], String(f.name || 'photo').replace(/\.hei[cf]$/i, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return f; }
}
/* A small picture for the row, made once. */
async function mediaThumb(item, blob) {
  if (item.kind !== 'photo' || item.th || !blob) return;
  try {
    const b = await createImageBitmap(blob), k = 168 / Math.min(b.width, b.height), c = document.createElement('canvas');
    c.width = c.height = 168;
    c.getContext('2d').drawImage(b, (168 - b.width * k) / 2, (168 - b.height * k) / 2, b.width * k, b.height * k);
    if (b.close) b.close();
    item.th = c.toDataURL('image/jpeg', 0.7);
    renderChatSoon();
  } catch (e) { /* the picture sign stays */ }
}

/* ----- sending ----- */
var mediaOut = [], mediaClock = 0;
const mediaId = () => Math.random().toString(36).slice(2, 10);
/* A person's line: found again by who they are, as a new link is a new channel. */
function mediaChan(k) {
  if (k === 'p') return dc && dc.readyState === 'open' ? dc : null;
  const x = extras.find(y => mediaKey(y) === k && y.dc && y.dc.readyState === 'open');
  return x ? x.dc : null;
}
function mediaKey(x) { return x.member ? 'm:' + x.member : 'x' + x.id; }
/* Everyone in the call now, and whoever has just dropped out of reach. */
function mediaPeople() {
  const l = new Map();
  if (dc && (dc.readyState === 'open' || pc)) l.set('p', { who: peerName || '' });
  extras.forEach(x => { if (x.joined || (x.dc && x.dc.readyState === 'open')) l.set(mediaKey(x), { who: x.name || '' }); });
  l.forEach(t => { t.got = 0; t.tries = 0; });
  return l;
}
//#wifi
async function sendMedia(blob, name) {
//#cell
async function sendMedia(blob, name, dm) {
//#both
  const kind = mediaKind(blob.type || '', name), sos = sosSend || undefined;
  if (!kind) { pop('Not sent', 'Photos, videos, sound and papers (PDF, Word, Excel, text) can be sent.', 'err'); return; }
  if (!channelUp) { toast('Not linked'); return; }
  if (blob.size > (kind === 'file' ? FILE_MAX : 2048 * 1048576)) { toast('That is too big to send', 3000); return; }
  if (!blob.size) { toast('That one is empty', 3000); return; }
  const mime = kind === 'file' ? fileType(name) : blob.type;
  /* A copy of our own: an iPhone may throw the picked file away after a while. */
  if (blob.size <= 80 * 1048576) {
    try { blob = new Blob([await blob.arrayBuffer()], { type: mime }); }
    catch (e) { glog('media', 'could not read a ' + kind + ': ' + ((e && e.name) || e)); toast('The phone could not read it. Pick it again.', 4000); return; }
  }
  if (onMobileData() && blob.size > 1048576) {
    const ok = await askCard('\u{1F4F6} On mobile data', 'This ' + mediaWord(kind) + ' is ' + fmtSize(blob.size) + '. It uses that much of your data, and of everyone who gets it. On Wi-Fi it is free.', 'Send anyway', 'Not now');
    if (!ok) return;
  }
  if (!channelUp) { toast('The call ended, so it was not sent', 3500); return; }
  const item = { type: 'media', me: true, who: 'You', kind, name, size: blob.size, got: 0, state: 'waiting', url: URL.createObjectURL(blob), mime, blob };
  chatAdd(item);
  mediaThumb(item, blob);
  stg.pinnedAt = Date.now();
  if (!sos && !ui.views.live.classList.contains('morse-on')) { if (cleanScreen) setCleanMode('chat', 'sent'); else stageShow('chat'); }
//#cell
  /* In a friend call it is also in their thread. */
  const fhm = house && houseLoad();
  if (!dm && fhm && fhm.kind === 'friend') dm = dmMediaOut(fhm.key, blob, name, kind);
//#both
  const o = { id: mediaId(), item, blob, name: String(name || kind).slice(0, 80), sos, at: Date.now(), to: mediaPeople(), dm: null };
//#cell
  o.dm = dm || null;
//#both
  item.out = o;
  /* Settled, or left waiting: whoever sends several goes on with the next. */
  const first = new Promise(r => { o.settle = r; });
  mediaOut.push(o);
  mediaTurn();
  return first;
}
/* One thing at a time to each person, in order; several people side by side. */
function mediaTurn() {
  const busy = new Set();
  for (const o of mediaOut.slice()) {
    if (!o.to.size && openLinks().length) o.to = mediaPeople();
    for (const [k, t] of o.to) {
      /* Over, or tried enough: Send again starts it anew. */
      if (t.done || (!t.on && t.tries >= FT_TRIES)) continue;
      if (busy.has(k)) continue;
      busy.add(k);
      if (!t.on && mediaChan(k) && Date.now() >= (t.next || 0)) mediaPump(o, k, t);
    }
    mediaPaint(o);
  }
  if (mediaOut.length && !mediaClock) mediaClock = setInterval(mediaTurn, 1000);
  if (!mediaOut.length && mediaClock) { clearInterval(mediaClock); mediaClock = 0; }
}
/* Room on the line: false when it closed or nothing has moved for 15 s. */
async function mediaRoom(c, max) {
  let was = c.bufferedAmount, at = Date.now();
  while (c.readyState === 'open') {
    const n = c.bufferedAmount;
    if (n <= max) return true;
    if (n < was) { was = n; at = Date.now(); }
    if (Date.now() - at > 15000) return false;
    /* By the clock on purpose: filled up the moment there is room, it goes out in
       bursts and the drops are back. */
    await new Promise(r => setTimeout(r, 25));
  }
  return false;
}
async function mediaPump(o, k, t) {
  const c = mediaChan(k), id = mediaId(), blob = o.blob;
  const send = m => { try { if (c.readyState !== 'open') return false; c.send(JSON.stringify(m)); return true; } catch (e) { return false; } };
  t.on = true; t.tries++; t.id = id;
  /* Cut before: they say how many pieces they have (fgo n), and it goes on there. */
  const more = t.go;
  t.go = false; t.ack = null; t.n = 0;
  let ok = send({ t: 'fstart', id, re: o.id, name: o.name, mime: o.item.mime, size: blob.size, sos: o.sos, on: more ? 1 : undefined });
  try {
    for (let n = 0; more && ok && !t.go && n < 100; n++) { await new Promise(r => setTimeout(r, 100)); if (c.readyState !== 'open') ok = false; }
    if (more && !t.go) { ok = false; t.go = true; }
    t.got = Math.min(blob.size, t.n * FT_CHUNK);
    /* It is getting on, so it keeps its tries. */
    if (t.n > (t.was || 0)) { t.was = t.n; t.tries = 1; }
    for (let off = t.got, i = t.n; ok && !o.off && off < blob.size && t.ack === null; off += FT_CHUNK, i++) {
      ok = await mediaRoom(c, LINK_ROOM) && send({ t: 'fchunk', id, i, d: b64of(await blob.slice(off, off + FT_CHUNK).arrayBuffer()) });
      if (ok) { t.got = Math.min(blob.size, off + FT_CHUNK); mediaPaint(o); }
    }
    if (o.off) { t.on = false; return; }
    if (ok && t.ack === null) ok = send({ t: 'fend', id }) && await mediaRoom(c, 0);
    /* Their word that it is all there. */
    for (let n = 0; ok && t.ack === null && n < (t.go ? 200 : 30); n++) { await new Promise(r => setTimeout(r, 100)); if (c.readyState !== 'open') ok = false; }
  } catch (e) { ok = false; glog('media', 'sending: ' + ((e && e.name) || e)); }
  t.on = false;
  if (t.ack === true || (ok && !t.go)) {
    t.done = true; t.sure = t.ack === true; t.got = blob.size;
    /* An older GirGir does not know files at all. */
    if (!t.sure && o.item.kind === 'file') { t.done = false; t.tries = FT_TRIES; t.old = true; }
  } else {
    glog('media', o.item.kind + ' stopped at ' + Math.round(t.got / blob.size * 100) + '%, try ' + t.tries);
    t.next = Date.now() + 1200;
  }
  if (o.settle) { o.settle(); o.settle = null; }
  mediaTurn();
}
/* What the row says, and whether this one is over. */
function mediaPaint(o) {
  const it = o.item, l = [...o.to.values()], left = l.filter(t => !t.done), going = left.some(t => t.on);
  if (going) o.at = Date.now();
  const lost = left.length ? left.every(t => !t.on && t.tries >= FT_TRIES) || (!going && Date.now() - o.at > FT_GIVE_UP) : false;
  const was = it.state;
  it.got = l.length ? l.reduce((n, t) => n + t.got, 0) / l.length : 0;
  if (l.length && !left.length) it.state = 'sent';
  else if (lost || (!l.length && Date.now() - o.at > FT_GIVE_UP)) it.state = 'failed';
  else it.state = going ? 'sending' : 'waiting';
  it.sure = l.length > 0 && l.every(t => t.sure);
  it.miss = left.map(t => t.who).filter(Boolean).join(', ');
  it.old = left.some(t => t.old);
  if (it.state === 'sent' || it.state === 'failed') {
    mediaOut = mediaOut.filter(x => x !== o);
//#cell
    if (o.dm && l.some(t => t.done)) dmMark(o.dm.key, [o.dm.id], 'd');
//#both
    if (it.state === 'failed') soundLog('a ' + mediaWord(it.kind) + ' did not reach everyone');
  }
  /* Nobody is held up by someone who is away. */
  if (it.state !== 'sending' && o.settle) { o.settle(); o.settle = null; }
  if (was !== it.state) renderChat(); else if (it.state === 'sending') renderChatSoon();
}
function mediaAgain(it) {
  const o = it.out;
  if (!o || mediaOut.includes(o)) return;
  if (!channelUp) { toast('Not linked'); return; }
  o.at = Date.now();
  const now = mediaPeople();
  /* Whoever still misses it, or everyone here if they came back as someone new. */
  o.to.forEach((t, k) => { if (!t.done && !now.has(k)) o.to.delete(k); else if (!t.done) { t.tries = 0; t.next = 0; t.old = false; } });
  if (![...o.to.values()].some(t => !t.done)) now.forEach((t, k) => { if (!o.to.has(k)) o.to.set(k, t); });
  mediaOut.push(o);
  buzz(8);
  mediaTurn();
}
/* fgo: they have begun. fgot: they have all of it (ok), or not. */
function mediaAck(m) {
  for (const o of mediaOut) for (const t of o.to.values()) {
    if (t.id !== m.id) continue;
    t.go = true;
    if (m.t === 'fgo') t.n = Math.max(0, Math.min(Math.ceil(o.blob.size / FT_CHUNK), Number(m.n) | 0));
    if (m.t === 'fgot') t.ack = m.ok === 1;
    return;
  }
}
document.addEventListener('girgir:linked', ev => { if (ev.detail && ev.detail.on && mediaOut.length) setTimeout(mediaTurn, 300); });
document.addEventListener('girgir:channel', ev => {
  if (ev.detail && ev.detail.up) return;
  mediaOut.forEach(o => { o.off = true; o.item.state = 'failed'; if (o.settle) o.settle(); });
  mediaOut = [];
  mediaHalf.forEach(h => mediaDrop(h));
  mediaHalf.clear(); mediaHave.clear();
});

/* ----- keeping ----- */
/* Keeps something on this phone: the app puts it in the Girgir folder
   (Music for sound, Pictures or Movies); a browser downloads it. */
async function saveBlob(blob, name) {
  const S = saverPlugin();
  if (!S) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    return;
  }
  try {
    const { id } = await S.start({ name, mime: (blob.type || 'audio/webm').split(';')[0] });
    for (let off = 0; off < blob.size; off += FT_CHUNK) await S.append({ id, b64: b64of(await blob.slice(off, off + FT_CHUNK).arrayBuffer()) });
    const r = await S.finish({ id });
    toast('Saved in ' + (r.where || 'the phone') + ' \u203a Girgir', 2500);
  } catch (e) { toast('Could not save it on this phone', 3000); }
}
/* Save a received photo or video from its copy (after the first try failed,
   or from Retry). */
async function mediaSaveAgain(item) {
  const S = saverPlugin();
  if (!S || !item.blob) { item.state = 'ready'; renderChat(); return; }
  item.state = 'saving';
  renderChat();
  try {
    const { id } = await S.start({ name: item.name, mime: item.mime });
    for (let off = 0; off < item.blob.size; off += FT_CHUNK) await S.append({ id, b64: b64of(await item.blob.slice(off, off + FT_CHUNK).arrayBuffer()) });
    const r = await S.finish({ id });
//#wifi
    item.state = 'saved'; item.uri = r.uri; item.where = r.where;
//#cell
    item.state = 'saved'; item.uri = r.uri; item.where = r.where; dmMediaSaved(item);
//#both
  } catch (e) {
    item.err = String((e && e.message) || e || '');
    item.state = 'notsaved';
  }
  renderChat();
}
function saverPlugin() {
  const c = window.Capacitor;
  return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Saver;
}

/* ----- receiving ----- */
/* Saved straight to the phone as it arrives (the app: Pictures, Movies or Downloads;
   a browser: a download). A copy up to 25 MB stays here to look at in the call.
   mediaHalf: what is on its way, by who and which thing; mediaHave: what came whole. */
var mediaHalf = new Map(), mediaHave = new Set(), mediaWatch = 0;
function mediaDrop(h) {
  const S = saverPlugin(), inc = h.inc;
  h.inc = null;
  if (!inc) return;
  delete stg.incoming[inc.id];
  inc.failed = true;
  inc.parts = [];
  if (S) inc.chain.then(() => { if (inc.nid) S.cancel({ id: inc.nid }).catch(() => {}); });
}
function mediaWait() {
  const now = Date.now();
  mediaHalf.forEach((h, k) => {
    const quiet = now - h.at;
    if (quiet > FT_GIVE_UP) { mediaDrop(h); h.item.state = 'failed'; mediaHalf.delete(k); renderChat(); }
    else if (quiet > 6000 && h.item.state === 'receiving') { h.item.state = 'stalled'; renderChat(); }
  });
  if (!mediaHalf.size) { clearInterval(mediaWatch); mediaWatch = 0; }
}
function takeFile(m, who, back) {
  const S = saverPlugin(), id = String(m.id || '').slice(0, 16), say = o => { if (back) back(o); };
  if (!id) return;
  if (m.t === 'fstart') {
    const name = cleanText(m.name).replace(/[\\/]/g, '_').slice(0, 80);
    const said = String(m.mime || '').slice(0, 80), kind = mediaKind(said, name), mime = kind === 'file' ? fileType(name) : said;
    if (!kind || stg.incoming[id]) return;
    const key = who + '|' + String(m.re || id).slice(0, 16);
    /* All here already, only our word for it was lost. */
    if (mediaHave.has(key)) { say({ t: 'fgo', id }); say({ t: 'fgot', id, ok: 1 }); return; }
    let h = mediaHalf.get(key);
    const again = !!h;
    if (again && m.on && h.inc && stg.incoming[h.inc.id] === h.inc) {
      /* What came before the cut stays: they go on after it. */
      delete stg.incoming[h.inc.id];
      h.inc.id = id;
      stg.incoming[id] = h.inc;
      h.item.state = 'receiving';
      h.at = Date.now();
      say({ t: 'fgo', id, n: h.inc.n });
      renderChat();
      return;
    }
    say({ t: 'fgo', id, n: 0 });
    if (again) mediaDrop(h);
    else {
      h = { item: { type: 'media', who, kind, name: name || kind, size: Number(m.size) || 0, got: 0, mime, sos: String(m.sos || '').slice(0, 16) } };
      mediaHalf.set(key, h);
    }
    const item = h.item;
    item.got = 0;
    item.state = 'receiving';
    h.at = Date.now();
    const inc = h.inc = { id, key, h, item, parts: [], n: 0, chain: Promise.resolve(), nid: null, failed: false, full: false };
    stg.incoming[id] = inc;
    if (!mediaWatch) mediaWatch = setInterval(mediaWait, 2000);
    /* Photos, videos and files save straight to the phone; a voice note stays in
       Girgir (▶ in Chat) unless they tap Save: quieter for the phone. */
    if (S && kind !== 'voice') inc.chain = S.start({ name: item.name, mime }).then(r => { inc.nid = r.id; }).catch(e => { inc.failed = true; inc.err = String((e && e.message) || e); });
    if (again) { renderChat(); return; }
    chatAdd(item);
    if (kind === 'video' || item.size > 1500000) hapTell(who, 'is sending a ' + mediaWord(kind) + '\u2026', { em: MEDIA_ICON[kind] });
  } else if (m.t === 'fchunk') {
    const inc = stg.incoming[id];
    if (!inc) return;
    const d = String(m.d || '');
    inc.n++;
    inc.h.at = Date.now();
    inc.item.state = 'receiving';
    inc.item.got += Math.floor(d.length * 3 / 4) - (d.endsWith('==') ? 2 : d.endsWith('=') ? 1 : 0);
    if (S && inc.item.kind !== 'voice') inc.chain = inc.chain.then(() => inc.failed ? null : S.append({ id: inc.nid, b64: d })).catch(e => { inc.failed = true; inc.err = String((e && e.message) || e); });
    /* A copy is kept as it arrives (up to 25 MB, 0.98 / 0.45): a photo that
       came through is never lost because saving it on the phone failed. */
    if (!S || inc.item.kind === 'voice' || inc.item.size <= FT_KEEP_MAX) inc.parts.push(d);
    renderChatSoon();
  } else if (m.t === 'fend') {
    const inc = stg.incoming[id];
    if (!inc) return;
    const item = inc.item;
    /* Pieces missing: they send it again (an older GirGir does not, so it is over). */
    if (item.size && item.got < item.size) {
      soundLog('a ' + item.kind + ' arrived incomplete (' + item.got + ' of ' + item.size + ')');
      mediaDrop(inc.h);
      item.state = 'stalled';
      inc.h.at = Date.now() - FT_GIVE_UP + 20000;
      say({ t: 'fgot', id, ok: 0 });
      renderChat();
      return;
    }
    delete stg.incoming[id];
    mediaHalf.delete(inc.key);
    if (mediaHave.size > 200) mediaHave.clear();
    mediaHave.add(inc.key);
    say({ t: 'fgot', id, ok: 1 });
    if (inc.parts.length) {
      const blob = new Blob(inc.parts.map(b => Uint8Array.from(atob(b), c => c.charCodeAt(0))), { type: item.mime });
      item.blob = blob;
      item.url = URL.createObjectURL(blob);
      mediaThumb(item, blob);
      if (item.sos && item.kind === 'photo') sosPhotoIn(item);
    }
//#cell
    if (item.kind !== 'file') { const fhi = house && houseLoad(); if (fhi && fhi.kind === 'friend') item.dmId = dmMediaIn(fhi.key, item); }
//#both
    if (S && item.kind !== 'voice') {
      item.state = 'saving';
      renderChat();
      inc.chain.then(() => { if (inc.failed) throw new Error(inc.err || 'failed'); return S.finish({ id: inc.nid }); })
//#wifi
        .then(r => { item.state = 'saved'; item.uri = r.uri; item.where = r.where; mediaHere(item); })
//#cell
        .then(r => { item.state = 'saved'; item.uri = r.uri; item.where = r.where; dmMediaSaved(item); mediaHere(item); })
//#both
        .catch(e => {
          if (inc.nid) S.cancel({ id: inc.nid }).catch(() => {});
          item.err = String((e && e.message) || e || '');
          soundLog('saving a ' + item.kind + ' failed (' + item.err + ')');
          /* Try once more in one go from the copy; only then say so. */
          if (item.blob) mediaSaveAgain(item);
          else { item.state = 'failed'; renderChat(); }
        });
    } else {
      item.state = 'ready';
      /* An iPhone shows a download over the whole of GirGir: there it waits
         for Open or Save. A file always waits for Open. */
      if ((item.kind === 'photo' || item.kind === 'video') && item.url && !looksLikeIOS()) {
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.name;
        document.body.append(a);
        a.click();
        a.remove();
        item.state = 'saved';
        item.where = 'Downloads';
      }
      mediaHere(item);
    }
  }
}
/* It is all here. With the list of texts out of sight (the simple call screen, a
   game) a line on top says so, and a tap shows it. */
function mediaHere(item) {
  buzz(30);
  renderChat();
  const b = $('stageChat').getBoundingClientRect(), at = b.width && b.height ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null;
  if (item.sos || (at && $('stageChat').contains(at))) return;
  const w = mediaWord(item.kind);
  const o = { k: 'media', who: item.who, key: 'f' + Date.now() + item.name, ic: { video: 'photo' }[item.kind] || item.kind, t: item.who + ' \u00b7 ' + w, s: item.kind === 'file' ? item.name : 'sent a ' + w, sub: item.kind === 'file' ? fmtSize(item.size) : '', it: item };
  /* On the main page the same bubble as everything else, under the call's strip (a notice there hid the strip's keys). */
  if (hapAdd(o)) { if (callAside) hapTell(o.who, o.s, { em: MEDIA_ICON[item.kind], go: item.kind === 'voice' ? 'Listen' : item.kind === 'file' ? 'Open' : 'Look', must: 1, run: () => hapGo(o) }); return; }
  toast(MEDIA_ICON[item.kind] + ' ' + w[0].toUpperCase() + w.slice(1) + ' from ' + item.who + ' \u{B7} tap to ' + (item.kind === 'voice' ? 'listen' : item.kind === 'file' ? 'open' : 'look'), 7000, () => openMedia(item));
}
/* The phone's own picker. Emptied before, not after: emptying it afterwards may
   take the picked files away. */
function mediaPickOpen(accept, cam) {
  const p = $('mediaPick');
  if (!p) return;
  p.value = '';
  p.accept = accept;
  if (cam) p.setAttribute('capture', 'environment'); else p.removeAttribute('capture');
  p.click();
  if (cam) setTimeout(() => p.removeAttribute('capture'), 1000);
}
const FILE_ACCEPT = Object.keys(FILE_TYPES).map(e => '.' + e).join(',');
if ($('sharePhoto')) $('sharePhoto').onclick = () => mediaPickOpen('image/*');
if ($('shareVideo')) $('shareVideo').onclick = () => mediaPickOpen('video/*');
if ($('shareFile')) $('shareFile').onclick = () => mediaPickOpen(FILE_ACCEPT);
if ($('mediaPick')) $('mediaPick').onchange = async () => {
  const files = [...$('mediaPick').files];
  openShare(false);
  for (const f of files) {
    const j = await heicToJpeg(f);
    await sendMedia(j, j.name || f.name);
  }
};
if ($('shareVoice')) $('shareVoice').onclick = () => { openShare(false); recToggle(); };
