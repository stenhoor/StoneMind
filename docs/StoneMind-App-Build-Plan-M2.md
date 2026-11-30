# StoneMind App Build Plan: Milestone 2 (Rules, SGF, trees, the board and history)

**Status:** the owner answered the draft's open questions on 2026-11-29, in the local session that took over from #150.
This update records the answers. The owner approves the plan by merging it, and nothing in it is built before then.
Each item is marked **Decided** (by the owner, with the date), **Proposed** (by this plan, approved with it) or
**Open** (a question for the owner).

# Purpose

Milestone 1 built the app's infrastructure: the frame, the file kit and Files, the engine host and Engines. The build
plan's "After Milestone 1" lists what follows, in the design doc's order of work
(`docs/StoneMind-App-Interface-Design.md`, "Order of work"): 4. the rules kit; 5. the SGF and tree kits; 6. the goban
kit; 7. the workspace kit; 8. panels; 9. the three uses.

**Decided (2026-11-29): the scope is steps 4 to 6**, so the milestone ends with a game on the board. In this order: the
rules kit, the SGF kit, the tree kit, the goban kit (the board), and the history kit. Then Files shows what the kits
read.

**Decided (2026-11-29): the board and the game history are kits of their own, outside every engine.**
- The browser engine is treated like native KataGo. Each engine keeps its own board, history and rule sets inside it,
  and gets each position through the engine protocol (`@stonemind/engine`). The kits don't reuse or depend on the browser
  engine's code (`packages/engine-webgpu/src/rules/`), and the browser engine doesn't depend on the kits.
- So the board works with no engine attached, as KataGo's own board does.
- **The kits are written for StoneMind, clean and fast**, not line for line from KataGo. KataGo's source may be read as
  a reference.
- There must be some level of check and reconciliation between the kits and every engine. See "Checking against the
  engines" below.

**Decided (2026-11-29): no renaming.** `docs/MONOREPO.md`'s "Planned Sub-Projects" keeps the roadmap's milestones (M1 to
M4), and the build plans keep theirs. Each plan says which it means; this one is the app build plan's Milestone 2.

# What is already decided

- **The rules kit defines the rules; the goban kit enforces them** (Interface Design, "Rules kit" and "Goban kit",
  decided 2026-11-27). The rules kit is not tied to KataGo: rules matter to the browser engine, native KataGo, games
  from other sites, the board and problems.
- **Each kit is a package in this monorepo** (Interface Design, "Kits"): plain ES modules from TypeScript, tests with
  `node --test`, no outside code, and `docs/MONOREPO.md` updated as each is created.
- **Files' columns depend on the kind** (Interface Design, "Files"): games show PB, BR, PW, WR, RE, DT, TM, OT, RU, KM,
  HA, EV and PC; the inspector shows a board preview and the SGF values, with `RU[]` beside the rule set the rules kit
  maps it to.

# What exists to build on

- **KataGo's source, as a reference only.** That means its rules model (`cpp/game/rules.cpp`), board
  (`cpp/game/board.cpp`) and history (`cpp/game/boardhistory.cpp`), and the browser engine's port of them, which shows
  what native KataGo does. The kits don't import or copy either.
- **Files' kind detection** (`apps/web/src/files/`) already tells games from problems by SGF content
  (OPEN-QUESTIONS 20), without an SGF parser.
- **`@stonemind/sgf`** is already planned in `docs/MONOREPO.md` ("SGF parsing/serialisation", no dependencies).
- **The domain model** (`packages/domain`) has no rules or komi fields yet.

# Steps

## Step 1: Rules kit (`@stonemind/rules`)

**Builds** (Interface Design, "Rules kit", proposed contents):

- **Rule sets as data:** ko rule, scoring, group tax, suicide, button, white handicap bonus and friendly passes. It
  includes the named sets KataGo's model covers (Japanese, Korean, Chinese, AGA, New Zealand, Tromp-Taylor and others),
  with KataGo's rules model as the reference.
- **Mappings in:** SGF `RU[]` values to rule sets. **Not guessed:** the table is built from the SGF FF[4] specification
  and real files from each source; an unknown value is flagged ("unknown rules: …"), never assumed.
  - **Decided (2026-11-29): the sources** are OGS, KGS, Fox, Tygem and IGS.
  - **Decided (2026-11-29): the sample files** are public ones I find from each source. I ask the owner before each
    download, giving its name, source and size.
- **Mappings out:** a rule set to KataGo's analysis-query `rules` field (a name, or its JSON object form) and to GTP's
  `kata-set-rules`. Every engine gets its rules this way, the browser engine included.

**Tests:** `node --test`:
- every named set round-trips;
- every `RU[]` value in the researched table maps as the table says, from the sample files kept as fixtures;
- unknown values are flagged;
- the KataGo outputs are ones KataGo 1.18 accepts: checked against its `rules.cpp`, and, on the owner's machine,
  against native KataGo through the bridge.

## Step 2: SGF kit (`@stonemind/sgf`)

**Builds** (Interface Design, "SGF kit"): reading and writing SGF (FF[4]) and the game tree: properties, variations,
comments and markup. **Proposed:**

- A parser that keeps every property, known or not, so a file read and written back loses nothing; and a writer.
- Reading tolerates what real files do that FF[4] doesn't allow, as each case is found in the sample files; each
  tolerance is recorded with the file that needed it.
