# @stonemind/goban

The goban kit, step 4 of `docs/StoneMind-App-Build-Plan-M2.md`. It has two parts:
- **The board's logic** (`@stonemind/goban`), usable without drawing anything. It places stones, captures, keeps the
  ko point and judges suicide under a rule set from the rules kit, and places setup stones (SGF `AB`, `AW`, `AE`).
- **The board's drawing** (`@stonemind/goban/view` and `@stonemind/goban/goban.css`): SVG on the brand's board
  tokens, with input, marks, the last move, candidate moves, ownership, coordinates and the cropped problem view.

Ko across earlier positions (superko), turns and the end of the game are the history kit's (step 5). The goban panel
that puts the drawing in a workspace comes with the panels (step 8).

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
- **`hash`** (of the stones alone), **`sameStones`** and **`withoutKo`**, for the history kit's repeated positions.
- **`areaOwners(board, rules)`** gives each point's owner when the game is counted as it stands, as native KataGo's
  area count has it (Benson's algorithm for unconditional life):
  - stones inside the other colour's pass-alive territory are that colour's: they are dead whatever is played;
  - every other stone is its own colour's;
  - an empty region is the colour's that alone borders it, and no one's if it borders both.

  Stones that are dead but could still fight count as alive here: the history kit's counting takes the ones the
  players mark.

### The drawing

- **`new GobanView(document, options)`** gives an `element` to put in a tile. It fills the tile, keeps the board's
  shape and stays centred. Load the brand's `tokens.css` and `components.css`, then `goban.css`.
- **`update(state)`** draws a position:
  - `board`;
  - `lastMove`;
  - `marks` (circle, square, triangle, cross, label, as SGF's `CR`, `SQ`, `TR`, `MA`, `LB`);
  - `candidates` (with a short text);
  - `ownership` (row by row, 1 black to -1 white, drawn on empty points);
  - `toPlay`, which turns input on;
  - `pickStones`, which turns input on for picking stones instead of playing (as when dead stones are marked).
- **`configure(options)`** changes the options:
  - `coordinates` (along the top and left, outside the half-stone margin);
  - `lastMove` (ring, dot or none);
  - `region` (the cropped view: the real edges are drawn, and the lines run on past the other sides);
  - `label`;
  - `interactive` (default true). A board that never takes moves, such as a preview, is an image to assistive
    technology. It never takes focus, and ignores `toPlay`.
- **Input:** a click on an empty point, or Enter or Space on the keyboard's cursor (Tab to the board, then the arrow
  keys), sends a `goban-play` event with `{ point, color }`. The view judges nothing beyond the point being empty: the
  caller plays the move with the logic. A stone of the player's colour shows under the pointer. The point under the
  cursor is announced to screen readers. While stones are picked, a click on a stone, or Enter or Space on one, sends a
  `goban-pick` event with `{ point }` instead, and no stone shows under the pointer.
- **Keys with a modifier** (Shift, Ctrl, Alt or Meta) are left to the page, so Shift and the arrows can move through a
  game while the board has focus.
- **Colours** all come from tokens:
  - **The board's ink** (coordinates, stone outlines, marks on the board) is `--text`.
  - **Marks on stones** take the other stone's colour.
  - **The accent** marks the last move and candidate moves, with a halo, because the accent is under 3:1 against the
    board or one of the stones in every theme.
- **The geometry** (`geometry`, `starPoints`, `columnName`, `pointName`, `pointAt`) is in the logic's entry point, so
  it is tested without a browser.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/`. There are 77 tests, taking about 0.7 s. `npm run e2e`: the drawing in real browsers (Chromium by default; `BROWSERS=chromium,firefox,webkit` as CI
runs it). There are 9 tests a browser, taking about 5 s for Chromium and Firefox together.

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
  - the JSON form;
  - who owns each point at the count (`areaOwners`). The count it gives is checked against KataGo's in the history
    kit's counting goldens.
- **The tests can fail:** six deliberate breaks of the built kit were each caught:
  - a ko point when the capturing stone has more liberties;
  - a single stone's suicide allowed;
  - suicided stones left on the board;
  - tolerant play keeping the ko ban;
  - suicide not counted as captured;
  - setup removing nothing.
- **The drawing's geometry** (node):
  - column and point names;
  - star points;
  - the lines, edges and coordinates for the whole board and a cropped corner;
  - finding the point under a place.
- **The drawing's colours** (node): the pairs it puts on each other, from the brand's tokens, in every theme.
  - Text must reach 4.5:1 and marks 3:1.
  - The stylesheet must take every colour from a token.
- **The drawing in browsers:**
  - the board, stones, coordinates and star points, in the tokens' colours, in two themes;
  - sizing to the tile and centring;
  - clicks, the stone under the pointer, and occupied points;
  - the keyboard and what's announced;
  - a board that takes no moves (`interactive: false`);
  - picking stones (`pickStones`);
  - every overlay and its colours;
  - the cropped view;
  - 52×52 and 1×1 boards.
- **Speed:** about 5 µs a move on a 19×19 board, legality check included (40 random games in the tests).

To capture the goldens again, run this on a machine with KataGo (the model only has to load):

```bash
npm run build -w @stonemind/goban -w @stonemind/sgf
node packages/goban/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
```

## Depends on

`@stonemind/rules`, for the rule set's type. No outside packages. Dev only:
- `@stonemind/sgf`: the golden capture script, which isn't part of the package, reads the sample files with it.
- `@stonemind/brand`: the contrast tests read its tokens, and the browser tests load its stylesheets. Pages that use
  the drawing load the brand's stylesheets themselves.
- `playwright` 1.65.0 (Apache-2.0): browser tests, as the file kit and the app use it.

## Used by

- `@stonemind/history`: its histories are built from the board, and its counting uses `areaOwners`.
- `@stonemind/session`: the types of moves and colours.
- `apps/web`: the drawing, for the board preview in Files and Play's board, where picking marks dead stones; the board
  and `pointName`, for a game against an engine. Planned: the goban panel and problem checking in
`apps/web`.
