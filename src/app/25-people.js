/* ----- circles: moods, talk mode, battery and network; a nudge on a ping ----- */
const MOODS = ['', '\u{1F600}', '\u{1F60E}', '\u{1F634}', '\u{1F914}', '\u{1F973}', '\u{1F637}', '\u{1F3C3}', '\u{1F37D}️', '\u{1F4BC}', '\u{1F697}', '\u{1F3AE}', '❤️', '\u{1F515}'];
const profiles = {};
function myNetText() {
  const b = document.querySelector('.brand .g5');
  if (b && !b.hidden && b.textContent) return b.textContent;
  return document.querySelector('.brand .g5') ? '' : 'Wi-Fi';
}
function myProfile() {
  return {
    mood: MOODS.includes(prefGet('girgir-mood', '')) ? prefGet('girgir-mood', '') : '',
    mode: mode === 'open' ? 'free' : 'ptt',
    batt: prefGet('girgir-show-batt', '0') === '1' && typeof myBattery !== 'undefined' && myBattery ? myBattery : null,
    net: prefGet('girgir-show-net', '0') === '1' ? myNetText() : '',
    voice: fxBlock ? 'off' : voice,
    inst: pingKind,
    mic: micOff ? 'off' : micProblem ? 'err' : 'on',
    spk: speakerOff ? 'off' : 'on',
    status: statusLive(),
    bio: bioClean(prefGet(BIO_KEY, '')),
    fr: prefGet(FRIENDABLE_KEY, '1') === '1' && typeof friendTag === 'function' ? 1 : 0,
    ft: typeof friendTag === 'function' ? friendTag() : '',
    ph: phoneBusy && prefGet('girgir-show-call', '0') === '1' ? 1 : 0,
    mu: mode === 'open' && openMuted ? 1 : 0,
    nf: nameFontOf({ me: true }),
    av: avMine(),
    it: thMine()
  };
}
/* ----- Names in their own font, always fitting (owner, 28 December) -----
   Everyone picks the font of their own name; it travels in their profile (nf), and each
   phone remembers it per member for when they are away. A name is measured: the biggest
   size that fits its place, down to one that still reads; only then is it cut with an
   ellipsis. cap / min: the height of a capital, in px, at its biggest and smallest. */
var NAME_SANS = "'Harmattan', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
var NAME_FONTS = [
  { id: 'clean', name: 'Clean', cap: 9.4, min: 7.9 },
  { id: 'slim', name: 'Slim', cap: 9.8, min: 8.2 },
  { id: 'round', name: 'Round', cap: 9.2, min: 7.6 },
  { id: 'hand', name: 'Hand', cap: 10.6, min: 9 },
  { id: 'comic', name: 'Comic', cap: 10, min: 8.2 },
  { id: 'tech', name: 'Tech', cap: 9.6, min: 8 },
  { id: 'pixel', name: 'Pixel', cap: 10, min: 8.6 },
  { id: 'book', name: 'Book', cap: 9.8, min: 8.4 }
];
var NAME_BOX = 66, nameCtx = null, nameFits = {}, nameLoads = {};
function nameFontInfo(id) { return NAME_FONTS.find(f => f.id === id) || NAME_FONTS[0]; }
function nameFace(f) { return f.id === 'clean' ? NAME_SANS : "'Name " + f.id + "', " + NAME_SANS; }
function nameFontsKept() { try { return JSON.parse(prefGet('girgir-name-fonts', '{}')) || {}; } catch (e) { return {}; } }
function nameFontOf(p) {
  if (p.me) return nameFontInfo(prefGet('girgir-name-font', 'clean')).id;
  const prof = profiles[p.id];
  return nameFontInfo(prof ? prof.nf : p.member ? nameFontsKept()[p.member] : '').id;
}
/* Sizes in px, for a place `box` wide: {text, size, cut, most}; most = about how many
   letters like these fit. */
