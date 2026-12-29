/* ----- Pads drawn as the real thing (owner, 27 December) -----
   Drums: a seven-piece kit (hold the hi-hat and it opens; the edge of the
   snare is a rim click). Trumpet: its three valves move with real
   fingerings, six pearl keys under it, and a mute. Marimba: wooden bars over
   tubes that light up, a mallet where you tap. Claps: two hands that meet,
   and a crowd that joins in while you keep going. The finer sound of a hit
   travels as the note's `s`, which older phones ignore: they hear the
   nearest plain drum or clap. */
/* A drum by its zone on the pad: [the plain note, the finer sound]. */
const DRUM_ZONES = { 6: [4, 10], 5: [5, 5], 4: [5, 11], 3: [3, 3], 2: [2, 8], 1: [1, 1], 0: [0, 9] };
const TP_FINGERS = [[1, 3], [3], [2], [1], [1, 2], []];
var tpMute = false, padArtKind = '';
function padKind() { return pingKind === 'ping' ? 'piano' : pingKind; }
function drumSvg(n) {
  const cym = (y, c) => '<g class="' + c + '"><ellipse cx="50" cy="' + y + '" rx="48" ry="15" fill="url(#pdGold)" stroke="#7a5a17"/><path d="M50 ' + y + 'L14 ' + (y - 9) + 'L32 ' + (y - 13) + 'ZM50 ' + y + 'L86 ' + (y + 9) + 'L68 ' + (y + 13) + 'Z" fill="#fff6cf" opacity=".5"/>' +
    [40, 32, 24].map(r => '<ellipse cx="50" cy="' + y + '" rx="' + r + '" ry="' + r * 0.31 + '" fill="none" stroke="#6b4c10" stroke-opacity=".4"/>').join('') + '<ellipse cx="50" cy="' + (y - 3) + '" rx="11" ry="5" fill="url(#pdBell)"/><circle cx="50" cy="' + (y - 7) + '" r="2.4" fill="#dfe4e8"/></g>';
  if (n === 6 || n === 4) return '<svg viewBox="0 0 100 60">' + cym(22, 'cy') + '</svg>';
  if (n === 5) return '<svg viewBox="0 0 100 60">' + cym(31, 'lo') + cym(23, 'cy') + '</svg>';
  if (n === 1) return '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="url(#pdShell)"/><circle cx="50" cy="50" r="42.5" fill="#d8dde2"/><g class="skin"><circle cx="50" cy="50" r="40" fill="url(#pdKick)"/><circle cx="50" cy="50" r="31" fill="none" stroke="#3ddfc6" stroke-width="1.6"/><text x="50" y="55" text-anchor="middle" font-size="15" font-weight="800" font-family="system-ui, sans-serif" fill="#f4f7f8">GirGir</text></g>' +
    [22, 67, 113, 158, 202, 247, 293, 338].map(a => '<rect x="47.5" y="1" width="5" height="10" rx="2" fill="#eef1f3" stroke="#6b737a" stroke-width=".6" transform="rotate(' + a + ' 50 50)"/>').join('') + '</svg>';
  return '<svg viewBox="0 0 100 84"><path d="M4 26V58A46 22 0 0 0 96 58V26Z" fill="url(#' + (n === 3 ? 'pdSteel' : 'pdShell') + ')"/><path d="M4 57A46 22 0 0 0 96 57" fill="none" stroke="#e6eaed" stroke-width="4"/>' +
    [[18, 44], [50, 50], [82, 44]].map(p => '<rect x="' + (p[0] - 2.5) + '" y="' + p[1] + '" width="5" height="17" rx="2" fill="#f4f6f7" stroke="#59616a" stroke-width=".7"/>').join('') +
    '<ellipse cx="50" cy="26" rx="47.5" ry="23" fill="url(#pdSteel)" stroke="#59616a" stroke-width=".8"/><g class="skin"><ellipse cx="50" cy="25" rx="42" ry="19" fill="url(#pdHead)"/><ellipse cx="50" cy="25" rx="17" ry="7.5" fill="#cfcac0" opacity=".35"/></g></svg>';
}
/* What the kit stands on (owner, 28 December: "proper stands instead of
   hovering"), in the kit's own unit, the middle of the pad at 0 0: booms for the
   two cymbals, the hi-hat's stand and pedal, a snare stand, the tom on the kick,
   legs, spurs and a rug. One drawing for the full kit, one for the single row
   of a short pad; the places are the ones in 19-drawn-pads.css. */
