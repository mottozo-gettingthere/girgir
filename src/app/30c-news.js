//#both
/* ----- What's new (owner, 28 December: "a new mechanism for what's new ... get it from the
   commons") -----
   The Commons' what's-new kit (~/claude-commons/kits/whats-new) in GirGir's own code and
   colours. After a big update: a short tour with moving drawings, once. After a small one: a
   slim card. Someone new sees nothing. Every update stays readable in Settings, More.
   Getting the update itself stays with autoUpdate (12-messages.js) and native.js.

   For every release put an entry at the TOP: n and c are the two pages' versions (npm run
   check asks for it). Kinds: new, rework, fix, patch. `tour` only for big ones, 2 to 4
   slides: [drawing, title, one or two short sentences]. */
var NEWS = [
  { n: 126, c: 73, d: '2026-12-30', name: 'Like a real call', items: [
    ['new', 'Android: a call shows its time, Mute, speaker and Hang up in the phone\u2019s notifications, so you never have to open GirGir for them'],
    ['new', 'Android: texts show their words in the notification. Reply or call from there, even with GirGir closed'],
    ['new', 'Android: missed calls are counted per person, with Call back and Message'],
    ['new', 'Android: Settings, Alerts tells you if calls can ring this phone, what is in the way, and rings a test'],
    ['better', 'After a call, photo, film or voice note the camera, microphone and sound switch off, so the phone rests'],
    ['fix', 'Leaving GirGir while filming or recording no longer leaves the camera or microphone on'],
    ['fix', 'Android: hold the GirGir icon to call a friend works']
  ] },
  { n: 125, c: 72, d: '2026-12-30', name: 'Glass marbles', items: [
    ['new', 'Jakaroo: a new wooden board, glass marbles with a shape inside, and homes to match. Tap Marble to choose yours: flame, leaf, star, swirl, heart, moon, flower or bolt'],
    ['new', 'Jakaroo teams: every seat shows what you can do. Take a computer\u{2019}s seat, ask a friend to swap, or leave yours'],
    ['new', 'Jakaroo: cards fly and turn over, marbles roll, knock each other away and bounce home, with the sound of glass on wood'],
    ['new', 'Jakaroo: hold the board and it grows under your finger. The marble and where it goes light up. Slide to change your mind, let go to play'],
    ['new', 'Jakaroo: a tap between two close holes makes the board bigger first, and waits for your next tap'],
    ['new', 'Games: the speech bubble at the top turns the computers\u2019 reactions off or on, any time'],
    ['new', 'Energy saving: a quiet call rests and wakes at a touch or a voice. Settings, Data: Off, Auto or Max'],
    ['better', 'Calls with three or more people do much less work, so phones stay cooler']
  ] },
  { n: 124, c: 71, d: '2026-12-29', name: 'Right now', items: [
    ['rework', 'Back goes one step at a time and never ends a call without asking'],
    ['new', 'Go to the main page and keep talking: a green strip takes you back to the call'],
    ['new', 'A tab on Hold to talk shows the symbol of the latest text, photo, tune, Morse or game. Tap it to go there. You can answer a text without leaving the table'],
    ['new', 'React is the thin yellow strip on the edge of the screen, on every page of a call. Tap it to send the last one again. Hold it, slide to a favourite and let go'],
    ['new', 'Hold any reaction to make it a favourite'],
    ['new', 'Hold an avatar and pick Text: it starts with their @name, and it stands out on their phone'],
    ['rework', 'Notices are short bubbles under the avatar of whoever did it, with one key when there is something to do: Ping back, Reply, Call back'],
    ['better', 'Computer players use our reactions and Fun sounds, and answer yours'],
    ['better', 'The bottom bar shrinks to half its height while you type'],
    ['new', 'Show what you are doing: coffee, Turkish tea, music, a yo-yo. In Your circle, Status'],
    ['new', 'It shows in calls and at the game table, and clears by itself after 3 hours'],
    ['new', 'Carioca: hold a card and its set comes to your finger. Drag cards from the pack too'],
    ['new', 'Carioca: switches for more groups after laying down, and for swapping jokers'],
    ['new', 'Ludo, Jakaroo and Carioca: a turn timer. Pick the seconds before you start. When time runs out, the game plays for you'],
    ['fix', 'iPhone: the Speaker key switches between loudspeaker and ear on iOS 26 or later. It no longer turns the sound off'],
    ['rework', 'Carioca: players sit around the table'],
    ['fix', 'Join a friend\u{2019}s game in the same call, also in place of a computer'],
    ['fix', 'Hanging up stops the ringing on the other phone'],
    ['fix', 'Updates show up sooner, and no longer twice in a row']
  ] },
  { n: 123, c: 70, d: '2026-12-29', name: 'Jakaroo', items: [
    ['new', 'Jakaroo: cards and marbles, two against two. Computers fill the empty seats'],
    ['new', 'Tap a player before the start to switch teams'],
    ['new', 'Deck designs for Jakaroo and Carioca. They move when someone talks'],
    ['new', 'Carioca: put a joker on the left or right side of a run'],
    ['new', 'Carioca: your real card can take a joker\u{2019}s place in a run'],
    ['fix', 'Carioca: a joker on the table shows the card it stands for']
  ] },
  { n: 122, c: 69, d: '2026-12-29', name: 'Photos that arrive', items: [
    ['fix', 'Photos, videos and sound get through: if the call drops, they wait and carry on'],
    ['fix', 'Typing on iPhone: the box stays above the keyboard'],
    ['new', 'Send files too: PDF, Word, Excel and text, in Share'],
    ['new', 'Photos, videos and sound open inside GirGir, and so does the camera'],
    ['new', 'Play Ludo and Carioca with computer players. Pick their names and faces'],
    ['new', 'Hold a face in a call to send that person a reaction'],
    ['new', 'More real sounds: laugh, baby, dog, cat, goat, kiss and others'],
    ['new', 'Recorded pads can use your voice effects'],
    ['new', 'On iPhone and iPad, the app\u{2019}s calls show as real calls'],
    ['rework', 'Text is now inside Pulse: swipe down for Text, up to go back'],
    ['rework', 'SOS asks before it sends, and sends by itself after 30 seconds'],
    ['fix', 'Morse shows its messages again when you come from Music'],
    ['fix', 'Updates keep everything you made']
  ] },
  { n: 121, c: 68, d: '2026-12-28', name: 'Pulse mode', items: [
    ['rework', 'Call mode is now part of Pulse: its moving picture is called Wave'],
    ['new', 'One React button: send an emoji, a sound, or both together'],
    ['new', 'Carioca cards move: see them dealt, drawn, dropped and laid down'],
    ['rework', 'The drums stand on real stands'],
    ['rework', 'Pulse is cleaner. Voice notes are in Share, voice effects in Settings, Mic'],
    ['fix', 'The red SOS frame reaches past every edge of the screen']
  ] },
  { n: 120, c: 67, d: '2026-12-28', name: 'Make it yours', items: [
    ['new', 'Your own avatar: a face, radio, emoji, letter, Morse ring or photo, and a font for your name'],
    ['new', 'Pulse shows the call as a stream, a live tape or an equalizer'],
    ['new', 'Two quick keys in Pulse: one for a picture, one for a sound'],
    ['new', 'Share a recorded pad at any time, and keep what friends send'],
    ['new', 'Mute one person. Groups can have an admin, and people can vote someone out'],
    ['new', 'SOS details: blood type and more, filled in once in Settings'],
    ['rework', 'SOS now takes a 15 second hold, so nobody sends one by mistake'],
    ['rework', 'Carioca: drag the cards, and see how many the others hold'],
    ['fix', 'The microphone comes back after a phone call'],
    ['fix', 'Calls on iPhone recover after you use another app'],
    ['fix', 'What\u{2019}s my word: typing works again']
  ], tour: [
    ['avatar', 'Make your avatar', 'A face, a radio, an emoji or your photo. In a call, tap your own circle.'],
    ['react', 'React in one tap', 'Tap the yellow strip on the edge of the screen. Hold it for your favourites.'],
    ['sound', 'Share your sounds', 'Record up to 3 seconds in Music, then share it. It can wait for your next call.'],
    ['sos', 'A safer SOS', 'Hold Ping for 15 seconds. Red closes in from the edges. Let go to stop.']
  ] },
  { n: 119, c: 66, d: '2026-12-28', name: 'Small fixes', items: [
    ['fix', 'Alerts in Settings is never empty'],
    ['fix', 'The iPhone steps for the Home Screen fit your iOS']
  ] },
  { n: 118, c: 65, d: '2026-12-28', name: 'Camera fix', items: [
    ['fix', 'The camera turns off when you close the code scanner early']
  ] },
  { n: 117, c: 64, d: '2026-12-28', name: 'Easier on iPhone', items: [
    ['new', 'Add a friend with a QR code'],
    ['rework', 'On iPhone, GirGir lives on the Home Screen'],
    ['rework', 'Hang up with a short slide'],
    ['patch', 'The website updates by itself']
  ] },
  { n: 116, c: 63, d: '2026-12-27', name: 'Table games', items: [
    ['new', 'What\u{2019}s my word, Ludo and Carioca'],
    ['rework', 'Share and Settings open the same way'],
    ['patch', 'Claps sound like real hands']
  ] },
  { n: 115, c: 62, d: '2026-12-27', name: 'One look', items: [
    ['rework', 'Both start pages share one design, with the bar at the bottom']
  ] },
  { n: 114, c: 61, d: '2026-12-27', name: 'Faster calls', items: [
    ['fix', 'Calls connect sooner'],
    ['fix', 'End always ends the call on both phones'],
    ['patch', 'A better layout on iPad']
  ] },
  { n: 113, c: 60, d: '2026-12-27', name: 'Music and Trivia', items: [
    ['new', 'Trivia: a full game, with questions that never repeat'],
    ['new', 'Instruments that look and play more like the real ones'],
    ['rework', 'A new call bar'],
    ['rework', 'A simpler loop page']
  ] }
];
var NEWS_KEY = 'girgir-news', NEWS_ASKED = 'girgir-news-asked', NEWS_KINDS = { new: 'New', rework: 'Better', fix: 'Fixed', patch: 'Polish' };
function newsVer(u) {
//#wifi
  return u.n;
//#cell
  return u.c;
//#both
}

