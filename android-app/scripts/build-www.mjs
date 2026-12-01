// Packs Girgir (Wi-Fi mode, the site root) and Girgir 5G (cell/) into www/
// for the Android app, and loads native.js first on both pages.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..');
const site = join(app, '..');
const www = join(app, 'www');

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });

const files = ['index.html', 'app.js', 'styles.css', 'diag.html', 'manifest.webmanifest',
  'version.json', 'icon-192.png', 'icon-512.png'];
for (const f of files) cpSync(join(site, f), join(www, f));
cpSync(join(site, 'vendor'), join(www, 'vendor'), { recursive: true });
cpSync(join(site, 'cell'), join(www, 'cell'), { recursive: true });
cpSync(join(app, 'native.js'), join(www, 'native.js'));
cpSync(join(app, 'native-voice.js'), join(www, 'native-voice.js'));

function inject(page, src) {
  const p = join(www, page);
  const html = readFileSync(p, 'utf8');
  const tag = '<meta charset="utf-8">';
  if (!html.includes(tag)) throw new Error(page + ': no charset tag to load native.js after');
  writeFileSync(p, html.replace(tag, tag + '\n<script src="' + src + '"></script>'));
}
// native-voice.js first, so native.js lands before it (each goes right after the charset tag).
inject('index.html', 'native-voice.js');
inject('cell/index.html', '../native-voice.js');
inject('index.html', 'native.js');
inject('cell/index.html', '../native.js');

const wifi = JSON.parse(readFileSync(join(site, 'version.json'), 'utf8')).version;
const cell = JSON.parse(readFileSync(join(site, 'cell', 'version.json'), 'utf8')).version;
const name = (wifi >= 100 ? (wifi / 100).toFixed(2) : '0.' + String(wifi).padStart(2, '0')) + '-5g0.' + String(cell).padStart(2, '0');
writeFileSync(join(app, 'version-name.txt'), name + '\n');
console.log('www ready:', name, existsSync(join(www, 'cell', 'index.html')) ? '(both modes)' : '');