function drumStands() {
  const rod = (d, w) => '<path d="' + d + '" stroke="#2b3138" stroke-width="' + (w + 0.4) + '"/><path d="' + d + '" stroke="#aab3bb" stroke-width="' + w + '"/><path d="' + d + '" stroke="#f3f6f8" stroke-width="' + w * 0.32 + '" transform="translate(-' + w * 0.2 + ' 0)"/>';
  const foot = (x, y, k) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + 1.1 * k + '" ry="' + 0.6 * k + '" fill="#0a0c0f" stroke="#4a525a" stroke-width=".15"/>';
  const knob = (x, y, k) => '<rect x="' + (x - 0.9 * k) + '" y="' + (y - 0.75 * k) + '" width="' + 1.8 * k + '" height="' + 1.5 * k + '" rx=".4" fill="#d9dfe4" stroke="#2b3138" stroke-width=".25"/>';
  const tripod = (x, y, s, F, k) => rod('M' + x + ' ' + y + 'L' + (x - s) + ' ' + F + 'M' + x + ' ' + y + 'L' + (x + s) + ' ' + F + 'M' + (x - s * 0.55) + ' ' + (y + (F - y) * 0.55) + 'L' + x + ' ' + (F - 0.6) + 'L' + (x + s * 0.55) + ' ' + (y + (F - y) * 0.55), 0.6 * k) + knob(x, y, k) + foot(x - s, F, k) + foot(x + s, F, k);
  const legs = (xs, F, k) => xs.map(p => rod('M' + p[0] + ' ' + p[1] + 'V' + (F - 0.8 * k) + 'l' + p[2] + ' ' + 0.8 * k, 0.7 * k) + foot(p[0] + p[2], F, k)).join('');
  const rug = (y, rx, ry) => '<ellipse cx="0" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#5a2230"/><ellipse cx="0" cy="' + y + '" rx="' + rx * 0.965 + '" ry="' + ry * 0.86 + '" fill="none" stroke="#d1a03a" stroke-width=".35" stroke-dasharray="1.6 .9"/><ellipse cx="0" cy="' + y + '" rx="' + rx * 0.9 + '" ry="' + ry * 0.68 + '" fill="#6d2c3b"/>';
  const wrap = (cls, box, inner) => '<svg class="' + cls + '" viewBox="' + box + '"><g fill="none" stroke-linecap="round" stroke-linejoin="round">' + inner + '</g></svg>';
  const F = 25, f = 7;
  return wrap('dr-full', '-50 -27 100 54',
    rug(24.2, 49, 3.4) +
    /* The crash on its boom, behind the kick; the ride on its own stand. */
    rod('M-11 -7V14', 1.1) + rod('M-8.6 -5.4L-23 -16.4', 0.8) + knob(-11, -7.2, 1) +
    rod('M44 -6V19', 1.1) + rod('M47.4 -4.2L29 -15.6', 0.8) + knob(44, -6.2, 1) + tripod(44, 17, 5, F, 1) +
    /* Hi-hat: the rod through both plates, the pedal at its foot. */
    rod('M-39 -2.2V21', 0.9) + tripod(-39, 16, 6.4, F, 1) + '<path d="M-40.6 20.6h3.2l1.3 5.2h-5.8z" fill="#c4ccd3" stroke="#2b3138" stroke-width=".3"/><path d="M-40.6 22.2h3.2M-41 23.7h4" stroke="#59616a" stroke-width=".3"/>' +
    /* Snare: three arms that hold it, and its own three feet. */
    rod('M-23 21V16M-23 20.4L-32 14.6V12.4M-23 20.4L-14 14.6V12.4', 0.9) + tripod(-23, 20.4, 7, F, 1) +
    /* Floor tom's legs, the kick's spurs, the tom's holder on the kick. */
    legs([[14.4, 7, -0.7], [27, 17, 0], [39.6, 7, 0.7]], F, 1.15) +
    rod('M-9 17L-15 ' + F + 'M11 17L17 ' + F, 0.9) + foot(-15, F, 1) + foot(17, F, 1) +
    rod('M1 -8V-1', 1.7) + '<rect x="-2.4" y="-5" width="6.8" height="1.7" rx=".5" fill="#d9dfe4" stroke="#2b3138" stroke-width=".25"/>') +
  wrap('dr-row', '-50 -8 100 16',
    rug(6.7, 49.6, 1.25) +
    rod('M-42 -4.2V6', 0.5) + tripod(-42, 3.6, 3.4, f, 0.6) + rod('M-28.5 -4.6V6', 0.5) + tripod(-28.5, 3.6, 3.4, f, 0.6) + rod('M42 -4.6V6', 0.5) + tripod(42, 3.6, 3.4, f, 0.6) +
    rod('M-14 5.2V3M-14 5L-18.6 2.4M-14 5L-9.4 2.4', 0.5) + tripod(-14, 5, 4, f, 0.6) +
    legs([[8, 0, -0.3], [14, 3, 0], [20, 0, 0.3]], f, 0.65) + legs([[21.6, 0, -0.3], [28, 3, 0], [34.4, 0, 0.3]], f, 0.65) +
    rod('M-3.6 3L-6 ' + f + 'M3.6 3L6 ' + f, 0.5) + foot(-6, f, 0.6) + foot(6, f, 0.6));
}
const PAD_DEFS = '<svg width="0" height="0" class="pd-defs"><defs>' +
  '<linearGradient id="pdGold" x1="0" x2="1" y1="0" y2=".4"><stop stop-color="#a8791f"/><stop offset=".35" stop-color="#f7dd86"/><stop offset=".6" stop-color="#d1a03a"/><stop offset="1" stop-color="#8a6118"/></linearGradient>' +
  '<radialGradient id="pdBell" cx=".4" cy=".3"><stop stop-color="#fff5cd"/><stop offset="1" stop-color="#a87c25"/></radialGradient>' +
  '<linearGradient id="pdShell"><stop stop-color="#43217a"/><stop offset=".3" stop-color="#b68cff"/><stop offset=".55" stop-color="#7a4bd0"/><stop offset="1" stop-color="#2c1456"/></linearGradient>' +
  '<linearGradient id="pdSteel"><stop stop-color="#777f87"/><stop offset=".3" stop-color="#f6f8f9"/><stop offset=".6" stop-color="#b4bbc2"/><stop offset="1" stop-color="#656d75"/></linearGradient>' +
  '<radialGradient id="pdHead" cx=".42" cy=".3"><stop stop-color="#ffffff"/><stop offset=".7" stop-color="#efece4"/><stop offset="1" stop-color="#cbc6ba"/></radialGradient>' +
  '<radialGradient id="pdKick" cx=".4" cy=".3"><stop stop-color="#343b45"/><stop offset="1" stop-color="#0c0f13"/></radialGradient>' +
  '<linearGradient id="pdBrass" x2="0" y2="1"><stop stop-color="#fff2bd"/><stop offset=".35" stop-color="#eebf4c"/><stop offset="1" stop-color="#8d5f14"/></linearGradient>' +
  '<linearGradient id="pdTube"><stop stop-color="#8d5f14"/><stop offset=".35" stop-color="#fff0b8"/><stop offset=".6" stop-color="#e3ae3c"/><stop offset="1" stop-color="#7a4f0e"/></linearGradient></defs></svg>';
