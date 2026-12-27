// Makes both pages from the one source in src/ (npm run build).
//
// A line is in both pages unless a marker on a line of its own says otherwise:
//   //#wifi   only the No internet page (/) from here
//   //#cell   only the Internet page (/cell/) from here
//   //#both   both again (every file starts like this)
// In CSS they are written /*#wifi*/, in HTML <!--#wifi-->. The markers never
// reach the pages. Files are joined in the order of their names.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from './versions.mjs';

const SETS = [
  { from: 'src/app', wifi: 'app.js', cell: 'cell/app.js' },
  { from: 'src/css', wifi: 'styles.css', cell: 'cell/styles.css' },
  { from: 'src/index.html', wifi: 'index.html', cell: 'cell/index.html' }
];
const MARK = /^\s*(?:\/\/|\/\*|<!--)#(.*?)\s*(?:\*\/|-->)?\s*$/;

/* The finished pages: { 'app.js': text, ... } */
export function pages() {
  const out = {};
  for (const set of SETS) {
    const files = set.from.endsWith('.html') ? [set.from]
      : readdirSync(join(root, set.from)).filter(f => /^\d.*\.(js|css)$/.test(f)).sort().map(f => set.from + '/' + f);
    const lines = { [set.wifi]: [] };
    let cell = set.cell;
    lines[cell] = [];
    files.forEach((file, i) => {
      const src = readFileSync(join(root, file), 'utf8').split('\n');
      // The line break that ends a file joins it to the next one.
      if (i < files.length - 1) { if (src.pop() !== '') throw new Error(file + ' must end with a line break'); }
      let who = 'both';
      src.forEach((line, n) => {
        const m = MARK.exec(line);
        if (m) {
          const to = /^file (\S+)$/.exec(m[1]);
          if (to) lines[cell = to[1]] = [];
          else if (['wifi', 'cell', 'both'].includes(m[1])) who = m[1];
          else throw new Error(`${file}:${n + 1} unknown marker: ${line.trim()}`);
          return;
        }
        if (who !== 'cell') lines[set.wifi].push(line);
        if (who !== 'wifi') lines[cell].push(line);
      });
    });
    const names = Object.keys(lines);
    names.forEach(name => {
      // A page file that another follows still ends with its own line break.
      const more = name !== set.wifi && name !== names[names.length - 1];
      out[name] = lines[name].join('\n') + (more ? '\n' : '');
    });
  }
  return out;
}

/* The page files that are not what src/ makes. */
export const stale = () => Object.entries(pages()).filter(([f, text]) => {
  try { return readFileSync(join(root, f), 'utf8') !== text; } catch (e) { return true; }
}).map(([f]) => f);

/* Never write over an edit made by hand: a page file may be replaced only if
   it is what the last build made here, or what the last commit holds. */
const LAST = join(root, '.last-build.json');
const hash = t => createHash('sha256').update(t).digest('hex');
function byHand(files) {
  let last = {};
  try { last = JSON.parse(readFileSync(LAST, 'utf8')); } catch (e) { /* first build here */ }
  return files.filter(f => {
    let now;
    try { now = readFileSync(join(root, f), 'utf8'); } catch (e) { return false; }
    if (hash(now) === last[f]) return false;
    const r = spawnSync('git', ['show', 'HEAD:' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
    return r.status !== 0 || r.stdout !== now;
  });
}

export function build(force) {
  const made = pages(), old = stale(), mine = force ? [] : byHand(old);
  if (mine.length) {
    console.error('Edited by hand, so not replaced: ' + mine.join(', ') + `
Move the edit into src/ (git diff ${mine[0]} shows it), then: npm run build -- --force`);
    process.exit(1);
  }
  for (const f of old) writeFileSync(join(root, f), made[f]);
  writeFileSync(LAST, JSON.stringify(Object.fromEntries(Object.entries(made).map(([f, t]) => [f, hash(t)]))));
  return old;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const done = build(process.argv.includes('--force'));
  console.log(done.length ? 'Made: ' + done.join(', ') : 'Both pages are already up to date');
}
