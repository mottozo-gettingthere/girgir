/* ----- Avatars people make (owner, 28 December: "all six styles") -----
   Living face, little radio, emoji, big letter, Morse ring, photo. Each is one drawing with
   its four looks inside: quiet (.q), talking (.t), muted (.m) and not here (.z); the circle's
   own classes (talking, shh, away) pick one, and --lv, the voice, moves it. The choice
   travels in the profile (av), and each phone remembers it per member. */
var AV_KINDS = [['face', 'Face'], ['radio', 'Radio'], ['emoji', 'Emoji'], ['letter', 'Letter'], ['morse', 'Morse'], ['photo', 'Photo']];
var AV_COLORS = ['#ff7a5c', '#ffc94d', '#4fd1a5', '#6aa8ff', '#c58bff', '#ff8fb3', '#5fd0dc', '#d9a47a'];
var AV_EMOJI = ['\u{1F98A}', '\u{1F42A}', '\u{1F981}', '\u{1F43C}', '\u{1F431}', '\u{1F985}', '\u{1F422}', '\u{1F40B}', '\u{1F335}', '\u{1F338}', '\u{1F319}', '\u{26A1}', '\u{1F680}', '\u{26BD}', '\u{1F3AE}', '\u{1F3B8}', '\u{1F355}', '\u{2615}'];
var AV_EYES = ['Dots', 'Happy', 'Big', 'Shades', 'Glasses', 'Lashes'];
var AV_WEAR = ['Nothing', 'Headphones', 'Cap', 'Ghutra', 'Hijab', 'Bow', 'Crown', 'Beanie', 'Cat ears'];
var AV_PATS = ['Plain', 'Sun', 'Dots', 'Waves', 'Stripes'];
var AV_RADIOS = ['Classic', 'Round', 'Rugged'];
var AV_PIC_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]{200,20000}={0,2}$/;
/* Arabic Morse, for names in Arabic letters. */
var AV_AR = { '\u0627': '.-', '\u0628': '-...', '\u062A': '-', '\u0629': '-', '\u062B': '-.-.', '\u062C': '.---', '\u062D': '....', '\u062E': '---', '\u062F': '-..', '\u0630': '--..', '\u0631': '.-.', '\u0632': '---.', '\u0633': '...', '\u0634': '----', '\u0635': '-..-', '\u0636': '...-', '\u0637': '..-', '\u0638': '-.--', '\u0639': '.-.-', '\u063A': '--.', '\u0641': '..-.', '\u0642': '--.-', '\u0643': '-.-', '\u0644': '.-..', '\u0645': '--', '\u0646': '-.', '\u0647': '..-..', '\u0648': '.--', '\u064A': '..', '\u0649': '..', '\u0621': '.', '\u0623': '.-', '\u0625': '.-', '\u0622': '.-', '\u0624': '.--', '\u0626': '..' };
var avIds = 0, avAsked = {}, avSentAt = 0, avTab = 'av';
function avNum(v, n, d) { return Number.isInteger(v) && v >= 0 && v < n ? v : d; }
function avClean(o) {
  o = o && typeof o === 'object' ? o : {};
  const t = graphemes(cleanText(typeof o.t === 'string' ? o.t.slice(0, 40) : ''))[0] || '';
  return {
    k: AV_KINDS.some(k => k[0] === o.k) ? o.k : 'face', c: avNum(o.c, AV_COLORS.length, -1),
    e: avNum(o.e, AV_EYES.length, 0), a: avNum(o.a, AV_WEAR.length, 0), p: avNum(o.p, AV_PATS.length, 1), r: avNum(o.r, AV_RADIOS.length, 0),
    t: t.length <= 24 && t ? t : AV_EMOJI[0], h: /^[0-9a-f]{16}$/.test(String(o.h || '')) ? String(o.h) : ''
  };
}
function avStore(key) { try { return JSON.parse(prefGet(key, '{}')) || {}; } catch (e) { return {}; } }
function avMine() { return avClean(avStore('girgir-av')); }
function avOfMember(id) { const o = id && avStore('girgir-avs')[id]; return o ? avClean(o) : null; }
function avOf(p) {
  if (p.me) return avMine();
  const prof = profiles[p.id];
  return (prof && prof.av) || avOfMember(p.member) || avClean();
}
function avPic(h) { return h && h === avMine().h ? prefGet('girgir-av-pic', '') : avStore('girgir-av-pics')[h] || ''; }
function avKeep(id, av) {
  const who = (circlePeople() || []).find(p => p.id === id), kept = avStore('girgir-avs');
  if (who && who.member && JSON.stringify(kept[who.member]) !== JSON.stringify(av)) {
    delete kept[who.member];
    kept[who.member] = av;
    prefSet('girgir-avs', JSON.stringify(Object.fromEntries(Object.entries(kept).slice(-120))));
  }
  if (av.k === 'photo' && av.h && !avPic(av.h) && Date.now() - (avAsked[av.h] || 0) > 8000) {
    avAsked[av.h] = Date.now();
    sendAll({ t: 'avwant', h: av.h });
  }
}
/* A photo goes from phone to phone only when somebody lacks it, once for everybody. */
function avMsg(m) {
  const h = String(m.h || '');
  if (m.t === 'avwant') {
    const d = prefGet('girgir-av-pic', '');
    if (h && avMine().h === h && AV_PIC_RE.test(d) && Date.now() - avSentAt > 2500) { avSentAt = Date.now(); sendAll({ t: 'avpic', h, d }); }
    return;
  }
  if (!avAsked[h] || typeof m.d !== 'string' || !AV_PIC_RE.test(m.d) || avHash(m.d) !== h) return;
  const all = avStore('girgir-av-pics');
  delete all[h];
  all[h] = m.d;
  prefSet('girgir-av-pics', JSON.stringify(Object.fromEntries(Object.entries(all).slice(-30))));
  renderGroup();
}
function avHash(s) { return musHash(new TextEncoder().encode(s)); }

