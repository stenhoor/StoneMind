# StoneMind App Build Plan: Milestone 4 (Workspaces, tiling and device profiles)

**Status:** approved by the owner (merged 2026-11-30). The owner answered the draft's open questions the same day;
this update records the answers. Each item is marked **Decided** (by the owner, with the date), **Proposed** (by this plan, approved with
it) or **Open** (a question for the owner).

# Purpose

Milestone 3 built Play: a game against KataGo in the browser, on a full-desk sheet "until the workspace kit gives it a
workspace" (Milestone 3 plan, Purpose). The design's order of work (`docs/StoneMind-App-Interface-Design.md`, "Order of
work") goes on with:
- 7. the workspace kit: workspaces, tiling presets and device profiles;
- 8. panels: game tree, notes, analysis, territory;
- 9. the three uses: review, play, problems.

**Decided (2026-11-30): the scope is step 7, the workspace kit,** ending with Play in a workspace of its own. The
panels (step 8) and Review and Problems (step 9) get their own plan.

# What is already decided

From the Interface Design (decided 2026-11-27):
- **Workspaces:**
  - A workspace holds one goban and the optional panels the player adds to it.
  - There are three goban types, and so three workspace types: Review, Play and Problems.
  - Players move between workspaces both ways: a strip they scroll through (as in niri), and numbers that jump straight
    to one (as in Hyprland).
- **Tiling:**
  - Panels tile the space. They don't float or overlap; Hyprland is the model.
  - Panels are placed by layout presets that the player defines. The player sets a default preset and can switch
    between presets.
  - The player can widen or narrow every split.
  - Tiles have minimise and maximise/restore buttons.
- **Device profiles:** there are configurations for mobile, tablet and desktop.
- **Components** are native custom elements, which are a platform API, not a framework.
- **The frame:** the menu bar's Workspaces, Layouts and Apps buttons, at most one bar showing. The Apps bar's centre
  group opens a new workspace of a goban type; its right group holds the singleton apps, which belong to no workspace.

# What exists to build on

- **The frame** (`apps/web/src/frame/`, `main.ts`):
  - the Workspaces bar ("No workspaces are open") and the Layouts bar (the device profile's name and "Layouts belong to
    a workspace, and none is open") are placeholders;
  - the device profile already follows the app's width (`deviceProfile`: Mobile below 760px, Tablet to 1180px, Desktop
    above);
  - the Layouts singleton says it is not built yet.
- **Play** (`apps/web/src/play/`): its page is one element holding the board and a side column (players, status, Pass
  and Resign, the end). That side column is the design's "game panel".
- **The goban kit's drawing** (`GobanView`) fills its tile and stays centred, so it already works in a tile of any size.
- **The file kit** stores JSON in OPFS (`OpfsFileStore`), with Web Locks across tabs.
- **OPEN-QUESTIONS §24:** Engines' "which workspace uses which" column waits for workspaces.

# Steps

One pull request per step.

## Step 1: The workspace kit's model (no DOM)

**Builds**, **Proposed:** a new package, `packages/workspace` (`@stonemind/workspace`), with no Go knowledge, as the
design says ("Workspace kit"). Its first part is plain TypeScript with no DOM:
- **A preset is a tree of splits** (design, "Tiling"). Each split is horizontal or vertical, with a starting ratio.
  Each leaf is a tile holding one panel, or several as tabs, with one tab showing. Presets are JSON data, checked when
  read: a damaged or unknown preset is reported, never half-used.
- **Editing a tree:** split a tile right or below, add a panel as a tab, move a tab, remove a tile (its sibling takes
  the space), and set a split's ratio, within limits so no tile shrinks below a minimum size.
- **A workspace:** its type, its name (from its source), its preset, its own split ratios (dragging changes these, not
  the preset's; Reset splits returns to the preset's), its showing tabs, and its maximised tile.
- **Presets belong to a goban type**, each type with a default. The starting presets are the design's table; the
  panels that don't exist yet (coach, notes, analysis, game tree) are left out until they do.
- **Device profiles:** Desktop and Tablet each keep their own presets; Mobile shows one panel at a time, and its preset
  is the order of the tabs.
- **Storage:** presets as JSON in OPFS, one file per profile (`settings/layouts-desktop.json` and so on, as the
  design proposes).

**Tests:** `node --test` on `dist/`: the trees and every edit, ratios and their limits, reading damaged presets, the
starting presets, the profiles. `docs/MONOREPO.md` and the READMEs get the new package.

**Built (2026-11-30):** in `packages/workspace`. Splits are binary, written `right` or `below`. The starting presets
are the app's, as they name its panels; they come with step 3. Export and import are in the model already. See
`docs/OPEN-QUESTIONS.md` §42.

## Step 2: Tiling in the browser

**Builds**, **Proposed:** the kit's drawing, as the goban kit's is (`@stonemind/workspace/view` and a stylesheet): a
custom element in light DOM that lays out a workspace's tree as tiles, on the brand's tokens.
- **Splits** are dragged with the pointer, and moved with the arrow keys when focused (design, "Tiling").
- **Tabs** in a tile, with the standard keyboard pattern for tabs.
- **Maximise** gives one tile the whole workspace; restore puts the layout back.
- **Panels** are elements the app hands the kit by name; the kit only places them, so it holds no Go knowledge.

