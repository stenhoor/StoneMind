# @stonemind/history

The history kit: a game's positions along one line of play, with the rules that need earlier positions. One board
alone can't judge these:
- whose turn it is;
- superko;
- passes and the end of the game;
- the button.

It also reads a game record's line from SGF into positions, so a viewer can show the position at any node. It is
step 5 of `docs/StoneMind-App-Build-Plan-M2.md`.

It counts the game at the end, with the dead stones the players mark.

It works outside every engine. It builds on the goban kit's board, and is checked against native KataGo's history
(`cpp/game/boardhistory.cpp`) and its count, which it follows but doesn't copy.

## What it has

- **`History.start(board, rules, toPlay?)`** starts a history from a board, with setup stones on it. Black plays first
  unless `toPlay` says otherwise.
- **Histories are immutable.** A move gives a new history whose `parent` is the old one, so the lines of a game tree
  share their start. Each history has:
  - `board`, `toPlay`, `played` (the move that made it) and `moveNumber`;
  - `line()` (from the start to here);
  - `passes` (in a row) and `button` (who took it);
  - `end`: how the game ended, if this move ended it.
- **`play(move, color?)`** plays a move by the player to move. It gives the new history and what was captured, or
  why the move is illegal: the board's reasons (`off-board`, `occupied`, `ko`, `suicide`), `superko`, or `turn`.
  **`legality(move, color?)`** gives the reason alone.
- **Superko**, under the rule set's ko rule:
  - **Positional:** a move may not recreate the stones of a position the history remembers.
  - **Situational:** a move may not recreate those stones with the same player to move.
  - **Simple:** only the board's ko point.
  - **What's remembered:** every position since the history started, or since it last started afresh. Taking the
    button starts the memory afresh, and under simple ko, so does every pass.
- **The end:**
  - **`passes`:** two passes in a row.
  - **`repeated-pass`:** under simple ko, a pass by a player who passed before in the same position, with the same
    player to move.
  - **`no-result`:** under simple ko, the same position, with the same player to move, for the third time since the
    last pass (a long cycle, such as triple ko).
  - **Moves after the end:** a move after the end carries the game on, as in KataGo.
- **The button:** under a rule set with it, the first pass takes it, and that pass doesn't count towards the end.
- **`playTolerant(move, color?)`** replays a record as engines do. It ignores ko and superko, and allows a group's
  suicide. A move out of turn first starts the history afresh from the position before it: its memory, passes and
  button.
- **`setup(stones, toPlay?)`** places setup stones (SGF `AB`, `AW`, `AE`) and can change whose turn it is (SGF `PL`).
  The history starts afresh, as KataGo does with setup in a record.
- **`readSgfLine(path, rules)`** reads a path of SGF nodes, root first: the board's size (`SZ`), then each node's setup,
  turn and move. It gives the history after each node. It reads tolerantly. A move that can't be read or played is
  left out, with a warning; so is setup that leaves stones without a liberty.
- **`sgfStart(root, rules)`** and **`readSgfNode(node, before, where?)`** read a record a node at a time: the empty
  board of the root's size, then one node after its parent's history. `readSgfLine` is the two along a path; the game
  session (`@stonemind/session`) reads each node from its parent this way.
- **`count(history, {komi, dead?})`** counts the game as it stands, under the rule set's scoring:
  - **Area:** each player's stones plus the points they surround.
  - **Territory:** the points each player surrounds plus their prisoners: stones captured during the game and dead
    stones taken off at the end.
  - **Who owns each point** is the goban kit's `areaOwners`, KataGo's area count, after the stones marked `dead` come
    off. Stones inside the other colour's pass-alive territory come off without being marked; every other stone counts
    as alive. Points bordering both colours, such as a seki's shared liberties, are no one's.
  - **Added to the board's count:** `komi` (from the game's `KM`); the button's half point, under a rule set with it
    (to the player to move, if no one took it); and White's handicap bonus (`whiteHandicapBonus`: none, N or N-1).
  - **It gives:** each side's points, stones, territory, prisoners and dead stones; the komi, button and handicap
    bonus; the score (White minus Black); the result as SGF writes it (`B+3.5`, `W+0.5`, `Draw`); and each point's
    owner.
  - **Not handled yet:** the rule sets' taxes (no points in seki; two points a group). `taxNotApplied` says when the
    rule set has one.
