//#cell
/* ---------- Move to a new phone, and a backup file ---------- */
/* Everything GirGir keeps only on this phone (friends and groups with their
   private keys, your name and circle, settings, songs, your sounds and saved
   loops) goes to a new phone, two ways (owner's list, item 6):
   - Phone to phone. This phone shows a code (QR or link, #M1<secret>); the
     new phone opens it (Join scans it, or the link). Both meet in a room on
     the Worker made from the secret, like an invite, every note sealed with
     a key from the same secret, so the Worker sees nothing readable. This
     phone asks before sending; the new phone shows what came and asks
     before taking it, then says done; then this phone offers to remove it
     all here (two phones with the same groups would push each other out of
     the rooms). Groups keep their member ids, so friends see the same
     person and learn the new phone's ring address at the next link.
   - A backup file, locked with a passcode (PBKDF2, 310 000 rounds, then
     AES-GCM), saved in Downloads › GirGir: for a lost or broken phone.
   Nothing about a call, and nothing of this phone's own (ring address,
   updates, the log) travels. */
var MOVE_RE = /(?<![A-Za-z0-9_-])M1[A-Za-z0-9_-]{22}(?![A-Za-z0-9_-])/;
var MOVE_SKIP = /^girgir(-(push-token|push-hand|log|update-[a-z-]+|installed|v|app|links-[a-z-]+|bubble-asked|native-voice|beta|last)|5g-(installed|wifi-ok|ringask|last|autoup|carry|webpush))$/;
var MOVE_PART = 9000;
var BACKUP_IT = 310000;
var moveS = null;
function moveCodeIn(text) {
  let t = String(text || '');
  try { t = decodeURIComponent(t); } catch (e) { /* keep as is */ }
  const m = MOVE_RE.exec(t);
  return m ? m[0].slice(2) : '';
}
function moveLink(secret) { return APP_URL + '#M1' + secret; }
async function moveKeys(secret) {
  const room = Array.from((await sha256('girgir-move|' + secret)).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await sha256('girgir-move-key|' + secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { room, key };
}
function moveDevice() {
  const ua = navigator.userAgent || '';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad|Macintosh.*Mobile/.test(ua)) return 'iPad';
  const m = /Android [\d.]+; ([^;)]+?)(?: Build|\))/.exec(ua);
  if (m && !/^K$/.test(m[1])) return m[1].trim();
  return /Android/.test(ua) ? 'Android phone' : 'computer';
}

/* What travels. */
async function moveBundle() {
  const ls = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && /^girgir/.test(k) && !MOVE_SKIP.test(k)) ls[k] = localStorage.getItem(k);
  }
  return { girgir: 'move', v: 1, at: Date.now(), name: myName || '', ls, snd: await moveSoundsOut() };
}
async function moveSoundsOut() {
  try {
    const db = await musDb();
    const all = store => new Promise(res => {
      const out = [];
      try {
        const q = db.transaction(store).objectStore(store).openCursor();
        q.onsuccess = () => { const c = q.result; if (!c) { res(out); return; } out.push([c.key, c.value]); c.continue(); };
        q.onerror = () => res(out);
      } catch (e) { res(out); }
    });
    return { pads: await all('pads'), loops: await all('loops') };
  } catch (e) { return null; }
}
async function moveSoundsIn(snd) {
  if (!snd || typeof snd !== 'object') return;
  try {
    const db = await musDb();
    await new Promise(res => {
      const tx = db.transaction(['pads', 'loops'], 'readwrite');
      for (const [store, list] of [['pads', snd.pads], ['loops', snd.loops]]) {
        if (!Array.isArray(list)) continue;
        for (const kv of list) if (Array.isArray(kv) && kv[1] && typeof kv[1] === 'object' && (typeof kv[0] === 'number' || typeof kv[0] === 'string')) tx.objectStore(store).put(kv[1], kv[0]);
      }
      tx.oncomplete = res; tx.onerror = res; tx.onabort = res;
    });
  } catch (e) { /* no sounds this time */ }
}
function moveSummary(b) {
  let groups = [];
  try { groups = JSON.parse(b.ls[GROUPS_KEY] || '[]'); } catch (e) {}
  if (!Array.isArray(groups)) groups = [];
  const friends = groups.filter(g => g && g.kind === 'friend').length;
  let songs = 0;
  try { songs = (JSON.parse(b.ls['girgir-songs'] || '[]') || []).length + (JSON.parse(b.ls['girgir-songbook'] || '[]') || []).length; } catch (e) {}
  return {
    name: cleanName(b.ls[NAME_KEY] || b.name || ''), friends, groups: groups.length - friends, songs,
    pads: b.snd && Array.isArray(b.snd.pads) ? b.snd.pads.length : 0,
    loops: b.snd && Array.isArray(b.snd.loops) ? b.snd.loops.length : 0
  };
}
function moveSummaryList(sum) {
  const ul = document.createElement('ul');
  ul.className = 'icon-list move-list';
  const row = (ic, html) => { const li = document.createElement('li'); li.innerHTML = '<span class="ic">' + ic + '</span><span>' + html + '</span>'; ul.append(li); };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (sum.name) row('\u{1F464}', 'Your name: <b>' + esc(sum.name) + '</b>');
  row('\u{1F91D}', '<b>' + sum.friends + '</b> friend' + (sum.friends === 1 ? '' : 's'));
  row('\u{1F465}', '<b>' + sum.groups + '</b> group' + (sum.groups === 1 ? '' : 's'));
  if (sum.songs) row('\u{1F3B5}', '<b>' + sum.songs + '</b> song' + (sum.songs === 1 ? '' : 's'));
  if (sum.pads || sum.loops) row('\u{1F39B}️', (sum.pads ? '<b>' + sum.pads + '</b> sound' + (sum.pads === 1 ? '' : 's') : '') + (sum.pads && sum.loops ? ' · ' : '') + (sum.loops ? '<b>' + sum.loops + '</b> loop' + (sum.loops === 1 ? '' : 's') : ''));
  row('⚙️', 'Your settings and circle');
  return ul;
}
/* Taken in on this phone: settings replaced, friends and groups added to
   any already here (none lost), sounds added. Then a fresh start. */
