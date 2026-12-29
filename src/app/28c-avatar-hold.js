/* ----- Hold an avatar (owner, 29 December: "leave interaction on top, on avatar by
   holding on avatar ... make the emoji travel between them ... land on target") -----
   Hold your own: your quick six go to everyone, and Edit picks which six. Hold someone
   else's: the same six at them alone (reactto, never relayed), with Text (it starts with
   their @name), Ping and their card.
   What is thrown at one person flies from one avatar to the other on both phones, the
   two lean towards each other, and it lands with its sound. */
const AV_QUICK_KEY = 'girgir-quick', AV_QUICK0 = ['\u{1F44F}', '\u{1F618}', '\u{1F917}', '\u2764\uFE0F', '\u{1F602}', '\u{1F44B}'];
function avThing(k) {
  if (String(k).startsWith('f:')) { const f = FUN_SOUNDS.find(x => x.id === k.slice(2) && !x.off); return f ? { k, face: f.face, name: f.name.toLowerCase(), r: 0, f } : null; }
  const r = REACTS.findIndex(x => x[0] === k);
  return r < 0 ? null : { k, face: k, name: REACTS[r][3], r };
}
function avQuick() {
  let l = [];
  try { l = JSON.parse(prefGet(AV_QUICK_KEY, '[]')); } catch (e) { /* the usual six */ }
  l = (Array.isArray(l) ? l : []).filter((k, i, a) => typeof k === 'string' && avThing(k) && a.indexOf(k) === i);
  AV_QUICK0.forEach(k => { if (l.length < 6 && !l.includes(k)) l.push(k); });
  return l.slice(0, 6);
}
function avSend(to, k) {
  const t = avThing(k);
  if (!t) return;
  audio();
  if (to !== '*') { reactSend(to, t.r, t.f); return; }
  if (t.f) { funHit(t.f.id); buzz(12); } else rxSee(t.r);
}
/* While a finger is on an avatar the row is not redrawn (avHeld, gdDrawLater): it would
   drop the finger. */