/* The drawings: 320 x 240, no words. Only the slide on show moves (27-news.css). */
var newsTick = '<path class="nq-tick" d="M-5 .5l3.4 3.4 7-7.2"/>';
var newsFace = (x, y, r, c) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (r / 24) + ')"><circle r="24" fill="' + c + '"/><circle cx="-8" cy="-4" r="3" class="nq-ink"/><circle cx="8" cy="-4" r="3" class="nq-ink"/><path d="M-9 6q9 9 18 0" class="nq-smile"/></g>';
var newsTip = '<g class="nq-finger"><circle class="nq-ring" r="16"/><circle class="nq-tip" r="12"/></g>';
var NEWS_ART = {
  avatar: () => '<svg viewBox="0 0 320 240" class="n-avatar"><circle class="nq-halo" cx="160" cy="98" r="72"/>' +
    '<g class="nq-v nq-v0">' + newsFace(160, 98, 58, 'var(--mint)') + '</g>' +
    '<g class="nq-v nq-v1"><circle cx="160" cy="98" r="58" fill="var(--amber)"/><path class="nq-line" d="M178 66l10-20"/><rect class="nq-ink" x="130" y="70" width="60" height="58" rx="10"/><path class="nq-grille" d="M140 84h22M140 94h22M140 104h22"/><circle cx="176" cy="94" r="7" fill="var(--amber)"/></g>' +
    '<g class="nq-v nq-v2"><circle cx="160" cy="98" r="58" fill="var(--violet)"/><path fill="var(--sun)" d="M160 62l10.6 22.4 24.6 3.2-18 17 4.6 24.4-21.8-12-21.8 12 4.6-24.4-18-17 24.6-3.2z"/></g>' +
    '<g class="nq-v nq-v3"><circle cx="160" cy="98" r="40" fill="var(--sky)"/><circle class="nq-morse" cx="160" cy="98" r="54"/></g>' +
    [0, 1, 2, 3].map(i => '<g class="nq-pick nq-k' + i + '" transform="translate(' + (91 + i * 46) + ' 202)"><rect x="-17" y="-17" width="34" height="34" rx="11"/><circle r="9" fill="var(--' + ['mint', 'amber', 'violet', 'sky'][i] + ')"/></g>').join('') + newsTip + '</svg>',
  react: () => '<svg viewBox="0 0 320 240" class="n-react"><rect class="nq-panel" x="34" y="26" width="252" height="92" rx="20"/>' +
    '<g class="nq-waves">' + [34, 42, 50].map((r, i) => '<circle class="nq-w nq-w' + i + '" cx="110" cy="72" r="' + r + '"/>').join('') + '</g>' + newsFace(110, 72, 27, 'var(--orange)') + newsFace(210, 72, 27, 'var(--mint)') +
    '<g class="nq-heart"><path d="M0 12C-22-3-13-19 0-8 13-19 22-3 0 12z"/></g>' +
    '<g class="nq-key nq-key0"><rect x="70" y="160" width="80" height="54" rx="15"/><path class="nq-hk" d="M110 199c-20-13-12-28 0-18 12-10 20 5 0 18z"/></g>' +
    '<g class="nq-key nq-key1"><rect x="170" y="160" width="80" height="54" rx="15"/><path class="nq-sk" d="M196 182h7l9-8v26l-9-8h-7zM219 180q6 7 0 14M225 175q10 12 0 24"/></g>' + newsTip + '</svg>',
  sound: () => '<svg viewBox="0 0 320 240" class="n-sound"><path class="nq-path" d="M122 120H206"/>' +
    '<g class="nq-pad"><rect x="30" y="74" width="92" height="92" rx="20"/>' + [14, 34, 52, 28, 44, 18].map((h, i) => '<rect class="nq-bar nq-b' + i + '" x="' + (46 + i * 11) + '" y="' + (120 - h / 2) + '" width="6" height="' + h + '" rx="3"/>').join('') + '</g>' +
    newsFace(246, 120, 38, 'var(--sky)') + '<g class="nq-note"><circle r="17"/><path d="M-4 7V-8l9-2v14"/><circle class="nq-nh" cx="-6.500" cy="7" r="3.200"/><circle class="nq-nh" cx="2.500" cy="4.500" r="3.200"/></g>' +
    '<g transform="translate(274 90)"><g class="nq-got"><circle r="13"/>' + newsTick + '</g></g></svg>',
  sos: () => '<svg viewBox="0 0 320 240" class="n-sos"><defs><clipPath id="nqPh"><rect x="104" y="14" width="112" height="212" rx="20"/></clipPath></defs><rect class="nq-panel" x="104" y="14" width="112" height="212" rx="20"/>' +
    '<g clip-path="url(#nqPh)"><rect class="nq-e nq-et" x="104" y="14" width="112" height="106"/><rect class="nq-e nq-eb" x="104" y="120" width="112" height="106"/><rect class="nq-e nq-el" x="104" y="14" width="56" height="212"/><rect class="nq-e nq-er" x="160" y="14" width="56" height="212"/></g>' +
    '<g class="nq-count" transform="translate(160 104)"><circle class="nq-ct" r="27"/><circle class="nq-cf" r="27" pathLength="100" transform="rotate(-90)"/><path class="nq-siren" d="M-9 8V1a9 9 0 0 1 18 0v7M-13 8h26v6h-26zM0-14v-5M-13-9l-4-4M13-9l4-4"/></g>' +
    '<rect class="nq-ping" x="136" y="176" width="48" height="34" rx="12"/>' + newsTip + '</svg>'
};

