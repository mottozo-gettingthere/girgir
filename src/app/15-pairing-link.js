//#cell
/* ---------------- one-link pairing ---------------- */

/* With the meeting point (turn-worker/), an invite is one short link and
   nothing has to be sent back: the phone that opens it leaves its answer at
   the meeting point and the inviting phone picks it up there. The pairing
   then stays. Whenever the call drops because a phone changed network (Wi-Fi
   to mobile data, a tunnel, a dead spot), the two phones meet there again and
   relink by themselves, on the same call, with nothing to tap.

   The link carries a random secret. The room number and the key every note
   is sealed with are both derived from it, so the meeting point never sees
   the secret, cannot read a note, and keeps only the latest one from each
   side. The voice never goes there. Without the Worker, or without internet,
   invites fall back to the two-way codes. */
const PAIR_TAG = 'P1';
const PAIR_RE = /(?<![A-Za-z0-9_-])P1[A-Za-z0-9_-]{22}(?![A-Za-z0-9_-])/;
const MEET_URL = RELAY_ENDPOINT
  ? RELAY_ENDPOINT.replace(/^http/i, 'ws').replace(/\/+$/, '') + '/room/' : '';
const MEET_OPEN_MS = 6000;
/* While the socket is open it pings now and then, so a dead one is noticed.
   It is open only while it has a job: an invite waiting, or a call down. */
const MEET_PING_MS = 45000;
const MEET_PONG_MS = 8000;
const MEET_RETRY_MS = [1000, 2000, 5000, 10000, 20000, 30000];
/* How long a lost call keeps relinking quietly before the drop bar offers
   the other ways to keep talking. It keeps relinking after that too. */
const PAIR_PATIENCE_MS = 30000;
/* Energy. Relinking costs the phone its radio, the microphone and the call
   notification, so it is kept short and spaced out:
   - a call down this long ends, on both phones if the other one can still
     hear it. Tunnels, lifts and dead spots are usually over well within it;
   - tries are spaced further apart as the outage goes on;
   - an invite nobody opens closes after a while. */
const PAIR_GIVE_UP_MS = 5 * 60 * 1000;
const PAIR_GIVE_UP_TEXT = '5 minutes';
const RELINK_GAPS_MS = [10000, 10000, 20000, 30000, 60000];
const INVITE_OPEN_MS = 15 * 60 * 1000;
/* Once the call has been up this long, the meeting point socket closes until
   the call drops again. */
const MEET_IDLE_AFTER_MS = 15000;
/* Heartbeats come every 4 seconds; this long without one wakes the socket. */
const MEET_QUIET_MS = 9000;
/* A nudge (please re-offer) older than this is history, not a request. */
const NUDGE_FRESH_MS = 120000;
let pair = null;
/* Every offer carries a number, so one that arrives twice (over the call and
   through the meeting point) is answered once, and a stale answer is left. */
let offerGen = 0, answeredGen = 0;

function isPairCode(code) { return /^P1[A-Za-z0-9_-]{22}$/.test(String(code || '')); }
function isInviteCode(code) { return isPairCode(code) || String(code).charAt(2) === 'O'; }
function isReplyCode(code) { return !isPairCode(code) && String(code).charAt(2) === 'A'; }
function pairLive() { return !!(pair && !pair.closed); }
function meetReady() { return !!MEET_URL && navigator.onLine !== false && !!(window.crypto && crypto.subtle); }

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

async function pairKeys(secret) {
  const room = Array.from((await sha256('girgir-room|' + secret)).slice(0, 16),
    b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await sha256('girgir-key|' + secret),
    'AES-GCM', false, ['encrypt', 'decrypt']);
  return { room, key };
}

async function seal(p, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, p.key,
    new TextEncoder().encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return b64u(out);
}

async function unseal(p, text) {
  try {
    const bytes = unb64u(text);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, p.key, bytes.slice(12));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch (e) { return null; }
}

/* side: 'O' made the invite, 'A' opened it. Resolves once connected. */
async function startPair(side, secret) {
  pairClose(false);
  const s = secret || b64u(crypto.getRandomValues(new Uint8Array(16)));
  const k = await pairKeys(s);
  const p = {
    secret: s, side, room: k.room, key: k.key, who: b64u(crypto.getRandomValues(new Uint8Array(6))),
    ws: null, open: false, closed: false, tries: 0, queued: '',
    retryTimer: 0, pingTimer: 0, pongTimer: 0, referTimer: 0,
    peer: '', since: 0, linked: false, onOffer: null, firstOffer: null,
    made: Date.now(), idle: false, upSince: 0, downSince: 0, nextTry: 0, relinks: 0
  };
  pair = p;
  await meetConnect(p);
  return p;
}

