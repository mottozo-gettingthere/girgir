# Calls and ringing

Wake-ups, ringing, call history, Bluetooth and car buttons, ringtones, holding a call.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Bluetooth and car buttons

- **Bluetooth and car buttons (item 5; compiles, not yet on a phone).**
  A call that rings (in or out) is also a call in Android's calling
  system, as a self-managed app like WhatsApp (`CallLink`,
  `CallLinkService` with one `Line` connection, `CallsPlugin` =
  `Capacitor.Plugins.Calls`; permission `MANAGE_OWN_CALLS`, normal, no
  prompt; Android 8+). Group links and walkie channels are not. The ring
  stays GirGir's own (Ringer); Telecom only adds the buttons: headset,
  car and watch answer / decline / hang up, the car shows the name, a
  phone call puts it on hold (`onHold`; `CallServicePlugin`'s watcher
  resumes it, `CallLink.resume`). `Ringer.show` → `CallLink.incoming`;
  `Ringer.post(c, silent)` builds the ring notification (volume key =
  `onSilence` → silent repost). Answered by a button with GirGir off
  screen: `RingActivity.acceptNow()` if the ring screen is up, else
  `Ringer.answerFromButton` (start MainActivity, plus a silent
  full-screen "Tap to talk" card, removed on `onResume`); either way
  `over_lock` makes MainActivity show over the lock screen for that call
  only (`MainActivity.overLock`, cleared when the `Line` ends). Timers:
  ringing 30 s → missed, dialing 35 s, answered but the page never
  confirmed 45 s → ended. A rung call plays out loud unless a headset is
  on or Sound's choice is the earpiece (`routeOnce`, `setAudioRoute`).
  Page: `window.girgirCalls` {incoming, outgoing, active, end} (native.js);
  `callFriend` → outgoing, `ringOutEnd` → active / end, the "is calling"
  card → incoming, `girgir:callkey` {k: answer|decline, id} resolves it
  (`ringIn.byKey`), `hangup` → `girgirEndCall`. Channel down ends it
  unless an answer is switching calls (`answerFree`). Settings → 🚗
  Bluetooth and car buttons (`#togCarKeys`, SharedPreferences
  `girgir_calls` "on", default on). Tested in Chrome with a stand-in
  `girgirCalls` (scratchpad `t/ring.mjs`): incoming, headset answer and
  decline, other ids ignored, caller cancel = missed, outgoing, end. To
  check on a phone: the car and headset really see the call, Telecom's
  route vs. AudioRoute's, the over-lock-screen answer, and the ringtone
  while Telecom holds the ring.

## Call history

