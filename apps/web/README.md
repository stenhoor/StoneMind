# @stonemind/web

The StoneMind app, planned for **stonemind.app**. It is built in the steps of
[docs/StoneMind-App-Build-Plan.md](../../docs/StoneMind-App-Build-Plan.md), from the
[App Interface Design](../../docs/StoneMind-App-Interface-Design.md). It runs locally for now.

So far it is the frame (Milestone 1, step 1), the capability page (step 2), the Files app (step 4) and the engine host (step 5),
Files' games (Milestone 2, step 6), Play, a game against an engine (Milestone 3, steps 1 and 2) as KataGo or as a
player of a chosen rank (Milestone 7, step 8), workspaces, with
Play in them, device profiles and the Layouts app (Milestone 4, steps 3 and 4), Review, with the player's keys
(Milestone 5, step 2), the optional panels added to a workspace and closed (step 3), the game tree panel (step 4),
the notes panel (step 5), the analysis panel (step 6), with the moves a player of a chosen rank would likely play
(Milestone 7, step 9), and the territory panel (step 7).

The frame:

- **The menu bar:** the wordmark (the StoneMind menu), the focused app's menus, the device profile, the Workspaces,
  Layouts and Apps buttons (at most one active) and a clock. It watches its own width and stays on one line: below
  1180px the status hides; below 760px the wordmark becomes the stone and the menus fold into one button named after the
  focused app.
- **The bar under it** for whichever button is active.
- **The Apps bar:** each app is an icon tile with its name, in three groups (optional panels, goban types and singleton
  apps) divided by hairlines; on a narrow bar each group takes its own line. Problems is not built yet, so its button
  is disabled.
- **Singleton apps** open over the workspaces, one instance each, and close back to them: Settings (theme, backdrop,
  the widths at which Tablet and Desktop start, and the keys), Files and Engines (below), and Layouts.
- **The player's keys** (Milestone 5, step 2; `src/frame/keys.ts`;
  [docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 50): each key action has a key the player changes in Settings (Change, then the key), or none. As standard, Shift
  and the arrows move through a game in Review (back, forward, previous and next variation), and Home and End go to
  its start and the end of the line; the arrows alone stay with the board's cursor. A key the app keeps (1 to 9, Tab,
  Escape, the board's arrows, Enter and Space) or one already given is refused, saying why. They act anywhere in the
  shown workspace, but not in a field.
