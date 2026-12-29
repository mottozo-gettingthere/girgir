# Plans and owner decisions

What the owner asked for, agreed or left for later.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Owed next

- **Owed next (owner's list):** test the ringing on the two Android phones
  (Accept, Decline, 30 s missed, Ping, Raise to ear; logs via Sound → 📋 Copy
  log); the Live interpreter (on-phone speech, translation, read aloud);
  more of GirGir's own ringtones (two built in 1.07, PR #30); "leave a text" after no answer; Bluetooth and
  car buttons (ConnectionService); Settings in tabs; the DM inbox; iPhone
  ringing (CallKit + Apple push, needs the $99 Apple Developer account,
  owner deciding); the effects equaliser (Effects mode has voices and
  strength only). The owner tests on real phones and sends screenshots,
  recordings and logs.

## iPhone app: raise to ear and a real Speaker key (owner, 30 December: "record this when making iphone proper raise to ear speaker switch")

Only the installed iPhone app can do it: web pages get no proximity sensor. Like Android's Raise to ear (`AudioRoutePlugin`, sound.md): in a call, phone at the ear = quiet earpiece and dark screen; away = back to the loudspeaker; never with a headset or Bluetooth on; Settings switch `togEar`, on by default. The Speaker key and "Start calls at the ear" then work as on Android.

- **Sensor:** `UIDevice.current.isProximityMonitoringEnabled = true` only while a call is up (iOS darkens the screen itself), `proximityStateDidChangeNotification`; off at the end of the call, or the screen goes dark for nothing.
- **The sound belongs to Safari's engine, not to us.** `CallsPlugin.swift` never starts the session by hand: one that does not mix stops the page's microphone. Another project (Voxal, pull request 282) switched the app's own session to the ear and the page's sound was gone until a restart. So try first, on iOS 26 or later: the sensor tells the page, the page calls `outputUse(ear)` (`setSinkId`, already built, 03-audio.js). It wants a tap; JavaScript run by the app through `evaluateJavaScript` should count as one: to check. If that fails: the voice in native code (see Native voice engine).
- **Know before starting:** WebKit bug 320087 (one incoming voice: the switch says yes and nothing moves; fixed in WebKit 29 July 2026) and what the family's iPhones run (one is an iPhone 16 Pro on 18.7: no ear there without an update).
- **Test on a real iPhone.** The iPad and the simulator have no ear speaker or sensor. The iPhone needs the app installed by cable, like the iPad, or TestFlight.

## Name

- **Name (owner, 1 December): "GirGir" from now on** for what people see. The
  app id `app.girgir`, storage keys, the repository and the Worker keep their
  lowercase names. **No big rename:** whenever a session edits or adds visible
  text, a page, a card or a screen, it writes "GirGir" there (and fixes the old
  "Girgir" in the text it touches); untouched text changes over time.

## The owner's phone

- **The owner's phone:** Samsung S23 Ultra, Android, about 411 × 792 CSS
  px inside the app (a 735 px tall call view), drawn edge to edge under
  the status and navigation bars. Family test phones too; an iPad on the
  Mac side.

## How the owner works

- **How the owner works:** sends screenshots and screen recordings from
  the phone (look at every frame: `ffmpeg -vf fps=1,scale=360:-1,tile=6x2`
  makes contact sheets); ends requests with "merge it" when they want a
  release; wants about five questions at the end of every reply; dislikes
  clutter, pop-ups and anything that slides or scrolls on the call screen;
  everything must sit inside the screen at 360 to 412 px wide.

## Games, wind cleaner, battery saver, hold hints

**Games, wind cleaner, battery saver, hold hints (Wi-Fi 0.99, 5G 0.46).**
- **Games** (Pulse tab `games`, `#gameBox`, game section after
  `STAGE_TITLES`): `game` state, `gameScores`, `TRIVIA` (40 rows: question,
  right answer, three wrong; shuffled per ask). The starter hosts and
  decides: buzzer `gbuzz` → others' `gbz` → host's `gbzwin` (first
  received, +1); trivia `gq` (15 s) → `gans` → `gres` (first right
  received, +1; early when everyone answered: `gamePlayers()`); `gend`.
  All in `GAME_TYPES` and `RELAY_TYPES`. Tested with two phones: Bob's
  buzz beat Ann's; Bob's right answer scored, Ann's wrong one showed red.
- **Wind and noise cleaner** (Sound, `#togClean`, `girgir-clean`, default
  off): `micClean` (high-pass) → `micHiss` (low-pass) → `micGainNode`, built
  in `buildGraph`; every `micSource` connects to `micInput()`. On: 170 Hz /
  6.5 kHz; off: 20 Hz / 20 kHz.
- **Battery saver** (Settings, `#togSaver`, `girgir-saver`, default on):
  `saverCheck()` (healthCheck and channel events): on after 10 min in a
  call (`callStartedAt`) or battery ≤ 30% not charging. `body.saver`: no
  voice picture (`stageVoiceFrame`), circles' rings 4 times a second (meter
  loop), decorative animations off; Pulse's title adds SAVER. Sound
  untouched.
