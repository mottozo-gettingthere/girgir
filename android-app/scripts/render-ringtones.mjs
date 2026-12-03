#!/usr/bin/env node
/* Renders GirGir's ringtones to the Android app's ring files, from the very
   code the pages play them with: the "ringtones" section of app.js (between
   ringtones:start and ringtones:end), run in Chromium's OfflineAudioContext.

   Each file is one cycle of the ring as it sounds while repeating (cycle two
   of three, so the echo of the cycle before is in it), which Android loops
   for as long as the phone rings. Needs Playwright with Chromium and ffmpeg
   with libvorbis (both are in GirGir's cloud sessions).

     node scripts/render-ringtones.mjs            write res/raw/ring_*.ogg
     node scripts/render-ringtones.mjs --wav DIR  also keep WAVs (3 cycles) in DIR
     node scripts/render-ringtones.mjs --section FILE  use FILE instead of app.js

   It also prints each tone's level and the vibration pattern Ringer.java
   uses for it (the same notes, felt). Tones marked `later` are skipped (and
   their old file removed). */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..', '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const src = readFileSync(opt('--section') || join(repo, 'app.js'), 'utf8');
const a = src.indexOf('/* ringtones:start'), b = src.indexOf('/* ringtones:end */');
if (a < 0 || b < 0) throw new Error('No ringtones section found');
const section = src.slice(a, b);
const wavDir = opt('--wav');
const outDir = opt('--out') || join(repo, 'android-app', 'android', 'app', 'src', 'main', 'res', 'raw');
const RATE = 44100;

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node-tools/node_modules/playwright'); }

const browser = await playwright.chromium.launch();
const page = await browser.newPage();
const tones = await page.evaluate(async ({ code, rate }) => {
  const RING = new Function(code + '\nreturn { RING_TONES, ringBus, ringCycle, ringFeel };')();
  const out = {};
  for (const [key, tone] of Object.entries(RING.RING_TONES)) {
    if (!tone.notes || tone.later) continue;
    const n = Math.ceil(tone.cycle * 3 * rate);
    const ctx = new OfflineAudioContext(1, n, rate);
    const { bus } = RING.ringBus(ctx, ctx.destination, tone, 1);
    for (let c = 0; c < 3; c++) RING.ringCycle(ctx, bus, key, c * tone.cycle);
    const buf = await ctx.startRendering();
    out[key] = { cycle: tone.cycle, feel: RING.ringFeel(key), data: Array.from(buf.getChannelData(0)) };
  }
  return { out, later: Object.keys(RING.RING_TONES).filter(k => RING.RING_TONES[k].later) };
}, { code: section, rate: RATE }).then(r => {
  r.later.forEach(k => {
    const old = join(outDir, 'ring_' + k + '.ogg');
    if (existsSync(old)) { rmSync(old); console.log(k.padEnd(7), 'kept for later: removed', old.replace(repo + '/', '')); }
  });
  return r.out;
});
await browser.close();

function wav(samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return b;
}
/* ringFeel's spans in Android's form: wait, on, off, on, ..., the pause. */
function vibration({ spans, cycle }) {
  const p = [];
  let t = 0;
  spans.forEach(([s, e]) => { p.push(s - t, e - s); t = e; });
  p.push(cycle - t);
  return p;
}

mkdirSync(outDir, { recursive: true });
if (wavDir) mkdirSync(wavDir, { recursive: true });
const tmp = join(tmpdir(), 'girgir-ring-' + process.pid);
mkdirSync(tmp, { recursive: true });
for (const [key, t] of Object.entries(tones)) {
  const len = Math.round(t.cycle * RATE);
  const loop = t.data.slice(len, 2 * len);
  let peak = 0, sum = 0;
  loop.forEach(s => { peak = Math.max(peak, Math.abs(s)); sum += s * s; });
  const rms = Math.sqrt(sum / loop.length);
  const w = join(tmp, key + '.wav');
  writeFileSync(w, wav(loop));
  if (wavDir) writeFileSync(join(wavDir, key + '-3x.wav'), wav(t.data));
  const ogg = join(outDir, 'ring_' + key + '.ogg');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', w, '-c:a', 'libvorbis', '-q:a', '5', '-map_metadata', '-1', ogg]);
  console.log(key.padEnd(7), 'cycle', t.cycle.toFixed(3) + ' s', 'peak', (20 * Math.log10(peak)).toFixed(1) + ' dB',
    'rms', (20 * Math.log10(rms)).toFixed(1) + ' dB', '->', ogg.replace(repo + '/', ''));
  console.log('        vibration', JSON.stringify(vibration(t.feel)));
}
rmSync(tmp, { recursive: true, force: true });