async function moveApply(b) {
  if (!b || b.girgir !== 'move' || !b.ls || typeof b.ls !== 'object') return false;
  const mine = groupsLoad();
  for (const [k, v] of Object.entries(b.ls)) {
    if (!/^girgir/.test(k) || MOVE_SKIP.test(k) || typeof v !== 'string' || k === GROUPS_KEY) continue;
    if (k === HOUSE_KEY && houseLoad()) continue;
    try { localStorage.setItem(k, v); } catch (e) { /* full */ }
  }
  let theirs = [];
  try { theirs = JSON.parse(b.ls[GROUPS_KEY] || '[]'); } catch (e) {}
  const merged = mine.slice();
  if (Array.isArray(theirs)) for (const g of theirs) {
    if (g && typeof g.key === 'string' && typeof g.me === 'string' && !merged.some(x => x.key === g.key)) merged.push(g);
  }
  groupsKeep(merged);
  await moveSoundsIn(b.snd);
  try { sessionStorage.setItem('girgir-moved', JSON.stringify(moveSummary(b))); } catch (e) {}
  glog('move', 'taken in: ' + merged.length + ' groups and friends');
  return true;
}
/* After moving away: this phone forgets the friends and groups. */
function moveForget() {
  if (channelUp || pc || house) hangUp();
  try { localStorage.removeItem(GROUPS_KEY); localStorage.removeItem(HOUSE_KEY); } catch (e) {}
  wakeSync();
  updateHouseUi();
  glog('move', 'friends and groups removed after moving');
}