function nameFit(text, id, box = NAME_BOX, squeeze = 1) {
  const f = nameFontInfo(id), key = id + '|' + box + '|' + squeeze + '|' + text;
  if (nameFits[key]) return nameFits[key];
  nameCtx = nameCtx || document.createElement('canvas').getContext('2d');
  /* Measured at a real size: system fonts space small letters wider. */
  const face = '600 12px ' + nameFace(f), g = graphemes(text);
  nameCtx.font = face;
  const m = s => nameCtx.measureText(s), wide = s => { const x = m(s); return Math.max(x.width, x.actualBoundingBoxRight + Math.max(0, x.actualBoundingBoxLeft)) / 12; };
  const up = Math.max(m(/[\u0600-\u08ff]/.test(text) ? '\u0644' : 'H').actualBoundingBoxAscent, m(text).actualBoundingBoxAscent) / 12 || 0.7;
  /* A deep tail makes a name smaller, but only its width can cut it short. */
  const low = Math.max(f.min / up, /[\u0600-\u08ff]/.test(text) ? 13 : 0) * squeeze, all = wide(text), deep = Math.max(low, 8.5 / (m(text).actualBoundingBoxDescent / 12 || 0.01)), size = Math.min(Math.max(f.cap / up, low), deep, box / (all || 1));
  const one = g.length > 2 ? all / g.length : wide('Mariana') / 7;
  const fit = { text, up, size: Math.max(low, size), cut: size < low - 0.05, most: Math.min(12, Math.floor(box / (one * low))) };
  if (fit.cut) {
    let n = g.length - 1;
    while (n > 1 && wide(g.slice(0, n).join('').trim() + '\u{2026}') * low > box) n--;
    fit.text = g.slice(0, n).join('').trim() + '\u{2026}';
  }
  /* A font's first reading can be of the font it replaces, even when the browser calls it
     ready: always measured again once it is loaded. */
  const ar = /[\u0600-\u08ff]/.test(text), k = id + ar;
  if ((id !== 'clean' || ar) && document.fonts && nameLoads[k] !== 2) {
    if (!nameLoads[k]) {
      nameLoads[k] = 1;
      document.fonts.load(face, text).then(() => { nameLoads[k] = 2; nameFits = {}; renderGroup(); namePaint(); }).catch(() => {});
    }
    return fit;
  }
  return nameFits[key] = fit;
}
/* Writes a name into its place, on the shared line. */
function nameInto(el, text, id, box, squeeze) {
  const fit = nameFit(text, id, box, squeeze), b = document.createElement('bdi');
  b.className = 'nt';
  b.textContent = fit.text;
  b.style.fontFamily = nameFace(nameFontInfo(id));
  b.style.fontSize = fit.size.toFixed(2) + 'px';
  /* Tall Arabic names sit lower, clear of the avatar. */
  const over = squeeze ? 0 : fit.up * fit.size - 10.8;
  if (over > 0) { b.style.position = 'relative'; b.style.top = over.toFixed(1) + 'px'; }
  el.textContent = '';
  el.append(b);
  return fit;
}
/* Your circle: the name as everyone sees it, how much fits, and the fonts. */
function namePaint() {
  const box = $('nameFonts');
  if (!box || $('profileSheet').hidden) return;
  const name = myName || 'You', id = nameFontOf({ me: true }), n = graphemes(name).length;
  avPicker();
  const fit = nameInto($('nameSee'), name, id), say = $('nameSay');
  say.classList.toggle('cut', fit.cut);
  say.textContent = fit.cut ? 'Cut short: about ' + fit.most + ' letters fit' : n > 1 && myName ? '\u2713 Fits' + (fit.most > n ? ', room for about ' + fit.most : '') : 'About ' + fit.most + ' letters fit';
  const better = fit.cut && NAME_FONTS.find(f => !nameFit(name, f.id).cut);
  if (better) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Use ' + better.name;
    b.onclick = () => nameFontSet(better.id);
    say.append(b);
  }
  box.innerHTML = '';
  NAME_FONTS.forEach(f => {
    const b = document.createElement('button'), s = document.createElement('span'), l = document.createElement('small');
    b.type = 'button';
    b.className = 'nf-pick';
    s.className = 'nf-name';
    const ft = nameInto(s, name, f.id);
    b.classList.toggle('cut', ft.cut);
    l.textContent = f.name;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(f.id === id));
    b.setAttribute('aria-label', f.name + (ft.cut ? ', your name is cut short' : ', your name fits'));
    b.onclick = () => nameFontSet(f.id);
    b.append(s, l);
    box.append(b);
  });
}
function nameFontSet(id) {
  prefSet('girgir-name-font', nameFontInfo(id).id);
  buzz(8);
  namePaint();
  renderGroup();
  sendProfile();
}
if ($('nameMine')) {
  $('nameMine').addEventListener('input', () => { setMyName($('nameMine').value, true); ui.nameIn.value = myName; namePaint(); });
  $('nameMine').addEventListener('blur', () => { $('nameMine').value = myName; });
}
/* Bio: a fixed line about you. Status: what you are up to now; it clears
   itself after three hours (owner, 0.99 / 0.46). */
