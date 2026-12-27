# Rules for working on Girgir

## Primary rule: Girgir stays in its own lane

Nothing done for Girgir may affect the owner's other GitHub repositories or
the live domains and businesses on their Cloudflare account. This rule comes
before any task, request or convenience. When a step could touch anything
outside the lanes below, stop and ask the owner first.

**GitHub: only this repository.**
- Read and write only `mottozo-gettingthere/girgir`. Never create, change,
  push to, comment on, or change settings of any other repository,
  organization setting, GitHub App or account-wide setting.
- Workflows in this repository act only on this repository (its releases,
  artifacts and Pages site).

**Cloudflare: only Girgir's own pieces.**
- Allowed to create and change only:
  - the Worker named `girgir-turn` (on `*.workers.dev`), its secrets, and its
    Durable Object class `Room`;
  - the Realtime TURN key named `girgir-test`.
- Never touch zones, DNS records, routes, custom domains, SSL, WAF, rate
  limits, page rules, email, Pages projects, other Workers, KV, R2, D1,
  billing or account members. Never attach `girgir-turn` to one of the
  owner's domains unless the owner asks for that specific domain in their
  own words, and then only a new subdomain that is not already in use.
- The deploy token `girgir-deploy` is deliberately limited to Workers
  Scripts, Account Settings (read) and Realtime, with no zone access. Never
  ask for a broader token.
- Before deleting or replacing anything on Cloudflare, check it is one of
  Girgir's pieces listed above.

**Secrets.** Never put a token, key or password in a file, commit, log,
chat message or PR. Tokens go only into GitHub repository secrets, the
Worker's secrets, or the session's secure credential form.

**Shared library (owner, 13 December 2026).** Writing to `~/claude-commons/`
on the owner's Mac is allowed and wanted: it is a local folder with no
remote, shared by all the owner's projects. File reusable findings there
with the `commons` skill and read it before UI, motion, security or legal
work. It is not a repository Girgir may push to, and nothing Girgir-specific
(names, tokens, Worker details) goes into it. Cloud sessions cannot reach
the Mac; they note a finding in their PR for a Mac session to file.

## Working with the owner

- Ask about five important questions inline at the end of a reply, about
  the objective, whenever it helps.
- They want the experience seamless and intuitive, with no clutter, and
  easy on the battery. Write for non-developers: plain steps, no jargon.
- **Design rules (from the owner):**
  - Pictures before paragraphs. Any page with more than a few lines of
    text (How to, Trouble connecting, help sections) uses emoji or
    illustrations with one short line each (`.steps` cards, `.icon-list`
    rows, `.tip-card`), never blocks of prose.
  - Big text and buttons, content centred on screen, notices at the
    bottom, pop-up cards for the steps that matter (see State).
  - The two modes are named for what they need, not the technology:
    **No internet** (Wi-Fi mode, `/`) and **Internet** (5G mode,
    `/cell/`), switched by the two big buttons at the top of both start
    screens (`.mswitch`/`.msw`; `.mode`/`.modes` are the talk modes).
  - Going back: the arrow at the top left (`#btnBack`) and Android's back
    button (through `native.js` to `window.girgirBack`), never a Back
    button at the bottom of a long page.
  - Corners follow their frame (owner, 5 December): a button, chip or
    key inside a rounded bar, card or sheet takes the frame's radius minus
    its gap to the frame, with a 6px floor, long buttons included. Set
    `--frame-r` and `--frame-inset` (padding + border) on the frame and use
    `max(calc(var(--frame-r) - var(--frame-inset)), var(--r-inner-min))`
    on what sits inside it, so the two always move together (the call bar's
    TALK key, the Offline mode card's button and the simple Loop card's
    chips already do). Circles and pills that are meant to be round stay
    round. Radii elsewhere sit on a 2px grid, font sizes on the `--fs-9`
    to `--fs-30` scale, accents on the colour tokens (`--mint`, `--violet`,
    `--amber`, `--orange`, `--rose`, `--sky`, `--sun`, `--deep`, `--white`, `--black`, plus the surface and text tokens `--bg`, `--panel`,
    `--panel-2`, `--line`, `--fg`, `--muted`, `--dim`). New colours that are
    within a few RGB steps of one of these use the token, not a new hex.)
- Testing is with family for now; monetizing comes later (Play Store,
  TestFlight, a private repository). Keep the app ID `app.girgir` unless
  they decide otherwise before the Play Store.
- Merge a PR only when they say so ("merge it"). PRs are opened as drafts;
  mark one ready before merging.

## Which session does what

Two kinds of Claude sessions work on Girgir, through this same repository:

- **Cloud sessions** (started from the phone or claude.ai, running on a
  temporary computer at Anthropic, in the owner's cloud environment
  "girgir"): the website (Wi-Fi mode and Girgir 5G), the Cloudflare Worker
  (deploys use the token saved in that environment), the Android app and its
  GitHub builds and releases, and Android-only features such as finding the
  other phone on local Wi-Fi. They cannot reach the Mac.
- **Mac sessions** (the pinned project "4G/5G cellular data version" in the
  Claude desktop app, whose chat hands work to threads on the owner's Mac):
  the iPhone and iPad app in `android-app/ios`, Xcode, the simulator and the
  plugged-in iPad, and fixes found while testing there.

Rules between them:
- Each works on its own branch and opens a draft PR; nothing merges until
  the owner says so.
- Before changing a file the other side is working on (often
  `android-app/native.js`, which both apps share), check for its open PR
  and wait for it to merge, or build on its branch.
- Whichever PR merges second first updates its branch from `main`, so
  nothing is overwritten.
- What either side learns that the other needs (a bug, a changed rule, a new
  state) goes into this file in its PR, so the next session of either kind
  starts from it.

## Where things are

- `/` Girgir, the Wi-Fi (offline) version: `app.js`, `index.html`,
  `sw.js`, `version.json`. Version shown as N.NN (`APP_VERSION`, now 106 = "1.06").
- `/cell/` Girgir 5G, the mobile data version, a separate web app on the
  same origin: `cell/app.js` (`APP_VERSION`, now 53, shown "5G 0.53"),
  `cell/sw.js` (cache `girgir5g-vN`), `cell/version.json`. Its own
  `girgir5g-` storage keys and caches; the name (`girgir-name`) is shared.
- `android-app/` the app for Android and iPhone/iPad (Capacitor 8.6.2) with
  both modes. `scripts/build-www.mjs` copies the site into `www/` and loads
  `native.js` first on both pages. `android/` and `ios/` are the native
  projects. See `android-app/README.md`.
- `turn-worker/` the Cloudflare Worker: TURN relay credentials (POST /) and
  the meeting point (WebSocket /room/<id>, Durable Object `Room`).
- `.github/workflows/`: `android.yml` (APK on every change; release when
  signed), `worker.yml` (deploys the Worker when `CLOUDFLARE_API_TOKEN` is a
  repository secret; it is not set, deploys are done from a session).
- `README.md` has the version history; `FINDINGS.md` the 2026 pairing
  investigation.

## Now (3 December 2026): read this first

- **One version for everyone (owner, 27 December: "just make one possible
  version to be installed, and we all test it together"; still in
  development).** No betas and no separate stable version: a release goes to
  main, the website and every phone get the same build. The Beta switch in
  Settings and the beta steps in `android.yml` are gone, and a push to
  `ccr-32eee641-m96r46` no longer builds anything. Older notes below about
  betas are history. Still push only when the owner says so.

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
- **Session of 1-2 December, in short:** Firebase and ringing (wake-up,
  ringing screen, Call / Ping on friends), the Worker's `/ring` (deployed,
  key added by the owner), Google key locked, Beta updates, Raise to ear,
  the fixed start screen, the new call screen in four steps (channel band,
  call bar, centre modes, mode screens), two name-clash bugs fixed (Add
  friend, the noise filter). Releases 1.01, 1.02, 1.03.
