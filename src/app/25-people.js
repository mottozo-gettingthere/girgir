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
    mu: mode === 'open' && openMuted ? 1 : 0
  };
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
    mu: m.mu === 1 ? 1 : 0
  };
  renderGroup();
  if (personOpen() === id) personShow(id);
}
function circleBadges(d, p) {
  const prof = p.me ? myProfile() : profiles[p.id];
  d.dataset.name = p.name || '';
  if (typeof reactLive === 'function') reactLive(d, p.me ? 'me' : p.id);
  if (p.me) {
    d.classList.add('mine');
    d.addEventListener('click', e => { if (!e.target.closest('.pp-x')) openProfile(true); });
  } else {
    /* Double-tap someone's circle: their card. */
    d.addEventListener('click', e => {
      if (e.target.closest('.pp-x, .pp-rp')) return;
      if (Date.now() - Number(d.dataset.heldAt || 0) < 700) return;
      const t = Date.now();
      if (t - (d.tapAt || 0) < 380) { d.tapAt = 0; personShow(p.id); } else d.tapAt = t;
    });
    if (typeof reactBindCircle === 'function') reactBindCircle(d, p);
  }
  if (!prof) return;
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
  if (prof.mic === 'off') warn.push(['\u{1F399}\uFE0F', 'Microphone off']);
  if (prof.mic === 'err') warn.push(['\u26A0\uFE0F', 'Microphone not opening']);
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
function nudgeCircle(id, me) {
//#cell
  if (!me) phoneNudge(id);
//#both
  const d = me ? document.querySelector('#groupRow .pp.me') : document.querySelector('#groupRow .pp[data-id="' + id + '"]');
  if (!d) return;
  d.classList.remove('nudged');
  void d.offsetWidth;
  d.classList.add('nudged');
  const bell = document.createElement('span');
  bell.className = 'pp-bell';
  bell.textContent = '\u{1F514}';
  d.append(bell);
  setTimeout(() => { d.classList.remove('nudged'); bell.remove(); }, 900);
}
function openProfile(on) {
  const sh = $('profileSheet');
  if (!sh) return;
  sh.hidden = !on;
  if (!on) return;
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
  const face = mk('span', 'pc-face', (d.querySelector('.pp-face') || {}).textContent || '?');
  face.style.setProperty('--c', d.style.getPropertyValue('--c') || '#4fb6a3');
  if (prof.mood) face.append(mk('i', 'pc-mood', prof.mood));
  const talking = d.classList.contains('talking'), away = d.classList.contains('away');
  top.append(face, mk('span', 'pc-state ' + (talking ? 'talk' : away ? 'away' : ''), talking ? '\u{1F399}\uFE0F Talking now' : away ? '\u{1F4A4} Away' : '\u25CF Linked'));
  body.append(top);
  if (prof.status || !prof.bio) body.append(mk('p', 'pc-status' + (prof.status ? '' : ' empty'), prof.status ? '\u201C' + prof.status + '\u201D' : 'No status yet.'));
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
  sh.hidden = false;
}
if ($('profileSheet')) $('profileSheet').addEventListener('click', e => { if (e.target === $('profileSheet')) openProfile(false); });
if ($('btnYourCircle')) $('btnYourCircle').onclick = () => { openSheet(false); openProfile(true); };
[['togShowBatt', 'girgir-show-batt'], ['togShowNet', 'girgir-show-net']].forEach(([id, key]) => {
  if ($(id)) $(id).onclick = () => { prefSet(key, prefGet(key, '0') === '1' ? '0' : '1'); openProfile(true); renderGroup(); sendProfile(); };
});

