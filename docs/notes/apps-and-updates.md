# The Android and iPhone apps, builds and updates

Plugins, installing, updating, invites opening in the app, Firebase, building on the Mac.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Android app

**Android app.** Signed releases are published on GitHub (signing secrets
`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD` are set). Install link:
`https://github.com/mottozo-gettingthere/girgir/releases/latest/download/Girgir.apk`.
First release `android-0.58-5g0.03-13` (code 113), installed on the owner's
main Android phone on 30 November 2026. It showed the 5G page's script on
the Wi-Fi page's markup ("Cannot set properties of null", a blank QR box,
`https://localhost/...` links, "Test this phone" opening a missing
`cell/diag.html`): Android's Capacitor server also answers `cell/` with the
root `index.html`, not only iOS. Fixed by naming pages in full (PR #7);
the self-updater is `UpdaterPlugin` + `native.js` (version code = 100 +
build number). Build 13 cannot update itself: at `cell/` its wrong page
loaded `cell/native.js` (missing), and the Wi-Fi page moves on to 5G mode
after 1.5 s, before the 5 s update check. Phones on build 13 reinstall once
from the install link (same key, settings kept). From build 20 the check
runs on the 5G page; tested in Chrome against the real release (download
and the "A new Girgir is ready" card). Build 24 was a test update (same
contents as 22). The owner's phone showed 5G 0.06 working on 30 November.
After the next release the app checks on each open or return to the screen
(at most every 30 minutes; builds 20-24 wait 6 hours), the card names the
build ("A new Girgir is ready: build N") and the start screen's bottom line
shows the installed build ("· build N"). Builds 30 and 32 share a name (0.62-5g0.09):
the owner's first phone (on build 22/24, 6-hour checks) had quietly
downloaded build 30, which Play Protect refuses, and kept offering it; the
fix was a manual install of 32. Since then `installUpdate` looks at the
releases again if the last check is over 10 minutes old (fetching only a
newer build), and a refused or cancelled install clears the check so the
next try fetches the latest. On 30 November (build 41 → 44) the owner
tapped Update, confirmed Android's "Update this app?", and the "ready"
card came straight back with nothing installed: coming back on screen
re-checked and re-offered, hiding Android's answer. Since then the card
stays on "Installing…" for up to 2 minutes, and a refusal shows Android's
reason (`code`, `message`; "blocked" for Play Protect or Auto Blocker) with
a Download button that opens the release in Chrome; the last result is kept
in `girgir-update-last`. The cause of that refusal is not known yet. After the
owner installed build 49 from the download page, the card still offered
build 44 (a saved "ready" note, offered without comparing it with the
installed build). Since then `native.js` reads the installed version code
at start (`installedCode`, from `Updater.info`) and forgets any saved update
that is not newer (`staleReady`), and Update does nothing if nothing newer
is left. **The WebView cache outlives app updates:** in build 49 the Internet
page said "You have 5G 0.11" (an old cached `app.js`) while the app ships
0.13, and the website's own update card nagged for ever. Since then
`MainActivity.forgetOldPagesAfterUpdate` clears the WebView's HTTP cache
the first time a new build starts (version code kept in SharedPreferences
`girgir_app`; localStorage untouched), and inside the app `checkVersion`
in both pages shows no website update card (`window.GIRGIR_NATIVE`).

## iPhone/iPad app

**iPhone/iPad app.** `android-app/ios`, opened with `npm run ios` on the
owner's Mac (Xcode 27.1). Builds and runs in the iPhone 18 Pro simulator;
not yet on a real device (the owner tests on a Wi-Fi-only iPad, on an
iPhone hotspot for mobile data). On iOS (and Android), Capacitor's file server answers
any address without a file name (`cell/`) with the root `index.html`, so
links inside the app name pages in full (`cell/index.html`). The app
answers `girgir://invite#<code>` links, which the 5G invite screen in
Safari offers as *Open in the Girgir app*. Unknown: whether the call
survives a locked screen; CallKit is the next step if not.

## Talking without opening Girgir

**Talking without opening Girgir (Wi-Fi 0.62, 5G 0.09, Android app).**
`PttPlugin` (`Capacitor.Plugins.Ptt`), set up from a section `native.js`
adds to Settings ("Talk without opening Girgir"):
- *Floating talk button* (`TalkBubble`), as the owner wants it: it pops up
  as soon as Girgir leaves the screen (Home, another app) and goes when
  Girgir is back, like chat bubbles. `MainActivity.onStop`/`onStart` →
  `PttPlugin.appVisible`; needs "Appear on top" (`SYSTEM_ALERT_WINDOW`).
  Only while someone else is linked (Wi-Fi 0.76 / 5G 0.22; before that it
  showed dimmed with no link): hold to talk (after 120 ms), two taps open
  Girgir; amber while talking; drag to move
  (remembered). On/off in `localStorage` `girgir-bubble`, passed to Android
  with `Ptt.setBubble` (kept in SharedPreferences); `Ptt.setActive` says
  whether a link is up.
  The first time the owner leaves Girgir during a link, `native.js` offers
  it once (`girgir-bubble-asked`) with a picture of the bubble ("Talk from
  any app", Yes, show it / Not now): before leaving with the back button,
  or on returning after Home or an app switch (`Ptt` `appVisible` events
  from `MainActivity`), since Girgir cannot show anything over the home
  screen without the permission. While dragged, a ✕ appears at the bottom;
  dropped on it, the bubble goes until Girgir is next left. It glows teal
  while the other person talks (pages send `girgir:hearing` from the `mic`
  message, so it works in the background → `Ptt.setHearing`).
  Owner wants next: an option to show it on the lock screen (not by
  default); needs a show-when-locked window, not built yet.
- **Storage gotcha:** the Wi-Fi page (`app.js`, `purgeStoredData`) wipes
  every `localStorage` key at launch except `KEEP_KEYS`. Any new setting
  shared by both modes or used by `native.js` must be added to
  `SHARED_KEEP_KEYS` there, or it is forgotten whenever the app opens in
  No internet mode. Until Wi-Fi 0.64 this erased the floating button
  setting, the ping sound and vibration, and the updater's notes.
- *Phone button*: Set, then press the button; its key code is kept in
  SharedPreferences `girgir_ptt`. Power, volume, Home, Back and Recents are
  refused. `MainActivity.dispatchKeyEvent` handles it while Girgir is on
  screen only. Samsung's side key is the power key and cannot be used;
  XCover/rugged PTT keys and Bluetooth buttons can.
- **Never add an accessibility service** (or notification-listener or SMS
  permissions) to the APK: Google Play Protect blocks installing a
  sideloaded app that asks for one, with no "Install anyway" ("App blocked
  to protect your device ... sensitive data"). Build 30 had one
  (`PttKeyService`, for the phone button in the background) and could not
  be installed on a Samsung S23 Ultra on 30 November 2026, with Samsung's
  Auto Blocker off; it was removed in the next build. Keys in the
  background need another way (media buttons through a media session for
  Bluetooth and headset buttons), or the Play Store later.
- Both send `ptt` → `girgir:ptt`; the pages talk while it is held (any talk
  mode; Open is already live). **Answered on the owner's phone:** the
  WebView may not START the microphone while Girgir is in the background:
  holding the bubble sent the talking state and the roger beep but no
  voice. Since Wi-Fi 0.70 / 5G 0.16, `holdMicForBackground()` in the app is
  "the floating button is on" (`window.girgirBubbleOn`, `girgir:bubble`):
  then the microphone is kept open (muted) for the whole link, so the
  bubble only unmutes it. With the bubble off the microphone stays free for
  other apps as before; a phone call still lets it go.

## Check for updates by the version

**Check for updates by the version (Wi-Fi 0.79, 5G 0.25).** A small ⟳
(`#verCheck`) sits beside the version and build at the bottom of the start
screen. Tapped, it checks at once (it spins): a newer one shows the
"Update to …" button (`#verUp`); otherwise a small boxed "✓ Latest"
(`#verNote`, or "Could not check" / "Offline" in amber) fades away after
about 3 s. Website: `checkVersion()` (now returns the latest version or
null). Android app: `native.js` (click on `#verCheck`, `checkUpdate()`
with the 30-minute wait skipped; `lastCheckOk` only when the release was
read and anything newer downloaded). Hidden in the iOS app (`no-vercheck`),
which has no updater.

## Before release 0.92 / 0.39, as the owner asked

**Before release 0.92 / 0.39, as the owner asked:**
- **Songs together is "coming soon"** (`SONGS_READY = false` in the song
  section): the songs card shows a coming-soon box, + Add a song is hidden,
  ♫'s "Play a song together" is disabled, the call help has no songs line.
  All the code above stays and works (true brings it back). The owner wants
  it back with an in-app AI: they have Claude API credit, and Gemini has a
  free tier; the key would live in the Worker's secrets, never the app.
- **People: circles only.** The list view (☰, `#btnPeopleView`) is hidden
  and `renderGroup` always draws circles; the saved `girgir-people-view`
  is ignored for now.
- **REC above the dial** (`#btnRec`, `.rec-deck`): a field recorder's key,
  brushed metal, a red dome in a chrome ring and a small light that blinks
  red while recording (`.on`). Moved out of `.ping-tools` (only ♫ left
  there). Left column: REC, dial, voice (12 px gaps); fits at 360 × 690.
- **Auto Blocker help** (`native.js`, `updateHelp`): when an update is
  blocked, or on a Samsung phone (`SM-`/`Samsung` in the user agent) does
  not install (not cancelled), a card says Auto Blocker may be on, with the
  steps (Settings › Security and privacy › Auto Blocker off, tap the update
  again, turn it back on) and *Download it instead*. Android gives apps no
  way to read the Auto Blocker switch, so it is told, not detected.

## Cross-platform

**Cross-platform (owner, 30 November: the website and the iPhone app must
stay in step with the Android app, at least the main functions).** The
pages are the same everywhere: the website (GitHub Pages, updated on every
merge to main by `deploy`), the Android app and the iOS app (`www/`, copied
by `scripts/build-www.mjs`; the iOS app needs `npx cap sync ios` and an
Xcode build on the Mac after each merge). What differs:

| Feature | Android app | iOS app | Website (Chrome / Safari) |
|---|---|---|---|
| Invite / join, talk, PTT / hands-free, ping, Morse, middle button, replay, voices, Sound sliders and tests, household over the internet | yes | yes (to check on the iPad) | yes |
| Plays through (speaker choice) | AudioRoutePlugin | Safari's output list (iOS 26+) | iPhone: loudspeaker or ear on iOS 26+, else loudspeaker only (sound.md); on a computer: output list; Chrome on Android: none |
| Network badge (5G / Wi-Fi) | NetPlugin | none (hidden) | Wi-Fi / DATA where the browser says |
| Floating talk button, phone button, phone-call pause | yes | no | no |
| Household on Wi-Fi with no internet (LAN) | LanPlugin | no | no |
| Updates | ⟳ + "Update to build N" | App Store / Xcode later (⟳ hidden) | ⟳ + "Update to 0.NN" |
| Staying linked in the background | call service | not yet (CallKit later) | while the page is open |
| Saving photos and videos | SaverPlugin (Gallery › Girgir) | share sheet | a download |
| Auto Blocker / Play Protect help on a failed update | yes (`native.js`) | no updater | no updater |
| Voices with strength ring, Ping pad, REC, Pulse, groups over the internet | yes | yes (to check on the iPad) | yes |

iPhone rules learnt: a page gets one microphone at a time (asking again
cuts the call's), so the mic test borrows the call's microphone when it is
open (`micIsOpen()`/`micRaw`); sound started long after a tap goes through
Web Audio (`decodeAudioData`), not a media element. Test new features in
WebKit (Safari) as well as Chrome; this cloud container has only Chromium,
so iPhone checks are done on the Mac (simulator or the iPad).

## iPhone: the Home Screen app is the only GirGir

- **iPhone: the Home Screen app is the only GirGir (owner, 28 December: "invite
  links open on Safari", "nothing happens to the Home Screen app"; Internet
  page; released in 1.17 / 0.64).** iOS opens every link in Safari, never in the Home
  Screen app, and the two share no storage, so Safari was taking the invites,
  the friends and the calls. No web page can change that.
  - **Safari is only a doorway** (`onAppleWeb`, `appleDoor`, `.ios-card`; owner:
    no "Use Safari instead"): it opens no line, room or call. It copies the
    invite, and once any friends it has from before (`carryText`, `GGCARRY1.`,
    `girgir5g-carry`); in the app Add → I have an invite → Paste takes both
    (`carryTake` adds, never replaces). A reply code (`E1A`) still lands in Safari.
    That card must never block the self-update (`quietNow` skips `.ios-card`
    unless just copied).
    The steps name where Share is on that iOS (`appleAdd`); a family iPhone 16
    Pro has iOS 18.7 (Share at the bottom), not iOS 26 or later.
  - **The website updates itself** (both pages: `autoUpLook`, `autoUpdate`,
    `freshWorker`): at start and on coming back (every 10 minutes at most), only
    when nothing is going on (`quietNow`), one reload, never a loop.
  - **Missed calls after the phone slept:** `lineProbe` / `lineBack` test each
    friend's line on return and replace a dead one, so a call under way rings.
  - **Ringing a closed website app** (web push; iPhone Home Screen, also Chrome):
    `webPushStart` fills `window.girgirPush` with `web: true`; the address is
    `wp:<a|f|m>:...` in the same `wk` field; `cell/sw.js` shows the note. It is
    offered only once the Worker answers `GET /wakekey`. **The Worker is deployed
    with this and PR #34 (28 December, checked live).** The signing key is made
    and kept by the Durable Object named "vapid". Delivery was seen in Chrome
    through Google; never yet on a real iPhone (the simulator cannot receive it).
  - **Add a friend shows a QR code** (`friendInviteCard`, `#friendQrSheet`) with
    Send invite, Copy link and Scan theirs; it used to go straight to sharing. It
    closes itself when they open it; an unsent invite is used again.
  - Trivia's set-up page slims at 404 and 322 px (container `games`), found in
    the 1.17 check: the lower call bar gave it room and Play was cut. After any
    change to the bar's height, sweep phone heights 560-860 for `#gameBox`.
  - Home Screen app on iPhone: iOS leaves the status bar out of the page's
    height; `height: 100vh` in standalone fills the screen (end of both CSS files).

## Test builds

- **Test builds:** the Mac's GitHub token cannot change workflow files
  (`workflow` scope missing: a push touching `.github/workflows/` is refused),
  so the build only runs on main (a release) or by hand: Actions → "Android
  app" → Run workflow → pick the branch (an APK artifact in a zip, no release,
  kept 14 days). *(Since 2 December: working-branch pushes publish signed
  pre-releases, see Beta updates; and the Mac's push to main with a workflow
  change was accepted.)*

## Building the Android app on the owner's Mac

- **Building the Android app on the owner's Mac (1 December):** Android
  Studio is installed (SDK in `~/Library/Android/sdk`). Its own Java is 25,
  which Gradle 8.14 cannot run on, so Java 21 (Temurin 21.0.13.1, same as
  GitHub's) lives in the owner's Google Drive:
  `~/Library/CloudStorage/GoogleDrive-mottozo@gmail.com/My Drive/Girgir/Tools/jdk-21.0.13.1+2/Contents/Home`.
  (28 December: that folder is gone; only Java 27 is on the Mac, too new for Gradle 8.14.)
  Build: `cd android-app && npm ci && npm run sync`, then in `android/`:
  `JAVA_HOME=<that path> ANDROID_HOME=~/Library/Android/sdk ./gradlew --no-daemon assembleDebug`
  (about 4 minutes the first time). The Gradle cache stays local (`~/.gradle`,
  about 1.1 GB): in a synced folder it would churn and corrupt. A local debug
  build is signed with a debug key, so it does NOT install over the released
  app; it is for checking that the code compiles. Phones get builds from
  GitHub. The owner's Drive folder `My Drive/Girgir/` has Tools, Builds,
  Backups and Logs (owner: big downloads go there to save the Mac's space;
  the Mac had 15 GB free).

## Firebase

- **Firebase (1 December):** project "GirGir" (`girgir-bd67d`), Android app
  `app.girgir`, no Analytics, no Gemini. `android-app/android/app/google-services.json`
  is committed on purpose (public IDs only, Google says it is safe; GitHub's
  builds need it, and a secret would need a workflow change this Mac's token
  cannot push). A copy is in Drive → Girgir. The private service-account key is
  separate: only into the Worker's secrets, by the owner in Terminal.
  The key in that file ("Android key (auto created by Firebase)" in Google
  Cloud → APIs & Services → Credentials) is locked (1 December): Android apps
  only, `app.girgir` with the release key's SHA-1
  `1C:C1:A1:DC:B4:0C:C3:6A:0A:7D:CC:D6:9F:2F:FC:50:B2:38:A5:17`, and only the
  FCM Registration and Firebase Installations APIs. So local debug builds
  (debug key) get no wake-up address; test wake-ups on GitHub builds. A new
  Firebase feature later (AI Logic for songs, App Check) needs its API added
  to that key. GitHub's "Google API key" alert, if it comes, is closed as
  restricted.

## Beta updates

- **Beta updates (owner, 2 December; released in 1.01; the workflow part done by a cloud session, `android.yml` "Publish beta"):**
  Settings → "Talk without opening GirGir" → 🧪 Beta updates (`#togBeta`,
  `girgir-beta` in `SHARED_KEEP_KEYS`, off by default). On: `native.js`
  `pickRelease()` reads `/releases?per_page=15` and takes the highest build
  number with a `Girgir.apk`, pre-releases included; off: `/releases/latest`
  as before (which skips pre-releases). The button says "Update to beta build
  N" (`ready.beta`). Toggling checks at once; turning it off drops a waiting
  beta. Build numbers are the workflow's run number, so the next stable
  release always updates a beta. Needs `android.yml` to publish working-branch
  builds as signed pre-releases (cloud session: the Mac token cannot push
  workflow files). `pttSettings` now always runs after the whole of
  `native.js` (setTimeout), as the Beta switch uses the updater's `store`.

## Invites open in the app

- **Invites open in the app (owner, 2 December: "inviting friends is opening
  browser instead of app"; not released; compiles).** Invite links are
  GitHub Pages https links, not verified App Links (that needs
  `assetlinks.json` at the root of `mottozo-gettingthere.github.io`, another
  repository: only with the owner's OK), so Android 12+ opens them in the
  browser. (1) The browser page on Android no longer takes the invite at
  once: a card "Ann invited you" with **Open in the GirGir app** (a real
  `intent://` link, which works where the automatic hand-over is refused
  without a tap) and **Use the browser** (then the invite carries on,
  `takeFromUrl(href, true)`); no app installed → the intent's fallback
  `?app=0` carries on with no card. (2) `Updater.links` ({can, on}: GirGir's
  link on in Android's "Open by default", `DomainVerificationManager`) and
  `Updater.openLinks` (that screen). After an invite reached the app through
  the browser (a `girgir://` launch), the start screen offers once "Open
  invites straight in GirGir?" (Show me / Not now, 10 s; `girgir-links-want`,
  `girgir-links-asked`, both in `SHARED_KEEP_KEYS`); Settings has
  "🔗 Open invites in GirGir" (Turn on / ✓ On). Note the HTML already has an
  iOS `#btnOpenApp`; the Android card's button is `#btnOpenAppA`.

## What's new after an update (owner, 28 December)

`src/app/30c-news.js`, `src/css/27-news.css`, both pages. The Commons' what's-new kit
(`~/claude-commons/kits/whats-new`) rewritten inside GirGir's one closure, dark and English.
- **Who sees what:** someone new, nothing. After an update whose entry has a `tour`: the tour,
  once, on a quiet start screen (`quietNow`, after the rules are agreed, never in a call).
  Updates missed in between add their slides (6 at most). After one without: a slim card, 9 s.
  Settings, More, What's new: every update, with See how it works.
- `girgir-news` holds the last version shown, shared by both pages. GirGir had no such mark
  before 1.20, so a phone with a name, friends or groups and no mark counts as 1.19.
- A ringing or starting call closes the tour. Back closes it. While it is up the page does not
  update itself.
- Left out of the kit: its own update check (`autoUpdate` and `native.js` do that) and its
  one-time tips (the owner dislikes instruction text on the call screen).
- Test: `phones({ news: true })` leaves it on; otherwise the harness marks it as seen.

## What people made survives updates (owner, 29 December; released in 1.22 / 0.69)

- **Nothing is cleared at start any more.** `purgeStoredData` used to delete every key and database that
  was not on a list (`SHARED_KEEP_KEYS`, `KEEP_KEYS`, both gone), so anything new and forgotten there was
  lost at the next launch. It now removes only `OLD_KEYS`. Older notes about those lists are out of date.
- Settings → Clear cache deleted all friends and groups. It now clears only the app's own files.
- The browser is asked to keep the storage (`storeKeep`).
- Tested: 1.21's storage opened with this version, both pages: groups, a friend, name, pad and unknown keys kept.
- Removing the app (not updating it) still deletes everything: Move to a new phone or a backup first.

## A GirGir call as a call of the iPhone or iPad (owner, 29 December; released in 1.22 / 0.69)

"Like Google Meet, Zoom, WhatsApp", no music card. `CallsPlugin.swift` (CallKit) and the iOS block in
`native.js`; `voip` in Info.plist's background modes.
- The system's call starts at `girgir:linked` and ends with the channel. The green sign, the
  lock screen, headset buttons, mute and hold are the system's.
- **The sound stays the web page's.** Our audio session only ever mixes: one that does not stops the page's
  microphone. `native.js` checks the sound 2.5, 5 and 8 s in; still broken = the call leaves the system,
  the sound is repaired and `girgir-syscall` is 'x' (off until switched on in Settings).
- **Register the provider at launch** (`load`): a call asked for right after the first registration was
  refused with error 7, "maximum call groups". It also tries once more after 1 s.
- Seen in the iPad simulator (iPadOS 27): the green sign, kept on the home screen, a tap on it returns, voice
  both ways, gone after End. **Not seen on a real device yet**: Bluetooth, the lock screen, a real phone call.
- Ringing with GirGir closed on iPhone still needs the paid Apple account.
- `backgroundColor` in `capacitor.config.json` ends the white flash at start.

## Late and double updates (29 December)
A download kept from an earlier check was installed although a newer build was out, so a second update followed. `installUpdate` always looks first now; checks every 5 minutes instead of 30, 1.5 s after opening; "Getting build N…" shows while it downloads.
