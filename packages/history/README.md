# @stonemind/history

The history kit: a game's positions along one line of play, with the rules that need earlier positions. One board
alone can't judge these:
- whose turn it is;
- superko;
- passes and the end of the game;
- the button.

It also reads a game record's line from SGF into positions, so a viewer can show the position at any node. It is
step 5 of `docs/StoneMind-App-Build-Plan-M2.md`.

It works outside every engine. It builds on the goban kit's board, and is checked against native KataGo's history
(`cpp/game/boardhistory.cpp`), which it follows but doesn't copy. Counting at the end of the game (proposed in the
plan) is not built yet.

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

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/`. There are 118 tests, taking about 0.8 s, plus the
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
- **Hand-built lines:**
  - turns, lines and shared parents;
  - passes, the end and moves after it, under area and territory scoring;
  - the button;
  - setup, changes of turn, and moves out of turn starting the history afresh;
  - the samples read with `readSgfLine`, which must reach KataGo's positions;
  - a broken record's warnings.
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
  as in KataGo.

To capture the goldens again, run this on a machine with KataGo (the model only has to load):

```bash
npm run build -w @stonemind/history
node packages/history/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
```

## Depends on

- `@stonemind/goban`: the board.
- `@stonemind/rules`: the rule set's type.
- `@stonemind/sgf`: reading a record's line.

No outside packages.

## Used by

Nothing yet. Planned: Files' game view (step 6), and the goban panel and game tree in `apps/web`.
