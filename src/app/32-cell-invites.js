//#cell
/* ---------------- sharing codes ---------------- */

/* A code travels as a link to this app with the code in the fragment. The
   fragment never leaves the phone in a request, so no server - GitHub's
   included - sees it; only the chat app it was sent through does. */
/* Inside the Android app the page lives at an address only that phone can
   open, so links use the public one (set by android-app/native.js). */
const APP_URL = window.GIRGIR_PUBLIC_URL || new URL('./', location.href).href;

/* The sender's name rides along after a ~, so the invite can say who it is
   from. It is shown as plain text only, after the same cleaning as a name
   arriving over the data channel. */
function linkFor(code) {
  return APP_URL + '#' + code + (myName ? '~' + encodeURIComponent(myName) : '');
}
function nameInLink(hash) {
  const m = /~([^&#\s]+)/.exec(String(hash || ''));
  if (!m) return '';
  try { return cleanName(decodeURIComponent(m[1])); } catch (e) { return ''; }
}

/* Pulls a code out of whatever was pasted: the bare code, the link, or the
   whole chat message around it. */
function extractCode(text) {
  let t = String(text || '');
  try { t = decodeURIComponent(t); } catch (e) { /* keep as is */ }
  const m = new RegExp(PROTO + '[OA][DZP][A-Za-z0-9_-]{16,}').exec(t);
  if (m) return m[0];
  const p = PAIR_RE.exec(t);
  return p ? p[0] : '';
}

async function shareCode(code, isReply) {
  const url = linkFor(code);
  const oneLink = isPairCode(code);
  const text = isReply
    ? 'Girgir 5G reply — open this to finish linking:'
    : oneLink ? 'Girgir 5G — tap to talk with me:'
    : 'Girgir 5G — tap to join my voice channel (works for about two minutes):';
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Girgir 5G', text, url });
      if (isReply || oneLink) pop('Invite sent', 'Keep Girgir open. You link up by yourself as soon as they open it.', 'ok', 7000);
      else pop('Invite sent', 'When their reply comes back, open it, or paste it here.', 'ok', 7000);
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      /* Otherwise fall through to copying. */
    }
  }
  try {
    await navigator.clipboard.writeText(text + '\n' + url);
    pop('Link copied', 'Paste it into WhatsApp or any chat and send it. Then keep Girgir open.', 'ok', 7000);
  } catch (e) {
    ui.codeText.closest('details').open = true;
    ui.codeText.select();
    toast('Copy the link below and send it', 5000);
  }
}

async function pasteInto(handler, isReply) {
  let text = '';
  try {
    if (navigator.clipboard && navigator.clipboard.readText) text = await navigator.clipboard.readText();
  } catch (e) { /* not allowed: ask instead */ }
  if (!isReply && takeHouseInvite(text)) { stopScanner(); return; }
  let code = extractCode(text);
  if (!code) {
    if (!isReply && !ui.views.scan.hidden && !ui.pasteText.hidden) {
      /* Nothing copied: the box is right there. */
      pop('Nothing copied yet', 'Copy the invite link from the chat, then tap Paste invite again. Or paste it into the box.', 'info', 7000);
      ui.pasteText.focus();
      return;
    }
    const typed = window.prompt(isReply ? 'Paste their reply here' : 'Paste the invite here');
    if (!typed) return;
    code = extractCode(typed);
    if (!code) { pop('Not a Girgir link', 'Copy the whole link they sent you, then try again.', 'err', 6000); return; }
  }
  if (code === shownCode) {
    toast(isReply ? 'That is your own invite. Send it to them, then paste their reply.'
                  : 'That is your own code.', 5000);
    return;
  }
  consume(code, handler);
}

/* An invite carries this phone's outside address. On mobile data the
   network forgets an idle address after a minute or two, so say how old the
   code on screen is. */