function trumpetSvg() {
  const tube = d => '<path d="' + d + '" fill="none" stroke="#80540f" stroke-width="10"/><path d="' + d + '" fill="none" stroke="#e5b041" stroke-width="8"/><path d="' + d + '" fill="none" stroke="#fff0b5" stroke-width="2.2" transform="translate(0 -1.8)"/>';
  return '<svg class="tp-art" viewBox="0 0 360 112">' + tube('M24 62H262A12 12 0 0 1 262 88H206') + '<path d="M3 51L12 57H32V67H12L3 73Z" fill="url(#pdSteel)" stroke="#59616a"/>' +
    tube('M146 88H92A20 20 0 0 1 92 46H214') + '<path d="M204 41C262 41 292 34 318 8V88C292 60 262 51 204 51Z" fill="url(#pdBrass)" stroke="#80540f"/>' +
    '<g class="tp-puff">' + [0, 1, 2].map(i => '<path d="M' + (332 + i * 9) + ' ' + (32 - i * 7) + 'Q' + (342 + i * 10) + ' 48 ' + (332 + i * 9) + ' ' + (64 + i * 7) + '" fill="none" stroke="#3ddfc6" stroke-width="3.4" stroke-linecap="round"/>').join('') + '</g>' +
    '<ellipse class="tp-bell" cx="319" cy="48" rx="8" ry="41" fill="#5b3b09" stroke="#fbe19a" stroke-width="3"/><g class="tp-cup"><path d="M306 30L330 20V76L306 66Z" fill="#d8334a"/><ellipse cx="330" cy="48" rx="6" ry="28" fill="#ff6b7c"/></g>' +
    [0, 1, 2].map(i => { const x = 146 + i * 23; return '<g class="tp-v" data-v="' + (i + 1) + '"><rect x="' + (x + 7) + '" y="16" width="5" height="28" fill="#dfe4e8"/><ellipse cx="' + (x + 9.5) + '" cy="15" rx="10" ry="5.5" fill="#f7f3e8" stroke="#b9862a" stroke-width="2"/></g><rect x="' + x + '" y="37" width="19" height="62" rx="4" fill="url(#pdTube)" stroke="#80540f"/><path d="M' + x + ' 46h19M' + x + ' 90h19" stroke="#80540f" stroke-width="2"/><rect x="' + (x + 4) + '" y="99" width="11" height="6" rx="2" fill="#c08c2a"/>'; }).join('') + '</svg>';
}
/* What each zone holds, drawn when an instrument is chosen. */
function padArt(kind) {
  const pad = $('musicPad');
  if (!pad || padArtKind === kind) return;
  padArtKind = kind;
  pad.querySelectorAll('.pd-x').forEach(e => e.remove());
  const zones = [...pad.querySelectorAll(':scope > i')];
  zones.forEach(z => { z.innerHTML = ''; z.classList.remove('down', 'hit', 'open'); });
  const each = f => zones.forEach(z => { z.innerHTML = f(Number(z.dataset.n)); });
  const extra = html => { const d = document.createElement('div'); d.className = 'pd-x'; d.innerHTML = html; pad.append(d); return d; };
  if (kind === 'drums') { extra(PAD_DEFS); extra(drumStands()).classList.add('dr-hw'); each(drumSvg); }
  else if (kind === 'marimba') each(() => '<b class="mb-tube"></b><b class="mb-bar"></b>');
  else if (kind === 'trumpet') {
    extra(PAD_DEFS + trumpetSvg());
    each(n => '<b class="tk">' + [1, 2, 3].map(v => '<u' + ((TP_FINGERS[n] || []).includes(v) ? ' class="on"' : '') + '></u>').join('') + '</b>');
    const m = document.createElement('button');
    m.type = 'button';
    m.className = 'pd-x tp-mute';
    m.textContent = 'Mute';
    m.setAttribute('aria-pressed', String(tpMute));
    m.addEventListener('click', e => { if (e.detail === 0) tpMuteSet(!tpMute); });
    pad.append(m);
  } else if (kind === 'clap') {
    const H = '\u270B';
    const T = [['\u{1F45F}', ''], ['\u{1F455}', '\u270A'], ['\u{1F9B5}', H], ['\u{1F64C}', '\u{1F64C}'], [H, H], ['\u{1FAF0}', '\u2728']];
    each(n => T[n] ? '<b class="a">' + T[n][0] + '</b><b class="b">' + T[n][1] + '</b>' : '');
    extra('<svg class="cr" viewBox="0 0 450 36" preserveAspectRatio="xMidYMax meet">' + Array.from({ length: 15 }, (x, i) => '<g transform="translate(' + i * 30 + ' 0)"><g><path class="arm" d="M7 26L3 8M23 26L27 8"/><circle cx="15" cy="15" r="6.5"/><path d="M3 36C3 25 8 23 15 23S27 25 27 36Z"/></g></g>').join('') + '</svg>');
  }
  if (kind === 'drums' || kind === 'clap') setTimeout(() => padWarm(kind), 60);
  tpPaint();
  clapPaint();
}
function tpMuteSet(on) {
  tpMute = !!on;
  const b = document.querySelector('.tp-mute');
  if (b) b.setAttribute('aria-pressed', String(tpMute));
  touchBuzz(0.5);
  tpPaint();
}
/* The valves for the newest key held, the bell while any is. */
function tpPaint(z) {
  const pad = $('musicPad'), art = pad && pad.querySelector('.tp-art');
  if (!art) return;
  const on = z && z.classList.contains('down') ? z : pad.querySelector('i.down');
  const f = on ? TP_FINGERS[Number(on.dataset.n)] || [] : [];
  art.querySelectorAll('.tp-v').forEach(v => v.classList.toggle('in', f.includes(Number(v.dataset.v))));
  art.classList.toggle('blow', !!on);
  art.classList.toggle('muted', tpMute);
}
/* The crowd: every hit warms it up, a pause lets it cool. It joins in on the
   next hits (level 1-3), and a full house roars, at most every 9 s. */
