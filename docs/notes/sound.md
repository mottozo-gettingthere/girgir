# Sound: microphone, speaker, voices

The microphone rule and its history, voices and effects, replay, the native voice engine.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Microphone and speaker for other apps

**Microphone and speaker for other apps (Wi-Fi 0.61, 5G 0.08).** The
owner's rule: Girgir in the background must never lock the microphone or
speaker away from the rest of the phone. In the Android app
(`window.GIRGIR_KEEPS_ALIVE`, set by `native.js`) the call service keeps
Girgir running, so the microphone opens only to talk and is let go 15 s
after, or at once when the app goes to the background
(`holdMicForBackground()`); the "Stay linked in the background" switch,
which holds the microphone for the whole call, is hidden there (it stays on
the website, where a page needs it to stay alive). Exception by design:
Open mode keeps the microphone live. A phone call (ringing, a mobile
network call, call screening) pauses Girgir: `CallServicePlugin` reads
Android's audio mode every 1.5 s during a Girgir call and sends
`phoneCall`; the pages (`girgir:phonecall`) stop sending, let go of the
microphone, mute incoming sound, show this phone as away, and carry on when
it ends ("Back on Girgir"). Not handled yet: another app's internet call
(WhatsApp etc.) while Girgir plays incoming sound.

## Status bar icon, ping sounds and vibration

**Status bar icon, ping sounds and vibration (Wi-Fi 0.63, 5G 0.10).**
- The call service's notification moved to a new channel `girgir_link`
  ("Link"): default importance with no sound or vibration, so Android
  (Samsung included, which hides icons of silent notifications) shows
  Girgir's icon at the top left for as long as a link is up. The old
  low-importance channel `girgir_call` is deleted. Text: "Linked over the
  internet" / "Linked over Wi-Fi". On Android 14+ the notification can be
  swiped away (the link stays); long-press → turn off "Link" hides it for
  good.
- Settings → *Ping sound*: Bell, Chime (gentle), Beep (firm), Buzzer, Siren
  (strong); *Vibration*: Off, Gentle, Strong (default), Max. Chosen by the
  person being paged, kept in `localStorage` `girgir-ping-tone` /
  `girgir-vibe` (shared by both modes). `PING_TONES`, `pingTimeline`,
  `vibeFor`, `playPing` in both `app.js` files: one burst per ping, three
  for urgent, six for the alarm; the vibration pattern is built from the
  same notes. In the Android app it goes through `CallService.vibrate`
  (strength 0-255 per step, alarm usage so it works with the screen off);
  elsewhere `navigator.vibrate` (on/off only).

## PTT / hands-free, Sound, replay

**PTT / hands-free, Sound, replay (Wi-Fi 0.77, 5G 0.23).**
- No LINK / BATT / THEIRS / INPUT strip (`#viewLive .strip` hidden; the
  battery cells stay in it for the code). Link (round trip and loss), route
  (`vNet`) and microphone (`vInput`) are one quiet line (`.linkline`, the
  old NET row) between the people and the console.
- Talk modes are two, on the dial: **PTT** (`hold`) and **Hands-free**
  (`open`; the big button mutes). Latch is gone: a saved `latch` loads as
  `hold`. The hidden `.mode` buttons stay for `setMode`.
