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