function meetConnect(p) {
  return new Promise((resolve, reject) => {
    if (p.closed) { reject(new Error('closed')); return; }
    clearTimeout(p.retryTimer);
    meetDetach(p);
    let ws;
    try { ws = new WebSocket(MEET_URL + p.room + '?side=' + p.side); }
    catch (e) { meetLost(p); reject(e); return; }
    p.ws = ws;
    const t = setTimeout(() => {
      if (p.ws === ws && !p.open) { meetDetach(p); meetLost(p); }
      reject(new Error('timeout'));
    }, MEET_OPEN_MS);
    ws.onopen = () => {
      clearTimeout(t);
      if (p.ws !== ws) return;
      p.open = true;
      p.tries = 0;
      if (p.queued) { try { ws.send(p.queued); p.queued = ''; } catch (e) {} }
      p.pingTimer = setInterval(() => meetPing(p, ws), MEET_PING_MS);
      resolve();
      meetReopened(p);
    };
    ws.onmessage = ev => {
      if (p.ws !== ws) return;
      if (ev.data === 'pong') { clearTimeout(p.pongTimer); return; }
      takeNote(p, String(ev.data));
    };
    ws.onclose = () => {
      clearTimeout(t);
      reject(new Error('closed'));
      if (p.ws === ws) { meetDetach(p); meetLost(p); }
    };
  });
}

/* A socket on a network the phone has left can sit there looking open, so
   each ping expects its pong. */
function meetPing(p, ws) {
  if (p.ws !== ws || !p.open) return;
  try { ws.send('ping'); } catch (e) { /* closing */ }
  clearTimeout(p.pongTimer);
  p.pongTimer = setTimeout(() => {
    if (p.ws === ws) { meetDetach(p); meetLost(p); }
  }, MEET_PONG_MS);
}

function meetDetach(p) {
  clearInterval(p.pingTimer);
  clearTimeout(p.pongTimer);
  p.open = false;
  const ws = p.ws;
  p.ws = null;
  if (ws) {
    ws.onopen = ws.onmessage = ws.onclose = null;
    try { ws.close(); } catch (e) { /* already closed */ }
  }
}

function meetLost(p) {
  if (p.closed || p.ws || p.idle) return;
  clearTimeout(p.retryTimer);
  const wait = MEET_RETRY_MS[Math.min(p.tries, MEET_RETRY_MS.length - 1)];
  p.tries++;
  p.retryTimer = setTimeout(() => meetConnect(p).catch(() => {}), wait);
}

/* Back at the meeting point after a gap: the network may have changed under
   the call, so a call that is not up relinks now rather than at the next
   check. */
function meetReopened(p) {
  if (p.since && pc && pc.connectionState !== 'connected') {
    setTimeout(() => attemptRecovery(true), 300);
  }
}

function meetNow() {
  if (!pairLive() || pair.open || pair.ws || pair.idle) return;
  pair.tries = 0;
  meetConnect(pair).catch(() => {});
}

/* The call is up and carries everything itself: let the socket go. Notes
   left meanwhile wait in the room and arrive when it reopens. */
function meetSleep(p) {
  if (p.idle || p.closed) return;
  p.idle = true;
  clearTimeout(p.retryTimer);
  meetDetach(p);
}

function meetWake(p) {
  if (!p || p.closed || !p.idle) return;
  p.idle = false;
  meetNow();
}

async function meetSend(p, obj) {
  if (!p || p.closed) return;
  obj.who = p.who;
  obj.at = Date.now();
  const note = await seal(p, obj);
  if (p.closed) return;
  /* Something was just said: keep listening a while for the answer. */
  p.upSince = Date.now();
  if (p.open && p.ws) {
    try { p.ws.send(note); return; } catch (e) { /* fall through */ }
  }
  /* The room keeps only the latest note from each side, so only the latest
     waits here too. */
  p.queued = note;
  p.idle = false;
  meetNow();
}

async function takeNote(p, text) {
  const m = await unseal(p, text);
  if (!m || p.closed || pair !== p || m.who === p.who) return;
  /* A link forwarded to a third phone must not take over the pairing. */
  if (p.peer && m.who !== p.peer) return;
  if (m.t === 'offer' && p.side === 'A' && typeof m.sdp === 'string') {
    const gen = m.gen | 0;
    if (p.onOffer) { p.peer = m.who; p.onOffer(m); return; }
    if (!p.since) { p.firstOffer = m; return; }
    if (pc) takeReoffer(m.sdp, gen);
  }
  else if (m.t === 'answer' && p.side === 'O' && typeof m.sdp === 'string') {
    if ((m.gen | 0) !== offerGen || !pc || pc.signalingState !== 'have-local-offer') return;
    if (!p.since) {
      p.peer = m.who;
      p.since = Date.now();
      if (m.name) { peerName = cleanName(m.name); updateNames(); }
      applyAnswer(m.sdp);
    } else {
      takeReanswer(m.sdp, m.gen | 0);
    }
  }
  else if (m.t === 'nudge' && p.side === 'O' && p.since) {
    /* A request right after an offer of its own is already answered. */
    if (Date.now() - (m.at || 0) < NUDGE_FRESH_MS && Date.now() - (p.lastOffer || 0) > 8000) attemptRecovery(true);
  }
  else if ((m.t === 'bye' || m.t === 'end') && p.since) {
    toast((peerName || 'They') + ' ended the call', 5000);
    hangUp(true);
  }
}

