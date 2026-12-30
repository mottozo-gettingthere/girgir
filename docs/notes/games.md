# Games

Trivia and the table games.

Notes moved word for word from `CLAUDE.md` on 27 December 2026. Each was true on
its own date: where two disagree, the newer date wins, and the code beats both.

## Trivia, a full game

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

## Table games and a calmer Talk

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
  - **Typing a guess (owner, 28 December: "Can't type down").** The letter
    boxes are also a text box (`letters`, `.tg-key` unseen on top of them): a
    full row is sent by itself, or Enter; `act({a:'try', w})`, the host compares
    (`wSame`: capitals, accents, spaces, alef and taa marbuta forms do not
    count). Wrong ones show for all (`S.tries`, last three). Saying it still
    works. `S.ty` marks a host that knows this; with an older host the boxes
    stay plain. While a word is on, the page changes in place (`r._word`), never
    rebuilt, or the keyboard closes. `body.typing` now also serves `.tg-key` and
    `.tg-in` (`typeBox`); on a small phone with its keyboard open (wider than
    tall, 480 px or less) the call screen stays one column.
  - **Carioca as built** (house rules differ; the owner may correct): 108
    cards, 12 each; rounds 2 trios · trio + run · 2 runs · 3 trios · 2 trios +
    run · trio + 2 runs · 3 runs ("quick" = the first three); one joker at
    most per group when laying down; the ace low or high, never round the
    corner; add to groups from your next turn; ace 15, joker 25, J Q K 10. No
    stealing out of turn. `rules` is exported for tests.
  - **Jokers on the table (owner, 29 December: "I wanted to add joker to a left side
    ... it auto added it to the right side and I missed the win"; released in 1.23 / 0.70).** A card
    with two ends to choose from goes to the side it is dropped on (`cSides`, `whereOn`,
    `w: 'lo' | 'hi'` in `add`; an older phone sends none and gets the right, as before): a tap
    shows a dashed place at each end with its number, a drag says "4♣" above the finger. A joker on
    the table shows what it stands for (`cIs`). **Swap, the real
    Carioca rule** (pagat.com, denexa.com; owner, 29 December: "apply real carioca"): only in a run,
    the real card takes the joker's place and the joker stays in that run at an end with room
    (`cSwaps`, `cSwap`, `a: 'swap'` with `i` and `w`). Both ends free: the group shows a joker's place at
    each and the player taps one (`joke`; a tap beside the group or on the hand takes the card back).
    None in a trio. From the turn after laying down; the last card may go this way. Computers do it too.
  - **Carioca says how a round is won (owner, 28 December: "both laid down,
    nobody won").** Laying down is not winning: the table carries `.tg-goal`
    ("Empty your hand to win the round" and what to do now), the title counts
    "7 cards to go", and cards that fit a group glow (`.fits`). Too small a
    table drops the lines, never the groups. Measured with two computers, round
    1: about 13 more turns each after both are down; about 6 if new trios and
    runs could be laid down then too (asked the owner; not built).
  - **Carioca by drag (owner, 28 December: "manual drag for cards, and manual
    arrange").** `lift(k, r, o)` drags any card (a copy follows the finger, a
    tap stays a tap): in the hand = your own order (`arr`, any time, also when
    it is not your turn; the sort key says Sort and undoes it), to the pile =
    drop, to a group it fits = add, to the table when the round's cards are
    there = lay down, from the pack or pile into the hand = take, landing
    where let go (`putAt`). While a card is held `draw()` waits (`drag`,
    `owed`); a played card stays hidden until the host answers (`gone`, 1.5 s).
  - The others' cards show face down behind their circle (`opp`, `.tg-fan`),
    five at most, with the count beside them only past five. No room beside
    the title: a row of their own (`.tg-opps`).
  - Keys: `girgir-game`, `girgir-tables`, `girgir-words-seen` (kept by `/`).
  - **Carioca's table (owner, 28 December).** Whose turn: only the face, which
    glows and beats (`.tg-face.beat`; mine sits before the title); no "Bob's
    turn" words. The pack and the open card stand in the middle (`.tg-deck`),
    Sort on the left, and one key on the right: Take a card / Lay down / Drop.
    `base` is the one card size: by width, by height, and so that the table
    always keeps a row of groups (`room`). Groups grow to fit (`--mw`). A phone
    on its side with three or more (`low`): one line, a short title, fans of
    three; the smallest phone with four also shows fans of three.
  - **Cards in motion (owner, 28 December: "show animations how cards are
    moving around / placed and flipped ... with sounds").** Looks only: the
    host's rules did not change. `look(pic)` keeps where every card was before
    a redraw, `moves(was, r)` compares the old and the new picture and flies
    what changed (`fly`: an arc, a small tilt, a turn over half way; `two` is
    the two-sided card `.tg-fly`): take from the pack or the open card, drop,
    lay down card by card, add to a group, the others' cards to and from
    their fans, `dealing` (riffle, round the table, the open card turned up),
    `showdown` (hands turn over, points count up), `hurry` (a ring round the
    face for a turn's last 20 s, ticks in the last 5).
    - `draw()` waits while cards are in the air (`air`, `late`); any touch
      lands them all at once (`flush`). A card dropped by finger never flies
      again (`sent`). Off screen or with reduced motion (`still()`) nothing
      flies and only the sounds play.
    - A card still to be dealt is made when its turn comes (`wait` in `fly`):
      a stack of waiting copies made the pack's shadow black and the deal slow.
    - `S.st = 'wait'`: the round's last card is seen landing 1.3 s before the
      count (`cLast`, then `cEnd`). `S.show` = everybody's hands, only once
      the round is over. Computers wait for the deal (3 s) and a lay-down.
    - `.tg` and `.tg-felt` are `isolation: isolate`, or flying cards show
      through the simple call screen.
    - **The instructions play themselves** (`demo()`, `D_SAY`, `D_MS`): seven
      steps with a finger dot, one line each, on the start page and in the
      lobby; a tap = next step, with sound; it rests after two rounds. Beside
      its words where the room is low (`.side`), hidden where there is none.
      Reduced motion keeps the short list (`how()`).
    - Sounds in `gameSound`: slide, flip, slap, tap, deal1, fan, riffle,
      turn, all made here, no files.

## Computer players (owner, 29 December; released in 1.22 / 0.69)

Ludo and Carioca (`vendor/tablegames.js`, `24-games.js`): empty seats can be played by the computer,
with a name and a face you choose (`girgir-bots`). The host's phone plays for them. They throw
emoji and short lines at what happens (`tg-em`, `tg-bub`). Tested alone and with two phones.
- **They use our reactions** (owner, 29 December): each temper has its own Fun sounds for a moment (`NOISE`, a sound at most every 14 s), after a hit or a win another computer may throw an emoji (`join`, `JOIN`), and `heardRx(player, emoji, sound)` answers a person's reaction in kind (`BACK`) or a Fun sound with one (`ECHO`), at most every 3 s. `react` and `fx` messages carry `p` (the sender's game id) for this. What is thrown bursts where it lands.

## Jakaroo (owner, 29 December: "add jakaroo version of ludo, I have this", with a picture of the cards; released in 1.23 / 0.70)

In `vendor/tablegames.js` (game id `jak`): rules `jMoves` / `jApply` / `jBest` (pure, exported in
`rules`), host side `jDeal` / `jTurn` / `jAct`, picture `jak(r)`, card guide `jGuide`. 2-4 players,
computers in any seat; four play as two teams (the 1st with the 3rd, opposite) or each alone.

- **The lobby opens as 2 against 2 (owner, 29 December: "yes, with option to switch players sides").**
  Three computers sit down at once, in a call too; whoever joins takes a computer's seat (one against
  the host first), and a leaver's seat goes to a computer. `sides()` draws the two teams of seats,
  each with one key (`seat`, owner, 30 December): **Take** a computer's seat (at once), **Swap** with
  someone on the other team (`S.ask`: they answer Swap or Stay, 15 s), **Leave** your own (you stay and
  look on). The host's seat has no Leave (✕ closes the table); your own side says Partner. Messages
  `seat` {to, w}, `seatok` {y}, and `join` with `to`. ✎ on a computer changes or removes
  it, for 2 or 3 players. With teams off, the plain row of seats.
- **Places** count from a colour's own start hole: -1 waiting, 0 start, 1-75 round, 76-79 home (the
  door is after 74). `jSq(colour, place)` is the hole on the board (19 a player, 76 in all).
- **Cards**: A out or 1 · K out or 13, sending back all on the way · 4 back · 5 any marble · 7 may be
  shared between two · 10 or burn the next player's card and skip them · black J swap · red J 11 ·
  black Q 12 · red Q burn a card of a player you choose (**a guess from the picture's crossed card**).
- **Mine, not from the picture**: a card is thrown only when none can be played, and just one (the rule
  book throws the whole hand); a marble on its own start hole is a wall; no passing your own marble or
  more than one other; first team or player with all home wins and the game stops.
- Dealing: 5 5 5 5 6 for two, 4 4 4 5 for three, 4 4 5 for four, then a new deck and the next leader.
- **The board stays put** while playing (`r._ludo`, as Ludo): `ui()` redraws only faces, hand and
  marks; `show(e)` plays the move. The host waits `jMs(move)` before the next turn, so every phone
  sees it whole. My colour is always at the bottom (`jCol0`).
- Tested: 1200 computer games in all sizes ended with no illegal board; whole games by tapping on two
  phones (two, three with a computer, teams with two); 320 x 568 to 820 x 1180 fit. Not on a phone yet.

## Jakaroo's look and movement (owner, 30 December: polished board, glass marbles to choose, real movement; not released)

- **Board** (`jBoard`): one SVG, light from the top left; `groove()` cuts the track and lanes, `jb-` ids. The frame is `.tg-jb::before` (5 px outside, so `bs` leaves 12 px). An empty home seat shows the player's shape dark, never light: light ones looked like marbles.
- **Marbles** (`MARBLES`, 8; `mbArt(colour, id)` = glass, shape, light as cached data URIs; `mbMake`). The shape sits on two crossed planes, so it turns as a solid. `seat.mb` travels like `it` (`girgir-marble`, message `mb`); `mbOf()` gives who chose none their colour's own, or a free one: the first four are the colours' own.
- **Movement:** `roll(t, place, ms, heights, spin)` moves one marble with its shadow and turns the glass by the distance; `rest` faces it to us again. `throwCard` is the card's flight. `J_HOP` 105, `J_FLY` 480: the host's clock (`jMs`) uses them, change both together.
- **Sounds** (`24-games.js`): `pick marble set bounce clack home`, from `glass()` and `wood()`.
- Test trap: holding the computers still by dropping timers also stops the marbles; let timers go before a move is watched.
- Test trap (30 December): two phones at Jakaroo also seat two computers (2 against 2, dealer by chance), so a test must not expect one of the two phones to have the turn; check `S.turn` against all four seats.

## Quiet computers (owner, 30 December: "how to turn bots interactions mid game"; not released)

- `hushKey` in `top()`, only while playing with a computer: a speech bubble, struck out when off. `girgir-bot-hush` = 'on', this phone only and kept; what people throw still shows. The host's phone still sends them, so each phone chooses for itself.

## Choosing on the Jakaroo board (owner, 30 December: "zoom in a little bit so you don't miss select an unwanted slot"; not released)

- Holes are 9 to 16 px apart on phones. `taps` = `{ p, fn, id, tk, way, to }`; the same `id` at both ends of one choice.
- Held 150 ms or slid 9 px: `zoom` grows `.tg-jz` (everything on the board) 1.35 to 2.2 times round the finger, `near` picks within 34 px, `light` shows marble, way (`.tg-jt`) and destination; letting go plays, letting go of nothing does not. Sliding towards an edge brings the board along. It spills up to 44 px over its frame (`--clip`).
- A quick tap plays at once unless another choice is less than 16 px further off: then the board grows and waits for the next tap.
- With under 5 moves every way shows faintly before touching. The board is whole again (170 ms) before the card flies.
- Test trap: a card's own marbles never pass each other, so for two close choices use a 5 and someone else's marble.

## Deck skins (owner, 29 December: "deck's skins, using our aesthetics from pulse and the holographic equaliser"; released in 1.23 / 0.70)

`DECKS`, `D_ART`, `D_LOOK`, `deckDress` in `vendor/tablegames.js`, for Jakaroo and Carioca: Classic,
Equalizer, Hologram, Ridge, Heartbeat, Waves. A skin is a back and a face (dark or foil).

- `deckDress(node, id)` only sets `--d-*` variables on the games box; the card CSS reads them with the
  classic look as fallback. A new skin = one entry in each of `DECKS`, `D_ART`, `D_LOOK`. A value that
  uses `var(--cw)` cannot go in there: it is worked out on the box, where a card's width is not known.
- A back is a strip of six SVG frames made in code. It stands still; Carioca's pack runs it while
  somebody talks (`.pp.talking`), not with the battery saver or reduced motion.
- Kept per phone (`girgir-deck`): each player sees their own deck, nothing is sent.
- The Deck key is on the setup page, in the lobby (so guests have it) and on Jakaroo's ? page.

## Carioca and tables, the first real games (29 December)
- **More groups after laying down** is a house rule (Pagat: not allowed), so a switch, off by default: `opt.x`. `opt.j` (on by default) is swapping a joker in a run for the real card. Both sit on the setup page (`cx`, `cj` in `girgir-tables`), are the table's for everyone and bind the computers (`extras()`, `swaps()`). `down {g: [[cards]]}` carries the groups the player chose; `cMake(cards)` checks one (trio 3+, run 4+, one joker at most, joker first = low end). Once down, more trios and runs may follow in the same turn or later; ADDING to a group still waits for the next turn. Computers do it too (`cMine`: the ready group a card belongs to, no joker; its ends stay out when a ready trio needs them).
- **Choosing:** a chosen group waits on the table with a dashed edge (`pre`) until the round has all it asks (`cLeft`), then all go down at once; a tap takes one back. "Lay down" fills in the rest by itself.
- **Gathering:** hold a card 260 ms, slide over others (`team`, `gather`); back over the last but one lets it go; a card in the other row needs 140 ms (the finger only passes there on its way up). Let go in the hand: they stay together, picked (`bag`). Tapping cards that can still be a group picks several.
- **Dragging:** a finger down now holds the picture (`press`): any redraw between the touch and the first movement used to cancel the drag. The whole bar row is the drop place; a pull of 30 px takes a card.
- **One table:** `near` keeps the other tables in the call. Opening a game someone already has open sits down there (`sit`); two opened at once become one; a computer's seat is free to whoever joins, also in the middle of a game. The Join key shows on every games page.
- A closed table is dropped from `near` also by whoever sat at it; before, Join could lead back to the dead table for 13 s.
- **A set by itself (Rummikub, owner):** a card held about half a second brings its whole ready group to the finger (`come`, `auto`); staying on another card then starts a group of one's own. Sliding before that gathers by hand as before.
- **Seats round the Carioca table (owner, 29 December):** me at the bottom, two = across, three = both sides, four = sides and across, in the order of play (`sideOf`). On a very small screen (under 330 high and 400 wide) they share one row, left to right.

## A thing beside you: a status, and at the table (owner, 29 December)
Twelve moving drawings in `src/app/25c-things.js` (`THINGS`, `thDraw`, `thPick`; look in `29-things.css`): coffee, Turkish tea, music, GirGir phone, doom scroll, yo-yo, spinner; and `TH_GROWN`: shisha, cocktail, beer, cigar, vape. The table gets them as `ctx.thing`.
- **One choice everywhere:** Your circle -> Status, or a tap on your own seat or face in a game. It shows by your circle in the call, on your card, on the phone screen and at the table. Kept in `girgir-thing` {v, at}; gone after 3 hours like the written status (`thSync`, every 30 s).
- Travels in the profile (`it`) and on the seat (`it`: with `join`, or `{t:'tg', k:'it'}` to the host). A computer's is on its edit page, kept in `girgir-bots`.
- **Face avatars only** (`TH_HEAD`): music, shisha, cigar, vape sit on a mouth or head. With another avatar they are not offered and not drawn (`thSeen(v, face)`), and come back with a face.
- **Smoke breaks:** 8 s of puffing, 12 s of rest (`th-on`, `th-off`, `th-rest`; a 20 s round).
- **18+ window:** the five show only after "How old are you?". Kept: `girgir-18` = `{ok:1}` or `{no: time}`, never the age, never sent, and it does not move to a new phone. Under 18: asked again after a day at the earliest, and that phone does not see the others' five either. It is a question, not a proof of age.
- Drawings go on where they were after a redraw (`--t`). Battery saver and reduced motion: a still picture.
- `.tg-jb svg` styles every svg on Jakaroo's board: anything drawn there needs its own size rule.

## Back to the game
The tab over Hold to talk (`call-screen.md`, "What is going on elsewhere"). `gameTurn()` says whose turn, the tables through `tables.turn()`; `tables.invite()` is a table with a free seat. A friend's new table no longer pulls anyone off another screen (`ctx.busy`): the tab says Join. A friend's quiz still opens by itself.

## Turn timer (owner, 30 December: "add timer option in games like jakaroo, ludo and carioca"; not released)

- Off by default. The ⏱️ key on the setup page and in the host's lobby goes through `T_SECS` (Ludo 10/20/30, Jakaroo 20/40/60, Carioca 30/60/90 s); one choice per game in `girgir-tables` (`s_<game>`), at the table in `opt.s`. Guests see it in the lobby.
- One clock for the whole turn, the host's: `clock(ev)` sets `dueAt` on every `push`; what is left goes out as `S.due`, so every phone shows the same seconds (`turnEnd`, `hurry`, `.tg-sec`). In Ludo another roll is another turn. A roll or a card taken at the last moment leaves 4 s / 8 s to use it.
- Out of time: 0.4 s of grace, then the old automatic move (`lBest`, `jBest`, `cAuto`), and "Time's up" from their face (`ev.late`).
- Off keeps the long limits (45 s, 60 s, 60 + 100 s), only for someone who has gone; only their last 20 s show.
