/* ----- Games in Pulse -----
   Whoever starts a game is its host: their phone asks, keeps the time and
   the score, and moves everyone on. Two games:
   - Quiz buzzer: everyone gets a big BUZZ; the first buzz the host receives
     wins (gbuzz / gbz / gbzwin).
   - Trivia (owner, 27 December: a full trivia game, never the same question
     twice, fun from start to winner). Three ways to play: race (fast right
     answers are worth more, the last question counts double), board (pick a
     topic and a value in turns, your own pick counts double) and hearts
     (three lives, the last one standing wins). One show on every phone:
     3-2-1 -> topic card -> question -> reveal -> leaderboard -> ... ->
     podium, all by itself; the host can pause or skip.
   The questions are in vendor/trivia.js (loaded when Games opens). Each
   phone keeps the keys of every question it was ever shown
   (girgir-trivia-seen) and tells the host at the start (ghi), so nobody in
   the call gets one they had before, in any call.
   Messages: gset (a game starts), ghi (I'm in + my seen keys), gro (who is
   in), gpick / gtile (the board), gq / gans / gres (a question; phones on
   1.12 and older understand these three), gpz (paused), gover, gend. All
   relayed in a Wi-Fi hub. */
const GAME_TYPES = new Set(['gbuzz', 'gbz', 'gbzwin', 'gq', 'gans', 'gres', 'gend', 'gset', 'ghi', 'gro', 'gpick', 'gtile', 'gpz', 'gover', 'tg']);
const GM_LOBBY_MS = 4300, GM_INTRO_MS = 1500, GM_SHOWN_MS = 3000, GM_RANK_MS = 3600, GM_PICK_MS = 15000, GM_SECS = 15;
const GM_MODES = {
  race: { icon: '\u{1F3C1}', name: 'Race', tip: 'Fast and right wins', c: '#ff5fa2' },
  board: { icon: '\u{1F3AF}', name: 'Board', tip: 'Pick topics in turns', c: '#6aa8ff' },
  hearts: { icon: '\u2764\uFE0F', name: 'Hearts', tip: 'Three lives each', c: '#ff8a4c' }
};
const GM_LEVELS = ['\u{1F3B2} Mixed', '\u{1F642} Easy', '\u{1F914} Medium', '\u{1F525} Hard'];
const GM_COLORS = ['#ff5fa2', '#6aa8ff', '#f2a93b', '#9be15d', '#b68cff', '#3ddcc4', '#ff8a4c', '#ffd98a'];
var game = null, gameScores = {}, gameSeen = null, gameLeft = '', gameLib = null, gameT = 0, gameWd = 0, gameTick = 0, gameStepT = 0;
const gameId = Math.random().toString(36).slice(2, 10);
function gameMe() { return myName || 'Me'; }
function gamePlayers() { return 1 + (primaryUp() ? 1 : 0) + joinedExtras().length; }
function gameSend(m) { if (anyLinkOpen()) sendAll(m); }
function gmk(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function gmBtn(cls, text, fn) { const b = gmk('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }

/* ---- what this phone has seen ---- */
function gameSeenLoad() {
  if (gameSeen) return gameSeen;
  gameSeen = { b: new Set(), e: new Set() };
  try {
    const o = JSON.parse(prefGet('girgir-trivia-seen', '{}')) || {};
    ['b', 'e'].forEach(k => gameKeys(o[k]).forEach(x => gameSeen[k].add(x)));
  } catch (e) {}
  return gameSeen;
}
function gameKeys(s) { return typeof s === 'string' && s.length <= 60000 && /^[\w-]*$/.test(s) ? s.match(/.{4}/g) || [] : []; }
function gameSaw(k, endless) {
  if (typeof k !== 'string' || !/^[\w-]{4}$/.test(k)) return;
  const s = gameSeenLoad(), set = endless ? s.e : s.b;
  if (set.has(k)) return;
  set.add(k);
  /* The endless kind is picked from millions: the last 4000 are plenty. */
  if (s.e.size > 4000) s.e = new Set([...s.e].slice(-3500));
  prefSet('girgir-trivia-seen', JSON.stringify({ b: [...s.b].join(''), e: [...s.e].join('') }));
}
function gameSeenText() { const s = gameSeenLoad(); return [...s.b].join('') + [...s.e].slice(-1500).join(''); }
function gameLoad() {
  if (window.GirGirTrivia) return Promise.resolve(window.GirGirTrivia);
  if (gameLib) return gameLib;
  gameLib = new Promise((ok, no) => {
    const qr = document.querySelector('script[src*="vendor/qrcode.js"]');
    const s = document.createElement('script');
    s.src = (qr ? qr.getAttribute('src').split('?')[0] : 'vendor/qrcode.js').replace('qrcode.js', 'trivia.js');
    s.onload = () => window.GirGirTrivia ? ok(window.GirGirTrivia) : no(new Error('empty'));
    s.onerror = () => { gameLib = null; s.remove(); no(new Error('not loaded')); };
    document.head.append(s);
  });
  return gameLib;
}
/* ----- Table games (owner, 28 December): What's my word?, Ludo, Carioca -----
   All of it is in vendor/tablegames.js, loaded like the questions; this is
   what it borrows from GirGir. `game.kind` is 'tg' while a table is open. */
var tableLib = null, tables = null;
function tableLoad() {
  if (tables) return Promise.resolve(tables);
  if (tableLib) return tableLib;
  tableLib = new Promise((ok, no) => {
    const qr = document.querySelector('script[src*="vendor/qrcode.js"]'), s = document.createElement('script');
    s.src = (qr ? qr.getAttribute('src').split('?')[0] : 'vendor/qrcode.js').replace('qrcode.js', 'tablegames.js');
    s.onload = () => {
      if (!window.GirGirTables) return no(new Error('empty'));
      if (!tables) tables = window.GirGirTables.create({
        id: gameId, me: gameMe, send: gameSend, clean: x => clipText(cleanText(x), 24, 96).trim(), box: () => $('gameBox'),
        sound: gameSound, feel: gameFeel, toast, show: gameShow, redraw: gameRender, confetti: gameConfetti,
        state: o => {
          if (!o) { if (game && game.kind === 'tg') game = null; gameRender(); return; }
          if (!game || game.kind !== 'tg') { gameClear(); game = { kind: 'tg', host: false, hostName: '', phase: 'lobby', P: new Map(), step: 0 }; }
          if (o.host !== undefined) game.host = o.host;
          if (o.name) game.hostName = o.name;
          if (o.ph) game.phase = o.ph;
        },
        pref: (k, d) => { try { return JSON.parse(prefGet(k, '')) || d; } catch (e) { return d; } },
        set: (k, v) => prefSet(k, JSON.stringify(v))
      });
      ok(tables);
    };
    s.onerror = () => { tableLib = null; s.remove(); no(new Error('not loaded')); };
    document.head.append(s);
  });
  return tableLib;
}
/* The row that picks the game, on top of every setup page. */
const TABLE_PICK = [['trivia', '\u{1F9E0}', 'Trivia', '#ff5fa2'], ['word', '\u{1F92B}', 'My word', '#b68cff'], ['ludo', '\u{1F3B2}', 'Ludo', '#ff6b6b'], ['carioca', '\u{1F0CF}', 'Carioca', '#4fd08a']];
function tablePick(box) {
  let at = prefGet('girgir-game', 'trivia');
  if (!TABLE_PICK.some(x => x[0] === at)) at = 'trivia';
  const row = gmk('div', 'tg-pick');
  TABLE_PICK.forEach(([id, ic, name, c]) => {
    const b = gmBtn('', '', () => { prefSet('girgir-game', id); gameFeel(8); gameSound('go'); gameRender(); });
    b.style.setProperty('--c', c); b.setAttribute('aria-pressed', String(id === at));
    b.append(gmk('i', '', ic), gmk('span', '', name));
    row.append(b);
  });
  box.append(row);
  return at;
}
function gamePrefs() {
  let o = {};
  try { o = JSON.parse(prefGet('girgir-trivia', '{}')) || {}; } catch (e) {}
  return { m: GM_MODES[o.m] ? o.m : 'race', l: [0, 1, 2, 3].includes(o.l) ? o.l : 0, of: [10, 15, 25].includes(o.of) ? o.of : 10, tp: Array.isArray(o.tp) ? o.tp.filter(x => typeof x === 'string').slice(0, 10) : [], snd: o.snd !== 0 };
}
function gamePref(ch) { prefSet('girgir-trivia', JSON.stringify(Object.assign(gamePrefs(), ch))); }

/* ---- sounds: short, quiet enough to talk over, made here ---- */
function gameSound(kind, n) {
  if (!gamePrefs().snd) return;
  const ctx = typeof musAudio === 'function' ? musAudio() : null;
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const tone = (type, f, at, dur, amp, to) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t + at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + dur);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(amp, t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
  };
  const swish = (at, dur, amp, a, b) => {
    if (!musNoiseBuf) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = musNoiseBuf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(a, t + at); f.frequency.exponentialRampToValueAtTime(b, t + at + dur);
    g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(amp, t + at + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    s.connect(f).connect(g).connect(ctx.destination); s.start(t + at); s.stop(t + at + dur + 0.02);
  };
  /* Paper: a burst of noise with a hard start. `body` is the table under it. */
  const paper = (at, f0, dur, amp, body) => {
    if (musNoiseBuf) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = musNoiseBuf; f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(amp, t + at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      s.connect(f).connect(g).connect(ctx.destination); s.start(t + at, Math.random()); s.stop(t + at + dur + 0.02);
    }
    if (body) tone('sine', 170, at, 0.07, body, 80);
  };
  const vary = 0.9 + Math.random() * 0.2;
  /* The cards of vendor/tablegames.js. */
  if (kind === 'slide') swish(0, 0.17, 0.42, 1500 * vary, 4200 * vary);
  else if (kind === 'flip') { paper(0, 3400 * vary, 0.035, 0.34); paper(0.045, 2100 * vary, 0.05, 0.22); }
  else if (kind === 'slap') { paper(0, 2300 * vary, 0.06, n ? 0.2 : 0.4, n ? 0.12 : 0.26); }
  else if (kind === 'tap') paper(0, 1700 * vary, 0.04, 0.24, 0.12);
  else if (kind === 'deal1') { swish(0, 0.09, 0.2, 2400 * vary, 5200 * vary); paper(0.3, 2600 * vary, 0.035, 0.26, 0.07); }
  else if (kind === 'fan') for (let i = 0; i < Math.min(12, n || 6); i++) paper(i * 0.045, (2400 + i * 160) * vary, 0.03, 0.15);
  else if (kind === 'riffle') { for (let i = 0; i < 20; i++) paper(0.36 * Math.pow(i / 20, 0.8), 2500 + (i % 2) * 900 + i * 40, 0.022, 0.06 + i * 0.005); paper(0.4, 1500, 0.07, 0.26, 0.18); }
  else if (kind === 'turn') { tone('triangle', 587, 0.16, 0.12, 0.13); tone('triangle', 880, 0.28, 0.22, 0.13); }
  else if (kind === 'buzz') { tone('triangle', 196, 0, 0.28, 0.32); tone('triangle', 147, 0.05, 0.26, 0.28); }
  else if (kind === 'win') { tone('triangle', 784, 0, 0.12, 0.2); tone('triangle', 1047, 0.12, 0.2, 0.2); }
  else if (kind === 'go') tone('triangle', 660, 0, 0.08, 0.15);
  else if (kind === 'join') tone('sine', 520 + 90 * (n || 0), 0, 0.12, 0.14, 780 + 90 * (n || 0));
  else if (kind === 'count') { tone('square', 440, 0, 0.09, 0.07); tone('sine', 220, 0, 0.16, 0.2); }
  else if (kind === 'start') { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, i * 0.05, 0.32, 0.14)); swish(0, 0.4, 0.12, 500, 5000); }
  else if (kind === 'card') { swish(0, 0.32, 0.14, 700, 3600); tone('sine', 392, 0.18, 0.2, 0.12); tone('sine', 587, 0.26, 0.24, 0.12); }
  else if (kind === 'deal') for (let i = 0; i < 4; i++) tone('triangle', 520 + i * 70, i * 0.07, 0.06, 0.08);
  else if (kind === 'lock') { tone('square', 180, 0, 0.05, 0.08); tone('sine', 360, 0.03, 0.09, 0.16); }
  else if (kind === 'tick') tone('square', n <= 3 ? 1180 : 900, 0, 0.035, n <= 3 ? 0.07 : 0.045);
  else if (kind === 'drum') for (let i = 0; i < 9; i++) tone('triangle', 120 + i * 8, i * 0.055, 0.06, 0.07 + i * 0.012, 80);
  else if (kind === 'right') { const up = Math.min(6, n || 0); [0, 4, 7, 12].forEach((s, i) => tone('triangle', 523 * Math.pow(2, (s + up) / 12), i * 0.075, 0.24, 0.17)); }
  else if (kind === 'wrong') { tone('sawtooth', 233, 0, 0.16, 0.07, 208); tone('sawtooth', 175, 0.17, 0.32, 0.08, 130); }
  else if (kind === 'up') { swish(0, 0.25, 0.08, 900, 4200); tone('triangle', 698, 0.1, 0.12, 0.12); tone('triangle', 932, 0.18, 0.16, 0.12); }
  else if (kind === 'score') for (let i = 0; i < 7; i++) tone('sine', 700 + i * 55, i * 0.07, 0.04, 0.05);
  else if (kind === 'third') tone('triangle', 392, 0, 0.3, 0.16);
  else if (kind === 'second') { tone('triangle', 523, 0, 0.3, 0.16); tone('triangle', 659, 0, 0.3, 0.1); }
  else if (kind === 'first') {
    [[523, 0], [523, 0.13], [523, 0.26], [698, 0.39], [880, 0.6], [784, 0.75], [1047, 0.9]].forEach(([f, a], i) => { tone('triangle', f, a, i === 6 ? 0.9 : 0.16, 0.18); tone('sine', f / 2, a, i === 6 ? 0.9 : 0.16, 0.12); });
    if (typeof funPlay === 'function') setTimeout(() => { if (game && game.phase === 'over') funPlay('clap'); }, 900);
  }
}
/* Felt too; follows Settings -> Vibration. */
function gameFeel(p) { if (document.visibilityState === 'visible') buzz(p); }

/* ---- the quiz buzzer ---- */
function gameStartBuzz() {
  gameClear();
  game = { kind: 'buzz', id: Math.random().toString(36).slice(2, 9), host: true, hostName: gameMe(), phase: 'open', mine: false, win: '' };
  gameSend({ t: 'gbuzz', id: game.id, host: gameMe() });
  gameSound('go');
  gameShow();
}
function gameBuzz() {
  if (!game || game.kind !== 'buzz' || game.phase !== 'open' || game.mine) return;
  game.mine = true;
  gameFeel(25);
  gameSound('buzz');
  if (game.host) gameTakeBuzz(gameMe());
  else gameSend({ t: 'gbz', id: game.id, who: gameMe() });
  gameRender();
}
function gameTakeBuzz(who) {
  if (!game || !game.host || game.kind !== 'buzz' || game.phase !== 'open') return;
  game.phase = 'won'; game.win = who;
  gameScores[who] = (gameScores[who] || 0) + 1;
  gameSend({ t: 'gbzwin', id: game.id, who, scores: gameScores });
  gameSound('win');
  gameRender();
}

/* ---- trivia: the host's side ---- */
function gameClear() { clearTimeout(gameT); clearTimeout(gameWd); clearTimeout(gameStepT); clearInterval(gameTick); }
function gameNew(o) {
  return Object.assign({ kind: 'trivia', phase: 'lobby', n: 0, P: new Map(), done: new Set(), pick: -1, a: [], hid: [], cut: true, dbl: true, x2: false, paused: false, at: Date.now() }, o);
}
function gamePlayer(g, n) { return { g, n, s: 0, d: 0, st: 0, best: 0, h: 3, ok: 0, i: -1, tot: 0, cnt: 0, miss: 0 }; }
function gameTrivia() {
  gameLoad().then(() => {
    const p = gamePrefs();
    gameClear();
    game = gameNew({ host: true, hostName: gameMe(), s: Math.random().toString(36).slice(2, 9), mode: p.m, lv: p.l, of: p.m === 'board' ? 12 : p.of, tp: p.tp, used: new Set(), seen: new Set(gameKeys(gameSeenText())), quiet: 0 });
    game.P.set(gameId, gamePlayer(gameId, gameMe()));
    gameLeft = '';
    gameSend(gameSetMsg());
    gameShow();
    gameCount();
    gameT = setTimeout(() => game && game.mode === 'board' ? gameBoard() : gameAsk(), GM_LOBBY_MS);
  }).catch(() => toast('Could not load the questions. Try again.'));
}
function gameSetMsg() { return { t: 'gset', s: game.s, host: gameMe(), g: gameId, m: game.mode, of: game.of, l: game.lv, n: game.n }; }
function gameRoster() { return [...game.P.values()].map(p => ({ g: p.g, n: p.n, s: p.s, d: p.d, st: p.st, h: p.h, ok: p.ok, i: p.i })); }
function gameJoin(m, name) {
  const g = String(m.g || '').slice(0, 12);
  if (!g || !game.P) return;
  gameKeys(m.k).forEach(k => game.seen.add(k));
  if (!game.P.has(g) && game.P.size < 12) {
    const p = gamePlayer(g, name);
    /* Late to a game of hearts: as many as the weakest still has. */
    if (game.mode === 'hearts' && game.n > 1) p.h = Math.max(1, Math.min(...[...game.P.values()].filter(x => x.h > 0).map(x => x.h), 3));
    game.P.set(g, p);
    gameSound('join', game.P.size);
    gamePaintWho();
  }
  gameSend({ t: 'gro', s: game.s, P: gameRoster() });
}
function gameAsk(tile) {
  const lib = window.GirGirTrivia;
  if (!game || !game.host || game.kind !== 'trivia' || !lib) return;
  clearTimeout(gameT);
  if (game.paused) gamePause(false, true);
  game.n++;
  const hearts = game.mode === 'hearts';
  const lv = tile ? tile.l : hearts && !game.lv ? (game.n < 5 ? 1 : game.n < 11 ? 2 : 3) : game.lv;
  const q = lib.pick({ topics: tile ? [tile.t] : game.tp, level: lv, seen: game.seen, used: game.used, last: game.cat });
  game.used.add(q.f); game.seen.add(q.k);
  const last = game.mode === 'race' && game.n === game.of && game.of > 1;
  const m = { t: 'gq', s: game.s, id: Math.random().toString(36).slice(2, 9), n: game.n, of: hearts ? 0 : game.of, m: game.mode, q: q.q, a: q.a, h: q.h, k: q.k, e: q.e, cat: q.t, l: q.l, v: tile ? tile.v : last ? 2 : 1, pk: tile ? game.turn : '', host: gameMe(), g: gameId, secs: GM_SECS + (q.q.length > 70 ? 5 : 0) };
  gameSend(m);
  game.c = q.c;
  gameTakeQ(m);
  gameT = setTimeout(gameReveal, GM_INTRO_MS + m.secs * 1000 + 900);
}
/* Who is still being waited for: not someone who let two go by. */
function gameWaits() { return [...game.P.values()].filter(p => (game.mode !== 'hearts' || p.h > 0) && p.miss < 2); }
function gameTakeAnswer(m, name) {
  if (!game || !game.host || game.kind !== 'trivia' || (game.phase !== 'ask' && game.phase !== 'intro')) return;
  /* Phones on 1.12 and older send only a name. */
  const g = m.g ? String(m.g).slice(0, 12) : 'n:' + name;
  if (!game.P.has(g)) { if (game.P.size >= 12) return; game.P.set(g, gamePlayer(g, name)); }
  const p = game.P.get(g);
  if (game.done.has(g) || (game.mode === 'hearts' && p.h <= 0)) return;
  game.done.add(g);
  p.i = Math.max(0, Math.min(3, Number(m.i) | 0));
  p.ms = Math.max(200, Math.min(game.secs * 1000, Number(m.ms) || Date.now() - game.t0 || 9000));
  p.x2 = !!m.x2 && !p.usedX2 && game.mode === 'race';
  if (p.x2) p.usedX2 = true;
  p.miss = 0;
  gamePaintWho();
  if (gameWaits().every(x => game.done.has(x.g)) && game.done.size >= Math.min(gamePlayers(), game.P.size)) { clearTimeout(gameT); gameT = setTimeout(gameReveal, 450); }
}
function gameReveal() {
  clearTimeout(gameT);
  if (!game || game.kind !== 'trivia' || !game.host || game.phase !== 'ask') return;
  let fast = null;
  game.P.forEach(p => {
    const in_ = game.done.has(p.g), out = game.mode === 'hearts' && p.h <= 0;
    p.d = 0; p.ok = 0;
    if (!in_) { p.i = -1; if (!out) p.miss++; }
    if (out) return;
    if (in_ && p.i === game.c) {
      p.ok = 1; p.st++; p.best = Math.max(p.best, p.st); p.tot += p.ms; p.cnt++;
      if (!fast || p.ms < fast.ms) fast = p;
      if (game.mode === 'board') p.d = game.v * (game.pk === p.g ? 2 : 1);
      else {
        const base = 500 + 500 * (1 - p.ms / (game.secs * 1000)) + (p.st >= 3 ? Math.min(p.st - 2, 4) * 50 : 0);
        p.d = Math.round(base / 10) * 10 * (game.v > 1 ? game.v : 1) * (p.x2 ? 2 : 1);
      }
      p.s += p.d;
    } else { p.st = 0; if (game.mode === 'hearts') p.h--; }
    p.x2 = false;
  });
  game.quiet = game.done.size ? 0 : game.quiet + 1;
  const scores = {}; game.P.forEach(p => { scores[p.n] = p.s; });
  const m = { t: 'gres', s: game.s, id: game.id, c: game.c, win: fast ? fast.n : '', fast: fast ? fast.g : '', scores, P: gameRoster() };
  gameSend(m);
  gameTakeRes(m);
  /* What comes next, by itself. */
  const solo = game.P.size < 2, alive = [...game.P.values()].filter(p => p.h > 0).length;
  const over = game.mode === 'hearts' ? alive <= (solo ? 0 : 1) : game.n >= game.of;
  game.over = over;
  if (!over && game.quiet >= 3) { gamePause(true); return; }
  gameT = setTimeout(over ? gameFinish : gameNext, GM_SHOWN_MS + (solo || over ? 0 : GM_RANK_MS));
}
function gameNext() {
  if (!game || !game.host || game.kind !== 'trivia') return;
  clearTimeout(gameT);
  if (game.over) gameFinish();
  else if (game.mode === 'board') gameBoard();
  else gameAsk();
}
function gamePause(on, quiet) {
  if (!game || !game.host) return;
  game.paused = on;
  clearTimeout(gameT);
  gameSend({ t: 'gpz', s: game.s, on: on ? 1 : 0 });
  if (!quiet) { if (on) gameRender(); else gameNext(); }
}
function gameBoard() {
  if (!game || !game.host) return;
  const lib = window.GirGirTrivia;
  if (!game.tiles) {
    const ids = game.tp.length ? game.tp.slice() : lib.topics.map(t => t.id);
    lib.topics.map(t => t.id).filter(x => !ids.includes(x)).sort(() => Math.random() - 0.5).forEach(x => { if (ids.length < 4) ids.push(x); });
    const cats = ids.sort(() => Math.random() - 0.5).slice(0, 4);
    game.tiles = [100, 300, 500].flatMap((v, r) => cats.map(t => ({ t, v, l: r + 1, x: 0 })));
    game.order = [...game.P.keys()].sort(() => Math.random() - 0.5);
  }
  game.P.forEach((p, g) => { if (!game.order.includes(g)) game.order.push(g); });
  const able = game.order.filter(g => game.P.get(g).miss < 2 && !g.startsWith('n:'));
  const list = able.length ? able : [gameId];
  game.turn = list[game.n % list.length];
  const m = { t: 'gpick', s: game.s, tiles: game.tiles.map(x => ({ t: x.t, v: x.v, x: x.x })), turn: game.turn, n: game.n, P: gameRoster() };
  gameSend(m);
  gameTakePick(m);
  gameT = setTimeout(() => { const free = game.tiles.map((x, i) => i).filter(i => !game.tiles[i].x); gameTile(free[Math.floor(Math.random() * free.length)]); }, GM_PICK_MS);
}
function gameTile(i) {
  if (!game || !game.host || game.phase !== 'pick' || game.took >= 0 || !game.tiles[i] || game.tiles[i].x) return;
  clearTimeout(gameT);
  game.tiles[i].x = 1;
  gameSend({ t: 'gtile', s: game.s, i });
  gameTakeTile(i);
  gameT = setTimeout(() => gameAsk(game.tiles[i]), 750);
}
function gameTap(i) {
  if (!game || game.phase !== 'pick' || game.took >= 0 || game.turn !== gameId) return;
  gameFeel(18);
  if (game.host) gameTile(i);
  else { gameSend({ t: 'gtile', s: game.s, i, ask: 1, g: gameId }); game.turn = ''; }
}
function gameFinish() {
  if (!game || !game.host || game.kind !== 'trivia') return;
  clearTimeout(gameT);
  const P = [...game.P.values()], aw = [];
  if (P.length > 1) {
    const st = P.slice().sort((a, b) => b.best - a.best)[0];
    if (st.best >= 3) aw.push(['\u{1F525}', st.n, st.best + ' in a row']);
    const f = P.filter(p => p.cnt >= 2).sort((a, b) => a.tot / a.cnt - b.tot / b.cnt)[0];
    if (f) aw.push(['\u26A1', f.n, 'fastest, ' + (f.tot / f.cnt / 1000).toFixed(1) + ' s']);
  }
  const m = { t: 'gover', s: game.s, P: gameRoster(), aw, n: game.n };
  gameSend(m);
  gameTakeOver(m);
}
function gameEnd(send) {
  if (game && game.kind === 'tg') return tables.leave();
  gameClear();
  if (send && game && game.host) gameSend({ t: 'gend', s: game.s });
  else if (game && !game.host && game.s) gameLeft = game.s;
  game = null;
  gameRender();
}

/* ---- trivia: every phone's side ---- */
function gameWatch(ms) {
  clearTimeout(gameWd);
  if (!game || game.host) return;
  gameWd = setTimeout(() => { if (game && !game.host) { game.lost = true; gameRender(); } }, ms);
}
function gameCount() {
  clearInterval(gameTick);
  gameTick = setInterval(() => {
    if (!game || game.phase !== 'lobby') { clearInterval(gameTick); return; }
    const left = Math.ceil((game.at + GM_LOBBY_MS - 500 - Date.now()) / 1000), el = document.querySelector('#gameBox .gm-count');
    if (left === game.shownCount || left > 3) return;
    game.shownCount = left;
    if (el) { el.textContent = left > 0 ? String(left) : 'GO!'; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    gameSound(left > 0 ? 'count' : 'start'); gameFeel(left > 0 ? 12 : 35);
    if (left <= 0) clearInterval(gameTick);
  }, 60);
}
function gameTakeQ(m) {
  clearInterval(gameTick); clearTimeout(gameStepT);
  Object.assign(game, { phase: 'intro', id: m.id, n: m.n, of: m.of, q: m.q, a: m.a, hx: m.h, cat: m.cat, l: m.l, v: m.v, pk: m.pk, secs: m.secs, pick: -1, hid: [], x2: false, done: new Set(), win: '', fast: '', lost: false, paused: false, t0: 0, hop: 0 });
  gameSaw(m.k, m.e);
  gameSound('card'); gameFeel(10);
  gameWatch(GM_INTRO_MS + m.secs * 1000 + 9000);
  gameRender();
  gameStepT = setTimeout(() => {
    if (!game || game.id !== m.id || game.phase !== 'intro') return;
    game.phase = 'ask'; game.t0 = Date.now(); game.ends = game.t0 + game.secs * 1000;
    gameSound('deal');
    gameRender();
    let lastS = 99;
    gameTick = setInterval(() => {
      if (!game || game.phase !== 'ask') { clearInterval(gameTick); return; }
      const s = Math.ceil((game.ends - Date.now()) / 1000);
      if (s !== lastS && s <= 5 && s > 0) {
        lastS = s;
        const bar = document.querySelector('#gameBox .gm-time'); if (bar) bar.classList.add('hurry');
        if (game.pick < 0 && gameAlive()) { gameSound('tick', s); if (s <= 3) gameFeel(8); }
      }
      if (s <= 0) { clearInterval(gameTick); if (game.pick < 0) gameRender(); }
    }, 120);
  }, GM_INTRO_MS);
}
function gameAlive() { const p = game && game.P && game.P.get(gameId); return !(game.mode === 'hearts' && p && p.h <= 0); }
function gameAnswer(i) {
  if (!game || game.kind !== 'trivia' || game.phase !== 'ask' || game.pick >= 0 || game.hid.includes(i) || Date.now() > game.ends || !gameAlive()) return;
  game.pick = i;
  game.ms = Date.now() - game.t0;
  gameSound('lock'); gameFeel([12, 30, 18]);
  const m = { t: 'gans', id: game.id, s: game.s, i, who: gameMe(), g: gameId, ms: game.ms, x2: game.x2 ? 1 : 0 };
  if (game.x2) game.dbl = false;
  if (game.host) gameTakeAnswer(m, gameMe());
  else { gameSend(m); game.done.add(gameId); }
  document.querySelectorAll('#gameBox .gm-a').forEach((b, j) => { b.disabled = true; b.classList.add(j === i ? 'picked' : 'dim'); });
  const pow = document.querySelector('#gameBox .gm-pow'); if (pow) pow.classList.add('off');
  gamePaintWho();
}
function gameCut() {
  if (!game || game.phase !== 'ask' || !game.cut || game.pick >= 0 || !Array.isArray(game.hx)) return;
  game.cut = false; game.hid = game.hx.slice(0, 2);
  gameSound('up'); gameFeel(20);
  document.querySelectorAll('#gameBox .gm-a').forEach((b, j) => { if (game.hid.includes(j)) { b.classList.add('cut'); b.disabled = true; } });
  gamePaintWho();
}
function gameDouble() {
  if (!game || game.phase !== 'ask' || !game.dbl || game.pick >= 0) return;
  game.x2 = !game.x2;
  gameSound('up'); gameFeel(15);
  gamePaintWho();
}
function gameSetP(list) {
  const old = game.P;
  game.P = new Map();
  (Array.isArray(list) ? list : []).slice(0, 12).forEach(r => {
    const g = String(r && r.g || '').slice(0, 30);
    if (!g) return;
    const n = v => Math.max(0, Math.min(999999, Number(v) | 0));
    game.P.set(g, Object.assign(old.get(g) || {}, { g, n: cleanName(String(r.n || '')) || 'Someone', s: n(r.s), d: n(r.d), st: n(r.st), h: Math.min(3, n(r.h)), ok: r.ok ? 1 : 0, i: Math.max(-1, Math.min(3, Number(r.i) | 0)) }));
  });
}
function gameTakeRes(m) {
  clearInterval(gameTick); clearTimeout(gameStepT);
  game.phase = 'shown'; game.c = m.c; game.fast = m.fast; game.win = m.win; game.shownAt = Date.now(); game.opened = false;
  gameWatch(26000);
  /* A breath of suspense, then the answer. */
  gameSound('drum');
  gameRender();
  gameStepT = setTimeout(() => {
    if (!game || game.phase !== 'shown') return;
    game.opened = true;
    const me = game.P.get(gameId);
    if (me && me.ok) { gameSound('right', me.st); gameFeel([18, 40, 30]); }
    else if (game.pick >= 0 || gameAlive()) { gameSound('wrong'); gameFeel(70); }
    gameRender();
    if (game.P.size > 1) gameStepT = setTimeout(() => {
      if (!game || game.phase !== 'shown' || game.over) return;
      game.phase = 'rank'; gameSound('score'); gameRender();
    }, GM_SHOWN_MS - 650);
  }, 600);
}
function gameTakePick(m) {
  clearInterval(gameTick); clearTimeout(gameStepT);
  Object.assign(game, { phase: 'pick', turn: m.turn, took: -1, lost: false, pickEnds: Date.now() + GM_PICK_MS });
  if (!game.host) game.tiles = m.tiles;
  gameWatch(GM_PICK_MS + 9000);
  gameSound(m.turn === gameId ? 'up' : 'go'); if (m.turn === gameId) gameFeel([15, 50, 15]);
  gameRender();
}
function gameTakeTile(i) {
  if (!game || !game.tiles || !game.tiles[i]) return;
  game.tiles[i].x = 1; game.took = i;
  gameSound('lock');
  const el = document.querySelectorAll('#gameBox .gm-tile')[i]; if (el) el.classList.add('took');
}
function gameTakeOver(m) {
  gameClear();
  Object.assign(game, { phase: 'over', aw: m.aw, n: m.n, over: true, step: 0 });
  gameRender();
  const n = Math.min(3, game.P.size), gap = musCalmSafe() ? 200 : 850;
  const steps = n > 2 ? ['third', 'second', 'first'] : n > 1 ? ['second', 'first'] : ['first'];
  gameSound('drum');
  steps.forEach((s, i) => setTimeout(() => {
    if (!game || game.phase !== 'over') return;
    gameSound(s);
    const el = document.querySelector('#gameBox .gm-pod.p' + (s === 'first' ? 1 : s === 'second' ? 2 : 3)); if (el) el.classList.add('up');
    if (s === 'first') { gameFeel([30, 60, 30, 60, 90]); gameConfetti(); const f = document.querySelector('#gameBox .gm-fin'); if (f) f.classList.add('up'); game.step = 9; }
  }, 500 + i * gap));
}
function musCalmSafe() { return typeof musCalm === 'function' && musCalm(); }
function gameConfetti() {
  const box = $('gameBox');
  if (!box || musCalmSafe()) return;
  const w = gmk('div', 'gm-conf'); w.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 44; i++) {
    const p = gmk('i');
    p.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + GM_COLORS[i % 8] + ';animation-delay:' + (Math.random() * 0.7).toFixed(2) + 's;animation-duration:' + (1.8 + Math.random() * 1.6).toFixed(2) + 's;--dx:' + Math.round(Math.random() * 120 - 60) + 'px;--rz:' + Math.round(Math.random() * 900 - 450) + 'deg';
    w.append(p);
  }
  box.append(w);
  setTimeout(() => w.remove(), 4600);
}
function gameMsg(m) {
  const id = String(m.id || '').slice(0, 12), s = String(m.s || '').slice(0, 12);
  const name = x => cleanName(String(x || '')).slice(0, 24) || 'Someone';
  const num = (v, a, b, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, x | 0)) : d; };
  const mine = game && game.kind === 'trivia' && game.s === s;
  if (m.t === 'tg') {
    /* In another game: it is not interrupted. */
    if (game && game.kind !== 'tg' && game.phase !== 'over' && !(game.kind === 'buzz' && game.phase === 'won')) return;
    if (tables) return tables.msg(m);
    if (m.k === 'st') tableLoad().then(t => t.msg(m)).catch(() => {});
    return;
  }
  if (game && game.kind === 'tg') {
    if (tables.busy() || !['gset', 'gbuzz', 'gq'].includes(m.t)) return;
    tables.stop(); game = null;
  }
  if (m.t === 'gbuzz') {
    gameClear();
    game = { kind: 'buzz', id, host: false, hostName: name(m.host), phase: 'open', mine: false, win: '' };
    gameSound('go');
    gameShow(true);
  } else if (m.t === 'gbz') { if (game && game.kind === 'buzz' && game.id === id) gameTakeBuzz(name(m.who)); }
  else if (m.t === 'gbzwin') {
    if (!game || game.kind !== 'buzz' || game.id !== id) return;
    game.phase = 'won'; game.win = name(m.who);
    const o = {}; if (m.scores && typeof m.scores === 'object') Object.keys(m.scores).slice(0, 30).forEach(k => { o[name(k)] = num(m.scores[k], 0, 999, 0); });
    gameScores = o;
    gameSound(game.win === gameMe() ? 'win' : 'buzz');
    gameRender();
  } else if (m.t === 'gset') {
    if (!s) return;
    /* Two games at once: the one further on stays, on every phone. */
    if (game && game.host && game.kind === 'trivia' && game.phase !== 'over' && s !== game.s) {
      const at = num(m.n, 0, 999, 0);
      if (game.n > at || (game.n === at && game.s < s)) { gameSend(gameSetMsg()); return; }
    }
    gameLeft = '';
    gameJoinIn(s, m);
    gameShow(true);
    gameSound('join', 0); gameFeel([15, 40, 15]);
    gameCount();
    gameWatch(GM_LOBBY_MS + 9000);
  } else if (m.t === 'ghi') { if (mine && game.host) gameJoin(m, name(m.n)); }
  else if (m.t === 'gro') { if (mine && !game.host) { const had = game.P.size; gameSetP(m.P); if (game.P.size > had && game.phase === 'lobby') gameSound('join', game.P.size); gamePaintWho(); } }
  else if (m.t === 'gq') {
    const a = Array.isArray(m.a) ? m.a.slice(0, 4).map(x => clipText(cleanText(String(x)), 40, 80)) : [];
    if (a.length < 2) return;
    const sid = s || 'old';
    if (gameLeft === sid) return;
    if (game && game.host && game.kind === 'trivia' && game.phase !== 'over' && game.s !== sid) return;
    if (!game || game.kind !== 'trivia' || game.s !== sid) { gameClear(); gameJoinIn(sid, m); gameShow(true); }
    gameTakeQ({ id, n: num(m.n, 0, 999, 1), of: num(m.of, 0, 99, 0), q: clipText(cleanText(String(m.q || '')), 120, 240), a, h: Array.isArray(m.h) ? m.h.map(x => num(x, 0, 3, 0)) : null, cat: String(m.cat || '').slice(0, 12), l: num(m.l, 0, 3, 0), v: num(m.v, 1, 500, 1), pk: String(m.pk || '').slice(0, 12), k: m.k, e: m.e, secs: num(m.secs, 5, 40, 15) });
  } else if (m.t === 'gans') {
    if (!game || game.kind !== 'trivia' || game.id !== id) return;
    if (game.host) gameTakeAnswer(m, name(m.who));
    else { game.done.add(String(m.g || '').slice(0, 12)); gamePaintWho(); }
  } else if (m.t === 'gres') {
    if (!game || game.kind !== 'trivia' || game.host || game.id !== id) return;
    if (Array.isArray(m.P)) gameSetP(m.P);
    else {
      /* A host on 1.12 or older: names and points only. */
      const o = m.scores && typeof m.scores === 'object' ? m.scores : {};
      gameSetP(Object.keys(o).map(k => ({ g: name(k) === gameMe() ? gameId : 'n:' + k, n: k, s: o[k], h: 3, ok: k === m.win, i: -1 })));
    }
    gameTakeRes({ c: num(m.c, 0, 3, 0), fast: String(m.fast || '').slice(0, 12), win: m.win ? name(m.win) : '' });
  } else if (m.t === 'gpick') {
    if (!mine || game.host || !Array.isArray(m.tiles)) return;
    gameSetP(m.P);
    gameTakePick({ turn: String(m.turn || '').slice(0, 12), tiles: m.tiles.slice(0, 12).map(x => ({ t: String(x.t || '').slice(0, 12), v: num(x.v, 0, 999, 0), x: x.x ? 1 : 0 })) });
  } else if (m.t === 'gtile') {
    if (!mine) return;
    const i = num(m.i, 0, 11, 0);
    if (game.host) { if (m.ask && String(m.g) === game.turn) gameTile(i); }
    else if (!m.ask) gameTakeTile(i);
  } else if (m.t === 'gpz') {
    if (!mine || game.host) return;
    game.paused = !!m.on;
    if (game.paused) clearTimeout(gameWd); else gameWatch(26000);
    gameRender();
  } else if (m.t === 'gover') {
    if (!mine || game.host) return;
    gameSetP(m.P);
    gameTakeOver({ n: num(m.n, 0, 999, 0), aw: (Array.isArray(m.aw) ? m.aw : []).slice(0, 3).map(x => [String(x[0] || '').slice(0, 4), name(x[1]), cleanText(String(x[2] || '')).slice(0, 24)]) });
  } else if (m.t === 'gend') { if (game && !game.host && (!m.s || game.s === s)) { gameClear(); game = null; gameRender(); } }
}
function gameJoinIn(s, m) {
  gameClear();
  game = gameNew({ host: false, s, hostName: cleanName(String(m.host || '')) || 'Someone', mode: GM_MODES[m.m] ? m.m : 'race', of: Number(m.of) | 0, lv: Number(m.l) | 0 });
  const g = String(m.g || '').slice(0, 12);
  if (g) game.P.set(g, gamePlayer(g, game.hostName));
  game.P.set(gameId, gamePlayer(gameId, gameMe()));
  if (s !== 'old') gameSend({ t: 'ghi', s, g: gameId, n: gameMe(), k: gameSeenText() });
}

