# How phones connect

Pairing, the Worker, groups, Wi-Fi only, link and voice quality.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Girgir 5G pairing

**Girgir 5G pairing.** With the Worker, an invite is one link
(`#P1<22-char secret>~Name`); the other phone taps Join and its answer goes
through the meeting point (AES-GCM sealed notes; room and key derived from
the secret). The pairing then relinks the same call by itself after network
changes: the inviting phone re-offers (10, 10, 20, 30, then 60 s apart),
the other asks once per outage, and a call down 5 minutes ends on both
phones. The meeting point socket closes while a call is up (opens again on
a drop or 9 s of heartbeat silence); End also goes over the call. Without
the Worker or internet, the old two-way codes (`E1O…`/`E1A…`) still work.

## Worker

**Worker.** Live at `https://girgir-turn.mottozo.workers.dev`, with the
TURN key `girgir-test` stored as its secrets. Allowed origins: GitHub Pages,
`https://localhost` (Android app), `capacitor://localhost` (iOS app).
Deployed from a session with wrangler 4.160.1:
`cd turn-worker && CLOUDFLARE_API_TOKEN=proxy-injected npx wrangler@4.160.1 deploy`.
The real token (`girgir-deploy`, expires 27 February 2027) is a network
secret of the owner's cloud environment "girgir" and is injected by the
proxy; never ask for it in chat. That environment also allows
`girgir-turn.mottozo.workers.dev` and `mottozo-gettingthere.github.io`.

## Modes and going back

**Modes and going back (Wi-Fi 0.60, 5G 0.07).** In the app, `native.js`
picks the opening mode: an invite link opens Internet mode; on Wi-Fi
(`navigator.connection.type === 'wifi'`, Android only) or with no internet,
No internet mode; otherwise Internet mode if the Worker answers within
1.5 s. In Internet mode, two phones on the same Wi-Fi still talk directly
over it (WebRTC picks the local route; NET says "same Wi-Fi"); only the
invite uses the internet. `goBack()` in both `app.js` files closes a
pop-up or sheet, leaves How to, Morse, a pairing screen (Cancel) or
+ Person; on the start screen or in a call, Android's back sends the app to
the background (`App.minimizeApp`), so a call keeps going.

## Household step 1, over the internet