const CODE_FRESH_S = 120;
function tickAge() {
  clearInterval(ageTimer);
  const render = () => {
    if (ui.views.code.hidden) { clearInterval(ageTimer); return; }
    /* A one-link invite does not go stale: the phones relink if its
       addresses have aged. */
    if (isPairCode(shownCode)) {
      ui.codeAge.textContent = 'Waiting for them to open it. Keep Girgir open; you link up by yourself.';
      ui.codeAge.className = 'note wait-card waiting';
      return;
    }
    const s = Math.round((Date.now() - codeMadeAt) / 1000);
    ui.codeAge.className = 'note';
    ui.codeAge.textContent = s < 15 ? 'Made just now. Send it within about two minutes.'
      : s < CODE_FRESH_S ? 'Made ' + s + ' s ago. Send it within about two minutes.'
      : 'Made ' + Math.round(s / 60) + ' min ago. If linking fails, Cancel and make a fresh one.';
    ui.codeAge.classList.toggle('warn', s >= CODE_FRESH_S);
  };
  render();
  ageTimer = setInterval(render, 5000);
}

/* A code that arrives while this page is open: from a link opened in another
   window (passed over a BroadcastChannel), or from the OS handing the link to
   this already-open app. A reply goes to whichever screen is waiting for one;
   an invite starts a join if nothing else is going on. */
const handled = new Set();
function takeIncoming(code, from) {
  if (!code || handled.has(code)) return true;
  if (code === shownCode) return false;
  if (!ui.views.code.hidden && pendingHandler) {
    if (pendingFilter && isInviteCode(code) && !pendingFilter(code)) {
      /* Two invites crossed. The camera rule (lower code answers) does not
         apply to something a person chose to open: answer theirs. */
    }
    handled.add(code);
    consume(code, pendingHandler);
    return true;
  }
  if (isInviteCode(code) && !channelUp && !pc && (ui.views.setup.hidden === false ||
      !ui.views.drill.hidden || !ui.views.help.hidden || !ui.views.landing.hidden)) {
    handled.add(code);
    joinChannel(code, from);
    return true;
  }
  return false;
}

let bc = null;
try { bc = new BroadcastChannel('girgir5g'); } catch (e) { bc = null; }
if (bc) {
  bc.onmessage = ev => {
    const m = ev.data || {};
    if (m.t === 'reply' && typeof m.code === 'string' && isReplyCode(m.code)) {
      if (!ui.views.code.hidden && pendingHandler && takeIncoming(m.code)) {
        bc.postMessage({ t: 'took', id: m.id });
        toast('Their reply arrived', 3000);
      }
    }
  };
}

/* The reply link opened in a new tab or window. Hand it to the window that is
   waiting for it; if none answers, this phone's waiting copy is a different
   app (an iPhone home-screen app keeps its own storage), so show the reply
   for copying. */
function landReply(code) {
  ui.landStep.textContent = 'REPLY';
  ui.landHead.textContent = 'Passing on their reply…';
  ui.landText.textContent = '';
  ui.btnLandCopy.hidden = true;
  show('landing');
  const id = Math.random().toString(36).slice(2);
  let done = false;
  const finish = took => {
    if (done) return;
    done = true;
    if (bc) bc.removeEventListener('message', onAck);
    if (took) {
      ui.landHead.textContent = 'Reply delivered';
      ui.landText.textContent = 'Go back to Girgir 5G. It is linking up now. This tab can be closed.';
      try { window.close(); } catch (e) { /* only works for some tabs */ }
      return;
    }
    ui.landHead.textContent = 'This is their reply';
    ui.landText.innerHTML = 'Copy it, go back to Girgir 5G, and tap <b>Paste reply</b>.';
    ui.btnLandCopy.hidden = false;
    ui.btnLandCopy.onclick = async () => {
      try { await navigator.clipboard.writeText(linkFor(code)); toast('Reply copied. Now go back to Girgir 5G.', 5000); }
      catch (e) { window.prompt('Copy this reply', linkFor(code)); }
    };
  };
  const onAck = ev => { if (ev.data && ev.data.t === 'took' && ev.data.id === id) finish(true); };
  if (bc) {
    bc.addEventListener('message', onAck);
    bc.postMessage({ t: 'reply', code, id });
  }
  setTimeout(() => finish(false), 1500);
}