- **Workspaces** (Milestone 4, step 3; `src/workspaces/`): each is a goban type's session in the workspace kit's tiles
  (`@stonemind/workspace`): Play and Review so far ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 47 and 50):
  - **Play or Review on the Apps bar opens a new workspace of that type,** with the profile's default preset: the goban
    with the game panel beside it, or one tile of tabs on Mobile.
  - **The workspaces lie side by side** in a strip that scrolls and snaps. The Workspaces bar shows them as numbered
    cards, named from their game, with a close button (a game in progress, or a review's changes not saved, ask
    first) and New workspace. Keys 1 to 9
    show workspaces 1 to 9.
  - **The optional panels** (Milestone 5, step 3; [docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 51): Game
    tree, Analysis, Notes and Territory on the Apps bar add that panel to the shown workspace, in an area of its own,
    split below the one used last and never the goban's, so the board stays in view (step 5b); on a phone, whose
    workspace is one area, as a tab. The player arranges them: a tab dragged onto another area's tabs joins it, or onto
    an area to get an area of its own there, and each area's Move button (or Shift+F10 on a tab) does the same from
    the keyboard. With no workspace, their tiles say why they can't be used. A panel's close button in its tile, or Delete on
    its tab, closes it; the goban and the game panel stay. A preset may name them too. In Play the panels wait for a game: before one starts, or
    after New game, there is nothing for them to show or add to.
  - **The game tree** (step 4; `src/panels/tree.ts`, on the tree kit's `<sm-game-tree>`): the workspace's game, the
    main line along the top and each variation in a lane below. Each move shows its number on a stone of its colour,
    a dot marks a move with a comment, and the move shown has the shu ring and stays in view. In Review a click, or
    the arrow keys, Home and End with the tree focused, show a move; in Play it follows the game only
    ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 52).
  - **Notes** (step 5; `src/panels/notes.ts`, with `src/panels/markdown.ts`): the notes on the move shown, kept in its
    node's SGF comment (`C[]`), so they are saved with the game: Review's Save, or Play's game saved to Files. Read
    shows them as Markdown (headings, paragraphs, lists, bold and italic, read by our own code), with board points
    such as Q11 as chips: pressing one marks the point on the goban. Edit is a text area with a toolbar for heading,
    bold, italic and list items, and for inserting the point of the move shown. Read and Edit are a toggle
    ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 53).
  - **Analysis** (step 6; `src/panels/analysis.ts`, with `src/panels/analysis-query.ts`): the workspace's engine on
    the move shown. Its candidates are listed with win rate, score lead (both for the side to move) and visits, and
    the best five are drawn on the goban with their win rates. The search follows the move shown, and stops while
    the panel can't be seen. Review the game analyses the main line in one query and draws Black's score lead after
    each move as a graph, with its numbers as a table. In Review a click on the graph, or its arrow keys, Home and End,
    show a move. In Play the analysis waits until the game ends, and the graph only shows the game
    ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 55).
  - **Territory** (step 7; `src/panels/territory.ts`, with `src/panels/territory-query.ts`): the engine's ownership of
    the move shown on the goban, and its estimated score. A finished game (the end of a line after two passes, or of
    the main line of a game won on points) is counted by its rules, as Play counts: the stones the engine thinks dead
    are marked with crosses, the board shows the count, and in Review choosing a stone marks or unmarks its group. In
    Play it waits until the game ends, then gives the estimate only, as the game panel counts the game
    ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 56). It and the analysis panel share
    `src/panels/engine-panel.ts`: the engine host, the game, and searching only while the panel can be seen.
  - **A panel in a tab of its own** (step 8; `src/tab/`): each optional panel's Move menu has Open in a new tab. The
    new browser tab shows that panel alone, on a copy of the workspace's game kept in step with it over a
    `BroadcastChannel` (`src/tab/link.ts`): the move shown, and an edit (a move played, a note written), in either tab
    show in both. What the panel draws on a goban (the analysis's moves, the territory, a note's point) is drawn on the
    workspace's goban. In the workspace, a note takes the panel's place, with a button to bring it back; closing the
    tab brings it back too, and closing the note closes the panel. The tab waits while StoneMind's tab reloads, then
    follows it again ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 57).
  - **The Layouts bar** has the device profile, the current workspace's presets, Reset splits, Save as preset (the
    workspace's arrangement as a new preset, which it then follows, named "Preset 1" and so on until renamed in the
    Layouts app), and its engine: in Review, chosen from the engines running (the first one running until one is
    chosen); in Play, the one its game is against, named.
  - **They come back after a reload:** the workspaces, their splits, tabs and maximised tile, and a game in progress
    are saved as they change, in `/settings/workspaces.json`.
  - **Device profiles** (Milestone 4, step 4; [docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 48): Mobile,
    Tablet or Desktop, by the window's width. The widths are settings (760 and 1180 pixels by default). Each workspace
    keeps a layout for each profile it is shown in: when the profile changes it goes back to its layout there, or takes
    that profile's preset.
- **The Layouts app** (Milestone 4, step 4; `src/workspaces/editor.ts`): each profile's presets for each goban type.
  The chosen preset is shown in the workspace kit's own tiles, so its splits drag and its tabs work as in a workspace.
  Choose a tile, then split it right or below with a panel, add a panel as a tab, or remove a panel or the tile.
  Presets can be made (as a copy), renamed, made the default for new workspaces, and deleted (asking first). Export
  saves every profile's presets to one file; Import reads one back, asking before it replaces any.
- **The backdrop:** plain table (the default), wood grain or washi paper.

**The Files app** (Milestone 1, step 4), from the Apps bar, is a file browser in the style of macOS Finder over the
file kit (`@stonemind/files`), on this browser's origin private file system:

- **Folders hold files; filters narrow what shows.** The player always browses a folder, starting at This browser,
  and its folders always show. Games, Problems, Weights and Configs are filters: kinds of file, toggled on and off, any
  number at once. With some on, the folder shows only files of those kinds; with none on (Show all files), every file.
  The filters stay on from folder to folder, and each shows how many files of its kind the open folder holds. They are
  also in the View menu.
- **A breadcrumb trail** at the top runs from This browser to the open folder; each folder above it is a link back up,
  and an Up button (and Go › Up one folder) goes one folder up. Folders are opened from the list.
- **The sidebar** has the filters and this browser's storage: space used of the quota, whether the
  browser keeps the files, and a **Keep my files** button that asks it to.
- **A file's kind is worked out from its name and content** when it is imported, never from what is on screen: an SGF
  naming players (PB, PW) or a result (RE) is a game, one that only sets up stones (AB, AW) is a problem, and so is
  one whose root's children each set up stones (a set of problems, read from the whole file); a `.bin.gz` or
  `.txt.gz` that starts like a KataGo model is a network; a `.cfg` of `key = value` lines with KataGo settings is a
  config. Anything else is refused, with a message saying which kinds Files takes. The player can change a game to a
  problem and back in the inspector. Kinds are kept in `/.stonemind/catalog.json` (docs/OPEN-QUESTIONS.md, 20).
- A path, and columns sorted by name, size or date: each file's kind, and, when networks are shown, the network's
  size from its name.
- **Games and problems** (Milestone 2, step 6; `src/files/games.ts`), read with the SGF kit:
  - **Columns,** when games or problems are shown: the SGF's own fields, as the file gives them. They are Black and
    White (with their ranks), Result, Date, Time (`TM`, as players say it, and `OT`), Rules (`RU`), Komi, Handicap,
    Event and Place. Each column sorts; files without a value stay last.
  - **The inspector** shows the same fields and `RU[]` beside the rule set the rules kit maps it to. Rules StoneMind
    doesn't know are flagged. It also shows the moves along the main line, properties whose values can't be read, and
    any warnings from reading the file.
  - **The board preview** is the main line's last position, drawn by the goban kit, with controls to play the game
    through: first, back, forward and last. Each position gives its move number and the stones each player has
    captured. The history kit plays the line, so captures and ko are as native KataGo's goldens say. A file that holds
    several games shows the first.
- An inspector for the selected file. For KataGo weights: the training run, the network (blocks, channels, kind), the
  training samples (`s`) and rows of training data (`d`) from the name, the format, and the model version read from
  the start of the file; a SHA-256 on request. A human network (KataGo's `b18c384nbt-humanv0`, which plays like a
  player of a chosen rank) is told by its first bytes, which name a metadata encoder, and its kind and details say so.
- Import from the file picker or by dropping files, streamed (a large network never sits whole in memory) with progress
  and Cancel, into the open folder; new folder, move to a folder, rename,
  download, and delete after a confirmation.
- Files fills the whole desk under the bars.
- When Files is focused, the menu bar shows its File, View and Go menus. A change in another tab shows at once.

**The engine host** (Milestone 1, step 5) runs the browser engine (`@stonemind/engine-webgpu`) for every tab of the app:

- One engine, in a shared worker: every tab in this browser connects and sends it KataGo analysis queries, and it runs
  while any tab is open. Where a shared worker can't run WebGPU but the page can, the host runs for that one tab and
  says so.
- Each tab gets an ordinary `AnalysisEngine` (`engines/client.ts`), the same contract as native KataGo through the
  bridge. The host prefixes each tab's query ids, so replies reach only the tab that asked (two tabs can both use
  `q1`), and terminates a closed tab's queries. `terminate_all` is refused, as it would stop other tabs' work.