**Household step 1, over the internet (5G 0.13).** Built in `cell/app.js`
("household" section) on the `extras` machinery, with `house` set:
- Stored in `localStorage` `girgir5g-house` (in the 5G page's `KEEP_KEYS`):
  name (chosen at creation; newest `nameAt` wins), 16-byte key, this
  phone's member id `me` (`[a-z0-9]{12}`), known `members`, `removed` ids,
  `pausedAt` (End pauses the automatic link-up for 10 minutes).
- Invite: `#H1<22-char key>~Name` (any member can send it: + Person in the
  call bar). Opening it shows "Join a household" (`openHouseSheet`); also
  taken from the clipboard on Join and from the paste box.
- Worker: household rooms `/house/<32 hex>?id=<member>` in the same
  Durable Object class `Room` (named `house:<hex>`): up to 16 sockets, a
  note `{to: id|'*', body}` goes to that member or everyone and is kept
  (latest per addressee and sender, at most 120) for whoever connects
  later; room and AES key derived from the household key
  (`girgir-house|` / `girgir-house-key|`). Deployed 30 November 2026
  (version d2f924d7).
- Notes (sealed): `here` (sess, name, house, houseAt; a fresh one from a new
  session is answered once with a direct `here`), `offer`/`answer`
  (sess/to_sess; of each two phones the lower member id offers), `bye`,
  `remove`. Every phone links directly to every other (a mesh, up to 8):
  `hubWire` then sends only this phone's voice, `relay` and `sendRoster`
  do nothing, and a received `mic` state is NOT passed on (passing it on
  bounced between phones and froze three of them).
- Opening Girgir 5G with a household links up by itself (unless paused);
  `native.js` then opens Internet mode even on Wi-Fi when the internet
  answers. A dropped phone is re-offered after 3 s (`houseLost`); Relink
  re-announces. The call screen shows everyone in the household, dimmed
  when not linked; × removes someone (anyone can). The start screen has the
  household card (Link up) and "Leave household".
- Tested in Chrome with four phones: link-up, talking, End and back, a phone
  vanishing, a late joiner invited by another member, removal, reopening.
  Not on real phones yet. Known limit: a removed phone still knows the key
  (the others ignore its id); a new key would need a fresh household.

## Household step 2, at home with no internet

**Household step 2, at home with no internet (Wi-Fi 0.73, 5G 0.19, Android).**
- `LanPlugin` (`Capacitor.Plugins.Lan`): UDP on port 47474, sent to
  255.255.255.255 and every network's broadcast address (Wi-Fi, or the
  phone's own hotspot) or straight to one phone; received packets come to
  the page as `girgir:lan` (`native.js`, `window.girgirLan`). A multicast
  lock keeps broadcasts arriving with the screen off, only while it runs.
  Permission `CHANGE_WIFI_MULTICAST_STATE` (normal, no prompt).
- In a household call the page sends every note both ways: the Worker room
  and the local network (`{r: room, from, to, body}`, body sealed with the
  household key). Each note has an id (`nid`) and is taken once
  (`hs.nids`). On the local network "here" goes out every 10 s
  (`HOUSE_LAN_HERE_MS`, not to the Worker), since nothing keeps notes there;
  replies and offers go straight to the sender's address (`hs.addrs`). With
  no Worker connection the household links use no STUN/TURN servers.
- A household starts with no internet in the Android app (`houseStart` no
  longer needs the Worker when `window.girgirLan` exists); with a household
  `native.js` opens the 5G page at start, internet or not; the No internet
  screen shows the household card (`#houseCardW`, link `cell/index.html?house=1`,
  which links up even if paused).
- Tested in Chrome with a simulated local network between pages (no Worker
  at all; and Worker plus local network): three phones link, talk, one
  leaves range and comes back by reopening; the internet-only test still
  passes. Not yet on real phones: whether home routers pass the broadcasts
  (some block client-to-client traffic, "AP isolation"; a phone's hotspot
  does not).

## Household

**Household (owner's plan, 30 November).** People stay linked after one
invite, through Wi-Fi drops, closing the app and restarts; opening Girgir
reconnects everyone it can reach. Everyone hears everyone (an intercom);
choosing who to talk to comes later. For home use, connecting when the app
opens (or when someone talks) is fine. "Start with the phone" is an
optional setting. Test household: 3-5 phones. Steps: 1 over the internet,
2 on Wi-Fi without internet (local discovery), 3 start with the phone and
the lock-screen option. Mockup: https://claude.ai/artifact/SFX1uWMqvHPtCKXFUpvg4i

## A group over the internet or the Wi-Fi only

**A group over the internet or the Wi-Fi only (Wi-Fi 0.90, 5G 0.36).** The
owner: switch a group between working with and without internet, with no
codes, QR or links. Each group keeps `via`: `'net'` (default: the Worker
room, plus the local network in the Android app) or `'wifi'` (the local
network only, LanPlugin; never the internet: no Worker socket, no TURN, no
data). `houseStart(viaNow)`; the group row's switch (🌐 / 📡, `groupVia`)
saves it and relinks a group in a call; the pill shows 📡 for Wi-Fi only.
The No internet screen (`app.js`, `#houseCardW` / `#groupsListW`) lists
every saved group in the Android app, each linking with
`cell/index.html?house=1&via=wifi&g=<member id>` (that group, Wi-Fi only,
for that time). On a website Wi-Fi only is not possible (no local network
access) and says so. Tested in Chrome with the simulated local network:
Family switched to Wi-Fi only linked with no socket to the Worker; Work
linked from the No internet screen.

## Same Wi-Fi in the header

**Same Wi-Fi in the header (5G 0.37).** The owner: show when no data is
used. Every 5 s in a call `checkLocalRoute` reads each link's selected
candidate pair; when all are host to host (straight between phones on the
local network), the header badge says **Same Wi-Fi** (`sameWifi`, teal;
title "no internet data used"), else the network as before. The owner's
choices: new groups default to 🌐 Internet; the No internet screen keeps
Create / Join channel. Name clash learnt: `localOnly(sdp)` already exists.

## Call quality, items 1-4

- **Call quality, items 1-4 (owner, 24 December: "start on 1 to 4"; Internet
  page and the Android app; not released; tested in Chrome only).**
  - **Relinking never worked after a network change:** `gatheringDone` /
    `gathered` read 'complete' left over from the first link-up and sent an
    offer with no addresses. `addressesIn(p)` also wants a candidate in the
    description (both pages). `netSeen` (from `showNet`) / `online` →
    `netMoved` → `houseMoved` (fresh room socket) → `houseReroute` (ICE
    restart on the same call, notes `move` / `reoffer` / `reanswer` with
    `gen`). With no word of a change (iPhone), a broken link checks its
    socket (`houseProbe`). Measured: about 1 s, before: silent for 40 s+.
  - **Quality** (`linkSample` every 4 s per link, `linkQ`): "Weak signal" on
    the call screen (`sigNote`), "on your side" / "on Bob's side" when a
    phone's own trip to the Worker is slow (`sigProbe`, message `sig`);
    nobody is named on the same Wi-Fi. A line a minute and one at the end in
    the log (`quality:`).
  - **Weak data:** a phone losing the other's sound asks for it twice (Opus
    RED first in its own description, `askTwice`; friends and groups, not
    one-off invites); a slow link sends 16 kbps (`linkSend`). Setting
    `encodings[].codec` to RED does nothing in Chrome; only the codec order
    in the description does.
  - **Start calls at the ear** (Settings → Sound, `#togCallEar`,
    `girgir-call-ear`, off by default until the owner's echo test; Android):
    `AudioRoute.callRoute` is for this call only, the Speaker key uses it
    too and no longer changes the choice in Sound; `callEar` tells
    `CallLinkService`. Held to the ear the screen now also goes dark when
    the earpiece was already chosen.
  - **"They can't hear me" on a weak link:** `setVoice` with no effect cut the
    microphone from friend and group calls for the rest of the call (`hubWire`
    thought it was still linked), and `fxCheck` calls it by itself on a weak
    link, low battery or a busy phone. It now clears `hub.headLinked` (both
    pages).
  - Testing a lossy or cut link without phones: rewrite the candidates in
    `setRemoteDescription` to a small UDP forwarder that drops, delays or
    dies; kill the WebSockets too.

## Wake-up, step 3

- **Wake-up, step 3 (Worker; DEPLOYED 2 December by a cloud session, and the owner added `FCM_SERVICE_ACCOUNT`; a dummy wake-up then reached Google, which refused only the fake address):**
  `POST /ring` in `turn-worker/worker.js` (`wake`): body `{to: wake-up
  address, k: ring|cancel|ping|msg, t: 24-hex tag, id, b?: sealed ≤ 2 KB}`,
  allowed origins only. Signs in to Google with the service account
  (`googleAccess`: RS256 JWT, access token kept until 5 minutes before it
  ends) and sends a data-only FCM v1 message (`android.priority` HIGH; ttl
  30 s for ring/cancel, 1 h otherwise). Answers `{ok}`, `{gone}` (410: the
  address is dead, forget it), 400, 403, 429 (30 a minute per IP, 8 a minute
  per target phone, per Worker instance), 503 without the secret. Stores
  nothing. Secret `FCM_SERVICE_ACCOUNT` = the whole service-account JSON of
  project girgir-bd67d; the owner pastes it in the Cloudflare dashboard
  (Workers → girgir-turn → Settings → Variables and Secrets) and deletes the
  file; never in chat, the repo or Drive. `GOOGLE_TOKEN_URL` / `FCM_SEND_URL`
  exist only for tests. Tested with `wrangler dev --env-file` and a stand-in
  Google with a throwaway key (scratchpad `ring/fakegoogle.mjs`): signature
  verified, one sign-in reused, ring/ping sent with the right data, bad kind
  400, no origin 403, dead address 410, the 9th wake-up a minute to one phone
  429. Deploy from a cloud session (its deploy token), then the owner adds the
  secret. Also add a Cloudflare rate-limiting rule later if abused.

## Owner's Firefox test, 2 December

- **Owner's Firefox test, 2 December (released in 1.04 / 0.51; item 1 still open):** (1) Firefox on the Mac
  with the Android app linked on No internet but NOT on Internet; not found
  yet (Playwright's Firefox will not start on this macOS; port 53 and SDP
  munging ruled out, as No internet works): ask for both logs. (2) Morse
  keeps the call bar: `setCleanMode('morse')` opens the key with the clean
  screen still on (`cleanMode` 'morse', the centre says MORSE; `setClean` no
  longer refuses the Morse screen); any other mode, or Back, closes the key
  (`openCallKeyer(false)` puts `cleanMode` back to call). CSS: the key, then
  the bar at the bottom without its info lines; the message box min 58 px;
  bar zoom .82 under 760 px tall, key and circles .8 under 620 (360 × 690
  fits; 320 × 568 scrolls 9 px). (3) The mode arc is words over slim glowing
  colour bars (length by rank; `.ma-it i`), not squares. (4) **Rejoin the
  last call** (Internet page): `lastCallKeep` saves `girgir5g-lastcall`
  {code P1…, side O/A, name, at} at link-up and at hang-up (not for groups);
  `renderLastCall` shows "Last call: Bob · 5 min ago · Rejoin · ×" under the
  title for 24 h (`#lastCallBox`, above Invite / Join; the "Send an invite"
  line hides then). Rejoin: the inviter waits on the same link again
  (`host(…, secret)` → `startPair('O', secret)`), the other joins it
  (`joinWith`), or reopens the old link. Tested with two phones and a local
  Worker: inviter first, guest first (6 s later) and the old link all link.

## An iPhone that goes to another app in a call (owner, 28 December: "wife's phone suffers from app's call when she uses multitasking")

iOS stops a Home Screen web app a moment after it leaves the screen: sound,
microphone and link (WebKit's own bug reports; no web page can prevent it, only
an app from the App Store / TestFlight could). What GirGir does about it:
- Leaving says `away` with `z: 1` (`sleepsAway`); `house.gone[member]` = 2 keeps
  it after the link is given up. The phone screen says "Bob is in another app",
  and "On hold" instead of "Reconnecting" once the link is gone. Their circle
  dims (`x.away`; friend and group calls ignored `away` before).
- Coming back starts everything at once (`soundBack`): the others' sound
  (nothing ever restarted a stopped one before), the engine, the microphone,
  and the room (`houseProbe`, which now also asks for a new way when the room
  answers but a link does not).
- `nolink`: a phone still holding a link the other gave up is told so, or
  offered a new one; before, it sat in silence until its own timers ran out.
  Two phones in Chrome: talking again 1.8 s after coming back.
- A ping to someone who sleeps like this also goes as a notification
  (`pingAsleep`), which brings them back with a tap.

## The guard (owner, 28 December: "like a traffic light for priorities")

`src/app/12b-guard.js` (both pages), `src/app/38b-group-admin.js` (Internet), `src/css/26-guard.css`.
- **Way in:** both data channels hand their text to `gdIn(link, raw, run)`; what they say is in
  `primaryMsg(m)` / `extraMsg(x, m)`. Never handle a message before `gdIn`. A new message type:
  give it a class (`GD_CLASS`, none = at once) and a limit (`GD_RATE`, none = 20 a second).
- **Traffic light:** control and SOS at once; 1 fun and texts, 2 profiles and loops, 3 files
  share 6-7 ms a frame. With room in the frame a message runs at once. Late decoration is
  dropped (`GD_STALE`), texts and files never. While messages run, `renderGroup` draws once a
  frame. Red (`gdHot`, measured: over 200 ms late, or 700 ms behind) lasts 8 s: battery-saver
  looks, no effects, no replay recording.
- **Limits:** a bucket per person and kind. `GD_LAST` (mic, prof, loop...) keep the newest
  instead of dropping. 25 too many = their fun rests 30 s, 2 min, 10 min (`gslow` tells them).
  Voice, texts and SOS never rest. Own reactions and sounds: `gdMay`.
- **Mute a person** (their card; tap a face in the call window, double tap a circle):
  voice, reactions, messages, on this phone only (`gdMutes`, kept per member). SOS comes through.
- **Votes** (`kv`, `kvs`): more than half of everyone on the channel, at least 3 people. In a
  group each phone counts votes straight from the voters; on a No internet channel the host
  counts. Out of a group for a day.
- **Admin:** the maker of a group; an older group has none until someone taps Be the admin.
  Orders are signed (ECDSA, `h.admKey` on the admin's phone only) and travel in `here`:
  kick, back, hush (10 min), pass. A leaving admin passes it on; one gone 30 days can be
  replaced. The old `remove` note, which let anyone remove anyone, now counts as one vote.
- **The admin's promise** (owner, 28 December): good faith, looks after it, responsible
  (`GD_PROMISE`, `gdPromise`). It is on the New group card, and asked before Be the admin and
  when the role is passed on. The old admin keeps the role until the new one promises. The
  date travels as `adm.ok`; the group card shows it.
- **Not covered:** a removed person still has the group's key and is refused by member id and
  phone tag; someone who wipes GirGir's data and still has the invite can come back as new.
  Closing that needs a new key for the group after each removal.
- Measured (`tools/phones.mjs`, 3 phones, 4x slowed CPU, 1600 messages a second): longest
  pause 72 ms; without the guard the page died, and at 320 a second a press took 9 s.

## Energy saving and phones that got warm (30 December; Wi-Fi 1.25, 5G 0.72)

A family member's phone got warm in a call with two friends, and couples keep a call up all day.
Measured in Chrome, three phones on Pulse, nobody talking: 13 % of a processor, 60 redraws a
second and 20 messages a second from each phone. The causes, fixed for everyone:
- `startLevels` sent every voice level to everyone ten times a second, also in a group, where
  each phone measures the others itself and threw them away. Now only a phone that others link
  through sends them, and only while someone talks.
- `startMeters` ran sixty times a second all call long. Now fifteen while someone talks, twice a
  second otherwise, nothing off screen (`meterKick` starts it at once). `--lv` is written only
  when it changes.
- `bandSweep` moved `left`, which laid the call screen out again on every frame: now `transform`.
  **Never animate `left`, `top`, `width` or `height` in a loop.** `ce-run` stops after 10 s.
- After: 2 % quiet, about 10 % with one talking, 15 % with all three (was 28 %).

**A quiet call rests** (`src/app/30d-rest.js`, "nap" in the code). Settings > Data > Energy
saving: Off, Auto (2 quiet minutes; 45 s on a battery of 30 % or less), Max (20 s, no moving
pictures). `girgir-energy`; it replaces the Battery saver switch (`girgir-saver` off = Off).
- `napOn` 2, nobody's microphone open: the microphone, sound engine, players and the silent
  voice stream (`encodings[0].active`) stop, and the Android app lets the screen go dark and drops
  its Wi-Fi lock (`CallService.rest`). `napOn` 1, a microphone is open: only the pictures and checks
  rest. It never closes an open hands-free microphone: silently not hearing a baby is worse.
- Any touch, any message but the phones' own (`NAP_IDLE`), and anything that calls `audio()` wakes
  it. **A new message the phones send by themselves belongs in `NAP_IDLE`, or calls never rest.**
- Repeating work in a call uses `napInt(fn, ms, slowMs)` / `napClr`, not `setInterval`.
- iPhone and iPad (`hasAudioSession`) only slow down: they may refuse to give the sound back.
- The website keeps its microphone (muted) at rest: "Stay linked" needs it to stay alive.
- Waking takes 0.2 to 1.5 s, so the start of the first word can be lost.
- Not done: the link itself still checks in about once a second, which keeps a mobile radio
  awake. A deeper standby would drop the link and dial again through the call server (1-2 s).
- Testing in the Android app: a connected debugger (Chrome DevTools) itself keeps the screen on.
  Disconnect it before looking for `KEEP_SCREEN_ON`.