- **Hold hints**: `holdPick` adds `.hold-mark` (corner icon) to its button
  and `.hold-charging` (a ring filling over the 330 ms) while pressed; the
  marks pulse (`body.hold-teach`) for 5 s at the first five call starts
  (`girgir-holdhint`).
- **Pulse and the call bar are one panel** (owner: the bar as part of the
  dynamic screen, same look, pumped up). End of `styles.css` and
  `cell.css`: `--deck` (82 px; 60 in landscape) is the bar's key row; the
  bar's `::before` is the frame (Pulse's colour and border, round bottom
  corners, stopping above the navigation bar), `::after` the teal-amber
  seam; on the voice screen Pulse has no bottom border and ends exactly at
  the bar (`.view.live` padding-bottom = `--deck` + 8 px). Keys are raised
  (press in), mono capital labels (9 px under 380 px wide); the middle
  button sits in a well, no longer sticking up. The frame glows amber while
  you talk and teal while someone else does (`:has(.pp.me.talking)`,
  `:has(.pp.talking:not(.me))`). Morse screen, landscape: the keys are a
  panel of their own; typing hides them and Pulse gets its bottom border
  back. Pulse gained 10 px. Owner's-phone test style is now
  `body{padding-bottom:48px;padding-top:36px}.callbar{padding-bottom:56px}
  .callbar::before{bottom:52px}`.
- **Circles: one fixed row, the rest when opened** (owner: every part at a
  fixed size and ratio; the most important circles shown, the rest when
  the section is expanded). `circleFold()` (end of `renderGroup`, and on
  resize): as many 62 px places as fit (`circleSlots`: 4 at 360 px, 5 at
  412), centred, never scrolling; with more people the last place is `+N`
  (`.pp-more`), which opens every circle in a panel over the console
  (`.people-box.open`; closed by a tap outside, the button or Back).
  Shown: yours first, then by last talk (`circleAt`); `circleTalk` (from
  `updateRings`) puts a hidden talker in the place of the quietest shown
  circle (never yours), so the row changes only when it must; `+N` glows
  while a hidden person talks. Hidden circles stay in the DOM (`.folded`),
  so rings, badges and replay work as before. Tested with seven phones.