/* ---- what is on the screen ---- */
function gameShow(called) {
  /* A friend's game opens by itself, also over the plain call screen. */
  if (typeof phone !== 'undefined' && phone && !phone.min && typeof phoneMin === 'function' && channelUp) phoneMin(true);
  if (called && ui.views.live.classList.contains('morse-on')) return toast('\u{1F3B2} ' + game.hostName + ' started a game: open Games');
  stg.pinnedAt = Date.now(); stageShow('games'); gameRender();
}
function gmColor(g) { const k = [...game.P.keys()].sort().indexOf(g); return GM_COLORS[(k < 0 ? 0 : k) % GM_COLORS.length]; }
function gmFace(p, cls) { const e = gmk('b', 'gm-face' + (cls ? ' ' + cls : ''), [...p.n][0].toUpperCase()); e.style.setProperty('--pc', gmColor(p.g)); e.title = p.n; return e; }
function gmTopic(id) { const lib = window.GirGirTrivia, t = lib && lib.topics.find(x => x.id === id); return t || GM_TOPIC_NAMES[id] && { id, icon: GM_TOPIC_NAMES[id][0], name: GM_TOPIC_NAMES[id][1] } || { id, icon: '\u2753', name: 'Question' }; }
/* The same names as in vendor/trivia.js, for a guest who has not loaded it. */
const GM_TOPIC_NAMES = { world: ['\u{1F30D}', 'World'], science: ['\u{1F52C}', 'Science'], animals: ['\u{1F43E}', 'Animals'], history: ['\u{1F3DB}\uFE0F', 'History'], sport: ['\u26BD', 'Sport'], screen: ['\u{1F3AC}', 'Movies'], arts: ['\u{1F3A8}', 'Arts'], food: ['\u{1F355}', 'Food'], arabia: ['\u{1F42A}', 'Arabia'], brain: ['\u{1F9E0}', 'Brain'] };
/* Small changes without drawing the whole screen again (a finger may be on it). */
function gamePaintWho() {
  const box = $('gameBox');
  if (!box || !game || game.kind !== 'trivia') return;
  const lobby = box.querySelector('.gm-in');
  if (lobby) {
    const have = new Set([...lobby.children].map(x => x.dataset.g));
    game.P.forEach(p => { if (!have.has(p.g)) { const c = gmk('span', 'gm-who'); c.dataset.g = p.g; c.append(gmFace(p), document.createTextNode(p.g === gameId ? 'You' : p.n)); lobby.append(c); } });
  }
  const row = box.querySelector('.gm-dots');
  if (row) {
    row.textContent = '';
    game.P.forEach(p => {
      const out = game.mode === 'hearts' && p.h <= 0;
      const f = gmFace(p, (game.done.has(p.g) ? 'done' : '') + (out ? ' out' : ''));
      row.append(f);
      if (game.mode === 'hearts' && p.g === gameId) row.append(gmk('span', 'gm-hearts', out ? '\u{1F47B}' : '\u2764\uFE0F'.repeat(p.h)));
    });
  }
  const say = box.querySelector('.gm-say');
  if (say && game.phase === 'ask') {
    const rest = [...game.P.values()].filter(p => !game.done.has(p.g) && p.g !== gameId && !(game.mode === 'hearts' && p.h <= 0));
    say.textContent = game.pick >= 0 ? '\u{1F512} ' + (game.ms / 1000).toFixed(1) + ' s' + (rest.length === 1 ? ' \u00b7 waiting for ' + rest[0].n : rest.length ? ' \u00b7 waiting for ' + rest.length : '')
      : !gameAlive() ? '\u{1F47B} Out of hearts: watch and cheer' : '';
  }
  const cut = box.querySelector('.gm-cut'), x2 = box.querySelector('.gm-x2');
  if (cut) cut.disabled = !game.cut || game.pick >= 0;
  if (x2) { x2.disabled = !game.dbl || game.pick >= 0; x2.classList.toggle('on', game.x2); x2.setAttribute('aria-pressed', String(game.x2)); }
}
function gameSetup(box) {
  if (!tables) tableLoad().then(() => { if (!game) gameRender(); }).catch(() => {});
  const at = tables ? tablePick(box) : 'trivia';
  if (at !== 'trivia') return tables.setup(box, at);
  const p = gamePrefs(), lib = window.GirGirTrivia;
  if (!lib) gameLoad().then(() => { if (!game) gameRender(); }).catch(() => {});
  const modes = gmk('div', 'gm-modes');
  Object.keys(GM_MODES).forEach(k => {
    const o = GM_MODES[k], b = gmBtn('gm-mode', '', () => { gamePref({ m: k }); gameFeel(8); gameSound('go'); gameRender(); });
    b.style.setProperty('--c', o.c); b.setAttribute('aria-pressed', String(p.m === k));
    b.append(gmk('i', '', o.icon), gmk('b', '', o.name), gmk('small', '', o.tip));
    modes.append(b);
  });
  const chips = gmk('div', 'gm-topics');
  const all = Object.keys(GM_TOPIC_NAMES), on = p.tp.filter(x => all.includes(x));
  all.forEach(id => {
    const b = gmBtn('gm-topic', '', () => {
      const set = new Set(on); if (set.has(id)) set.delete(id); else set.add(id);
      gamePref({ tp: set.size === all.length ? [] : [...set] }); gameFeel(6); gameSound('go'); gameRender();
    });
    b.setAttribute('aria-pressed', String(on.includes(id)));
    b.append(gmk('i', '', GM_TOPIC_NAMES[id][0]), gmk('small', '', GM_TOPIC_NAMES[id][1]));
    chips.append(b);
  });
  chips.classList.toggle('all', !on.length);
  const opts = gmk('div', 'gm-opts');
  if (p.m !== 'board') opts.append(gmBtn('gm-opt', GM_LEVELS[p.l], () => { gamePref({ l: (p.l + 1) % 4 }); gameFeel(6); gameRender(); }));
  if (p.m === 'race') opts.append(gmBtn('gm-opt', p.of + ' questions', () => { gamePref({ of: { 10: 15, 15: 25, 25: 10 }[p.of] }); gameFeel(6); gameRender(); }));
  const snd = gmBtn('gm-opt ic', p.snd ? '\u{1F50A}' : '\u{1F507}', () => { gamePref({ snd: p.snd ? 0 : 1 }); gameRender(); gameSound('go'); });
  snd.setAttribute('aria-label', 'Game sounds'); snd.setAttribute('aria-pressed', String(p.snd));
  const bz = gmBtn('gm-opt', '\u{1F6CE}\uFE0F Buzzer', gameStartBuzz);
  bz.title = 'You ask out loud, the first to buzz wins';
  opts.append(bz, snd);
  const go = gmBtn('gm-play', '', () => { gameFeel(20); gameTrivia(); });
  go.append(gmk('b', '', '\u25B6 Play'), gmk('small', '', gamePlayers() > 1 ? gamePlayers() + ' players, everyone joins by itself' : 'On your own, or with whoever joins'));
  let line = 'Loading the questions\u2026';
  if (lib) {
    const s = gameSeenLoad(), n = lib.left(s.b, on, p.m === 'board' ? 0 : p.l);
    line = n > 0 ? '\u267E\uFE0F ' + n.toLocaleString('en') + ' questions new to you, then endless' : '\u267E\uFE0F You have seen them all: endless ones from here';
  }
  box.append(modes, chips, opts, go, gmk('p', 'gm-hint', line));
}
function gameTop(box) {
  const top = gmk('div', 'gm-top');
  const m = GM_MODES[game.mode];
  top.append(gmk('span', '', m.icon + ' ' + (game.phase === 'lobby' ? m.name : game.of ? Math.min(game.n || 1, game.of) + ' / ' + game.of : 'Question ' + game.n)));
  const r = gmk('span', 'gm-topr');
  if (game.host && ['shown', 'rank'].includes(game.phase) && !game.over) {
    const z = gmBtn('gm-ib', game.paused ? '\u25B6' : '\u23F8', () => gamePause(!game.paused)); z.setAttribute('aria-label', game.paused ? 'Go on' : 'Pause');
    const nx = gmBtn('gm-ib', '\u23ED', () => { gameFeel(10); gameNext(); }); nx.setAttribute('aria-label', 'Next question');
    r.append(z, nx);
  }
  const x = gmBtn('gm-ib', '\u2715', () => {
    /* Two taps to stop it for everyone. */
    if (game && game.host && game.P.size > 1 && x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'End for all?'; x.classList.add('sure'); setTimeout(() => { if (x.isConnected) { x.dataset.sure = ''; x.textContent = '\u2715'; x.classList.remove('sure'); } }, 2500); return; }
    gameEnd(true);
  });
  x.setAttribute('aria-label', game.host ? 'End the game' : 'Leave the game');
  r.append(x); top.append(r); box.append(top);
}
function gameRender() {
  const box = $('gameBox');
  if (!box) return;
  if (game && game.kind === 'tg') return tables.draw();
  box.textContent = '';
  box.dataset.ph = game ? game.kind === 'buzz' ? 'buzz' : game.phase : 'setup';
  box.style.setProperty('--gc', game && game.kind === 'trivia' ? GM_MODES[game.mode].c : '#ff5fa2');
  if (!game) return gameSetup(box);
  if (game.kind === 'buzz') return gameRenderBuzz(box);
  gameTop(box);
  if (game.lost) {
    const w = gmk('div', 'gm-mid');
    w.append(gmk('div', 'gm-big', '\u{1F4F4}'), gmk('div', 'gm-win', game.hostName + '\u2019s phone went quiet'), gmBtn('gm-next', 'Leave the game', () => gameEnd(false)));
    box.append(w);
    return;
  }
  if (game.phase === 'lobby') {
    const w = gmk('div', 'gm-mid');
    const left = Math.ceil((game.at + GM_LOBBY_MS - 500 - Date.now()) / 1000);
    w.append(gmk('div', 'gm-count', left > 3 ? 'Ready?' : left > 0 ? String(left) : 'GO!'), gmk('div', 'gm-in'), gmk('p', 'gm-hint', { race: 'Fast and right wins. The last question counts double.', board: 'Take turns to pick. Your own pick counts double.', hearts: 'A wrong answer costs a heart. Last one standing wins.' }[game.mode]));
    box.append(w);
    gamePaintWho();
  } else if (game.phase === 'pick') gameRenderPick(box);
  else if (game.phase === 'rank') gameRenderRank(box);
  else if (game.phase === 'over') gameRenderOver(box);
  else gameRenderQ(box);
}
function gameRenderBuzz(box) {
  const board = () => {
    const names = Object.keys(gameScores).sort((a, b) => gameScores[b] - gameScores[a]);
    return names.length ? gmk('div', 'gm-score', names.map(n => n + ' ' + gameScores[n]).join('  \u00b7  ')) : null;
  };
  box.append(gmk('div', 'gm-top', '\u{1F6CE}\uFE0F Buzzer \u00b7 ' + (game.host ? 'ask out loud' : game.hostName + ' asks')));
  if (game.phase === 'open') {
    const b = gmBtn('gm-buzz' + (game.mine ? ' done' : ''), game.mine ? 'BUZZED!' : 'BUZZ', e => { if (e.detail === 0) gameBuzz(); });
    /* Any finger, at once, felt as hard as it was hit. */
    padTouch(b, { down(p) { b.classList.add('press'); touchBuzz(p.vel * 1.4); gameBuzz(); }, up() { b.classList.remove('press'); } });
    box.append(b);
  } else box.append(gmk('div', 'gm-win gm-popin', '\u{1F3C6} ' + (game.win === gameMe() ? 'You were first!' : game.win + ' was first')));
  const b = board(); if (b) box.append(b);
  if (game.host && game.phase !== 'open') {
    const row = gmk('div', 'gm-pick');
    row.append(gmBtn('gm-next', 'Next round', gameStartBuzz), gmBtn('gm-stop', 'End game', () => gameEnd(true)));
    box.append(row);
  } else if (!game.host && game.phase !== 'open') box.append(gmk('p', 'gm-hint', 'Waiting for ' + game.hostName + '\u2026'));
}
function gameRenderQ(box) {
  const t = gmTopic(game.cat), me = game.P.get(gameId);
  if (game.phase === 'intro') {
    const c = gmk('div', 'gm-card');
    c.append(gmk('i', '', t.icon), gmk('b', '', t.name));
    const extra = game.mode === 'board' ? game.v + ' points' + (game.pk ? ' \u00b7 double for ' + (game.pk === gameId ? 'you' : (game.P.get(game.pk) || { n: 'the picker' }).n) : '')
      : game.v > 1 ? '\u2B50 Last one: double points' : ['', '\u25CF\u25CB\u25CB', '\u25CF\u25CF\u25CB', '\u25CF\u25CF\u25CF'][game.l] || '';
    c.append(gmk('small', '', extra));
    if (game.v > 1 && game.mode !== 'board') c.classList.add('gold');
    const w = gmk('div', 'gm-mid'); w.append(c); box.append(w);
    return;
  }
  const flag = game.q.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
  const q = gmk('div', 'gm-q', flag ? game.q.replace(flag[0], '').trim() : game.q);
  if (game.q.length > 70) q.classList.add('long');
  if (flag) q.append(gmk('span', 'gm-flag', flag[0]));
  box.append(q);
  const grid = gmk('div', 'gm-ans' + (game.phase === 'shown' && !game.opened ? ' drum' : '')), open = game.phase === 'shown' && game.opened;
  game.a.forEach((s, i) => {
    let cls = 'gm-a';
    if (game.phase === 'ask' && game.pick < 0) cls += ' deal';
    if (game.pick === i) cls += ' picked';
    else if (game.phase === 'ask' && game.pick >= 0) cls += ' dim';
    if (game.hid.includes(i)) cls += ' cut';
    if (open) cls += i === game.c ? ' right' : game.pick === i ? ' wrong' : ' dim';
    const b = gmBtn(cls, s, e => { if (e.detail === 0) gameAnswer(i); });
    if (s.length > 22) b.classList.add('small');
    b.dataset.i = String(i);
    b.disabled = game.phase !== 'ask' || game.pick >= 0 || game.hid.includes(i) || Date.now() > game.ends || !gameAlive();
    if (open) {
      const who = [...game.P.values()].filter(p => p.i === i);
      if (who.length && game.P.size > 1) { const r = gmk('span', 'gm-picks'); who.slice(0, 5).forEach(p => r.append(gmFace(p))); b.append(r); }
    }
    grid.append(b);
  });
  /* The answer pad: press one (you feel it), slide to another to change
     your mind, let go to answer; or flick from where you pressed toward
     an answer (up-left = top left, down = the one below...). */
  const ansAt = (x, y) => { const el = document.elementFromPoint(x, y); const a = el && el.closest ? el.closest('.gm-a') : null; return a && grid.contains(a) && !a.disabled ? a : null; };
  padTouch(grid, {
    down(p) { const a = ansAt(p.x, p.y); p.a = a; p.a0 = a; if (a) { a.classList.add('press'); touchBuzz(p.vel); } },
    move(p) {
      const a = ansAt(p.x, p.y);
      if (a && a !== p.a) { if (p.a) p.a.classList.remove('press'); p.a = a; a.classList.add('press'); touchBuzz(0.5); }
    },
    up(p, sw, cancelled) {
      if (p.a) p.a.classList.remove('press');
      if (cancelled || !game || game.phase !== 'ask') return;
      let i = p.a ? Number(p.a.dataset.i) : -1;
      if (p.a0 && (sw || (p.moved >= TOUCH_SWIPE_PX && Date.now() - p.t0 <= TOUCH_SWIPE_MS))) {
        const s0 = Number(p.a0.dataset.i);
        const ax = Math.abs(p.dx), ay = Math.abs(p.dy);
        const col = ax < ay * 0.45 ? s0 % 2 : (p.dx > 0 ? 1 : 0);
        const row = ay < ax * 0.45 ? (s0 >> 1) : (p.dy > 0 ? 1 : 0);
        i = row * 2 + col;
      }
      if (i >= 0 && i < game.a.length) gameAnswer(i);
    }
  });
  if (game.phase === 'ask') {
    const bar = gmk('i', 'gm-time');
    bar.style.animationDuration = game.secs + 's';
    bar.style.animationDelay = -(Date.now() - game.t0) / 1000 + 's';
    if (game.ends - Date.now() < 5000) bar.classList.add('hurry');
    box.append(bar, grid);
    const foot = gmk('div', 'gm-foot');
    foot.append(gmk('div', 'gm-dots'), gmk('span', 'gm-say'));
    if (gameAlive()) {
      const pow = gmk('div', 'gm-pow' + (game.pick >= 0 ? ' off' : ''));
      if (game.hx) { const c = gmBtn('gm-cut', '\u2702\uFE0F 50:50', gameCut); c.title = 'Take two wrong ones away, once a game'; pow.append(c); }
      if (game.mode === 'race' && game.s !== 'old') { const d = gmBtn('gm-x2', '\u2716\uFE0F2', gameDouble); d.setAttribute('aria-label', 'Double points for this one, once a game'); pow.append(d); }
      foot.append(pow);
    }
    box.append(foot);
    gamePaintWho();
  } else {
    box.append(grid);
    const w = gmk('div', 'gm-foot gm-res');
    if (open) {
      const ok = me && me.ok;
      const out = game.mode === 'hearts' && me;
      w.append(gmk('div', 'gm-win gm-popin' + (ok ? ' good' : ''), ok ? ['Yes!', 'Correct!', 'Brilliant!', 'You got it!', 'Spot on!'][game.n % 5] + (me.d ? ' +' + me.d.toLocaleString('en') : '')
        : game.pick >= 0 ? (out ? (me.h > 0 ? '\u{1F494} One heart gone' : '\u{1F47B} Out of hearts!') : 'Not this time') : out && !gameAlive() ? '\u{1F47B} ' + game.a[game.c] : '\u23F0 Time\u2019s up'));
      if (ok && me.st >= 3) w.append(gmk('span', 'gm-streak', '\u{1F525} ' + me.st + ' in a row'));
      else if (ok && game.fast === gameId && game.P.size > 1) w.append(gmk('span', 'gm-streak', '\u26A1 Fastest'));
      else if (!ok && game.win) w.append(gmk('span', 'gm-hint', '\u26A1 ' + game.win + ' was fastest'));
      if (game.paused) w.append(gmk('span', 'gm-hint', game.host ? 'Paused: \u25B6 to go on' : 'Paused by ' + game.hostName));
    }
    box.append(w);
  }
}
function gameReacts() {
  const r = gmk('div', 'gm-reacts');
  if (game.P.size < 2 || typeof reactSend !== 'function') return r;
  KEPT_POPS.forEach((p, i) => { const b = gmBtn('', p[0], () => { reactSend('*', i); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }); b.setAttribute('aria-label', 'Send ' + p[0] + ' to everyone'); r.append(b); });
  return r;
}
function gmSorted(key) { return [...game.P.values()].sort((a, b) => (game.mode === 'hearts' ? (b.h > 0) - (a.h > 0) || b.h - a.h : 0) || b[key] - a[key] || a.n.localeCompare(b.n)); }
function gameRenderRank(box) {
  game.P.forEach(p => { p.was = p.s - p.d; });
  const now = gmSorted('s'), old = gmSorted('was'), max = Math.max(1, now[0].s, ...now.map(p => p.s));
  const list = gmk('div', 'gm-rank');
  const first = !game.hop; game.hop = 1;
  now.slice(0, 6).forEach((p, i) => {
    const r = gmk('div', 'gm-row' + (p.g === gameId ? ' me' : '') + (game.mode === 'hearts' && p.h <= 0 ? ' out' : ''));
    r.style.setProperty('--pc', gmColor(p.g));
    r.style.setProperty('--w0', (first ? p.was : p.s) / max * 100 + '%'); r.style.setProperty('--w1', p.s / max * 100 + '%');
    const pts = gmk('span', 'gm-pts', (first ? p.was : p.s).toLocaleString('en'));
    r.append(gmk('i', 'gm-no', i === 0 ? '\u{1F451}' : String(i + 1)), gmFace(p), gmk('span', 'gm-nm', p.g === gameId ? 'You' : p.n));
    if (game.mode === 'hearts') r.append(gmk('span', 'gm-hearts', p.h > 0 ? '\u2764\uFE0F'.repeat(p.h) : '\u{1F47B}'));
    if (p.st >= 3) r.append(gmk('span', 'gm-streak', '\u{1F525}' + p.st));
    if (p.d) r.append(gmk('span', 'gm-plus', '+' + p.d.toLocaleString('en')));
    r.append(pts);
    list.append(r);
    if (first && !musCalmSafe()) {
      const from = old.indexOf(p) - i;
      requestAnimationFrame(() => {
        if (from && r.animate) { const h = r.offsetHeight + 6; r.animate([{ transform: 'translateY(' + from * h + 'px)' }, { transform: 'translateY(' + from * h + 'px)', offset: 0.45 }, { transform: 'translateY(0) scale(1.03)', offset: 0.85 }, { transform: 'none' }], { duration: 1300, easing: 'cubic-bezier(.3,1.2,.4,1)' }); if (from > 0 && p.g === gameId) setTimeout(() => { if (game && game.phase === 'rank') { gameSound('up'); gameFeel([10, 40, 20]); } }, 620); }
        const t0 = performance.now(), run = t => { const k = Math.min(1, Math.max(0, (t - t0) / 700)); pts.textContent = Math.round(p.was + (p.s - p.was) * k).toLocaleString('en'); if (k < 1 && pts.isConnected) requestAnimationFrame(run); };
        run(t0);
      });
    } else pts.textContent = p.s.toLocaleString('en');
  });
  box.append(list);
  const rest = now.length - 6; if (rest > 0) box.append(gmk('p', 'gm-hint', '+' + rest + ' more'));
  box.append(gameReacts());
  if (game.paused) box.append(gmk('p', 'gm-hint', game.host ? (game.quiet >= 3 ? 'Still playing? ' : 'Paused. ') + '\u25B6 to go on' : 'Paused by ' + game.hostName));
  else { const b = gmk('i', 'gm-time thin'); b.style.animationDuration = GM_RANK_MS + 'ms'; box.append(b); }
}
function gameRenderPick(box) {
  const mine = game.turn === gameId, p = game.P.get(game.turn);
  const say = gmk('div', 'gm-win gm-popin', mine ? '\u{1F449} Your pick, worth double' : (p ? p.n : 'Someone') + ' is picking\u2026');
  const g = gmk('div', 'gm-tiles' + (mine ? ' mine' : ''));
  game.tiles.slice(0, 4).forEach(t => { const x = gmTopic(t.t), h = gmk('div', 'gm-th'); h.append(gmk('i', '', x.icon), gmk('small', '', x.name)); g.append(h); });
  game.tiles.forEach((t, i) => {
    const b = gmBtn('gm-tile', t.x ? '' : String(t.v), () => gameTap(i));
    b.disabled = !!t.x || !mine; b.dataset.v = t.v; if (t.x) b.classList.add('gone');
    b.setAttribute('aria-label', gmTopic(t.t).name + ' for ' + t.v);
    b.style.animationDelay = (game.n ? 0 : i * 45) + 'ms';
    g.append(b);
  });
  const bar = gmk('i', 'gm-time thin'); bar.style.animationDuration = GM_PICK_MS + 'ms'; bar.style.animationDelay = -(GM_PICK_MS - (game.pickEnds - Date.now())) + 'ms';
  box.append(say, g, bar, gmScores());
}
function gmScores() { const r = gmk('div', 'gm-dots'); gmSorted('s').slice(0, 6).forEach(p => { const s = gmk('span', 'gm-mini'); s.append(gmFace(p), document.createTextNode(p.s.toLocaleString('en'))); r.append(s); }); r.classList.add('gm-minis'); r.dataset.keep = '1'; return r; }
function gameRenderOver(box) {
  const now = gmSorted('s'), done = game.step === 9;
  const pod = gmk('div', 'gm-podium');
  [1, 0, 2].forEach(i => {
    const p = now[i];
    if (!p) return;
    const c = gmk('div', 'gm-pod p' + (i + 1) + (done ? ' up' : ''));
    const bar = gmk('div', 'gm-step'); bar.append(gmk('b', '', ['\u{1F947}', '\u{1F948}', '\u{1F949}'][i]), gmk('span', '', p.s.toLocaleString('en')));
    c.append(gmFace(p), gmk('span', 'gm-nm', p.g === gameId ? 'You' : p.n), bar);
    pod.append(c);
  });
  const w = now[0], solo = now.length < 2, tie = now[1] && now[1].s === w.s && (game.mode !== 'hearts' || now[1].h === w.h);
  const f = gmk('div', 'gm-fin' + (done ? ' up' : ''));
  f.append(gmk('div', 'gm-win', solo ? '\u{1F3C6} ' + w.s.toLocaleString('en') + ' points in ' + game.n + ' questions' : tie ? '\u{1F91D} It\u2019s a tie!' : '\u{1F3C6} ' + (w.g === gameId ? 'You win!' : w.n + ' wins!')));
  const aw = (game.aw || []).map(a => a[0] + ' ' + a[1] + ': ' + a[2]);
  if (aw.length) { const r = gmk('div', 'gm-awards'); aw.forEach(x => r.append(gmk('span', '', x))); f.append(r); }
  f.append(gameReacts());
  const row = gmk('div', 'gm-pick');
  /* Anyone can start the next one: whoever taps hosts it. */
  row.append(gmBtn('gm-next', '\u25B6 Play again', () => { gameFeel(20); if (game && !game.host) gamePref({ m: game.mode }); gameTrivia(); }), gmBtn('gm-stop', 'Change game', () => { gameClear(); game = null; gameRender(); }));
  f.append(row);
  box.append(pod, f);
}
document.addEventListener('girgir:channel', ev => { if (!(ev.detail && ev.detail.up)) { gameClear(); if (tables) tables.stop(); game = null; gameLeft = ''; gameScores = {}; gameRender(); } });
setTimeout(gameRender, 0);
stg.chat = [];
stg.recs = [];
stg.incoming = {};
let chatRenderT = 0;
function renderChatSoon() { if (!chatRenderT) chatRenderT = setTimeout(() => { chatRenderT = 0; renderChat(); }, 250); }
function chatAdd(item) {
  item.at = item.at || Date.now();
  stg.chat.push(item);
  if (stg.chat.length > 80) stg.chat.shift();
  if (stg.tab === 'chat' || stg.tab === 'clips') renderChat();
}
function fmtSize(b) { return b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
const MEDIA_ICON = { photo: '\u{1F5BC}️', video: '\u{1F3AC}', voice: '\u{1F399}️' };
/* Chat filter (owner, 1 December): small chips over the chat - All, Text,
   Media (photos, videos, voice notes), Links (messages with a web address),
   Places (shared locations). Only the kinds present are offered; kept for
   this call. Web addresses in messages are tappable. */
var chatFilter = 'all';
const CHAT_URL = /\bhttps?:\/\/[^\s<>"']+/gi;
function chatKinds(it) {
  if (it.type === 'loc') return ['places'];
  if (it.type === 'media') return ['media'];
  if (it.type === 'text') { CHAT_URL.lastIndex = 0; return CHAT_URL.test(it.s) ? ['text', 'links'] : ['text']; }
  return ['other'];
}
function chatTextNode(s) {
  const span = document.createElement('span');
  span.dir = 'auto';
  let last = 0;
  CHAT_URL.lastIndex = 0;
  let m;
  while ((m = CHAT_URL.exec(s))) {
    let url = m[0].replace(/[).,!?;:]+$/, '');
    if (m.index > last) span.append(s.slice(last, m.index));
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'st-link';
    a.textContent = url.replace(/^https?:\/\//, '').slice(0, 60) + (url.length > 68 ? '\u2026' : '');
    span.append(a);
    last = m.index + url.length;
    CHAT_URL.lastIndex = last;
  }
  if (last < s.length) span.append(s.slice(last));
  return span;
}
function paintChatFilter() {
  const bar = $('chatFilter');
  if (!bar) return;
  const have = new Set();
  stg.chat.forEach(it => chatKinds(it).forEach(k => have.add(k)));
  const kinds = [['all', 'All'], ['text', 'Text'], ['media', 'Media'], ['links', 'Links'], ['places', 'Places']].filter(([k]) => k === 'all' || have.has(k));
  if (chatFilter !== 'all' && !have.has(chatFilter)) chatFilter = 'all';
  bar.hidden = kinds.length < 3;
  bar.innerHTML = '';
  kinds.forEach(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cf-chip';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(chatFilter === k));
    b.onclick = () => { chatFilter = k; renderChat(); };
    bar.append(b);
  });
}
/* One text, place, photo, video or voice note as a row (Text and Pulse).
   Compact (0.98 / 0.45): name, text and a small time at the end. */
function chatRow(it) {
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const tm = it => mk('time', 'st-time', chatClock(it.at));
  if (it.type === 'text') {
    const row = mk('div', 'st-msg' + (it.me ? ' me' : ''));
    if (!it.me) row.append(mk('b', null, it.who));
    row.append(chatTextNode(it.s), tm(it));
    return row;
  } else if (it.type === 'loc') {
    const a = mk('a', 'st-clip shared');
    a.href = 'https://maps.google.com/?q=' + it.lat.toFixed(6) + ',' + it.lng.toFixed(6);
    a.target = '_blank';
    a.rel = 'noopener';
    a.append(mk('span', 'st-clip-ic', '\u{1F4CD}'), mk('b', null, it.me ? 'Your location' : it.who + '’s location'), mk('small', null, 'Open in Maps'), tm(it));
    return a;
  } else if (it.type === 'media') {
    const row = mk('div', 'st-clip shared file');
    const pct = it.size ? Math.min(100, Math.round(it.got / it.size * 100)) : 0;
    const what = (it.me ? 'You' : it.who) + ' · ' + it.kind;
    const state = it.state === 'sending' ? 'Sending ' + pct + '%'
      : it.state === 'receiving' ? 'Getting ' + pct + '% of ' + fmtSize(it.size)
      : it.state === 'sent' ? 'Sent · ' + fmtSize(it.size)
      : it.state === 'saved' ? 'Saved' + (it.where ? ' in ' + it.where : '')
      : it.state === 'ready' ? fmtSize(it.size)
      : it.state === 'saving' ? 'Saving\u2026'
      : it.state === 'notsaved' ? 'Not saved'
      : 'Did not arrive';
    row.append(mk('span', 'st-clip-ic', MEDIA_ICON[it.kind] || '\u{1F4CE}'), mk('b', null, what), mk('small', null, state), tm(it));
    if ((it.state === 'saved' || it.state === 'ready' || it.state === 'sent' || it.state === 'notsaved') && (it.uri || it.url)) {
      const open = mk('button', 'st-mini', it.kind === 'voice' && it.url ? '▶' : 'Open');
      open.onclick = () => openMedia(it);
      row.append(open);
      if (it.kind === 'voice' && it.blob) {
        const pd = mk('button', 'st-mini', '\u{1F3B5}');
        pd.setAttribute('aria-label', 'Use as a sound in calls');
        pd.title = 'Use as a sound in calls';
        pd.onclick = () => soundToPad(it.blob, cleanText(it.who || '').slice(0, 14) || 'Voice');
        row.append(pd);
      }
      if (!it.me && it.kind === 'voice' && it.blob) {
        const sv = mk('button', 'st-mini', '\u{1F4BE}');
        sv.setAttribute('aria-label', 'Save this voice note on the phone');
        sv.onclick = () => saveBlob(it.blob, it.name);
        row.append(sv);
      } else if (!it.me && !it.uri && it.blob && navigator.canShare) {
        const sv = mk('button', 'st-mini', 'Save');
        sv.onclick = () => saveByShare(it);
        row.append(sv);
      }
    }
    if (it.state === 'notsaved' && it.blob) {
      const again = mk('button', 'st-mini', 'Retry');
      again.title = it.err || '';
      again.onclick = () => mediaSaveAgain(it);
      row.append(again);
    }
    if (it.state === 'sending' || it.state === 'receiving') {
      const bar = mk('i', 'st-prog');
      bar.style.width = pct + '%';
      row.append(bar);
    }
    return row;
  }
}
function renderChat() {
  const box = $('stageChat');
  if (!box) return;
  if (stg.tab === 'clips') { renderClips(); return; }
  paintChatFilter();
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
  box.innerHTML = '';
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const shown = chatFilter === 'all' ? stg.chat : stg.chat.filter(it => chatKinds(it).includes(chatFilter));
  const qy = typeof chatQuery === 'string' ? chatQuery : '';
  const found = qy ? shown.filter(it => [it.s, it.who, it.kind, it.name].some(v => v && String(v).toLowerCase().includes(qy))) : shown;
  found.forEach(it => { const row = chatRow(it); if (row) box.append(row); });
  if (!stg.chat.length) box.append(mk('p', 'st-empty', 'Write to everyone below, or Share a photo, video, voice note or your location.'));
  else if (!shown.length) box.append(mk('p', 'st-empty', 'Nothing of that kind yet.'));
  if (atEnd || stg.chat.length < 4) box.scrollTop = box.scrollHeight;
}
/* 24-hour clock, or the day too if it was not today. */
function chatClock(at) {
  const d = new Date(at || Date.now());
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return d.toDateString() === new Date().toDateString() ? hm : d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hm;
}
function openMedia(it) {
  if (it.kind === 'voice' && it.url) { new Audio(it.url).play().catch(() => {}); return; }
  const S = saverPlugin();
  if (it.uri && S) { S.open({ uri: it.uri, mime: it.mime }).catch(() => toast('No app here opens it', 3000)); return; }
  if (it.url) { const a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); }
}
function saveByShare(it) {
  try { navigator.share({ files: [new File([it.blob], it.name, { type: it.mime })] }).catch(() => {}); } catch (e) { openMedia(it); }
}
/* Typing a chat message: the bars stay as they are (owner, 28 December), the
   messages between them give the room; when the keyboard covers the page
   instead of shrinking it, the page leaves room for it (--kb). */