/* A row of slides that follows the finger; a flick's speed carries into the settle. */
function newsPager(view, track, count, onAt) {
  const wide = () => view.clientWidth || 1, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = wide(), at = 0, pos = 0, raf = 0, drag = null, near = 0;
  const put = p => {
    pos = p;
    track.style.transform = 'translate3d(' + p + 'px,0,0)';
    const n = Math.max(0, Math.min(count - 1, Math.round(-p / w)));
    if (n !== near) { near = n; onAt(n); }
  };
  const go = (i, v) => {
    at = Math.max(0, Math.min(count - 1, i));
    cancelAnimationFrame(raf);
    const to = -at * w;
    if (still) { put(to); return; }
    let x = pos, vel = v || 0, last = performance.now();
    const step = now => {
      const dt = Math.min(0.032, (now - last) / 1000) / 4;
      last = now;
      for (let k = 0; k < 4; k++) { vel += (-220 * (x - to) - 26 * vel) * dt; x += vel * dt; }
      if (Math.abs(vel) < 2 && Math.abs(x - to) < 0.3) { put(to); return; }
      put(x);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  view.addEventListener('pointerdown', e => {
    if (e.button || drag) return;
    cancelAnimationFrame(raf);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos, way: '', s: [[e.clientX, performance.now()]] };
  });
  view.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
    if (!drag.way && Math.hypot(dx, dy) > 6) {
      drag.way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.way === 'x') try { view.setPointerCapture(drag.id); } catch (err) { /* already lifted */ }
    }
    drag.s.push([e.clientX, now]);
    while (now - drag.s[0][1] > 100) drag.s.shift();
    if (drag.way !== 'x') return;
    e.preventDefault();
    const min = -(count - 1) * w, soft = d => (1 - 1 / (Math.abs(d) * 0.55 / (w * 0.35) + 1)) * w * 0.35 * Math.sign(d);
    let p = drag.from + dx;
    if (p > 0) p = soft(p); else if (p < min) p = min + soft(p - min);
    put(p);
  }, { passive: false });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag, a = d.s[0], b = d.s[d.s.length - 1], v = b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) * 1000 : 0;
    drag = null;
    if (d.way !== 'x') { go(at); return; }
    const from = Math.round(-d.from / w);
    go(Math.max(from - 1, Math.min(from + 1, Math.round(-(pos + v * 0.22) / w))), v);
  };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  const ro = new ResizeObserver(() => { w = wide(); cancelAnimationFrame(raf); put(-at * w); });
  ro.observe(view);
  return { go, at: () => at, end() { ro.disconnect(); cancelAnimationFrame(raf); } };
}

