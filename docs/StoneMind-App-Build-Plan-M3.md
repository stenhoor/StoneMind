# StoneMind App Build Plan: Milestone 3 (Playing KataGo in the browser)

**Status:** approved by the owner (merged 2026-11-30). The owner answered the draft's open questions the same day; this
update records the answers. Each item is marked **Decided** (by the owner, with the date), **Proposed** (by this plan, approved with
it) or **Open** (a question for the owner).

# Purpose

**Decided (2026-11-30):** the next goal is to play a game against KataGo through the browser engine. That comes first,
before the workspace kit and the panels. The design's order of work puts the three goban types last (Interface Design,
"Order of work": 7. workspace kit, 8. panels, 9. the three uses). This milestone builds a plain Play goban ahead of them,
to be fitted into workspaces when the workspace kit exists.

**Decided (2026-11-30): Milestone 2's step 6 comes first.** Files shows what the kits read (Milestone 2 plan, step 6)
is built and merged before this milestone's step 1, so Milestone 2 is finished before Play starts.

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
- **The game:** whose turn it is, a move by the player checked by the history kit, the engine's reply, passing,
  resigning, and the end at two passes (as the owner decided for every rule set, 2026-11-30).
- **The engine resigns** (**Decided**, 2026-11-30), as KataGo's GTP does with its example settings (`allowResignation`,
  `resignThreshold = -0.90`, `resignConsecTurns = 3`): when its win/loss value stays under -0.90 on a scale of -1 to 1
  (a win rate under 5%) for 3 of its turns in a row. **Proposed:** the analysis reply's win rate is converted to the
  engine's own side first, since the analysis protocol may report it from Black's side.
- **The end:** the player marks dead stones, with the engine's ownership as a suggestion, and the history kit counts.
- **The record:** the game as SGF (`writeSgf`), with the players, rules (`RU`), komi (`KM`), handicap (`HA`), date and
  result.

**Proposed: where it lives.** In the app, not a new package, until the Review type needs the same code. Then it moves to
a package, and `docs/MONOREPO.md` gets it.

**Tests:** `node --test` with a scripted engine: a whole game, illegal moves refused, the engine's pass, the end and the
count, handicap games, and the SGF read back by the SGF kit to the same game.

**Built (2026-11-30):** in `apps/web/src/play/`, as proposed. The engine is asked for win rates from White's side
rather than converting them, and with nothing searched (1 visit) it plays the policy's best legal move, as KataGo's
GTP does. See `docs/OPEN-QUESTIONS.md` §32.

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
  thinking, Pass and Resign. The engine's move appears when its search ends. When the engine resigns, the game says so
  and ends.
- **The end:** dead stones marked by clicking them, the engine's suggestion first; the count and result shown.
- **Save to Files:** the game as an SGF in the open folder of Files' storage, where Files shows it as a game.
- **Brand:** plain HTML and CSS on the brand's tokens and components, as the rest of the app.

**Tests:** browser tests in Chromium, Firefox and WebKit, with the stand-in engine (`engines/fake.ts`, taught to answer
with a legal move): start a game, play, pass, mark and count, save. One game against the real browser engine, with the
small test network, where the engine's own browser tests already run.

**Built (2026-11-30):** as proposed. Play opens like a singleton (Files, Engines) and keeps its game for the visit; it
plays the engines running in Engines; the record goes to the top of Files' storage, as Files has no open folder while
Play is open. Marking dead stones needed one addition to the goban kit, picking stones (`pickStones`). See
`docs/OPEN-QUESTIONS.md` §41.

# Milestone 3 is done when

In every target browser where the browser engine runs:

1. A player can start a game against the browser engine from the Apps bar, choosing size, rules, komi, colour,
   handicap and strength.
2. Their moves are checked by the kits; the engine answers with its move.
3. The game ends at two passes, or a resignation by either side, and is counted with the dead stones the player marks.
4. The game is saved to Files as SGF, and the SGF kit reads it back as the same game.

# The owner's answers (2026-11-30)

1. **Strength: Decided,** visits only, as a setting with a few levels (for example 1, 10, 100 and 1000 visits). The
   human-like network (KataGo's human SL model, its own weights file) comes later.
2. **Teaching games** (hints, a warning after a big mistake, take-backs): **Decided,** not in this milestone. Normal
   games only.
3. **Clocks:** none in this milestone (proposed, approved with the plan).
4. **The engine resigning: Decided,** it resigns at KataGo's threshold (step 1).
5. **Milestone 2's step 6: Decided,** before this milestone (Purpose).