- **`handicapStones(history)`** counts the handicap as KataGo does, from where the line last started afresh
  (`history.origin`): the black stones there, if there are no white ones, plus Black's moves in a row from there, with
  White's passes between them. One stone or move is no handicap.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/`. There are 196 tests, taking about 0.75 s, plus the
goban and SGF kits' builds.

- **Against native KataGo:** `test/goldens/katago-history.json` holds 111 games, with 14314 positions in all. It was
  captured from KataGo 1.18.2 (Eigen) through its GTP by `scripts/capture-katago-goldens.mjs`.
  - **The rule sets:** area scoring, with each ko rule (simple, positional, situational), with and without the
    button.
  - **The games:**
    - 72 random games, mostly on small boards where positions repeat;
    - three long cycles under simple ko;
    - three lines where positional and situational superko differ, under both (the cycles and these lines were found
      by a random search with this kit, and are KataGo's to judge);
    - the SGF kit's samples' main lines under each ko rule.
  - **What must match KataGo at every position:**
    - whose turn it is;
    - the stones;
    - every empty point the player to move may not play (KataGo's network policy is NAN there);
    - whether the game has ended, and whether with no result (`printsgf` writes `RE[]` once it has, `RE[Void]`
      for no result).
  - **What the goldens hold:**
    - 54 superko points;
    - 102 ko points;
    - 107 ends by two passes;
    - 2 ends by a repeated pass;
    - 3 ends with no result.
  - **Refused, then played tolerantly:** 9 sample moves, each for a reason KataGo agrees with.
- **Counting against native KataGo:** `test/goldens/katago-counts.json` holds 72 random games played to their end
  under area scoring, with KataGo's count (`final_score`), captured by `scripts/capture-katago-counts.mjs`. With no
  stones marked dead, the kit's count must be KataGo's in every game.
  - **The games vary:** the board (5×5 to 9×9, square and rectangular), komi, the ko rule, suicide, the button and
    the handicap bonus (none, N, N-1).
  - **The starts:** an empty board; black handicap stones set up, then White or Black to move; or Black playing
    several moves in a row (with a white pass between, now and then).
  - **What the goldens hold:**
    - 36 games with the button;
    - 25 with a handicap bonus: 18 games count the handicap from Black's moves and 19 from setup;
    - 20 with dead stones taken off unmarked;
    - 57 with points owned by no one;
    - 36 with multi-stone suicide legal.
- **Hand-built lines:**
  - turns, lines and shared parents;
  - passes, the end and moves after it, under area and territory scoring;
  - the button;
  - setup, changes of turn, and moves out of turn starting the history afresh;
  - the samples read with `readSgfLine`, which must reach KataGo's positions;
  - a broken record's warnings;
  - counting: area and territory scoring, captured and marked dead stones, a draw, the button, and the handicap from
    setup, from Black's moves, and from setup during the game.
- **Counting's breaks:** seven deliberate breaks were each caught by the goldens:
  - a region kept vital for a group when multi-stone suicide is legal though it doesn't touch every stone in it;
  - a small region meaning one with no inside point;
  - every group pass-alive;
  - no territory for groups that aren't pass-alive;
  - the button's half point to the wrong player;
  - a white pass breaking Black's handicap run;
  - N-1 counted as N.
- **The tests can fail:** seven deliberate breaks of the built kit were each caught:
  - situational superko compared as positional;
  - the button's pass counting towards the end;
  - no result at the second repetition;
  - the superko shortcut skipping every point;
  - a move out of turn not starting afresh;
  - no repeated-pass end;
  - simple-ko passes keeping the memory.
- **Speed:** every point's legality at every position of a 300-move 19×19 game under positional superko takes about
  0.1 ms a position. A legal move on a point that never held a stone can't recreate a position, so it needs no search,
  as in KataGo. Counting a 250-move 19×19 game takes about 0.2 ms.

To capture the goldens again, run this on a machine with KataGo (the model only has to load):

```bash
npm run build -w @stonemind/history
node packages/history/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
node packages/history/scripts/capture-katago-counts.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
```

## Depends on

- `@stonemind/goban`: the board, and who owns each point at the count.
- `@stonemind/rules`: the rule set's type.
- `@stonemind/sgf`: reading a record's line.

No outside packages.

## Used by

`apps/web`: Files plays a game's main line with `readSgfLine` for its board preview. A game against an engine
(`src/play/`) checks moves with `History`, counts with `count`, and reckons the engine's resignation in a handicap game
with `handicapStones`. `@stonemind/session` reads each node of a game tree with `sgfStart` and `readSgfNode`.