- The engine loads its weights from this browser's storage (a path from Files) and starts with KataGo's
  `analysis_example.cfg` settings. The host runs any number of engines at once, each
  kept apart: the browser engine beside native KataGo, or native KataGo on several bridges. In Chrome and Edge,
  browser engines all run on the GPU the browser uses.
- **Native KataGo** on this computer is the second kind of engine: the host connects to the local bridge
  (`@stonemind/katago-bridge`) over its loopback WebSocket, with the pairing link's token. Opening the link the bridge
  prints opens Engines on a native KataGo engine (one is added if there is none) and takes the token out of the address.
  The token is kept for the visit only, never saved. KataGo's settings are the bridge's config; native KataGo reports no
  network counters through the bridge. The benchmark runs on it too: the bridge restarts KataGo for each thread count,
  as `katago benchmark` builds its engine for one (`bridge_restart`), and with its own settings at the end; only
  visits/s is measured.
- **Where the browser engine can't run** (the engine host has no WebGPU, or the browser engine failed to start), its tab
  says so plainly and offers **Use KataGo on this computer**, which shows a native KataGo engine (adding one if there is
  none).
- **The Engines app** (first part of step 6) has a tab for each engine definition, and "+ New engine" adds one. Any
  number run at once. A bridge's pairing link goes to the native KataGo engine for that bridge's address. Each tab is a full-width column of sections, each expandable and collapsible:
  1. **Definition:** the name and kind (the browser engine, or native KataGo through the bridge). For the browser
     engine: the weights (from Files), a human network to run beside them (only human networks are offered; a human
     network as the weights runs alone, and every query must name a rank), and KataGo's settings, each in plain words with its KataGo key underneath
     (`SETTING_FIELDS`, worded from KataGo's `analysis_example.cfg`), plus a box for any other `key = value` settings (`key = value`, starting at KataGo's defaults). For native KataGo: the pairing link. Start, stop, remove;
     its state, model and GPU, and its human network: beside the main one, alone, or none (for native KataGo, whether
     the bridge started it with `--human-model`). Where the GPU can't hold both networks, the start fails and says so. Definitions are kept in this
     browser (docs/OPEN-QUESTIONS.md, 22).
  2. **Performance:** the numbers now, as `katago benchmark` counts them (nnEvals/s, visits/s as searches finish,
     nnBatches/s, the average batch size of the maximum, how busy the network is, the queries), which tabs sent it work (this tab first: queries sent, open, results and visits), the latest network
     call's time by stage, and a graph of nnEvals/s, visits/s and the average batch size over the last 10 minutes,
     each its own small chart with a hover readout and a data table. KataGo's protocol carries no timings, so the host
     counts around the engine and sends these each second.
  3. **Console:** KataGo Analysis Engine queries, one JSON line each (a query without an `id` gets one; examples can
     be inserted; Ctrl+Enter sends).
  4. **Log:** every line this tab sent and the replies to it, timed (each final result: milliseconds, visits,
     visits/s); reports during the search are counted and shown on request; long replies open on a click; it can be
     copied, downloaded or cleared. The benchmark writes its results here.
  5. **Benchmark:** KataGo's own `katago benchmark` method: the same positions from KataGo's built-in game (chosen with
     KataGo's seeded random), Tromp-Taylor rules and the game's komi, the cache cleared before each, 800 visits, once
     per number of search threads (1, 2, 4, 8, 16, 32 by default, editable), restarting the engine with a batch as
     large as the threads. KataGo's result lines go to the log, so they compare with native KataGo on the same
     machine. Not ported: KataGo's Elo estimate and thread auto-tuning (`src/engines/benchmark.ts` lists the small
     differences).