- **The call screen as one picture** (owner: every phone shows the same
  screen, scaled; Pulse must work in every tab on the tiniest phone).
  `callFit()` (ResizeObserver on `#viewLive`, and after `renderGroup`)
  sets `--ck` (CSS `zoom` on `.people-box`, `.linkline`, `.console`,
  portrait only) so Pulse gets `CALL_SHARE` (35.5%, the owner's phone) of
  the view, between 0.6 and 1 and never over `innerWidth / 411`. Measured
  Pulse: 261 px on the owner's phone (k 1), 229 at 360 × 690 (0.82), 212
  at 360 × 640 (0.72), 184 at 320 × 568 (0.62). Skipped on the Morse
  screen, big Pulse and while typing (the last value stays).
- **Replay history and instant replays.** `replayLog`: the last ten
  messages (anyone's and yours, newest first; `replayKeep`), listed in
  Clips with ▶ and 💾 (`clipFile`: the trimmed sound as a 16-bit WAV;
  `saveBlob`). Cleared at End, as before. Every clip is decoded once on
  arrival (`clipPrep`) and trimmed to its sound (threshold 6% of its peak,
  at least 0.012; 60 ms before the first sound, 250 ms after the last):
  the recorder starts before the voice arrives, which left up to about a
  second of silence. Replays then play from the decoded buffer
  (`clipPlayBuf`, an AudioBufferSourceNode at the incoming volume), so
  they start on the first word at once; a clip not decoded yet falls back
  to the media element. `replayingClip` marks the playing row. Circle
  badges and the old chips use the same clips. Tested: twelve messages →
  ten kept, leads of 0.05-0.47 s trimmed, save gives a WAV.
- **Saved groups lists** (both start screens): `listFold(list, 3)` shows
  the group in use and two more, then "+N more" (`.list-more`) / "Show
  less" (state in `list.dataset.open`).
- Games: the tab re-renders when shown (its "Link up with someone" hint
  was left from before the link).
- **+N panel order** (owner): you first, then whoever talked or joined
  last (`circleAt` gets a join time the first time `circleFold` sees an id).
- **Status line and someone's card** (owner: double-tap a circle to check
  them; each person can leave a short line about themselves). Your circle
  card has a Status box (`#statusIn`, 80 characters, `girgir-status` in
  `SHARED_KEEP_KEYS`), sent as `status` in `{t: 'prof'}` (`statusClean`).
  Double-tapping someone else's circle (two taps within 380 ms; a single
  tap does nothing) opens `#personSheet` (built by `personShow`): their
  face and mood, Talking now / Away / Linked, the status line, voice,
  instrument, talk mode, sound trouble, battery and network if shared,
  and ↻ their last message. Back or × closes it; it refreshes when their
  profile arrives. The tour's first step now points at the circles.
- **Bio and status** (owner: a bio stays; a status resets every few
  hours): Your circle has Status (`girgir-status`, `girgir-status-at`;
  `statusLive()` drops it after `STATUS_MS`, 3 hours, and the card says
  when it clears) and Bio (`girgir-bio`, 120 characters, stays). Both go
  in `prof` (`status`, `bio`).
- **Friends** (owner: a saved private link between two people, so no
  user ids are kept; 1-on-1 channels show as circles on the start screen;
  no private pings inside groups). Internet page only (`cell/app.js`,
  friends section after `takeHouseInvite`). A friend is a group of two
  with `kind: 'friend'` in `girgir5g-groups` (now up to 40, `GROUPS_MAX`),
  left out of the groups list and drawn by `renderFriends()` as circles
  (`#friendsBox`, `#friendsRow`; recently used first, four then `+N`,
  then + Invite): a tap is `groupUse` (links just the two), holding opens
  `openGroupSheet` (rename, picture, leave = unfriend). Each phone names the
  link after the other person (`here` carries `kind` and `ft`; a friend
  record never takes the group name from `here`).
  - In a call: `prof` carries `fr` (open to requests, Your circle switch
    `girgir-friendable`, default on) and `ft` (`girgir-ftag`, a random
    12-letter tag per phone, used only to tell "already friends").
    Their card shows 🤝 Add friend → `{t: 'frq'}` straight to them
    (`sendToCircle`), they get an Accept card → `fra` → the asker makes
    the key and sends `frk` (only to someone who just accepted). Not
    relayed (no hub).
  - By link: + Invite (`friendInvite`) saves the friend link, links it up
    (waiting) and shares `houseLink(key) + '&f=1'`; opening it shows the
    Accept card (`friendInviteAsk`) and links up. Android's intent keeps
    `&f=1`.
  - Tested in Chrome: request, accept, both saved with the same key, the
    1-on-1 linked from the circles (heard), headers named after each
    other; a friend link to a third phone linked and saved both sides.
  - Removing a friend removes it on this phone only (owner: no drama).
  - Friends also show as circles on the No internet screen (`#friendsRowW`,
    linking `cell/index.html?house=1&via=wifi&g=<me>`), apart from groups.
