# StoneMind App Build Plan: Milestone 5 (The panels, and Review)

**Status:** a draft for the owner, with the owner's answers to its questions (2026-12-01). Each item is marked
**Decided** (by the owner, with the date), **Proposed** (by this plan, approved with it) or **Open** (a question for the
owner).

# Purpose

Milestone 4 built the workspace kit and put Play in a workspace of its own. The design's order of work
(`docs/StoneMind-App-Interface-Design.md`, "Order of work") goes on with:
- 8. panels: game tree, notes, analysis, territory;
- 9. the three uses: review, play, problems.

The panels share a workspace's game session (design, "Workspaces" and "Components"). Play's session is one line of
moves, so a game tree, notes on moves and a review of the whole game have little to work on there. Review, opening a
recorded game for analysis and editing, is where they are used.

**Decided (2026-12-01): the scope is step 8, the panels, with Review,** the first goban type they are built for.
Problems gets its own plan: where problems come from, and how each source marks right and wrong answers, is still an
open question in the design (Open question 5).

# What is already decided

From the Interface Design (decided 2026-11-27):
- **The game tree, analysis and notes are optional panels,** not part of any type. The panels in a workspace share its
  goban's game session.
- **Review's source** is an SGF file in OPFS: "opening a game for analysis and editing".
- **Notes are Markdown,** with Read and Edit as a toggle, never side by side.
- **Components are native custom elements** in light DOM, sharing one game session object per workspace through
  `EventTarget` events.
- **Any panel can also run in a tab of its own.** **Decided (2026-11-30, Milestone 4 answer 3):** this comes with the
  panels, with the session kept in step between tabs by `BroadcastChannel`.

From the owner's Milestone 3 answers (2026-11-29): no teaching games; no clocks; strength in visits.

# What exists to build on

- **The SGF kit** reads and writes whole game trees as plain JSON, with comments and markup kept (`parseSgf`,
  `writeSgf`), and the game information (`gameInfo`).
- **The tree kit** navigates any tree (`TreeIndex`: parent, children, variations, the main line, paths) and lays it out
  in lanes as the design's Game tree section describes (`laneLayout`). Its drawing "waits for the panels" (M2 plan).
- **The history kit** gives the position along any path of SGF nodes (`readSgfLine`), checked against native KataGo,
  and counts it (`count`).
- **The goban kit's drawing** already shows candidate moves, ownership, marks and the last move, and takes moves by
  pointer and keyboard.
- **The engine host** runs KataGo's analysis protocol for every tab, including `analyzeTurns` for a whole game, and
  each Play workspace already names its engine.
- **The workspace kit** has `addPanel` (a tab of the focused tile), presets per goban type and profile, and the preset
  editor.
- **Files** recognises games and previews them; the Apps bar already has disabled tiles for the panels and Review.
- **OPEN-QUESTIONS §28** ("For the owner"): with the design's lane drawing, a variation at every move needs one lane
  each, a staircase. **Decided (2026-12-01):** keep the design's drawing for now; the owner may change it after using
  the panel.

# Steps

One pull request per step.

## Step 1: The game session (no DOM)

**Builds**, **Proposed:** a new package, `@stonemind/session`, as the Milestone 3 plan said: Play's logic moves to a
package once Review needs the same code.
- **A game session** holds an SGF game tree and the node shown. Positions come from the history kit along the path to
  that node, kept for nodes already visited.
- **Navigation:** forward and back along the line, to a variation, to the start and the end, to any node.
- **Edits:** playing a move goes to the child with that move if there is one, else adds a variation; a variation can be
  deleted or made the main line; a node's comment can be changed.
- **Events** (`EventTarget`): the node shown changed, the tree changed. Panels listen and act through it.
- **JSON** for saving between visits: the tree, the node shown (by route), and whether there are unsaved edits.
- **Play** keeps its game logic (`apps/web/src/play/game.ts`) and gives its moves to a session as a one-line tree, so
  the panels work in a Play workspace too. **Decided (2026-12-01):** during a game, the analysis and territory panels
  in a Play workspace wait until the game ends (steps 6 and 7). This is a first version: the code keeps one place
  where an optional setting could later let them work during a game.

**Tests:** `node --test`: navigation on the SGF kit's sample files, edits and their events, positions matching the
history kit's, and JSON read back.

**Built** (2026-12-01): `packages/session`, as above, with 14 node tests. The history kit reads a record a node at a
time (`sgfStart`, `readSgfNode`). Play's workspace has a `gameSession`: each move is added to it, nothing in it is
replaced, it is saved with the workspace and written by Save, and it holds analysis back while the game goes on. New
game asks first when the panels added anything not yet saved to Files. What the code decided is in `docs/OPEN-QUESTIONS.md` §49.

## Step 2: Review

**Builds**, **Proposed:**
- **Opening a game:** "Open in Review" in Files for a game, and Review on the Apps bar, which asks which of Files'
  games to open. Each opens a Review workspace named from its players (or the file's name).
- **The Review goban** shows the session's position, with the last move marked. Clicking plays a move (a new variation
  if the record has another). Keys: Left and Right go back and forward, Up and Down choose a variation, Home and End go
  to the start and the end of the line.
