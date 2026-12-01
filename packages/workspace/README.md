# @stonemind/workspace

The workspace kit, step 1 of `docs/StoneMind-App-Build-Plan-M4.md`: how a workspace's panels tile its space, the
layout presets of each device profile, and a workspace's layout state, as plain data with no DOM. It holds no Go
knowledge: panels and goban types are names the app gives. The drawing (tiles, dragged splits, tabs) comes in step 2;
the app's workspaces, and its starting presets, in step 3.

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
  - `openWorkspace`, `withLayout` (applies an edit), `resetSplits`, `usePreset`, `addPanel` (a tab of the focused
    tile), `focusTile`, `maximise`, `restore` and `visibleTiles`.
- **Reading JSON is checked whole:** `parseLayout`, `parsePreset` and `parseWorkspace` report every problem and where
  it is, and refuse the whole thing if there is one. `readPresets` leaves a damaged preset out, never half-used, and
  reads the rest.

The choices the design leaves open are in `docs/OPEN-QUESTIONS.md` §42.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/` (22 tests, about 1.2 s with the build).

- **Layouts:** reading order and ids; splitting right and below; tabs added, shown, moved and removed; tiles removed
  at any depth; the last tile kept; ratios set within limits and put back from a preset; every refusal.
- **Geometry:** each node's rectangle with gaps, the tiles and gaps filling the box exactly, nothing negative in a
  box smaller than the gap; minimum sizes; ratios fitted, and shared when the box is too small.
- **Presets:** the profile at each width and with the player's widths; defaults, set and passed on when deleted; a
  type keeping one preset; mobile presets one tile; the file written and read back the same; damaged presets reported
  and left out; files that can't be used (not JSON, another version, another profile); export and import.
- **Workspaces:** a new one; dragging and Reset splits leaving the preset alone; maximise and restore; added panels;
  switching presets, with extra panels kept and the focused panel showing; the JSON read back and damaged ones refused.
- **The tests can fail:** seven deliberate breaks of the built kit were each caught:
  - removing a tile keeping the wrong part;
  - ratios not kept within limits;
  - the gap left out of placing;
  - a panel accepted twice;
  - a damaged preset half-used;
  - switching preset dropping the extra panels;
  - a removed tile left maximised.

## Depends on

Nothing. No outside packages.

## Used by

Nothing yet. Planned: `apps/web`, for its workspaces and Layouts (Milestone 4, steps 2 to 4).
