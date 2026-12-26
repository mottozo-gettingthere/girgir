/* Girgir 5G: relay credentials and the meeting point.

   Girgir 5G is a public web page, so it cannot hold any keys. This Worker
   does two small jobs for it:

   1. Relay credentials (POST /). Hands each pairing a set of Cloudflare TURN
      credentials that expire after a few hours.

   3. Household rooms (WebSocket /house/<id>?id=<member>). Up to 8 phones of
      one household meet here: each note is addressed to one member or to
      everyone, and is kept (the latest per sender and addressee) for whoever
      connects later. Sealed on the phones like the pair notes.

   2. The meeting point (WebSocket /room/<id>). Two paired phones leave each
      other sealed notes here: how to reach this phone right now. That is what
      lets an invite be one link with no reply, and lets a call relink by
      itself after a phone changes network. The notes are encrypted on the
      phones with a key that only the invite link carries; this Worker sees
      a room number and some unreadable text, and keeps only the latest note
      from each side, for a day at most. The voice never comes here.

   4. The wake-up to ring (POST /ring). A phone asks Firebase Cloud Messaging
      to wake a friend's phone (GirGir closed): ring, cancel, ping or msg.
      The request carries the friend's wake-up address (which only friends
      have, sealed), a tag that only the two phones can turn into a name,
      an id, and optionally a sealed body. Nothing is stored here.

   Secrets (Cloudflare dashboard, or `npx wrangler secret put NAME`):
     TURN_KEY_ID           the TURN key's ID
     TURN_KEY_API_TOKEN    the TURN key's API token
     FCM_SERVICE_ACCOUNT   the Firebase service account's JSON file, whole
                           (project girgir-bd67d); only for /ring
   Optional variable:
     EXTRA_ORIGINS       more allowed page origins, comma-separated
                         (for example http://localhost:8777 for testing)

   Only pages from the allowed origins get an answer a browser will accept.
   That stops other sites using it from a browser; it does not stop a script
   that fakes the header, so also add a rate-limiting rule in the dashboard. */

import { DurableObject } from 'cloudflare:workers';

/* GitHub Pages, and the apps: Android serves its pages as https://localhost,
   iPhone and iPad as capacitor://localhost. */
const ALLOWED_ORIGINS = ['https://mottozo-gettingthere.github.io', 'https://localhost', 'capacitor://localhost'];
const TTL_SECONDS = 6 * 3600;
const CF_TURN = 'https://rtc.live.cloudflare.com/v1/turn/keys/';

const ROOM_ID = /^[0-9a-f]{32}$/;
const ROOM_TTL_MS = 24 * 3600 * 1000;
/* Group and friend rooms keep their notes 3 days (owner, 3 December): a
   text waits that long for a phone that is off. Each note goes by its own
   age, from when it was last sent: people coming and going do not keep it. */
const HOUSE_TTL_MS = 3 * 24 * 3600 * 1000;
const NOTE_MAX = 16384;
const SOCKETS_MAX = 6;
const MEMBER_ID = /^[a-z0-9]{8,16}$/;
const HOUSE_SOCKETS_MAX = 16;
const HOUSE_NOTES_MAX = 120;

/* The wake-up (POST /ring). */
const WAKE_KINDS = ['ring', 'cancel', 'ping', 'msg'];
const WAKE_TOKEN = /^[A-Za-z0-9:_-]{20,400}$/;
const WAKE_TAG = /^[0-9a-f]{24}$/;
const WAKE_ID = /^[A-Za-z0-9_-]{1,32}$/;
const WAKE_BODY_MAX = 2048;
const WAKE_PER_IP_MIN = 30;     // wake-ups a minute from one address
const WAKE_PER_TARGET_MIN = 8;  // wake-ups a minute to one phone
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const wakeCounts = new Map(); // per Worker instance: a first line only
let googleToken = null;       // {token, until, key}

function wakeLimited(key, max) {
  const now = Date.now();
  const e = wakeCounts.get(key);
  if (!e || now - e.at > 60000) {
    if (wakeCounts.size > 5000) wakeCounts.clear();
    wakeCounts.set(key, { at: now, n: 1 });
    return false;
  }
  e.n++;
  return e.n > max;
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const b64urlText = t => b64url(new TextEncoder().encode(t));

/* Google's sign-in for a service account: a JWT signed with its private key,
   swapped for an access token (kept until 5 minutes before it ends). */
async function googleAccess(env) {
  let sa;
  try { sa = JSON.parse(env.FCM_SERVICE_ACCOUNT); } catch (e) { return null; }
  if (!sa || !sa.private_key || !sa.client_email || !sa.project_id) return null;
  const now = Math.floor(Date.now() / 1000);
  if (googleToken && googleToken.key === sa.client_email && googleToken.until > now + 300) {
    return { token: googleToken.token, project: sa.project_id };
  }
  const head = b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64urlText(JSON.stringify({ iss: sa.client_email, scope: FCM_SCOPE, aud: GOOGLE_TOKEN_URL, iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claim)));
  const res = await fetch(env.GOOGLE_TOKEN_URL || GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') +
      '&assertion=' + head + '.' + claim + '.' + b64url(sig)
  });
  if (!res.ok) return null;
  const t = await res.json();
  if (!t || !t.access_token) return null;
  googleToken = { token: t.access_token, until: now + (Number(t.expires_in) || 3600), key: sa.client_email };
  return { token: t.access_token, project: sa.project_id };
}

