# Releases

What went out and when.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## 1.26 / 0.73 (30 December, not released)

- Android calls and texts like the phone's own: the call in the notifications with its time,
  Mute, speaker and Hang up; texts with their words, Reply and Call; missed calls counted per
  person with Call back and Message; Settings > Alerts says whether calls can ring this phone and
  rings a test (`calls-and-ringing.md`, "Like a real call").
- After a call, photo, film or voice note the camera, microphone and sound engine stop; leaving
  GirGir mid-recording no longer leaves them on (`calls-and-ringing.md`).
- First reports to ask for: a call that rings a locked real phone with GirGir closed; Reply from a
  text's notification; Mute and Hang up from the call's notification; the Test ring.

## 1.24 / 0.71 (29 December)

- A thing beside you as a 3-hour status, with the 18+ window; Carioca's gathering, dragging, switches
  and seats round the table; one table per call (`games.md`). The ring that stops
  (`friends-and-texts.md`). One update at a time (`apps-and-updates.md`).
- Back, one step at a time, and the main page with the call still on (`call-screen.md`).
- The tab and the bubble: what is going on elsewhere, a reply over the table, the half-height bar
  (`call-screen.md`).
- First reports to ask for: hanging up while the other Android phone rings (both need this version);
  joining a table with computers; gathering a set with a thumb.

## 1.23 / 0.70 (29 December)

- Jakaroo with teams and computer players, deck skins, Carioca's jokers by side and the real joker
  rule (`games.md`). Everyone at a table needs this version: an older phone does not know Jakaroo and
  puts every joker on the right.
- First reports to ask for: a whole Jakaroo game on real phones; dragging a joker to the left end.

## 1.22 / 0.69 (29 December)

- Photos, sound and files that arrive (`friends-and-texts.md`); typing on an iPhone, SOS that asks,
  Text inside Pulse, faces you hold (`call-screen.md`); computer players (`games.md`); recorded
  sounds, pads in your voices (`music.md`); nothing wiped at start, calls as iPhone calls
  (`apps-and-updates.md`).
- First reports to ask for: a photo from an iPhone in Safari to Android; typing there; files opened
  from the Android app; the iPad app's calls with Bluetooth and on the lock screen.

## 1.21 / 0.68 (28 December)

- Pulse mode takes in Call mode (Wave), one React key (emoji, sound, both), only React and the
  message box at Pulse's bottom, hands-free stays on in Pulse (`call-screen.md`).
- Carioca's cards in motion, with sounds (`games.md`); drums on stands (`music.md`).
- SOS red past every edge. The strip on the owner's iPad was never reproduced: ask after this one.

## 1.20 / 0.67 (28 December)

- Own avatars and name fonts, Pulse (stream, tape, equalizer) with a picture key and a
  sound key, pads shared at any time (3 s at most), the guard (spam limits, mute, votes,
  admin), rules to agree to on first use, SOS by a 15 s hold with details, Carioca by
  dragging, the phone key split in two, the microphone back after a phone call, iPhone
  calls that recover after another app.
- What's new after an update (`apps-and-updates.md`): **every release adds an entry at the
  top of `NEWS` in `src/app/30c-news.js`**; `npm run check` refuses the version without one.

## 1.19 / 0.66 (28 December)

- Settings → Alerts was empty the first time Settings opened in the Android
  app: `setTabsMark` tagged the outer box before `#pttBox` inside it. Inner
  boxes go first now. Test the tabs on the FIRST opening.
- The iPhone "Add to Home Screen" steps say where Share is on that iOS.

## 1.18 / 0.65 (in PR #35, 28 December)

- The camera for scanning codes: closing the scanner, or the call linking,
  while the camera was still starting gave an error, or left the camera on
  behind the call. `startCamera` now checks `camEpoch` from its first line and
  again after `play()`. Found by the phone test's first run on GitHub.
- Both pages are made from `src/` from here on; `/v12/` is gone.

## One version for everyone