/* The tour: one window of one size; Next never moves. */
var newsTour = null;
function newsTourClose() { if (!newsTour) return false; newsTour(); return true; }
/* A call coming in or going on goes first. */
function newsInCall() {
  let on = channelUp;
//#cell
  on = on || !!ringIn || !!ringOut || !!phone;
//#both
  return on;
}
function newsTourOpen(slides) {
  slides = (slides || []).filter(s => NEWS_ART[s[0]]);
  if (!slides.length || newsTour) return false;
  const n = slides.length, was = document.activeElement, root = document.createElement('div'), free = !newsInCall();
  root.className = 'wn-tour';
  root.innerHTML = '<div class="wn-dim"></div><div class="wn-box" tabindex="-1" role="dialog" aria-modal="true" aria-label="What\u{2019}s new">' +
    '<div class="wn-head"><b>What\u{2019}s new</b><button type="button" class="wn-x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="wn-view"><div class="wn-track">' + slides.map(s => '<section class="wn-slide" role="group"><div class="wn-art" aria-hidden="true">' + NEWS_ART[s[0]]() + '</div><div class="wn-text"><h3></h3><p></p></div></section>').join('') + '</div></div>' +
    '<div class="wn-foot"><button type="button" class="wn-prev" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><div class="wn-dots" aria-hidden="true">' + slides.map(() => '<i></i>').join('') + '</div>' +
    '<button type="button" class="wn-next"></button></div><p class="wn-live" aria-live="polite"></p></div>';
  const q = s => root.querySelector(s), secs = [...root.querySelectorAll('.wn-slide')], dots = [...root.querySelectorAll('.wn-dots i')];
  secs.forEach((s, i) => { s.setAttribute('aria-label', (i + 1) + ' of ' + n); s.querySelector('h3').textContent = slides[i][1]; s.querySelector('p').textContent = slides[i][2]; });
  const show = i => {
    secs.forEach((s, j) => { s.classList.toggle('on', j === i); s.setAttribute('aria-hidden', String(j !== i)); });
    dots.forEach((d, j) => d.classList.toggle('on', j === i));
    q('.wn-prev').classList.toggle('off', !i);
    q('.wn-next').textContent = i === n - 1 ? 'Got it' : 'Next';
  };
  document.body.append(root);
  show(0);
  const pg = newsPager(q('.wn-view'), q('.wn-track'), n, i => { show(i); q('.wn-live').textContent = (i + 1) + ' of ' + n + ': ' + slides[i][1]; buzz(6); });
  const watch = setInterval(() => { if (free && newsInCall()) close(); }, 400);
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pg.go(pg.at() + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Tab') {
      const b = [...root.querySelectorAll('button:not(.off)')], i = b.indexOf(document.activeElement);
      e.preventDefault();
      b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
    }
  };
  function close() {
    if (newsTour !== close) return;
    newsTour = null;
    clearInterval(watch);
    pg.end();
    removeEventListener('keydown', key, true);
    root.classList.remove('in');
    setTimeout(() => root.remove(), 260);
    if (was && was.focus) was.focus({ preventScroll: true });
  }
  newsTour = close;
  addEventListener('keydown', key, true);
  q('.wn-prev').onclick = () => pg.go(pg.at() - 1);
  q('.wn-next').onclick = () => { if (pg.at() === n - 1) { buzz(10); close(); } else pg.go(pg.at() + 1); };
  q('.wn-x').onclick = q('.wn-dim').onclick = close;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.classList.add('in');
    q('.wn-box').focus({ preventScroll: true });
    if (n > 1) setTimeout(() => root.classList.add('peek'), 700);
  }));
  return true;
}

