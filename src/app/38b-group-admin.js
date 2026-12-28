//#cell
/* ----- The group's admin (owner, 28 December: "kicked by admin") -----
   Whoever makes a group is its admin; a group from before has none until someone takes it
   on. The admin's phone holds a key pair (h.admKey); the others know its public half (h.adm)
   from the first time they hear it, and believe only what it signs. A signed act
   {b: JSON text, s: signature} can be passed on by anyone, so a phone that was away learns
   of it from whoever it meets (they travel in "here").
     kick {id, ft, name}   back {id, ft}   hush {id, until}   pass {id}
   Taken out by votes: every phone that counted enough of them refuses the person for a day;
   a phone that was away believes it once two people say so. */
var gdHushes = {}, gdKicks = new Set(), gdKickN = 0, gdRmSaid = {}, gdTurn = Promise.resolve();
var GD_DAY = 86400000, GD_ALG = { name: 'ECDSA', namedCurve: 'P-256' }, GD_SIG = { name: 'ECDSA', hash: 'SHA-256' };
function gdBytes(s) { return Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); }
function gdIsAdmin(h, id) { return !!(h && h.adm && h.adm.id === id && (id !== h.me || h.admKey)); }
/* The admin's promise (owner, 28 December: "admin to promise use channels for good faith
   and will be responsible about the channel"). Nobody becomes an admin without it; the date
   travels with the role (adm.ok), so the group can see it was given. */