**Play** (Milestone 3, step 2; `src/play/app.ts`) opens in a workspace of its own, one game each, with two panels: the
goban and the game panel ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 41 and 47):

- **A new game:** board size (9, 13 or 19), rule set, komi (the rule set's own, or half a point with a handicap),
  colour, handicap, and an engine running in Engines with its strength. With no engine running, Play says so and
  offers Engines.
- **The game:** the goban kit's board, with the last move marked; each player's captures; whose turn it is, or that
  the engine is thinking; Pass, and Resign, which asks first. The engine's move appears when its search ends; when it
  resigns or passes, Play says so. A refused move says why.
- **The end:** after two passes the engine suggests the dead stones, crossed on the board. The player picks a stone
  to mark its group dead or alive again, and the count (each player's points, komi, any bonus or button) and the
  result follow, with territory shown on the board.
- **Save to Files:** the record goes to the top of Files' storage, named from when the game started (such as
  `Play 2026-11-30 14.05.sgf`), and Files shows it as a game.
- **Between visits:** a game in progress comes back with its workspace. If its engine isn't running then, the game
  says so, offers Engines, and goes on when the engine runs.
- **Its game session** (Milestone 5, step 1; `@stonemind/session`), for the panels its workspace will share: each
  move and the result are added to it as the game goes on, and nothing the panels add (comments, variations) is taken
  away. It is saved with the workspace, and Save to Files writes it, with what the panels added. If they added
  anything not yet saved to Files, New game asks first whether to save them, with Save to Files, Don't save and
  Cancel. While the game goes on it holds analysis back (`ANALYSIS_DURING_GAME`, the owner's decision of 2026-12-01;
  [docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 49).

**Review** (Milestone 5, step 2; `src/review/`) opens a recorded game from Files in a workspace of its own, with two
panels, the goban and the game panel, on a game session (`@stonemind/session`) the workspace's other panels will
share ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 50):

- **Opening a game:** "Open in Review" in Files' inspector (and its File menu) for a game, or Review on the Apps bar,
  whose game panel lists Files' games to choose from. The file's first game is opened.
- **The goban** shows the position at the move shown, with that move marked. A click, or Enter on the board's cursor,
  plays a move there: the record's own next move if it is that one, else a new variation.
- **Moving through the game:** the player's keys, and the game panel's buttons (start, back, forward, end, previous
  and next variation), which name their keys.
- **The game panel:** the game information, the move shown with its variations and the captures, its comment, and
  Save, which writes the game back to its file in UTF-8, the file's other games kept (the owner's decision,
  2026-12-01: on Save). Until then the changes are kept between visits, and closing the workspace asks first.

