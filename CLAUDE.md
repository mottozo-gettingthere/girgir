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
- One exception, already made (owner's OK, 2 December): the owner's user site
  repository holds `.well-known/assetlinks.json`, so invites open in the
  app. Touch nothing else there, and ask again before any change.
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
- Two deploy tokens, both deliberately limited, with no zone access. Never
  ask for a broader one, and never use the "Edit Cloudflare Workers" template
  (it reaches the domains):
  - `girgir-github` (Workers Scripts, Account Settings read), in GitHub's
    repository secrets as `CLOUDFLARE_API_TOKEN`. Made for one year: ends
    about 27 December 2027.
  - `girgir-deploy` (the same plus Realtime), in the owner's cloud
    environment "girgir"; ends 27 February 2027.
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
    bottom, pop-up cards for the steps that matter.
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
- **Name:** people see "GirGir" (write it so in any text you touch, no big
  rename); the app id, storage keys, repository and Worker stay lowercase.
- They send screenshots and recordings from the phone: look at every frame
  (`ffmpeg -vf fps=1,scale=360:-1,tile=6x2`). They dislike clutter, pop-ups,
  instruction text under the call bar, and anything that slides or scrolls on
  the call screen.
- Merge a PR only when they say so ("merge it"). PRs are opened as drafts;
  mark one ready before merging.

## Which session does what

Two kinds of Claude sessions work on Girgir, through this same repository:

- **Cloud sessions** (started from the phone or claude.ai, running on a
  temporary computer at Anthropic, in the owner's cloud environment
  "girgir"): the website (Wi-Fi mode and Girgir 5G), the Cloudflare Worker,
  the Android app and its GitHub builds and releases, and Android-only
  features such as finding the other phone on local Wi-Fi. They cannot reach the Mac.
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
- What either side learns that the other needs goes into its PR: a rule or
  a trap into this file, the story of a feature into `docs/notes/`.

## Start here

- **Released: 1.18 / 0.65** (No internet / Internet), Android build 142,
  28 December 2026: website, Android and Worker all checked live. One version for everyone: no betas; the website and every phone get the same.
- **One source for both pages: `src/`.** Never edit `app.js`, `styles.css`,
  `index.html` or their `cell/` twins: change `src/`, then `npm run build`,
  and commit both (`npm run check` refuses anything else).
- **Main tests: the owner's iPad (USB-C to the Mac, the app from Xcode) with
  their main Android phone**, by `docs/device-test.md`; the sound of calls
  comes first (owner, 28 December). A Mac session runs these. A cloud session
  tests in Chrome and says plainly what still needs the two devices.
- **Before working on a feature, read its notes** (`docs/notes/`, below).
  Search them all with `grep -rn "name" docs/notes/`.

### The commands

Run from the top folder; nothing to install (Node 22; `phones` needs
Playwright, which cloud sessions have).

| Command | What it does |
|---|---|
| `npm run build` | Makes both pages from `src/`. `serve` and `phones` do it first by themselves. |
| `npm run check` | Before every push, a few seconds: the pages match `src/`, scripts parse, no name clash, versions agree, offline files exist, trivia, this file is short. GitHub runs it on every PR. |
| `npm run phones` | On both pages, two pretend phones link, hear each other, fit three sizes and end. About 25 s; GitHub runs it on every PR. Its `phones()` is the start for any test of your own. |
| `npm run serve` | The site on this computer (`-- app`: as packed into the app). |
| `npm run bump` | The next version, in all six places. |
| `npm run live` | After a merge: is the live website and server what this checkout says? In a cloud session put `NODE_USE_ENV_PROXY=1` before it. |

### A change, start to finish

1. Branch from `main`. Change `src/`, then `npm run build`.
2. `npm run check` and `npm run phones`; look at screenshots of new screens.
3. Push, open a draft PR. GitHub checks it and builds a test APK.
4. A release also needs `npm run bump`, a line in `docs/notes/releases.md`
   and the version above.
5. When the owner says "merge it": mark the PR ready and merge. From `main`,
   GitHub then does everything by itself: the website, the signed Android
   release, and the Worker if `turn-worker/` changed. **So merging a Worker
   change publishes it.**
6. `npm run live`, and check `/releases/latest`. The iPhone and iPad app
   needs a rebuild on the Mac (`npm run sync:ios` in `android-app`, Xcode).

## Where things are

| Place | What |
|---|---|
| `src/` | The one source of both pages: `app/`, `css/`, `index.html`. |
| `/` | No internet mode (Wi-Fi): `app.js`, `index.html`, `styles.css` (made from `src/`), `sw.js`. |
| `/cell/` | Internet mode ("Girgir 5G"), made the same way; a separate web app on the same origin, with its own `girgir5g-` storage keys and caches; the name (`girgir-name`) is shared. |
| `vendor/` | Shared by both: trivia, table games, QR, fonts. |
| `android-app/` | The Android and iPhone/iPad app (Capacitor) with both modes. `native.js` loads first on both pages; plugins in `android/app/src/main/java/app/girgir`. |
| `turn-worker/` | The Worker, live at `https://girgir-turn.mottozo.workers.dev`: relay details (POST `/`), rooms (`/room/`, `/house/`), wake-ups (`/ring`, `/wakekey`). |
| `tools/` | The commands above. |
| `.github/workflows/` | `checks.yml` (every PR), `android.yml` (app and release), `worker.yml` (the Worker; it fails loudly if the token is missing or has ended). |
| `ARCHITECTURE.md` | How it all fits together, with pictures. |
| `README.md`, `FINDINGS.md`, `prototypes/` | Version history, the 2026 pairing investigation (and what version 12 taught), playgrounds. |

The notes, one file a topic:

| File in `docs/notes/` | Read it before touching |
|---|---|
| `call-screen.md` | the call bar, middle button, channel band, circles, Pulse, layout |
| `sound.md` | the microphone, speaker, voices, replay, the native voice engine |
| `connections.md` | pairing, groups, Wi-Fi only, relinking, link quality, the Worker's `/ring` |
| `calls-and-ringing.md` | ringing, call history, car buttons, ringtones, holding a call |
| `friends-and-texts.md` | texts, photos, friends, moving to a new phone, reactions |
| `start-and-settings.md` | the start screens, Settings tabs, help cards, vibration |
| `music.md` | instruments, the loop, pads, tuning, metronome, songs |
| `games.md` | trivia and the table games |
| `apps-and-updates.md` | Android and iPhone apps, updates, Firebase, building on the Mac, what differs per platform |
| `releases.md` | what went out when |
| `plans.md` | what the owner asked for, agreed or put off |

Notes are dated: the newer date wins, and the code beats both. "Not released"
in a note was true on its date; the current release has everything in `main`.

## Still owed

**Next, in this order (28 December):**

1. **The Mac: is there unfinished work?** The owner does not know. List every
   change that is not committed or not pushed, in every GirGir folder and
   worktree, before touching any. GitHub's branches hold none.
   Work begun before `src/` existed changed `app.js` and its twins directly:
   move those edits into `src/` by hand, never merge the made files.
2. **Rebuild the iPad app from `main`** and install it over USB-C (the iPad is
   plugged in). GirGir is also on its Home Screen from Safari: a separate app
   with its own friends, needed only for ringing while closed.
3. **`docs/device-test.md`, part 1, the sound of calls.** Nobody has tested it
   on this version yet. Bluetooth waits until a plain call sounds good.

- On the real devices: a wake-up on an iPhone's Home Screen app with GirGir
  closed (the Worker side is live since 27 December); ringing between two
  phones (Accept, Decline, missed, Ping, Raise to ear); a text to a phone
  that is off for a day or more; groups at home with no internet; the
  earpiece and Bluetooth choices. Ask for Sound → 📋 Copy log when it fails.
- To build: see `docs/notes/plans.md` (live interpreter, group admin, live
  video, "leave a text", iPhone ringing with CallKit).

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
  on (and reset the setting); the screen's flag is now `cleanScreen`. Grep a
  name before using it; `npm run check` finds clashes too.
- **Escapes in tool input:** a `\uXXXX` (four hex digits) typed into a
  session's tool call (Write, Edit, a heredoc) arrives as the character
  itself, so `\u2019` becomes a curly apostrophe in the file and an Edit
  looking for `\u2026` will not match. Write `\u{2019}` in new code
  (same meaning in JavaScript) or build the backslash with `chr(92)` in Python.
- **Shared by default:** in `src/` a line goes to both pages. For one page
  only, put `//#wifi` or `//#cell` on a line of its own before it and
  `//#both` after it (`/*#wifi*/` in CSS, `<!--#wifi-->` in HTML). Prefer
  shared code with a small difference over two copies. Files `31` and
  `32`-`40` in `src/app` belong to one page. Everything is still one closure a
  page, joined in the order of the file names. Notes that name `app.js` or
  `cell/app.js` mean the code now in `src/app` (`grep -rn "name" src/`).
- **Storage:** a new `localStorage` key used by both modes or by
  `native.js` goes in `SHARED_KEEP_KEYS` (`src/app/01-start.js`), or the Wi-Fi page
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
- **Never add an accessibility service**, notification listener or SMS
  permission to the APK: Play Protect then blocks installing it, with no way
  round (build 30).
- **Pages in full:** Capacitor answers any address without a file name with
  the root `index.html`, so link to `cell/index.html`, never `cell/`.
- **iPhone:** a page gets one microphone at a time (asking again cuts the
  call's); sound long after a tap goes through Web Audio, not a media element;
  data-channel messages stay under 64 KB (Safari throws). Links open in Safari,
  never in the Home Screen app, and the two share no storage.
- **The website is not the app:** the owner's phone is a Samsung S23 Ultra,
  about 411 x 792 CSS px, drawn under the status and navigation bars.
- **A green GitHub run is not proof of a deploy:** until 27 December the Worker
  run skipped its deploy and stayed green, so the server was 4 weeks behind.
  `npm run live` is the proof.
- **`proxy-injected` is not a token.** It is a stand-in that works only in
  cloud sessions, where the real one is swapped in. Anywhere else Cloudflare
  answers "Invalid format for Authorization header" (6111) or 9106.

## Testing without phones

- `npm run phones` does the usual set-up; `tools/phones.mjs` shows how: two
  Playwright contexts with a stand-in local network and no Worker, and
  `page.in("code")` to reach inside the page's closure.
- Phone sizes: 412 × 800 and 360 × 690; the owner's phone with its bars
  simulated: 411 × 876 plus `body{padding-bottom:48px;padding-top:36px}
  .callbar{padding-bottom:56px}`. Check no element's right edge passes
  `innerWidth`, and that `#viewLive` does not scroll.
- Screenshots go in the scratchpad (never in the repo; `shots/` is
  ignored). Look at them before saying a layout is right.

- With a real Worker on this computer: `PORT=8777 npm run serve`, and in
  `turn-worker`: `npx wrangler dev --var EXTRA_ORIGINS:http://localhost:8777`;
  point a page at it with `window.GIRGIR_ENDPOINT = 'http://localhost:8787'`
  in a Playwright init script.
- An outage: `iptables -I INPUT -p udp ! --sport 53 ! --dport 53 -j DROP`
  (and `-D` to undo) cuts the voice path but not the meeting point.
- Set `myBattery = { lvl: 90, chg: true }` in long tests: a low battery on the
  computer switches the battery saver on and pauses voice effects.
- `pairByCode()` in the same file links two No internet pages with codes.
- Rooms through this container's proxy: Node and curl cannot open WebSockets,
  Chromium can.
- The app shim: a mock `window.Capacitor` (`isNativePlatform`,
  `getPlatform`, `nativePromise`, `addListener`) in an init script, against
  `android-app/www` served after `node scripts/build-www.mjs`.
- The Android SDK cannot be downloaded in the cloud container; GitHub's
  check build is the compile test. Xcode builds happen on the owner's Mac.
