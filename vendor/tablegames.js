/* Table games for GirGir's Games pane (owner, 28 December): What's my word?,
   Ludo, Jakaroo and Carioca. Loaded when Games opens, the same file for both pages.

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
  const cSay = ([t, e]) => [t && t + (t > 1 ? ' trios' : ' trio'), e && e + (e > 1 ? ' runs' : ' run')].filter(Boolean).join(' + '), cName = r => cSay(C_ROUNDS[r]);
  /* The best way to lay what round r asks out of this hand, or null. */
  function cSolve(hand, r, need) {
    const [needT, needE] = need || C_ROUNDS[r], cnt = new Array(52).fill(0), js = hand.filter(cJoker);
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
  /* These cards as one group, or null: a trio (three or more of a number) or a
     run (four or more in a row, one suit), one joker at most. A joker that fills no
     gap goes to the high end, or the low one when it was picked first. */
  function cMake(cs) {
    const js = cs.filter(cJoker), real = cs.filter(c => !cJoker(c)), n = real.length;
    if (js.length > 1 || cs.length < 3 || cs.length > 14) return null;
    if (real.every(c => cRank(c) === cRank(real[0]))) return { k: 't', r: cRank(real[0]), c: real.concat(js) };
    if (cs.length < 4 || real.some(c => cSuit(c) !== cSuit(real[0]))) return null;
    for (const ace of [1, 14]) {
      const at = c => (cRank(c) === 1 ? ace : cRank(c)), l = real.slice().sort((a, b) => at(a) - at(b)), lo = at(l[0]), hi = at(l[n - 1]), gap = hi - lo + 1 - n;
      if (l.some((c, i) => i && at(c) === at(l[i - 1])) || gap < 0 || gap > js.length) continue;
      if (gap) { l.splice(l.findIndex((c, i) => at(c) !== lo + i), 0, js[0]); return { k: 'e', s: cSuit(real[0]), lo, c: l }; }
      if (!js.length) return { k: 'e', s: cSuit(real[0]), lo, c: l };
      if (lo > 1 && (hi > 13 || cJoker(cs[0]))) return { k: 'e', s: cSuit(real[0]), lo: lo - 1, c: js.concat(l) };
      if (hi < 14) return { k: 'e', s: cSuit(real[0]), lo, c: l.concat(js) };
    }
    return null;
  }
  /* What round r still asks after these groups: [trios, runs]. */
  const cLeft = (r, ms) => C_ROUNDS[r].map((n, i) => Math.max(0, n - ms.filter(m => m.k === (i ? 'e' : 't')).length));
  /* The ready group card c is part of, with no joker, or null. `need`: only a kind still asked for. */
  function cMine(hand, c, need) {
    if (cJoker(c)) return null;
    const any = !need || !(need[0] + need[1]), same = hand.filter(x => cRank(x) === cRank(c)), s = cSuit(c);
    let run = [];
    for (const p of cRank(c) === 1 ? [1, 14] : [cRank(c)]) {
      const has = q => (q === p ? c : hand.find(x => cSuit(x) === s && cRank(x) === (q - 1) % 13 + 1)), l = [c];
      for (let q = p - 1; q > 0 && l.length < 13 && has(q) != null; q--) l.unshift(has(q));
      for (let q = p + 1; q < 15 && l.length < 13 && has(q) != null; q++) l.push(has(q));
      /* The ends stay out when a ready trio needs them. */
      const tied = x => x !== c && l.length > 4 && hand.filter(y => cRank(y) === cRank(x)).length === 3;
      while (tied(l[l.length - 1])) l.pop();
      while (tied(l[0])) l.shift();
      if (l.length > run.length) run = l;
    }
    const a = same.length > 2 && (any || need[0]) ? same : null, b = run.length > 3 && (any || need[1]) ? run : null;
    return a && b ? (cSum(b) > cSum(a) ? b : a) : a || b;
  }
  /* Where card c may go on a group on the table: 'any' on a trio, 'hi' and 'lo' on
     a run. A joker (and an ace under a king) may have both: the player says which. */
  function cSides(m, c) {
    if (m.k === 't') return cJoker(c) || cRank(c) === m.r ? ['any'] : [];
    const hi = m.lo + m.c.length - 1, r = cRank(c), out = [];
    if (!cJoker(c) && cSuit(c) !== m.s) return out;
    if (hi < 14 && (cJoker(c) || r === hi + 1 || (r === 1 && hi === 13))) out.push('hi');
    if (m.lo > 1 && (cJoker(c) || r === m.lo - 1)) out.push('lo');
    return out;
  }
  const cFits = (m, c) => cSides(m, c)[0] || '';
  function cAdd(m, c, w) {
    const l = cSides(m, c);
    if (!l.length) return false;
    if (m.k === 'e' && !l.includes(w)) w = l[0];
    if (w === 'lo') { m.c.unshift(c); if (m.k === 'e') m.lo--; } else m.c.push(c);
    return true;
  }
  /* The number card i of a group stands for (a joker is what its place says). */
  const cIs = (m, i) => (m.k === 't' ? m.r : (m.lo + i - 1) % 13 + 1);
  /* The jokers of a run that card c may take the place of (real Carioca, owner
     29 December): the joker stays in that run and moves to an end with room. */
  const cSwaps = (m, c) => (m.k !== 'e' || cJoker(c) || cSuit(c) !== m.s || !cSides(m, 52).length ? [] : m.c.map((x, i) => i).filter(i => cJoker(m.c[i]) && cIs(m, i) === cRank(c)));
  function cSwap(m, c, i, w) {
    if (!cSwaps(m, c).includes(i)) return false;
    const j = m.c[i];
    m.c[i] = c;
    return cAdd(m, j, w);
  }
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

  /* ================= Jakaroo: the rules =================
     Marbles moved with cards. 76 holes, 19 a player. A marble's place is a
     number counted from its own start: -1 waiting, 0 the start hole, 1-75 round
     the board, 76-79 its own four holes, whose door is after 74. A marble on its
     own start hole is a wall: nobody passes, hits or swaps it. No marble passes
     one of its own colour, nor more than one other. The cards are as in the
     owner's picture (29 December); the rest is the printed Jackaroo rule book:
     team mates sit opposite, and whoever is home first plays the other's marbles. */
  const J_DEAL = { 2: [5, 5, 5, 5, 6], 3: [4, 4, 4, 5], 4: [4, 4, 5] }, J_TURN = 60000;
  const jRank = c => c % 13 + 1, jRed = c => Math.floor(c / 13) % 2 === 1;
  const jSq = (col, p) => (p >= 0 && p < 76 ? (col * 19 + p) % 76 : -1), jRel = (col, q) => (q - col * 19 + 76) % 76;
  const jHome = tk => tk.every(p => p > 75);
  const jMate = (T, i) => (T.team ? (i + 2) % 4 : i);
  const jFoe = (T, i, s) => s !== i && s !== jMate(T, i);
  /* Whose marbles seat i moves: its own, then its team mate's. */
  const jWho = (T, i) => (jHome(T.tk[i]) ? jMate(T, i) : i);
  function jOn(T, q) { for (let s = 0; s < T.tk.length; s++) for (let k = 0; k < T.tk[s].length; k++) if (jSq(T.col[s], T.tk[s][k]) === q) return [s, k]; return null; }
  /* The holes on the way, or null when there is no way. `ring`: past its door. */
  function jWay(p, n, ring) {
    const w = [];
    if (p < 0 || (n < 0 && p > 75)) return null;
    for (let i = 0; i < Math.abs(n); i++) {
      p = n < 0 ? (p + 75) % 76 : p > 75 ? p + 1 : p === 74 && !ring ? 76 : (p + 1) % 76;
      if (p > 79) return null;
      w.push(p);
    }
    return w;
  }
  /* One marble by n: { s, k, way, hit: [[seat, marble, at which step]] } or null. */
  function jStep(T, s, k, n, o) {
    const way = jWay(T.tk[s][k], n, o && o.ring), hit = [];
    if (!way) return null;
    let pass = 0;
    for (let i = 0; i < way.length; i++) {
      if (way[i] > 75) { if (T.tk[s].includes(way[i])) return null; continue; }
      const q = jOn(T, jSq(T.col[s], way[i]));
      if (!q || (q[0] === s && q[1] === k)) continue;
      if (T.tk[q[0]][q[1]] === 0) return null;
      if (o && o.king) hit.push([q[0], q[1], i]);
      else if (q[0] === s) return null;
      else if (i === way.length - 1) hit.push([q[0], q[1], i]);
      else if (++pass > 1) return null;
    }
    return { s, k, way, hit };
  }
  function jApply(tk, m) {
    const t = tk.map(a => a.slice());
    (m.parts || []).forEach(x => { x.hit.forEach(([s, k]) => { t[s][k] = -1; }); t[x.s][x.k] = x.way[x.way.length - 1]; });
    (m.sw || []).forEach(([s, k, , to]) => { t[s][k] = to; });
    return t;
  }
  /* All that seat i can do with card c. `T`: { tk, col, team, cnt }. */
  function jMoves(T, i, c) {
    const out = [], w = jWho(T, i), r = jRank(c), red = jRed(c), mine = T.tk[w].map((p, k) => k);
    const go = (n, o) => mine.forEach(k => { const x = jStep(T, w, k, n, o); if (x) out.push({ a: 'go', id: 'g' + w + '.' + k + '.' + n, parts: [x] }); });
    const burn = (s, skip) => { if (T.cnt[s] > 0) out.push({ a: 'burn', id: 'b' + s, to: s, skip }); };
    if (jHome(T.tk[w])) return out;
    if (r === 1 || r === 13) {
      const k = T.tk[w].indexOf(-1), q = k < 0 ? null : jOn(T, jSq(T.col[w], 0));
      if (k >= 0 && !(q && q[0] === w)) out.push({ a: 'in', id: 'in', parts: [{ s: w, k, way: [0], hit: q ? [[q[0], q[1], 0]] : [] }] });
    }
    if (r === 5) T.tk.forEach((tk, s) => tk.forEach((p, k) => {
      const foe = s !== w && jFoe(T, i, s);
      if (p < 0 || p > 75 || (foe && !p)) return;
      const x = jStep(T, s, k, 5, { ring: foe });
      if (x) out.push({ a: 'go', id: 'g' + s + '.' + k + '.5', parts: [x] });
    }));
    else if (r === 11 && !red) mine.forEach(k => {
      const p = T.tk[w][k];
      if (p < 1 || p > 75) return;
      T.tk.forEach((tk, s) => { if (s !== w) tk.forEach((q, j) => { if (q < 1 || q > 75) return; const a = jSq(T.col[w], p), b = jSq(T.col[s], q); out.push({ a: 'swap', id: 's' + k + '.' + s + '.' + j, sw: [[w, k, p, jRel(T.col[w], b)], [s, j, q, jRel(T.col[s], a)]] }); }); });
    });
    else if (r === 12 && red) T.tk.forEach((tk, s) => { if (jFoe(T, i, s)) burn(s, 0); });
    else if (r === 13) go(13, { king: true });
    else go(r === 4 ? -4 : r);
    if (r === 10) burn((i + 1) % T.tk.length, 1);
    if (r === 7) mine.forEach(k => { for (let n = 1; n < 7; n++) {
      const x = jStep(T, w, k, n);
      if (!x) continue;
      const U = Object.assign({}, T, { tk: jApply(T.tk, { parts: [x] }) });
      mine.forEach(j => { if (j === k) return; const y = jStep(U, w, j, 7 - n); if (y) out.push({ a: 'two', id: 't' + k + '.' + n + '.' + j, parts: [x, y] }); });
    } });
    return out;
  }
  /* The computer's choice: how good the board looks to seat i afterwards. */
  function jWorth(T, i) {
    let v = 0;
    T.tk.forEach((tk, s) => {
      const foe = jFoe(T, i, s);
      let t = 0;
      tk.forEach(p => {
        if (p < 0) return;
        if (p > 75) { t += 104 + (p - 76) * 3; return; }
        t += !p ? 26 : p === 75 ? 14 : 18 + p * 0.85 + (p > 69 ? 8 : 0);
        if (p && !foe) { const q = jSq(T.col[s], p); T.tk.forEach((o, j) => { if (jFoe(T, i, j)) o.forEach(x => { const a = jSq(T.col[j], x), d = a < 0 ? 0 : (q - a + 76) % 76; if (d > 0 && d < 13) t -= 2 + p * 0.05; }); }); }
      });
      v += foe ? -t * 0.75 / (T.team ? 1 : T.tk.length - 1) : s === i ? t : t * 0.95;
    });
    return v;
  }
  const J_KEEP = { 1: 9, 13: 9, 11: 5, 7: 4, 10: 3, 12: 3, 4: 3, 5: 3 };
  function jBest(T, i, hand) {
    let best = null, bv = -1e9, low = null, lv = 1e9;
    const now = jWorth(T, i);
    hand.forEach(c => {
      const keep = J_KEEP[jRank(c)] || 1;
      if (keep + Math.random() < lv) { lv = keep; low = c; }
      jMoves(T, i, c).forEach(m => {
        const v = (m.a === 'burn' ? 7 : jWorth(Object.assign({}, T, { tk: jApply(T.tk, m) }), i) - now) - keep + Math.random() * 1.5;
        if (v > bv) { bv = v; best = { c, m }; }
      });
    });
    return best || { c: low };
  }

  /* ================= Deck skins =================
     (owner, 29 December: "using our aesthetics from pulse and the holographic
     equaliser"). Each is a back and a face. A back is drawn here as a strip of
     six pictures: they stand still, and run while somebody talks, so the pack
     moves with the voice. Kept per phone (`girgir-deck`): everyone sees their own. */
  const DECKS = [['classic', 'Classic'], ['eq', 'Equalizer'], ['holo', 'Hologram'], ['ridge', 'Ridge'], ['beat', 'Heartbeat'], ['wave', 'Waves']];
  const D_W = 60, D_H = 80.4, D_N = 6;
  const dStops = l => l.map((c, i) => '<stop offset="' + (i / (l.length - 1)).toFixed(3) + '" stop-color="' + c + '"/>').join('');
  const dLin = (id, x1, y1, x2, y2, l) => '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + dStops(l) + '</linearGradient>';
  const dF = n => n.toFixed(1).replace('.0', '');
  const D_ART = {
    /* The first deck: blue rings. */
    classic() { let q = ''; for (let i = 0; i < 7; i++) q += '<circle cx="30" cy="40.2" r="' + (i * 7.8 + 0.6) + '"/>'; return [dLin('b', 0, 0, 1, 0, ['#2a5fb0', '#2a5fb0']), '<g fill="none" stroke="#7fb0f5" stroke-width="2.6">' + q + '</g>']; },
    /* The equalizer: blocks of light standing on their own reflection. */
    eq(f) {
      let lit = '', dim = '', cap = '';
      const box = (x, y) => 'M' + dF(x) + ' ' + dF(y) + 'h4.2v2.7h-4.2z';
      for (let i = 0; i < 9; i++) {
        const x = 5.4 + i * 5.5, m = Math.abs(i - 4), n = Math.round(Math.max(1.4, 8.4 - m * 1.15 + 2.5 * Math.sin(i * 2.3 + f * Math.PI / 3) + 1.3 * Math.cos(i * 1.1 - f * Math.PI * 2 / 3)));
        for (let r = 0; r < 9; r++) [38.9 - r * 3.7 - 2.1, 41.5 + r * 3.7 - 0.6].forEach(y => { if (r < n - 1) lit += box(x, y); else if (r === n - 1) cap += box(x, y); else dim += box(x, y); });
      }
      return [dLin('b', 0, 0, 0, D_H, ['#122a31', '#0a1318', '#122a31']) + dLin('g', 4, 0, 56, 0, ['#3ddcc4', '#6aa8ff', '#b68cff', '#ff5fa2']), '<path d="' + dim + '" fill="#fff" fill-opacity=".08"/><path d="' + lit + '" fill="url(#g)" fill-opacity=".82"/><path d="' + cap + '" fill="url(#g)"/><path d="' + cap + '" fill="#fff" fill-opacity=".55"/>'];
    },
    /* Foil: the colours slide over cut facets as the light turns. */
    holo(f) {
      const c = ['#7df3e1', '#8ec5ff', '#c9a7ff', '#ff9fd0', '#ffe39a', '#a6f7c1'], l = Array.from({ length: 9 }, (x, i) => c[(i + f) % 6]);
      let a = '', b = '', g = '';
      for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) { const X = x * 12, Y = y * 11.5; (x + y) % 2 ? a += 'M' + X + ' ' + Y + 'h12l-12 11.5z' : b += 'M' + (X + 12) + ' ' + Y + 'v11.5h-12z'; }
      for (let i = 0; i < 9; i++) { const h = 5 + 11 * Math.abs(Math.sin(i * 1.7 + f * Math.PI / 6 + 0.6)); g += 'M' + (14 + i * 4) + ' ' + dF(40.2 - h) + 'V' + dF(40.2 + h); }
      return [dLin('b', 0, 0, 60, 80, l), '<path d="' + a + '" fill="#fff" fill-opacity=".34"/><path d="' + b + '" fill="#4b2f8f" fill-opacity=".13"/><circle cx="30" cy="40.2" r="23" fill="#fff" fill-opacity=".38"/><circle cx="30" cy="40.2" r="23" fill="none" stroke="#fff" stroke-width="1.2"/><path d="' + g + '" stroke="#3a2a6e" stroke-width="2.2" stroke-linecap="round"/>'];
    },
    /* Pulse's voice as a mountain ridge, line behind line. */
    ridge(f) {
      let q = '';
      for (let r = 0; r < 12; r++) {
        const y = 18 + r * 4.9, h = 13.5 * (0.55 + 0.45 * Math.sin(r * 1.3 + 0.8));
        let d = 'M5 ' + dF(y);
        for (let x = 7; x <= 53; x += 2) { const e = Math.exp(-Math.pow((x - 30) / 10.5, 2)), v = 0.55 + 0.3 * Math.sin(x * 0.8 + r * 2.1 + f * Math.PI / 3) + 0.22 * Math.sin(x * 1.7 - r + f * Math.PI * 2 / 3); d += 'L' + x + ' ' + dF(y - h * e * v); }
        d += 'L55 ' + dF(y); q += '<path d="' + d + '" fill="#0b1417" stroke="url(#g)" stroke-width="1.15" stroke-linejoin="round"/>';
      }
      return [dLin('b', 0, 0, 0, D_H, ['#1b2a2c', '#0b1417']) + dLin('g', 0, 10, 0, 74, ['#ffb35a', '#ffd98a', '#3ddcc4', '#3ddcc4']), q];
    },
    /* Everyone's line, beating. */
    beat(f) {
      let q = '';
      for (let i = 1; i < 8; i++) q += 'M' + i * 7.5 + ' 0V' + D_H; for (let i = 1; i < 11; i++) q += 'M0 ' + dF(i * 7.5 - 1.05) + 'H60';
      q = '<path d="' + q + '" stroke="#3ddcc4" stroke-opacity=".13" stroke-width=".6"/>';
      ['#ff6b6b', '#ffd25a', '#4fd08a', '#6aa8ff', '#b68cff'].forEach((c, i) => {
        const y = 12.2 + i * 14, x = 5 + ((i * 17 + f * 4) % 24);
        const d = 'M4 ' + dF(y) + 'H' + dF(x) + 'l2.4-2 2 2 1.8 0 2.4-7.5 3 12 2.4-6.5 1.6 2H56';
        q += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-opacity=".28" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>';
      });
      return [dLin('b', 0, 0, 0, D_H, ['#10262a', '#0a1114']), q];
    },
    /* The band behind the circles: waves going out from two sides. */
    wave(f) {
      let q = '';
      [[0, 0, '#ff5fa2'], [60, D_H, '#6aa8ff']].forEach(([x, y, c]) => { for (let i = 0; i < 8; i++) { const r = 5 + i * 7.6 + f * 7.6 / 6; q += '<circle cx="' + x + '" cy="' + y + '" r="' + dF(r) + '" fill="none" stroke="' + c + '" stroke-opacity="' + Math.max(0.1, 1 - r / 64).toFixed(2) + '" stroke-width="2.6"/>'; } });
      return [dLin('b', 0, 0, 60, D_H, ['#4a1c4e', '#251a55', '#14325a']), q + '<circle cx="30" cy="40.2" r="8.4" fill="#1d1440" stroke="#b68cff" stroke-width="1.4"/><path d="M26 38v4.4M30 35.4v9.6M34 38v4.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'];
    },
  };
  /* back edge, side of the pack, face, ink, red, joker, rim, the small backs */
  const D_LOOK = {
    classic: ['#fffdf6', '#d9d3c2', '#fffdf6', '#15181d', '#d0182b', 'linear-gradient(160deg, #ffe9a8, #ffb35a)', '#0000', 'radial-gradient(circle, #7fb0f5 0 1.5px, #2a5fb0 2px 3.5px, #7fb0f5 4px 4.6px, #2a5fb0 5px)'],
    eq: ['#2f7f86', '#1d4a50', 'linear-gradient(160deg, #1b3038, #0d181d)', '#effffc', '#ff7d97', 'linear-gradient(120deg, #3ddcc4, #6aa8ff 40%, #b68cff 70%, #ff5fa2)', '#3ddcc48c', 'repeating-linear-gradient(0deg, #0d181d 0 1px, #0000 1px 3px), linear-gradient(90deg, #3ddcc4, #6aa8ff 45%, #b68cff 70%, #ff5fa2)'],
    holo: ['#ffffff', '#cbb8f0', 'linear-gradient(135deg, #ffffff 10%, #e6fbff 38%, #f0e6ff 66%, #ffe6f3)', '#15181d', '#c8143c', 'linear-gradient(135deg, #7df3e1, #8ec5ff, #c9a7ff, #ff9fd0, #ffe39a)', '#b99cf08c', 'linear-gradient(135deg, #7df3e1, #8ec5ff 30%, #c9a7ff 55%, #ff9fd0 78%, #ffe39a)'],
    ridge: ['#8a6a3a', '#5c4727', 'linear-gradient(160deg, #26302f, #101819)', '#fff6e2', '#ff8068', 'linear-gradient(160deg, #ffd98a, #ff8a4c)', '#ffb35a80', 'repeating-linear-gradient(172deg, #101819 0 2px, #ffb35a 2px 3px, #101819 3px 5px, #3ddcc4 5px 6px)'],
    beat: ['#3a6a62', '#24443f', 'linear-gradient(160deg, #17302f, #0b1618)', '#f0fff9', '#ff7b7b', 'linear-gradient(120deg, #ff6b6b, #ffd25a 35%, #4fd08a 65%, #6aa8ff)', '#4fd08a80', 'linear-gradient(0deg, #0b1618 4px, #6aa8ff 4px 5.5px, #0b1618 5.5px 9px, #4fd08a 9px 10.5px, #0b1618 10.5px 14px, #ff6b6b 14px 15.5px, #0b1618 15.5px)'],
    wave: ['#b68cff', '#5d3f97', 'linear-gradient(160deg, #35235e, #191338)', '#fbf5ff', '#ff86b8', 'linear-gradient(140deg, #ff5fa2, #b68cff 50%, #6aa8ff)', '#b68cff8c', 'repeating-radial-gradient(circle at 0 0, #ff5fa2 0 1.5px, #2a1b58 2px 5px)'],
  };
  const deckBack = {};
  function deckArt(id) {
    if (deckBack[id]) return deckBack[id];
    let q = '';
    for (let f = 0; f < D_N; f++) {
      const [defs, body] = D_ART[id](f), own = x => x.replace(/id="(\w)"/g, 'id="$1' + f + '"').replace(/url\(#(\w)\)/g, 'url(#$1' + f + ')');
      q += '<svg x="' + f * D_W + '" width="' + D_W + '" height="' + D_H + '" viewBox="0 0 ' + D_W + ' ' + D_H + '"><defs>' + own(defs) + '</defs><rect width="60" height="' + D_H + '" fill="url(#b' + f + ')"/>' + own(body) + '</svg>';
    }
    return (deckBack[id] = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + D_W * D_N + ' ' + D_H + '" preserveAspectRatio="none">' + q + '</svg>') + '") 0 0 / ' + D_N * 100 + '% 100%');
  }
  /* ---- glass marbles (owner, 30 December: "transparent with interior shape inside and
     pearly glows, selectable designs, each one unique") ----
     Three pictures each: the glass, the pearl shape inside it (two crossed planes, so it
     turns as a solid when the marble rolls) and the light on top, which never turns. */
  const MB_HUE = [['#ffd0d2', '#f5405a', '#b01030', '#4a0214'], ['#d2ffe6', '#27c97d', '#077645', '#02301d'], ['#fff6cc', '#ffbf2b', '#bf7000', '#552b00'], ['#d6e8ff', '#478dff', '#1547c0', '#05164f']];
  const MB_RAY = (n, a, b) => 'M' + Array.from({ length: n * 2 }, (x, i) => { const t = (i / n - 0.5) * Math.PI, d = i % 2 ? b : a; return (Math.cos(t) * d).toFixed(1) + ' ' + (Math.sin(t) * d).toFixed(1); }).join('L') + 'Z';
  const MB_DOTS = (n, d, q) => Array.from({ length: n }, (x, i) => { const t = (i / n * 2 - 0.5) * Math.PI, X = Math.cos(t) * d, Y = Math.sin(t) * d; return 'M' + (X - q).toFixed(1) + ' ' + Y.toFixed(1) + 'a' + q + ' ' + q + ' 0 1 0 ' + 2 * q + ' 0a' + q + ' ' + q + ' 0 1 0 ' + -2 * q + ' 0Z'; }).join('');
  /* id: name, the shape in a circle of about 28, and a line or dot cut into it. The first four are the colours' own. */
  const MARBLES = {
    flame: ['Flame', 'M3-32C7-17 22-9 22 9A22 22 0 0 1-22 9C-22-3-15-8-12-16C-8-9-6-6-3-5C3-13 1-22 3-32Z', '<path d="M1 6c3 5 7 7 7 13a8 8 0 0 1-16 0c0-6 7-7 9-13z"/>'],
    leaf: ['Leaf', 'M-22 24C-34-12-6-31 28-29C31 6 12 34-22 24Z', '<path d="M-26 28 14-15" fill="none" class="k"/>'],
    star: ['Star', MB_RAY(5, 31, 14), ''],
    swirl: ['Swirl', 'M0-30A15 15 0 0 1 0 0A15 15 0 0 0 0 30A30 30 0 0 1 0-30Z', '<circle cy="-15" r="5"/>'],
    heart: ['Heart', 'M0 28C-36 4-33-25-14-25C-5-25 0-18 0-12C0-18 5-25 14-25C33-25 36 4 0 28Z', ''],
    moon: ['Moon', 'M10-28A29 29 0 1 0 10 28A31 31 0 0 1 10-28Z' + MB_DOTS(1, 0, 0.1), '<path/>'],
    flower: ['Flower', MB_DOTS(5, 17, 12.5), '<circle r="8"/>'],
    bolt: ['Bolt', 'M9-33-23 6H-3L-10 33 23-7H4Z', '']
  };
  MARBLES.moon[1] = MARBLES.moon[1].split('Z')[0] + 'Z'; MARBLES.moon[2] = '';
  const MB_IDS = Object.keys(MARBLES), mbDone = {};
  const mbUri = (d, b) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><defs>' + d + '</defs>' + b + '</svg>') + '")';
  function mbArt(col, id) {
    const k = col + id;
    if (mbDone[k]) return mbDone[k];
    const [li, mid, deep, dark] = MB_HUE[col], sh = MARBLES[id], st = (o, c, a) => '<stop offset="' + o + '" stop-color="' + c + '"' + (a == null ? '' : ' stop-opacity="' + a + '"') + '/>';
    return (mbDone[k] = [
      /* Glass: clear in the middle, deep at the rim, the light gathered low on the far side. */
      mbUri('<radialGradient id="a" cx=".5" cy=".52" r=".5">' + st(0, mid, 0.62) + st(0.55, mid, 0.86) + st(0.82, deep, 0.96) + st(1, dark) + '</radialGradient><radialGradient id="c" cx=".68" cy=".76" r=".42">' + st(0, li, 0.95) + st(0.45, li, 0.35) + st(1, li, 0) + '</radialGradient>',
        '<circle r="49" fill="url(#a)"/><circle r="47" fill="url(#c)"/>'),
      mbUri('<linearGradient id="p" x1="0" y1="0" x2="1" y2="1">' + st(0, '#fff') + st(0.34, '#fffdf4') + st(0.56, '#ffdff2') + st(0.76, '#d3f4ff') + st(1, '#fff') + '</linearGradient>',
        '<g stroke-linejoin="round" stroke-linecap="round"><path d="' + sh[1] + '" fill="' + dark + '" stroke="' + dark + '" stroke-width="11" opacity=".42"/><path d="' + sh[1] + '" fill="url(#p)" stroke="#fff" stroke-width="2"/><g fill="' + deep + '" stroke="' + deep + '" stroke-width="0">' + sh[2].replace('class="k"', 'stroke-width="4.5"') + '</g></g>'),
      /* Pearl round the rim, a window's light at the top left, a glint low right. */
      mbUri('<linearGradient id="r" x1="0" y1="0" x2="1" y2="1">' + st(0, '#fff', 0.9) + st(0.3, '#9ff5ff', 0.55) + st(0.52, '#ffb3ea', 0.5) + st(0.74, '#ffe9a3', 0.55) + st(1, '#fff', 0.8) + '</linearGradient><linearGradient id="h" x1="0" y1="0" x2="0" y2="1">' + st(0, '#fff', 0.95) + st(1, '#fff', 0.05) + '</linearGradient>',
        '<circle r="45.5" fill="none" stroke="url(#r)" stroke-width="4"/><ellipse cx="-15" cy="-26" rx="20" ry="11.5" transform="rotate(-32 -15 -26)" fill="url(#h)"/><circle cx="-33" cy="-7" r="3.4" fill="#fff" opacity=".75"/><path d="M18 36A40 40 0 0 0 37 15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>')
    ]);
  }
  /* The layers of one marble, put into `n`. */
  function mbMake(n, col, id) {
    const a = mbArt(col, id), g = document.createElement('u'), b = document.createElement('b'), l = document.createElement('u');
    g.className = 'tg-gm'; b.className = 'tg-gi'; l.className = 'tg-gl';
    g.style.backgroundImage = a[0]; l.style.backgroundImage = a[2];
    for (let i = 0; i < 2; i++) { const e = document.createElement('em'); e.style.backgroundImage = a[1]; b.append(e); }
    n.append(g, b, l);
    return n;
  }
  function deckDress(n, id) {
    const l = D_LOOK[id] || D_LOOK.classic;
    n.dataset.deck = D_LOOK[id] ? id : 'classic';
    ['edge', 'side', 'card', 'ink', 'red', 'joker', 'rim', 'fan'].forEach((k, i) => n.style.setProperty('--d-' + k, l[i]));
    n.style.setProperty('--d-back', deckArt(n.dataset.deck));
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
    ludo: { name: 'Ludo', full: 'Ludo', icon: '\u{1F3B2}', c: '#ff6b6b', min: 2, max: 4, bots: 3,
      how: [['\u{1F3B2}', 'Roll. A 6 brings a piece out and rolls again'], ['\u{1F4A5}', 'Land on others to send them back'], ['\u2B50', 'Stars are safe. All home first wins']] },
    jak: { name: 'Jakaroo', full: 'Jakaroo', icon: '\u{1F52E}', c: '#ffb35a', min: 2, max: 4, bots: 3,
      how: [['\u{1F0CF}', 'Play a card to move a marble'], ['\u{1F4A5}', 'Land on others to send them back'], ['\u{1F3E0}', 'All home first wins']] },
    carioca: { name: 'Carioca', full: 'Carioca', icon: '\u{1F0CF}', c: '#4fd08a', min: 2, max: 4, bots: 2,
      how: [['\u{1F447}', 'Take a card, then drop one. Drag to move your cards'], ['\u{1F0CF}', 'Trio: 3 of a number. Run: 4 in a row, same suit'], ['\u{1F3C1}', 'Lay down, then add your other cards to any group. First with no cards wins the round']] }
  };

  /* Computer players (owner, 29 December: "we can give them name/avatar and they throw
     funny reactions"). A name, a face and a temper; people change all three at the table.
     What they say depends on the temper; the host decides when. */
  const BOTS = [
    { n: 'Robo', m: 'cool', av: { k: 'face', e: 3, a: 1 }, it: 'music' }, { n: 'Zuzu', m: 'drama', av: { k: 'face', e: 5, a: 5 }, it: 'yoyo' },
    { n: 'Abu Hump', m: 'calm', av: { k: 'emoji', t: '\u{1F42A}', p: 1 }, it: 'tea' }, { n: 'Grumps', m: 'grump', av: { k: 'face', e: 4, a: 7 }, it: 'coffee' }
  ];
  const FACES = [{ k: 'face', e: 3, a: 1 }, { k: 'face', e: 5, a: 5 }, { k: 'emoji', t: '\u{1F42A}', p: 1 }, { k: 'face', e: 4, a: 7 }, { k: 'face', e: 2, a: 8 }, { k: 'face', e: 1, a: 6 }, { k: 'face', e: 0, a: 3 }, { k: 'emoji', t: '\u{1F98A}', p: 2 }, { k: 'radio', r: 1 }];
  const TEMPERS = { cool: ['\u{1F60E}', 'Cheeky'], drama: ['\u{1F631}', 'Drama'], calm: ['\u{1F60C}', 'Calm'], grump: ['\u{1F624}', 'Grumpy'] };
  /* What happened: [how likely, a sound or none, thrown at someone]. */
  const MOODS = { hi: [1, ''], six: [0.4, ''], three: [0.9, 'sad'], hit: [1, 'boing', 1], ouch: [1, 'sad', 1], home: [0.8, 'tada'], down: [0.9, 'tada'], their: [0.6, '', 1], took: [0.6, '', 1], slow: [0.9, 'crick', 1], win: [1, 'horn'], lose: [1, 'sad', 1], back: [0.7, '', 1] };
  const TALK = {
    cool: { hi: ['\u{1F60E}Ready to lose?', '\u{1F60F}Easy win coming'], six: ['\u{1F3B2}I practise this', '\u{1F60E}Of course', '\u{1F485}Too easy'], three: ['\u{1F644}These dice are broken'], hit: ['\u{1F6AE}Taking out the rubbish', '\u{1F44B}Bye bye!', '\u{1F61C}Oops. Not sorry', '\u{1F9F9}Was that yours?'], ouch: ['\u{1F974}Lucky shot', '\u{1F928}I let you do that', '\u{1F9CA}Enjoy it while it lasts'], home: ['\u{1F17F}\uFE0FParked'], down: ['\u{1F4AA}Read them and weep', '\u{1F60E}Like that?', '\u{1F0CF}Watch and learn'], their: ['\u{1F971}Took you long enough', '\u{1F44F}Cute cards'], took: ['\u{1F609}You\u2019re welcome', '\u{1F5D1}\uFE0FMy old rubbish? Enjoy'], slow: ['\u{1F971}Any day now', '\u{1F40C}Are you frozen?'], win: ['\u{1F3C6}Told you', '\u{1F60E}Autographs later'], lose: ['\u{1F937}That was practice'], back: ['\u{1F60F}', '\u{1F61C}'] },
    drama: { hi: ['\u{1FAE3}I can\u2019t look', '\u{1F630}I have a bad feeling'], six: ['\u{1F64C}Mum! I got a six!', '\u{1F929}A SIX! I\u2019m shaking'], three: ['\u{1F62D}The universe hates me'], hit: ['\u{1F62C}Don\u2019t hate me!', '\u{1F648}I\u2019m SO sorry! (no)', '\u{1F92D}What have I done!'], ouch: ['\u{1F622}He was nearly home!', '\u{1F631}NOOO! My baby!', '\u{1F494}How could you?!'], home: ['\u{1F973}I\u2019m crying! Happy tears!'], down: ['\u{1F389}I did it! Me!', '\u{1F929}Look! LOOK!'], their: ['\u{1F628}We are doomed', '\u{1F633}Already?!'], took: ['\u{1F631}My favourite card!', '\u{1F62D}I needed that!'], slow: ['\u{1F634}Wake me up when it\u2019s over', '\u{1F9D3}I\u2019m growing old here'], win: ['\u{1F62D}I\u2019d like to thank my mum'], lose: ['\u{1F622}Don\u2019t talk to me'], back: ['\u{1F602}', '\u{1F97A}'] },
    calm: { hi: ['\u{1F42B}No hurry', '\u{1F375}Good luck, everyone'], six: ['\u{1F343}The dice are kind', '\u{1F60C}Nice'], three: ['\u{1F343}So it goes'], hit: ['\u{1F44B}Safe travels', '\u{1F338}Nothing personal', '\u{1F54A}\uFE0FGo in peace'], ouch: ['\u{1F9D8}I am calm. I am calm', '\u{1F375}It happens'], home: ['\u{1F3E1}Home sweet home'], down: ['\u{1F375}One sip, one trio', '\u{1F60C}There we are'], their: ['\u{1F60C}Well done', '\u{1F44F}Beautiful'], took: ['\u{1F33F}May it serve you', '\u{1F381}A gift'], slow: ['\u{1F422}Good things take time', '\u{1F375}Shall I make more tea?'], win: ['\u{1F33F}The camel wins the long walk'], lose: ['\u{1F91D}Well played'], back: ['\u{1F60A}', '\u{1F44D}'] },
    grump: { hi: ['\u{1F624}I was sleeping', '\u{1F612}Let\u2019s get this over with'], six: ['\u{1F612}Took it long enough', '\u{1F624}Finally'], three: ['\u{1F621}Rigged!'], hit: ['\u{1F6AA}Out!', '\u{1F9B5}Move!', '\u{1F624}You were in my way'], ouch: ['\u{1F92C}Who does that?!', '\u{1F620}I will remember this', '\u{1F9FE}That goes on your list'], home: ['\u{1F612}About time'], down: ['\u{1F612}There. Your turn to suffer', '\u{1F624}Done. Happy?'], their: ['\u{1F624}Beginner\u2019s luck', '\u{1F644}Show-off'], took: ['\u{1F624}Give it back', '\u{1F928}I saw that'], slow: ['\u{1F50B}My battery is dying here', '\u23F0Hello?!'], win: ['\u{1F612}Obviously'], lose: ['\u{1F4E2}I want a recount'], back: ['\u{1F644}', '\u{1F44E}'] }
  };
  /* Each temper has its own sounds from Fun, for the same moment. */
  const NOISE = {
    cool: { three: ['wrong', 'sad'], hit: ['laugh', 'zap', 'boing'], ouch: ['boing', 'wrong'], home: ['tada', 'horn'], down: ['tada', 'zap'], slow: ['crick', 'goat'], win: ['horn', 'laugh'], lose: ['sad', 'burp'] },
    drama: { three: ['goat', 'sad'], hit: ['squeak', 'baby', 'boing'], ouch: ['goat', 'sad'], home: ['tada', 'baby'], down: ['tada', 'roll'], slow: ['rooster', 'crick'], win: ['horn', 'tada'], lose: ['goat', 'sad'] },
    calm: { three: ['sad', 'cow'], hit: ['kiss', 'boing'], ouch: ['cow', 'sad'], home: ['ding', 'tada'], down: ['ding', 'tada'], slow: ['crick', 'cow'], win: ['tada', 'ding'], lose: ['sad', 'cow'] },
    grump: { three: ['wrong', 'burp'], hit: ['boom', 'fart'], ouch: ['wrong', 'burp'], home: ['ding', 'burp'], down: ['boom', 'horn'], slow: ['rooster', 'crick'], win: ['horn', 'boom'], lose: ['fart', 'wrong'] }
  };
  /* Another computer joins in, with no words: [at who did it, at who it happened to]. */
  const JOIN = { cool: ['\u{1F525}\u{1F60E}', '\u{1F602}\u{1F923}'], drama: ['\u{1F62E}\u{1F44F}', '\u{1F917}\u{1F622}'], calm: ['\u{1F44F}\u{1F64C}', '\u{1F917}\u{1F338}'], grump: ['\u{1F44E}\u{1F644}', '\u{1F602}\u{1F971}'] };
  /* What they say back to a person's reaction, by what it was. */
  const BACK = [
    ['\u{1F618}\u2764\u{1F970}\u{1F48B}', { cool: '\u{1F60E}I know, I know', drama: '\u{1F618}Mwah! For ME?!', calm: '\u{1F917}How kind', grump: '\u{1F922}Keep it to yourself' }, { drama: 'kiss', grump: 'burp' }],
    ['\u{1F44F}\u{1F64C}\u{1F44D}\u2B50\u{1F525}\u{1F389}', { cool: '\u{1F485}Thank you, thank you', drama: '\u{1F929}They love me!', calm: '\u{1F64F}You\u2019re kind', grump: '\u{1F612}About time' }, {}],
    ['\u{1F602}\u{1F923}', { cool: '\u{1F61C}I\u2019m here all night', drama: '\u{1F62D}Are you laughing at me?', calm: '\u{1F602}Good one', grump: '\u{1F621}What\u2019s so funny?' }, { cool: 'laugh', calm: 'baby' }],
    ['\u{1F44B}\u270B', { cool: '\u{1F44B}Yo', drama: '\u{1F44B}HI! HI! HI!', calm: '\u{1F44B}Peace', grump: '\u{1F612}What do you want?' }, {}],
    ['\u{1F917}\u{1F64F}', { cool: '\u{1F917}Careful, new jacket', drama: '\u{1F917}Don\u2019t let go!', calm: '\u{1F917}Come here', grump: '\u{1F6D1}Personal space!' }, {}],
    ['\u{1F622}\u{1F62D}', { cool: '\u{1F9FB}Here, a tissue', drama: '\u{1F62D}Now I\u2019m crying too!', calm: '\u{1F917}It passes', grump: '\u{1F602}Ha!' }, { drama: 'goat' }],
    ['\u{1F44E}\u{1F621}\u{1F644}', { cool: '\u{1F61C}Jealous?', drama: '\u{1F494}That hurt', calm: '\u{1F33F}Breathe', grump: '\u{1F44E}Back at you' }, { cool: 'zap', grump: 'fart' }]
  ];
  /* A funny sound gets one back. */
  const ECHO = { kiss: 'kiss', laugh: 'baby', baby: 'laugh', fart: 'fart', burp: 'fart', woof: 'meow', meow: 'woof', quack: 'quack', cow: 'goat', goat: 'cow', rooster: 'quack', squeak: 'squeak', horn: 'boom', boom: 'boing', zap: 'zap', boing: 'boing' };
  const ECHO_EM = { kiss: '\u{1F48B}', laugh: '\u{1F923}', baby: '\u{1F476}', fart: '\u{1F4A9}', woof: '\u{1F436}', meow: '\u{1F431}', quack: '\u{1F986}', cow: '\u{1F42E}', goat: '\u{1F410}', squeak: '\u{1F9F8}', boom: '\u{1F4A5}', zap: '\u26A1', boing: '\u{1F300}' };
  const CSS = `
.tg-jk { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; gap: 6px; }
.tg-jk.wide { flex-direction: row; justify-content: center; gap: 12px; }
.tg-js { flex: 1 1 0; min-width: 0; height: 100%; display: flex; flex-direction: column; gap: 6px; }
.tg-jb { position: relative; isolation: isolate; flex: none; margin: 5px; width: var(--bs); height: var(--bs); border-radius: calc(var(--bs) * .06); background: radial-gradient(circle at 34% 22%, #8d5a35, #683e23 48%, #43260f); touch-action: none; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
.tg-jb::before { content: ""; position: absolute; z-index: -1; inset: -5px; border-radius: calc(var(--bs) * .06 + 5px); background: linear-gradient(145deg, #d79d68, #8e5730 22%, #5d3319 55%, #3a1d0c 82%, #6e4122); box-shadow: 0 1px 0 #ffd9a466 inset, 0 -1px 0 #0009 inset, 0 8px 20px #000a, 0 2px 4px #0009; }
.tg-gm, .tg-gl, .tg-gi, .tg-gi em { position: absolute; inset: 0; display: block; background: center / 100% 100% no-repeat; } .tg-gi { transform-style: preserve-3d; -webkit-transform-style: preserve-3d; } .tg-gi em + em { transform: rotateY(90deg); }
.tg-mbs { display: grid; grid-template-columns: repeat(4, auto); gap: 12px; justify-content: center; } .tg-mbs button { --m: clamp(40px, min(15cqw, 15cqh), 104px); padding: 12px 8px 9px; min-width: calc(var(--m) + 18px); border: 0; border-radius: 18px; background: var(--panel-2); color: var(--fg); display: grid; justify-items: center; gap: 9px; font: 700 var(--fs-13)/1.1 var(--sans); cursor: pointer; touch-action: manipulation; } .tg-mbs button[aria-pressed="true"] { box-shadow: 0 0 0 3px var(--mint); }
.tg-mbs i, .tg-mk { position: relative; flex: none; width: var(--m); height: var(--m); border-radius: 50%; box-shadow: calc(var(--m) * .07) calc(var(--m) * .12) calc(var(--m) * .16) #000b; } .tg-mk { --m: 25px; }
@container games (max-width: 340px) { .tg-row:has(> .tg-db + .tg-db) .tg-db > span:last-child { display: none; } .tg-mbs { gap: 7px; } .tg-mbs button { padding: 9px 4px 7px; font-size: var(--fs-12); } } @container games (max-height: 340px) and (min-width: 400px) { .tg-mbs { grid-template-columns: repeat(8, auto); gap: 6px; } .tg-mbs button { --m: clamp(30px, 7.4cqw, 60px); min-width: 0; padding: 10px 5px 7px; font-size: var(--fs-11); } }
.tg-jz { position: absolute; inset: 0; transition: transform .16s cubic-bezier(.2, .8, .3, 1); } .tg-jb.zoom { clip-path: inset(var(--clip, 0px) round 26px); z-index: 20; } .tg-jb.zoom .tg-jz { background: inherit; border-radius: inherit; }
.tg-jb .tg-jt { z-index: 3; pointer-events: none; fill: none; stroke: #fff; stroke-width: .3; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: .02 .72; opacity: .6; } .tg-jb .tg-jt.on { stroke: var(--mint); stroke-width: .5; opacity: 1; }
.tg-jb.pick .tg-jms i:not(.lit) { opacity: .35; } .tg-jb.pick .tg-jm.can:not(.lit) i { animation: none; box-shadow: none; } .tg-jb.pick .lit > i { animation: none; transform: scale(1.22); } .tg-jb.pick .tg-jm.lit > i { box-shadow: 0 0 0 calc(var(--u) * .26) var(--mint), 0 3px 8px #000a; } .tg-jb.pick .tg-jms .lit { border-color: var(--mint); animation: none; transform: scale(1.22); } .tg-jb.pick .tg-jf.lit .tg-face { animation: none; box-shadow: 0 0 0 4px var(--mint), 0 0 14px 6px #ff7a1a; }
.tg-jb svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.tg-jm { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; transition: transform var(--hop, .1s) linear; z-index: 3; }
.tg-jm i, .tg-jm s { position: absolute; width: calc(var(--u) * 1.38); height: calc(var(--u) * 1.38); left: calc(var(--u) * -.69); top: calc(var(--u) * -.69); border-radius: 50%; }
.tg-jm s { translate: calc(var(--u) * .14) calc(var(--u) * .2); background: radial-gradient(closest-side, #000c 55%, #0000); }
.tg-jm.can { z-index: 5; } .tg-jm.can i { animation: tgCan .6s ease-in-out infinite alternate; box-shadow: 0 0 0 calc(var(--u) * .17) #fff, 0 0 calc(var(--u) * .9) calc(var(--u) * .3) var(--pc); }
.tg-jm.sel i { box-shadow: 0 0 0 calc(var(--u) * .24) var(--mint), 0 3px 8px #000a; }
.tg-jms i { position: absolute; z-index: 4; width: calc(var(--u) * 1.5); height: calc(var(--u) * 1.5); margin: calc(var(--u) * -.75) 0 0 calc(var(--u) * -.75); border-radius: 50%; box-sizing: border-box; border: calc(var(--u) * .17) solid #fff; background: var(--pc); color: #10131a; animation: tgCan .6s ease-in-out infinite alternate; font: 800 calc(var(--u) * .92)/calc(var(--u) * 1.12) var(--sans); text-align: center; pointer-events: none; }
.tg-jms i:empty { background: color-mix(in srgb, var(--pc) 38%, #0000); box-shadow: inset 0 0 calc(var(--u) * .4) var(--pc), 0 0 calc(var(--u) * .7) var(--pc); }
.tg-jp { position: absolute; left: 50%; top: 50%; width: calc(var(--u) * 4.6); height: calc(var(--u) * 6.16); margin: calc(var(--u) * -3.08) 0 0 calc(var(--u) * -2.3); display: grid; perspective: 700px; pointer-events: none; z-index: 2; } .tg-jp.up { z-index: 12; }
.tg-jp::before { content: ""; position: absolute; inset: calc(var(--u) * -1.1); border-radius: 50%; background: radial-gradient(closest-side, #ffb35a44, #ffb35a00); }
.tg-j3 { grid-area: 1 / 1; position: relative; transform-style: preserve-3d; -webkit-transform-style: preserve-3d; transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(var(--rot, 0deg)); } .tg-jp .tg-c { --cw: calc(var(--u) * 4.6); box-shadow: 0 0 0 .5px #0005, .5px 1px 0 var(--d-side, #d9d3c2), 1px 2.5px 4px #0008; } .tg-j3.air .tg-c { backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 0 0 .5px #0005; } .tg-j3 > .back { position: absolute; inset: 0; transform: rotateY(180deg); }
.tg-js3 { grid-area: 1 / 1; border-radius: calc(var(--u) * .8); background: #000; filter: blur(6px); opacity: 0; } .tg-jp .tg-c.none { background: none; box-shadow: inset 0 0 0 2px #fff3; }
.tg-jf { position: absolute; width: 0; height: 0; display: grid; place-items: center; place-content: center; z-index: 2; pointer-events: none; }
.tg-jf.up .tg-opp { flex-direction: column; } .tg-jf.up .tg-fan { margin: -6px 0 0; min-height: 0; }
.tg-jf .tg-opp { transform: scale(var(--fs, .9)); } .tg-jf:not(.up) .tg-fan.tg-fan.tg-fan { margin-left: -5px; }
.tg-jf .tg-face { font-size: var(--fs-13); } .tg-jf .tg-face > i { right: -7px; bottom: -6px; padding: 0 2px; }
.tg-jf.burn { z-index: 6; } .tg-jf.burn .tg-face { box-shadow: 0 0 0 3px #fff, 0 0 14px 6px #ff7a1a; animation: tgCan .6s ease-in-out infinite alternate; }
.tg-jburn { position: absolute; z-index: 9; animation: tgBurn 1s ease-in both; } .tg-jburn .tg-c { --cw: 34px; display: block; } .tg-jburn i { position: absolute; left: 50%; top: 40%; translate: -50% -50%; font: 34px/1 var(--sans); animation: tgCan .16s linear infinite alternate; }
@keyframes tgBurn { 0% { transform: scale(.4); opacity: 0; } 18% { transform: scale(1.25); opacity: 1; } 70% { transform: scale(1.1) rotate(-6deg); opacity: 1; } 100% { transform: translateY(-26px) scale(.5) rotate(12deg); opacity: 0; } }
.tg-jx { position: absolute; z-index: 9; width: calc(var(--u) * 4); height: calc(var(--u) * 4); margin: calc(var(--u) * -2) 0 0 calc(var(--u) * -2); border-radius: 50%; background: radial-gradient(closest-side, #fff 10%, #fff0 42%), radial-gradient(closest-side, #fff0 68%, #fffc 82%, #fff0); pointer-events: none; animation: tgBoom .36s ease-out both; }
.tg-jq { position: absolute; z-index: 9; width: calc(var(--u) * .3); height: calc(var(--u) * .3); margin: calc(var(--u) * -.15); background: linear-gradient(135deg, #fff, var(--pc)); border-radius: 30% 60% 20% 50%; pointer-events: none; }
@keyframes tgBoom { from { transform: scale(.2); opacity: 1; } to { transform: scale(1.15); opacity: 0; } }
.tg-jsay { flex: none; min-height: 38px; display: flex; align-items: center; justify-content: center; text-align: center; font: 700 var(--fs-15)/1.2 var(--sans); padding: 0 4px; } .tg-jk.wide .tg-jsay { flex: 1 1 0; min-height: 30px; }
.tg-jsay .tg-b { min-height: 38px; }
.tg-jh { flex: none; display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-end; gap: 5px; min-height: calc(var(--cw) * 1.4); padding: 6px 0 5px; } .tg-jk:not(.wide) .tg-jh { flex-wrap: nowrap; } .tg-jk.wide .tg-jh { min-height: calc(var(--cw) * 2.8 + 5px); }
.tg-jc { --k: var(--cw); height: calc(var(--cw) * 1.34); } .tg-jc > b { position: absolute; left: 9%; top: 6%; display: flex; align-items: center; gap: calc(var(--cw) * .03); font: 800 calc(var(--cw) * .27)/1 var(--sans); } .tg-jc > b small { font-size: calc(var(--cw) * .24); }
.tg-jc > i { width: 100%; margin-top: 24%; font: 400 calc(var(--cw) * .56)/1 var(--sans); text-align: center; } .tg-jc svg { position: static; display: block; width: 84%; height: auto; margin: 0 auto; fill: currentColor; font: 800 20px/1 var(--sans); } .tg-jc svg .l { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; } .tg-jc svg [stroke] { stroke: var(--d-red, #d0182b); }
.tg-jh { perspective: 520px; } .tg-jh .tg-c { --cw: inherit; cursor: pointer; touch-action: manipulation; transform: translateY(var(--dip, 0px)) rotate(var(--fan, 0deg)); box-shadow: 0 0 0 .5px #0005, 0 1.5px 0 var(--d-side, #d9d3c2), 0 4px 7px #0007; transition: transform .14s, opacity .2s; } .tg-jh .tg-c:not(.wait):active { transform: translateY(1px) rotateX(9deg) scale(.96); } .tg-jh .tg-c.dim { opacity: .42; } .tg-jh .tg-c.wait { cursor: default; } .tg-jh .tg-c.sel { transform: translateY(-9px) rotateX(7deg) scale(1.05); box-shadow: 0 0 0 3px var(--mint), 0 4px 0 1px var(--d-side, #d9d3c2), 0 14px 16px #000b; }
.tg-q { font-weight: 800; }
/* ---- deck skins ---- */
.tg-db { display: flex; align-items: center; justify-content: center; gap: 10px; } .tg-dk2 { display: flex; flex: none; } .tg-dk2 .tg-c { --cw: 22px; } .tg-dk2 .tg-c + .tg-c { margin-left: -9px; transform: rotate(9deg); } .tg-dk2 .tg-c:first-child { transform: rotate(-7deg); } .tg-dk2 .tg-c small { display: none; }
.tg-decks { display: grid; grid-template-columns: repeat(3, auto); gap: 14px 18px; justify-content: center; }
.tg-decks button { --cw: clamp(38px, min(14cqw, 12.5cqh), 104px); padding: 10px 10px 8px; border: 0; border-radius: 18px; background: var(--panel-2); color: var(--fg); display: grid; justify-items: center; gap: 9px; font: 700 var(--fs-13)/1.1 var(--sans); cursor: pointer; touch-action: manipulation; }
.tg-decks button[aria-pressed="true"] { box-shadow: 0 0 0 3px var(--mint); }
.tg-decks span { display: flex; } .tg-decks .tg-c { --cw: inherit; } .tg-decks .tg-c + .tg-c { margin-left: calc(var(--cw) * -.34); transform: rotate(8deg) translateY(4%); } .tg-decks .tg-c:first-child { transform: rotate(-6deg); }
@container games (max-width: 340px) { .tg-decks { gap: 8px; } .tg-decks button { padding: 8px 8px 7px; font-size: var(--fs-12); gap: 7px; } }
@container games (max-height: 340px) and (min-width: 400px) { .tg-decks { grid-template-columns: repeat(6, auto); gap: 7px; } .tg-decks button { --cw: clamp(28px, 6.8cqw, 60px); padding: 10px 5px 7px; font-size: var(--fs-11); } }
@container games (max-width: 340px) { .tg-pick.tg-pick { gap: 4px; } .tg-pick.tg-pick button { padding: 4px 0; min-height: 48px; font-size: var(--fs-11); letter-spacing: 0; } .tg-jo .tg-b:not(.go) { min-height: 38px; padding: 0 10px; font-size: var(--fs-12); } .tg-jgrid.tg-jgrid { grid-template-columns: repeat(8, auto); gap: 4px; } .tg-jgrid.tg-jgrid .tg-c { --cw: 27px; } }
.tg-sides { display: grid; grid-template-columns: minmax(0, 200px) auto minmax(0, 200px); justify-content: center; align-items: center; gap: 6px; width: 100%; padding-top: 6px; } .tg-sides > i { font: 800 var(--fs-13)/1 var(--sans); color: var(--muted); }
.tg-sd { min-width: 0; padding: 8px 6px 6px; border-radius: 20px; box-shadow: inset 0 0 0 2px var(--line); } .tg-sd > span { display: block; margin-bottom: 7px; font: 700 var(--fs-12)/1.1 var(--sans); color: var(--muted); } .tg-sd > div { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.tg-sd .tg-seat { padding: 0; border-radius: max(calc(20px - 6px), 6px); } .tg-sd .tg-face { width: 42px; height: 42px; }
.tg-sd .tg-seat { padding: 13px 3px 5px; gap: 7px; } .tg-sd.us { box-shadow: inset 0 0 0 2px var(--mint); } .tg-sd.us > span { color: var(--mint); }
.tg-sk { width: calc(100% - 4px); min-height: 40px; padding: 0 2px; border: 0; border-radius: max(calc(14px - 5px), 6px); background: var(--mint); color: #06201b; display: grid; place-items: center; font: 800 var(--fs-14)/1 var(--sans); } button.tg-sk { cursor: pointer; touch-action: manipulation; } button.tg-sk:active { transform: scale(.94); }
.tg-sk.out { background: var(--bg); color: var(--fg); } .tg-sk.no { background: none; color: var(--muted); font-weight: 600; font-size: var(--fs-13); } .tg-seats .tg-sk { margin-bottom: -5px; }
.tg-seat.asked { box-shadow: 0 0 0 3px var(--sun); } .tg-seat.asked .tg-face { animation: tgCan .6s ease-in-out infinite alternate; } @media (prefers-reduced-motion: reduce) { .tg-seat.asked .tg-face { animation: none; } }
.tg-ask { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; max-width: 340px; padding: 10px; border-radius: 20px; background: var(--panel-2); } .tg-ask b { grid-column: 1 / -1; text-align: center; font: 700 var(--fs-15)/1.2 var(--sans); } .tg-ask .tg-b { min-height: 44px; border-radius: max(calc(20px - 10px), 6px); } .tg-ask .tg-b:not(.go) { background: var(--bg); }
@container games (max-width: 340px) { .tg-sd .tg-sk.tg-sk { font-size: var(--fs-12); } .tg-sd .tg-sk.no.no { font-size: var(--fs-11); padding: 0; width: 100%; } }
@container games (max-height: 340px) { .tg-mid > .tg-sides ~ .tg-say { display: none; } .tg-mid:has(> .tg-sides) { gap: 3px; } .tg-sides { padding-top: 2px; } .tg-sd .tg-seat.tg-seat { padding: 6px 3px 4px; gap: 4px; } .tg-mid:has(> .tg-sides) .tg-big { font-size: var(--fs-18); } }
.tg-pen { position: absolute; right: 0; top: 0; width: 32px; height: 32px; padding: 0; border: 0; background: none; cursor: pointer; } .tg-pen em { right: 3px; top: 3px; }
@media (max-height: 640px) { .tg-sd .tg-seat { padding: 8px 3px 4px; gap: 5px; } .tg-sd .tg-face { width: 36px; height: 36px; } .tg-sd > span { margin-bottom: 5px; } }
.tg-jg { display: grid; gap: 10px; justify-items: center; width: 100%; } .tg-jgrid { display: grid; grid-template-columns: repeat(5, auto); gap: 8px; justify-content: center; } .tg-jgrid .tg-c { --cw: clamp(38px, min(14.5cqw, 9.4cqh), 96px); cursor: pointer; touch-action: manipulation; } .tg-jgrid [aria-pressed="true"] { box-shadow: 0 0 0 3px var(--mint); }
.tg-jline { margin: 0; min-height: 2.5em; max-width: 380px; display: grid; place-items: center; text-align: center; font: 700 var(--fs-15)/1.25 var(--sans); }
@container games (max-height: 340px) and (min-width: 400px) { .tg-jg { grid-template-columns: auto minmax(0, 1fr); align-items: center; } .tg-jgrid { grid-template-columns: repeat(8, auto); gap: 6px; } .tg-jgrid .tg-c { --cw: clamp(30px, min(7.4cqw, 13cqh), 60px); } }
@media (prefers-reduced-motion: reduce) { .tg-jz { transition: none; } .tg-jm.can i, .tg-jms i, .tg-jf.burn .tg-face, .tg-jburn, .tg-jburn i, .tg-jx, .tg-c.back { animation: none !important; } }
.tg-face.drawn { background: none; } .tg-av { display: block; width: 100%; height: 100%; --c: var(--pc); }
.tg-face.drawn .av { overflow: visible; }
.tg-seats > * { flex: 0 0 min(92px, calc(25% - 6px)); } .tg-seats { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; width: 100%; padding-top: 6px; }
.tg-seat { position: relative; min-width: 0; padding: 14px 4px 10px; border: 0; border-radius: 18px; background: var(--panel-2); color: var(--fg); display: flex; flex-direction: column; align-items: center; gap: 9px; font: inherit; }
button.tg-seat { justify-content: flex-start; cursor: pointer; touch-action: manipulation; } button.tg-seat:active { transform: scale(.96); }
.tg-seat .tg-face { width: 46px; height: 46px; font-size: var(--fs-20); }
.tg-seat b { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 700 var(--fs-13)/1.2 var(--sans); }
.tg-seat em { position: absolute; right: 5px; top: 5px; width: 20px; height: 20px; border-radius: 50%; background: var(--bg); color: var(--white); font: 12px/20px var(--sans); text-align: center; }
.tg-seat.free { background: none; box-shadow: inset 0 0 0 2px var(--line); color: var(--muted); } .tg-seat.free .tg-face { background: var(--panel-2); color: var(--fg); font-size: var(--fs-26); font-weight: 500; }
.tg-edit .tg-face.big { width: 76px; height: 76px; margin-top: 12px; font-size: 34px; }
.tg-edit .tg-in { max-width: 240px; text-align: center; }
.tg-faces { display: grid; grid-template-columns: repeat(5, 48px); gap: 10px 12px; justify-content: center; }
.tg-fb { width: 48px; height: 48px; padding: 4px; border: 0; border-radius: 50%; background: none; font-size: 26px; line-height: 1; cursor: pointer; touch-action: manipulation; }
.tg-fb[aria-pressed="true"] { box-shadow: 0 0 0 3px var(--white); } .tg-fb.any { background: var(--panel-2); }
.tg-temps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; width: min(100%, 380px); }
.tg-temps .tg-b.tg-b { min-width: 0; min-height: 56px; padding: 6px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: var(--fs-12); } .tg-temps i { font: normal 22px/1 var(--sans); }
.tg-temps .tg-b[aria-pressed="true"] { box-shadow: inset 0 0 0 2.5px var(--gc); }
.tg-edit + .tg-row .tg-b { flex: 1 1 0; max-width: 190px; }
.tg-fx { position: fixed; inset: 0; z-index: 30; pointer-events: none; overflow: hidden; }
.tg-em { position: absolute; font: 30px/1 var(--sans); transform: translate(-50%, -50%); filter: drop-shadow(0 3px 6px #0008); }
.tg-bub { position: absolute; max-width: min(240px, 70vw); padding: 9px 14px; border-radius: 16px; background: var(--white); color: #10131a; font: 700 var(--fs-15)/1.25 var(--sans); box-shadow: 0 0 0 2.5px var(--pc), 0 8px 22px #0009; }
.tg-bub::after { content: ""; position: absolute; left: calc(var(--at) - 6px); width: 12px; height: 12px; background: var(--white); border: solid var(--pc); border-width: 2.5px 0 0 2.5px; box-sizing: border-box; top: -7px; rotate: 45deg; } .tg-bub.up::after { top: auto; bottom: -7px; rotate: 225deg; }
.tg-lu.col .tg-die { flex: none; } .tg-lu.col .tg-side { width: 100%; max-width: max(var(--bs), min(100%, 340px)); } .tg-lu.col .tg-pl { flex: none; flex-flow: row nowrap; gap: 9px; } .tg-lu.col .tg-dsay { min-width: 0; }
@media (max-height: 640px) { .tg-seat { padding: 8px 4px 7px; gap: 6px; } .tg-edit { gap: 7px; } .tg-edit .tg-face.big { width: 38px; height: 38px; margin-top: 5px; } .tg-edit .tg-in { min-height: 40px; } .tg-faces { grid-template-columns: repeat(5, 38px); gap: 5px 12px; } .tg-fb { width: 38px; height: 38px; font-size: 22px; } .tg-temps .tg-b.tg-b { min-height: 44px; padding: 3px 2px; gap: 2px; } }
@media (max-height: 480px) { .tg-edit .tg-face.big { display: none; } .tg-faces { grid-template-columns: repeat(10, 34px); gap: 6px; } .tg-fb { width: 34px; height: 34px; padding: 3px; } .tg-temps .tg-b.tg-b { min-height: 38px; flex-direction: row; } }
.tg { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; position: relative; isolation: isolate; }
.tg-top { flex: none; display: flex; align-items: center; gap: 6px; min-height: 36px; }
.tg-top > b { flex: 1 1 auto; min-width: 0; font: 700 var(--fs-15)/1.15 var(--sans); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tg-face { --pc: #6aa8ff; position: relative; flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--pc); color: #10131a; font: 800 var(--fs-14)/1 var(--sans); }
.tg-face.on { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--white); }
.tg-face.off { filter: grayscale(.8); opacity: .6; }
.tg-face i { position: absolute; right: -5px; bottom: -5px; min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 9px; background: var(--bg); color: var(--white); font: 700 var(--fs-11)/18px var(--sans); text-align: center; }
.tg-x { flex: none; min-width: 40px; height: 36px; padding: 0 10px; border-radius: 12px; border: 1px solid var(--line); background: var(--panel-2); color: var(--fg); font: 600 var(--fs-14)/1 var(--sans); cursor: pointer; }
.tg-hk { width: 40px; padding: 0; display: grid; place-items: center; } .tg-hk svg { width: 21px; height: 21px; fill: none; stroke: var(--mint); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; } .tg-hk .no { display: none; } .tg-hk.off svg { stroke: var(--muted); } .tg-hk.off .no { display: block; stroke: var(--rose); }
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
.tg-pick { flex: none; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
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
.tg-table { flex: 1 1 0; min-height: 0; overflow: auto; border-radius: 16px; padding: 8px; background: radial-gradient(120% 130% at 50% 0%, #1c6350, #123d31 55%, #0c2b23); box-shadow: inset 0 0 0 1px #ffffff14, inset 0 0 26px #0006; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 8px; }
.tg-table.say { align-content: center; justify-content: center; }
.tg-table p { margin: 0; color: #d8efe6; font: 600 var(--fs-14)/1.3 var(--sans); text-align: center; }
.tg .tg-list .tg-face { flex: none; }
.tg-table .tg-goal { flex: 1 1 100%; margin: auto 0 0; padding: 6px 4px 2px; }
.tg-goal b { display: block; color: var(--white); font: 800 var(--fs-17)/1.25 var(--sans); }
.tg-hand .tg-c.fits:not(.sel) { box-shadow: 0 0 0 3px var(--sun); }
.tg-meld { display: flex; padding: 3px; border: 0; border-radius: 9px; background: #0003; box-shadow: inset 0 -3px 0 var(--pc); padding-bottom: 6px; }
.tg-meld.fit { background: #fff3; box-shadow: 0 0 0 3px var(--sun); cursor: pointer; animation: tgFit .7s ease-in-out infinite alternate; }
@keyframes tgFit { to { box-shadow: 0 0 0 5px var(--sun); } }
.tg-c { --cw: 48px; position: relative; flex: none; width: var(--cw); height: calc(var(--cw) * 1.34); padding: 0; border: 0; border-radius: calc(var(--cw) * .15); background: var(--d-card, #fffdf6); color: var(--d-ink, #15181d); box-shadow: 0 0 0 1px #0004, 0 2px 4px #0006; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--cw) * .04); font: 800 calc(var(--cw) * .5)/1 var(--sans); letter-spacing: -.04em; }
.tg-c small { font: 400 calc(var(--cw) * .48)/1 var(--sans); letter-spacing: 0; }
.tg-c.r { color: var(--d-red, #d0182b); }
.tg-c.j { background: var(--d-joker, linear-gradient(160deg, #ffe9a8, #ffb35a)); color: #4a1600; }
.tg-c.back { background: var(--d-back, #2a5fb0); box-shadow: 0 0 0 1px #0004, inset 0 0 0 calc(var(--cw) * .07) var(--d-edge, #fffdf6); }
.tg-c:not(.back):not(.none)::before { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1.5px var(--d-rim, #0000); pointer-events: none; }
/* The pack moves with whoever talks. */
body:not(.saver) [data-deck]:not([data-deck="classic"]) .tg-c.back.live, body:not(.saver) #viewLive:has(.pp.talking) [data-deck]:not([data-deck="classic"]) .tg-bar .tg-c.back { animation: tgDeck .72s steps(6) infinite; }
body:not(.saver) #viewLive:has(.pp.talking) [data-deck]:not([data-deck="classic"]) .tg-bar .tg-c.back.lit { animation: tgDeck .72s steps(6) infinite, tgFit2 .7s ease-in-out infinite alternate; }
@keyframes tgDeck { from { background-position: 0% 0; } to { background-position: 120% 0; } }
/* The pack is as thick as what is left in it. */
.tg-bar .tg-c.back { box-shadow: 0 0 0 1px #0004, inset 0 0 0 calc(var(--cw) * .07) var(--d-edge, #fffdf6), 0 calc(var(--th, 3) * 1px) 0 var(--d-side, #d9d3c2), 0 calc(var(--th, 3) * 1px + 1px) 0 #0006, 0 calc(var(--th, 3) * 1px + 4px) 8px #0006; }
/* What was dropped before lies under the open card, a little askew. */
.tg-pile { position: relative; flex: none; display: grid; }
.tg-pile > .tg-c { grid-area: 1 / 1; transform: rotate(var(--rot, 0deg)); }
.tg-pile > .tg-c.under { pointer-events: none; filter: brightness(.8); }
.tg-pile > .tg-c.none { background: none; box-shadow: inset 0 0 0 2px #fff3; }
/* ---- cards in the air ---- */
.tg-fly { position: absolute; z-index: 30; pointer-events: none; width: var(--cw); height: calc(var(--cw) * 1.34); will-change: transform; font-style: normal; }
.tg-fly > i { position: absolute; inset: 0; transform-style: preserve-3d; font-style: normal; }
.tg-fly .tg-c { --cw: inherit; position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 0 0 1px #0004, 0 10px 18px #0009; }
.tg-fly .tg-c.back { transform: rotateY(180deg); box-shadow: 0 0 0 1px #0004, inset 0 0 0 calc(var(--cw) * .07) var(--d-edge, #fffdf6), 0 10px 18px #0009; }
.tg-su { position: absolute; z-index: 27; pointer-events: none; font: 400 24px/1 var(--sans); color: var(--sun); margin: -12px; }
.tg-su.r { color: #ff6b6b; }
.tg-ban { position: absolute; z-index: 28; pointer-events: none; left: 50%; padding: 10px 20px; border-radius: 99px; white-space: nowrap; background: var(--pc); color: #10131a; font: 800 var(--fs-17)/1.1 var(--sans); box-shadow: 0 10px 30px #000a; }
/* ---- the round's end: everyone turns their cards over ---- */
.tg-list .tg-show { flex: none; display: flex; font-style: normal; }
.tg-list { grid-template-columns: minmax(0, 1fr); }
.tg-list.wide { width: min(100%, 540px); }
.tg-list em { white-space: nowrap; font-variant-numeric: tabular-nums; }
.tg-show .tg-c { --cw: var(--sw, 20px); border-radius: 4px; align-items: flex-start; padding-left: 2px; box-sizing: border-box; box-shadow: 0 0 0 1px #0005; gap: 0; font-size: calc(var(--cw) * .55); }
.tg-show .tg-c small { font-size: calc(var(--cw) * .45); }
.tg-show .tg-c + .tg-c { margin-left: var(--st, -9px); }
/* ---- the last seconds of a turn: a ring that runs out ---- */
.tg-face.hurry::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; background: conic-gradient(var(--sun) calc(var(--left) * 1turn), #0000 0); -webkit-mask: radial-gradient(closest-side, #0000 calc(100% - 4px), #000 calc(100% - 3px)); mask: radial-gradient(closest-side, #0000 calc(100% - 4px), #000 calc(100% - 3px)); }
.tg-face .tg-sec { position: absolute; z-index: 3; left: 50%; top: -13px; translate: -50% 0; min-width: 24px; height: 18px; padding: 0 5px; box-sizing: border-box; border-radius: 9px; background: var(--sun); color: #10131a; font: 800 var(--fs-12)/18px var(--sans); font-variant-numeric: tabular-nums; text-align: center; } .tg-top .tg-face .tg-sec { top: auto; bottom: -8px; } .tg-lu:not(.col) .tg-sec { left: -9px; top: 50%; translate: -50% -50%; } .tg-face.last .tg-sec { background: var(--bad); color: #fff; }
.tg-face.hurry.last::after { background: conic-gradient(var(--bad) calc(var(--left) * 1turn), #0000 0); }
/* ---- how to play, as a small game that plays itself ---- */
.tg-demo { flex: none; width: 100%; max-width: 460px; margin: 0 auto; display: grid; gap: 8px; cursor: pointer; border: 0; padding: 0; background: none; color: var(--fg); font: inherit; -webkit-tap-highlight-color: transparent; }
.tg-felt { position: relative; isolation: isolate; overflow: hidden; border-radius: 16px; height: var(--dh); }
.tg-felt .tg-fly { z-index: 2; } .tg-felt .tg-fly .tg-c { box-shadow: 0 0 0 1px #0004, 0 2px 4px #0006; }
.tg-felt .tg-fly.lit .tg-c:not(.back) { box-shadow: 0 0 0 2px var(--sun), 0 2px 4px #0006; }
.tg-felt .tg-fly.lit .tg-c.back { box-shadow: inset 0 0 0 calc(var(--cw) * .07) var(--d-edge, #fffdf6), 0 0 0 3px var(--sun); }
.tg-tip { position: absolute; left: -13px; top: -13px; width: 26px; height: 26px; border-radius: 50%; background: #ffffffb0; box-shadow: 0 0 0 5px #ffffff38, 0 2px 8px #0008; z-index: 60; opacity: 0; }
.tg-demo.side { max-width: none; grid-template-columns: minmax(0, 1fr) 150px; align-items: center; } .tg-demo.side .tg-felt { grid-row: 1 / 3; } .tg-demo.side .tg-cap { align-self: end; } .tg-demo.side .tg-dots { align-self: start; }
.tg-cap { min-height: 2.5em; display: grid; place-items: center; margin: 0; font: 700 var(--fs-15)/1.25 var(--sans); text-align: center; text-wrap: balance; }
.tg-dots { display: flex; justify-content: center; gap: 6px; }
.tg-dots i { width: 7px; height: 7px; border-radius: 9px; background: var(--fg); opacity: .25; transition: width .25s, opacity .25s; }
.tg-dots i.on { width: 20px; opacity: 1; background: var(--mint); }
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
.tg-c.held > .tg-c { --cw: inherit; position: absolute; inset: 0; transform-origin: 50% 100%; box-shadow: 0 0 0 1px #0004, -3px 0 8px #0006; }
.tg-c.held.good, .tg-c.held.good > .tg-c { box-shadow: 0 0 0 3px var(--mint), 0 6px 14px #0008; }
@container games (max-height: 300px) and (min-width: 400px) { .tg-ca { gap: 5px; } .tg-ca .tg-b:not(.wide) { min-height: 38px; padding: 0 9px; font-size: var(--fs-12); gap: 6px; } .tg-ca .tg-sw i { scale: .8; margin: 0 -3px; } }
@container games (max-width: 340px) { .tg-ca { gap: 5px; } .tg-ca .tg-b:not(.wide) { min-height: 38px; padding: 0 8px; font-size: var(--fs-12); gap: 5px; } .tg-ca .tg-sw i { scale: .8; margin: 0 -3px; } }
@container games (max-height: 340px) and (min-width: 400px) { .tg-jo { gap: 5px; } .tg-jo .tg-b:not(.wide) { min-height: 38px; padding: 0 9px; font-size: var(--fs-12); } }
.tg-sw { display: inline-flex; align-items: center; justify-content: center; gap: 9px; }
.tg-sw i { flex: none; width: 34px; height: 20px; border-radius: 10px; background: rgba(255,255,255,.16); position: relative; transition: background .15s; }
.tg-sw i::after { content: ''; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; }
.tg-sw[aria-checked=true] i { background: var(--mint, #3dddc4); }
.tg-sw[aria-checked=true] i::after { transform: translateX(14px); }
.tg-b.near { flex: none; align-self: start; justify-self: stretch; width: 100%; max-width: none; height: 50px; min-height: 50px; }
@container games (max-height: 400px) { .tg-b.near ~ .gm-topics { display: none; } }
.tg-meld.mine { border: 0; font: inherit; color: inherit; cursor: pointer; outline: 2px dashed var(--mint); outline-offset: 2px; }
.tg-bar .tg-c.lifted:not(.back) { opacity: .25; }
.tg-hand { border-radius: 14px; }
.tg-hand.over, .tg-table.open { box-shadow: 0 0 0 3px color-mix(in srgb, var(--sun) 55%, transparent); }
.tg-table.over { box-shadow: 0 0 0 4px var(--sun); }
.tg-gh { flex: none; width: var(--mw, 26px); height: calc(var(--mw, 26px) * 1.34); box-sizing: border-box; margin: 0 3px; border: 2px dashed var(--sun); border-radius: calc(var(--mw, 26px) * .15); display: grid; place-items: center; color: var(--sun); font: 800 calc(var(--mw, 26px) * .5)/1 var(--sans); }
.tight .tg-gh { width: 14px; margin: 0 1px; border-width: 1.5px; font-size: var(--fs-11); } .tight.tg-table { gap: 4px; padding: 3px 6px; }
.tg-gh.jk { background: linear-gradient(160deg, #ffe08a, #ffb35a); color: #3b2305; border-style: solid; border-color: #fff8; align-content: center; } .tg-gh.jk small { font-size: .62em; line-height: 1; }
.tg-hand .tg-c.put { opacity: .28; }
.tg-meld .tg-c.swp { outline: 3px solid var(--mint); outline-offset: 1px; z-index: 1; animation: tgFit2 .7s ease-in-out infinite alternate; }
.tg-as { position: absolute; left: 50%; bottom: calc(100% + 8px); translate: -50% 0; padding: 5px 10px; border-radius: 10px; background: var(--sun); color: #10131a; font: 800 var(--fs-17)/1 var(--sans); letter-spacing: 0; white-space: nowrap; box-shadow: 0 3px 10px #0009; }
.tg-meld.over[data-side="lo"] { box-shadow: -7px 0 0 0 var(--sun), 0 0 0 3px var(--sun); } .tg-meld.over[data-side="hi"] { box-shadow: 7px 0 0 0 var(--sun), 0 0 0 3px var(--sun); }
.tg-meld.over { background: #fff6; animation: none; box-shadow: 0 0 0 5px var(--sun); }
.tg-bar .tg-c.over { transform: scale(1.14); }
.tg-opp { flex: none; display: flex; align-items: center; }
.tg-opp .tg-face { z-index: 1; }
.tg-round { flex: 1 1 0; min-height: 0; display: flex; gap: 6px; } .tg-round > .tg-table { min-width: 0; }
.tg-opp.at { flex-direction: column; justify-content: center; width: 46px; } .tg-opp.at .tg-fan { margin: -5px 0 0; min-width: 0; display: grid; grid-template-columns: repeat(3, 10px) 6px; justify-content: center; } .tg-opp.at .tg-fan i + i { margin-left: 0; } .tg-opp.at .tg-fan em { grid-column: 1 / -1; margin: 5px 0 0; text-align: center; }
.tg-opps { flex: none; display: flex; justify-content: space-around; gap: 6px; }
/* Held like a hand of cards, tucked behind their circle. */
.tg-fan { display: flex; align-items: center; margin-left: -7px; min-width: 16px; }
.tg-fan i { flex: none; width: 16px; height: 23px; box-sizing: border-box; border: 1.5px solid var(--d-edge, #fffdf6); border-radius: 4px; background: var(--d-fan, #2a5fb0); box-shadow: -1px 0 2px #0007; }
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
@container games (max-height: 340px) { .tg-demo { gap: 4px; } .tg-cap { font-size: var(--fs-13); } .tg-show { display: none !important; } }
@container games (max-height: 340px) { .tg-how { gap: 4px; } .tg-how div { font-size: var(--fs-12); padding: 3px 10px; gap: 8px; } .tg-how i { font-size: 18px; width: 24px; } .tg-list { gap: 4px; } .tg-list div { padding: 2px 12px 2px 6px; font-size: var(--fs-14); } .tg-big { font-size: var(--fs-20); } .tg-list .tg-face { width: 28px; height: 28px; } .tg-say { font-size: var(--fs-13); } button.tg-who { min-height: 44px; padding: 0 12px 0 6px; } .tg-pl { flex-wrap: wrap; } }
@container games (max-height: 300px) { .tg-side { width: 84px; } .tg-pl { flex-direction: row; flex-wrap: wrap; justify-content: center; gap: 9px; } .tg-pl .tg-face { width: 28px; height: 28px; } .tg-die { width: 54px; height: 54px; padding: 7px; } .tg-dsay { min-height: 0; } .tg-top { min-height: 32px; } .tg-x { height: 32px; } .tg-list { width: 100%; grid-template-columns: 1fr 1fr; } .tg-mid { gap: 5px; } .tg-b.wide { flex: 1 1 auto; } .tg-word { padding: 5px 18px; font-size: var(--fs-20); } }
@container games (max-height: 300px) and (min-width: 400px) { .tg-how { max-width: none; grid-template-columns: repeat(3, minmax(0, 1fr)); } .tg-how div { padding: 4px 8px; line-height: 1.15; } .tg-pick button { flex-direction: row; min-height: 38px; } }
@container games (min-width: 600px) { .tg-pick button { min-height: 76px; font-size: var(--fs-16); } .tg-pick i { font-size: 30px; } .tg-face { width: 40px; height: 40px; font-size: var(--fs-17); } .tg-top > b { font-size: var(--fs-20); } .tg-how div { font-size: var(--fs-16); padding: 12px 16px; } .tg-say { font-size: var(--fs-17); } }
.tg .tg-face.has > i { right: auto; left: -6px; } .tg-face.has + .tg-fan { margin-left: 5px; } .tg-opp.at .tg-face.has + .tg-fan, .tg-jf.up .tg-face.has + .tg-fan { margin-left: 0; } .tg-tries .th { display: none; } .tg-top > .tg-face.has, .tg-pl .tg-face.has { margin-right: 11px; } .tg-top.cards > .tg-face.has { margin-right: 14px; }
.tg-seat .tg-face.has ~ em, .tg-seat:has(.tg-face.has) .tg-pen em { right: auto; left: 5px; } .tg-seat:has(.tg-face.has) .tg-pen { right: auto; left: 0; }
.tg-face.me { cursor: pointer; touch-action: manipulation; pointer-events: auto; } .tg-face.me::before { content: ""; position: absolute; inset: -7px; } .tg-face.me:focus-visible { outline: 3px solid var(--sun); outline-offset: 3px; }
.tg-nr { display: flex; gap: 8px; justify-content: center; width: 100%; } .tg-nr .tg-in { min-width: 0; flex: 0 1 200px; } .tg-thing { position: relative; flex: none; width: 60px; border: 0; border-radius: 12px; background: var(--panel-2); color: var(--fg); font: 500 var(--fs-26)/1 var(--sans); cursor: pointer; } .tg-thing .th { width: 50px; }
@media (prefers-reduced-motion: reduce) { .tg-tk.can i, .tg-face.beat, .tg-die, .tg-die.roll, .tg-meld.fit, .tg-meld .tg-c.swp, .tg-c.lit, .tg-mask.no, .tg-mask.type b.cur { animation: none; } }
`;

  const C_DRAW = 60000, C_PLAY = 100000; /* how long a person has, in Carioca */
  /* The turn timer (owner, 30 December): seconds a turn, 0 = none, chosen for each game. */
  const T_SECS = { ludo: [0, 10, 20, 30], jak: [0, 20, 40, 60], carioca: [0, 30, 60, 90] };
  const el = (tag, cls, text, fn) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (fn) { n.type = 'button'; n.onclick = fn; } return n; };
  const COLORS = ['#ff6b6b', '#4fd08a', '#ffd25a', '#6aa8ff', '#b68cff', '#ff8a4c', '#3ddcc4', '#ff5fa2'];

  /* `ctx` is what GirGir lends: send, id, me, clean, box, sound, feel, toast,
     show, state, pref, set, confetti. */
  function create(ctx) {
    let S = null, host = false, T = 0, beat = 0, heard = 0, lost = false, no = '', endAt = 0, tickT = 0;
    /* Carioca's hand: `arr` once arranged by hand; `putAt` where a card being
       taken was dropped; `gone` a card just played, hidden until the host says
       so; `drag` the card under the finger, `owed` a redraw that waits for it. */
    let arr = false, putAt = -1, gone = null, joke = null, back = -1, drag = null, owed = false, quiet = 0;
    /* Cards in motion: `air` what is flying, `late` a picture waiting for it to
       land, `moved` the state whose moves were shown, `landed` a card put down
       by finger (it is there already), `dropAt` where a taken card was let go,
       `turnEnd` when the computer takes this turn over. */
    let air = [], late = false, moved = '', landed = null, dropAt = null, turnEnd = 0, clockT = 0, dueAt = 0, lateAt = 0, lateWho = -1, demoAt = 0, demoRuns = 0;
    /* `bag` cards gathered together, `pre` groups I chose that wait on the table for the rest. */
    let bag = [], pre = [], press = null;
    let sel = -1, order = [], byS = false, fresh = -1, own = false, seenEv = -1, anim = 0;
    let guess = null; /* what I am typing: { n: the word's number, t: letters, sent } */
    let secret = null; /* the host's own side: deck, hands, word */
    const seen = new Map();
    /* Computer players: when one last spoke or made a sound, who dropped the open
       card, the one being changed (`edit`), who is talking now. */
    let rxAt = 0, rxSnd = 0, dropBy = -1, slowT = 0, edit = '', askT = 0, spots = null, layer = null, said = [];
    const talkTill = {};
    const css = el('style'); css.textContent = CSS; document.head.append(css);

    const G = () => GAMES[S.g];
    const seatOf = id => S.seats.findIndex(s => s.id === id);
    const mine = () => seatOf(ctx.id);
    const nm = i => { const s = S.seats[i]; return !s ? '' : s.id === ctx.id ? 'You' : s.n; };
    const colour = i => ((S.g === 'ludo' || S.g === 'jak') && S.col ? L_COLS[S.col[i]] : COLORS[i % 8]);
    const turnSay = () => (S.turn === mine() ? 'Your turn' : nm(S.turn) + '\u2019s turn');
    const auto = i => { const s = S.seats[i]; return s.bot || (s.id !== ctx.id && s.away); };
    const later = (ms, fn) => { clearTimeout(T); const id = S.id; T = setTimeout(() => { if (S && S.id === id && host) fn(); }, ms); };

    /* ---- the host tells everyone ---- */
    /* When this turn ends. With a timer the whole turn has one end, whatever is done in it
       (another roll is another turn); without one, each step starts the long limit again,
       which is only there for someone who has gone. Everyone gets what is left (`due`). */
    function clock(e) {
      if (!T_SECS[S.g]) return;
      if (S.ph !== 'play' || !['roll', 'move', 'draw', 'play'].includes(S.st) || auto(S.turn)) { dueAt = 0; return; }
      const now = Date.now(), n = secs(), what = e && e.e;
      if (!n) { if (what || !dueAt) dueAt = now + (S.g === 'ludo' ? 45000 : S.g === 'jak' ? J_TURN : S.st === 'draw' ? C_DRAW : C_PLAY); return; }
      if (!dueAt || ['start', 'turn', 'again', 'deal', 'drop'].includes(what)) dueAt = now + n * 1000 + (what === 'deal' ? 3000 : 0);
      /* Rolled or took a card at the last moment: still time to use it. */
      else if (now < dueAt && (what === 'roll' || what === 'draw')) dueAt = Math.max(dueAt, now + (what === 'roll' ? 4000 : 8000));
    }
    const secs = () => (S && S.opt && T_SECS[S.g] && Number(S.opt.s)) || 0;
    /* How long until the computer plays for them: a little late, as their last tap may be on its way. */
    const wait = () => { const n = dueAt - Date.now(); return n > 0 ? n + 400 : 900; };
    function ranOut() { if (secs() && !auto(S.turn) && lateAt !== dueAt) { lateAt = dueAt; lateWho = S.turn; } }
    function push(ev) {
      S.v++;
      S.ev = ev || null;
      if (ev && lateWho >= 0) { ev.late = lateWho; lateWho = -1; }
      clock(ev);
      share();
      took();
      if (ev) mood(ev);
    }
    /* ---- the computers' tempers, the host's side ---- */
    const bot = i => !!(S.seats[i] && S.seats[i].bot);
    function someBot(not) { const l = S.seats.map((s, i) => i).filter(i => bot(i) && i !== not); return l.length ? l[rnd(l.length)] : -1; }
    const one = l => l[rnd(l.length)], temper = i => (TALK[S.seats[i].m] ? S.seats[i].m : 'cool');
    /* `x` starts with its emoji; the rest is said. */
    function toss(i, x, snd, to, ms) {
      const r = [...x].slice(0, /^.\uFE0F/u.test(x) ? 2 : 1).join(''), id = S.id;
      setTimeout(() => {
        if (!S || S.id !== id || !host || !bot(i)) return;
        const e = { t: 'tg', k: 'rx', id, i, r, say: x.slice(r.length), snd, to: to >= 0 && to !== i ? to : -1 };
        ctx.send(e); if (!hushed()) rxShow(e);
      }, ms);
    }
    function speak(i, kind, to, ms) {
      if (i < 0 || !bot(i)) return false;
      const m = MOODS[kind], big = m[0] >= 0.9, now = Date.now();
      if (now + ms - rxAt < (big ? 2600 : 6500) || Math.random() > m[0]) return false;
      const all = TALK[temper(i)][kind], some = all.filter(q => !said.includes(q)), x = one(some.length ? some : all);
      const snd = m[1] && now - rxSnd > 14000 ? one(NOISE[temper(i)][kind] || [m[1]]) : '';
      rxAt = now + ms; said = said.concat(x).slice(-14);
      if (snd) rxSnd = now;
      toss(i, x, snd, m[2] ? to : -1, ms);
      return true;
    }
    /* After a big moment another computer throws one of GirGir's reactions. */
    function join(by, from, ms) {
      const i = someBot(from);
      if (i < 0 || i === by || Math.random() > 0.55) return;
      const q = by >= 0 && rnd(2) === 0 ? 0 : 1, to = q ? from : by;
      if (to < 0 || to === i) return;
      rxAt = Math.max(rxAt, Date.now() + ms + 1300);
      toss(i, one([...JOIN[temper(i)][q]]), '', to, ms + 1300);
    }
    function mood(e) {
      clearTimeout(slowT);
      if (!S.seats.some(s => s.bot)) return;
      const n = e.s, rank = S.rank && S.rank[0] ? S.rank[0].i : -1;
      if (e.e === 'start') speak(someBot(), 'hi', -1, 700);
      else if (e.e === 'deal') { dropBy = -1; if (!S.r) speak(someBot(), 'hi', -1, 2600); }
      else if (e.e === 'roll') { if (e.no === 'three') speak(S.turn, 'three', -1, 800); else if (S.die === 6) speak(S.turn, 'six', -1, 700); }
      else if (e.e === 'move') {
        const ms = (e.to - Math.max(0, e.from)) * 120 + 450, h = e.hit && e.hit[0] ? e.hit[0][0] : -1;
        if (h >= 0) { if (bot(n) && (!bot(h) || rnd(2))) speak(n, 'hit', h, ms); else speak(h, 'ouch', n, ms); join(n, h, ms); }
        else if (e.to === 56) { speak(n, 'home', -1, ms); if (!bot(n)) join(n, -1, ms); }
      } else if (e.e === 'draw') { if (e.p && dropBy >= 0 && dropBy !== n) speak(dropBy, 'took', n, 700); }
      else if (e.e === 'drop') dropBy = n;
      else if (e.e === 'down') { if (bot(n)) speak(n, 'down', -1, 1500); else speak(someBot(), 'their', n, 1700); }
      else if (e.e === 'sum') { if (n >= 0 && bot(n)) speak(n, 'win', -1, 1200); else speak(someBot(), 'lose', n, 1200); }
      else if (e.e === 'over') { if (bot(rank)) speak(rank, 'win', -1, 900); else speak(someBot(), 'lose', rank, 900); join(rank, -1, 1400); }
      else if (e.e === 'jdeal') { if (S.top == null) speak(someBot(), 'hi', -1, 1500); }
      else if (e.e === 'jplay') {
        const m = e.m, ms = jMs(m) - 200, hs = (m.parts || []).flatMap(x => x.hit.map(y => y[0])).filter(s => s !== n), h = m.a === 'burn' ? m.to : m.sw ? m.sw[1][0] : hs.length ? hs[0] : -1;
        if (h >= 0) { if (bot(n) && jFoe(jT(), n, h) && (!bot(h) || rnd(2))) speak(n, 'hit', h, ms); else speak(h, 'ouch', n, ms); if (jFoe(jT(), n, h)) join(n, h, ms); }
        else if (m.parts && m.parts.some(x => x.way[x.way.length - 1] > 75)) { speak(n, 'home', -1, ms); if (!bot(n)) join(n, -1, ms); }
      }
      /* Somebody takes their time. */
      if (S.ph === 'play' && !auto(S.turn) && ['roll', 'move', 'draw', 'play'].includes(S.st)) { const id = S.id; slowT = setTimeout(() => { if (S && S.id === id) speak(someBot(), 'slow', S.turn, 0); }, S.g === 'ludo' ? 14000 : 26000); }
    }
    /* A person reacted (its emoji, or a sound from Fun): a computer answers in kind,
       at most every few seconds however fast they tap. */
    function heardRx(pid, r, f) {
      if (!S || !host || S.ph === 'lobby') return;
      const i = someBot(), to = seatOf(pid), now = Date.now(), ms = 700 + rnd(600);
      if (i < 0 || now + ms - rxAt < 3000) return;
      const b = r && BACK.find(q => q[0].includes([...r][0])), back = f && ECHO[f];
      if (!back && !b) { speak(i, 'back', to, ms); return; }
      const loud = now - rxSnd > 7000, snd = loud ? back || b[2][temper(i)] || '' : '';
      rxAt = now + ms;
      if (snd) rxSnd = now;
      toss(i, back ? ECHO_EM[back] : b[1][temper(i)], snd, to, ms);
    }

    /* ---- a reaction, seen: out of that face, or thrown at another ---- */
    function seatEl(i) { const b = ctx.box(); return b && b.offsetParent ? [...b.querySelectorAll('[data-seat="' + i + '"]')].find(n => n.offsetWidth) : null; }
    function rxShow(e) {
      const a = seatEl(e.i);
      if (!a || document.hidden) return;
      const b = e.to >= 0 ? seatEl(e.to) : null, p = a.getBoundingClientRect(), calm = still();
      if (!layer || !layer.isConnected) { layer = el('div', 'tg-fx'); layer.setAttribute('aria-hidden', 'true'); layer.dataset.p = S.ph + edit; document.body.append(layer); }
      if (e.snd) ctx.fun(e.snd);
      talkTill[e.i] = Date.now() + 1300;
      a.classList.add('talking'); setTimeout(() => layer && document.querySelectorAll('.tg-face.talking').forEach(n => n.classList.remove('talking')), 1300);
      const cx = p.left + p.width / 2, cy = p.top + p.height / 2, em = el('div', 'tg-em', e.r);
      em.style.left = cx + 'px'; em.style.top = cy + 'px';
      layer.append(em);
      const gone = ms => setTimeout(() => em.remove(), ms), at = (x, y, s, r) => 'translate(-50%,-50%) translate(' + x + 'px,' + y + 'px) scale(' + s + ') rotate(' + (r || 0) + 'deg)';
      if (b && !calm) {
        const q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, up = Math.min(-46, dy / 2 - Math.hypot(dx, dy) * 0.32 - 30);
        em.animate([{ transform: at(0, 0, 0.3) }, { transform: at(0, -18, 1.25), offset: 0.22 }, { transform: at(dx / 2, up, 1.1, 200), offset: 0.55, easing: 'ease-in' }, { transform: at(dx, dy, 1, 400), offset: 0.8 }, { transform: at(dx, dy, 1.9, 400), opacity: 1, offset: 0.86 }, { transform: at(dx, dy + 12, 1.2, 400), opacity: 0 }], { duration: 1250, easing: 'ease-out', fill: 'both' });
        setTimeout(() => { const n = seatEl(e.to); if (n) n.animate([{ translate: '0 0' }, { translate: (dx < 0 ? -7 : 7) + 'px 3px' }, { translate: (dx < 0 ? 5 : -5) + 'px 0' }, { translate: '0 0' }], 320); if (S && e.to === mine()) ctx.feel(18);
          /* It bursts where it lands. */
          for (let k = 0; k < 6 && layer; k++) {
            const d = el('div', 'tg-em', e.r), g = k * 1.05 + 0.4;
            d.style.left = cx + dx + 'px'; d.style.top = cy + dy + 'px'; layer.append(d);
            d.animate([{ transform: at(0, 0, 0.4), opacity: 1 }, { transform: at(Math.cos(g) * 40, Math.sin(g) * 40, 0.5, k * 60), opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'both' });
            setTimeout(() => d.remove(), 530);
          } }, 1000);
        gone(1260);
      } else {
        em.animate(calm ? [{ transform: at(0, 0, 1.2), opacity: 1 }, { transform: at(0, 0, 1.2), opacity: 1, offset: 0.85 }, { transform: at(0, 0, 1.2), opacity: 0 }] : [{ transform: at(0, 0, 0.3) }, { transform: at(0, 0, 1.7, -10), offset: 0.18 }, { transform: at(0, 0, 1.45, 8), offset: 0.3 }, { transform: at(0, 0, 1.45), opacity: 1, offset: 0.75 }, { transform: at(0, -26, 1.2), opacity: 0 }], { duration: 1700, easing: 'ease-out', fill: 'both' });
        gone(1710);
      }
      if (!e.say) return;
      layer.querySelectorAll('.tg-bub').forEach(n => n.remove());
      const t = el('div', 'tg-bub', e.say); t.dir = 'auto'; t.style.setProperty('--pc', colour(e.i));
      layer.append(t);
      /* Beside the face where there is room, never over the edge. */
      const w = t.offsetWidth, h = t.offsetHeight, low = p.bottom + h + 14 < innerHeight * 0.75;
      /* On Jakaroo's board they stay on the board, off my cards. */
      const bd = a.closest('.tg-jb'), bx = bd ? bd.getBoundingClientRect() : null, x0 = bx ? bx.left : 8, x1 = bx ? bx.right : innerWidth - 8;
      t.style.left = Math.max(8, x0, Math.min(x1 - w, cx - w / 2)) + 'px';
      t.style.setProperty('--at', Math.max(16, Math.min(w - 16, cx - parseFloat(t.style.left))) + 'px'); t.classList.toggle('up', !low);
      t.style.top = (low ? p.bottom + 11 : p.top - h - 11) + 'px';
      t.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(' + (low ? -8 : 8) + 'px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,1.5,.5,1)' });
      const ms = 1500 + e.say.length * 45;
      t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: ms, fill: 'forwards' });
      setTimeout(() => t.remove(), ms + 210);
    }

    /* ---- who the computers are: kept on the host's phone ---- */
    function bots() { const p = ctx.pref('girgir-bots', []); return BOTS.map((b, i) => { const x = Array.isArray(p) && p[i] && typeof p[i] === 'object' ? p[i] : {}; return { n: ctx.clean(String(x.n || '')).slice(0, 14) || b.n, m: TEMPERS[x.m] ? x.m : b.m, av: ctx.avClean(x.av || b.av), it: x.it === '' ? '' : ctx.thing.ok(x.it) || b.it }; }); }
    /* `at`: into that seat, in place of who sat there. */
    function addBot(at) {
      const l = bots(), used = S.seats.map(s => s.k), k = l.findIndex((b, i) => !used.includes(i));
      if (k < 0) return;
      const b = Object.assign({ id: 'bot' + k + rnd(1e6), bot: true, k }, l[k]);
      if (at != null) S.seats[at] = b; else if (S.seats.length < G().max) S.seats.push(b);
    }
    function keepBot(s) { const l = bots(); l[s.k] = { n: s.n, m: s.m, av: s.av, it: s.it || '' }; ctx.set('girgir-bots', l); }
    function share() {
      const h = {};
      S.seats.forEach((s, i) => {
        if (s.bot) return;
        if ((S.g === 'carioca' || S.g === 'jak') && secret && secret.hands) h[s.id] = secret.hands[i];
        if (S.g === 'word' && secret && S.turn === i && S.ph === 'play') h[s.id] = { w: secret.w || '', o: secret.o || [] };
      });
      S.left = endAt ? Math.max(0, endAt - Date.now()) : 0;
      S.due = dueAt ? Math.max(1, dueAt - Date.now()) : 0;
      S.h = h;
      ctx.send({ t: 'tg', k: 'st', id: S.id, s: S });
    }
    function open(g) {
      const o = nearBy(g);
      if (o) return sit(o.s.id);
      stop();
      S = { g, id: Math.random().toString(36).slice(2, 10), by: ctx.id, ph: 'lobby', v: 0, seats: [{ id: ctx.id, n: ctx.me(), av: ctx.av(), it: ctx.thing.mine(), mb: mbMine() }], opt: opts(g) };
      /* Nobody here to ask: the computers sit down by themselves. Jakaroo opens full,
         two against two (owner, 29 December); whoever joins takes a computer's seat. */
      if (G().bots && (g === 'jak' || !ctx.linked())) for (let i = 0; i < G().bots; i++) addBot();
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
    /* Two house rules, chosen by whoever opens the table (owner, 29 December).
       `x`: new trios and runs after laying down; Pagat's rules say no, so off.
       `j`: a real card may take a joker's place in a run; the real rule, so on. */
    const extras = () => !!(S && S.opt && S.opt.x);
    const swaps = (m, c) => (S && S.opt && S.opt.j === 0 ? [] : cSwaps(m, c));
    const secsOf = g => { const o = ctx.pref('girgir-tables', {}) || {}, l = T_SECS[g] || [0]; return l.includes(o['s_' + g]) ? o['s_' + g] : 0; };
    const secsSay = n => '\u23F1\uFE0F ' + n + ' s a turn';
    /* One tap: the next one. In the lobby (`go`) the host may still change it. */
    function timerKey(g, go) {
      const n = secsOf(g), l = T_SECS[g];
      const b = el('button', 'tg-b', '\u23F1\uFE0F ' + (n ? n + ' s' : 'Off'), () => { ctx.set('girgir-tables', Object.assign({}, ctx.pref('girgir-tables', {}) || {}, { ['s_' + g]: l[(l.indexOf(n) + 1) % l.length] })); ctx.feel(6); go(); });
      b.setAttribute('aria-label', 'Turn timer: ' + (n ? n + ' seconds' : 'off'));
      return b;
    }
    function opts(g) { return Object.assign(opts0(g), T_SECS[g] ? { s: secsOf(g) } : {}); }
    function opts0(g) { const o = ctx.pref('girgir-tables', {}) || {}; return g === 'ludo' ? { n: o.ln === 4 ? 4 : 2 } : g === 'jak' ? { n: o.jn === 4 ? 4 : 2, t: o.jt === 0 ? 0 : 1 } : g === 'carioca' ? { r: o.cr === 7 ? 7 : 3, x: o.cx === 1 ? 1 : 0, j: o.cj === 0 ? 0 : 1 } : { r: 2 }; }
    function begin() {
      if (!host || S.seats.length < G().min) return;
      S.ph = 'play'; clearTimeout(askT); delete S.ask;
      if (S.g === 'ludo') { S.col = lSeats(S.seats.length); S.tk = S.seats.map(() => Array.from({ length: S.opt.n }, (x, i) => (i ? -1 : 0))); S.turn = rnd(S.seats.length); S.die = 0; S.six = 0; S.st = 'roll'; push({ e: 'start' }); arm(); }
      else if (S.g === 'jak') { const n = S.seats.length; S.col = lSeats(n); S.team = n === 4 && S.opt.t ? 1 : 0; S.tk = S.seats.map(() => Array.from({ length: S.opt.n }, (x, i) => (i ? -1 : 0))); S.d = rnd(n); S.top = null; secret = null; jDeal(); }
      else if (S.g === 'carioca') { S.seats.forEach(s => { s.p = 0; }); S.r = 0; S.d = rnd(S.seats.length); deal(); }
      else { S.seats.forEach(s => { s.p = 0; }); shuffle(S.seats); S.n = 0; S.of = S.seats.length * (S.seats.length < 3 ? 3 : 2); S.turn = -1; wordNext(); }
    }
    function finish(rank) { clearTimeout(T); endAt = 0; S.ph = 'over'; S.rank = rank; ctx.state({ ph: 'over' }); push({ e: 'over' }); }
    /* The one whose turn it is gets time, then the computer plays for them. */
    function nudge() { if (S.g === 'ludo') arm(); else if (S.g === 'jak') jArm(); else if (S.g === 'carioca') cArm(); else if (S.st === 'pick' || S.st === 'talk') wordNext(); }

    /* ---- Ludo, the host's side ---- */
    function arm() {
      if (S.st === 'roll') later(auto(S.turn) ? 600 + rnd(700) : wait(), () => { ranOut(); roll(S.turn); });
      else if (S.st === 'move') later(auto(S.turn) ? 550 + rnd(650) : wait(), () => { ranOut(); move(lBest(S.tk, S.col, S.turn, S.die)); });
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

    /* ---- Jakaroo, the host's side ---- */
    const jT = () => ({ tk: S.tk, col: S.col, team: S.team, cnt: S.cnt });
    /* How long a move is seen, on every phone (`jShow`). */
    const J_HOP = 105, J_FLY = 480;
    const jMs = m => J_FLY + (m.parts || []).reduce((a, x) => a + x.way.length * J_HOP + (x.hit.length ? 520 : 160), 0) + (m.sw ? 760 : 0) + (m.a === 'burn' ? 1150 : 0) + 150;
    function jCount() { S.cnt = secret.hands.map(h => h.length); }
    function jDeal() {
      const lots = J_DEAL[S.seats.length];
      if (!secret || !secret.deck || secret.lot >= lots.length) { secret = { deck: shuffle(Array.from({ length: 52 }, (x, i) => i)), lot: 0 }; S.d = (S.d + 1) % S.seats.length; }
      const n = lots[secret.lot++];
      secret.hands = S.seats.map(() => secret.deck.splice(0, n));
      S.turn = S.d; S.st = 'wait'; jCount();
      push({ e: 'jdeal' });
      later(1300, () => jTurn(S.d));
    }
    function jTurn(i) { S.turn = i; S.st = 'play'; push({ e: 'turn' }); jArm(); }
    function jNext(from) {
      const n = S.seats.length;
      for (let k = 1; k <= n; k++) if (S.cnt[(from + k) % n]) return jTurn((from + k) % n);
      jDeal();
    }
    function jArm() {
      if (S.st === 'play') later(auto(S.turn) ? 700 + rnd(900) : wait(), () => { ranOut(); const b = jBest(jT(), S.turn, secret.hands[S.turn]); jAct(S.turn, b.m ? { a: 'play', c: b.c, m: b.m.id } : { a: 'toss', c: b.c }); });
    }
    function jAct(i, a) {
      if (S.st !== 'play' || i !== S.turn) return;
      const h = secret.hands[i], c = a.c | 0, T = jT(), at = h.indexOf(c);
      if (at < 0) return;
      const m = a.a === 'play' ? jMoves(T, i, c).find(x => x.id === a.m) : null;
      /* A card is thrown only when none of them can be played. */
      if (!m && (a.a !== 'toss' || h.some(x => jMoves(T, i, x).length))) return;
      h.splice(at, 1); S.top = c; S.st = 'wait';
      if (!m) { jCount(); push({ e: 'jtoss', s: i, c }); return later(J_FLY + 650, () => jNext(i)); }
      S.tk = jApply(S.tk, m);
      if (m.a === 'burn') { const o = secret.hands[m.to]; o.splice(rnd(o.length), 1); }
      jCount(); push({ e: 'jplay', s: i, c, m });
      const team = [i, jMate(T, i)];
      if (team.every(s => jHome(S.tk[s]))) {
        const far = tk => tk.reduce((v, p) => v + p + 1, 0), all = S.seats.map((s, k) => k).sort((x, y) => team.includes(y) - team.includes(x) || far(S.tk[y]) - far(S.tk[x]));
        return later(jMs(m) + 700, () => finish(all.map((s, k) => ({ i: s, m: S.team ? (k < 2 ? 0 : 1) : k, t: S.tk[s].filter(p => p > 75).length + ' of ' + S.opt.n + ' home' }))));
      }
      later(jMs(m), () => jNext(m.skip ? m.to : i));
    }

    /* ---- Carioca, the host's side ---- */
    function deal() {
      const deck = shuffle(Array.from({ length: 108 }, (x, i) => i));
      secret = { deck, hands: S.seats.map(() => deck.splice(0, 12)) };
      S.pile = [deck.pop()]; S.melds = []; S.down = S.seats.map(() => 0); S.st = 'draw'; S.show = null;
      S.d = (S.d + 1) % S.seats.length; S.turn = S.d; S.sub = '';
      cCount(); push({ e: 'deal' }); cArm();
    }
    function cCount() { S.cnt = secret.hands.map(h => h.length); S.dk = secret.deck.length; }
    /* Time for the cards to land before a computer moves (see `moves`). */
    function cArm() {
      if (S.st === 'wait') return later(1300, () => cEnd(secret.last));
      const e = S.ev && S.ev.e;
      later(!auto(S.turn) ? wait() : e === 'deal' ? 3000 : e === 'down' ? 1900 : 900 + rnd(900), () => { ranOut(); cAuto(); });
    }
    /* The last card is seen landing, then the round is counted. */
    function cLast(i) { S.st = 'wait'; secret.last = i; }
    function cAuto() {
      const i = S.turn, h = secret.hands[i];
      if (S.st === 'draw') {
        const top = S.pile[S.pile.length - 1];
        const want = top != null && (cJoker(top) || (S.down[i] ? S.melds.some(m => cFits(m, top)) : cWaste(h.concat(top), top, S.r) < -8));
        return cAct(i, { a: 'draw', p: want ? 1 : 0 });
      }
      if (!S.down[i] && cSolve(h, S.r)) return cAct(i, { a: 'down' });
      if (S.down[i] && extras()) { const g = h.map(c => cMine(h, c)).find(Boolean); if (g) return cAct(i, { a: 'down', g: [g] }); }
      if (S.down[i] === 2 && h.length > 1) {
        /* The side where my next card would follow. */
        const best = (m, c, go) => cSides(m, 52).find(w => { const q = Object.assign({}, m, { c: m.c.slice() }); go(q, w); return h.some(x => x !== c && cFits(q, x)); });
        for (const c of h) { const m = S.melds.findIndex(x => cFits(x, c)); if (m >= 0) return cAct(i, { a: 'add', c, m, w: best(S.melds[m], c, (q, w) => cAdd(q, c, w)) }); }
        for (const c of h) for (let m = 0; m < S.melds.length; m++) { const l = swaps(S.melds[m], c); if (l.length) return cAct(i, { a: 'swap', c, m, i: l[0], w: best(S.melds[m], c, (q, w) => cSwap(q, c, l[0], w)) }); }
      }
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
      } else if (a.a === 'down' && S.st === 'play') {
        /* `g`: the groups they chose. Once down, more trios and runs may follow, at
           once or on any later turn, only with the table's `x`. */
        const more = S.down[i];
        if (more && !extras()) return;
        const l = Array.isArray(a.g) ? a.g.slice(0, 6).map(x => (Array.isArray(x) ? x.slice(0, 14).map(Number) : [])) : null, all = l && l.flat();
        if (all && (new Set(all).size !== all.length || all.some(c => !h.includes(c)))) return;
        const g = l ? l.map(cMake) : more ? null : cSolve(h, S.r);
        if (!g || !g.length || g.some(m => !m) || (!more && cLeft(S.r, g).some(n => n))) return;
        g.forEach(m => { m.o = i; m.c.forEach(c => h.splice(h.indexOf(c), 1)); S.melds.push(m); });
        S.down[i] = more || 1; /* 2 from the next turn on: then cards may be added */
        if (!h.length) cLast(i);
        cCount(); push({ e: 'down', s: i, x: more ? g.map(m => m.k).join('') : '' }); cArm();
      } else if (a.a === 'add' && S.st === 'play' && S.down[i] === 2) {
        const m = S.melds[a.m];
        if (!m || !h.includes(a.c) || !cAdd(m, a.c, a.w)) return;
        h.splice(h.indexOf(a.c), 1); if (!h.length) cLast(i);
        cCount(); push({ e: 'add', s: i, m: a.m }); cArm();
      } else if (a.a === 'swap' && S.st === 'play' && S.down[i] === 2) {
        /* The real card takes the joker's place, the joker goes to an end of the run. */
        const m = S.melds[a.m];
        if (!m || !h.includes(a.c) || !swaps(m, a.c).includes(a.i) || !cSwap(m, a.c, a.i, a.w)) return;
        h.splice(h.indexOf(a.c), 1); if (!h.length) cLast(i);
        cCount(); push({ e: 'swap', s: i, m: a.m }); cArm();
      } else if (a.a === 'drop' && S.st === 'play' && h.includes(a.c)) {
        h.splice(h.indexOf(a.c), 1); S.pile.push(a.c); cCount();
        if (!h.length) { cLast(i); push({ e: 'drop', s: i }); return cArm(); }
        S.turn = (i + 1) % S.seats.length; S.st = 'draw';
        if (S.down[S.turn] === 1) S.down[S.turn] = 2;
        push({ e: 'drop', s: i }); cArm();
      }
    }
    function cEnd(w) {
      S.got = secret.hands.map(cSum);
      S.seats.forEach((s, i) => { s.p += S.got[i]; });
      S.show = secret.hands.map(h => h.slice());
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
      else if (S.g === 'jak') jAct(i, a);
      else if (S.g === 'carioca') { if (a.a === 'next' && S.st === 'sum' && id === ctx.id) { clearTimeout(T); cNext(); } else cAct(i, a); }
      else wAct(i, a);
    }

    /* ---- what comes in ---- */
    /* Other tables in this call, and the one I asked to sit at (`want`). A computer's
       seat is free to whoever joins, also in the middle of a game (owner, 29
       December: "just bots were in and we couldn't join the same game"). */
    const near = new Map();
    let want = '', wantT = 0;
    const people = s => s.seats.filter(x => !x.bot).length;
    const room = s => s.ph !== 'over' && (s.seats.some(x => x.bot) || (s.ph === 'lobby' && s.seats.length < GAMES[s.g].max));
    const whose = s => { const h = s.seats.find(x => x.id === s.by); return h ? h.n : 'Someone'; };
    const nearBy = g => [...near.values()].find(o => Date.now() - o.at < 13000 && room(o.s) && (g ? o.s.g === g : true));
    function noted(id, s) {
      const o = near.get(id), key = s.g + s.ph + room(s);
      if (o) clearTimeout(o.t);
      near.set(id, { s, key, at: Date.now(), t: setTimeout(() => { near.delete(id); if (!S) ctx.redraw(); }, 13000) });
      if (!S && (!o || o.key !== key)) { ctx.redraw(); }
    }
    function sit(id) {
      const o = near.get(id);
      if (!o) return;
      if (S && host) ctx.send({ t: 'tg', k: 'end', id: S.id });
      if (S) { stop(true); ctx.state(null); }
      no = ''; want = id; clearTimeout(wantT); wantT = setTimeout(() => { want = ''; if (!S) ctx.redraw(); }, 6000);
      if (o.s.ph === 'lobby') adopt(o.s);
      ctx.send({ t: 'tg', k: 'join', id, p: ctx.id, n: ctx.me(), av: ctx.av(), it: ctx.thing.mine(), mb: mbMine() });
      if (!S) ctx.redraw();
    }
    function adopt(s) {
      stop(true); beat = setInterval(beatGuest, 5000);
      S = s; host = false; heard = Date.now(); lost = false;
      endAt = S.left ? Date.now() + S.left : 0;
      ctx.state({ host: false, name: whose(S), ph: S.ph });
      ctx.show(true);
      took();
    }
    function joinKey(o) { const b = el('button', 'tg-b go wide', want === o.s.id ? 'Joining\u2026' : '\u{1F44B} Join ' + whose(o.s) + '\u2019s ' + GAMES[o.s.g].name, () => { ctx.feel(20); sit(o.s.id); }); b.disabled = want === o.s.id; return b; }
    function msg(m) {
      const id = String(m.id || '').slice(0, 12);
      if (!id) return;
      /* A closed table is forgotten also by who sat at it: Join led back to it. */
      const shut = m.k === 'end' && near.get(id);
      if (shut) { clearTimeout(shut.t); near.delete(id); if (want === id) want = ''; }
      if (m.k === 'st') {
        const s = m.s, here = S && S.id === id;
        if (host && here) return;
        if (!s || !GAMES[s.g] || !Array.isArray(s.seats) || !s.seats.length || s.seats.length > 8) return;
        if (here && s.v < S.v) return;
        s.id = id;
        s.seats = s.seats.map(x => ({ id: String(x.id || '').slice(0, 12), n: ctx.clean(String(x.n || '')).slice(0, 24) || 'Someone', p: Number(x.p) | 0, bot: !!x.bot, away: !!x.away, av: x.av ? ctx.avClean(x.av) : null, it: ctx.thing.ok(x.it), mb: mbOk(x.mb) }));
        if (!here) {
          noted(id, s);
          const inn = s.seats.some(x => x.id === ctx.id);
          if (want === id && inn) { want = ''; if (S && host) ctx.send({ t: 'tg', k: 'end', id: S.id }); return adopt(s); }
          /* Two of us opened the same game: one table. The fuller one stays, else the first by name. */
          if (host && S.ph === 'lobby' && s.ph === 'lobby' && s.g === S.g && people(S) < 2 && room(s) && (people(s) > 1 || id < S.id)) return sit(id);
          if (S && (host || !lost) && S.ph !== 'over') return;
          if (no === id || (s.ph !== 'lobby' && !inn)) return;
          /* On another screen: the tab asks, nobody is pulled off what they do. */
          if (!inn && ctx.busy && ctx.busy()) return ctx.redraw();
          return adopt(s);
        }
        const same = S.v === s.v, was = lost;
        S = s; heard = Date.now(); lost = false;
        if (want === id && mine() >= 0) want = '';
        endAt = S.left ? Date.now() + S.left : 0;
        turnEnd = S.due ? Date.now() + S.due : 0;
        ctx.state({ ph: S.ph });
        if (!same) took(); else if (was) draw();
      } else if (!S || S.id !== id) { if (shut && !S) ctx.redraw(); return; }
      else if (m.k === 'rx') {
        if (!host && S.seats[m.i | 0] && !(bot(m.i | 0) && hushed())) rxShow({ i: m.i | 0, to: S.seats[m.to] ? m.to : -1, r: ctx.clean(String(m.r || '')).slice(0, 8), say: ctx.clean(String(m.say || '')).slice(0, 48), snd: String(m.snd || '').slice(0, 8) });
      } else if (m.k === 'end') { if (!host) { const o = S.seats.find(x => x.id === S.by); stop(); ctx.state(null); ctx.toast((o ? o.n : 'The host') + ' ended the game'); } }
      else if (host) {
        const p = String(m.p || '').slice(0, 12);
        seen.set(p, Date.now());
        const i = seatOf(p);
        if (m.k === 'join' && i < 0 && S.ph !== 'over') {
          const full = S.ph !== 'lobby' || S.seats.length >= G().max, h = seatOf(S.by), free = S.seats.map((x, k) => k).filter(k => S.seats[k].bot);
          /* A full table: a computer gives up its seat, one against the host first. */
          const pick = S.ph === 'lobby' && S.seats[m.to] && S.seats[m.to].bot ? m.to | 0 : -1;
          const b = pick >= 0 ? pick : !full ? S.seats.length : free.length ? (free.find(k => (k + h) % 2) ?? free[0]) : -1;
          if (b >= 0 && p) { S.seats[b] = { id: p, n: ctx.clean(String(m.n || '')).slice(0, 24) || 'Someone', av: m.av ? ctx.avClean(m.av) : null, it: ctx.thing.ok(m.it), mb: mbOk(m.mb) }; if (S.ph === 'lobby') push({ e: 'join' }); else { push(null); ctx.sound('join', b); ctx.toast(S.seats[b].n + ' joined'); if (S.turn === b) nudge(); } }
        } else if (m.k === 'bye' && i >= 0) {
          if (S.ask && (S.ask.a === p || S.ask.b === p)) { clearTimeout(askT); delete S.ask; }
          if (S.ph === 'lobby') { if (S.g === 'jak' && S.seats.length === 4) addBot(i); else S.seats.splice(i, 1); push(null); }
          else { S.seats[i].away = true; seen.set(p, -1e12); push(null); if (S.ph === 'play' && S.turn === i) nudge(); }
        } else if (i >= 0 && S.seats[i].away) { S.seats[i].away = false; push(null); }
        if (m.k === 'it' && i >= 0 && !S.seats[i].bot && (S.seats[i].it || '') !== ctx.thing.ok(m.it)) { S.seats[i].it = ctx.thing.ok(m.it); push(null); }
        if (m.k === 'mb' && i >= 0 && !S.seats[i].bot && mbOk(m.mb) && S.seats[i].mb !== m.mb) { S.seats[i].mb = m.mb; push(null); }
        if (m.k === 'seat') seatMove(p, m.to | 0, String(m.w || ''));
        if (m.k === 'seatok') askAnswer(p, !!m.y);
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
      clearTimeout(slowT); rxAt = 0; dropBy = -1; edit = ''; clearTimeout(askT); spots = null; if (layer) layer.remove(); layer = null;
      S = null; host = false; secret = null; endAt = 0; lost = false; sel = -1; bag = []; pre = []; order = []; fresh = -1; own = false; seenEv = -1; jShown = -1; jFrom = null; jHelp = false; deckOpen = mbOpen = false; seen.clear();
      if (drag) drag.off();
      flush(); late = false; moved = ''; landed = null; dropAt = null; turnEnd = 0; dueAt = 0; lateWho = -1; clearInterval(clockT);
      arr = false; putAt = -1; gone = null; joke = null;
      if (!quiet) { const b = ctx.box(), r = b && b.querySelector('.tg'); if (r) r.remove(); }
    }
    function leave() {
      if (!S) return;
      if (host) ctx.send({ t: 'tg', k: 'end', id: S.id });
      else { no = S.id; if (mine() >= 0) ctx.send({ t: 'tg', k: 'bye', id: S.id, p: ctx.id }); }
      stop(); ctx.state(null);
    }

    /* Did seat i win, alone or with its team mate? */
    const won = i => !!(S.rank && S.rank[0] && (S.rank[0].i === i || (S.team && S.rank[1] && S.rank[1].i === i)));
    /* ---- the new state lands: sound, feel, then the picture ---- */
    function took() {
      const e = S.ev || {}, me = mine(), fresh1 = seenEv !== S.v;
      seenEv = S.v;
      turnEnd = S.due ? Date.now() + S.due : 0;
      if (fresh1 && e.late >= 0 && S.seats[e.late]) { const i = e.late; if (i === me) { ctx.sound('wrong'); ctx.feel([30, 50, 30]); } setTimeout(() => { if (S && S.ph === 'play') rxShow({ i, to: -1, r: '\u23F0', say: 'Time\u2019s up' }); }, 80); }
      if (fresh1 && (me >= 0 || S.ph === 'lobby')) {
        const my = S.turn === me && S.ph === 'play';
        if (e.e === 'open' || e.e === 'join') ctx.sound('join', S.seats.length);
        else if (e.e === 'seat') ctx.sound('swap');
        else if (e.e === 'ask') { if (S.ask && S.ask.b === ctx.id) { ctx.sound('turn'); ctx.feel([20, 60, 20]); } }
        else if (e.e === 'stay') { if (e.a === ctx.id) ctx.toast(nm(seatOf(e.b)) + ' stays there'); }
        else if (e.e === 'start') ctx.sound('start');
        else if (e.e === 'roll') { ctx.sound('deal'); ctx.feel(e.no ? [20, 40, 20] : 18); }
        else if (e.e === 'move' && e.hit && e.hit.length) setTimeout(() => { ctx.sound(e.hit.some(x => x[0] === me) ? 'wrong' : 'buzz'); ctx.feel([30, 40, 50]); }, (e.to - Math.max(0, e.from)) * 120 + 60);
        else if (e.e === 'again') { ctx.sound(e.why === 'six' ? 'win' : 'right'); }
        else if (still()) {
          /* Nothing flies here: the sound comes now (else `moves` plays it). */
          if (e.e === 'deal') ctx.sound('riffle');
          else if (e.e === 'draw') ctx.sound('slide');
          else if (e.e === 'drop' || e.e === 'add') ctx.sound('slap');
          else if (e.e === 'swap') ctx.sound('swap');
          else if (e.e === 'down') { ctx.sound('right', 2); if (!e.x) ctx.toast(e.s === me ? 'You\u2019re down! Now empty your hand' : nm(e.s) + ' laid down'); }
        }
        if (e.e === 'jdeal') { ctx.sound('riffle'); sel = -1; }
        if (e.e === 'turn' && my && S.g === 'jak') ctx.sound('turn');
        if (e.e === 'deal' || e.e === 'jdeal') ctx.feel([10, 50, 10, 50, 10]);
        if (e.e === 'sum') ctx.sound(e.s === me ? 'first' : 'up');
        else if (e.e === 'pick') ctx.sound('card');
        else if (e.e === 'talk') ctx.sound('start');
        else if (e.e === 'hint') ctx.sound('tick', 5);
        else if (e.e === 'try') { ctx.sound(e.s === me ? 'wrong' : 'lock'); if (e.s === me) ctx.feel([20, 40, 20]); }
        else if (e.e === 'shown') ctx.sound(e.s >= 0 ? 'right' : 'wrong', 3);
        else if (e.e === 'over') { const w = won(me); ctx.sound(w ? 'first' : 'second'); if (w) { ctx.feel([30, 60, 30, 60, 90]); setTimeout(ctx.confetti, 60); } }
        if (my && (e.e === 'turn' || e.e === 'drop' || e.e === 'pick' || e.e === 'start')) ctx.feel([18, 60, 18]);
        if (S.g === 'carioca' && S.h && S.h[ctx.id]) {
          const h = S.h[ctx.id];
          if (e.e === 'deal') { if (drag) drag.off(); order = []; sel = -1; bag = []; pre = []; fresh = -1; arr = false; putAt = -1; gone = null; joke = null; }
          if (gone && !h.includes(gone.c)) gone = null;
          if (e.e === 'draw' && e.s === me) fresh = h.find(c => !order.includes(c));
          else if (e.e === 'drop' && e.s === me) fresh = -1;
          if (!h.includes(sel)) sel = -1;
        }
      }
      draw();
    }

    /* ================= the pictures ================= */
    /* The avatar each one made, in the colour they play with here. */
    function face(i, badge, on) { const s = S.seats[i], f = el('span', 'tg-face' + (on ? ' on' : '') + (on === 'beat' ? ' beat' : '') + (s.away ? ' off' : '') + ((talkTill[i] || 0) > Date.now() ? ' talking' : ''), s.av ? null : s.bot ? '\u{1F916}' : [...s.n][0].toUpperCase()); f.dataset.seat = i; if (s.av) { const a = el('span', 'tg-av'); ctx.face(a, s.av, s.n); f.append(a); f.classList.add('drawn'); } f.style.setProperty('--pc', colour(i)); f.title = nm(i); if (badge != null) f.append(el('i', '', badge));
      const it = itSeen(s);
      if (it) { f.append(ctx.thing.draw(it, colour(i))); f.classList.add('has'); }
      /* In a game my own face opens my things. */
      if (i === mine() && S.ph === 'play') { f.classList.add('me'); f.setAttribute('role', 'button'); f.tabIndex = 0; f.setAttribute('aria-label', 'You: pick a thing'); f.onclick = e => { e.stopPropagation(); itemPick(); }; f.oncontextmenu = e => { e.preventDefault(); itemPick(); }; f.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); itemPick(); } }; }
      return f;
    }
    /* The thing beside each (src/app/25c-things.js): mine is my status in the whole app,
       a computer's is changed here by the host. */
    function itSeen(s) { return ctx.thing.seen(s.it, !s.av || s.av.k === 'face'); }
    function itemPick(s) {
      ctx.feel(8);
      if (!s) return ctx.thing.pick({ color: colour(Math.max(0, mine())) });
      ctx.thing.pick({ title: s.n, color: colour(S.seats.indexOf(s)), face: s.av.k === 'face', now: () => s.it, set: v => { s.it = v; keepBot(s); if (S && S.seats.includes(s)) push(null); } });
    }
    /* Mine changed, or what this phone may see did (`all`). */
    function thing(v, all) {
      if (!S) return;
      const k = mine();
      if (k >= 0 && (S.seats[k].it || '') !== v) { if (host) { S.seats[k].it = v; return push(null); } ctx.send({ t: 'tg', k: 'it', id: S.id, p: ctx.id, it: v }); }
      if (all) { const r = ctx.box() && ctx.box().querySelector('.tg'); if (r) r.dataset.key = ''; draw(); }
    }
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
    function top(title, faces) { const t = el('div', 'tg-top'); t.append(el('b', '', title)); (faces || []).forEach(f => t.append(f)); if (S && S.ph === 'play' && S.seats.some(s => s.bot)) t.append(hushKey()); t.append(closer()); return t; }
    /* The computers' emoji, lines and sounds, off or on in one tap (owner, 30 December). This phone's own choice, kept. */
    const hushed = () => ctx.pref('girgir-bot-hush', '') === 'on';
    function hushKey() {
      const b = el('button', 'tg-x tg-hk', null, () => {
        const on = !hushed();
        ctx.set('girgir-bot-hush', on ? 'on' : ''); ctx.feel(8); paint();
        if (on && layer) { layer.remove(); layer = null; document.querySelectorAll('.tg-face.talking').forEach(n => n.classList.remove('talking')); }
        ctx.toast(on ? 'Computers are quiet' : 'Computers react again');
      });
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M9 8.6v.1M15 8.6v.1M8.6 11.6q3.4 2.8 6.8 0"/><path class="no" d="M3 22 21 2"/></svg>';
      const paint = () => { const q = hushed(); b.classList.toggle('off', q); b.setAttribute('aria-label', 'Reactions from the computers'); b.setAttribute('aria-pressed', String(!q)); };
      paint();
      return b;
    }
    function how(g) { const h = el('div', 'tg-how'); GAMES[g].how.forEach(x => { const d = el('div'); d.append(el('i', '', x[0]), el('span', '', x[1])); h.append(d); }); return h; }
    function timeBar(all) {
      const b = el('div', 'tg-time'), i = el('i'); b.append(i);
      const paint = () => { if (!b.isConnected && b.dataset.on) return clearInterval(tickT); b.dataset.on = 1; i.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (endAt - Date.now()) / all)) + ')'; };
      clearInterval(tickT); setTimeout(paint, 0); tickT = setInterval(paint, 250);
      return b;
    }

    /* Which deck: a small one on a key opens them all. Mine only, kept on this phone. */
    let deckOpen = false, mbOpen = false;
    /* Which marble: mine is kept on this phone and goes with my seat (`mb`). Who chose none
       has their colour's own, or the next free one if someone took that. */
    const mbOk = v => (MARBLES[v] ? v : ''), mbMine = () => mbOk(ctx.pref('girgir-marble', ''));
    function mbOf() {
      const used = S.seats.map(s => mbOk(s.mb)), out = used.slice();
      out.forEach((v, i) => { if (v) return; const own = MB_IDS[S.col[i]]; const f = used.includes(own) ? MB_IDS.slice(4).concat(MB_IDS).find(x => !used.includes(x)) || own : own; out[i] = f; used.push(f); });
      return out;
    }
    const mbCol = () => { const i = S && S.g === 'jak' ? mine() : -1; return i < 0 ? 0 : (S.col || lSeats(S.seats.length))[i] || 0; };
    const mbNow = () => mbMine() || MB_IDS[mbCol()];
    function mbKey(go) { const b = el('button', 'tg-b tg-db', null, () => { ctx.feel(8); mbOpen = true; go(); }); b.append(mbMake(el('i', 'tg-mk'), mbCol(), mbNow()), el('span', '', 'Marble')); b.setAttribute('aria-label', 'Choose your marble, now ' + MARBLES[mbNow()][0]); return b; }
    function mbPage(w, go) {
      const m = el('div', 'tg-mid'), g = el('div', 'tg-mbs'), row = el('div', 'tg-row'), now = mbNow();
      MB_IDS.forEach(id => {
        const v = mbMake(el('i'), mbCol(), id), b = el('button', '', null, () => {
          ctx.set('girgir-marble', id); ctx.feel(10); ctx.sound('set');
          [...g.children].forEach(n => n.setAttribute('aria-pressed', String(n === b)));
          /* It rolls once round. */
          if (!still()) { v.querySelector('.tg-gi').animate([{ transform: 'rotate3d(-.35,1,0,0deg)' }, { transform: 'rotate3d(-.35,1,0,360deg)' }], { duration: 760, easing: 'cubic-bezier(.3,.1,.3,1)' }); v.animate([{ translate: '0 0' }, { translate: '0 -9px', offset: 0.35 }, { translate: '0 0', offset: 0.7 }, { translate: '0 -2px', offset: 0.83 }, { translate: '0 0' }], { duration: 520 }); }
          const k = S ? mine() : -1;
          if (k >= 0 && S.seats[k].mb !== id) { if (host) { S.seats[k].mb = id; setTimeout(() => { if (S && host) push(null); }, still() ? 0 : 780); } else ctx.send({ t: 'tg', k: 'mb', id: S.id, p: ctx.id, mb: id }); }
        });
        b.append(v, el('b', '', MARBLES[id][0])); b.setAttribute('aria-pressed', String(id === now)); g.append(b);
      });
      m.append(g); row.append(el('button', 'tg-b go wide', 'Done', () => { mbOpen = false; ctx.feel(10); go(); })); w.append(m, row);
    }
    const G_CARDS = g => g === 'jak' || g === 'carioca';
    const deckId = () => { const d = ctx.pref('girgir-deck', ''); return D_LOOK[d] ? d : 'classic'; };
    const twoCards = big => { const p = el('span', big ? '' : 'tg-dk2'); p.append(el('span', 'tg-c back'), card(13)); return p; };
    function deckKey(go) { const b = el('button', 'tg-b tg-db', null, () => { ctx.feel(8); deckOpen = true; go(); }); b.append(twoCards(), el('span', '', 'Deck')); b.setAttribute('aria-label', 'Choose a deck, now ' + DECKS.find(d => d[0] === deckId())[1]); return b; }
    function deckPage(w, go) {
      const m = el('div', 'tg-mid'), g = el('div', 'tg-decks'), row = el('div', 'tg-row');
      DECKS.forEach(([id, name]) => {
        const b = el('button', '', null, () => { ctx.set('girgir-deck', id); ctx.feel(10); ctx.sound('flip'); deckDress(ctx.box(), id); [...g.children].forEach(n => { n.setAttribute('aria-pressed', String(n === b)); n.querySelector('.back').classList.toggle('live', n === b); }); });
        const p = twoCards(true); deckDress(b, id); b.append(p, el('b', '', name));
        b.setAttribute('aria-pressed', String(id === deckId())); p.firstChild.classList.toggle('live', id === deckId()); g.append(b);
      });
      m.append(g); row.append(el('button', 'tg-b go wide', 'Done', () => { deckOpen = false; ctx.feel(10); go(); })); w.append(m, row);
    }

    /* The setup page of one of these games (the row of games is above it). */
    const G_BOTS = g => GAMES[g].bots;
    function setup(box, g) {
      const o = GAMES[g], w = el('div', 'tg'), m = el('div', 'tg-mid');
      if (G_CARDS(g)) { deckDress(ctx.box(), deckId()); if (deckOpen) { box.append(w); return deckPage(w, ctx.redraw); } if (mbOpen && g === 'jak') { box.append(w); return mbPage(w, ctx.redraw); } }
      m.append(g === 'carioca' ? demo() : g === 'jak' ? jGuide() : how(g));
      w.append(m);
      const row = el('div', 'tg-row' + (g === 'jak' ? ' tg-jo' : g === 'carioca' ? ' tg-ca' : '')), p = ctx.pref('girgir-tables', {}) || {};
      const opt = (label, ch) => row.append(el('button', 'tg-b', label, () => { ctx.set('girgir-tables', Object.assign({}, p, ch)); ctx.feel(6); ctx.redraw(); }));
      const sw = (label, what, on, ch) => { opt(label, ch); const b = row.lastChild; b.classList.add('tg-sw'); b.append(el('i')); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', label + ': ' + what); };
      if (g === 'ludo') opt(p.ln === 4 ? '4 pieces \u00b7 long' : '2 pieces \u00b7 quick', { ln: p.ln === 4 ? 2 : 4 });
      if (g === 'jak') { opt(p.jn === 4 ? '4 marbles \u00b7 long' : '2 marbles \u00b7 quick', { jn: p.jn === 4 ? 2 : 4 }); opt(p.jt === 0 ? 'Each alone' : '\u{1F91D} Teams of two', { jt: p.jt === 0 ? 1 : 0 }); }
      if (g === 'carioca') opt(p.cr === 7 ? '7 rounds \u00b7 long' : '3 rounds \u00b7 quick', { cr: p.cr === 7 ? 3 : 7 });
      if (g === 'carioca') { sw('Extra groups', 'New trios and runs after laying down', p.cx === 1, { cx: p.cx === 1 ? 0 : 1 }); sw('Swap jokers', 'A real card takes a joker\u2019s place in a run', p.cj !== 0, { cj: p.cj === 0 ? 1 : 0 }); }
      if (g === 'carioca') row.firstChild.after(timerKey(g, ctx.redraw), deckKey(ctx.redraw));
      else { if (T_SECS[g]) row.append(timerKey(g, ctx.redraw)); if (G_CARDS(g)) row.append(deckKey(ctx.redraw)); if (g === 'jak') row.append(mbKey(ctx.redraw)); }
      const o1 = nearBy(g), go = o1 ? joinKey(o1) : el('button', 'tg-b go wide', G_BOTS(g) && !ctx.linked() ? '\u25B6 Play with computers' : '\u25B6 Open the table', () => { ctx.feel(20); open(g); });
      row.append(go);
      w.append(row);
      box.append(w);
    }

    /* What was just done, in a few words. */
    const cName2 = c => (cJoker(c) ? 'a joker' : 'the ' + RANK[cRank(c)] + SUIT[cSuit(c)]);
    function last() {
      const e = S.ev || {}, i = e.s;
      if (S.g === 'carioca' && e.e === 'drop' && i !== mine() && S.seats[i] && S.pile && S.pile.length) return nm(i) + ' dropped ' + cName2(S.pile[S.pile.length - 1]);
      return { ludo: 'Roll the dice', carioca: 'Take a card', jak: 'Play a card', word: S.st === 'talk' ? 'Guess their word' : 'Pick a word' }[S.g];
    }
    /* A table in this call that has a free seat, when I sit at none. */
    function invite() { const o = !S && nearBy(''); return o ? { id: o.s.id, g: o.s.g, who: whose(o.s), name: GAMES[o.s.g].full || GAMES[o.s.g].name } : null; }
    /* Whose turn, for the tab on the other screens. */
    function turn() {
      const me = S ? mine() : -1;
      if (!S || S.ph === 'over' || lost || (!host && me < 0)) return null;
      const o = (t, on) => ({ g: S.g, t, me: !!on, say: last() }), my = S.turn === me;
      if (S.ph === 'lobby') return o('Getting ready');
      if (S.st === 'sum' || S.st === 'shown') return o('Next round');
      if (S.g === 'word' && S.st === 'talk') return my ? o('They guess') : o('Guess now', me >= 0);
      return my && (S.g === 'ludo' || S.st !== 'wait') ? o('Your turn', true) : o(my ? G().name : nm(S.turn) + '\u2019s turn');
    }
    function draw() {
      if (ctx.pill) ctx.pill();
      const box = ctx.box();
      if (!box || !S) return;
      /* A card is under a finger: the picture waits for it to be let go. */
      if (!drag && press && press.isConnected && S.g === 'carioca' && S.ph === 'play' && S.st !== 'sum' && !lost) { owed = true; return; }
      if (drag) { if (drag.r.isConnected && S.g === 'carioca' && S.ph === 'play' && S.st !== 'sum' && !lost) { owed = true; return; } drag.off(); }
      /* Cards are in the air: the next picture waits until they land. */
      if (air.length) { if (!document.hidden && S.g === 'carioca' && S.ph === 'play' && !lost && air[0].r.isConnected) { late = true; return; } flush(); }
      late = false;
      box.dataset.ph = 'tg';
      box.style.setProperty('--gc', G().c);
      if (G_CARDS(S.g)) deckDress(box, deckId());
      let r = box.querySelector(':scope > .tg');
      const still = S.g === 'word' && S.ph === 'play' && S.st === 'talk' && mine() >= 0; /* changes in place, so a keyboard stays open */
      const live = (S.g === 'ludo' || S.g === 'jak') && S.ph === 'play'; /* changes in place */
      const key = S.id + S.ph + (live ? (S.g === 'jak' ? mbOf().join() : '') : still ? 'talk' + S.n : S.v) + lost;
      if (r && still && box.children.length === 1 && r.dataset.key === key && r._word) return r._word();
      if (r && box.children.length === 1 && r.dataset.key === key && live && !lost && r._ludo) return r._ludo();
      /* Someone is typing their own word: leave the page alone. */
      const typing = r && r.querySelector('.tg-in');
      if (typing && document.activeElement === typing && S.st === 'pick' && S.ph === 'play') return;
      if (r && r._edit && S.ph === 'lobby' && document.activeElement === r._edit) return;
      /* Taken away while typing, a box never says so: let the keyboard go first. */
      if (document.activeElement && document.activeElement.tagName === 'INPUT' && box.contains(document.activeElement)) document.activeElement.blur();
      const was = r && r._pic && r.dataset.key && !lost ? look(r._pic) : null;
      if (layer && layer.dataset.p !== S.ph + edit) { layer.textContent = ''; layer.dataset.p = S.ph + edit; }
      box.textContent = '';
      r = el('div', 'tg'); r.dataset.key = key;
      box.append(r);
      if (lost) {
        const m = el('div', 'tg-mid'); m.append(el('div', 'tg-ic', '\u{1F4F4}'), el('div', 'tg-big', 'The host\u2019s phone went quiet'), el('p', 'tg-say', 'It goes on by itself if they come back.')); r.append(top(G().full), m); return;
      }
      if (S.ph === 'lobby') return lobby(r);
      if (S.ph === 'over' || !jHelp) deckOpen = mbOpen = false;
      if (S.ph === 'over') return over(r);
      if (mine() < 0) { const m = el('div', 'tg-mid'); m.append(el('div', 'tg-ic', G().icon), el('p', 'tg-say', 'They started without you. You can join the next one.')); r.append(top(G().full), m); return; }
      if (S.g === 'ludo') ludo(r); else if (S.g === 'jak') jak(r); else if (S.g === 'carioca') { carioca(r); moves(was, r); } else word(r);
    }
    function lobby(r) {
      const m = el('div', 'tg-mid'), row = el('div', 'tg-row'), hostSeat = S.seats.findIndex(s => s.id === S.by), max = G().max;
      r.append(top(G().icon + ' ' + G().full));
      if (host && edit) { const i = S.seats.findIndex(s => s.id === edit); if (i >= 0) return editor(r, i); edit = ''; }
      const again = () => { r.dataset.key = ''; draw(); };
      if (deckOpen && G_CARDS(S.g)) return deckPage(r, again);
      if (mbOpen && S.g === 'jak') return mbPage(r, again);
      if (host && T_SECS[S.g]) row.append(timerKey(S.g, () => { S.opt.s = secsOf(S.g); push(null); }));
      if (G_CARDS(S.g)) row.append(deckKey(again));
      if (S.g === 'jak' && mine() >= 0) row.append(mbKey(again));
      /* The seats: people, computers (the host taps one to change it), and room for more. */
      const teams = S.g === 'jak' && S.opt.t && S.seats.length === 4, who = teams ? sides() : el('div', 'tg-seats');
      if (!teams) S.seats.forEach((s, i) => who.append(seat(i, false)));
      if (host && G().bots) for (let i = S.seats.length; i < max; i++) {
        const c = el('button', 'tg-seat free', null, () => { ctx.feel(10); addBot(); push({ e: 'join' }); });
        c.append(el('span', 'tg-face', '+'), el('b', '', 'Add')); c.setAttribute('aria-label', 'Add a computer'); who.append(c);
      }
      const said1 = S.ask && askSay(), mineAsk = said1 && S.ask.b === ctx.id, ask = mineAsk ? null : said1;
      if (host) {
        m.append(who);
        const join = ctx.linked() && S.seats.filter(s => !s.bot).length < max ? (teams ? 'Others can take a seat' : 'Others can tap Join') : '';
        if (ask) m.append(ask);
        else if (join && (teams || S.seats.length < max)) m.append(el('p', 'tg-say', join));
        const go = el('button', 'tg-b go wide', '\u25B6 Start', () => { ctx.feel(20); begin(); });
        go.disabled = S.seats.length < G().min; row.append(go);
      } else {
        const inn = mine() >= 0, full = S.seats.filter(s => !s.bot).length >= max;
        if (!mineAsk) m.append(el('div', 'tg-big', inn ? 'You\u2019re in!' : teams && !full ? 'Pick a seat' : nm(hostSeat) + ' wants to play')); m.append(who, ask || (teams && !inn && !full) ? ask || '' : S.g === 'carioca' && !inn && !full ? '' : el('p', 'tg-say', inn ? 'Waiting for ' + nm(hostSeat) + ' to start' + (S.g === 'carioca' ? (extras() ? ' \u00b7 extra groups on' : '') + (S.opt.j === 0 ? ' \u00b7 no joker swaps' : '') : '') : full ? 'The table is full' : G().how[0][1]));
        if (secs()) m.append(el('p', 'tg-say', secsSay(secs())));
        if (!inn && !full && !teams) row.append(el('button', 'tg-b go wide', '\u{1F44B} Join', () => { ctx.feel(20); seatTake(-1); }));
      }
      if (S.g === 'carioca') m.append(demo());
      /* Somebody asks for my seat: that comes first, in place of the keys. */
      if (mineAsk) row.replaceChildren(said1);
      r.append(m, row);
      if (S.g === 'jak') {
        const g = jGuide(); m.append(g); if (m.scrollHeight > m.clientHeight + 1) g.remove();
      }
      slide(who);
    }
    /* ---- the seats (owner, 30 December: "slots with options next to them, take slot,
       leave slot"). Each seat says what may be done with it: a computer's is taken at
       once, a person's is asked for (`S.ask`), your own is left. ---- */
    function seatTake(to) {
      if (to >= 0 && host) return seatMove(ctx.id, to, S.seats[to].id);
      ctx.send(mine() >= 0 ? { t: 'tg', k: 'seat', id: S.id, p: ctx.id, to, w: S.seats[to].id } : { t: 'tg', k: 'join', id: S.id, p: ctx.id, to, n: ctx.me(), av: ctx.av(), it: ctx.thing.mine(), mb: mbMine() });
    }
    /* The host's side. `w`: who sat there when it was tapped; anyone else by now, nothing happens. */
    function seatMove(p, to, w) {
      const i = seatOf(p), o = S.seats[to];
      if (S.ph !== 'lobby' || i < 0 || !o || o.id !== w || i === to) return;
      if (o.bot || o.away) return seatSwap(i, to);
      if (S.ask) return S.ask.a === p && S.ask.b === w ? askEnd() : undefined;
      S.ask = { a: p, b: w };
      clearTimeout(askT); askT = setTimeout(() => { if (S && host && S.ask) askEnd(); }, 15000);
      push({ e: 'ask' });
    }
    function seatSwap(i, k) { const x = S.seats[i]; S.seats[i] = S.seats[k]; S.seats[k] = x; clearTimeout(askT); delete S.ask; push({ e: 'seat' }); }
    function askEnd(no) { clearTimeout(askT); const a = S.ask; delete S.ask; push(no ? { e: 'stay', a: a.a, b: a.b } : null); }
    function askAnswer(p, yes) {
      if (S.ph !== 'lobby' || !S.ask || S.ask.b !== p) return;
      const i = seatOf(S.ask.a), k = seatOf(p);
      if (yes && i >= 0 && k >= 0) seatSwap(i, k); else askEnd(true);
    }
    function askSay() {
      const a = seatOf(S.ask.a), b = seatOf(S.ask.b), me = mine();
      if (a < 0 || b < 0) return null;
      if (me !== b) return el('p', 'tg-say', me === a ? 'Asking ' + nm(b) + ' to swap' : nm(a) + ' asks ' + nm(b) + ' to swap');
      const w = el('div', 'tg-ask'), say = yes => () => { ctx.feel(12); if (host) askAnswer(ctx.id, yes); else ctx.send({ t: 'tg', k: 'seatok', id: S.id, p: ctx.id, y: yes ? 1 : 0 }); };
      w.setAttribute('role', 'alert');
      w.append(el('b', '', nm(a) + ' wants to swap seats with you'), el('button', 'tg-b', 'Stay', say(false)), el('button', 'tg-b go', 'Swap', say(true)));
      return w;
    }
    /* One seat: who sits there, and its one key. */
    function seat(i, teams) {
      const s = S.seats[i], me = mine(), own = i === me, mate = teams && me >= 0 && !own && me % 2 === i % 2, a = S.ask;
      const c = el('div', 'tg-seat' + (own ? ' own' : '') + (a && (a.a === s.id || a.b === s.id) ? ' asked' : ''));
      c.dataset.id = s.id;
      c.append(face(i), el('b', '', nm(i)));
      let k = null, say = '';
      if (own) { if (!host) k = ['Leave', 'Leave this seat', () => ctx.send({ t: 'tg', k: 'bye', id: S.id, p: ctx.id })]; else if (teams) say = 'Host'; }
      else if (mate) say = 'Partner';
      else if (s.bot && (teams || me < 0)) k = ['Take', 'Take ' + s.n + '\u2019s seat', () => seatTake(i)];
      else if (teams && me >= 0) {
        if (a && a.a === ctx.id && a.b === s.id) k = ['Cancel', 'Stop asking ' + s.n, () => seatTake(i)];
        else if (!a) k = ['Swap', 'Ask ' + s.n + ' to swap seats', () => seatTake(i)];
      } else if (teams && s.id === S.by) say = 'Host';
      if (k) { const b = el('button', 'tg-sk' + (own || k[0] === 'Cancel' ? ' out' : ''), k[0], () => { ctx.feel(12); k[2](); }); b.setAttribute('aria-label', k[1]); c.append(b); }
      else if (say || teams) c.append(el('span', 'tg-sk no', say));
      if (own || (host && s.bot)) { const e = el('button', 'tg-pen', null, () => { if (own) return itemPick(); ctx.feel(8); edit = s.id; draw(); }); e.append(el('em', '', '\u270E')); e.setAttribute('aria-label', own ? 'You: pick a thing' : 'Change ' + s.n); c.append(e); }
      return c;
    }
    /* Two against two: the first plays with the third, sitting opposite. */
    function sides() {
      const w = el('div', 'tg-sides'), me = mine();
      [0, 1].forEach(t => {
        const b = el('div', 'tg-sd' + (me >= 0 && me % 2 === t ? ' us' : '')), l = el('div');
        b.setAttribute('role', 'group');
        b.append(el('span', '', me < 0 ? 'Team ' + (t + 1) : me % 2 === t ? 'Your team' : 'Other team'), l);
        [t, t + 2].forEach(i => l.append(seat(i, true)));
        w.append(b);
        if (!t) w.append(el('i', '', 'vs'));
      });
      return w;
    }
    /* Whoever changed seats walks over to the new one. */
    function slide(w) {
      const was = spots; spots = new Map();
      w.querySelectorAll('.tg-seat[data-id]').forEach(c => {
        const f = c.querySelector('.tg-face'), n = f.getBoundingClientRect(), o = was && was.get(c.dataset.id), x = o ? o[0] - n.left : 0, y = o ? o[1] - n.top : 0;
        spots.set(c.dataset.id, [n.left, n.top]);
        if (was && !still() && (!o || Math.abs(x) + Math.abs(y) > 8)) { f.style.zIndex = 5; f.animate(o ? [{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'translate(' + x / 2 + 'px,' + (y / 2 - 26) + 'px) scale(1.18)', offset: .5 }, { transform: 'none' }] : [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: .7 }, { transform: 'none' }], { duration: o ? 460 : 300, easing: 'cubic-bezier(.3,.7,.3,1)' }).onfinish = () => { f.style.zIndex = ''; }; }
      });
    }
    /* One computer: its face, name and temper. */
    function editor(r, i) {
      const s = S.seats[i], m = el('div', 'tg-mid tg-edit'), row = el('div', 'tg-row'), big = face(i), inp = el('input', 'tg-in');
      const same = () => { inp.blur(); keepBot(s); ctx.feel(8); draw(); };
      big.classList.add('big');
      inp.maxLength = 14; inp.value = s.n; inp.dir = 'auto'; inp.setAttribute('aria-label', 'Name'); inp.autocomplete = 'off'; inp.enterKeyHint = 'done';
      const name = () => { s.n = ctx.clean(inp.value).slice(0, 14) || BOTS[s.k].n; keepBot(s); };
      inp.oninput = name;
      inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); };
      const faces = el('div', 'tg-faces'), pick = av => { s.av = ctx.avClean(av); same(); }, key = a => JSON.stringify(ctx.avClean(a));
      FACES.forEach((a, k) => { const b = el('button', 'tg-fb', null, () => pick(a)), v = el('span', 'tg-av'); ctx.face(v, ctx.avClean(a), s.n); b.append(v); b.style.setProperty('--pc', colour(i)); b.setAttribute('aria-pressed', String(key(a) === key(s.av))); b.setAttribute('aria-label', 'Face ' + (k + 1)); faces.append(b); });
      const any = el('button', 'tg-fb any', '\u{1F3B2}', () => pick(rnd(4) ? { k: 'face', e: rnd(6), a: rnd(9) } : { k: 'emoji', t: ctx.emoji(), p: rnd(5) }));
      any.setAttribute('aria-label', 'Surprise me'); faces.append(any);
      const temp = el('div', 'tg-temps');
      Object.keys(TEMPERS).forEach(t => { const b = el('button', 'tg-b', null, () => { s.m = t; same(); const l = TALK[t].hi[0], e = [...l][0]; setTimeout(() => rxShow({ i, to: -1, r: e, say: l.slice(e.length) }), 60); }); b.append(el('i', '', TEMPERS[t][0]), el('span', '', TEMPERS[t][1])); b.setAttribute('aria-pressed', String(s.m === t)); temp.append(b); });
      const thing = el('button', 'tg-thing', null, () => { name(); inp.blur(); itemPick(s); }), has = itSeen(s), nr = el('div', 'tg-nr');
      if (has) thing.append(ctx.thing.draw(has, colour(i), true)); else thing.append(el('span', '', '+'));
      thing.setAttribute('aria-label', 'A thing beside ' + s.n + (has ? ': ' + ctx.thing.name(has) : ''));
      nr.append(inp, thing);
      m.append(big, nr, faces, temp);
      row.append(el('button', 'tg-b', 'Remove', () => { edit = ''; S.seats.splice(i, 1); push(null); }), el('button', 'tg-b go', 'Done', () => { name(); inp.blur(); edit = ''; ctx.feel(10); push(null); }));
      r.append(m, row);
      r._edit = inp;
    }
    function over(r) {
      const m = el('div', 'tg-mid'), l = el('div', 'tg-list'), row = el('div', 'tg-row'), me = mine();
      (S.rank || []).forEach((x, k) => { if (!S.seats[x.i]) return; const d = el('div', won(x.i) ? 'w' : ''); d.append(face(x.i), el('span', '', (['\u{1F947} ', '\u{1F948} ', '\u{1F949} '][x.m == null ? k : x.m] || '') + nm(x.i)), el('em', '', x.t)); l.append(d); });
      const w = S.rank && S.rank[0] ? S.rank[0].i : -1;
      m.append(el('div', 'tg-big', won(me) ? 'You win! \u{1F389}' : S.team && S.rank[1] ? nm(w) + ' and ' + nm(S.rank[1].i) + ' win! \u{1F389}' : nm(w) + ' wins! \u{1F389}'), l);
      if (host) row.append(el('button', 'tg-b go wide', '\u21BB Play again', () => {
        const keep = S.seats.filter(s => !s.away).map(s => ({ id: s.id, n: s.n, bot: s.bot, av: s.av, it: s.it, mb: s.mb, m: s.m, k: s.k })), g = S.g, id = S.id;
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
        hurry(['roll', 'move'].includes(S.st) ? pl.children[S.turn] : null, my);
        const d = S.die || 5, on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[d];
        [...die.children].forEach((x, i) => { x.style.visibility = on.includes(i) ? '' : 'hidden'; });
        const can = my && S.st === 'roll';
        die.disabled = !can; die.style.setProperty('--pc', colour(S.turn));
        die.classList.toggle('mine', can);
        die.setAttribute('aria-label', can ? 'Roll the dice' : 'The dice: ' + d);
        if (e.e === 'roll' && shown !== S.v) { die.classList.remove('mine', 'roll'); void die.offsetWidth; die.classList.add('roll'); }
        const who = my ? 'You' : nm(S.turn);
        say.textContent = e.no === 'three' ? 'Three 6s: turn lost' : e.no === 'none' ? 'No move' : S.st === 'move' ? (my ? 'Tap a piece' : who + ' picks') : can ? (e.e === 'again' ? 'Roll again!' : 'Your roll') : '';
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
        const said = el('em', 'tg-as');
        press = r;
        /* Where it is now; again also when what the finger carries changed by itself. */
        let px = x0, py = y0;
        const see = () => {
          const dx = px - x0, dy = py - y0;
          to = o.at(px, py, { x: a.left + a.width / 2 + dx, y: a.top + a.height / 2 + dy });
          /* What it will be there, above the finger. */
          const as = to && to.as || '';
          if (as !== said.textContent) { said.textContent = as; if (as) { g.append(said); ctx.feel(6); } else said.remove(); }
        };
        const begin = held => {
          if (drag || !k.isConnected || !o.can()) return off(), false;
          const R = r.getBoundingClientRect();
          a = k.getBoundingClientRect();
          g = k.cloneNode(true);
          g.className = k.className.replace(/ (sel|lit|new|fits)\b/g, '') + ' held';
          g.setAttribute('aria-hidden', 'true');
          g.style.marginLeft = 0; g.style.left = a.left - R.left + 'px'; g.style.top = a.top - R.top + 'px';
          r.append(g);
          k.classList.add('lifted');
          me = drag = { r, off };
          ctx.feel(held ? 18 : 8);
          o.start(a, g, held, see);
          return true;
        };
        /* Held still: the card comes up, ready to gather its neighbours. */
        const wait = o.hold ? setTimeout(() => { if (!me && begin(true)) { g.style.transform = 'translateY(-12px) scale(1.12)'; see(); } }, 260) : 0;
        const move = ev => {
          if (ev.pointerId !== e.pointerId) return;
          const dx = ev.clientX - x0, dy = ev.clientY - y0;
          if (!me) {
            if (Math.hypot(dx, dy) < 9) return;
            clearTimeout(wait);
            if (!begin(false)) return;
          }
          ev.preventDefault();
          g.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.12) rotate(' + Math.max(-7, Math.min(7, dx / 14)) + 'deg)';
          px = ev.clientX; py = ev.clientY; see();
        };
        const up = ev => {
          if (ev.pointerId !== e.pointerId) return;
          /* A busy phone tells the last stretch only as the finger lifts. */
          if (ev.type === 'pointerup') move(ev);
          if (!me) { const o2 = owed; off(); if (o2) { owed = false; setTimeout(draw, 60); } return; }
          stopEars(); quiet = Date.now() + 400;
          const t = ev.type === 'pointerup' ? to : null, b = (t && t.el ? t.el : k).getBoundingClientRect();
          if (!t) o.at(-1e4, -1e4, { x: -1e4, y: -1e4 });
          const home = t && t.el ? b : k.getBoundingClientRect();
          g.style.transition = calm ? 'none' : 'transform .13s ease-out';
          g.style.transform = 'translate(' + (home.left + home.width / 2 - a.left - a.width / 2) + 'px,' + (home.top + home.height / 2 - a.top - a.height / 2) + 'px)';
          setTimeout(() => { if (drag !== me) return; const w = k.offsetWidth; off(); if (t) o.end(t, { x: home.left + home.width / 2, y: home.top + home.height / 2, w }); draw(); }, calm ? 0 : 130);
        };
        const stopEars = () => { clearTimeout(wait); press = null; removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
        const off = () => { stopEars(); if (g) g.remove(); k.classList.remove('lifted'); if (me && drag === me) { drag = null; owed = false; } };
        addEventListener('pointermove', move, { capture: true, passive: false });
        addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
      });
    }
    function carioca(r) {
      /* A touch while cards fly puts them all down at once. */
      r.addEventListener('pointerdown', () => { quiet = 0; if (air.length) { const l = late; flush(); if (l) { late = false; setTimeout(draw, 350); } } }, true);
      r.addEventListener('click', e => { if (Date.now() < quiet) { e.stopPropagation(); e.preventDefault(); } }, true);
      const me = mine(), all = ((S.h && S.h[ctx.id]) || []).filter(c => !gone || c !== gone.c), my = S.turn === me, down = S.down[me], live = my && S.st === 'play';
      if (!live || down) pre = [];
      pre = pre.filter(g => g.every(c => all.includes(c)));
      const hand = all.filter(c => !pre.some(g => g.includes(c)));
      bag = bag.filter(c => hand.includes(c));
      if (bag.length) sel = -1;
      if (bag.length === 1) { sel = bag[0]; bag = []; }
      /* Around the table (owner, 29 December): I sit at the bottom, one other across
         from me, two on the sides, three on the sides and across, in the order of play. */
      const N = S.seats.length, sideOf = i => { const k = (i - me + N) % N; return N === 2 ? 'top' : k === 1 ? 'left' : k === N - 1 ? 'right' : 'top'; };
      const title = (r.clientWidth > 340 ? 'Round ' : '') + (S.r + 1) + '/' + S.opt.r + ' \u00b7 ' + (down && S.st !== 'sum' ? hand.length + (hand.length === 1 ? ' card to go' : ' cards to go') : cName(S.r));
      const small = N > 2 && r.clientHeight < 330 && r.clientWidth < 400, others = S.seats.map((s, i) => (i === me ? null : opp(i, sideOf(i) === 'top' && !small ? 5 : 3))).filter(Boolean), seat = w => others[S.seats.map((s, i) => i).filter(i => i !== me).findIndex(i => sideOf(i) === w)], across = seat('top'), row = small ? [seat('left'), across, seat('right')].filter(Boolean) : across ? [across] : [], head = top(title, r.clientHeight < 430 ? row : []);
      head.classList.add('cards');
      if (me >= 0) head.prepend(face(me, null, my && S.st !== 'sum' ? 'beat' : ''));
      r.append(head);
      /* No room beside the title: a row of their own. */
      const ti = head.querySelector('b');
      if (row.length && (!row[0].isConnected || ti.scrollWidth > ti.clientWidth)) { const w = el('div', 'tg-opps'); w.append(...row); r.append(w); }
      hurry(my ? head.firstChild : others[(S.turn > me ? S.turn - 1 : S.turn)] && others[S.turn > me ? S.turn - 1 : S.turn].firstChild, my);
      if (S.st === 'sum') {
        const m = el('div', 'tg-mid'), l = el('div', 'tg-list' + (r.clientWidth > 560 ? ' wide' : ''));
        S.seats.map((s, i) => i).sort((a, b) => S.seats[a].p - S.seats[b].p).forEach(i => { const d = el('div', i === S.won ? 'w' : ''); const h = S.show && S.show[i], em = el('em', '', (S.got[i] ? '+' + S.got[i] : '0') + '  =  ' + S.seats[i].p); d.append(face(i), el('span', '', nm(i))); if (h && h.length) { const w = el('i', 'tg-show'); h.slice().sort((a, b) => cPts(b) - cPts(a)).forEach(c => w.append(card(c))); const cw = r.clientWidth > 560 ? 28 : 20; w.style.setProperty('--sw', cw + 'px'); w.style.setProperty('--st', -cw + Math.max(6, Math.min(cw * .75, Math.min(r.clientWidth * .3, 230) / h.length)) + 'px'); d.append(w); } d.append(em); d._n = S.got[i]; d._p = S.seats[i].p; d._em = em; l.append(d); });
        m.append(el('div', 'tg-big', S.won < 0 ? 'No cards left' : nm(S.won) + (S.won === me ? ' win the round! \u{1F389}' : ' wins the round')), l, el('p', 'tg-say', 'Fewest points wins'));
        r.append(m, timeBar(14000));
        r._sum = l;
        if (host) { const w = el('div', 'tg-row'); w.append(el('button', 'tg-b go wide', S.r + 1 >= S.opt.r ? 'See who won' : 'Next: ' + cName(S.r + 1), () => act({ a: 'next' }))); r.append(w); }
        return;
      }
      /* My cards keep the order I see; a new one joins at the end until sorted. */
      order = order.filter(c => hand.includes(c)).concat(hand.filter(c => !order.includes(c)));
      const key = c => (cJoker(c) ? 999 : byS ? cSuit(c) * 20 + cRank(c) : cRank(c) * 10 + cSuit(c));
      const keep = fresh >= 0 && order.includes(fresh) ? fresh : -1;
      if (keep >= 0 && putAt >= 0) { order = order.filter(c => c !== keep); order.splice(putAt, 0, keep); arr = true; putAt = -1; }
      if (!arr) order.sort((a, b) => (a === keep) - (b === keep) || key(a) - key(b));
      const shown = S.melds.length + pre.length, table = el('div', 'tg-table' + (shown ? '' : ' say'));
      const need = live && !down ? cLeft(S.r, pre.map(cMake)) : null, plan = need ? cSolve(hand, S.r, need) : null, canAdd = live && down === 2;
      /* Ready groups: what is gathered, and once down any other one in my hand. */
      const may = live && (!down || extras()), got = may && bag.length ? cMake(bag) : null, extra = may && down ? hand.map(c => cMine(hand, c)).find(Boolean) : null;
      const pick = plan && new Set(hand.map(c => cMine(hand, c, need)).filter(Boolean).map(g => g.slice().sort().join())).size > need[0] + need[1];
      const layDown = g => act({ a: 'down', g });
      /* These cards go down: at once, or they wait on the table until the round has all it asks. */
      const lay = cs => {
        const q = pre.concat([cs]);
        sel = -1; bag = [];
        ctx.feel([20, 40, 20]);
        if (down) return layDown([cs]);
        pre = q;
        if (cLeft(S.r, q.map(cMake)).some(n => n)) { ctx.sound('slap', 1); draw(); } else layDown(q);
      };
      /* My card took a joker's place and the joker may go to either end: I say which. */
      if (joke && !(canAdd && hand.includes(joke.c) && S.melds[joke.m] && swaps(S.melds[joke.m], joke.c).includes(joke.i))) joke = null;
      /* A card I just put on a group shows there at once. */
      const melds = joke ? S.melds.map((m, k) => (k === joke.m ? Object.assign({}, m, { c: m.c.map((x, i) => (i === joke.i ? joke.c : x)) }) : m)) : gone && S.melds[gone.m] ? S.melds.map((m, k) => { if (k !== gone.m) return m; const q = Object.assign({}, m, { c: m.c.slice() }); if (gone.a === 'swap') cSwap(q, gone.c, gone.i, gone.w); else cAdd(q, gone.c, gone.w); return q; }) : S.melds;
      const fits = c => S.melds.some(m => cFits(m, c) || swaps(m, c).length), both = c => S.melds.some(m => cSides(m, c).length > 1), some = canAdd && hand.some(fits);
      const say = !my || S.st === 'wait' ? '' : S.st === 'draw' ? 'Take a card: the pack or the last one dropped' : got ? 'Lay these down' : bag.length ? (may ? 'Not a trio or a run yet' : 'Add cards one at a time') : pre.length ? (plan ? 'You have it: lay down' : '') : plan && sel < 0 ? (pick ? 'Lay down, or hold a card to gather its group' : 'You have ' + cName(S.r) + '!') : extra && sel < 0 ? 'You have another ' + (cMake(extra).k === 'e' ? 'run' : 'trio') + '!' : joke ? 'Tap the end where the joker goes' : sel >= 0 ? (canAdd && fits(sel) ? (both(sel) ? 'Tap the side you want' : S.melds.some(m => cFits(m, sel)) ? 'Now tap the glowing group' : 'Tap the joker to take its place') : canAdd ? 'It fits no group. Drop it' : 'Drop it to end your turn') : some ? 'Drag a glowing card to its group' : canAdd ? 'Nothing fits. Drag a card to the pile' : down === 1 && S.st === 'play' ? 'Drop a card. Next turn you can add to any group' : 'Drag the card you don\u2019t need to the pile';
      if (!shown && say) table.append(el('p', '', say));
      /* One card size for the pack, the open card and a full hand. */
      const W = r.clientWidth, H = r.clientHeight || 400, big = W > 560, rows = W / H > 1.35 || order.length <= 7 ? 1 : 2;
      /* The table keeps room for a row of groups, whatever sits above it. */
      const above = [...r.children].reduce((n, x) => n + x.offsetHeight + 8, 0), room = (H - above - 24 - 5 * (rows - 1) - (shown ? 62 : 44)) / 1.345 / (1 + rows);
      const base = Math.max(32, Math.min(big ? 96 : 74, (W - 25) / 6, H * 0.155, room));
      const laid = [];
      /* What card c does at x on group k: the joker under the finger, or the nearer end. */
      const whereOn = (n, k, c, x) => {
        const m = S.melds[k], sd = cSides(m, c), sw = swaps(m, c), l = [...n.querySelectorAll('.tg-c')], b = n.getBoundingClientRect();
        const hit = i => { const q = l[i].getBoundingClientRect(), nx = l[i + 1] && l[i + 1].getBoundingClientRect(); return x >= q.left - 2 && x <= (nx ? nx.left : q.right) + 2; };
        const i = sw.find(hit);
        if (sw.length && (i != null || !sd.length)) return { act: { a: 'swap', m: k, i: i != null ? i : sw[0], w: cSides(m, 52)[0] }, ask: cSides(m, 52).length > 1, as: '\u21C4 \u2605' };
        const left = x > 0 && x < b.left + b.width / 2, w = m.k === 't' ? (left ? 'lo' : 'hi') : sd.length > 1 ? (left ? 'lo' : 'hi') : sd[0];
        return { act: { a: 'add', m: k, w }, side: w, as: m.k === 'e' && (cJoker(c) || sd.length > 1) ? RANK[cIs(m, w === 'lo' ? -1 : m.c.length)] + SUIT[m.s] : '' };
      };
      /* I took my card back: the joker is where it was, with no flight. */
      const undo = () => { if (joke) back = S.melds[joke.m].c[joke.i]; joke = null; };
      /* A joker on the table says which card it is. */
      const told = (m, c, i) => { const x = card(c); if (cJoker(c)) { x.firstChild.textContent = RANK[cIs(m, i)]; x.querySelector('small').textContent = '\u2605'; } return x; };
      const ask = (c, a) => { joke = { c, m: a.m, i: a.i }; sel = -1; ctx.feel(14); };
      const jokeTo = w => { const q = joke, j = S.melds[q.m].c[q.i]; joke = null; sent(q.c, { a: 'swap', c: q.c, m: q.m, i: q.i, w }, j); draw(); };
      melds.forEach((m, k) => {
        if (joke && joke.m === k) {
          const g = el('button', 'tg-meld fit', null, e => { const b = g.getBoundingClientRect(); jokeTo(e.clientX && e.clientX < b.left + b.width / 2 ? 'lo' : 'hi'); });
          const end = i => { const n = el('i', 'tg-gh jk', RANK[cIs(m, i)]); n.append(el('small', '', '\u2605')); return n; };
          g.style.setProperty('--pc', colour(m.o)); g.setAttribute('aria-label', 'Where does the joker go? Left or right end');
          g.append(end(-1)); laid.push({ el: g, o: m.o, c: m.c.map((c, i) => { const x = told(m, c, i); g.append(x); return [c, x]; }) }); g.append(end(m.c.length));
          return table.append(g);
        }
        const on = canAdd && sel >= 0 && hand.includes(sel) && !gone && !joke, sd = on ? cSides(m, sel) : [], sw = on ? swaps(m, sel) : [], fit = sd.length + sw.length;
        const g = el(fit ? 'button' : 'div', 'tg-meld' + (fit ? ' fit' : ''), null, fit ? e => { const c = sel, t = whereOn(g, k, c, e.clientX || 0); if (t.ask) { ask(c, t.act); return draw(); } sel = -1; ctx.feel(12); act(Object.assign({ c }, t.act)); } : null);
        g.style.setProperty('--pc', colour(m.o));
        laid.push({ el: g, o: m.o, c: m.c.map((c, i) => { const x = told(m, c, i); x.classList.toggle('swp', sw.includes(i)); g.append(x); return [c, x]; }) });
        /* Two ends to choose from: a place at each, with what the card would be there. */
        if (sd.length > 1) { const end = i => el('i', 'tg-gh', RANK[cIs(m, i)]); g.prepend(end(-1)); g.append(end(m.c.length)); }
        table.append(g);
      });
      /* Groups I chose, waiting for the rest: a tap takes one back. */
      pre.forEach(cs => {
        const m = cMake(cs), g = el('button', 'tg-meld mine', null, () => { pre = pre.filter(x => x !== cs); ctx.feel(8); draw(); });
        g.style.setProperty('--pc', colour(me)); g.setAttribute('aria-label', 'Take these back');
        laid.push({ el: g, o: me, c: m.c.map((c, i) => { const x = told(m, c, i); g.append(x); return [c, x]; }) });
        table.append(g);
      });
      /* Someone is down: laying down is not winning, so say what is (owner,
         28 December: "both laid down, nobody won"). */
      if (shown) { const p = el('p', 'tg-goal'); p.append(el('b', '', S.st === 'wait' ? 'Last card down!' : down ? 'Empty your hand to win the round' : pre.length ? 'Now ' + cSay(need) : 'Lay down ' + cName(S.r) + ' first'), document.createTextNode(say)); table.append(p); }
      const bar = el('div', 'tg-bar'), pw = base;
      const dk = el('button', 'tg-c back' + (my && S.st === 'draw' ? ' lit' : ''), '', () => { if (my && S.st === 'draw') { ctx.feel(12); act({ a: 'draw', p: 0 }); } });
      dk.setAttribute('aria-label', 'Take from the pack'); dk.style.setProperty('--cw', pw + 'px');
      dk.style.setProperty('--th', Math.max(1, Math.ceil((S.dk || 0) / 16)));
      const thrown = gone && gone.a === 'drop' ? S.pile.concat(gone.c) : S.pile, tc = thrown[thrown.length - 1];
      const pile = tc == null ? el('span', 'tg-c none') : card(tc, 'button', () => { if (my && S.st === 'draw') { ctx.feel(12); act({ a: 'draw', p: 1 }); } else drop(); });
      pile.style.setProperty('--rot', tilt(tc) + 'deg');
      if (my && (S.st === 'draw' || sel >= 0)) pile.classList.add('lit');
      pile.style.setProperty('--cw', pw + 'px');
      const drop = () => { if (!my || S.st !== 'play' || sel < 0) return; const c = sel; sel = -1; ctx.feel(14); act({ a: 'drop', c }); };
      const sort = el('button', 'tg-b', arr ? 'Sort' : byS ? '\u2660\u2665' : '123', () => { if (arr) arr = false; else byS = !byS; fresh = -1; ctx.feel(6); ctx.sound('slide'); flush(); draw(); });
      sort.setAttribute('aria-label', arr ? 'Arranged by you. Sort them' : byS ? 'Sorted by suit. Sort by number' : 'Sorted by number. Sort by suit');
      const goes = got ? () => lay(bag) : bag.length || sel >= 0 || !live ? null : plan ? () => { ctx.feel([20, 40, 20]); layDown(pre.concat(plan.map(m => m.c))); } : extra ? () => lay(extra) : null;
      const main = goes ? el('button', 'tg-b go', 'Lay down', goes)
        : my && S.st === 'draw' ? el('button', 'tg-b go', 'Take a card', () => dk.click())
        : el('button', 'tg-b' + (my && S.st === 'play' && sel >= 0 ? ' go' : ''), 'Drop', drop);
      if (!goes) main.disabled = !my || S.st === 'wait' || (S.st === 'play' && sel < 0);
      const mid2 = el('div', 'tg-deck'), heap = el('div', 'tg-pile');
      thrown.slice(-3, -1).forEach(c => { const u = card(c); u.classList.add('under'); u.style.setProperty('--cw', pw + 'px'); u.style.setProperty('--rot', tilt(c) * 1.6 + 'deg'); heap.append(u); });
      heap.append(pile); mid2.append(dk, heap);
      bar.append(sort, mid2, main);
      const n = order.length, one = rows === 1, per = one ? n : Math.ceil(n / 2);
      /* Two cards that may still become a group stay picked together. */
      const js = hand.some(cJoker) ? 1 : 0, kin = (a, b) => {
        if (!may || canAdd && (fits(a) || fits(b))) return false;
        if (cJoker(a) || cJoker(b)) return true;
        if (cRank(a) === cRank(b)) return hand.filter(c => cRank(c) === cRank(a)).length + js > 2;
        if (cSuit(a) !== cSuit(b)) return false;
        for (let lo = 1; lo < 12; lo++) { const l = [0, 1, 2, 3].map(i => (lo + i - 1) % 13 + 1); if (l.includes(cRank(a)) && l.includes(cRank(b)) && l.filter(q => hand.some(c => cSuit(c) === cSuit(a) && cRank(c) === q)).length + js > 3) return true; }
        return false;
      };
      const tap = c => {
        if (joke && joke.c === c) sel = -1;
        else if (bag.includes(c)) bag = bag.filter(x => x !== c);
        else if (bag.length) bag = bag.concat(c);
        else if (sel >= 0 && sel !== c && kin(sel, c)) { bag = [sel, c]; sel = -1; }
        else sel = sel === c ? -1 : c;
      };
      const hd = el('div', 'tg-hand' + (one ? ' one' : ''));
      const cw = one ? Math.min(base * 1.1, H * 0.2) : Math.min(base, (W - 5 * (Math.max(6, per) - 1)) / Math.max(6, per));
      if (!one) hd.style.gridTemplateColumns = 'repeat(' + per + ', ' + cw + 'px)';
      const step = one && n > 1 ? Math.min(cw + 5, (W - cw - 4) / (n - 1)) : 0;
      order.forEach((c, i) => {
        const k = card(c, 'button', () => { flush(); tap(c); undo(); ctx.feel(6); draw(); });
        k.style.setProperty('--cw', cw + 'px');
        if (one && i) k.style.marginLeft = step - cw + 'px';
        if (one && step < cw) { k.style.alignItems = 'flex-start'; k.style.paddingLeft = '4px'; k.style.boxSizing = 'border-box'; }
        k.classList.toggle('sel', c === sel || bag.includes(c)); k.classList.toggle('put', !!joke && joke.c === c); k.classList.toggle('new', c === fresh); k.classList.toggle('fits', some && fits(c));
        k.setAttribute('aria-pressed', String(c === sel || bag.includes(c)));
        hd.append(k);
      });
      const around = el('div', 'tg-round');
      ['left', 'right'].forEach(w => { const o = !small && seat(w); if (o) { o.classList.add('at'); around.append(o); } if (w === 'left') around.append(table); });
      r.append(around, bar, hd);
      /* A tap beside the group takes my card back. */
      if (joke) table.addEventListener('click', e => { if (joke && !e.target.closest('.tg-meld')) { undo(); draw(); } });
      /* The groups on the table as large as they fit. */
      if (shown) for (let k = N > 2 && !small ? 9 : 11; k <= 17; k++) { table.style.setProperty('--mw', Math.max(22, Math.min(base * 0.8, (table.clientWidth + 16) / k)) + 'px'); if (table.scrollHeight <= table.clientHeight + 1) break; }
      if (table.scrollHeight > table.clientHeight + 1) table.classList.add('tight');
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
      const sent = (c, a, j) => { const x = gone = { c, a: a.a, m: a.a === 'drop' ? -1 : a.m, w: a.w, i: a.i }; landed = { c: j != null ? j : c }; setTimeout(() => { if (gone === x) { gone = null; draw(); } }, 1500); ctx.feel(14); act(a); };
      const nodeOf = c => cards[order.indexOf(c)], label = m => (m.k === 't' ? m.c.length + ' \u00d7 ' + RANK[m.r] : RANK[cIs(m, 0)] + '\u2013' + RANK[cIs(m, m.c.length - 1)] + ' ' + SUIT[m.s]);
      cards.forEach((k, i0) => {
        const c = order[i0], rest = order.filter(x => x !== c);
        /* `team` is what the finger carries; `held` it gathers what it passes over. */
        let slots = [], at = i0, top0 = 0, groups = [], team = [c], held = false, ghost = null, made = null, auto = false, autoT = 0, inHand = false, again = null;
        const go = i => { if (i === at || team.length > 1 || held) return; at = i; const l = rest.slice(); l.splice(i, 0, c); place(l); ctx.feel(4); };
        const stack = () => {
          ghost.querySelectorAll('.tg-c').forEach(x => x.remove());
          team.slice(1).forEach((x, i) => { const n = card(x); n.style.transform = 'translateX(' + (i + 1) * Math.min(46, 170 / team.length) + '%) rotate(' + (i + 1) * 3 + 'deg)'; ghost.append(n); });
          made = team.length > 1 ? cMake(team) : null;
          ghost.classList.toggle('good', !!made);
          order.forEach(x => nodeOf(x).classList.toggle('lifted', team.includes(x)));
        };
        /* Along a row that overlaps, a card is only as wide as what shows of it. */
        const over = x => (one ? Math.max(0, Math.min(order.length - 1, Math.floor((x - slots[0].x + cw / 2) / (step || cw)))) : -1);
        /* In the other row it takes a moment's stay: on the way up to the table
           the finger only passes there. */
        let due = null, dueT = 0;
        const pass = () => { clearTimeout(dueT); due = null; };
        /* Held a little longer, the card's whole ready group comes to the finger
           (owner, 29 December: as in Rummikub). Another card stayed on starts a
           group of one's own. */
        const come = see => {
          const l = held && inHand && team.length === 1 && ghost.isConnected && (may || !live) ? cMine(hand, c, need) : null;
          if (!l) return;
          auto = true; team = [c].concat(l.filter(x => x !== c)); stack();
          const z = slots[i0];
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) [...ghost.querySelectorAll(':scope > .tg-c')].forEach((n, i) => { const q = slots[order.indexOf(team[i + 1])]; n.animate([{ transform: 'translate(' + (q.x - z.x) + 'px,' + (q.y - z.y) + 'px)' }, { transform: n.style.transform }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1)' }); });
          ctx.feel([12, 40, 18]); ctx.sound('slide'); see();
        };
        const gather = (x, y) => {
          const i = one ? over(x) : near(slots, { x, y }), h = order[i];
          if (auto ? team.includes(h) : h === team[team.length - 1]) return pass();
          if (!auto && Math.abs(slots[i].y - slots[order.indexOf(team[team.length - 1])].y) < 8) { pass(); return take(h); }
          if (due === h) return;
          pass(); due = h; dueT = setTimeout(() => { if (due === h && ghost.isConnected) { due = null; take(h); again(); } }, 140);
        };
        const take = h => {
          if (auto) { auto = false; team = [c]; }
          const n = team.length;
          if (n > 1 && h === team[n - 2]) team.pop(); else if (!team.includes(h)) team.push(h); else return;
          ctx.feel(10); ctx.sound('tap'); stack();
        };
        lift(k, r, {
          can: () => true, hold: true,
          start: (b, g, still0, see) => {
            ghost = g; held = !!still0; team = bag.includes(c) ? [c].concat(bag.filter(x => x !== c)) : [c];
            sel = -1; undo(); cards.forEach(x => { x.classList.remove('sel'); x.classList.remove('put'); });
            slots = cards.map(mid); top0 = hd.getBoundingClientRect().top - b.height * 0.3;
            stack(); auto = false; inHand = held; again = see; clearTimeout(autoT);
            if (held && team.length === 1) autoT = setTimeout(() => come(see), 230);
            groups = canAdd && team.length < 2 ? [...table.querySelectorAll('.tg-meld')].map((n, m) => ({ n, m })).filter(x => cFits(S.melds[x.m], c) || swaps(S.melds[x.m], c).length) : [];
            groups.forEach(x => { const sw = swaps(S.melds[x.m], c), l = x.n.querySelectorAll('.tg-c'); sw.forEach(i => l[i].classList.add('swp')); });
            r.querySelectorAll('.fit').forEach(x => x.classList.remove('fit')); r.querySelectorAll('.tg-gh').forEach(x => x.remove()); r.querySelectorAll('.swp').forEach(x => x.classList.remove('swp'));
            groups.forEach(x => x.n.classList.add('fit'));
            if (live) { pile.classList.add('lit'); if (plan || extra || made && may) table.classList.add('open'); }
          },
          at: (x, y, p) => {
            const alone = team.length === 1, bb = bar.getBoundingClientRect(), inBar = y > bb.top - 4 && y < Math.min(bb.bottom, top0 + 6), onTable = inside(table, x, y, 4);
            inHand = inside(hd, x, y, 4);
            if (!held || !inHand) pass(); else { mark(null); gather(x, y); return { a: 'bag', el: k, as: made ? label(made) : '' }; }
            if (play()) {
              if (alone && (inside(mid2, x, y, 20) || inBar && !(goes && inside(main, x, y, 0)))) { go(i0); mark(pile); return { a: 'drop', el: pile }; }
              if (onTable) {
                go(i0);
                if (!alone) { mark(made && may ? table : null); return made && may ? { a: 'lay', g: team, el: table, as: label(made) } : null; }
                const on = groups.find(q => inside(q.n, x, y, 4)), mineG = on || !may ? null : cMine(hand, c, need);
                if (mineG) { mark(table); return { a: 'lay', g: mineG, el: table, as: label(cMake(mineG)) }; }
                if (plan) { mark(table); return { a: 'down', el: table }; }
                const to = on || (groups.length ? groups.map(q => ({ q, d: Math.hypot(mid(q.n).x - x, mid(q.n).y - y) })).sort((a, b) => a.d - b.d)[0].q : null);
                if (!to && !shown) { mark(pile); return { a: 'drop', el: pile }; }
                mark(to ? to.n : null);
                if (!to) return null;
                const t = whereOn(to.n, to.m, c, x); to.n.dataset.side = t.side || '';
                return { a: t.act.a, act: t.act, ask: t.ask, el: to.n, as: t.as };
              }
            } else if (S.turn === me && S.st === 'draw' && (inBar || onTable)) return { a: 'no', el: k };
            mark(null);
            if (p.y < top0) { go(i0); return null; }
            if (held) return { a: 'bag', el: k };
            const i = near(slots, p);
            go(i);
            return { a: 'put', el: alone ? k : cards[i], i };
          },
          end: t => {
            pass(); clearTimeout(autoT);
            if (t.a === 'bag' || t.a === 'put' && team.length > 1) {
              /* What was gathered stays together in the hand, picked, in its right order. */
              if (team.length === 1) { sel = c; return; }
              const g = made ? made.c : team, l = order.filter(x => !g.includes(x)), first = t.a === 'bag' ? i0 : t.i;
              l.splice(order.slice(0, first).filter(x => !g.includes(x)).length, 0, ...g);
              order = l; bag = g.slice(); arr = true; if (g.includes(fresh)) fresh = -1;
              return;
            }
            if (t.a === 'put') { if (at !== i0) { const h = order.filter(x => x !== c); h.splice(at, 0, c); order = h; arr = true; if (fresh === c) fresh = -1; } return; }
            if (t.a === 'no') { ctx.toast('Take a card first'); return burst2(r); }
            if (!play()) return;
            if (t.a === 'lay') return lay(t.g);
            if (t.a === 'down') { goes ? goes() : layDown(pre.concat(plan.map(m => m.c))); } else if (t.ask) { ask(c, t.act); landed = { c }; } else sent(c, t.act ? Object.assign({ c }, t.act) : { a: 'drop', c });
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
            /* A pull towards my hand is enough. */
            const on = inside(hd, x, y, 12) || q.y > mid(k).y + 30;
            mark(on ? hd : null);
            if (!on) return null;
            const i = near(slots, q);
            return { i: slots.length ? i + (q.x > slots[i].x ? 1 : 0) : 0, el: cards[i] || hd };
          },
          end: (t, b) => { if (!can()) return; const d = dropAt = b; setTimeout(() => { if (dropAt === d) dropAt = null; }, 1500); putAt = t.i; setTimeout(() => { putAt = -1; }, 1500); ctx.feel(12); act({ a: 'draw', p }); }
        });
      });
      /* No room on a very small screen: the groups come first. */
      const g = table.querySelector('.tg-goal'), full = () => table.scrollHeight > table.clientHeight + 1;
      if (g && full()) { g.lastChild.remove(); g.firstChild.textContent = say; if (full()) g.remove(); }
      r._pic = { r: S.r, hand: order.map((c, i) => [c, cards[i]]), laid, pile, tc, pn: thrown.length, pack: dk, dk: S.dk, bar, hd, table, opp: S.seats.map((x, i) => (i === me ? null : others[i > me ? i - 1 : i])) };
    }

    /* ---- cards in motion (owner, 28 December: "show how cards are moving,
       placed and flipped, with sounds") ----
       Every move redraws the table. `look` remembers where each card was,
       `moves` compares that with the new picture, and whatever changed place
       flies there: from the pack it turns over on the way, to somebody's
       hand it goes to their face. The real card stays unseen until its double
       lands. The same for my moves, a friend's and a computer's. */
    const still = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tilt = c => (c == null ? 0 : ((c * 37) % 9) - 4);
    const spot = n => { const b = n.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: n.offsetWidth || b.width }; };
    const fanSpot = o => { const f = o.querySelector('.tg-fan i') || o.firstChild, b = f.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: 17 }; };
    function look(p) {
      const h = new Map(), t = new Map();
      p.hand.forEach(([c, n]) => h.set(c, spot(n)));
      p.laid.forEach(m => m.c.forEach(([c, n]) => t.set(c, spot(n))));
      return { r: p.r, hand: h, table: t, tc: p.tc, pn: p.pn, dk: p.dk, pile: spot(p.pile), pack: spot(p.pack), opp: p.opp.map(o => o && fanSpot(o)), hd: spot(p.hd) };
    }
    /* Everything still flying lands now. */
    function flush() { const a = air; air = []; a.forEach(x => x.stop()); }
    /* `run()` starts after `at`, `stop()` puts things right; the picture waits. */
    function aloft(r, ms, stop) {
      const x = { r, stop: () => { clearTimeout(x.t); stop(); } };
      x.t = setTimeout(() => {
        const i = air.indexOf(x);
        if (i < 0) return;
        air.splice(i, 1); stop(true);
        if (!air.length && late) { late = false; draw(); }
      }, ms);
      air.push(x);
    }
    const soon = (r, ms, fn) => aloft(r, ms, on => { if (on) fn(); });
    function two(c, up) {
      const g = el('i', 'tg-fly'), n = el('i');
      if (c >= 0) n.append(card(c));
      n.append(el('span', 'tg-c back'));
      if (c < 0 || !up) n.style.transform = 'rotateY(180deg)';
      g.append(n); g._in = n;
      return g;
    }
    /* A curved way from a to b, eased, as steps for the browser. */
    function path(a, b, w, o) {
      const f = [], N = 12, far = Math.hypot(b.x - a.x, b.y - a.y), up = o.up != null ? o.up : Math.min(70, far * 0.24);
      for (let i = 0; i <= N; i++) {
        const t = i / N, e = o.soft ? 1 - Math.pow(1 - t, 3) : t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2, h = Math.sin(Math.PI * e);
        const k = (a.w + (b.w - a.w) * e) / w * (1 + h * (o.big || 0.1));
        f.push({ transform: 'translate(' + (a.x + (b.x - a.x) * e).toFixed(1) + 'px,' + (a.y + (b.y - a.y) * e - up * h).toFixed(1) + 'px) scale(' + k.toFixed(3) + ') rotate(' + ((a.t || 0) + ((b.t || 0) - (a.t || 0)) * e + (o.spin || 0) * h).toFixed(1) + 'deg)' });
      }
      return f;
    }
    /* Card c (-1: only its back) from a to b. `o`: at, ms, from / to face up,
       hide the real card, sound on leaving, land() when it is down. */
    function fly(r, c, a, b, o) {
      const w = Math.max(a.w, b.w), at = o.at || 0, ms = o.ms || 420, run = [];
      let g = null;
      if (o.hide) o.hide.style.visibility = 'hidden';
      const make = wait => {
        const R = r.getBoundingClientRect(), turn = f => ({ transform: 'perspective(' + w * 9 + 'px) rotateY(' + (f ? 0 : 180) + 'deg)' });
        g = two(c, o.from);
        g.style.setProperty('--cw', w + 'px');
        g.style.left = -w / 2 - R.left + 'px'; g.style.top = -w * 0.67 - R.top + 'px';
        r.append(g);
        run.push(g.animate(path(a, b, w, o), { duration: ms, delay: wait, fill: 'both' }));
        if (c >= 0 && !!o.from !== !!o.to) run.push(g._in.animate([turn(o.from), turn(o.to)], { duration: ms * 0.6, delay: wait + ms * 0.18, fill: 'both', easing: 'ease-in-out' }));
      };
      /* `wait`: a card still to be dealt is not there yet. */
      if (!o.wait) make(at);
      const s = o.wait || o.sound ? setTimeout(() => { if (o.wait) make(0); if (o.sound) ctx.sound(o.sound, o.n); }, at) : 0;
      aloft(r, at + ms + (o.wait ? 20 : 0), on => { clearTimeout(s); run.forEach(x => x.cancel()); if (g) g.remove(); if (o.hide) o.hide.style.visibility = ''; if (on && o.land) o.land(); });
    }
    const thud = n => n.animate([{ transform: 'rotate(var(--rot, 0deg)) scale(1.1)' }, { transform: 'rotate(var(--rot, 0deg)) scale(.97)' }, { transform: 'rotate(var(--rot, 0deg)) scale(1)' }], { duration: 200, easing: 'ease-out' });
    /* Hearts, spades, clubs and diamonds thrown out of a place. */
    function burst(r, p, n) {
      const R = r.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const s = el('i', 'tg-su' + (i % 2 ? ' r' : ''), SUIT[i % 4]), a = Math.PI * 2 * i / n + Math.random() * 0.5, d = 50 + Math.random() * 70;
        s.style.left = p.x - R.left + 'px'; s.style.top = p.y - R.top + 'px';
        r.append(s);
        s.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'translate(' + Math.cos(a) * d * 0.7 + 'px,' + (Math.sin(a) * d * 0.7 - 16) + 'px) scale(1.15) rotate(' + a * 40 + 'deg)', opacity: 1, offset: 0.45 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + 26) + 'px) scale(.8) rotate(' + a * 90 + 'deg)', opacity: 0 }], { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).onfinish = () => s.remove();
      }
    }
    function banner(r, i, text) {
      const p = r._pic, R = r.getBoundingClientRect(), b = p.table.getBoundingClientRect(), n = el('div', 'tg-ban', text);
      n.style.setProperty('--pc', colour(i)); n.style.top = b.top - R.top + b.height / 2 + 'px';
      r.append(n);
      n.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.06)', opacity: 1, offset: 0.14 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.22 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.82 }, { transform: 'translate(-50%,-70%) scale(.96)', opacity: 0 }], { duration: 1100, fill: 'both' });
      aloft(r, 1100, () => n.remove());
    }
    function moves(p, r) {
      const q = r._pic, e = S.ev || {}, me = mine(), id = S.id + ':' + S.r + ':';
      if (S.st === 'sum') { if (r._sum && moved !== id + 'sum') { moved = id + 'sum'; showdown(r); } return; }
      if (!q || still()) { landed = null; return; }
      if (e.e === 'deal' && moved !== id + 'deal') { moved = id + 'deal'; return dealing(r); }
      if (!p || p.r !== S.r) return;
      const them = e.s != null && e.s !== me && q.opp[e.s], away = them ? fanSpot(them) : null, myTurn = S.turn === me && S.st === 'draw';
      let end = 0;
      /* To my hand: from the open card, or off the pack and over. */
      q.hand.forEach(([c, n]) => {
        const old = p.hand.get(c), b = spot(n);
        if (old) {
          const x = old.x - b.x, y = old.y - b.y;
          if (Math.abs(x) > 1 || Math.abs(y) > 1) n.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' + (n.classList.contains('sel') ? ' translateY(-9px)' : '') }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
          return;
        }
        const open = p.tc === c, a = dropAt || (open ? p.pile : p.pack);
        fly(r, c, a, b, { from: open, to: true, hide: n, ms: dropAt ? 240 : 460, up: dropAt ? 0 : undefined, big: 0.16, sound: 'slide', land: () => { ctx.sound(open ? 'tap' : 'flip'); ctx.feel(8); } });
        dropAt = null; end = 460;
      });
      /* Onto the table. */
      const news = new Map();
      q.laid.forEach((m, k) => m.c.forEach(([c, n]) => { if (!p.table.has(c)) { if (!news.has(k)) news.set(k, []); news.get(k).push([c, n]); } }));
      let i = 0;
      news.forEach((l, k) => {
        const m = q.laid[k];
        l.forEach(([c, n], j) => {
          if (c === back) { back = -1; return; }
          const a = p.hand.get(c), b = spot(n), last = j === l.length - 1, whole = l.length === m.c.length;
          const land = () => { ctx.sound('slap', 1); if (last) { m.el.animate([{ boxShadow: '0 0 0 0 ' + colour(m.o), transform: 'scale(1)' }, { boxShadow: '0 0 0 6px ' + colour(m.o), transform: 'scale(1.07)', offset: 0.3 }, { boxShadow: '0 0 0 16px #0000', transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' }); if (!whole) ctx.sound('tap'); } };
          if (landed && landed.c === c) { landed = null; land(); return; }
          fly(r, c, a || away || p.opp[m.o] || p.pile, b, { from: !!a, to: true, hide: n, at: i++ * 75, ms: 400, sound: 'slide', land });
          end = i * 75 + 400;
        });
      });
      /* The joker that gave up its place goes to its end of the run. */
      if (e.e === 'swap') q.laid.forEach(m => m.c.forEach(([c, n]) => { const a = p.table.get(c), b = a && cJoker(c) && spot(n); if (b && Math.hypot(a.x - b.x, a.y - b.y) > b.w * 0.6) fly(r, c, a, b, { from: true, to: true, hide: n, at: 180, ms: 460, up: 34, big: 0.25, sound: 'swap', land: () => ctx.sound('tap') }); }));
      if (e.e === 'down' && moved !== id + S.v) {
        const own = e.s === me;
        soon(r, end, () => {
          ctx.sound('right', 2); if (own) ctx.feel([16, 40, 30]);
          if (own) (news.size ? [...news.keys()] : q.laid.map((m, k) => k).filter(k => q.laid[k].o === me)).forEach(k => burst(r, spot(q.laid[k].el), 6));
          banner(r, e.s, (own ? 'You lay down ' : nm(e.s) + ' lays down ') + (e.x ? (e.x === 'e' ? 'another run' : e.x === 't' ? 'another trio' : 'more') : cName(S.r)));
        });
      }
      /* The open card: a new one is thrown on, or the top one is taken. */
      const turnNote = () => { if (myTurn && e.e === 'drop') { ctx.sound('turn'); burst2(r); } };
      if (q.tc != null && q.tc !== p.tc && q.pn > p.pn) {
        const a = p.hand.get(q.tc), land = () => { thud(q.pile); ctx.sound('slap'); if (a) ctx.feel(12); turnNote(); };
        if (landed && landed.c === q.tc) { landed = null; land(); }
        else fly(r, q.tc, a || away || p.pack, Object.assign(spot(q.pile), { t: tilt(q.tc) }), { from: !!a, to: true, hide: q.pile, ms: 400, spin: a ? 8 : -14, big: 0.18, sound: 'slide', land });
      } else if (p.tc != null && q.pn < p.pn && away && !q.hand.some(x => x[0] === p.tc)) {
        fly(r, p.tc, Object.assign({}, p.pile, { t: tilt(p.tc) }), away, { from: true, to: true, ms: 520, big: 0.3, sound: 'slide', land: () => ctx.sound('tap') });
      }
      if (e.e === 'draw' && !e.p && away && moved !== id + S.v) fly(r, -1, p.pack, away, { ms: 480, big: 0.2, sound: 'slide', land: () => ctx.sound('tap') });
      /* The pack ran out: what was dropped is turned over and shuffled. */
      if (q.dk > p.dk + 2) { for (let k = 0; k < 4; k++) fly(r, -1, p.pile, spot(q.pack), { at: k * 60, ms: 300 }); ctx.sound('riffle'); }
      moved = id + S.v;
      landed = null;
    }
    /* My turn: the pack and the open card give a small hop. */
    function burst2(r) { [r._pic.pack, r._pic.pile].forEach((n, i) => n.animate([{ translate: '0 0' }, { translate: '0 -7px', offset: 0.4 }, { translate: '0 0' }], { duration: 320, delay: i * 90, easing: 'ease-out' })); }
    /* The deal: a shuffle, then a card to everyone in turn, and one turned up. */
    function dealing(r) {
      const q = r._pic, me = mine(), N = S.seats.length, pack = spot(q.pack), gap = 82, t0 = 430, nth = i => ((i - S.turn + N) % N) * gap / N;
      ctx.sound('riffle');
      q.pack.animate([{ transform: 'none' }, { transform: 'translateX(-9px) rotate(-7deg)' }, { transform: 'translateX(9px) rotate(7deg)' }, { transform: 'translateX(-6px) rotate(-4deg)' }, { transform: 'none' }], { duration: 400, easing: 'ease-in-out' });
      q.hand.forEach(([c, n], k) => fly(r, c, pack, spot(n), { from: false, to: true, hide: n, at: t0 + k * gap + nth(me), ms: 360, soft: true, wait: true, sound: 'deal1', n: k }));
      q.opp.forEach((o, i) => {
        if (!o) return;
        const f = o.querySelector('.tg-fan'), b = fanSpot(o);
        for (let k = 0; k < 6; k++) fly(r, -1, pack, b, { at: t0 + k * 2 * gap + nth(i), ms: 340, soft: true, wait: true, hide: k ? null : f });
      });
      const at = t0 + 12 * gap + 260;
      if (q.tc != null) fly(r, q.tc, pack, Object.assign(spot(q.pile), { t: tilt(q.tc) }), { from: false, to: true, hide: q.pile, at, wait: true, ms: 380, big: 0.25, sound: 'slide', land: () => { ctx.sound('flip'); thud(q.pile); if (S && S.turn === me) { ctx.sound('turn'); burst2(r); } } });
    }
    /* The round is over: hands turn over card by card and the points count up. */
    function showdown(r) {
      if (still()) return;
      [...r._sum.children].forEach((d, k) => {
        const at = 150 + k * 260, h = [...d.querySelectorAll('.tg-show .tg-c')], n = d._n, em = d._em, end = em.textContent, base = d._p - n;
        d.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: at - 150, fill: 'backwards', easing: 'ease-out' });
        h.forEach((c, i) => c.animate([{ transform: 'rotateY(90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, delay: at + i * 45, fill: 'backwards', easing: 'ease-out' }));
        if (h.length) setTimeout(() => { if (d.isConnected) ctx.sound('fan', h.length); }, at);
        if (n > 0) {
          const t0 = Date.now() + at, ms = 350 + h.length * 45;
          em.textContent = '0  =  ' + base;
          const t = setInterval(() => { const f = Math.max(0, Math.min(1, (Date.now() - t0) / ms)); if (!d.isConnected) return clearInterval(t); if (f === 1) { clearInterval(t); em.textContent = end; return; } const v = Math.round(n * f); em.textContent = (v ? '+' + v : '0') + '  =  ' + (base + v); }, 45);
        }
        if (d.classList.contains('w')) setTimeout(() => { if (d.isConnected) burst(r, spot(d.firstChild), S && S.won === mine() ? 14 : 7); }, at + 120);
      });
    }
    /* The turn's time as a ring round the face, with the seconds when there is a timer;
       without one only the last 20 seconds of the long limit show. */
    function hurry(n, my) {
      clearInterval(clockT);
      if (!n || !turnEnd) return;
      const n0 = secs(), all = n0 ? n0 * 1000 : 20000, num = n0 ? n.appendChild(el('small', 'tg-sec')) : null;
      let said = 6;
      const tick = () => {
        if (!n.isConnected && n._on) return clearInterval(clockT);
        n._on = 1;
        const left = turnEnd - Date.now(), on = left > 0 && (n0 || left < all);
        n.classList.toggle('hurry', on); n.classList.toggle('last', on && left < 6000);
        n.style.setProperty('--left', Math.max(0, Math.min(1, left / all)).toFixed(3));
        const s = Math.ceil(left / 1000);
        if (num) num.textContent = Math.max(0, Math.min(s, n0));
        if (my && on && s < said && s < 6) { said = s; ctx.sound('tick', s); ctx.feel(8); }
      };
      setTimeout(tick, 0); clockT = setInterval(tick, 200);
    }

    /* ---- Jakaroo ----
       The board turns so that my marbles start at the bottom. Everything on it is
       placed in units from its middle; `u` is one unit in pixels. */
    const J_A = 10.54, J_V = 13.9;
    const J_ARM = (() => { const a = J_A, o = [[-a - 2, a - 2], [-a - 1, a - 3], [-a, a - 4], [-a + 1, a - 5], [-a + 2, a - 6]]; for (let i = 0; i < 6; i++) o.push([3 - a, (a - 7) * (1 - i * 0.4)]); for (let i = 0; i < 5; i++) o.push([2 - a - i, 6 - a - i]); o[15] = [-a - 2, 2 - a]; o.push([-a - 1, 1 - a], [-a, -a], [1 - a, -a - 1]); return o; })();
    const jTurnXY = ([x, y], n) => { for (n = ((n % 4) + 4) % 4; n > 0; n--) [x, y] = [-y, x]; return [x, y]; };
    const jCol0 = () => (S.col && mine() >= 0 ? S.col[mine()] : 0);
    const jHole = q => jTurnXY(J_ARM[q % 19], Math.floor(q / 19) + 3 - jCol0());
    const jLane = (col, i) => jTurnXY([1 - J_A + i, 1 - J_A + i], col + 2 - jCol0());
    const jSide = (col, x, y) => jTurnXY([x, y], col + 3 - jCol0());
    const jYard = (col, k, n) => jSide(col, -10.6 + (n === 2 ? 0 : k < 2 ? -0.85 : 0.85), 2.25 + (k % 2 ? 0.85 : -0.85));
    /* The faces: left and right they stand over their cards, or those would lie on the track. */
    const jFace = i => ((S.col[i] + 3 - jCol0()) % 2 === 0 ? jSide(S.col[i], -11.3, -1.9) : jSide(S.col[i], -10.7, -2.75));
    const jSpot = (s, k, p) => (p < 0 ? jYard(S.col[s], k, S.opt.n) : p > 75 ? jLane(S.col[s], p - 76) : jHole(jSq(S.col[s], p)));
    /* Walnut with a grain, a track let into it, brass lines, enamel for the colours.
       The light comes from the top left, as on the marbles. */
    function jBoard() {
      const q = [], n2 = v => v.toFixed(2), at = p => n2(p[0]) + ' ' + n2(p[1]), use = (id, p, k) => q.push('<use href="#jb-' + id + '" x="' + n2(p[0]) + '" y="' + n2(p[1]) + '"' + (k || '') + '/>');
      const ring = Array.from({ length: 76 }, (x, i) => 'L' + at(jHole(i))).join('').replace('L', 'M') + 'Z', skin = mbOf();
      const lg = (id, l) => '<linearGradient id="jb-' + id + '" x1="0" y1="0" x2="1" y2="1">' + l.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
      const HUE = c => (S.col.includes(c) ? MB_HUE[c] : ['#e2c9a4', '#a98a66', '#6d5236', '#33220f']);
      q.push('<defs>' + lg('br', [[0, '#fff0c4'], [0.3, '#d9a550'], [0.55, '#8a5a20'], [0.8, '#e8c07a'], [1, '#a8742f']]) + lg('tr', [[0, '#e0ab74'], [0.5, '#c08850'], [1, '#93602f']])
        + '<radialGradient id="jb-in" cx=".4" cy=".34" r=".75"><stop offset="0" stop-color="#6b3f23"/><stop offset=".6" stop-color="#4a2814"/><stop offset="1" stop-color="#2f170a"/></radialGradient><radialGradient id="jb-ho" cx=".62" cy=".68" r=".7"><stop offset="0" stop-color="#6e4223"/><stop offset=".5" stop-color="#38200f"/><stop offset="1" stop-color="#140902"/></radialGradient>'
        + [0, 1, 2, 3].map(c => lg('e' + c, [[0, HUE(c)[1]], [0.5, HUE(c)[2]], [1, HUE(c)[2]]])).join('')
        + '<g id="jb-h"><circle r=".56" fill="#2a1306" fill-opacity=".45"/><circle r=".5" fill="url(#jb-ho)"/><path d="M.5.12A.52.52 0 0 1 .12.5" fill="none" stroke="#ffe3b8" stroke-opacity=".75" stroke-width=".08" stroke-linecap="round"/></g>'
        + '<g id="jb-ro"><circle r=".8" fill="#2a1206" fill-opacity=".55"/><circle r=".78" fill="none" stroke="url(#jb-br)" stroke-width=".09"/><path d="' + 'M0-.62 .14-.14 .62 0 .14 .14 0 .62-.14 .14-.62 0-.14-.14Z' + '" fill="url(#jb-br)"/><path transform="rotate(45)" d="M0-.42 .1-.1 .42 0 .1 .1 0 .42-.1 .1-.42 0-.1-.1Z" fill="url(#jb-br)"/></g><clipPath id="jb-cl"><rect x="-13.6" y="-13.6" width="27.2" height="27.2" rx="1.45"/></clipPath></defs>');
      /* The grain: long lines that bend together round a knot. */
      let g = '';
      for (let i = 0; i < 26; i++) { const y = -14.5 + i * 1.16, b = 1.3 * Math.exp(-((y - 5) * (y - 5)) / 18) * (y < 5 ? -1 : 1), w = Math.sin(i * 2.7) * 0.35; g += '<path d="M-14 ' + n2(y + w) + 'C-8 ' + n2(y - w) + ' -5 ' + n2(y + b + w) + ' 1 ' + n2(y + b) + 'S9 ' + n2(y - w) + ' 14 ' + n2(y + w * 1.4) + '" stroke-width="' + n2(0.07 + (i * 7 % 5) * 0.05) + '" stroke="' + (i % 3 ? '#1f0d04' : '#ffce96') + '" stroke-opacity="' + (i % 3 ? 0.24 : 0.12) + '"/>'; }
      q.push('<g clip-path="url(#jb-cl)" fill="none">' + g + '</g><rect x="-13.62" y="-13.62" width="27.24" height="27.24" rx="1.45" fill="none" stroke="#1c0c03" stroke-width=".2" stroke-opacity=".7"/><rect x="-13.6" y="-13.6" width="27.2" height="27.2" rx="1.45" fill="none" stroke="url(#jb-br)" stroke-width=".1"/>');
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(p => use('ro', [p[0] * 12.35, p[1] * 12.35]));
      /* The middle: sunk a little, a star of brass let into it. */
      const sq = 'M0-6.1 1.79-4.31 4.31-4.31 4.31-1.79 6.1 0 4.31 1.79 4.31 4.31 1.79 4.31 0 6.1-1.79 4.31-4.31 4.31-4.31 1.79-6.1 0-4.31-1.79-4.31-4.31-1.79-4.31Z';
      q.push('<path d="' + ring + '" fill="url(#jb-in)"/><g fill="none" stroke-linejoin="round"><path d="' + sq + '" stroke="#1c0c03" stroke-opacity=".6" stroke-width=".3" transform="translate(.05 .08)"/><path d="' + sq + '" stroke="url(#jb-br)" stroke-width=".13"/><path d="' + sq + '" transform="scale(.9)" stroke="url(#jb-br)" stroke-width=".05" stroke-opacity=".8"/></g>');
      const groove = (d, w, fill, cap) => q.push('<g fill="none" stroke-linejoin="round"' + (cap ? ' stroke-linecap="round"' : '') + '><path d="' + d + '" stroke="#120602" stroke-opacity=".5" stroke-width="' + (w + 0.42) + '" transform="translate(.12 .2)"/><path d="' + d + '" stroke="#241005" stroke-width="' + (w + 0.24) + '"/><path d="' + d + '" stroke="#ffe0b0" stroke-opacity=".75" stroke-width="' + w + '" transform="translate(-.03 -.05)"/><path d="' + d + '" stroke="' + fill + '" stroke-width="' + (w - 0.07) + '" transform="translate(.02 .03)"/></g>');
      groove(ring, 1.68, 'url(#jb-tr)');
      const motif = (c, p, k, o, f) => { const i = S.col.indexOf(c); if (i >= 0) q.push('<path d="' + MARBLES[skin[i]][1] + '" transform="translate(' + at(p) + ') scale(' + k + ')" fill="' + HUE(c)[f || 0] + '" fill-opacity="' + o + '"/>'); };
      for (let c = 0; c < 4; c++) {
        const a = jLane(c, 0), b = jLane(c, 3);
        groove('M' + at(a) + 'L' + at(b), 1.6, HUE(c)[2], 1);
        q.push('<path d="M' + at(a) + 'L' + at(b) + '" fill="none" stroke="' + HUE(c)[1] + '" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round" transform="translate(-.12 -.16)"/>');
        for (let i = 0; i < 4; i++) { use('h', jLane(c, i)); motif(c, jLane(c, i), 0.0112, 0.34); }
      }
      for (let i = 0; i < 76; i++) {
        const p = jHole(i), c = i / 19;
        if (i % 19) { use('h', p); continue; }
        q.push('<g transform="translate(' + at(p) + ')"><circle cx=".08" cy=".14" r="1" fill="#120602" fill-opacity=".5"/><circle r=".95" fill="url(#jb-br)"/><circle r=".83" fill="url(#jb-e' + c + ')"/></g>'); use('h', p); motif(c, p, 0.0112, 0.5);
      }
      /* Each player's home: an enamel tray with their own shape in every seat. */
      S.col.forEach(c => {
        const n = S.opt.n, a = jSide(c, n === 2 ? -11.75 : -12.45, 0.4), b = jSide(c, n === 2 ? -9.45 : -8.75, 4.1), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]);
        const box = (d, f, k) => '<rect x="' + n2(x + d) + '" y="' + n2(y + d) + '" width="' + n2(w - 2 * d) + '" height="' + n2(h - 2 * d) + '" rx="' + n2(1.15 - d) + '" fill="' + f + '"' + (k || '') + '/>';
        q.push('<g transform="translate(.12 .2)">' + box(-0.08, '#120602', ' fill-opacity=".55"') + '</g>' + box(0, 'url(#jb-br)') + box(0.13, HUE(c)[3]) + box(0.19, 'url(#jb-e' + c + ')') + '<path d="M' + n2(x + 0.42) + ' ' + n2(y + 1.1) + 'Q' + n2(x + 0.42) + ' ' + n2(y + 0.42) + ' ' + n2(x + 1.1) + ' ' + n2(y + 0.42) + 'H' + n2(x + w - 1) + '" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".09" stroke-linecap="round"/>');
        for (let k = 0; k < n; k++) { const p = jYard(c, k, n); q.push('<circle cx="' + n2(p[0]) + '" cy="' + n2(p[1]) + '" r=".7" fill="' + HUE(c)[3] + '" stroke="url(#jb-br)" stroke-width=".08"/>'); motif(c, p, 0.0165, 0.62, 1); }
      });
      return '<svg viewBox="' + [-J_V, -J_V, 2 * J_V, 2 * J_V].join(' ') + '" aria-hidden="true">' + q.join('') + '</svg>';
    }
    /* The cards say what they do, as a small drawing. */
    function jIcon(c) {
      const r = jRank(c), red = jRed(c), T = (x, y, s, t) => '<text x="' + x + '" y="' + y + '" font-size="' + s + '" text-anchor="middle">' + t + '</text>';
      const out = '<path d="M11 3v8M7 8l4 4 4-4" class="l"/><circle cx="11" cy="22" r="6"/><path d="M29 5 19 35" class="l"/>', fire = (x, y, k) => '<path transform="translate(' + x + ' ' + y + ') scale(' + k + ')" fill="#f26a1b" d="M0-14c2 6 9 8 9 16a9 9 0 0 1-18 0c0-4 2-6 4-9 1 3 2 4 3 4 2-3 1-7 2-11Z"/>';
      const g = r === 1 ? out + T(36, 29, 22, '1') : r === 13 ? out + T(37, 24, 17, '13') + '<path d="m29 29 4 4m0-4-4 4m6-4 4 4m0-4-4 4m6-4 4 4m0-4-4 4" class="l" stroke="#d0182b"/>'
        : r === 4 ? T(33, 31, 32, '4') + '<path d="M22 12 12 20l10 8ZM12 12 2 20l10 8Z"/>'
        : r === 5 ? T(24, 24, 26, '5') + ['#e24c4c', '#2fae69', '#e0ab1f', '#4b8be6'].map((f, i) => '<circle cx="' + (9 + i * 10) + '" cy="33" r="4" fill="' + f + '"/>').join('')
        : r === 7 ? '<circle cx="14" cy="7" r="4.5"/><path d="M24 3v8m-4-4h8" class="l"/><circle cx="34" cy="7" r="4.5"/>' + T(24, 38, 28, '7')
        : r === 10 ? fire(10, 18, 0.95) + '<path d="M27 5 19 35" class="l"/>' + T(35, 27, 18, '10')
        : r === 11 && !red ? '<circle cx="12" cy="27" r="5.5"/><circle cx="36" cy="13" r="5.5"/><path d="M10 16C12 7 20 4 27 6m-4-4 4 4-4 4M38 24c-2 9-10 12-17 10m4 4-4-4 4-4" class="l"/>'
        : r === 12 && red ? fire(24, 24, 1.35) : r > 10 ? T(24, 31, 30, r) : '';
      return g ? '<svg viewBox="0 0 48 40" aria-hidden="true">' + g + '</svg>' : '';
    }
    const J_SAY = c => { const r = jRank(c); return r === 1 ? 'Bring a marble out, or move 1' : r === 4 ? 'Move 4 back' : r === 5 ? 'Move any marble 5, even theirs' : r === 7 ? 'Move 7, or share it between two marbles' : r === 10 ? 'Move 10, or burn the next player\u2019s card and skip them' : r === 11 && !jRed(c) ? 'Swap places with any marble' : r === 12 && jRed(c) ? 'Burn a card: tap a player' : r === 13 ? 'Bring a marble out, or move 13 and send back everyone on the way' : 'Move ' + r; };
    function jCard(c, tag, fn) {
      const k = el(tag || 'span', 'tg-c tg-jc' + (jRed(c) ? ' r' : ''), null, fn), n = el('b', '', RANK[jRank(c)]), i = el('i'), svg = jIcon(c);
      n.append(el('small', '', SUIT[cSuit(c)]));
      if (svg) i.innerHTML = svg; else i.textContent = SUIT[cSuit(c)];
      k.append(n, i);
      k.setAttribute('aria-label', RANK[jRank(c)] + ' of ' + ['spades', 'hearts', 'clubs', 'diamonds'][cSuit(c)] + ': ' + J_SAY(c));
      return k;
    }
    /* What every card does: tap one to read it. */
    let jAsk = 12;
    function jGuide() {
      const w = el('div', 'tg-jg'), g = el('div', 'tg-jgrid'), t = el('p', 'tg-jline');
      const paint = () => { [...g.children].forEach(b => b.setAttribute('aria-pressed', String(b._c === jAsk))); t.textContent = J_SAY(jAsk); };
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 23, 11, 24, 12].forEach(c => { const b = jCard(c, 'button', () => { jAsk = c; ctx.feel(6); ctx.sound('tap'); paint(); }); b._c = c; g.append(b); });
      paint(); w.append(g, t);
      return w;
    }
    let jShown = -1, jFrom = null, jHelp = false, jOld = [];
    /* What just happened, in a few words. */
    function jTell(e) {
      const me = mine(), who = e.s === me ? 'You' : nm(e.s), m = e.m, obj = s => (s === me ? 'you' : nm(s));
      if (e.e === 'jtoss') return who + ' had no move';
      if (e.e !== 'jplay') return '';
      if (m.a === 'burn') { const l = m.to === me ? jOld.find(c => !((S.h && S.h[ctx.id]) || []).includes(c)) : null; return who + ' burned ' + (m.to !== me ? nm(m.to) + '\u2019s card' : l == null ? 'your card' : 'your ' + RANK[jRank(l)] + SUIT[cSuit(l)]); }
      if (m.sw) return who + ' swapped with ' + obj(m.sw[1][0]);
      const hit = [...new Set(m.parts.flatMap(x => x.hit.map(h => h[0])))];
      if (hit.length) return who + ' sent ' + hit.map(s => (s === e.s ? (s === me ? 'your own' : 'their own') : obj(s))).join(' and ') + ' back!';
      if (m.parts.some(x => x.way[x.way.length - 1] > 75)) return who + (e.s === me ? ' are' : ' is') + ' closer to home';
      return '';
    }
    function jak(r) {
      const W = r.clientWidth, H = r.clientHeight || 400, wide = W > H * 1.15, big = Math.min(W, H) > 560;
      const jk = el('div', 'tg-jk' + (wide ? ' wide' : '')), bd = el('div', 'tg-jb'), side = el('div', 'tg-js'), say = el('div', 'tg-jsay'), hand = el('div', 'tg-jh');
      const cw = Math.floor(wide ? Math.min(big ? 104 : 72, (W - H - 26) / 3, (H - 108) / 2 / 1.4) : Math.min(big ? 104 : 66, (W - 25) / 6, H * 0.115));
      const head = top('Jakaroo', [el('button', 'tg-x tg-q', '?', () => { ctx.feel(8); jHelp = true; r.dataset.key = ''; draw(); })]);
      head.querySelector('.tg-q').setAttribute('aria-label', 'What the cards do');
      if (jHelp) {
        const m = el('div', 'tg-mid'), row = el('div', 'tg-row');
        const again = () => { r.dataset.key = ''; draw(); };
        if (deckOpen || mbOpen) { (deckOpen ? deckPage : mbPage)(r, again); r._ludo = () => {}; return; }
        m.append(jGuide()); row.append(deckKey(again), mbKey(again), el('button', 'tg-b go wide', 'Back to the game', () => { jHelp = false; r.dataset.key = ''; draw(); }));
        r.append(m, row); r._ludo = () => {};
        return;
      }
      const bs = Math.floor(wide ? Math.min(H - 12, W - 3 * cw - 34) : Math.min(W - 12, H - 36 - 38 - cw * 1.4 - 39)), u = bs / (2 * J_V), z = p => [(p[0] + J_V) * u, (p[1] + J_V) * u];
      jk.style.setProperty('--bs', bs + 'px'); jk.style.setProperty('--u', u + 'px'); jk.style.setProperty('--cw', cw + 'px'); jk.style.setProperty('--fs', Math.max(0.52, Math.min(1.7, u * 0.082)).toFixed(2));
      /* Everything on the board is in `zl`, which grows under a finger that chooses. */
      const zl = el('div', 'tg-jz'); zl.innerHTML = jBoard(); bd.append(zl);
      const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); trail.setAttribute('viewBox', [-J_V, -J_V, 2 * J_V, 2 * J_V].join(' ')); trail.setAttribute('class', 'tg-jt'); trail.setAttribute('aria-hidden', 'true');
      const fire = el('div', 'tg-jp'), seats = S.seats.map((s, i) => { const v = (S.col[i] + 3 - jCol0()) % 2 === 0, n = el('div', 'tg-jf' + (v ? ' up' : '')), [x, y] = z(jFace(i)); n.style.left = x + 'px'; n.style.top = y + 'px'; zl.append(n); return n; });
      const marks = el('div', 'tg-jms'); zl.append(fire, trail, marks);
      const skin = mbOf(), toks = S.tk.map((tk, s) => tk.map(() => { const t = el('div', 'tg-jm'); t.append(el('s'), mbMake(el('i'), S.col[s], skin[s])); t.style.setProperty('--pc', L_COLS[S.col[s]]); zl.append(t); return t; }));
      const put = (t, p) => { const [x, y] = z(p); t._at = [x, y]; t.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; };
      /* One marble goes to a place in `ms`, as a ball of glass: off the wood by `hs` ([when,
         how high in units]), its shadow leaving it, what is inside turning with the way it rolls. */
      function roll(t, p, ms, hs, spin) {
        const a = t._at || z(p), b = z(p), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), i = t.querySelector('i'), sh = t.querySelector('s'), gi = t.querySelector('.tg-gi');
        t.style.setProperty('--hop', ms + 'ms'); put(t, p);
        if (still()) return;
        const time = hs[hs.length - 1][0] || ms, k = (f, h) => ({ offset: f, easing: h ? 'cubic-bezier(.5,0,.9,.6)' : 'cubic-bezier(.1,.4,.5,1)' });
        i.animate(hs.map(([f, h]) => Object.assign(k(f / time, h), { transform: 'translateY(' + (-h * u).toFixed(1) + 'px) scale(' + (1 + h * 0.13).toFixed(3) + ')' })), { duration: time });
        sh.animate(hs.map(([f, h]) => Object.assign(k(f / time, h), { transform: 'translate(' + (h * u * 0.45).toFixed(1) + 'px,' + (h * u * 0.35).toFixed(1) + 'px) scale(' + (1 + h * 0.2).toFixed(2) + ')', opacity: 1 / (1 + h * 0.6) })), { duration: time });
        if (d < 1) return;
        if (spin) { gi.animate([{ transform: 'rotate3d(' + -dy + ',' + dx + ',0,0deg)' }, { transform: 'rotate3d(' + -dy + ',' + dx + ',0,' + spin + 'deg)' }], { duration: time, easing: 'cubic-bezier(.2,.5,.4,1)' }); return; }
        t._m = new DOMMatrix().rotateAxisAngle(-dy, dx, 0, Math.min(150, d / (0.69 * u) * 57.3)).multiply(t._m || new DOMMatrix());
        gi.style.transition = 'transform ' + ms + 'ms linear'; gi.style.transform = t._m.toString();
      }
      /* It comes to rest: a last small rock, its shape facing us again. */
      const rest = t => { if (!t._m) return; t._m = null; const gi = t.querySelector('.tg-gi'); gi.style.transition = 'transform .5s cubic-bezier(.3,1.35,.5,1)'; gi.style.transform = 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)'; };
      const settle = () => S.tk.forEach((tk, s) => tk.forEach((p, k) => put(toks[s][k], jSpot(s, k, p))));
      if (wide) { side.append(head, say, hand); jk.append(bd, side); } else { r.append(head); jk.append(bd, say, hand); }
      r.append(jk);

      /* What a finger can do now: [place, what happens], and what glows. */
      let step = null, taps = [], sent = -1, busy = 0, rose = -1;
      const play = m => { sent = S.v; const n = [...hand.children].find(x => x._c === sel); jFrom = n ? { c: sel, p: spot(n) } : null; const c = sel; sel = -1; step = null; ctx.feel(14); act({ a: 'play', c, m: m.id }); if (!host) ui(); };
      const T = () => ({ tk: S.tk, col: S.col, team: S.team, cnt: S.cnt });
      function ui() {
        const me = mine(), my = S.turn === me && S.st === 'play' && sent !== S.v, cards = (S.h && S.h[ctx.id]) || [], w = jWho(T(), me), e = S.ev || {};
        if (!cards.includes(sel)) { sel = -1; step = null; }
        const can = new Map(cards.map(c => [c, my ? jMoves(T(), me, c) : []])), none = my && ![...can.values()].some(l => l.length), ms = my && sel >= 0 ? can.get(sel) : [];
        taps = []; const glow = new Set(), spots = [], burn = new Set();
        /* `id`: the same for the two ends of one choice. `o`: the move, for its trail, and the player it burns. */
        const tap = (p, fn, id, o) => taps.push(Object.assign({ p, fn, id }, o)), tok = (s, k, fn, id, o) => { glow.add(s + '.' + k); tap(jSpot(s, k, S.tk[s][k]), fn, id, Object.assign({ tk: s + '.' + k }, o)); }, mark = (p, fn, t, id, o) => { spots.push([p, t, id]); tap(p, fn, id, o); };
        const at = (x, i) => jSpot(x.s, x.k, x.way[i]), seven = sel >= 0 && jRank(sel) === 7, swap = ms.length && ms[0].sw;
        const own = seven ? [...new Set(ms.map(m => m.parts[0].k))] : swap ? [...new Set(ms.map(m => m.sw[0][1]))] : [];
        if (!step && own.length === 1) step = { k: own[0] };
        let line = '';
        if (seven || swap) {
          own.forEach(k => { if (!step || step.k !== k) tok(w, k, () => { step = { k }; ctx.feel(8); ui(); }, 'k' + k); });
          if (step) toks[w][step.k].classList.add('sel');
        }
        if (seven && step && !step.n) {
          for (let n = 1; n <= 7; n++) { const m = ms.find(x => x.parts[0].k === step.k && x.parts[0].way.length === n); if (m) mark(at(m.parts[0], n - 1), () => { if (n === 7) return play(m); step = { k: step.k, n }; ctx.feel(8); ui(); }, n, 'n' + n, { way: [m.parts[0]] }); }
          line = 'How far?';
        } else if (seven && step) {
          taps = []; glow.clear();
          const l = ms.filter(m => m.a === 'two' && m.parts[0].k === step.k && m.parts[0].way.length === step.n);
          spots.push([at(l[0].parts[0], step.n - 1), step.n]);
          l.forEach(m => { const o = { way: [m.parts[1]] }; tok(w, m.parts[1].k, () => play(m), m.id, o); mark(at(m.parts[1], 6 - step.n), () => play(m), 7 - step.n, m.id, o); });
          tap(jSpot(w, step.k, S.tk[w][step.k]), () => { step = { k: step.k }; ui(); }, 'x');
          line = 'The other one moves ' + (7 - step.n);
        } else if (swap && step) { ms.filter(m => m.sw[0][1] === step.k).forEach(m => tok(m.sw[1][0], m.sw[1][1], () => play(m), m.id)); line = 'Swap with which one?'; }
        else if (!seven && !swap) ms.forEach(m => {
          if (m.a === 'burn') { burn.add(m.to); tap(jFace(m.to), () => play(m), m.id, { to: m.to }); }
          else if (m.a === 'in') { S.tk[w].forEach((p, k) => { if (p < 0) tok(w, k, () => play(m), m.id); }); mark(jHole(jSq(S.col[w], 0)), () => play(m), '', m.id); }
          else { const x = m.parts[0], o = { way: m.parts }; tok(x.s, x.k, () => play(m), m.id, o); mark(at(x, x.way.length - 1), () => play(m), '', m.id, o); }
        });
        toks.forEach((a, s) => a.forEach((t, k) => { t.classList.toggle('can', glow.has(s + '.' + k)); if (!step || s !== w || k !== step.k) t.classList.remove('sel'); }));
        marks.textContent = '';
        spots.forEach(([p, t, id]) => { const n = el('i', '', t || ''), [x, y] = z(p); n.style.left = x + 'px'; n.style.top = y + 'px'; n.style.setProperty('--pc', L_COLS[S.col[w]]); n._id = id; marks.append(n); });
        /* Nothing to choose any more, or something else: the whole board again. */
        if (!taps.length && zoomed) { over(); zoom(null); }
        light(press && press.z ? near(press) : null);
        /* Everyone: the face, their cards behind it, a hand for my team mate. */
        seats.forEach((n, i) => {
          const on = S.turn === i ? 'beat' : '', o = i === me ? el('span', 'tg-opp') : opp(i, 5);
          if (i === me) o.append(face(i, null, on));
          else if (S.team && i === jMate(T(), me)) o.firstChild.append(el('i', '', '\u{1F91D}'));
          n.textContent = ''; n.append(o); n.classList.toggle('burn', burn.has(i));
        });
        hurry(S.st === 'play' && seats[S.turn] ? seats[S.turn].querySelector('.tg-face') : null, my);
        const was = new Map([...hand.children].map(n => [n._c, n.offsetLeft]));
        hand.textContent = '';
        cards.forEach((c, i) => {
          const ok = !my || none || can.get(c).length, b = jCard(c, 'button', () => { if (!my) return; ctx.feel(8); ctx.sound('tap'); sel = sel === c ? -1 : c; step = null; ui(); });
          b._c = c; b.classList.toggle('dim', !ok); b.classList.toggle('sel', c === sel); b.classList.toggle('wait', !my);
          if (!wide) { const f = i - (cards.length - 1) / 2; b.style.setProperty('--fan', f * 2.2 + 'deg'); b.style.setProperty('--dip', (f * f * 1.1).toFixed(1) + 'px'); }
          hand.append(b);
        });
        /* A card rises when chosen; the others close up when one has gone. */
        if (!still()) [...hand.children].forEach(n => {
          const x = was.has(n._c) ? was.get(n._c) - n.offsetLeft : 0;
          if (n._c === sel && rose !== sel) n.animate([{ transform: 'none' }, { transform: 'translateY(-14px) rotateX(16deg) scale(1.08)', offset: 0.55 }, { transform: 'translateY(-9px) rotateX(7deg) scale(1.05)' }], { duration: 230, easing: 'ease-out' });
          else if (n._c === rose && rose !== sel) n.animate([{ transform: 'translateY(-9px) scale(1.05)' }, { transform: 'translateY(var(--dip, 0px)) rotate(var(--fan, 0deg))' }], { duration: 170, easing: 'ease-in' });
          if (x) n.animate([{ translate: x + 'px 0' }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.3,1.3,.5,1)' });
        });
        rose = sel;
        const help = w !== me, told = jTell(e);
        if (!line) line = none ? (sel < 0 ? 'Nothing fits. Pick a card to throw' : '') : my ? (sel < 0 ? (told && e.s !== me ? told : help ? 'You\u2019re home! Help ' + nm(w) : 'Pick a card') : ms.length ? J_SAY(sel) : 'No marble can do that now') : told;
        say.textContent = '';
        if (none && sel >= 0) say.append(el('button', 'tg-b go', '\u{1F525} Throw it', () => { const c = sel, n = [...hand.children].find(x => x._c === c); jFrom = n ? { c, p: spot(n) } : null; sent = S.v; sel = -1; ctx.feel(14); act({ a: 'toss', c }); if (!host) ui(); }));
        else say.append(el('span', '', line));
        head.querySelector('b').textContent = my ? 'Your turn' : S.turn === me ? 'Jakaroo' : nm(S.turn) + '\u2019s turn';
      }
      /* Choosing on the board (owner, 30 December: "zoom in a little bit so you don't
         select an unwanted slot"). Held or slid: the board grows under the finger, the
         marble and where it goes light up with the way between them, letting go plays,
         letting go of nothing plays nothing. A quick tap plays when it can only mean one
         thing; between two close ones the board grows and waits for the next tap. */
      let press = null, zoomed = null, lit = null;
      const Z = Math.max(1.35, Math.min(2.2, 26 / u));
      const inner = e => { const b = bd.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      /* From the finger to a place on the board, however it is grown. */
      const under = ([x, y]) => (zoomed ? [(x - zoomed[0]) / Z + zoomed[0], (y - zoomed[1]) / Z + zoomed[1]] : [x, y]).map(v => v / u - J_V);
      function near(q) {
        const [x, y] = under([q.x, q.y]), max = zoomed ? 34 / (u * Z) : Math.max(1.7, 26 / u);
        let best = null, d = max;
        taps.forEach(t => { const v = Math.hypot(t.p[0] - x, t.p[1] - y); if (v < d) { d = v; best = t; } });
        if (q.up && best && !zoomed) q.two = taps.some(t => t.id !== best.id && (Math.hypot(t.p[0] - x, t.p[1] - y) - d) * u < 16);
        return best;
      }
      function zoom(at) {
        if (at ? zoomed : !zoomed) return;
        zoomed = at; clearTimeout(bd._t);
        if (at) {
          /* It spills over its frame as far as there is room, corners rounded. */
          const b = bd.getBoundingClientRect(), g = ctx.box().getBoundingClientRect(), m = v => -Math.max(0, Math.min(44, v)) + 'px';
          bd.style.setProperty('--clip', [m(b.top - g.top), m(g.right - b.right), m(g.bottom - b.bottom), m(b.left - g.left)].join(' '));
          zl.style.transformOrigin = at[0] + 'px ' + at[1] + 'px'; bd.classList.add('zoom');
        } else bd._t = setTimeout(() => bd.classList.remove('zoom'), 190);
        zl.style.transform = at ? 'scale(' + Z.toFixed(3) + ')' : '';
      }
      const line = x => { const a = [jSpot(x.s, x.k, S.tk[x.s][x.k])].concat(x.way.map(p => jSpot(x.s, x.k, p))).map(p => p.map(v => v.toFixed(2)).join(' ')).join('L'); return '<path d="M' + a + '"/>'; };
      /* The way of what the finger is on; with nothing under it and few to choose from, all, faintly. */
      function light(t) {
        const all = [...new Map(taps.filter(x => x.way).map(x => [x.id, x])).values()], few = !t && !step && all.length < 5 ? all : [];
        trail.innerHTML = (t && t.way ? [t] : few).map(x => x.way.map(line).join('')).join('');
        trail.classList.toggle('on', !!(t && t.way));
        bd.classList.toggle('pick', !!t);
        const ids = t ? taps.filter(x => x.id === t.id) : [];
        toks.forEach((a, s) => a.forEach((n, k) => n.classList.toggle('lit', ids.some(x => x.tk === s + '.' + k))));
        [...marks.children].forEach(n => n.classList.toggle('lit', !!t && n._id === t.id));
        seats.forEach((n, i) => n.classList.toggle('lit', !!t && t.to === i));
        if (t && press && (!lit || lit.id !== t.id)) { ctx.feel(7); ctx.sound('pick'); }
        lit = t;
      }
      const grow = () => { if (!press || press.z) return; press.z = 1; zoom([press.x, press.y]); light(near(press)); };
      const over = () => { if (press) clearTimeout(press.t); press = null; };
      bd.addEventListener('pointerdown', e => {
        if (press || !e.isPrimary || !taps.length) return;
        const [x, y] = inner(e);
        /* My own face still opens my things. */
        if (!zoomed && e.target.closest('.tg-face.me') && !near({ x, y })) return;
        press = { id: e.pointerId, x, y, x0: x, y0: y, z: zoomed ? 1 : 0 };
        try { bd.setPointerCapture(e.pointerId); } catch (_) {}
        if (press.z) light(near(press)); else press.t = setTimeout(grow, 150);
      });
      bd.addEventListener('pointermove', e => {
        if (!press || e.pointerId !== press.id) return;
        const was = [press.x, press.y], to = inner(e);
        [press.x, press.y] = to;
        /* Near an edge the board comes along, so its last holes are in reach. */
        if (press.z && zoomed) {
          const o = zoomed.map((v, i) => { const d = to[i] - was[i]; return (to[i] < 64 && d < 0) || (to[i] > bs - 64 && d > 0) ? Math.max(0, Math.min(bs, v + d * 1.6)) : v; });
          if (o[0] !== zoomed[0] || o[1] !== zoomed[1]) { zoomed = o; zl.style.transformOrigin = o[0] + 'px ' + o[1] + 'px'; }
        }
        if (press.z) light(near(press)); else if (Math.hypot(press.x - press.x0, press.y - press.y0) > 9) grow();
      });
      bd.addEventListener('pointerup', e => {
        if (!press || e.pointerId !== press.id) return;
        const q = press; over();
        [q.x, q.y] = inner(e); q.up = 1;
        const t = near(q);
        if (!q.z && t && q.two) { zoom([q.x, q.y]); light(null); ctx.feel(8); return; }
        const was = zoomed, v = S.v, c = sel; zoom(null); light(null);
        if (!t) { if (!was && step && sel >= 0) { step = null; ui(); } return; }
        /* The board is whole again before the card flies to it. */
        if (!was) return t.fn();
        taps = []; ctx.feel(8);
        setTimeout(() => { if (r.isConnected && S && S.v === v && sel === c) t.fn(); else if (r.isConnected && S) ui(); }, still() ? 0 : 170);
      });
      bd.addEventListener('pointercancel', () => { if (press) { over(); zoom(null); light(null); } });
      bd.addEventListener('contextmenu', e => e.preventDefault());
      /* The pile: the last few lie as they fell. */
      const drop = c => {
        const k = el('span', 'tg-j3'); k.append(c == null ? el('span', 'tg-c none') : jCard(c));
        k.style.setProperty('--rot', tilt(c) * 4.2 + 'deg'); k.style.setProperty('--dx', ((c * 29) % 7 - 3) * u * 0.11 + 'px'); k.style.setProperty('--dy', ((c * 17) % 7 - 3) * u * 0.09 + 'px');
        while (fire.children.length > 4) fire.firstChild.remove();
        fire.append(k); return k;
      };
      /* A card thrown: up off the hand, turning over, down on the pile, a short slide. */
      function throwCard(k, c, from, own) {
        const b = el('span', 'tg-c back'), sh = el('span', 'tg-js3'), q = spot(bd), x = from.x - q.x, y = from.y - q.y, end = 'translate(var(--dx),var(--dy))', rz = tilt(c) * 4.2, n = own ? cw / (4.6 * u) : 0.42, side = x < 0 ? -1 : 1;
        k.classList.add('air'); k.append(b); fire.classList.add('up'); fire.insertBefore(sh, k);
        const f = (px, py, pz, rx, ry, r2, sc) => end + ' translate3d(' + px + 'px,' + py + 'px,' + pz + 'px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) rotateZ(' + r2 + 'deg) scale(' + sc + ')';
        const o = { duration: J_FLY + 90, fill: 'backwards' }, back = own ? 0 : 180 * side;
        k.animate([{ transform: f(x, y, 0, 0, back, own ? 0 : 30 * side, n), easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: f(x * 0.42, y * 0.42, 130, own ? 34 : 20, back * 0.45, rz - 50 * side, (n + 1) / 2), offset: 0.45, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: f(-x * 0.035, -y * 0.035, 0, 0, 0, rz + 7 * side, 1), offset: 0.84, easing: 'ease-out' }, { transform: f(0, 0, 0, 0, 0, rz, 1) }], o);
        sh.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + n + ')', opacity: 0.3 }, { transform: 'translate(' + (x * 0.42 + 16) + 'px,' + (y * 0.42 + 26) + 'px) scale(1.05)', opacity: 0.22, offset: 0.45 }, { transform: 'none', opacity: 0.5, offset: 0.84 }, { transform: 'none', opacity: 0 }], o);
        const done = () => { k.classList.remove('air'); b.remove(); sh.remove(); fire.classList.remove('up'); };
        setTimeout(done, J_FLY + 90);
        /* The cards under it give a little. */
        setTimeout(() => [...fire.querySelectorAll('.tg-j3')].slice(0, -1).forEach((n, i) => n.animate([{ translate: '0 0' }, { translate: (-side * (1 + i)) + 'px 1px', rotate: -side + 'deg' }, { translate: '0 0' }], { duration: 170 })), J_FLY - 10);
      }
      /* The move, seen: the card flies in, then the marbles go. */
      function show(e) {
        const run = ++busy, ok = () => run === busy && r.isConnected && r._ludo, me = mine(), calm = still(), k = drop(e.c);
        const from = jFrom && jFrom.c === e.c && e.s === me ? jFrom.p : spot(seats[e.s]);
        jFrom = null;
        if (!calm) { throwCard(k, e.c, from, e.s === me); ctx.sound('slide'); }
        const when = (ms, fn) => setTimeout(() => { if (ok()) fn(); }, ms);
        when(calm ? 0 : J_FLY - 10, () => { ctx.sound('slap'); if (e.s === me) ctx.feel(12); });
        if (e.e === 'jtoss') return;
        const m = e.m;
        let t = J_FLY + 20;
        /* Knocked away: it flies up, comes down in its own home and bounces out. */
        const back = ([s, j]) => {
          const h = toks[s][j];
          h.style.zIndex = 9; roll(h, jSpot(s, j, -1), 360, [[0, 0], [170, 3.4], [360, 0], [450, 1], [540, 0], [585, 0.25], [630, 0]], 900);
          [360, 540, 630].forEach((ms, i) => setTimeout(() => { if (r.isConnected) ctx.sound('bounce', i); }, ms));
          setTimeout(() => { h.style.zIndex = ''; }, 640);
          if (s === me) ctx.feel([30, 40, 50]);
        };
        const boom = (p, c) => {
          const [x, y] = z(p), at = n => { n.style.left = x + 'px'; n.style.top = y + 'px'; zl.append(n); return n; }, n = at(el('i', 'tg-jx')); setTimeout(() => n.remove(), 380);
          if (calm) return;
          for (let i = 0; i < 7; i++) { const g = at(el('i', 'tg-jq')), w = i * 0.9 + 0.3, d = u * (1.6 + (i % 3) * 0.7); g.style.setProperty('--pc', L_COLS[c]); g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + Math.cos(w) * d + 'px,' + (Math.sin(w) * d - u * 0.6) + 'px) rotate(' + i * 90 + 'deg)', opacity: 1, offset: 0.6 }, { transform: 'translate(' + Math.cos(w) * d * 1.15 + 'px,' + (Math.sin(w) * d + u * 0.5) + 'px) rotate(' + i * 140 + 'deg) scale(.4)', opacity: 0 }], { duration: 430, easing: 'ease-out' }).onfinish = () => g.remove(); }
        };
        const knock = () => { if (!calm) bd.animate([{ translate: '0 0' }, { translate: '2px -1px' }, { translate: '-2px 1px' }, { translate: '0 0' }], 150); };
        (m.parts || []).forEach(x => {
          const n = toks[x.s][x.k], own = x.s === me || e.s === me, L = x.way.length;
          x.way.forEach((p, i) => when(t + i * J_HOP, () => {
            const end = i === L - 1, to = jSpot(x.s, x.k, p), q = z(to), far = n._at && Math.hypot(q[0] - n._at[0], q[1] - n._at[1]) > 2.4 * u, ms = far ? 190 : J_HOP;
            if (!i) ctx.sound('pick');
            n.style.zIndex = 8;
            roll(n, to, ms, far ? [[0, 0], [95, 2.2], [190, 0], [235, 0.3], [280, 0]] : end ? [[0, 0], [ms * 0.5, 0.75], [ms, 0], [ms + 45, 0.22], [ms + 90, 0]] : [[0, 0], [ms * 0.5, 0.42], [ms, 0]]);
            const h = x.hit.filter(y => y[2] === i);
            when(ms, () => {
              if (h.length) { ctx.sound('clack'); knock(); h.forEach(y => { boom(to, S.col[y[0]]); back(y); }); if (h.some(y => y[0] === me)) setTimeout(() => ctx.sound('wrong'), 200); }
              else ctx.sound(end ? 'set' : 'marble', i);
              if (own) ctx.feel(h.length ? 26 : end ? 12 : 4);
              if (end) rest(n);
            });
          }));
          t += L * J_HOP + (x.hit.length ? 520 : 160);
          when(t - 30, () => { n.style.zIndex = ''; const p = x.way[L - 1]; if (p > 75) { ctx.sound('home'); boom(jSpot(x.s, x.k, p), S.col[x.s]); } });
        });
        if (m.sw) when(t, () => {
          ctx.sound('pick');
          m.sw.forEach(([s, j, , to], i) => { const n = toks[s][j]; n.style.zIndex = 8 + i; roll(n, jSpot(s, j, to), 480, [[0, 0], [240, i ? 1.5 : 3.2], [480, 0], [540, 0.3], [600, 0]], 720); setTimeout(() => { n.style.zIndex = ''; }, 610); });
          when(480, () => { ctx.sound('set'); setTimeout(() => ctx.sound('set'), 55); });
          if (m.sw[1][0] === me) ctx.feel([20, 50, 20]);
        });
        if (m.a === 'burn') when(t, () => { ctx.sound('burn'); const n = el('div', 'tg-jburn'); n.append(el('span', 'tg-c back'), el('i', '', '\u{1F525}')); seats[m.to].append(n); if (m.to === me) ctx.feel([20, 30, 20, 30, 60]); setTimeout(() => n.remove(), 1050); });
        when(jMs(m) - 20, settle);
      }
      r._ludo = () => {
        const e = S.ev || {}, now = jShown !== S.v;
        jShown = S.v;
        if (now) {
          sent = -1;
          if (e.e === 'jplay' || e.e === 'jtoss') show(e);
          else { busy++; settle(); if (!fire.children.length && S.top != null) drop(S.top); }
        }
        ui();
        /* Dealt: each card comes off the middle face down and turns over in the hand. */
        if (now && e.e === 'jdeal' && !still()) [...hand.children].forEach((n, i) => {
          const b = el('span', 'tg-c back'), h = spot(n), q = spot(bd), at = 260 + i * 130, o = { duration: 420, delay: at, fill: 'backwards' };
          b.style.cssText = 'position:absolute;inset:0;z-index:3'; n.append(b);
          n.animate([{ transform: 'translate(' + (q.x - h.x) + 'px,' + (q.y - h.y) + 'px) rotate(' + (150 + i * 20) + 'deg) scale(.6)', opacity: 0, easing: 'cubic-bezier(.2,.7,.4,1)' }, { opacity: 1, offset: 0.08 }, { transform: 'translateY(-10px) rotateY(0deg) scale(1.06)', offset: 0.58, easing: 'ease-in' }, { transform: 'translateY(-12px) rotateY(90deg) scale(1.08)', offset: 0.78, easing: 'ease-out' }, { transform: 'translateY(var(--dip, 0px)) rotate(var(--fan, 0deg))' }], o);
          b.animate([{ opacity: 1 }, { opacity: 1, offset: 0.78 }, { opacity: 0, offset: 0.785 }, { opacity: 0 }], o).onfinish = () => b.remove();
          setTimeout(() => b.remove(), at + 440);
        });
        jOld = ((S.h && S.h[ctx.id]) || []).slice();
      };
      settle();
      if (S.top != null && S.ev && S.ev.c !== S.top) drop(S.top);
      r._ludo();
    }

    /* ---- how to play, playing itself (owner, 28 December) ----
       One small round from the deal to the last card, in seven steps. `at(k)`
       says where every card is after step k; a step flies what changed. A tap
       goes to the next step. Sounds the first time round, if somebody is
       touching the screen; it stops after two rounds, to spare the battery. */
    const D = (r, s) => s * 13 + r - 1, DJ = 52;
    const D_HAND = [D(9, 0), D(5, 3), D(13, 2), D(9, 1), DJ, D(8, 3), D(4, 3), D(2, 2), D(7, 3)], D_TAKE = D(9, 2), D_DROP = D(13, 2), D_ADD = D(8, 3), D_LAST = D(2, 2), D_TOP = D(12, 1);
    const D_TRIO = [D(9, 0), D(9, 1), D(9, 2)], D_RUN = [D(4, 3), D(5, 3), DJ, D(7, 3)];
    const D_SAY = ['Everyone gets 12 cards', 'Take a card: from the pack or the open one', 'Then drop one you don\u2019t need', 'Trio: same number. Run: 4 in a row, one suit. \u2605 is any card', 'Got what the round asks? Lay it down', 'From your next turn, add cards to any group. In a run, the real card can take a \u2605\u2019s place', 'First with no cards wins the round'];
    const D_MS = [2300, 2700, 2700, 3900, 3000, 3000, 3200];
    function demo() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return how('carioca');
      const w = el('div', 'tg-demo'), felt = el('div', 'tg-felt tg-table'), cap = el('p', 'tg-cap'), dots = el('div', 'tg-dots'), tip = el('i', 'tg-tip'), all = new Map();
      D_SAY.forEach(() => dots.append(el('i')));
      w.append(felt, cap, dots);
      w.setAttribute('role', 'button'); w.tabIndex = 0;
      w.setAttribute('aria-label', 'How to play. ' + D_SAY.join('. '));
      let k = demoAt, T1 = 0, cw = 30, W = 0, loud = !!(navigator.userActivation && navigator.userActivation.isActive) && !demoRuns, timers = [];
      const later1 = (ms, fn) => timers.push(setTimeout(() => { if (felt.isConnected) fn(); }, ms));
      const snd = (kind, n) => { if (loud && !document.hidden) ctx.sound(kind, n); };
      const where = n => {
        const p = new Map(), H = cw * 1.34, y1 = 10 + H / 2, y2 = y1 + H + 14, px = W / 2 - cw * 0.62, qx = W / 2 + cw * 0.62;
        const put = (l, y, x0, step, z) => l.forEach((c, i) => p.set(c, { x: x0 + i * step, y, w: cw, up: true, z: z + i }));
        const row = (l, gaps) => { const g = gaps || 0, step = Math.min(cw + 4, (W - 16 - cw - g * cw * 0.35) / Math.max(1, l.length - 1)), full = step * (l.length - 1) + g * cw * 0.35; put(l, y2, W / 2 - full / 2, step, 10); };
        p.set('pack', { x: px, y: y1, w: cw, up: false, z: 1 });
        [...D_HAND, D_TAKE].forEach(c => p.set(c, { x: px, y: y1, w: cw, up: false, z: 2 }));
        p.set(D_TOP, { x: qx, y: y1, w: cw, up: true, z: 3, t: -3 });
        let h = n < 1 ? D_HAND : D_HAND.concat(D_TAKE);
        if (n >= 2) { h = h.filter(c => c !== D_DROP); p.set(D_DROP, { x: qx, y: y1, w: cw, up: true, z: 4, t: 4 }); }
        if (n < 3) row(h);
        else {
          h = [...D_TRIO, ...D_RUN, D_ADD, D_LAST]; row(h, 2);
          h.forEach((c, i) => { p.get(c).x += (i > 6 ? 2 : i > 2 ? 1 : 0) * cw * 0.35; });
        }
        if (n >= 4) {
          const st = Math.min(cw * 0.8, (W / 2 - cw * 2.25 - 14) / 4);
          put(D_TRIO, y1, 8 + cw / 2, st, 20); put(n > 4 ? D_RUN.concat(D_ADD) : D_RUN, y1, W - 8 - cw / 2 - st * 4, st, 24);
          row(n > 4 ? [D_LAST] : [D_ADD, D_LAST]);
        }
        if (n >= 6) p.set(D_LAST, { x: qx, y: y1, w: cw, up: true, z: 40, t: -4 });
        return p;
      };
      const pose = (g, q) => { g.style.zIndex = q.z; g.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px) rotate(' + (q.t || 0) + 'deg)'; g._in.style.transform = 'rotateY(' + (q.up ? 0 : 180) + 'deg)'; g._q = q; };
      const go = (c, q, at, ms, o) => {
        const g = all.get(c), a = g._q;
        pose(g, q);
        if (a.x === q.x && a.y === q.y && a.up === q.up) return;
        const far = Math.hypot(a.x - q.x, a.y - q.y) > cw * 1.2;
        if (far) { g.style.zIndex = 45; later1(at + ms, () => { g.style.zIndex = q.z; }); }
        g.animate(path(a, q, cw, Object.assign({ up: far ? undefined : 0, big: far ? 0.16 : 0 }, o)), { duration: ms, delay: at, fill: 'backwards' });
        if (a.up !== q.up) g._in.animate([{ transform: 'perspective(400px) rotateY(' + (a.up ? 0 : 180) + 'deg)' }, { transform: 'perspective(400px) rotateY(' + (q.up ? 0 : 180) + 'deg)' }], { duration: ms * 0.6, delay: at + ms * 0.18, fill: 'backwards', easing: 'ease-in-out' });
      };
      const press = (pts, at, ms) => { const a = pts[0], b = pts[pts.length - 1], t = q => 'translate(' + q.x + 'px,' + (q.y + cw * 0.25) + 'px)'; tip.animate([{ transform: t(a) + ' scale(1.5)', opacity: 0 }, { transform: t(a) + ' scale(.9)', opacity: 1, offset: 0.2 }, { transform: t(a) + ' scale(.9)', opacity: 1, offset: 0.3 }, { transform: t(b) + ' scale(.9)', opacity: 1, offset: 0.85 }, { transform: t(b) + ' scale(1.5)', opacity: 0 }], { duration: ms, delay: at, easing: 'ease-in-out' }); };
      const lit = l => all.forEach((g, c) => g.classList.toggle('lit', l.includes(c)));
      const text = () => { cap.textContent = D_SAY[k]; [...dots.children].forEach((d, i) => d.classList.toggle('on', i === k)); };
      const tidy = () => { clearTimeout(T1); timers.forEach(clearTimeout); timers = []; all.forEach(g => { g.getAnimations({ subtree: true }).forEach(a => a.cancel()); }); tip.getAnimations().forEach(a => a.cancel()); felt.querySelectorAll('.tg-su').forEach(x => x.remove()); };
      const step = () => {
        tidy(); demoAt = k; text();
        const from = where(k - 1 < 0 ? -1 : k - 1), to = where(k);
        if (k === 0) all.forEach((g, c) => pose(g, c === D_TOP ? Object.assign({}, from.get(c)) : { x: from.get('pack').x, y: from.get('pack').y, w: cw, up: false, z: 2 }));
        else all.forEach((g, c) => pose(g, from.get(c)));
        lit([]);
        if (k === 0) { snd('riffle'); D_HAND.forEach((c, i) => { go(c, to.get(c), 350 + i * 95, 360, { soft: true }); later1(350 + i * 95, () => snd('deal1', i)); }); }
        else if (k === 1) {
          lit(['pack', D_TOP]); press([from.get('pack')], 500, 800);
          later1(1000, () => lit([])); later1(1000, () => snd('slide')); later1(1550, () => snd('flip'));
          to.forEach((q, c) => go(c, q, c === D_TAKE ? 1000 : 1100, c === D_TAKE ? 560 : 300));
        } else if (k === 2 || k === 5 || k === 6) {
          const c = k === 2 ? D_DROP : k === 5 ? D_ADD : D_LAST;
          later1(250, () => { lit([c]); }); press([from.get(c), to.get(c)], 420, 1250);
          later1(800, () => snd('slide')); later1(1450, () => { lit([]); snd('slap'); thud(all.get(c)._in.firstChild); });
          to.forEach((q, x) => go(x, q, x === c ? 800 : 1250, x === c ? 640 : 300, { big: 0.22 }));
          if (k === 5) later1(1500, () => { lit(D_RUN.concat(D_ADD)); snd('tap'); });
          if (k === 6) later1(1560, () => { snd('right', 2); burst(felt, spot(all.get(c)), 14); });
        } else if (k === 3) {
          let i = 0; to.forEach((q, c) => go(c, q, 200 + 40 * i++, 460)); later1(200, () => snd('fan', 9));
          later1(1150, () => { lit(D_TRIO); snd('tap'); }); later1(2250, () => { lit(D_RUN); snd('tap'); });
        } else if (k === 4) {
          lit(D_TRIO.concat(D_RUN));
          D_TRIO.concat(D_RUN).forEach((c, i) => { go(c, to.get(c), 500 + i * 90, 420); later1(900 + i * 90, () => snd('slap', 1)); });
          [D_ADD, D_LAST].forEach(c => go(c, to.get(c), 1100, 300));
          later1(1600, () => { snd('right', 1); lit([]); });
        }
        T1 = setTimeout(next, D_MS[k]);
      };
      const next = () => {
        if (!felt.isConnected) return;
        if (document.hidden) { T1 = setTimeout(next, 1000); return; }
        if (k === D_SAY.length - 1) { demoRuns++; loud = false; demoAt = 0; if (demoRuns > 1) { cap.textContent = '\u21BB Tap to watch again'; return; } k = 0; } else k++;
        step();
      };
      const lay = () => {
        /* As large as the room left allows; beside its words where it is low. */
        const mid = w.parentNode, others = [...mid.children].reduce((n, x) => (x === w ? n : n + x.offsetHeight + 12), 0), side = mid.clientWidth > 380 && mid.clientHeight - others < 215;
        w.classList.toggle('side', side);
        W = felt.clientWidth;
        if (!W) return;
        const free = mid.clientHeight - others - (side ? 0 : 66);
        cw = Math.min(64, (W - 16) / 9, (free - 34) / 2.68);
        if (cw < 21 && others) { w.style.display = 'none'; return; }
        cw = Math.max(21, cw);
        w.style.setProperty('--dh', Math.round(cw * 2.68 + 34) + 'px');
        all.forEach(g => { g.style.setProperty('--cw', cw + 'px'); g.style.left = -cw / 2 + 'px'; g.style.top = -cw * 0.67 + 'px'; });
      };
      [...D_HAND, D_TAKE, D_TOP, 'pack'].forEach(c => { const g = two(c === 'pack' ? -1 : c, false); all.set(c, g); felt.append(g); });
      felt.append(tip);
      const tap = () => { loud = true; demoRuns = 0; k = (k + 1) % D_SAY.length; ctx.feel(6); step(); };
      w.onclick = tap; w.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } };
      requestAnimationFrame(() => {
        lay(); if (demoRuns > 1) { k = 0; demoRuns = 1; } step();
        let was = W; new ResizeObserver(() => { if (felt.isConnected && Math.abs(felt.clientWidth - was) > 2) { was = felt.clientWidth; lay(); step(); } }).observe(felt);
      });
      return w;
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
    addEventListener('resize', () => { spots = null; clearTimeout(sizeT); sizeT = setTimeout(() => { if (!S) return; const b = ctx.box(), r = b && b.querySelector('.tg'); if (r && r._word) return; if (r) r.dataset.key = ''; draw(); }, 120); });
    return { open, msg, leave, thing, others: g => { const o = !S && [...near.values()].find(x => x.s.g !== g && Date.now() - x.at < 13000 && room(x.s)); if (!o) return null; const b = joinKey(o); b.classList.add('near'); return b; }, heardRx, stop: () => stop(), draw, turn, invite, sit, setup, active: () => !!S, busy: () => !!S && S.ph !== 'over' && (host || mine() >= 0), _state: () => S, _secret: () => secret, _push: push };
  }

  root.GirGirTables = { create, GAMES, rules: { C_DRAW, C_PLAY, T_SECS, L_PATH, L_SAFE, lSquare, lWhere, lMoves, lHits, lSeats, lBest, C_ROUNDS, cSolve, cFits, cSides, cSwaps, cSwap, cIs, cAdd, cRank, cSuit, cJoker, cPts, cName, cWaste, WLIST, J_DEAL, jSq, jRel, jWay, jStep, jApply, jMoves, jBest, jHome, jMate, jWho, jOn, jRank, jRed } };
})(typeof window === 'undefined' ? globalThis : window);
