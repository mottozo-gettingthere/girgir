# Music and instruments

Ping instruments, the loop, pads, tuning, the metronome, songs.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Ping: bell, hold ring, instruments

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

## Songs together, Ping pad, replays marked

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

## Clap is a body beat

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

## Tuning so each instrument plays like the real one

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

## One touch system for instruments and the game pad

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

## The metronome, controllable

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

## Music: a loop, fun sounds and your own sounds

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
    card. `mineTrim` cuts the silence at both ends, keeps 3 s at most (10 before 28 December) and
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

## Music, the owner's answers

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

## Music, the owner's second answers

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

## Bars 3-4 stay empty

- **Bars 3-4 stay empty (owner, 5 December):** a 2-bar layer in a 4-bar loop plays once, in bars 1-2 (`reps = 1` in `loopTick` and the lane drawing; Mix and its sung version add each layer once). Older notes saying it plays twice are out of date.

## Music, the owner's third answers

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

## Music made playful, clean takes, a plucked guitar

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

## Pads drawn as the real thing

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
- **Music menus that don't get in the way (owner, 28 December: "clunky music
  menus", "instruments bar can be scrolled up and down", "kinda stuck").**
  - The seven instruments are all in sight (`.mi-chip`), drawn once, and the row
    never scrolls. It slid because each chip's larger touch area (`::after`)
    stuck out of a row with `overflow-x: auto`.
  - Guitar and piano settings share `tuneCard(btn, cls, label, rows, hit)`: they
    take the place of the tune's card and the instruments, so the instrument
    stays in sight and plays while you choose. The key that opened it says
    Done. A phone on its side shows the settings or the instrument, not both.
  - **Stuck menus:** the document closes a `holdPanel` on `pointerdown`; a key
    that toggles its own panel then opened it again on the click. Such a panel
    must name its key in `keepFor`. Test with a real press
    (`click({ delay: 90 })`): an instant click hides this.
  - Fun has a quack (`FUN_SOUNDS`, `funPlay`); one tile over a full row lies
    across the bottom.
- **Six sounds out of Fun (owner, 28 December; replacements later):** scratch,
  dun dun dun, whoosh, cha-ching, ba-dum-tss and applause are `off: true` in
  `FUN_SOUNDS`: no key, but saved tunes and older phones still play them, so
  keep them in `funPlay`. Eleven are left. Applause moved to Claps: hold the
  crowd (YEAH!) and it applauds until you let go (`padStrike`, sent as
  `fx` `clap`). The tiles left over share the last row of the grid.

## Sharing a pad at any time (owner, 28 December)

`src/app/28b-pad-share.js` (both pages). "Make recorded pads shareable even [when] the window to
share is expired"; "they can leave audio messages, or share recordings, these should be handy
and can be used as a reaction".
- **Before:** a pad reached the others only when played in a call, and what they had not kept
  was gone when the call ended.
- **Out:** a full pad's card has Share: each friend and group, Everyone here (a call that is not
  a saved group), and a sound file (WAV). In that call it goes at once; else it waits in
  `padOut` (its own copy, no time limit, 16 at most) and goes about 2.5 s after linking, once to
  each member known when it was shared. A second tap takes it back. `'*'` = no member known yet:
  whoever joins the next call gets it (`star`, done when that call ends).
- **In:** `musGifts` (16 at most, only-played ones go first) survives calls and restarts. The
  pad card lists them: listen, Keep, throw away. Keep uses this pad, else the first empty one,
  and asks before replacing.
- Messages `padgift`, `sndwant`, `padgot`; a `sndwant` in a group is answered to that phone only.
  Older versions ignore `padgift`, so it keeps waiting for them.
- **Sound key** (hold it): record, sounds friends sent, your pads, then the fun sounds. A recording
  made from there, or a friend's sound picked there, goes on a pad and on the key.
- A voice note in a thread or a call's chat has a music-note button: its first 3 s become a pad
  and go on the sound key (`soundToPad`).
- IndexedDB `girgir-sounds` is version 3 (store `gifts`, `in:<hash>` and `out:<hash>`).
- **Not built:** a sound or voice note reaching someone with no call at all. The meeting point
  keeps one small note (16 KB) per sender; it would need a small store for sealed sounds.

## Drums on stands (owner, 28 December: "proper stands instead of hovering")

`drumStands()` in `11-drawn-pads.js` draws what the kit stands on, behind the drums and never in the
way of a finger (`.dr-hw`): booms, hi-hat stand and pedal, snare stand, tom holder on the kick, legs, spurs,
floor and rug. One drawing for the full kit, one for the single row of a short pad. It shares the drums'
unit (`--u`), so moving a drum in `19-drawn-pads.css` means moving its stand here too.

## Recorded fun sounds (owner, 29 December, picked from a listening page; released in 1.22 / 0.69)

- `27b-recorded-sounds.js`: `REC_SOUNDS`, small MP3s in base64 (about 230 KB a page). A sound whose id is there
  plays the recording, otherwise `funPlay` makes it. All public domain (CC0); the sources are at the top
  of the file. Check a sound's own page for CC0 before adding one.
- Kept by the owner: laugh, baby, goat, rooster, cow, fart, burp, boing, squeak, and "Coin coin" as the quack.
  **Stand-ins until they pick:** kiss (Mwah 1), woof (Dog 1), meow (Cat 1).
- Fun is five tiles a row (eight on a phone on its side), as many rows as needed, no scrolling.

## Pads in your voices (owner, 29 December; released in 1.22 / 0.69)

`28d-pad-voice.js`. A take goes through the voice you talk with, or the face tapped in the pad's card, offline
(`padVoiceRender`: `buildVoice` in an OfflineAudioContext). The record in `girgir-sounds` keeps `dry` (the
take as recorded, mu-law base64) and `v`, so another face remakes the same take later, on any pad.
Still 3 s at most: slow-mo of a long take is cut.