/* The card. */
function moveEl() {
  let w = $('moveSheet');
  if (w) return w;
  w = document.createElement('div');
  w.className = 'sheet move-sheet';
  w.id = 'moveSheet';
  w.hidden = true;
  w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="Move to a new phone">' +
    '<div class="sheet-head"><h2 id="moveTitle">\u{1F4F2} New phone</h2><button class="icon-btn" id="btnMoveClose" aria-label="Close">&times;</button></div>' +
    '<div id="moveBody"></div></div>';
  document.body.append(w);
  $('btnMoveClose').onclick = () => moveClose();
  w.addEventListener('click', e => { if (e.target === w) moveClose(); });
  return w;
}
function moveClose() {
  const w = $('moveSheet');
  if (w) w.hidden = true;
  moveStop();
}
function moveStop() {
  const s = moveS;
  moveS = null;
  if (!s) return;
  s.closed = true;
  clearTimeout(s.retry);
  clearTimeout(s.again);
  clearInterval(s.ping);
  if (s.ws) { s.ws.onclose = s.ws.onmessage = s.ws.onopen = null; try { s.ws.close(); } catch (e) {} }
}
function moveScreen(title, build) {
  const w = moveEl();
  $('moveTitle').textContent = title;
  const body = $('moveBody');
  body.innerHTML = '';
  build(body);
  w.hidden = false;
}
function moveBtn(label, cls, on) {
  const b = document.createElement('button');
  b.className = 'btn ' + (cls || '');
  b.textContent = label;
  b.onclick = on;
  return b;
}
function moveSteps(list) {
  const ol = document.createElement('ol');
  ol.className = 'steps move-steps';
  for (const [ic, t, sub] of list) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="big">' + ic + '</span><span><b></b><small></small></span>';
    li.querySelector('b').textContent = t;
    li.querySelector('small').textContent = sub;
    ol.append(li);
  }
  return ol;
}
function moveStatusSet(text, kind) {
  const el = $('moveStatus');
  if (!el) return;
  el.textContent = text;
  el.dataset.kind = kind || '';
}
/* Settings → New phone: the four ways in. */
function moveOpen(start) {
  moveStop();
  if (start === 'new') { moveNewHelp(); return; }
  moveScreen('\u{1F4F2} New phone', body => {
    const opts = [
      ['\u{1F4E4}', 'Send to a new phone', 'This is the old phone', moveOldStart],
      ['\u{1F4E5}', 'Bring from my old phone', 'This is the new phone', moveNewHelp],
      ['\u{1F4BE}', 'Save a backup file', 'For a lost or broken phone', backupSave],
      ['\u{1F4C2}', 'Open a backup file', 'Bring a backup into this phone', backupOpen]
    ];
    const box = document.createElement('div');
    box.className = 'move-opts';
    for (const [ic, t, sub, go] of opts) {
      const b = document.createElement('button');
      b.className = 'move-opt';
      b.innerHTML = '<span class="big">' + ic + '</span><span><b></b><small></small></span>';
      b.querySelector('b').textContent = t;
      b.querySelector('small').textContent = sub;
      b.onclick = () => go();
      box.append(b);
    }
    body.append(box);
  });
}
/* The old phone: show the code and wait. */
async function moveOldStart() {
  if (!meetReady()) { moveScreen('\u{1F4E4} Send to a new phone', body => { const p = document.createElement('p'); p.className = 'snd-hint'; p.textContent = 'This needs the internet on both phones. No internet? Save a backup file instead.'; body.append(p, moveBtn('\u{1F4BE} Save a backup file', 'primary', backupSave)); }); return; }
  moveStop();
  const secret = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const k = await moveKeys(secret);
  const s = moveS = { side: 'O', secret, room: k.room, key: k.key, who: b64u(crypto.getRandomValues(new Uint8Array(6))), sent: false };
  const link = moveLink(secret);
  moveScreen('\u{1F4E4} Send to a new phone', body => {
    body.append(moveSteps([
      ['\u{1F4E5}', 'Open GirGir on the new phone', 'Internet on both phones.'],
      ['\u{1F4F7}', 'Tap Join there, scan this', 'Or send it the link.'],
      ['✅', 'Say yes on both phones', 'Friends, groups, settings, songs and sounds go over.']
    ]));
    const qw = document.createElement('div');
    qw.className = 'qr-wrap move-qr';
    const cv = document.createElement('canvas');
    qw.append(cv);
    body.append(qw);
    const st = document.createElement('p');
    st.id = 'moveStatus';
    st.className = 'move-status';
    body.append(st);
    const row = document.createElement('div');
    row.className = 'btn-row';
    row.append(moveBtn('Send link', 'primary', async () => {
      if (navigator.share) { try { await navigator.share({ title: 'GirGir', text: 'Open this on your new phone', url: link }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(link); toast('Link copied', 2000); } catch (e) { window.prompt('Copy this link', link); }
    }));
    body.append(row);
    requestAnimationFrame(() => { try { drawQR(link, cv); } catch (e) {} });
  });
  moveStatusSet('Waiting for the new phone…');
  moveSock(s);
  glog('move', 'code shown');
}
/* The new phone, before it has the code. */
function moveNewHelp() {
  moveStop();
  moveScreen('\u{1F4E5} Bring from my old phone', body => {
    body.append(moveSteps([
      ['\u{1F4F1}', 'On the old phone', 'Settings › New phone › Send to a new phone.'],
      ['\u{1F4F7}', 'Scan its code here', 'Or open the link it sends.']
    ]));
    const row = document.createElement('div');
    row.className = 'btn-row';
    row.append(moveBtn('\u{1F4F7} Scan the code', 'primary', () => { moveClose(); if (ui.sheet) ui.sheet.hidden = true; ui.btnJoin.click(); }));
    row.append(moveBtn('\u{1F4C2} Backup file', '', backupOpen));
    body.append(row);
  });
}
/* The new phone opened the code. */
async function moveTake(secret) {
  if (!meetReady()) { pop('No internet', 'Moving from the old phone needs the internet on both phones.', 'err'); return; }
  moveStop();
  const k = await moveKeys(secret);
  const s = moveS = { side: 'A', secret, room: k.room, key: k.key, who: b64u(crypto.getRandomValues(new Uint8Array(6))), parts: [], of: 0 };
  moveScreen('\u{1F4E5} Bring from my old phone', body => {
    const st = document.createElement('p');
    st.id = 'moveStatus';
    st.className = 'move-status';
    body.append(st);
    body.append(moveSteps([['\u{1F4F1}', 'Now on the old phone', 'Tap Send there.']]));
  });
  moveStatusSet('Finding the old phone…');
  moveSock(s);
  glog('move', 'code opened');
}
function moveSock(s) {
  if (s.closed || moveS !== s) return;
  let ws;
  try { ws = new WebSocket(MEET_URL + s.room + '?side=' + s.side); }
  catch (e) { s.retry = setTimeout(() => moveSock(s), 3000); return; }
  s.ws = ws;
  ws.onopen = () => {
    if (s.side === 'A') {
      moveSay(s, { t: 'hi', name: myName || '', dev: moveDevice() });
      moveStatusSet('Found it. Tap Send on the old phone…');
    }
  };
  ws.onmessage = ev => { if (ev.data !== 'pong') moveNote(s, String(ev.data)); };
  ws.onclose = () => { if (!s.closed && moveS === s && !s.done) s.retry = setTimeout(() => moveSock(s), 2500); };
  clearInterval(s.ping);
  s.ping = setInterval(() => { try { ws.send('ping'); } catch (e) {} }, 15000);
}
async function moveSay(s, obj) {
  obj.who = s.who;
  obj.at = Date.now();
  const note = await seal(s, obj);
  if (s.ws && s.ws.readyState === 1) { try { s.ws.send(note); } catch (e) {} }
}
async function moveNote(s, text) {
  const m = await unseal(s, text);
  if (!m || s.closed || moveS !== s || m.who === s.who) return;
  if (s.side === 'O') {
    if (m.t === 'hi') {
      if (s.sent || s.asking) return;
      s.asking = true;
      const who = cleanName(m.name) || '';
      const dev = String(m.dev || 'phone').slice(0, 40);
      moveStatusSet('A new phone is here' + (who ? ': ' + who : '') + ' (' + dev + ')', 'ok');
      const yes = await askCard('\u{1F4E4} Send to the new phone?', 'Your friends, groups, settings, songs and sounds go to the ' + dev + '. Only send to your own phone.', 'Send', 'Cancel');
      s.asking = false;
      if (!yes || s.closed || moveS !== s) { if (moveS === s) { moveSay(s, { t: 'no' }); moveStatusSet('Not sent.'); } return; }
      await moveSendAll(s);
    } else if (m.t === 'again' && s.sent) {
      await moveSendAll(s);
    } else if (m.t === 'done') {
      s.done = true;
      moveStatusSet('✓ Moved to the new phone', 'ok');
      glog('move', 'moved to the new phone');
      buzz(20);
      const rm = await askCard('✅ Moved', 'Your friends and groups now work on the new phone. Remove them from this phone, so the two phones don’t get mixed up?', 'Remove here', 'Keep both');
      if (rm) { moveForget(); pop('Removed from this phone', 'Use GirGir on the new phone from now on.', 'ok'); }
      else toast('Kept. Use one phone at a time for each group', 4000);
      moveClose();
    } else if (m.t === 'no') {
      moveStatusSet('The new phone said no.');
    }
    return;
  }
  /* side A: the new phone */
  if (m.t === 'part') {
    const n = m.n | 0, of = m.of | 0;
    if (of < 1 || of > 2000 || n < 0 || n >= of || typeof m.s !== 'string') return;
    if (s.of !== of) { s.of = of; s.parts = new Array(of); }
    s.parts[n] = m.s;
    const got = s.parts.filter(x => typeof x === 'string').length;
    moveStatusSet('Bringing it over… ' + Math.round(got * 100 / of) + '%');
    clearTimeout(s.again);
    if (got < of) { s.again = setTimeout(() => { if (moveS === s && !s.done) moveSay(s, { t: 'again' }); }, 8000); return; }
    let b = null;
    try { b = JSON.parse(s.parts.join('')); } catch (e) { b = null; }
    if (!b || b.girgir !== 'move') { moveSay(s, { t: 'again' }); return; }
    s.done = true;
    await moveConfirmIn(b, () => moveSay(s, { t: 'done' }), () => moveSay(s, { t: 'no' }));
  } else if (m.t === 'no') {
    moveStatusSet('The old phone did not send it.');
  }
}
async function moveSendAll(s) {
  s.sent = true;
  moveStatusSet('Sending…');
  const text = JSON.stringify(await moveBundle());
  const of = Math.max(1, Math.ceil(text.length / MOVE_PART));
  for (let n = 0; n < of; n++) {
    if (s.closed || moveS !== s) return;
    await moveSay(s, { t: 'part', n, of, s: text.slice(n * MOVE_PART, (n + 1) * MOVE_PART) });
    if (of > 4) moveStatusSet('Sending… ' + Math.round((n + 1) * 100 / of) + '%');
    /* Keep the socket's queue small. */
    if (s.ws && s.ws.bufferedAmount > 256 * 1024) await new Promise(r => setTimeout(r, 120));
  }
  moveStatusSet('Sent. Say yes on the new phone…');
  glog('move', 'sent ' + of + ' parts');
}
/* What came in, shown before it is taken (both ways in). */
async function moveConfirmIn(b, ok, no) {
  const sum = moveSummary(b);
  moveScreen('\u{1F4E5} Bring these over?', body => {
    body.append(moveSummaryList(sum));
    const p = document.createElement('p');
    p.className = 'snd-hint';
    p.textContent = groupsLoad().length ? 'Friends and groups already here stay; these are added. Your settings are replaced.' : 'GirGir starts again with all of it.';
    body.append(p);
    const row = document.createElement('div');
    row.className = 'btn-row';
    row.append(moveBtn('Bring them over', 'primary', async () => {
      if (channelUp || pc || house) hangUp();
      if (await moveApply(b)) {
        if (ok) await ok();
        moveStop();
        setTimeout(() => location.reload(), 400);
      } else pop('Could not bring it over', 'Try again from the old phone.', 'err');
    }));
    row.append(moveBtn('Not now', '', () => { if (no) no(); moveClose(); }));
    body.append(row);
  });
}

/* The backup file. */
async function passKey(pass, salt, it) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function movePass(title, text, twice) {
  return new Promise(resolve => {
    moveScreen(title, body => {
      const p = document.createElement('p');
      p.className = 'snd-hint';
      p.textContent = text;
      const mk = ph => { const i = document.createElement('input'); i.type = 'password'; i.className = 'ask-in move-pass'; i.placeholder = ph; i.autocomplete = 'off'; i.maxLength = 64; return i; };
      const a = mk('Passcode'), b2 = twice ? mk('Same passcode again') : null;
      const err = document.createElement('p');
      err.className = 'move-status';
      err.dataset.kind = 'err';
      body.append(p, a);
      if (b2) body.append(b2);
      body.append(err);
      const row = document.createElement('div');
      row.className = 'btn-row';
      const go = () => {
        const v = a.value;
        if (v.length < 6) { err.textContent = 'At least 6 letters or numbers'; return; }
        if (b2 && b2.value !== v) { err.textContent = 'The two are not the same'; return; }
        resolve(v);
      };
      row.append(moveBtn('OK', 'primary', go), moveBtn('Cancel', '', () => { resolve(null); moveClose(); }));
      body.append(row);
      a.addEventListener('keydown', e => { if (e.key === 'Enter') (b2 ? b2.focus() : go()); });
      if (b2) b2.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      setTimeout(() => a.focus(), 60);
    });
  });
}
async function backupSave() {
  moveStop();
  const pass = await movePass('\u{1F4BE} Lock the backup', 'Pick a passcode. You need it to open the backup on a new phone; nobody can open it without.', true);
  if (!pass) return;
  moveScreen('\u{1F4BE} Saving…', body => { const st = document.createElement('p'); st.id = 'moveStatus'; st.className = 'move-status'; st.textContent = 'Locking it…'; body.append(st); });
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await passKey(pass, salt, BACKUP_IT);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(await moveBundle()))));
    const file = JSON.stringify({ girgir: 'backup', v: 1, at: Date.now(), it: BACKUP_IT, salt: b64u(salt), iv: b64u(iv), data: b64of(ct.buffer) });
    const name = 'GirGir backup ' + new Date().toISOString().slice(0, 10) + '.girgir';
    const where = await backupWrite(new Blob([file], { type: 'application/x-girgir-backup' }), name);
    if (where === false) { moveClose(); return; }
    glog('move', 'backup saved');
    try { localStorage.setItem(BACKUP_AT_KEY, String(Date.now())); } catch (e) {}
    moveScreen('✅ Backup saved', body => {
      body.append(moveSteps([
        ['\u{1F4C1}', where || 'Saved', name],
        ['\u{1F511}', 'Keep your passcode', 'Without it the backup cannot be opened.'],
        ['☁️', 'Keep a copy off this phone', 'Drive, email to yourself, a computer.']
      ]));
      const row = document.createElement('div');
      row.className = 'btn-row';
      row.append(moveBtn('OK', 'primary', moveClose));
      body.append(row);
    });
  } catch (e) {
    pop('Could not save the backup', 'There may be no room on this phone.', 'err');
    moveClose();
  }
}
/* Where the file goes: the app saves to Downloads › GirGir; a browser
   shares it (iPhone) or downloads it. Returns where, or false. */
