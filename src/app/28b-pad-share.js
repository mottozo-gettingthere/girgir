/* ----- Sharing a pad at any time (owner, 28 December: "make recorded pads shareable even
   the dedicated window to share is expired") -----
   Out: a pad's card, Share. Everyone in this call gets it now; a friend or a group not in
   this call gets it the next time you link up, each person once, however long that takes
   (padOut, with its own copy, so the pad may change or go meanwhile). Or as a sound file.
   In: a sound someone shared, or played on a pad, waits in musGifts after the call too,
   until it is kept or thrown away.
     padgift {h, nm, by}: "I have this for you"   sndwant {h}: "send it"   padgot {h}: "I have it"
   Both live in IndexedDB girgir-sounds, store `gifts`: "in:<hash>" and "out:<hash>". */
var GIFT_MAX = 16, padOut = new Map(), giftWait = new Map(), padSaid = new Map(), padSharing = false;
function musGiftDb(mode, fn) {
  return musDb().then(db => new Promise(res => {
    const tx = db.transaction('gifts', mode), q = fn(tx.objectStore('gifts'));
    tx.oncomplete = () => res(q && q.result);
    tx.onerror = tx.onabort = () => res(null);
  })).catch(() => null);
}
function musGiftLoad() {
  return musDb().then(db => {
    const q = db.transaction('gifts').objectStore('gifts').openCursor();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) { minePaint(); mineSheetPaint(); joinedExtras().forEach(padOutGo); return; }
      const [dir, h] = String(c.key).split(':'), v = c.value;
      if (/^[0-9a-f]{16}$/.test(h) && v && typeof v.b64 === 'string') {
        const o = { nm: String(v.nm || 'Sound').slice(0, 14), by: String(v.by || '').slice(0, 24), secs: Number(v.secs) || 0, at: Number(v.at) || 0 };
        if (dir === 'in' && !musGifts.has(h)) musGifts.set(h, Object.assign(o, { g: !!v.g }));
        if (dir === 'out' && !padOut.has(h)) padOut.set(h, Object.assign(o, { to: v.to || {} }));
      }
      c.continue();
    };
  }).catch(() => {});
}
/* ---- in ---- */
function giftAdd(h, nm, by, b64, r, g) {
  if (!b64 || musPads.some(p => p && p.h === h)) return;
  const old = musGifts.get(h), secs = Math.round(Math.floor(b64.length * 3 / 4) / (r || MUS_RATE) * 10) / 10;
  const o = { nm: nm || 'Sound', by: by || '', secs, at: Date.now(), g: !!(g || (old && old.g)) };
  musGifts.set(h, o);
  musGiftDb('readwrite', s => s.put(Object.assign({ b64, r: r || MUS_RATE }, o), 'in:' + h));
  /* Full: what was only played goes first, then the oldest. */
  if (musGifts.size > GIFT_MAX) {
    const k = [...musGifts].filter(e => e[0] !== h).sort((a, b) => a[1].g - b[1].g || a[1].at - b[1].at)[0][0];
    giftDrop(k);
  }
  minePaint();
  mineSheetPaint();
}
function giftDrop(h) {
  musGifts.delete(h);
  musGiftDb('readwrite', s => s.delete('in:' + h));
  minePaint();
  mineSheetPaint();
}
async function giftSound(h) {
  if (musSnd.has(h)) return true;
  const v = await musGiftDb('readonly', s => s.get('in:' + h));
  if (!v || typeof v.b64 !== 'string') return false;
  musKeep(h, v.b64, v.r || MUS_RATE, false);
  return true;
}
function giftTell(o) { buzz(12); hapTell(o.by || 'A friend', 'sent you ' + o.nm + '. It is in Music, Mine', { em: '\u{1F381}', c: HAP_C.music, must: 1 }); }
function giftIn(m, cid) {
  const h = String(m.h || '');
  if (!/^[0-9a-f]{16}$/.test(h)) return;
  const o = { nm: cleanText(String(m.nm || '')).trim().slice(0, 14) || 'Sound', by: cleanText(String(m.by || '')).trim().slice(0, 24), cid, n: 0 }, had = musGifts.get(h);
  if (musPads.some(p => p && p.h === h)) { giftSay(cid, { t: 'padgot', h }); return; }
  if (had) {
    giftSay(cid, { t: 'padgot', h });
    if (!had.g) giftSound(h).then(ok => { const e = musSnd.get(h); if (ok && e) { giftAdd(h, o.nm, o.by, e.b64, e.r, true); giftTell(o); } });
    return;
  }
  const e = musSnd.get(h);
  if (e && e.b64) { giftAdd(h, o.nm, o.by, e.b64, e.r, true); giftSay(cid, { t: 'padgot', h }); giftTell(o); return; }
  if (giftWait.has(h) || giftWait.size > 20) return;
  giftWait.set(h, o);
  giftAsk(h);
}
function giftSay(cid, o) { if (!reactTo(cid, o)) sendAll(o); }
/* Asks for it, and again if it stops half way. */
function giftAsk(h) {
  const o = giftWait.get(h);
  if (!o) return;
  if (!anyLinkOpen() || o.n > 5) { giftWait.delete(h); return; }
  const p = musParts.get(h), got = p ? p.got : 0;
  if (!p || got === o.got) { o.n++; giftSay(o.cid, { t: 'sndwant', h }); }
  o.got = got;
  setTimeout(() => giftAsk(h), 11000);
}
/* A whole sound has arrived (from musMsg). */
function giftArrived(h, p, r) {
  const w = giftWait.get(h);
  giftWait.delete(h);
  if (!w && !p.nm) return;
  giftAdd(h, w ? w.nm : p.nm, w ? w.by : p.by, p.d.join(''), r, !!w);
  if (w) { giftSay(w.cid, { t: 'padgot', h }); giftTell(w); }
}
/* ---- out ---- */
async function padOutSound(h) {
  const e = musSnd.get(h);
  if (e && e.own) return true;
  if (!padOut.has(h)) return false;
  const v = await musGiftDb('readonly', s => s.get('out:' + h));
  if (!v || typeof v.b64 !== 'string') return false;
  musKeep(h, v.b64, v.r || MUS_RATE, true);
  return true;
}
async function padOutSave(h) {
  const o = padOut.get(h), e = musSnd.get(h);
  if (!o || !Object.keys(o.to).length) { padOut.delete(h); await musGiftDb('readwrite', s => s.delete('out:' + h)); musGc(); return true; }
  let b64 = e && e.b64, r = e && e.r;
  if (!b64) { const v = await musGiftDb('readonly', s => s.get('out:' + h)); if (!v) return false; b64 = v.b64; r = v.r; }
  return (await musGiftDb('readwrite', s => s.put(Object.assign({ b64, r }, o), 'out:' + h))) !== null;
}
/* What waits for this person, a moment after linking so the voice comes first. */
function padOutGo(x) {
//#cell
  const h = house && houseLoad();
  if (!h || !x.member) return;
  padOut.forEach((o, k) => {
    const p = o.to[h.key];
    if (p && (p.includes(x.member) || p.includes('*'))) sendTo(x, { t: 'padgift', h: k, nm: o.nm, by: String(myName || '').slice(0, 24) });
  });
//#both
}
/* They have it. */
function padGot(m, cid) {
  const h = String(m.h || ''), o = padOut.get(h);
  if (padSaid.has(h + '|*')) padSaid.set(h + '|*', 'sent');
//#cell
  const cur = house && houseLoad(), x = extras.find(e => 'x' + e.id === cid);
  if (o && cur && x && x.member && o.to[cur.key]) {
    /* '*': nobody was known yet when it was shared. In a group it stays for whoever else
       joins this call, and is done when the call ends. */
    const star = cur.kind !== 'friend' && o.to[cur.key].includes('*');
    if (star) o.star = cur.key;
    const left = o.to[cur.key].filter(id => id !== x.member && (star || id !== '*'));
    if (left.length) o.to[cur.key] = left; else delete o.to[cur.key];
    padSaid.set(h + '|' + cur.key, 'sent');
    padOutSave(h);
  }
//#both
  padSharePaint();
}
function padCallEnd() {
  padOut.forEach((o, h) => { if (o.star) { delete o.to[o.star]; delete o.star; padOutSave(h); } });
}
/* Everyone the pad can go to: this call first. */
function padTargets() {
  const l = [];
//#cell
  const cur = channelUp && house && houseLoad();
  groupsLoad().sort((a, b) => (b.key === (cur && cur.key)) - (a.key === (cur && cur.key)) || (b.usedAt || 0) - (a.usedAt || 0)).slice(0, 14)
    .forEach(g => l.push({ key: g.key, name: ringName(g), ic: g.kind === 'friend' ? '\u{1F464}' : g.icon || '\u{1F465}', now: !!(cur && g.key === cur.key && joinedExtras().length) }));
//#both
  if (anyLinkOpen() && !gdInGroup()) l.unshift({ key: '*', name: 'Everyone here', ic: '\u{1F4E2}', now: true });
  return l;
}
async function padShareTo(key) {
  const p = musPads[mineSlot];
  if (!p) return;
  buzz(10);
  if (key === '*') {
    padSaid.set(p.h + '|*', 'now');
    sendAll({ t: 'padgift', h: p.h, nm: p.name, by: String(myName || '').slice(0, 24) });
    padSharePaint();
    return;
  }
//#cell
  const g = groupsLoad().find(e => e.key === key);
  if (!g) return;
  let o = padOut.get(p.h);
  /* A second tap takes it back while it still waits. */
  if (o && o.to[key]) { delete o.to[key]; padSaid.delete(p.h + '|' + key); padOutSave(p.h); padSharePaint(); return; }
  if (!o && padOut.size >= GIFT_MAX) { $('padSay').textContent = 'Too many sounds are waiting. They go out as you call people.'; return; }
  if (!o) padOut.set(p.h, o = { nm: p.name, by: '', secs: p.secs, at: Date.now(), to: {} });
  o.nm = p.name;
  const who = houseOthers(g).slice(0, 20);
  o.to[key] = who.length ? who : ['*'];
  padSaid.set(p.h + '|' + key, 'now');
  if (!await padOutSave(p.h)) $('padSay').textContent = 'This phone has no room to keep it for later. Share it while you are in a call.';
  const cur = house && houseLoad();
  if (cur && cur.key === key) joinedExtras().forEach(padOutGo);
//#both
  padSharePaint();
}
/* A plain WAV: any app plays it, and Pick a file on another phone takes it. */
function padWav(h) {
  const e = musSnd.get(h);
  if (!e || !e.b64) return null;
  const s = atob(e.b64), n = s.length, sr = e.r || MUS_RATE, v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(MU_TAB[s.charCodeAt(i)] * 32768))), true);
  return new Blob([v], { type: 'audio/wav' });
}
async function padShareFile() {
  const p = musPads[mineSlot], blob = p && padWav(p.h);
  if (!blob) return;
  const name = (p.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'Sound') + '.wav', f = new File([blob], name, { type: 'audio/wav' });
  if (!saverPlugin() && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: p.name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  saveBlob(blob, name);
}
function padShareOpen(on) {
  padSharing = !!on;
  $('padSheet').querySelector('.sheet-card').classList.toggle('sharing', padSharing);
  $('padShareBtn').setAttribute('aria-expanded', String(padSharing));
  $('padSay').textContent = '';
  padSharePaint();
}
function padSharePaint() {
  const box = $('padShare'), p = musPads[mineSlot];
  if (!box) return;
  box.hidden = !padSharing || !p;
  if (box.hidden) return;
  box.textContent = '';
  const row = (ic, name, small, go, cls) => {
    const b = musEl('button', 'pad-to' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    b.append(musEl('span', 'pad-to-ic', ic), musEl('b', '', name), musEl('small', '', small));
    b.onclick = go;
    box.append(b);
  };
  padTargets().forEach(t => {
    const o = padOut.get(p.h), waits = !!(o && o.to[t.key] && o.star !== t.key), s = padSaid.get(p.h + '|' + t.key);
    const now = t.now && (waits || s === 'now') && s !== 'sent';
    row(t.ic, t.name, s === 'sent' && !waits ? '\u2713 Sent' : now ? 'Sending\u2026' : waits ? s === 'sent' ? '\u2713 Some have it' : '\u{1F552} Next call' : t.now ? 'In this call' : 'Send', () => padShareTo(t.key), s === 'sent' && !waits ? 'ok' : waits ? 'wait' : '');
  });
  row('\u{1F4C1}', 'As a sound file', saverPlugin() ? 'Save' : 'Other apps', padShareFile);
}