/* ---- drawings, in a 48 x 48 box ---- */
var AV_INK = '#0a1113', AV_LINE = 'fill="none" stroke="#0a1113" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
function avPattern(p) {
  const n = k => Array.from({ length: k }, (_, i) => i), id = 'avc' + (++avIds);
  const d = [
    () => '',
    () => n(12).map(i => { const a = i * 0.5236, q = x => (24 + 40 * Math.cos(x)).toFixed(1) + ' ' + (24 + 40 * Math.sin(x)).toFixed(1); return '<path d="M24 24L' + q(a) + 'L' + q(a + 0.262) + 'z" opacity=".28"/>'; }).join(''),
    () => n(36).map(i => '<circle cx="' + (i % 6 * 9 + 1.5 + (i / 6 | 0) % 2 * 4.5) + '" cy="' + ((i / 6 | 0) * 9 + 1.5) + '" r="2.3" opacity=".38"/>').join(''),
    () => [6, 16, 26, 36, 46].map(y => '<path d="M-2 ' + y + 'q6.5-7 13 0t13 0 13 0 13 0" fill="none" stroke="#fff" stroke-width="3" opacity=".33"/>').join(''),
    () => [-30, -16, -2, 12, 26, 40].map(x => '<path d="M' + x + ' 50L' + (x + 34) + ' -2" stroke="#fff" stroke-width="6" opacity=".25"/>').join('')
  ][p]();
  return '<g class="qtm"><circle class="bd" cx="24" cy="24" r="24"/>' + (d ? '<clipPath id="' + id + '"><circle cx="24" cy="24" r="24"/></clipPath><g clip-path="url(#' + id + ')" fill="#fff">' + d + '</g>' : '') + '</g>';
}
function avFace(o) {
  const eyes = [
    '<circle cx="17" cy="22" r="2.7"/><circle cx="31" cy="22" r="2.7"/>',
    '<path d="M13.5 23q3.5-5 7 0M27.5 23q3.5-5 7 0" ' + AV_LINE + '/>',
    '<g fill="#fff"><circle cx="17" cy="21.5" r="5.2"/><circle cx="31" cy="21.5" r="5.2"/></g><circle cx="18" cy="22" r="2.5"/><circle cx="30" cy="22" r="2.5"/>',
    '<path d="M9.5 18.5h29l-1.5 6.5q-1 2.5-4 2.5h-3q-3 0-4-3l-.8-2.5h-2.4l-.8 2.5q-1 3-4 3h-3q-3 0-4-2.5z"/>',
    '<g fill="#fff" fill-opacity=".55" stroke="#0a1113" stroke-width="2"><circle cx="16.5" cy="22" r="5.6"/><circle cx="31.5" cy="22" r="5.6"/></g><path d="M22 21q2-1.5 4 0" fill="none" stroke="#0a1113" stroke-width="2"/><circle cx="17" cy="22" r="2.2"/><circle cx="31" cy="22" r="2.2"/>',
    '<circle cx="17" cy="22.5" r="2.7"/><circle cx="31" cy="22.5" r="2.7"/><path d="M13.5 19.5l-2.5-2M15.5 18l-1.3-2.6M34.5 19.5l2.5-2M32.5 18l1.3-2.6" fill="none" stroke="#0a1113" stroke-width="1.8" stroke-linecap="round"/>'
  ][o.e];
  const wear = [
    '',
    '<path d="M3 25a21 21 0 0 1 42 0" fill="none" stroke="#e9efec" stroke-width="3.6"/><g fill="#ffb020"><rect x="-2" y="20" width="9" height="15" rx="4"/><rect x="41" y="20" width="9" height="15" rx="4"/></g>',
    '<path d="M4 15Q8-3 25-3t19 18z" fill="#3b6fe0"/><path d="M3 15h48q1 4-5 4H4z" fill="#274ea6"/>',
    '<path d="M24-3C8-3 0 8-1 24l-1 18q6 3 9-1 0-18 2-23 3-6 15-6t15 6q2 5 2 23 3 4 9 1L49 24C48 8 40-3 24-3z" fill="#f4f4f0"/><path d="M4 8Q24-.5 44 8M3.5 11.5Q24 3 44.5 11.5" stroke="#14191b" stroke-width="2.6" fill="none"/>',
    '<path fill-rule="evenodd" d="M24-3C7-3-1 9-1 25q0 18 12 24h26q12-6 12-24C49 9 41-3 24-3zM24 9.5q14.5 0 14.5 16T24 41.5 9.5 41.5 9.5 25.5 9.5 9.5 24 9.5z" fill="#3f5fae"/><path d="M8 38q16 11 33-1" fill="none" stroke="#2c4687" stroke-width="2"/>',
    '<path d="M24 1l-13-5.5v11.5zM24 1l13-5.5v11.5z" fill="#ff5d9e"/><circle cx="24" cy="1" r="3.4" fill="#d93a7c"/>',
    '<path d="M10 11l-2-13 8.5 6L24-4l7.5 8L40-2l-2 13q-14-5-28 0z" fill="#ffd34d"/><g fill="#e0483c"><circle cx="24" cy="4.5" r="1.8"/><circle cx="15.5" cy="6.5" r="1.4"/><circle cx="32.5" cy="6.5" r="1.4"/></g>',
    '<path d="M4 14Q6-3 24-3t20 17z" fill="#d9483b"/><rect x="2" y="11" width="44" height="7" rx="3.5" fill="#fff3e0"/><circle cx="24" cy="-3" r="3.6" fill="#fff3e0"/>',
    '<path class="bd" d="M4 17L5-3l14 7zM44 17L43-3 29 4z"/><path d="M8 9l.5-7 6 3.5zM40 9l-.5-7-6 3.5z" fill="#ff9db4"/>'
  ][o.a];
  /* The hijab goes round the face, so the face itself is drawn a little smaller in it. */
  const s = o.a === 4 ? '<g transform="translate(24 26) scale(.86) translate(-24 -26)">' : '<g>';
  return '<circle class="bd qtm" cx="24" cy="24" r="24"/>' + s + '<g class="qtm" fill="' + AV_INK + '">' + eyes + '</g>' +
    '<path class="q" d="M17 31.5q7 6.5 14 0" ' + AV_LINE + '/>' +
    '<g class="t av-jaw"><path d="M15.5 29.5h17q-.5 10-8.5 10t-8.5-10z" fill="' + AV_INK + '"/><path d="M19.5 37q4.5-4.5 9 0-2 2.5-4.5 2.5t-4.5-2.5z" fill="#ff6b62"/></g>' +
    '<path class="m" d="M16 33.5h16M19 31v5M24 31v5M29 31v5" ' + AV_LINE + '/></g><g class="qtm">' + wear + '</g>' +
    '<g class="z"><path class="ln" d="M13.5 21.5q3.5 4 7 0M27.5 21.5q3.5 4 7 0M21 33h6" stroke-width="2.6"/><text class="bd av-zz" x="35" y="12" font-size="13" font-weight="800">z</text></g>';
}
function avRadio(o, ch) {
  const box = ['<rect x="9" y="8" width="30" height="41" rx="8"/>', '<rect x="8" y="8" width="32" height="41" rx="16"/>', '<path d="M12 8h24l3 5v12l-2 3v16l-3 5H14l-3-5V28l-2-3V13z"/>'][o.r];
  const top = ['', '<rect x="29" y="4" width="7" height="6" rx="2" fill="#8b9a97"/>', '<rect x="25" y="3" width="4.5" height="7" rx="1.5" fill="#8b9a97"/><rect x="31" y="5" width="4.5" height="5" rx="1.5" fill="#8b9a97"/>'][o.r];
  const sp = o.r === 1 ? '<g fill="' + AV_INK + '" opacity=".75">' + [[17, 34], [24, 34], [31, 34], [20.5, 39], [27.5, 39], [24, 44]].map(c => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.9"/>').join('') + '</g>' : '<path d="M16 33.5h16M16 38h16M16 42.5h16" stroke="' + AV_INK + '" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>';
  return '<g transform="translate(24 48.5) scale(.89) translate(-24 -49.5)"><g class="qtm"><rect x="13" y="-5" width="5" height="16" rx="2.5" fill="#cfd8d5"/>' + top + '<g class="bd">' + box + '</g><rect class="av-lcd" x="13" y="12" width="22" height="16" rx="4"/>' +
    ch('av-ch', 24, 20, 10, 18) + sp + '</g><path class="t av-wave" d="M21.5-5.5q3.5 4 0 8.5M26-8q6 7 0 14M9.5-5.5q-3.5 4 0 8.5M5-8q-6 7 0 14" fill="none" stroke="#ffe28a" stroke-width="2.4" stroke-linecap="round"/>' +
    '<g class="z ln" stroke-width="2" stroke-dasharray="4 3">' + box + '<path d="M13 8v-10q2.5-4 5 0V8"/></g><g class="z bd">' + ch('', 24, 28, 12, 20) + '</g></g>';
}
function avMorse(name, ch) {
  const el = [];
  for (const c of graphemes(name).map(g => g.toUpperCase())) {
    const w = MORSE[c] || AV_AR[c[0]];
    if (!w) continue;
    if (el.length && el.length + w.length > 14) break;
    if (el.length) el.push(0);
    for (const x of w) el.push(x === '-' ? 3 : 1);
  }
  if (!el.length) el.push(1, 1, 1, 0, 3, 3, 3);
  const un = 2 * Math.PI / (el.reduce((s, x) => s + (x ? x + 2.1 : 1.7), 1.7)), R = 22, at = t => (24 + R * Math.cos(t)).toFixed(2) + ' ' + (24 + R * Math.sin(t)).toFixed(2);
  let a = -Math.PI / 2, g = '', i = 0;
  for (const x of el) {
    if (!x) { a += 1.7 * un; continue; }
    g += '<path style="--i:' + (i++) + '" d="M' + at(a) + 'A' + R + ' ' + R + ' 0 0 1 ' + at(a + x * un) + '"/>';
    a += (x + 2.1) * un;
  }
  return '<circle class="bd qtm" cx="24" cy="24" r="16.5"/><g class="av-code">' + g + '</g><g class="qtm">' + ch('', 24, 24, 13, 20) + '</g><g class="z bd">' + ch('', 24, 24, 13, 20) + '</g>';
}
/* Draws an avatar into a round place; `name` gives the letter and the Morse. */
function avInto(el, av, name, nf, initial) {
  const letter = initial || initialOf(name, '?'), pic = av.k === 'photo' ? avPic(av.h) : '', kind = av.k === 'photo' && !pic ? 'letter' : av.k;
  const f = nameFontInfo(nf);
  nameFit(name || letter, f.id);
  /* A letter, its ink centred on x, y whatever the font. */
  const ch = (cls, x, y, h, w) => {
    nameCtx.font = '600 40px ' + nameFace(f);
    const m = nameCtx.measureText(letter), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
    const k = Math.min(h / ((up + dn) || 30), w / ((l + r) || 30));
    return '<text class="' + cls + '" data-l="1" x="' + (x - (r - l) / 2 * k).toFixed(2) + '" y="' + (y + (up - dn) / 2 * k).toFixed(2) + '" font-size="' + (40 * k).toFixed(2) + '" font-weight="600"></text>';
  };
  const id = 'avc' + (++avIds);
  el.innerHTML = '<svg class="av" viewBox="0 0 48 48" aria-hidden="true">' + (
    kind === 'face' ? avFace(av) : kind === 'radio' ? avRadio(av, ch) : kind === 'morse' ? avMorse(name || letter, ch) :
    kind === 'photo' ? '<clipPath id="' + id + '"><circle cx="24" cy="24" r="24"/></clipPath><g clip-path="url(#' + id + ')"><image class="av-pop av-pic" href="' + pic + '" width="48" height="48" preserveAspectRatio="xMidYMid slice"/></g>' :
    avPattern(av.p) + '<g class="av-pop">' + (kind === 'emoji' ? '<text class="av-em" x="24" y="34.5" text-anchor="middle" font-size="29"></text>' : '<g class="qtm">' + ch('', 24, 24, 23, 32) + '</g><g class="z bd">' + ch('', 24, 24, 23, 32) + '</g>') + '</g>') + '</svg>';
  el.querySelectorAll('[data-l]').forEach(t => { t.textContent = letter; t.style.fontFamily = nameFace(f); });
  const em = el.querySelector('.av-em');
  if (em) em.textContent = av.t;
  el.dataset.av = kind;
}
function avPaint(d, face, p, initial) {
  const av = avOf(p);
  if (av.c >= 0) d.style.setProperty('--c', AV_COLORS[av.c]);
  d.classList.add('av-on');
  d.dataset.av = av.k;
  avInto(face, av, p.name || '', nameFontOf(p), initial);
}
//#cell
/* A saved friend, in the contacts and on the call window, once their avatar is known. */
function avFriend(el, g, talk) {
  const id = g && g.kind === 'friend' && !g.icon ? houseOthers(g)[0] : '', av = avOfMember(id);
  if (!av) return false;
  avMember(el, id, av, ringName(g), talk);
  return true;
}
function avMember(el, id, av, name, talk) {
  el.classList.add('av-face');
  if (av.c >= 0) el.style.setProperty('--c', AV_COLORS[av.c]);
  else if (!talk) el.style.setProperty('--c', 'var(--pc)');
  avInto(el, av, name, nameFontInfo(nameFontsKept()[id]).id);
}
//#both

/* ---- picker, in Your circle ---- */
function avSet(o) {
  prefSet('girgir-av', JSON.stringify(Object.assign(avMine(), o)));
  buzz(8);
  namePaint();
  renderGroup();
  sendProfile();
  thSync();
}
function avPicker() {
  const box = $('avPanel'), me = avMine(), name = myName || 'You', nf = nameFontOf({ me: true });
  $('nameFonts').hidden = avTab !== 'font';
  box.hidden = avTab !== 'av';
  document.querySelectorAll('.nf-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === avTab)));
  const see = $('nameSeeFace');
  see.parentNode.style.setProperty('--c', me.c >= 0 ? AV_COLORS[me.c] : RING_COLORS[0]);
  see.parentNode.dataset.av = me.k;
  avInto(see, me, name, nf, initialOf(name, 'Y'));
  if (box.hidden) return;
  box.innerHTML = '';
  const row = (label, cls) => { const r = document.createElement('div'); r.className = 'av-row ' + cls; r.setAttribute('role', 'radiogroup'); r.setAttribute('aria-label', label); box.append(r); return r; };
  const key = (r, label, on, go, paint) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(!!on));
    b.setAttribute('aria-label', label);
    b.onclick = go;
    paint(b);
    r.append(b);
    return b;
  };
  const mini = (b, av) => { const s = document.createElement('span'); s.className = 'av-mini'; s.style.setProperty('--c', me.c >= 0 ? AV_COLORS[me.c] : RING_COLORS[0]); avInto(s, avClean(av), name, nf, initialOf(name, 'Y')); b.append(s); };
  const kinds = row('Style', 'av-kinds');
  AV_KINDS.forEach(([k, label]) => key(kinds, label, me.k === k, () => { if (k === 'photo' && !me.h) $('avPick').click(); else avSet({ k }); }, b => {
    if (k === 'photo' && !me.h) { const s = document.createElement('span'); s.className = 'av-mini av-add'; s.textContent = '\u{1F4F7}'; b.append(s); } else mini(b, Object.assign({}, me, { k }));
    const l = document.createElement('small'); l.textContent = label; b.append(l);
  }));
  if (me.k !== 'photo') {
    const cs = row('Colour', 'av-cols');
    AV_COLORS.forEach((c, i) => key(cs, 'Colour ' + (i + 1), me.c === i, () => avSet({ c: i }), b => { b.style.background = c; }));
  }
  const list = (label, names, f) => { const r = row(label, 'av-opts'); names.forEach((n, i) => key(r, n, me[f] === i, () => avSet({ [f]: i }), b => mini(b, Object.assign({}, me, { [f]: i })))); };
  if (me.k === 'face') { list('Eyes', AV_EYES, 'e'); list('Wear', AV_WEAR, 'a'); }
  if (me.k === 'radio') list('Shape', AV_RADIOS, 'r');
  if (me.k === 'emoji') {
    const r = row('Emoji', 'av-emos');
    AV_EMOJI.forEach(t => key(r, t, me.t === t, () => avSet({ t }), b => { b.textContent = t; }));
    const i = document.createElement('input');
    i.className = 'status-in av-any';
    i.placeholder = 'Or type any emoji';
    i.setAttribute('aria-label', 'Any emoji');
    i.autocomplete = 'off';
    i.onchange = () => { const g = graphemes(cleanText(i.value))[0]; if (g) avSet({ t: g }); };
    i.oninput = () => { if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(i.value)) { clearTimeout(i.wait); i.wait = setTimeout(i.onchange, 500); } };
    box.append(i);
  }
  if (me.k === 'emoji' || me.k === 'letter') list('Pattern', AV_PATS, 'p');
  if (me.k === 'photo') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn av-new';
    b.textContent = '\u{1F4F7} Another photo';
    b.onclick = () => $('avPick').click();
    box.append(b);
  }
}
/* The middle of the photo, small enough to send in one go. */
async function avPhoto(file) {
  try {
    const bmp = await createImageBitmap(await heicToJpeg(file)), side = Math.min(bmp.width, bmp.height), c = document.createElement('canvas');
    c.width = c.height = 144;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#10201f';
    g.fillRect(0, 0, 144, 144);
    g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 144, 144);
    let d = '';
    for (const q of [0.82, 0.65, 0.45]) { d = c.toDataURL('image/jpeg', q); if (AV_PIC_RE.test(d)) break; }
    if (!AV_PIC_RE.test(d)) throw new Error('size');
    prefSet('girgir-av-pic', d);
    avSentAt = 0;
    avSet({ k: 'photo', h: avHash(d) });
  } catch (e) { toast('That picture could not be opened'); }
}
if ($('avPick')) $('avPick').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) avPhoto(f); });
document.querySelectorAll('.nf-tabs button').forEach(b => { b.onclick = () => { avTab = b.dataset.t; namePaint(); }; });
/* While the card is open the avatar in it talks now and then, to show what it does. */
setInterval(() => {
  const sh = $('profileSheet'), s = $('nameSeeFace');
  if (!sh || sh.hidden || !s || document.hidden) return;
  const on = Date.now() % 4200 < 2200 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  s.parentNode.classList.toggle('talking', on);
  s.parentNode.style.setProperty('--lv', on ? (0.1 + Math.random() * 0.4).toFixed(2) : '0');
}, 130);
