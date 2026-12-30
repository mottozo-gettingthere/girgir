//#cell
/* ---------- Contacts: the start screen ----------
   The people you talk to, biggest first: the four used last as coloured
   cards, the rest as rows, friends and groups together. A tap on the phone
   key calls (a group: joins); a tap on the person opens their card (Call,
   Text, Ping, recent calls).
   Under the name, the thing that matters most: a missed call, a new text,
   in a call now, on GirGir now, else the last call or text. */
var peopleSig = '', peopleFind = '', ringOkState = '';
function ringStateCheck() {
  const push = window.girgirPush;
  if (push && push.state) push.state().then(s => { ringOkState = s; peopleRender(); }, () => {});
}
setTimeout(ringStateCheck, 1500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(ringStateCheck, 500); });
function personLine(g) {
  const fr = g.kind === 'friend', key = g.key;
  const miss = callsMissed(key);
  if (miss) return { t: miss > 1 ? miss + ' missed calls' : 'Missed call', c: 'miss' };
  const th = fr ? dmAll()[key] : null, last = th && th.m && th.m[th.m.length - 1];
  const un = fr ? dmUnread(key) : 0;
  if (un && last) return { t: dmLabel(last), c: 'new', n: un };
  const h = houseLoad();
  if (h && h.key === key && (house || channelUp)) return { t: 'You are in this call', c: 'on' };
  const inc = lineInCall(key);
  if (inc) return { t: fr ? 'Waiting in the call' : inc + ' in the call now', c: 'on' };
  if (fr && lineOn(key)) return { t: 'On GirGir now', c: 'on' };
  if (fr && !houseOthers(g).length) return { t: 'Invite not opened yet', c: '' };
  const call = callsLoad().find(e => e.key === key);
  if (last && (!call || last.at > call.at)) return { t: (last.me ? 'You: ' : '') + dmLabel(last), c: '' };
  if (call) { const { ic, word } = callLine(call); return { t: ic + ' ' + word.replace(/ · .*/, '') + ' · ' + callWhen(call.at), c: '' }; }
  if (!fr) { const n = houseOthers(g).length; return { t: n ? (n + 1) + ' people' : 'Just you so far', c: '' }; }
  return { t: 'Say hello', c: '' };
}
/* ----- The main page's pill bar (owner, 27 December: "pill bar to make calls
   easier: calls, messages, groups, settings") -----
   One list, three pages. Calls: friends (a tap on the phone key calls), then
   the recent calls. Messages: one row a friend, newest first. Groups: a tap
   joins. Settings opens its sheet and the pill rests on it while it is open.
   GirGir always starts on Calls. */