var GD_PROMISE = [
  ['\u{1F91D}', 'In good faith', 'I use this group for good, never to harm or trick anyone.'],
  ['\u{1F6E1}\uFE0F', 'I look after it', 'I mute or remove people who bring abuse, spam or anything illegal.'],
  ['\u2696\uFE0F', 'I am responsible', 'How this group is run is on me, and I use these powers fairly.']
];
function gdPromise(name) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet ask-sheet';
    wrap.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true"><h2 class="ask-title"></h2><div class="gd-prom"></div><div class="help-foot"><button type="button" class="btn primary">I promise</button><button type="button" class="btn">Not now</button></div></div>';
    wrap.querySelector('h2').textContent = '\u{1F451} Admin of ' + (name || 'the group');
    wrap.querySelector('.gd-prom').append(ruleRows(GD_PROMISE));
    const done = v => { wrap.remove(); resolve(v); }, [yes, no] = wrap.querySelectorAll('button');
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    document.body.append(wrap);
  });
}
async function gdAdminAsk(key) {
  const g = groupsLoad().find(x => x.key === key);
  if (g && await gdPromise(g.name)) await gdBeAdmin(key);
}
function gdAdmOk(a) { return !!(a && /^[a-z0-9]{8,16}$/.test(String(a.id || '')) && /^[A-Za-z0-9_-]{86,88}$/.test(String(a.pub || ''))); }
async function gdBeAdmin(key) {
  const kp = await crypto.subtle.generateKey(GD_ALG, true, ['sign', 'verify']);
  const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))), jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  gdEdit(key, h => {
    const passed = h.admNext === h.me, bans = (h.bans || []).filter(b => b.by === 'admin');
    h.adm = { id: h.me, pub, name: myName || '', at: Date.now(), ok: Date.now(), got: Date.now() };
    h.admKey = jwk;
    h.admNext = '';
    h.acts = [];
    if (passed) setTimeout(async () => { for (const b of bans) await gdAct({ do: 'kick', id: b.id, ft: b.ft, name: b.name }, key); }, 0);
  });
  glog('guard', 'this phone is the group\u{2019}s admin');
  const cur = houseLoad();
  if (house && cur && cur.key === key) houseHere();
  updateHouseUi();
}
/* The saved group, changed in one go (never across a wait). */
function gdEdit(key, fn) {
  const cur = houseLoad();
  if (cur && cur.key === key) { fn(cur); houseSave(cur); return cur; }
  const l = groupsLoad(), g = l.find(x => x.key === key);
  if (g) { fn(g); groupsKeep(l); }
  return g;
}
async function gdAct(o, key) {
  const cur = houseLoad(), h = key ? (cur && cur.key === key ? cur : groupsLoad().find(g => g.key === key)) : cur;
  if (!h || !h.admKey) return false;
  o.at = Date.now();
  const b = JSON.stringify(Object.assign({ g: h.key.slice(0, 6) }, o));
  const k = await crypto.subtle.importKey('jwk', h.admKey, GD_ALG, false, ['sign']);
  const s = b64u(new Uint8Array(await crypto.subtle.sign(GD_SIG, k, new TextEncoder().encode(b))));
  gdDo(h.key, o, { b, s });
  if (house && cur && cur.key === h.key) { joinedExtras().forEach(x => sendTo(x, { t: 'act', b, s })); houseHere(); }
  return true;
}
/* One at a time, in the order they came. */
function gdActIn(m) { gdTurn = gdTurn.then(() => gdActOne(m)).catch(() => {}); return gdTurn; }
async function gdActOne(m) {
  const h = houseLoad();
  if (!h || !h.adm || h.kind === 'friend' || typeof m.b !== 'string' || typeof m.s !== 'string' || m.b.length > 600 || m.s.length > 120) return;
  if ((h.acts || []).some(a => a.b === m.b)) return;
  const k = await crypto.subtle.importKey('raw', gdBytes(h.adm.pub), GD_ALG, false, ['verify']);
  if (!await crypto.subtle.verify(GD_SIG, k, gdBytes(m.s), new TextEncoder().encode(m.b))) { glog('guard', 'an admin act with a wrong signature was refused'); return; }
  const o = JSON.parse(m.b);
  /* An older word about the same person never undoes a newer one. */
  if (o.g !== h.key.slice(0, 6) || (h.acts || []).some(a => { const q = JSON.parse(a.b); return q.id === o.id && (q.do === 'hush') === (o.do === 'hush') && q.at >= o.at; })) return;
  gdDo(h.key, o, { b: m.b, s: m.s });
}
function gdDo(key, o, act) {
  const id = String(o.id || ''), ft = /^[a-z0-9]{12}$/.test(String(o.ft || '')) ? o.ft : '';
  let me = '';
  gdEdit(key, h => {
    me = h.me;
    h.acts = (h.acts || []).filter(a => { const q = JSON.parse(a.b); return !(q.id === id && (q.do === 'hush') === (o.do === 'hush')); }).concat(act).slice(-12);
    if (o.do === 'kick' && id !== h.me) gdBan(h, { id, ft, name: cleanName(o.name), by: 'admin', at: o.at, until: 0 });
    if (o.do === 'back') { h.bans = (h.bans || []).filter(b => b.id !== id && !(ft && b.ft === ft)); h.removed = h.removed.filter(r => r !== id); }
    if (o.do === 'pass') h.admNext = id;
  });
  const cur = houseLoad(), here = house && cur && cur.key === key;
  if (o.do === 'hush') {
    gdHushes[id] = Math.min(Number(o.until) || 0, Date.now() + 3600000);
    const s = gdHushes[id] - Date.now();
    if (id === me && here) toast(s > 0 ? '\u{1F507} The admin muted you for ' + gdFor(s) : '\u{1F50A} You can be heard again', 4000);
    gdVoiceSync();
    if (s > 0) setTimeout(() => { gdVoiceSync(); renderGroup(); }, s + 200);
  }
  if (o.do === 'pass' && id === me) gdAdminAsk(key);
  if (o.do === 'kick') {
    if (id === me) { gdMeOut('Its admin took this phone out.'); return; }
    if (here) { const x = houseExtra(id); if (x) { x.out = true; setTimeout(() => dropExtra(x, 'was removed'), 400); } }
  }
  renderGroup();
  updateHouseUi();
}
function gdBan(h, b) {
  h.bans = (h.bans || []).filter(e => e.id !== b.id).concat(b).slice(-30);
  if (!h.removed.includes(b.id)) h.removed.push(b.id);
  delete h.members[b.id];
  if (h.wakes) delete h.wakes[b.id];
}
function gdBanned(h, ft) { return !!ft && (h.bans || []).some(b => b.ft === ft && (!b.until || b.until > Date.now())); }
function gdMeOut(why) {
  const h = houseLoad(), name = (h && h.name) || 'the group';
  houseSave(null);
  if (house) hangUp(true);
  pop('Out of ' + name, why + ' A new invite can bring you back when they agree.', 'err');
  updateHouseUi();
}
/* Voted out here: this phone lets go of them; whoever voted says so to their phone. */
function gdOutOfGroup(id, name, by, mine) {
  const x = houseExtra(id), h = houseLoad();
  if (!h) return;
  const prof = x && profiles['x' + x.id];
  gdEdit(h.key, g => gdBan(g, { id, ft: (prof && prof.ft) || '', name, by, at: Date.now(), until: Date.now() + GD_DAY }));
  if (x) {
    if (mine) sendTo(x, { t: 'kick' });
    x.out = true;
    setTimeout(() => dropExtra(x, 'was voted out'), 600);
  }
  houseHere();
  renderGroup();
  updateHouseUi();
}
/* This phone is being voted out: it leaves when most of the channel has said so. */
function gdKickIn(link) {
  if (!house || link === 'p' || !link.member) return;
  if (!gdKicks.size) { gdKickN = gdOnline(); setTimeout(() => gdKicks.clear(), 90000); }
  gdKicks.add(link.member);
  if (gdKickN >= 3 && gdKicks.size >= Math.floor(gdKickN / 2) + 1) { gdKicks.clear(); gdMeOut('Most people on the channel voted for it.'); }
}
/* What travels in "here", and what is read from it. False = not welcome. */
function gdHereOut(h) {
  if (h.kind === 'friend') return {};
  const now = Date.now();
  return { adm: h.adm ? { id: h.adm.id, pub: h.adm.pub, name: h.adm.name, at: h.adm.at, ok: h.adm.ok } : undefined, acts: (h.acts || []).slice(-8),
    rm: (h.bans || []).filter(b => b.by === 'vote' && b.until > now).slice(-6).map(b => ({ id: b.id, ft: b.ft, name: b.name })) };
}
async function gdHereIn(from, n) {
  let h = houseLoad();
  if (!h || h.kind === 'friend' || n.kind === 'friend') return true;
  const ft = /^[a-z0-9]{12}$/.test(String(n.ft || '')) ? n.ft : '';
  if (gdBanned(h, ft)) {
    houseSend(from, { t: 'notin' });
    return false;
  }
  const a = n.adm;
  if (gdAdmOk(a) && (!h.adm || a.pub !== h.adm.pub)) {
    const now = Date.now(), at = Number(a.at) || now, seen = h.adm && h.members[h.adm.id] && h.members[h.adm.id].seen;
    const takes = !h.adm || (from === a.id && (h.admNext === a.id ||
      /* Two took it on at the same moment: the first. An admin gone for a month: whoever takes over. */
      (at < h.adm.at && now - (h.adm.got || 0) < 600000) || (h.adm.id !== h.me && now - (seen || h.adm.got || now) > 30 * GD_DAY)));
    if (takes) {
      gdEdit(h.key, g => { g.adm = { id: a.id, pub: a.pub, name: cleanName(a.name), at, ok: Number(a.ok) || 0, got: now }; g.admNext = ''; g.acts = []; if (a.id !== g.me) delete g.admKey; });
      updateHouseUi();
    }
  }
  if (Array.isArray(n.acts)) for (const m of n.acts.slice(0, 8)) if (m && typeof m === 'object') await gdActIn(m);
  h = houseLoad();
  if (!h) return false;
  if (Array.isArray(n.rm)) n.rm.slice(0, 6).forEach(r => {
    const id = r && String(r.id || '');
    if (!/^[a-z0-9]{8,16}$/.test(id) || id === h.me || id === from || gdIsAdmin(h, id) || h.removed.includes(id)) return;
    const by = gdRmSaid[id] = gdRmSaid[id] || new Set();
    by.add(from);
    if (by.size >= 2) gdOutOfGroup(id, cleanName(r.name) || 'Someone', 'vote', false);
  });
  h = houseLoad();
  return !!h && !h.removed.includes(from);
}
async function gdPassAsk(p) {
  personClose();
  if (await askCard('\u{1F451} Make ' + (p.name || 'them') + ' the admin?', 'They are asked to promise to look after the group. Once they do, only they can mute or remove people.', 'Ask them', 'Keep it')) gdAct({ do: 'pass', id: p.member });
}
/* Taking someone out: the admin's word, or a vote. */
async function houseRemoveAsk(id, label) {
  const h = houseLoad();
  if (!h) return;
  const who = label || (h.members[id] && h.members[id].name) || 'this phone';
  personClose();
  if (gdIsAdmin(h, h.me)) {
    if (!await askCard('Remove ' + who + '?', 'They leave ' + (h.name || 'the group') + ' and cannot come back until you let them.', 'Remove', 'Keep')) return;
    const x = houseExtra(id), prof = x && profiles['x' + x.id];
    gdAct({ do: 'kick', id, ft: (prof && prof.ft) || '', name: who });
    return;
  }
  const p = houseCircles().find(e => e.member === id);
  if (gdVoteCan(p)) gdVote(id);
  else toast(h.adm ? 'Only the admin can remove people here' : 'A vote needs three people on the channel', 3500);
}
/* A version before the guard says "remove" on its own: here it is one vote. */
function houseTakeRemove(h, id, by) {
  const x = houseExtra(by);
  if (!id || !x || !x.joined) return;
  if (id === h.me) gdKickIn(x);
  else if (id !== by && !gdIsAdmin(h, id)) gdCount(id, by);
}
/* The group card: who the admin is, and who was taken out. */
function gdGroupUi(g) {
  let box = $('grpAdmin');
  if (!box) return;
  box.innerHTML = '';
  box.hidden = g.kind === 'friend';
  if (box.hidden) return;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const again = () => { const now = groupsLoad().find(x => x.key === g.key); if (now) gdGroupUi(now); };
  const mine = gdIsAdmin(g, g.me);
  const line = mk('div', 'gd-line');
  line.append(mk('span', 'gd-ic', '\u{1F451}'), mk('b', null, mine ? 'You are the admin' : g.adm ? 'Admin: ' + ((g.members[g.adm.id] || {}).name || g.adm.name || 'someone') : 'No admin yet'));
  const gone = g.adm && !mine && Date.now() - ((g.members[g.adm.id] || {}).seen || g.adm.got || 0) > 30 * GD_DAY;
  if (!g.adm || gone || (g.admNext === g.me && !mine)) {
    const b = mk('button', 'btn', 'Be the admin');
    b.type = 'button';
    b.onclick = () => gdAdminAsk(g.key).then(again);
    line.append(b);
  }
  box.append(line);
  if (g.adm && g.adm.ok) box.append(mk('p', 'gd-ok', '\u{1F91D} Promised to look after this group'));
  (g.bans || []).filter(b => !b.until || b.until > Date.now()).forEach(b => {
    const r = mk('div', 'gd-line');
    r.append(mk('span', 'gd-ic', '\u{1F6AB}'), mk('b', null, (b.name || 'Someone') + (b.by === 'vote' ? ' \u00b7 voted out, a day' : ' \u00b7 removed')));
    if (mine) {
      const u = mk('button', 'btn', 'Let back in');
      u.type = 'button';
      u.onclick = () => { u.disabled = true; gdAct({ do: 'back', id: b.id, ft: b.ft }, g.key).then(again); };
      r.append(u);
    }
    box.append(r);
  });
}
//#both