var BIO_KEY = 'girgir-bio', STATUS_AT_KEY = 'girgir-status-at', FRIENDABLE_KEY = 'girgir-friendable';
var STATUS_MS = 3 * 3600 * 1000;
function bioClean(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 120); }
function statusLive() {
  const s = statusClean(prefGet(STATUS_KEY, ''));
  if (!s) return '';
  const at = Number(prefGet(STATUS_AT_KEY, '0')) || 0;
  if (Date.now() - at > STATUS_MS) { prefSet(STATUS_KEY, ''); return ''; }
  return s;
}
/* A line about yourself (0.99 / 0.46): "driving, back at 6". Shown on your
   card on everyone's phone (double-tap a circle). */
var STATUS_KEY = 'girgir-status';
function statusClean(s) { return String(s || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 80); }
let profTimer = 0;
function sendProfile() { if (anyLinkOpen()) sendAll(Object.assign({ t: 'prof' }, myProfile())); }
document.addEventListener('girgir:channel', ev => {
  clearInterval(profTimer);
  if (ev.detail && ev.detail.up) { profTimer = setInterval(sendProfile, 20000); setTimeout(sendProfile, 1500); }
});
function primaryCircleId(m) {
  if (m && m.from) {
    const name = cleanList(m.from);
    const d = [...document.querySelectorAll('#groupRow .pp')].find(e => e.dataset.name === name);
    if (d) return d.dataset.id;
  }
  if (joinedExtras().length) return 'p';
  if (roster) { const p = roster.people.find(p => p.name === peerName && p.id !== roster.you); return p ? p.id : 'them'; }
  return 'them';
}
function takeProfile(m, id) {
  if (!id) return;
  const lvl = m.batt && typeof m.batt === 'object' ? Number(m.batt.lvl) : NaN;
  profiles[id] = {
    mood: MOODS.includes(m.mood) ? m.mood : '',
    mode: m.mode === 'free' ? 'free' : m.mode === 'ptt' ? 'ptt' : '',
    batt: isFinite(lvl) && lvl >= 0 && lvl <= 100 ? { lvl: Math.round(lvl), chg: !!m.batt.chg } : null,
    net: /^[\w+. -]{1,8}$/.test(String(m.net || '')) ? String(m.net) : '',
    voice: VOICES.some(v => v.id === m.voice) ? m.voice : 'off',
    inst: PING_KINDS.some(k => k.id === m.inst) ? m.inst : 'ping',
    mic: m.mic === 'off' || m.mic === 'err' ? m.mic : 'on',
    spk: m.spk === 'off' ? 'off' : 'on',
    status: statusClean(m.status),
    bio: bioClean(m.bio),
    fr: m.fr === 1 ? 1 : 0,
    ft: /^[a-z0-9]{12}$/.test(String(m.ft || '')) ? String(m.ft) : '',
    ph: m.ph === 1 ? 1 : 0,
    mu: m.mu === 1 ? 1 : 0,
    nf: nameFontInfo(m.nf).id,
    av: avClean(m.av),
    it: thOk(m.it)
  };
  avKeep(id, profiles[id].av);
  const who = (circlePeople() || []).find(p => p.id === id), kept = nameFontsKept();
  if (who && who.member && (kept[who.member] || 'clean') !== profiles[id].nf) {
    kept[who.member] = profiles[id].nf;
    prefSet('girgir-name-fonts', JSON.stringify(Object.fromEntries(Object.entries(kept).slice(-200))));
  }
  renderGroup();
  if (personOpen() === id) personShow(id);
}
function circleBadges(d, p) {
  const prof = p.me ? myProfile() : profiles[p.id];
  d.dataset.name = p.name || '';
  if (typeof reactLive === 'function') reactLive(d, p.me ? 'me' : p.id);
  if (p.me) {
    d.classList.add('mine');
    d.addEventListener('click', e => { if (!e.target.closest('.pp-x, .pp-rp') && Date.now() - Number(d.dataset.heldAt || 0) > 700) openProfile(true); });
    avBind(d, p);
  } else {
    /* Double-tap someone's circle: their card. */
    d.addEventListener('click', e => {
      if (e.target.closest('.pp-x, .pp-rp')) return;
      if (Date.now() - Number(d.dataset.heldAt || 0) < 700) return;
      const t = Date.now();
      if (t - (d.tapAt || 0) < 380) { d.tapAt = 0; personShow(p.id); } else d.tapAt = t;
    });
    avBind(d, p);
  }
  if (!prof) return;
  const it = thSeen(prof.it, avOf(p).k === 'face');
  if (it) { thPut(d.querySelector('.pp-face'), it, d.style.getPropertyValue('--c')); d.setAttribute('aria-label', d.getAttribute('aria-label') + ', ' + THINGS[it][1].toLowerCase()); }
  const mk = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
  if (prof.mood) d.append(mk('pp-mood', prof.mood));
  /* The voice and the instrument they picked, under the circle's left
     edge; they light up while in use. */
  const fx = [];
  if (prof.voice && prof.voice !== 'off') fx.push(['v', voiceInfo(prof.voice).face, voiceInfo(prof.voice).name]);
  if (prof.inst && prof.inst !== 'ping') fx.push(['i', pingKindInfo(prof.inst).face, pingKindInfo(prof.inst).name]);
  if (fx.length) {
    const box = mk('pp-fx', '');
    fx.forEach(([k, face, name]) => { const e = mk('fx-' + k, face); e.title = name; box.append(e); });
    d.append(box);
  }
  if (prof.mode) {
    const s = mk('pp-mode', prof.mode === 'free' ? '\u{1F3A7}' : '✋');
    s.title = prof.mode === 'free' ? 'Hands-free' : 'PTT';
    d.append(s);
  }
  /* Sound trouble shows plainly, so a silent person is easy to explain:
     their microphone off or not opening, or their speaker off. */
  const warn = [];
  d.classList.toggle('shh', !!prof.mu || prof.mic === 'off');
  if (prof.mic === 'off' || prof.mu) warn.push(['\u{1F399}\uFE0F', 'Microphone off']);
  if (prof.mic === 'err') warn.push(['\u26A0\uFE0F', 'Microphone not opening']);
  if (!p.me && ['v', 's', 'w'].some(k => gdMuted(gdKey(p), k))) warn.push(['\u{1F515}', 'Muted on your phone']);
  if (prof.spk === 'off') warn.push(['\u{1F507}', 'Speaker off']);
  if (warn.length) {
    const w = mk('pp-warn', '');
    warn.forEach(([ic, t]) => { const e = mk(ic === '\u{1F399}\uFE0F' ? 'mic-off' : '', ic); e.title = t; w.append(e); });
    w.title = warn.map(x => x[1]).join(', ');
    d.append(w);
  }
  if (prof.ph) { const c = mk('pp-call', '\u{1F4DE}'); c.title = 'On a phone call'; d.append(c); }
  /* Hands-free and muted: the circle dims for everyone (owner, 1 December). */
  d.classList.toggle('hf-muted', !!prof.mu);
  if (prof.mu) d.title = (p.me ? 'You are' : (p.name || 'They') + ' is') + ' muted';
  if (p.me && !prof.mood) d.append(mk('pp-edit', '\u270E'));
  const bits = [];
  if (prof.batt) bits.push((prof.batt.chg ? '⚡' : '\u{1F50B}') + prof.batt.lvl + '%');
  if (prof.net) bits.push(prof.net);
  if (bits.length) d.append(mk('pp-stat' + (prof.batt && prof.batt.lvl <= 15 && !prof.batt.chg ? ' low' : ''), bits.join(' · ')));
}
/* A note played: the player's circle flashes in the instrument's colour
   and its instrument badge jumps. */