/* Every update, newest first (Settings, More). */
function newsOpen() {
  let w = $('newsSheet');
  if (!w) {
    w = document.createElement('div');
    w.className = 'sheet';
    w.id = 'newsSheet';
    w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="What\u{2019}s new"><div class="sheet-head"><h2>What\u{2019}s new</h2><button class="icon-btn" aria-label="Close">\u{D7}</button></div></div>';
    w.querySelector('.icon-btn').onclick = () => { w.hidden = true; };
    w.onclick = e => { if (e.target === w) w.hidden = true; };
    const card = w.querySelector('.sheet-card');
    NEWS.forEach((u, i) => {
      const s = document.createElement('section'), h = document.createElement('h3'), m = document.createElement('small'), ul = document.createElement('ul');
      s.className = 'wn-up' + (i ? '' : ' now');
      h.textContent = u.name;
      const [y, mo, d] = u.d.split('-');
      m.textContent = verText(newsVer(u)) + ' \u{B7} ' + new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, mo - 1, d));
      u.items.forEach(([k, t]) => {
        const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('span');
        b.className = 'wn-k k-' + k; b.textContent = NEWS_KINDS[k]; p.textContent = t;
        li.append(b, p); ul.append(li);
      });
      s.append(h, m, ul);
      if (u.tour) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn wn-how'; b.textContent = 'See how it works';
        b.onclick = () => { buzz(10); newsTourOpen(u.tour); };
        s.append(b);
      }
      card.append(s);
    });
    document.body.append(w);
  }
  w.hidden = false;
  w.querySelector('.sheet-card').scrollTop = 0;
}