async function wake(request, env, cors) {
  if (!env.FCM_SERVICE_ACCOUNT) return json({ error: 'wake-up not configured' }, 503, cors);
  let m;
  try { m = JSON.parse(await request.text()); } catch (e) { return json({ error: 'bad request' }, 400, cors); }
  if (!m || !WAKE_TOKEN.test(String(m.to || '')) || !WAKE_KINDS.includes(m.k) || !WAKE_TAG.test(String(m.t || ''))
    || !WAKE_ID.test(String(m.id || '')) || (m.b !== undefined && (typeof m.b !== 'string' || m.b.length > WAKE_BODY_MAX))) {
    return json({ error: 'bad request' }, 400, cors);
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'x';
  if (wakeLimited('ip:' + ip, WAKE_PER_IP_MIN) || wakeLimited('to:' + m.to, WAKE_PER_TARGET_MIN)) {
    return json({ error: 'slow down' }, 429, cors);
  }
  let g;
  try { g = await googleAccess(env); } catch (e) { g = null; }
  if (!g) return json({ error: 'wake-up sign-in failed' }, 502, cors);
  const data = { k: m.k, t: m.t, id: String(m.id), at: String(Date.now()) };
  if (m.b) data.b = m.b;
  const sendUrl = (env.FCM_SEND_URL || 'https://fcm.googleapis.com/v1/projects/{p}/messages:send')
    .replace('{p}', encodeURIComponent(g.project));
  let res;
  try {
    res = await fetch(sendUrl, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + g.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: m.to, data,
        android: { priority: 'HIGH', ttl: m.k === 'ring' || m.k === 'cancel' ? '30s' : '3600s' } } })
    });
  } catch (e) {
    return json({ error: 'wake-up unreachable' }, 502, cors);
  }
  if (res.ok) return json({ ok: true }, 200, cors);
  /* The address is no longer valid (app removed, data cleared): the phone
     that asked can forget it. */
  if (res.status === 404 || res.status === 410) return json({ gone: true }, 410, cors);
  if (res.status === 401 || res.status === 403) googleToken = null;
  return json({ error: 'wake-up refused: ' + res.status }, 502, cors);
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, headers)
  });
}

/* Cloudflare's answer has been either a list of servers or a single server
   object; accept both and hand the page a list. Port 53 goes: browsers
   refuse it. */
export function tidy(data) {
  let list = data && data.iceServers;
  if (list && !Array.isArray(list)) list = [list];
  if (!Array.isArray(list)) return [];
  return list.map(s => {
    const urls = (Array.isArray(s.urls) ? s.urls : [s.urls])
      .filter(u => typeof u === 'string' && !/:53(\?|$)/.test(u));
    const out = { urls };
    if (s.username) out.username = s.username;
    if (s.credential) out.credential = s.credential;
    return out;
  }).filter(s => s.urls.length);
}

async function relayCredentials(env, cors) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'relay not configured' }, 503, cors);
  let res;
  try {
    res = await fetch(CF_TURN + encodeURIComponent(env.TURN_KEY_ID) + '/credentials/generate-ice-servers', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + env.TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL_SECONDS })
    });
  } catch (e) {
    return json({ error: 'relay unreachable' }, 502, cors);
  }
  if (!res.ok) return json({ error: 'relay refused: ' + res.status }, 502, cors);
  const iceServers = tidy(await res.json());
  if (!iceServers.length) return json({ error: 'relay gave no servers' }, 502, cors);
  return json({ iceServers, ttl: TTL_SECONDS }, 200, cors);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const extra = String(env.EXTRA_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const allowed = ALLOWED_ORIGINS.includes(origin) || extra.includes(origin);

    /* The meeting point. A browser always sends its page's origin when it
       opens a WebSocket. */
    const room = /^\/room\/([^/]+)$/.exec(url.pathname);
    if (room) {
      if (!allowed) return json({ error: 'origin not allowed' }, 403);
      if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket only' }, 426);
      if (!ROOM_ID.test(room[1])) return json({ error: 'bad room' }, 400);
      const side = url.searchParams.get('side');
      if (side !== 'O' && side !== 'A') return json({ error: 'bad side' }, 400);
      if (!env.ROOMS) return json({ error: 'meeting point not configured' }, 503);
      return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(request);
    }

    /* A household room. */
    const house = /^\/house\/([^/]+)$/.exec(url.pathname);
    if (house) {
      if (!allowed) return json({ error: 'origin not allowed' }, 403);
      if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket only' }, 426);
      if (!ROOM_ID.test(house[1])) return json({ error: 'bad room' }, 400);
      if (!MEMBER_ID.test(url.searchParams.get('id') || '')) return json({ error: 'bad member' }, 400);
      if (!env.ROOMS) return json({ error: 'meeting point not configured' }, 503);
      return env.ROOMS.get(env.ROOMS.idFromName('house:' + house[1])).fetch(request);
    }

    const cors = allowed
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Max-Age': '86400', 'Vary': 'Origin' }
      : { 'Vary': 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: cors });
    if (request.method !== 'POST') return json({ error: 'POST only' }, 405, cors);
    if (!allowed) return json({ error: 'origin not allowed' }, 403, cors);
    if (url.pathname === '/ring') return wake(request, env, cors);
    return relayCredentials(env, cors);
  }
};