- **Call history (item 4; Internet page; tested in Chrome).** A 📞
  Calls key in the start screen's tools row (`#btnCalls`, between Morse
  and Settings; four keys fit at 320 px) opens `#callsSheet`
  (`callsOpen`, `callsPaint`): All · Missed chips, one row per call
  (the friend's circle or the group's picture, name, ↙ / ↗ / 🔗 with
  Answered / Called / Linked · length, Missed in red, Declined, No
  answer, Cancelled, Couldn't talk, then when: "5 min ago", "14:05",
  "Yesterday", a weekday, a date), 📞 to call back (a saved friend or
  group; an invite's row says Rejoin while its link works), the same
  result from the same person in a row shown once as "Ann (2)",
  "🗑 Clear the list" (two taps). Missed calls not yet seen: a red count
  on the Calls key (`callsBadge`) and on the friend's circle
  (`.fr-miss`); opening Calls or calling them back clears it
  (`callsSeenFor`). Kept in `girgir5g-calls` (in `KEEP_KEYS`; 100
  calls, 90 days; it moves with Move to a new phone). Recorded by
  `callRing` (rings that did not become a call: `ringOutEnd`, the
  decline, the caller's cancel, a ring over 30 s old) and `callTalk`
  (from `girgir:linked` on to `girgir:channel` down; `callDir` 'out'
  from `callFriend`, 'in' from `answerCall`, else 'link'; the length
  counts only the time someone was linked; groups keep who was there,
  `with`). Rings missed or declined while GirGir was closed are noted
  by the app (`Ringer.logCall` in SharedPreferences `girgir_push`
  "call_log", from `missed()`, `decline()` and the call's 32 s timer,
  `Ringer.timedOut`) and taken by the page with `Push.calls()` /
  `girgirPush.calls()` at start and on coming back on screen; the same
  ring id is listed once. Note: after the caller hangs up, the friend's
  phone stays waiting on the link (as before), so its row lands when it
  hangs up too. Tested (scratchpad `t/calls.mjs`, a stand-in local
  network and /ring, `fakeNet` in `t/harness.mjs`): declined, cancelled
  (missed with the badge and the circle's 1), answered with lengths on
  both phones, a missed call from the app listed once, the card's rows,
  filter, call back, Back, Clear; no overflow at 360, no scrolling at
  320 × 568.

## Calls that ring, contacts, phone screens

- **Calls that ring, contacts, phone screens (owner, 24 December: "direct
  calls are not working ... contacts list ... normal call screens ...
  communication first, everything else is spices"; Internet page; not
  released; tested in Chrome with the real Worker run locally, the apps and
  iPhone not yet).**
  - **Why calls failed:** a ring address (`wk`) was learnt only from a live
    `here` in the friend link, and End's `bye` replaced the stored one, so two
    phones never open together never learnt it: `callFriend` then just waited.
    Also the caller stayed in push-to-talk (silent), gave up at 30 s while a
    closed app was still opening, and hanging up left the other phone waiting.
  - **The line** (`lineSync`, `lineOpen`, `lineSend`, `lineNote`, `lineLearn`):
    on screen, a socket per friend / group used last (14) in its room, under
    its own id (`lineBox`, never the member id: that would replace the call's
    socket). Every note carries the card (name, `mid`, `wk`, `ft`, `dm`,
    `miss`), and the room keeps the last. It also rings phones with GirGir
    open that have no Firebase (website, iPhone), answers `ringing` /
    `answer` / `no` / `gone`, and shows who is on GirGir. In the app it closes
    off screen (Firebase rings). `ringSeen` (`girgir5g-rings`) makes a ring
    told twice count once. No Worker change needed.
  - `takeWake(g, m)` handles rings from both ways. Rung calls are hands-free
    on both sides (`callGoFree`, restored after), end for both on End
    (`phoneRung`), and a late answer gets 20 s more (`RING_LATE_MS`). `hostRun`
    stops a link-up cancelled in its first moments.
  - **Phone screens** (`phoneSet(out|in|talk|end)`, `phonePaint`, `#phone`,
    z-index 38, under cards and sheets): More = the old call screen with the
    dial and tools (`phoneMin`), the bar's phone key returns. Settings → Start
    calls with all the tools skips it for calls that were not rung.
  - **Contacts** (`peopleRender`, `personCard`, `#people`) replace the circles,
    group rows and inbox; Add (`addOpen`) and More (`moreOpen`: How to, Morse,
    new phone, offline install) are in the bottom keys. A friend invite no
    longer leaves you waiting in a call; accepting it rings the inviter.
  - Clashes met: the CSS classes `.talk` and `.grp` are taken.

## Ringing tested in the real app

- **Ringing tested in the real app (25 December; Android emulator, a wake-up
  imitated by a debug-only receiver; not released).** Works closed, locked and
  unlocked: ring screen, Accept, Decline, caller gives up, nobody answers,
  headset button to answer and hang up, and leaving Wi-Fi in a call (2-3 s).
  Bugs found and fixed:
  - **Accept on the pop-up kept ringing** for the rest of the 30 s: it opens
    MainActivity directly. `Ringer.taken` (from `MainActivity.stopRing`,
    before the page loads, and `CallsPlugin.active`) stops it.
  - **The volume key crashed GirGir while it rang:** Android refuses a
    CallStyle notification without a full-screen intent. Always set it.
  - **GirGir's own ring was taken for a phone call** (MODE_RINGTONE), which
    paused each answered call and showed "Back on GirGir": `CallLink.ownRing`.
  - Answering just after the caller gave up says "Ann hung up"
    (`ringHungUp`, `ringGone`, `answeredRing`), not an empty call.
  - `CallLink.route`: the Speaker key and Raise to ear also tell Android's
    calling system. **Not testable in the emulator** (it has no earpiece).
  - To repeat: `src/debug/` with a receiver that calls
    `WakeService.onMessageReceived` (never commit it), `am broadcast
    --include-stopped-packages`, `am force-stop` to close, `input keyevent 79`
    = the headset button, `svc wifi disable`; the emulator with `-read-only
    -no-window -gpu host`. The pop-up is not in `uiautomator dump`: tap by
    position. Wait for a quiet Mac or the timings mean nothing.

## Wake-up, step 1

- **Wake-up, step 1 (app side; released in 1.01):** `WakeService`
  (FirebaseMessagingService, `firebase-bom` 34.0.0) and `PushPlugin`
  (`Capacitor.Plugins.Push`: token, setFriends, pending, state, ask; events
  token, message). Wake-ups are data-only messages `{k: ring|cancel|ping|msg,
  t: friend tag, id, b: sealed body}`. On screen they go to the page
  (`girgir:push`); otherwise a notification names the friend from the tag
  (`setFriends` keeps tag → name in SharedPreferences `girgir_push`; unknown
  tags are ignored), tapping it opens GirGir with the message (`opened`).
  Channels `girgir_ring` (high) and `girgir_ping`. `native.js` keeps the token
  in `girgir-push-token` (in `SHARED_KEEP_KEYS`), `window.girgirPush`, event
  `girgir:pushtoken`. Notification permission is never asked at start; a page
  asks at the right moment (`girgirPush.ask()`). Analytics is off in the
  manifest.

## Wake-up, step 2

- **Wake-up, step 2 (Internet page; released in 1.01):** a friend link's sealed
  `here` note carries `wk` (this phone's wake-up address, `wakeAddr()`; only
  for `kind: 'friend'`, never groups). The other phone keeps it per member in
  the friend record (`h.wakes[id]`, `wakeOk` checks it). The wake-up tag of a
  link is `wakeTag(key)` (24 hex of SHA-256 `girgir-wake|<key>`, the same on
  both phones); `wakeSync()` (from `groupsKeep`, at start and on
  `girgir:pushtoken`) sends every friend's tag and name to the app
  (`girgirPush.setFriends`). A new token mid-call is re-sent at once. Tested
  in Chrome with two phones (mock `girgirPush`): both saved each other's
  address, the tags match, names right, a changed token reached the other
  phone, the friends test still passes.

## Wake-up, step 4: Call and Ping on a friend's circle

- **Wake-up, step 4: Call and Ping on a friend's circle (Internet page;
  released in 1.01).** Start screen friend circle: tap = link up (as before); hold
  (`holdPick`) = 📞 Call · 🔔 Ping · ⋯ More (the group card). `callFriend`:
  `groupUse` (link up and wait), then `wakeSend(g, 'ring', id)` to every
  address in `g.wakes` (not this phone); "Calling Bob…" slim timed card
  (Cancel); `ringOut` polls `friendLinked` each second: linked = answered;
  Cancel, End (`girgir:channel` down) or 30 s (`RING_MS`) send `cancel`;
  30 s gives "No answer" (Call again / OK) and hangs up. No address yet →
  just links up with a note. A 410 from the Worker removes that address.
  `pingFriend` sends `ping`. Incoming (`girgir:push`, tag → friend with
  `friendByWakeTag`): on screen, `ring` shows "Bob is calling" (Accept / Decline,
  Decline after the rest of 30 s, `ringIn`) with `playPing(2)` for now;
  Accept = `groupUse`; Decline sends `cancel` back ("Bob can't talk now" on
  the caller). From a tapped notification (`opened`) a ring under 30 s old
  answers straight away; older = "Missed call". `cancel` closes the card
  ("Missed call from Bob"). `ping` plays the ping and a toast. Log lines
  `wake:` and `call:`. Tested in Chrome with two phones and a stand-in /ring:
  the strip, accept (linked both ways), decline, ping, answer from a
  notification, no answer after 30 s (cancel reached Bob).

## Wake-up, step 5: the Android ringing

- **Wake-up, step 5: the Android ringing (released in 1.01; not yet tried
  on a real phone).** With GirGir off screen, `WakeService` hands a
  `ring` to `Ringer.show`: Android's incoming-call notification
  (`NotificationCompat.CallStyle.forIncomingCall`, Accept / Decline), channel
  `girgir_call_ring` (high, the phone's default ringtone with ringtone usage,
  vibration), `FLAG_INSISTENT` so it rings until answered, `setTimeoutAfter`
  the rest of 30 s, and a full-screen intent to `RingActivity` (over the lock
  screen: `showWhenLocked`, `turnScreenOn`; friend's initial, name, "GIRGIR
  CALL", red Decline and teal Accept; Back does nothing). Permission
  `USE_FULL_SCREEN_INTENT` (Android 14+ may need it allowed in settings for a
  sideloaded app; otherwise it shows as a heads-up notification). Accept
  (screen or notification): `requestDismissKeyguard`, then MainActivity with
  the push extras (`push_answer`) → page `answerCall` (links up, hands-free
  for the call: `answerFree`/`answerPrev`, the saved talk mode returns at
  the end). Decline (`RingDecline` receiver or the screen): `Ringer.decline`
  stops it and POSTs `cancel` to the caller's addresses straight from Java
  (Origin `https://localhost`; addresses from `setFriends`' `to`, kept as
  `w_<tag>`). A `cancel` for the ringing id → stop and "Missed GirGir call ·
  Ann" (`Ringer.cancelled`, `missed`); a ring arriving over 28 s late → missed
  at once. Ask (page, `ringAskOnce`, `girgir5g-ringask`): the first time a
  friend's address arrives in the app, a slim timed card "Let Bob ring you?"
  (Allow → Android's notification question via `girgirPush.ask()`; Not now /
  ignored = no, and never asked again). Tested in Chrome (mock push): the card
  once on each phone, Allow asks Android, skip does not, setFriends carries
  the addresses, answering switches PTT to hands-free and back after.
  Still to do (ringtones done in 1.07, below): Bluetooth
  and car buttons (needs Android's calling system, ConnectionService),
  "leave a text" after no answer, Do Not Disturb follows Android's rules for
  call notifications, groups.

## Calling made simple

- **Calling made simple (owner, 2 December, after 1.05; not released;
  Android compiles on the Mac):** a tap on a friend's circle CALLS
  (`callFriend`: rings when a wake-up address is known; otherwise opens the
  call and waits there, "can't be rung yet"); hold = Ping · Text · Link
  quietly · More (`ringPick`; Text links up then `setCleanMode('chat')`).
  `.fr-ring` 📞 on each circle, grey (`.off`, "Link once to enable ringing")
  without an address. **Groups ring too:** the `here` note carries `wk` for
  every kind; `h.wakes` is kept for groups; `wakeSync` sends groups to the app
  with `to: []` (so a Decline from the ringing screen answers nobody) and the
  page sends no cancel for a group decline (one person declining must not stop
  the others ringing); `friendByWakeTag` searches all groups (`ringByKey`,
  `ringName`); hold a group's Link up = 📞 Ring everyone · Ping · Text · More.
  The last call row also keeps friend calls (`{fk, name, at}`, saved in
  `hangUp` when someone was linked) with 📞 Call. The group card of a friend
  (`#groupSheet.is-friend`): the friend's name as title, 📞 Call (`#btnGrpCall`,
  "Ring everyone" for groups), no invite / QR / group note, "Remove friend"
  (asks "Remove Bob? Only on this phone"). **Easier friends:** in a one-off
  invite call the inviting phone (side O) offers "Save Bob as a friend?" once
  (15 s and 45 s after link-up, `friendOfferCheck`; 9 s, default Not now),
  which sends `frq`. **Home-screen shortcuts:** `Push.setShortcuts({list})`
  (`ShortcutManagerCompat`, up to 3, a drawn initial) from `wakeSync` (friends
  that can be rung, most recent first); a shortcut opens GirGir with `{k:
  'dial', t}` → `callFriend`. **No internet page and calls:** `native.js` now
  hands a ring (when not in a call) or an opened ring / dial to the Internet
  page (`girgir-push-hand`, in `SHARED_KEEP_KEYS`, read within 60 s); before,
  answering while GirGir had opened on the No internet page did nothing.
  Tested with two phones (mock push, local Worker): badge, Last call · Call,
  tap = ring and answer, friend card, Text, group link with wakes, Ring
  everyone (decline keeps ringing, accept links), a shortcut dial, the friend
  offer (one card, Accept, both saved).

## FRIENDS and GROUPS tabs, and holding a call

- **FRIENDS and GROUPS tabs, and holding a call (owner, 3 December; not
  released).** Share → FRIENDS (or GROUPS) lists up to eight, last used
  first (a friend's row carries its unread count); a tap opens that
  person's or group's card in the same page (`fzWho`, redrawn through
  `fusenBody`'s `again`): the name, then one line of what is known of them
  (In this call / Can be rung / "Link once to enable ringing", a group's
  number of people, unread texts, and the last call from `callsLoad` as
  `callLine` + `callWhen`), then 💬 Text (friends only: `dmOpen`) · 🔔 Ping
  (`pingFriend`; a group pings everyone) · 📞 Call (`callSwitch`) · ←
  Everyone.
  **The owner heard how the hold works and kept it ("it's nice trick"):**
  it is deliberate, not a stand-in. Do not quietly drop it, and do not
  rebuild it as a real two-link hold unless the owner asks.
  **`callSwitch(key)` is the one way to ring someone from inside a call.**
  Not in a call, or already linked to them, it does what it always did.
  Otherwise a slim `timedCard` (12 s, default: stay) asks ⏸️ Hold <current>
  · 📞 End and call · Stay here. **A phone holds one link at a time, so
  "hold" is not a real hold:** it drops the link like any other switch and
  only remembers where to go back to (`heldCall` {key, name}, a `var` for
  this session), which shows as "↩️ Back to <name>" at the top of FRIENDS
  and GROUPS and relinks with `groupUse`. `groupUse` clears the hold when
  that call is linked again by any route. A one-off invite call cannot be
  held (nothing saved to relink), so its card offers only End and call.
  If the second call is ended outright, the held group is still in the
  start screen's groups list — no dead end. A true two-link hold would
  need two channels at once: `channelUp`, `house`, `pair`, `profiles` and
  `hubWire` all assume one.
  Reach: eight tabs is 336 px of thumb travel above the bar
  (`fusenBase() + i * 42`) — it fits down to 320 × 568, but watch on a
  phone whether the top tabs are comfortable.

## Ringtones

- **Ringtones (owner, 2 December; 1.07 / 0.54, not released; the Java
  compiles: GitHub's check build 112 of PR #30):** the "ringtones" section of both `app.js` (between
  `ringtones:start` / `ringtones:end`, byte for byte the same,
  self-contained) synthesises them: `RING_TONES` (glow, beacon, phone, and
  girgir kept for later), voices `RING_VOICES` neon / glass / laser,
  `ringBus` (compressor, echo, level), `ringCycle` (one cycle; the ring
  repeats it), `ringFeel` (the vibration from the same notes),
  `ringMorse(code, u, pitch)`. **Glow** (the default): FM glass bells, Dmaj9
  rising and settling, 4.2 s cycle, -18 LUFS, soft taps. **Beacon** (alert):
  laser blips spelling CQ in Morse (u 0.065 s), dahs E6 dits A6, a rising
  sweep, 2.21 s, -13 LUFS. **Phone**: Android's own ringtone (on screen, the
  urgent ping as before). **GirGir, the signature: kept for later (owner,
  2 December: "remove signature for later on")**: `later: true` hides it
  from the chips, `ringOk` refuses it (a saved one falls back to Glow) and
  the render script skips it (no `ring_girgir.ogg`). It is a neon pluck
  spelling GG in Morse (u 0.1 s), E5 A5 B5 | C#6 B5 A5, echo 0.3 s, a soft
  Asus2 pad, 2.8 s, -14 LUFS, felt as GG `{0,300,100,300,100,100,300,300,
  100,300,100,100,700}`. To bring it back: delete `later`, rerun the render
  script, and add "girgir" to `Ringer.TONES`, `toneUri` (R.raw.ring_girgir)
  and `toneFeel`. Page side: `ringTone` (`girgir-ringtone`, in
  `SHARED_KEEP_KEYS`), `ringStart(key, {once, gain, preview})` returns a stop
  (`ringStop`, fades and cancels the buzzing), `ringBuzz`. Settings →
  RINGTONE chips (`#ringChips`, before Ping sound, both pages) only where
  `window.girgirPush` exists (the Android app); a tap saves, tells Android
  and plays one cycle. The TONES page of the Settings hold menu shows the
  same chips (`fusenBody` copies `#ringChips`); with Phone chosen, "📱 Choose
  in Android" opens that channel's Android screen (`girgirPush.settings('ring')`,
  which now opens the chosen tone's channel, `Ringer.channel(c, nm)`). An
  incoming ring (a friend's or a group's) on screen loops the tone until
  Accept / Decline / cancel / 30 s; during a call (`channelUp`) once at 0.6.
  Android: `res/raw/ring_glow.ogg`, `ring_beacon.ogg` (one steady-state cycle
  each, about 30 KB, looped by FLAG_INSISTENT), rendered from app.js with
  `cd android-app && node scripts/render-ringtones.mjs` (Chromium
  OfflineAudioContext + ffmpeg libvorbis; prints the vibration patterns,
  which are copied into `Ringer.toneFeel`). **Rerun it after any change to
  the section** (Vorbis output differs byte-wise on each run: commit only
  files whose sound changed). `Ringer`: `tone(c)` (SharedPreferences
  `girgir_push` "ring_tone", default glow), a channel per tone
  (`girgir_ring_<tone>`, the phone's own stays `girgir_call_ring`; a
  channel's sound cannot change, so the others are deleted and Android shows
  one "Incoming calls"), the notification builder also gets the sound and
  pattern for Android 7. `Push.setRing({tone})` (`girgirPush.setRing`;
  `native.js` re-sends the saved choice at start). Listening page:
  https://claude.ai/artifact/Y3kCKhjngjjGo1F15jTimV . Tested in Chrome: the
  row (app only, three chips), choosing and trying, the choice sent to
  Android, a ring looping with CQ buzzes, Decline / cancel stop it, once in
  a call, a saved signature falls back to Glow, the choice kept by the No
  internet page, no overflow at 412 and 360. Not yet: a ring on a real phone
  (a beta), the caller hearing a ringback, more tones.

## Like a real call: the phone's notifications (owner, 30 December: "full call functionality and full notification support"; Wi-Fi 1.26, 5G 0.73, not released)

Android app. One rule: the page says, Android draws. Nothing here works in a browser.
- **The call's notification** (`CallService.build`): the friend's or group's name and colour,
  the time since someone joined (`CallStyle.forOngoingCall`, a chronometer), Mute / Unmute
  (Open mode only), Loud / Ear (only when the choice is speaker or earpiece; with a headset the
  choice stays in GirGir) and Hang up. Before anyone joins: "Waiting for someone to join" and
  Hang up. The page tells it with `callNote()` (`src/app/30f-call-note.js`, through
  `girgirCallSay` → `CallServicePlugin.say`), only when something changed; it is called from
  `tellLinked`, `sendProfileSoon` and `renderRoutes`. A button goes `NoteActions` →
  `CallServicePlugin.act` → `girgir:callact` on the page. If the page is gone, Hang up still
  ends it, and a page that closes takes its call with it (`CallServicePlugin`, `CallLink.end`).
- **Texts** (`Texts.java`): the notification shows who wrote and the words, with Reply and Call,
  also with GirGir closed. The page hands over each friend's text key (`dk` in `wakeSync`) so
  Android can open the words; on a lock screen that hides details, only who. A reply written in
  the notification goes through the Worker (`Wake.send`), or waits for the page;
  `textsFromApp` brings both into the threads. A text over a call while GirGir is behind
  another app shows there too (`noteFromCall`). Quiet by default; Settings > Alerts > Sound
  for texts (`girgir-msg-sound`) switches to a channel with sound (`girgir_msg_on`; Android
  fixes a channel's loudness, so only the chosen one is kept).
- **Missed calls**: one notification per person, counting ("3 missed calls"), with Call back
  and, for a friend, Message (`Ringer.missed`). Seeing the call history clears them
  (`callsSeenFor` → `girgirPush.clear`). A Ping shows the name and a Call key.
- **Faces** (`Faces.java`): the person's initial on their own colour for every GirGir
  notification and for the icon's shortcuts; the small icon is GirGir's call mark.
- **Can this phone ring?** Settings > Alerts starts with one line (`ringReadyLook`,
  `girgirPush.ready`): "Calls ring this phone", or a row for each thing in the way
  (`RING_WHY`: notifications off, calls silenced, no full-screen permission, battery settings,
  not connected for calls yet, phone on silent, Do Not Disturb), each with its button. Test
  rings the real ring with nobody calling (`Ringer.test`, tag `test`; the page answers
  "It rings ✓"). The Calls tab says "Calls may not ring this phone" with See when one of the
  hard ones is in the way.
- **After use the phone is its own again** (owner: "phone goes back to normal";
  `src/app/30e-after.js`): with no call, the sound engine sleeps 15 s after the last sound
  (3 s after a call ends; `audio()` wakes it); a microphone that opened after it was no longer
  wanted closes (`afterMic`); the camera stops while a photo just taken is looked at
  (`camRest`) and closes when the call ends; leaving GirGir stops a recording, a voice note,
  a film and the QR camera. Ending the call also clears the music card.
- Android shows "GirGir" as the app's name; hold the icon to call one of the top friends.
- Tested on the Android emulator on the Mac (30 December): ringing with GirGir closed and
  locked, declined, given up and answered; the text notification with the friend's name, Reply
  and Call; missed calls; the camera and microphone let go. Not yet on a real phone.