async function backupWrite(blob, name, mime) {
  const S = saverPlugin();
  if (S) {
    try {
      const { id } = await S.start({ name, mime: mime || 'application/x-girgir-backup' });
      for (let off = 0; off < blob.size; off += FT_CHUNK) await S.append({ id, b64: b64of(await blob.slice(off, off + FT_CHUNK).arrayBuffer()) });
      const r = await S.finish({ id });
      return 'In ' + (r.where || 'Downloads') + ' › GirGir';
    } catch (e) { /* an older app: share it instead */ }
  }
  try {
    const f = new File([blob], name, { type: 'application/octet-stream' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: name });
      return 'Shared';
    }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  return 'In Downloads';
}
function backupOpen() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.girgir,application/x-girgir-backup,application/octet-stream,application/json,text/plain';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    if (f.size > 64 * 1048576) { pop('Not a GirGir backup', 'That file is too big.', 'err'); return; }
    let wrap = null;
    try { wrap = JSON.parse(await f.text()); } catch (e) { wrap = null; }
    if (!wrap || wrap.girgir !== 'backup' || typeof wrap.data !== 'string') { pop('Not a GirGir backup', 'Pick the file named “GirGir backup …”.', 'err'); return; }
    await backupUnlock(wrap);
  };
  inp.click();
}
async function backupUnlock(wrap, again) {
  const pass = await movePass('\u{1F511} Open the backup', again ? 'That passcode did not open it. Try again.' : 'Type the passcode you picked when you saved it.', false);
  if (!pass) return;
  moveScreen('\u{1F4C2} Opening…', body => { const st = document.createElement('p'); st.id = 'moveStatus'; st.className = 'move-status'; st.textContent = 'Unlocking…'; body.append(st); });
  let b = null;
  try {
    const key = await passKey(pass, unb64u(wrap.salt), Math.min(2000000, Math.max(100000, wrap.it | 0)));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(wrap.iv) }, key, Uint8Array.from(atob(wrap.data), c => c.charCodeAt(0)));
    b = JSON.parse(new TextDecoder().decode(plain));
  } catch (e) { b = null; }
  if (!b) { backupUnlock(wrap, true); return; }
  glog('move', 'backup opened');
  await moveConfirmIn(b, null, null);
}
/* A monthly nudge to save a backup file (owner): a slim card, Later = a
   month on; only for people who have friends or groups. */