var kbLeast = { w: 0, h: 0 };
function chatKb() {
  const vv = window.visualViewport;
  const zoomed = vv && vv.scale > 1.02;
  /* From the screen's own bottom edge: an iPhone changes innerHeight as its
     keyboard comes, the page keeps its height. */
  const end = ui.views.live.getBoundingClientRect().bottom + scrollY;
  /* An iPhone (iOS 26 on) stops counting its strip with the tick a second
     after the keyboard is up, though it still covers the page: the least
     height seen in one go of typing is the true one. No jump either. */
  if (vv && !zoomed) {
    const w = Math.round(vv.width);
    if (kbLeast.w !== w || vv.height < kbLeast.h || vv.height > kbLeast.h + 160) kbLeast = { w, h: vv.height };
  }
  const kb = vv && !zoomed ? Math.max(0, Math.round(end - kbLeast.h)) : 0;
  document.body.style.setProperty('--kb', kb + 'px');
  /* An iPhone slides the page up to show the box, and the top bar with it.
     The box already has its room, so the page goes back where it was. */
  if (vv && !zoomed && (vv.offsetTop > 1 || scrollY > 0)) scrollTo(0, 0);
}
/* The table games' text boxes get the same room (a guess, my own word). */
const typeBox = t => (!t ? '' : t.id === 'chatIn' ? 'chat' : t.id === 'pulseIn' ? 'clips' : t.matches && t.matches('.tg-key, .tg-in') ? 'games' : '');
document.addEventListener('focusin', e => {
  const tab = typeBox(e.target);
  if (!tab) return;
  document.body.classList.add('typing');
  stg.pinnedAt = Date.now();
  kbLeast = { w: 0, h: 0 };
  if (tab !== 'games') stageShow(tab);
  chatKb();
});
document.addEventListener('focusout', e => {
  if (!typeBox(e.target)) return;
  document.body.classList.remove('typing');
  document.body.style.removeProperty('--kb');
  /* The page grows back a moment after the keyboard goes. */
  barHold = Date.now() + 450;
  setTimeout(() => { barSize(); callFit(); }, 480);
});
/* A tap beside the box puts the keyboard away. It goes by where the finger
   went down: the page can move under it as the keyboard comes. */
