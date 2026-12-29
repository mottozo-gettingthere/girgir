/* ----- A thing beside you (owner, 29 December) -----
   Coffee, music, a yo-yo... a status you see: beside your avatar in the call and at the
   game tables, gone after 3 hours like the written one. It travels in the profile (it)
   and on the seat of a game. One drawing each, where a face is a circle of 33 round 0,0
   and `c` is its colour, for the hands. Smokers puff for 8 seconds, then rest for 12
   (th-on, th-off, th-rest). */
const thSmoke = (x,y,r=6)=>[0,1,2].map(i=>`<circle class="o s" style="--x:${[7,-3,11][i]}px;--d:${-.95*i}s" cx="${x}" cy="${y}" r="${r}" fill="#dfe8ec"/>`).join('');
const thHand = (x,y,c)=>`<circle cx="${x}" cy="${y}" r="7.5" fill="${c}" stroke="#0a0e11" stroke-width="2"/>`;
const thSteam = (x, y, i) => `<path class="o" d="M${x} ${y}q-5-5 0-10t0-10" fill="none" stroke="#dfe8ec" stroke-width="3" stroke-linecap="round" style="animation:th-steam 2.6s infinite ease-out;--d:${i ? -1.3 : 0}s"/>`;
var thIds = 0;
const thPhone = (id,inner)=>`<clipPath id="${id}"><rect x="42" y="-15" width="29" height="50" rx="4"/></clipPath><rect x="38.500" y="-19" width="36" height="58" rx="7.500" fill="#e9eff1"/><rect x="42" y="-15" width="29" height="50" rx="4" fill="#0a0e11"/><g clip-path="url(#${id})">${inner}</g>`;
const thPost = (y,c,e)=>`<g transform="translate(44.500 ${y})"><rect width="24" height="19" rx="3" fill="#22313a"/><circle cx="5" cy="5" r="2.500" fill="${c}"/><rect x="9.500" y="3.500" width="11" height="2.600" rx="1.300" fill="#7d9097"/><rect x="2.500" y="10" width="19" height="6.500" rx="2" fill="${c}"/></g>`;
const THINGS = {
  cigar: ['Cigar', 'Having a cigar', c => `<g style="transform-origin:11px 16px;animation:th-rest 20s infinite ease-in-out"><path d="M11 16 L54 7" stroke="#0a0e11" stroke-width="14" stroke-linecap="round"/><path d="M11 16 L54 7" stroke="#8a5128" stroke-width="10.500" stroke-linecap="round"/><path d="M14 13 L52 5" stroke="#b0713c" stroke-width="2.500" stroke-linecap="round"/><path d="M25 13.100 L31 11.800" stroke="#ffc94d" stroke-width="10.500"/><path d="M26.500 12.800 L29.500 12.100" stroke="#d6453d" stroke-width="5"/><path d="M53 7.200 L58 6.200" stroke="#ff7a2e" stroke-width="10.500"/><path style="animation:th-glow 1.500s infinite" d="M53 7.200 L58 6.200" stroke="#ffd34d" stroke-width="7"/><path d="M58 6.200 L63 5.100" stroke="#b9c3c6" stroke-width="10" stroke-linecap="round"/><g style="animation:th-off 20s infinite">${thHand(36,19,c)}</g></g><g style="animation:th-on 20s infinite">${thSmoke(65,-4)}</g>`],
  shisha: ['Shisha', 'On a shisha', c => `<g style="animation:th-on 20s infinite"><path d="M60 14 C44 48 26 44 14 17" fill="none" stroke="#0a0e11" stroke-width="8"/><path d="M60 14 C44 48 26 44 14 17" fill="none" stroke="#d6453d" stroke-width="5"/><path d="M60 14 C44 48 26 44 14 17" fill="none" stroke="#ffc94d" stroke-width="5" stroke-dasharray="3 6"/></g><g style="animation:th-off 20s infinite"><path d="M60 14 C48 10 38 20 44 29 C49 37 38 42 34 33" fill="none" stroke="#0a0e11" stroke-width="8"/><path d="M60 14 C48 10 38 20 44 29 C49 37 38 42 34 33" fill="none" stroke="#d6453d" stroke-width="5"/><path d="M60 14 C48 10 38 20 44 29 C49 37 38 42 34 33" fill="none" stroke="#ffc94d" stroke-width="5" stroke-dasharray="3 6"/></g><rect x="60" y="-26" width="6" height="42" rx="2" fill="#ffc94d"/><circle cx="63" cy="-8" r="5.500" fill="#e9a92f"/><circle cx="63" cy="4" r="4.500" fill="#e9a92f"/><path d="M53 -34 h20 l-5 10 h-10z" fill="#b5532f"/><rect x="50" y="-37" width="26" height="4" rx="2" fill="#dfe8ec"/><rect x="54" y="-42" width="8" height="6" rx="1.500" fill="#ff6a2b"/><rect x="64" y="-42" width="8" height="6" rx="1.500" fill="#ff6a2b"/><g style="animation:th-glow 1.800s infinite"><rect x="55.500" y="-41" width="5" height="3" fill="#ffd34d"/><rect x="65.500" y="-41" width="5" height="3" fill="#ffd34d"/></g><path d="M57 14 h12 c0 7 12 9 12 20 c0 7 -5 9 -9 9 h-18 c-4 0 -9 -2 -9 -9 c0 -11 12 -13 12 -20z" fill="#2f7fd6" stroke="#0a0e11" stroke-width="2"/><path d="M46.500 31 h33 c1.500 8 -4 10 -8 10 h-17 c-4 0 -9.500 -2 -8 -10z" fill="#7fd0ff"/>${[[55,0],[63,.5],[70,1]].map(b=>`<circle cx="${b[0]}" cy="39" r="2.200" fill="#fff" style="--h:-9px;animation:th-bub 1.300s infinite;--d:${-b[1]}s"/>`).join('')}<g style="animation:th-on 20s infinite">${thSmoke(8,10,7)}</g>`],
  cocktail: ['Cocktail', 'Having a cocktail', c => `<g class="o" style="transform-origin:40% 90%;animation:th-tip 4s infinite ease-in-out"><path d="M66 -30 L56 14" stroke="#ff5fa2" stroke-width="4" stroke-linecap="round"/><path d="M38 -13 L78 -13 L58 13z" fill="#cfeaf2" opacity=".35"/><path d="M42 -8 L74 -8 L58 13z" fill="#ff8a3d"/><path d="M48.500 1 L67.500 1 L58 13z" fill="#ff4f6d"/><path d="M38 -13 L78 -13 L58 13z M58 13 V35 M47 36 H69" fill="none" stroke="#eaf6fa" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="76" cy="-14" r="9" fill="#ffd34d" stroke="#f0a92a" stroke-width="2"/><path d="M76 -21 V-7 M69 -14 H83 M71 -19 L81 -9 M81 -19 L71 -9" stroke="#fff4c4" stroke-width="1.500"/><path d="M47 -9 L41 -30" stroke="#c98d52" stroke-width="2"/><path d="M27 -25 C31 -38 47 -42 55 -33z" fill="#b68cff"/><path d="M36.500 -27.700 C37 -36 42 -38 43 -37.700 C47 -37 47 -33 46 -30.500z" fill="#ffd9f0"/></g>${thHand(50,24,c)}`],
  beer: ['Beer', 'Having a beer', c => `<g class="o" style="transform-origin:30% 90%;animation:th-tip 4.400s infinite ease-in-out"><path d="M71 -4 h6 c9 0 9 24 0 24 h-6" fill="none" stroke="#eaf6fa" stroke-width="5"/><rect x="43" y="-14" width="30" height="48" rx="6" fill="#ffb52e" stroke="#eaf6fa" stroke-width="3"/><path d="M51 0 V26 M58 0 V26 M65 0 V26" stroke="#ffd98a" stroke-width="2.500" stroke-linecap="round"/>${[[50,0],[58,.7],[66,1.300]].map(b=>`<circle cx="${b[0]}" cy="27" r="1.900" fill="#fff" style="--h:-32px;animation:th-bub 2s infinite;--d:${-b[1]}s"/>`).join('')}<path d="M40 -10 c-5 -8 3 -14 8 -11 c3 -7 13 -7 15 -1 c7 -4 15 3 11 10 c-1 4 -5 3 -6 3 v7 c0 4 -6 4 -6 0 v-6 h-16 c-3 0 -5 0 -6 -2z" fill="#fffdf6"/></g>${thHand(43,18,c)}`],
  scroll: ['Doom scroll', 'Doom scrolling', c=>{const id='thi'+thIds++; return `<g transform="rotate(9 56 10)">${thPhone(id,`<g style="animation:th-feed 5s infinite cubic-bezier(.3,.9,.4,1)">${['#ff5fa2','#ffb35a','#6aa8ff','#4fd08a','#ff5fa2','#ffb35a','#6aa8ff'].map((k,i)=>thPost(-13+i*22,k)).join('')}</g>`)}<circle cx="71" cy="24" r="6.500" fill="${c}" stroke="#0a0e11" stroke-width="2" style="animation:th-thumb 5s infinite"/></g>${thHand(41,29,c)}`; }],
  vape: ['Vape', 'Vaping', c => `<g style="transform-origin:11px 16px;animation:th-rest 20s infinite ease-in-out"><rect x="12" y="11" width="11" height="6" rx="2" fill="#0a0e11"/><rect x="20" y="7" width="33" height="14" rx="5" fill="#b68cff" stroke="#0a0e11" stroke-width="2"/><rect x="24" y="10" width="17" height="3" rx="1.500" fill="#e6d8ff"/><circle cx="47" cy="14" r="3" fill="#3dddc4" style="animation:th-suck 3.600s infinite"/>${thHand(36,24,c)}</g><g style="animation:th-on 20s infinite">${[[36,-12,12,0],[50,-16,15,.12],[64,-8,12,.22],[52,-2,12,.3]].map(k=>`<circle class="o" cx="${k[0]}" cy="${k[1]}" r="${k[2]}" fill="#e8f1f5" style="animation:th-cloud 3.600s infinite ease-out;--d:${-k[3]}s"/>`).join('')}</g>`],
  girgir: ['GirGir phone', 'On GirGir', c=>{const id='thi'+thIds++; return `${[0,.8].map(d=>`<circle class="o" cx="56.500" cy="17" r="23" fill="none" stroke="#3dddc4" stroke-width="2.500" style="animation:th-wave 1.600s infinite ease-out;--d:${-d}s"/>`).join('')}<g transform="rotate(-6 56 10)">${thPhone(id,`<rect x="42" y="-15" width="29" height="50" fill="#0f1d20"/><rect x="45" y="-11" width="23" height="11" rx="4" fill="#17443f"/><circle cx="52" cy="-5.500" r="3" fill="#ff7a6b"/><circle cx="61" cy="-5.500" r="3" fill="#ffd34d"/><circle cx="56.500" cy="17" r="10.500" fill="#3dddc4"/><path d="M53.700 11.500 a2.800 2.800 0 0 1 5.600 0 v5 a2.800 2.800 0 0 1 -5.600 0z M51.500 16.500 a5 5 0 0 0 10 0 M56.500 21.500 v3" fill="none" stroke="#0a0e11" stroke-width="1.700" stroke-linecap="round"/>`)}</g>${thHand(42,30,c)}`; }],
  yoyo: ['Yo-yo', 'Playing with a yo-yo', c => `<g><rect x="54.500" y="-17" width="2" height="44" fill="#eaf6fa" class="o" style="transform-origin:50% 0;animation:th-str 1.500s infinite ease-in-out"/><g style="animation:th-yo 1.500s infinite ease-in-out"><g class="o" style="animation:th-spin .5s infinite linear"><circle cx="55.500" cy="-9" r="13" fill="#ff4f6d" stroke="#0a0e11" stroke-width="2"/><path d="M55.500 -22 a13 13 0 0 1 0 26z" fill="#ffd34d"/><circle cx="55.500" cy="-9" r="5" fill="#fffdf6"/><circle cx="55.500" cy="-9" r="2" fill="#0a0e11"/></g></g></g><g style="animation:th-hand 1.500s infinite ease-in-out">${thHand(55.500,-24,c)}</g>`],
  spinner: ['Spinner', 'Fidgeting', c => `${thHand(58,27,c)}<rect x="55" y="8" width="6" height="16" rx="3" fill="${c}"/><g class="o" style="animation:th-spin .9s infinite linear"><circle cx="58" cy="2" r="24" fill="#6aa8ff" opacity=".13"/>${[0,120,240].map((a,i)=>`<g transform="rotate(${a} 58 2)"><path d="M52 2 L51 -13 H65 L64 2z" fill="#2f7fd6"/><circle cx="58" cy="-14" r="9.500" fill="#2f7fd6"/><circle cx="58" cy="-14" r="5" fill="${['#ffd34d','#ff5fa2','#3dddc4'][i]}"/></g>`).join('')}<circle cx="58" cy="2" r="8" fill="#eaf6fa"/><circle cx="58" cy="2" r="3.500" fill="#8da0a8"/></g>`],
  coffee: ['Coffee', 'Having a coffee', c => `<g class="o" style="transform-origin:20% 90%;animation:th-tip 6s infinite ease-in-out">${thSteam(51, -14)}${thSteam(62, -14, 1)}<path d="M71 3h5c9 0 9 19-1 19h-5" fill="none" stroke="#fffdf6" stroke-width="5"/><path d="M41-5h33v26q0 13-13 13h-7q-13 0-13-13z" fill="#fffdf6" stroke="#0a0e11" stroke-width="2"/><ellipse cx="57.5" cy="-5" rx="16.5" ry="5.5" fill="#fffdf6"/><ellipse cx="57.500" cy="-4.500" rx="13.500" ry="3.800" fill="#6b3f22"/><path d="M57.500 23l-6-6.500q-2.500-4 1.500-5.500 3-.5 4.500 2.500 1.500-3 4.500-2.500 4 1.500 1.500 5.500z" fill="#ff7a6b"/></g>${thHand(42, 21, c)}`],
  tea: ['Turkish tea', 'Having a tea', c => `${thSteam(53, -20)}${thSteam(63, -20, 1)}<ellipse cx="58" cy="33" rx="24" ry="6.500" fill="#fffdf6" stroke="#0a0e11" stroke-width="2"/><ellipse cx="58" cy="32" rx="18" ry="4" fill="#e0483c"/><path d="M45.500-13h25c1 12-6 15-5 22 7 6 5 22-2 23h-11c-7-1-9-17-2-23 1-7-6-10-5-22z" fill="#dff3f7" fill-opacity=".45"/><path d="M46.300-6h23.400c-1 8-6 10-5 16 6 6 4 19-2 20h-9.400c-6-1-8-14-2-20 1-6-4-8-5-16z" fill="#c5381b"/><path d="M51 14q-3 6 0 12" fill="none" stroke="#ff9a6b" stroke-width="2.500" stroke-linecap="round"/><path d="M45.500-13h25c1 12-6 15-5 22 7 6 5 22-2 23h-11c-7-1-9-17-2-23 1-7-6-10-5-22z" fill="none" stroke="#f3fbfd" stroke-width="2.200" stroke-linejoin="round"/><path d="M45.700-9h24.600" stroke="#ffc94d" stroke-width="2"/><rect x="72" y="25" width="7" height="6" rx="1.200" fill="#fff" stroke="#c9d3d6"/>${thHand(38, 27, c)}`],
  music: ['Music', 'Listening to music', () => `<g style="transform-origin:0 20px;animation:th-nod 1.1s infinite ease-in-out alternate"><path d="M-33-4a33 34 0 0 1 66 0" fill="none" stroke="#0a0e11" stroke-width="10"/><path d="M-33-4a33 34 0 0 1 66 0" fill="none" stroke="#b68cff" stroke-width="6"/><g fill="#8a5cf0" stroke="#0a0e11" stroke-width="2"><rect x="-41" y="-11" width="14" height="25" rx="7"/><rect x="27" y="-11" width="14" height="25" rx="7"/></g></g>${[['#ffd34d', 0, 48], ['#3dddc4', .9, 56], ['#ff5fa2', 1.8, 45]].map(n => `<g class="o" style="animation:th-note 2.7s infinite ease-out;--d:${-n[1]}s"><path d="M${n[2]} 2v-15l11-3v15" fill="none" stroke="${n[0]}" stroke-width="3.200" stroke-linejoin="round"/><circle cx="${n[2] - 3}" cy="3" r="4.200" fill="${n[0]}"/><circle cx="${n[2] + 8}" cy="0" r="4.200" fill="${n[0]}"/></g>`).join('')}`]
};
const TH_ORDER = ['coffee', 'tea', 'music', 'girgir', 'scroll', 'yoyo', 'spinner'], TH_GROWN = ['shisha', 'cocktail', 'beer', 'cigar', 'vape'];
/* These sit on a mouth or a head, so they need a Face avatar. */
const TH_HEAD = ['music', 'shisha', 'cigar', 'vape'];
var thLast = '';
function thOk(v) { return typeof v === 'string' && Object.prototype.hasOwnProperty.call(THINGS, v) ? v : ''; }
/* Smoke and drink come after the age window. `girgir-18`: { ok: 1 }, or { no: when }.
   The age itself is never kept or sent. */