/* Right after an update. `s` is the last version whose news was shown. GirGir had no such
   mark before 1.20: a phone that already has a name, friends or groups counts as 1.19,
   a phone with nothing is someone new. */
(function newsInit() {
  const card = document.querySelector('#sheet .sheet-card');
  if (card) {
    const b = document.createElement('button');
    b.className = 'btn your-circle';
    b.id = 'btnNews';
    b.textContent = '\u{2728} What\u{2019}s new';
    b.onclick = newsOpen;
    card.append(b);
  }
  const now = NEWS[0].n;
  let seen = Number(prefGet(NEWS_KEY, '')) || 0;
  if (!seen) {
    const had = ['girgir-name', 'girgir-tour', 'girgir5g-groups', 'girgir5g-house'].some(k => prefGet(k, ''));
    seen = had ? 119 : now;
    prefSet(NEWS_KEY, String(seen));
  }
  let asked = false;
  try { asked = sessionStorage.getItem(NEWS_ASKED) === '1'; sessionStorage.removeItem(NEWS_ASKED); } catch (e) { /* no storage */ }
  if (seen >= now) return;
  const missed = NEWS.filter(u => u.n > seen), slides = [].concat(...missed.map(u => u.tour || [])).slice(0, 6);
  const tell = () => {
    /* The other page may have shown it meanwhile. */
    if ((Number(prefGet(NEWS_KEY, '')) || 0) >= now) return;
//#cell
    if (onAppleWeb()) return;
//#both
    if (newsTour || agreeUp() || !agreed() || newsInCall() || !quietNow()) { setTimeout(tell, 1500); return; }
    /* Marked when it is shown, so closing GirGir too early loses nothing. */
    prefSet(NEWS_KEY, String(now));
    glog('app', 'what is new shown, ' + verText(newsVer(NEWS[0])));
    if (slides.length) newsTourOpen(slides);
    else if (asked) newsOpen();
    else timedCard('GirGir is updated', NEWS[0].name, [{ label: 'What\u{2019}s new', value: 'see', primary: true }], 9000, 'no', true).then(v => { if (v === 'see') newsOpen(); });
  };
  setTimeout(tell, asked ? 300 : 1500);
})();
