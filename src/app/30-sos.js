/* ---- SOS details (owner, 28 December: "add in setting to add more details with
   sos, (location, blood type, age..) then prompt the emergency cause or suspected
   cause / add pictures / last meals"). The SOS itself goes first, always; this only
   adds to it. What is filled in stays on this phone and goes out with an SOS only,
   to the people in that call; other phones show it and never store it. Health
   details are never written to the log. ---- */
var SOS_KEY = 'girgir-sos';
const SOS_BLOOD = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const SOS_CAUSES = [['fall', '\u{1F915}', 'Fall, injury'], ['bleed', '\u{1FA78}', 'Bleeding'], ['chest', '\u{1F494}', 'Chest pain'], ['breath', '\u{1FAC1}', 'Can\u2019t breathe'],
  ['allergy', '\u{1F927}', 'Allergy'], ['faint', '\u{1F635}', 'Fainted'], ['crash', '\u{1F697}', 'Car accident'], ['burn', '\u{1F525}', 'Fire, burn'],
  ['sick', '\u{1F922}', 'Sick, poison'], ['lost', '\u{1F9ED}', 'Lost'], ['danger', '\u26A0\uFE0F', 'In danger'], ['other', '\u2753', 'Something else']];
const SOS_ATE = ['Under 1 h', '1 to 4 h', '4 to 8 h', 'Over 8 h'];
/* [key, title, hint, most letters]: text the owner of the phone fills in. */
const SOS_FIELDS = [['al', 'Allergies', 'Penicillin, nuts\u2026', 120], ['co', 'Conditions', 'Diabetes, asthma, pregnant\u2026', 120], ['me', 'Medicines', 'What you take, and how much', 120], ['nt', 'Anything else', 'Doctor, hospital, language\u2026', 160]];
var sosMine = null, sosOthers = new Map(), sosShown = '', sosSend = '', sosNoteT = 0;
const sosMk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const sosBlood = b => b.replace('-', '\u2212');
const sosTel = v => cleanText(v).replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660).replace(/[^\d+*#]/g, '').slice(0, 20);
function sosSaved() { try { const o = JSON.parse(prefGet(SOS_KEY, '{}')); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function sosKeep(k, v) { const o = sosSaved(); if (v) o[k] = v; else delete o[k]; prefSet(SOS_KEY, JSON.stringify(o)); }
/* What others get about this phone's owner. */
function sosDetails() {
  const o = sosSaved(), d = {}, age = new Date().getFullYear() - Number(o.born);
  if (o.blood) d.blood = o.blood;
  if (o.born && age >= 0 && age < 121) d.age = age;
  SOS_FIELDS.forEach(([k]) => { if (o[k]) d[k] = o[k]; });
  if (o.cp) { d.cp = o.cp; d.cn = o.cn || ''; }
  return Object.keys(d).length ? d : null;
}
/* A sheet of our own making, closed by its x, a tap outside or Back. */
function sosSheet(id, label, cls, close) {
  let sh = $(id);
  if (sh) return sh;
  sh = sosMk('div', 'sheet sos-sheet ' + cls);
  sh.id = id; sh.hidden = true;
  const card = sosMk('div', 'sheet-card'), head = sosMk('div', 'sheet-head'), x = sosMk('button', 'icon-btn', '\u00d7');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', label);
  x.setAttribute('aria-label', 'Close'); x.onclick = close;
  head.append(sosMk('h2', '', label), x);
  card.append(head, sosMk('div', 'sos-body'));
  sh.append(card);
  sh.addEventListener('click', e => { if (e.target === sh && Date.now() - (sh.at || 0) > 700) close(); });
  document.body.append(sh);
  return sh;
}
function sosHide(id) { const s = $(id); if (!s || s.hidden) return false; s.hidden = true; sosBar(); return true; }
function sosBack() { return sosHide('sosAsk') || sosHide('sosCard') || sosHide('sosSet'); }

/* ---- Settings: filled in once ---- */
function sosSetOpen() {
  const sh = sosSheet('sosSet', 'SOS details', 'sos-set', () => sosHide('sosSet')), body = sh.querySelector('.sos-body'), o = sosSaved();
  body.innerHTML = '';
  body.append(sosMk('p', 'snd-hint', 'Sent only when you send an SOS, to the people in that call. Kept on this phone. Fill in what you like.'));
  const loc = sosMk('button', 'sw');
  loc.id = 'togSosLoc';
  loc.innerHTML = '<span class="sw-text"><b>\u{1F4CD} Send my location</b><span>Goes with every SOS, by itself.</span></span><span class="sw-knob" aria-hidden="true"></span>';
  const say = loc.querySelector('.sw-text span'), paint = () => loc.setAttribute('aria-pressed', String(!!sosSaved().loc));
  loc.onclick = () => {
    if (sosSaved().loc) { sosKeep('loc', 0); paint(); return; }
    if (!navigator.geolocation) { say.textContent = 'This phone cannot tell where it is.'; return; }
    /* The phone's own question comes now, not in the middle of an emergency. */
    sosKeep('loc', 1); paint();
    navigator.geolocation.getCurrentPosition(() => {}, e => { if (e && e.code === 1) { sosKeep('loc', 0); paint(); say.textContent = 'Not allowed. Turn on location for GirGir in the phone\u2019s settings, then try again.'; } }, { timeout: 15000, maximumAge: 600000 });
  };
  paint();
  body.append(loc, sosMk('span', 'snd-label', 'Blood type'));
  const bl = sosMk('div', 'sos-blood');
  SOS_BLOOD.forEach(b => {
    const c = sosMk('button', 'sos-pick', sosBlood(b));
    c.setAttribute('aria-pressed', String(o.blood === b));
    c.onclick = () => { const on = sosSaved().blood === b; sosKeep('blood', on ? '' : b); bl.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === c && !on))); };
    bl.append(c);
  });
  body.append(bl);
  const field = (k, title, hint, max, take, mode) => {
    const l = sosMk('label', 'sos-field'), i = sosMk('input', 'status-in');
    i.maxLength = max; i.placeholder = hint; i.dir = 'auto'; i.autocomplete = 'off'; i.value = o[k] || ''; i.dataset.k = k;
    if (mode) i.inputMode = mode;
    i.oninput = () => sosKeep(k, take ? take(i.value) : cleanText(i.value).slice(0, max));
    l.append(sosMk('span', 'snd-label', title), i);
    return l;
  };
  body.append(field('born', 'Born in (year)', '1990', 4, v => { const y = Number(sosTel(v)); return y > 1900 && y <= new Date().getFullYear() ? y : ''; }, 'numeric'));
  SOS_FIELDS.forEach(f => body.append(field(...f)));
  const two = sosMk('div', 'sos-two');
  two.append(field('cn', 'Who to call', 'Mum', 40), field('cp', 'Their number', '+966\u2026', 24, sosTel, 'tel'));
  const del = sosMk('button', 'btn', '\u{1F5D1}\uFE0F Clear all of it');
  del.onclick = () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Tap again to clear it'; return; } prefSet(SOS_KEY, '{}'); sosSetOpen(); };
  body.append(two, del);
  sh.at = Date.now();
  sh.hidden = false;
}
if ($('btnSosSet')) $('btnSosSet').onclick = () => { openSheet(false); sosSetOpen(); };

/* ---- The sender: what happened? ---- */
function sosMsg() {
  const s = sosMine, m = { t: 'sos', id: s.id, v: s.v, c: s.c, sus: s.sus ? 1 : 0, o: s.o ? 1 : 0 };
  if (s.loc) m.loc = s.loc;
  if (s.ate) m.ate = s.ate;
  if (s.food) m.food = s.food;
  if (s.note) m.note = s.note;
  const d = s.o ? null : sosDetails();   // someone else is hurt: my blood type would mislead
  if (d) m.d = d;
  return m;
}
function sosTell() { if (!sosMine) return; sosMine.v++; sendAll(sosMsg()); sosAskPaint(); }
function sosStart() {
  if (!sosMine) sosMine = { id: Math.random().toString(36).slice(2, 12), v: 0, c: [], at: Date.now(), re: new Map(), pics: 0 };
  sosTell();
  if (sosSaved().loc) sosLocate();
  /* After the "SOS sent" word, and once the finger is off the key. */
  setTimeout(() => { if (sosMine) sosAskOpen(); }, 1300);
}
function sosLocate() {
  const s = sosMine;
  if (!s || s.finding) return;
  if (!navigator.geolocation) { s.locErr = 'Not here'; sosAskPaint(); return; }
  s.finding = true; s.locErr = '';
  sosAskPaint();
  const got = p => {
    s.finding = false;
    if (sosMine !== s) return;
    s.loc = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) };
    sosTell();
  };
  const bad = e => { s.finding = false; s.locErr = e && e.code === 1 ? 'Not allowed' : 'Try again'; sosAskPaint(); };
  navigator.geolocation.getCurrentPosition(got, e => {
    if (e && e.code === 1) { bad(e); return; }
    /* No satellite fix (indoors): roughly is better than nothing. */
    navigator.geolocation.getCurrentPosition(got, bad, { timeout: 10000, maximumAge: 300000 });
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 });
}
/* Small enough to get through on a weak link, big enough to see. */
async function sosShrink(f) {
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
    return out || f;
  } catch (e) { return f; }
}
async function sosPhotos(files) {
  const s = sosMine;
  for (const f of files.slice(0, 6)) {
    const b = await sosShrink(f);
    if (sosMine !== s) return;
    sosSend = s.id;
    const p = sendMedia(b, 'SOS photo ' + (s.pics + 1) + '.jpg');
    sosSend = '';
    await p;
    s.pics++;
    sosAskPaint();
  }
}
function sosAskOpen() {
  const sh = sosSheet('sosAsk', 'SOS sent', 'sos-ask', () => sosHide('sosAsk')), body = sh.querySelector('.sos-body');
  if (sh.dataset.id !== sosMine.id) {
    sh.dataset.id = sosMine.id;
    body.innerHTML = '';
    const seen = sosMk('p', 'sos-seen');
    seen.setAttribute('role', 'status');
    const who = sosMk('div', 'sos-who');
    [['Me', false], ['Someone else', true]].forEach(([t, o]) => { const b = sosMk('button', 'sos-pick', t); b.dataset.o = o ? 1 : 0; b.onclick = () => { sosMine.o = o; buzz(8); sosTell(); }; who.append(b); });
    const grid = sosMk('div', 'sos-grid');
    SOS_CAUSES.forEach(([id, ic, t]) => {
      const b = sosMk('button', 'sos-pick sos-cause');
      b.dataset.c = id;
      b.append(sosMk('i', '', ic), sosMk('span', '', t));
      b.onclick = () => { const c = sosMine.c; sosMine.c = c.includes(id) ? c.filter(x => x !== id) : c.concat(id).slice(-4); buzz(8); sosTell(); };
      grid.append(b);
    });
    const sus = sosMk('button', 'sos-pick sos-sus', 'I\u2019m only guessing');
    sus.onclick = () => { sosMine.sus = !sosMine.sus; buzz(8); sosTell(); };
    const add = sosMk('div', 'sos-add'), pick = sosMk('input'), meal = sosMk('div', 'sos-meal');
    pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true; pick.hidden = true; pick.id = 'sosPick';
    pick.onchange = () => { const l = [...pick.files]; pick.value = ''; sosPhotos(l); };
    const tile = (k, ic, t, go) => { const b = sosMk('button', 'sos-pick sos-cause'); b.dataset.a = k; b.append(sosMk('i', '', ic), sosMk('span', '', t)); b.onclick = go; add.append(b); };
    tile('loc', '\u{1F4CD}', 'Location', sosLocate);
    tile('cam', '\u{1F4F7}', 'Take photo', () => camOpen('photo', f => sosPhotos([f]), true, () => { pick.setAttribute('capture', 'environment'); pick.click(); }));
    tile('pic', '\u{1F5BC}\uFE0F', 'Add photos', () => { pick.removeAttribute('capture'); pick.click(); });
    tile('ate', '\u{1F37D}\uFE0F', 'Last meal', () => { meal.hidden = !meal.hidden; if (!meal.hidden) meal.scrollIntoView({ block: 'nearest' }); });
    meal.hidden = true;
    SOS_ATE.forEach((t, i) => { const b = sosMk('button', 'sos-pick', t); b.dataset.ate = i + 1; b.onclick = () => { sosMine.ate = sosMine.ate === i + 1 ? 0 : i + 1; buzz(8); sosTell(); }; meal.append(b); });
    const typed = (k, hint) => {
      const i = sosMk('input', 'status-in');
      i.placeholder = hint; i.setAttribute('aria-label', hint); i.maxLength = 160; i.dir = 'auto'; i.autocomplete = 'off'; i.enterKeyHint = 'done'; i.dataset.t = k;
      const take = () => { clearTimeout(sosNoteT); const v = cleanText(i.value).slice(0, 160); if (sosMine && (sosMine[k] || '') !== v) { sosMine[k] = v; sosTell(); } };
      i.oninput = () => { clearTimeout(sosNoteT); sosNoteT = setTimeout(take, 900); };
      i.onchange = take;
      i.onkeydown = e => { if (e.key === 'Enter') i.blur(); };
      return i;
    };
    meal.append(typed('food', 'What did you eat or drink?'));
    const foot = sosMk('div', 'sos-foot'), ok = sosMk('button', 'btn', '\u{1F44D} I\u2019m OK now'), done = sosMk('button', 'btn primary', 'Done');
    ok.onclick = () => {
      if (!ok.dataset.sure) { ok.dataset.sure = 1; ok.textContent = 'Tap again: I\u2019m OK'; setTimeout(() => { delete ok.dataset.sure; ok.textContent = '\u{1F44D} I\u2019m OK now'; }, 3000); return; }
      sendAll({ t: 'sos', id: sosMine.id, v: sosMine.v + 1, ok: 1 });
      sosEnd();
    };
    done.onclick = () => sosHide('sosAsk');
    foot.append(ok, done);
    body.append(seen, sosMk('span', 'snd-label', 'Who needs help?'), who, sosMk('span', 'snd-label', 'What happened?'), grid, sus, sosMk('span', 'snd-label', 'Add'), add, pick, meal, typed('note', 'Anything else they should know?'), foot);
  }
  sh.at = Date.now();
  sh.hidden = false;
  sosAskPaint();
}
function sosAskPaint() {
  sosBar();
  const sh = $('sosAsk'), s = sosMine;
  if (!sh || !s || sh.hidden) return;
  const on = (b, v) => b.setAttribute('aria-pressed', String(!!v));
  const re = [...s.re], coming = re.filter(r => r[1] === 'coming').map(r => r[0]), saw = re.filter(r => r[1] !== 'coming').map(r => r[0]);
  sh.querySelector('.sos-seen').textContent = re.length ? [coming.length && '\u{1F3C3} ' + coming.join(', ') + (coming.length > 1 ? ' are coming' : ' is coming'), saw.length && '\u{1F441}\uFE0F Seen by ' + saw.join(', ')].filter(Boolean).join(' \u00b7 ') : 'Everyone in the call was alerted. Each tap here goes to them at once.';
  sh.querySelectorAll('[data-o]').forEach(b => on(b, !!Number(b.dataset.o) === !!s.o));
  sh.querySelectorAll('[data-c]').forEach(b => on(b, s.c.includes(b.dataset.c)));
  sh.querySelectorAll('[data-ate]').forEach(b => on(b, s.ate === Number(b.dataset.ate)));
  on(sh.querySelector('.sos-sus'), s.sus);
  const a = (k, v, t) => { const b = sh.querySelector('[data-a="' + k + '"]'); on(b, v); b.querySelector('span').textContent = t; };
  a('loc', s.loc, s.finding ? 'Finding\u2026' : s.locErr || (s.loc ? '\u2713 Sent' : 'Location'));
  a('pic', s.pics, s.pics ? '\u2713 ' + s.pics + ' sent' : 'Add photos');
  a('ate', s.ate || s.food, 'Last meal');
}
function sosEnd() { sosMine = null; clearTimeout(sosNoteT); sosHide('sosAsk'); sosBar(); }

