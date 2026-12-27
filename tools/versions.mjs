// Every place that carries a version number, for the two pages.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const read = f => readFileSync(join(root, f), 'utf8');
export const show = n => n >= 100 ? (n / 100).toFixed(2) : '0.' + String(n).padStart(2, '0');

export const PLACES = {
  wifi: [
    ['app.js', /^(const APP_VERSION = )(\d+)(;)/m],
    ['version.json', /("version":\s*)(\d+)()/],
    ['sw.js', /^(const CACHE = 'girgir-v)(\d+)(';)/m]
  ],
  cell: [
    ['cell/app.js', /^(const APP_VERSION = )(\d+)(;)/m],
    ['cell/version.json', /("version":\s*)(\d+)()/],
    ['cell/sw.js', /^(const CACHE = PREFIX \+ 'v)(\d+)(';)/m]
  ]
};

/* app.js and cell/app.js are made from src/: the number is changed there. */
export const SOURCE = {
  file: 'src/app/01-start.js',
  wifi: /^(\/\/#wifi\nconst APP_VERSION = )(\d+)(;)/m,
  cell: /^(\/\/#cell\nconst APP_VERSION = )(\d+)(;)/m
};

export function versions(page) {
  return PLACES[page].map(([file, re]) => {
    const m = re.exec(read(file));
    return { file, n: m ? +m[2] : null };
  });
}