var clapHype = 0, clapAt = 0, clapRoarAt = 0, clapT = 0;
function clapNow() { return Math.max(0, clapHype - Math.max(0, Date.now() - clapAt - 500) / 4500); }
function clapPaint() {
  const h = clapNow();
  document.querySelectorAll('#musicPad .cr > g').forEach((g, i) => g.classList.toggle('in', h * 7.6 > Math.abs(i - 7)));
  clearTimeout(clapT);
  if (h > 0) clapT = setTimeout(clapPaint, 300);
}
function clapHit() {
  clapHype = Math.min(1, clapNow() + 0.085);
  clapAt = Date.now();
  clapPaint();
  const cr = document.querySelector('#musicPad .cr');
  if (cr) { cr.classList.remove('hop'); void cr.getBoundingClientRect(); cr.classList.add('hop'); }
  if (clapHype >= 1 && Date.now() - clapRoarAt > 9000) { clapRoarAt = Date.now(); setTimeout(clapRoar, 120); }
  return clapHype < 0.3 ? 0 : clapHype < 0.6 ? 1 : clapHype < 0.92 ? 2 : 3;
}
function clapRoar() {
  playInstrument('clap', 3, 'You', true, 4, { vel: 0.9 });
  if (anyLinkOpen()) sendAll({ t: 'note', k: 'clap', n: 3, s: 4, v: 0.9 });
  const pad = $('musicPad');
  if (!pad || !barMoves()) return;
  for (let i = 0; i < 22; i++) {
    const s = document.createElement('span');
    s.className = 'pd-conf';
    s.style.cssText = 'left:' + (4 + Math.random() * 92) + '%;background:' + ['#3ddfc6', '#ffd25a', '#ff9ad5', '#b68cff', '#8fe6ff'][i % 5] + ';--dx:' + Math.round(Math.random() * 60 - 30) + 'px;animation-delay:' + Math.round(Math.random() * 260) + 'ms';
    pad.append(s);
    setTimeout(() => s.remove(), 1700);
  }
}
/* Which finer sound a hit makes (undefined: the plain one). */
function padArtOf(z, kind, x, y) {
  if (kind === 'clap') return clapHit();
  if (kind !== 'drums') return undefined;
  const n = Number(z.dataset.n);
  if (n === 3) {
    const sk = z.querySelector('.skin'), r = sk && sk.getBoundingClientRect();
    if (r && r.width && y < r.bottom + 4 && Math.hypot((x - r.left - r.width / 2) / (r.width / 2), (y - r.top - r.height / 2) / (r.height / 2)) > 0.8) return 6;
  }
  return DRUM_ZONES[n][1];
}
function musicInsts() {
  const box = $('musicInsts'), pad = $('musicPad');
  if (!box) return;
  if (padKind() !== 'piano' && pianoPedal) pedalSet(false);
  pianoPaint();
  /* Drawn once, then only marked: every instrument is in sight, and a pick
     moves nothing (owner, 28 December). */
  if (!box.children.length) PING_KINDS.filter(k => k.id !== 'ping').forEach(k => {
    const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('span');
    b.type = 'button';
    b.className = 'mi-chip';
    b.dataset.k = k.id;
    b.setAttribute('role', 'radio');
    i.textContent = k.face || ''; i.setAttribute('aria-hidden', 'true');
    n.textContent = (k.name || k.id).replace(/^./, c => c.toUpperCase());
    b.append(i, n);
    b.onclick = () => { buzz(6); setPingKind(k.id); musicInsts(); };
    box.append(b);
  });
  [...box.children].forEach(b => { const on = b.dataset.k === padKind(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  /* Nothing chosen yet: the piano, not blank bars. */
  if (pad) { pad.dataset.kind = padKind(); padArt(padKind()); }
  if (pingKind !== 'guitar') guitarJam(false);
}

/* Data saver (owner, 1 December): the voice at about half the data (20 kbps
   while talking instead of up to 40), a little less clear; applied to every
   link at once, no reconnect. Show when on a phone call: a 📞 on your circle
   for the others while a phone call holds Girgir. Both off by default. */
function dataSaverOn() { return prefGet('girgir-datasaver', '0') === '1'; }
function prefSwitch(id, key, after) {
  const b = $(id);
  if (!b) return;
  b.setAttribute('aria-pressed', String(prefGet(key, '0') === '1'));
  b.onclick = () => {
    const on = prefGet(key, '0') !== '1';
    prefSet(key, on ? '1' : '0');
    b.setAttribute('aria-pressed', String(on));
    glog('setting', key + ' ' + (on ? 'on' : 'off'));
    if (after) after(on);
  };
}
prefSwitch('togData', 'girgir-datasaver', () => {
//#wifi
  if (typeof pc !== 'undefined' && pc) capBitrate(rangeBps());
//#cell
  if (typeof pc !== 'undefined' && pc) capBitrate();
//#both
  if (typeof extras !== 'undefined') extras.forEach(x => { if (x.pc) extraBitrate(x); });
});
prefSwitch('togFullCall', 'girgir-full-call');
prefSwitch('togShowCall', 'girgir-show-call', () => { if (typeof sendProfileSoon === 'function') sendProfileSoon(); });
if ($('togSaver')) {
  $('togSaver').setAttribute('aria-pressed', String(saverPref));
  $('togSaver').onclick = () => {
    saverPref = !saverPref;
    prefSet('girgir-saver', saverPref ? '1' : '0');
    $('togSaver').setAttribute('aria-pressed', String(saverPref));
    saverCheck();
  };
}
if ($('togClean')) {
  $('togClean').setAttribute('aria-pressed', String(cleanOn));
  $('togClean').onclick = () => {
    cleanOn = !cleanOn;
    prefSet('girgir-clean', cleanOn ? '1' : '0');
    $('togClean').setAttribute('aria-pressed', String(cleanOn));
    setCleanFilters();
  };
}
function healthCheck() {
  if (!channelUp || rebuilding) return;
  paintMicChip();
  micMend();
  /* Someone's sound stopped by the phone (another app, a phone call). */
  if (!document.hidden) voicesPlay();
  saverCheck();
  loadCheck();
  fxCheck();
  if (!actx || actx.state !== 'running') {
    audio();
    if (!engineDownSince) engineDownSince = Date.now();
    else if (Date.now() - engineDownSince > 3000 && audioRebuild('the phone stopped it')) engineDownSince = 0;
    return;
  }
  engineDownSince = 0;
  /* Someone talking whose level reads nothing at all: their level reader
     went dead (the voice itself is played by the phone, not the engine). */
  if (remoteLive && remoteAnalyser && remoteStream && deadAnalyser(remoteAnalyser)) {
    healthCheck.pDead = (healthCheck.pDead || 0) + 1;
    if (healthCheck.pDead >= 2) { healthCheck.pDead = 0; attachRemoteAnalyser(); soundLog('their level reader reconnected'); }
  } else healthCheck.pDead = 0;
  extras.forEach(x => {
    if (x.live && x.an && x.stream && deadAnalyser(x.an)) {
      x.deadN = (x.deadN || 0) + 1;
      if (x.deadN >= 2) { x.deadN = 0; x.srcStream = null; hubWire(); soundLog((x.name || 'someone') + '’s level reader reconnected'); }
    } else x.deadN = 0;
  });
  /* Talking with a voice on, sound going in but none coming out of the
     voice: rebuild the voice, then the engine. */
  if (live && !micDirect && micTap && micAnalyser && !deadAnalyser(micTap) && deadAnalyser(micAnalyser)) {
    healthCheck.vDead = (healthCheck.vDead || 0) + 1;
    if (healthCheck.vDead === 2) { setVoice(voice); soundLog('voice rewired'); }
    else if (healthCheck.vDead >= 4) { healthCheck.vDead = 0; audioRebuild('voice went silent'); }
  } else healthCheck.vDead = 0;
}
document.addEventListener('girgir:channel', ev => {
  clearInterval(healthTimer);
  if (ev.detail && ev.detail.up) healthTimer = setInterval(healthCheck, 2000);
});
/* A headset or Bluetooth coming or going changes the sound devices under
   the engine: rebuild it so nothing is left pointing at the old one. */
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
  let devT = 0;
  navigator.mediaDevices.addEventListener('devicechange', () => {
    clearTimeout(devT);
    devT = setTimeout(() => { if (channelUp) audioRebuild('sound devices changed'); }, 1500);
  });
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (channelUp && hiddenAt && Date.now() - hiddenAt > 60000) setTimeout(healthCheck, 800);
  hiddenAt = 0;
});
function paintHealth() {
  const h = $('soundHealth');
  if (!h) return;
  const engine = actx ? actx.state : 'not started';
  const mic = micOff ? 'off (you)' : micProblem === 'blocked' ? 'blocked' : micProblem ? 'would not open' : micYield ? 'lent to another app (back when it is done)' : micIsOpen() ? 'open' : 'free (opens when you talk)';
  const last = soundEvents[0];
  const ago = last ? Math.max(0, Math.round((Date.now() - last.at) / 60000)) : 0;
  h.textContent = 'Engine ' + engine + ' · microphone ' + mic + (micDirect ? ' · voices paused' : '') + ' · load ' + ['easy', 'busy', 'heavy'][loadLevel] +
    (last ? ' · last: ' + last.what + ' (' + (ago ? ago + ' min ago' : 'just now') + ')' : '');
  h.classList.toggle('warn', engine !== 'running' || !!micProblem || micDirect);
}
if ($('btnFixSound')) $('btnFixSound').onclick = () => {
  const ok = soundFix('by hand');
  paintHealth();
  toast(ok ? 'Sound rebuilt. Try talking again.' : 'Could not rebuild the sound here', 2500);
};

function paintEngine() {
  const n = $('engineNote');
  if (!n) return;
  n.hidden = !micDirect;
  if (micDirect) n.textContent = '\u26a0\ufe0f Voices paused: the phone stopped the sound engine (' + micGoDirectWhy + '). They come back next time you talk.';
}

function releaseHold() {
  if (mode !== 'open') setLive(false);
}

function setMode(m) {
  mode = m;
  save();
  document.querySelectorAll('.mode').forEach(b =>
    b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  if (typeof sendProfile === 'function' && channelUp) { sendProfile(); renderGroup(); }
  if (m === 'open') { openMuted = false; setLive(true); }
  else setLive(false);
  if (typeof sendProfileSoon === 'function') sendProfileSoon();
  updateTalk();
}

function updateTalk() {
  if (typeof paintClean === 'function') paintClean();
  ui.talk.classList.toggle('live', live);
  ui.talk.classList.toggle('muted', mode === 'open' && openMuted);
  if (window.girgirMuted) window.girgirMuted(mode === 'open' && openMuted);
  ui.liveBanner.hidden = !live;
  ui.brandDot.classList.toggle('tx', live);
  if (mode === 'open') ui.talkLabel.textContent = openMuted ? 'MUTED · TAP TO TALK' : 'HANDS-FREE · TAP TO MUTE';
  else if (mode === 'latch') ui.talkLabel.textContent = live ? 'LIVE — TAP TO STOP' : 'TAP TO TALK';
  else ui.talkLabel.textContent = live ? 'LIVE' : 'HOLD TO TALK';
  if (typeof updateBarMain === 'function') updateBarMain();
}

function updateStatus() {
  if (typeof replayWatch === 'function') { replayWatch(); segWatch(); }
  if (typeof stageTalk === 'function') stageTalk();
  const s = ui.statusText;
  s.classList.remove('tx', 'rx');
  if (live) { s.textContent = "YOU'RE LIVE"; s.classList.add('tx'); }
  else {
    const r = remoteTalkers();
    if (r.any) {
      if (r.who) {
        s.textContent = '';
        const b = document.createElement('bdi');
        b.textContent = clipText(r.who.toUpperCase(), 22);
        s.append(b, ' TALKING');
      } else s.textContent = 'THEY’RE TALKING';
      s.classList.add('rx');
//#cell
    } else if (house && !joinedExtras().length) {
      s.textContent = '';
      const b = document.createElement('bdi');
      const h = houseLoad();
      b.textContent = clipText(((h && h.name) || 'family').toUpperCase(), 22);
      s.append('WAITING FOR ', b);
//#both
    } else if (peerAway) {
      s.textContent = '';
      const b = document.createElement('bdi');
      b.textContent = clipText((peerName || 'THEY').toUpperCase(), 22);
      s.append(b, peerName ? ' IS IN ANOTHER APP' : '\u2019RE IN ANOTHER APP');
    } else s.textContent = '';
  }
}