let tapBeside = false;
document.addEventListener('pointerdown', e => {
  tapBeside = !!typeBox(document.activeElement) && !!e.target.closest('#viewLive .stage, #viewLive .people-box') && !e.target.closest('input, button, a, label, form, .tg-mask');
}, true);
document.addEventListener('click', () => { if (tapBeside && typeBox(document.activeElement)) document.activeElement.blur(); tapBeside = false; });
if (window.visualViewport) ['resize', 'scroll'].forEach(n => window.visualViewport.addEventListener(n, () => { if (document.body.classList.contains('typing')) chatKb(); }));
[['chatForm', 'chatIn'], ['pulseForm', 'pulseIn']].forEach(([form, box]) => {
  if ($(form)) $(form).addEventListener('submit', e => { e.preventDefault(); if (!chatSay($(box).value)) return; $(box).value = ''; if (box === 'pulseIn') pulseSet('stream'); });
});
/* Text to everyone; true when it went. */
function chatSay(v) {
  const s = cleanText(v).slice(0, 500);
  if (!s) return false;
  if (!anyLinkOpen()) { toast('Not linked'); return false; }
//#wifi
  sendAll({ t: 'txt', s });
//#cell
  const fh = house && houseLoad();
  if (fh && fh.kind === 'friend') {
    const x = { id: dmNewId(), at: Date.now(), s, st: 'q' };
    dmTake(fh.key, [x], true);
    if (sendAll({ t: 'txt', s, id: x.id, at: x.at })) dmMark(fh.key, [x.id], 'd');
  } else sendAll({ t: 'txt', s });
//#both
  chatAdd({ type: 'text', me: true, who: 'You', s });
  return true;
}
function takeText(m, who) {
  const s = cleanText(m.s).slice(0, 500);
  if (!s) return;
//#cell
  /* A friend call's text is also their thread's (already there: no more). */
  if (m.id && !dmFromCall(m)) return;
//#both
  chatAdd({ type: 'text', who, s });
  buzz(20);
  stageShow('chat', true);
  if (stg.tab !== 'chat' && stg.tab !== 'clips') toast('\u{1F4AC} ' + who + ': ' + clipText(s, 40), 3500);
}