- **Short cards that go by themselves** (`timedCard(title, text, buttons,
  ms, def)`, both pages): a bar shows the time left; time out, ×, a tap
  outside or Back give the default. The owner's rule for prompts: brief,
  with a sensible default when nobody answers.
  - **Leaving a call with Back** (Android; owner: nothing runs in the
    background unasked): `native.js` asks the page
    (`window.girgirLeaveAsk(keepLinked, quit)`) when a call or group link is
    up: "Keep linked in the background?" Yes / End the call and close;
    nothing chosen or skipped = end the call and close (7 s). On Yes, Girgir
    stays linked only with the floating button: already on and allowed →
    straight to the background; otherwise "Show the floating button?"
    (`window.girgirTimed`) Yes → `girgir-bubble` on, `setBubble`, and
    Android's "Appear on top" screen if not allowed yet; nothing chosen or
    skipped → end the call and close (`window.girgirEndCall`, `exitApp`).
    Tested with a mock Capacitor (all four paths). Home still goes straight
    to the background (nothing can be shown first).
  - **Invite in a 1-on-1** (Share → invite while in a friend link):
    "Start a group with Bob?" (default after 7 s: start). Sends `grpgo`
    {key, name "Ann & Bob"}, ends the private link, starts the new group and
    shares its invite. The friend gets "Ann started a group" (default:
    Join). The friend link stays saved. Tested with two phones.
- Group rows on the start screen have no 🌐/📡 button any more (owner): the
  Wi-Fi only switch is in the group card (`#grpViaTog`).

## Planned next, as agreed

**Planned next, as agreed (1 December):** calls like WhatsApp for friends only
(Firebase wake-up push, Android's calling system: ring and Accept on the lock
screen, Bluetooth and car buttons, hold for phone calls; 30 s then missed
call; follows Silent / Do Not Disturb like WhatsApp; "Ring the group" with a
gentle, changeable tone); a Notifications section in Settings (floating
button, background, sounds, invites and messages from outside the current
call); a clean minimal call screen with a way into the full Girgir tools;
Wi-Fi Direct / Wi-Fi Aware as a No internet way to connect. Later: iPhone
CallKit.

## Native voice engine sooner

