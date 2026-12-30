// Two pretend phones in Chrome that really link and talk (npm run phones).
// No server and no internet: a stand-in local network carries the notes.
//
// For a test of your own, import { phones } and use the two pages:
//   const { ann, bob, link, close } = await phones();
//   (phones({ more: ['Cat', 'Dan'] }) adds phones: `others`)
//   await link(); await ann.in("setVoice('batman')"); await close();
// page.in(code) runs code inside the page's own closure.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';

function chromium() {
  for (const name of ['playwright', 'playwright-core']) {
    try { return createRequire(import.meta.url)(name).chromium; } catch (e) {}
    try { return createRequire('/')(name).chromium; } catch (e) {}
  }
  console.error('Playwright is missing. On a Mac: npm install --no-save playwright@1.63.0 && npx playwright install chromium');
  process.exit(2);
}

export async function phones({ width = 412, height = 800, page: path = '/cell/index.html', more = [], fresh = false, news = false, app = false } = {}) {
  const site = await serve();
  const browser = await chromium().launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const all = [], errors = [];
  const open = async name => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block', permissions: ['microphone'] });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(name + ': ' + e.message));
    await page.exposeBinding('__lanSend', async (_, data) => {
      for (const p of all) if (p !== page) await p.evaluate(d => document.dispatchEvent(new CustomEvent('girgir:lan', { detail: d })), { data, from: name }).catch(() => {});
    });
    await page.addInitScript(who => {
      window.GIRGIR_ENDPOINT = 'http://localhost:9';
      window.girgirLan = { start: async () => true, stop: async () => {}, send: async d => window.__lanSend(d) };
      if (!localStorage.getItem('girgir-name')) localStorage.setItem('girgir-name', who);
      localStorage.setItem('girgir-tour', 'done');
    }, name);
    /* `app`: as in the Android app, which keeps the call alive without the microphone. */
    if (app) await page.addInitScript(() => { window.GIRGIR_KEEPS_ALIVE = true; });
    /* `fresh`: a phone that has not agreed to the rules yet. */
    if (!fresh) await page.addInitScript(() => localStorage.setItem('girgir-agreed', '{"v":99}'));
    /* `news`: leave What's new (src/app/30c-news.js) to come up after an update. */
    if (!news) await page.addInitScript(() => localStorage.setItem('girgir-news', '99999'));
    await page.route(u => /\/app\.js$/.test(u.pathname), async route => {
      const r = await route.fetch(), body = await r.text(), end = body.lastIndexOf('})();');
      await route.fulfill({ response: r, body: body.slice(0, end) + 'window.__t = s => eval(s);\n' + body.slice(end) });
    });
    page.in = code => page.evaluate(s => window.__t(s), code);
    all.push(page);
    await page.goto(site.url + path);
    await page.waitForFunction(() => window.__t);
    return page;
  };
  const ann = await open('Ann'), bob = await open('Bob'), others = [];
  for (const name of more) others.push(await open(name));
  const link = async (name = 'Home') => {
    const key = await ann.in('b64u(crypto.getRandomValues(new Uint8Array(16)))');
    for (const p of all) await p.in(`houseSave(newHouseRecord(${JSON.stringify(key)}, ${JSON.stringify(name)})); updateHouseUi(); houseStart(); 0`);
    for (const p of all) await p.waitForFunction(n => window.__t('joinedExtras().length') >= n, all.length - 1, { timeout: 40000 });
  };
  /* The No internet page pairs with two codes, as the cameras would read them. */
  const pairByCode = async () => {
    await ann.in('createChannel()');
    const offer = await ann.in('standbyCode');
    await bob.in(`ensureMic().then(() => takeOffer(${JSON.stringify(offer)}))`);
    await ann.in(`takeAnswer(${JSON.stringify(await bob.in('ui.codeText.value'))})`);
    for (const p of [ann, bob]) await p.waitForFunction(() => window.__t("!!pc && pc.connectionState === 'connected' && channelUp"), null, { timeout: 30000 });
  };
  return { ann, bob, others, link, pairByCode, errors, url: site.url, close: async () => { await browser.close(); site.close(); } };
}

/* Sound that reached this phone so far. */
export const heard = page => page.in(`Promise.all([pc, ...extras.map(x => x.pc)].filter(Boolean).map(p => p.getStats()))
  .then(all => all.flatMap(s => [...s.values()]).filter(r => r.type === 'inbound-rtp' && r.kind === 'audio')
  .reduce((n, r) => n + (r.totalAudioEnergy || 0), 0))`);
export const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

let bad = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));

/* One page: link, be heard only while talking (both ways), fit, end. */
async function smoke(name, path, connect) {
  const lines = [], say = (good, t) => { if (!good) bad++; lines.push((good ? '  ok   ' : '  FAIL ') + t); };
  let t;
  try {
    t = await phones({ page: path });
    say(await sideways(t.ann) <= 0, 'the start screen fits');
    const t0 = Date.now();
    await connect(t);
    say(true, `Ann and Bob link (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    await wait(1500);
    for (const [who, from, to] of [['Bob hears Ann', t.ann, t.bob], ['Ann hears Bob', t.bob, t.ann]]) {
      const a = await heard(to); await wait(1500);
      const b = await heard(to);
      await from.in('talkDown(); 0'); await wait(3000);
      const c = await heard(to);
      await from.in('talkRelease(); 0'); await wait(1500);
      const quiet = b - a, loud = c - b;
      say(loud > 1e-4 && loud > quiet * 5, `${who} talk, and nothing before (${loud.toExponential(1)} / ${quiet.toExponential(1)})`);
    }
    for (const [w, h] of [[412, 800], [360, 690], [320, 568]]) {
      await t.ann.setViewportSize({ width: w, height: h }); await wait(400);
      const over = await sideways(t.ann);
      say(over <= 0, `the call screen fits ${w} x ${h}` + (over > 0 ? ` (${over} px too wide)` : ''));
    }
    await t.ann.in('hangUp(); 0'); await wait(2500);
    say(await t.ann.in('!channelUp'), 'the call ends');
  } catch (e) { say(false, e.message.split('\n')[0]); }
  if (t) {
    say(!t.errors.length, 'no errors in the page' + (t.errors.length ? ': ' + t.errors.slice(0, 3).join(' | ') : ''));
    await t.close();
  }
  console.log(name + '\n' + lines.join('\n'));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await Promise.all([
    smoke('Internet page, a group', '/cell/index.html', t => t.link()),
    smoke('No internet page, two codes', '/index.html', t => t.pairByCode())
  ]);
  console.log(bad ? `\n${bad} to fix` : '\nAll good');
  process.exit(bad ? 1 : 0);
}