var BACKUP_AT_KEY = OWN_PREFIX + 'backupat';
function backupRemind() {
  if (!groupsLoad().length) return;
  const at = Number(localStorage.getItem(BACKUP_AT_KEY)) || 0;
  if (!at) { try { localStorage.setItem(BACKUP_AT_KEY, String(Date.now())); } catch (e) {} return; }
  if (Date.now() - at < 30 * 86400000) return;
  if (timedNow || ringIn || ringOut || house || channelUp) { setTimeout(backupRemind, 60000); return; }
  try { localStorage.setItem(BACKUP_AT_KEY, String(Date.now())); } catch (e) {}
  timedCard('\u{1F4BE} Save a backup?', 'A file with your friends and groups, in case this phone is lost.', [{ label: 'Save', value: 'yes', primary: true }, { label: 'Later', value: 'no' }], 12000, 'no', true)
    .then(v => { if (v === 'yes') backupSave(); });
}
setTimeout(backupRemind, 12000);
/* Settings → New phone, and a welcome after moving in. */
function moveInit() {
  const card = document.querySelector('#sheet .sheet-card');
  if (card && !$('btnMove')) {
    const h = document.createElement('h3');
    h.className = 'sub';
    h.textContent = 'New phone';
    const b = document.createElement('button');
    b.className = 'btn your-circle';
    b.id = 'btnMove';
    b.textContent = '\u{1F4F2} Move to a new phone · Backup';
    b.onclick = () => moveOpen();
    card.append(h, b);
  }
  let w = null;
  try { w = JSON.parse(sessionStorage.getItem('girgir-moved') || 'null'); sessionStorage.removeItem('girgir-moved'); } catch (e) {}
  if (w) setTimeout(() => pop('✅ Welcome' + (w.name ? ' back, ' + w.name : ''), w.friends + ' friend' + (w.friends === 1 ? '' : 's') + ' and ' + w.groups + ' group' + (w.groups === 1 ? '' : 's') + ' are here. They see your new phone the next time you link.', 'ok', 7000), 600);
}
moveInit();