- **Owed next (owner's list):** test the ringing on the two Android phones
  (Accept, Decline, 30 s missed, Ping, Raise to ear; logs via Sound → 📋 Copy
  log); the Live interpreter (on-phone speech, translation, read aloud);
  more of GirGir's own ringtones (two built in 1.07, PR #30); "leave a text" after no answer; Bluetooth and
  car buttons (ConnectionService); Settings in tabs; the DM inbox; iPhone
  ringing (CallKit + Apple push, needs the $99 Apple Developer account,
  owner deciding); the effects equaliser (Effects mode has voices and
  strength only). The owner tests on real phones and sends screenshots,
  recordings and logs.
- **Branch `missing-features` (3 December, not released; owner's order
  5, 6, 4, 1, 2, 7, 3 of the "missing main features" list; the owner
  stopped after 1: the live interpreter (2), live video (7) and iPhone
  parity (3) come later):**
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
  - **Move to a new phone, and a backup file (item 6; Internet page;
    tested in Chrome, not yet on phones).** Settings → 📲 "Move to a new
    phone · Backup" (`#btnMove`, `moveOpen`, card `#moveSheet`): Send to a
    new phone · Bring from my old phone · Save a backup file · Open a
    backup file. An empty start screen shows a "📥 Old phone?" circle
    (`.fr-move`). **Phone to phone:** the old phone shows a QR / link
    `APP_URL#M1<22-char secret>` (`MOVE_RE`, taken by `houseInviteIn` and
    `takeHouseInvite`, so Join's scanner and opened links work); both use
    a pairing room of the Worker (room and AES key from `girgir-move|` /
    `girgir-move-key|` + secret; nothing new on the Worker). New phone
    says `hi` {name, dev}; the old phone asks "Send to the new phone?"
    (`askCard`), then sends the bundle in sealed `part`s of 9000
    characters (`MOVE_PART`, the Worker keeps notes up to 16 KB; `again`
    re-sends). The new phone shows what came (`moveConfirmIn`: name,
    friends, groups, songs, sounds, settings) and on "Bring them over"
    (`moveApply`) replaces settings, ADDS friends and groups (none lost),
    adds pads and saved loops (IndexedDB), reloads, and welcomes "Welcome
    back, Ann" (`girgir-moved` in sessionStorage). Then the old phone
    offers "Remove here" (`moveForget`: groups and the group in use) so
    two phones with the same member ids don't fight. The same member ids
    and `girgir-ftag` travel, so friends see the same person; the ring
    address (`girgir-push-token`) does not: friends get the new one at
    the next link-up. `MOVE_SKIP` lists keys that stay per phone (push
    token, log, updater, beta, native voice, last call…). **Backup file:**
    the same bundle, locked with a passcode (PBKDF2-SHA256 310 000 rounds,
    `passKey`, AES-GCM), `{girgir: 'backup', v, it, salt, iv, data}`,
    named "GirGir backup YYYY-MM-DD.girgir"; the app saves it to
    Downloads › GirGir (`SaverPlugin` kind `backup`, type
    `application/x-girgir-backup`); iPhone shares it; a browser
    downloads it. Open: pick the file, type the passcode (a wrong one asks
    again). Tested (scratchpad `t/move.mjs`, a stand-in pairing room
    `fakeRooms` in `t/harness.mjs`): friends, a group, name, a setting, a
    song and a pad sound moved; same member id; no push token; the old
    phone removed them; a backup with no readable names or keys, wrong
    passcode refused, restored on a third phone; 360 px wide fits.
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
  - **Texts with friends, in a call or not (item 1; Internet page;
    tested in Chrome).** One thread per friend (1-on-1 only; groups later),
    kept in `girgir5g-dm` {key: {m: [{id, at, me, s, st}], rd}} (400 a
    friend; texts over 30 days: a slim card asks once "Tidy up / Keep all",
    ignored = tidy, kept in `girgir5g-dmkeep` '30' / 'all'). **Opening a
    thread never links the voice** (owner): hold a friend's circle → Text,
    an inbox row, "💬 Leave a text" on the No answer card, or a tapped
    message notification opens `#dmSheet` (`dmOpen`, full screen, sized
    to `visualViewport` so the keyboard never covers the box; ← and Back
    close it). Talking takes **"Slide to call Bob"** (`dmSlideBind`: 85 %
    of the track; a tap or half a slide does nothing), or "🎧 Back to the
    call" when already linked. Ticks: 🕒 waiting, ✓ sent, ✓✓ delivered,
    teal ✓✓ read. Inbox: rows under the friends' circles (`#dmInbox`,
    `dmInboxPaint`, `listFold` 3), unread count; a teal count on the
    friend's circle (`.fr-unread`; missed calls are the red one, top
    left). **How a text travels** (`dmSend`): in a call with them, over
    the call (`txt` now carries `id`, `at`; the call's Text chat and the
    thread are one, `dmFromCall`, nothing twice); not in a call, when BOTH
    have Settings → Texts → "💬 Texts when not in a call" on
    (`girgir5g-dmaway`, off until asked: `dmAskOnce`, a slim card the
    first time a friend is added, or 9 s after opening for someone who
    already has friends; ignored = off; the friend's choice
    travels in `here` as `dm`, kept as `g.dm`): a sealed note in the
    friend link's room on the Worker, addressed to the friend's **text
    box** (`dmBox`: 12 hex of SHA-256 `girgir-dm|key|member`, so the
    call's own offers to their member id never replace it; this phone
    joins the room as its own text box, never as its member id), holding
    every text not yet confirmed (`dmNoteFor`, up to 9000 characters),
    which of theirs this phone has (`got`, ids) and has read (`rd`), plus
    a wake-up (`wakeSend(g, 'msg', id, b)`, the text sealed inside when
    under 2 KB). The other phone takes it from the wake-up or the room
    (`dmSync`, `dmNote`) and confirms; it looks in every friend's room
    on opening and coming back on screen (`dmSweep`, at most every 5
    min, 4 at a time); an open thread keeps its room open (live texting).
    Otherwise the text waits (🕒) and goes over the next call
    (`dmFlushCall` on `girgir:linked`). The Worker keeps a note a day
    (its rooms forget after a day): a phone off for longer, with no
    wake-up, misses it. Settings → Texts also has Keep texts (30 days /
    Always) and "📤 Save my texts as a file" (`dmExport`, a .txt through
    `backupWrite(blob, name, 'text/plain')`; SaverPlugin takes text/plain
    into Downloads › GirGir). `native.js` hands an opened message on the
    No internet page to the Internet page. Tested (scratchpad `t/dm.mjs`,
    stand-in Worker rooms `fakeRooms` now with `/house/`, `fakeNet` with
    wake-up bodies): a text by wake-up (sealed, ✓✓), by the room alone,
    read ticks, a live reply with a link, tap / half slide do nothing, a
    full slide calls, Bob off → waits → went over the call once, call
    chat in both threads once, Leave a text, Back, the ask card and the
    Settings switch, the thread at 360 × 690 and 320 × 568, the file.
    **Owner's answers (3 December):** texts outside a call are ON by
    default (`dmAway()` is true unless `girgir5g-dmaway` is '0'; no ask
    card any more), with very gentle alerts: texts use their own
    Android channel `girgir_msg` (low importance: no sound, no pop-up)
    and a light 8 ms buzz and a toast in the app. Photos and voice notes
    in texts: wanted, built later (not yet). The Worker's one-day note
    keeping may go to 7 days later (a cloud-session deploy; after that
    the sender's phone re-posts any text still unconfirmed). A
    **monthly backup reminder** (`backupRemind`, `girgir5g-backupat`): a
    slim card "Save a backup?" (Save / Later) 30 days after the last
    backup (the first start only sets the date), only with friends or
    groups, never in a call.
    **Photos and voice notes in texts (built, tested `t/dm2.mjs`):** 📷
    and 🎙️ beside the thread's box. They travel over a call (the Share
    pipeline, full quality; the room's notes are too small for pictures);
    outside a call one waits (🕒 "goes in your next call") and is sent when
    the two next link up (`dmFlushMedia` from `dmFlushCall`). Entries
    {id, at, me, k: photo|voice|video, n, mime, size, st, uri, where}; the
    files (photos and voice notes up to 25 MB) live in IndexedDB
    `girgir-dmfiles` (store `f`) so they open again (Open / ▶); a received
    photo or video is still saved in the Gallery (`dmMediaSaved` keeps its
    uri). Anything sent or received in a friend call through Share also
    lands in the thread (`sendMedia(blob, name, dm)`, `dmMediaOut`,
    `dmMediaIn`). The voice note is the plain voice, up to a minute, tap
    the microphone again to stop (`dmRecToggle`, holds the mic with the
    `micTesting` flag like the mic test; it is let go after).
    **3 days:** the Worker's group and friend rooms now keep notes 3 days
    (`HOUSE_TTL_MS`; pairing rooms stay 1 day) — **needs a deploy from a
    cloud session**. A text or photo still unconfirmed after 3 days
    (`DM_FAIL_MS`, counted from the last send) becomes ⚠️ "Did not reach"
    (`dmExpire`, on opening, at each sweep and 6 s after start): the sender
    gets one slim card "Did not reach Bob · Send again / OK" and the
    message shows "Send again" (`dmResend`). Before it expires, a sender's
    phone re-posts any unconfirmed text whenever it syncs.
    To check on phones: the wake-up's notification ("Message from Bob")
    and tapping it, the keyboard with the thread, sweeping with many
    friends.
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
- **Trivia, a full game (owner, 27 December: "full scale", never a repeated
  question, fun from start to winner; both pages; not released; tested in
  Chrome with 2-3 phones, not on real ones).** The Games section is the same
  byte for byte in both `app.js`; its CSS is the last block of both stylesheets.
  - `vendor/trivia.js` (`window.GirGirTrivia`, loaded when Games opens): 3,138
    written questions in 10 topics and 3 levels, plus makers that never run
    out. After any change to it run `node android-app/scripts/check-trivia.mjs`.
  - **Never repeat:** `girgir-trivia-seen` {b, e} keeps a 4-character key of
    every question a phone was shown; each phone sends its keys to the host at
    the start (`ghi`), who skips what anyone has seen. Editing a question's
    text changes its key, so it counts as new.
  - Modes (`GM_MODES`): Race, Board (turns, own pick counts double), Hearts.
    The old buzzer is a small button. The host's phone runs the show with
    timers (`gameT`): lobby, card, question, reveal, ranking, podium; three
    unanswered questions pause it. `game.took` allows one tile a turn: without
    it two quick taps took two and froze the board.
  - Messages are listed above `GAME_TYPES`. `gq` / `gans` / `gres` keep their
    1.12 fields, so older phones can still play a Race.
  - Sounds: `gameSound` (made in code, the switch is in the game's setup);
    felt through `buzz`, so Vibration Off silences it.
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
- **Music made playful, clean takes, a plucked guitar (owner, 26 December;
  both pages; branch `music-playful`, not released; tested in Chrome, not on
  a phone). Where older Music notes below differ (lanes, BPM / BARS / Snap /
  bell chips, `loopMore`, `loopBpmTap`, `loopBarsTap`, `metroBind`), this wins.**
  - **Takes:** all music goes through `musOut(ctx, fromLoop)` (never
    `ctx.destination`). A sung take, and recording your own sound in Mine,
    silences the music and the call (`musHush`; `syncDuck` respects
    `musQuiet`) and shows the beat as a big 1 2 3 4; "I'm wearing headphones"
    (`musPhones`, until the call ends) keeps it playing. Before, the beat
    from the speaker was recorded with the voice. A played take stores taps,
    so the loop is only softer (`musDuck`); taps are moved back by the
    phone's sound delay (`musLat`), and a strum keeps its spread.
  - **Page:** `#loopCard` = a line of speech, `.lp-band` (up to four
    `.lp-bud` that hop when their sound plays; tap = rest / wake, `l.z`,
    shared, older phones keep playing it; hold = Rest / Team up / Take off),
    `.lp-beads` (a light a beat) and Beats · Record · Sing · Play · More.
    More (`loopMoreOpen`): speed 🐢-🐇 in words (`loopSpeedWord`), Tap the
    speed, Short / Long (2 / 4 bars), Tidy timing (snap), Tick-tock (its ⚙️
    is the old metronome card), headphones.
  - **Guitar:** `gtPluck` / `gtString` (Karplus-Strong, cached by `dspKeep`),
    `GT_TONES` wood / rock / uke, sent as `g` in `note` and loop notes
    (missing = wood). The chord's fingers show on the neck; hold a chord =
    keeps strumming in time (`guitarJam`).
  - **Claps:** `bodyBeat` (several hands, a small room, five takes each).
  - **Test trap:** Chrome's fake microphone beeps by itself, so a "silent
    singer" test needs `--use-file-for-fake-audio-capture=<silent.wav>`, and
    a run where the beat should leak in to prove the test can hear it.
- **The main page's pill bar (owner, 27 December; Internet page; not released;
  tested in Chrome only).** `#homeBar` (`.hm-*`): Calls · Messages · Groups ·
  Settings, in place of the tools row. One list, three pages (`homeTab`,
  `homeSet`, `homePaint`, all drawn by `peopleRender`): Calls = friends, then
  Recent (`callsRow`, shared with the Calls sheet, "See all"); Messages = a
  row a friend, newest first, opening `dmOpen`; Groups = cards and + New
  group. Settings opens its sheet and the pill rests on it. Add and More are
  round keys beside the page's title. Badges: red missed calls (cleared by
  tapping Calls), blue new texts. Back goes to Calls first. The No internet
  page keeps its own row. Notices sit above the bar (`homeLift`, `--hm-top`), so
  it never moves under a thumb.
- **The call bar's next look: `prototypes/bar/`** (playground, not built):
  the owner likes Bold colour + Hand of cards and Light line + Reel. Rules
  from the owner: bottom keys never change job except the middle one; Talk
  always talks (a swipe on it moves between Call, Text and Morse); Morse is
  keyed on its own key. The interpreter is out of `CMODES`, waiting for Jisr.
