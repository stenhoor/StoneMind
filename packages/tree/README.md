# @stonemind/tree

The tree kit: navigation over any tree whose nodes list their children, the lane layout for drawing it, and
`<sm-game-tree>`, which draws it (`docs/StoneMind-App-Build-Plan-M5.md`, step 4). It holds no Go knowledge; it works
directly on the SGF kit's game trees, without copying them, and the app says what each node shows.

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

- **`treeDrawing(index, layout, cell?)`** (no DOM) puts each node at the centre of its cell (34 by 34 pixels by
  default), and gives each join as SVG path data: along a lane for a line's next node; for a variation, straight down
  the parent's column to the lane above the variation's, then a short diagonal. **`scrollToShow`** gives the least
  scroll that shows a point.
- **`<sm-game-tree>`** (`@stonemind/tree/view`, light DOM, with `tree.css`; load the brand's `tokens.css` and
  `components.css` first) draws it in SVG.
  - **`show(index, look, layout?)`** draws a whole tree. `look(id)` gives a node's label (a move's number), its tone
    (`dark`, `light` or `plain`, drawn as a black stone, a white stone or a plain disc), whether it has a dot (a
    comment), and its name. The root is a small square, the start.
  - **`current`** is the node with the shu ring; setting it scrolls the node into view.
  - **It is a listbox** (the ARIA pattern): each node is an option with the app's name, the current one the active
    descendant. A click or a key sends `tree-choose` with the node's id, and the app sets `current`. Left and Right go
    back and forward along the line, Up and Down to the previous and next variation, Home to the start, End to the
    end of the line. Keys with a modifier are left to the page.
  - **`choosable = false`** makes it follow only: nothing is sent, and it is marked `aria-readonly`.
  - **It draws the whole tree at once,** as one string of markup. On a 300-move game it is quick enough not to need
    drawing only the part in view (below).

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/` (23 tests, about 1.7 s with the build).

- **Navigation:** on hand-built trees, on the FF[4] example's trees and on an OGS game (written as one nested
  variation per move), with the counts checked against the SGF kit's reader; and on a 100000-node line.
- **Lanes:**
  - **Known shapes:** one line; a variation; siblings in order; variations sharing a lane; a later variation nearer
    its line; a variation's own variations; a comb; the staircase.
  - **Nothing crosses:** on 400 random trees of up to 600 nodes, by an independent geometric check (`test/helpers.mjs`)
    that draws each layout on a half-step grid.
  - **Deep trees:** 100000 moves, without recursion.
- **The tests can fail:** five deliberate breaks of the built kit were each caught. One of them placed a line's
  variations front to back, and the random trees then crossed. A break of the drawing was caught by the browser tests:
  a tree that only follows, still sending the nodes chosen.
- **Speed** (index, then layout):

  | Tree | Nodes | Index | Layout | Lanes |
  |---|---|---|---|---|
  | 300 moves, one 10-move variation at each | 3290 | 2 ms | 9 ms | 300 |
  | 300 moves, three 10-move variations at each | 9270 | 4 ms | 32 ms | 898 |
  | Random, bushy | 50000 | 35 ms | 40 ms | 9011 |
  | Random, game-like | 50000 | 20 ms | 25 ms | 5059 |
  | Staircase of 2000 variations | 5998 | 2 ms | 1462 ms | 2000 |

  The layout is quadratic only in a staircase, where each connector passes all the lanes above it.

- **The drawing** (`test/draw.test.mjs`): nodes and joins on a known tree; on 50 random trees, every node in its own
  cell, inside the drawing, and every join from its parent; scrolling; the stylesheet's colours all tokens.
- **In browsers** (`npm run e2e`, Playwright; all three browsers in CI): drawn where the model puts it, as a labelled
  listbox with the current node ringed; chosen by click and by each key; keys with a modifier left to the page;
  following only; the current node scrolled into view. And the time to draw and to move the ring, laid out, on a
  300-move game with one or three 10-move variations at each move:

  | Browser | Nodes | Draw | Move the ring |
  |---|---|---|---|
  | Chromium | 3301 | 74 ms | 0.4 ms |
  | Chromium | 9301 | 184 ms | 1.1 ms |
  | Firefox | 3301 | 88 ms | 1 ms |
  | Firefox | 9301 | 241 ms | 2 ms |

## Depends on

Nothing. No outside packages. Dev only: `@stonemind/brand` (the browser test page's tokens), and Playwright 1.65.0
(Apache-2.0, approved 2026-11-27) for the browser tests. Its tests read two sample files (`test/fixtures/`, sources in its README), with a small
shape reader of their own: the SGF kit will build on this kit, so the kit can't depend on it.

## Used by

`@stonemind/session`: the game session navigates its game tree with `TreeIndex`, and `apps/web` serves the kit to the
page for it. `apps/web`: the game tree panel draws a workspace's game with `<sm-game-tree>`.