function noteGlow(id, kind, me) {
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return;
  d.style.setProperty('--nc', NOTE_COLORS[kind] || '#4fb6a3');
  d.classList.remove('noted');
  void d.offsetWidth;
  d.classList.add('noted');
  clearTimeout(d.notedT);
  d.notedT = setTimeout(() => d.classList.remove('noted'), 420);
}
function nudgeCircle(id, me, level) {
//#cell
  if (!me) phoneNudge(id);
//#both
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return;
  d.classList.remove('nudged');
  void d.offsetWidth;
  d.classList.add('nudged');
  setTimeout(() => d.classList.remove('nudged'), 900);
  bandGrow(id, me, sirenSvg, level > 1 ? '#ff6b62' : level ? '#ffb020' : '#3ddcc4', level > 1 ? 'nod' : 'beat', level > 1 ? 'SOS' : '');
}
function openProfile(on) {
  const sh = $('profileSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
  if (document.activeElement !== $('nameMine')) $('nameMine').value = myName;
  namePaint();
  const box = $('moodChips');
  box.innerHTML = '';
  const cur = prefGet('girgir-mood', '');
  MOODS.forEach(mo => {
    const b = document.createElement('button');
    b.className = 'chip mood-chip';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(mo === cur));
    b.textContent = mo || '∅';
    b.setAttribute('aria-label', mo ? 'Mood ' + mo : 'No mood');
    b.onclick = () => { prefSet('girgir-mood', mo); openProfile(true); renderGroup(); sendProfile(); };
    box.append(b);
  });
  const si = $('statusIn');
  if (si && document.activeElement !== si) si.value = statusLive();
  const bi = $('bioIn');
  if (bi && document.activeElement !== bi) bi.value = prefGet(BIO_KEY, '');
  if ($('statusLeft')) {
    const at = Number(prefGet(STATUS_AT_KEY, '0')) || 0, left = STATUS_MS - (Date.now() - at);
    $('statusLeft').textContent = statusLive() ? 'Clears by itself in ' + (left > 3600000 ? Math.ceil(left / 3600000) + ' h' : Math.max(1, Math.ceil(left / 60000)) + ' min') + '.' : 'Clears by itself after 3 hours.';
  }
  thKeyPaint();
  if ($('togFriendable')) {
    $('togFriendable').hidden = typeof friendTag !== 'function';
    $('togFriendable').setAttribute('aria-pressed', String(prefGet(FRIENDABLE_KEY, '1') === '1'));
  }
  $('togShowBatt').setAttribute('aria-pressed', String(prefGet('girgir-show-batt', '0') === '1'));
  $('togShowNet').setAttribute('aria-pressed', String(prefGet('girgir-show-net', '0') === '1'));
}
if ($('btnProfileClose')) $('btnProfileClose').onclick = () => openProfile(false);
if ($('statusIn')) {
  let stT = 0;
  $('statusIn').addEventListener('input', () => {
    clearTimeout(stT);
    stT = setTimeout(statusTake, 700);
  });
  $('statusIn').addEventListener('change', () => { clearTimeout(stT); statusTake(); });
}
function statusTake() {
  prefSet(STATUS_KEY, statusClean($('statusIn').value));
  prefSet(STATUS_AT_KEY, String(Date.now()));
  sendProfile();
  if ($('statusLeft')) $('statusLeft').textContent = statusLive() ? 'Clears by itself in 3 h.' : 'Clears by itself after 3 hours.';
}
if ($('bioIn')) {
  let bT = 0;
  const take = () => { prefSet(BIO_KEY, bioClean($('bioIn').value)); sendProfile(); };
  $('bioIn').addEventListener('input', () => { clearTimeout(bT); bT = setTimeout(take, 700); });
  $('bioIn').addEventListener('change', () => { clearTimeout(bT); take(); });
}
if ($('togFriendable')) $('togFriendable').onclick = () => {
  prefSet(FRIENDABLE_KEY, prefGet(FRIENDABLE_KEY, '1') === '1' ? '0' : '1');
  openProfile(true);
  sendProfile();
};