- The call bar is End · + Person · middle button · **Sound** · Settings (the
  Morse lever is gone; the ▲ on the middle button and the tour say "swipe
  up"). Sound (`#soundSheet`) has Microphone and Speaker on/off for this
  call only (`micOff`: `setLive` refuses; `speakerOff`: in `syncDuck` and
  `setIncomingMuted`) and the MIC, VOL and OUT (earpiece / loudspeaker)
  rows moved from Settings. The bar button turns red with "Mic off",
  "Muted" or "All off".
- The Morse message box is always on the call screen (`updateCallPhrase`),
  up to about four lines on the voice screen.
- Replay: each message someone sends (from their press to their release,
  watched in `updateStatus` → `replayWatch`) is recorded on this phone with
  MediaRecorder from their incoming stream and kept until the next one
  (`lastMsg`, a blob URL); `#btnReplay` under the status plays it ("↻
  Replay Bob · 4 s"). Over 60 s (hands-free) is not kept. Setting "Replay
  the last message" (`girgir-replay`, default on, in `SHARED_KEEP_KEYS`).
  Nothing is sent or stored beyond this phone's memory; cleared at End.

## New voices, the Sound card, choosing the speaker

**New voices, the Sound card, choosing the speaker (Wi-Fi 0.78, 5G 0.24).**
- Voices `batman` 🦇 (shifter −0.28, grit, low shelf, lowpass,
  compressor) and `scary` 👻 (shifter −0.45, dark, feedback echo; trim
  0.38 as it measured twice as loud). Rendered offline from 220 Hz: batman
  160 Hz, scary 120 Hz, both about the straight voice's level. 8 voices.
- Sound card (`#soundSheet`): a row each for Microphone and Speaker: round
  on/off icon (`btnMicOff`/`btnSpkOff`), a sleek slider (`input.slick`,
  filled to `--pct` by `paintSliders`) and **Test**. Mic test (`micTest`):
  its own getUserMedia (nothing sent), 3 s with the level in the slider
  (`#micMeter`), then plays it back at the mic level. Speaker test
  (`spkTest`): a three-note chime (a WAV made in the page) at the incoming
  volume and output.
- *Plays through* (`#outChips`): in the Android app `AudioRoutePlugin`
  (`Capacitor.Plugins.AudioRoute`: list, set {kind}, call {on}; event
  `routes`) lists Auto, Loudspeaker, Earpiece, Bluetooth (by name),
  Headphones, USB from Android 12+'s communication devices (older: loudspeaker
  and earpiece). The choice is kept (SharedPreferences `girgir_audio`) and
  applied only while a channel is up (`native.js` sends `call` on
  `girgir:channel`): `setCommunicationDevice`, with the phone in
  communication mode for the call; re-applied (at most 6 times in 10 s)
  when the WebView moves the sound (opening the microphone does) and when a
  device comes or goes; everything handed back at the end. Auto leaves it to
  Android and the WebView. Not yet tried on a real phone: whether the
  WebView's call sound follows the earpiece and Bluetooth choices in every
  case (the microphone opening and closing changes the audio mode). On
  iPhone the Earpiece/Speaker buttons and on a computer the output list
  (`#outRow`) are as before.

## First real-phone report and fixes

**First real-phone report and fixes (Wi-Fi 0.81, 5G 0.27).** In a live
call on the owner's phones: no circle glowed (own or theirs) though voices
went through, the microphone dropped sometimes, every voice effect stopped
mid-call, Batman was hard to understand, and the floating button did not
let them hear others while talking. Likely cause of the first three: the
sound engine (AudioContext) stopped or went silent, so `watchMic` sent the
plain microphone (`micGoDirect`) for the rest of the call, which also
starved the level meters. Since then:
- A phone call no longer suspends the AudioContext (`setIncomingMuted`
  only mutes).
- `watchMic` listens on `micTap` (straight off the microphone; a voice's
  waveshaper adds a faint constant that fooled the zero check), first
  reconnects the microphone (`micRetried`), and only then goes direct,
  noting why (`micGoDirectWhy`, shown in Sound as `#engineNote`).
- Going direct lasts until the next press: `leaveDirect()` in `setLive`
  puts the engine and the voice back.
- The meter loop cannot die from one bad frame (try/catch), and talking is
  a full breathing ring with a glow (`.pp.talking`), level or not.
- Batman: −0.2, presence lift at 2.6 kHz, light grit (180 Hz from 220).
- Voice button: a tap opens a picker of all 8 voices (`#voiceSheet`,
  `openVoices`); no double taps.
- Replay your own message: what you sent (with the voice) is recorded
  from `micTrack` while you talk (`ownRecStart`/`ownRecStop`) and plays
  with "↻ Mine 🦇 · 3 s" (`#btnReplayMe`, `playClip`). The Sound mic test
  also goes through the chosen voice.
- Half duplex is off by default (was on): you hear everyone while you
  talk, in Girgir and with the floating button. Settings saved before
  (no `hd2`) start off; it can still be turned on in Settings.

## Sound you can rely on, saved groups

**Sound you can rely on, saved groups (Wi-Fi 0.89, 5G 0.35).** The owner:
the microphone drops, voices stop, circles ignore voices, and restarting
Girgir always fixes it; it is the app's main function, so make it robust.
- **The bug behind it (0.81-0.88):** `setVoice` disconnects the level node,
  which also cut the stall check's tap (`micTap`); with any voice picked,
  the check heard silence and sent the plain microphone (`micGoDirect`):
  voices off, own circle dead. `setVoice` now reconnects the tap.
- **No more loop in a group:** the hub took this phone's voice back out of
  the engine through its own stream (engine → stream → engine), which went
  silent on Android now and then. It is now node to node (`micHead` →
  `hub.micOut`), gated by talking (`hub.micOut.gain`, set in `setLive`).
- **Self-repair (`audioRebuild`)**, what a restart did, with the call kept:
  a new AudioContext, the microphone graph, the voice, every link's
  outgoing sound (`replaceTrack` on the pair and on each extra's sender,
  new `x.dest`) and the level readers. Run when the engine will not run for
  3 s (`healthCheck`, every 2 s in a call), when the voice goes silent while
  the microphone is not (after rewiring the voice once), when sound devices
  change (`devicechange`: headset, Bluetooth), and from Sound → 🔧 Fix
  sound. Level readers that read nothing while their person talks are
  reconnected on their own. Back on screen after over a minute, a check.
- A microphone that will not open gets a second try after 0.45 s
  (`acquireMic`); `micProblem` (blocked / busy) shows in Sound and on the
  circle.
- Sound shows its health (`#soundHealth`: engine, microphone, the last
  repair and why) and 🔧 Fix sound.
- Circles show sound trouble in red (`.pp-warn`): microphone off (a struck
  🎙️), microphone not opening (⚠️), speaker off (🔇), from `prof.mic` /
  `prof.spk`. Your own circle has a ✎ until you pick a mood (tap it).
- The ? is in the header on every screen (36 px, top right); in a call it
  opens the call help, on the Morse screen the keying help. The small ones
  on Ping and the key are gone.
- A received voice note stays in Girgir (▶, 💾 Save) instead of filling the
  phone's Music; photos and videos still save straight away.
- Tested in Chrome, two phones in a group, measuring what the other phone
  receives (`inbound-rtp` audioLevel): Batman talking 4.5 s stays processed
  and is heard (0.25), nothing when not talking (the gate), still heard
  after a rebuild mid-talk, the engine stopped by the phone rebuilt by
  itself within about 4 s, a dead level reader reconnected.
- **Saved groups** (owner: several groups, family, colleagues, a partner, to
  reconnect fast from a saved list): households are now groups. All are
  kept in `girgir5g-groups` (in `KEEP_KEYS`, up to 12); the one in use is
  still `girgir5g-house`, so everything else is unchanged, and `houseSave`
  keeps the list in step. The start screen lists them (`renderGroups`:
  initial, name, people, **Link up**, ⋯ to leave); `groupUse` ends any call
  and links that group. A new invite adds a group (nobody leaves one), an
  invite for a saved group just links it, and "+ New group" makes another.
  An existing household becomes the first group. Wording: "household" is
  "group" on screen. The No internet screen still shows only the group in
  use. Tested: Family with Bob, Work with Cat, back to Family in one tap.

## The microphone shared and self-repairing, held notes

**The microphone shared and self-repairing, held notes (Wi-Fi 0.95, 5G
0.42).** The owner: WhatsApp could not record a voice note while Girgir was
in the background; a friend's iPhone microphone dropped until the call was
restarted; instruments should sustain when held and show the press.
- **Lending the microphone** (Android): `AudioRoutePlugin.watchMic` (on
  while a channel is up, from `native.js`) registers an
  `AudioRecordingCallback` and sends `recording` {count, silenced}
  (`isClientSilenced`, Android 10+) → `girgir:recording`. `otherMicCheck`
  (both `app.js`): not talking, and someone else recording (count minus
  ours) or anyone silenced → `micYield`, `releaseMic()`, and
  `girgir:micyield` (native.js turns AudioRoute's call mode off, so that
  app is not kept quiet). When nothing records, the microphone is taken
  back if needed. `holdMicForBackground()` is false while lent; talking
  takes it back at once. Not yet tried on a phone: whether the WebView may
  reopen the microphone from the background (the 0.70 lesson says maybe
  not; then it comes back when Girgir is opened).
- **Self-repair**: `micNeeded()`, `renewMic(why)` (stops the old track,
  opens a new one; attachCapture rewires) and `micCheck()` (from
  `healthCheck` every 2 s and on returning to the screen): an ended track,
  or one muted over 3 s while needed and on screen, is reopened. The
  `ended` event does the same at once (it used to show a toast only).
  `watchMic` skipped muted tracks, so a muted iPhone microphone was never
  repaired before.
- **Held notes**: `playInstrument(kind, n, who, me, semi, opt)`; `opt.hold`
  for piano, guitar, trumpet (`INST_SUSTAIN`) returns `heldNote()`'s
  `{release}` (piano rings down over 6 s, guitar 4 s, trumpet holds with
  vibrato; at most 8 s; release fades `out`, never before a short minimum).
  Sent as `{t: 'note', k, n, id, hold: 1}` then `{t: 'noteoff', id}`
  (relayed; older phones play a normal note). `noteIn`/`noteOff`/`heldIn`
  on receivers. Rolls (`instRollMs`): marimba 85 ms, snare 62, hi-hat 105,
  cowbell 130, clap 260 (kick none), starting after 280 ms held, each
  stroke sent as a normal note. `padStrike`/`padRelease` per pointer (multi-
  touch works). Animations: `padHit` (`.pz i.hit`/`.held`, `#pingBtn.shake`,
  `.pad-spark.k-<kind>` at the finger).
- Tested in Chrome, two phones: piano held 1.2 s reached Bob as a held note
  and was released; a 1.5 s snare roll sent 21 strokes and stopped on
  release; the microphone lent on {count 2, silenced 1}, kept lent while
  only the other app recorded, back at count 0; a microphone stopped mid-
  talk was reopened and heard on Bob (with and without the ended event).

## One microphone, clear states, no hidden timers

**One microphone, clear states, no hidden timers (Wi-Fi 0.96, 5G 0.43).**
The owner: sound was confusing in the app and with other apps (WhatsApp),
and the automatic enable/disable rules backfired.
- `micNeeded()`: not off, no phone call, not lent; and talking, or in a
  call with the page on screen, or in a call with
  `holdMicForBackground()` (floating button in the app, "Stay linked" on
  the website). `micPolicy()` opens or frees the microphone to match (never
  freeing it while talking, during REC or the mic test). Called on:
  visibility changes, channel up (`micPolicy` replaced the old
  `holdMicForBackground() ? acquireMic : scheduleMicRelease` pairs),
  release of talk, bubble on/off, Stay linked, mic off, phone call end,
  REC stop, mic test end, lending start/end, renewMic.
  `scheduleMicRelease()` now just calls `micPolicy()` (no 15 s timer).
- Removed: `micCheck` (the 3 s muted reopen) and its healthCheck call; the
  track's `mute` no longer frees the microphone. Kept: `ended` → reopen if
  needed (an event); `micCheckOnPress()` in `setLive(true)` renews a
  muted or ended microphone before talking; lending to other apps (0.95);
  the engine rebuild when it stops (healthCheck) and on device changes;
  `watchMic`'s plain-voice fallback, now shown on the chip.
- REC (`recToggle`) and the mic test (`micTest`, flag `micTesting`, now a
  `var`, as is `recSession`, since `micPolicy` reads them) use
  `acquireMic()`; nothing opens a second microphone.
- The chip (`#micChip`, first on `.linkline`): `micState()` →
  free / ready / live / lent / busy / off / bad / warn with a short word
  and a title; bad and warn are red, and a tap runs `soundFix()` (new
  engine + new microphone, call kept; Sound's 🔧 Fix sound does the same);
  otherwise a tap opens Sound. Repainted on every state event and every
  2 s in a call (paint only).
- Tested in Chrome, two phones: Ready on link-up, Live while talking
  (heard), Ready after (still Ready at 16 s), Free off screen with Stay
  linked off and Ready back on screen, Other app while another records,
  Stopped · Fix after the track stopped, Fix and talk both bring it back,
  REC on the same microphone, Mic off; never more than one live microphone
  track; the microphone is free after End.

## Replay on circles, silent repair, floating button only opens

**Replay on circles, silent repair, floating button only opens (Wi-Fi 0.97,
5G 0.44).** The owner's answers to the sound questions:
- **Ready between talks** kept (on screen in a call), after the pros and
  cons (instant first word, steady route, fewer refusals vs a held
  microphone dot while Girgir is on screen).
- **The floating button only opens Girgir** (`TalkBubble`: any tap opens;
  no hold-to-talk; glows teal while someone talks). In the app,
  `holdMicForBackground()` is false, so leaving Girgir always frees the
  microphone (calls, WhatsApp voice notes). The website keeps "Stay linked
  in the background". The offer card and the Settings text say so.
- **Silent repair**: `mute` on a needed microphone with the page on screen
  → `renewMic` 0.7 s later if still muted; `micPolicy` replaces a paused or
  ended microphone it finds while needed and on screen (so coming back to
  Girgir repairs it); `micGoDirect` no longer toasts and asks for an engine
  rebuild 0.4 s later. The chip's paused / stopped / no-effects states are
  gone (shown as Ready while repairing); red only for blocked or would-not-
  open, where a tap runs `soundFix`.
- **Replay on circles**: `msgBy` (circle id → last clip; `lastMsg` is the
  newest, with `key`), `paintReplayBadges()` puts `.pp-rp` (28 px, replay
  icon; red dot while fresh; ■ while playing) on each circle with a clip,
  own circle = `lastOwn`; `playClip(key)` takes 'me', 'them' or a circle id.
  `.replay-row` is hidden. `replayRecOk()`: Replay on, page on screen,
  battery over 20% or charging, at most six others.
- Tested in Chrome, two phones: Ann's message on her circle on Bob's phone
  (fresh, then playing on tap), Ann's own on hers; no clip on a 15% battery;
  a stopped microphone replaced by `micPolicy` with the chip Ready; the
  plain-voice fallback rebuilt within a second and heard by Bob (it was
  silent before the raw-track fix).

## Voice link tuned, effects only when safe

**Voice link tuned, effects only when safe (Wi-Fi 1.00, 5G 0.47; not
released yet).** The owner: calls must feel smooth and lag-free; effects
are for fun and must never spoil the call.
- `tuneLinks()` (both `app.js`) wraps `RTCPeerConnection.prototype.
  setLocalDescription`: every offer and answer gets Opus `useinbandfec=1`
  (packet-loss repair) and `usedtx=1` (silence-saving: 16 packets in 3 s of
  silence instead of about 150) via `opusTune`; after it, and after every
  `replaceTrack`, audio senders get `priority` and `networkPriority`
  `high` (`voicePriority`), which Chrome turns into DSCP "expedited" so
  Wi-Fi routers queue voice first. Verified on both phones' descriptions
  and sender parameters. Packet loss could not be simulated here (Chrome's
  WebRTC-FakeNetworkSendConfig trial has no effect; dummynet needs admin).
- Already true, checked: the straight voice has no effect chain (`setVoice`
  wires the level node straight to the output), relay details are fetched
  at page load and kept 4 h (`refreshRelay`).
- **Effects rule** (`fxCheck`, from `healthCheck`, every 4 s): battery saver,
  battery 20% or less (not charging), a heavy load (the load light, below;
  the owner: effects for any number of people while the phone copes), or a weak link
  (any link with round trip over 300 ms or over 8% lost; `fxLinkWeak` reads
  every link's stats) → `fxBlock` (two bad checks to pause, three good to
  resume): the chosen effect is kept but the voice goes out straight
  (`setVoice` skips `buildVoice`), the voice button greys with a pause
  mark (`.fx-paused`), the effects in the hold strip are greyed (`.hp-it.off`),
  and `prof.voice` says straight. Tested: paused on a weak link, still heard,
  back when good.
- **Load light** (`loadCheck`, from `healthCheck`; `#loadLight` on the link
  line, three dots green Easy / amber Busy / red Heavy, tap for the reasons):
  a score of what runs at once (links 1 each, others talking 3 each, you
  talking 1, a voice effect 2 or 3 for slow-mo and scary, a replay 1, a song
  2, REC 1, in the background 2; 10 = Busy, 16 = Heavy) and the page's
  clock lag (`loadLagProbe`, a 500 ms tick during a call; over 80 ms Busy,
  over 200 Heavy). Heavy pauses the voice effect (`fxBlock` "phone busy")
  and replay recordings (`replayRecOk`, which no longer caps at six others).
  The owner's wish: a traffic light for how much sound and work runs at once,
  so Girgir does not overuse the phone in front or in the background.
- **Log** (`glog(kind, what)`, `glogText()`): the last 300 lines in
  `localStorage` `girgir-log` (shared by both pages, in `SHARED_KEEP_KEYS`):
  page opened, channel up/down, microphone states, sound repairs
  (`soundLog`), load changes, effects paused/back, phone calls, leaving and
  returning to the screen, uncaught errors. No messages or what was said.
  Sound card: 📋 Copy log, 📤 Share log (the phone's share sheet). Ask the
  owner for it when something goes wrong on a real phone.
- **Clear voice before low delay** (owner): Opus `maxaveragebitrate=40000`
  in `opusTune`; on a weak link (`fxLinkWeak`, checked every 4 s in
  `fxCheck`) `voiceBuffer(true)` sets every incoming audio receiver's
  `jitterBufferTarget` to 220 ms (fewer gaps, a little more delay), back to
  `null` when good. Verified on both descriptions and the receivers.
- **After a phone call** (owner: a prompt, sleek, in Pulse's feel): Girgir is
  held during the call as before; when it ends, a slim timed card above the
  call bar (`timedCard(…, slim)`, `.tc-slim`: amber mono title, Keep going /
  End, a teal-amber time line, no dimmed backdrop) "Back on Girgir · Phone
  call over"; nothing chosen = keep going (6 s), End hangs up.
- Fixed: `saverCheck` with `callStartedAt` 0 counted as a 10-minute call.
- Version 100 shows as **1.00** (`verText`, and the release name in
  `build-www.mjs`).
- Test note: headless Chrome reports this Mac's real battery; set
  `myBattery = { lvl: 90, chg: true }` in tests, or the saver and the
  effects rule switch on. Measure sound with `totalAudioEnergy` deltas
  (the fake microphone beeps, so one `audioLevel` sample can read 0).

## Native voice engine, step 1 built

**Native voice engine, step 1 built (not yet compiled or on a phone).**
- `VoicePlugin.java` (`Capacitor.Plugins.Voice`, registered in
  `MainActivity`): Google's WebRTC from `io.getstream:stream-webrtc-android:1.3.10`
  (`app/build.gradle`). One `PeerConnectionFactory` with
  `JavaAudioDeviceModule` (VOICE_COMMUNICATION source, hardware echo and noise
  cancelling), one microphone track shared by every link and enabled only while
  talking (`talk`), links by the page's id: `create` (ice servers), `createOffer`
  (`iceRestart`), `createAnswer`, `setLocal` (answers with the current local
  description, gathering state and a round number `seq`), `setRemote`,
  `dcCreate`/`dcSend`/`dcClose` (text data channels), `incoming` (mute, volume),
  `bitrate` (max bitrate, network priority high), `stats`, `close`. Events:
  state, gather (with seq and the full sdp when complete), track, dcnew, dcstate,
  dcmsg. Call audio mode while any link is up, loudspeaker unless a headset or
  Bluetooth is there.
- `android-app/native-voice.js` (copied and loaded right after `native.js` on
  both pages by `build-www.mjs`): when `girgir-native-voice` is '1' and the
  Voice plugin exists on Android, `window.RTCPeerConnection` becomes a
  stand-in (`NPC`, data channels `NDC`, senders, receivers, getStats mapped
  to candidate-pair / inbound-rtp / media-source), so the pages run unchanged.
  The page's microphone is a silent stand-in (the real `getUserMedia` is called
  once for Android's permission); incoming sound plays in the engine.
  `window.girgirNativeVoice` {talk, incoming}; the pages call it from `setLive`
  and `setIncomingMuted`, skip `watchMic`, and the effects rule pauses effects
  ("new voice engine"). Engine events go to the log (`engine:`).
- Settings (native.js, "Talk without opening Girgir" box): **🧪 New voice engine
  (test)**, `#togNativeVoice`, shown when the plugin answers; switching ends the
  call and reloads the page.
- Tested in Chrome with a mock Voice plugin built on Chrome's WebRTC (`nv.mjs` in
  the scratchpad): link-up through the stand-in, Bob heard Ann, Ann heard Bob,
  data channel messages, stats, effects paused, End closed the engine's links.
  Not tested: the Java itself (no Android SDK on the Mac; GitHub's build compiles
  it), real microphone in the background, audio routing.
- Not yet in the engine: own-circle and remote level rings (the page's analysers
  read the silent stand-ins; talking still shows from the data channel), Replay
  recordings, REC, the mic test, voice effects, the volume slider.

## Raise to ear

- **Raise to ear (owner, 2 December; ON by default, unlike the other on-phone
  tools; released in 1.01; to be tried on a phone):** `AudioRoutePlugin` watches the proximity
  sensor only while a call is up (`earWatch`) and the switch is on (`ear({on})`,
  SharedPreferences `girgir_audio` "ear", default true): near (under 5 cm,
  250 ms settle; away 400 ms) with no Bluetooth / wired / USB headset and the
  earpiece not already chosen → the route in force (`effective()`) is the
  earpiece and a `PROXIMITY_SCREEN_OFF_WAKE_LOCK` darkens the screen; away →
  back to the chosen route (Auto → `backToAuto`). A headset arriving ends it.
  Event `ear` {near}. Settings switch `#togEar` "👂 Raise to ear" in
  `native.js` (`girgir-ear`, '0' = off, in `SHARED_KEEP_KEYS`; hidden on phones
  without the sensor). To check on a real phone: that the page is not paused
  while the screen is dark (the microphone must stay), and the WebView's own
  route changes do not fight it (`commChanged` now follows `effective()`).

## The microphone after a phone call (owner, 28 December: "I lost access to mic, but everything else was functional")

Three faults, each reproduced with two phones in Chrome and a stand-in
microphone; not yet on a real phone:
- The phone still held the microphone when its call ended: GirGir asked twice
  within half a second and then never again. `micMend` (from `healthCheck`) now
  asks until it is there (2 s, then further apart, 8 s at most), only while needed and
  on screen. One that was never allowed is not asked for again.
- Opened while GirGir was off screen, Android gives a microphone that is open
  and silent; the chip said Live. `micOpenedAway`: replaced on coming back. A
  microphone that gives only exact zeros while talking is also replaced, once,
  before the engine is blamed (`micReopened` in `watchMic`).
- `otherMicCheck` counted GirGir's own recording as the other app's, so after a
  phone call `micYield` could stay on for the rest of the call.

## Speaker on an iPhone (30 December; browser and iPhone app; not released, not tried on an iPhone)

- Read in WebKit's source: with the microphone open Safari always asks for the loudspeaker (`DefaultToSpeaker`); the ear only when it was chosen with `setSinkId` (iOS 26 or later, from a tap). `navigator.audioSession` cannot choose the ear, and the standard says type `playback` ends a live microphone: the old Earpiece / Speaker buttons did nothing / risked the microphone, so they are gone.
- `iphoneOuts()`, `outputUse(id)` (`03-audio.js`). Speaker key on the phone screen: ear and loudspeaker = switch; more outputs or names not understood = Sound's list; nothing to choose from = no key.
- WebKit bug 320087: with a single incoming WebRTC track the switch reports success and nothing moves (seen on iOS 26.5, fixed in WebKit on 29 July 2026).
- Raise to ear cannot be done in a browser (no proximity sensor for web pages); it needs the iPhone app: how, in plans.md.