function houseLink(key) { return APP_URL + '#' + HOUSE_TAG + key + (myName ? '~' + encodeURIComponent(myName) : ''); }

/* A new group: the card sends the invite itself (it used to point at Share in
   the bar it was covering) and goes as soon as someone links. */
function groupReadyAsk() {
  const h = houseLoad();
  if (!h || !house) return;
  timedCard((h.name || 'Group') + ' is ready', 'Send the invite to your people. They open it and link up.',
    [{ label: 'Later', value: '' }, { label: 'Send invite', value: 'go', primary: true }], 30000, '')
    .then(v => { document.removeEventListener('girgir:linked', gone); if (v === 'go') shareHouseInvite(); });
  const mine = timedNow;
  const gone = ev => { if (ev.detail && ev.detail.on && mine) mine.done(''); };
  document.addEventListener('girgir:linked', gone);
}

async function shareHouseInvite() {
  const h = houseLoad();
  if (!h) return;
  const url = houseLink(h.key);
  const name = h.name || 'our group';
  const text = 'Girgir: join ' + name + '. Tap to link up; you stay linked after that.';
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Girgir: ' + name, text, url });
      pop('Invite sent', 'They link up as soon as they open it, and stay in ' + name + '.', 'ok');
      return;
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text + '\n' + url);
    pop('Link copied', 'Paste it into WhatsApp or any chat and send it.', 'ok');
  } catch (e) { window.prompt('Copy this invite', url); }
}