- **The game panel for Review:** the game information, the move number, the players' captures, the comment of the
  node shown, and buttons for the same navigation.
- **Saving edits: Decided (2026-12-01),** on Save, which writes the file. Until then the edits are kept between
  visits, as a game in progress is in Play, and the workspace shows that they are unsaved.
- **Its starting presets:** the goban with the game panel beside it; the panels join them in later steps.

**Tests:** browser tests in all three browsers: opening from Files and from the Apps bar, navigation by key and
button, a move adding a variation, saving, and the workspace restored after a reload.

**Decided (2026-12-01), while building it:** Shift and the arrows move through the game tree, so the arrows alone stay
with the board's cursor; and the player can set their own keys in Settings.

**Built** (2026-12-01): Review in `apps/web/src/review/`, opened from Files or the Apps bar; the player's keys in
Settings (`apps/web/src/frame/keys.ts`); the goban leaves keys with a modifier to the page; the Layouts app chooses
between Play's and Review's presets. What the code decided is in `docs/OPEN-QUESTIONS.md` §50.

## Step 3: Adding and removing panels

**Builds**, **Proposed:**
- **The panels group on the Apps bar** adds a panel to the current workspace, as a tab of its focused tile (the
  design's "the optional panels the player adds to it"). Without a workspace, the tiles say why they can't be used.
- **A panel's tab can be closed;** the goban can't be.
- **Presets may name the optional panels;** a panel named in a preset joins the workspace when the preset is used.

**Tests:** browser tests: adding each panel to Review and to Play, closing one, and a preset that names one.

**Built** (2026-12-01): the panel tiles on the Apps bar, with Territory added beside Game tree, Analysis and Notes; the
workspace kit's closable panels (a close button in the tile, and Delete on the tab); the Layouts app offering the
optional panels. Each panel says it isn't built yet until its step. What the code decided is in
`docs/OPEN-QUESTIONS.md` §51.

## Step 4: The game tree panel

**Builds**, **Proposed:** the tree kit's drawing (`@stonemind/tree/view`, as the goban and workspace kits have one): a
custom element that draws `laneLayout` in SVG, as the design describes. Moves show their numbers, a dot marks a move
with a comment, and the node shown has a shu ring. Clicking a move shows it; the arrow keys move as on the goban. The
node shown stays scrolled into view. Long games stay quick: only the part in view is drawn, if measurements show the
whole tree is too slow.

**Tests:** node tests for what is drawn where; browser tests for clicks, keys and scrolling, and timings on a
300-move game with variations.

**Built** (2026-12-01): `<sm-game-tree>` in `packages/tree` (`@stonemind/tree/view`), and the game tree panel in
`apps/web/src/panels/tree.ts`. Drawing the whole tree was measured quick enough (a 300-move game with three 10-move
variations at each move, 9301 nodes, in under 250 ms), so it isn't drawn in parts. In Play the tree follows the game
only. What the code decided is in `docs/OPEN-QUESTIONS.md` §52.

## Step 5: Notes

**Builds**, **Proposed:** the notes panel, on the node shown. Read shows the Markdown; Edit is a text area with a
toolbar for heading, bold, italic and list items, and for inserting the current board point. In Read, board points
written in the text (such as Q11) are chips that mark the point on the goban. **Decided (2026-12-01):** notes are kept
in the SGF's comments (`C[]`), so a game stays one file that other programs show, where the Markdown reads as plain
text; they are saved with Review's Save.
The Markdown is rendered by our own small renderer, for the subset the toolbar writes; no outside code.

**Tests:** node tests for the renderer and the board points; browser tests for the toggle, the toolbar and the chips.

**Built** (2026-12-01): the notes panel in `apps/web/src/panels/notes.ts`, with its Markdown in `markdown.ts`. The
chips mark a point through the workspace's session, which draws it on the goban. Notes can be written in Play too,
once a game has started. What the code decided is in `docs/OPEN-QUESTIONS.md` §53.

## Step 5b: Arranging panels

Comes before step 6, from the owner's answer of 2026-12-01 (The owner's answers, 6).

**Builds**, **Proposed:**
- **A panel added from the Apps bar gets a tile of its own,** in place of step 3's tab of the focused tile: the tile the
  player last used is split below it, or, if that is the goban's tile, the tile beside the goban. On a phone, where a
  workspace is one tile, it is still a tab.
- **Grouping and ungrouping in a workspace:** drag a panel's tab onto another tile's tabs to join them, or to a tile's
  edge to give it a tile of its own; a tab's menu does the same by keyboard (Move to, Own tile). Closing a tile's last
  panel removes the tile.
- **Save as preset** in Layouts keeps a workspace's arrangement as a preset of the player's.
- The starting presets already give each panel its own tile on Desktop and Tablet; they stay as they are.