function avBind(d, p) {
  /* The mouse events after a held finger must not take the focus from the text box. */
  d.addEventListener('mousedown', e => e.preventDefault());
  holdPick(d, {
    label: p.me ? 'Send to everyone' : 'Send to ' + (p.name || 'them'),
    title: p.me ? 'TO EVERYONE' : 'TO ' + String(p.name || 'THEM').toUpperCase().slice(0, 14),
    plain: true, cls: 'on-av',
    skip: '.pp-x, .pp-rp',
    busy: on => { avHeld = on; if (!on) renderGroup(); },
    items: () => avQuick().map(k => { const t = avThing(k); return { id: k, face: t.face, name: t.name }; })
      .concat(p.me ? [{ id: 'edit', face: '\u270F\uFE0F', name: 'Edit' }, { id: 'card', face: '\u{1F642}', name: 'You' }]
        : [{ id: 'text', face: '\u{1F4AC}', name: 'Text' }, { id: 'ping', face: '\u{1F514}', name: 'Ping' }, { id: 'card', face: '\u{1F464}', name: 'Card' }]),
    current: () => '',
    tap: () => {},
    pick: id => {
      if (id === 'edit') avEdit();
      else if (id === 'card') { if (p.me) openProfile(true); else personShow(p.id); }
      else if (id === 'text') textTo(p);
      else if (id === 'ping') pingOne(p.id);
      else avSend(p.me ? '*' : p.id, id);
    }
  });
}
/* Which six: tap a place, then what goes there. Kept at once. */
function avEdit() {
  holdPickClose();
  let at = 0;
  const w = musEl('div', 'av-edit'), slots = musEl('div', 'ae-slots'), grid = musEl('div', 'ae-grid'), head = musEl('div', 'ae-head'), done = musEl('button', 'ae-done', 'Done');
  w.setAttribute('role', 'dialog');
  w.setAttribute('aria-label', 'Your quick six');
  slots.setAttribute('role', 'radiogroup');
  slots.setAttribute('aria-label', 'Place');
  done.type = 'button';
  done.onclick = holdPickClose;
  head.append(musEl('b', '', 'Your quick six'), done);
  w.append(head, slots, grid);
  const tile = (t, fn) => { const b = musEl('button', 'ae-t', t.face); b.type = 'button'; b.setAttribute('aria-label', t.name + (t.f ? ', a sound' : '')); if (t.f) b.classList.add('snd'); b.onclick = fn; return b; };
  const paint = () => {
    const q = avQuick();
    slots.textContent = '';
    q.forEach((k, i) => { const b = tile(avThing(k), () => { at = i; buzz(6); paint(); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === at)); slots.append(b); });
    [...grid.children].forEach(b => b.classList.toggle('in', q.includes(b._k)));
  };
  REACT_ORDER.map(i => REACTS[i][0]).concat(FUN_SOUNDS.filter(f => !f.off).map(f => 'f:' + f.id)).forEach(k => {
    const t = avThing(k), b = tile(t, () => {
      const q = avQuick(), was = q.indexOf(k);
      if (was >= 0) q[was] = q[at];
      q[at] = k;
      prefSet(AV_QUICK_KEY, JSON.stringify(q));
      if (t.f) { audio(); funPlay(t.f.id); }
      buzz(10);
      at = (at + 1) % 6;
      paint();
    });
    b._k = k;
    grid.append(b);
  });
  paint();
  document.body.append(w);
  holdPanel = w;
  barAnim(w, [{ transform: 'translateY(-10px) scale(.95)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200);
}

/* ---------- the throw ---------- */
/* Where someone is on this screen: their face in the row, or on the phone screen
   (where you have none: yours is the lower part of the screen). */
function avEl(id) {
//#cell
  const ph = $('phone');
  if (ph && !ph.hidden) return id === 'me' ? null : [...ph.querySelectorAll('.ph-face')][Math.max(0, joinedExtras().findIndex(x => 'x' + x.id === id))] || null;
//#both
  const row = $('groupRow'), d = row && row.querySelector(id === 'me' ? '.pp.me' : '.pp[data-id="' + id + '"]');
  return d && d.offsetParent ? d : row && row.querySelector('.pp-more');
}
function avSpot(id) {
  const d = avEl(id), f = d && (d.querySelector('.pp-face, .pm-face, b') || d), r = f && f.getBoundingClientRect();
  return r && r.width ? { d: f, x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width } : { d: null, x: innerWidth / 2, y: innerHeight * 0.56, s: 84 };
}
function avLandSound(r, f) {
  if (f) { funPlay(f.id); return; }
  const n = REACTS[r][3], ctx = n === 'Clap' ? musAudio() : null;
  if (n === 'Kiss') funPlay('kiss');
  else if (ctx) RX_TONES.clap.forEach(([k, ms]) => playInstrument('clap', k, undefined, false, undefined, { at: ctx.currentTime + ms / 1000 + 0.01, by: 'av' }));
}
function avThrow(from, to, r, f) {
  const a = avSpot(from), b = avSpot(to), face = f ? f.face : REACTS[r][0], name = f ? '' : REACTS[r][3], tender = name === 'Kiss' || name === 'Hug' || name === 'Love', mine = to === 'me';
  const land = () => { avLandSound(r, f); if (mine) buzz(name === 'Hug' ? [60, 50, 120] : [14, 40, 22]); };
  if (!barMoves() || !document.body.animate || document.hidden) { if (!f) reactShow(mine ? from : to, false, r); land(); return; }
  let box = $('avFly');
  if (!box) { box = musEl('div', 'av-fly'); box.id = 'avFly'; box.setAttribute('aria-hidden', 'true'); document.body.append(box); }
  if (box.childElementCount > 40) return;
  const size = Math.max(34, Math.min(64, Math.max(a.s, b.s) * 0.72)), far = Math.hypot(b.x - a.x, b.y - a.y), way = b.x >= a.x ? 1 : -1, ms = Math.round(Math.min(900, 480 + far * 0.7));
  /* A throw goes up and over; under the top edge there is no room, so it dips instead. */
  const lift = Math.min(110, 26 + far * 0.32), top = Math.min(a.y, b.y), mx = (a.x + b.x) / 2, my = top - lift > size * 0.6 ? top - lift : Math.max(a.y, b.y) + lift * 1.5;
  const put = (s, op) => { const e = musEl('b', '', face); e.style.fontSize = s + 'px'; if (op) e.style.opacity = op; box.append(e); return e; };
  const pos = (x, y, more) => 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) ' + more;
  const path = (s0, s1) => Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return { transform: pos(u * u * a.x + 2 * u * t * mx + t * t * b.x, u * u * a.y + 2 * u * t * my + t * t * b.y, 'scale(' + (s0 + (s1 - s0) * t).toFixed(3) + ') rotate(' + (tender ? 0 : way * t * 360).toFixed(0) + 'deg)') }; });
  /* The one who sends winds up and leans in. */
  if (a.d) a.d.animate([{ transform: 'none' }, { transform: 'translateX(' + -way * 5 + 'px) scale(.92)' }, { transform: 'translateX(' + way * 9 + 'px) scale(1.1) rotate(' + way * 9 + 'deg)' }, { transform: 'none' }], { duration: 760, easing: 'ease-in-out' });
  if (b.d && tender) b.d.animate([{ transform: 'none' }, { transform: 'translateX(' + -way * 8 + 'px) rotate(' + -way * 9 + 'deg)', offset: 0.6 }, { transform: 'none' }], { duration: ms + 260, easing: 'ease-in-out' });
  const e = put(size);
  if (tender) [70, 140].forEach((d, i) => { const t = put(size * (0.5 - i * 0.12), '0'), an = t.animate(path(0.8, 0.5).map((k, n) => Object.assign(k, { opacity: n > 11 ? 0 : 0.75 })), { duration: ms, delay: d, easing: 'cubic-bezier(.45, .05, .5, 1)', fill: 'backwards' }); an.onfinish = () => t.remove(); });
  const fly = e.animate(path(0.45, 1), { duration: ms, delay: 110, easing: 'cubic-bezier(.45, .05, .5, 1)', fill: 'both' });
  /* Whatever happens to the animation, nothing stays on the screen. */
  setTimeout(() => e.remove(), ms + 2600);
  fly.onfinish = () => {
    const z = avSpot(to), col = f ? f.c : REACTS[r][2], big = name === 'Hug' ? 1.7 : 1.35;
    land();
    if (z.d) z.d.animate(name === 'Hug' ? [{ transform: 'none' }, { transform: 'scale(.76,1.12)' }, { transform: 'scale(1.08,.96)' }, { transform: 'scale(.8,1.1)' }, { transform: 'none' }]
      : name === 'Kiss' ? [{ transform: 'none' }, { transform: 'translateX(' + way * 7 + 'px) scale(.88,1.08) rotate(' + way * 10 + 'deg)' }, { transform: 'scale(1.12)' }, { transform: 'none' }]
      : [{ transform: 'none' }, { transform: 'translateX(' + way * 9 + 'px) rotate(' + way * 12 + 'deg)' }, { transform: 'translateX(' + -way * 5 + 'px) rotate(' + -way * 7 + 'deg)' }, { transform: 'none' }], { duration: name === 'Hug' ? 900 : 520, easing: 'ease-out' });
    const ring = musEl('i');
    ring.style.setProperty('--kc', col);
    box.append(ring);
    ring.animate([{ transform: pos(z.x, z.y, 'scale(.5)'), opacity: 0.9 }, { transform: pos(z.x, z.y, 'scale(1.9)'), opacity: 0 }], { duration: 620, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ring.remove();
    for (let i = 0; i < 6; i++) {
      const s = put(size * 0.42), an = i / 6 * Math.PI * 2 + 0.4, d = z.s * 0.85 + (i % 2) * 16;
      if (tender) s.textContent = '\u2764\uFE0F';
      s.animate([{ transform: pos(z.x, z.y, 'scale(.3)'), opacity: 1 }, { transform: pos(z.x + Math.cos(an) * d, z.y + Math.sin(an) * d, 'scale(1)'), opacity: 1, offset: 0.6 }, { transform: pos(z.x + Math.cos(an) * d * 1.15, z.y + Math.sin(an) * d * 1.15 + 14, 'scale(.8)'), opacity: 0 }], { duration: 900, easing: 'ease-out', fill: 'forwards' }).onfinish = () => s.remove();
    }
    e.animate([{ transform: pos(z.x, z.y, 'scale(1)') }, { transform: pos(z.x, z.y, 'scale(' + big + ')'), offset: 0.12 }, { transform: pos(z.x, z.y, 'scale(1)'), offset: 0.24 }, { transform: pos(z.x, z.y, 'scale(1.08)'), offset: 0.75, opacity: 1 }, { transform: pos(z.x, z.y - 10, 'scale(.5)'), opacity: 0 }], { duration: 1500, easing: 'ease-out', fill: 'forwards' }).onfinish = () => e.remove();
  };
}
