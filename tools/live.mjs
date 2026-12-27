// After a merge (npm run live): is what is live the same as this checkout?
// Reads public addresses only and changes nothing.
import { read, show } from './versions.mjs';

const SITE = 'https://mottozo-gettingthere.github.io';
const WORKER = 'https://girgir-turn.mottozo.workers.dev';
let bad = 0;
const line = (good, t) => { if (!good) bad++; console.log((good ? '  ok   ' : '  FAIL ') + t); };
const get = async (url, o) => {
  try { return await fetch(url, { ...o, signal: AbortSignal.timeout(15000) }); }
  catch (e) { return { ok: false, status: e.cause?.code || e.name, json: async () => ({}) }; }
};

for (const [name, file] of [['No internet', 'version.json'], ['Internet', 'cell/version.json']]) {
  const here = JSON.parse(read(file)).version;
  const r = await get(`${SITE}/girgir/${file}?${Date.now()}`);
  const there = r.ok ? (await r.json()).version : null;
  line(there === here, `website, ${name}: ${there ? show(there) : 'no answer (' + r.status + ')'}, here ${show(here)}`);
}
const headers = { Origin: SITE };
const turn = await get(WORKER + '/', { method: 'POST', headers });
line(turn.ok && (await turn.json()).iceServers, 'server hands out relay details (' + turn.status + ')');
const key = await get(WORKER + '/wakekey', { headers });
line(key.ok && (await key.json()).key, 'server can wake website apps (' + key.status + ')');
process.exit(bad ? 1 : 0);