- The game info Files needs (PB, BR, PW, WR, RE, DT, TM, OT, RU, KM, HA, EV, PC), as plain values, with `RU[]` mapped by
  the rules kit.
- Files' game and problem detection moves to the SGF kit's reading (OPEN-QUESTIONS 20 says the SGF kit may refine it).
- The SGF kit doesn't play moves; the goban and history kits do (decided above).

**Tests:** `node --test` on the FF[4] specification's examples and the sample files: parse, write back, parse again,
equal; game info read as the files hold it.

## Step 3: Tree kit (`@stonemind/tree`)

**Decided (2026-11-29): its own package.**

**Builds** (Interface Design, "Tree kit"): a general tree model and its navigation (parent, children, next and previous
variation, main line, path to a node), and the lane layout for drawing it. The game tree panel itself waits for the
panels (step 8). The SGF kit's game tree builds on it.

**Tests:** `node --test`: navigation on hand-built trees and on the sample files' trees; the lane layout's columns for
known shapes.

## Step 4: Goban kit (`@stonemind/goban`): the board

**Builds** (Interface Design, "Goban kit", decided 2026-11-27: it implements the rules in the interface):

- **The board's logic, usable without rendering** (the design doc's open question 8, decided 2026-11-29: yes).
  - Placing stones, captures and suicide under a rule set from the rules kit, and setup stones (SGF `AB`, `AW`, `AE`).
  - **Proposed:** board sizes as SGF allows, not only the sizes an engine accepts.
- **The goban panel's drawing:**
  - the board on the brand's board tokens;
  - input;
  - overlays: marks, last move, candidate moves and ownership;
  - coordinates;
  - the cropped problem view.

**Tests:** `node --test` for the logic, against goldens captured from native KataGo (see below). Browser tests in
Chromium, Firefox and WebKit for the drawing and input.

## Step 5: History kit (`@stonemind/history`)

**Builds:** a game's history along one path of its tree:
- the positions in order;
- legality that needs earlier positions: simple ko, and positional and situational superko;
- passes and the end of the game;
- the button;
- counting at the end of the game, under the rule set's scoring, with dead stones marked by the player. The rule sets'
  taxes aren't handled yet (owner's decision, 2026-11-30; see `docs/OPEN-QUESTIONS.md` §30).

**Proposed: where it meets the tree kit.** A game's history is the path from the tree's root to a node. The tree kit
holds the tree; the history kit holds the positions along one path, built from the goban kit's board.

**Tests:** `node --test` against goldens captured from native KataGo (see below), and on the sample files' games.

## Step 6: Files shows what the kits read

**Decided (2026-11-30):** built before Milestone 3 (`docs/StoneMind-App-Build-Plan-M3.md`), so this milestone is
finished first.

**Builds:** in Files, a game's SGF columns and inspector (the game info, `RU[]` beside its mapped rule set or flagged as
unknown); problems the same where they have game info. **Proposed:** the inspector's board preview, drawn by the goban
kit, since it is now in this milestone.

**Tests:** the Files browser tests in Chromium, Firefox and WebKit, with the sample files.

**Built (2026-11-30):** the columns, the inspector with `RU[]` beside its rule set, and the board preview. The preview
can also play the game through (first, back, forward, last), for this milestone's "done when" item 4, which no step
had built. See `docs/OPEN-QUESTIONS.md` §31.

# Checking against the engines

**Decided (2026-11-29):** the kits and the engines are checked against each other. **Proposed:**

- **In tests:** the goban and history kits' goldens are captured from native KataGo: the boards, captures and legality
  along real and random games, under each named rule set. They are captured on the owner's machine, the way the
  browser engine's goldens were, and kept as the kits' own fixtures, not the engine's.
- **At run time:** when an engine refuses a position the kits accept, the app shows the engine's error beside the
  board. It never quietly analyses a different board. The engines replay a query's moves tolerantly, refusing only a
  move on an occupied point or a single-stone suicide (the browser engine's `analysis-position.ts`, as KataGo's analysis
  engine), so a kit that is stricter about ko won't clash with them.
- **Sending a game to an engine:**
  - A query carries only starting stones and moves.
  - A game with setup stones after its first move is sent as the board at that point plus the moves since. The
    history before it, which ko and superko depend on, isn't sent.
  - The browser engine refuses a starting stone on a point holding the other colour, and boards larger than 25 a side.
  - Native KataGo's size limit is set when it is built. Checked 2026-11-30: the owner's build (KataGo 1.18.2, Eigen)
    refuses boards larger than 19 a side ("Board::MAX_LEN is 19"), and its GTP refuses boards smaller than 2.

# Milestone 2 is done when

In every target browser:

1. Files shows each game's SGF columns, read by the SGF kit from the player's own files.
2. A game's inspector shows its `RU[]` beside the rule set it maps to, or says the value is unknown.
3. A game read and written back by the SGF kit is unchanged.
4. A game from the player's files can be played through on the goban, its captures and ko as native KataGo's goldens
   say.
5. The browser engine still matches native KataGo (its goldens), unchanged by this milestone.

# Open questions for the owner

None. All five of the draft's questions were answered on 2026-11-29 (above).