/* Anyone in the household can take someone out of it. */
function houseRemoveAsk(id, label) {
  const h = houseLoad();
  if (!h) return;
  if (!window.confirm('Remove ' + (label || 'this phone') + ' from ' + (h.name || 'the group') +
      '? They will need a new invite to come back.')) return;
  if (!h.removed.includes(id)) h.removed.push(id);
  delete h.members[id];
  houseSave(h);
  houseSend('*', { t: 'remove', id });
  const x = houseExtra(id);
  if (x) { sendTo(x, { t: 'removed' }); setTimeout(() => dropExtra(x, 'was removed'), 200); }
  renderGroup();
  updateHouseUi();
}

function houseTakeRemove(h, id, by) {
  if (!id) return;
  if (id === h.me) {
    const name = h.name || 'the group';
    houseSave(null);
    if (house) hangUp(true);
    pop('Removed from ' + name, 'Someone in it took this phone out. A new invite brings you back.', 'err');
    updateHouseUi();
    return;
  }
  if (!h.removed.includes(id)) h.removed.push(id);
  delete h.members[id];
  houseSave(h);
  const x = houseExtra(id);
  if (x) dropExtra(x, 'was removed');
  renderGroup();
  updateHouseUi();
}

/* People in the call screen: everyone in the household, lit when linked. */
function houseCircles() {
  const h = houseLoad();
  const list = [{ id: 'h', name: myName, me: true }];
  if (!h) return list;
  houseOthers(h).forEach(id => {
    const x = houseExtra(id);
    const name = (x && x.name) || (h.members[id] && h.members[id].name) || '';
    if (x && x.joined) list.push({ id: 'x' + x.id, name, x, member: id, away: !!x.away });
    else list.push({ id: 'm' + id, name, away: true, member: id });
  });
  return list;
}

