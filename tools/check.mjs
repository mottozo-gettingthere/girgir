// The quick checks before every push (npm run check). GitHub runs them too.
// Each one is here because it once broke a release, or would.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { stale } from './build.mjs';
import { read, root, show, versions } from './versions.mjs';

let bad = 0;
const ok = t => console.log('  ok   ' + t);
const fail = t => { bad++; console.log('  FAIL ' + t); };
const node = (...a) => spawnSync(process.execPath, a, { cwd: root, encoding: 'utf8' });

// 0. The pages are what src/ makes. Editing app.js itself would be lost.
try {
  const old = stale();
  if (old.length) fail('not what src/ makes: ' + old.join(', ') + '\n       Change src/, then npm run build. If you edited one of these by hand, move that edit into src/ first.');
  else ok('both pages match src/');
} catch (e) { fail('src/: ' + e.message); }

// 1. Every script parses.
const files = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '*.js', '*.mjs'], { cwd: root, encoding: 'utf8' })
  .stdout.split('\n').filter(f => f && !f.startsWith('src/') && existsSync(join(root, f)));
if (!files.length) fail('no scripts found (is this a git checkout?)');
const broken = files.filter(f => {
  // The Worker is a module in a .js file: parse it as one.
  const r = f === 'turn-worker/worker.js'
    ? spawnSync(process.execPath, ['--input-type=module', '--check'], { cwd: root, encoding: 'utf8', input: read(f) })
    : f.startsWith('tools/') || f.endsWith('.mjs') ? node('--check', f)
    : spawnSync(process.execPath, ['--input-type=commonjs', '--check'], { cwd: root, encoding: 'utf8', input: read(f) });
  if (r.status) fail(f + ' does not parse\n' + r.stderr.split('\n').slice(0, 6).join('\n'));
  return r.status;
});
if (files.length && !broken.length) ok(files.length + ' scripts parse');

// 2. No name used twice in the one-closure pages: the second silently
//    replaces the first (1.01 shipped with Add friend broken this way).
const KNOWN = { 'cell/app.js': ['showNet'] }; // an old unused pair
for (const f of ['app.js', 'cell/app.js']) {
  const seen = new Set(), twice = new Set();
  for (const m of read(f).matchAll(/^(?:(?:async )?function\*? ?|(?:var|let|const|class) )([\w$]+)/gm)) {
    if (seen.has(m[1])) twice.add(m[1]);
    seen.add(m[1]);
  }
  for (const n of KNOWN[f] || []) twice.delete(n);
  if (twice.size) fail(f + ' uses a name twice: ' + [...twice].join(', ')); else ok(f + ' has no name clash');
}

// 3. The same version everywhere, or phones keep old files or never update.
for (const page of ['wifi', 'cell']) {
  const v = versions(page), same = v.every(x => x.n && x.n === v[0].n);
  if (same) ok((page === 'wifi' ? 'No internet ' : 'Internet ') + show(v[0].n) + ' in all three places');
  else fail('versions differ (npm run bump): ' + v.map(x => x.file + ' ' + x.n).join(', '));
}

// 4. Every file kept for offline use exists: one missing and none are kept.
for (const f of ['sw.js', 'cell/sw.js']) {
  const list = /const ASSETS = \[([\s\S]*?)\]/.exec(read(f));
  const names = list ? [...list[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [];
  const gone = names.filter(n => !existsSync(join(root, dirname(f), n)));
  if (!names.length) fail(f + ': no offline list found');
  else if (gone.length) fail(f + ' lists missing files: ' + gone.join(', ')); else ok(f + ' offline files all exist');
}

// 5. What's new tells people about this very version (src/app/30c-news.js).
{
  const m = /\{ n: (\d+), c: (\d+), d: '(\d{4}-\d\d-\d\d)'/.exec(read('src/app/30c-news.js')), w = versions('wifi')[0].n, c = versions('cell')[0].n;
  if (!m || +m[1] !== w || +m[2] !== c) fail(`What's new: put an entry for ${show(w)} / ${show(c)} at the top of NEWS in src/app/30c-news.js`); else ok(`What's new is written for ${show(w)}`);
}

// 6. The trivia bank.
const t = node('android-app/scripts/check-trivia.mjs');
if (t.status || /^BAD/m.test(t.stdout)) fail('trivia\n' + (t.stdout + t.stderr).slice(0, 1500)); else ok('trivia questions');

// 7. CLAUDE.md is read in full by every session: keep it short.
const kb = Math.round(Buffer.byteLength(read('CLAUDE.md')) / 1024);
if (kb > 40) fail(`CLAUDE.md is ${kb} KB (40 at most): move the detail to docs/notes/`); else ok(`CLAUDE.md is ${kb} KB`);

console.log(bad ? `\n${bad} to fix` : '\nAll good');
process.exit(bad ? 1 : 0);
