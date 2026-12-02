# @stonemind/workspace

The workspace kit, steps 1 and 2 of `docs/StoneMind-App-Build-Plan-M4.md`. It has two parts:
- **The model** (`@stonemind/workspace`), plain data with no DOM: how a workspace's panels tile its space, the layout
  presets of each device profile, and a workspace's layout state.
- **The drawing** (`@stonemind/workspace/view` and `@stonemind/workspace/workspace.css`): `<sm-tiles>`, a custom
  element that lays out a workspace's tiles, with dragged splits, tabs, and maximise and restore.

It holds no Go knowledge: panels and goban types are names the app gives. The app's workspaces, and its starting
presets, are in the app (step 3).

## What it has

- **Layouts** (design doc, "Tiling and layout presets"): a tree of splits.
  - **A split** has two parts. Its `side` says where the second goes, `right` of the first or `below` it, and its
    `ratio` is the first part's share (kept between 0.05 and 0.95).
  - **A tile** holds one panel, or several as tabs, with one `showing`. A panel is in one tile only.
  - Every node has an id. `tile`, `split`, `nodes`, `tiles` (reading order), `splits`, `panels`, `find`, `tileOf` and
    `freshId` read and build them.
- **Edits** give a new layout, or why they were refused (`no-tile`, `no-split`, `no-panel`, `panel-present`,
  `last-tile`, `bad-ratio`):
  - `splitTile` (right or below, the new panel in the second part);
  - `addTab`, `showTab`, `moveTab`, `removePanel` (a tile left empty goes);
  - `ownTile` (a panel out to a tile of its own, split off its own tile or another, right or below) and `pathTo`;
  - `removeTile` (the other part of its split takes its place);
  - `setRatio`, `ratios` and `withRatios` (Reset splits).
- **Geometry:** `rects` places every node in a box, with a gap between parts; `minSize` is the smallest box a layout
  fits with tiles no smaller than a minimum; `fitRatio` keeps a dragged split from making any tile smaller than that.
- **Presets and profiles** (design doc, "Device profiles"):
  - `profileFor(width, widths?)`: Mobile below 760px, Tablet below 1180px, Desktop above, or the player's widths.
  - **A preset** is a named layout for one goban type. Each profile keeps its own presets, and a default for each type,
    in one file (`presetsPath`: `/settings/layouts-desktop.json` and so on). A mobile preset is one tile, whose tabs
    are the order of the panels.
  - `defaultPreset`, `presetsOf`, `setDefault`, `savePreset`, `deletePreset` (a type keeps one; a deleted default
    passes to the type's next) and `freshPresetId`.
  - `writePresets` / `readPresets`, and `writeExport` / `readExport` for every profile in one file.
- **A workspace's layout state:** its type, name, preset, its own copy of the layout (dragging a split changes the
  workspace, not the preset), its maximised tile and its focused tile.
  - `openWorkspace`, `withLayout` (applies an edit), `resetSplits`, `usePreset`, `addPanel` (a tile of its own, split
    below the focused tile; `keepClear` names panels whose tile it never joins or splits, such as an app's goban, and
    `ownTile: false` makes it a tab, as a one-tile layout needs), `focusTile`, `maximise`, `restore` and `visibleTiles`.
- **Reading JSON is checked whole:** `parseLayout`, `parsePreset` and `parseWorkspace` report every problem and where
  it is, and refuse the whole thing if there is one. `readPresets` leaves a damaged preset out, never half-used, and
  reads the rest.

### The drawing