function thAge() { const a = avStore('girgir-18'); return a.ok === 1 ? 1 : Date.now() - a.no < 864e5 && Date.now() >= a.no ? -1 : 0; }
/* What this phone shows of someone's: a phone whose owner said under 18 leaves those out. */
function thSeen(v, face) { v = thOk(v); return !v || (!face && TH_HEAD.includes(v)) || (TH_GROWN.includes(v) && thAge() < 0) ? '' : v; }
function thMine() {
  const o = avStore('girgir-thing'), v = thOk(o.v);
  return v && Date.now() - o.at < STATUS_MS && !(TH_GROWN.includes(v) && thAge() < 1) ? thSeen(v, avMine().k === 'face') : '';
}
/* `wide`: a face with it beside, for the picker; else tucked against the real face. */
function thDraw(v, c, wide) {
  const n = musEl('span', 'th'), how = v === 'music' ? '' : v === 'cigar' || v === 'vape' ? 'translate(2.2 3) scale(.8)' : 'translate(-10 4) scale(.8)';
  n.setAttribute('aria-hidden', 'true');
  /* A redraw goes on where the last one was. */
  n.style.setProperty('--t', -(performance.now() / 1000).toFixed(2) + 's');
  n.innerHTML = '<svg viewBox="' + (wide ? '-38 -50 128 100' : '-64 -50 128 100') + '">' + (wide ? '<circle r="33" fill="' + c + '"/><g fill="#10131a"><circle cx="-12" cy="-5" r="3.8"/><circle cx="9" cy="-5" r="3.8"/></g><path d="M-14 9Q-2 21 10 9" fill="none" stroke="#10131a" stroke-width="3.6" stroke-linecap="round"/><g>' : '<g transform="' + how + '">') + THINGS[v][2](c) + '</g></svg>';
  return n;
}
function thPut(face, v, c) { if (v) { face.append(thDraw(v, c)); face.classList.add('has-th'); } }
function thColor() { const c = avMine().c; return c >= 0 ? AV_COLORS[c] : RING_COLORS[0]; }
/* Everyone hears of a change once: picked, run out, or the avatar changed. */
function thSync(all) {
  const v = thMine();
  thKeyPaint();
  if (v === thLast && !all) return;
  thLast = v;
  renderGroup();
  sendProfile();
  if (tables) tables.thing(v, all);
}
function thSet(v) { prefSet('girgir-thing', JSON.stringify({ v, at: Date.now() })); thSync(); }
/* `o` for a computer player: title, color, face, now(), set(v). Nothing: my own. */
function thPick(o) {
  o = Object.assign({ title: 'Right now', color: thColor(), now: thMine, set: thSet, face: avMine().k === 'face' }, o);
  holdPickClose();
  const w = musEl('div', 'th-box'), g = musEl('div', 'th-grid'), head = musEl('div', 'th-head'), done = musEl('button', 'ae-done', 'Done');
  const btn = (cls, fn) => { const b = musEl('button', cls); b.type = 'button'; b.onclick = fn; return b; };
  const paint = () => {
    const cur = thOk(o.now()), age = thAge(), all = TH_ORDER.concat(age > 0 ? TH_GROWN : []), fits = v => o.face || !TH_HEAD.includes(v), miss = all.filter(v => !fits(v));
    g.textContent = '';
    [''].concat(all.filter(fits)).forEach(v => {
      const b = btn('', () => { buzz(10); o.set(v); paint(); });
      b.append(v ? thDraw(v, o.color, true) : musEl('i', '', '\u2715'), musEl('span', '', v ? THINGS[v][0] : 'Nothing'));
      b.setAttribute('aria-pressed', String(v === cur));
      g.append(b);
    });
    if (!age) { const b = btn('grown', ask); b.append(musEl('i', '', '18+'), musEl('span', '', 'More')); b.setAttribute('aria-label', 'More, for 18 and over'); g.append(b); }
    w.replaceChildren(head, g);
    const say = (miss.length ? miss.map(v => THINGS[v][0]).join(', ').replace(/, ([^,]+)$/, ' and $1') + (miss.length > 1 ? ' need' : ' needs') + ' a Face avatar. ' : '') + (age < 0 ? 'The rest are for 18 and over.' : '');
    if (say) w.append(musEl('p', '', say));
  };
  const ask = () => {
    buzz(8);
    const f = musEl('form', 'th-age'), inp = musEl('input', 'status-in'), no = musEl('p', 'no'), row = musEl('div', 'th-row'), lab = musEl('label', '', 'How old are you?'), back = btn('th-back', paint), yes = musEl('button', 'ae-done', 'Continue');
    back.textContent = 'Back';
    inp.id = 'thAge'; lab.htmlFor = 'thAge'; inp.inputMode = 'numeric'; inp.maxLength = 3; inp.autocomplete = 'off'; inp.enterKeyHint = 'done';
    no.id = 'thAgeNo'; no.setAttribute('aria-live', 'polite'); inp.setAttribute('aria-describedby', 'thAgeNo');
    inp.oninput = () => { no.textContent = ''; };
    f.onsubmit = e => {
      e.preventDefault();
      /* Arabic and Persian digits count too. */
      const s = inp.value.trim().replace(/[\u0660-\u0669\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) & 15)), n = /^\d{1,3}$/.test(s) ? +s : 0;
      if (n < 1 || n > 120) { no.textContent = 'Type your age in numbers'; inp.focus(); return; }
      inp.blur();
      prefSet('girgir-18', JSON.stringify(n >= 18 ? { ok: 1 } : { no: Date.now() }));
      buzz(10);
      paint();
      thSync(true);
    };
    row.append(back, yes);
    f.append(lab, inp, no, row);
    w.replaceChildren(f);
    inp.focus();
  };
  done.type = 'button';
  done.onclick = holdPickClose;
  head.append(musEl('b', '', o.title), done);
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', o.title + ': pick a thing');
  paint();
  document.body.append(w);
  holdPanel = w;
}
/* The key in Your circle, by the written status. */
function thKeyPaint() {
  const b = $('btnThing'), v = thMine();
  if (!b) return;
  const left = STATUS_MS - (Date.now() - avStore('girgir-thing').at);
  b.textContent = '';
  const t = musEl('span', 'th-say', v ? THINGS[v][1] : 'Add a coffee, music, a yo-yo\u2026');
  if (v) { b.append(thDraw(v, thColor(), true)); t.append(musEl('small', '', left > 36e5 ? Math.ceil(left / 36e5) + ' h left' : Math.max(1, Math.ceil(left / 6e4)) + ' min left')); } else b.append(musEl('i', '', '+'));
  b.append(t);
}
if ($('btnThing')) $('btnThing').onclick = () => { buzz(8); thPick(); };
setInterval(() => thSync(), 30000);
