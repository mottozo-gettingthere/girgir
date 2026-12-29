# The call screen

The call bar, the middle button, the channel band, circles, Pulse, layout.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.


## Back, one step at a time (owner, 29 December)
`src/app/21b-back.js`, `goBack` in `01-start.js`, `native.js` `backButton`.
- Any screen of a call -> Pulse -> the call screen -> question (Main page, the call stays on / Hang up). Main page during a call: Messages or Groups -> Calls -> question (Keep talking / Close GirGir). No call: Back twice within 2.5 s closes.
- **Why:** the old question had a 7 s clock whose answer was "end the call and close", and a second Back gave that answer too. `backAsk` has no clock; Back, a tap outside and Stay change nothing.
- **The main page over a call** (`callAside`, `body.aside`): the call goes on, `#callStrip` takes the place of the No internet / Internet switch (that switch would drop the call). Code that means "there is a call" asks `liveUp()`, not whether `viewLive` shows. Whatever would end the call from there asks first (`asideEnd`): another friend, Join, One call, Add, any link to another page.
- Keep talking: straight out when the floating button is on, or was refused before; else its card once (`askBubble`). Never ends the call.
- A ringing call: Back does nothing. A shown invite: Back asks before cancelling it. A browser tab in a call follows the same steps (`popstate`, `21-morse.js`).

## Call bar and Morse chart

**Call bar and Morse chart (Wi-Fi 0.66, 5G 0.12).**
- The call screen's buttons are a bar fixed at the bottom (`.callbar`,
  `.cb`): Relink, Morse, + Person, Settings (`#btnBarSettings`), End.
- The Morse chart (from Wi-Fi 0.67 / 5G 0.13) is a screen of its own: all
  26 letters fit the first screen at a good size (cells sized so 5 rows
  fit under the controls), with no box to scroll inside; numbers and
  symbols, when shown, follow below and the screen scrolls to them. The
  owner's rule: the letters must always be seen at once, compactly (cells
  at most 50 px), never by making the chart bigger.
- The keyer's guide in Morse mode (practice Live, Morse in a call;
  `.kx-guide`) keeps its fixed 152 px box so the key does not move, but
  its chips are small (letter over its dots and dashes, `minmax(36px)`),
  so all 26 letters show at once with no scrolling and the controls stay
  in view; numbers and symbols, when on, scroll inside it. From Wi-Fi 0.69 / 5G 0.15:
  the guide's letters button goes round, as the owner asked: **abc · easy**
  (by `morseEase`) → **abc · A–Z** → **abc** (off) → easy again (kept in
  `girgir-morse-guide`). The message box (`.kx-phrase`) grows to about five
  lines (176 px), then scrolls to the newest; its lines leave room for the
  dots and dashes under each letter, so nothing spills out. At 60 entries
  (`PHRASE_SOFT`) "The message box is full." with Clear shows under it
  (past 80 the oldest go). Tapping a word hides it (`kx-masked`) and plays
  it, to guess by ear; tapping again shows it. Sort: A–Z, Z–A, Easy
  first (`morseEase`: shorter, then fewer dashes); Show: ABC, 123, ?!&
  (at least one). Groups always in that order with a faint line between
  them. Kept in `girgir-morse-sort` / `girgir-morse-show` (in
  `SHARED_KEEP_KEYS`, as is `girgir-bubble-asked`, which the Wi-Fi page
  was wiping so the bubble question could come back).

## Relink, the call bar and invites in the app

**Relink, the call bar and invites in the app (Wi-Fi 0.70, 5G 0.16).**
- In a call, Relink (`#btnRelink`) sits at the top right in place of the
  header's ⚙ (Settings is in the bar). The bar is Morse · + Person · End ·
  Settings, as the owner asked (Settings in the corner).