/* An invite opened in a browser on Android: hand it to the GirGir app when
   it is installed (an intent:// link to girgir://invite/<code>; when the app
   is not there the browser comes back here with ?app=0 and the page carries
   on). Browsers often refuse to open an app without a tap, so a card asks
   first and the invite waits: "Open in the GirGir app" (a real link, which
   always works) or "Use the browser" (then the invite goes on here).
   Returns true when the card is up. */
function looksLikeAndroid() { return /Android/i.test(navigator.userAgent); }
function openInAppOnAndroid(hash, stay) {
  if (window.GIRGIR_NATIVE || !looksLikeAndroid() || /[?&]app=0/.test(location.search)) return false;
  const m = /(E1[OA][DZP][A-Za-z0-9_-]{16,}|P1[A-Za-z0-9_-]{22}|H1[A-Za-z0-9_-]{22})(~[^#&?\s/]*)?(&f=1)?/.exec(String(hash || ''));
  if (!m) return false;
  const back = location.origin + location.pathname + '?app=0' + hash;
  const intent = 'intent://invite/' + m[1] + (m[2] || '') + (m[3] || '') + '#Intent;scheme=girgir;package=app.girgir;' +
    'S.browser_fallback_url=' + encodeURIComponent(back) + ';end';
  const who = m[2] ? cleanText(decodeURIComponent(m[2].slice(1).replace(/\+/g, ' '))).slice(0, 30) : '';
  const wrap = document.createElement('div');
  wrap.className = 'sheet ask-sheet open-app-sheet';
  const card = document.createElement('div');
  card.className = 'sheet-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.innerHTML = '<div class="oa-ic" aria-hidden="true">\u{1F4F2}</div><h2 class="ask-title"></h2><p class="snd-hint"></p>';
  card.querySelector('h2').textContent = who ? who + ' invited you' : 'You have a GirGir invite';
  card.querySelector('p').textContent = 'Open it in the GirGir app, or carry on here in the browser.';
  const row = document.createElement('div');
  row.className = 'help-foot';
  const a = document.createElement('a');
  a.className = 'btn primary';
  a.id = 'btnOpenAppA';
  a.href = intent;
  a.textContent = 'Open in the GirGir app';
  const b = document.createElement('button');
  b.className = 'btn';
  b.id = 'btnStayWeb';
  b.textContent = 'Use the browser';
  b.onclick = () => { wrap.remove(); if (stay) stay(); };
  row.append(a, b);
  card.append(row);
  /* No app yet (owner): download it straight from GirGir's releases. */
  const get = document.createElement('a');
  get.className = 'oa-get';
  get.id = 'btnGetApp';
  get.href = 'https://github.com/mottozo-gettingthere/girgir/releases/latest/download/Girgir.apk';
  get.textContent = '\u2B07\uFE0F No app yet? Get GirGir for Android';
  card.append(get);
  wrap.append(card);
  document.body.appendChild(wrap);
  /* Try at once too: some browsers allow it straight from the message app. */
  try { location.href = intent; } catch (e) { /* the button is there */ }
  return true;
}

/* An iPhone or iPad (27 and 28 December). iOS opens every link in Safari,
   never in the app on the Home Screen, and the two share nothing: Safari used
   to take the invite, had the friend, and got the calls. So in Safari this
   page is only a doorway (owner: no "use Safari instead"): it hands over the
   invite, and any friends it has from before, by copying them; Add \u2192 "I
   have an invite" in the app picks both up. It never joins a room or a call. */
const CARRY_RE = /GGCARRY1\.([A-Za-z0-9_-]{20,})\.(?![A-Za-z0-9_-])/;
const CARRY_KEY = OWN_PREFIX + 'carry';
function onAppleWeb() { return looksLikeIOS() && !window.GIRGIR_NATIVE && !isStandalone(); }
function carryText() {
  const o = { v: 1, name: myName || '', ftag: friendTag(), groups: groupsLoad(), calls: callsLoad(), dm: dmAll() };
  let t = JSON.stringify(o);
  if (t.length > 400000) { o.dm = {}; t = JSON.stringify(o); }
  return 'GirGir friends, for GirGir on your Home Screen. Do not send this to anyone.\nGGCARRY1.' + b64u(new TextEncoder().encode(t)) + '.';
}
/* The Add key as it looks on the start screen. */
const APPLE_KEY = () => ['<i class="ios-add">' + ($('btnAddPeople') ? $('btnAddPeople').querySelector('svg').outerHTML : '') + '</i>', 'Tap Add', 'I have an invite, then Paste'];
/* Where Share sits depends on the iOS: at the bottom of Safari up to 18,
   in the menu beside the address from 26, at the top on an iPad. */
const APPLE_SHARE = '<i class="ios-add ios-share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H6v11h12V9h-2M12 15V3M8.5 6.5 12 3l3.5 3.5"/></svg></i>';
function appleAdd() {
  const ua = navigator.userAgent, v = +((/Version\/(\d+)/.exec(ua) || [])[1] || 0), pad = /iPad|Macintosh/.test(ua);
  return [[APPLE_SHARE, 'Tap Share', !v ? 'The square with an arrow' : pad ? 'At the top of Safari' : v >= 26 ? 'In Safari\u2019s menu, beside the address' : 'At the bottom of Safari'],
    ['\u{1F3E0}', 'Add to Home Screen', v >= 26 && !pad ? 'Under View More' : 'Scroll down to find it']];
}
const APPLE_OPEN = ['\u{1F4F1}', 'Open GirGir', 'From your Home Screen'];
function appleDoor(hash) {
  const inv = /(E1O[DZP][A-Za-z0-9_-]{16,}|P1[A-Za-z0-9_-]{22}|H1[A-Za-z0-9_-]{22}|M1[A-Za-z0-9_-]{22})(~[^#&?\s/]*)?/.exec(String(hash || ''));
  const had = groupsLoad().length > 0, again = prefGet(CARRY_KEY, '') === '1';
  /* Friends go along with an invite until they have been carried once. */
  const friends = had && !(inv && again), who = nameInLink(hash);
  document.querySelectorAll('.ios-card').forEach(x => x.remove());
  const w = document.createElement('div'), card = document.createElement('div');
  w.className = 'sheet ask-sheet open-app-sheet ios-card';
  card.className = 'sheet-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.innerHTML = '<div class="oa-ic" aria-hidden="true">\u{1F4F2}</div><h2 class="ask-title"></h2>';
  card.lastChild.textContent = inv && !inv[1].startsWith('M1') ? (who ? who + ' invited you' : 'You have a GirGir invite')
    : inv ? 'Bring your friends over' : had ? 'Use GirGir on your Home Screen' : 'Put GirGir on your Home Screen';
  if (inv || had) {
    const what = inv ? (friends ? 'Copy the invite and friends' : 'Copy the invite') : again ? 'Copy my friends again' : 'Copy my friends';
    let steps = moveSteps([['\u{1F4CB}', 'Tap Copy', 'The button below'], APPLE_OPEN, APPLE_KEY()]);
    const copy = moveBtn(what, 'primary');
    copy.id = 'btnCarry';
    copy.onclick = async () => {
      const text = [friends ? carryText() : '', inv ? location.origin + location.pathname + hash : ''].filter(Boolean).join('\n');
      try { await navigator.clipboard.writeText(text); }
      catch (e) { window.prompt('Copy this', text); }
      if (friends) prefSet(CARRY_KEY, '1');
      buzz(12);
      w.classList.add('copied');
      copy.textContent = '\u2713 Copied. Now open GirGir';
      glog('move', 'copied for the Home Screen app');
    };
    const row = document.createElement('div');
    row.className = 'help-foot';
    row.append(copy);
    const add = document.createElement('button');
    add.className = 'oa-get';
    add.textContent = 'Not on your Home Screen yet?';
    add.onclick = () => { const all = moveSteps(appleAdd().concat([APPLE_KEY()])); steps.replaceWith(all); steps = all; add.remove(); };
    card.append(steps, row, add);
  } else card.append(moveSteps(appleAdd().concat([APPLE_OPEN])));
  w.append(card);
  ui.installBar.hidden = true;
  document.body.append(w);
}
function inviteToHomeScreen(hash) {
  if (!onAppleWeb() || isReplyCode(extractCode(hash) || '')) return false;
  if (!houseInviteIn(hash) && !extractCode(hash)) return false;
  appleDoor(hash);
  return true;
}

/* Added to what this phone has: nothing here is replaced or lost. */
function carryTake(text, quiet) {
  const m = CARRY_RE.exec(String(text || ''));
  if (!m) return false;
  let o = null;
  try { o = JSON.parse(new TextDecoder().decode(unb64u(m[1]))); } catch (e) {}
  if (!o || !Array.isArray(o.groups)) { if (!quiet) pop('That did not work', 'Copy your friends again in Safari, then try once more.', 'err'); return true; }
  const mine = groupsLoad(), had = mine.length;
  for (const g of o.groups) {
    if (g && /^[A-Za-z0-9_-]{22}$/.test(String(g.key)) && /^[a-z0-9]{8,16}$/.test(String(g.me)) && !mine.some(x => x.key === g.key)) mine.push(g);
  }
  if (!had && /^[a-z0-9]{12}$/.test(String(o.ftag))) prefSet(FRIEND_TAG_KEY, o.ftag);
  if (!myName && o.name) setMyName(o.name);
  if (o.dm && typeof o.dm === 'object') {
    const dm = dmAll();
    for (const k in o.dm) if (!dm[k] && mine.some(x => x.key === k)) dm[k] = o.dm[k];
    dmSaveAll(dm);
  }
  if (Array.isArray(o.calls)) {
    const l = callsLoad();
    callsKeep(l.concat(o.calls.filter(e => e && e.key && !l.some(x => x.at === e.at && x.key === e.key))).sort((a, b) => b.at - a.at));
  }
  groupsKeep(mine);
  if (ui.nameIn) ui.nameIn.value = myName;
  show('setup');
  updateHouseUi();
  peopleRender();
  const n = mine.length - had;
  if (!quiet) pop('Welcome back' + (myName ? ', ' + myName : ''), n ? (n === 1 ? 'One contact is' : n + ' contacts are') + ' here now, and calls come here.' : 'Everything was already here.', 'ok');
  glog('move', 'carried in from Safari: ' + n);
  return true;
}

function takeFromUrl(href, stayed) {
  let hash = '';
  try { hash = new URL(href).hash; } catch (e) { return; }
  if (href === location.href && !stayed && openInAppOnAndroid(hash, () => { agreeWait = false; takeFromUrl(href, true); agreeAsk(); })) { agreeWait = true; return; }
  if (href === location.href && !stayed && inviteToHomeScreen(hash)) return;
  if (houseInviteIn(hash)) {
    if (href === location.href) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    takeHouseInvite(hash);
    return;
  }
  const code = extractCode(hash);
  if (!code) return;
  if (href === location.href) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  if (takeIncoming(code, nameInLink(hash))) return;
  handled.add(code);
  if (isReplyCode(code)) landReply(code);
  else if (channelUp || pc) toast('An invite arrived, but you are already in a channel. End first to join it.', 6000);
  else joinChannel(code, nameInLink(hash));
}

ui.btnLandHome.onclick = () => { show('setup'); setPill('idle', 'IDLE'); };

/* The Android app hands over links it is opened with while running. */
window.girgirTakeUrl = takeFromUrl;