/* One room per pairing. Each phone connects as its side: O made the invite,
   A opened it. A note from one side goes straight to the other side if it is
   connected, and is kept (only the latest one) for when it next connects.
   Sockets sleep between notes (hibernation), and "ping" is answered without
   waking the room, so an idle pairing costs next to nothing. */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (e) {}
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/house/')) return this.joinHouse(url.searchParams.get('id'));
    const side = url.searchParams.get('side');
    if (this.ctx.getWebSockets().length >= SOCKETS_MAX) return json({ error: 'room full' }, 429);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [side]);
    const note = await this.ctx.storage.get('note:' + other(side));
    if (note) server.send(note);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  /* A household member connects: a newer connection of the same member
     replaces the older one, and it gets every kept note for it or for
     everyone, from the others. */
  async joinHouse(id) {
    if (this.ctx.getWebSockets().length >= HOUSE_SOCKETS_MAX) return json({ error: 'room full' }, 429);
    for (const old of this.ctx.getWebSockets('m:' + id)) {
      try { old.close(1000, 'replaced'); } catch (e) { /* gone */ }
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, ['m:' + id]);
    const now = Date.now();
    const notes = await this.ctx.storage.list({ prefix: 'h:' });
    for (const [k, v] of notes) {
      let note = v;
      if (typeof v === 'string') {
        /* Kept before notes had an age: it counts from now. */
        note = { body: v, at: now };
        await this.ctx.storage.put(k, note);
      }
      if (note.at + HOUSE_TTL_MS <= now) continue;
      const [, to, from] = k.split(':');
      if (from !== id && (to === '*' || to === id)) {
        try { server.send(JSON.stringify({ from, body: note.body })); } catch (e) { /* gone */ }
      }
    }
    if (notes.size) await this.houseAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  /* The alarm stands at or before the oldest note's end, so one that is
     already set is left alone: it sets the next one itself. */
  async houseAlarm() {
    if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + HOUSE_TTL_MS);
  }

  async houseMessage(ws, from, message) {
    if (typeof message !== 'string' || message.length > NOTE_MAX) return;
    let m;
    try { m = JSON.parse(message); } catch (e) { return; }
    if (!m || typeof m.body !== 'string' || (m.to !== '*' && !MEMBER_ID.test(String(m.to)))) return;
    const key = 'h:' + m.to + ':' + from;
    const known = await this.ctx.storage.get(key);
    if (known === undefined) {
      const count = (await this.ctx.storage.list({ prefix: 'h:', limit: HOUSE_NOTES_MAX + 1 })).size;
      if (count >= HOUSE_NOTES_MAX) return;
    }
    await this.ctx.storage.put(key, { body: m.body, at: Date.now() });
    const out = JSON.stringify({ from, body: m.body });
    const targets = m.to === '*'
      ? this.ctx.getWebSockets().filter(s => s !== ws && String(this.ctx.getTags(s)[0] || '').startsWith('m:'))
      : this.ctx.getWebSockets('m:' + m.to);
    for (const peer of targets) {
      try { peer.send(out); } catch (e) { /* gone */ }
    }
    await this.houseAlarm();
  }

  async webSocketMessage(ws, message) {
    const tag = String(this.ctx.getTags(ws)[0] || '');
    if (tag.startsWith('m:')) return this.houseMessage(ws, tag.slice(2), message);
    if (typeof message !== 'string' || message.length > NOTE_MAX) return;
    const side = tag;
    if (side !== 'O' && side !== 'A') return;
    await this.ctx.storage.put('note:' + side, message);
    for (const peer of this.ctx.getWebSockets(other(side))) {
      try { peer.send(message); } catch (e) { /* gone */ }
    }
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye'); } catch (e) { /* already closed */ }
  }

  async webSocketError(ws) {
    try { ws.close(1011, 'error'); } catch (e) { /* already closed */ }
  }

  /* A pairing room forgets everything a day after its last visit. A group or
     friend room drops the notes that are 3 days old and comes back for the
     next one. A note without an age here is from before ages were kept, in a
     room nobody has opened since: its time is up. */
  async alarm() {
    const now = Date.now();
    const old = [];
    let next = Infinity;
    for (const [k, v] of await this.ctx.storage.list({ prefix: 'h:' })) {
      const end = typeof v === 'string' ? 0 : v.at + HOUSE_TTL_MS;
      if (end <= now) old.push(k); else next = Math.min(next, end);
    }
    if (next === Infinity) { await this.ctx.storage.deleteAll(); return; }
    if (old.length) await this.ctx.storage.delete(old);
    await this.ctx.storage.setAlarm(next);
  }
}

function other(side) { return side === 'O' ? 'A' : 'O'; }