**Tests:** browser tests in Chromium, Firefox and WebKit, on a test page with plain panels: drawing a tree, dragging
and keyboard splits, tabs, maximise and restore, and sizes at each profile's widths.

**Built (2026-11-30):** `<sm-tiles>` in `packages/workspace` (`./view`, `./workspace.css`), as proposed. Tiles are
placed from the model's own geometry; a panel's element is moved between tiles, never rebuilt. See
`docs/OPEN-QUESTIONS.md` §45.

## Step 3: Workspaces in the app, and Play in one

**Builds**, **Proposed:**
- **Play on the Apps bar opens a new Play workspace,** replacing the full-desk sheet. Its default preset is the goban,
  with the game panel beside it (the design's Play preset, without coach and notes until they exist).
- **One game session per workspace** (design, "Components"): the game, which the goban tile and the game panel share
  through events, so either can be moved, tabbed or maximised without the other.
- **The Workspaces bar:** the open workspaces as numbered cards, named from their source, and a button for a new one.
  Keys 1 to 9 switch to workspaces 1 to 9; the strip scrolls between them. A workspace can be closed; closing one with
  a game in progress asks first.
- **The Layouts bar:** the current workspace's presets, Reset splits, the device profile, and the workspace's engine
  (design, "The three bars").
- **Singleton apps** open over the workspaces and close back to them (design, "The three bars").
- **Decided (2026-11-30): workspaces come back after a reload.** The open workspaces, their splits, showing tabs and
  maximised tile, and a game in progress are saved as JSON in OPFS, as the presets are, and restored when the page
  loads again or the browser restarts. **Proposed:** they are saved as they change, a game after each move.
- **Engines** gains its "which workspace uses which" column (OPEN-QUESTIONS §24).

**Tests:** browser tests in all three browsers: two Play workspaces with different games, switching by card and by
key, splits kept per workspace, Reset splits, closing, the workspaces and a game in progress restored after a reload,
and Play's existing tests passing in a workspace.

**Built (2026-12-01):** in `apps/web` (`src/workspaces/`, and Play's session in `src/play/app.ts`), as proposed. Play's
two panels belong to one session object per workspace; the workspaces lie in a strip that scrolls and snaps; the state
is saved as it changes (at most every 200 ms), and a game is saved as its moves. See `docs/OPEN-QUESTIONS.md` §47.

## Step 4: Device profiles, and the preset editor

**Builds**, **Proposed:**
- **Profiles in use:** the app uses the profile's presets as its width changes, and Mobile shows one panel at a time
  as tabs. The two widths become player settings (design, "Device profiles").
- **The preset editor** in the Layouts app (design, "Tiling"): a preset as a diagram; click a tile, then split it right
  or below, add a panel as a tab, or remove it; make any preset the default; new presets, renamed and deleted ones.
- **Export and import:** the profiles saved to one JSON file on the player's computer, and read back.

**Tests:** node tests for export and import; browser tests in all three browsers for the editor, a preset used by a
new workspace, and the profile changing with the width.

**Built (2026-12-01):** in `apps/web` (`src/workspaces/editor.ts`, `store.ts`, `edit.ts`, `profiles.ts`), as proposed.
Each workspace keeps a layout per profile, so changing profile and back keeps its splits; the editor's diagram is the
kit's own tiles; import asks before replacing. See `docs/OPEN-QUESTIONS.md` §48.

# Not in this milestone

**Proposed:**
- **The optional panels** (game tree, notes, analysis, territory, coach) and Review and Problems: the next plan.
- **Rules** that choose a new workspace's preset by source or profile (design, "Tiling"): each type opens with its
  default until there is more than one source per type.
- **A panel in a browser tab of its own** (design, "Tabs and panels"), with the session kept in step by
  `BroadcastChannel`: **Decided (2026-11-30),** with the panels, as only the goban and the game panel exist now.
- **Syncing profiles across devices** stays an open question in the design.

# Milestone 4 is done when

In Chromium, Firefox and WebKit:
1. Play opens in a workspace, and two Play workspaces can run side by side, each with its own game. Open workspaces,
   and a game in progress, come back after a reload.
2. The player moves between workspaces by the Workspaces bar, by keys 1 to 9, and through the strip.
3. Each workspace's tiles follow a preset; every split can be dragged or moved by keyboard; tiles can be tabbed,
   maximised and restored; Reset splits returns to the preset.
4. The player can define presets in the editor and set a type's default, per device profile, and they last across
   visits.
5. Profiles can be exported to a JSON file and imported back.

# The owner's answers (2026-11-30)

1. **Scope: Decided,** the workspace kit alone (Purpose). The panels, Review and Problems get the next plan.
2. **Across a reload: Decided,** open workspaces and a game in progress come back (step 3).
3. **A panel in a tab of its own: Decided,** with the panels, not in this milestone (Not in this milestone).