- **One version for everyone (owner, 27 December: "just make one possible
  version to be installed, and we all test it together"; still in
  development).** No betas and no separate stable version: a release goes to
  main, the website and every phone get the same build. The Beta switch in
  Settings and the beta steps in `android.yml` are gone, and a push to
  `ccr-32eee641-m96r46` no longer builds anything. Older notes below about
  betas are history. Still push only when the owner says so.

## Released: 1.07 / 0.54, build 117

- **Released: 1.07 / 0.54, build 117** (`android-1.07-5g0.54-117`, main
  763add8, 3 December 2026); the website is on No internet 1.07 / Internet
  0.54. **Most of 1.07 had never run on a phone** — it carried the whole of
  `missing-features` on the owner's word, so the family's first reports are
  its real test. Merges are merge commits pushed to main from the owner's Mac (its
  token now pushes workflow changes too; it cannot use the PR buttons). PR
  #24 (Mac session) is already included; leave it open unless the owner says
  to close it. **Push only when the owner says so**; a push to the working
  branch `ccr-32eee641-m96r46` makes a signed **beta** (a pre-release, the
  last three kept) that only phones with Settings → 🧪 Beta updates get.
  Release = bump `APP_VERSION` (both pages), `version.json`, `sw.js` caches,
  run the name-clash check (Lessons), merge into main with `--no-ff`, push,
  then check `/releases/latest` and the live `version.json` files. Next
  version: 1.18 / 0.65. **(PR #30, the ringtones, is merged as 1.08 / 0.55.)** Push the working branch BEFORE main, so its beta
  gets the lower build number and beta phones move on to the release.
  The local working branch can lack a merge commit made on GitHub: fetch,
  then merge `origin/ccr-32eee641-m96r46` first (a force push is refused).
  This Mac has no `gh`; read runs and releases from the public REST API.

## Session of 1-2 December, in short

- **Session of 1-2 December, in short:** Firebase and ringing (wake-up,
  ringing screen, Call / Ping on friends), the Worker's `/ring` (deployed,
  key added by the owner), Google key locked, Beta updates, Raise to ear,
  the fixed start screen, the new call screen in four steps (channel band,
  call bar, centre modes, mode screens), two name-clash bugs fixed (Add
  friend, the noise filter). Releases 1.01, 1.02, 1.03.

## Branch `missing-features`

- **Branch `missing-features` (3 December, not released; owner's order
  5, 6, 4, 1, 2, 7, 3 of the "missing main features" list; the owner
  stopped after 1: the live interpreter (2), live video (7) and iPhone
  parity (3) come later):**

## Released 1.00 / 0.47

- **Released 1.00 / 0.47 (1 December):** test build #94 of the working branch
  passed first (the native engine compiles), then merged into main with a
  merge commit and pushed from the Mac.

## Released 1.10 / 0.57

- **Released 1.10 / 0.57 (5 December): Music only** (2-bar layers play once, bars 3-4 empty). The engraved call bar, Settings in tabs and Vibration Off (working branch `ccr-32eee641-m96r46`, beta only) are NOT in it yet; next version 1.11 / 0.58.

## Released 1.01 / 0.48

- **Released 1.01 / 0.48 (2 December, build 98, `android-1.01-5g0.48-98`):**
  merged from the Mac with a merge commit (dd20747; the push to main with the
  workflow change was accepted). Website live on 101 / 48. iOS: `npx cap sync
  ios` and a simulator build pass; the owner installs on devices from Xcode.

## Released 1.02 / 0.49

- **Released 1.02 / 0.49 (2 December, build 101, `android-1.02-5g0.49-101`; main 334482a).**

## Released 1.03 / 0.50

- **Released 1.03 / 0.50 (2 December, build 106, `android-1.03-5g0.50-106`; main c43ac6b).**

## Released 1.04 / 0.51

- **Released 1.04 / 0.51 (2 December, build 108, `android-1.04-5g0.51-108`; main 301bbae).**

## Released 1.05 / 0.52

- **Released 1.05 / 0.52 (2 December, build 110, `android-1.05-5g0.52-110`; main 4f177fb).**

## Released 1.06 / 0.53

- **Released 1.06 / 0.53 (3 December, build 114, `android-1.06-5g0.53-114`; main 7a0bdea).**

