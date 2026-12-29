# Friends, groups, texts and sharing

Texts, chat, photos, friends, moving to a new phone, reactions.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Texts with friends, in a call or not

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

## Move to a new phone, and a backup file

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

## Photos, sound and files that arrive

**Sending that survives (owner, 29 December: photos from an iPhone in Safari to Android
did not arrive; released in 1.22 / 0.69).** `src/app/24c-sending.js`.
- What is sent waits in an outbox (`mediaOut`), one thing at a time to each person
  (`mediaTurn`, `mediaPump`), and goes by itself when they are linked again. The picked
  file is copied first: an iPhone may take it away. Leaving for the photo picker is what
  cut calls, and before, a photo sent in that moment was lost without a word.
- `fstart` {re: the same thing on every try, on: 1 = it was cut before} → `fgo` {n: the
  pieces they already have} → pieces from there → `fend` → `fgot` {ok}. The row says
  Arrived ✓ only on `fgot`. Six tries without getting further, or 3 minutes, then "Did
  not reach Bob" with Send again. GirGir 1.21 answers nothing: photos both ways still
  work, files (PDF…) say "Their GirGir needs the update".
- **`LINK_ROOM` (128 KB, topped up every 25 ms) is measured, do not raise it or refill on
  `bufferedamountlow`.** With 256 or 512 KB, or refilled at once, Chrome dropped its own
  packets (113 to 776 a photo) and the line sometimes fell silent for seconds; with this,
  none in 28 photos. The same line carries texts, games and pings.
- Files: PDF, Word, Excel, text (`FILE_TYPES`; no web pages, apps or archives), opened by
  the phone's own app; Android saves them in Downloads (`SaverPlugin` `DOCS`).
- Photo, video and sound open in GirGir (`openMedia`). When the texts are out of sight
  (simple call screen, a game) `mediaHere` says "Photo from Ann · tap to look".
- Tested in Chrome: 18 photos of 4 MB cut 24 times, all whole and once; five at once in
  a group of three; old 1.21 both ways; a friend's thread; the No internet page.
  In Safari's engine (Playwright WebKit, which cannot link there: a stand-in line): photo,
  video and PDF picked, one cut, one received. Not on a real iPhone or in the Android app.

## Pulse 2: chat, photos and videos, recording, circles, songs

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

## Voice and instrument on circles; one release with the iPad fixes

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

## TEXTS is the first Share tab

- **TEXTS is the first Share tab (owner, 3 December; not released).** Hold
  Share during a call → TEXTS, the tab nearest the bar, lists up to six
  friends with a thread, newest first, each `💬 Name · N new` opening
  `dmOpen(key)` over the call; with friends but no threads it lists them
  under NO TEXTS YET, with no friends at all one "Add a friend" button.
  Internet mode only — `app.js` has no DMs, so the tab is not in
  `FUSEN_SHARE` there. **The fusen is bound only to `#cdShare` on the call
  bar, so every tab in it is reachable during a call and nowhere else.**

## Reactions, global between modes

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
    the band (28 December: it grows out of the sender's avatar, `bandGrow`).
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

## The ring that went on after hanging up (29 December)
Causes, all fixed: the ring and the stop went out side by side and could overtake each other (`ringStopSend` waits for the ring, retries, `keepalive`); a phone ringing in GirGir with the screen off never heard the stop (`PushPlugin.tell`); a ring that came after its stop rang for 30 s (`Ringer.isGone`, page `ringGone`); the pop-up went on when GirGir itself was done (`CallsPlugin.end` / `incoming`). Tested in the Android app in the emulator with imitated wake-ups.
