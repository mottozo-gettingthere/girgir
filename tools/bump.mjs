// Moves both pages to the next version, everywhere it is written.
//   npm run bump             next version of both pages
//   npm run bump -- 118 65   these exact versions
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, stale } from './build.mjs';
import { PLACES, SOURCE, read, root, show, versions } from './versions.mjs';

const asked = process.argv.slice(2).map(Number);
if (asked.length && (asked.length !== 2 || asked.some(n => !Number.isInteger(n) || n < 1))) {
  console.error('Use: npm run bump, or npm run bump -- 118 65');
  process.exit(1);
}
if (stale().length) { console.error('First: npm run build (' + stale().join(', ') + ')'); process.exit(1); }
const plan = ['wifi', 'cell'].map((page, i) => {
  const now = versions(page);
  if (now.some(v => v.n === null)) throw new Error('no version found in ' + now.filter(v => v.n === null).map(v => v.file));
  const top = Math.max(...now.map(v => v.n)), next = asked[i] || top + 1;
  if (next < top) { console.error(page + ' is already at ' + top + ': phones never go back to a lower number.'); process.exit(1); }
  return { page, top, next };
});
for (const { page, top, next } of plan) {
  const put = (file, re) => {
    if (!re.test(read(file))) throw new Error('no version found in ' + file);
    writeFileSync(join(root, file), read(file).replace(re, (all, a, n, b) => a + next + b));
  };
  put(SOURCE.file, SOURCE[page]);
  for (const [file, re] of PLACES[page]) if (!file.endsWith('app.js')) put(file, re);
  console.log(`${page === 'wifi' ? 'No internet' : 'Internet'}: ${show(top)} -> ${show(next)}`);
}
build();