/* The start screen's household card, and the pill in a household call. */
/* The last 1-on-1 call (owner, 2 December): its invite link stays good, so
   the start screen offers it again for a day ("Rejoin Bob"). The phone that
   invited waits on the same link again; the other joins it, or simply opens
   the old link once more. Kept on this phone only; x forgets it. Groups and
   friends are saved anyway, so this is only for one-off invites. */
const LASTCALL_KEY = OWN_PREFIX + 'lastcall';
const LASTCALL_MS = 24 * 3600 * 1000;
function lastCallLoad() {
  try {
    const c = JSON.parse(localStorage.getItem(LASTCALL_KEY) || 'null');
    if (c && c.fk && friendByKey(c.fk) && Date.now() - c.at < LASTCALL_MS) return c;
    if (c && typeof c.code === 'string' && PAIR_RE.test(c.code) && (c.side === 'O' || c.side === 'A') && Date.now() - c.at < LASTCALL_MS) return c;
  } catch (e) {}
  return null;
}
function lastCallKeep() {
  /* A friend's call: the row offers Call (owner). */
  const hh = house && houseLoad();
  if (hh && hh.kind === 'friend') {
    if (joinedExtras().length) try { localStorage.setItem(LASTCALL_KEY, JSON.stringify({ fk: hh.key, name: friendName(hh), at: Date.now() })); } catch (e) {}
    return;
  }
  if (house || !pair || !pair.secret || pair.closed) return;
  const old = lastCallLoad();
  const code = PAIR_TAG + pair.secret;
  const name = peerName || (old && old.code === code ? old.name : '') || '';
  try { localStorage.setItem(LASTCALL_KEY, JSON.stringify({ code, side: pair.side, name, at: Date.now() })); } catch (e) {}
}
function lastCallForget() {
  try { localStorage.removeItem(LASTCALL_KEY); } catch (e) {}
  renderLastCall();
}
function lastCallAgo(at) {
  const m = Math.round((Date.now() - at) / 60000);
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago';
}
function lastCallRejoin() {
  const c = lastCallLoad();
  if (!c) { renderLastCall(); return; }
  glog('call', 'rejoin last (' + c.side + ')');
  if (c.side === 'A') consume(c.code, joinWith);
  else host('INVITE',
    'Send this to them by WhatsApp, AirDrop, Bluetooth or anything else. When their reply comes back, open it.',
    'Same link as before: they can open it again, or tap Rejoin on their phone. You link up as soon as they do.',
    c.code.slice(PAIR_TAG.length)).catch(oops('Could not rejoin'));
}
function renderLastCall() {
  const box = $('lastCallBox');
  if (!box) return;
  /* A friend's last call is on their contact; only an invite needs the row. */
  const l = channelUp || house ? null : lastCallLoad(), c = l && !l.fk ? l : null;
  box.hidden = !c;
  box.innerHTML = '';
  if (!c) return;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const row = mk('div', 'grp lastcall');
  const ic = mk('span', 'grp-ic lc-ic', (c.name || '?').slice(0, 1).toUpperCase());
  const txt = mk('span', 'grp-txt');
  txt.append(mk('b', null, c.name ? 'Last call: ' + c.name : 'Your last call'), mk('small', null, lastCallAgo(c.at)));
  const go = mk('button', 'btn small primary', c.fk ? '\u{1F4DE} Call' : 'Rejoin');
  go.onclick = c.fk ? () => callFriend(c.fk) : lastCallRejoin;
  const x = mk('button', 'grp-more', '\u00d7');
  x.setAttribute('aria-label', 'Forget the last call');
  x.onclick = lastCallForget;
  row.append(ic, txt, go, x);
  box.append(row);
}
function renderGroups() {
  renderLastCall();
  peopleRender();
}