- **`<sm-tiles>`** (light DOM). Load the brand's `tokens.css` and `components.css`, then `workspace.css`.
  - **`setPanel(name, element, label?, { closable?, actions? })`** registers a panel's element, and the name its tab
    shows; registering it again replaces them. A closable panel has a close button in its tile's header while it
    shows, and Delete on its tab closes it (the ARIA tabs pattern's optional key). Closing it removes it from the layout
    (`removePanel`); a tile left with none goes, and the focus goes to the tab shown in its place. A panel's `actions`
    (`{ label, run }`) are items of its Move menu, after the moves: the app's own, such as "Open in a new tab".
  - **`workspace`** (property) draws a workspace, and gives back the one drawn now.
  - **The `tiles-change` event** brings the new workspace after every change the player makes, with its cause
    (`ratio`, `tab`, `maximise`, `restore`, `focus`, `close` or `move`, with the panel closed or moved), for the app to
    keep. A drag announces once, when it ends.
  - **Arranging panels** (decided 2026-12-01): a tab dragged onto another tile's tabs joins that tile; dragged onto a
    tile's panel, it gets a tile of its own there, to the right or below, whichever edge is nearer, with the tile
    marked while it would go there. Each tile's Move button, or the context-menu key or Shift+F10 on a tab, opens a
    menu (the ARIA menu pattern) with the same moves: a tile of its own to the right or below, or joining each other
    tile.
- **Tiles** are glass, placed from the model's geometry (`rects`, with an 8px gap), and placed again when the
  element's size changes. Each has its panels as tabs and a button that maximises it or restores the layout. The tile
  the player last used, by pointer or keyboard, is the workspace's focused tile.
- **Splits** are dragged with the pointer, and moved with the arrow keys (2% a press), Home and End when focused, as
  the ARIA window splitter does. No tile is made smaller than 160 by 120 pixels (`fitRatio`).
- **Tabs** follow the ARIA tabs pattern: only the showing tab is in the Tab order, and the arrow keys, Home and End
  move to a tab and show it.
- **A panel's element is kept**, and moved between tiles, never rebuilt, so its own state (a text field, a scroll
  position) survives any change of layout.
- **Colours** all come from the brand's tokens.

The choices the design leaves open are in `docs/OPEN-QUESTIONS.md` §42 (the model) and §45 (the drawing).

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/` (24 tests, about 1.2 s with the build). `npm run e2e`:
the drawing in real browsers (Chromium by default; `BROWSERS=chromium,firefox,webkit` as CI runs it). There are 4 tests
a browser, taking about 5 s for Chromium and Firefox together.

- **Layouts:** reading order and ids; splitting right and below; tabs added, shown, moved and removed; tiles removed
  at any depth; the last tile kept; ratios set within limits and put back from a preset; every refusal.
- **Geometry:** each node's rectangle with gaps, the tiles and gaps filling the box exactly, nothing negative in a
  box smaller than the gap; minimum sizes; ratios fitted, and shared when the box is too small.
- **Presets:** the profile at each width and with the player's widths; defaults, set and passed on when deleted; a
  type keeping one preset; mobile presets one tile; the file written and read back the same; damaged presets reported
  and left out; files that can't be used (not JSON, another version, another profile); export and import.
- **Workspaces:** a new one; dragging and Reset splits leaving the preset alone; maximise and restore; added panels;
  switching presets, with extra panels kept and the focused panel showing; the JSON read back and damaged ones refused.
- **The stylesheet** (node): every colour, and every variable it uses, is one of the brand's tokens.
- **The drawing in browsers:**
  - tiles placed exactly as the model places them, at a phone's, a tablet's and a desktop's size, with their tabs,
    panels and dividers and their roles;
  - splits dragged and moved by keyboard, fitted at the minimum tile size, announced once a drag;
  - tabs by click and keyboard, the Tab order, a panel registered after the workspace naming it, the focused tile;
  - maximise and restore, and a panel keeping its element and its text when its tab moves to another tile;
  - closing a closable panel by its tile's button and by Delete, its tile going when left empty, the focus after it,
    and a panel not registered as closable kept;
  - arranging panels: a tab dragged to join a tile and to a tile of its own, the tile marked first, the panel keeping
    what was typed in it; the Move menu from Shift+F10 and from the button, its moves by keyboard, Escape, and an
    action the app registers, after the moves.
- **The tests can fail:** eight deliberate breaks of the built kit were each caught:
  - a dragged tab's right and below swapped;
  - removing a tile keeping the wrong part;
  - ratios not kept within limits;
  - the gap left out of placing;
  - a panel accepted twice;
  - a damaged preset half-used;
  - switching preset dropping the extra panels;
  - a removed tile left maximised.

  Four breaks of the drawing were each caught by the browser tests: dragged splits not fitted, every tab's panel
  shown, every tab in the Tab order, and every panel closable.

## Depends on

Nothing. No outside packages. Dev only:
- `@stonemind/brand`: the stylesheet test reads its tokens, and the browser tests load its stylesheets. Pages that use
  the drawing load the brand's stylesheets themselves.
- `playwright` 1.65.0 (Apache-2.0): browser tests, as the goban kit and the app use it.

## Used by

`apps/web`, for its workspaces, the Layouts bar, the device profiles and the Layouts app's preset editor (Milestone 4,
steps 3 and 4).
