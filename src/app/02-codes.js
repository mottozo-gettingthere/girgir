/* ---------------- code packing ---------------- */

const FORMATS = { D: 'deflate-raw', Z: 'deflate' };

function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function squeeze(bytes, format) {
  const cs = new CompressionStream(format);
  const w = cs.writable.getWriter();
  w.write(bytes); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
async function expand(bytes, format) {
  const ds = new DecompressionStream(format);
  const w = ds.writable.getWriter();
  w.write(bytes); w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

/* Header extensions and congestion feedback are optional on a LAN, and dropping
   them takes the QR down about three versions, which matters when one phone
   has to read the code off another phone's screen. */
function trimSdp(sdp) {
  return sdp.split('\r\n')
    .filter(l => !/^a=(extmap:|rtcp-fb:|msid-semantic)/.test(l))
    .join('\r\n');
}

/* Two phones on the same Wi-Fi only ever need their Wi-Fi addresses. A phone
   with mobile data on also offers its carrier address and a global IPv6 one,
   and the browser will happily try those, pick one that answers through the
   internet, and then lose it - which shows up as linking and dropping on that
   phone alone, while a phone on Wi-Fi only links every time. So every
   description that crosses between the phones, in either direction, keeps
   only UDP routes on a private IPv4 address (or a .local name standing in for
   one). A pair of private addresses can only work on a shared local network,
   so nothing that survives this can lead anywhere else. If a phone somehow
   has no such address, its description passes through untouched rather than
   being emptied. */
function isLocalAddr(a) {
  if (/\.local$/i.test(a)) return true;
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(a);
  if (!m) return false;
  const x = +m[1], y = +m[2];
  return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168);
}

//#cell
/* Girgir 5G is the opposite case: the phones are on different networks, so
   the carrier address, the global IPv6 one and any relay are exactly the
   routes that can work. Every route is kept. */
//#both
function localOnly(sdp) {
//#wifi
  const lines = String(sdp).split('\r\n');
  const isCand = l => l.startsWith('a=candidate:');
  const keep = l => {
    const c = /^a=candidate:\S+ \d+ (\S+) \d+ (\S+) \d+ typ host/i.exec(l);
    return !!c && c[1].toLowerCase() === 'udp' && isLocalAddr(c[2]);
  };
  if (!lines.some(l => isCand(l) && keep(l))) return String(sdp);
  return lines.filter(l => !isCand(l) || keep(l)).join('\r\n');
//#cell
  return String(sdp);
//#both
}

//#cell
/* ---------------- routes over the internet ---------------- */

/* Free public STUN servers: each phone asks one what its address looks like
   from outside, and puts that in its code. Nothing else goes to them. */
const STUN_URLS = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];

/* Some mobile networks will not let two phones reach each other at all.
   For those the voice goes through a TURN relay, still encrypted end to end;
   the relay only forwards it. Credentials are fetched fresh before each
   pairing and kept in memory only. If the relay cannot be reached the phones
   simply try without it. */
const RELAY_REUSE_MS = 4 * 3600 * 1000;
let relayServers = [], relayUntil = 0, relayLoad = null;

function cleanIceServers(data) {
  let list = data && data.iceServers;
  if (list && !Array.isArray(list)) list = [list];
  if (!Array.isArray(list)) return [];
  const out = [];
  list.forEach(s => {
    if (!s) return;
    const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter(u =>
      typeof u === 'string' && /^turns?:/i.test(u) &&
      /* Browsers refuse port 53, and trying it only slows gathering. */
      !/:53(\?|$)/.test(u));
    if (!urls.length || typeof s.username !== 'string' || typeof s.credential !== 'string') return;
    out.push({ urls, username: s.username, credential: s.credential });
  });
  return out;
}

function refreshRelay() {
  if (!RELAY_ENDPOINT || navigator.onLine === false) return Promise.resolve();
  if (relayServers.length && Date.now() < relayUntil) return Promise.resolve();
  if (relayLoad) return relayLoad;
  relayLoad = (async () => {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 3000);
    try {
      const res = await fetch(RELAY_ENDPOINT, { method: 'POST', cache: 'no-store', signal: stop.signal });
      if (!res.ok) return;
      const servers = cleanIceServers(await res.json());
      if (servers.length) { relayServers = servers; relayUntil = Date.now() + RELAY_REUSE_MS; }
    } catch (e) { /* no relay this time: direct routes only */ }
    finally { clearTimeout(t); relayLoad = null; }
  })();
  return relayLoad;
}

function iceConfig() {
  return { iceServers: [{ urls: STUN_URLS }].concat(relayServers), iceCandidatePoolSize: 0 };
}

/* Gathering now waits on servers across the internet, not just this phone. */
const GATHER_MS = 5000;

//#both
/* A code is PROTO + role(O|A) + format(D|Z|P) + base64url payload. */
async function packDesc(role, sdp) {
  const bytes = new TextEncoder().encode(trimSdp(localOnly(sdp)));
  for (const tag of ['D', 'Z']) {
    try { return PROTO + role + tag + b64u(await squeeze(bytes, FORMATS[tag])); }
    catch (e) { /* this compression format is unavailable */ }
  }
  return PROTO + role + 'P' + b64u(bytes);
}

async function unpackDesc(code) {
  const text = String(code).trim();
  if (!text.startsWith(PROTO)) throw new Error('That is not a Girgir code.');
  const role = text[2], tag = text[3];
  const payload = unb64u(text.slice(4));
  if (role !== 'O' && role !== 'A') throw new Error('That code is malformed.');
  const bytes = tag === 'P' ? payload : await expand(payload, FORMATS[tag]);
  return { role, sdp: localOnly(new TextDecoder().decode(bytes)) };
}

