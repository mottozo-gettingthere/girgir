/* Girgir 5G: relay credentials and the meeting point.

   Girgir 5G is a public web page, so it cannot hold any keys. This Worker
   does two small jobs for it:

   1. Relay credentials (POST /). Hands each pairing a set of Cloudflare TURN
      credentials that expire after a few hours.

   2. The meeting point (WebSocket /room/<id>). Two paired phones leave each
      other sealed notes here: how to reach this phone right now. That is what
      lets an invite be one link with no reply, and lets a call relink by
      itself after a phone changes network. The notes are encrypted on the
      phones with a key that only the invite link carries; this Worker sees
      a room number and some unreadable text, and keeps only the latest note
      from each side, for a day at most. The voice never comes here.

   Secrets (Cloudflare dashboard, or `npx wrangler secret put NAME`):
     TURN_KEY_ID         the TURN key's ID
     TURN_KEY_API_TOKEN  the TURN key's API token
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
const NOTE_MAX = 16384;
const SOCKETS_MAX = 6;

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

    const cors = allowed
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Max-Age': '86400', 'Vary': 'Origin' }
      : { 'Vary': 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: cors });
    if (request.method !== 'POST') return json({ error: 'POST only' }, 405, cors);
    if (!allowed) return json({ error: 'origin not allowed' }, 403, cors);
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
    const side = new URL(request.url).searchParams.get('side');
    if (this.ctx.getWebSockets().length >= SOCKETS_MAX) return json({ error: 'room full' }, 429);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [side]);
    const note = await this.ctx.storage.get('note:' + other(side));
    if (note) server.send(note);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > NOTE_MAX) return;
    const side = this.ctx.getTags(ws)[0];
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

  /* A day after the last note, the room forgets everything. */
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

function other(side) { return side === 'O' ? 'A' : 'O'; }