/* ---- Everyone else: who, what, where ---- */
function sosIn(m, who, cid) {
  const id = String(m.id || '').slice(0, 16);
  if (!id) return;
  who = who || 'Someone';
  if (m.t === 'sosre') {
    if (!sosMine || sosMine.id !== id) return;
    const was = sosMine.re.get(who), k = m.k === 'coming' ? 'coming' : 'seen';
    if (was === k || was === 'coming' || (!was && sosMine.re.size > 30)) return;
    sosMine.re.set(who, k);
    if (k === 'coming') { buzz([0, 40, 60, 40]); if (!$('sosAsk') || $('sosAsk').hidden) hapTell(who, 'is coming', { em: '\u{1F3C3}', c: '#ff6b62', must: 1 }); }
    sosAskPaint();
    return;
  }
  /* One a person: a new one takes the place of theirs before. */
  const key = cid + '|' + who, old = sosOthers.get(key), v = Number(m.v) || 0;
  if (old && old.id === id && v <= old.v) return;
  if (m.ok) {
    if (!old || old.id !== id) return;
    sosOthers.delete(key);
    if (sosShown === key) sosHide('sosCard');
    hapTell(who, 'is OK now', { em: '\u{1F44D}', c: '#4fd6c0', must: 1 });
    sosBar();
    return;
  }
  const txt = (x, n) => cleanText(x).slice(0, n || 160), d = m.d && typeof m.d === 'object' ? m.d : {}, lat = Number(m.loc && m.loc.lat), lng = Number(m.loc && m.loc.lng);
  const s = {
    id, v, who, cid, raw: m, at: old && old.id === id ? old.at : Date.now(), pics: old && old.id === id ? old.pics : [], going: !!(old && old.id === id && old.going),
    c: (Array.isArray(m.c) ? m.c : []).slice(0, 4).map(c => SOS_CAUSES.find(x => x[0] === c)).filter(Boolean), sus: !!m.sus, o: !!m.o,
    loc: m.loc && isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng, acc: Math.min(99999, Math.max(0, Math.round(Number(m.loc.acc)) || 0)) } : null,
    ate: SOS_ATE[Number(m.ate) - 1] || '', food: txt(m.food), note: txt(m.note), blood: SOS_BLOOD.includes(d.blood) ? d.blood : '', age: d.age >= 0 && d.age < 121 ? Math.round(d.age) : null,
    f: SOS_FIELDS.map(([k, t]) => [t, txt(d[k])]).filter(x => x[1]), cn: txt(d.cn, 40), cp: sosTel(d.cp)
  };
  sosOthers.delete(key);
  sosOthers.set(key, s);
  if (sosOthers.size > 8) sosOthers.delete(sosOthers.keys().next().value);
  if (!old || (old.id !== id && Date.now() - old.at > 10000)) {
    sosTo(s, { t: 'sosre', id, k: 'seen' });
    if (!sosMine) sosCardOpen(key);
  } else if (sosShown === key && $('sosCard') && !$('sosCard').hidden) sosCardOpen(key);
  else buzz(30);
  sosBar();
}
function sosTo(s, m) { reactTo(s.cid, m) || sendAll(m); }
function sosPhotoIn(item) {
  const s = [...sosOthers.values()].find(x => x.id === item.sos);
  if (!s || s.pics.length > 11) return;
  s.pics.push(item.url);
  const sh = $('sosCard');
  if (sh && !sh.hidden && sosOthers.get(sosShown) === s) sosCardOpen(sosShown);
}
function sosCardOpen(key) {
  const s = sosOthers.get(key);
  if (!s) return;
  const sh = sosSheet('sosCard', 'SOS', 'sos-card', () => sosHide('sosCard')), body = sh.querySelector('.sos-body');
  sosShown = key;
  sh.querySelector('h2').textContent = s.o ? s.who + ' found someone who needs help' : s.who + ' needs help';
  sh.querySelector('.sheet-card').setAttribute('aria-label', 'SOS from ' + s.who);
  body.innerHTML = '';
  const what = sosMk('div', 'sos-what');
  if (s.c.length && s.sus) what.append(sosMk('b', 'sos-maybe', 'Suspected'));
  s.c.forEach(c => { const p = sosMk('span'); p.append(sosMk('i', '', c[1]), sosMk('b', '', c[2])); what.append(p); });
  if (!s.c.length) what.append(sosMk('p', 'snd-hint', 'No cause given yet. Ask them.'));
  body.append(what);
  if (s.note) body.append(sosMk('p', 'sos-note', s.note));
  if (s.loc) {
    const a = sosMk('a', 'btn sos-map', '\u{1F4CD} Open where they are' + (s.loc.acc ? ' \u00b7 within ' + (s.loc.acc > 950 ? Math.round(s.loc.acc / 1000) + ' km' : s.loc.acc + ' m') : ''));
    a.href = 'https://maps.google.com/?q=' + s.loc.lat.toFixed(6) + ',' + s.loc.lng.toFixed(6);
    a.target = '_blank'; a.rel = 'noopener';
    body.append(a);
  }
  if (s.pics.length) { const g = sosMk('div', 'sos-pics'); s.pics.forEach((u, i) => { const a = sosMk('a'), im = sosMk('img'); im.src = u; im.alt = 'Photo ' + (i + 1) + ' from ' + s.who; a.href = u; a.onclick = e => { e.preventDefault(); mediaView({ kind: 'photo', url: u, who: s.who }); }; a.append(im); g.append(a); }); body.append(g); }
  const rows = [];
  if (s.blood) rows.push(['Blood type', sosBlood(s.blood)]);
  if (s.age != null) rows.push(['Age', String(s.age)]);
  if (s.ate || s.food) rows.push(['Last meal', [s.ate && s.ate + ' before the SOS', s.food].filter(Boolean).join(' \u00b7 ')]);
  s.f.forEach(f => rows.push(f));
  if (rows.length) { const dl = sosMk('dl', 'sos-rows'); rows.forEach(([t, v]) => { const dd = sosMk('dd', '', v); dd.dir = 'auto'; dl.append(sosMk('dt', '', t), dd); }); body.append(dl); }
  if (s.cp) { const a = sosMk('a', 'btn', '\u{1F4DE} Call ' + (s.cn || 'their contact') + ' \u00b7 '), n = sosMk('bdi', '', s.cp); a.append(n); a.href = 'tel:' + s.cp.replace(/#/g, '%23'); body.append(a); }
  const foot = sosMk('div', 'sos-foot'), go = sosMk('button', 'btn primary', s.going ? '\u2713 ' + s.who + ' knows you\u2019re coming' : '\u{1F3C3} I\u2019m coming');
  go.disabled = s.going;
  go.onclick = () => { s.going = true; sosTo(s, { t: 'sosre', id: s.id, k: 'coming' }); buzz(20); sosCardOpen(key); };
  foot.append(go);
  body.append(foot);
  if (sh.hidden) sh.at = Date.now();
  sh.hidden = false;
}
/* While an SOS is on, a red strip at the top brings its card back, in every mode. */
function sosBar() {
  let b = $('sosBar');
  const key = [...sosOthers.keys()].pop(), s = key && sosOthers.get(key);
  if (!s && !sosMine) { if (b) b.remove(); return; }
  if (!b) {
    b = sosMk('div'); b.id = 'sosBar';
    const go = sosMk('button', 'sos-go'), x = sosMk('button', 'sos-x', '\u00d7');
    x.setAttribute('aria-label', 'Close this SOS');
    b.append(go, x);
    document.body.append(b);
  }
  const go = b.querySelector('.sos-go'), x = b.querySelector('.sos-x');
  go.textContent = s ? 'SOS \u00b7 ' + s.who + (s.c.length ? ' \u00b7 ' + s.c[0][2] : '') : 'Your SOS is on \u00b7 add details';
  go.onclick = () => { if (s) sosCardOpen(key); else sosAskOpen(); };
  x.hidden = !s;
  x.onclick = () => { sosOthers.delete(key); sosBar(); };
}
/* Someone who links up later gets it too. A phone that passes messages on also hands over the others'. */
function sosShare(send) {
  if (sosMine) send(sosMsg());
//#cell
  if (house) return;
//#both
  sosOthers.forEach(s => send(Object.assign({}, s.raw, { from: s.who })));
}
/* The call over: this phone's SOS and its details are not carried into another one.
   Someone else's stays until it is closed: the call may be what broke. */
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up) && sosMine) sosEnd(); });
