//#cell
/* ----- Friends (5G 0.46): a saved private link between two people -----
   A friend is a group of two (kind 'friend'): the same key and meeting
   point as groups, so nothing new about anyone is stored or sent to a
   server. It is made in a call (someone's card \u2192 Add friend, only if they
   are open to requests; they Accept) or with a friend invite link (a group
   link plus &f=1). Friends show as circles on the start screen: a tap links
   up just the two of you; holding one opens its card (rename, leave). */
const FRIEND_TAG_KEY = 'girgir-ftag';
function friendTag() {
  let t = prefGet(FRIEND_TAG_KEY, '');
  if (!/^[a-z0-9]{12}$/.test(t)) { t = newMemberId(); prefSet(FRIEND_TAG_KEY, t); }
  return t;
}
function friendsLoad() { return groupsLoad().filter(g => g.kind === 'friend'); }
function friendByTag(t) { return t ? friendsLoad().find(g => g.peerTag === t) : null; }
function friendName(g) {
  const o = houseOthers(g).map(id => g.members[id] && g.members[id].name).find(Boolean);
  return o || g.peer || g.name || 'Friend';
}
function friendRecord(key, who, tag) {
  const g = newHouseRecord(key, who);
  g.kind = 'friend';
  g.peer = who || '';
  if (tag) g.peerTag = tag;
  g.nameAt = 0;
  return g;
}
function friendSave(rec) {
  const list = groupsLoad();
  const i = list.findIndex(g => g.key === rec.key);
  if (i >= 0) list[i] = rec; else list.push(rec);
  groupsKeep(list);
  /* The first friend: may they text you when you're not in a call? */
  if (i < 0) setTimeout(dmAskOnce, 4000);
}
function sendToCircle(id, obj) {
  if (id === 'p' || id === 'them') return sendCtl(obj);
  const x = extras.find(e => 'x' + e.id === id);
  return x ? sendTo(x, obj) : false;
}
const friendAsked = {}, friendAccepted = {};
function friendButton(body, id, prof) {
  if (!prof || prof.fr !== 1 || !prof.ft) return;
  const have = friendByTag(prof.ft);
  const b = document.createElement('button');
  b.className = 'btn pc-friend' + (have || friendAsked[id] ? '' : ' primary');
  if (have) { b.textContent = '\u{1F91D} Friends'; b.disabled = true; }
  else if (friendAsked[id]) { b.textContent = 'Friend request sent'; b.disabled = true; }
  else {
    b.textContent = '\u{1F91D} Add friend';
    b.onclick = () => {
      if (!sendToCircle(id, { t: 'frq', name: myName, ft: friendTag() })) { toast('Not linked', 2500); return; }
      friendAsked[id] = Date.now();
      personShow(id);
    };
  }
  body.append(b);
}
/* Inviting someone into a 1-on-1 (owner, 0.99 / 0.46): the private link
   stays two people, so a new group starts with both of you in it and its
   invite goes to the new person. A short card asks; doing nothing starts
   the group. The friend gets a card too (doing nothing joins). */