//#both
var homeTab = 'calls';
var HOME_TITLE = { calls: 'Calls', msgs: 'Messages', groups: 'Groups' };
//#wifi
function homeSaved() {
  try {
    let l = JSON.parse(localStorage.getItem('girgir5g-groups') || '[]');
    if (!Array.isArray(l)) l = [];
    const hh = JSON.parse(localStorage.getItem('girgir5g-house') || 'null');
    if (hh && hh.key && !l.some(g => g.key === hh.key)) l.unshift(hh);
    return l.filter(g => g && g.key && g.me).sort((x, y) => (y.usedAt || 0) - (x.usedAt || 0));
  } catch (e) { return []; }
}
//#both
function homePaint() {
  const bar = $('homeBar');
  if (!bar) return;
  const set = ui.sheet && !ui.sheet.hidden, keys = [...bar.querySelectorAll('.hm-k')];
  const at = keys.findIndex(b => set ? b.id === 'btnStartSettings' : b.dataset.home === homeTab);
  bar.style.setProperty('--at', at);
  keys.forEach((b, i) => { b.classList.toggle('on', i === at); if (i === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('homeTitle').textContent = HOME_TITLE[homeTab];
//#wifi
  $('homeTip').hidden = homeTab === 'msgs';
//#cell
  const m = $('btnHomeMsgs'), n = dmUnreadAll();
  let i = m.querySelector('.tool-badge');
  if (!n) { if (i) i.remove(); }
  else { if (!i) { i = document.createElement('i'); i.className = 'tool-badge new'; m.append(i); } i.textContent = n > 9 ? '9+' : String(n); }
  m.setAttribute('aria-label', n ? 'Messages: ' + n + ' new' : 'Messages');
//#both
  homeLift();
}
/* Where notices sit: just above the bar, wherever this screen puts it. */
function homeLift() {
  const r = $('homeBar') && $('homeBar').getBoundingClientRect();
  if (r && r.height) $('viewSetup').style.setProperty('--hm-top', Math.round(innerHeight - r.top + 10) + 'px');
}
//#cell
if ($('homeBar') && window.ResizeObserver) { const o = new ResizeObserver(homeLift); o.observe($('homeBar')); o.observe($('viewSetup')); }
//#both
function homeSet(t) {
  if (!HOME_TITLE[t]) return;
//#wifi
  if (t !== homeTab) $('startLists').scrollTop = 0;
//#cell
  const same = t === homeTab;
//#both
  homeTab = t;
//#wifi
  homeRender();
//#cell
  peopleFind = '';
  if ($('plFind')) $('plFind').value = '';
  peopleRender();
  if (!same) $('startLists').scrollTop = 0;
//#both
}
//#wifi
function homeEmpty(ic, title, sub, label, href) {
//#cell
/* A page with nobody on it yet: a picture, a line and the one thing to do. */
function homeEmpty(ic, title, sub, label, fn) {
//#both
  const w = document.createElement('div');
  w.className = 'hm-empty';
//#wifi
  w.innerHTML = '<span aria-hidden="true"></span><b></b><small></small><a class="btn primary"></a>';
//#cell
  w.innerHTML = '<span aria-hidden="true"></span><b></b><small></small><button class="btn primary"></button>';
//#both
  w.children[0].textContent = ic; w.children[1].textContent = title; w.children[2].textContent = sub;
//#wifi
  w.children[3].textContent = label; w.children[3].href = href;
//#cell
  w.children[3].textContent = label; w.children[3].onclick = fn;
//#both
  return w;
}
//#wifi
function homeTile(ic, c, title, sub, fn) {
  const el = document.createElement('div');
  el.className = 'pl big hm-start';
  el.style.setProperty('--pc', c);
  el.innerHTML = '<button class="pl-who"><span class="pl-face" aria-hidden="true"></span><span class="pl-txt"><b></b><small></small></span></button>';
  el.querySelector('.pl-face').textContent = ic;
  el.querySelector('b').textContent = title;
  el.querySelector('small').textContent = sub;
  el.firstChild.onclick = () => { buzz(8); fn(); };
  return el;
//#cell
/* Calls with no friends yet: the ways to start, as tiles where friends go. */
function homeStart() {
  return [
    ['\u{1F91D}', '#5fd6c3', 'Add a friend', 'Call them any time', friendInvite],
    ['\u{1F517}', '#f2c88c', 'One call', 'Send a link', () => ui.btnCreate.click()],
    ['\u{1F4F7}', '#8fb4ef', 'Join', 'I have an invite', () => ui.btnJoin.click()],
    ['\u{1F3E0}', '#c08fd8', 'Make a group', 'Talk together', () => openHouseSheet()]
  ].map(([ic, c, title, sub, fn]) => {
    const el = document.createElement('div');
    el.className = 'pl big hm-start';
    el.style.setProperty('--pc', c);
    el.innerHTML = '<button class="pl-who"><span class="pl-face" aria-hidden="true"></span><span class="pl-txt"><b></b><small></small></span></button>';
    el.querySelector('.pl-face').textContent = ic;
    el.querySelector('b').textContent = title;
    el.querySelector('small').textContent = sub;
    el.firstChild.onclick = () => { buzz(8); fn(); };
    return el;
  });
//#both
}
//#wifi
/* A saved friend or group: a tap anywhere links up over this Wi-Fi. */
function homeCard(g, big) {
  const fr = g.kind === 'friend';
  const others = Object.keys(g.members || {}).filter(id => id !== g.me && !(g.removed || []).includes(id));
  const name = fr ? others.map(id => g.members[id] && g.members[id].name).find(Boolean) || g.peer || g.name || 'Friend' : g.name || 'Group';
  const sub = fr ? 'Over this Wi-Fi' : others.length ? (others.length + 1) + ' people' : 'Just you so far';
  const el = document.createElement('div');
  el.className = 'pl' + (big ? ' big' : '') + (fr ? '' : ' is-group');
  el.style.setProperty('--pc', g.color || RING_COLORS[[...g.key].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length]);
  el.innerHTML = '<a class="pl-who"><span class="pl-face"></span><span class="pl-txt"><b></b><small></small></span></a><a class="pl-call" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="solid" d="M6.6 3.5h3l1.6 4.4-2.1 1.4a10.5 10.5 0 0 0 5.6 5.6l1.4-2.1 4.4 1.6v3a2 2 0 0 1-2.2 2A15.6 15.6 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/></svg></a>';
  el.querySelector('.pl-face').textContent = g.icon || [...String(name).trim()][0].toUpperCase();
  el.querySelector('b').textContent = name;
  el.querySelector('small').textContent = sub;
  el.firstChild.setAttribute('aria-label', (fr ? 'Call ' : 'Join ') + name + ' over this Wi-Fi');
  el.querySelectorAll('a').forEach(a => { a.href = 'cell/index.html?house=1&via=wifi&g=' + encodeURIComponent(g.me); });
  return el;
//#cell
/* Messages: who, the last text and when; a tap opens the thread. */
function homeMsgs() {
  const o = dmAll();
  return friendsLoad().map(g => {
    const t = o[g.key], last = t && t.m && t.m[t.m.length - 1];
    return { key: g.key, g, last, n: dmUnread(g.key), wait: !houseOthers(g).length };
  }).sort((a, b) => (b.last ? b.last.at : 0) - (a.last ? a.last.at : 0) || (b.g.usedAt || 0) - (a.g.usedAt || 0));
//#both
}
//#wifi
function homeRender() {
//#cell
function peopleRender() {
  const box = $('people');
  if (!box) return;
  const all = groupsLoad().sort((a, b) => (b.usedAt || 0) - (a.usedAt || 0));
  $('viewSetup').classList.add('has-people');
  homePaint();
  box.hidden = false;
  const q = peopleFind.trim().toLowerCase();
  const page = homeTab === 'msgs' ? homeMsgs().map(x => x.g) : all.filter(g => (g.kind === 'friend') === (homeTab === 'calls'));
  const data = page.map(g => ({ key: g.key, fr: g.kind === 'friend', wait: !houseOthers(g).length, name: ringName(g), icon: g.icon || '', c: personColor(g.key, g), l: personLine(g), on: lineOn(g.key) || lineInCall(g.key) > 0 }))
    .filter(d => !q || d.name.toLowerCase().includes(q));
  const ask = window.girgirPush && (ringOkState === 'prompt' || ringOkState === 'denied') ? ringOkState
    : ringBad.some(k => k === 'ring' || k === 'full' || k === 'back') ? 'fix' : '';
  const msgs = homeTab === 'msgs' ? homeMsgs() : null;
  const recent = homeTab === 'calls' && !q ? callsGrouped(callsLoad()).slice(0, 8) : [];
  const sig = JSON.stringify([homeTab, data, ask, page.length > 7, q, recent, recent.map(e => callWhen(e.at)), msgs && msgs.map(m => [m.last && [m.last.id, callWhen(m.last.at)], m.n])]);
  if (sig === peopleSig) return;
  peopleSig = sig;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  if (!$('plList')) {
    const find = mk('input', 'pl-find');
    find.id = 'plFind';
    find.type = 'search';
    find.placeholder = 'Find someone';
    find.setAttribute('aria-label', 'Find someone');
    find.oninput = () => { peopleFind = find.value; peopleRender(); };
    const l = mk('div', 'pl-list');
    l.id = 'plList';
    box.append(find, l);
  }
  $('plFind').hidden = page.length <= 7;
//#both
  const list = $('plList');
//#wifi
  if (!list) return;
  homePaint();
  const lan = !!window.girgirLan, saved = homeSaved();
//#both
  list.innerHTML = '';
//#wifi
  if (homeTab === 'msgs') {
    list.append(homeEmpty('\u{1F4AC}', 'Messages', 'Your texts with friends are on the Internet page.', 'Open messages', 'cell/index.html?home=msgs'));
    return;
//#cell
  if (ask && homeTab === 'calls') {
    /* Without Android's permission a closed GirGir cannot ring. */
    const b = mk('button', 'pl-ask');
    b.append(mk('span', 'pl-ask-ic', '\u{1F515}'), mk('b', null, ask === 'fix' ? 'Calls may not ring this phone' : 'Calls can\u2019t ring this phone'), mk('em', null, ask === 'fix' ? 'See' : 'Turn on'));
    b.onclick = () => {
      if (ask === 'fix') { SET_TAB = 'alerts'; openSheet(true); return; }
      const push = window.girgirPush;
      if (ask !== 'prompt' && push.web) { toast('Turn on GirGir in the phone\u2019s Settings, under Notifications', 5000); return; }
      (ask === 'prompt' ? push.ask() : push.settings('app')).then(() => ringStateCheck(), () => toast('Allow notifications for GirGir in Android settings', 4000));
    };
    list.append(b);
//#both
  }
//#wifi
  const mine = lan ? saved.filter(g => (g.kind === 'friend') === (homeTab === 'calls')) : [];
  if (homeTab === 'calls') {
    list.append(homeTile('\u{1F4E1}', '#5fd6c3', 'Create', 'Start a channel', () => ui.btnCreate.click()),
      homeTile('\u{1F4F7}', '#8fb4ef', 'Join', 'Scan their code', () => ui.btnJoin.click()));
  } else if (!mine.length) {
    list.append(lan
      ? homeEmpty('\u{1F3E0}', 'No groups yet', 'Make one on the Internet page. After that it links here too.', 'Make a group', 'cell/index.html?home=groups')
      : homeEmpty('\u{1F3E0}', 'Groups', 'Without internet, groups link up only in the Android app.', 'Open Internet groups', 'cell/index.html?home=groups'));
//#cell
  if (msgs) data.forEach(d => {
    const m = msgs.find(x => x.key === d.key);
    const b = mk('button', 'pl hm-msg' + (d.on ? ' on' : '') + (m.n ? ' new' : ''));
    b.style.setProperty('--pc', d.c);
    const sub = m.last ? (m.last.me ? 'You: ' : '') + dmLabel(m.last) : m.wait ? 'Invite not opened yet' : 'Say hello';
    const txt = mk('span', 'pl-txt'), end = mk('span', 'hm-end');
    txt.append(mk('b', null, d.name), mk('small', m.n ? 'new' : '', sub));
    if (m.last) end.append(mk('time', null, callWhen(m.last.at)));
    if (m.n) end.append(mk('i', null, m.n > 9 ? '9+' : String(m.n)));
    const face = mk('span', 'pl-face', d.icon || personInitial(d.name));
    avFriend(face, ringByKey(d.key));
    b.append(face, txt, end);
    b.setAttribute('aria-label', d.name + '. ' + (m.n ? m.n + ' new. ' : '') + sub);
    b.onclick = () => { if (m.wait) personCard(d.key); else dmOpen(d.key); };
    list.append(b);
  });
  else data.forEach((d, i) => {
    const el = mk('div', 'pl' + (!q && i < 4 && data.length > 1 ? ' big' : '') + (d.on ? ' on' : '') + (d.fr ? '' : ' is-group'));
    el.style.setProperty('--pc', d.c);
    const who = mk('button', 'pl-who');
    const face = mk('span', 'pl-face', d.icon || personInitial(d.name));
    avFriend(face, ringByKey(d.key));
    if (d.l.n) face.append(mk('i', 'pl-n', d.l.n > 9 ? '9+' : String(d.l.n)));
    const txt = mk('span', 'pl-txt');
    txt.append(mk('b', null, d.name), mk('small', d.l.c, d.l.t));
    who.append(face, txt);
    who.setAttribute('aria-label', d.name + '. ' + d.l.t + '. Open');
    /* A plain tap: a hold strip here would fight with scrolling the list. */
    who.onclick = () => personCard(d.key);
    who.oncontextmenu = e => { e.preventDefault(); personCard(d.key); };
    const go = mk('button', 'pl-call');
    go.innerHTML = phIcon('call');
    go.setAttribute('aria-label', d.fr ? 'Call ' + d.name : 'Join ' + d.name);
    go.onclick = () => { buzz(10); if (d.fr) callFriend(d.key); else groupUse(d.key); };
    el.append(who);
    if (!d.wait) {
      const bell = mk('button', 'pl-ping');
      bell.innerHTML = phIcon('bell');
      bell.setAttribute('aria-label', 'Ping ' + d.name);
      bell.onclick = () => { bellSwing(bell); pingFriend(d.key); };
      el.append(bell);
    }
    el.append(go);
    list.append(el);
  });
  if (q && !data.length) list.append(mk('p', 'pl-none', 'Nobody called \u201C' + peopleFind.trim() + '\u201D'));
  if (q) return;
  if (!data.length && homeTab === 'calls') list.append(...homeStart());
  else if (!data.length) list.append(homeTab === 'groups'
    ? homeEmpty('\u{1F46A}', 'No groups yet', 'Family, work, a team: everyone in one call.', 'Make a group', () => openHouseSheet())
    : homeEmpty('\u{1F4AC}', 'No messages yet', 'Add a friend to call and text them any time.', 'Add a friend', friendInvite));
  else if (homeTab === 'groups') {
    const b = mk('button', 'hm-new', '+ New group');
    b.onclick = () => openHouseSheet();
    list.append(b);
  }
  if (recent.length) {
    const h = mk('div', 'hm-sec'), seeAll = mk('button', null, 'See all');
    seeAll.onclick = callsOpen;
    h.append(mk('h3', null, 'Recent'), seeAll);
    list.append(h);
    recent.forEach(e => list.append(callsRow(e)));
//#both
  }
//#wifi
  mine.forEach((g, i) => list.append(homeCard(g, i < 4 && mine.length > 1)));
//#both
}
//#wifi
/* How to, Morse and the phone test. */
function moreOpen() {
  let w = $('moreSheet');
//#cell
/* A sheet built once and filled each time it opens. */
function plainSheet(id, label) {
  let w = $(id);
//#both
  if (!w) {
    w = document.createElement('div');
    w.className = 'sheet pl-sheet';
//#wifi
    w.id = 'moreSheet';
    w.hidden = true;
    w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="More"><div class="sheet-head"><h2>More</h2><button class="icon-btn" aria-label="Close">&times;</button></div><div class="pl-tiles"></div></div>';
    const close = () => { w.hidden = true; };
    w.onclick = e => { if (e.target === w) close(); };
    w.querySelector('.icon-btn').onclick = close;
    [['\u{1F4D6}', 'How to', 'Pictures and help', () => ui.btnGuide.click()],
      ['\u{1F4DF}', 'Morse', 'Learn and practise', () => ui.btnDrill.click()],
      ['\u{1FA7A}', 'Test phone', 'Sound, camera, link', () => $('linkDiag').click()]
    ].forEach(([ic, t, s, fn]) => {
      const b = document.createElement('button');
      b.innerHTML = '<span aria-hidden="true">' + ic + '</span><b>' + t + '</b><small>' + s + '</small>';
      b.onclick = () => { close(); fn(); };
      w.querySelector('.pl-tiles').append(b);
    });
//#cell
    w.id = id;
    w.innerHTML = '<div class="sheet-card" role="dialog" aria-modal="true"></div>';
    w.addEventListener('click', e => { if (e.target === w) w.hidden = true; });
//#both
    document.body.append(w);
  }
//#cell
  w.firstChild.setAttribute('aria-label', label);
  w.firstChild.innerHTML = '';
//#both
  w.hidden = false;
//#cell
  return w.firstChild;
//#both
}
//#cell
function personCard(key) {
  const g = ringByKey(key);
  if (!g) return;
  const fr = g.kind === 'friend', name = ringName(g), l = personLine(g);
  const card = plainSheet('personPlSheet', name), w = card.parentNode;
  card.style.setProperty('--pc', personColor(key, g));
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const x = mk('button', 'icon-btn pl-x', '\u00d7');
  x.setAttribute('aria-label', 'Close');
  x.onclick = () => { w.hidden = true; };
  const face = mk('span', 'pl-face xl', g.icon || personInitial(name));
  avFriend(face, g);
  card.append(x, face, mk('h2', 'pl-name', name), mk('p', 'pl-sub ' + l.c, l.t));
  const row = mk('div', 'pl-acts');
  const act = (ic, label, cls, fn) => {
    const b = mk('button', 'ph-key ' + cls);
    b.innerHTML = '<i>' + phIcon(ic) + '</i><span></span>';
    b.lastChild.textContent = label;
    b.onclick = () => { buzz(10); w.hidden = true; fn(); };
    row.append(b);
  };
  const waiting = fr && !houseOthers(g).length;
  if (waiting) act('share', 'Invite', 'go', () => friendInviteCard(key));
  else act('call', fr ? 'Call' : 'Ring all', 'go', () => callFriend(key));
  if (!fr) act('plus', 'Join', '', () => groupUse(key));
  if (!waiting) act('text', 'Text', '', () => ringPick(key, 'text'));
  if (!waiting) act('bell', 'Ping', '', () => pingFriend(key));
  act('edit', 'Edit', '', () => openGroupSheet(key));
  card.append(row);
  const calls = callsGrouped(callsLoad().filter(e => e.key === key)).slice(0, 3);
  if (calls.length) {
    const box = mk('div', 'pl-hist');
    calls.forEach(e => {
      const { ic, word } = callLine(e), r = mk('p', e.res);
      r.append(mk('span', null, ic + ' ' + word + (e.n > 1 ? ' (' + e.n + ')' : '')), mk('time', null, callWhen(e.at)));
      box.append(r);
    });
    card.append(box);
  }
  callsSeenFor(key);
}
/* The one place to add people, and the one place for everything that is not
   a call (24 December: talking comes first, the rest is extra). */
function tileSheet(id, title, tiles) {
  const card = plainSheet(id, title), w = card.parentNode;
  card.innerHTML = '<div class="sheet-head"><h2></h2><button class="icon-btn" aria-label="Close">&times;</button></div><div class="pl-tiles"></div>';
  card.querySelector('h2').textContent = title;
  card.querySelector('.icon-btn').onclick = () => { w.hidden = true; };
  tiles.forEach(([ic, label, sub, fn]) => {
    const b = document.createElement('button');
    b.innerHTML = '<span aria-hidden="true"></span><b></b><small></small>';
    b.children[0].textContent = ic;
    b.children[1].textContent = label;
    b.children[2].textContent = sub;
    b.onclick = () => { w.hidden = true; fn(); };
    card.lastChild.append(b);
  });
}
function addOpen() {
  tileSheet('addSheet', 'Add people', [
    ['\u{1F91D}', 'A friend', 'Call each other any time', friendInvite],
    ['\u{1F46A}', 'A group', 'Family, work, a team', () => openHouseSheet()],
    ['\u{1F517}', 'One call', 'A link for just this once', () => ui.btnCreate.click()],
    ['\u{1F4F7}', 'I have an invite', 'Scan or paste it', () => ui.btnJoin.click()]
  ]);
}
function moreOpen() {
  const inst = document.querySelector('#viewSetup .backup[data-state="install"]:not([hidden]) .backup-btn');
  tileSheet('moreSheet', 'More', [
    ['\u{1F4D6}', 'How to', 'Pictures and help', () => ui.btnGuide.click()],
    ['\u{1F4E1}', 'Morse', 'Learn and practise', () => ui.btnDrill.click()],
    ['\u{1F4F2}', 'New phone', 'Move or back up', () => moveOpen()]
  ].concat(inst ? [['\u{1F4F4}', 'Offline', 'Install the no internet mode', () => inst.click()]] : []));
}
if ($('btnAddPeople')) $('btnAddPeople').onclick = async () => { if (!await asideEnd()) return; if (channelUp || house) { toast('End this call first', 2500); return; } addOpen(); };
if ($('btnMorePlus')) $('btnMorePlus').onclick = moreOpen;
//#both
if ($('homeBar')) {
//#wifi
  $('btnMorePlus').onclick = moreOpen;
//#both
  $('homeBar').addEventListener('click', e => {
    const b = e.target.closest('[data-home]');
//#wifi
    if (b) { buzz(8); homeSet(b.dataset.home); }
//#cell
    if (!b) return;
    buzz(8);
    homeSet(b.dataset.home);
    /* Calls tapped: the missed ones have been seen (they stay red below). */
    if (homeTab === 'calls') setTimeout(() => callsSeenFor(''), 400);
//#both
  });
  if (ui.sheet) new MutationObserver(homePaint).observe(ui.sheet, { attributes: true, attributeFilter: ['hidden'] });
//#wifi
  if (window.ResizeObserver) { const o = new ResizeObserver(homeLift); o.observe($('homeBar')); o.observe($('viewSetup')); }
  homeRender();
}

/* Sent here by Girgir 5G: to switch because mobile data dropped
   (?from=5g), or to install this app as its offline mode (?install=5g). */
try {
  const q = new URLSearchParams(location.search);
  if (q.get('from') === '5g') {
    history.replaceState(null, '', location.pathname);
    toast('Offline mode. Pair again here: Create on one phone, Join on the other, ' +
      'both on the same Wi-Fi or hotspot.', 9000);
  } else if (q.get('install') === '5g') {
    history.replaceState(null, '', location.pathname);
    installFor5g = true;
    showInstallFor5g();
//#cell
  homePaint();
}
/* The group's name in the header opens its card (0.94 / 0.41). */
ui.pill.addEventListener('click', () => {
  const h = house && houseLoad();
  if (h) openGroupSheet(h.key);
});
function updateHouseUi() {
  const h = houseLoad();
  renderGroups();
  hudRender();
  const card = $('houseCard'), make = $('btnHouseNew'), leave = $('btnHouseLeave');
  if (card) {
    card.hidden = true;
    if (h) {
      $('houseName').textContent = h.name || 'Group';
      const n = houseOthers(h).length;
      $('houseSub').textContent = n ? (n + 1) + ' people · link up with everyone ' + (window.girgirLan ? 'on Wi-Fi or internet' : 'online')
        : 'Just you so far · invite your people';
    }
  }
  if (make) make.hidden = groupsLoad().length > 0;
  if (leave) leave.hidden = true;
  ui.pill.classList.toggle('tappable', !!house);
  if (house) { ui.pill.setAttribute('role', 'button'); ui.pill.setAttribute('aria-label', 'Group card'); }
  else { ui.pill.removeAttribute('role'); ui.pill.removeAttribute('aria-label'); }
  if (!house) return;
  const linked = joinedExtras().length;
  const name = (h && h.name) || 'Group';
  const wifiOnly = house.via === 'wifi';
  if (linked) setPill('linked', (wifiOnly ? '\u{1F4E1} ' : '') + clipText(name.toUpperCase(), 14) + ' · ' + (linked + 1));
  else if (house.open || house.lan) setPill('pairing', wifiOnly ? '\u{1F4E1} WAITING' : 'WAITING');
  else setPill('lost', 'NO INTERNET');
  updateStatus();
}

/* huddle:start
   Quick huddle (owner, 5 December; a TEST, off unless turned on with
   ?huddle=1 in the page address, ?huddle=0 turns it off; kept in
   girgir5g-huddle). A card at the top of the Internet start screen for the
   group or friend used last: their circles in a row and one Join huddle
   key that links up with them. Join pops your circle in and the others
   shuffle over; Leave ends the call and the row closes up again. It shows
   no "who is talking": the start screen has no voices to show, and a made-up
   wave would be a lie. The row moves with FLIP on the Web Animations API
   and a precomputed spring (stiffness 500, damping 18), so nothing runs
   between moves. A plain-JS version of the idea of Bencho's Huddle block;
   the standalone copy is prototypes/huddle/. Names: everything is hud…. */
const HUD_ON_KEY = OWN_PREFIX + 'huddle';
const HUD_MS = 700;
const HUD_EASE = (() => {
  if (!(window.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)'))) return 'cubic-bezier(.34, 1.56, .64, 1)';
  const w0 = Math.sqrt(500), z = 18 / (2 * w0), wd = w0 * Math.sqrt(1 - z * z), pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * (HUD_MS / 1000);
    pts.push(i === 40 ? 1 : Math.round((1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t))) * 1000) / 1000);
  }
  return 'linear(' + pts.join(', ') + ')';
})();
const HUD_ICONS = {
  mic: '<svg viewBox="0 0 256 256" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M128 176a48.05 48.05 0 0 0 48-48V64a48 48 0 0 0-96 0v64a48.05 48.05 0 0 0 48 48Zm80-48a8 8 0 0 0-16 0 64 64 0 0 1-128 0 8 8 0 0 0-16 0 80.11 80.11 0 0 0 72 79.6V232a8 8 0 0 0 16 0v-24.4A80.11 80.11 0 0 0 208 128Z"/></svg>',
  muted: '<svg viewBox="0 0 256 256" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M213.92 210.62 51.92 34.62a8 8 0 1 0-11.84 10.76L80 88.8V128a48 48 0 0 0 76.78 38.4l9.64 10.6A63.87 63.87 0 0 1 64 128a8 8 0 0 0-16 0 80.11 80.11 0 0 0 72 79.6V232a8 8 0 0 0 16 0v-24.4a79.6 79.6 0 0 0 38.52-15.24l32.56 35.82a8 8 0 1 0 11.84-10.76ZM176 128V64a48 48 0 0 0-93.5-15.2l93.46 102.8A48.13 48.13 0 0 0 176 128Zm32 0a8 8 0 0 1 16 0 79.7 79.7 0 0 1-8.47 35.8 8 8 0 0 1-14.31-7.1A63.8 63.8 0 0 0 208 128Z"/></svg>'
};
let hudCur = null;   /* { sig, key, api } for the card on screen */

function hudCalm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
function hudOn() {
  try {
    const q = /[?&]huddle=([01])/.exec(location.search);
    if (q) { if (q[1] === '1') localStorage.setItem(HUD_ON_KEY, '1'); else localStorage.removeItem(HUD_ON_KEY); }
    return localStorage.getItem(HUD_ON_KEY) === '1';
  } catch (e) { return false; }
}
function hudOrb(p) {
  const hue = p.color || RING_COLORS[[...p.name].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length];
  return 'radial-gradient(circle at 30% 25%, rgba(255,255,255,.32), transparent 62%), ' + hue;
}
/* opts: title, others [{name, color}], you {name, color}, joined, onJoin, onLeave */
function hudMake(root, opts) {
  const others = opts.others, you = opts.you;
  let joined = !!opts.joined, muted = false;
  const nodes = {};
  root.classList.add('hdl');
  root.innerHTML = '<div class="hdl-head"><span class="hdl-title"></span></div><div class="hdl-room"></div><div class="hdl-keys"></div><span class="hdl-sr" role="status"></span>';
  root.querySelector('.hdl-title').textContent = opts.title;
  const room = root.querySelector('.hdl-room'), keys = root.querySelector('.hdl-keys'), sr = root.querySelector('.hdl-sr');
  const person = p => {
    const d = document.createElement('div');
    d.className = 'hdl-person';
    d.innerHTML = '<span class="hdl-orb"><b></b></span><span class="hdl-name"></span>';
    const orb = d.firstChild;
    orb.style.background = hudOrb(p);
    orb.firstChild.textContent = String(p.name).trim().charAt(0).toUpperCase() || '?';
    d.lastChild.textContent = p.name;
    return d;
  };
  const rects = () => { const r = {}; Object.keys(nodes).forEach(k => { r[k] = nodes[k].getBoundingClientRect(); }); return r; };
  const add = (p, pop) => {
    const d = person(p);
    nodes[p.name] = d;
    room.append(d);
    if (pop && !hudCalm()) d.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: HUD_MS, easing: HUD_EASE });
  };
  const drop = (name, shrink) => {
    const d = nodes[name];
    if (!d) return;
    delete nodes[name];
    if (!shrink || hudCalm()) { d.remove(); return; }
    /* lift it out where it stands so the others close up at once */
    const rr = d.getBoundingClientRect(), pr = room.getBoundingClientRect();
    d.style.cssText = 'position:absolute;pointer-events:none;left:' + (rr.left - pr.left) + 'px;top:' + (rr.top - pr.top) + 'px;width:' + rr.width + 'px';
    d.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.4)' }], { duration: 160, easing: 'ease-out', fill: 'forwards' }).onfinish = () => d.remove();
  };
  const flip = fn => {
    const before = rects();
    fn();
    if (hudCalm()) return;
    Object.keys(nodes).forEach(k => {
      const was = before[k];
      if (!was) return;
      const now = nodes[k].getBoundingClientRect(), dx = was.left - now.left, dy = was.top - now.top;
      if (dx || dy) nodes[k].animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: HUD_MS, easing: HUD_EASE });
    });
  };
  const paintKeys = () => {
    keys.innerHTML = '';
    const btn = (cls, html, label) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'hdl-go ' + cls; b.innerHTML = '<span>' + html + '</span>';
      if (label) b.setAttribute('aria-label', label);
      keys.append(b);
      return b;
    };
    if (joined) {
      const m = btn('hdl-mute', muted ? HUD_ICONS.muted : HUD_ICONS.mic, muted ? 'Unmute' : 'Mute');
      m.setAttribute('aria-pressed', String(muted));
      if (muted) m.dataset.muted = '';
      m.onclick = () => api.mute(!muted);
    }
    const go = btn('', joined ? 'Leave' : 'Join huddle');
    if (joined) go.dataset.in = '';
    go.onclick = () => { if (joined) api.leave(); else api.join(); };
    root.toggleAttribute('data-live', joined);
  };
  const api = {
    join() {
      if (joined) return;
      joined = true;
      flip(() => { add(you, true); paintKeys(); });
      sr.textContent = 'You joined the huddle';
      if (opts.onJoin) opts.onJoin();
    },
    leave() {
      if (!joined) return;
      joined = false; muted = false;
      flip(() => { drop(you.name, true); paintKeys(); });
      sr.textContent = 'You left the huddle';
      if (opts.onLeave) opts.onLeave();
    },
    mute(on) {
      if (!joined) return;
      muted = !!on;
      const d = nodes[you.name];
      if (d) d.toggleAttribute('data-muted', muted);
      paintKeys();
      /* a look only for now: the call's own Mute is on the call screen */
    },
    /* the call started or ended somewhere else: show it with no show */
    sync(on) {
      if (on === joined) return;
      joined = on; muted = false;
      if (on) add(you, false); else drop(you.name, false);
      paintKeys();
    },
    get joined() { return joined; }
  };
  others.forEach(p => add(p, false));
  if (joined) add(you, false);
  paintKeys();
  return api;
}
function hudRender() {
  const box = $('huddleBox');
  if (!box) return;
  const g = hudOn() ? groupsLoad().sort((a, b) => (b.usedAt || 0) - (a.usedAt || 0))[0] : null;
  if (!g) { box.hidden = true; if (hudCur) { box.innerHTML = ''; hudCur = null; } return; }
  const h = houseLoad();
  const inCall = !!(h && h.key === g.key && (house || channelUp));
  const fr = g.kind === 'friend';
  const others = houseOthers(g)
    .sort((a, b) => ((g.members[b] && g.members[b].seen) || 0) - ((g.members[a] && g.members[a].seen) || 0))
    .slice(0, 3)
    .map(id => ({ name: (g.members[id] && g.members[id].name) || 'Friend', color: RING_COLORS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % RING_COLORS.length] }));
  const title = fr ? friendName(g) : (g.name || 'Group');
  const sig = g.key + '|' + title + '|' + others.map(o => o.name).join(',');
  box.hidden = false;
  if (hudCur && hudCur.sig === sig) { hudCur.api.sync(inCall); return; }
  hudCur = { sig, key: g.key, api: hudMake(box, {
    title, others, joined: inCall,
    you: { name: 'You', color: 'var(--orange)' },
    /* let the pop-in be seen, then link up as a tap on the group would */
    onJoin: () => setTimeout(() => { if (hudCur && hudCur.api.joined) groupUse(g.key); }, 520),
    onLeave: () => { if (house || channelUp || pc) hangUp(); }
  }) };
}
/* huddle:end */

/* Make a household, or join one from its invite. */
function openHouseSheet(joinKey, from) {
  const sheet = $('houseSheet');
  if (!sheet) return;
  const joining = !!joinKey;
  $('houseSheetTitle').textContent = joining ? 'Join a group' : 'New group';
  $('houseSheetText').textContent = joining
    ? (from ? from + ' invites you to a group.' : 'You are invited to a group.') +
      ' It is saved on this phone: tap it any time to link up with everyone in it.'
    : 'Saved on everyone\u2019s phone. One tap links you all up.';
  $('houseNameIn').hidden = joining;
  /* Whoever makes a group is its admin, with the admin's promise. */
  $('housePromise').hidden = joining;
  if (!joining) { const p = document.createElement('p'); p.className = 'gd-h'; p.textContent = '\u{1F451} You are its admin. Your promise:'; $('housePromise').replaceChildren(p, ruleRows(GD_PROMISE)); }
  $('houseNameIn').value = '';
  $('btnHouseGo').textContent = joining ? 'Join' : 'I promise, make it';
  $('btnHouseGo').onclick = () => {
    if (joining) {
      /* A new group joins the saved ones; nobody leaves anything. */
      const saved = groupsLoad().find(g => g.key === joinKey);
      houseSave(saved || newHouseRecord(joinKey, ''));
    } else {
      const name = cleanHouseName($('houseNameIn').value) || 'Home';
      const made = newHouseRecord(b64u(crypto.getRandomValues(new Uint8Array(16))), name);
      houseSave(made);
      gdBeAdmin(made.key).catch(() => {});
    }
    sheet.hidden = true;
    updateHouseUi();
    houseStart().then(() => {
      if (!joining) groupReadyAsk();
    });
  };
  sheet.hidden = false;
  if (!joining) setTimeout(() => $('houseNameIn').focus(), 50);
}

if ($('btnHouseNew')) $('btnHouseNew').onclick = () => openHouseSheet();
if ($('btnGroupNew')) $('btnGroupNew').onclick = () => { if (channelUp || house) { toast('End this call first', 2500); return; } openHouseSheet(); };
if ($('btnHouseOpen')) $('btnHouseOpen').onclick = () => houseStart();
if ($('btnHouseSheetClose')) $('btnHouseSheetClose').onclick = () => { $('houseSheet').hidden = true; };
if ($('btnHouseLeave')) $('btnHouseLeave').onclick = () => {
  const h = houseLoad();
  if (!h || !window.confirm('Leave ' + (h.name || 'the group') + '? You will need a new invite to come back.')) return;
  houseSave(null);
  updateHouseUi();
};
/* The list says which group is in a call; refresh it as calls start and end. */
document.addEventListener('girgir:channel', () => setTimeout(updateHouseUi, 50));
(function migrateGroups() {
  const h = houseLoad();
  if (h && !groupsLoad().some(g => g.key === h.key)) houseSave(h);
})();
updateHouseUi();

