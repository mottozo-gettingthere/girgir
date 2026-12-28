/* Table games for GirGir's Games pane (owner, 28 December): What's my word?,
   Ludo and Carioca. Loaded when Games opens, the same file for both pages.

   One phone is the host: it keeps the whole game, decides every move and
   sends everyone the new state after each one ({t:'tg', k:'st'}). The others
   only ask ({k:'act'}), so no two phones can disagree. A player whose phone
   goes quiet is played by the computer until they are back.
   What only one player may see (a hand of cards, the secret word) travels in
   `h` under their id and is shown on their phone alone. */
(function (root) {
  'use strict';
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ================= Ludo: the rules ================= */
  /* The 52 squares round the board as [row, column] of a 15 x 15 grid. A piece's
     place is a number: -1 waiting, 0-50 round the board, 51-55 its own lane,
     56 home. */
  const L_PATH = [];
  (function () {
    const run = (r, c, dr, dc, n) => { for (let i = 0; i < n; i++) L_PATH.push([r + dr * i, c + dc * i]); };
    run(6, 1, 0, 1, 5); run(5, 6, -1, 0, 6); run(0, 7, 0, 1, 1);
    run(0, 8, 1, 0, 6); run(6, 9, 0, 1, 6); run(7, 14, 1, 0, 1);
    run(8, 14, 0, -1, 6); run(9, 8, 1, 0, 6); run(14, 7, 0, -1, 1);
    run(14, 6, -1, 0, 6); run(8, 5, 0, -1, 6); run(7, 0, -1, 0, 2);
  })();
  const L_LANE = [i => [7, 1 + i], i => [1 + i, 7], i => [7, 13 - i], i => [13 - i, 7]];
  const L_YARD = [[2.5, 2.5], [2.5, 11.5], [11.5, 11.5], [11.5, 2.5]];
  const L_COLS = ['#ff6b6b', '#4fd08a', '#ffd25a', '#6aa8ff'];
  const L_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const lSeats = n => n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  const lSquare = (col, p) => (p >= 0 && p <= 50 ? (col * 13 + p) % 52 : -1);
  function lWhere(col, p, i, n) {
    if (p < 0) { const y = L_YARD[col], o = n === 2 ? [[-0.9, 0], [0.9, 0]] : [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]; return [y[0] + o[i][1], y[1] + o[i][0]]; }
    if (p <= 50) return L_PATH[lSquare(col, p)];
    return L_LANE[col](p - 51);
  }
  function lMoves(tk, d) { const o = []; tk.forEach((p, i) => { if (p < 0 ? d === 6 : p + d <= 56) o.push(i); }); return o; }
  /* Who is sent back when seat s's piece lands on place `to`. */
  function lHits(tks, cols, s, to) {
    const sq = lSquare(cols[s], to), o = [];
    if (sq < 0 || L_SAFE.has(sq)) return o;
    tks.forEach((tk, j) => { if (j !== s) tk.forEach((p, i) => { if (lSquare(cols[j], p) === sq) o.push([j, i]); }); });
    return o;
  }
  function lBest(tks, cols, s, d) {
    let best = -1, bv = -1e9;
    lMoves(tks[s], d).forEach(i => {
      const p = tks[s][i], to = p < 0 ? 0 : p + d, sq = lSquare(cols[s], to);
      const v = lHits(tks, cols, s, to).length * 100 + (to === 56 ? 80 : 0) + (p < 0 ? 60 : 0) + (sq >= 0 && L_SAFE.has(sq) ? 25 : 0) + (to > 50 ? 20 : 0) + to * 0.3;
      if (v > bv) { bv = v; best = i; }
    });
    return best;
  }

  /* ================= Carioca: the rules =================
     Two packs with their four jokers, 108 cards; 12 each. Every round asks for
     trios (three of a number) and runs (escalas: four in a row, one suit, the
     ace low or high but not both). Lay exactly what the round asks, one joker
     at most in each; from your next turn add cards to anything on the table.
     Out of cards ends the round; the others count what they hold. Fewest
     points wins. */
  const C_ROUNDS = [[2, 0], [1, 1], [0, 2], [3, 0], [2, 1], [1, 2], [0, 3]];
  const cType = c => c % 54, cJoker = c => cType(c) > 51;
  const cRank = c => (cJoker(c) ? 0 : cType(c) % 13 + 1), cSuit = c => (cJoker(c) ? -1 : Math.floor(cType(c) / 13));
  const cPts = c => (cJoker(c) ? 25 : cRank(c) === 1 ? 15 : Math.min(10, cRank(c)));
  const cSum = h => h.reduce((a, c) => a + cPts(c), 0);
  const cName = r => { const [t, e] = C_ROUNDS[r]; return [t && t + (t > 1 ? ' trios' : ' trio'), e && e + (e > 1 ? ' runs' : ' run')].filter(Boolean).join(' + '); };
  /* The best way to lay what round r asks out of this hand, or null. */
  function cSolve(hand, r) {
    const [needT, needE] = C_ROUNDS[r], cnt = new Array(52).fill(0), js = hand.filter(cJoker);
    hand.forEach(c => { if (!cJoker(c)) cnt[cType(c)]++; });
    const runs = [];
    for (let s = 0; s < 4; s++) for (let lo = 1; lo <= 11; lo++) {
      const t = [0, 1, 2, 3].map(i => s * 13 + (lo + i - 1) % 13), miss = t.map((x, i) => (cnt[x] ? -1 : i)).filter(i => i >= 0);
      if (!miss.length) runs.push({ s, lo, t, j: -1 });
      if (js.length) { if (miss.length === 1) runs.push({ s, lo, t, j: miss[0] }); else if (!miss.length) for (let i = 0; i < 4; i++) runs.push({ s, lo, t, j: i }); }
    }
    let best = null, bv = -1, steps = 0;
    const trios = (left, jk, picked) => {
      const by = new Array(14).fill(0);
      for (let i = 0; i < 52; i++) by[i % 13 + 1] += left[i];
      const val = k => (k === 1 ? 15 : Math.min(10, k)), out = [];
      let j = jk;
      while (out.length < needT) {
        let k = 0, v = -1;
        for (let i = 1; i <= 13; i++) if (by[i] >= 3 && val(i) > v) { k = i; v = val(i); }
        let w = 0;
        if (!k && j > 0) { for (let i = 1; i <= 13; i++) if (by[i] === 2 && val(i) > v) { k = i; v = val(i); } w = 1; }
        if (!k) return;
        by[k] -= 3 - w; j -= w; out.push({ r: k, j: w });
      }
      let sum = 0;
      picked.forEach(x => x.t.forEach((t, i) => { sum += x.j === i ? 0.1 : cPts(t); }));
      out.forEach(x => { sum += val(x.r) * (3 - x.j) + x.j * 0.1; });
      if (sum > bv) { bv = sum; best = { runs: picked.slice(), trios: out }; }
    };
    const go = (from, left, jk, picked) => {
      if (steps++ > 40000) return;
      if (picked.length === needE) return trios(left, jk, picked);
      for (let i = from; i < runs.length; i++) {
        const x = runs[i];
        if (x.j >= 0 && !jk) continue;
        const l = left.slice();
        let ok = true;
        x.t.forEach((t, k) => { if (k !== x.j && --l[t] < 0) ok = false; });
        if (ok) { picked.push(x); go(i, l, jk - (x.j >= 0 ? 1 : 0), picked); picked.pop(); }
      }
    };
    go(0, cnt, js.length, []);
    if (!best) return null;
    const pool = hand.slice(), take = f => { const i = pool.findIndex(f); return pool.splice(i, 1)[0]; };
    const groups = [];
    best.runs.forEach(x => groups.push({ k: 'e', s: x.s, lo: x.lo, c: x.t.map((t, i) => (i === x.j ? take(cJoker) : take(c => cType(c) === t))) }));
    best.trios.forEach(x => { const c = []; for (let i = 0; i < 3 - x.j; i++) c.push(take(y => cRank(y) === x.r)); if (x.j) c.push(take(cJoker)); groups.push({ k: 't', r: x.r, c }); });
    return groups;
  }
  /* Where card c fits on a group on the table: 'hi', 'lo', 'any' or ''. */
  function cFits(m, c) {
    if (m.k === 't') return cJoker(c) || cRank(c) === m.r ? 'any' : '';
    const hi = m.lo + m.c.length - 1;
    if (cJoker(c)) return hi < 14 ? 'hi' : m.lo > 1 ? 'lo' : '';
    if (cSuit(c) !== m.s) return '';
    const r = cRank(c);
    if (hi < 14 && (r === hi + 1 || (r === 1 && hi === 13))) return 'hi';
    if (m.lo > 1 && r === m.lo - 1) return 'lo';
    return '';
  }
  function cAdd(m, c) { const w = cFits(m, c); if (!w) return false; if (w === 'lo') { m.c.unshift(c); m.lo--; } else m.c.push(c); return true; }
  /* How little a card helps this hand (for the computer's discard). */
  function cWaste(hand, c, r) {
    if (cJoker(c)) return -100;
    const [t, e] = C_ROUNDS[r];
    let near = 0;
    hand.forEach(x => {
      if (x === c || cJoker(x)) return;
      if (t && cRank(x) === cRank(c)) near += 6;
      if (e && cSuit(x) === cSuit(c)) { const d = Math.abs(cRank(x) - cRank(c)); if (d > 0 && d < 4) near += 5 - d; }
    });
    return cPts(c) * 0.3 - near * 2;
  }

  /* ================= What's my word? ================= */
  const WORDS = {
    '\u{1F43E} Animal': 'elephant giraffe penguin shark camel monkey rabbit tiger dolphin owl crocodile butterfly spider turtle kangaroo octopus peacock hedgehog flamingo bee whale parrot snail wolf squirrel zebra koala bat crab falcon',
    '\u{1F355} Food': 'pizza sushi pancake watermelon popcorn chocolate burger honey dates falafel spaghetti pineapple ice cream soup cheese sandwich mango omelette garlic donut lemon coconut kebab salad cupcake olive potato strawberry hummus empanada',
    '\u{1F3E0} At home': 'pillow umbrella mirror scissors toothbrush blanket ladder candle key sofa fridge clock lamp broom soap carpet bucket kettle towel stairs curtain hammer remote vacuum fan',
    '\u{1F30D} Place': 'beach airport desert hospital school museum volcano castle farm cinema library bridge island supermarket zoo waterfall lighthouse stadium cave bakery jungle hotel playground moon garden',
    '\u{1F3C3} Action': 'swimming dancing sneezing fishing sleeping cooking climbing whistling painting juggling skating crying yawning singing driving tickling camping surfing knitting snoring boxing hiding laughing jumping reading',
    '\u{1F9D1}\u200D\u{1F680} Person': 'doctor pilot astronaut firefighter clown teacher king chef pirate dentist farmer magician barber detective singer goalkeeper baby twins vampire grandma photographer robot superhero queen mermaid',
    '\u{1F697} Thing': 'bicycle helicopter camera guitar balloon rocket backpack passport telescope robot drum treasure snowman kite submarine medal candle compass tractor puzzle trophy wallet train anchor tent',
    '\u{1F308} Nature': 'rainbow thunder snow sunset cactus tornado river cloud star earthquake forest mountain ocean lightning shadow fog leaf sand wind iceberg'
  };
  const WLIST = [];
  Object.keys(WORDS).forEach(k => WORDS[k].replace('ice cream', 'ice_cream').split(' ').forEach(w => { w = w.replace('_', ' '); if (!WLIST.some(x => x.w === w)) WLIST.push({ w, k }); }));

  /* Two spellings of one word are the same guess: capitals, accents, spaces
     and the ways an alef or a final letter is written do not count. */
  const wPlain = w => String(w).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]|\u0640/gu, '').replace(/[\u0671\u0649]/g, c => (c === '\u0649' ? '\u064A' : '\u0627')).replace(/\u0629/g, '\u0647');
  const wSame = (a, b) => { const x = wPlain(a), y = wPlain(b); return x ? x === y : String(a).trim() === String(b).trim(); };
  /* Not letters: shown from the start, and skipped when typing. */
  const wFix = c => /[\s'\u2019\-.,&!?]/.test(c);

  const GAMES = {
    word: { name: 'My word', full: 'What\u2019s my word?', icon: '\u{1F92B}', c: '#b68cff', min: 2, max: 8,
      how: [['\u{1F92B}', 'Pick a secret word'], ['\u{1F5E3}\uFE0F', 'Describe it without saying it'], ['\u{1F44B}', 'Tap whoever guesses it']] },
    ludo: { name: 'Ludo', full: 'Ludo', icon: '\u{1F3B2}', c: '#ff6b6b', min: 2, max: 4, bots: true,
      how: [['\u{1F3B2}', 'Roll. A 6 brings a piece out and rolls again'], ['\u{1F4A5}', 'Land on others to send them back'], ['\u2B50', 'Stars are safe. All home first wins']] },
    carioca: { name: 'Carioca', full: 'Carioca', icon: '\u{1F0CF}', c: '#4fd08a', min: 2, max: 4, bots: true,
      how: [['\u{1F447}', 'Take a card, then drop one. Drag to move your cards'], ['\u{1F0CF}', 'Trio: 3 of a number. Run: 4 in a row, same suit'], ['\u{1F3C1}', 'Lay down, then add your other cards to any group. First with no cards wins the round']] }
  };

  const CSS = `
.tg { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; position: relative; }
.tg-top { flex: none; display: flex; align-items: center; gap: 6px; min-height: 36px; }
.tg-top > b { flex: 1 1 auto; min-width: 0; font: 700 var(--fs-15)/1.15 var(--sans); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tg-face { --pc: #6aa8ff; position: relative; flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--pc); color: #10131a; font: 800 var(--fs-14)/1 var(--sans); }
.tg-face.on { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--white); }
.tg-face.off { filter: grayscale(.8); opacity: .6; }
.tg-face i { position: absolute; right: -5px; bottom: -5px; min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; background: var(--bg); color: var(--white); font: 700 var(--fs-11)/18px var(--sans); text-align: center; }
.tg-x { flex: none; min-width: 40px; height: 36px; padding: 0 10px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel-2); color: var(--fg); font: 600 var(--fs-14)/1 var(--sans); cursor: pointer; }
.tg-x.sure { background: var(--bad); color: var(--white); }
.tg-mid { flex: 1 1 0; min-height: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 12px; text-align: center; }
.tg-big { font: 800 var(--fs-28)/1.15 var(--sans); text-wrap: balance; }
.tg-ic { font-size: 46px; line-height: 1; }
.tg-say { margin: 0; font: 600 var(--fs-15)/1.3 var(--sans); color: var(--muted); text-align: center; }
.tg-row { flex: none; display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; }
.tg-b { min-height: 48px; padding: 0 16px; border: 0; border-radius: 16px; background: var(--panel-2); color: var(--fg); font: 700 var(--fs-15)/1.1 var(--sans); cursor: pointer; }
.tg-b.go { background: var(--mint); color: var(--bg); }
.tg-b.wide { flex: 1 1 100%; min-height: 56px; font-size: var(--fs-18); }
.tg-b:disabled { opacity: .38; cursor: default; }
.tg-b:active:not(:disabled) { transform: scale(.96); }
.tg-who { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px 0 6px; border: 0; border-radius: 22px; background: var(--panel-2); color: var(--fg); font: 700 var(--fs-15)/1 var(--sans); }
button.tg-who { cursor: pointer; min-height: 52px; border-radius: 26px; padding-left: 10px; background: color-mix(in srgb, var(--pc) 30%, var(--panel-2)); }
.tg-how { display: grid; gap: 8px; width: 100%; max-width: 440px; margin: 0 auto; }
.tg-how div { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 14px; background: var(--panel-2); font: 600 var(--fs-14)/1.25 var(--sans); text-align: left; }
.tg-how i { flex: none; width: 30px; font-style: normal; font-size: 24px; line-height: 1; text-align: center; }
.tg-list { display: grid; gap: 6px; width: min(100%, 380px); }
.tg-list div { display: flex; align-items: center; gap: 10px; padding: 6px 14px 6px 8px; border-radius: 16px; background: var(--panel-2); font: 700 var(--fs-16)/1.1 var(--sans); text-align: left; }
.tg-list div > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tg-list em { font: 700 var(--fs-13)/1 var(--sans); color: var(--muted); }
.tg-list .w { background: linear-gradient(120deg, #fff0c0, #ffc13d); color: #10131a; }
.tg-list .w em { color: #6b4a00; }
.tg-time { flex: none; height: 8px; border-radius: 99px; background: var(--panel-2); overflow: hidden; }
.tg-time i { display: block; height: 100%; width: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--mint), var(--sun)); transform-origin: left; }
/* the picker of games, on top of the setup */
.tg-pick { flex: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.tg-pick button { min-height: 58px; padding: 6px 2px; border: 2px solid transparent; border-radius: 16px; background: var(--panel-2); color: var(--fg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; cursor: pointer; font: 700 var(--fs-13)/1.1 var(--sans); }
.tg-pick i { font-style: normal; font-size: 22px; line-height: 1.1; }
.tg-pick [aria-pressed="true"] { border-color: var(--c); background: color-mix(in srgb, var(--c) 22%, var(--panel-2)); }
/* word */
.tg-word { padding: 14px 26px; border-radius: 22px; background: linear-gradient(160deg, #d8c4ff, #b68cff); color: #10131a; font: 800 var(--fs-30)/1.1 var(--sans); }
.tg-mask { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.tg-mask b { width: 26px; height: 36px; border-radius: 8px; display: grid; place-items: center; background: var(--panel-2); border-bottom: 3px solid #b68cff; font: 800 var(--fs-20)/1 var(--sans); text-transform: uppercase; }
.tg-mask b.sp { background: none; border: 0; width: 10px; }
.tg-mask.type { position: relative; cursor: text; }
.tg-mask.type b.hint { color: #b68cff; }
.tg-key { position: absolute; inset: -10px; width: calc(100% + 20px); height: calc(100% + 20px); margin: 0; padding: 0; border: 0; opacity: 0; font-size: 16px; cursor: text; }
.tg-mask.type b.cur { box-shadow: 0 0 0 2px #b68cff; animation: tgCur 1.1s ease-in-out infinite alternate; }
.tg-mask.type.on b.cur { box-shadow: 0 0 0 2px var(--mint); }
.tg-mask.no { animation: tgNo .36s; }
@keyframes tgCur { to { box-shadow: 0 0 0 2px transparent; } }
@keyframes tgNo { 20%, 60% { transform: translateX(-7px); } 40%, 80% { transform: translateX(7px); } }
.tg-tries { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; min-height: 30px; }
.tg-tries > span { display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px 0 4px; border-radius: 15px; background: var(--panel-2); color: var(--fg); font: 700 var(--fs-14)/1 var(--sans); }
.tg-tries .tg-face { width: 22px; height: 22px; font-size: var(--fs-11); }
body.typing .tg-hush { display: none; }
.tg-in { width: min(100%, 300px); min-height: 48px; box-sizing: border-box; padding: 0 14px; border-radius: 16px; border: 1px solid var(--line); background: var(--deep); color: var(--fg); font: 600 var(--fs-16)/1 var(--sans); }
/* ludo */
.tg-lu { flex: 1 1 0; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 12px; }
.tg-lu.col { flex-direction: column; }
.tg-board { position: relative; flex: none; width: var(--bs); height: var(--bs); border-radius: calc(var(--bs) * .04); overflow: hidden; background: #f4efe4; touch-action: manipulation; }
.tg-board svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.tg-tk { --u: calc(var(--bs) / 15); position: absolute; left: 0; top: 0; width: var(--u); height: var(--u); pointer-events: none; transition: transform .11s linear; z-index: 2; }
.tg-tk.fly { transition: transform .45s cubic-bezier(.3, 0, .2, 1); z-index: 5; }
.tg-tk i { position: absolute; inset: 4%; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff9 0 12%, transparent 34%), var(--pc); border: calc(var(--u) * .09) solid #fff; box-shadow: 0 1px 3px #0009, inset 0 0 0 1px #0003; transition: transform .15s; }
.tg-tk.can i { animation: tgCan .6s ease-in-out infinite alternate; box-shadow: 0 0 0 calc(var(--u) * .14) #10131a, 0 3px 8px #000a; }
@keyframes tgCan { to { transform: scale(1.22); } }
.tg-side { flex: none; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 8px; width: 72px; height: 100%; max-height: var(--bs); }
.col .tg-side { width: 100%; height: auto; flex-direction: row; max-width: var(--bs); }
.tg-pl { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.col .tg-pl { flex-direction: row; gap: 14px; }
.tg-die { width: 68px; height: 68px; border: 0; border-radius: 18px; padding: 9px; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); background: #f6f6f2; box-shadow: 0 5px 0 #b9b9b0; cursor: pointer; touch-action: manipulation; }
.tg-die:disabled { opacity: .55; cursor: default; }
.tg-die.mine { box-shadow: 0 5px 0 #b9b9b0, 0 0 0 4px var(--pc); animation: tgCan .7s ease-in-out infinite alternate; }
.tg-die.roll { animation: tgRoll .5s ease-out; }
.tg-die i { place-self: center; width: 72%; height: 72%; border-radius: 50%; background: #10131a; }
@keyframes tgRoll { 0% { transform: rotate(0) scale(1); } 40% { transform: rotate(200deg) scale(.8); } 100% { transform: rotate(360deg) scale(1); } }
.tg-dsay { font: 700 var(--fs-12)/1.15 var(--sans); color: var(--muted); text-align: center; min-height: 28px; display: grid; place-items: center; }
.col .tg-dsay { font-size: var(--fs-16); flex: 1; }
/* carioca */
.tg-table { flex: 1 1 0; min-height: 0; overflow: auto; border-radius: 16px; padding: 8px; background: #123d31; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 8px; }
.tg-table.say { align-content: center; justify-content: center; }
.tg-table p { margin: 0; color: #d8efe6; font: 600 var(--fs-14)/1.3 var(--sans); text-align: center; }
.tg .tg-list .tg-face { flex: none; }
.tg-table .tg-goal { flex: 1 1 100%; margin: auto 0 0; padding: 6px 4px 2px; }
.tg-goal b { display: block; color: var(--white); font: 800 var(--fs-17)/1.25 var(--sans); }
.tg-hand .tg-c.fits:not(.sel) { box-shadow: 0 0 0 3px var(--sun); }
.tg-meld { display: flex; padding: 3px; border: 0; border-radius: 9px; background: #0003; box-shadow: inset 0 -3px 0 var(--pc); padding-bottom: 6px; }
.tg-meld.fit { background: #fff3; box-shadow: 0 0 0 3px var(--sun); cursor: pointer; animation: tgFit .7s ease-in-out infinite alternate; }
@keyframes tgFit { to { box-shadow: 0 0 0 5px var(--sun); } }
.tg-c { --cw: 48px; position: relative; flex: none; width: var(--cw); height: calc(var(--cw) * 1.34); padding: 0; border: 0; border-radius: calc(var(--cw) * .15); background: #fffdf6; color: #15181d; box-shadow: 0 0 0 1px #0004, 0 2px 4px #0006; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--cw) * .04); font: 800 calc(var(--cw) * .5)/1 var(--sans); letter-spacing: -.04em; }
.tg-c small { font: 400 calc(var(--cw) * .48)/1 var(--sans); letter-spacing: 0; }
.tg-c.r { color: #d0182b; }
.tg-c.j { background: linear-gradient(160deg, #ffe9a8, #ffb35a); color: #7a2b00; }
.tg-c.back { background: repeating-linear-gradient(45deg, #2a5fb0 0 5px, #3c74c8 5px 10px); box-shadow: 0 0 0 1px #0004, inset 0 0 0 3px #fffdf6, 3px 3px 0 #1c3f75; }
@container games (max-width: 340px) { .tg-fan i { width: 13px; height: 19px; border-radius: 3px; } .tg-fan i + i { margin-left: -6px; } .tg-fan em { margin-left: 6px; } }
@container games (max-width: 340px) { .tg-bar { gap: 9px; } .tg-bar .tg-b.tg-b { font-size: var(--fs-13); min-height: 46px; } .tg-top .tg-face { width: 28px; height: 28px; } .tg-top > b { font-size: var(--fs-13); } }
.tg-c.lit { outline: 3px solid var(--sun); outline-offset: 2px; animation: tgFit2 .7s ease-in-out infinite alternate; }
@keyframes tgFit2 { to { outline-offset: 4px; } }
.tg-meld .tg-c { --cw: var(--mw, 26px); }
.tg-meld .tg-c + .tg-c { margin-left: calc(var(--cw) * -.28); }
.tg-meld .tg-c { align-items: flex-start; padding-left: calc(var(--cw) * .1); box-sizing: border-box; }
.tg-hand { flex: none; display: grid; justify-content: center; gap: 5px; padding: 8px 0 2px; }
.tg-hand .tg-c { cursor: pointer; transition: transform .14s; touch-action: manipulation; }
.tg-hand .tg-c.sel { transform: translateY(-9px); box-shadow: 0 0 0 3px var(--mint), 0 6px 12px #000a; z-index: 3; }
.tg-hand .tg-c.new::after { content: ""; position: absolute; top: 3px; right: 3px; width: 22%; aspect-ratio: 1; border-radius: 50%; background: var(--mint); }
.tg-hand.one { display: flex; gap: 0; }
.tg-hand .tg-c, .tg-bar .tg-c { touch-action: none; -webkit-touch-callout: none; }
.tg-c.held { position: absolute; z-index: 20; pointer-events: none; box-shadow: 0 0 0 1px #0004, 0 14px 26px #000b; }
.tg-hand .tg-c.lifted { opacity: 0; }
.tg-bar .tg-c.lifted:not(.back) { opacity: .25; }
.tg-hand { border-radius: 14px; }
.tg-hand.over, .tg-table.open { box-shadow: 0 0 0 3px color-mix(in srgb, var(--sun) 55%, transparent); }
.tg-table.over { box-shadow: 0 0 0 4px var(--sun); }
.tg-meld.over { background: #fff6; animation: none; box-shadow: 0 0 0 5px var(--sun); }
.tg-bar .tg-c.over { transform: scale(1.14); }
.tg-opp { flex: none; display: flex; align-items: center; }
.tg-opp .tg-face { z-index: 1; }
.tg-opps { flex: none; display: flex; justify-content: space-around; gap: 6px; }
/* Held like a hand of cards, tucked behind their circle. */
.tg-fan { display: flex; align-items: center; margin-left: -7px; min-width: 16px; }
.tg-fan i { flex: none; width: 16px; height: 23px; box-sizing: border-box; border: 1.5px solid #fffdf6; border-radius: 4px; background: repeating-linear-gradient(45deg, #2a5fb0 0 3px, #3c74c8 3px 6px); box-shadow: -1px 0 2px #0007; }
.tg-fan i + i { margin-left: -7px; }
.tg-fan i:nth-of-type(1) { transform: rotate(-10deg); } .tg-fan i:nth-of-type(2) { transform: rotate(-3deg); } .tg-fan i:nth-of-type(3) { transform: rotate(3deg); } .tg-fan i:nth-of-type(4) { transform: rotate(9deg) translateY(1px); } .tg-fan i:nth-of-type(5) { transform: rotate(15deg) translateY(3px); }
.tg-fan em { margin-left: 8px; font: 800 var(--fs-14)/1 var(--sans); font-variant-numeric: tabular-nums; }
/* The pack and the open card in the middle, a key either side (owner, 28 December). */
.tg-bar { flex: none; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 14px; padding: 5px 0; }
.tg-bar .tg-b { width: 100%; max-width: 170px; min-width: 0; padding: 0 6px; min-height: 52px; line-height: 1.15; }
.tg-bar .tg-b:first-child { justify-self: end; }
.tg-deck { display: flex; gap: 12px; }
/* Whose turn: the face glows and beats, no words. */
.tg-top.cards { padding-top: 7px; }
.tg-top.cards > .tg-face { margin: 0 8px 0 11px; }
.tg-face.beat { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--pc), 0 0 10px 4px var(--pc); animation: tgBeat 1.3s ease-in-out infinite; z-index: 2; }
@keyframes tgBeat { 0%, 55%, 100% { transform: scale(1); } 14% { transform: scale(1.16); } 28% { transform: scale(1.03); } 40% { transform: scale(1.1); } }
@container games (max-height: 340px) { .tg { gap: 5px; } .tg-how div { padding: 4px 10px; } .tg-pick button { min-height: 44px; } .tg-pick i { font-size: 17px; } .tg-b { min-height: 44px; } .tg-b.wide { min-height: 46px; } .tg-ic { font-size: 32px; } .tg-mid { gap: 7px; } .tg-word { padding: 8px 20px; font-size: var(--fs-24); } }
@container games (max-height: 340px) { .tg-how { gap: 4px; } .tg-how div { font-size: var(--fs-12); padding: 3px 10px; gap: 8px; } .tg-how i { font-size: 18px; width: 24px; } .tg-list { gap: 4px; } .tg-list div { padding: 2px 12px 2px 6px; font-size: var(--fs-14); } .tg-big { font-size: var(--fs-20); } .tg-list .tg-face { width: 28px; height: 28px; } .tg-say { font-size: var(--fs-13); } button.tg-who { min-height: 44px; padding: 0 12px 0 6px; } .tg-pl { flex-wrap: wrap; } }
@container games (max-height: 300px) { .tg-side { width: 84px; } .tg-pl { flex-direction: row; flex-wrap: wrap; justify-content: center; gap: 9px; } .tg-pl .tg-face { width: 28px; height: 28px; } .tg-die { width: 54px; height: 54px; padding: 7px; } .tg-dsay { min-height: 0; } .tg-top { min-height: 32px; } .tg-x { height: 32px; } .tg-list { width: 100%; grid-template-columns: 1fr 1fr; } .tg-mid { gap: 5px; } .tg-b.wide { flex: 1 1 auto; } .tg-word { padding: 5px 18px; font-size: var(--fs-20); } }
@container games (max-height: 300px) and (min-width: 400px) { .tg-how { max-width: none; grid-template-columns: repeat(3, minmax(0, 1fr)); } .tg-how div { padding: 4px 8px; line-height: 1.15; } .tg-pick button { flex-direction: row; min-height: 38px; } }
@container games (min-width: 600px) { .tg-pick button { min-height: 76px; font-size: var(--fs-16); } .tg-pick i { font-size: 30px; } .tg-face { width: 40px; height: 40px; font-size: var(--fs-17); } .tg-top > b { font-size: var(--fs-20); } .tg-how div { font-size: var(--fs-16); padding: 12px 16px; } .tg-say { font-size: var(--fs-17); } }
@media (prefers-reduced-motion: reduce) { .tg-tk.can i, .tg-face.beat, .tg-die, .tg-die.roll, .tg-meld.fit, .tg-c.lit, .tg-mask.no, .tg-mask.type b.cur { animation: none; } }
`;

  const el = (tag, cls, text, fn) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (fn) { n.type = 'button'; n.onclick = fn; } return n; };
  const COLORS = ['#ff6b6b', '#4fd08a', '#ffd25a', '#6aa8ff', '#b68cff', '#ff8a4c', '#3ddcc4', '#ff5fa2'];

  /* `ctx` is what GirGir lends: send, id, me, clean, box, sound, feel, toast,
     show, state, pref, set, confetti. */
  function create(ctx) {
    let S = null, host = false, T = 0, beat = 0, heard = 0, lost = false, no = '', endAt = 0, tickT = 0;
    /* Carioca's hand: `arr` once arranged by hand; `putAt` where a card being
       taken was dropped; `gone` a card just played, hidden until the host says
       so; `drag` the card under the finger, `owed` a redraw that waits for it. */
    let arr = false, putAt = -1, gone = null, drag = null, owed = false, quiet = 0;
    let sel = -1, order = [], byS = false, fresh = -1, own = false, seenEv = -1, anim = 0;
    let guess = null; /* what I am typing: { n: the word's number, t: letters, sent } */
    let secret = null; /* the host's own side: deck, hands, word */
    const seen = new Map();
    const css = el('style'); css.textContent = CSS; document.head.append(css);

    const G = () => GAMES[S.g];
    const seatOf = id => S.seats.findIndex(s => s.id === id);
    const mine = () => seatOf(ctx.id);
    const nm = i => { const s = S.seats[i]; return !s ? '' : s.id === ctx.id ? 'You' : s.n; };
    const colour = i => (S.g === 'ludo' && S.col ? L_COLS[S.col[i]] : COLORS[i % 8]);
    const turnSay = () => (S.turn === mine() ? 'Your turn' : nm(S.turn) + '\u2019s turn');
    const auto = i => { const s = S.seats[i]; return s.bot || (s.id !== ctx.id && s.away); };
    const later = (ms, fn) => { clearTimeout(T); const id = S.id; T = setTimeout(() => { if (S && S.id === id && host) fn(); }, ms); };

    /* ---- the host tells everyone ---- */
    function push(ev) {
      S.v++;
      S.ev = ev || null;
      share();
      took();
    }
    function share() {
      const h = {};
      S.seats.forEach((s, i) => {
        if (s.bot) return;
        if (S.g === 'carioca' && secret && secret.hands) h[s.id] = secret.hands[i];
        if (S.g === 'word' && secret && S.turn === i && S.ph === 'play') h[s.id] = { w: secret.w || '', o: secret.o || [] };
      });
      S.left = endAt ? Math.max(0, endAt - Date.now()) : 0;
      S.h = h;
      ctx.send({ t: 'tg', k: 'st', id: S.id, s: S });
    }
    function open(g) {
      stop();
      S = { g, id: Math.random().toString(36).slice(2, 10), by: ctx.id, ph: 'lobby', v: 0, seats: [{ id: ctx.id, n: ctx.me() }], opt: opts(g) };
      host = true; secret = null; endAt = 0; lost = false;
      beat = setInterval(beatHost, 5000);
      ctx.state({ host: true, name: ctx.me(), ph: 'lobby' });
      push({ e: 'open' });
    }
    function beatHost() {
      if (!S) return;
      const now = Date.now();
      let ch = false;
      S.seats.forEach(s => { if (s.bot || s.id === ctx.id) return; const a = now - (seen.get(s.id) || now) > 21000; if (!!s.away !== a) { s.away = a; ch = true; } });
      if (ch) { push(null); if (S.ph === 'play' && auto(S.turn)) nudge(); } else share();
    }
    function opts(g) { const o = ctx.pref('girgir-tables', {}) || {}; return g === 'ludo' ? { n: o.ln === 4 ? 4 : 2 } : g === 'carioca' ? { r: o.cr === 7 ? 7 : 3 } : { r: 2 }; }
    function begin() {
      if (!host || S.seats.length < G().min) return;
      S.ph = 'play';
      if (S.g === 'ludo') { S.col = lSeats(S.seats.length); S.tk = S.seats.map(() => Array.from({ length: S.opt.n }, (x, i) => (i ? -1 : 0))); S.turn = rnd(S.seats.length); S.die = 0; S.six = 0; S.st = 'roll'; push({ e: 'start' }); arm(); }
      else if (S.g === 'carioca') { S.seats.forEach(s => { s.p = 0; }); S.r = 0; S.d = rnd(S.seats.length); deal(); }
      else { S.seats.forEach(s => { s.p = 0; }); shuffle(S.seats); S.n = 0; S.of = S.seats.length * (S.seats.length < 3 ? 3 : 2); S.turn = -1; wordNext(); }
    }
    function finish(rank) { clearTimeout(T); endAt = 0; S.ph = 'over'; S.rank = rank; ctx.state({ ph: 'over' }); push({ e: 'over' }); }
    /* The one whose turn it is gets time, then the computer plays for them. */
    function nudge() { if (S.g === 'ludo') arm(); else if (S.g === 'carioca') cArm(); else if (S.st === 'pick' || S.st === 'talk') wordNext(); }

    /* ---- Ludo, the host's side ---- */
    function arm() {
      if (S.st === 'roll') later(auto(S.turn) ? 800 : 45000, () => roll(S.turn));
      else if (S.st === 'move') later(auto(S.turn) ? 700 : 45000, () => move(lBest(S.tk, S.col, S.turn, S.die)));
    }
    function lNext() { S.turn = (S.turn + 1) % S.seats.length; S.six = 0; S.st = 'roll'; S.can = []; push({ e: 'turn' }); arm(); }
    function roll(i) {
      if (S.st !== 'roll' || i !== S.turn) return;
      const d = 1 + rnd(6), can = lMoves(S.tk[i], d);
      S.die = d; S.six = d === 6 ? S.six + 1 : 0; S.can = [];
      const three = S.six >= 3, one = can.length && can.every(k => S.tk[i][k] === S.tk[i][can[0]]);
      if (three || !can.length) { S.st = 'wait'; push({ e: 'roll', no: three ? 'three' : 'none' }); later(1500, lNext); }
      else if (one) { S.st = 'wait'; push({ e: 'roll' }); later(850, () => move(can[0])); }
      else { S.st = 'move'; S.can = can; push({ e: 'roll' }); arm(); }
    }
    function move(k) {
      const i = S.turn, tk = S.tk[i], d = S.die;
      if (!lMoves(tk, d).includes(k)) return;
      const from = tk[k], to = from < 0 ? 0 : from + d, hit = lHits(S.tk, S.col, i, to);
      tk[k] = to;
      hit.forEach(([j, q]) => { S.tk[j][q] = -1; });
      S.st = 'wait'; S.can = [];
      push({ e: 'move', s: i, i: k, from, to, hit });
      const ms = (from < 0 ? 1 : d) * 120 + (hit.length ? 700 : 350);
      if (tk.every(p => p === 56)) { const go = S.tk.map((t, j) => ({ i: j, v: t.reduce((a, p) => a + p, 0) })).sort((a, b) => b.v - a.v); return later(ms + 500, () => finish(go.map(x => ({ i: x.i, t: S.tk[x.i].filter(p => p === 56).length + ' of ' + S.opt.n + ' home' })))); }
      later(ms, () => { if (d === 6 || hit.length || to === 56) { S.st = 'roll'; push({ e: 'again', why: hit.length ? 'hit' : to === 56 ? 'home' : 'six' }); arm(); } else lNext(); });
    }

    /* ---- Carioca, the host's side ---- */
    function deal() {
      const deck = shuffle(Array.from({ length: 108 }, (x, i) => i));
      secret = { deck, hands: S.seats.map(() => deck.splice(0, 12)) };
      S.pile = [deck.pop()]; S.melds = []; S.down = S.seats.map(() => 0); S.st = 'draw';
      S.d = (S.d + 1) % S.seats.length; S.turn = S.d; S.sub = '';
      cCount(); push({ e: 'deal' }); cArm();
    }
    function cCount() { S.cnt = secret.hands.map(h => h.length); S.dk = secret.deck.length; }
    function cArm() { later(auto(S.turn) ? 900 : S.st === 'draw' ? 60000 : 100000, cAuto); }
    function cAuto() {
      const i = S.turn, h = secret.hands[i];
      if (S.st === 'draw') {
        const top = S.pile[S.pile.length - 1];
        const want = top != null && (cJoker(top) || (S.down[i] ? S.melds.some(m => cFits(m, top)) : cWaste(h.concat(top), top, S.r) < -8));
        return cAct(i, { a: 'draw', p: want ? 1 : 0 });
      }
      if (!S.down[i] && cSolve(h, S.r)) return cAct(i, { a: 'down' });
      if (S.down[i] === 2 && h.length > 1) for (const c of h) { const m = S.melds.findIndex(x => cFits(x, c)); if (m >= 0) return cAct(i, { a: 'add', c, m }); }
      const w = h.slice().sort((a, b) => (S.down[i] ? cPts(b) - cPts(a) : cWaste(h, b, S.r) - cWaste(h, a, S.r)));
      cAct(i, { a: 'drop', c: w[0] });
    }
    function cAct(i, a) {
      if (S.g !== 'carioca' || S.ph !== 'play' || i !== S.turn) return;
      const h = secret.hands[i];
      if (a.a === 'draw' && S.st === 'draw') {
        let c;
        if (a.p && S.pile.length) c = S.pile.pop();
        else {
          if (!secret.deck.length) { const top = S.pile.pop(); secret.deck = shuffle(S.pile); S.pile = top == null ? [] : [top]; }
          if (!secret.deck.length) { if (!S.pile.length) return cEnd(-1); c = S.pile.pop(); } else c = secret.deck.pop();
        }
        h.push(c); S.st = 'play'; cCount();
        push({ e: 'draw', s: i, p: a.p ? 1 : 0, c: a.p ? c : -1 }); cArm();
      } else if (a.a === 'down' && S.st === 'play' && !S.down[i]) {
        const g = cSolve(h, S.r);
        if (!g) return;
        g.forEach(m => { m.o = i; m.c.forEach(c => h.splice(h.indexOf(c), 1)); S.melds.push(m); });
        S.down[i] = 1; /* 2 from the next turn on: then cards may be added */
        cCount(); push({ e: 'down', s: i });
        if (!h.length) cEnd(i); else cArm();
      } else if (a.a === 'add' && S.st === 'play' && S.down[i] === 2) {
        const m = S.melds[a.m];
        if (!m || !h.includes(a.c) || !cAdd(m, a.c)) return;
        h.splice(h.indexOf(a.c), 1); cCount(); push({ e: 'add', s: i, m: a.m });
        if (!h.length) cEnd(i); else cArm();
      } else if (a.a === 'drop' && S.st === 'play' && h.includes(a.c)) {
        h.splice(h.indexOf(a.c), 1); S.pile.push(a.c); cCount();
        if (!h.length) { push({ e: 'drop', s: i }); return cEnd(i); }
        S.turn = (i + 1) % S.seats.length; S.st = 'draw';
        if (S.down[S.turn] === 1) S.down[S.turn] = 2;
        push({ e: 'drop', s: i }); cArm();
      }
    }
    function cEnd(w) {
      S.got = secret.hands.map(cSum);
      S.seats.forEach((s, i) => { s.p += S.got[i]; });
      S.st = 'sum'; S.won = w; endAt = Date.now() + 14000;
      push({ e: 'sum', s: w });
      later(14000, cNext);
    }
    function cNext() {
      endAt = 0; S.r++;
      if (S.r >= S.opt.r) { S.r--; return finish(S.seats.map((s, i) => ({ i, v: s.p })).sort((a, b) => a.v - b.v).map(x => ({ i: x.i, t: x.v + ' points' }))); }
      deal();
    }

    /* ---- What's my word?, the host's side ---- */
    function wordNext() {
      const n = S.seats.length;
      let k = 0;
      do { S.turn = (S.turn + 1) % n; k++; } while (k <= n && S.seats[S.turn].away);
      S.n++;
      if (S.n > S.of) { S.n = S.of; return finish(S.seats.map((s, i) => ({ i, v: s.p })).sort((a, b) => b.v - a.v).map(x => ({ i: x.i, t: x.v + (x.v === 1 ? ' point' : ' points') }))); }
      const old = new Set(ctx.pref('girgir-words-seen', []) || []);
      let pool = WLIST.filter(x => !old.has(x.w));
      if (pool.length < 6) { old.clear(); pool = WLIST.slice(); }
      const o = shuffle(pool.slice()).slice(0, 3);
      o.forEach(x => old.add(x.w)); ctx.set('girgir-words-seen', [...old]);
      secret = { o: o.map(x => [x.w, x.k]), w: '' };
      S.st = 'pick'; S.mask = ''; S.kind = ''; S.word = ''; S.won = -1; endAt = Date.now() + 30000;
      push({ e: 'pick' });
      later(30000, () => wAct(S.turn, { a: 'pick', i: 0 }));
    }
    function mask(w, show) {
      const at = [...w].map((c, i) => (wFix(c) ? -1 : i)).filter(i => i >= 0), on = new Set();
      for (let i = 0; i < show; i++) on.add(at[Math.floor(i * (at.length - 1) / Math.max(1, show)) + (i ? 1 : 0)] || at[0]);
      return [...w].map((c, i) => (wFix(c) || on.has(i) ? c : '_')).join('');
    }
    const W_MS = 80000;
    function wAct(i, a) {
      if (S.g !== 'word' || S.ph !== 'play') return;
      if (a.a === 'try' && S.st === 'talk' && i !== S.turn) {
        const w = ctx.clean(String(a.w || '')).slice(0, 24).trim();
        if (!w) return;
        if (wSame(w, secret.w)) return wordShow(i);
        S.tries = S.tries.concat([[i, w]]).slice(-3);
        return push({ e: 'try', s: i });
      }
      if (i !== S.turn) return;
      if (a.a === 'pick' && S.st === 'pick') {
        const own = ctx.clean(String(a.w || '').normalize('NFC').replace(/[\u064B-\u0652]/g, '')).slice(0, 24).trim(), o = secret.o[a.i | 0] || secret.o[0];
        secret.w = own || o[0]; S.kind = own ? '\u270F\uFE0F My own word' : o[1];
        S.st = 'talk'; S.ty = 1; S.tries = []; S.rtl = /[\u0590-\u08FF]/.test(secret.w); S.mask = mask(secret.w, 0); endAt = Date.now() + W_MS;
        push({ e: 'talk' });
        const step = k => later(k < 2 ? W_MS * 0.35 : W_MS * 0.3, () => { if (k === 2) return wordShow(-1); S.mask = mask(secret.w, k + 1); push({ e: 'hint' }); step(k + 1); });
        step(0);
      } else if (a.a === 'got' && S.st === 'talk' && S.seats[a.s] && a.s !== i) wordShow(a.s | 0);
      else if (a.a === 'skip' && S.st === 'talk') wordShow(-1);
    }
    function wordShow(w) {
      S.st = 'shown'; S.won = w; S.word = secret.w; endAt = 0;
      if (w >= 0) { S.seats[w].p += 2; S.seats[S.turn].p += 1; }
      push({ e: 'shown', s: w });
      later(4200, wordNext);
    }

    function act(a) {
      if (!S) return;
      if (host) take(ctx.id, a);
      else ctx.send({ t: 'tg', k: 'act', id: S.id, p: ctx.id, a });
    }
    function take(id, a) {
      const i = seatOf(id);
      if (i < 0 || S.ph !== 'play' || !a) return;
      if (S.g === 'ludo') { if (a.a === 'roll') roll(i); else if (a.a === 'move' && S.st === 'move' && i === S.turn) move(a.i | 0); }
      else if (S.g === 'carioca') { if (a.a === 'next' && S.st === 'sum' && id === ctx.id) { clearTimeout(T); cNext(); } else cAct(i, a); }
      else wAct(i, a);
    }

    /* ---- what comes in ---- */
    function msg(m) {
      const id = String(m.id || '').slice(0, 12);
      if (!id) return;
      if (m.k === 'st') {
        const s = m.s;
        if (host && S && S.id !== id) { if (S.ph !== 'over') return; }
        else if (host) return;
        if (!s || !GAMES[s.g] || !Array.isArray(s.seats) || !s.seats.length || s.seats.length > 8 || no === id) return;
        if (S && S.id !== id && !host && S.ph === 'play' && mine() >= 0 && !lost) return;
        if (S && S.id === id && s.v < S.v) return;
        s.seats = s.seats.map(x => ({ id: String(x.id || '').slice(0, 12), n: ctx.clean(String(x.n || '')).slice(0, 24) || 'Someone', p: Number(x.p) | 0, bot: !!x.bot, away: !!x.away }));
        const first = !S || S.id !== id, same = !first && S.v === s.v;
        /* A game already going that is not mine: nothing to show. */
        if (first && s.ph !== 'lobby') return;
        if (first) { stop(true); beat = setInterval(beatGuest, 5000); }
        S = s; host = false; heard = Date.now();
        const was = lost; lost = false;
        endAt = S.left ? Date.now() + S.left : 0;
        if (first) { const h = S.seats.find(x => x.id === S.by); ctx.state({ host: false, name: h ? h.n : 'Someone', ph: 'lobby' }); }
        ctx.state({ ph: S.ph });
        if (first) ctx.show(true);
        if (!same) took(); else if (was) draw();
      } else if (!S || S.id !== id) return;
      else if (m.k === 'end') { if (!host) { const o = S.seats.find(x => x.id === S.by); stop(); ctx.state(null); ctx.toast((o ? o.n : 'The host') + ' ended the game'); } }
      else if (host) {
        const p = String(m.p || '').slice(0, 12);
        seen.set(p, Date.now());
        const i = seatOf(p);
        if (m.k === 'join' && i < 0 && S.ph === 'lobby') {
          const b = S.seats.length >= G().max ? S.seats.findIndex(x => x.bot) : -1;
          if (b >= 0) S.seats.splice(b, 1);
          if (S.seats.length < G().max && p) { S.seats.push({ id: p, n: ctx.clean(String(m.n || '')).slice(0, 24) || 'Someone' }); push({ e: 'join' }); }
        } else if (m.k === 'bye' && i >= 0) {
          if (S.ph === 'lobby') { S.seats.splice(i, 1); push(null); }
          else { S.seats[i].away = true; seen.set(p, -1e12); push(null); if (S.ph === 'play' && S.turn === i) nudge(); }
        } else if (i >= 0 && S.seats[i].away) { S.seats[i].away = false; push(null); }
        if (m.k === 'act') take(p, m.a);
      }
    }
    function beatGuest() {
      if (!S || host) return;
      if (mine() >= 0) ctx.send({ t: 'tg', k: 'hi', id: S.id, p: ctx.id });
      if (!lost && Date.now() - heard > 17000) { lost = true; draw(); }
    }
    function stop(quiet) {
      clearTimeout(T); clearInterval(beat); clearInterval(tickT); beat = 0;
      S = null; host = false; secret = null; endAt = 0; lost = false; sel = -1; order = []; fresh = -1; own = false; seenEv = -1; seen.clear();
      if (drag) drag.off();
      arr = false; putAt = -1; gone = null;
      if (!quiet) { const b = ctx.box(), r = b && b.querySelector('.tg'); if (r) r.remove(); }
    }
    function leave() {
      if (!S) return;
      if (host) ctx.send({ t: 'tg', k: 'end', id: S.id });
      else { no = S.id; if (mine() >= 0) ctx.send({ t: 'tg', k: 'bye', id: S.id, p: ctx.id }); }
      stop(); ctx.state(null);
    }

    /* ---- the new state lands: sound, feel, then the picture ---- */
    function took() {
      const e = S.ev || {}, me = mine(), fresh1 = seenEv !== S.v;
      seenEv = S.v;
      if (fresh1 && (me >= 0 || S.ph === 'lobby')) {
        const my = S.turn === me && S.ph === 'play';
        if (e.e === 'open' || e.e === 'join') ctx.sound('join', S.seats.length);
        else if (e.e === 'start') ctx.sound('start');
        else if (e.e === 'roll') { ctx.sound('deal'); ctx.feel(e.no ? [20, 40, 20] : 18); }
        else if (e.e === 'move' && e.hit && e.hit.length) setTimeout(() => { ctx.sound(e.hit.some(x => x[0] === me) ? 'wrong' : 'buzz'); ctx.feel([30, 40, 50]); }, (e.to - Math.max(0, e.from)) * 120 + 60);
        else if (e.e === 'again') { ctx.sound(e.why === 'six' ? 'win' : 'right'); }
        else if (e.e === 'deal') { ctx.sound('card'); ctx.feel([10, 50, 10, 50, 10]); }
        else if (e.e === 'draw' || e.e === 'drop' || e.e === 'add') ctx.sound('lock');
        else if (e.e === 'down') { ctx.sound('right', 2); ctx.toast(e.s === me ? 'You\u2019re down! Now empty your hand' : nm(e.s) + ' laid down'); }
        else if (e.e === 'sum') ctx.sound(e.s === me ? 'first' : 'up');
        else if (e.e === 'pick') ctx.sound('card');
        else if (e.e === 'talk') ctx.sound('start');
        else if (e.e === 'hint') ctx.sound('tick', 5);
        else if (e.e === 'try') { ctx.sound(e.s === me ? 'wrong' : 'lock'); if (e.s === me) ctx.feel([20, 40, 20]); }
        else if (e.e === 'shown') ctx.sound(e.s >= 0 ? 'right' : 'wrong', 3);
        else if (e.e === 'over') { const w = S.rank && S.rank[0] && S.rank[0].i === me; ctx.sound(w ? 'first' : 'second'); if (w) { ctx.feel([30, 60, 30, 60, 90]); setTimeout(ctx.confetti, 60); } }
        if (my && (e.e === 'turn' || e.e === 'drop' || e.e === 'pick' || e.e === 'start')) ctx.feel([18, 60, 18]);
        if (S.g === 'carioca' && S.h && S.h[ctx.id]) {
          const h = S.h[ctx.id];
          if (e.e === 'deal') { if (drag) drag.off(); order = []; sel = -1; fresh = -1; arr = false; putAt = -1; gone = null; }
          if (gone && !h.includes(gone.c)) gone = null;
          if (e.e === 'draw' && e.s === me) fresh = h.find(c => !order.includes(c));
          else if (e.e === 'drop' && e.s === me) fresh = -1;
          if (!h.includes(sel)) sel = -1;
        }
      }
      draw();
    }

    /* ================= the pictures ================= */
    function face(i, badge, on) { const s = S.seats[i], f = el('span', 'tg-face' + (on ? ' on' : '') + (on === 'beat' ? ' beat' : '') + (s.away ? ' off' : ''), s.bot ? '\u{1F916}' : [...s.n][0].toUpperCase()); f.style.setProperty('--pc', colour(i)); f.title = nm(i); if (badge != null) f.append(el('i', '', badge)); return f; }
    /* Two taps to leave a game. The first is remembered here, as any player's
       move draws the button again in between. */
    let sureTill = 0;
    function closer() {
      const x = el('button', 'tg-x', '', () => {
        if (S && S.ph === 'play' && mine() >= 0 && Date.now() > sureTill) { sureTill = Date.now() + 3500; paint(); setTimeout(paint, 3550); return; }
        sureTill = 0; leave();
      });
      const paint = () => { const on = Date.now() < sureTill; x.textContent = !on ? '\u2715' : host && S && S.seats.some(s => !s.bot && s.id !== ctx.id) ? 'End for all?' : 'Leave?'; x.classList.toggle('sure', on); };
      paint();
      if (Date.now() < sureTill) setTimeout(paint, sureTill - Date.now() + 50);
      x.setAttribute('aria-label', host ? 'End the game' : 'Leave the game');
      return x;
    }
    function top(title, faces) { const t = el('div', 'tg-top'); t.append(el('b', '', title)); (faces || []).forEach(f => t.append(f)); t.append(closer()); return t; }
    function how(g) { const h = el('div', 'tg-how'); GAMES[g].how.forEach(x => { const d = el('div'); d.append(el('i', '', x[0]), el('span', '', x[1])); h.append(d); }); return h; }
    function timeBar(all) {
      const b = el('div', 'tg-time'), i = el('i'); b.append(i);
      const paint = () => { if (!b.isConnected && b.dataset.on) return clearInterval(tickT); b.dataset.on = 1; i.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (endAt - Date.now()) / all)) + ')'; };
      clearInterval(tickT); setTimeout(paint, 0); tickT = setInterval(paint, 250);
      return b;
    }

    /* The setup page of one of these games (the row of games is above it). */
    function setup(box, g) {
      const o = GAMES[g], w = el('div', 'tg'), m = el('div', 'tg-mid');
      m.append(how(g));
      w.append(m);
      const row = el('div', 'tg-row'), p = ctx.pref('girgir-tables', {}) || {};
      const opt = (label, ch) => row.append(el('button', 'tg-b', label, () => { ctx.set('girgir-tables', Object.assign({}, p, ch)); ctx.feel(6); ctx.redraw(); }));
      if (g === 'ludo') opt(p.ln === 4 ? '4 pieces \u00b7 long' : '2 pieces \u00b7 quick', { ln: p.ln === 4 ? 2 : 4 });
      if (g === 'carioca') opt(p.cr === 7 ? '7 rounds \u00b7 long' : '3 rounds \u00b7 quick', { cr: p.cr === 7 ? 3 : 7 });
      const go = el('button', 'tg-b go wide', '\u25B6 Open the table', () => { ctx.feel(20); open(g); });
      row.append(go);
      w.append(row);
      box.append(w);
    }

    function draw() {
      const box = ctx.box();
      if (!box || !S) return;
      /* A card is under a finger: the picture waits for it to be let go. */
      if (drag) { if (drag.r.isConnected && S.g === 'carioca' && S.ph === 'play' && S.st !== 'sum' && !lost) { owed = true; return; } drag.off(); }
      box.dataset.ph = 'tg';
      box.style.setProperty('--gc', G().c);
      let r = box.querySelector(':scope > .tg');
      const still = S.g === 'word' && S.ph === 'play' && S.st === 'talk' && mine() >= 0; /* changes in place, so a keyboard stays open */
      const key = S.id + S.ph + (S.g === 'ludo' && S.ph === 'play' ? '' : still ? 'talk' + S.n : S.v) + lost;
      if (r && still && box.children.length === 1 && r.dataset.key === key && r._word) return r._word();
      if (r && box.children.length === 1 && r.dataset.key === key && S.g === 'ludo' && S.ph === 'play' && !lost && r._ludo) return r._ludo();
      /* Someone is typing their own word: leave the page alone. */
      const typing = r && r.querySelector('.tg-in');
      if (typing && document.activeElement === typing && S.st === 'pick' && S.ph === 'play') return;
      /* Taken away while typing, a box never says so: let the keyboard go first. */
      if (document.activeElement && document.activeElement.tagName === 'INPUT' && box.contains(document.activeElement)) document.activeElement.blur();
      box.textContent = '';
      r = el('div', 'tg'); r.dataset.key = key;
      box.append(r);
      if (lost) {
        const m = el('div', 'tg-mid'); m.append(el('div', 'tg-ic', '\u{1F4F4}'), el('div', 'tg-big', 'The host\u2019s phone went quiet'), el('p', 'tg-say', 'It goes on by itself if they come back.')); r.append(top(G().full), m); return;
      }
      if (S.ph === 'lobby') return lobby(r);
      if (S.ph === 'over') return over(r);
      if (mine() < 0) { const m = el('div', 'tg-mid'); m.append(el('div', 'tg-ic', G().icon), el('p', 'tg-say', 'They started without you. You can join the next one.')); r.append(top(G().full), m); return; }
      if (S.g === 'ludo') ludo(r); else if (S.g === 'carioca') carioca(r); else word(r);
    }
    function lobby(r) {
      const m = el('div', 'tg-mid'), row = el('div', 'tg-row'), hostSeat = S.seats.findIndex(s => s.id === S.by), max = G().max;
      r.append(top(G().icon + ' ' + G().full));
      const who = el('div', 'tg-row');
      S.seats.forEach((s, i) => { const c = el('span', 'tg-who'); c.append(face(i), document.createTextNode(nm(i))); who.append(c); });
      if (host) {
        m.append(who, el('p', 'tg-say', S.seats.length < 2 ? 'Waiting for others to tap Join' : S.seats.length + ' of ' + max + ' at the table'));
        if (G().bots) {
          const b = el('button', 'tg-b', '\u{1F916} Add a computer', () => { if (S.seats.length < max) { S.seats.push({ id: 'bot' + S.seats.length + rnd(1e6), n: ['Robo', 'Pixel', 'Bip'][S.seats.filter(x => x.bot).length % 3], bot: true }); push({ e: 'join' }); } });
          b.disabled = S.seats.length >= max; row.append(b);
          if (S.seats.some(s => s.bot)) row.append(el('button', 'tg-b', 'Remove', () => { S.seats.splice(S.seats.map(s => !!s.bot).lastIndexOf(true), 1); push(null); }));
        }
        const go = el('button', 'tg-b go wide', '\u25B6 Start', () => { ctx.feel(20); begin(); });
        go.disabled = S.seats.length < G().min; row.append(go);
      } else {
        const inn = mine() >= 0, full = S.seats.filter(s => !s.bot).length >= max;
        m.append(el('div', 'tg-big', inn ? 'You\u2019re in!' : nm(hostSeat) + ' wants to play'), who, el('p', 'tg-say', inn ? 'Waiting for ' + nm(hostSeat) + ' to start' : full ? 'The table is full' : G().how[0][1]));
        if (!inn && !full) row.append(el('button', 'tg-b go wide', '\u{1F44B} Join', () => { ctx.feel(20); ctx.send({ t: 'tg', k: 'join', id: S.id, p: ctx.id, n: ctx.me() }); }));
      }
      r.append(m, row);
    }
    function over(r) {
      const m = el('div', 'tg-mid'), l = el('div', 'tg-list'), row = el('div', 'tg-row'), me = mine();
      (S.rank || []).forEach((x, k) => { if (!S.seats[x.i]) return; const d = el('div', k ? '' : 'w'); d.append(face(x.i), el('span', '', ['\u{1F947} ', '\u{1F948} ', '\u{1F949} '][k] ? ['\u{1F947} ', '\u{1F948} ', '\u{1F949} '][k] + nm(x.i) : nm(x.i)), el('em', '', x.t)); l.append(d); });
      const w = S.rank && S.rank[0] ? S.rank[0].i : -1;
      m.append(el('div', 'tg-big', w === me ? 'You win! \u{1F389}' : nm(w) + ' wins! \u{1F389}'), l);
      if (host) row.append(el('button', 'tg-b go wide', '\u21BB Play again', () => {
        const keep = S.seats.filter(s => !s.away).map(s => ({ id: s.id, n: s.n, bot: s.bot })), g = S.g, id = S.id;
        S = { g, id, by: ctx.id, ph: 'lobby', v: S.v, seats: keep, opt: opts(g) }; secret = null; endAt = 0; ctx.state({ ph: 'lobby' });
        if (keep.length >= G().min) begin(); else push({ e: 'open' });
      })); else row.append(el('p', 'tg-say', 'Waiting for ' + nm(seatOf(S.by)) + ' to play again'));
      r.append(top(G().icon + ' ' + G().full), m, row);
    }

    /* ---- Ludo ---- */
    function boardSvg() {
      const q = [], cell = (r, c, f) => q.push('<rect x="' + (c + 0.04) + '" y="' + (r + 0.04) + '" width=".92" height=".92" rx=".16" fill="' + f + '"/>');
      [[0, 0], [0, 9], [9, 9], [9, 0]].forEach(([r, c], k) => q.push('<rect x="' + (c + 0.15) + '" y="' + (r + 0.15) + '" width="5.7" height="5.7" rx=".9" fill="' + L_COLS[k] + '"/><rect x="' + (c + 1.05) + '" y="' + (r + 1.05) + '" width="3.9" height="3.9" rx=".7" fill="#f4efe4"/>'));
      L_PATH.forEach(([r, c], i) => {
        const st = i % 13 === 0;
        cell(r, c, st ? L_COLS[i / 13] : '#fff');
        if (L_SAFE.has(i)) { let p = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, R = k % 2 ? 0.16 : 0.36; p += (k ? 'L' : 'M') + (c + 0.5 + Math.cos(a) * R).toFixed(2) + ' ' + (r + 0.5 + Math.sin(a) * R).toFixed(2); } q.push('<path d="' + p + 'Z" fill="' + (st ? '#fffc' : '#c9c1ae') + '"/>'); }
      });
      for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) { const [r, c] = L_LANE[k](i); cell(r, c, L_COLS[k]); }
      [['6 6', '6 9'], ['6 6', '9 6'], ['9 6', '9 9'], ['6 9', '9 9']].forEach((e, k) => q.push('<path d="M' + e[0] + 'L7.5 7.5L' + e[1] + 'Z" fill="' + L_COLS[k] + '"/>'));
      return '<svg viewBox="0 0 15 15" aria-hidden="true">' + q.join('') + '</svg>';
    }
    function ludo(r) {
      const lu = el('div', 'tg-lu'), bd = el('div', 'tg-board'), side = el('div', 'tg-side'), pl = el('div', 'tg-pl'), say = el('div', 'tg-dsay'), die = el('button', 'tg-die', null, () => { if (S.turn === mine() && S.st === 'roll') { die.disabled = true; act({ a: 'roll' }); } });
      const head = top('\u{1F3B2} Ludo');
      r.append(head, lu);
      const W = lu.clientWidth, H = lu.clientHeight, a = Math.min(W - 96, H), b = Math.min(W, H - 84), bs = Math.floor(Math.max(a, b)), u = bs / 15;
      lu.style.setProperty('--bs', bs + 'px'); lu.classList.toggle('col', b > a);
      bd.innerHTML = boardSvg();
      const at = (s, k, p) => {
        const [y, x] = lWhere(S.col[s], p, k, S.opt.n);
        return [x, y];
      };
      const toks = S.tk.map((tk, s) => tk.map((p, k) => { const t = el('div', 'tg-tk'); t.append(el('i')); t.style.setProperty('--pc', L_COLS[S.col[s]]); t._p = p; bd.append(t); return t; }));
      const put = (t, x, y, sc) => { t.style.transform = 'translate(' + (x * u).toFixed(1) + 'px,' + (y * u).toFixed(1) + 'px) scale(' + (sc || 1) + ')'; };
      /* Pieces on one square stand side by side. */
      const settle = () => {
        const by = {};
        S.tk.forEach((tk, s) => tk.forEach((p, k) => { const [x, y] = at(s, k, p), q = x + ',' + y; (by[q] = by[q] || []).push([s, k, x, y]); }));
        Object.values(by).forEach(a => a.forEach(([s, k, x, y], i) => { const n = a.length, o = n > 1 ? [(i % 2 ? 0.2 : -0.2), n > 2 ? (i > 1 ? 0.2 : -0.2) : 0] : [0, 0]; put(toks[s][k], x + o[0], y + o[1], n > 1 ? 0.72 : 1); }));
      };
      bd.addEventListener('pointerdown', e => {
        if (S.turn !== mine() || S.st !== 'move') return;
        const b0 = bd.getBoundingClientRect(), x = (e.clientX - b0.left) / u, y = (e.clientY - b0.top) / u;
        let best = -1, bd2 = 2.2;
        (S.can || []).forEach(k => { const [cx, cy] = at(S.turn, k, S.tk[S.turn][k]), d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y); if (d < bd2) { bd2 = d; best = k; } });
        if (best >= 0) { ctx.feel(12); act({ a: 'move', i: best }); }
      });
      side.append(pl, say, die); lu.append(bd, side);
      for (let i = 0; i < 9; i++) die.append(el('i'));
      let shown = -1;
      r._ludo = () => {
        const e = S.ev || {}, me = mine(), my = S.turn === me;
        pl.textContent = '';
        S.seats.forEach((s, i) => pl.append(face(i, S.tk[i].filter(p => p === 56).length, S.turn === i)));
        const d = S.die || 5, on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[d];
        [...die.children].forEach((x, i) => { x.style.visibility = on.includes(i) ? '' : 'hidden'; });
        const can = my && S.st === 'roll';
        die.disabled = !can; die.style.setProperty('--pc', colour(S.turn));
        die.classList.toggle('mine', can);
        die.setAttribute('aria-label', can ? 'Roll the dice' : 'The dice: ' + d);
        if (e.e === 'roll' && shown !== S.v) { die.classList.remove('mine', 'roll'); void die.offsetWidth; die.classList.add('roll'); }
        const who = my ? 'You' : nm(S.turn);
        say.textContent = e.no === 'three' ? 'Three 6s: turn lost' : e.no === 'none' ? 'No move' : S.st === 'move' ? (my ? 'Tap a piece' : who + ' picks') : can ? (e.e === 'again' ? 'Roll again!' : 'Your roll') : who + (my ? '' : '\u2019s turn');
        head.firstChild.textContent = my ? (S.st === 'move' ? 'Tap the piece to move' : '\u{1F3B2} Your turn') : '\u{1F3B2} ' + nm(S.turn) + '\u2019s turn';
        toks.forEach((a, s) => a.forEach((t, k) => t.classList.toggle('can', my && S.st === 'move' && s === me && (S.can || []).includes(k))));
        if (e.e === 'move' && shown !== S.v && toks[e.s] && toks[e.s][e.i]) {
          /* Hop square by square, then send home whoever was hit. */
          const t = toks[e.s][e.i], run = ++anim, steps = e.from < 0 ? [0] : Array.from({ length: Math.max(0, Math.min(6, e.to - e.from)) }, (x, i) => e.from + 1 + i);
          t.style.zIndex = 6;
          steps.forEach((p, i) => setTimeout(() => { if (run !== anim || !t.isConnected) return; const [x, y] = at(e.s, e.i, p); put(t, x, y, 1.15); ctx.sound('tick', 4); }, i * 120));
          setTimeout(() => { if (run !== anim || !t.isConnected) return; t.style.zIndex = ''; (e.hit || []).forEach(([s, k]) => { const h = toks[s] && toks[s][k]; if (h) { h.classList.add('fly'); setTimeout(() => h.classList.remove('fly'), 520); } }); settle(); }, steps.length * 120 + 40);
        } else if (shown !== S.v || !anim) { if (e.e !== 'move') { anim++; settle(); } }
        shown = S.v;
      };
      settle();
      r._ludo();
    }

    /* ---- Carioca ---- */
    const SUIT = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2663\uFE0E', '\u2666\uFE0E'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    function card(c, tag, fn) {
      const j = cJoker(c), k = el(tag || 'span', 'tg-c' + (j ? ' j' : cSuit(c) % 2 ? ' r' : ''), j ? '\u2605' : RANK[cRank(c)], fn);
      k.append(el('small', '', j ? '\u{1F0CF}\uFE0E' : SUIT[cSuit(c)]));
      if (fn) k.setAttribute('aria-label', j ? 'Joker' : RANK[cRank(c)] + ' of ' + ['spades', 'hearts', 'clubs', 'diamonds'][cSuit(c)]);
      return k;
    }
    /* The others: their cards face down, five at most, then the count too. */
    function opp(i, most) {
      const n = S.cnt[i], o = el('span', 'tg-opp'), fan = el('span', 'tg-fan');
      for (let k = 0; k < Math.min(most, n); k++) fan.append(el('i'));
      if (n > most) fan.append(el('em', '', n));
      const on = S.turn === i && S.st !== 'sum';
      o.append(face(i, null, on ? 'beat' : ''), fan);
      o.setAttribute('role', 'img');
      o.setAttribute('aria-label', nm(i) + ', ' + n + (n === 1 ? ' card' : ' cards') + (on ? ', their turn' : ''));
      return o;
    }
    /* Drag a card (owner, 28 December). `o`: c the card, from hand / pack / pile,
       can() may it move now, start() lights the places, at(x, y, mid) says
       where it is, end(where) plays it. A tap stays a tap. */
    function lift(k, r, o) {
      k.addEventListener('pointerdown', e => {
        if (drag || e.button || !e.isPrimary) return;
        const x0 = e.clientX, y0 = e.clientY, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let me = null, g = null, a = null, to = null;
        const move = ev => {
          if (ev.pointerId !== e.pointerId) return;
          const dx = ev.clientX - x0, dy = ev.clientY - y0;
          if (!me) {
            if (Math.hypot(dx, dy) < 9) return;
            if (drag || !k.isConnected || !o.can()) return off();
            const R = r.getBoundingClientRect();
            a = k.getBoundingClientRect();
            g = k.cloneNode(true);
            g.className = k.className.replace(/ (sel|lit|new|fits)\b/g, '') + ' held';
            g.setAttribute('aria-hidden', 'true');
            g.style.marginLeft = 0; g.style.left = a.left - R.left + 'px'; g.style.top = a.top - R.top + 'px';
            r.append(g);
            k.classList.add('lifted');
            me = drag = { r, off };
            ctx.feel(8);
            o.start(a);
          }
          ev.preventDefault();
          g.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.12) rotate(' + Math.max(-7, Math.min(7, dx / 14)) + 'deg)';
          to = o.at(ev.clientX, ev.clientY, { x: a.left + a.width / 2 + dx, y: a.top + a.height / 2 + dy });
        };
        const up = ev => {
          if (ev.pointerId !== e.pointerId) return;
          /* A busy phone tells the last stretch only as the finger lifts. */
          if (ev.type === 'pointerup') move(ev);
          if (!me) return off();
          stopEars(); quiet = Date.now() + 400;
          const t = ev.type === 'pointerup' ? to : null, b = (t && t.el ? t.el : k).getBoundingClientRect();
          if (!t) o.at(-1e4, -1e4, { x: -1e4, y: -1e4 });
          const home = t && t.el ? b : k.getBoundingClientRect();
          g.style.transition = calm ? 'none' : 'transform .13s ease-out';
          g.style.transform = 'translate(' + (home.left + home.width / 2 - a.left - a.width / 2) + 'px,' + (home.top + home.height / 2 - a.top - a.height / 2) + 'px)';
          setTimeout(() => { if (drag !== me) return; off(); if (t) o.end(t); draw(); }, calm ? 0 : 130);
        };
        const stopEars = () => { removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
        const off = () => { stopEars(); if (g) g.remove(); k.classList.remove('lifted'); if (me && drag === me) { drag = null; owed = false; } };
        addEventListener('pointermove', move, { capture: true, passive: false });
        addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
      });
    }
    function carioca(r) {
      r.addEventListener('pointerdown', () => { quiet = 0; }, true);
      r.addEventListener('click', e => { if (Date.now() < quiet) { e.stopPropagation(); e.preventDefault(); } }, true);
      const me = mine(), hand = ((S.h && S.h[ctx.id]) || []).filter(c => !gone || c !== gone.c), my = S.turn === me, down = S.down[me];
      /* A phone on its side: everyone in the one line, with smaller fans. */
      const low = r.clientHeight < 270 && r.clientWidth > 380 && S.seats.length > 2;
      const title = (low ? '' : (r.clientWidth > 340 ? 'Round ' : '') + (S.r + 1) + '/' + S.opt.r + ' \u00b7 ') + (down && S.st !== 'sum' ? hand.length + (low ? ' left' : hand.length === 1 ? ' card to go' : ' cards to go') : cName(S.r));
      const others = S.seats.map((s, i) => (i === me ? null : opp(i, low || (r.clientWidth < 300 && S.seats.length > 3) ? 3 : 5))).filter(Boolean), head = top(title, others);
      head.classList.add('cards');
      if (me >= 0) head.prepend(face(me, null, my && S.st !== 'sum' ? 'beat' : ''));
      r.append(head);
      /* No room beside the title: a row of their own. */
      const ti = head.querySelector('b');
      if (ti.scrollWidth > ti.clientWidth) { const w = el('div', 'tg-opps'); w.append(...others); r.append(w); }
      if (S.st === 'sum') {
        const m = el('div', 'tg-mid'), l = el('div', 'tg-list');
        S.seats.map((s, i) => i).sort((a, b) => S.seats[a].p - S.seats[b].p).forEach(i => { const d = el('div', i === S.won ? 'w' : ''); d.append(face(i), el('span', '', nm(i)), el('em', '', (S.got[i] ? '+' + S.got[i] : '0') + '  =  ' + S.seats[i].p)); l.append(d); });
        m.append(el('div', 'tg-big', S.won < 0 ? 'No cards left' : nm(S.won) + (S.won === me ? ' win the round! \u{1F389}' : ' wins the round')), l, el('p', 'tg-say', 'Fewest points wins'));
        r.append(m, timeBar(14000));
        if (host) { const w = el('div', 'tg-row'); w.append(el('button', 'tg-b go wide', S.r + 1 >= S.opt.r ? 'See who won' : 'Next: ' + cName(S.r + 1), () => act({ a: 'next' }))); r.append(w); }
        return;
      }
      /* My cards keep the order I see; a new one joins at the end until sorted. */
      order = order.filter(c => hand.includes(c)).concat(hand.filter(c => !order.includes(c)));
      const key = c => (cJoker(c) ? 999 : byS ? cSuit(c) * 20 + cRank(c) : cRank(c) * 10 + cSuit(c));
      const keep = fresh >= 0 && order.includes(fresh) ? fresh : -1;
      if (keep >= 0 && putAt >= 0) { order = order.filter(c => c !== keep); order.splice(putAt, 0, keep); arr = true; putAt = -1; }
      if (!arr) order.sort((a, b) => (a === keep) - (b === keep) || key(a) - key(b));
      const table = el('div', 'tg-table' + (S.melds.length ? '' : ' say'));
      const plan = my && S.st === 'play' && !down ? cSolve(hand, S.r) : null, canAdd = my && S.st === 'play' && down === 2;
      const fits = c => S.melds.some(m => cFits(m, c)), some = canAdd && hand.some(fits);
      const say = !my ? '' : S.st === 'draw' ? 'Take a card: the pack or the last one dropped' : plan ? 'You have ' + cName(S.r) + '!' : sel >= 0 ? (canAdd && fits(sel) ? 'Now tap the glowing group' : canAdd ? 'It fits no group. Drop it' : 'Drop it to end your turn') : some ? 'Drag a glowing card to its group' : canAdd ? 'Nothing fits. Drag a card to the pile' : down === 1 && S.st === 'play' ? 'Drop a card. Next turn you can add to any group' : 'Drag the card you don\u2019t need to the pile';
      if (!S.melds.length && say) table.append(el('p', '', say));
      /* One card size for the pack, the open card and a full hand. */
      const W = r.clientWidth, H = r.clientHeight || 400, big = W > 560, rows = W / H > 1.35 || order.length <= 7 ? 1 : 2;
      /* The table keeps room for a row of groups, whatever sits above it. */
      const above = [...r.children].reduce((n, x) => n + x.offsetHeight + 8, 0), room = (H - above - 24 - 5 * (rows - 1) - (S.melds.length ? 62 : 44)) / 1.345 / (1 + rows);
      const base = Math.max(32, Math.min(big ? 96 : 74, (W - 25) / 6, H * 0.155, room));
      S.melds.forEach((m, k) => {
        const fit = canAdd && sel >= 0 && hand.includes(sel) && cFits(m, sel), g = el(fit ? 'button' : 'div', 'tg-meld' + (fit ? ' fit' : ''), null, fit ? () => { const c = sel; sel = -1; ctx.feel(12); act({ a: 'add', c, m: k }); } : null);
        g.style.setProperty('--pc', colour(m.o));
        m.c.forEach(c => { g.append(card(c)); });
        table.append(g);
      });
      /* Someone is down: laying down is not winning, so say what is (owner,
         28 December: "both laid down, nobody won"). */
      if (S.melds.length) { const p = el('p', 'tg-goal'); p.append(el('b', '', down ? 'Empty your hand to win the round' : 'Lay down ' + cName(S.r) + ' first'), document.createTextNode(say)); table.append(p); }
      const bar = el('div', 'tg-bar'), pw = base;
      const dk = el('button', 'tg-c back' + (my && S.st === 'draw' ? ' lit' : ''), '', () => { if (my && S.st === 'draw') { ctx.feel(12); act({ a: 'draw', p: 0 }); } });
      dk.setAttribute('aria-label', 'Take from the pack'); dk.style.setProperty('--cw', pw + 'px');
      const tc = S.pile[S.pile.length - 1];
      const pile = tc == null ? el('span', 'tg-c') : card(tc, 'button', () => { if (my && S.st === 'draw') { ctx.feel(12); act({ a: 'draw', p: 1 }); } else drop(); });
      if (tc == null) pile.style.opacity = 0.2;
      if (my && (S.st === 'draw' || sel >= 0)) pile.classList.add('lit');
      pile.style.setProperty('--cw', pw + 'px');
      const drop = () => { if (!my || S.st !== 'play' || sel < 0) return; const c = sel; sel = -1; ctx.feel(14); act({ a: 'drop', c }); };
      const sort = el('button', 'tg-b', arr ? 'Sort' : byS ? '\u2660\u2665' : '123', () => { if (arr) arr = false; else byS = !byS; fresh = -1; ctx.feel(6); draw(); });
      sort.setAttribute('aria-label', arr ? 'Arranged by you. Sort them' : byS ? 'Sorted by suit. Sort by number' : 'Sorted by number. Sort by suit');
      const main = plan ? el('button', 'tg-b go', 'Lay down', () => { sel = -1; ctx.feel([20, 40, 20]); act({ a: 'down' }); })
        : my && S.st === 'draw' ? el('button', 'tg-b go', 'Take a card', () => dk.click())
        : el('button', 'tg-b' + (my && S.st === 'play' && sel >= 0 ? ' go' : ''), 'Drop', drop);
      if (!plan) main.disabled = !my || (S.st === 'play' && sel < 0);
      const mid2 = el('div', 'tg-deck'); mid2.append(dk, pile);
      bar.append(sort, mid2, main);
      const n = order.length, one = rows === 1, per = one ? n : Math.ceil(n / 2);
      const hd = el('div', 'tg-hand' + (one ? ' one' : ''));
      const cw = one ? Math.min(base * 1.1, H * 0.2) : Math.min(base, (W - 5 * (Math.max(6, per) - 1)) / Math.max(6, per));
      if (!one) hd.style.gridTemplateColumns = 'repeat(' + per + ', ' + cw + 'px)';
      const step = one && n > 1 ? Math.min(cw + 5, (W - cw - 4) / (n - 1)) : 0;
      order.forEach((c, i) => {
        const k = card(c, 'button', () => { sel = sel === c ? -1 : c; ctx.feel(6); draw(); });
        k.style.setProperty('--cw', cw + 'px');
        if (one && i) k.style.marginLeft = step - cw + 'px';
        if (one && step < cw) { k.style.alignItems = 'flex-start'; k.style.paddingLeft = '4px'; k.style.boxSizing = 'border-box'; }
        k.classList.toggle('sel', c === sel); k.classList.toggle('new', c === fresh); k.classList.toggle('fits', some && fits(c));
        k.setAttribute('aria-pressed', String(c === sel));
        hd.append(k);
      });
      r.append(table, bar, hd);
      /* The groups on the table as large as they fit. */
      if (S.melds.length) for (let k = 11; k <= 17; k++) { table.style.setProperty('--mw', Math.max(22, Math.min(base * 0.8, W / k)) + 'px'); if (table.scrollHeight <= table.clientHeight + 1) break; }
      /* ---- dragging ---- */
      const cards = [...hd.children], place = list => {
        const old = cards.map(k => k.getBoundingClientRect());
        list.forEach((c, i) => { const k = cards[order.indexOf(c)]; k.style.order = i; if (one) k.style.marginLeft = i ? step - cw + 'px' : 0; });
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        cards.forEach((k, i) => { const b = k.getBoundingClientRect(), x = old[i].left - b.left, y = old[i].top - b.top; if (x || y) k.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'none' }], { duration: 150, easing: 'ease-out' }); });
      };
      const inside = (n, x, y, by) => { const b = n.getBoundingClientRect(); return x > b.left - by && x < b.right + by && y > b.top - by && y < b.bottom + by; };
      const mark = n => { r.querySelectorAll('.over').forEach(x => x !== n && x.classList.remove('over')); if (n && !n.classList.contains('over')) { n.classList.add('over'); ctx.feel(6); } };
      const near = (slots, p) => { let i = 0, d = 1e9; slots.forEach((q, k) => { const v = Math.hypot(q.x - p.x, (q.y - p.y) * 1.4); if (v < d) { d = v; i = k; } }); return i; };
      const mid = k => { const b = k.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
      const play = () => S.turn === me && S.st === 'play';
      /* The host has the last word; until it speaks the card stays off the hand. */
      const sent = (c, a) => { const x = gone = { c }; setTimeout(() => { if (gone === x) { gone = null; draw(); } }, 1500); ctx.feel(14); act(a); };
      cards.forEach((k, i0) => {
        const c = order[i0], rest = order.filter(x => x !== c);
        let slots = [], at = i0, top0 = 0, groups = [];
        const go = i => { if (i === at) return; at = i; const l = rest.slice(); l.splice(i, 0, c); place(l); ctx.feel(4); };
        lift(k, r, {
          can: () => true,
          start: b => {
            sel = -1; cards.forEach(x => x.classList.remove('sel'));
            slots = cards.map(mid); top0 = hd.getBoundingClientRect().top - b.height * 0.3;
            groups = canAdd ? [...table.querySelectorAll('.tg-meld')].map((n, m) => ({ n, m })).filter(x => cFits(S.melds[x.m], c)) : [];
            r.querySelectorAll('.fit').forEach(x => x.classList.remove('fit'));
            groups.forEach(x => x.n.classList.add('fit'));
            if (my && S.st === 'play') { pile.classList.add('lit'); if (plan) table.classList.add('open'); }
          },
          at: (x, y, p) => {
            if (play()) {
              if (inside(pile, x, y, 14) || inside(main, x, y, 0) && !plan) { go(i0); mark(pile); return { a: 'drop', el: pile }; }
              if (inside(table, x, y, 4)) {
                go(i0);
                if (plan) { mark(table); return { a: 'down', el: table }; }
                const to = groups.length && groups.map(q => ({ q, d: Math.hypot(mid(q.n).x - x, mid(q.n).y - y) })).sort((a, b) => a.d - b.d)[0].q;
                mark(to ? to.n : null);
                return to ? { a: 'add', m: to.m, el: to.n } : null;
              }
            }
            mark(null);
            if (p.y < top0) { go(i0); return null; }
            go(near(slots, p));
            return { a: 'put', el: k };
          },
          end: t => {
            if (t.a === 'put') { if (at !== i0) { const h = order.filter(x => x !== c); h.splice(at, 0, c); order = h; arr = true; if (fresh === c) fresh = -1; } return; }
            if (!play()) return;
            if (t.a === 'down') { ctx.feel([20, 40, 20]); act({ a: 'down' }); } else sent(c, t.a === 'add' ? { a: 'add', c, m: t.m } : { a: 'drop', c });
          }
        });
      });
      [[dk, 0], [pile, 1]].forEach(([k, p]) => {
        if (p && tc == null) return;
        const can = () => S.turn === me && S.st === 'draw';
        let slots = [];
        lift(k, r, {
          can,
          start: () => { slots = cards.map(mid); },
          at: (x, y, q) => {
            const on = inside(hd, x, y, 12);
            mark(on ? hd : null);
            if (!on) return null;
            const i = near(slots, q);
            return { i: slots.length ? i + (q.x > slots[i].x ? 1 : 0) : 0, el: cards[i] || hd };
          },
          end: t => { if (!can()) return; putAt = t.i; setTimeout(() => { putAt = -1; }, 1500); ctx.feel(12); act({ a: 'draw', p }); }
        });
      });
      /* No room on a very small screen: the groups come first. */
      const g = table.querySelector('.tg-goal'), full = () => table.scrollHeight > table.clientHeight + 1;
      if (g && full()) { g.lastChild.remove(); g.firstChild.textContent = say; if (full()) g.remove(); }
    }

    /* ---- What's my word? ---- */
    /* Wrong guesses that were typed, for everyone to see. */
    function tries(r) {
      const t = el('div', 'tg-tries'), was = r._word;
      const paint = () => { t.textContent = ''; (S.tries || []).forEach(([i, w]) => { if (!S.seats[i]) return; const x = el('span'); x.append(face(i), el('bdi', '', w)); x.setAttribute('aria-label', nm(i) + ': ' + w); t.append(x); }); };
      t.setAttribute('aria-live', 'polite');
      paint();
      r._word = () => { if (was) was(); paint(); };
      return t;
    }
    /* The word's boxes. They are also where a guess is typed: an unseen text
       box lies over them (its text is only read, never rewritten while a
       keyboard is composing), and a full row is sent by itself. An older
       host (no S.ty) only knows spoken guesses. */
    function letters(r) {
      const k = el('div', 'tg-mask' + (S.ty ? ' type' : '')), inp = S.ty ? el('input', 'tg-key') : null;
      let seen = S.v;
      k.dir = S.rtl ? 'rtl' : 'ltr';
      if (!guess || guess.n !== S.id + S.n) guess = { n: S.id + S.n, t: '', sent: '' };
      const typed = () => [...guess.t].filter(c => !wFix(c) && !/\p{M}/u.test(c));
      const paint = () => {
        const t = typed();
        let i = 0, cur = false;
        [...k.querySelectorAll('b')].forEach(b => b.remove());
        [...S.mask].forEach(c => {
          const fix = wFix(c), mine = fix ? '' : t[i++];
          const b = el('b', c === ' ' ? 'sp' : '', fix ? c.trim() : mine || (c === '_' ? '' : c));
          if (!fix && !mine) { if (c !== '_' && inp) b.className = 'hint'; if (!cur && inp) { cur = true; b.classList.add('cur'); } }
          k.append(b);
        });
        return { t, full: i > 0 && t.length >= i, n: i };
      };
      if (inp) {
        const send = w => { if (!w || w === guess.sent) return; guess.sent = w; act({ a: 'try', w }); };
        inp.type = 'text'; inp.value = guess.t; inp.dir = k.dir; inp.autocomplete = 'off'; inp.spellcheck = false;
        [['autocapitalize', 'off'], ['autocorrect', 'off'], ['enterkeyhint', 'go'], ['aria-label', 'Type your guess, ' + [...S.mask].filter(c => !wFix(c)).length + ' letters']].forEach(([a, v]) => inp.setAttribute(a, v));
        inp.oninput = () => { guess.t = inp.value.normalize('NFC'); const p = paint(); if (p.t.join('') !== guess.sent) guess.sent = ''; if (p.full) send(p.t.slice(0, p.n).join('')); };
        inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); guess.sent = ''; send(typed().join('')); } };
        inp.onfocus = () => { k.classList.add('on'); inp.setSelectionRange(inp.value.length, inp.value.length); };
        inp.onblur = () => k.classList.remove('on');
        k.append(inp);
      }
      paint();
      r._word = () => {
        const e = S.ev || {};
        if (inp && seen !== S.v && e.e === 'try' && e.s === mine()) { guess.t = guess.sent = inp.value = ''; k.classList.remove('no'); void k.offsetWidth; k.classList.add('no'); }
        seen = S.v;
        paint();
      };
      return k;
    }
    function word(r) {
      const me = mine(), my = S.turn === me, sec = (S.h && S.h[ctx.id]) || {}, m = el('div', 'tg-mid');
      r.append(top('Word ' + S.n + '/' + S.of, S.seats.slice(0, 6).map((s, i) => face(i, s.p, S.turn === i))));
      if (S.st === 'pick') {
        if (my) {
          m.append(el('div', 'tg-big', 'Pick your secret word'));
          const row = el('div', 'tg-row');
          (sec.o || []).forEach((o, i) => row.append(el('button', 'tg-b go', o[0], () => { ctx.feel(14); act({ a: 'pick', i }); })));
          m.append(row);
          if (own) {
            const f = el('div', 'tg-row'), inp = el('input', 'tg-in');
            inp.maxLength = 24; inp.placeholder = 'Any language'; inp.setAttribute('aria-label', 'Your own word'); inp.autocomplete = 'off';
            const ok = () => { if (inp.value.trim()) { inp.blur(); own = false; act({ a: 'pick', w: inp.value }); } };
            inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
            f.append(inp, el('button', 'tg-b go', 'Use it', ok)); m.append(f);
            setTimeout(() => { if (inp.isConnected) inp.focus(); }, 30);
          } else m.append(el('button', 'tg-b', '\u270F\uFE0F My own word', () => { own = true; draw(); }));
        } else m.append(el('div', 'tg-ic', '\u{1F92B}'), el('div', 'tg-big', nm(S.turn) + ' is picking a word'), el('p', 'tg-say', 'Get ready to guess out loud'));
        r.append(m, timeBar(30000));
      } else if (S.st === 'talk') {
        if (my) {
          m.append(el('div', 'tg-word', sec.w || ''), el('p', 'tg-say', 'Describe it. Don\u2019t say it! Who got it?'));
          const row = el('div', 'tg-row');
          S.seats.forEach((s, i) => { if (i === me) return; const b = el('button', 'tg-who', null, () => { ctx.feel(20); act({ a: 'got', s: i }); }); b.style.setProperty('--pc', colour(i)); b.append(face(i), document.createTextNode(s.n)); row.append(b); });
          m.append(row, tries(r), el('button', 'tg-b', 'Nobody, skip', () => act({ a: 'skip' })));
        } else {
          const say = el('div', 'tg-big tg-hush', S.ty ? 'Say it or type it!' : 'Say your guess!');
          m.append(el('p', 'tg-say', S.kind), letters(r), say, tries(r), el('p', 'tg-say tg-hush', nm(S.turn) + ' is describing it'));
        }
        r.append(m, timeBar(W_MS));
      } else {
        m.append(el('div', 'tg-word', S.word), el('div', 'tg-big', S.won < 0 ? 'Nobody got it' : S.won === me ? 'You got it! +2' : nm(S.won) + ' got it! +2'));
        if (S.won >= 0) m.append(el('p', 'tg-say', nm(S.turn) + ' +1'));
        r.append(m);
      }
    }

    let sizeT = 0;
    addEventListener('resize', () => { clearTimeout(sizeT); sizeT = setTimeout(() => { if (!S) return; const b = ctx.box(), r = b && b.querySelector('.tg'); if (r && r._word) return; if (r) r.dataset.key = ''; draw(); }, 120); });
    return { open, msg, leave, stop: () => stop(), draw, setup, active: () => !!S, busy: () => !!S && S.ph !== 'over' && (host || mine() >= 0), _state: () => S, _secret: () => secret };
  }

  root.GirGirTables = { create, GAMES, rules: { L_PATH, L_SAFE, lSquare, lWhere, lMoves, lHits, lSeats, lBest, C_ROUNDS, cSolve, cFits, cAdd, cRank, cSuit, cJoker, cPts, cName, cWaste, WLIST } };
})(typeof window === 'undefined' ? globalThis : window);