function pairClose(sayBye) {
  const p = pair;
  if (!p) return;
  pair = null;
  p.closed = true;
  clearTimeout(p.retryTimer);
  clearTimeout(p.referTimer);
  const ws = p.ws, open = p.open;
  clearInterval(p.pingTimer);
  clearTimeout(p.pongTimer);
  p.ws = null;
  if (!ws) return;
  ws.onopen = ws.onmessage = ws.onclose = null;
  if (sayBye && open) {
    seal(p, { t: 'bye', who: p.who, at: Date.now() })
      .then(n => { try { ws.send(n); } catch (e) {} })
      .finally(() => setTimeout(() => { try { ws.close(); } catch (e) {} }, 400));
  } else {
    try { ws.close(); } catch (e) { /* already closed */ }
  }
}

/* The pairing's clock, every 5 seconds:
   - call up: the meeting point socket goes to sleep after a moment;
   - call down: the socket wakes, and the phone that made the invite
     re-offers (the other one asks it to), spaced out more and more, until
     the call is back or has been down too long;
   - invite not opened for a long time: it closes. */
setInterval(() => {
  const p = pair;
  if (!p || p.closed) return;
  const now = Date.now();
  if (!p.since) {
    if (amOfferer && !ui.views.code.hidden && now - p.made > INVITE_OPEN_MS) {
      toast('Nobody opened the invite for 15 minutes, so it has closed. Make a new one when you are ready.', 8000);
      hangUp(true);
    }
    return;
  }
  if (!pc) return;
  if (pc.connectionState === 'connected') {
    p.downSince = 0;
    p.relinks = 0;
    p.nextTry = 0;
    if (!p.upSince) p.upSince = now;
    /* Connected but gone quiet: the other phone may already be relinking,
       so listen at the meeting point until it is heard again. */
    const quiet = !lastHeard || now - lastHeard > MEET_QUIET_MS;
    if (quiet) meetWake(p);
    else if (!p.idle && now - p.upSince > MEET_IDLE_AFTER_MS && !p.queued && !recovering &&
        pc.signalingState === 'stable') meetSleep(p);
    return;
  }
  p.upSince = 0;
  meetWake(p);
  if (!p.downSince) p.downSince = now;
  if (p.linked && now - p.downSince > PAIR_GIVE_UP_MS) {
    toast('Could not reach ' + (peerName || 'them') + ' for ' + PAIR_GIVE_UP_TEXT + '. The call has ended.', 8000);
    hangUp();
    return;
  }
  if (recovering || now - p.since < 12000 || now < p.nextTry) return;
  /* No way to reach the other phone right now: nothing to spend energy on. */
  if (!p.open && !(dc && dc.readyState === 'open')) return;
  /* The inviting phone sets the pace; the other asks once per outage. */
  if (!amOfferer && p.relinks > 0) return;
  p.nextTry = now + RELINK_GAPS_MS[Math.min(p.relinks, RELINK_GAPS_MS.length - 1)];
  p.relinks++;
  attemptRecovery(true);
}, 5000);

/* The phone that opened a one-link invite. */
async function joinPair(code) {
  amOfferer = false;
  ui.camWrap.hidden = true;
  ui.pasteBox.hidden = true;
  ui.scanStep.textContent = 'CONNECTING';
  ui.scanHint.textContent = 'Reaching their phone…';
  show('scan');
  setPill('pairing', 'PAIRING');
  let p;
  try {
    if (!meetReady()) throw new Error('offline');
    p = await startPair('A', code.slice(PAIR_TAG.length));
  } catch (e) {
    pairClose(false);
    throw new Error(navigator.onLine === false
      ? 'No internet on this phone. Together? Use offline mode instead.'
      : 'Could not reach their invite. Check your signal and open the link again.');
  }
  const offer = p.firstOffer || await new Promise((resolve, reject) => {
    p.onOffer = resolve;
    setTimeout(() => reject(new Error('That invite has closed. Ask them for a new one.')), 12000);
  }).catch(e => { pairClose(false); throw e; });
  p.onOffer = null;
  p.peer = offer.who;
  if (offer.name && !peerName) peerName = cleanName(offer.name);
  await refreshRelay();
  newPeer();
  pc.ondatachannel = ev => wireChannel(ev.channel);
  await pc.setRemoteDescription({ type: 'offer', sdp: localOnly(offer.sdp) });
  micStream.getTracks().forEach(t => pc.addTrack(t, micStream));
  preferOpus();
  await pc.setLocalDescription(await pc.createAnswer());
  await gatheringDone();
  answeredGen = offer.gen | 0;
  p.since = Date.now();
  await meetSend(p, { t: 'answer', gen: answeredGen, sdp: localOnly(pc.localDescription.sdp), name: myName });
  ui.scanHint.textContent = 'Linking up…';
  scheduleMicRelease();
  /* Their phone may be asleep in another app; it picks the answer up when
     it wakes. Say so rather than look stuck. */
  setTimeout(() => {
    if (pair === p && pc && pc.connectionState !== 'connected' && !ui.views.scan.hidden) {
      ui.scanHint.textContent = 'Waiting for ' + (peerName || 'their phone') +
        '… If Girgir 5G is closed on their phone, ask them to open it.';
    }
  }, 15000);
}
//#both