async function friendToGroup(h) {
  const who = friendName(h);
  const v = await timedCard('Start a group with ' + who + '?',
    'Your private link stays just the two of you. A new group opens with ' + who + ' in it; then send its invite to the new person.',
    [{ label: 'Start a group', value: 'go', primary: true }, { label: 'Cancel', value: '' }], 7000, 'go');
  if (v !== 'go' || !house) return;
  const key = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const name = cleanHouseName((myName || 'Me') + ' & ' + who) || 'Group';
  const promised = await gdPromise(name);
  if (!house) return;
  sendAll({ t: 'grpgo', key, name, ft: friendTag() });
  setTimeout(() => {
    hangUp();
    const g = newHouseRecord(key, name);
    g.usedAt = Date.now();
    houseSave(g);
    if (promised) gdBeAdmin(key).catch(() => {});
    updateHouseUi();
    houseStart().then(() => setTimeout(shareHouseInvite, 600));
  }, 300);
}
async function friendMsg(m, id) {
  const ft = /^[a-z0-9]{12}$/.test(String(m.ft || '')) ? String(m.ft) : '';
  const who = cleanName(m.name) || 'Friend';
  if (m.t === 'grpgo') {
    const h = houseLoad(), key = String(m.key || '');
    if (!h || h.kind !== 'friend' || !house || !/^[A-Za-z0-9_-]{22}$/.test(key)) return;
    const from = friendName(h);
    const name = cleanHouseName(m.name) || 'Group';
    const v = await timedCard(from + ' started a group',
      'Join to keep talking with ' + from + ' and the people they invite. Your private link stays.',
      [{ label: 'Join', value: 'go', primary: true }, { label: 'Stay out', value: '' }], 7000, 'go');
    if (v !== 'go') return;
    if (channelUp || pc || house) hangUp();
    const saved = groupsLoad().find(g => g.key === key);
    const g = saved || newHouseRecord(key, name);
    g.usedAt = Date.now();
    g.pausedAt = 0;
    houseSave(g);
    updateHouseUi();
    houseStart();
    return;
  }
  if (!ft) return;
  if (m.t === 'frq') {
    if (prefGet('girgir-friendable', '1') !== '1' || friendByTag(ft)) return;
    const yes = await askCard('\u{1F91D} ' + who + ' wants to be friends',
      'You get a private link with ' + who + ': their circle on the start screen links just the two of you, any time.', 'Accept', 'Not now');
    if (yes && sendToCircle(id, { t: 'fra', name: myName, ft: friendTag() })) friendAccepted[id] = Date.now();
    return;
  }
  if (m.t === 'fra') {
    if (!friendAsked[id]) return;
    delete friendAsked[id];
    let g = friendByTag(ft);
    if (!g) { g = friendRecord(b64u(crypto.getRandomValues(new Uint8Array(16))), who, ft); friendSave(g); }
    sendToCircle(id, { t: 'frk', key: g.key, name: myName, ft: friendTag() });
    pop('\u{1F91D} Friends with ' + who, 'They are in your contacts: call each other any time.', 'ok');
    updateHouseUi();
    if (personOpen() === id) personShow(id);
    return;
  }
  if (m.t === 'frk') {
    const key = String(m.key || '');
    if (!friendAccepted[id] || !/^[A-Za-z0-9_-]{22}$/.test(key)) return;
    delete friendAccepted[id];
    if (!friendByTag(ft) && !groupsLoad().some(g => g.key === key)) friendSave(friendRecord(key, who, ft));
    pop('\u{1F91D} Friends with ' + who, 'They are in your contacts: call each other any time.', 'ok');
    updateHouseUi();
    if (personOpen() === id) personShow(id);
  }
}
/* A friend invite link opened: accept, and link up with them now. */
async function friendInviteAsk(key, from) {
  const who = from || 'Someone';
  const yes = await askCard('\u{1F91D} ' + who + ' wants to be friends',
    'Accept to call ' + who + ' now. They stay in your contacts: call each other any time.', 'Accept', 'Not now');
  if (!yes) return;
  const g = friendRecord(key, from, '');
  g.usedAt = Date.now();
  friendSave(g);
  updateHouseUi();
  callFriend(key);
}
/* Invite a friend from the start screen: a private link of two, opened now
   (waiting for them), and its invite sent. */
async function friendInvite() {
  if (!await asideEnd()) return;
  if (channelUp || pc || house) { toast('End this call first', 2500); return; }
  const open = friendsLoad().find(x => !x.sent && x.qr && !houseOthers(x).length);
  if (open) { friendInviteCard(open.key); return; }
  const g = friendRecord(b64u(crypto.getRandomValues(new Uint8Array(16))), '', '');
  g.usedAt = Date.now();
  g.qr = 1;
  friendSave(g);
  updateHouseUi();
  friendInviteCard(g.key);
}
/* The invite as a card (27 December: it went straight to the phone's share
   menu, so two phones side by side had nothing to scan). An invite shown but
   never sent is used again for the next friend, so none pile up. */