/* Sending: in pieces over the call (phone to phone, Wi-Fi or not), waiting
   whenever a link has half a megabyte still to go, so talking keeps up. */
/* 16 KB a piece (0.98 / 0.45): Safari refuses to send a message of 64 KB
   or more over a call, and 48 KB of photo is over 64 KB once written as
   text, so photos from an iPhone never arrived. 16 KB is what every
   browser takes. */
const FT_CHUNK = 16 * 1024;
function onMobileData() {
  const b = document.querySelector('.brand .g5');
  if (b && b.dataset.kind) return b.dataset.kind === 'cell';
  const c = navigator.connection;
  return !!(c && c.type === 'cellular');
}
function openLinks() { return [dc].concat(extras.map(x => x.dc)).filter(c => c && c.readyState === 'open'); }
async function drainLinks() {
  for (let n = 0; n < 4000; n++) {
    if (!openLinks().some(c => c.bufferedAmount > 512 * 1024)) return;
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
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    if (!out) return f;
    return new File([out], String(f.name || 'photo').replace(/\.hei[cf]$/i, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return f; }
}
function mediaKind(mime) { return /^image\//.test(mime) ? 'photo' : /^video\//.test(mime) ? 'video' : /^audio\//.test(mime) ? 'voice' : ''; }
//#wifi
async function sendMedia(blob, name) {
//#cell
async function sendMedia(blob, name, dm) {
//#both
  const kind = mediaKind(blob.type || '');
  if (!kind) { pop('Not sent', 'Only photos, videos and voice notes can be sent.', 'err'); return; }
  if (!anyLinkOpen()) { toast('Not linked'); return; }
  if (onMobileData() && blob.size > 1048576) {
    const ok = await askCard('\u{1F4F6} On mobile data', 'This ' + kind + ' is ' + fmtSize(blob.size) + '. It uses that much of your data, and of everyone who gets it. On Wi-Fi it is free.', 'Send anyway', 'Not now');
    if (!ok) return;
  }
  const id = Math.random().toString(36).slice(2, 10);
  const item = { type: 'media', me: true, who: 'You', kind, name, size: blob.size, got: 0, state: 'sending', url: URL.createObjectURL(blob), mime: blob.type };
  chatAdd(item);
  stg.pinnedAt = Date.now();
  if (!sosSend) stageShow('chat');
//#cell
  /* In a friend call it is also in their thread. */
  const fhm = house && houseLoad();
  if (!dm && fhm && fhm.kind === 'friend') dm = dmMediaOut(fhm.key, blob, name, kind);
//#both
  sendAll({ t: 'fstart', id, name: String(name || kind).slice(0, 80), mime: blob.type, size: blob.size, sos: sosSend || undefined });
  for (let off = 0, i = 0; off < blob.size; off += FT_CHUNK, i++) {
    if (!anyLinkOpen()) { item.state = 'failed'; renderChat(); return; }
    await drainLinks();
    if (!sendAll({ t: 'fchunk', id, i, d: b64of(await blob.slice(off, off + FT_CHUNK).arrayBuffer()) })) {
      soundLog('a ' + kind + ' could not be sent');
      item.state = 'failed'; renderChat(); return;
    }
    item.got = Math.min(blob.size, off + FT_CHUNK);
    renderChatSoon();
  }
  sendAll({ t: 'fend', id });
  item.state = 'sent';
//#cell
  if (dm) dmMark(dm.key, [dm.id], 'd');
//#both
  renderChat();
}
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
const FT_KEEP_MAX = 25 * 1048576;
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
/* Receiving: saved straight to the phone as it arrives (the app: Pictures,
   Movies or Music / Girgir; a browser: a download), never shown here. */
function takeFile(m, who) {
  const S = saverPlugin();
  if (m.t === 'fstart') {
    const mime = String(m.mime || ''), kind = mediaKind(mime);
    if (!kind || !m.id || stg.incoming[m.id]) return;
    const item = { type: 'media', who, kind, name: cleanText(m.name).replace(/[\\/]/g, '_').slice(0, 80) || kind, size: Number(m.size) || 0, got: 0, state: 'receiving', mime, sos: String(m.sos || '').slice(0, 16) };
    const inc = { item, parts: [], chain: Promise.resolve(), nid: null, failed: false };
    stg.incoming[m.id] = inc;
    /* Photos and videos save straight to the phone; a voice note stays in
       Girgir (▶ in Chat) unless they tap Save: quieter for the phone. */
    if (S && kind !== 'voice') inc.chain = S.start({ name: item.name, mime }).then(r => { inc.nid = r.id; }).catch(() => { inc.failed = true; });
    chatAdd(item);
    stageShow('chat', true);
    toast(MEDIA_ICON[kind] + ' ' + who + ' is sending a ' + (kind === 'voice' ? 'voice note' : kind), 2500);
  } else if (m.t === 'fchunk') {
    const inc = stg.incoming[m.id];
    if (!inc || inc.failed) return;
    const d = String(m.d || '');
    inc.item.got += Math.floor(d.length * 3 / 4);
    if (S && inc.item.kind !== 'voice') inc.chain = inc.chain.then(() => inc.failed ? null : S.append({ id: inc.nid, b64: d })).catch(e => { inc.failed = true; inc.err = String((e && e.message) || e); });
    /* A copy is kept as it arrives (up to 25 MB, 0.98 / 0.45): a photo that
       came through is never lost because saving it on the phone failed. */
    if (!S || inc.item.kind === 'voice' || inc.item.size <= FT_KEEP_MAX) inc.parts.push(d);
    renderChatSoon();
  } else if (m.t === 'fend') {
    const inc = stg.incoming[m.id];
    if (!inc) return;
    delete stg.incoming[m.id];
    const item = inc.item;
    /* Pieces missing (the sender's browser refused them): say so, rather
       than save half a photo. */
    if (item.size && item.got < item.size) {
      item.state = 'failed';
      if (S && inc.nid) S.cancel({ id: inc.nid }).catch(() => {});
      soundLog('a ' + item.kind + ' arrived incomplete (' + item.got + ' of ' + item.size + ')');
      renderChat();
      return;
    }
    if (inc.parts.length) {
      const blob = new Blob(inc.parts.map(b => Uint8Array.from(atob(b), c => c.charCodeAt(0))), { type: item.mime });
      item.blob = blob;
      item.url = URL.createObjectURL(blob);
      if (item.sos && item.kind === 'photo') sosPhotoIn(item);
    }
//#cell
    { const fhi = house && houseLoad(); if (fhi && fhi.kind === 'friend') item.dmId = dmMediaIn(fhi.key, item); }
//#both
    if (S && item.kind !== 'voice') {
      inc.chain.then(() => { if (inc.failed) throw new Error(inc.err || 'failed'); return S.finish({ id: inc.nid }); })
//#wifi
        .then(r => { item.state = 'saved'; item.uri = r.uri; item.where = r.where; buzz(30); renderChat(); })
//#cell
        .then(r => { item.state = 'saved'; item.uri = r.uri; item.where = r.where; dmMediaSaved(item); buzz(30); renderChat(); })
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
      if (item.kind !== 'voice' && item.url) {
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.name;
        document.body.append(a);
        a.click();
        a.remove();
        item.state = 'saved';
        item.where = 'Downloads';
      }
      buzz(30);
      renderChat();
    }
  }
}
if ($('sharePhoto')) $('sharePhoto').onclick = () => { const p = $('mediaPick'); p.accept = 'image/*'; p.click(); };
if ($('shareVideo')) $('shareVideo').onclick = () => { const p = $('mediaPick'); p.accept = 'video/*'; p.click(); };
if ($('mediaPick')) $('mediaPick').onchange = async () => {
  const files = [...$('mediaPick').files];
  $('mediaPick').value = '';
  openShare(false);
  for (const f of files) {
    const j = await heicToJpeg(f);
    await sendMedia(j, j.name || f.name);
  }
};
if ($('shareVoice')) $('shareVoice').onclick = () => { openShare(false); recToggle(); };

/* A small question card: two buttons, or a box to type in. */
function askCard(title, text, yes, no, input) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet ask-sheet';
    const card = document.createElement('div');
    card.className = 'sheet-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    const h = document.createElement('h2');
    h.className = 'ask-title';
    h.textContent = title;
    card.append(h);
    if (text) { const p = document.createElement('p'); p.className = 'snd-hint'; p.textContent = text; card.append(p); }
    let box = null;
    if (input != null) {
      box = document.createElement('input');
      box.type = 'text'; box.maxLength = 40; box.value = input; box.dir = 'auto';
      box.className = 'ask-in';
      card.append(box);
    }
    const row = document.createElement('div');
    row.className = 'help-foot';
    const b1 = document.createElement('button'); b1.className = 'btn primary'; b1.textContent = yes;
    const b2 = document.createElement('button'); b2.className = 'btn'; b2.textContent = no;
    const done = v => { wrap.remove(); resolve(v); };
    b1.onclick = () => done(box ? (cleanText(box.value).slice(0, 40) || input) : true);
    b2.onclick = () => done(box ? null : false);
    wrap.addEventListener('click', e => { if (e.target === wrap) done(box ? null : false); });
    row.append(b1, b2);
    card.append(row);
    wrap.append(card);
    document.body.append(wrap);
    if (box) setTimeout(() => { box.focus(); box.select(); }, 50);
  });
}

/* Record: ⏺ under Ping records a voice note (with your voice effect) on
   this phone; it lands in Clips to play, send to everyone or delete. */
var recSession = null;
const REC_MAX_MS = 5 * 60 * 1000;
async function recToggle() {
  if (recSession) { recStop(); return; }
  if (typeof MediaRecorder === 'undefined') { pop('No recording here', 'This browser cannot record.', 'err'); return; }
  /* The one microphone (0.96 / 0.43), never a second one. */
  try { await acquireMic(); } catch (e) { toast(micBlockedText(), 4000); return; }
  const stream = micRaw, own = false;
  const ctx = audio();
  const src = ctx.createMediaStreamSource(stream), g = ctx.createGain(), dest = ctx.createMediaStreamDestination();
  g.gain.value = micGain / 100;
  let tail = g, built = null;
  if (voice !== 'off' && !micDirect) { try { built = buildVoice(ctx, voice); if (built) { g.connect(built.input); tail = built.output; } } catch (e) { built = null; } }
  src.connect(g);
  tail.connect(dest);
  /* A level reader for the recorder's moving wave (0.94 / 0.41). */
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  tail.connect(an);
  const chunks = [];
  let mr;
  try { mr = new MediaRecorder(dest.stream); } catch (e) { if (own) stream.getTracks().forEach(t => t.stop()); return; }
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.start(500);
  recSession = { mr, chunks, start: Date.now(), stream, own, src, g, built, voice, an, paused: false, pausedMs: 0, pausedAt: 0 };
  recSession.tick = setInterval(() => { renderClips(); recDeckPaint(); if (recElapsed(recSession) > REC_MAX_MS) recStop(); }, 500);
  const b = $('btnRec');
  if (b) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', 'Stop recording'); }
  stg.pinnedAt = Date.now();
  stageShow('clips');
  recDeckShow(true);
}
/* How long it has recorded, leaving out the pauses. */
function recElapsed(r) { return (r.paused ? r.pausedAt : Date.now()) - r.start - r.pausedMs; }
function recPause() {
  const r = recSession;
  if (!r) return;
  try {
    if (r.paused) { r.mr.resume(); r.pausedMs += Date.now() - r.pausedAt; r.paused = false; }
    else { r.mr.pause(); r.pausedAt = Date.now(); r.paused = true; }
  } catch (e) { return; }
  buzz(8);
  recDeckPaint();
  renderClips();
}
/* The recorder deck (0.94 / 0.41): while recording, Pulse is all recorder:
   a blinking REC light and the time on the left, the sound as a moving wave
   in the middle, Pause and Stop on the right. */
let recRaf = 0;
function recDeckShow(on) {
  const stage = $('stage');
  if (!stage) return;
  let d = $('recDeck');
  if (on && !d) {
    d = document.createElement('div');
    d.id = 'recDeck';
    d.className = 'rec-deck-pane';
    d.innerHTML = '<div class="rd-left"><span class="rd-light" aria-hidden="true"></span><b class="rd-state">REC</b><span class="rd-time" id="recDeckTime">0:00</span></div>' +
      '<canvas class="rd-wave" id="recDeckWave" aria-hidden="true"></canvas>' +
      '<div class="rd-btns"><button class="rd-btn" id="btnRecPause" aria-label="Pause recording"></button>' +
      '<button class="rd-btn stop" id="btnRecStop" aria-label="Stop recording"><i></i></button></div>';
    stage.append(d);
    $('btnRecPause').onclick = recPause;
    $('btnRecStop').onclick = () => recStop();
  }
  if (d) d.hidden = !on;
  stage.classList.toggle('recording', !!on);
  cancelAnimationFrame(recRaf);
  if (on) { recDeckPaint(); recRaf = requestAnimationFrame(recDeckFrame); }
}
function recDeckPaint() {
  const r = recSession, d = $('recDeck');
  if (!r || !d) return;
  const s = Math.floor(recElapsed(r) / 1000);
  $('recDeckTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  d.classList.toggle('paused', r.paused);
  d.querySelector('.rd-state').textContent = r.paused ? 'PAUSED' : 'REC';
  const pb = $('btnRecPause');
  pb.innerHTML = r.paused ? '<i class="play"></i>' : '<i class="bars"></i>';
  pb.setAttribute('aria-label', r.paused ? 'Carry on recording' : 'Pause recording');
}
function recDeckFrame() {
  const r = recSession, c = $('recDeckWave');
  if (!r || !c) return;
  const { w, h } = fitCanvas(c);
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  const buf = new Float32Array(r.an.fftSize);
  r.an.getFloatTimeDomainData(buf);
  g.lineWidth = Math.max(2, h / 60);
  g.strokeStyle = r.paused ? 'rgba(240, 168, 48, 0.5)' : '#e2574c';
  g.beginPath();
  for (let i = 0; i < buf.length; i += 4) {
    const x = i / (buf.length - 1) * w, y = h / 2 + (r.paused ? 0 : buf[i]) * h * 0.9;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke();
  recRaf = requestAnimationFrame(recDeckFrame);
}
function recStop() {
  const r = recSession;
  recSession = null;
  if (!r) return;
  clearInterval(r.tick);
  recDeckShow(false);
  setTimeout(micPolicy, 0);
  const ms = recElapsed(r);
  r.mr.onstop = () => {
    if (r.own) r.stream.getTracks().forEach(t => t.stop());
    try { r.src.disconnect(); r.g.disconnect(); } catch (e) {}
    if (r.built) r.built.nodes.forEach(n => { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
    if (ms < 500 || !r.chunks.length) { renderClips(); return; }
    const blob = new Blob(r.chunks, { type: (r.mr.mimeType || 'audio/webm').split(';')[0] });
    stg.recs.unshift({ blob, url: URL.createObjectURL(blob), ms, voice: r.voice, at: Date.now(), n: (stg.recN = (stg.recN || 0) + 1) });
    if (stg.recs.length > 8) { const old = stg.recs.pop(); URL.revokeObjectURL(old.url); }
    renderClips();
  };
  try { r.mr.stop(); } catch (e) {}
  const b = $('btnRec');
  if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Record a voice note'); }
}
if ($('btnRec')) $('btnRec').onclick = () => recToggle();
function recRow(r) {
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const mmss = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const ext = /mp4/.test(r.blob.type) ? 'm4a' : 'webm', row = mk('div', 'st-clip rec');
  const key = (t, label, fn) => { const b = mk('button', 'st-mini', t); b.setAttribute('aria-label', label); b.onclick = fn; return b; };
  const face = r.voice && r.voice !== 'off' ? ' ' + voiceInfo(r.voice).face : '';
  row.append(mk('b', null, 'Recording' + face + ' \u00b7 ' + mmss(r.ms)),
    key('\u25B6', 'Play recording ' + r.n, () => { new Audio(r.url).play().catch(() => {}); }),
    key('Send', 'Send recording ' + r.n, () => sendMedia(new File([r.blob], 'voice-note-' + r.n + '.' + ext, { type: r.blob.type }), 'voice note ' + r.n)),
    key('\u{1F4BE}', 'Save recording ' + r.n + ' on this phone', () => saveBlob(r.blob, 'recording-' + r.n + '.' + ext)),
    key('\u2715', 'Delete recording ' + r.n, () => { stg.recs = stg.recs.filter(x => x !== r); URL.revokeObjectURL(r.url); renderClips(); }));
  return row;
}

