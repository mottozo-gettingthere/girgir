# Start screens, Settings and help

Both start pages, Settings tabs, help cards, vibration.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Girgir 5G look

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

## Help cards and the ?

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

## The main page's pill bar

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

## The start screen is one fixed picture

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

## Calls page with no friends

- **Calls page with no friends (27 December; released in 1.15 /
  0.62).** It looks like the page with friends: `homeStart()` puts four
  tiles (Add a friend, One call, Join, Make a group) where friends go. The old
  "Talk from anywhere" start is never shown (`has-people` is always on);
  `#btnCreate` / `#btnJoin` stay hidden and the tiles click them.

## No internet start page in the new look

- **No internet start page in the new look (1.15).** Same switch,
  title, cards and `#homeBar` as the Internet page (`homeRender` in `app.js`;
  CSS copied from `cell.css` to the end of `styles.css`: change both). Create
  and Join are tiles; saved friends and groups show only with `girgirLan`
  (Android app). Messages and Groups lead to `cell/index.html?home=msgs|groups`,
  which opens that page without starting a call. How to, Morse and Test phone
  are in More.

## Settings in tabs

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

## Vibration Off now means off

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

## The agreement on first use (owner, 28 December)

`src/app/30b-agree.js` (both pages): six short rules and "Your data", one **I agree**, before
anything else; people who had GirGir before are asked once too. `girgir-agreed` {v, at};
raise `AGREE_V` when the words change and everyone is asked again. A ringing or running call
comes first (`agreePaint`). Not in iPhone Safari (it only leads to the Home Screen), nor in
Android's browser while an invite may open the app. Read again: Settings, More, GirGir's rules.
Every line must stay true of the app (3 days on the server = `HOUSE_TTL_MS`; the phone's
backup is named because `allowBackup` is on). It is not a privacy notice or legal terms: a
public launch needs those, in Arabic too, checked by a lawyer.
In tests, `phones()` agrees by itself; `phones({ fresh: true })` shows the card.