function friendInviteCard(key) {
  const g = ringByKey(key);
  if (!g) return;
  const card = plainSheet('friendQrSheet', 'Add a friend'), w = card.parentNode;
  w.dataset.key = key;
  card.innerHTML = '<div class="sheet-head"><h2>Add a friend</h2><button class="icon-btn" aria-label="Close">&times;</button></div>' +
    '<div class="fq-qr"><canvas aria-label="Your invite as a QR code"></canvas></div>' +
    '<p class="fq-hint"><b>Together?</b> They scan this with their camera.<br><b>Apart?</b> Send it.</p>' +
    '<button class="btn primary" id="btnFqSend">Send invite</button>' +
    '<div class="fq-row"><button class="btn" id="btnFqCopy">Copy link</button><button class="btn" id="btnFqScan">Scan theirs</button></div>';
  card.querySelector('.icon-btn').onclick = () => { w.hidden = true; };
  try { drawQR(houseLink(key) + '&f=1', card.querySelector('canvas')); } catch (e) { card.querySelector('.fq-qr').hidden = true; }
  $('btnFqSend').onclick = () => friendInviteSend(g);
  $('btnFqCopy').onclick = async () => {
    friendInviteSent(key);
    try { await navigator.clipboard.writeText(houseLink(key) + '&f=1'); $('btnFqCopy').textContent = '\u2713 Copied'; }
    catch (e) { window.prompt('Copy this invite', houseLink(key) + '&f=1'); }
  };
  $('btnFqScan').onclick = () => { w.hidden = true; joinChannel().then(() => startScanCam(joinWith)).catch(oops('Could not open the camera')); };
}
function friendInviteSent(key) {
  const list = groupsLoad(), g = list.find(x => x.key === key);
  if (g && !g.sent) { g.sent = 1; groupsKeep(list); }
}
/* They opened it: the code has done its job. */
function friendInviteDone(key) {
  const w = $('friendQrSheet');
  if (w && !w.hidden && w.dataset.key === key) { w.hidden = true; buzz(20); }
}
async function friendInviteSend(g) {
  const url = houseLink(g.key) + '&f=1';
  const text = 'GirGir: be my friend. Open it and we can call each other any time.';
  if (navigator.share) {
    try { await navigator.share({ title: 'GirGir', text, url }); friendInviteSent(g.key); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  friendInviteSent(g.key);
  try { await navigator.clipboard.writeText(text + '\n' + url); pop('Link copied', 'Paste it into WhatsApp or any chat and send it.', 'ok'); }
  catch (e) { window.prompt('Copy this invite', url); }
}
/* What a held friend circle or group offers (owner, 2 December). */
function ringPick(key, id) {
  if (id === 'call') callFriend(key);
  else if (id === 'ping') pingFriend(key);
  else if (id === 'link') groupUse(key);
  else if (id === 'text' && ringByKey(key) && ringByKey(key).kind === 'friend') dmOpen(key);
  else if (id === 'text') {
    const on = ev => {
      if (!(ev.detail && ev.detail.up)) return;
      document.removeEventListener('girgir:channel', on);
      setTimeout(() => { if (typeof setCleanMode === 'function') setCleanMode('chat', 'picked'); }, 60);
    };
    const cur = houseLoad();
    if (cur && cur.key === key && (house || channelUp)) { show('live'); setCleanMode('chat', 'picked'); return; }
    document.addEventListener('girgir:channel', on);
    groupUse(key);
  } else openGroupSheet(key);
}
/* Making friends easier (owner): in a one-off call, a short card offers to
   save the other person as a friend, once per invite; doing nothing = no. */
var friendOfferDone = '';
function friendOfferCheck() {
  /* Only the phone that sent the invite asks; the other gets Accept. */
  if (house || !channelUp || !pair || !pair.secret || pair.side !== 'O' || timedNow || friendOfferDone === pair.secret) return;
  const d = [...document.querySelectorAll('#groupRow .pp:not(.me)')];
  if (d.length !== 1) return;
  const id = d[0].dataset.id, prof = profiles[id];
  if (!prof || prof.fr !== 1 || !prof.ft || friendByTag(prof.ft) || friendAsked[id]) return;
  friendOfferDone = pair.secret;
  const who = cleanName(peerName) || 'them';
  timedCard('Save ' + who + ' as a friend?', 'Then you can call them any time, even when GirGir is closed.',
    [{ label: 'Add friend', value: 'yes', primary: true }, { label: 'Not now', value: 'no' }], 9000, 'no', true)
    .then(v => {
      if (v !== 'yes') return;
      if (sendToCircle(id, { t: 'frq', name: myName, ft: friendTag() })) { friendAsked[id] = Date.now(); toast('Asked ' + who, 2200); }
    });
}
document.addEventListener('girgir:channel', ev => {
  if (!(ev.detail && ev.detail.up)) return;
  setTimeout(friendOfferCheck, 15000);
  setTimeout(friendOfferCheck, 45000);
});
function renderFriends() { peopleRender(); }