- **Pulse as a gadget: scrapped** by the owner (the Pocket / Wheel / Board
  prototypes). Instead the call bar became part of Pulse (0.99 / 0.46,
  below): keep the current look and build on it.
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
  - **The website updates itself** (both pages: `autoUpLook`, `autoUpdate`,
    `freshWorker`): at start and on coming back (every 10 minutes at most), only
    when nothing is going on (`quietNow`), one reload, never a loop.
  - **Missed calls after the phone slept:** `lineProbe` / `lineBack` test each
    friend's line on return and replace a dead one, so a call under way rings.
  - **Ringing a closed website app** (web push; iPhone Home Screen, also Chrome):
    `webPushStart` fills `window.girgirPush` with `web: true`; the address is
    `wp:<a|f|m>:...` in the same `wk` field; `cell/sw.js` shows the note. It is
    offered only once the Worker answers `GET /wakekey`. **Owed: a Worker deploy
    (cloud session, owner's OK), together with PR #34.** The signing key is made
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
- **Table games and a calmer Talk (owner, 28 December; released in 1.16 /
  0.63).**
  - Talk's flick (1.16) is gone: see "One job a key".
  - **What's my word?** (2-8), **Ludo** (2-4) and **Carioca** (2-4), all in
    `vendor/tablegames.js` (both pages, loaded with Games); `app.js` only
    lends it sounds, the box and the link (`tableLoad`, `tablePick`). One
    message, `tg` (in `GAME_TYPES` and `RELAY_TYPES`), `k`: `st` (the whole
    state, host to all after every move and every 5 s), `join`, `act`, `hi`,
    `bye`, `end`. The host decides everything. A quiet phone (21 s) is played
    by the computer; guests see "went quiet" after 17 s without the host.
    Hands and the secret word travel in `h` to every phone and are only not
    SHOWN to the others: fine among family, not cheat-proof.
  - **Carioca as built** (house rules differ; the owner may correct): 108
    cards, 12 each; rounds 2 trios · trio + run · 2 runs · 3 trios · 2 trios +
    run · trio + 2 runs · 3 runs ("quick" = the first three); one joker at
    most per group when laying down; the ace low or high, never round the
    corner; add to groups from your next turn; ace 15, joker 25, J Q K 10. No
    stealing out of turn. `rules` is exported for tests.
  - Keys: `girgir-game`, `girgir-tables`, `girgir-words-seen` (kept by `/`).
- **Test builds:** the Mac's GitHub token cannot change workflow files
  (`workflow` scope missing: a push touching `.github/workflows/` is refused),
  so the build only runs on main (a release) or by hand: Actions → "Android
  app" → Run workflow → pick the branch (an APK artifact in a zip, no release,
  kept 14 days). *(Since 2 December: working-branch pushes publish signed
  pre-releases, see Beta updates; and the Mac's push to main with a workflow
  change was accepted.)*
- **Released 1.00 / 0.47 (1 December):** test build #94 of the working branch
  passed first (the native engine compiles), then merged into main with a
  merge commit and pushed from the Mac.
