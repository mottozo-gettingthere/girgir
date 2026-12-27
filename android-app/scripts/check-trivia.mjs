// Checks vendor/trivia.js: every question has four different answers and fits
// the screen, no key is used twice, and tens of thousands of picks never repeat.
import { createRequire } from 'node:module';
const T = createRequire(import.meta.url)('../../vendor/trivia.js');
let bad = 0;
const err = (...a) => { bad++; if (bad < 40) console.log('BAD', ...a); };
const keys = new Map(), texts = new Map();
for (const b of T.bank) {
  if (keys.has(b.k)) err('same key', b.make().q, '|', keys.get(b.k)); 
  for (let i = 0; i < 12; i++) {
    const m = b.make(), all = [m.right, ...m.wrong];
    if (i === 0) { keys.set(b.k, m.q); const id = m.q + '>' + m.right; if (texts.has(id)) err('same question', id); texts.set(id, 1); }
    if (m.wrong.length !== 3 || new Set(all.map(x => String(x).toLowerCase())).size !== 4) err('answers', m.q, all);
    if (all.some(x => x == null || x === '' || /[=;`]|undefined/.test(x))) err('odd answer', m.q, all);
    if ([...m.q].length > 120 || all.some(x => [...x].length > 40)) err('long', m.q, all);
    if (![1, 2, 3].includes(b.l)) err('level', m.q);
  }
}
const per = {};
T.topics.forEach(t => { per[t.id] = [1, 2, 3].map(l => T.bank.filter(b => b.t === t.id && b.l === l).length).join('/'); });
console.log('bank', T.bank.length, per);
// Play each topic and level far past the end of its bank.
for (const topics of [[], ...T.topics.map(t => [t.id])]) for (const level of topics.length ? [0, 1, 3] : [0]) {
  const seen = new Set(), n = topics.length ? 900 : 12000; let last = '', off = 0, endless = 0, prev = '';
  let used = new Set();
  for (let i = 0; i < n; i++) {
    if (i % 20 === 0) used = new Set();
    const q = T.pick({ topics, level, seen, used, last });
    if (!q) { err('none left', topics, level, i); break; }
    if (seen.has(q.k)) err('repeat', q.q);
    if (new Set(q.a).size !== 4 || q.c < 0 || q.h.includes(q.c) || q.h.length !== 2) err('shape', q);
    if (topics.length && !topics.includes(q.t)) off++;
    if (q.e) endless++;
    seen.add(q.k); used.add(q.f); last = q.t;
  }
  console.log((topics[0] || 'all').padEnd(8), 'level', level, n, 'questions, no repeats;', endless, 'endless,', off, 'from other topics; written left', T.left(seen, topics, level));
}
console.log(bad ? bad + ' problems' : 'all good');
process.exit(bad ? 1 : 0);