## Version now 1.17 / 0.64

- **Version now 1.17 / 0.64** (`APP_VERSION` 117 / 64, `version.json`,
  caches `girgir-v117` / `girgir5g-v64`): 1.17 = the phone key that goes back
  or slides to hang up, a clear Talk key, a still Morse page, iPhone's Home
  Screen app as the one GirGir, a friend QR code, the website updating
  itself. 1.16 = the table games, one picker
  each for Share and Settings, the call bar that never moves, new claps, the
  one-step flick on Talk. 1.15 = both start pages in one look
  (below). 1.14 = the quality check below
  (answering in 1 s, End right after linking, the iPad layout). 1.13 = everything that was only in
  the betas (calls that ring, contacts, phone screens, call quality, music
  and trivia, the pill bar), the new call bar and the drawn pads.
  1.12 = two call fixes only, no new
  screens: a weak link no longer cuts the microphone for the rest of the call,
  and a relink offer always carries addresses (one-off invite calls recover
  after a network change; friend and group calls only get quicker with the
  beta's call code). 1.11 = the engraved call bar and
  the dial as one instrument, Settings in six tabs, Vibration Off silencing
  every buzz (looks and a setting; unseen on a phone: masks, `color-mix` and
  conic gradients in the Android WebView). 1.10 = a 2-bar layer plays once
  in a 4-bar loop (bars 3-4 stay empty). 1.09 = Music pads record from a real
  microphone when the new voice engine is on (`window.girgirRealMic` in
  `native-voice.js`; the page's microphone is a silent stand-in there), the
  No internet page keeps the text photos (`girgir-dmfiles`), and after an
  update the app reopens (`UpdatedReceiver`, MY_PACKAGE_REPLACED: tries to
  start MainActivity, always leaves a "GirGir is updated · tap to open"
  note; not yet seen on a phone). 1.08 = GirGir's own ringtones (Glow, Beacon; the GG signature kept for later). 1.07 = everything on
  `missing-features` — Bluetooth and car buttons, Move to a new phone and
  the locked backup file, call history, texts with friends in a call or not
  (with photos and voice notes), the controllable metronome with 2 or 4 bar
  loops and saved loops, guitar tuning, one touch system for the pads, and
  the Share menu's people tabs (TEXTS · FRIENDS · GROUPS with hold-or-end).
  **Most of 1.07 has never run on a real phone** (each entry above says so):
  it went out as a full release on the owner's word, so the first reports
  from the family are the real test. 1.06 = Music's loop, fun sounds
  and your own pads, and everything built after 1.05 (tap a friend to call,
  groups ring, shortcuts, invites open in the app, the half-ring dial,
  Settings and Share as hold menus, effects under Call, piano tuning and
  pedal, the body-beat pad, smooth sliders). 1.05 = the call bar on every
  screen, the tap fix, the arc as lines, Morse with the channel band and no
  header (the band's CSS no longer excludes `.morse-on`; the Morse screen's
  keying help is the ? on the key). 1.04 = Morse keeps the call bar,
  the mode arc as colour bars, Rejoin the last call. 1.03 = the call bar, the centre
  button's modes, each mode's screen, the noise-filter fix. 1.02 = the channel band and the Add
  friend fix. Before that, 1.01 / 0.48: wake-up and ringing, Call and Ping
  on friends, the fixed start screen, Beta updates, Raise to ear.

## Quality check

- **Quality check (27 December; released in 1.14 / 0.61).** Fixed:
  answering took about 6 s, as every offer waited out `GATHER_MS`; `gatherWait`
  sends once the addresses are enough (`addressesEnough`: a relay one when there
  is a relay) and quiet for 0.45 s, about 1 s now. Ending within 2 s of
  linking left the other phone in the call (`house.met` now, not only
  `callTalk`). iPad: the call screen is one centred column; two columns only on
  nearly square foldables (`min-aspect-ratio: 4/5`). The end screen keeps an
  invite call's name (`phone.pn`). The iPhone app has the location text.
  A test through the live service: route the GitHub Pages address to local files.