**Problems** (Milestone 6, step 4; `src/problems/`) solves a set of problems from Files in a workspace of its own, with
two panels, the goban and the problem panel, on the session kit's `ProblemSession`; the workspace's other panels share
the player's tries ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 59 and 60):

- **A set** is a problem file, holding one problem or many, or a folder: every problem file in it and its folders, by
  path (the owner's decision, 2026-12-02). "Open in Problems" in Files' inspector (and its File menu) opens one; so
  does Problems on the Apps bar, whose panel lists Files' problem files and the folders that hold them.
- **The goban** is cropped to the problem. A click, or Enter on the board's cursor, plays there, and the file's reply
  follows.
- **The problem panel:** where the problem is in its set, who plays, the goal, how the file marks its answers when it
  gives none that can be read, what happened ("Your move.", "Solved.", "Wrong.", with the file's comment), Try again,
  Hint (a right first move's area, marked on the board), Solution, Previous and Next problem, and the log of tries.
- **The starting preset:** the goban, with the problem panel above and the game tree and notes as tabs below, beside
  it; "Problem below" puts them under the board. The game tree shows the tries, never the answers.
- **Between visits:** the set, the problem shown, and its tries and log come back with the workspace.
- **The starter set** (step 6; `src/problems/starter.ts`): Go Game Guru's Weekly Go Problems, 420 from easy to hard,
  under their own licence, CC BY-NC-SA 4.0 (`@stonemind/problems-gogameguru`). Problems' chooser gives its credit and
  licence and offers to add it to Files; so does Files' File menu ("Add the starter problems"). It is copied, when the
  player asks, into a folder "GoGameGuru problems" (1 Easy, 2 Intermediate, 3 Hard, and a README with the credit and
  licence), which the player owns like any file; adding it again writes only what is missing. A set's files are in order
  of number (ggg-easy-9 before ggg-easy-10).
- **Progress** (step 5; `src/problems/progress.ts`): every problem's tries are kept in
  `/settings/problems-progress.json` (the owner's decision, 2026-12-02), so a problem shows its status (solved, not
  solved yet, not tried) and its log in any set and on any visit. The panel says how many of the set are solved, and
  Next problem goes to the next one not yet solved, going round. Files' details for a problem file say how many of its
  problems are solved.

Its rules are in **the play logic** (Milestone 3, step 1; `src/play/`): plain TypeScript with no DOM, following
KataGo's GTP where it chooses, as a reference ([docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 32):

- **A new game:** board size, one of the rules kit's named rule sets, komi, the player's colour, a handicap in
  KataGo's standard places (2 to 9 stones; White moves first), and the engine's strength in visits a move (1, 10, 100
  or 1000 offered).
- **The player's moves** are checked by the history kit. **The engine's move** comes from an analysis query (the
  engine contract has no `genmove`): the move it ranks first, or with nothing searched (1 visit), the policy's best
  legal move. Every query asks for win rates from White's side and no root noise.
- **The end:** two passes in a row, or a resignation by either side. The engine resigns as KataGo's GTP does with its
  example settings: its win rate under 5% on 3 of its turns in a row, and in a handicap game, White only after a
  fifth of the board's points in moves and when well behind.
- **The count:** with the dead stones the player marks. The engine's ownership suggests them, as KataGo's GTP decides
  them.
- **The record:** the game as SGF, which the SGF kit reads back as the same game.
- **Saved between visits:** a game as JSON (`toJSON`), its setup and moves, which `Game.restore` plays again through
  the history kit, refusing data that isn't a game or a move the rules refuse.

**The capability page** (Milestone 1, step 2), at `/capabilities/`, opened from the StoneMind menu (Browser Info), checks what this
browser offers: WebGPU in the page, a dedicated worker and a shared worker (with the default adapter, the adapter given
for `high-performance`, `shader-f16` and buffer limits); OPFS with `createWritable` and, in a worker, `createSyncAccessHandle`; the storage quota and persistence; Web
Locks and `BroadcastChannel`; and `backdrop-filter`, SVG filters in it, and container queries. It shows the results and
offers them as a JSON report to copy or download. It stores nothing and sends nothing. The browser tests save each
engine's report to `dist/reports/` and print it.

Plain HTML and CSS on `@stonemind/brand`, and small TypeScript modules on platform APIs; no framework and no bundler.

## Commands

```bash
npm run serve -w @stonemind/web      # build, then serve on http://localhost:8080 (PORT to change)
npm run check -w @stonemind/web      # typecheck and the logic tests (node --test)
npm run e2e -w @stonemind/web        # the browser tests (Playwright), in Chromium
BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/web   # as CI runs them
```

The browser tests need Playwright's browsers (`npx -w @stonemind/web playwright install chromium firefox webkit`).
`STONEMIND_CHROMIUM` points them at another Chromium.

## Layout

- `src/index.html`, `src/app.css`: the page and its layout, on the brand's tokens.
- `src/frame/logic.ts`: the frame's rules (bars, menu bar modes, device profiles, clock), free of the DOM.
- `src/frame/menu-bar.ts`: `<sm-menu-bar>`. `src/frame/menu.ts`: drop-down menus with keyboard support.
- `src/frame/settings.ts`: theme, backdrop, the profile widths and the keys, in `localStorage` until the materials kit
  exists (docs/OPEN-QUESTIONS.md, 17). `src/frame/keys.ts`: the key actions, the standard keys and the player's
  changes, free of the DOM.
- `src/main.ts`: the page: bars, the Apps bar, singleton apps, menus, and the keys 1 to 9.
- `src/workspaces/`: the workspaces: `desk.ts` (the strip, the Workspaces and Layouts bars, the profiles, saving and
  restoring), `store.ts` (every profile's presets, shared by the desk and the Layouts app), `editor.ts` (the Layouts
  app), and, free of the DOM, `presets.ts` (the app's panels, starting presets and imports), `saved.ts` (the saved
  workspaces file), `edit.ts` (the editor's edits) and `profiles.ts` (the profile widths).
- `src/files/view.ts`: the Files app. `src/files/coalesce.ts`: refreshes coalesced, so many files added at once refresh
  a few times, not once each. `src/files/kinds.ts`: the kinds, and how a file's kind is worked out.
  `src/files/catalog.ts`: where each file's kind is kept. `src/files/weights.ts`: what a KataGo weights file's name and first bytes say,
  free of the DOM.
- `src/engines/`: the engine host: `protocol.ts` (messages and query-id rewriting) and `host.ts` (engines and tabs),
  both free of the DOM; `host-worker.ts` (the worker, and the engines it starts); `client.ts` (a tab's side);
  `fake.ts` (a stand-in engine for the browser tests, never offered to players, that plays a free point and passes
  after a pass); `app.ts` (the Engines app and its
  tabs), `workspace.ts` (one engine's tab), `chart.ts` (the performance charts), `benchmark.ts` (the benchmark, free of
  the DOM).
- `src/play/`: Play. `app.ts` is a workspace's session, with its two panels; the rest is free of the DOM: `game.ts` (the game and the engine's turn),
  `engine.ts` (queries, the engine's move and the dead stones), `resign.ts`, `handicap.ts`, `record.ts` (the SGF) and
  `words.ts` (what the page says, and its defaults).
- `src/panels/`: the optional panels' own code: `tree.ts`, the game tree panel (its looks are free of the DOM);
  `notes.ts`, the notes panel, and `markdown.ts`, the notes' Markdown and the toolbar's edits (free of the DOM);
  `analysis.ts` and `territory.ts`, with their queries free of the DOM (`analysis-query.ts`, `territory-query.ts`) and
  what they share (`engine-panel.ts`); `make.ts`, which makes a panel for a goban type, for the desk and for a tab.
- `src/tab/`: a panel in a tab of its own: `index.html` and `main.ts` (the tab's page), and `link.ts` (the link between
  the desk and the tabs, free of the DOM).
- `src/review/`: Review. `app.ts` is a workspace's session, with its two panels; `record.ts` (its name, what the panel
  says about the move shown, and the file's text on Save) is free of the DOM.
- `src/problems/`: Problems. `app.ts` is a workspace's session, with its two panels; `words.ts` (what the problem panel
  says) and `progress.ts` (progress through sets, and its file) are free of the DOM; `starter.ts` copies the starter set
  into Files.
- `src/capabilities/`: the capability page: `index.html`, `main.ts` (the probes), `report.ts` (the report and its
  summary, free of the DOM) and `worker-probe.js` (a classic script, run as a dedicated and as a shared worker).
- `scripts/assemble.mjs`: builds `dist/site`, with the file kit's modules in `vendor/files/` for the page's import map. `scripts/server.mjs`, `scripts/serve.mjs`: the local server.
- `test/*.test.mjs`: logic tests. `test/e2e/*.test.mjs`: browser tests. `test/fixtures/katago-handicap.json`: native
  KataGo's handicap placements, for the play tests. `test/fixtures/tiny-humanv0.txt.gz`: a tiny network shaped like
  KataGo's human network (made-up weights, 16 KB), written by `test/fixtures/make-tiny-human.mjs`.

## Depends on

- `@stonemind/brand`: `tokens.css`, `components.css` and the logos, copied unchanged into `dist/site/brand/`.
- `@stonemind/engine`: `JsonLineSession` and the `AnalysisEngine` contract, for the tabs and for a game's queries, copied into
  `dist/site/vendor/engine/` and named in the page's import map.
- `@stonemind/engine-webgpu`: the browser engine (`KataGoAnalysisLines`, `loadModel`, `GpuNetwork`,
  `requestEngineDevice`, `loadPositionHashes`), loaded only by the host worker from `dist/site/vendor/engine-webgpu/`
  (workers don't take import maps, so the build rewrites the worker's import). The browser tests use KataGo's test
  network that its `npm run fixtures` fetches.
- `@stonemind/files`: the file kit (`OpfsFileStore`, import, download, storage), its compiled modules copied into
  `dist/site/vendor/files/` and loaded through an import map.
- `@stonemind/sgf`: the SGF kit (`parseRootNode`, `sgfKind`, `gameInfo`, `decodeSgf`, `parseSgf`), with which Files
  tells a game from a problem and reads its game information. Its compiled modules, and those of `@stonemind/rules`,
  which it imports, are copied into `dist/site/vendor/sgf/` and `dist/site/vendor/rules/` and named in the page's
  import map. A game against an engine is written with `writeSgf`.
- `@stonemind/workspace`: the workspace kit, for the workspaces (`openWorkspace`, `usePreset`, `resetSplits`,
  `parseWorkspace`, `readPresets`, `profileFor`, and `<sm-tiles>`, which draws them, with `workspace.css`), and for the
  Layouts app (the layout edits, `savePreset`, `setDefault`, `deletePreset`, `writeExport` and `readExport`). Its compiled
  modules are copied into `dist/site/vendor/workspace/` and named in the page's import map.
- `@stonemind/rules`: the rules kit, for the rule set a game's `RU[]` maps to (`namedRuleSet`), and a game's rule set
  in KataGo's form (`toKataGoRules`).
- `@stonemind/goban` and `@stonemind/history`: the board preview in Files. The goban kit draws it (`GobanView`, with
  `goban.css`); the history kit plays the main line (`readSgfLine`). A game against an engine uses the board and point
  names from the goban kit, and the history kit's `History`, `count` and `handicapStones`; Play draws its board with
  `GobanView`, whose stone picking marks the dead stones. Their compiled modules are copied into
  `dist/site/vendor/goban/` and `dist/site/vendor/history/` and named in the page's import map.
- `@stonemind/session`: the game session (`GameSession`), which Play's and Review's games feed for their workspaces'
  panels; a panel in a tab of its own keeps its copy in step with `adopt`. Its
  compiled modules, and those of `@stonemind/tree`, which it imports, are copied into `dist/site/vendor/session/` and
  `dist/site/vendor/tree/` and named in the page's import map.
- `@stonemind/problems-gogameguru`: the starter set's bundle and licence, copied into `dist/site/starter/` (CC BY-NC-SA
  4.0, not MIT; the owner's decision, 2026-12-02).
- KataGo's built-in benchmark game (one SGF record from KataGo's `cpp/tests/testcommon.cpp`), copied into
  `src/engines/benchmark.ts` with the owner's approval (2026-11-28). KataGo is MIT-licensed, © David J Wu
  ("lightvector") and/or other authors of KataGo.
- Dev only: `playwright` 1.65.0 (Apache-2.0), for the browser tests; never shipped.
- Dev only: `@stonemind/katago-bridge`, whose `startBridge` and stand-in KataGo the browser tests run the native engine
  kind against.

## Used by

Players, once it is published at stonemind.app.

An unlisted preview is published to GitHub Pages with the engine bench (`.github/workflows/pages.yml`). The repository's
Pages site redirects to its custom domain, so the preview is at **https://stonemind.org/app/**: temporary hosting, until
stonemind.app works (owner, 2026-11-29). It is for checking the app on devices that need HTTPS: WebGPU and the
browser's file storage work only in a secure context, which `localhost` is and a computer's address on the local network
over plain HTTP is not. Its storage is that origin's, separate from `localhost:8080`'s. `https://stonemind.org` is not
among the bridge's default allowed origins, so pair the preview with a bridge started with
`--origin https://stonemind.org --page https://stonemind.org/app/`.