- **Building the Android app on the owner's Mac (1 December):** Android
  Studio is installed (SDK in `~/Library/Android/sdk`). Its own Java is 25,
  which Gradle 8.14 cannot run on, so Java 21 (Temurin 21.0.13.1, same as
  GitHub's) lives in the owner's Google Drive:
  `~/Library/CloudStorage/GoogleDrive-mottozo@gmail.com/My Drive/Girgir/Tools/jdk-21.0.13.1+2/Contents/Home`.
  Build: `cd android-app && npm ci && npm run sync`, then in `android/`:
  `JAVA_HOME=<that path> ANDROID_HOME=~/Library/Android/sdk ./gradlew --no-daemon assembleDebug`
  (about 4 minutes the first time). The Gradle cache stays local (`~/.gradle`,
  about 1.1 GB): in a synced folder it would churn and corrupt. A local debug
  build is signed with a debug key, so it does NOT install over the released
  app; it is for checking that the code compiles. Phones get builds from
  GitHub. The owner's Drive folder `My Drive/Girgir/` has Tools, Builds,
  Backups and Logs (owner: big downloads go there to save the Mac's space;
  the Mac had 15 GB free).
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
- **Name (owner, 1 December): "GirGir" from now on** for what people see. The
  app id `app.girgir`, storage keys, the repository and the Worker keep their
  lowercase names. **No big rename:** whenever a session edits or adds visible
  text, a page, a card or a screen, it writes "GirGir" there (and fixes the old
  "Girgir" in the text it touches); untouched text changes over time.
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
- **The start screen is one fixed picture (owner, 2 December; both pages,
  released in 1.01):** no top bar on the start screen (`body[data-view="setup"]`
  or no view yet hides `.bar` and the body grid becomes one row); Settings is
  a key in the tools row (`#btnStartSettings` → `openSheet(true)`), help is
  How to, and "Trouble connecting?" moved into How to. `#viewSetup` never
  scrolls: mode buttons, title, text, Invite / Join side by side, then
  `.start-lists` (Internet page: wraps `#friendsBox` + `#groupsBox`; No
  internet page: `#houseCardW`) takes the room left and scrolls inside, with a
  soft fade at its bottom; friends first, one row of circles sliding sideways
  (all shown, no "+N"); then the groups (`listFold` as before). The tools row
  (How to · Morse · [Test phone] · Settings) and the version sit at the bottom.
  Under 640 px tall the text line and mode subtitles hide. Measured with no
  scrolling or sideways overflow at 412 × 800, 360 × 690, 320 × 568, both
  pages, 5 groups and 7 friends. CSS at the end of `styles.css` / `cell.css`.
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
- **Dial B, Settings ring, notched keys, invite App Links (owner, 2 December;
  not released; compiles).**
  - Nothing selects text on a long press (`body` user-select none; inputs and
    chat messages `.st-msg` still can): held buttons brought up the phone's
    text cursor and magnifier.
  - The centre button's ring is the prototype's "B Half ring"
    (`ringOpen(o)`, SVG slices `.ma-sl` hugging the button, -162° to -18°;
    `arcAim` picks the slice under the finger or by direction once 22 px
    off the centre; `dialPick`, `ringHot`). The mode you are on is left out
    (Call stays while the effects are open); all six on the full tools.
  - Settings had a half ring of its own for a few hours (replaced by the
    fusen, below). Buttons that are held need `touch-action: none`, or the
    hold becomes a scroll.
  - Share and Settings (54 px) hug the centre (its wrap has -10 px margins)
    with a round cut where it sits: a CSS mask centred on the centre button
    (`notchKeys()` sets `--bx/--by/--br/--ix`; ResizeObserver and
    `paintLefty`). End and TALK keep the ends (`margin: auto`).
  - **Name clash learnt:** `ringPick(key, id)` is the friend-call menu; the
    dial's is `dialPick`.
  - Slices have round corners (`sector`, corner 7 px) and an icon inside
    (`MODE_ICONS` for the modes); the word rides OUTSIDE the rim on a curve
    (`textPath` on an invisible `.ma-rim` arc), as words squeezed inside
    the slices looked wrong to the owner. Ring depth 58 px.
  - Slim timed cards on phones (≤ 440 px) put their buttons under the text
    (a long "Save Bob as a friend?" was one word a line at 320 px).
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
  - A held finger lifts with a click on the dimmed backdrop: `markUp()`
    (in every hold binder) keeps that click from closing a ring or the
    fusen after a long, still hold.
  - The browser's invite card has "⬇️ No app yet? Get GirGir for Android"
    (`#btnGetApp`, the latest release APK).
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
  - **TEXTS is the first Share tab (owner, 3 December; not released).** Hold
    Share during a call → TEXTS, the tab nearest the bar, lists up to six
    friends with a thread, newest first, each `💬 Name · N new` opening
    `dmOpen(key)` over the call; with friends but no threads it lists them
    under NO TEXTS YET, with no friends at all one "Add a friend" button.
    Internet mode only — `app.js` has no DMs, so the tab is not in
    `FUSEN_SHARE` there. **The fusen is bound only to `#cdShare` on the call
    bar, so every tab in it is reachable during a call and nowhere else.**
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
  - **Clap is a body beat (owner: "more creative"; not released).** The six
    clap notes are six sounds, low to high: n0 STOMP 🦶 (deep drop, shakes
    the pad: `.quake`), n1 THUMP ✊, n2 PAT 🦵 (knee slap), n3 YEAH 🙌 (a
    crowd of claps), n4 CLAP 👏, n5 SNAP 🫰. Each tile has its own colour
    (`--g`), gesture animation and a comic word that pops out (`::before`,
    `--w`); the Ping pad's clap zones show the same pictures. Rolls: stomp
    380 ms, snap 200, YEAH 150 (a held YEAH! is steady applause), the rest
    260. Older phones hear six claps. The stomp's shake and big pop words
    are switches in Settings, both OFF by default (owner): 🦶 Stomp shakes
    the pad (`#togPadShake`, `girgir-pad-shake`, `body.pad-shake`) and 💥
    Big pop words (`#togPadWords`, `girgir-pad-words`, `body.pad-bigwords`),
    both in `SHARED_KEEP_KEYS`. No pop words for other instruments (owner).
  - **Tuning so each instrument plays like the real one (owner, 3
    December; piano built first, not released).** Under the piano keys,
    `#pianoRow`: 🎚️ tuning (`#pianoTuneBtn` → `pianoTuneOpen()`, a card
    `.mp-tune` registered as `holdPanel`: KEY ◀ ▶ (12), OCTAVE −1/0/+1,
    SCALE Easy (major pentatonic, the old notes) / Major / Minor (minor
    pentatonic) / Blues; `PIANO_SCALES`, `pianoTuneGet`, `pianoSemi`, kept
    in `girgir-piano-tune`, in `SHARED_KEEP_KEYS`) and the gold sustain
    **PEDAL** (`#pianoPedal`: hold = down, a quick tap locks it, a tap
    lifts it; `pedalSet`, `pedalNotes` up to 16, `noteEnd`). Keys show their
    note names (`data-note`). The exact pitch goes with each piano note
    (`s`), so the others hear the same key; with the pedal down a key's
    `noteoff` waits for the pedal. Tested with two phones: D minor +1 sent
    s 14 and Bob played it; pedal held / locked / lifted, noteoff on lift.
    **Guitar (owner, 3 December; branch `guitar-tuning`, built in its own
    worktree while the Music session releases 1.06 / 0.53):** `#guitarRow`
    under the strings: 🎚️ (`guitarTuneOpen`, `.mp-tune.gt`) and chord
    buttons (`#guitarChords`: G C D Em Am F E A Dm Open; a tap picks the
    chord and strums it, `guitarStrum`). PLAY Chords (default; each string
    plays the chord shape's fret, `GT_CHORDS`, × strings are silent and
    dimmed, `.dead`) or Notes (key and scale like the piano). TUNING
    Standard / Drop D / Open G / Open D / DADGAD (`GT_TUNINGS`, open strings
    as MIDI), CAPO 0-7, ✋ Palm mute (short damped notes, `opt.mute` in
    `heldNote` and the pluck, sent as `pm`). `guitarSemi(n)` gives semitones
    from E3 (MIDI 52); `instSemi(kind, n)` is the one place pads get exact
    pitches (piano, guitar; undefined = the old notes). Strings show note
    names at the left. Kept in `girgir-guitar-tune` (`SHARED_KEEP_KEYS`).
    Tested with two phones: C strummed × C E G C E and Bob got the same;
    Open G + capo 2 + mute reached Bob muted; Notes in C with capo 2 = D.
    Next (owner to pick): drum kit choice, marimba mallets, trumpet mute.
  - **One touch system for instruments and the game pad (owner, 3
    December: multitouch, haptics, touch intensity, long taps, swipes; on
    branch `guitar-tuning`).** `padTouch(el, {down, move, long, up})`
    follows each finger on its own (pointer capture): `p` has x/y, dx/dy,
    moved, speed, `vel` and `long` (380 ms still); `up` gets a flick
    direction (36 px in 320 ms) or cancelled. `touchForce(e)`: real
    `pressure` where the screen gives one (not 0 / 0.5 / 1), else the
    contact patch (`width × height`) against this phone's running average;
    0.45-1.3, 1 = normal. `touchBuzz(vel)`: a tap you feel, longer for
    harder hits, scaled by the Vibration setting (off = none).
    - Music pad: every finger plays (chords, two-hand drums), loudness by
      `vel` (sent as `v`, receivers play it), a slide onto the next zone
      plays it with the slide's speed; on a held guitar string a slide
      along it bends up to +2 semitones, on a trumpet valve up/down bends
      −2..+1 (`padBend`, `heldNote`'s `bend` via detune, sent as `nbend`,
      at most every 60 ms, in `RELAY_TYPES`). Ping pad: `vel` too.
    - Games: BUZZ fires on any finger's press (felt harder). Answers: press
      one (felt), slide to another to change your mind, let go to answer;
      or flick from where you pressed toward an answer (2 × 2 directions).
      Keyboard Enter still works (`e.detail === 0`).
    - Tested (CDP touch with `force`): two fingers held two piano keys;
      force 0.2 → v 0.64, 0.95 → v 1.3, buzzes 10 and 17 ms; a guitar bend
      reached Bob in 8 steps to +2; slide 0→3 answered 3, a flick right
      from 0 answered 1, a tap answered; BUZZ won.
    - Owner's answers (3 December): strength range wider (0.25 whisper to
      1.5 hard); Settings → 💪 Touch strength (`#togTouchStrength`,
      `girgir-touch-strength`, ON by default; off = every note 1); 📳 Feel
      TALK and the Morse key (`#togFeelKeys`, `girgir-feel-keys`, OFF by
      default: TALK buzzes 22 ms when talking starts and 8-60-8 when it
      stops; the Morse key buzzes while held, stopped in `keyToneOff`).
      Piano stays realistic (no bend); no hold-to-lock on game answers.
  - **The metronome, controllable (owner, 3 December; branch `metronome`,
    not released).** On the Loop card: the BPM chip, tap = the next usual
    speed up (`LOOP_BPMS.find(b => b > bpm)`), drag sideways = any speed
    40-200 (4 px a BPM, a buzz every 5; sent on letting go), hold = the
    metronome card (`metroOpen`, `.lp-metrocard`, a `holdPanel`). 🔔
    (`.lp-metro-btn`): tap = clicking all the time (`metroOn`: while the
    loop plays, records, or alone; the scheduler runs for it too:
    `loopTick`'s `playing` and `loopTimerSet` include `metroOn`), hold = the
    card. Card: SPEED − / + and 🥁 Tap (`metroTap`, average of the last
    taps within 2 s), BEATS per bar 2 3 4 6 (the loud click; the count-in
    stays 4), LOUDNESS (`metroGain`, 0-100, 60 = the old level), ✓ While
    recording (off: a take clicks only its count of 4), 🔔 All the time /
    ■ Stop. `metroClickAt(tt, j)` decides each beat; `loopBpmSet(nb, send)`
    changes speed keeping the beat. Speed is shared (the loop's `bpm`);
    clicks are this phone's only. `girgir-metro` {vol, bar, rec} in
    `SHARED_KEEP_KEYS`; `metroOn` stops at the end of a call. Under 380 px
    wide the chips row tightens. Tested with two phones: tap 96→112, drag
    → 90 reached Bob on letting go, tap tempo 500 ms → 120, 3/4 clicks
    AbbAbbA, a take with recording clicks off clicked only the count-in.
    **Owner's answers:** beats per bar are shared like the speed (`bar` in
    the loop message, `loopS.bar`; `metroBar()` = the shared value, else
    this phone's last pick), so everyone's loud click lands together. No
    flash: the loop's ribbon is the beat light, with stronger bar lines
    every `bar` beats (`--bs` on `.lp-lanes`) and the playhead running
    whenever the 🔔 is on, even with no loop. The 🔔 still starts off each
    call. Drag speed is fine. Not released yet (owner).
    **With the 2 / 4 bar loops (merged 3 December):** `loopS.bars` is the
    loop's length (2 or 4 bars, 8 or 16 beats, `loopBeats()`), `loopS.bar`
    the beats per bar; both travel in the loop message. Chips: BPM · BARS ·
    🔔 · Snap · 🥁 Beats (fit at 320 px). The bar lines are always the
    ribbon's `::after` with `--bs` = `metroBar() / loopBeats()`; the 16-beat
    strip only makes the faint beat lines denser. The metronome card opens
    just under the chips (like the Beats list), set in `metroOpen`.
- **Music: a loop, fun sounds and your own sounds (owner, 3 December;
  released in 1.06 / 0.53).** Mockup:
  https://claude.ai/artifact/Sp8PfeC3rZz6GyJ8NQqFsM . The calm Music screen
  has tabs 🎹 Play · 🎉 Fun · 🎛️ Mine (`musTab`, `musTabSet`, the pane's
  `data-mtab`) and the loop card (`#loopCard`) above the instruments. All of
  it is built in JS by `musInit()` (no markup in the HTML); on Fun and Mine
  every child of the pane except `.mus-keep` hides (so new rows on Play,
  like a guitar row, hide there by themselves). The old notes canvas and
  notes bar are hidden on the calm Music screen; Songs is the 📖 chip on the
  loop card (it clicks `#btnSongs`).
  - **Loop** (`loopS` {v, by, bpm, run, layers}; a layer is {id, ev: [{b:
    0-8 beats, s}]} or {id, vh: a voice's sound hash}). ● records 2 bars of
    what this phone plays: notes (a hook at the top of `playInstrument` when
    `me`), fun sounds, pads (`loopRecEv`, on the ¼ beat unless Snap is off);
    🎤 records 2 bars of singing from the call's microphone (`musCapStart`:
    `acquireMic`, then a ScriptProcessor on `micRaw`; `micPolicy` keeps the
    microphone while `musMic`). A count of four with clicks when the loop is
    not running, up to 4 layers (`LOOP_MAX`), ✕ per layer, ▶ / ⏸, tempo
    72-128 (`LOOP_BPMS`), 🥁 Beats (`LOOP_BEATS`: Pop, Hip-hop, Dembow, Body
    beat, Lullaby, Cowbell). `loopTick` (every 40 ms while running, 0.16 s
    ahead, 1.5 s while off screen) plays through `playInstrument(…, {at})`
    (new `opt.at`), `funPlay` and `musPlaySnd`.
  - **Every phone plays it:** each change sends `{t: 'loop', v, by, bpm, run,
    ph, L}` (`loopSend`); the highest `v` wins, then `by` (`loopIn`); `ph`
    (beats into the loop) lines the phones up, realigned only when over 0.3
    beat off. A new link gets it (`loopShare` in both `onopen`s). It ends
    with the call (`musCallEnd` on `girgir:channel` down).
  - **Fun** (`FUN_SOUNDS`, 16: airhorn, ba-dum-tss, sad trombone, crickets,
    scratch, applause, drumroll, boing, dun dun dun, ta-da, wrong, correct,
    boom, whoosh, cha-ching, laser): all made in `funPlay` from oscillators
    and noise, no clips (no copyright question). `{t: 'fx', id}`.
  - **Mine:** 8 pads (`musPads`) in IndexedDB `girgir-sounds` (store `pads`;
    the Wi-Fi page's start-up purge spares it). Empty pad: a tap opens its
    card (`#padSheet`: 🎙️ Hold to record, 📁 Pick a file (MP3, M4A, WAV,
    OGG; 25 MB at most), ▶, 🗑); a full pad: tap = play, hold 550 ms = its
    card. `mineTrim` cuts the silence at both ends, keeps 10 s at most and
    levels it; kept as 8-bit mu-law at 22050 Hz in base64 (`musEncode`,
    hash `musHash`, 16 hex). Sent once a call on first use: `snd` pieces of
    16 000 characters (`musPush`), then `padhit` {h}; a phone missing a
    sound asks with `sndwant` (only the owner answers, at most every 10 s).
    Voice layers travel the same way.
  - New messages `fx`, `loop`, `snd`, `sndwant`, `padhit` (`MUS_TYPES`, all
    in `RELAY_TYPES`). Back closes the pad card, then the Beats list
    (`musBack`). Names: the replay recorder already has `rec` and
    `finishRec`, the music pad `padStrike` / `padRelease` / `padHit`, so the
    loop uses `loop…` and the pads `mine…`.
  - Short phones: compact sizes under 760 and 620 px tall; the fun tiles
    show only their pictures when the grid is under 170 px (a container
    query). No scrolling at 412 × 800, 411 × 792, 360 × 690, 360 × 640 with
    4 layers and the piano pedal row (320 × 568 Play scrolls 5 px).
  - Tested in Chrome with two phones in a group over a fake home network: a
    ready beat in step on both (within 0.02 beat), tempo and a removed layer
    followed, a fun-sound layer recorded on the ¼ beats reached the other
    phone, a fun sound heard there, a pad's sound sent once, a sung layer
    arrived and the microphone went back to Ready. Playwright for tests:
    `npm install playwright-core@1.49.1` in the scratchpad (its Chromium
    1148 is in `~/Library/Caches/ms-playwright`).
  - To check on real phones: whether the loop from the speaker leaks into a
    hands-free microphone; how far two phones drift apart over minutes (each
    has its own clock; a change realigns them); picking files in the app;
    iPhone (Mac).
- **Music, the owner's answers (3 December; not released yet).** No iOS
  rebuild for 1.06 (owner: "no"); the iPad stays on its older build.
  - **2 or 4 bars** (owner: 4 now; longer loops later, in a paid pro mode,
    not built): `loopS.bars`, `loopBeats()` (8 or 16) is the one place for
    the loop's length; a layer keeps its own `n` (`loopLn`), and a 2-bar
    layer plays twice in a 4-bar loop (its second time drawn fainter,
    `.lp-dot.rep`). The chip `.lp-bars` ("4 over BARS") toggles; back to 2
    is refused while a layer is 4 bars long, and both are refused during a
    take. `loop` messages carry `bars` and a layer's `n: 16`; 1.06 phones
    ignore them (they hear the first 2 bars). `LOOP_EV_MAX` 128 (a loop
    message stays under 40 KB); `snd` takes up to 64 pieces (4 bars of voice
    at 40 BPM).
  - **"Still looping?"** (owner: ask after a while, stop if nobody
    answers): `loopAt` is the last change on any phone; after 5 minutes
    (`LOOP_ASK_MS`) the phone that changed it last shows a slim timed card
    (`loopAskCheck`, from `loopTick`): 🔁 Keep going (a `loopSend`, which
    resets every phone) / ⏹ Stop; nothing in 12 s = stop for everyone. The
    other phones ask only 90 s later (the last changer may have left). Any
    change from another phone closes the card (`loopAskClose`). Note: a
    newer timed card replacing it counts as no answer.
  - **Saved loops** (owner: yes): 🥁 Beats opens the list under the chips
    (so the chip closes it; it ends inside the Music area and scrolls
    inside): 📖 Songs · 💾 Save loop on top (Songs moved here from the chip
    row, which was full at 320 px), YOUR LOOPS (tap = plays it for everyone,
    ✕ twice to delete), then READY BEATS. Kept in IndexedDB `girgir-sounds`
    **version 2**, new store `loops` (`loopSavedLoad`, `loopSaveTap`,
    `loopLoad`, `loopDelTap`, `loopListPaint`), up to 30, named Loop N, with
    the sounds a voice layer or a pad needs (`snd`), so it comes back whole
    in any call. A build that opens the database as version 1 now fails to
    read the pads on that phone (only matters going back to an older test
    build).
  - **Keep a friend's sound** (owner: why not): `musPush` sends a pad's
    name and the sender's name with the first piece (`nm`, `by`); received
    named sounds are "gifts" (`mineGifts`) until kept. The pad's card shows
    "🎁 Keep a sound from this call" chips (`mineKeepGift`: the pad takes
    the sound, saved like your own); empty pads say "🎁 add" and the Mine
    tips line says who shared what.
  - Tested in Chrome with two phones (`three.mjs` in the scratchpad): 4 bars
    reached Bob, a ready beat played its 2-bar layers twice (66 of 66 notes
    in a round), Bob's 4-bar fun layer landed on beats 1, 5, 9, 13 and
    reached Ann, back to 2 refused, Save / Already saved / load (Bob
    followed), Still looping (Ann asks at 5 min, Bob only at 6.5, Ann's Keep
    closed Bob's card, no answer stopped both), Bob kept Ann's Beep, saved
    loops and kept pads survive a restart; no overflow at 412, 360, 320
    wide. The earlier Music test and the No internet page still pass.
- **Music, the owner's second answers (3 December; not released yet).**
  - Joining bars when switching to 4: the owner said "no" to repeating a
    2-bar layer to fill 4 bars; asked whether that means bars 3-4 should
    stay empty. Nothing changed yet (a 2-bar layer still plays twice).
    The brighter bar lines in 4 bars stay ("current look is good").
  - **Join and Mix** (owner: join "ok why not, but ... block abuse"; mix
    "yes, with prompt it cannot be undone, with don't show this again"):
    a tap on a lane (`.lp-lane.tap`) opens `.lp-mixcard` under the chips (a
    `holdPanel` with `keepFor = '.lp-lane.tap'`, so the lanes pick too; the
    shared outside-tap rule now respects `keepFor`). It lists every layer;
    pick two (`loopPick`, numbered 1 and 2). ⛓ Join = 1 then 2, two 2-bar
    layers into one 4-bar layer (the loop becomes 4 bars); 🔀 Mix = both at
    once into one layer (a 2-bar one plays twice inside a 4-bar one), which
    frees a place. Limits (`loopMixWhy`): never over 4 bars, at most
    `LOOP_EV_MAX` notes (same sound at the same moment kept once), a sung
    layer only with a sung layer (`loopVoiceMono` cuts each at its length,
    summed and kept under 0.85, a new own sound, `musPush`ed) within
    `LOOP_SND_MAX` (64 `snd` pieces), one every 4 s (`LOOP_MIX_GAP`), never
    during a take. It asks first in the card ("This can't be undone", ☐
    Don't show this again → `girgir-loop-mixok`, in `SHARED_KEEP_KEYS`).
    The full loop's line says "Full: ✕ one, or tap to mix".
  - **The bell asks too** (owner: "yes, better put safe guards to save
    resources"): the 🔔 is this phone's own, so only this phone asks.
    `metroAskCheck` (from `loopTick`): after `LOOP_ASK_MS` of the bell alone
    (`metroAt`, reset by any metronome touch or tempo change; 2 minutes,
    `METRO_ASK_SAVER_MS`, under the battery saver) a slim "Still ticking?"
    card; no answer turns it off (`metroStop`). Off screen it stops by
    itself after 2 minutes (`METRO_AWAY_MS`) and says so on return. It
    never replaces another timed card. While the loop runs the loop's
    question covers it, and a "Still looping?" Stop stops the bell too.
    The call ending stops it (as before).
  - **"Bob kept your Beep"** (owner: "cool ... a heart + floppy disk with
    an active saving circle animation"): keeping a friend's sound sends
    `sndkept` {h, by} (in `MUS_TYPES` and `RELAY_TYPES`). The keeper's
    circle shows `.pp-kept` on every phone (`circleKept`): 💾 in a turning
    ring while it saves (`musDbPut` now returns a promise when IndexedDB is
    done; at least 0.9 s), then ❤️ (⚠️ if it could not save). The sound's
    maker also gets a note (`toast`, once per person and sound).
  - Tested with two phones (`four.mjs` in the scratchpad): join (17 notes
    over 16 beats, the loop went to 4 bars, Bob followed), Cancel, Mix with
    "Don't show this again" (too soon refused, then 49 notes; no question
    after), the limits, two sung layers joined into 10 s (440 Hz then
    660 Hz on both phones), the bell (asks at 5 min, Keep, 2 min under the
    saver, no answer stops it, off screen stops it, loop and bell stop
    together), Bob keeping Ann's Beep (💾 then ❤️ on Bob's circle on both
    phones, "Bob kept your Beep ❤️" on Ann's), the card inside the Music
    area with its buttons in view at 412, 360 and 320 wide. `three.mjs`,
    `two.mjs` and the No internet page still pass.
- **Released 1.10 / 0.57 (5 December): Music only** (2-bar layers play once, bars 3-4 empty). The engraved call bar, Settings in tabs and Vibration Off (working branch `ccr-32eee641-m96r46`, beta only) are NOT in it yet; next version 1.11 / 0.58.
- **Bars 3-4 stay empty (owner, 5 December):** a 2-bar layer in a 4-bar loop plays once, in bars 1-2 (`reps = 1` in `loopTick` and the lane drawing; Mix and its sung version add each layer once). Older notes saying it plays twice are out of date.
- **Music, the owner's third answers (3 December; not released yet).**
  The owner: Join keeps its "can't be undone" question; the bell's timings
  stay (5 min alone, 2 under the battery saver, 2 min off screen); the pop
  when a sound is kept is sometimes ❤️ ⭐ 👏 🙌 👍, each animated; sung and
  played layers still can't be mixed. And "the loop looks quite
  overwhelming ... I don't know how to use the loop and layers ... not
  aware of the bell and snap buttons ... suggest a tutorial or make it
  intuitive". Then: simplify without losing the cool functions, and find
  loopholes that could hurt the phones' resources.
  - **Start simple, with ⋯ (`loopMore`)**: `#loopCard.lp-simple` (set in
    `loopPaint`) when there are no layers, no take, no bell and ⋯ was not
    tapped: only ● 🎤 and the text on top, and "🥁 Beats & saved loops ▾"
    with a small ⋯ chip (`.lp-more`) in the chips row; ▶ and the BPM /
    BARS / 🔔 / Snap chips are hidden by CSS. ⋯, a layer (a ready beat, a
    take, a friend's loop), a take or the bell bring the full row back
    (`.lp-chips.reveal`, a 0.5 s fade); with ⋯ it stays for the rest of the
    call (`musCallEnd` resets `loopMore`). Removing every layer goes back
    to simple unless ⋯ was used. The first time a loop brings the row, a
    few seconds later (when what the loop said has gone) the subtitle says
    "Speed, length, 🔔 and Snap are here now · ? shows them", once per app
    run (`loopRevealSaid`) and not after the tour was finished. The
    metronome session's 🔔 and BPM chips are part of this row: on an empty
    card they are hidden (use ⋯).
  - **The loop's tour**: `startTour(list, key, label)` (the call tour is
    `startTour()`; both end by `prefSet(key, 'done')`). `loopTourList()`
    lights one part of the card at a time and drops what is hidden (6
    steps on a simple card, 10 on the full one; the ⋯ step says the rest
    appears once a loop plays). The ? next to LOOP (`.lp-txt`, a button)
    starts it any time; `loopTourOffer(retry)` offers it once the first
    time Music opens (a slim "New to the loop?" card, 👀 Show me / Not now,
    9 s, default no, `girgir-loop-tour` 'offered' → 'seen' → 'done' in
    `SHARED_KEEP_KEYS`), never over another notice or card: while a timed
    card, a take, a panel or the pop notice (`ui.pop`) is up it tries again
    in 4 s, three times.
  - **The five pops** (`KEPT_POPS`): the keeper's phone picks one at random
    and sends it as `r` in `sndkept`, so everyone sees the same on the
    circle: ❤️ beat, ⭐ spin, 👏 clap, 🙌 raise, 👍 nod, each its own
    keyframes (`kp-*`) and colour; 30 px, emoji 18 px, on your own circle
    shifted to the left so it clears the ✎; none with reduced motion.
  - **Safeguards for resources (the owner asked for loopholes):**
    - `musGc()` frees this phone's own sounds (and their decoded buffers,
      about 2 MB for 24 s) that no pad, layer or take uses: after every loop
      change (`loopSend`, `loopIn`), pad set / remove and the end of a call.
      Saved loops keep their own copy in IndexedDB. `musUsed()` is the set.
    - `musKeep` caps sounds from others at 32 AND 12 MB
      (`MUS_THEIRS_MAX`), oldest first, never one a layer plays.
    - `musRate(cid, kind)` (top of `musMsg`): per sender, `fx` / `padhit` /
      `sndkept` 10 a second (bucket of 20) and `loop` 5 a second (bucket of
      10); the rest is ignored. `snd` pieces are not limited (they come in
      bursts; the 64-piece and 6-sound caps hold).
    - Saved loops: at most 25 MB of sounds in all (`LOOP_SAVED_BYTES`);
      "Saved loops are full: ✕ an old one".
    - Left for the owner to decide, not built: asking before sending a
      loop with sung layers over mobile data (about 0.7 MB per sung layer
      per friend), like photos over 1 MB.
  - Tested with two phones (`five.mjs`, `six.mjs`): the simple card at 412
    and 320 wide, ⋯ and the bell with no loop, the end of the call
    resetting it, a ready beat bringing the row (fade and line), the offer
    waiting for a notice, `musGc` (a loose sound freed, a layer's and a
    pad's kept), 14 × 1 MB of fake sounds trimmed to 11.4 MB with the
    layer's kept, 50 fun sounds in a moment playing 20, 30 loop changes
    seen 10, saved loops refused past 25 MB, the pop 30 px and clear of ✎.
    `three.mjs` and `four.mjs` now tap ⋯ before choosing 4 bars on an
    empty card; `two.mjs`, `wifi.mjs` unchanged and passing.
- **Reactions, global between modes (owner, 3 December: "animated reactions
  should be global between modes" ... "hold a circle and also hold the group
  name if you want it to express a general gesture or to all"; not released
  yet; both pages).** The five pops (`KEPT_POPS`: ❤️ Love, ⭐ Star, 👏 Clap,
  🙌 Cheer, 👍 Nice) are now something people send, from any call mode (the
  circles and the band are on every call screen; tested in Call, Text, Games,
  Music and Morse at 411 and 320 wide; the Interpreter shares the same band):
  - **Hold someone's circle** (`reactBindCircle`, called per circle from
    `circleBadges`): the hold strip (`holdPick`, now with options `plain`: no
    hold mark or charging ring, `title`: a line "TO BOB" above the five,
    `skip`: selectors that never start a hold, `.pp-x`, `.pp-rp`, `.pp-edit`)
    opens after 330 ms; slide and let go. The message `reactto` {r, by} goes
    straight to that person (`reactTo`: the pair link or the extra link;
    NOT in `RELAY_TYPES`, so a hub never passes it on); on both phones the
    pop plays on the OTHER person's circle (yours: theirs; theirs: yours).
    Others in the group see nothing. If the person cannot be reached directly
    (a Wi-Fi hub with 3+ phones and a roster id) a toast says so.
  - **Hold the group's name** (`#chanTab`, `reactInit`): "TO EVERYONE";
    `react` {r, by} (in `RELAY_TYPES`) to everyone: the pop on the sender's
    circle and a big burst of the same emoji with their name at the right of
    the band (`reactBand`, `.band-react`, 1.8 s).
  - A quick tap on the name still opens the group card and a double tap on a
    circle their card: after a hold the click that follows is ignored for
    0.7 s (`dataset.heldAt`, set in `holdPick`, read by the chanTab handler
    and the circle's click). `touch-action: none` on other people's circles
    and the tab, or a touch hold becomes a scroll.
  - Limits: one reaction per 220 ms per phone (`reactAt`); receivers apply
    `musRate` to `react` and `reactto` (10 a second). A light buzz on send,
    and on the person who is reacted to.
  - **A pop is no longer lost when the circles are redrawn** (`renderGroup`
    clears the row): `keptLive` remembers the pop in flight and
    `reactLive` (called from `circleBadges`) puts it back.
  - Not discoverable by itself: the call help (?) has a "Reactions" line
    (`CALL_HELP`); no pop-up or mark on the circles (owner dislikes clutter).
    Could be added to the call tour if the owner wants.
  - Tested with two phones (`eight.mjs`): hold + slide on a circle in each
    mode (pop on both, only the two), hold on the name (pop on the sender's
    circle on both phones and the burst with the name on the other), no card
    or group sheet opens after a hold, a tap on the name opens the group card,
    a double tap their card, the pop survives a redraw, 50 reactions in a
    moment show 20. `wifi2.mjs` (No internet page): the name's strip and burst.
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
- **Released 1.01 / 0.48 (2 December, build 98, `android-1.01-5g0.48-98`):**
  merged from the Mac with a merge commit (dd20747; the push to main with the
  workflow change was accepted). Website live on 101 / 48. iOS: `npx cap sync
  ios` and a simulator build pass; the owner installs on devices from Xcode.
- **Released 1.02 / 0.49 (2 December, build 101, `android-1.02-5g0.49-101`; main 334482a).**
- **Released 1.03 / 0.50 (2 December, build 106, `android-1.03-5g0.50-106`; main c43ac6b).**
- **Released 1.04 / 0.51 (2 December, build 108, `android-1.04-5g0.51-108`; main 301bbae).**
- **Released 1.05 / 0.52 (2 December, build 110, `android-1.05-5g0.52-110`; main 4f177fb).**
- **Released 1.06 / 0.53 (3 December, build 114, `android-1.06-5g0.53-114`; main 7a0bdea).**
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
- **The owner's phone:** Samsung S23 Ultra, Android, about 411 × 792 CSS
  px inside the app (a 735 px tall call view), drawn edge to edge under
  the status and navigation bars. Family test phones too; an iPad on the
  Mac side.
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
- **Hidden for now, on the owner's word:** the people list view, Share's
  Text chip. (Songs together is back on since 0.94 / 0.41.) Most "toasts" are gone; only notes with no other sign stay.
- **How the owner works:** sends screenshots and screen recordings from
  the phone (look at every frame: `ffmpeg -vf fps=1,scale=360:-1,tile=6x2`
  makes contact sheets); ends requests with "merge it" when they want a
  release; wants about five questions at the end of every reply; dislikes
  clutter, pop-ups and anything that slides or scrolls on the call screen;
  everything must sit inside the screen at 360 to 412 px wide.

- **Calls page with no friends (27 December; released in 1.15 /
  0.62).** It looks like the page with friends: `homeStart()` puts four
  tiles (Add a friend, One call, Join, Make a group) where friends go. The old
  "Talk from anywhere" start is never shown (`has-people` is always on);
  `#btnCreate` / `#btnJoin` stay hidden and the tiles click them.
- **No internet start page in the new look (1.15).** Same switch,
  title, cards and `#homeBar` as the Internet page (`homeRender` in `app.js`;
  CSS copied from `cell.css` to the end of `styles.css`: change both). Create
  and Join are tiles; saved friends and groups show only with `girgirLan`
  (Android app). Messages and Groups lead to `cell/index.html?home=msgs|groups`,
  which opens that page without starting a call. How to, Morse and Test phone
  are in More.
- **Quality check (27 December; released in 1.14 / 0.61).** Fixed:
  answering took about 6 s, as every offer waited out `GATHER_MS`; `gatherWait`
  sends once the addresses are enough (`addressesEnough`: a relay one when there
  is a relay) and quiet for 0.45 s, about 1 s now. Ending within 2 s of
  linking left the other phone in the call (`house.met` now, not only
  `callTalk`). iPad: the call screen is one centred column; two columns only on
  nearly square foldables (`min-aspect-ratio: 4/5`). The end screen keeps an
  invite call's name (`phone.pn`). The iPhone app has the location text.
  A test through the live service: route the GitHub Pages address to local files.

## Lessons learnt (check before writing code)

- **Sound has one rule (0.96 / 0.43): `micPolicy()`.** Never open or free
  the microphone directly, never add a timer for it, never call
  `getUserMedia` for audio outside `acquireMic`. Change what `micNeeded()`
  says and call `micPolicy()` on the event. The chip (`paintMicChip`,
  `micState`) must show any new state. The owner found hidden automatic
  sound behaviour confusing, then asked (0.97) for repairs to be automatic
  and silent: repairs react to events at once; the chip turns red only
  when the microphone cannot be had. Never add a timer that switches the
  microphone on or off.
- **After the plain-voice fallback (`micGoDirect`) the raw microphone
  track may be disabled** (it is gated as the outgoing track between
  talks). `audioRebuild` now re-enables `micRawTrack` before rewiring;
  before 0.97 a rebuild after the fallback sent silence until a restart.

- **Name clashes** in the one-closure `app.js` files: `playNote` (ping
  tones), `localOnly(sdp)`, and the CSS class `.pop` (the pop-up card), and
  `friendByTag(ft)` (friends by their phone tag; the wake-up lookup is
  `friendByWakeTag`). A second `function` of the same name silently replaces
  the first: 1.01 shipped with Add friend broken this way.
  Same with `var`: the clean call screen's flag was `cleanOn`, the wind and
  noise cleaner's too, so from 1.01 the clean screen switched the voice filter
  on (and reset the setting); the screen's flag is now `cleanScreen`. Before a
  release: `grep -oE "^(async )?function [A-Za-z0-9_$]+|^(var|let|const)
  [A-Za-z0-9_$]+" app.js | awk '{print $NF}' | sort | uniq -d` must be empty
  (cell/app.js: only the unused `showNet(a, b)`).
  Grep a name before using it.
- **Escapes in tool input:** a `\uXXXX` (four hex digits) typed into a
  session's tool call (Write, Edit, a heredoc) arrives as the character
  itself, so `\u2019` becomes a curly apostrophe in the file and an Edit
  looking for `\u2026` will not match. Write `\u{2019}` in new code
  (same meaning in JavaScript) or build the backslash with `chr(92)` in Python.
- **Both `app.js` files share most code byte for byte.** Patch them with the
  same exact-string replacements and check each count is 1 in both; the
  Wi-Fi page (`index.html`, `styles.css`) gets the same markup and CSS.
  `cell.css` loads after `styles.css`, so blocks appended to both work.
- **Storage:** a new `localStorage` key used by both modes or by
  `native.js` goes in `SHARED_KEEP_KEYS` (`app.js`), or the Wi-Fi page
  wipes it.
- **Width:** anything in the header that cannot shrink sets the page's
  width (0.91 fix). Measure `document.documentElement.scrollWidth` against
  `innerWidth` at 360 and 412 px after any header or layout change.
- **Edge to edge:** `body` pads the safe areas; things inside a view must
  not add `env(safe-area-inset-*)` again; fixed elements (`.callbar`,
  `.bar-mini`, notices) must (0.93 fix).
- **Sound in tests:** measure what the other phone gets with `getStats`
  `inbound-rtp` `audioLevel` (Web Audio levels of remote streams read 0 in
  headless Chrome). Voice levels: render offline with a voice-like sweep
  (sawtooth with vibrato through a lowpass); a pure sine is cancelled by
  the pitch shifter's crossfade and misleads.
- **GitHub from a cloud session:** the GitHub MCP tools are retired and
  `gh` porcelain fails (GraphQL is refused): use `gh api` REST (create a
  draft PR with POST `/pulls`, edit with PATCH, `/pulls/N/ccr/ready_for_review`,
  merge with PUT `/pulls/N/merge` and `merge_method=squash`, checks at
  `/commits/<sha>/check-runs`). Force-pushing the working branch was
  refused; after a squash merge, merge `main` into the branch instead.
- **Release check after a merge:** wait for `build`, `deploy` and
  `report-build-status`, then read `/releases/latest` and the live
  `version.json` files.

## State (history, oldest first; later sections win)

**Girgir 5G pairing.** With the Worker, an invite is one link
(`#P1<22-char secret>~Name`); the other phone taps Join and its answer goes
through the meeting point (AES-GCM sealed notes; room and key derived from
the secret). The pairing then relinks the same call by itself after network
changes: the inviting phone re-offers (10, 10, 20, 30, then 60 s apart),
the other asks once per outage, and a call down 5 minutes ends on both
phones. The meeting point socket closes while a call is up (opens again on
a drop or 9 s of heartbeat silence); End also goes over the call. Without
the Worker or internet, the old two-way codes (`E1O…`/`E1A…`) still work.

**Worker.** Live at `https://girgir-turn.mottozo.workers.dev`, with the
TURN key `girgir-test` stored as its secrets. Allowed origins: GitHub Pages,
`https://localhost` (Android app), `capacitor://localhost` (iOS app).
Deployed from a session with wrangler 4.160.1:
`cd turn-worker && CLOUDFLARE_API_TOKEN=proxy-injected npx wrangler@4.160.1 deploy`.
The real token (`girgir-deploy`, expires 27 February 2027) is a network
secret of the owner's cloud environment "girgir" and is injected by the
proxy; never ask for it in chat. That environment also allows
`girgir-turn.mottozo.workers.dev` and `mottozo-gettingthere.github.io`.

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

**iPhone/iPad app.** `android-app/ios`, opened with `npm run ios` on the
owner's Mac (Xcode 27.1). Builds and runs in the iPhone 18 Pro simulator;
not yet on a real device (the owner tests on a Wi-Fi-only iPad, on an
iPhone hotspot for mobile data). On iOS (and Android), Capacitor's file server answers
any address without a file name (`cell/`) with the root `index.html`, so
links inside the app name pages in full (`cell/index.html`). The app
answers `girgir://invite#<code>` links, which the 5G invite screen in
Safari offers as *Open in the Girgir app*. Unknown: whether the call
survives a locked screen; CallKit is the next step if not.

**Girgir 5G look (0.05).** The owner wants it plain and big: bigger text
and buttons on the setup, invite and join screens (`cell/cell.css` only, the
Wi-Fi app unchanged); a highlighted pop-up card (`pop(title, text, kind)`
in `cell/app.js`; kinds ok, info, err) for the steps that matter (invite
sent, link copied, connected, errors); programming errors are never shown
as such (`friendly()`). The invite screen opens at once ("Making your
link…") and the one-link invite is ready as soon as the meeting point
answers (about 0.3 s), with the offer sent after it. In the app, Join picks
up an invite already on the clipboard; a link pasted into the box joins
straight away.
From 0.06 the start, invite, join and reply screens sit in the middle of
the screen with centred text, and updates and reminders (`#updateBar`,
`#resumeBar`, `#installBar`, in `.notices`) slide up as cards at the bottom.
Pop-up timing, as the owner asked: one that needs the person (kind `err`)
stays until OK; the others stay long enough to read in full (3 s + 0.4 s a
word), then go.
The Wi-Fi app has the same look from 0.59 (appended at the end of the root
`styles.css`; `pop()`/`friendly()` in `app.js`), and its *Camera not
working?* text way in is a clear box instead of small print.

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

**Household (owner's plan, 30 November).** People stay linked after one
invite, through Wi-Fi drops, closing the app and restarts; opening Girgir
reconnects everyone it can reach. Everyone hears everyone (an intercom);
choosing who to talk to comes later. For home use, connecting when the app
opens (or when someone talks) is fine. "Start with the phone" is an
optional setting. Test household: 3-5 phones. Steps: 1 over the internet,
2 on Wi-Fi without internet (local discovery), 3 start with the phone and
the lock-screen option. Mockup: https://claude.ai/artifact/SFX1uWMqvHPtCKXFUpvg4i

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

**Dial, ?, message box, round middle button (Wi-Fi 0.83, 5G 0.29).** The
dial has no words under the knob (`.dial-name` hidden; PTT / FREE above),
a 3D knob (lit top left, rim, shadow) and a bold 6 px pointer. The ? sits
low in the gap between a button and its neighbour, the same on both
screens: under Ping towards the talk button, under the key towards send.
The voice screen's message box sits close under the buttons with its empty
note centred. The middle button is a true 74 px circle (the bar's middle
column is 84 px; on the owner's phone it came out oval).

**Ping: bell, hold ring, instruments (Wi-Fi 0.84, 5G 0.30).**
- Ping shows a bell (`#pingIc`). While held, a ring fills round the
  OUTSIDE of the button over 5 s (`.ping-wrap.holding::before`, a conic
  gradient animated through `@property --ping-p`; amber from the urgent
  ping at 0.55 s), since a thumb hides the inside; each ping or note sends
  a ring out (`pingRipple`).
- Ping can be an instrument (`PING_KINDS`: ping, piano, guitar, marimba,
  trumpet, drums, clap, cowbell; `pingKind`, not kept between calls),
  chosen in the Sounds card (the voice button, or ♫ at Ping's top corner,
  `#btnPingKinds`). A tap plays a note here and sends `{t: 'note', k, n}`
  to every phone (relayed in hub mode, `RELAY_TYPES`), which plays it with
  `playInstrument` (Web Audio synths, no files): higher on the button is a
  higher note of a pentatonic scale (n 0-5); drums are kick / snare /
  hi-hat bottom to top. No urgent ping or alarm in this mode. Name clash
  learnt: `playNote(ctx, n, t0)` already plays the ping tones, so the
  instrument player is `playInstrument`.
- ↺ (`#btnNormal`, at the voice button's corner) shows whenever the voice
  or Ping is not normal and puts both back in one tap.

**Help cards and the ? (Wi-Fi 0.85, 5G 0.31).** The call screen's ? used
to open the whole How to page (pairing steps, a tall "Show me around" box,
folding rows): not about the call, and not lined up. Now it opens "The call
screen" (`openCallHelp`, `CALL_HELP`): a card like the Morse key's "How
keying works", one emoji, a bold title and a line per control (talk, dial,
voice, Ping, instruments, middle button, Replay, Sound, Relink, + Person,
End), with *Show me around* (the tour) and *More help* (How to). Both cards
share `.help-dl` (a 48 px picture column, rows divided by a faint line);
the keying card's keys are emoji too. Every small round button (`?`, ♫,
↺; `.corner-q`) has one look: 28 px, teal ring, soft shadow. On How to,
*Show me around* is a normal button again (`.tour-again`).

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

**Pulse 2: chat, photos and videos, recording, circles, songs (Wi-Fi 0.87,
5G 0.33).** The stage is called **Pulse**; its current view is written on
its top edge ("PULSE · CHAT", `#stageTitle`).
- **Chat** tab: text to everyone (`{t: 'txt', s}`, 500 characters), and
  shared things (location, photos, videos, voice notes) as rows.
- **Photos and videos** (Share; files are left out on purpose, for safety):
  sent over the call's data channels in 48 KB base64 pieces (`sendMedia`:
  `fstart`, `fchunk`, `fend`; waits while a link has over 512 KB queued, so
  talking keeps up; relayed in hub mode). On mobile data (the badge, or
  `navigator.connection`) anything over 1 MB asks first (`askCard`); no
  size limit on Wi-Fi. The receiver saves it straight away, no preview:
  the Android app through **`SaverPlugin`** (`Capacitor.Plugins.Saver`:
  start / append / finish / cancel / open; MediaStore Pictures, Movies,
  Music / Girgir on Android 10+, app storage + FileProvider before; only
  image, video and audio types), a browser as a download. *Open* shows it
  in the phone's own app. iOS app: no Saver yet; *Save* uses the share
  sheet (`navigator.share` with the file).
- **Recording**: ⏺ (`#btnRec`; since 0.92 the REC key above the dial) records
  a voice note with the voice effect (`recToggle`, up to 5 min), listed in
  Clips with ▶, Send (as a voice note) and ✕.
- **Circles** (`circleBadges`): a mood emoji (Your circle card: tap your
  own circle, or Settings → Your circle; `girgir-mood`), the talk mode (✋
  PTT / 🎧 Hands-free, always), and if chosen battery and network
  (`girgir-show-batt`, `girgir-show-net`), sent as `{t: 'prof'}` on change
  and every 20 s. A ping nudges the sender's circle on every phone with a
  🔔 (`nudgeCircle`), and Ping grows while pressed and wiggles when sent.
- **Songs**: Music → 💾 Save names the last run of notes and keeps it on the
  phone (`girgir-songs`, up to 30); 📖 lists them with ▶ (here) and 📢 (to
  everyone, sent as notes).

**Voice and instrument on circles; one release with the iPad fixes (Wi-Fi
0.88, 5G 0.34).**
- The profile (`{t: 'prof'}`) also carries `voice` and `inst`; a circle
  shows them at its bottom left (`.pp-fx`: e.g. 🦇🥁). The voice badge
  pulses and glows while they talk; each note they play flashes their
  circle in the instrument's colour and makes the instrument jump
  (`noteGlow`, also for your own notes). Sent again whenever either changes.
- Recordings (⏺) have 💾 Save (`saveBlob`): into Music › Girgir in the app
  (Saver), a download in a browser.
- Where things are kept on an Android phone (made by Android itself on the
  first save, nothing to set up): received photos in Pictures › Girgir,
  videos in Movies › Girgir, voice notes and saved recordings in Music ›
  Girgir; the Gallery shows a "Girgir" album. Before Android 10 they go in
  Girgir's own storage instead.
- The Mac session's PR #24 (No internet stays put on iPhone/iPad via
  `window.name`, iPad landscape start screen, the plain Join screen with
  "Paste link" and its field) was merged into this branch so everything
  shipped in one release, as the owner asked; PR #24 itself is then
  redundant.
- `shots/` (test screenshots) is in `.gitignore`: one had been committed
  by mistake and was removed.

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

**Same Wi-Fi in the header (5G 0.37).** The owner: show when no data is
used. Every 5 s in a call `checkLocalRoute` reads each link's selected
candidate pair; when all are host to host (straight between phones on the
local network), the header badge says **Same Wi-Fi** (`sameWifi`, teal;
title "no internet data used"), else the network as before. The owner's
choices: new groups default to 🌐 Internet; the No internet screen keeps
Create / Join channel. Name clash learnt: `localOnly(sdp)` already exists.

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

**Songs together, Ping pad, replays marked (Wi-Fi 0.92, 5G 0.39).**
- **Group songs** (song section after `openSongs`, both `app.js`): songs are
  text, `title:`, `bpm:`, then `NOTE-BEATS:syllable` items (`C4-1:Twin-`,
  `R-1` a rest; a syllable ending in `-` joins the next; `,.;!?` end a
  lyric line); `songParse` skips anything else, so a chatty AI answer
  works. Notes are kept as `[semitones from C4 | null, beats, syllable]`.
  Built in (`SONGS_BUILTIN`, public domain only): Twinkle, Happy Birthday,
  Jingle Bells, Frère Jacques, Ode to Joy (Schiller's German), Mary Had a
  Little Lamb, Row Row Row. Added songs in `girgir-songbook` (in
  `SHARED_KEEP_KEYS`, up to 40).
- `songStart(song, mode)` sends `{t: 'song', id, name, bpm, notes, k, mode,
  of, part, in: 3200}` to each directly open link with its own `part`
  (this phone 0, then the pair link, then extras); not relayed, so in a
  Wi-Fi hub tree only phones linked to the starter take part. `songParts`
  deals the song's pitches out low to high (handbell style); more phones
  than pitches: the rest sing. `songMsg` checks everything (`songClean`).
  `songBegin` starts after `in` ms with three count-in ticks; mode `play`:
  Ping gets `.songmode`, `.cue` while one of your notes is within ±0.3
  beat, and a tap (`songTap`) plays your note nearest the beat (window
  −0.75 to +0.6 beat), sent as `{t: 'note', k, n, s}` (`s` the exact pitch;
  `n` the nearest pentatonic step for older phones); `songHeard(s)` marks
  others' notes. Mode `sing`: every phone plays the whole tune itself.
  `{t: 'songstop', id}` stops it everywhere; End stops it (`clearReplay`).
  The lane (`#songLane` over the Music pane: `#songCanvas`, `#songLyrics`,
  `songFrame`) shows 7 beats, yours amber with the note name.
- `playInstrument(kind, n, who, me, semi)`: `semi` overrides the
  pentatonic step (semitones from the instrument's base).
- Add a song (`#songAddSheet`): ✨ Ask Claude opens
  `https://claude.ai/new?q=<prompt>` (and copies it), Copy prompt for any
  AI chat (`songPrompt(name)`), paste the answer, Save. No API key: an
  in-app AI call would need a key through the Worker and costs per use
  (owner to decide).
- **Ping pad**: `#pingBtn` fills the right column (`.side.right` stretches;
  24 px corners), `data-kind` and a `.pz` of zones (6, drums 3) styled per
  instrument (piano keys, guitar strings, marimba bars, brass, drum pads,
  clap, cowbell); top = highest, as before. The hold ring and ripple
  follow the rounded shape. ⏺ and ♫ (`.ping-tools`) sit in the free
  corners beside the talk button (`left: -36px`). Name clash learnt: a
  `.pop` class is the pop-up card's, so the chip's bounce is `.rp-in`.
- **Replay chip**: `lastMsg.at`, `fresh` (NEW until played), age
  (`replayAge`: now, 25 s ago, 3 min ago, then the clock), refreshed every
  5 s; a bounce when a new one lands. The replay row is moved after
  `.linkline` and takes its place while shown.
- Share: the Text chip is gone (Chat).
- Tested in Chrome with two phones: Twinkle split C E G / D F A, both
  tapping on cue, each lit the other's notes, words followed; Sing along
  on both; Stop from the other phone ended it on both; a pasted answer
  with chat text around it parsed; no overflow at 412 × 800 and 360 × 690.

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

**Planned next, as agreed (1 December):** calls like WhatsApp for friends only
(Firebase wake-up push, Android's calling system: ring and Accept on the lock
screen, Bluetooth and car buttons, hold for phone calls; 30 s then missed
call; follows Silent / Do Not Disturb like WhatsApp; "Ring the group" with a
gentle, changeable tone); a Notifications section in Settings (floating
button, background, sounds, invites and messages from outside the current
call); a clean minimal call screen with a way into the full Girgir tools;
Wi-Fi Direct / Wi-Fi Aware as a No internet way to connect. Later: iPhone
CallKit.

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

**Cross-platform (owner, 30 November: the website and the iPhone app must
stay in step with the Android app, at least the main functions).** The
pages are the same everywhere: the website (GitHub Pages, updated on every
merge to main by `deploy`), the Android app and the iOS app (`www/`, copied
by `scripts/build-www.mjs`; the iOS app needs `npx cap sync ios` and an
Xcode build on the Mac after each merge). What differs:

| Feature | Android app | iOS app | Website (Chrome / Safari) |
|---|---|---|---|
| Invite / join, talk, PTT / hands-free, ping, Morse, middle button, replay, voices, Sound sliders and tests, household over the internet | yes | yes (to check on the iPad) | yes |
| Plays through (speaker choice) | AudioRoutePlugin | Earpiece / Speaker (audioSession) | Safari: Earpiece / Speaker; Chrome on a computer: output list; Chrome on Android: none |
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

**Planned features (owner, 30 November 2026; not built yet):**
- **Group admin** (owner, 1 December): an admin per group who can remove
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

## Testing without phones

How the recent sessions tested (Wi-Fi 0.89 to 0.93):
- `cd android-app && node scripts/build-www.mjs`, then serve `android-app/www`
  with `python3 -m http.server 8790` (it stops when the session restarts;
  start it again). Pages: `http://localhost:8790/index.html` (No internet)
  and `/cell/index.html` (Internet).
- Two or more phones in one group with no Worker at all: each Playwright
  context gets `window.GIRGIR_ENDPOINT = 'http://localhost:9'` (unreachable)
  and a fake local network: `window.girgirLan = { start, stop, send }` whose
  `send` calls an `exposeBinding('__lanSend')` that dispatches `girgir:lan`
  events to the other pages. The first phone makes a group (`#btnHouseNew`,
  `#houseNameIn`, `#btnHouseGo`), + Person gives the invite (stub
  `navigator.share` to catch the URL), the second opens it and taps
  `#btnHouseGo`; they link in about 9 s.
- Reach the closure with the `window.__t = s => eval(s)` route below (also
  works for `app.js`), e.g. `__t("setVoice('batman')")`, `__t('songRun')`.
- Phone sizes: 412 × 800 and 360 × 690; the owner's phone with its bars
  simulated: 411 × 876 plus `body{padding-bottom:48px;padding-top:36px}
  .callbar{padding-bottom:56px}`. Check no element's right edge passes
  `innerWidth`, and that `#viewLive` does not scroll.
- Screenshots go in the scratchpad (never in the repo; `shots/` is
  ignored). Look at them before saying a layout is right.

- Serve the repo with `python3 -m http.server 8777` and run the Worker
  locally with `npx wrangler dev --var EXTRA_ORIGINS:http://localhost:8777`;
  point a page at it with `window.GIRGIR_ENDPOINT = 'http://localhost:8787'`
  in a Playwright init script.
- Two Playwright browser contexts act as two phones
  (`--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`).
  `cell/app.js` is one closure; to reach its variables in a test, route the
  script and append `window.__t = s => eval(s);` before the final `})();`.
- An outage: `iptables -I INPUT -p udp ! --sport 53 ! --dport 53 -j DROP`
  (and `-D` to undo) cuts the voice path but not the meeting point.
- The app shim: a mock `window.Capacitor` (`isNativePlatform`,
  `getPlatform`, `nativePromise`, `addListener`) in an init script, against
  `android-app/www` served after `node scripts/build-www.mjs`.
- The Android SDK cannot be downloaded in the cloud container; GitHub's
  check build is the compile test. Xcode builds happen on the owner's Mac.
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
  - **Settings in tabs (owner, 4 December; not released).** The Settings card
    opens with a sticky strip of six sections and a pill that slides to the
    one you are on (`#setTabs`, `.set-tabs` / `.set-tab` / `.set-pill`;
    both pages, markup after `#btnSheetClose`, CSS at the end of
    `styles.css` / `cell.css`): 👤 You · 🔊 Sound · 🔔 Alerts · 📶 Data ·
    🧰 Tools · ⋯ More, from the prototype `Settings.dc.html`.
    **Nothing in the card moved or was rewritten**: every row keeps its id,
    its look and what it does. `SET_TABS` names the rows of each section;
    `setTabsMark()` (run from `openSheet`) walks the card in the order
    things appear, seeing through the grouping boxes (`.switches`, `#pttBox`),
    and gives every row a `data-tab`: a named row its own, an unnamed one the
    tab of the next named row (so a heading goes with what follows it), else
    the previous, else `more` — **so a row added later can never go
    missing**, it lands in More. A box gets every tab its own rows are in
    (space separated). The card shows one section at a time by HIDING what
    is not in it (`[data-tab]:not([data-tab~="you"])` and so on), never by
    forcing `display`, or rows like 🙂 Your circle stretch.
    A tab with no rows on this phone is not shown at all
    (`.set-tab[hidden]`, and `--n` counts only the ones left): on the
    website Alerts is empty (those rows are `native.js`'s), and the No
    internet page has no More either. The pill's width and travel allow for
    the 2 px gaps, and it counts only the tabs shown. Under 320 px wide the
    words hide and only the pictures are left. `setTabShow` sets
    `card.dataset.stab`, scrolls the card back to the top and buzzes;
    ← → move between tabs.
    Tested in Chrome on both pages at 412 and 320 wide, and with a stand-in
    `#pttBox` for the app: every row tagged (23 of 23 on the No internet
    page), the pill exactly on each tab, no sideways overflow, and the app's
    rows landing in Alerts (floating button, phone button, invites, beta),
    Tools (raise to ear, car buttons) and More (the new voice engine).
    Not seen on a phone yet.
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
  - **Shortcut layers: still not built** (`ShortcutLayers.dc.html`,
    `HapticScore.dc.html`). The swipe-down layers that turn the seats into
    Messages / Friends / Groups, Copy link / Send / Post, Profile / Stats /
    Flashlight / SOS, the engraved pull marking, the SOS hold and the full
    haptic score are a design for ground the app already covers another
    way (the half-ring `ringOpen` / `dialPick`, and Share and Settings as
    fusen hold menus). Building them means deciding which of the two
    survives. The board's iOS haptic column is marked unverified.
  - **Vibration Off now means off (owner, 4 December; not released).** The
    haptic score's last row (`NO_HAPTICS`) asked the question: Settings →
    Vibration → Off did NOT silence the app. `vibeFor` and `ringBuzz` (ping
    and ringtone patterns) and `touchBuzz` (the instrument pads) all
    checked `VIBES[pingVibe].amp`, but the plain `buzz(pattern)` went
    straight to `navigator.vibrate` and ignored it — and that is what the
    dial, the hold menus, picking a mode, TALK and about twenty other
    places use. `buzz` now returns early when the amplitude is 0, so the
    setting is the one switch for everything you feel. Tested on both
    pages: Strong buzzes as before (6 ms per Settings tab), Off makes no
    call to the vibrator at all and everything still works.
    Not done, and still open from the score: the 30 ms throttle on fast
    sweeps, `prepare()` before a tick, and the real Android constants with
    their pre-34 fallbacks (a page can only ask for a duration, so those
    need a small native plugin).
  - **Pads drawn as the real thing (owner, 27 December; not released).**
    Drums, trumpet, marimba and claps on the calm Music screen; guitar,
    piano and cowbell unchanged. `padArt(kind)` (called from `musicInsts`)
    draws into the six zones, plus a seventh, `data-n="6"`, only the drums
    use; all sizes come from the pad (cq units). Under 130 px tall the pad
    gets `.short`: drums and claps become one row.
    - **Finer sounds travel as the note's `s`** (older phones ignore it and
      play the plain `n`; loops already keep it). Drums (`DRUM_ZONES`,
      `drumPiece`): 6 rim click (edge of the snare), 7 open hi-hat (hold it
      260 ms; `hatShut` closes it), 8 tom, 9 floor tom, 10 crash, 11 ride.
      Under 6 = the old kit, so ready beats sound as before. Claps
      (`bodyBeat(n, crowd)`): 0 alone, 1-3 more people, 4 (on n 3) a
      cheering full house.
    - **Claps:** `clapHit` warms the crowd up (`clapHype`), a pause cools it;
      the crowd drawn at the front joins in and so does the sound. Full:
      `clapRoar` (cheer and confetti), at most every 9 s.
    - **Trumpet:** valves move with real fingerings (`TP_FINGERS`); the Mute
      button (`tpMute`, sent as `pm`) puts `tpWah` on the note.
    - Music opens on the piano (`padKind()`): before the first touch it
      showed blank white bars, `pingKind` still being 'ping'.
    - Class names are `.mb-bar` / `.mb-tube` because `.bar` is the header.
    - Tested in Chrome: two linked phones, every piece; the last release's
      code plays the new notes with no error; no overflow at 411 x 800,
      360 x 690, 320 x 568 and 800 x 390, with and without a loop. Levels
      measured, not listened to. The look also checked in the Mac's WebKit
      (the iPhone simulator would not start). Not on a real phone.
