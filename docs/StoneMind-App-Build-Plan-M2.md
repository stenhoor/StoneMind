# StoneMind App Build Plan: Milestone 2 (Rules, SGF and trees)

**Status: draft for the owner's approval (2026-11-29).** Nothing in it is built until the owner approves it. Each item is
marked **Decided** (by the owner, with the date and where), **Proposed** (by this draft) or **Open** (a question for the
owner).

# Purpose

Milestone 1 built the app's infrastructure: the frame, the file kit and Files, the engine host and Engines. The build
plan's "After Milestone 1" lists what follows, in the design doc's order of work
(`docs/StoneMind-App-Interface-Design.md`, "Order of work"): 4. the rules kit; 5. the SGF and tree kits; 6. the goban
kit; 7. the workspace kit; 8. panels; 9. the three uses.

**Proposed scope:** steps 4 and 5, the rules kit and the SGF and tree kits. They have no interface of their own, so the
milestone shows its work in Files, which the specs already say these kits complete: a game's SGF columns and, in its
inspector, `RU[]` beside the rule set it maps to. The goban kit (step 6) starts the next milestone, which is when a game
can be seen on a board.

**Open (1):** this scope, or steps 4 to 6 together, so the milestone ends with a game on the board.

# What is already decided

- **The rules kit defines the rules; the goban kit enforces them** (Interface Design, "Rules kit" and "Goban kit",
  decided 2026-11-27). The rules kit is not tied to KataGo: rules matter to the browser engine, native KataGo, games
  from other sites, the board and problems.
- **Each kit is a package in this monorepo** (Interface Design, "Kits"): plain ES modules from TypeScript, tests with
  `node --test`, no outside code, and `docs/MONOREPO.md` updated as each is created.
- **Files' columns depend on the kind** (Interface Design, "Files"): games show PB, BR, PW, WR, RE, DT, TM, OT, RU, KM,
  HA, EV and PC; the inspector shows a board preview and the SGF values, with `RU[]` beside the rule set the rules kit
  maps it to. The board preview needs the goban kit, so it waits for it.

# What exists to build on

- **The browser engine's rules port** (`packages/engine-webgpu/src/rules/`): KataGo's rule sets as data (`rules.ts`,
  from KataGo 1.18's `Rules::parseRulesHelper`: ko, scoring, tax, multi-stone suicide, button, white handicap bonus,
  friendly pass), and a board and game history ported from KataGo (`board.ts`, `history.ts`), proved by goldens against
  native KataGo.
- **Files' kind detection** (`apps/web/src/files/`) already tells games from problems by SGF content
  (OPEN-QUESTIONS 20), without an SGF parser.
- **`@stonemind/sgf`** is already planned in `docs/MONOREPO.md` ("SGF parsing/serialisation", no dependencies).
- **The domain model** (`packages/domain`) has no rules or komi fields yet.

# Steps

## Step 1: Rules kit (`@stonemind/rules`)

**Builds** (Interface Design, "Rules kit", proposed contents):

- **Rule sets as data:** ko rule, scoring, group tax, suicide, button, white handicap bonus and friendly passes, with
  the named sets KataGo's model covers (Japanese, Korean, Chinese, AGA, New Zealand, Tromp-Taylor and others). The
  starting data is the browser engine's `rules.ts`, which is KataGo's.
- **Mappings in:** SGF `RU[]` values to rule sets. **Not guessed:** the table is built from the SGF FF[4] specification
  and real files from each source; an unknown value is flagged ("unknown rules: …"), never assumed.
- **Mappings out:** a rule set to KataGo's analysis-query `rules` field (a name, or its JSON object form) and to GTP's
  `kata-set-rules`.

**Proposed:** `@stonemind/engine-webgpu` takes its rule-set definitions from the rules kit instead of its own `rules.ts`
(the design doc proposes this), only if its goldens still pass unchanged; its board and history stay in the engine.

**Tests:** `node --test`: every named set round-trips; every `RU[]` value in the researched table maps as the table
says, from real sample files kept as fixtures; unknown values are flagged; the KataGo outputs match what KataGo 1.18
accepts (checked against its `rules.cpp`, and, on the owner's machine, against native KataGo through the bridge).

**Open (2):** which sources' SGF files to research for `RU[]` (for example OGS, KGS, Fox, Tygem, IGS, and the owner's own
games), and whether the owner can supply sample files from the sources they use.

## Step 2: SGF kit (`@stonemind/sgf`)

**Builds** (Interface Design, "SGF kit"): reading and writing SGF (FF[4]) and the game tree: properties, variations,
comments and markup. **Proposed:**

- A parser that keeps every property, known or not, so a file read and written back loses nothing; and a writer.
- Reading tolerates what real files do that FF[4] doesn't allow, as each case is found in the sample files; each
  tolerance is recorded with the file that needed it.
- The game info Files needs (PB, BR, PW, WR, RE, DT, TM, OT, RU, KM, HA, EV, PC), as plain values, with `RU[]` mapped by
  the rules kit.
- Files' game and problem detection moves to the SGF kit's reading (OPEN-QUESTIONS 20 says the SGF kit may refine it).

**Tests:** `node --test` on the FF[4] specification's examples and the sample files: parse, write back, parse again,
equal; game info read as the files hold it.

**Open (3):** whether applying moves (captures, ko) belongs here for reading a game's positions, or waits for the goban
kit. The design doc's open question 8 asks whether the goban kit's move logic can run without rendering; the browser
engine's board and history already do exactly that, proved by goldens.

## Step 3: Tree kit (`@stonemind/tree`)

**Builds** (Interface Design, "Tree kit"): a general tree model and its navigation (parent, children, next and previous
variation, main line, path to a node), and the lane layout for drawing it. The game tree panel itself waits for the
panels (step 8). The SGF kit's game tree builds on it.

**Tests:** `node --test`: navigation on hand-built trees and on the sample files' trees; the lane layout's columns for
known shapes.

**Open (4):** whether the tree kit is its own package or part of the SGF kit at first. The design doc lists it as its
own kit, with a general model also meant for non-SGF trees.

## Step 4: Files shows what the kits read

**Builds:** in Files, a game's SGF columns and inspector (the game info, `RU[]` beside its mapped rule set or flagged as
unknown); problems the same where they have game info.

**Tests:** the Files browser tests in Chromium, Firefox and WebKit, with the sample files.

# Milestone 2 is done when

In every target browser:

1. Files shows each game's SGF columns, read by the SGF kit from the player's own files.
2. A game's inspector shows its `RU[]` beside the rule set it maps to, or says the value is unknown.
3. A game read and written back by the SGF kit is unchanged.
4. The browser engine still matches native KataGo (its goldens), whether or not it takes its rule sets from the rules
   kit.

# Open questions for the owner

1. Scope: steps 4 and 5 (this draft), or 4 to 6 so the milestone ends with a game on the board.
2. Which sources' SGF files to research for `RU[]`, and sample files from them.
3. Where applying moves lives while there is no goban kit.
4. The tree kit as its own package now, or inside the SGF kit at first.
5. Naming: `docs/MONOREPO.md`'s "Planned Sub-Projects" uses the roadmap's milestones (M1 to M4), which are not this build
   plan's milestones. Should the build plans be named differently (for example "App build 2") to avoid the clash?