- 5G: Relink opens a card (`#relinkSheet`) with a QR code and *Send link*
  of a link that brings someone back (the household's H1 link, or the
  pairing's P1 link), and *Reconnect now* (`houseRelink`/`relink`). With
  only two-way codes it makes a fresh invite as before. Girgir's own Join
  scanner takes household QR codes too.
- Invite links opened in Chrome on Android hand themselves to the app: the
  5G page tries `intent://invite/<code>#Intent;scheme=girgir;package=app.girgir;
  S.browser_fallback_url=<page?app=0#code>;end` and shows an "Open in the
  Girgir app" card; the app's manifest answers `girgir://` links and
  `native.js` reads a code from `#…` or from the `girgir://invite/<code>`
  path. Verified App Links (opening https links straight in the app) would
  need `assetlinks.json` at the root of `mottozo-gettingthere.github.io`,
  another repository: only with the owner's explicit OK.
- Cancel on the invite, code and join screens (`#btnCancel1`,
  `#btnCancel2`) is a full-width amber button (owner: "proper cancel
  buttons instead of barely visible text"), Wi-Fi 0.71 / 5G 0.17.
- No "Hold the big button to talk" card at every link-up (owner): the
  first link-up (`girgir-tour` unset) asks "New to Girgir? A quick tour…"
  (Show me around / No thanks); later ones show a quiet "Connected" toast.
  The tour (`startTour`, both app.js files) lights one call-screen button
  at a time (talk, talk modes, Ping, Morse, + Person, Relink, Settings,
  End) with a line each, Back / Next, a progress bar and ×; How to has
  "Show me around the call screen". Wi-Fi 0.72 / 5G 0.18.

## Snug call screen

**Snug call screen (Wi-Fi 0.74, 5G 0.20).** The owner wants no empty
space on the call screen:
- One black header (`.bar` is #000). `MainActivity` asks for no title bar
  (`FEATURE_NO_TITLE`, action bar hidden; `styles.xml` `windowNoTitle`,
  black status bar): Android was showing a black "Girgir" title band above
  the page. The WebView cache clean-up after an update now deletes the
  cache folders instead of creating a WebView before `onCreate`.
- In a call the header's ? is hidden; `#btnHelpCall` (`.corner-q`) sits on
  the Ping button's bottom-right corner.
- `.modes` is hidden; the talk mode is a dial (`#modeDial`, `updateDial()`,
  tap = Hold → Latch → Open) above the voice button, left of the talk
  button. `setMode` still drives the hidden `.mode` buttons.
- People (`#groupRow` inside `.people-box`): sizes by count
  (`data-size` xl ≤2, l ≤4, m ≤10, s above; 20 fit in 186 px, more scroll
  inside). × only on xl/l circles or in the list. `#btnPeopleView`
  switches to a list (`as-list`; status from CSS: you, linked, talking,
  away), kept in `girgir-people-view` (in `SHARED_KEEP_KEYS`). *(Hidden
  since 0.92: circles only.)*
- Morse in a call: `openCallKeyer` sets `#viewLive.morse-on`, which hides
  the readout, meters, strip, NET and the console, and shows the people as
  one strip, so who is talking, the messages and the key are seen at once.
  Keyer: `.kx-keyrow` = ⌫ · key (`· tap / – hold`) · ➤ (send, fills during
  the word gap); a ? on the key opens "How keying works" as a card
  (`.kx-howsheet`, closed by back); 🗑 Clear (`.kx-clear`, two taps) sits on
  the message box (`.kx-phrase-wrap`). No "tap the key to start" or "Start
  with a dot or a dash".

## Call bar middle button, network badge

**Call bar middle button, network badge (Wi-Fi 0.75, 5G 0.21).**
- The call bar is End · + Person · (middle button) · lever · Settings. The
  middle button (`#barMain`, raised circle) is the Morse key on the voice
  screen (`callKeyer.keyDown/keyUp`; what is being keyed shows above it in
  `#barMini` with ⌫ and ➤) and the talk button on the Morse screen
  (`talkDown`/`talkRelease`, shared with `#talkBtn`; follows the dial).
  Swiping it up (40 px) switches screens (`switchCallScreen`): the press is
  cancelled (`keyCancel`, no dot), and a word being keyed carries on
  (`settle`). The lever (`#btnMorse`, a stick in a slot with an arrow up,
  labelled with where a swipe goes: Morse / Voice) is the hint and switches
  too. On the Morse screen the message box takes the room that is left.
- The ? on Ping and on the Morse key sits just outside the button's corner
  (26 px), not on it. In the people list the first row leaves room for the
  ☰ toggle; the others run full width.
- The 5G page's header badge (`.brand .g5`) shows the network in use, as
  the status bar would: Wi-Fi, 5G, 4G+, 4G, 3G, 2G, DATA, OFFLINE.
  `NetPlugin` (`Capacitor.Plugins.Net`, Android): the default network's
  transport (ConnectivityManager callback) and, for mobile data,
  `TelephonyDisplayInfo` (Android 12+, no permission; NR or an NR override
  = 5G, LTE with carrier aggregation = 4G+). Event-driven, no polling. In a
  browser only `navigator.connection.type` (Wi-Fi or DATA); unknown = no
  badge. iOS has no `Net` plugin yet (no badge in the iOS app).

## Tuner dots, quiet updates, bubble only when linked

**Tuner dots, quiet updates, bubble only when linked (Wi-Fi 0.76, 5G 0.22).**
- The voice (tuner) button has a dot per voice under it (`.vdots`), the
  current one lit amber.
- Updates are never a card any more (owner: "persistent annoying pop up
  messages"): one small button beside the version at the bottom of the
  start screen (`#verUp`, next to `#verFoot`, now a span). Website: "Update
  to 0.NN" (`verUpShow`; `#updateBar` is never shown). App (`native.js`
  `showBar(text, onTap, why)` now drives `#verUp`): "Update to build N",
  then "Installing… confirm on screen", "Allow installs, then tap here",
  or after a refusal "Blocked · download it" / "Not installed · download
  it" (opens the release; Android's reason in the button's title and in
  `girgir-update-last`). A cancelled install offers the update again.
- The floating talk button shows only while someone else is linked (owner:
  not for an empty channel). Pages send `girgir:linked` {on}
  (`tellLinked`: `primaryUp() || joinedExtras().length`, checked every 2 s
  while a channel is up); `native.js` passes it to `Ptt.setActive` (the
  channel itself no longer does) and asks about the bubble only then.
  `PttPlugin.followBubble`: shown when Girgir is off screen AND active AND
  on AND allowed, and not dropped on ✕ (`dismissed`, reset when Girgir is
  back on screen); it appears or goes by itself when a link comes or goes
  while Girgir is in the background.

## Morse screen fits, groups in colour

**Morse screen fits, groups in colour (Wi-Fi 0.82, 5G 0.28).** On the
owner's phone (about 410 × 786) the Morse screen scrolled: the key hid
behind the call bar and the household pill wrapped the header onto two
lines. Now `#viewLive.morse-on` is tightened (smaller people, a message box
of at least 58 px that takes the room left, a 112 px key, 54 px ⌫ / ➤),
the guide keeps its 152 px (all 26 letters at once), and `.bar .pill`
never wraps. Measured with no scrolling at 410 × 786 and 360 × 690. Morse
groups are coloured everywhere: numbers green, symbols yellow (`g-numbers`,
`g-punctuation` on the chart's cells and filter buttons, the guide's chips
and its 123 / .,? buttons); letters unchanged.

## Dial, ?, message box, round middle button

**Dial, ?, message box, round middle button (Wi-Fi 0.83, 5G 0.29).** The
dial has no words under the knob (`.dial-name` hidden; PTT / FREE above),
a 3D knob (lit top left, rim, shadow) and a bold 6 px pointer. The ? sits
low in the gap between a button and its neighbour, the same on both
screens: under Ping towards the talk button, under the key towards send.
The voice screen's message box sits close under the buttons with its empty
note centred. The middle button is a true 74 px circle (the bar's middle
column is 84 px; on the owner's phone it came out oval).

## The stage

**The stage (Wi-Fi 0.86, 5G 0.32).** The owner's idea: one panel between
the talk button and the bar that changes with what is happening. `#stage`
(stage section in both `app.js`, `stg`) has tabs Voices · Morse · Clips ·
Music and a Share button, and switches by itself (`stageShow(tab, true)`;
a tab tapped by hand stays 15 s, `STAGE_PIN_MS`):
- **Voices** (`stageVoiceFrame`): the talker's sound as a 3D ridge, 32
  pitch bands (80 Hz-5 kHz) by 22 steps back in time, amber for you, teal
  for others, from `micAnalyser` / `remoteAnalyser` / `x.an`. Draws only
  while someone talks and 1.5 s after (battery).
- **Morse**: the message box (`#callPhrase` lives in this pane; on the
  Morse screen the stage is only this box, filling the room).
- **Clips**: the replays as sound waves (`clipPeaks` decodes the clip; the
  bars light up as it plays) and shared locations ("Open in Maps").
- **Music**: Ping instrument notes as dots on six lines scrolling over
  8 s (`stageNote`, from `playInstrument(kind, n, who, me)`), with *Play
  back* (the last run, notes under 4 s apart; here only) and *Clear*.
- **Share** (`#shareSheet`): **Location** works now: `geolocation` →
  `{t: 'loc', lat, lng, acc}` to everyone (relayed in hub mode), shown in
  Clips with a Google Maps link that opens the maps app. The Android app
  asks for location (manifest: ACCESS_COARSE/FINE_LOCATION, asked only when
  sharing). **iOS app: needs `NSLocationWhenInUseUsageDescription` in
  `ios/App/App/Info.plist`** (Mac session). Live location, photo, video,
  file, voice note and contact show greyed with "soon" (planned features).

## Snug and firm, voice strength, slow-mo, group cards

**Snug and firm, voice strength, slow-mo, group cards (Wi-Fi 0.91, 5G 0.38).**
From the owner's screen recording (S23 Ultra, about 412 × 800):
- **The cut-off right side:** `body` is a grid, and its one column took the
  header's width (back, brand, badge, bars, group pill, Relink, ?), about
  445 px on a 412 px screen, so every screen was wider than the phone and
  slid around. Now `body { grid-template-columns: minmax(0, 1fr) }`,
  `html` hides overflow, the header's parts may shrink, and the signal bars
  show only on the start screen (`body[data-view]`, set by `show()`).
  Check new header items at 360 px wide.
- The call screen (`#viewLive:not(.morse-on)`) never scrolls: everything
  keeps its size and Pulse (`.stage`, `flex: 1 1 0`) takes the height
  left, its open tab filling it. The status line ("QUIET", "YOU'RE LIVE")
  is hidden (circles and the talk button show it); replay chips float at
  the top so nothing jumps *(since 0.92 they take the link line's place)*. Measured with no overflow at 412 × 800,
  412 × 760, 360 × 690, Morse screen too.
- Ping is 84 px; ⏺ and ♫ moved out of `.ping-wrap` into `.ping-tools`
  under it (38 px each). *(Since 0.92 Ping is a full-height pad, ♫ sits
  beside the talk button and REC above the dial.)*
- `holdPick(btn, opts)` (both `app.js`): a tap does `opts.tap`; holding
  330 ms, or sliding 16 px, opens `.hold-pick` (a strip of choices above the
  button); slide onto one and let go to pick; let go without one and it
  stays for a tap. Voice button: tap = next voice (`cycleVoice`, no
  toast), hold = voices. ♫: tap = the instruments card (`#voiceSheet`, now
  instruments only), hold = instruments. Back closes the strip.
- Voice strength: `buildVoice(ctx, id, k)`, k 0-1 from `voiceAmt(id)`
  (`girgir-voice-amt`, per voice, in `SHARED_KEEP_KEYS`; 0.5 = the old
  sound). Each voice maps k onto a moderate range (shift amounts, mix,
  grit, echo); batman and slow-mo trims compensate so a voice-like sweep
  stays within about −4 to +6 dB of the straight voice at every k. The
  ring (`.vring`, SVG, 270° arc, drag on `.vr-hit`; hidden for the
  straight voice) rebuilds the voice at most every 220 ms while dragged.
- New voice `slowmo` 🐢: shifter −(0.22+0.2k), lowpass, a two-tap echo
  trail with feedback. 9 voices.
- Toasts dropped where the screen already shows it: ping delivered, alarm
  sent, connected, joined, PTT/Hands-free, Plays through, mic/speaker on
  or off, voice and instrument picks, playing notes, location sent,
  recording, cleared phrase, a group's via. A plain incoming ping has no
  toast (sound, vibration and the circle's nudge); urgent and alarm do.
- Group card (`#groupSheet`, `openGroupSheet`, 5G page): ⋯ or the group's
  picture. Rename (new `nameAt`, so it reaches everyone through `here`;
  sent at once with `houseHere()` if that group is in a call), a picture
  (`g.icon`, `GROUP_ICONS`) and colour (`g.color`, `GROUP_COLORS`) kept on
  this phone only, Leave. The No internet screen's list shows them too.
  Tested: renamed to Home, linked again, the other phone took the name.

## The call screen uses the whole height

**The call screen uses the whole height (Wi-Fi 0.93, 5G 0.40).** On the
owner's S23 Ultra (build 85) Pulse was only ~105 px tall with ~60 px empty
above the call bar, and the Morse screen had the same gap. The app draws
edge to edge (the WebView runs under the status and navigation bars), so
`body`'s safe-area padding already keeps the page clear of the navigation
bar; `.view.live`'s bottom padding added `env(safe-area-inset-bottom)`
again. Now `.view.live { padding-bottom: 100px }` (the bar, its raised
middle button and air; the fixed `.callbar` and `.bar-mini` still add the
inset themselves, being placed against the viewport). The empty
`.readout` (only `#liveBanner` lives there now) no longer takes a flex gap.
Test with the insets simulated: `body{padding-bottom:48px;padding-top:36px}
.callbar{padding-bottom:56px}` at 411 × 876 gives the phone's 735 px view;
Pulse 225 px.

## Steady sizes, Share, group card, slow-mo, recorder

**Steady sizes, Share, group card, slow-mo, recorder (Wi-Fi 0.94, 5G 0.41).**
From the owner's list of 1 December:
- **Sizes** (end of `styles.css` and `cell.css`, "Call screen sizes"): the
  circles are one non-wrapping row, 78 px tall, 46 px circles, the same on
  the voice and Morse screens (scrolls sideways when full); badges that
  crowded them (status, ×, talk mode) are hidden. Pulse takes the rest.
  Measured: Pulse 259 px at 412 × 800, 158 at 360 × 690, 251 on the
  owner's simulated phone; no scrolling or sideways overflow.
- **Typing in chat** (`chatKb`, focus on `#chatIn`): `body.typing` hides the
  console, link line, replay row and the bar; `--kb` pads for a keyboard
  that covers the page instead of shrinking it (`visualViewport`).
- **Landscape** (`orientation: landscape` and `max-height: 560px`):
  `#viewLive` is a two-column grid: circles, link line and the console
  (`zoom: 0.72`) left, Pulse right; on the Morse screen the key (`zoom:
  0.74`) left, circles and the message box right. The web manifests say
  `"orientation": "any"`; Android follows the phone; iOS already allowed it.
- **Share** (`#btnAdd`, now labelled Share) opens `#shareSheet`, whose first
  button `#shareInvite` is "Invite to <group>" (opens the group card), or
  "Invite someone" / "Add a person" (the old `addPerson`). Pulse's own
  Share button is gone.
- **Group card from the header**: the pill opens `openGroupSheet` for the
  group in use (`.pill.tappable`, ▾). The card has a QR code (`#grpQR`),
  Send invite, Copy link, and a note (`g.desc`, `g.descAt`, 200
  characters) sent with `here` (`desc`, `descAt`; newest wins), like the
  name. No admin yet: anyone can edit it.
- **Instrument button** (`#btnPingKinds`, 44 px) shows the instrument (🎵
  for plain Ping) with a ▾; tap = the list card (closes on a pick), hold
  and slide = the strip, as before.
- **Voice strength**: pressing the ring opens `.vr-pop`, a wide slider
  above the button; the value follows the finger's sideways movement from
  where it started (no jump), the voice is rebuilt only on release
  (`commit`), the pop closes 2.5 s later, by a tap elsewhere or by Back.
- **Slow-mo for real**: `buildVoice('slowmo')` is a delay whose length grows
  at (1 − speed) s per second while talking in PTT (speed 0.7 − 0.4k, 0.5
  in the middle), so the voice goes out at half speed (and an octave lower,
  like tape). `gateOut(on)` (called from `setLive`) keeps the outgoing
  track / hub gain open after release for talked × (1/speed − 1) seconds,
  then resets the delay. Hands-free: speed 1. Tested: 3 s of talk still
  heard 1.8 s after release, silent at 4.3 s.
- **Recorder**: `recPause` (MediaRecorder pause/resume; `recElapsed` leaves
  pauses out); while recording `#recDeck` covers all of Pulse: blinking
  light, time, a wave from an analyser on the recording graph, Pause and
  Stop.
- **Vibration**: five steps on a slider (`#vibeChips` now holds an
  `input.slick`): off, light (new), gentle, strong, max.
- **Songs**: `SONGS_READY = true`; added Old MacDonald, London Bridge, Hot
  Cross Buns (traditional).
- **Android**: Back with no channel up calls `App.exitApp` (frees the
  microphone); otherwise as before. The bubble: `native.js` sends
  `setActive false` when a page opens and on `pagehide`, and
  `MainActivity.onDestroy` (finishing) calls `PttPlugin.appGone`, so it
  cannot stay up for a call whose page is gone.
- **Start screens line up** (end of both CSS files, "The start screens line
  up"): top-aligned, fixed sizes for the mode buttons (96 px), title (36),
  two lines of text, the two big buttons (72), then groups and the rest;
  measured identical on both pages at 412 and 360 wide. The iPad two-column
  layout is untouched.
- **Testing note:** Playwright contexts need `serviceWorkers: 'block'`, or
  a second visit serves `app.js` from the offline cache and the `__t` hook
  is missing.

## More room for Pulse, compact chat, received photos kept

**More room for Pulse, compact chat, received photos kept (Wi-Fi 0.98, 5G
0.45).** From the owner's S23 screenshots on build 91 (Hands-free, chat):
- `#viewLive .readout` (only `#liveBanner`, "MIC LIVE") is never shown:
  it took ~50 px in Hands-free. Live shows on the chip, the talk button,
  the own circle and the header dot.
- The 0.92 rule `#viewLive:has(.replay-row .replay-chip:not([hidden]))
  .linkline { display: none }` hid the link line (and the chip) whenever a
  replay existed; overridden to `display: flex` (the replay row is hidden
  since 0.97).
- Chat (`renderChat`): `.st-msg` is inline (name, text, `time.st-time`
  "HH:MM", or "d/m HH:MM" if not today, from `chatClock`); media and
  location rows are slim (22 px icon, 26 px buttons) with the time; rows
  are `flex: none` so a full chat scrolls instead of squashing them.
- Received photos/videos: on the owner's phone Meow's photos showed "Did
  not arrive". In the app the Saver path kept no copy, so any Saver error
  (start/append/finish) lost the file. Now `takeFile` keeps the base64
  parts too (up to `FT_KEEP_MAX`, 25 MB), and on a Saver failure
  `mediaSaveAgain` retries in one go from the copy; still failing →
  state `notsaved` ("Not saved", Open, Retry; the error in the button's
  title and in Sound's last event via `soundLog`). The cause of the
  original Saver failure is not known yet: ask the owner for Sound's
  health line after it happens.
- **Photos from Safari (iPhone) never arrived** (Android → Safari did):
  `FT_CHUNK` was 48 KB, about 65.6 KB once base64 in JSON, and Safari's
  data channel `send` throws at 64 KB; the throw was swallowed, so only
  `fstart`/`fend` arrived. Now `FT_CHUNK` is 16 KB, `sendCtl`/`sendTo`
  return whether they sent and `sendAll` how many links took it,
  `sendMedia` marks the item failed when a piece reaches nobody, and
  `takeFile` treats `got < size` at `fend` as failed (incomplete). Tested
  with a send patched to throw at 64 KB (Safari's behaviour): 900 KB
  arrived whole. `heicToJpeg` turns a HEIC pick into JPEG (canvas) before
  sending. Rule: keep data-channel messages under 64 KB.
- **Pulse big** (`pulseBig`, `setPulseBig`, `#btnPulseSize` ⤢/⤡ at the end
  of `.stage-tabs`): `#viewLive.pulse-big` hides the console; Pulse takes
  the room (251 → 493 px on the owner's phone). `morseScreen()` is true
  while big, so the middle button talks; a swipe up on it makes Pulse
  normal (instead of the Morse screen). Landscape: the columns become
  0.55 / 1.45. Not kept between calls; hidden on the Morse screen.

## Share and Settings: one picker; the bar never moves; real claps

- **Share and Settings: one picker; the bar never moves; real claps (owner,
  27 December; released in 1.16 / 0.63; both pages).**
  - `pickBind` / `pickOpen(which)` / `pickPage` / `pickBody` replace the
    fusen tabs and the Share key's sheet (older notes here about "fusen",
    `FUSEN`, `fusenOpen`, a tap that differs from a hold are out of date).
    Pressing the key opens a card of tiles at once; lift and tap, or slide
    onto a tile and let go. Tiles: `PICK_SHARE`, `PICK_SET` (`act` = does it
    at once, else a page). Voice effects have their own tile, All settings
    too. The dimming has a hole for the bar (`clip-path`), so Talk works with
    the card open and closes it. `.big` when the bar is 440 px or wider.
  - Morse used to hide the line under the bar and shrink the bar on phones,
    so it dropped 26 px. Now the same place in every mode (1 px on
    foldables). On its side, Morse's message box is above the bar (it was
    behind the keys). Keep it so: measure `#cdBar` in all five modes.
  - Claps: `clapOne` (four skin contacts, the air between the palms, the
    fingers), `clapPerson`, `clapRoom` (eight delays), `clapCrowd` (each
    person at their own pace; also the Applause fun sound). No recordings.
  - Owner asked for more games: suggested Guess the sound, Copy the beat, Hot
    potato, Who said it?; waiting for their pick.

## Usability pass

- **Usability pass (24 December; branch `ui/anti-slop-cleanup`, not
  released).** Checked in Chrome (two linked phones, 411 / 360 / 320), iPhone
  Safari and Android Chrome in the simulators, not in the apps.
  - A new group's card sends the invite itself (`groupReadyAsk`, 30 s, goes
    when someone links); alone in a call the status says "Waiting for someone
    to join" (`cleanInfo`, `linkedTold`).
  - The start screen puts people first: with a notice up, the Offline strip
    and the version line hide (unless an update waits), and the install
    notice is one row; the beginner's line hides once there are friends or
    groups. In a browser the lists had been squeezed to 0-56 px.
  - Text: `--dim` and `--muted` are lighter for contrast; names, TALK and the
    start tools are 12 px, Settings tabs 11; header buttons 40 px.
  - The Android tools on the Mac are in
    `/opt/homebrew/share/android-commandlinetools` (emulator `Phone`), no
    longer `~/Library/Android/sdk`. Test each build on a new localhost port:
    the service worker keeps serving the old files on the same one.

## The new call bar

- **The new call bar (owner, 27 December; both pages; not released).** Replaces
  the engraved dial, half ring and mode marks: older notes about `ringOpen`,
  `dialPick`, `arcAim`, `MODE_ICONS`, `notchKeys` and `.cd-marks` are out of
  date. From the playground `prototypes/bar/`.
  - Keys: End, Share, middle, Settings, Talk. **Every key keeps one job on every
    screen; only the middle one changes** (owner). Middle (`BAR_CENTRE`): Text,
    Games, Call, Music, Morse: hold and slide, or tap then tap (`arcOpen`, `.bar-pick`, a
    `holdPanel`); "All tools" is above the cards. Swipe left or right = next,
    down = effects in Call.
  - **Talk** only talks, and the phone key goes back or hangs up: see "One job a
    key" below. Morse is keyed on its own key, never on Talk.
  - Two looks: bold colour + hand of cards (default), or Settings, Tools, "Call
    bar as a reel" (`#togBarReel`, `girgir-bar-reel`): dark bar, light line, reel.
    `--mc` on `#cdBar` is the mode's colour. All its CSS is one block at the end
    of `styles.css` / `cell.css`.
  - Movement (`barAnim`, `modeEnter`) is skipped with reduced motion, the
    battery saver, and automatic screen changes.
  - Tested in Chrome with two linked phones and touch: every gesture, both
    looks, left-handed, typing, 411, 360, 320, landscape, foldable. The Morse
    screen scrolls 12 px at 320 x 568. In iPhone Safari (simulator): the look,
    hold and slide, and the Talk swipe. A slow phone can skip the finger's
    moves, so the lift itself decides swipe or tap. Not in the Android
    emulator, the apps, or on a real phone.

## Quick huddle

- **Quick huddle (owner, 5 December; a TEST, Internet page only, not
  released; tested in Chrome, not on a phone).** A plain-JS take on Bencho's
  Huddle block (bencho.dev, MIT free block; React + framer-motion there, so
  Girgir has its own). A card under the two big buttons on the Internet start
  screen for the group or friend used last (`hudRender`, called from
  `updateHouseUi`; `hudMake`; section `huddle:start`/`huddle:end` in
  `cell/app.js`, CSS at the end of `cell/cell.css`, `#huddleBox` in
  `cell/index.html`). **Off unless `?huddle=1` is in the page address**
  (`girgir5g-huddle`, `?huddle=0` clears it), so the family's phones see
  nothing. Join huddle pops "You" in, the others shuffle over (FLIP + a
  precomputed spring), then `groupUse` links up 520 ms later; Leave = `hangUp`;
  coming back to the start screen mid-call or after End syncs the card with
  no animation (`api.sync`). No talking wave on purpose (nothing real to
  show on the start screen). Known: the card takes ~180 px, so the groups
  list squeezes (it scrolls inside, as designed); the mute key is a look
  only. Standalone demo with a fake talking rhythm: `prototypes/huddle/`.
  Next if kept: where on the call screen circles could pop in and out the
  same way (`renderGroup` clears the row; keep rects by id, then FLIP).

## The call bar's next look: `prototypes/bar/`

- **The call bar's next look: `prototypes/bar/`** (playground, not built):
  the owner likes Bold colour + Hand of cards and Light line + Reel. Rules
  from the owner: bottom keys never change job except the middle one; Talk
  always talks (a swipe on it moves between Call, Text and Morse); Morse is
  keyed on its own key. The interpreter is out of `CMODES`, waiting for Jisr.

## Pulse as a gadget: scrapped

- **Pulse as a gadget: scrapped** by the owner (the Pocket / Wheel / Board
  prototypes). Instead the call bar became part of Pulse (0.99 / 0.46,
  below): keep the current look and build on it.

## One job a key

- **One job a key (owner, 28 December, from a recording on the S23; both pages;
  released in 1.17 / 0.64).** The owner found Talk (hold + tap + flick) confusing, wanted
  no line of text explaining it, wanted "Back to call" off the screens, and the
  Morse page to stop sliding.
  - **Phone key** (`#cdEnd`, section "End: back to the call, or hang up"): off
    the call screen a tap goes back (`endBack`; mint, with the call's time;
    `endHome` says where to). Hanging up is always a slide: hold 320 ms, or
    slide at once, and a short pill (`END_W` 264, about 170 px of slide; the
    owner found the whole bar's width too long, "like iPhone / Android") grows
    from the key over a blurred screen (`endSlide`, `.end-ui`), the words inside
    it, a round X beside it. Reaching the end hangs up at once; let go sooner =
    it springs back, the call goes on; a flick over in under 250 ms never hangs
    up. At the call
    already (no phone screen), a tap opens the same pill. Mirrored left-handed.
    The `#phoneBack` pill is gone. The phone screen's own red End is one tap.
    Trap met: a finger that lifts also *clicks* what is under it by then (the
    red phone): `endLast` ignores clicks within 700 ms of a touch.
  - **Talk** only talks and says what to do on itself: "Hold to talk",
    "Talking", tapped "Tap to stop" (hands-free), muted "Tap to unmute" (a hold
    talks for as long as it is held, then mutes again). A finger brushing past
    over 24 px is not a tap. No flick, no pips, no `#cdHint` line: **no
    instruction text under the bar** (owner).
  - **Every screen is on the middle button**, Call in the middle; the cards
    narrow to fit (`--cw`).
  - **No call screen scrolls** (`#viewLive.clean` hides overflow); `morseFit`
    shrinks the key if it does not fit. The tuning cards scroll inside.
  - Tested in Chrome on both pages, eight sizes and with the phone's larger text
    (touch, keyboard, left-handed), a real two-phone call (heard only when held
    or on; half a slide keeps it; a full one ends it on both), iPhone Safari in
    the simulator. Not on a real phone. On a wide foldable (720 x 860) the bar
    sits 1 px higher on Morse.

## Call screen, step 1 built: the channel band

- **Call screen, step 1 built: the channel band (both pages; released in 1.02).** On
  the voice screen there is no top bar (`body[data-view="live"]:has(#viewLive:
  not(.morse-on)) > .bar` hidden; the Morse screen keeps it for keying help).
  `.people-box` is the band: `.band-bg` (waves `i` ×3, sweep `b`, texture
  `::before` by `data-tex` grid / dots / lines / plain), `#chanTab` on its top
  edge (`#chanName`, `#chanSub`). `paintBand()` runs from every `setPill` and
  each `renderGroup`: name (group name, the friend's name, else CHANNEL), sub
  (GROUP · N / 1-ON-1 / LINKED, plus the network badge; not linked: the pill's
  word, e.g. WAITING, RELINKING), colours `--bc1`/`--bc2` from the group's
  card colour (`BAND_PAIRS`, `BAND_OF_COLOR` also maps the old colours;
  default teal, friends amber), `.band-off` when not linked (grey, dashed,
  still). Waves are slow and faint, livelier while anyone talks (CSS
  `:has(.pp.talking)`); none with the battery saver or reduced motion. Tab tap:
  the group card (`openGroupSheet`), else Relink, else call help. Group card:
  the band's palette as two-tone swatches (`GROUP_COLORS` replaced), Texture
  (`grpTex`, `GROUP_TEX`, saved as `g.tex`, phone only), and "🔄 Relink now"
  (`#btnGrpRelink`, only in a call with that group). Tested with two phones at
  412 × 800 and 360 × 690: no bar, no scrolling or overflow, talking → livelier
  waves, violet + dots from the card, alone → still and grey; No internet page
  shows CHANNEL · WAITING / LINKED.

## Call screen, step 2 built: the call bar

- **Call screen, step 2 built: the call bar (both pages; released in 1.03).** The clean
  screen's PTT | HANDS-FREE toggle, talk bar, Mute · End · Speaker and arrow are
  gone (markup removed; old CSS hidden). `#cdBar`: End (`#cdEnd`, far left) ·
  Share (`#cdShare` → `#btnAdd`) · centre (`#cdNav` with seven coloured marks;
  for now a tap or a swipe up on the deck = every tool, `setClean(false)`) ·
  Settings (`#cdSet`: tap = Settings, hold = the "Plays through" strip from
  `#outChips`, or Sound) · TALK (`#cdTalk`, far right: hold 180 ms = talk
  (`talkDown`/`talkRelease`), a short tap toggles hands-free with `setMode`;
  shows TALK / LIVE / MUTED). Hands-free muting is a tap on TALK. Settings →
  ✋ Left-handed (`#togLefty`, `girgir-lefty` in `SHARED_KEEP_KEYS`,
  `body.lefty` mirrors the bar). `#cdHint` says what TALK does. Below 340 px
  wide the keys shrink. Tested with two phones: held TALK heard, tap →
  hands-free heard, tap back, Share, Settings, left-handed order, centre → all
  tools, End; no overflow at 412, 360, 320 wide and 844 × 390.
  Fixed with it: the clean screen's flag `cleanOn` clashed with the noise
  cleaner's (see Lessons); now `cleanScreen`.

## Call screen, step 3 built: the centre button's modes

- **Call screen, step 3 built: the centre button's modes (both pages; released in 1.03).**
  `CMODES` (interp, fx, chat "Text", call, games, music, morse; colour, rank),
  `cleanMode`, `setCleanMode(id, why)`, `paintMode()` (the centre's `--mc`
  colour, label, the `.on` mark, `#viewLive[data-cmode]`). On the calm screen
  `stageShow` no longer forces the voice pane: each mode shows its pane (new
  panes `fx` = voice chips, `fxPaint`; `interp` = "coming soon"); Morse opens
  the Morse screen (`openCallKeyer`). `bindModes`: hold 330 ms on `#cdNav` =
  `arcOpen()` (a fixed `.mode-arc` overlay, items on an ellipse high above the
  bar, sized by rank and screen width, "ALL TOOLS" above; registered as
  `holdPanel`, so Back and `setClean` close it); slide and let go picks
  (`elementFromPoint`, buzz per item), let go on nothing leaves it for a tap;
  tap = toggle the arc; swipe ← → = next mode (Morse skipped), ↓ = Call,
  ↑ = arc. A swipe up elsewhere on the deck still opens every tool. Settings
  → 🧭 Follow what I do (`#togFollow`, `girgir-follow`, default on, in
  `SHARED_KEEP_KEYS`): automatic `stageShow(tab, true)` switches move the mode
  (a hand-picked mode still holds 15 s, `STAGE_PIN_MS`); off: never. Tested
  with two phones: tap/outside, hold-slide to Games, swipes, a message → Text
  (follow on) / stays (off), Morse → Morse screen; no overflow at 412, 360,
  320 wide, the arc inside the screen. Step 4 next: each mode's own screen
  (Text search and the keyboard strip, the games pad, Music pad, Effects EQ,
  the interpreter).

## Call screen, step 4 built: each mode's own screen

- **Call screen, step 4 built: each mode's own screen (both pages; released in 1.03).**
  Text: `#chatHead` = 🔍 `#chatFind` (owner: the search stays hidden until
  pressed) that opens `#chatQ` over the filter chips; `chatQuery` filters
  `renderChat` (text, name, kind); emptied and left, it closes. While typing
  on the calm screen (`body.typing`) the bar is a slim strip End · Done
  (`#cdDone`, blurs the box) · TALK above the keyboard. Music: `#musicInsts`
  (instrument chips, `musicInsts()`, drawn after load since `PING_KINDS` is
  defined later) and `#musicPad` (six notes, higher = higher, `padStrike` /
  `padRelease`; plain Ping becomes piano). Effects: the voices plus a
  Strength slider (`setVoiceAmt` then `setVoice`). Games: CSS only, the BUZZ
  button a big square and the four answers a coloured 2 × 2 pad. On the calm
  screen notices (`.toast`) sit under the band, not over the bar. Interpreter
  is still "coming soon". Tested with two phones.

## The call bar everywhere, the arc as lines

- **The call bar everywhere, the arc as lines (owner, 2 December; released
  in 1.05):** on the phone a quick TAP on the centre button opened the
  arc and closed it at once (the finger's click landed on the arc's backdrop),
  so from Morse there seemed to be no way out; a hold worked, and mouse tests
  passed. Now the backdrop ignores clicks for 450 ms after opening (test with
  `hasTouch`/`isMobile` and CDP `Input.dispatchTouchEvent`, not the mouse).
  `#cleanDeck` is never hidden: on all the tools (`#viewLive:not(.clean)`) it
  is only the bar, fixed at the bottom; the old `.callbar` / `.bar-mini` are
  hidden everywhere. There the centre says TOOLS (`.cd-nav.tools`), the arc's
  top button says CALL SCREEN, and picking a mode returns to the call screen
  (`setCleanMode` calls `setClean(true)` unless `why` is 'auto').
  `openCallKeyer(true)` always sets `cleanMode` 'morse'. Centre button: the
  word over a slim colour bar (`.cd-core`), no square. Arc: the marks grow
  into lines (`.ma-ray`, the marks' angles −76° + 25.3° × i, length by rank
  128/112/98/86 × width/412) with the word above each end (`.ma-it` holds only
  a span), the centre button redrawn on top (`.ma-hub`), a dark blurred
  backdrop; a held finger picks by direction (`arcAim`: nearest line within
  14°, once 40 px off the button), or on a word. Tested with touch: tap opens
  it on Call and Morse, hold-slide from Morse to Text, all the tools → Morse,
  Back; no overlap or overflow at 412, 360, 320 wide.

## Effects under Call, lines with a flat end

- **Effects under Call, lines with a flat end (owner, 2 December, after 1.05;
  not released):** FX is no longer a mode (`CMODES` has six: interp, chat,
  call, games, music, morse; the marks round the centre are drawn from
  `CMODES` with `--st` = 152° / (n − 1)). In Call, a swipe down on the centre
  button or on the call picture opens the effects (`fxToggle`, `fxOpen`; the
  centre says FX in orange); swipe up, a swipe down on the centre again, Back,
  or any other mode closes them. `stageShow` on the call screen now lets the
  'fx' pane through when not automatic (it turned every non-mode tab into the
  voice pane). The call picture has `touch-action: none` in Call (the canvas
  sent pointercancel otherwise). **Why FX "did nothing":** `fxCheck` pauses
  effects silently (battery saver after 10 minutes in a call, ≤ 20% battery,
  a busy phone, a weak link), and the call screen hid the voice button's
  pause mark; now the FX pane says "Paused (reason)" with **Use anyway**
  (`fxForce`, for this call; not for the new voice engine). Arc: each line
  ends at the middle of a short flat bar under its word (`.ma-it` anchored at
  its bottom centre, `translate(-50%, -100%)`, span then `i`). Tested with
  touch: swipe down on the centre and the picture, swipe up, Back, a voice
  picked, the paused note and Use anyway, the arc's six words with no overlap
  at 412 and 360 wide, Morse in and out.

## Dial B, Settings ring, notched keys, invite App Links

- **Dial B, Settings ring, notched keys, invite App Links (owner, 2 December;
  not released; compiles).**

## Nothing selects text on a long press

- Nothing selects text on a long press (`body` user-select none; inputs and
  chat messages `.st-msg` still can): held buttons brought up the phone's
  text cursor and magnifier.

## The centre button's ring is the prototype's "B Half ring"

- The centre button's ring is the prototype's "B Half ring"
  (`ringOpen(o)`, SVG slices `.ma-sl` hugging the button, -162° to -18°;
  `arcAim` picks the slice under the finger or by direction once 22 px
  off the centre; `dialPick`, `ringHot`). The mode you are on is left out
  (Call stays while the effects are open); all six on the full tools.

## Settings had a half ring of its own for a few hours

- Settings had a half ring of its own for a few hours (replaced by the
  fusen, below). Buttons that are held need `touch-action: none`, or the
  hold becomes a scroll.

## Share and Settings

- Share and Settings (54 px) hug the centre (its wrap has -10 px margins)
  with a round cut where it sits: a CSS mask centred on the centre button
  (`notchKeys()` sets `--bx/--by/--br/--ix`; ResizeObserver and
  `paintLefty`). End and TALK keep the ends (`margin: auto`).

## Name clash learnt

- **Name clash learnt:** `ringPick(key, id)` is the friend-call menu; the
  dial's is `dialPick`.

## Slices have round corners

- Slices have round corners (`sector`, corner 7 px) and an icon inside
  (`MODE_ICONS` for the modes); the word rides OUTSIDE the rim on a curve
  (`textPath` on an invisible `.ma-rim` arc), as words squeezed inside
  the slices looked wrong to the owner. Ring depth 58 px.

## Slim timed cards on phones

- Slim timed cards on phones (≤ 440 px) put their buttons under the text
  (a long "Save Bob as a friend?" was one word a line at 320 px).

## Settings is a fusen menu

- **Settings is a fusen menu (owner picked A of
  https://claude.ai/artifact/E6j2iysYhCtNDuKNFFpnLa; replaces the Settings
  half ring):** hold Settings (`fusenBind`) → index tabs from the screen's
  edge (left edge when left-handed), LOW, starting 8 px above the bar
  (owner: keep it within the thumb's reach): OUTPUT, MIC, VOLUME, TONES,
  ALERTS (`FUSEN`). Slide up about 30 px a tab (or onto a tab), let go:
  its page (`fusenPage`, `fusenBody`) opens just above the bar, with small
  tabs in its head to switch. OUTPUT: the "Plays through" chips. MIC: mic
  on/off, Test, and **SOUND FX** (owner: effects under Mic): every voice
  from `VOICES` (`setVoice`), Strength, the paused note. VOLUME: Mic and
  Speaker sliders (they drive `#micLvl` / `#vol`). TONES: the
  ringtone chips (Android; see Ringtones), the ping sounds, Vibrate.
  ALERTS: phone notifications (Android), All settings. Tap = Settings.

## A held finger lifts with a click on the dimmed backdrop: `markUp()`

- A held finger lifts with a click on the dimmed backdrop: `markUp()`
  (in every hold binder) keeps that click from closing a ring or the
  fusen after a long, still hold.

## The browser's invite card has "⬇️ No app yet? Get GirGir for Android"

- The browser's invite card has "⬇️ No app yet? Get GirGir for Android"
  (`#btnGetApp`, the latest release APK).

## App Links

- **App Links (owner's OK, 2 December, the one exception to "only this
  repository"):** the owner's user site `mottozo-gettingthere/
  mottozo-gettingthere.github.io` holds only `.well-known/assetlinks.json`
  (`app.girgir`, release key SHA-256
  `2C:18:7A:38:4C:28:06:D6:AF:F2:AC:BB:F4:E9:DF:1D:D7:C2:81:96:33:41:C7:5A:15:99:7A:D3:14:C8:4E:D7`),
  and an empty `.nojekyll` (made in the browser: the Mac's GitHub key is
  limited to girgir and cannot push there). The
  manifest's https filter has `android:autoVerify="true"`, so phones that
  install a build with it open invite links straight in GirGir. Touch
  nothing else there.

## Smooth sliders, Share fusen, instrument pad

- **Smooth sliders, Share fusen, instrument pad (owner, 2 December; not
  released).** `smoothSlider(label, value, max, onMove, onDone, fmt)`:
  `input.fz-range`, a thick track filled to `--pct` in the page's `--c`, a
  30 px thumb, the value beside it, step 1, a light buzz each quarter.
  Used in the fusen (VOLUME Mic/Speaker live, VIBRATE by name) and
  `strengthSlider()` for the voice effect (MIC page and the FX pane): live
  while dragging, the voice rebuilt at most every 220 ms. The fusen takes a
  list: `fusenOpen(set, btn)`, `fzSet`, `fusenBind(btn, 'share', tap)`
  (the list is looked up when held: `FUSEN_SHARE` / `FUSEN` are defined
  below `bindClean`, so passing them at bind time gave undefined). Hold
  Share: TEXTS · FRIENDS · GROUPS · INVITE · PHOTO (pick / take) · VIDEO
  (pick / record) · PLACE · VOICE NOTE, each a page of big `.fz-go` buttons
  (a tap on Share = the Share sheet). A held finger picks the tab level with it (`(innerHeight -
  y - fusenBase()) / 42`), not by distance slid. Music pad (`#musicPad`):
  drawn as the instrument by `data-kind` (piano keys with black keys,
  guitar strings on a fretboard, marimba bars, trumpet valves, a drum kit
  of hi-hat / snare / bass drum, six clapping hands, cowbells), low notes
  on the left (row-reverse) or at the bottom; each strike re-runs `.hit`
  (string shake, bar bounce, cymbal wobble, bell swing) with a `.mp-spark`
  inside the pad; sliding onto the next zone plays it (strum, glissando).

## New call bar and channel band

- **New call bar and channel band (owner, 2 December; the prototype, now built as steps 1-4 above):**
  https://claude.ai/artifact/BCCqrEiLBuvuonCfjoAts6 . Bar (right-handed): End
  far left · Share · centre mode button · Settings · TALK far right; mirrored by
  Settings → Left-handed. Centre button: hold = an arc of modes (Call in the
  middle and biggest; Text and Games next; Effects & EQ and Music; Interpreter
  and Morse at the ends, smallest), slide and let go to pick, with haptic ticks;
  swipe ← → next mode, ↓ Call, ↑ the arc; at rest small coloured marks round it.
  Text mode: search, filter chips (All · Text · Photos · Videos · Links ·
  Places); while typing the bar becomes a slim strip above the keyboard (End ·
  Done · TALK). Games: game screen over a big square action pad (4-way for
  trivia). Interpreter: heard → shown language, captions, read aloud by the
  phone's voice / a downloaded pack / captions only. "Follow what I do" (auto
  mode switching) lives in Settings, not on the screen. No header in a call: the
  circles sit in one rounded **band** whose name tab rides its top-left edge
  (never over a circle; tap = the channel card: invite, QR, rename, Relink,
  colour, texture). Each channel has its own colour (two stops: Teal, Amber,
  Sky, Violet, Coral, Lime, Rose) and texture (Plain, Grid, Dots, Lines). Live:
  slow faint waves and a light sweep, livelier only while someone talks
  (owner: calm when quiet); not linked: grey, still, dashed edge, "NOT LINKED ·
  RETRYING" in the tab (no extra Relink button: Share and the card have it).

## The call screen today, top to bottom

- **The call screen today, top to bottom:** header (brand, network or
  "Same Wi-Fi" badge, group pill (tap: the group card), Relink, ?) · one
  row of 46 px circles (78 px, the same on the Morse screen) ·
  the link line, or the replay chips in its place · the console (left:
  REC key, PTT/FREE dial, voice button with its strength ring; middle:
  the talk button; right: Ping as a full-height pad shaped like its
  instrument, ♫ beside the talk button) · Pulse (Voices, Morse, Chat,
  Clips, Music) filling the rest · the call bar (End, Share,
  the middle Morse/talk button, Sound, Settings). Landscape: two columns. The Morse screen swaps
  the console and Pulse for the message box and the key.

## Hidden for now, on the owner's word

- **Hidden for now, on the owner's word:** the people list view, Share's
  Text chip. (Songs together is back on since 0.94 / 0.41.) Most "toasts" are gone; only notes with no other sign stay.

## The engraved call bar

- **The engraved call bar (owner, 4 December; not released).** The dial
  prototype's machined finish, put on the parts that already exist, in a
  block at the end of both `styles.css` and `cell.css`: the mode marks are
  gems sunk in drilled cavities along a shallow groove (`.cd-navwrap::before`,
  masked to the seats' arc), the centre button a knurled knob
  (`.cd-nav::before`, a masked `repeating-conic-gradient`) with an engraved
  ring round the word (`.cd-nav::after`), and Share and Settings carved
  panels lit from the top. **Looks only — no size, angle, hit area or
  gesture changed**, so nothing about using the bar moved.
  `--seatR` on `.cd-navwrap` now drives both the groove and the seats'
  own `translateY` (44 / 39 / 35 px at 412 / 360 / 340): the seats used a
  fixed 44 px while the dial shrank to 82 px, so once the cavities were
  bigger than the old 6 px marks they sat on top of the Share and
  brightness keys at 360 px wide. Checked at 412, 360 and 320 wide: no
  sideways overflow.
  **The prototype's proportions are NOT matched** — its knob is far bigger
  relative to the bar and its seats orbit much wider. Copying that would
  move hit areas, so only the finish was taken. Prototype:
  https://claude.ai/artifact/UP8DPXN6hTAV764yVwDcXw
  Not seen on a phone yet; `color-mix`, CSS masks and
  `repeating-conic-gradient` all need checking in the Android WebView and
  on iOS.

## The dial as one instrument

- **The dial as one instrument (owner, 4 December; not released).** The
  owner asked twice why the app did not look like the prototype
  (https://claude.ai/artifact/UP8DPXN6hTAV764yVwDcXw, board
  `KnobStyles.dc.html`, "Mode dial B2"), so this round takes its SHAPE,
  not only its finish, and the owner chose **shrink the knob** over
  making the bar taller. The bar's height, the other keys, the layout
  and every gesture are unchanged; only the knob's own target shrinks.
  - One number drives it: `--dia` on `.cd-navwrap` (the collar, which is
    the box the bar already lays out: 92 / 82 / 74 px at 412 / 360 / 340).
    From the board's own proportions, knob = collar / 1.57 and the seats
    sit at 0.64 of the knob's radius, so **knob 59 / 52 / 47 px** (was
    74) and the groove always clears both the knob's rim and the
    collar's edge.
  - `.cd-navwrap` is now the **collar**: concentric turned ridges, a lit
    top edge (`::after`, masked to the rim). `::before` is the **groove**
    cut across the top arc (dark wall, floor, lit lower lip), drawn only
    where the seats are. `.cd-marks i` are **gems in drilled holes**;
    `.cd-marks i.on` is the **lens** — an elongated lit pill lying along
    the groove with the colour spilling out. The knob is sunk in the
    middle: fine ridges on its rim only (the outer 14 %), the mode's
    colour as a thin halo ring inside them (`::after`), the word, and the
    underline in a cut slot.
  - **`.cd-marks` was never positioned**, so it could not sit above the
    groove and the gems vanished under it: it now has `position:
    absolute; inset: 0; z-index: 2`.
  - `ringOpen` takes `rimEl`: the half-ring dial hugs the **collar** now,
    not the knob, or its slices would start inside the instrument.
    `arcOpen` passes `nav.closest('.cd-navwrap')`.
  - **The gems are the one thing NOT scaled.** True to the board they
    would be 4 px across and disappear; they are about twice that
    (`--gem` = 0.087 × collar). Said here so nobody "fixes" it later.
  - Checked at 412, 360 and 320 px wide: bar 114 / 100 / 88 px tall as
    before, no gem outside the collar or over the knob, the word inside
    the halo ring, no sideways overflow.
  - **Not seen on a phone.** The collar, groove and knurling are masks,
    `color-mix` and conic gradients; whether the Android WebView draws
    them is still the open question, and a 47 px knob at 320 px wide is
    near the smallest comfortable target.

## Shortcut layers: still not built

- **Shortcut layers: still not built** (`ShortcutLayers.dc.html`,
  `HapticScore.dc.html`). The swipe-down layers that turn the seats into
  Messages / Friends / Groups, Copy link / Send / Post, Profile / Stats /
  Flashlight / SOS, the engraved pull marking, the SOS hold and the full
  haptic score are a design for ground the app already covers another
  way (the half-ring `ringOpen` / `dialPick`, and Share and Settings as
  fusen hold menus). Building them means deciding which of the two
  survives. The board's iOS haptic column is marked unverified.

## Ping, one tap (28 December)

- **Ping, one tap (owner: "how to ping now? can we make it intuitive?").** The
  clean call screen had hidden the old Ping pad, so a ping took three steps.
  Now a bell is where the people are:
  - Call screen (`#btnBandPing`, both pages): at the end of the band while
    linked; everyone. It is on every screen of the call, and `circleSlots`
    keeps its place free.
  - One person: hold their circle, 🔔 is first in the strip (`pingOne`; the
    message carries `one`, so `relay` does not pass it on).
  - Phone screen (`#phPing`, `pingBind`): the lowest row, across from Talk
    (see "The simple call by the thumb"). Over the call when linked, else
    `pingFriend`. The face a ping came from shakes (`phoneNudge`).
  - Contacts and groups: `.pl-ping` beside or under the call key, not for an
    invite nobody opened yet.
  - A tap swings the bell (`bellSwing`); one ping per 0.9 s (`lastPingAt`).
    The urgent ping and the alarm are on the phone screen's Ping key only:
    held half a second, and five seconds.

## Both bars, one size (owner, 28 December)

"Pill's bar and top avatar bar to be maintained the same ratios at all time on
all modes." The band on top and the pill bar have the same size and place in
Call, Text, Games, Music, Morse, effects, and with a keyboard open.
- `barSize()` (19-circles) puts `bar-s` (small phones), `bar-l` (iPad) and
  `bar-t` (upright tablet) on `body` from the phone's own size. Never size the
  bars with a `max-height` media query: a keyboard that shortens the page (the
  Android app) would change them. It and `callFit` wait during typing and
  450 ms after (`barHold`), as the page grows back late.
- Typing has no slim strip and no Done key any more. A tap beside the box puts
  the keyboard away (`tapBeside`, by where the finger went down: the page
  moves under it before the click). The search row hides for the messages.
- iPhone (`chatKb`): Safari slides the page up to show the box, and the band
  with it, so the page is scrolled back to 0. A second after the keyboard is up
  Safari stops counting the strip with its tick (visualViewport 384 -> 484),
  so the least height seen counts (`kbLeast`). Seen in the simulator (iOS 27,
  Safari tab); not on a phone, nor from the Home Screen icon.
- **Typing on an iPhone hid the box under the keyboard and the page jumped at every
  letter (owner's recording, 29 December; 1.21).** `22-pulse-screen.css` set the
  screen's `padding-bottom` with `!important`, which beat the `--kb` room. Every
  rule that sets the bottom padding of `#viewLive` must add `var(--kb, 0px)`. Android
  does not show it: there the keyboard shortens the page. Also `kbCover`: a phone that
  does not count its keyboard (WebKit 218983) is measured by how far it slid the
  page; the same in a thread (`fit` in 37-cell-texts, with `.short` on a phone on its side).

## The simple call by the thumb, Walkie, and the phone key (owner, 28 December)

(Walkie is now part of Pulse, see the end of this page.)

- **Phone screen (`#phone`, Internet page).** Text and Share are gone (both are
  under More). The lowest row while linked: Ping left, End, Talk lower right;
  Settings, Left-handed swaps Ping and Talk. Talk (`#phPtt`) is `talkBind`, the
  same as the bar's: held it talks, tapped it swaps hands-free ("Walkie") and
  push-to-talk. Holding it in a live hands-free call goes to push-to-talk.
- **More is a fan of three cards** (the owner's pick of six designs); still with
  the battery saver or reduced motion.
- **Phone key (`#cdEnd`).** Off the call it shows a mint phone with an arrow back
  and a red one with an arrow across. Tap, or slide slightly along the mint
  arrow: back (`endBack`). Slide along the red one, or hold: the hang-up slider.
  Left-handed mirrors both. The call's time is on the phone screen only.
- **Walkie (`CMODES` 'talk', the `clips` pane).** The last ten messages
  (`replayLog`) like a chat, newest by the thumb; a tap plays one and opens it:
  Reply, Save, Delete (Undo for six seconds). Hold Reply to talk at once; tap it
  and the Talk key says "Hold to reply" (`replyTo`). The others get `trep`
  {who, s} just before the voice, so their phone marks the message; old versions
  ignore it. Rows are never redrawn under a held Reply (`clipHold`).
  - Messages are only kept from push-to-talk: a hands-free stretch over 60 s is
    dropped. So entering Walkie stops a live hands-free microphone and leaving it
    puts it back (`walkieMode`); a muted one is left alone, and nothing that
    comes in by itself may switch the microphone on.
  - The list is cleared when the call ends.
  - The picker has six cards: `step` shares the width so no name is covered at 320.

## Ping in Walkie, and the cards behind the middle key (owner, 28 December)

- Walkie has its own wide Ping under the messages (`#wtPing`, `pingBind`): tap,
  held for urgent, on to the alarm while it fills; it says what it sent. The
  band's bell hides there (its place stays, so the circles do not move), and
  elsewhere that bell now has the same three strengths.
- Three of the other screens' cards look out from behind the middle key
  (`.cd-peek`, colours set in `paintMode`): the sign that it opens a menu. They
  are not part of the bar's size and take no touches; they go in when it opens.

## Pulse: Walkie and "all the tools" in one screen (owner, 28 December)

"Let's merge full ptt mode with pulse mode ... accessible from live speak button
... place the pulse screen below the avatars, and then the practical buttons
below it". It replaces the Walkie screen and the old order (buttons over Pulse).
- **Top to bottom:** the band, the Pulse panel (it opens on the last messages;
  the other tabs as before), the link line, the buttons (REC, PTT / FREE, voice,
  instrument in four even keys, Ping wide beside them), the bar.
  `src/css/22-pulse-screen.css`. The link line hides on short phones.
- **The big round talk button is hidden**: Talk is the bar's right key on every
  screen (one job a key), and the panel got its room. Pulse's little back arrow
  is gone too: the phone key goes back.
- **The voice tab below the middle key** (`#cdPulse`, `voiceTab`; owner, 29 December: no shortcut
  on it, and below, "to indicate that's how we go there"): a light, touches go through; up while your
  microphone is open or someone talks, 3.5 s after them, amber you / teal them, the bars are the real
  level. Not on Pulse, nor under the half bar.
- **Ways in:** a swipe down on the middle key; the simple call's lower-right button (tap while hands-free;
  held it still talks); the Pulse card on the middle button (the "All tools"
  pill is gone); a swipe up beside the keys. All go through
  `setCleanMode('pulse')` -> `pulseShow`; `pulseOn()` says it is up. Pulse is
  `!cleanScreen`, so nothing automatic can open it.
- **Push-to-talk:** a live hands-free microphone waits while Pulse is up and is
  on again on leaving (`walkieMode`), whichever way out; the dial can still say FREE.
- **Same bar, same band:** the bar is now in the page on Pulse as well (it was
  pinned, 6 px wider each side); the band has its own zoom (`--bk`, from the
  phone's width only), so the buttons shrinking no longer shrinks it.

## The phone key with a red tab tucked under it (owner, 28 December: idea 2 of four)

Replaces the disc split corner to corner. `.cd-endwrap` is exactly the size and shape of
Hold to talk (`--kw` / `--kh` on `.cd-bar`: 74 x 80, 66 x 72 on small phones, 58 x 68 at
320; change both keys there, never one). `#cdEnd` on top (dark, mint phone: back to the
simple call), `#cdHang` under it (red, a hung-up phone and running arrows; its touch area
reaches the bar's edge). A tap or a hold on the red one opens the slide (`endSlide`), with
"Slide to hang up" over the bar, not under the thumb. With nothing to go back to, `#cdHang`
hides and `#cdEnd` is one red key. The tab stays inside the bar on purpose: a swipe at the
very bottom of the screen belongs to the phone (home, switching apps).

## Pulse as one stream and a tape (owner, 28 December)

"One stream and one live tape together, to switch between them with toggle button,
remove tuner button ... remove tuner, instrument button, let's add different ideas,
no need for people tiles". The six tabs are gone (`src/app/23-stage.js`,
`src/css/22-pulse-screen.css`).
- **Stream:** voice messages, texts, photos, places, recordings, pings, fun
  sounds, Morse and played instruments in one list by time (`pulseItems`,
  `renderStream`). Who talks now grows as a live piece (`talkSegs`, `segWatch`
  from `updateStatus`; `segTick` reads levels 4 times a second, only while
  Pulse is up and someone talks) and becomes the message when they stop.
- **Tape** (`renderTape`): a lane a person, silences cut, the clock written after
  a minute's gap. A piece finds its message by who and when it began
  (`segClip`, `clip.t0`); one without a message (too short, spoken over) is dim.
- **A message:** tap = play, and its Reply / Save / Delete open; hold = those
  without playing; slide right = reply (`clipTouch`).
- **"2 new"** (`playNew`): messages that came while Pulse was not up or the speaker
  was off (`clip.miss`), one after the other, waiting while anyone talks. Leaving
  Pulse clears them. Messages are still only kept while GirGir is on screen.
- **On Pulse everything lands in the stream:** `stageShow` maps to 'clips'; only
  Games and a song leave it, to their own screens.
- **Keys:** voice, sound, reaction, record, Ping (owner, 28 December: "interaction
  buttons, one visual and one sounds ... appear on the avatars bar only ... grow from the
  avatar who pressed"). `#btnFunKey`: tap = the sound on the key, hold = the fun sounds,
  this phone's Mine pads and "your own" (opens Music, Mine). `#btnReact`: tap = ✋ by
  default, hold = 15 emoji (`REACTS`; the first five keep their places, the place
  travels). `bandGrow` draws both in `.band-fx` over the row, clipped to the band; they
  are not in the stream or on the tape, only a beat on the EQ line. Holding the
  group's name opens the same emoji. PTT / hands-free is a tap on Talk. Pulse's
  Ping is always the bell; Music gets its instrument back (`lastInst`). In a group
  song a tap on the song itself plays your note.
- **The band:** faces and the bell share one centre line (65 of 22-116 px), below
  the name tab, with the names close under the faces.
- The link line shows on Pulse only when the microphone needs a word.
- **EQ, the third view (owner, 28 December: "equalizer view on pulse, and rhythm
  lines"):** `renderEq`, `eqFrame`, `eqDraw`, one canvas. 24 bars (90 Hz to 6 kHz)
  of whoever talks or of the message that plays (`replayEl.an`), each bar in the
  colour of the loudest person there; under them a line per person that beats with
  their voice, a ping or fun sound as one hard beat (`eqMark`). It draws only
  while there is sound (and 1.6 s after); 5 pictures a second under the battery
  saver or reduced motion. `pulsePeople` gives the circles' colours, also to the tape.
- **Ping's sign (owner, 28 December: "change ping icon, because it has some functions
  and sos"):** a siren (`SIREN` in `12-messages.js`) with three rays, mint / amber /
  red for ping / urgent / SOS, on the band, Pulse and the simple call. The alarm is
  called SOS now. Holding shows a word beside the key (`pingTip`): Urgent, SOS in 3,
  2, 1, SOS sent. A ping grows from the sender's avatar like a reaction (`bandGrow`), in
  its strength's colour. Contacts and the strip on a circle keep the bell: only a plain ping.
- **SOS details (owner, 28 December; `30-sos.js`, `23-sos.css`, both pages):** Settings >
  You > SOS details (`girgir-sos`, on this phone only; blood type, birth year, allergies,
  conditions, medicines, who to call, "send my location"). The SOS always goes first
  (`sendPing(2)` > `sosStart`); 1.3 s later the sender is asked who needs help, what
  happened (12 causes, "I'm only guessing" = Suspected), photos, last meal, a note. Each
  tap sends the whole `sos` message again (`v` counts up); the others get a card
  (`sosCardOpen`), answer `sosre` seen / coming, and a red strip (`#sosBar`) brings it
  back in any mode. "Someone else" leaves the sender's own health details out. Photos go
  through `sendMedia` (made 1600 px, tagged `sos`). A late linker gets it (`sosShare`).
  Health details are never logged or stored on the other phones; the sender's SOS ends
  with the call. GirGir does not contact emergency services.
- **SOS takes 15 seconds (owner, 28 December: "prompt how sure about the sos are you? make
  it 15 second hold"):** `ALARM_HOLD_MS` 15000, `SOS_ASK_MS` 5000. From 5 s red closes in
  from the four edges on "SOS 10 ... 1, Sure? Keep holding" in the centre (`sosClose`) and
  draws back on letting go. Let go in between, or ten quick taps on the Ping
  key, opens "Send an SOS?" (No / Yes, send SOS; nothing in 10 s = no): the short way for
  someone who cannot hold that long. Older lines here saying 5 seconds are out of date.
- **Nothing to read under the thumb (owner, 28 December: "all pop ups messages are seen
  even though the thumb is obstructing the view on the same button"):** `holdSay(key, face,
  text, cls, clear)` in `01-start.js`: one big card in the upper part for a low key, on the
  far side for a high one, never over the open menu (`clear`). Used by Ping (urgent, count, SOS sent), every
  hold-and-slide picker (`holdPick`), the middle button's cards, Share and Settings tiles,
  the voice strength and recording a pad. A new hold action uses it too, never
  a word on or beside its own key. Toasts are at the top on every screen (in a call: under
  the avatar bar). Cards with buttons stay at the bottom, in reach.
- **SOS is always one hold away (owner, 28 December):** Ping in the simple call window, the
  siren on the avatar bar in every mode of the full screen (typing, big Pulse, running games
  and with everyone's avatars open too; `.people-box.open` keeps it on top with its own
  space). Nothing may hide or cover it while linked, except a card or menu the person opened.
- **The status line is in the avatar band's name tab (owner, 28 December: "better at top near
  the avatar space"):** `bandSay` in `01-start.js` writes WAITING FOR OTHERS, CONNECTED (+
  SAME WI-FI / 5G) or RELINKING, in every mode, called by `paintBand` and the meter loop.
  **Who talks shows on the people** (owner: "even inside avatar's box"): `.pp-live`, the name
  as a pill with three bars that follow `--lv` (amber "Live" for you, teal with their name for
  others; the bars roll by themselves with the new voice engine). Someone not here yet is a
  hollow, dashed circle (`.pp.wait`, `waitSeat`); while you are alone its dots move, and a
  group with nobody else in it gets an empty `.pp.seat` "Waiting". The old line and seam over
  the bar (`.cd-info`, `.cd-seam`, `cleanInfo`) are gone; the room left there (28 px) is the
  voice tab's. The group's head count went (the circles show it), the round trip is on Pulse.
- **Ping is the avatar band's own right end (owner, 28 December: its place and size were
  "awkward relative to avatar's box"):** `.band-ping` runs edge to edge, 64 px wide, inside the
  band's corners, its icon level with the faces and "Ping" level with the names. With everyone
  open it stays in the top right corner. Holding draws its ring inside the key.
- **Everyone's name in their own font, always fitting (owner, 28 December):** Your circle (tap your
  avatar) → Name: a live preview, how much fits, and eight fonts (`NAME_FONTS` in `25-people.js`:
  Clean, Slim, Round, Hand, Comic, Tech, Pixel, Book; files `vendor/name-*.woff2`, SIL licences in
  `vendor/OFL-names.txt`, each with Arabic letters to match; in both `sw.js` lists). Your pick is
  `girgir-name-font`, sent as `nf` in the profile, remembered per member (`girgir-name-fonts`).
  `nameFit` measures a name with a canvas: the biggest size that fits 66 px, down to a size that
  still reads, then an ellipsis. `nameInto` draws it: the `.pp-name` strut (Plex Mono) sets one
  baseline for every font, about 2 px under the circle; circles are 48 px. Measure at 12 px,
  not 100: Apple's system font spaces small letters wider. "(me)" is gone (yours is first).
  Badges (`.pp-fx`, `.pp-warn`) end on the circle's edge, never on the name. A long name takes
  the bars' place in the talking pill (`.nobars`).

## Avatars people make (owner, 28 December: "all six styles")

`src/app/25b-avatars.js`, `src/css/25-avatars.css`. Your circle → Avatar: Face, Radio, Emoji,
Letter, Morse, Photo (`AV_KINDS`), a colour, and eyes / wear / shape / pattern. Everybody
starts with a plain face in their old colour.
- One SVG holds four looks: `.q` quiet, `.t` talking, `.m` muted, `.z` not here; `.qtm` = all
  but away. The circle's classes pick one (`talking`, `shh`, `away`), `--lv` moves it. With no
  level (new voice engine, call window) they move by themselves.
- The choice is `av` in `prof` (`avClean` checks it), kept per member in `girgir-avs`, so
  contacts, the call window, the call history and a person's card show it out of a call
  (`avFriend`). A picture chosen for a friend on this phone (`g.icon`) wins.
- A photo is cut to 144 px, a JPEG under 15 KB (`girgir-av-pic`). It is not in `prof`, only
  its hash: a phone without it asks (`avwant`), the owner sends it once to all (`avpic`,
  checked against the hash). The last 30 are kept (`girgir-av-pics`).
- Text in an avatar is always set with `textContent`, never put in the SVG string.
- Muted people are no longer greyed out: 55 % avatar, stitched mouth and the microphone badge.

## Pulse mode: Call mode is part of it, and one React key (owner, 28 December, after 1.20)

"Merge call mode inside pulse mode to one of effects of pulse screen ... make only 1 react
button ... visual / sound and both together ... no ping, no tuner". Where older lines here
disagree (Call mode, effects by swipe, `walkieMode`, big Pulse, `#btnFunKey`, the console's
keys on Pulse), this section wins.
- **Modes** (`CMODES`): Text, Games, Pulse (middle), Music, Morse. Pulse is the call's own full
  screen: `cleanMode` starts as 'pulse', every Back and the phone key go mode -> Pulse -> the
  simple call. The simple call has one way in, `#phPulse` (the fan of cards); its Talk key only talks.
- **`pulseOn()` is also true under the simple call.** Anything that draws, or decides what was
  missed, asks `pulseSeen()`.
- **Wave**, the fourth view (Stream | Tape | EQ | Wave), is the old Call picture (`renderWave`,
  `waveFrame`), in the colour of whoever talks or whose message plays. Writing from any view
  shows the stream.
- **The bottom is the message box, nothing else** (React is the tab on the edge). Voice notes are in Share, voice
  effects in Settings held > Mic (with "Use anyway" when paused), Ping and SOS on the avatar band.
- **Hands-free stays on in Pulse** (it used to wait). A hands-free stretch over 60 s is still not kept
  as a message.
- **React** (`rxOpen`, `#rxBox`, `30-hold-and-strength.js`): Emoji | Sound | Both, the last tab
  is kept (`girgir-react-tab`). Sound: your pads and record, one note of each instrument, the fun
  sounds. Both: pick one of each, Send. It stays open for more; a tap elsewhere, the key or Back closes it. With
  Both the sound goes quiet (`q: 1`, `rx: 2`) so one thing grows from the avatar, not two;
  `rx: 1` shows an instrument's face there. The window's class is `.rx-box`: `.rx` is a level meter's.
- **SOS red reaches past every edge:** the four edges start 160 px outside the screen and the
  page's ground and the browser bar turn red too (`sosRed`). The owner saw a dark strip at the top on their
  iPad; it did not show in the iPad simulator (app and Safari, keyboard up and after), so the
  cause is unproven: check on the real iPad.

## SOS that asks, Pulse with Text in it, faces you hold (owner, 29 December, after 1.21; released in 1.22 / 0.69)

Where older lines disagree (Tape, the Text mode, SOS sending on its own at 15 s, `q: 1` windows
staying open), this section wins.
- **SOS** (`12-messages.js`, `23-sos.css`): full screen on every screen, no closing frames. Held
  11 s it no longer needs the finger: it asks, Cancel or Send now, and sends by itself after 30 s.
  Let go before 11 s: it stops. The iPad's red now reaches the top edge (seen in the simulator).
- **Pulse** = Stream | Text | EQ | Wave. Stream and Tape are one. Talk is kept to hear again
  only in PTT and only with the switch on (on by default); hands-free is never recorded.
- **Text is a view of Pulse, no longer a mode** (`setCleanMode('chat')` goes there): the middle key
  has Games, Pulse, Music, Morse. Swiping down opens Text, up goes back (`swipeText`); on a list
  only when it cannot scroll further that way. A text that arrives in a game or in Music shows a
  note and does not pull you away.
- **Send** (`.st-send`, `.dm-send`) keeps the keyboard up (`mousedown` prevented) and nothing may lie
  over it: small timed cards in a call or a thread come at the TOP (`11-short-cards.css`).
- **React key** (`rxBind`): one press = the last emoji, two = the last sound, three = both. Held =
  a short row of favourites next to the thumb (`rxFull` false, `.quick`); slide to one, let go. Up past
  the row, or its arrow, grows it into the whole window (`rxMore`). Hold any tile there: it joins or leaves the
  favourites (star; `girgir-react-favs`, the newest five, newest nearest the thumb; `RX_FAVS` fill the rest).
  Using one never moves the others. Share is Share everywhere.
- **The React strip** (`#btnReact`, owner, 29 December: "hanging from the bottom left side of the screen,
  changes if lefty; grows when toggled"; then "way thinner, and doesn't interfere with vertical spacing
  at all"): 11 px wide in the 16 px margin on the screen's edge, over the bar, across from Hold to talk;
  no page makes room for it. Pressed or open it only gets wider (58 px): strip, tab and the favourites row are
  all 76 px high and on the same line, so nothing goes down and up (the owner saw it when they were not). Its touch area is the whole margin
  plus the empty ~30 px over the bar (`::before`, `::after`): keep other keys out of both. `rxPlace()` puts it
  and its window (`#rxBox`, fixed, one yellow speech bubble that swells from its tail, the open key is part of it); a phone on its side has it under the bar.
  Colour `--react` (`--rx` is the RECEIVED colour: do not reuse).
- **On its side the bar's column is at least 326 px** (Hold to talk was cut off under ~700 px wide).
- **The shortcut tab was run through every kind x every page x events** (29 December: about 340
  checks). Found: a photo arriving while on the main page opened "On a call with…" by itself (the hidden
  download link hit the leaving-the-call guard: links with `download` are let through now), and its
  notice covered the green strip (now the same bubble as the rest, below the strip).
- **Holding a face** (`28c-avatar-hold.js`): your own = quick reactions to everyone, with an edit
  panel; someone else's = to that person only: it flies over, and for a hug or kiss the faces lean in.
  Faces are not redrawn while one is held (`avHeld`). A tap still opens the card.
- **Photos and videos stay in GirGir** (`24b-photos.js`, `28-photos.css`): its own viewer and its own
  camera (photo, video up to 60 s). Leaving the page is what dropped calls. The phone's camera app is only
  the fallback. Picking from the gallery is still the phone's picker. On iPhone and iPad a received
  photo waits for Open or Save (saving by itself opened over the call).

## What is going on elsewhere (owner, 29 December)
`src/app/24d-happening.js`, `31-happening.css`. Replaces the game pill of the same day.
- `hapAdd({k, who, key, t, sh, s, ...})` from texts, places, files (once here), music and Morse; games come from `gameTurn()` and `tables.invite()`. Nothing is told that is on the screen already (`hapSeen`).
- **Bubble** under the avatar, 4 to 8.5 s by length, one at a time; music only once a run. Not during your own turn at the table, nor with less than 420 px of height.
- **Tab** (`.hap`): grows out of Hold to talk with only a symbol (`hapPic`) and a count; a row with words on the call screen, a picture in the main page's strip. Order: Join, your turn, newest first, someone else's turn last and grey. Swipe aside puts it away. Colours in `HAP_C`.
- Tunes and Morse from others no longer switch your screen.
- **Reply over the table** (`qrOpen`): floats on the keyboard; the body keeps its height, so the cards do not move.
- `hapPaint()` waits a tick: call it as often as you like.
- The tab's body is behind the key (`.hap.tab::before`, -1 inside `.cd-talkwrap`). Its symbol shakes every 4.5 s (`hapWobble`); someone else's turn stays still.
- **Moves** (owner: "transitions smoothly to destination"): a bubble grows out of the avatar and, when its time is up, shrinks into its tab (or back to the avatar when it has none; `hapHush(1)`). A tap: `hapGrow(el, o, full, run)` lays a panel exactly over what was tapped, grows it over the page area (the whole screen from the main page, a photo, a thread), runs the page change under it after 250 ms, then clears; `hapFlow` is set meanwhile, so `modeEnter` keeps to a small rise. The new text lights up (`hapLand`). At once with less motion, the battery saver, a file (it needs the tap itself) or a reply over the table. A tell that opens a page: `page: 1`. The tab leaves as a copy (`.hap-x`, `hapLeave`).
- **Gone when over:** a tune 15 s after its last note, Morse 30 s after its last word (`HAP_OVER`), both when their sender leaves; Join at once when the table closes or fills, 13 s after a host who vanished. The bubble goes with it. A text or a file stays until opened or swiped aside.
- **Notices** (owner: "how notifications should look like, make them fleeting"): `hapTell(who, what, {em, c, go, run, must, away, at})` for what someone else did and needs no tab (pings, left the call, long range, kept your sound, a gift, SOS coming / OK, a new contact, missed calls, texts from another friend). It points at their avatar; at the top on other pages. `must`: a plain `toast()` where no bubble may show. `toast()` is for this phone itself, in the same look, and so are the slim timed cards. One at a time: each replaces the other.

## The half-height bar (owner, 29 December)
`barTight()` in `19-circles.js` sets `body.bar-half` when a keyboard takes over 100 px or an upright page has under 480 px. Same keys, same order, 54 px instead of 84 to 102. It never changes under a finger. Sizes at the end of `31-happening.css`.

## Text from an avatar, and @names (owner, 29 December)
Hold someone's avatar -> your six, then Text, Ping, Card (`.hold-pick.on-av`). Text (`textTo`) starts with `@Name `: in Pulse in its own box, elsewhere in the box over the keyboard (`qrOpen(null, at)`), so the game or tune stays. It still goes to everyone. The @name is plain words (no new message, older versions just show it): `atFind` knows the names of this call, `atMe` marks a text that names you (`you`: outlined, first in the tab, "Bob to you" on the bubble, a double buzz). Two people with one name are both marked.
