# @stonemind/session

The game session: one per workspace, shared by its goban and its panels (`docs/StoneMind-App-Interface-Design.md`,
Components). It holds an SGF game tree and the node shown, gives the position there, moves through the tree and edits
it, and says what changed with events. It has no DOM. It is step 1 of `docs/StoneMind-App-Build-Plan-M5.md`.

## What it has

- **`new GameSession(root, {route?, edited?})`** takes a game tree (the SGF kit's, such as `parseSgf(text).trees[0]`),
  and the node to show by its route (the root by default).
- **The tree and the node shown:** `root`, `index` (the tree kit's `TreeIndex`: ids, parents, children, variations,
  lines and routes), `current` (the id shown) and `node`. Ids hold until the next `tree` event.
- **Positions**, from the history kit: `history(id?)` (the position after a node, and the game up to it), `move(id?)`
  (the move it played, if any), `warnings(id?)` (what reading the path to it noticed), `size`, `rules` and
  `assumedRules`.
  - Each node is read after its parent's history (`readSgfNode`), and kept, so moving on reads one node.
  - Reading is tolerant, as for a record: a move that can't be read or played is left out, with a warning.
  - The rules are the root's `RU`; rules the rules kit doesn't know are read as Japanese, and `assumedRules` says so.
- **Navigation:** `go(id)`, `forward()`, `back()`, `toStart()`, `toEnd()` (the end of the line through the node shown)
  and `variation(1 | -1)` (the next or previous sibling). Each gives whether the node shown changed.
- **Edits**, each giving a new tree (the edited node and the nodes above it are copied; the rest are shared):
  - `play(move, {at?, first?})`: at a node (the node shown by default), by the player to move there. The child with
    that move is taken if there is one; otherwise a new child is added, last (a new variation, if the node has
    children) or, with `first`, first. It is shown if it was played at the node shown. A move the rules refuse
    (`occupied`, `ko`, `superko`, `suicide`) isn't played. `childWith(color, move, id?)` finds a node's child with a
    move.
  - `setComment(text, id?)` and `comment(id?)`: the node's `C`, encoded and decoded as SGF holds text.
  - `setProperty(id, property, values | null)`: any property, as held. One a position depends on (`SZ`, `RU`, `B`,
    `W`, `AB`, `AW`, `AE`, `PL`) makes every position be read again.
  - `deleteVariation(id)`: a node and everything below it; if the node shown goes, its parent is shown.
  - `makeMainLine(id)`: each node on its path becomes its parent's first child.
- **Unsaved edits:** `edited`, set by every edit; `markSaved()` once the tree is written to its file.
- **A new tree:** `replace(root)`, for a new game (Play's). The node shown keeps its route as far as the new tree has
  it; if it was the end of its line, it is the end of that line now.
- **A copy kept in step:** `adopt(saved)` makes the session a copy of another as `toJSON` gives it: its tree (read again
  only if its SGF differs), the node shown and `edited`, with the events an edit fires. The app keeps a panel in a tab
  of its own in step with its workspace this way.
- **`holdAnalysis`:** whether engine analysis of the game is held back. Play holds it while its game goes on (the
  owner's decision, 2026-12-01).
- **Events:** `current` (a different node is shown), `tree` (the tree changed), `edited` (whether there are unsaved
  edits changed) and `hold`.
- **JSON:** `toJSON()` gives the tree as SGF text, the node shown by route, and `edited`;
  `GameSession.restore(saved)` reads it back, or throws a RangeError saying why it can't.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/`. There are 15 tests, taking about 0.45 s, plus the
history and tree kits' builds.
- **Positions:** every node of three of the SGF kit's sample files (with variations and setup), read in a shuffled
  order, matches the history kit's `readSgfLine` along its path, warnings included.
- **Navigation, edits and their events,** with the SGF each edit writes.
- **JSON** read back, and what can't be read; a copy kept in step with `adopt`, and its events.
- **Speed:** a 300-move game read move by move, then a comment set on every move, well under a second.

## Depends on

- `@stonemind/sgf`: the game tree, its values, game info (the rules), and SGF text for JSON.
- `@stonemind/tree`: the index the session navigates with.
- `@stonemind/history`: the positions (`sgfStart`, `readSgfNode`).
- `@stonemind/rules`: Japanese, for rules it doesn't know.
- `@stonemind/goban`: the types of moves and colours.

No outside packages.

## Used by

`apps/web`: Play's and Review's games, shared by each workspace's goban and its game tree, notes, analysis and
territory panels; and a copy of a workspace's session for a panel in a tab of its own, kept in step with `adopt`.
