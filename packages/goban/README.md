# @stonemind/goban

The goban kit: the board's logic, usable without drawing anything. It places stones, captures, keeps the ko point and
judges suicide under a rule set from the rules kit, and places setup stones (SGF `AB`, `AW`, `AE`). The board's drawing
(input, marks, coordinates, the cropped problem view) comes next, in this kit, under step 4 of
`docs/StoneMind-App-Build-Plan-M2.md`. Ko across earlier positions (superko), turns and the end of the game are the
history kit's (step 5).

It works outside every engine, and is checked against native KataGo's board (`cpp/game/board.cpp`), which it follows
but doesn't copy.

## What it has

- **`Board.empty(width, height?)`**: an empty board, 1 to 52 points a side (SGF's limit), square or rectangular.
  Points are `{x, y}` from the top left, as SGF counts them.
- **Boards are immutable.** A move gives a new board.
- **`play(color, move, rules)`** plays a stone or `'pass'`. It gives the new board, the stones it captured and any
  stones of the mover's own removed by a group's suicide (both in board order). If the move is illegal, it gives why:
  `off-board`, `occupied`, `ko` or `suicide`. **`legality(color, move, rules)`** gives the reason alone.
  - **The ko point:** a move that captures exactly one stone, leaving the capturing stone alone with that point as its
    one liberty, makes the captured point the ko point. The next move may not play there. Any other move, or a pass,
    clears it.
  - **Suicide:** a single stone's suicide is always illegal. A group's suicide is legal when the rules allow
    multi-stone suicide (`rules.multiStoneSuicide`; any of the rules kit's rule sets will do). It removes the group,
    which counts as captured.
- **`playTolerant(color, move)`** plays a move as engines replay a game's moves: it ignores the ko point and allows a
  group's suicide. It refuses only a move off the board, on an occupied point, or a single stone's suicide. It is for
  reading a record that breaks its own rules.
- **`setup({AB, AW, AE})`** empties the `AE` points, then places `AB` and `AW` (a point in both takes `AW`). Then
  every group left without a liberty is removed, all at once, and the removed stones are returned. Setup clears the
  ko point.
- **`at`, `group`** (a group's stones and liberties), **`ko`**, **`captures`** (the stones of each colour captured
  so far), **`toString`** (rows of `.`, `X` and `O`, top first), **`equals`**, and **`toJSON` / `Board.fromJSON`**
  (plain JSON data).

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/`. There are 64 tests, taking about 0.7 s with the
build.

- **Against native KataGo:** `test/goldens/katago-board.json` holds 52 games, with 8280 positions in all. It was
  captured from KataGo 1.18.2 (Eigen) through its GTP by `scripts/capture-katago-goldens.mjs`. Each game is played
  under two rule sets: multi-stone suicide illegal, and legal. The games are:
  - 16 random games each, on boards from 2×2 to 19×19, square and rectangular (KataGo's GTP takes 2 to 19 a side);
  - the main lines of the SGF kit's ten sample files, with their handicap stones.

  At every position, these must match KataGo's:
  - the stones;
  - the stones each colour has lost;
  - every empty point the player to move may not play, which is where KataGo's network policy is NAN (its own
    legality check).

  Between them, the goldens hold:
  - 55 ko points;
  - 16839 suicide points;
  - 674 captures;
  - 127 group suicides played.

  One sample move is refused: in the FF[4] example, under rules without suicide. It must be refused for the reason
  KataGo gives, then played tolerantly, as KataGo's GTP does.
- **Hand-built positions:**
  - sizes, 1×1 included;
  - captures;
  - the ko point, and the cases that aren't ko;
  - both kinds of suicide;
  - the rules kit's named rule sets;
  - setup, including two groups without liberties removed together;
  - groups;
  - the JSON form.
- **The tests can fail:** six deliberate breaks of the built kit were each caught:
  - a ko point when the capturing stone has more liberties;
  - a single stone's suicide allowed;
  - suicided stones left on the board;
  - tolerant play keeping the ko ban;
  - suicide not counted as captured;
  - setup removing nothing.
- **Speed:** about 5 µs a move on a 19×19 board, legality check included (40 random games in the tests).

To capture the goldens again, run this on a machine with KataGo (the model only has to load):

```bash
npm run build -w @stonemind/goban -w @stonemind/sgf
node packages/goban/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
```

## Depends on

`@stonemind/rules`, for the rule set's type. No outside packages. Its golden capture script, which isn't part of the
package, reads the sample files with `@stonemind/sgf` (a dev dependency).

## Used by

Nothing yet. Planned: the history kit, the goban panel in `apps/web`, and problem checking.