/* ----- Someone's card (0.99 / 0.46): double-tap their circle -----
   Their name, mood and the line they wrote, whether they are talking, their
   voice and instrument, sound trouble, battery and network if they share
   them, and their last message to play again. */
var personId = '';
function personOpen() { const s = $('personSheet'); return s && !s.hidden ? personId : ''; }
function personClose() { const s = $('personSheet'); if (s) s.hidden = true; personId = ''; }
function personShow(id) {
  let sh = $('personSheet');
  if (!sh) {
    sh = document.createElement('div');
    sh.className = 'sheet';
    sh.id = 'personSheet';
    sh.innerHTML = '<div class="sheet-card person-card" role="dialog" aria-modal="true"><div class="sheet-head"><h2 id="personName"></h2>' +
      '<button class="icon-btn" id="btnPersonClose" aria-label="Close">&times;</button></div><div id="personBody"></div></div>';
    document.body.append(sh);
    sh.addEventListener('click', e => { if (e.target === sh) personClose(); });
    $('btnPersonClose').onclick = personClose;
  }
  const d = [...document.querySelectorAll('#groupRow .pp')].find(e => e.dataset.id === id);
  if (!d) return;
  personId = id;
  const prof = profiles[id] || {};
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  $('personName').textContent = d.dataset.name || (d.querySelector('.pp-name') || {}).textContent || 'Someone';
  sh.querySelector('.sheet-card').setAttribute('aria-label', $('personName').textContent);
  const body = $('personBody');
  body.innerHTML = '';
  const top = mk('div', 'pc-top');
  const face = mk('span', 'pc-face');
  const avp = (circlePeople() || []).find(p => p.id === id) || { id, name: d.dataset.name };
  avInto(face, avOf(avp), avp.name || '', nameFontOf(avp));
  face.style.setProperty('--c', d.style.getPropertyValue('--c') || '#4fb6a3');
  const it = thSeen(prof.it, avOf(avp).k === 'face');
  thPut(face, it, face.style.getPropertyValue('--c'));
  if (prof.mood) face.append(mk('i', 'pc-mood', prof.mood));
  const talking = d.classList.contains('talking'), away = d.classList.contains('away');
  top.append(face, mk('span', 'pc-state ' + (talking ? 'talk' : away ? 'away' : ''), talking ? '\u{1F399}\uFE0F Talking now' : away ? '\u{1F4A4} Away' : '\u25CF Linked'));
  body.append(top);
  if (it) body.append(mk('p', 'pc-status', THINGS[it][1]));
  if (prof.status || !(prof.bio || it)) body.append(mk('p', 'pc-status' + (prof.status ? '' : ' empty'), prof.status ? '\u201C' + prof.status + '\u201D' : 'No status yet.'));
  if (prof.bio) body.append(mk('p', 'pc-bio', prof.bio));
  const rows = [];
  if (prof.voice && prof.voice !== 'off') rows.push([voiceInfo(prof.voice).face, 'Voice: ' + voiceInfo(prof.voice).name]);
  if (prof.inst && prof.inst !== 'ping') rows.push([pingKindInfo(prof.inst).face, 'Plays: ' + pingKindInfo(prof.inst).name]);
  if (prof.mode) rows.push([prof.mode === 'free' ? '\u{1F3A7}' : '\u270B', prof.mode === 'free' ? 'Hands-free' : 'Push to talk']);
  if (prof.mic === 'off') rows.push(['\u{1F399}\uFE0F', 'Microphone off']);
  if (prof.mic === 'err') rows.push(['\u26A0\uFE0F', 'Microphone not opening']);
  if (prof.spk === 'off') rows.push(['\u{1F507}', 'Speaker off: they cannot hear']);
  if (prof.batt) rows.push([prof.batt.chg ? '\u26A1' : '\u{1F50B}', 'Battery ' + prof.batt.lvl + '%']);
  if (prof.net) rows.push(['\u{1F4F6}', prof.net]);
  if (rows.length) {
    const dl = mk('div', 'pc-rows');
    rows.forEach(([ic, t]) => { const r = mk('div', 'pc-row'); r.append(mk('span', 'pc-ic', ic), mk('span', null, t)); dl.append(r); });
    body.append(dl);
  }
  const clip = msgBy.get(id) || (id === 'them' && lastMsg);
  if (clip) {
    const b = mk('button', 'btn pc-play', '\u21BB Last message \u00b7 ' + Math.max(1, Math.round(clip.ms / 1000)) + ' s');
    b.onclick = () => playClip(msgBy.get(id) ? id : 'them');
    body.append(b);
  }
  if (typeof friendButton === 'function') friendButton(body, id, prof);
  gdPersonUi(body, id);
  sh.hidden = false;
}
if ($('profileSheet')) $('profileSheet').addEventListener('click', e => { if (e.target === $('profileSheet')) openProfile(false); });
if ($('btnYourCircle')) $('btnYourCircle').onclick = () => { openSheet(false); openProfile(true); };
[['togShowBatt', 'girgir-show-batt'], ['togShowNet', 'girgir-show-net']].forEach(([id, key]) => {
  if ($(id)) $(id).onclick = () => { prefSet(key, prefGet(key, '0') === '1' ? '0' : '1'); openProfile(true); renderGroup(); sendProfile(); };
});

