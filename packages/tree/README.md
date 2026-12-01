# @stonemind/tree

The tree kit: navigation over any tree whose nodes list their children, and the lane layout for drawing it. It holds no
Go knowledge; it works directly on the SGF kit's game trees, without copying them. The game tree panel that draws the
layout comes with the panels (`docs/StoneMind-App-Build-Plan-M2.md`, Step 3 and Step 8).

## What it has

- **`new TreeIndex(root, children?)`** numbers the nodes in preorder (the root is 0). It reads each node's
  `children` array, or what the `children` function gives. On the ids it answers:
  - `node`, `id`, `parent`, `children`, `depth` (the column it's drawn in), `place` (among its siblings);
  - `variations` (siblings, in order), `nextVariation`, `previousVariation`;
  - `line(from)` (through first children: the main line, from the root), `lineEnd`, `onMainLine`;
  - `path` (root to node), `route` (the place taken at each step) and `follow` (a route back to its node).
  The index reflects the tree as it was when built.
- **`laneLayout(index)`** gives each node's lane, as the design's Game tree section describes. The main line runs
  along the top. Each variation gets a lane below the move it branches from, reached by a line straight down and then a
  short diagonal. No line, connector or node crosses another, and a node's variations read top to bottom in their
  order.
  - **The order of placement:** each variation takes the highest lane that fits. Along a line, later moves'
    variations are placed first, so an earlier variation's connector never meets them.
  - **Crossings:** `crossings` counts any variation that couldn't be placed without crossing; the tests expect 0.
  - **Staircases:** where every move has a variation of two or more moves (as a review that adds the engine's line at
    each move would), each variation needs its own lane, a staircase. Each connector drops down a column the previous
    move's variation covers, so no arrangement with fewer lanes avoids a crossing.

Both are iterative, so long games don't overflow the stack.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/` (19 tests, about 1.4 s with the build).

- **Navigation:** on hand-built trees, on the FF[4] example's trees and on an OGS game (written as one nested
  variation per move), with the counts checked against the SGF kit's reader; and on a 100000-node line.
- **Lanes:**
  - **Known shapes:** one line; a variation; siblings in order; variations sharing a lane; a later variation nearer
    its line; a variation's own variations; a comb; the staircase.
  - **Nothing crosses:** on 400 random trees of up to 600 nodes, by an independent geometric check (`test/helpers.mjs`)
    that draws each layout on a half-step grid.
  - **Deep trees:** 100000 moves, without recursion.
- **The tests can fail:** five deliberate breaks of the built kit were each caught. One of them placed a line's
  variations front to back, and the random trees then crossed.
- **Speed** (index, then layout):

  | Tree | Nodes | Index | Layout | Lanes |
  |---|---|---|---|---|
  | 300 moves, one 10-move variation at each | 3290 | 2 ms | 9 ms | 300 |
  | 300 moves, three 10-move variations at each | 9270 | 4 ms | 32 ms | 898 |
  | Random, bushy | 50000 | 35 ms | 40 ms | 9011 |
  | Random, game-like | 50000 | 20 ms | 25 ms | 5059 |
  | Staircase of 2000 variations | 5998 | 2 ms | 1462 ms | 2000 |

  The layout is quadratic only in a staircase, where each connector passes all the lanes above it.

## Depends on

Nothing. No outside packages. Its tests read two sample files (`test/fixtures/`, sources in its README), with a small
shape reader of their own: the SGF kit will build on this kit, so the kit can't depend on it.

## Used by

`@stonemind/session`: the game session navigates its game tree with `TreeIndex`, and `apps/web` serves the kit to the
page for it. Planned: the game tree panel in `apps/web`.