**Tests:** node tests for where an added panel goes and for each move of a tab (the workspace kit, no DOM); browser
tests for adding a panel with the board focused (the board stays in view), dragging and the keyboard menu, and
Save as preset.

**Built** (2026-12-01): `addPanel` and `ownTile` in the workspace kit, dragging tabs and the Move menu in
`<sm-tiles>`, and Save as preset on the Layouts bar. What the code decided is in `docs/OPEN-QUESTIONS.md` §54.

## Step 6: Analysis

**Builds**, **Proposed:**
- **In a Play workspace,** the analysis waits until the game ends (Decided 2026-12-01; step 1).
- **The live search** of the node shown, by the workspace's engine: candidate moves on the goban and listed with win
  rate, score lead and visits; it follows the node shown, and stops when the panel closes or the workspace is hidden.
- **The workspace's engine** is chosen on the Layouts bar, from the engines running in Engines, as Play's is chosen in
  its new-game form.
- **A full review:** the main line analysed in one query (`analyzeTurns`), shown as a score graph of the game. Clicking
  the graph shows that move. The results are kept with the session for the visit.

**Tests:** node tests with a scripted engine; browser tests with the stand-in engine, and the real browser engine in
the Engines test that already starts it.

**Built** (2026-12-01): the analysis panel in `apps/web/src/panels/analysis.ts`, with its queries in
`analysis-query.ts`. Review's engine is chosen on the Layouts bar; Play's is its game's, named there. The browser tests
use the stand-in engine; the real browser engine isn't run against the panel. What the code decided is in
`docs/OPEN-QUESTIONS.md` §55.

## Step 7: Territory

**Builds**, **Proposed:** the territory panel: the engine's ownership of the node shown on the goban, and the estimated
score; for a finished game, the count by the rule set (the history kit), with the dead stones marked as in Play. In a
Play workspace it waits until the game ends, as the analysis does.

**Tests:** browser tests with the stand-in engine's ownership, and a finished game counted.

**Built** (2026-12-02): the territory panel in `apps/web/src/panels/territory.ts`, with its queries and count in
`territory-query.ts`; what it and the analysis panel share is in `engine-panel.ts`. In Play it gives the estimate only,
as Play's game panel counts the game. The stand-in engine owns no empty point, so the browser tests don't see the
estimate's ownership drawn; the node tests check its values. What the code decided is in `docs/OPEN-QUESTIONS.md` §56.

## Step 8: A panel in a tab of its own

**Builds**, **Proposed:** a panel's tab gets "Open in a new tab". The new browser tab shows that panel alone, on a copy
of the workspace's session kept in step with `BroadcastChannel`; a move or a change of node in either tab shows in
both. Closing the tab puts the panel back.

**Tests:** browser tests in all three browsers with two pages in one context: the node shown and an edit followed both
ways, and the panel back after its tab closes.

**Built** (2026-12-02): "Open in a new tab" in each optional panel's Move menu; the tab's page in `apps/web/src/tab/`,
with the link between the desk and the tabs in `link.ts`, over one `BroadcastChannel`, and a copy of the session kept
in step with the session kit's new `adopt`. In the workspace a note takes the panel's place, with a button to bring it
back. What the panel draws on a goban is drawn on the workspace's. The goban and the game panel don't open in tabs;
what the code decided is in `docs/OPEN-QUESTIONS.md` §57.

# Not in this milestone

**Proposed:**
- **Problems:** its own plan, once the sources of problems and their answer conventions are researched (design, Open
  question 5).
- **Coach:** it needs the coaching engines, which aren't built.
- **More than one engine per workspace** (design, Open question 7).
- **Saving a review's analysis to a file:** the analysis is kept for the visit; how it is stored is a question for
  later.

# Milestone 5 is done when

In Chromium, Firefox and WebKit:
1. A game in Files opens in a Review workspace; the player moves through it and its variations, adds moves, and saves.
2. The game tree, notes, analysis and territory panels can be added to Review and Play workspaces and closed again.
3. The game tree shows the whole record; notes are written and read on any move; the analysis follows the move shown,
   and a full review draws the game's score graph; territory shows the engine's ownership and the count.
4. Any panel can run in a tab of its own, kept in step with its workspace.

# The owner's answers (2026-12-01)

1. **Scope: Decided,** the panels with Review (Purpose). Problems gets its own plan.
2. **Saving Review's edits: Decided,** on Save, with the edits kept across a reload until then (step 2).
3. **The panels in Play during a game: Decided,** for the first version the analysis and territory panels wait until
   the game ends; a later optional setting may let them work during a game (steps 1, 6 and 7).
4. **The game tree's staircase: Decided,** keep the design's drawing for now; the owner may change it after using the
   panel (OPEN-QUESTIONS §28).
5. **Where notes are kept: Decided,** in the SGF's comments, `C[]` (step 5).
6. **Arranging panels: Decided,** flexibility, not one way: each panel can have its own tile, or panels can share a
   tile as tabs, as the player chooses; what the app does on its own never covers the board; the starting presets give
   each panel its own tile (step 5b, and the Interface Design's "Tiling and layout presets").