**Native voice engine sooner (owner, 1 December), before the calls work.**
Android first: the voice (and, the owner wants, chat, photos and games too)
moves from the page's WebRTC into the app's own code (Google's WebRTC
library, still compatible with the website and iPhones; the Worker and
invites unchanged); the page stays the screen and talks to a native plugin.
A "New voice engine (test)" switch in Settings, visible to everyone. Steps:
plain voice in a 1-on-1 (screen locked, background), groups, then calls
(ConnectionService, Firebase), then effects. Priority: background
microphone, then battery, then delay; good-quality plain voice matters most,
effects come last (fetched on first use of the voice button, with a loading
animation, at a quiet moment). Test phones: the owner's main Android phone
and the S23 Ultra; the iPad (Xcode, no CallKit) for iOS; iPad / Mac for the
website. The website may fall behind the app ("quality over features").
- **Clean call screen** (owner): minimal, in Pulse's look with the 3D voice
  ridge; the full Girgir tools open with a swipe up, with a visible hint,
  never using the very bottom of the screen (the phone's own gestures).
  Prototypes A Ridge, B Halo, C Deck:
  https://claude.ai/artifact/LBMK9FeisbmKro23H431Gp
- **Clean call screen, the owner's pick (1 December): "Your mix"** on the
  prototype canvas (Mix.dc.html): B's calm look, the circles on a flat strip
  (expands with +N past five), C's 3D ridge with "BOB · 0:04" and "42 MS" just
  under it (not over it), the gradient bar, a full-width short PTT | HANDS-FREE
  "hologram" toggle, A's up arrow over "PULSE · PING · GAMES". Revised: B's
  three round keys Mute · Speaker · End; no big talk button in hands-free;
  choosing PTT drops a full-width "HOLD TO TALK" bar (76 px at 390 wide, the
  strip's width) between the toggle and the keys. One fluid layout scaled by
  min(w/390, h/760) (0.74-1.15); the ridge takes the height left; circles as
  many as fit, then +N; landscape and anything 600 px or wider is two columns
  (circles, ridge, info | toggle, PTT bar, keys, hint). Canvas boards: Mix
  (hands-free, tap PTT), MixPtt, MixTiny 320 × 568, MixLand 844 × 390,
  MixFold 720 × 860. **Approved by the owner (1 December)**, with: on an open
  foldable (wide portrait) the header and circles strip span both columns,
  centred; the keys are Mute · **End in the middle** (so neither left- nor
  right-handed people hit it by mistake) · Speaker; Speaker opens a small
  "Plays through" chooser (tap: a pop-up that closes on a pick; hold and
  slide: the strip, like the voice button); a hands-free mute dims your
  circle for everyone. Build it after the native engine's test build.
- **Chat filter** (built, both pages): `#chatFilter` chips over Pulse's chat
  (All · Text · Media · Links · Places; only kinds present, hidden with fewer than
  two), `chatFilter` for this call, `chatKinds`; web addresses in messages are
  links (`chatTextNode`, http/https only, `.st-link`).
- **DM inbox (owner's idea, 1 December; prototype only):** an Inbox on the start
  screen under the friends' circles: one row per friend with the last thing
  shared, the time and an unread count, filter chips (All · New · Media · Links ·
  Places); a tap links that 1-on-1 and opens Pulse big on Chat with the same
  filter chips (photos as a grid, links, a map card, voice notes), Mute · End and
  "back to voice". Canvas boards Inbox and DmChat. Open questions before
  building: messages today only travel while both are linked and are forgotten
  at End; an inbox needs (1) the chat kept on the phone per friend and (2) a way
  to leave a message for someone not linked (the meeting point keeps only the
  latest note per sender; it would need a small store of sealed text notes;
  photos only phone to phone).
- **DM decisions (owner, 1 December):**
  - History kept on the phone 30 days by default; at 30 days a short prompt
    asks; chat settings offer keep 30 days / forever / archive / compact /
    export.
  - Unread DMs: a number badge on the friend's circle on the start screen.
  - Opening a DM opens the chat only; the voice links on a deliberate act:
    three taps (like a nudge), holding about 3 s (like the hold-ping), or a
    swipe left/right to confirm. Never by accident.
  - Inbox rows for 1-on-1 friends only (groups later, with mentions).
  - Messages while not linked: yes, through the meeting point (sealed text
    only), with an adjustable notification. Default off; asked the first time
    you add a friend (a timed card; skipped or ignored = off).
- **After the native engine (owner, 1 December):** on the minimal call screen,
  faint left and right arrows beside the voice ridge: swiping changes the
  picture (a second equalizer style now) and leads to other tools; Live
  transcribe shown as "coming soon", using the phone's own on-device speech
  recognition (Android 13+ `SpeechRecognizer.createOnDeviceSpeechRecognizer`;
  iOS `SFSpeechRecognizer` with on-device requests), nothing sent out.
  Other on-phone tools suggested to the owner: on-device translation (ML Kit),
  text to speech (read chat aloud), raise to ear (proximity sensor switches to
  the earpiece), shake to ping, the torch for Morse light, haptic Morse, and
  on-device AI summaries where the phone has it (Gemini Nano / Apple
  Intelligence).
- **On-phone tools approved (owner, 1 December)**: live translate, read
  aloud, raise to ear, shake to ping, Morse by torch, Morse you can feel,
  "What did I miss?" (on-phone AI where the phone has it), live transcribe
  (soon). Rules: off by default; each offered once at the moment it would help
  (a timed card, ignored or skipped = off, nothing happens); never while anyone
  talks; at most one such card per call; turned on inside Girgir without leaving
  the app wherever Android allows (torch, sensors, speech and text to speech
  need no extra permission; notifications use Android's own pop-up over
  Girgir; only "Appear on top" needs Android's settings screen). The moments
  are on the canvas board "When each tool is offered" (Moments.dc.html).
- **Settings in tabs (prototype, Settings.dc.html):** a bottom sheet with a
  grabber, six tabs with a sliding pill: You (name, mood/status/bio, friend
  requests, show battery / network / phone call), Sound (plays through,
  cleaner, half duplex, roger beep, ping sound, ringtone, vibration), Alerts
  (floating button, messages from outside the call, messages while not linked,
  invites), Data (data saver, long range, battery saver, keep screen on,
  replay), Tools (the on-phone tools), More (keep chats, share the log, new
  voice engine (test), about). One row each: icon, name, one short line, a
  switch or value. Not built yet.
- The Internet page's old long range switch (`togRange`, 12 kbps) was also
  labelled "Data saver"; renamed "Long range" like the Wi-Fi page, so the new
  Data saver (20 kbps) is the only one with that name.
- **The clean call screen is built (after 1.00 / 0.47, not released yet).**
  `#viewLive.clean` (`setClean`, `cleanOn`, `paintClean`, `cleanInfo`, the
  "clean call screen" section in both `app.js`): a call opens on it unless
  Settings "Start calls with all the tools" (`togFullCall`,
  `girgir-full-call`, in `SHARED_KEEP_KEYS`) is on. It hides the console, the
  link line and the call bar, keeps the circles (flat strip) and Pulse's voice
  ridge (only the voice pane; automatic tab switches are ignored), and adds
  `#cleanDeck`: who is talking and the round trip, the seam, PTT | HANDS-FREE
  (`setMode`), the full-width "HOLD TO TALK" bar in PTT (`talkDown` /
  `talkRelease`), Mute (hands-free: `openMuted`; PTT: `#btnMicOff`) · End
  (`ui.hangup`) · Speaker (a tap or a hold opens a "Plays through" strip from
  `#outChips`, closing on a pick; without outputs it opens Sound), and the
  arrow "PULSE · PING · GAMES". Swipe up on the deck or tap the arrow: all the
  tools; the chevron in Pulse's tabs (`#btnCleanBack`) or Android Back: clean
  again. Landscape and wide portrait (600 px+) are two columns. Tested with
  two phones: the bar talks (heard), hands-free mute dims, every way in and
  out; no scrolling or overflow at 412 × 800, 360 × 690, 320 × 568, 844 ×
  390, 720 × 860 and the owner's simulated S23.
- **Quick actions from the start screen (owner, 1 December; planned):** on a
  friend's circle or a group row: tap = open (link up); hold = a small strip
  (like the voice button's): Call (rings, see calls), Ping, Nudge. A ping or
  nudge to someone whose Girgir is closed needs the same wake-up push as calls
  (Firebase); without it, it only reaches phones with Girgir open. Build with
  the calls work. Owner's answers: Ping and Nudge are ONE function (the
  receiver chooses how a ping sounds and buzzes, as now), plus the full Call;
  a group's quick Ping goes to everyone; an unanswered Call (30 s) offers to
  leave a text; Android app-icon shortcuts (hold Girgir's icon) to the top
  three friends: yes. Firebase: the owner agreed to set it up when calls start.
- **Hands-free mute dims the circle** (built): `prof.mu` (hands-free and
  muted) → `.pp.hf-muted` (opacity 0.42, grey), on your phone and the others';
  sent on every mute change and mode change.
- **Ringtones** (owner): five of Girgir's own, cyberpunk / futuristic, one of them
  gentle and one high alert.
- **Show when I'm on a phone call** (Settings, `girgir-show-call`, default off):
  `prof.ph` → a 📞 on your circle (`.pp-call`) while a phone call holds Girgir.
- **Data saver** (Settings, `girgir-datasaver`, default off): voice at 20 kbps
  (`SAVER_BPS`, through `rangeBps` / `capBitrate` / `extraBitrate`). Normal is
  now 40 kbps (`NORMAL_BPS`). **The Internet page had long range (12 kbps) on by
  default since 0.57**, so every internet call was thin; `DEFAULT_LONG` is now
  false there (the owner: clearest voice first).
- **Girgir calls** (owner's answers): answering opens Hands-free, like a
  normal call; Bluetooth headset and car buttons answer and hang up; a
  normal phone call holds Girgir, then the slim "Back on Girgir" card (above);
  on weak mobile data the clearest voice wins over the least delay.
- **Notifications from outside the current call:** both a quiet banner in
  Girgir and a phone notification; the first time each happens, a short
  card offers to turn it off on the spot; both switches also in Settings →
  Notifications.

## Next, as discussed with the owner

**Next, as discussed with the owner (1 December):**
- Merge PR #28 when the owner says so, then check the call screen on the
  S23 Ultra (Pulse reaching the bar, the Morse key screen).
- Real-phone tests still owed: groups at home with no internet (do home
  routers pass the broadcasts?), *Plays through* (earpiece and Bluetooth
  while the microphone opens and closes), saving photos and videos,
  Replay, the voice strength ring, the Ping pad, the Auto Blocker card.
- The iPhone app needs a Mac rebuild after each release (`npx cap sync
  ios`, Xcode) and `NSLocationWhenInUseUsageDescription` in Info.plist.
- Later: Play Store / TestFlight. Releases are already signed.
- Open questions asked of the owner: group admin's shape (one admin or
  several, what happens when the admin leaves, who-speaks as a queue or
  a pick); songs back with an in-app AI (Claude API credit or Gemini's
  free tier, through the Worker); whether Ping or Pulse should take extra
  height on tall screens.

## Planned features

**Planned features (owner, 30 November 2026; not built yet):**
- **Group admin** (first part built 28 December, see connections.md, The guard; private invites and who may speak are not) (owner, 1 December): an admin per group who can remove
  people, choose public or private invites (private: the admin lets each
  invited person in), set rules, silence everyone and choose who may
  speak. Needs: an admin id in the group record, signed admin notes (the
  group key is shared, so admin actions need their own key pair), and the
  others obeying them. Ask first: one admin or several, what happens when
  the admin leaves, and whether "who speaks" is a queue or a pick.
- **Songs from an AI inside Girgir**: see "coming soon" above (Claude API
  credit or Gemini's free tier, through the Worker).
- **Send things in a call: files, videos, photos, voice notes, location
  and live location.** As the owner wants it: no preview inside Girgir.
  What arrives is saved straight to the phone (Downloads / Gallery) and
  opens in the phone's own app (Photos, video player, Files, Maps); a
  location opens in the maps app, live location keeps updating its pin
  until the sender stops it. Likely shape: over the call's data channel
  (WebRTC, phone to phone, works on Wi-Fi with no internet too), sent in
  chunks with a progress bar; a household sends to everyone or one person.
  In the Android app saving and opening need a native piece (MediaStore /
  Downloads, an Intent to open with the right app, a FileProvider);
  a voice note can reuse the Replay recorder. Live location needs the
  location permission only while sharing, and stops when the call ends.
  Ask first: size limit, who can receive (everyone in a household or one
  person), whether a receiver must accept before saving.
- **Tour guide mode: live voice interpretation.** One person (the guide)
  talks; each listener hears it translated into a language they pick, live.
  Likely shape: speech to text on the guide's phone (or the listener's),
  translation, then text to speech on each listener's phone, with the
  original quietly underneath and captions on screen. On-device options
  (Android's speech recogniser, ML Kit translation, the phone's TTS) work
  offline but need native pieces; a cloud service is better quality but
  needs internet, an API key (through the session's credential form, never
  in the repo) and costs money per minute. Ask first: on-device or cloud,
  which languages, one guide to many listeners or both ways, the delay
  people will accept.
