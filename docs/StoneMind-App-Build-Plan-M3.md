# StoneMind App Build Plan: Milestone 3 (Playing KataGo in the browser)

**Status:** a draft for the owner's approval. The owner approves the plan by merging it, and nothing in it is built
before then. Each item is marked **Decided** (by the owner, with the date), **Proposed** (by this plan, approved with
it) or **Open** (a question for the owner).

# Purpose

**Decided (2026-11-30):** the next goal is to play a game against KataGo through the browser engine. That comes first,
before the workspace kit and the panels. The design's order of work puts the three goban types last (Interface Design,
"Order of work": 7. workspace kit, 8. panels, 9. the three uses). This milestone builds a plain Play goban ahead of them,
to be fitted into workspaces when the workspace kit exists.

**Open: Milestone 2's step 6** (Files shows what the kits read) isn't built. Playing doesn't need it.
**Proposed:** it is moved after this milestone, and the Milestone 2 plan says so, so it isn't left looking done.

# What exists to build on

- **The browser engine** (`@stonemind/engine-webgpu`), which matches native KataGo, run for every tab by the engine
  host in a shared worker. Engines defines and starts it, with weights from Files.
- **The engine contract** (`@stonemind/engine`) is KataGo's analysis protocol: a query sends a position, and the reply
  gives each candidate move's visits, win rate, score and `order` (KataGo's ranking), plus ownership on request. It has
  no command that chooses a move to play (KataGo's `genmove` is a GTP command), so choosing one is this milestone's
  code. Native KataGo through the bridge speaks the same contract, so it can be the opponent too.
- **The kits:** rules (named rule sets, and their form for KataGo), SGF (reading and writing), the goban (the board
  and its drawing, with clicks and keyboard), and history (ko, superko, passes, the end, and counting).
- **The frame:** the Apps bar's Play button is there, disabled. Singleton apps such as Files fill the desk.

# Steps

One pull request per step.

## Step 1: A game against an engine (the logic, no page)

**Builds**, **Proposed:** in `apps/web/src/play/`, plain TypeScript with no DOM:
- **A position as a query:** a history (from the history kit) turned into an analysis query: the starting stones and
  player, the moves, the board's size, the rule set in KataGo's form (the rules kit), komi and White's handicap bonus.
- **The engine's move:** the move KataGo ranks first (`order` 0), which is the move KataGo's `genmove` plays when it
  doesn't randomise. A pass when that is its choice.
- **The game:** whose turn it is, a move by the player checked by the history kit, the engine's reply, passing, resigning
  (the player's), and the end at two passes (as the owner decided for every rule set, 2026-11-30).
- **The end:** the player marks dead stones, with the engine's ownership as a suggestion, and the history kit counts.
- **The record:** the game as SGF (`writeSgf`), with the players, rules (`RU`), komi (`KM`), handicap (`HA`), date and
  result.

**Proposed: where it lives.** In the app, not a new package, until the Review type needs the same code. Then it moves to
a package, and `docs/MONOREPO.md` gets it.

**Tests:** `node --test` with a scripted engine: a whole game, illegal moves refused, the engine's pass, the end and the
count, handicap games, and the SGF read back by the SGF kit to the same game.

## Step 2: The Play goban

**Builds**, **Proposed:**
- **Play on the Apps bar opens a game,** filling the desk as Files does, until the workspace kit gives it a workspace.
- **A new game:**
  - board size (9, 13, 19);
  - rule set (the rules kit's named sets);
  - komi;
  - the player's colour;
  - handicap, with the standard placements;
  - which engine (from Engines), and its strength.
- **The game:** the board (the goban kit's drawing) with the last move marked, captures, whose turn it is, the engine
  thinking, Pass and Resign. The engine's move appears when its search ends.
- **The end:** dead stones marked by clicking them, the engine's suggestion first; the count and result shown.
- **Save to Files:** the game as an SGF in the open folder of Files' storage, where Files shows it as a game.
- **Brand:** plain HTML and CSS on the brand's tokens and components, as the rest of the app.

**Tests:** browser tests in Chromium, Firefox and WebKit, with the stand-in engine (`engines/fake.ts`, taught to answer
with a legal move): start a game, play, pass, mark and count, save. One game against the real browser engine, with the
small test network, where the engine's own browser tests already run.

# Milestone 3 is done when

In every target browser where the browser engine runs:

1. A player can start a game against the browser engine from the Apps bar, choosing size, rules, komi, colour,
   handicap and strength.
2. Their moves are checked by the kits; the engine answers with its move.
3. The game ends at two passes or a resignation, and is counted with the dead stones the player marks.
4. The game is saved to Files as SGF, and the SGF kit reads it back as the same game.

# Open questions for the owner

1. **Strength.** **Proposed:** visits only, as a setting with a few levels (for example 1, 10, 100 and 1000 visits). The
   human-like network (KataGo's human SL model, its own weights file) comes later.
2. **Teaching games** (hints, a warning after a big mistake, take-backs). **Proposed:** not in this milestone: normal
   games only.
3. **Clocks.** **Proposed:** none in this milestone.
4. **The engine resigning.** **Proposed:** the engine doesn't resign in this milestone; it passes when its best move is
   a pass.
5. **Milestone 2's step 6.** **Proposed:** after this milestone (Purpose, above).
