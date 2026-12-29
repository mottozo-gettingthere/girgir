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

## Jakaroo (owner, 29 December: "add jakaroo version of ludo, I have this", with a picture of the cards; released in 1.23 / 0.70)

In `vendor/tablegames.js` (game id `jak`): rules `jMoves` / `jApply` / `jBest` (pure, exported in
`rules`), host side `jDeal` / `jTurn` / `jAct`, picture `jak(r)`, card guide `jGuide`. 2-4 players,
computers in any seat; four play as two teams (the 1st with the 3rd, opposite) or each alone.

- **The lobby opens as 2 against 2 (owner, 29 December: "yes, with option to switch players sides").**
  Three computers sit down at once, in a call too; whoever joins takes a computer's seat (one against
  the host first), and a leaver's seat goes to a computer. `sides()` draws the two teams: the host taps
  a player, then one on the other side, and they change places. ✎ on a computer changes or removes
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
