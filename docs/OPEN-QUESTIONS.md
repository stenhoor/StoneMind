# Open Questions from the Initial Documentation Review

Version: 0.1

Collected while turning the specifications into code (project initialisation, 2026-11-25).
Each item links the code that currently carries the interim decision. Resolve items by
updating the relevant specification and then the code.

---

# Ontology

Sections 1–7 were resolved by the ontology plan, Phase 0 (2026-11-30). The specification is
`docs/StoneMind-Ontology-Design.md` and the data is `packages/ontology/src/ontology.json`. The questions are kept here
with their resolutions, so the history of the decision stays visible.

## 1. Dependency cycle: Direction of Play ↔ Whole Board Judgment

**Resolved.** `direction-of-play` REQUIRES `influence` and `thickness`; `positional-judgment` (the merge of Whole Board
Judgment and Judgment) REQUIRES `counting`, `influence`, `territory` and `thickness`; the two are linked by
`OVERLAPS_WITH`, whose note says how they differ. The validator rejects any cycle in `REQUIRES`, and the test that fixed
the known cycle is gone.

## 2. Concepts referenced but never defined

**Resolved.** Shape, Fighting and Endgame became domains. Tactics maps to the tactical domains. Opening Balance →
`balance`; Scoring and Endgame Decisions → `counting` and `endgame-order`; Weaknesses → `cutting-points` and
`weak-group`; Overconcentration became a node (an error form of efficiency and thickness); Strategic Pressure →
`attack`; Reduction and Invasion Decisions → `reduction` and `invasion`; Shape Recognition → `good-shape`; Strategic
Decisions → `positional-judgment`; Secure Profit → `territory`; Tactical Variation → the volatility style dimension;
Future Development → `aji`. Memorization, Experience, Improvement and Self-Awareness were dropped with the learning
concepts. Every edge's endpoints are now checked, so a dangling name is an error.

## 3. Aliases chosen during encoding

**Resolved.** The `aliases` block and name resolution are gone. Records refer to each other by id, and alternative
names are dictionary terms (`term-en-framework` denotes `moyo`, for example).

## 4. Framework vs. Framework Development

**Resolved.** Merged into `moyo`. Both retired ids resolve to it (`OntologyIndex.resolve`).

## 5. Relationship taxonomy

**Resolved.** One dependency type, `REQUIRES`, in one direction; `DEPENDS_ON` and `PREREQUISITE_FOR` are gone.
`RELATED_TO`, `PRODUCES` and `LEADS_TO` are gone: each use became `OVERLAPS_WITH`, `SUPPORTS`, `CONTRASTS_WITH` or
`RESULTS_IN`. `BROADER` is split into `IS_A`, `PART_OF` and `APPLIED_IN`. The full set, with allowed kinds, is in the
specification and in `EDGE_RULES` (`packages/ontology/src/rules.ts`).

## 6. Style concepts vs. style dimensions

**Resolved.** Style lives in the style graph. The seed's eight style concepts are retired (each resolves to the
dimension that replaced it, or to nothing), and ontology concepts link to the dimensions with `EXPRESSES` and `ENABLES`.

# Style Model

## 7. Inconsistent dimension names and count

**Resolved.** Seven revised dimensions: territory-influence, calm-fighting, volatility, solidity-speed, local-tenuki,
orthodox-novel and save-trade. Tactical ↔ Strategic was removed because it is a skill, not a preference. The Style
Model, Data Model and Roadmap now agree. The dimensions are in `packages/ontology/src/ontology.json`
(`STYLE_DIMENSIONS`).

# Data Model

## 8. Fields added while typing the model

The Data Model sketches had no field types, so `packages/domain` made interim choices. Several were replaced by the
ontology plan (2026-11-30):
- **Replaced.** Understanding and application as `[0, 1]` numbers; a style value as `[-1, +1]` with no spread;
  `Weakness.limitsStyleDimensionId` and `Strength.amplifiesStyleDimensionId`. Ability is now a rank-anchored estimate
  (`AbilityEstimate`), the report view is `ConceptAssessment`, a style assessment has a `spread` and a `context`, and
  the style links are `StyleImpact` paths (`limitsStyle`, `amplifiesStyle`).
- **Kept.** Confidence as `low | moderate | high` (now the report label for a posterior); `Goal.playerId`,
  `Game.playerId` / `playerColor`, `Recommendation.title` / `assumptions` / `createdDate` (the explainability
  requirement), `Weakness.status`, and the `Indicator` and `Hypothesis` entities. `EvidenceRecord` has no per-concept
  weights and outcomes yet; they are refined when the evidence engine is built.

# Architecture and Providers

## 9. Smaltworks availability

Smaltworks is not available as a public package. Core code depends only on the
`@stonemind/storage` ports until its API and distribution are known.

## 10. Provider interface differences

The Technical Architecture `AIProvider` has `chat / summarize / explain`. The SDK version has
`summarize / explain / generateTeachingContent`. `EvidenceProvider` appears only in the
architecture document.

Interim: `@stonemind/provider-sdk` includes all of them, with `generateTeachingContent`
optional. It also adds `DataDisclosure` and consent enforcement (SDK Rule 4, Charter
"User Consent").

# Governance

## 11. Milestone 0 deliverables

The roadmap lists Governance as a Milestone 0 deliverable. There is no
CONTRIBUTING or governance document yet.

# Engines

## 12. Browser engine: passes and the end of the game (spike 0001)

The browser engine's rules engine follows KataGo's `BoardHistory`. The first version of the search supports area
scoring only (owner decision, 2026-11-26): passes, two passes (or simple ko's spight-like repeat) ending the game, and
area scoring with no group tax. Still refused with `UnsupportedPositionError`: the territory-scoring encore (Japanese
and Korean games past the main phase), ending a game with a group tax (stone-scoring, ancient-territory), no-result long
cycles, and rule sets with a button.

Since part C, step 13a of the parity plan (2026-11-27), the rules engine has all of these but the button, as KataGo's
`BoardHistory` has them: territory scoring with its encore, scoring with every tax rule, and no-result long cycles. The
search ends a no-result game as KataGo does. Since step 13b, the network's inputs have the encore and every tax rule
too, and since step 13c the search and the analysis engine have territory scoring and every tax rule. Since step 14,
rule sets with a button are supported too, and nothing is refused.

One difference from KataGo, in a case its analysis engine never reaches: KataGo's `BoardHistory::clear` sets
`hasButton` from the encore phase before it sets the phase, so a history constructed in the encore under a rule set
with a button has a button, and its first pass then fails an assertion. The port gives the button in the main phase
only. The analysis engine reaches neither: it starts histories in the main phase, and drops the button under territory
scoring (the only scoring with an encore) as the network doesn't support it.

## 13. Browser engine: network calls in flight (spike 0001)

KataGo runs its search threads in parallel on the CPU while one neural-net server thread per model runs the GPU
(`numNNServerThreadsPerModel`, 1 by default in `analysis_example.cfg`). The browser engine runs on one JavaScript
thread, with no workers, so its search work never runs in parallel. While a network call runs on the GPU, the thread is
free (it waits with `await`), and letting more than one call be in flight lets it run another search's work in that
time. Decided in code, with no spec covering it:
- **`GpuNetwork` allows 2 calls in flight by default** (`maxInFlight`). Each has its own readback buffer, and calls
  are submitted in the order they're made.
- **`SharedEvaluator` spreads requests across calls.** When two calls can start, requests that arrived together are
  spread across them, each request whole, in arrival order. So two reviewed turns that asked together get two calls of
  16 rather than one of 32. KataGo's server takes everything queued, up to `nnMaxBatchSize`, when it is free.

Each search still has at most its batch of leaves in flight. Measured on the owner's laptop:
`docs/spikes/results/2026-11-b18-inflight.md`.

## 14. Browser engine: matrix hardware behind a browser switch (spike 0001)

Native KataGo's CUDA build can use the GPU's matrix hardware. In the browser it's reachable only through Chromium's
experimental `chromium-experimental-subgroup-matrix`, which Edge 158 on the owner's laptop offers only with
`--enable-unsafe-webgpu`. Decided in code, with no spec covering it:
- **The engine requests the feature whenever the adapter offers it**, and records the supported shapes.
- **`GpuNetwork` uses it automatically where it was measured faster** (`matrix: 'auto'`, the default; the owner's
  decision, 2026-11-26): the Winograd GEMMs and 1×1 convolutions, with f16 storage, in the shape measured fastest
  for the call's batch size on the owner's laptop (`MATRIX_GEMM_BY_BATCH`). Without the feature nothing changes.
- **A GEMM runs on matrix hardware at every batch size or at none.** The matrix and vector GEMMs round differently, so
  mixing them by batch size would make a position's result depend on how many positions shared its call; the three
  matrix shapes give identical results (the check page compares calls of 1, 4–5 and 14 exactly).

Open: whether the shapes and batch ranges measured on the owner's laptop suit other GPUs once browsers ship the
feature without a switch. Measured on the owner's laptop: `docs/spikes/results/2026-11-b18-matrix.md` and
`docs/spikes/results/2026-11-b18-matrix-ladder.md`.

## 15. Browser engine: query settings the search doesn't support (spike 0001)

KataGo's analysis engine applies a query's `overrideSettings` by loading its search parameters again from its config
with the overrides set (`Setup::loadSingleParams`). The browser engine ports that loader for the parameters its search
has (`searchParamsFromConfig`, part B step 11c of the parity plan). Decided in code, with no spec covering it:
- **Settings for search features not ported are refused** (`UnsupportedSettingError`), whatever their value: the time
  and playout limits (`maxTime`, `maxPlayouts` and the pondering ones), root Dirichlet noise,
  `rootNumSymmetriesToSample` other than 1, the chosen-move temperatures, `playoutDoublingAdvantage`, `antiMirror`, the
  evaluation cache, the human-style network's settings, and the rest that KataGo reads and this search doesn't have.
  Some of these change nothing in a single search with a visit limit (`maxTime`, `nodeTableShardsPowerOfTwo`, for
  example), so the engine may accept those as having no effect. Open. Since step 11d, `numSearchThreads` is accepted
  as the search's batch, and `rootNumSymmetriesToSample` is accepted when it is 1, KataGo's default (section 16).
- **An initial stone on a point already holding a stone of the other colour is refused**
  (`UnsupportedPositionError`). KataGo's `Board::setStone` replaces the stone; that isn't ported.
- **Avoided moves are set before the search starts** (`Search.setAvoidMoveUntilByLoc`). KataGo clears its search
  when they change; the browser engine starts a new search for each query, so it has nothing to clear.

## 16. Browser engine: the analysis engine where it can't be native's (spike 0001)

The browser engine's analysis engine (`packages/engine-webgpu/src/engine/`, part B step 11d of the parity plan) ports
KataGo's `analysis.cpp` at v1.18.2. Decided in code, with no spec covering it:
- **`query_version` reports `1.18.2` and that tag's commit** (`fd0723fd...`), the version ported, not a build of its
  own. A tool that checks the version gets the KataGo version whose protocol it speaks.
- **`query_models`** reports the model file name the page gave as `name`, the network's own batch limit as
  `maxBatchSize`, and `usingFP16` as the page says.
- **Analysis threads are concurrent searches on one JavaScript thread** (`numAnalysisThreads`), whose leaves share
  network calls (`SharedEvaluator`). **`numSearchThreads`** (or `numSearchThreadsPerAnalysisThread`) is each search's
  batch: the leaves it keeps in flight with virtual losses, which is what KataGo's search threads amount to.
- **Reports during the search are written between batches**, at the first batch boundary after each is due. KataGo's
  reporting thread writes them on time, mid-batch.
- **An initial stone on a point holding the other colour is refused** on `initialStones` (section 15). (Until part C
  of the parity plan, rules the search didn't support were refused too: territory scoring, a group tax and the button.
  Since step 14 there are none.)
- **Startup config keys for native's machinery are read and ignored:** logging, the network server's batch, cache and
  mutex sizes, threads per model, `useFP16`, `useNHWC` and `homeDataDir`. They aren't reported as unused.
- **The evaluation cache has no size limit** (KataGo's is `nnCacheSizePowerOfTwo` entries). `clear_cache` empties it.
- **A move given as `(x,y)` must be on the board.** KataGo's `Location::tryOfString` doesn't check, and an
  off-board point would corrupt the board; the browser engine answers with KataGo's "Could not parse board location".
- **A priority of exactly ±(2^62 - 1), KataGo's bound, is refused**: a JavaScript number can't hold it, and it reads
  as ±2^62, which is out of range.
- **Messages from KataGo's C++ libraries differ:** a JSON syntax error has JavaScript's description, and config errors
  don't name a config file, since there is none.

---

# App

## 17. Frame settings kept in localStorage until the materials kit (apps/web)

The design doc puts player preferences in the materials kit, stored as JSON in OPFS. That kit does not exist yet, so
the app's first frame keeps its two settings in `localStorage`: the theme under the brand's own key `stonemind.theme`
(as `packages/brand/components/ThemePicker` does, so the theme applies before first paint) and the backdrop under
`stonemind.backdrop`. When the materials kit arrives, it takes them over and reads these keys once to carry the
player's choices across.

Interim: `apps/web/src/frame/settings.ts`.

## 18. A FileStore port for the player's files (packages/storage, packages/files)

The storage ports describe relational, graph and analytics data for the Smaltworks platform. The player's files
(KataGo weights, configs, game records) are none of those: they are files the player brings in and takes out. CLAUDE.md
says storage goes through `@stonemind/storage` ports, so a fourth port, `FileStore`, was added there, and the file kit
(`@stonemind/files`) implements it on OPFS. When Smaltworks arrives, it can sit beside the file kit, or take files over
if its OPFS layer covers them.

Interim: `packages/storage/src/ports.ts` (`FileStore`), `packages/files/src/opfs.ts` (`OpfsFileStore`).

## 19. Browser engine: transformer variants no network here has (spike 0001)

KataGo's model format allows transformer attention with fixed RoPE (from a theta), with learnable RoPE or without
RoPE, with as many key/value heads as query heads or fewer, and feed-forward blocks with or without SwiGLU; trunks may
end in RMSNorm instead of batch norm. KataGo's CPU backend runs all of these except feed-forward without SwiGLU. The
only transformer network on hand, kata1-tf3-b11c768, has learnable RoPE, equal head counts, SwiGLU and a batch-norm
trunk tip, so only those are checked against native. The rest are refused by name (`unsupportedAttention` in
`src/reference/forward.ts`, used by the reference and the WebGPU network, and the loader for RMSNorm trunks) rather
than ported unchecked (parity plan, steps 15a and 15b, 2026-11-28 and 2026-11-29). KataGo's OpenCL backend, which the
WebGPU kernels follow, has the fixed-RoPE and grouped-head paths. A network that has them would be the check that lets
them in.

## 20. Where the Files app keeps each file's kind (apps/web)

A file's kind (game, problem, KataGo network, KataGo config) is worked out from its name and content when it is
imported, and the player can change a game to a problem and back. The specs don't say where that is kept. Until the
materials kit exists, the Files app keeps it in a JSON catalog beside the files, `/.stonemind/catalog.json` in this
browser's OPFS (a folder the player doesn't see), with whether the kind was worked out or chosen by the player. Every
change to it runs under one Web Lock, so tabs never write it from different snapshots. Files the catalog doesn't know
are worked out when first seen.

How an SGF becomes a game or a problem is also a decision here: players (PB, PW) or a result (RE) make it a game;
otherwise setup stones (AB, AW) make it a problem; otherwise a game. The SGF kit may refine this once real problem
collections have been studied (see the design doc, Problems).

Interim: `apps/web/src/files/catalog.ts`, `apps/web/src/files/kinds.ts`. The game-or-problem rule now lives in the SGF
kit (`packages/sgf/src/kind.ts`, §27), which Files calls.

## 21. The engine host: engines shared by tabs (apps/web)

The design doc's engine pool is to run several engines (the owner's end state: multiple GPUs and the CPU). Step 5
starts with one, the browser engine, in a shared worker that every tab of the app uses (owner, 2026-11-28). Three
decisions the specs leave open:

- **Where a shared worker can't run WebGPU** but the page can, the host runs as a dedicated worker for that one tab;
  other tabs see no engine. There is no hand-over between tabs (Web Locks and a leader tab), which the build plan once
  proposed; it can come later if a target browser needs it.
- **`terminate_all`** from a tab is refused with an error, since on a shared engine it would stop every tab's queries;
  a tab stops its own queries with `terminate` (which `JsonLineSession` uses).
- **Several engines at once** (owner, 2026-11-29: the browser engine and native KataGo together): there is no limit
  on how many run. Each engine's status, queries, stats and stop are kept apart by its id. In Chrome and Edge, browser
  engines all run on the GPU the browser uses (Chrome's WebGPU documentation), so a second one shares that GPU.

Interim: `apps/web/src/engines/`.

## 22. Engine definitions kept in localStorage (apps/web)

The Engines app has one tab per engine definition: a name, a weights file and KataGo's settings. The design doc puts
player preferences in the materials kit, which does not exist yet, so the definitions are kept in this browser's
`localStorage` under `stonemind.engines`, as the frame's settings are (17). When the materials kit arrives it takes
them over. Each definition's id is the engine id the host knows it by; the first is `browser`.

Interim: `apps/web/src/engines/app.ts`.

## 23. Native KataGo in the Engines app: what is kept, and how it is benchmarked (apps/web, packages/katago-bridge)

A native KataGo engine definition keeps its name and the bridge's address. The pairing token is not saved: the bridge
makes a new one each time it starts, and a saved token would be a credential at rest for nothing. It is kept for the
visit only, and the player pastes or opens the new link after restarting the bridge. KataGo's settings are the bridge's
config file, not the definition's.

The benchmark runs on native KataGo as the owner chose (2026-11-29): the bridge restarts KataGo for each thread count
with one analysis thread, that many search threads and a batch as large as the threads, as `katago benchmark` builds
its engine, and restarts it with its own arguments at the end. KataGo 1.18.2 reads `nnMaxBatchSize` only when it builds
the network, so a query's `overrideSettings` can't set it; a restart can. Each restart stops other pages' searches on
the bridge. KataGo's network counts don't come through its analysis protocol, so only visits/s is measured, and the
Performance section shows "—" for the network's numbers.

Interim: `apps/web/src/engines/workspace.ts`, `apps/web/src/engines/host-worker.ts`, `apps/web/src/engines/benchmark.ts`,
`packages/katago-bridge/src/bridge.ts`.

## 24. Engines: "which workspace uses which" waits for workspaces (apps/web)

**Done (Milestone 4, step 3; §47):** each engine's tab lists this tab's workspaces that play it, under "Tabs sending
work". What follows is the interim this replaced.

The build plan's step 6 lists "the engines and which workspace uses which". Workspaces come with the workspace kit,
after Milestone 1, so there is nothing yet to show. Until then the monitor shows which tabs send each engine work (each
tab's queries, open queries, results and visits, by the engine host's id for the tab), and the workspace column is
added when workspaces exist.

Interim: `apps/web/src/engines/workspace.ts` ("Tabs sending work").

## 25. Milestone 2: the board and history outside the engines (app build plan)

Decided by the owner on 2026-11-29, recorded in `docs/StoneMind-App-Build-Plan-M2.md`:
- **Scope:** Milestone 2 covers the rules, SGF, tree, goban (board) and history kits, in that order, then Files.
- **The board and the game history are kits, outside every engine.** The browser engine is treated like native KataGo:
  it keeps its own board, history and rule sets, and gets positions through the engine protocol. The kits neither
  reuse nor depend on `@stonemind/engine-webgpu`. So the goban works with no engine attached.
- **The kits are written for StoneMind, clean and fast,** with KataGo's source as a reference, not ported line for line.
- **The kits and the engines are reconciled:** in tests, by the kits' own goldens from native KataGo; at run time, by
  showing an engine's refusal of a position beside the board.
- **The tree kit** is its own package.
- **`RU[]` research:** OGS, KGS, Fox, Tygem and IGS. The sample files are public ones, and each download is asked first.
- **Naming:** no rename. The roadmap keeps M1–M4 and the build plans keep their milestones.

This settles the design doc's open questions 8 (the goban's move logic runs without rendering) and 9 (how the `RU[]`
table is researched).

## 26. The rules kit: what SGF `RU[]` values map to (packages/rules)

Decided by the owner on 2026-11-29:
- **`RU[Chinese]` depends on the file's source.** From KGS (`AP[CGoban:3]`, or a `PC[]` naming KGS) or OGS (a `PC[]`
  naming OGS), it means Chinese rules with positional superko, as KGS's rules page and KataGo's rules page say those
  servers play them. From anywhere else, Chinese rules with simple ko.
- **A file with no `RU[]`** (or an empty one) is read as Japanese, the FF[3] specification's default.
- **Every value KataGo reads** maps as KataGo reads it, its compact and JSON forms included.
- **The sample files** are public ones: five from pysgf (MIT) and four OGS games, each download approved.

Decided in the code, where the specs leave it open:
- **Komi is not part of a rule set.** A game records its own (`KM[]`); a named rule set only suggests one. A komi given
  inside `RU[]` (KataGo's forms allow one) is reported beside the rule set.
- **KataGo's "SPIGHT" ko rule is left out.** KataGo's code has it, but its documentation doesn't list it, and the
  browser engine doesn't support it. An `RU[]` that uses it is unknown.
- **Japanese rules have `friendlyPass: false`**, as native KataGo reports them. KataGo's `GTP_Extensions.md` lists
  `"friendlyPassOk":true` for `japanese` and `korean`, but its code (`rules.cpp`) and the program say false.
- **Rule sets KataGo treats as one** (Japanese and Korean; AGA, BGA and French) are separate named sets, since players
  and files name them apart. Each is sent to KataGo by its own shorthand.

Still open: what OGS writes for New Zealand and Ing games (none found), and what KGS and Fox write for rules other than
Japanese. **The owner's decision (2026-11-30):** no need to search further now. The rules kit already maps those names,
and the board and history goldens cover their ko and suicide rules through KataGo. Look again only if a reading bug
appears.

## 27. The SGF kit: what it accepts beyond FF[4], and how it reads values (packages/sgf)

Decided in the code, where the specs leave it open:
- **Values are held as the file writes them,** escapes in place, and decoded by type only when read (`values.ts`).
  That keeps every value exactly, and keeps what FF[4] leaves to the type, such as a compose value's escaped ":".
- **Tolerances only as the sample files need them,** each with a warning (the plan's rule):
  - lowercase letters in a property's name are dropped, as FF[3] reads them (IGS's `CoPyright[]` is `CP`);
  - a property given twice in one node keeps both (Fox's two `AP[]`).
  Anything else that breaks the grammar is an error, including text before the first game tree or after the last.
- **A file without `CA[]`** is read as UTF-8 when its bytes are UTF-8, and as FF[4]'s default ISO-8859-1 otherwise.
  Fox writes UTF-8 with no `CA[]`; ISO-8859-1 text with characters outside ASCII is rarely valid UTF-8, because UTF-8 needs those bytes in set patterns.
- **Game info is trimmed,** and an empty value is left out: IGS writes `BR[12k ]` and Fox `GN[]`. The tree keeps the
  values as written.
- **Game or problem** (§20) is read from the root node's properties instead of searched for in the text, so a comment
  mentioning `PB[`, or a `PB[]` in a later node, no longer counts. Files reads the first 64 KB, and the whole file when
  its root node is longer; a file whose root node can't be read is refused, with the reason.

Still open: what problem collections write (design doc, Problems) hasn't been studied. Of the FF[4] examples, only
`ff4_ex.sgf` is a fixture (the owner's choice); the two print examples aren't.

## 28. The tree kit: the lane layout's rules, and the staircase they make (packages/tree)

Decided in the code, where the specs leave it open (the design's Game tree section gives the drawing: lanes below the
branching move, a line straight down then a short diagonal, nothing crossing):
- **A node's column is its depth;** the root is column 0.
- **A node's variations read top to bottom in their order,** each below the one before, even when a later one is
  shorter and would fit higher.
- **Each variation takes the highest lane that fits.** Along a line, later moves' variations are placed before earlier
  ones', which is what keeps connectors from crossing (placing them front to back makes random trees cross).
- **Navigation works on any tree with `children`,** the SGF kit's included, through an index built from it; the trees
  themselves stay plain JSON data.

**For the owner:** with this drawing, a variation of two or more moves at every move needs one lane per variation, a
staircase. Each connector drops down a column that the previous move's variation covers, so no arrangement with fewer
lanes avoids a crossing. A 300-move game reviewed with an engine line at every move draws 300 lanes deep. If that's
not wanted, the drawing itself would have to change (for example, letting a connector run along the variation's lane
instead of straight down); the layout follows the design as written until then.

**Decided by the owner (2026-12-01, Milestone 5 plan):** keep the design's drawing for now; the owner may change it
after using the game tree panel.

## 29. The goban kit: the board's rules where the specs leave them open (packages/goban)

Decided in the code, following native KataGo's board (`cpp/game/board.cpp`) and checked against it (52 games of
goldens, `packages/goban/test/goldens/`):
- **The ko point** is set when a move captures exactly one stone and the capturing stone is alone with one liberty.
  As in KataGo, it bans that point to the next move whichever colour plays it; turn order is the history kit's.
- **A single stone's suicide is always illegal;** a group's follows the rule set's `multiStoneSuicide`. Suicided
  stones count as captured, as KataGo counts them.
- **Setup stones are placed as given;** then every group left without a liberty is removed, all at once, and the
  removed stones are returned, so a reader can warn. KataGo's SGF reader does the same, with a warning
  (`dataio/sgf.cpp`). Setup clears the ko point. A point in both `AB` and `AW` takes `AW`. The SGF specification
  forbids that, so the choice only matters for a broken file.
- **Tolerant play** (for records that break their own rules) ignores the ko point and allows a group's suicide. It
  refuses only an occupied point or a single stone's suicide. That is KataGo's tolerant replay, and the plan's rule for
  engines replaying a query.
- **Sizes are 1 to 52 a side,** SGF's limit. The goldens cover only 2 to 19, because the owner's KataGo build refuses
  other sizes. Sizes outside that range are checked only by the hand-built tests.

**The drawing** (`@stonemind/goban/view`), decided in the code where the design's Goban section leaves it open:
- **Coordinates sit along the top and the left only,** to keep the board's footprint small (the owner's decision,
  2026-11-30). Columns are lettered A to
  Z without I (as GTP and most Go programs letter them), then AA, AB and so on for boards wider than 25. Rows are
  numbered from 1 at the bottom.
- **Star points:**
  - on the 4th line from each corner on boards 13 and wider, and on the 3rd line from 9 to 12;
  - the centre where both sides are odd;
  - the middle of each odd side 15 or longer (as on 19×19);
  - none below 9.
- **Ownership is drawn on empty points only;** a stone's owner (a dead stone) isn't shown yet. **The owner's
  decision (2026-11-30):** dead stones are marked when counting is shown: stones marked dead, or dead by the engine's
  ownership, are drawn faded with their owner's square. The view takes
  ownership as 1 for black and -1 for white: the caller converts an engine's own convention.
- **The view judges only that a point is empty.** Legality is the caller's, through the logic.
- **The last move as a number,** one of the design's proposed settings, needs move numbers, which come with the history
  kit; a label mark can show one meanwhile. Stone shading, wood grain and the other proposed player settings come with
  the materials kit.
- **Touch targets:** on a phone, a 19×19 board's points are smaller than the brand's 44px. The cropped view helps for
  problems. **The owner's decision (2026-11-30):** confirm-tap, built with the goban panel (step 8). On touch, the
  first tap shows the stone with its coordinate; a second tap on it plays, and a tap elsewhere moves it. No zoom.

**The accent on the board** (the owner's decision, 2026-11-30: keep the halos). The brand gives the accent to board marks (the last move, a suggested move).
But the accent falls under 3:1 against the board or one of the stones in every theme:
- Washi: 2.79:1 on the board, 2.90:1 on black stones.
- Hinoki: 1.72:1 on black stones.
- Night: 2.21:1 on white stones.

The drawing keeps the accent and gives each accent mark a halo in a colour that shows on what's under it: the other
stone's colour on a stone, the board's ink on the board. The board's ink is `--text`, at least 7.9:1 on the board in
every theme. White stones are under 3:1 on the light boards, and black stones on Night's, so stones are outlined in the
same ink. A board-specific accent token, chosen to show on the board and both stones, would have removed the need for
halos. The owner chose to keep the accent with halos.

## 30. The history kit: where it follows KataGo, and where it doesn't (packages/history)

Decided in the code, following native KataGo's `BoardHistory` (`cpp/game/boardhistory.cpp`) and checked against it
(111 games of goldens, `packages/history/test/goldens/`):
- **What superko remembers:**
  - every position since the history started;
  - taking the button starts the memory afresh;
  - under simple ko, so does every pass (KataGo uses this to judge long cycles, which simple ko doesn't ban).
- **The game's end:**
  - two passes in a row;
  - under simple ko, a pass in a position where the same player passed before;
  - under simple ko, the same position with the same player to move a third time since the last pass, which ends
    with no result.
  - A move after the end carries the game on, as KataGo does.
- **Starting afresh:** setup in a record, a change of turn (`PL`), or a move out of turn starts the history afresh:
  its memory, passes and button. KataGo's GTP and SGF reader do the same.
- **The button's half point, the handicap bonus and counting** belong to counting (below).

**Where it doesn't follow KataGo: territory scoring** (the owner's decision, 2026-11-30: end at two passes). At two passes under territory scoring, KataGo plays on into an
"encore". The encore is two more phases with their own ko rules, which KataGo uses to settle dead stones in self-play.
A player's game record has no encore: the players agree on dead stones. So the history ends at two passes under every
scoring rule, and counting takes dead stones marked by the player (the plan's proposal). An engine asked about a
territory game after two passes may still answer from its encore.

**Counting** (`count` in `packages/history`). The owner's decision on scope (2026-11-30): area and territory scoring,
with dead stones the player marks, komi, the button's half point and White's handicap bonus. Decided in the code:
- **Who owns each point** is KataGo's area count (`Board::calculateArea`), in the goban kit as `areaOwners`, after the
  marked dead stones come off. It uses Benson's algorithm: stones inside the other colour's pass-alive territory are
  dead whatever is played, and come off without being marked. Every other stone counts as alive. An empty region
  belongs to the colour that alone borders it; one bordering both is no one's. Under area scoring with no stones
  marked, the count matches KataGo's own on 72 finished games (`test/goldens/katago-counts.json`).
- **Territory scoring** uses the same owners. A player's points are the points they own that aren't their own stones,
  plus their prisoners: the stones they captured (the other colour's suicided stones included, as KataGo counts them)
  and the dead stones taken off. It isn't checked against KataGo, which scores territory only after its encore.
- **Komi** comes from the game (SGF `KM`), passed in by the caller, not from the rule set.
- **The button:** if no one took it, the half point goes to the player to move at the end, as in KataGo.
- **The handicap** is counted as KataGo counts it, from where the line last started afresh (the start, setup, a change
  of turn, or a move out of turn): the black stones there, if there are no white ones, plus Black's moves in a row
  from there, with White's passes between them. One stone or move is no handicap. So Black's free placement, played as
  moves out of turn, counts, and so does setup with White to move. `HA` isn't read: KataGo doesn't read it either.
- **Not handled yet:** the rule sets' taxes (no points in seki under `tax: seki`; two points a group under `tax: all`).
  These need eye and seki detection. A count under such a rule set says so (`taxNotApplied`).

## 31. Files: what it shows for games and problems (apps/web, Milestone 2 step 6)

Decided in the code, where the design ("Files") and the plan leave it open:
- **Players and ranks share a column:** Black is `PB` with `BR` in brackets, and White likewise, so the list has ten
  game columns, not twelve. The inspector shows them the same way.
- **The columns show the SGF's values as written:** `RU` as the file gives it, not the rule set it maps to; `TM` in
  hours, minutes and seconds, with `OT` after it. The inspector shows `RU[]` beside its rule set, and flags rules
  StoneMind doesn't know.
- **Sorting a game column** puts files without a value last, whichever way it is sorted, with ties by name. Text
  columns start from A; size and date start with the largest and newest, as before.
- **Game information is read again only when a file changes** (its size or date). The columns read only the first
  node; the inspector's preview reads the whole file.
- **A file with several games** shows the first game's information and preview, and says how many games it holds.
- **The board preview** is the main line (each node's first child) at its last position, with controls to play it
  through. Under rules StoneMind doesn't know, the line is played under Japanese rules (the rules kit's default for a
  file without rules), and the preview's name says so. The preview takes no moves; it is an image to assistive
  technology (the goban kit's `interactive: false`).
- **Listing during a write** (the file kit): Chromium's swap files (`<name>.crswap`) are left out of listings, and so
  is a file that disappears between being listed and being read. Before this, a refresh during an import could fail
  with "A requested file or directory could not be found", which Files showed as an error.

## 32. A game against an engine: where it follows KataGo, and what it decides (apps/web, Milestone 3 step 1)

The engine contract is KataGo's analysis protocol, with no `genmove`, so the app makes the choices GTP makes. Native
KataGo 1.18 (its GTP and analysis code) is the reference; native KataGo answered the queries below on the owner's
machine (2026-11-30). Decided in the code, where the plan leaves it open:
- **Win rates from White's side:** every query sets `overrideSettings.reportAnalysisWinratesAs = WHITE`. KataGo's
  analysis engine (and the browser engine) reloads that setting per query, so the values don't depend on the engine's
  config. The plan proposed converting the reply to the engine's side; asking for White's side does the same with
  nothing to convert, and KataGo's resignation works on White's values.
- **No root noise:** every query sets `wideRootNoise = 0`, as KataGo's analysis config says to for playing games.
  Everything else is the analysis engine's own default, which for `conservativePass` (true) is GTP's too.
- **The engine's move** is `order` 0. With nothing searched, as at 1 visit (native KataGo then gives no `moveInfos`),
  it is the legal move with the highest policy, as GTP plays; every move query asks for the policy for that. A move the
  history kit finds illegal is an error, not skipped, because it means the engine and the kits disagree about the rules.
- **Resigning** is KataGo's `shouldResign` with the example config's settings (the owner's decision), including its
  handicap rule: White resigns a handicap game only after `1 + points / 5` moves, and only when further behind than
  the handicap it is expected to have caught up by then, plus 5 points and 15% of it.
- **Dead stones suggested** as KataGo's GTP decides them (`computeAnticipatedStatusesWithOwnership`): a chain is dead
  when its average ownership for its colour is 0.2 or less, or its worst point's is -0.6 or less. The search uses at
  least 100 visits (GTP uses at least 100), on the position before the passes that ended the game, so the engine
  searches a game that isn't over. KataGo's GTP decides a finished territory game without ownership, after its
  encore; StoneMind has no encore, so ownership is used for every rule set.
- **Handicap:** KataGo's fixed placements (checked against its `fixed_handicap` on every board size it takes); 2 to 9
  stones, none below 7×7, at most 4 on boards with an even side or a side of 7. A handicap of 1 isn't offered: a game
  with no handicap stones and the komi the player chooses is the same thing.
- **The record:** `RU` is the rule set's KataGo name, which the rules kit and KataGo both read back as the same rule set;
  the handicap stones are `AB` in the root with `PL[W]`; a pass is an empty move; `RE` is the count with the marked dead
  stones, `B+R` or `W+R`, or `Void` for no result, and absent while the game goes on.

---

# Ontology plan, Phase 0

Decisions the code made where the specifications left a question open. The tests carry them.

## 33. Ontology: what the validator treats as an error, and what as unfinished

Phase 0's validator separates `error` (structure: the document must have none) from `incomplete` (sound but not
finished). Missing sources, missing parents and missing definitions are errors; a missing term in Japanese, Chinese or
Korean, a node cited only to the project's own notes, and a `direct` node with no `detectability` are completeness
findings. The shipped ontology has no errors, and its completeness findings are pinned in
`packages/ontology/test/ontology.test.ts` for Phase 1 to close (Phase 0 pinned 90 missing terms and 10 nodes with no
literature source; after Phase 1 slices 1a to 1e no node is without one, and the missing terms are the remaining gap).
A node whose language has no term in use says so with `noTerm` and a source.

Interim: `packages/ontology/src/validate.ts`.

## 34. Ontology: ids, versions and retired ids

- **Ids** are plain kebab-case and unique across every kind of record (nodes, terms, style records, sources). Terms
  start with `term-` and sources with `src-`.
- **The shipped version is 0.2.0.** The v0.1 seed (54 concepts, never used by player data) was migrated in one step. The
  22 ids that no longer exist as active nodes (renamed, merged, dropped or moved to the style graph) stay as deprecated
  nodes, each with a change-log entry, so the ids cannot be reused and the log shows the migration.
- **`defense` keeps its id and its spelling** (the repository writes "Defense"); "Defence" is an alternative English
  term. The seed's plural `weak-groups` and `strong-groups` became `weak-group` and `strong-group`.
- **`initiative`, `life-and-death`, `capturing-race` and `ko`** were concepts in the seed and are domains now. They keep
  their ids and meaning (an `edit` entry in the change log).
- **Goals have no `IS_A` or `PART_OF` parent** (they take the overall level as their only parent), and **domains are
  roots**. Every other estimated node needs one.
- **The `balanced` archetype has no `LEANS` links**: it is defined by the absence of a lean.
- **Phase 1 id collisions.** `reduce-eye-space` is both a goal and a technique, and `cut` is both a goal and a move
  form. Ids are unique across kinds, so Phase 1 must give one of each pair a different id.

Interim: `packages/ontology/src/ontology.json` (`changes`), `packages/ontology/test/ontology.test.ts`.

## 35. Ontology: Phase 1 content: how it was written, and what it claims

Phase 1 (slices 1a to 1e, ontology version 0.3.0) grew the ontology from 46 to 202 active nodes, with about 1,000 terms
and 335 sources. It was written by research agents reading Sensei's Library and the three term pages, then merged,
validated and checked by the project. What it does and does not claim:
- **Definitions are original text.** Each was written for StoneMind from pages the agent read; none is copied. Twelve
  Phase 0 definitions that a page showed to be wrong or too thin were rewritten (sente, gote, aji, joseki, thickness,
  reduction, endgame-order, yose, principles, efficiency, balance, flexibility), with the owner's approval.
- **Citations show where to read, not that the text was reviewed by a Go expert.** Every active node now cites at least
  one literature source (Sensei's Library, mostly). Sources were fetched and read; every new URL was checked to exist.
  Books (Davies, Kageyama and others) appear only where a Sensei's Library page names them for the idea: they were
  not read, and the citations are secondhand.
- **Terms come only from cited sources.** Japanese, Chinese and Korean terms are taken from Sensei's Library's three term
  pages, or from a concept's own page (then named as the term's source). No term was added from memory. Doubtful
  terms were left out: a term its source marks uncertain, a verb phrase for a noun, a proverb as a name, a general everyday
  word. Where the Chinese term page marks a word as not specific to Go but the concept's own page gives it as the Go
  term, it is kept with a note. The remaining gaps are pinned in `packages/ontology/test/ontology.test.ts`; most are
  Korean, because Sensei's Library's Korean page covers little of this vocabulary.
- **Assessment modes stay provisional.** Where a concept is hard to detect from a game record (kikashi, aji, miai,
  sabaki and most of whole-board strategy) it is `pooled` on purpose.
- **The style edges** (`EXPRESSES`, `ENABLES`, `LEANS`) and their strengths are design judgments, cited to the
  specification, not to the literature. The style links for the new nodes and the problem-tag mappings are a later
  piece of work.
- **Where the sources and the design disagree,** the sources won where the point is factual (for example six
  techniques are filed where Sensei's Library files them, not under the capturing family; the early 3-3 invasion is
  detected as a stone under the opponent's 4-4 stone). Each such case is in the node's research notes.

## 36. Ontology: starting weights for the hierarchy

`PARENT_LINK_WEIGHTS` gives `IS_A` 1.0, `PART_OF` 0.7 and `APPLIED_IN` 0.3, applied before normalising (an edge's own
`weight` replaces it). These are provisional defaults, to be tuned in the player-graph simulation study (Phase 2), with
the other tuning values named in `docs/StoneMind-Heuristics-and-Inference-Engine.md`.

Interim: `packages/ontology/src/rules.ts`.

## 37. Ontology: the SKOS namespace

`exportSkosJsonLd` puts the ontology under `https://stonemind.org/ontology/` unless told otherwise. That is a placeholder: the
ontology's identity on the web (the namespace, whether the ontology is served at it, and how versions are addressed) is not
decided. Edge properties are dropped in the export.

Interim: `packages/ontology/src/skos.ts` (`DEFAULT_BASE_IRI`).

## 38. Romanization checks: what they can and cannot see

Hepburn is recomputed from the kana reading, with macrons kept, and Revised Romanization from Hangul by pronunciation
(liaison, final-consonant neutralisation, nasal and liquid assimilation, and aspiration around ㅎ). Not handled: palatalisation across
a suffix (같이 → *gachi*), ㄴ-insertion, and Hangul mixed with Chinese characters. Such a form is marked `reviewed`
instead. Tensification is deliberately not written, as the standard says. Pinyin and McCune–Reischauer are checked for shape and
consistency only. A word list or CC-CEDICT would need the owner's approval.

Interim: `packages/ontology/src/romanization.ts`.

## 39. Package versions after the domain change (packages/domain, ontology, provider-sdk)

The domain types changed in a way that breaks every user of the ontology types, so `docs/MONOREPO.md` calls for a major
bump. Both packages are before 1.0, so the bump is a minor one: `@stonemind/domain` and `@stonemind/ontology` are 0.1.0.
`@stonemind/provider-sdk` uses none of the changed types; it takes the new pinned dependency and a patch bump (0.0.2).

## 40. vitest and the `stonemind-source` condition (packages/ontology)

The packages' vitest configs set `resolve.conditions` to `stonemind-source`, which vite applies to the client environment
only. The tests had never needed it, because they imported only types from `@stonemind/domain`. The ontology package now
imports its constants at run time, so its config also sets `ssr.resolve.conditions`, and the tests run against the source
of `@stonemind/domain`. CI builds first, so it was unaffected either way. Any package that imports run-time values from
another workspace needs the same line.

Interim: `packages/ontology/vitest.config.ts`.


## 41. Play: the page's choices (apps/web, Milestone 3 step 2)

Decided in the code, where the plan and the design leave it open:
- **Where Play lives:** it opens from the Apps bar like Files and Engines (one sheet filling the desk) until the
  workspace kit gives it a workspace, and keeps its game for the whole visit, so looking at Files or Engines doesn't
  lose it.
- **Which engines:** the ones running in Engines, by their names there. Play doesn't start engines; with none running
  it says so and offers Engines. Engines and Play share one connection to the engine host, so the host counts the page
  as one tab.
- **A new game's defaults:** 19×19, Japanese rules, Black, no handicap, 100 visits a move. Komi follows the rule set
  (its own komi), or is half a point with a handicap, whenever the rule set or handicap changes; the player can then
  change it.
- **Resigning** asks first ("Resign this game?"), since it can't be undone.
- **The end:** the engine's suggested dead stones are crossed, and picking any stone of a group marks the whole group
  dead or alive again. Territory is drawn with the goban kit's ownership squares at half size, so the stones stay the
  clearest thing on the board.
- **Saving:** the plan says "the open folder of Files' storage", but only one app sheet is open at a time, so Files has
  no open folder while Play is open. The record goes to the top of the storage, named from when the game started
  (`Play 2026-11-30 14.05.sgf`, with " (2)" and so on if taken). Files works out its kind (a game) as for any new file.
- **The record's names:** the player is `Player` (StoneMind has no player name yet); the engine is its name in Engines
  with its strength, such as `Browser engine (100 visits a move)`.
- **The stand-in engine** of the browser tests plays the first point, from the top left, that no stone or move in the
  query has taken, and passes after a pass; its ownership gives each stone to its own colour. Its answers are not
  analysis; it lets the page be tested in every browser.

## 42. The workspace kit's model: what it decides (packages/workspace, Milestone 4 step 1)

Decided in the code, where the design ("Tiling and layout presets", "Device profiles") and the Milestone 4 plan leave
it open:
- **Splits are binary.** Each split has two parts and a ratio, the first part's share; three tiles in a row are two
  splits. One ratio per split makes dragging and Reset splits simple, and any tiling of rectangles by cuts can be
  written this way.
- **"Horizontal or vertical" is written as where the second part goes:** `right` or `below`, the editor's own words
  ("split it right or below"), since "a horizontal split" is read both ways.
- **Ratios stay between 0.05 and 0.95**, so no part disappears. The view fits a dragged ratio further, so no tile is
  smaller than its minimum size (`fitRatio`); where the space is too small for both sides, it is shared in proportion
  to what each needs.
- **A panel is in one tile only, and a tile always has a panel.** Removing a tile's last panel removes the tile; the
  last panel of the last tile can't be removed.
- **The workspace keeps its own copy of the layout,** not ratios beside the preset's, because it also keeps its own
  tabs and the panels added to it. Reset splits puts the preset's ratios back on the splits both still have.
- **Switching preset:** the layout becomes the preset's. The workspace's panels the preset has no tile for become tabs
  of its last tile, as the design does for an added panel. The panel showing in the focused tile stays showing, and
  its tile takes the focus.
- **The starting presets live in the app, not the kit.** The kit holds no Go knowledge, and the presets name panels
  (goban, game panel) that the app defines. They come with step 3, where Play first uses them.
- **Minimise** isn't modelled: the design gives it a meaning only for a panel moved to a tab of its own, which the
  owner put with the panels (Milestone 4 plan, answer 3).
- **Export and import are in the model now** (`writeExport`, `readExport`), as they are only reading and writing
  JSON; the buttons come with step 4.
- **The profile widths** (760 and 1180) are the kit's defaults, as the frame's `deviceProfile` already uses. The frame
  switches to the kit's `profileFor` when the app first uses the kit (step 3).

## 43. Ontology: names and structure decided while writing the content

- **Names the ontology chose, not the sources:** `connection-shape` (no source treats choosing a connection as a skill),
  `eye-tesuji`, `capturing-tesuji`, `sacrifice-tesuji`, `liberty-tesuji` and `connection-tesuji` (no source names these
  as families; they follow the design), and `hane-connect` (the design's `first-line-hane-connect` was renamed, since the
  sources show the technique on the second line too).
- **Id collisions resolved (see §34):** the goal is `shrink-eye-space` (the technique keeps `reduce-eye-space`), and the move
  form is `cutting-move` (the goal keeps `cut`; "Cut" is an English term of both, with a sense).
- **Error forms are failures of a named skill, judged in the position:** `bad-shape`, `heavy` (of `light-play`), `thin`
  (of `thick-play`), `overplay` (of `attack`), `aji-keshi` (of `kikashi` and of `aji`), `bad-aji` (of `aji`) and
  `overconcentration`. `bad-aji` is the design's idea: the source describes a state of a position, not a move.
- **Ko types hang off the `ko` domain along one axis,** the nature of the fight. Sensei's Library lists several
  independent axes, so each ko node records the axis it is filed under in a `koTypesAxis` attribute.
- **`no-eye-race` is narrower than its job:** it covers races where neither side has an eye and races where both have
  equal eyes. It may be split or renamed.
- **`base-making` carries the terms for the base itself** (根拠, 근거), because there is no separate base node.
- **Named stone and eye shapes are patterns with no estimate** (design rule D32); a pattern's definition says what the
  shape is and that whether it was right depends on the position.
- **The Phase 1 content release is ontology version 0.3.0,** not 1.0.0: 1.0.0 is reserved for when the owner declares the
  ontology complete. The package `@stonemind/ontology` is 0.2.0.

Interim: `packages/ontology/src/ontology.json`, `packages/ontology/test/ontology.test.ts`.

## 44. Ontology: style links and problem-tag mappings (Phase 1f)

- **Style links:** 40 `EXPRESSES` and `ENABLES` edges give the nodes added in Phase 1 a place on the seven style
  dimensions (for example `wall` expresses influence, `big-point-vs-urgent` enables tenuki). Like the earlier ones they
  are design judgments with provisional strengths, cited to the specification, not to the literature.
- **Tag mappings:** a node's `externalMatches` records which outside problem-tag names mean it, so problem import can
  map a collection's tags onto the ontology. Only the tag name, the kind of match and (where not exact) a one-line note are
  stored; no problem, description or other site text. The owner approved reading public tag lists on those terms.
  Licences: none of the sites states an open one for its labels; short factual names with our own mapping is the least
  that can be taken.
- **Schemes:** `tsumego-hero` (70 tags, 61 matched), `101weiqi-problem-type` (13 types, 10 matched),
  `101weiqi-knowledge-point` (209 matched of 246) and `ogs-puzzle-type` (7 values, 5 matched). Each scheme has a source
  `src-<scheme>`; the validator requires it. GoProblems could not be read (its pages need JavaScript and its API is
  excluded by robots.txt), so it has no scheme yet.
- **101weiqi's topic-training page** draws its list with a script from data inlined in the same HTML. It was read from
  the page source with no further requests and no login. If that counts as going around the script, drop the entries
  whose note says "category heading on /training/" or that come only from it.
- **The OGS values** were read from OGS's public API and its open-source code, not from a live page.
- **Weak mappings** were demoted to unmapped (盘龙眼, 相思断, whose meanings could not be confirmed from the site). A few
  Chinese and Tsumego Hero tag meanings (大头鬼, 门吃, 靠单, 黄莺扑蝶, Tombstone, Hekomi) were checked against outside
  glossaries; they are mapped `narrow` or `related` with a note.
- **Tags with no node are the signal of what the ontology may lack.** Candidates for later slices: more named corner
  group shapes (Long L, J+1, a weak carpenter's square); named tesuji (Raccoon's Belly, symmetry point, 1-1 point play,
  老鼠偷油, 门吃); enclosures (shimari); basic moves (冲, 尖, 弯, 挤, 长, 跨, the large knight's move 大飞); straight four
  and bent four away from the corner; pincer (夹击); third and fourth line (三路和四路); key stones against useless stones
  (要子与废子); haengma as a topic. Tags that are not concepts (a problem's format or level: best move, elementary, 欣赏题,
  猜子题) are left out on purpose.
- **Versions:** the ontology data is 0.4.0. The domain's `ExternalMatch` gained an optional `note` and the list
  `EXTERNAL_MATCH_KINDS`: an additive change, so `@stonemind/domain` is 0.1.1, `@stonemind/ontology` 0.3.0 (new
  validator rule, new data) and `@stonemind/provider-sdk` 0.0.3 (only the pinned dependency changed).

## 45. The workspace kit's drawing: what it decides (packages/workspace, Milestone 4 step 2)

Decided in the code, where the design and the Milestone 4 plan leave it open:
- **Tiles are placed in pixels from the model's geometry** (`rects`), not by nested CSS flex boxes, so the drawing is
  exactly what the model computes, and the model's minimum sizes (`fitRatio`) hold on screen. The element places them
  again when its size changes (`ResizeObserver`).
- **Sizes:** an 8px gap between parts (the dividers sit in it, with a hit area reaching 14px past each side for
  fingers); no tile dragged below 160 by 120 pixels; the arrow keys move a split by 2% of its space.
- **Tabs show when chosen by the arrow keys** (the ARIA pattern's automatic activation): showing a panel costs nothing,
  as its element is already built.
- **The focused tile** is the one last used by pointer or keyboard, and has a focus-coloured edge, so the player can
  see where an added panel will go.
- **No minimise button:** minimise isn't modelled (§42). Each tile has one button, maximise or restore.
- **One `tiles-change` event per change,** with the new workspace; a drag announces once, when it ends. The app keeps
  the workspace (and, from step 3, saves it).

## 46. Ontology: the general vocabulary as glossary entries (Phase 1b)

- **Format (owner's choice):** a general word that is not a concept (komi, nigiri, byo-yomi, kyu) is a `GlossaryEntry`: an
  id, a topic, an original definition, an optional note, sources, and the terms that name it. Terms stay per language;
  the entry ties komi, コミ and 덤 together. Entries carry no estimate and no edges, so they stay out of the concept graph.
  The rejected options were making them a node kind (it blurs a graph of skills) and a definition on each term (no
  grouping across languages). An entry shares the id space with every other record; `handicap` is already a style
  context factor, so the entry is `handicap-practice`.
- **Contents:** 162 entries in ten topics (rules, scoring, equipment, board, play, timing, ranks, competition, etiquette,
  proverbs), written by research agents from Sensei's Library and its three term pages. The design planned about 150.
  The same rules held as for the concepts: original definitions, only pages read, terms only from cited sources.
- **Left out on purpose:** a word a node already covers (dame, seki, ko, superko, counting during play); the 4-4 point as a
  separate entry (it is the star point); 31 entries the research wrote but the project dropped, either because they rest only on a
  one-line gloss on a term page or because the agent called them weak (for example seichi, double forfeit, the high and low
  dan, replaying a game, thanking the opponent), or because the word only judges a move without saying it is judged in its
  position (devilish move, hasty move). They can come back when a fuller source is read.
- **Pages not read:** Sensei's Library blocked the agents for several hours after about 40 requests each, so some pages were
  never read (for example Board Geography, Glicko rating, Professional rank, Blitz, How to resign). Those words rest on
  the term pages or are missing. Pages the agents read are cited; pages they could not read are not.
- **Terms the sources attest that were not entered:** 入段, 十番碁, 時間つなぎ, 指運, 長考, インストラクター (ranks and time), 悔棋, 认输,
  投降 and other Chinese words the term page marks as not specific to Go, and the kana-less Japanese 線 forms of the lines.
- **Things to review by hand:** the kana readings the agents wrote from the Japanese page's romaji (Hepburn is computed from
  them); pinyin the agents supplied where the Chinese page gives none (the proverbs, 循环赛); traditional forms the page does not
  print (the proverbs, 等級, 超時負); 빅 was removed from jigo (the Korean page glosses it as seki only); 계가 names both
  `counting` and the final count, and ダメ詰め names both `approach-move` (sense 1) and filling dame (sense 2).
- **Proverbs:** 19 entries, each noting that it is a rule of thumb judged in its position. Proverbs that are already a
  non-preferred term of a node (六死八活 and others) were left on the node.
- **Completeness findings:** an entry with no term in a language is a `glossary-gap`, pinned in the tests (ja 54, zh 95,
  ko 123; Korean again has the least). The generated glossary falls back to English for those.
- **Versions:** `glossary` is a required field of the document, which breaks code that builds an `OntologyDocument`, so
  `@stonemind/domain` is 0.2.0 and `@stonemind/ontology` 0.4.0; `@stonemind/provider-sdk` 0.0.4 takes only the pinned
  dependency. Ontology data is 0.5.0.

## 47. Workspaces in the app: what step 3 decides (apps/web, Milestone 4 step 3)

Decided in the code, where the design ("Workspaces", "The three bars", "Components") and the Milestone 4 plan leave it
open:
- **Play's session is one object per workspace** (`PlaySession`, `src/play/app.ts`) that owns both panels' elements,
  the goban and the game panel. They share its game directly, rather than through events between separate panels, as
  only Play has panels so far; the workspace kit moves the elements without rebuilding them. Before a game starts the
  goban shows an empty board of the size chosen.
- **A workspace is named from its game:** "You vs" the engine's name, or "New game" before one starts. Two games
  against the same engine have the same name; their numbers tell them apart.
- **The workspaces lie side by side in a strip** that scrolls sideways and snaps to each. The one most in view is the
  current one; the others are `inert`. The strip shows no scrollbar: the cards and keys 1 to 9 move between them, and a
  touchpad or finger scrolls.
- **Keys 1 to 9** switch only when no singleton app is open, no modifier key is held, and the key isn't typed into a
  field.
- **Opening Play hides the bars,** so the new workspace has the screen; closing the last workspace shows the Apps bar
  again, as at startup. **New workspace** on the Workspaces bar opens the Apps bar, where the goban types are.
- **Closing asks first only for a game in progress** (not over), in the workspace's own card: "Close" or "Keep it".
  A workspace with no game, or a finished one, closes at once.
- **Saved state is one file,** `/settings/workspaces.json`: each workspace's layout state (the kit's JSON) and its goban
  type's own data, and which workspace was showing. Play's data is its game (the setup and the moves, played again
  through the history kit when read, so a saved game is checked by the same rules), its new-game choices, the engine's
  id and name, when the game started, the dead stones marked, and where the record was saved. The file is written at
  most every 200 ms after a change, only when it would differ, and once more when the page is hidden. A workspace that
  can't be read is left out and named on the Workspaces bar; the rest come back.
- **A restored game whose engine isn't running waits:** it says so, offers Engines, and goes on when the engine runs.
- **Presets are taken from the device profile when a workspace opens.** Moving open workspaces to another profile's
  preset as the window changes is step 4, with the profile settings (done: §48). Play's starting presets: "Play" (the goban with
  the game panel to its right, the goban 66% of the width on Desktop and 60% on Tablet) and "Game below" (70% above);
  on Mobile one tile with the goban and game tabs. Presets files the player saves (step 4's editor) are read if present,
  with the starting presets for any goban type they lack.
- **Engines' "which workspace uses which"** (§24): the engine host knows tabs, not workspaces, so each engine's tab
  lists this tab's own workspaces that play it ("Workspaces in this tab using it"); other tabs' work stays under "Tabs
  sending work".
- **The frame's device profile is the kit's `profileFor`,** at the frame's widths (760 and 1180, the kit's defaults),
  as §42 planned.

## 48. Device profiles and the preset editor: what step 4 decides (apps/web, Milestone 4 step 4)

Decided in the code, where the design ("Device profiles", "Tiling") and the Milestone 4 plan leave it open:
- **Each workspace keeps a layout for each profile it is shown in.** When the profile changes, its layout for the old
  profile is kept, and it takes its layout for the new one if it has one, else the new profile's preset with the same
  id, else that profile's default. So splits dragged on Desktop survive a trip through Tablet width. These layouts are
  saved with the workspace.
- **The widths are player settings** in Settings (Tablet from, Desktop from), whole pixels from 320 to 3840, Tablet
  below Desktop; kept in `localStorage` with theme and backdrop (§17). The menu bar's own modes stay at 760 and 1180:
  they are about the menu bar fitting, whatever the profile.
- **The editor's diagram is the workspace kit's `<sm-tiles>`,** holding a label for each panel, so a preset's splits
  are dragged and its tabs chosen just as in a workspace; the tile last used is the one the tools act on. Maximising a
  tile there is only a look, and isn't saved.
- **A panel is in one tile only, so the tools move panels:** "Split right/below with" a panel already elsewhere moves
  it to the new part; "Add as a tab" moves it from its tile. A tile's only panel can't be split off from it. On Mobile
  there are no split tools (a mobile preset is one tile); its tabs' order changes by removing and adding a panel.
- **Every edit is saved at once** to the profile's presets file. A new preset is a copy of the chosen one, named
  "Preset 1" and so on. Deleting asks first; a goban type keeps at least one preset. Open workspaces keep their layouts
  when a preset changes or goes; Reset splits is disabled for a workspace whose preset was deleted.
- **Import asks before replacing,** naming the profiles in the file; profiles the file doesn't have are left alone,
  and a goban type the file has no preset for keeps its starting presets. Export is every profile in one file,
  "StoneMind-layouts.json", with no space: Playwright's WebKit saved "StoneMind layouts.json" as
  "StoneMind_layouts.json" (seen in CI), so a name with a space wouldn't be the same in every browser.
- **Import keeps one file input for the app's life,** read on `change` alone: the file kit's `pickFiles` settles on the
  first of `change` and `cancel`, and Firefox under Playwright fires `cancel` and then `change` for one pick.


## 49. The game session: what step 1 decides (packages/session, Milestone 5 step 1)

Decided in the code, where the design ("Components") and the Milestone 5 plan leave it open:
- **The session is its own package,** `@stonemind/session`, with no DOM, as the Milestone 3 plan said Play's logic
  would move once Review needed it. Play's own game logic (`apps/web/src/play/game.ts`) stays where it is: the session
  holds a game tree, not a game against an engine.
- **The tree stays the SGF kit's plain JSON; an edit makes a new tree,** copying the edited node and the nodes above
  it and sharing the rest. Positions already read stay with the nodes they belong to, unless the edit changes a
  property a position depends on (`SZ`, `RU`, `B`, `W`, `AB`, `AW`, `AE`, `PL`), when every position is read again.
  Node ids are the tree kit's, so they hold until the next `tree` event.
- **Positions are read a node at a time** from the parent's history. For this the history kit gained `sgfStart` and
  `readSgfNode`, the two halves of `readSgfLine`, which now uses them; the session's tests check every node of three
  sample files against `readSgfLine`. Reading stays tolerant, as for a record; a move the player adds is checked by
  the rules (`History.play`), so a move a record holds can be shown even if the rules wouldn't take it now.
- **Rules the rules kit doesn't know are read as Japanese,** with `assumedRules` set, as Files' preview does (§31).
- **A move played where the node shown already has it as a child shows that child;** otherwise it is a new last
  child, so a new move never displaces the record's own line. "Make main line" moves each node on the path to first
  place among its siblings.
- **A session's JSON is its tree as SGF text,** the node shown by route, and whether it has unsaved edits: compact,
  and read back by the SGF kit, which keeps every property.
- **Play adds to its session; it never replaces what is there** (the owner: "Wiping is not acceptable. Append. Don't
  wipe", 2026-12-01). After each change, the root's game information and result are set from the record, and each of
  the game's moves not yet in the session is played along the game's own line, first among its siblings, so the game
  stays the main line. Comments and variations the panels add stay. The session is saved with the workspace, and Save
  to Files writes it, so they reach the file too. A new game in the workspace starts a new session tree; if the panels
  added anything not yet saved to Files, New game asks first: "Save this game's notes and variations to Files before
  starting a new game?", with Save to Files, Don't save and Cancel (the owner's decisions, 2026-12-01). Whether there is anything is Play's own flag, set by a change to the
  session that Play didn't make, cleared by Save, and saved with the workspace.
- **Holding analysis back is the session's `holdAnalysis`,** so the analysis and territory panels need only the
  session. Play sets it while its game goes on, unless `ANALYSIS_DURING_GAME` (false in this first version: the
  owner's decision of 2026-12-01) says otherwise; an optional setting can later set that one place.

## 50. Review and the player's keys: what step 2 decides (apps/web, Milestone 5 step 2)

Decided by the owner while it was built (2026-12-01): Shift and the arrows move through the game tree, so the arrows
alone stay with the board, which moves its cursor with them to place a stone by keyboard; and the player can set their
own keys in Settings. Decided in the code, where the design and the Milestone 5 plan leave it open:
- **Which game of a file:** an SGF file can hold several games; Review opens the first, as Files' preview shows it.
  Save replaces that one and keeps the others.
- **Save writes the file in place, in UTF-8.** A root that names a character set (`CA[]`) names UTF-8 then, since the
  file was read in the one it named. Save doesn't check whether the file changed since the game was opened: in this
  browser only Files changes files, and it does so only when the player asks.
- **Review on the Apps bar** opens a Review workspace whose game panel lists Files' games (not problems) to choose from,
  with Open Files when there are none. A file Files hasn't catalogued yet is worked out as Files would, without
  writing Files' catalog.
- **The goban doesn't send a move onto a stone,** so of the moves the rules refuse, Review says why only for ko,
  superko and suicide (with `play/words.ts`' words).
- **Closing a Review workspace asks first** while it has changes not saved to its file, as closing a game in progress
  does. The desk now takes each type's session through one shape (its panels, name, engine, why closing asks, its JSON,
  its keys), so Play and Review sit side by side.
- **Review has no engine yet;** the Layouts bar shows no engine for it until the analysis panel (step 6).
- **Review's starting presets** are Play's shapes: "Review" (the goban with the game panel beside it) and "Game below";
  one tile of tabs on Mobile. The Layouts app chooses between Play's and Review's presets.
- **The player's keys** (`src/frame/keys.ts`): for now, the six actions that move through a game. A key is its
  modifiers (Ctrl, Alt, Shift, Meta) and the key's name, from the keydown event's `key`, so it follows the keyboard's
  layout. Each action has one key or none. Refused, saying why: the digits 1 to 9 (workspaces), Tab, Escape, and the
  keys the board uses when focused (the arrows, Enter, Space); and a key another action has. Only the keys that differ
  from the standard ones are kept, in `localStorage` with the other frame settings (§17).
- **Where the keys act:** anywhere in the shown workspace, or with nothing focused; not while an app is open, not in a
  field, and not when something else used the key (the focused board's arrows). The goban kit now leaves keys with a
  modifier to the page.

## 51. Adding and closing panels: what step 3 decides (apps/web and packages/workspace, Milestone 5 step 3)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **The four optional panels** are Game tree, Analysis, Notes and Territory, in that order on the Apps bar. Territory
  had no tile, and gets one; the plan's steps 4 to 7 build what each shows. Until then each says only that it isn't
  built yet.
- **Which panels close:** the optional ones. The plan says the goban can't be closed; the game panel can't either,
  since the Apps bar has no tile to bring it back and it holds the game's own controls (New game, Save).
- **How a panel closes:** a close button in its tile's header, for the panel the tile shows, and Delete on its tab (the
  ARIA tabs pattern's optional key). A button inside each tab would put a button inside a `tab` element, which the
  pattern doesn't allow. The kit closes only panels the app registers as closable, and says which panel closed in
  its `tiles-change` event.
- **Where an added panel goes:** a tab of the focused tile (the kit's `addPanel`, as the design says), the tile the
  player last used. A new Play or Review workspace starts with the game panel's tile focused, so an added panel joins
  the game panel rather than covering the board. A panel already in the workspace is shown, and its tab takes the
  focus.
- **With no workspace,** the panels' tiles are `aria-disabled`, so they can still be reached by keyboard, and a note
  they name in `aria-describedby` says why: panels join the workspace shown.
- **Each device profile's layout keeps its own panels.** A panel added while the workspace is laid out for one
  profile isn't in its layout for another profile it has already been shown in. A profile it hasn't been shown in
  takes the preset, with the added panels as tabs of its last tile (the kit's `usePreset`).
- **The Layouts app offers the optional panels** for any preset, on any profile: a preset naming one opens with it.

## 52. The game tree: what step 4 decides (packages/tree and apps/web, Milestone 5 step 4)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **In Play the tree follows the game only.** Play's board shows the game in progress, not the session's node shown,
  so choosing a move in the tree would change nothing the player sees. The panel says so: to move through the game,
  save it to Files and open it in Review. Like the analysis during a game (the owner's decision of 2026-12-01), this
  can change when Play's board can show another move.
- **The keys, with the tree focused:** Left and Right back and forward along the line, Up and Down to the previous and
  next variation (the variations are drawn below their line, in order, so Down goes to the one below), Home to the
  start and End to the end of the line. The plan's "as on the goban" is read as plain arrows belonging to the focused
  element; the player's keys (Settings, Shift and the arrows) still work from the tree.
- **It is a listbox:** one Tab stop, each node an option named "Move 12, Black Q16, with a comment", the move shown its
  active descendant. A tree of thousands of nodes as buttons would be thousands of Tab stops.
- **Move numbers** count the moves on the node's path, read from each node's own B or W property, so a long game
  draws without reading every position. A node with no move shows no number ("After move 12, no move"). The root is a
  small square, the start.
- **The look:** a move is a small black or white stone with its number; the lines between moves are `--text-2`; a
  comment's dot and the ring's halo are `--text`, on glass, as the brand's rules allow.
- **The whole tree is drawn at once,** and again whenever the tree changes. Measured in Chromium and Firefox, a
  300-move game with three 10-move variations at each move (9301 nodes) draws in under 250 ms and moves the ring in
  2 ms, so drawing only the part in view, which the plan held in reserve, isn't needed.

## 53. Notes: what step 5 decides (apps/web, Milestone 5 step 5)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **When typed notes are written** into the node's comment: 400 ms after typing stops, and at once when the text area
  loses focus, when Read is chosen, when another move is shown and when Notes is closed. Until then they are held with
  the node's route in the tree (child places from the start), which a move added meanwhile, such as Play's opponent's,
  leaves as it is. Notes of only spaces remove the comment.
- **The Markdown subset:** headings with one to three `#`, paragraphs, lists (`-` or `*`, and `1.`), bold (`**`) and
  italic (`*` or `_`). Anything else is shown as plain text. A paragraph keeps its line breaks, since comments other
  Go programs write are plain text whose lines mean something. The headings are drawn a level below the panel's own.
- **Board points:** a column letter A to Z without I, then a row number, on the board shown: Q16 on a 9×9 board is
  text. Lower case, and a name inside a word (A1C), are text.
- **"The current board point"** that the toolbar inserts is the point of the move shown. The goban's keyboard cursor
  is its own and lasts only while the board has focus, which it loses when the toolbar is used. The button names the
  point ("Insert Q16"), and is off on a pass or a node without a move.
- **A chip marks its point** on the goban with a circle, one point at a time. Pressing it again, showing another move,
  choosing Edit or closing Notes clears the mark. The chip shows it is pressed.
- **Notes in Play** can be written during a game and after it ends: Play keeps what the panels add, and New game asks
  first (the owner's decision of 2026-12-01). Before a game starts, and after New game, Play gives the panels no game
  session, since starting a game replaces what the session holds, and notes written then would be lost.
- **Review's game panel still shows the comment** as plain text, for a player who hasn't added Notes.

Decided since (2026-12-01, the owner): what the app does on its own never covers the board; an added panel gets an area
of its own, and the player arranges panels as they like (Interface Design, "Tiling and layout presets"; §54).

## 54. Arranging panels: what step 5b decides (packages/workspace and apps/web, Milestone 5 step 5b)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **Where an added panel goes:** below the tile the player used last, taking half of it. If that tile holds the goban,
  the nearest other tile is used: the first, in reading order, on the other side of the closest split around the
  goban's tile. With no other tile, the goban's tile is split to the right, so the board still shows. The new tile
  takes the focus, so the next panel added goes below it.
- **On a phone** the workspace is one tile (a mobile preset must be), so an added panel is a tab there, as before.
- **The kit holds no Go knowledge:** the app names the panels to keep clear (`keepClear: ['goban']`).
- **Dragging a tab:** it starts after the pointer moves 6 pixels, so a click still shows the tab. Dropped on another
  tile's header, it joins that tile. Dropped on a tile's panel, it gets a tile of its own beside it: to the right if
  the pointer is further across the tile than down it, otherwise below. A panel alone in its tile can't be dropped
  on its own tile. The tile it would go to is marked while it is dragged.
- **The Move menu by keyboard:** each tile's Move button, or the context-menu key or Shift+F10 on a tab (the usual
  keys for a context menu). It offers a tile of its own to the right or below (when its tile has other panels), and
  joining each other tile. To put a panel beside another tile from the keyboard, join that tile, then take a tile of
  its own. Escape closes it, back on the button.
- **The goban can be moved and grouped** like any panel, as the owner asked for flexibility; only what the app does on
  its own keeps clear of it.
- **Save as preset** is on the Layouts bar, beside Reset splits, since it saves the shown workspace. The new preset is
  named "Preset 1" and so on (as the Layouts app's New preset names them), and the workspace follows it.

## 55. The analysis panel: what step 6 decides (apps/web, Milestone 5 step 6)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **The live search** reports every half second, and stops at 10,000 visits unless the node shown changes or the panel
  can't be seen first. Its win rates and score leads are for the side to move (KataGo's `SIDETOMOVE`), as a player
  reads candidates.
- **The candidates:** the list shows the first ten in KataGo's order. The goban shows the first five that are points,
  each with its win rate as a whole percentage.
- **"Can't be seen"** is when no part of the panel is on screen: closed, behind another tab of its tile, or in a
  workspace not shown. The search starts again when it can be seen.
- **The full review** asks for 100 visits for each position of the main line, from the start (or the last setup on
  the way) to its end, in one query. Its scores are Black's (KataGo's `BLACK`), so the graph reads one way for the
  whole game. It can be stopped, and what was analysed stays. The results are kept in memory for the visit, with the
  game's session; they aren't saved, and a changed main line asks for a new review.
- **Komi** comes from the file's `KM`. Without one, the query has none, and KataGo uses its default for the rules.
- **Review's engine:** the one chosen on the Layouts bar, kept with the workspace; until one is chosen, the first one
  running. A chosen engine that stops stays chosen, and the panel says it isn't running.
- **In Play** the graph shows the game but doesn't move through it, as the game tree doesn't: Play's board follows
  the game only.

## 56. The territory panel: what step 7 decides (apps/web, Milestone 5 step 7)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **The estimate** is one search of the move shown, at 100 visits (as Play's count asks for), with ownership. It
  shows KataGo's score lead as words ("Black leads by 3.5 points"), and its ownership on the goban.
- **A finished game** is the end of a line whose last two moves are passes, or the end of the main line of a game
  whose record says it was won on points (`RE`). A game won by resignation or time isn't counted. As in Play, the
  position is searched from before the passes.
- **The dead stones** start as those the engine's ownership suggests, by Play's rule. In Review the player changes
  them by choosing a stone on the goban, which marks or unmarks its whole group; the board doesn't play while it
  counts. They aren't saved: the count is worked out again when the game's end is shown again.
- **The board shows the count** of a finished game (who owns each point after the dead stones come off), not the
  estimate, so it agrees with the numbers, as Play's does.
- **Komi** comes from the file's `KM`. If it gives none, none is counted, and the panel says so. The record's own
  result is shown beside the count.
- **In Play** the panel gives the estimate only, and draws it only while Play isn't marking dead stones: Play counts
  the game in its game panel, with the dead stones the player marks there.

## 57. A panel in a tab of its own: what step 8 decides (apps/web, Milestone 5 step 8)

Decided in the code, where the design and the Milestone 5 plan leave it open:
- **Which panels:** the optional ones (game tree, notes, analysis, territory). The goban and the game panel stay in
  their workspace: they are the workspace's game itself (Play's game against its engine, Review's file and Save).
  **For the owner:** whether the goban should open in a tab of its own too (a second board on another screen).
- **Where it's offered:** "Open in a new tab" in the panel's Move menu (its tile's Move button, or Shift+F10 on its
  tab), after the moves. The workspace kit's `setPanel` takes the app's actions for that menu.
- **Its place in the workspace:** the panel's tab stays where the player arranged it, showing a note ("Notes is open in
  a tab of its own") with a button to bring it back, so the layout doesn't change and survives a reload. Closing the
  browser tab brings the panel back to that place; bringing it back from the note closes the browser tab (or, where
  the browser won't let a page close itself, says so); closing the note closes the panel, and its tab says so.
- **The workspace's goban** shows what the panel in the tab draws (the analysis's moves, the territory, a note's
  point), and a stone chosen there for the territory's count goes to the tab.
- **Kept in step** by the whole game, as the session kit's JSON (`toJSON`, `adopt`), after every change in either tab.
  An edit made in two tabs at the same moment: the one the workspace takes last wins. Edits made in a panel's tab
  while StoneMind's tab is closed or reloading are lost: when it is back, its saved state stands.
- **The analysis in a tab** is the tab's own: a full review run there stays there, and the workspace's analysis
  panel, when it comes back, doesn't have it.
- **Which StoneMind tab** a panel's tab follows: the one that opened it, by an id kept in that tab's
  `sessionStorage`, so it survives a reload. A duplicated StoneMind tab copies that id; then both would answer.

## 58. Reading problems: what step 2 decides (packages/sgf and apps/web, Milestone 6 step 2)

Decided in the code, where the Milestone 6 plan and `docs/reports/problem-sources.md` leave it open:
- **A whole file, not one root:** `readProblems(trees)` gives every problem in a file, with which game tree it's in and
  where in it (`[]` for the root, `[i]` for the root's child), so a set in one file and several files read the same.
- **A set of problems in one file** is a root that sets up no stones, each of whose children does (at least one). A
  root with one child that doesn't is not a set. `sgfKind` uses the same rule, after players, results and the root's
  own stones. Files reads only a file's first node, so when that node names no players or result and sets up no
  stones, it reads the whole file to look at the children; if the rest can't be read, the root alone decides.
- **The convention is worked out for each problem,** from its answers' comments: `RIGHT` (as a word, in capitals) wins
  over a comment starting "Correct" (any case; "Incorrect" doesn't count). No moves is no answers; moves with neither
  mark can't be read, and every move is marked unknown rather than guessed.
- **A node solves the problem where its comment carries the mark,** even if moves follow it. A node is on a right line
  if it solves or a node after it does; every other node is wrong, whoever moves last (24 of the 337 unmarked lines in
  the GoGameGuru problems read end with the solver's own move).
- **goproblems.com's other markers:** `NOTTHIS` and `FORCE` are taken out of comments with `RIGHT`, and need nothing
  else: a `NOTTHIS` line isn't marked right, so it's wrong, and a move the file has no answer for is wrong in every
  problem (the owner's decision, 2026-12-02), which is what `FORCE` asks.
- **Who plays:** `PL`, else the first move in the answers, else the comment ("Black to play", "white to live", and
  other "to …" goals); absent if none says.
- **The position** is the setup (`AB`, `AW`, `AE`) of the problem's node and every node above it, on the root's board
  size (19×19 if `SZ` is absent or can't be read). Setup in an answer node is part of the answers, not the position.
- **Comments are given decoded and trimmed,** markers taken out, absent when empty.

Interim: `packages/sgf/src/problem.ts`, `packages/sgf/src/kind.ts`, `apps/web/src/files/kinds.ts`.

## 59. A problem being solved: what step 3 decides (packages/session, Milestone 6 step 3)

Decided in the code, where the Milestone 6 plan and the design leave it open:
- **Where it lives:** in the session kit, beside the game session it builds on, not in a kit of its own.
- **Two trees:** the file's answers stay hidden; the player's tries are a game session of their own, whose root is the
  problem's position (its stones, who plays as `PL`, the goal as its comment). The goban and every panel show the
  tries as they would a game, so each try is a line in the game tree, and tries that start alike share their moves.
- **The state follows the node shown,** worked out from its moves through the answers, so going back in the game tree
  and playing on is judged as a fresh try from there.
- **The file's reply** is its first in the file's order. Several replies to one move are kept for Solution and the game
  tree, not chosen between.
- **A line's end:** solved where the mark is; failed where a line ends without one, whoever moved last. A move after a
  line has ended is refused (`ended`), so a finished try isn't logged twice: the player goes back, or uses Try again.
- **A file with no answers, or answers that can't be read:** played freely, never judged or logged; Hint and Solution
  give nothing. A reply in an unreadable file isn't played, since which moves it answers can't be trusted.
- **Hint** is the area one point each side of the first right first move in the file's order, and is noted in the
  try's log entry; it says nothing about the second move.
- **Solution** plays the first right move at each step, from the node shown if a right answer can still be reached,
  else from the start, and is logged as `shown`.
- **The log** has each try that ended: its moves, `solved`, `failed` or `shown`, and whether a hint was taken.
- **The region:** the stones and every answer move, two points more on each side, taken to the board's edge where it
  comes within two points of it; the whole board if there's nothing to hold.

Interim: `packages/session/src/problem.ts`.

## 60. The Problems workspace: what step 4 decides (apps/web, Milestone 6 step 4)

Decided in the code, where the Milestone 6 plan and the design leave it open:
- **A folder's set** is every problem file in it and in its folders, ordered by path, and each file's problems in the
  file's order. Problems on the Apps bar lists Files' problem files and every folder that holds one.
- **A file Files calls a problem but whose problems can't be read** (it sets up no stones) isn't in a folder's set;
  opened on its own, it says so.
- **The problem panel's tab is named "Problem";** in the Layouts app it is still the goban type's own panel, `game`.
- **The headline says nothing of right or wrong while a line goes on** ("Your move."), since a wrong line may run on
  before it fails; "Solved." and "Wrong." come at a line's end, with an icon and the file's comment.
- **The file's comments only:** the panel shows the comment of the answer the try has reached; the player's own notes on
  their tries are the notes panel's.
- **Hint** is offered at the start of a try, marks the empty points of its area on the board with squares, and is
  cleared when the try ends or another starts.
- **Moving to another problem** starts it afresh: the tries kept are the problem shown's. Keeping each problem's tries
  and progress through the set is step 5.
- **Starting presets:** desktop and tablet put the goban beside a column with the problem panel above (about two
  thirds) and a tile with the game tree and notes as tabs below; "Problem below" puts that column under the board;
  mobile is one tile with the goban and the problem panel as tabs.
- **The other panels** work as in Review, on the tries: the tree chooses a try's move, and analysis and territory can
  be added. Using the engine on a problem is the player's choice.

Interim: `apps/web/src/problems/`, `apps/web/src/workspaces/presets.ts`, `apps/web/src/files/view.ts`.

## 61. Progress through problem sets: what step 5 decides (apps/web, Milestone 6 step 5)

Decided in the code, where the Milestone 6 plan leaves it open (where it is kept was the owner's decision, 2026-12-02:
a JSON file in the settings folder):
- **The file:** `/settings/problems-progress.json`, beside the workspaces. It holds each problem's tries, and how many
  problems each file read holds.
- **A problem is known by its file, game tree and place** (`/set/a.sgf#0/4`), not by its set, so its progress is the
  same in a folder's set and in its file's. Renaming or moving the file in Files leaves its progress behind, under the
  old path.
- **Status:** solved once a try solved it; a solution shown doesn't count. Not solved yet with tries but none solved;
  not tried with none. A file with no answers is never judged, so its problems stay "not tried".
- **The log a problem shows is all its tries,** from every visit and set. Moving to another problem and back shows them
  again; the tries' game tree, though, starts afresh.
- **Next problem** goes to the next problem not yet solved, going round to the start; with every other one solved, to
  the next in order. Previous problem is simply the one before.
- **Two tabs:** each change reads the file, sets one problem's tries and writes it back under one Web Lock, so changes
  to different problems both stay. Two tabs on the same problem at once: the last try logged wins.
- **Files** shows a problem file's progress in its details ("3 of 5 solved"), from the count kept when Problems last
  read the file; before that, how many are solved, or "Not tried in Problems".

Interim: `apps/web/src/problems/progress.ts`, `apps/web/src/problems/app.ts`, `apps/web/src/files/view.ts`.

## 62. Which Node runs the project (the owner's decision, 2026-12-02)

Node 26: `.nvmrc` (which CI and the Pages deploy read) and every package's `engines` (`>=26`). Until now it was Node 22,
a default set when the monorepo began without being asked for. CI on Node 22 and development on Node 26 had drifted
apart: a test relying on `navigator.locks`, which Node 22 lacks, passed locally and failed in CI (#199). Code that was
written around Node 22's gaps (`Float16Array` in `engine-webgpu/src/gpu/f16.ts`; the fallback without Web Locks in
`apps/web/src/problems/progress.ts`) stays: it works on Node 26 too. Node 20 stays ruled out.

## 63. The starter set of problems: what step 6 decides (packages/problems-gogameguru, apps/web, Milestone 6 step 6)

The owner decided (2026-12-02) that the set is Go Game Guru's Weekly Go Problems, all 420, in a package of its own
under its own licence (CC BY-NC-SA 4.0), copied into Files when the player asks. Decided in the code:
- **Two files changed so every problem reads,** listed in the package's README as the licence asks:
  `ggg-intermediate-50` had a stray `)` after its game tree, which the SGF kit refuses; `ggg-intermediate-138` had an
  SGF editor's default player names (`PW[White]PB[Black]`), which made Files call it a game. The SGF kit is unchanged:
  ignoring default names would turn handicap games saved without names into problems. A player who imports Go Game
  Guru's own files meets the same two.
- **Left out:** the repository's EPS diagrams, template and scripts, and its two problems in `other/`, which aren't in
  the graded set.
- **The site serves the set as one file** (`starter/gogameguru.json`, 547 KB), fetched only when the player adds it, with
  the licence beside it. The site's unlisted preview on GitHub Pages serves it too, which the licence allows with
  credit.
- **The copy in Files:** a folder "GoGameGuru problems" with "1 Easy", "2 Intermediate" and "3 Hard" (numbered so the
  whole folder goes from easy to hard), and a README.txt with the credit, source, licence and changes, so they travel
  with the copy. Adding it again writes only the files missing; the player's changes stay.
- **Where it's offered:** Problems' chooser, with the credit and a link to the licence, while the folder isn't in Files;
  Files' File menu ("Add the starter problems") always. After adding from Problems, the whole set opens. About names the
  set's licence.
- **A set's files are in order of number,** not of letters (ggg-easy-9 before ggg-easy-10), and the chooser lists every
  folder that holds problem files at any depth, so a folder of folders can be chosen.
- **Many files added at once** refresh Files and the chooser a few times, not once a file: a change during a refresh
  queues one more. Files then says what an import or the starter set added only once the list shows those files, since
  a refresh under way when they were written may draw before them.

Interim: `packages/problems-gogameguru/`, `apps/web/src/problems/starter.ts`, `apps/web/src/files/coalesce.ts`.

## 64. KataGo's human network in the browser engine: what step 4 decides (packages/engine-webgpu, Milestone 7 step 4)

The owner decided (2026-12-02) that the browser engine runs the human network beside the main one and on its own, as
native KataGo does (`docs/StoneMind-App-Build-Plan-M7.md`). Where native's behaviour doesn't carry over, decided in the
code:
- **A query without a profile, when the only network needs one,** is refused with native's message ("SGFMetadata is
  required for … but was not initialized"), in an error for the query's `overrideSettings` field, where the profile
  belongs. Native stops with a fatal error instead, which would end every other query in a page.
- **Native's startup warnings** (a profile no network uses; a human network with no profile in the config; a second
  network that takes no profile) are in the engine's `startupWarnings`, with native's text, since there's no error
  output to print them to.
- **The human network keeps its own evaluation cache and its own random symmetries,** as each of native's evaluators
  does, so adding it leaves the main network's searches exactly as they were.

Interim: `packages/engine-webgpu/src/engine/analysis-engine.ts`, `packages/engine-webgpu/src/search/search.ts`.

## 65. The human network in Files and Engines: what step 7 decides (apps/web, Milestone 7 step 7)

Decided in the code, where the plan (`docs/StoneMind-App-Build-Plan-M7.md`, step 7) leaves it open:
- **A human network is told by its header:** model version 15 or later, and the metadata encoder's version (the
  header's twelfth token) above 0, as KataGo's `requiresSGFMetadata`. The file's name isn't used.
- **The human network beside the main one runs on the same GPU, with the same batch size** (as large as the search
  threads, at most `nnMaxBatchSize`), as native KataGo builds both from one config.
- **The Performance section's network counters are the main network's**, as before; the human network's calls aren't
  counted in them.
- **Engines offers only human networks** for the place beside the weights, and the engine refuses a file there that
  takes no rank profile, before building anything on the GPU.

Interim: `apps/web/src/files/weights.ts`, `apps/web/src/engines/host-worker.ts`, `apps/web/src/engines/workspace.ts`.

## 66. Several symmetries at the root: what step 8 decides (packages/engine-webgpu, Milestone 7 step 8)

Decided in the code, where the plan (`docs/StoneMind-App-Build-Plan-M7.md`, step 8) leaves it open:
- **On a board that isn't square, at most 4 symmetries are averaged.** KataGo draws from all 8 on any board, because it
  evaluates every board inside one square buffer, where the 4 that swap the axes still fit. The browser engine
  evaluates a board at its own size, so it has only the 4 that keep the board's shape, as its single evaluations
  already do. `rootNumSymmetriesToSample` above 4 means 4 there. On square boards, the engine does as KataGo does.
- **With fewer than all the symmetries, which ones are drawn is chance**, from the search's own random numbers; KataGo
  draws from its search thread's. The cases against native use all 8, where the draw doesn't matter to within rounding.
- **KataGo's thinking delay** (`delayMoveScale`, `delayMoveMax` in its example) is for part 2 to record: Play won't
  wait on a clock.

Interim: `packages/engine-webgpu/src/search/search.ts` (`#prepareRoot`, `#evaluateAveraged`, `averageEvaluations`).

## 67. Play against a chosen rank: what step 8 decides (apps/web, Milestone 7 step 8)

Decided in the code, where the plan (`docs/StoneMind-App-Build-Plan-M7.md`, step 8) leaves it open:
- **The draw is made in Play, from the analysis reply.** The engine contract has no `genmove`, so Play rebuilds
  KataGo's `getChosenMoveLoc` from the reply's play-selection values, utilities and human policy, with the settings of
  KataGo's example (`gtp_human5k_example.cfg`). The query carries the example's search settings; the draw's own
  (`humanSLChosenMove*`, `chosenMoveTemperature*`) aren't sent, and the engine isn't asked to support them.
- **Checked against KataGo's own draws.** `apps/web/test/fixtures/katago-rank.json` holds native KataGo's analysis
  reply for three positions and how often its GTP played each move from them in 4,000 `genmove`s. The node tests
  compare Play's chances with those counts. KataGo's code gives no way to read its chances directly, and its random
  numbers aren't ported, so the check is of how often, not of one seed.
- **Mirror-image moves are worked out in Play.** KataGo's root keeps one of each set of mirror-image points in a
  symmetric position, and the reply lists only those of the moves it searched. Play works out the rest itself
  (`symmetryDuplicates`, KataGo's `markDuplicateMoveLocs`).
- **`ignorePreRootHistory` is sent as false**, as the example has it. The analysis engine otherwise hides the moves
  before the position from the networks.
- **Where the analysis engine's defaults differ from GTP's and the example sets nothing, they stay the analysis
  engine's** (`conservativePass`), as in a game against KataGo.
- **No thinking delay.** KataGo's example waits before it answers (`delayMoveScale`, `delayMoveMax`), so its moves
  take a human time. Play answers when the search ends.
- **Resigning** follows the example: a win/loss value under -0.99 on 20 of its turns in a row, behind by 40 points or
  more, and not before 0.4 moves for each point of the board.
- **The dead stones at the end** are still found by KataGo's own search, without the rank.
- **A rank needs a human network beside the engine's own.** An engine whose only network is the human one isn't
  offered for a rank: Play draws from the reply's `humanPolicy`, which the browser engine gives only with a second,
  human network (`rootHumanPolicy`), and the example's search uses both networks.
- **The record** names the rank in the engine's name ("Browser engine as a 5 kyu player") and as SGF's rank property
  (`BR` or `WR`, such as `5k`).
- **Chance:** the draw uses the browser's `Math.random`; the tests pass their own.

Interim: `apps/web/src/play/rank.ts`, `game.ts` (`engineQuery`, `engineReply`), `resign.ts` (`ResignSettings`).

## 68. A rank's moves in the analysis panel: what step 9 decides (apps/web, Milestone 7 step 9)

Decided in the code, where the plan (`docs/StoneMind-App-Build-Plan-M7.md`, step 9) leaves it open:
- **Where it is offered:** in the analysis panel, only while the workspace's engine is running with a human network
  beside its own. An engine whose only network is the human one isn't offered it, as in Play (§67).
- **What is asked** (the owner's decision, 2026-12-04): a query of its own for the node shown, beside the live search:
  the rank (`humanSLProfile`), the policy, no search (`maxVisits: 1`), and the moves before the position shown to the
  networks (`ignorePreRootHistory: false`), as KataGo's documentation says for a rank's moves. The live search isn't
  changed by a rank being chosen, so the candidates are the engine's own, with the earlier moves hidden as before.
  As first built, the live search itself named the rank, and the rank's moves came without the earlier moves.
- **What is shown:** the moves the reply's `humanPolicy` gives a chance, likeliest first, up to 10, each with its
  likelihood as a percentage. They are a list under the candidates; the board keeps showing the engine's candidates.
- **The full review** doesn't ask for a rank's moves.
- **The choice** (rank and openings) is one for the browser, kept in localStorage (`stonemind.analysisRank`) until the
  materials kit exists, like the frame's settings. A panel reads it when it opens.

Interim: `apps/web/src/panels/analysis.ts`, `analysis-query.ts` (`liveQuery`, `rankMoves`), `frame/settings.ts`.

## 69. The rank likelihood source: what step 10 decides (packages/evidence-engine, Milestone 7 step 10)

Decided in the code, where the plan (`docs/StoneMind-App-Build-Plan-M7.md`, step 10) leaves it open:
- **The interface** (`RankLikelihoodSource`): a game as KataGo's analysis protocol gives a position (rules, komi, board
  size, initial stones, moves), and for the turns asked (every move without them) a row of likelihoods, one for each
  profile. Turn t is the move `moves[t]`, played from the position after t moves.
- **The profiles** are KataGo's 29 `rank_` profiles unless the caller gives others. Likelihoods between two ranks (the
  ontology plan's "interpolated") are for the evidence code that reads them.
- **The moves before each position are shown to the networks** (`ignorePreRootHistory: false`), as KataGo's
  documentation says to ask for a rank's moves (`docs/Analysis_Engine.md`, "Human-like play").
- **One evaluation of each position** (KataGo's `rootNumSymmetriesToSample` default, 1). Which way up the network sees
  the position is the engine's own setting (`nnRandomize`), so two runs can differ a little unless the engine fixes it.
- **A move the engine's rules don't allow** (KataGo's -1) has a likelihood of 0; the ontology's ε keeps it from ruling
  a rank out.
- **The engine needs the human network beside its own:** the source reads `humanPolicy`. An engine whose only network
  is the human one isn't supported yet.
- **The package depends on `@stonemind/engine` only.** The planned dependencies (domain, ontology, sgf) come with the
  parts that need them.
- **The gated test** runs the browser engine's reference forward pass with the b6 test network as the main one, since
  the likelihoods are the human network's alone.

Interim: `packages/evidence-engine/src/rank-likelihood.ts`.

## 70. The browser engine's storage precision: fp16 where the GPU has it (packages/engine-webgpu, apps/web)

Spike 0001's design called for fp16 storage where the adapter has `shader-f16`, and the spike's speed work was done and
measured on it. But `GpuNetwork`'s `precision` stayed `'f32'` by default, and the app's engine host builds its
networks with the defaults, so the app ran fp32 from its first commit (2026-11-28) and never used the fp16 kernels or
matrix hardware. Found on 2026-12-04 (`docs/spikes/results/2026-12-small-batch-baseline.md`); no document records a
choice of fp32. The owner said on 2026-12-04 to fix it.
- **`GpuNetwork`'s default precision is `'f16'` where the device has `shader-f16`, and `'f32'` elsewhere.** A caller
  that names nothing gets the fastest path measured for the device. Native KataGo's GPU backends use fp16 by default
  too.
- **Results change within KataGo's own fp16 limits**, which the GPU check tests for every fp16 variant. A search can
  rank two close moves the other way round, as native's fp16 and fp32 can.
- **The engine reports it as KataGo does:** `query_models`' `usingFP16` is the network's own precision, unless the
  caller says otherwise. The reference forward pass has no precision and reports `false`.
- **The app's engine is pinned by a test:** the web e2e starts the real engine and expects `usingFP16` to be true
  exactly where the GPU has `shader-f16`.
- **What stays fp32 by name:** the GPU check's variants that name no precision (they are held to the strict goldens),
  and the protocol check page in `apps/engine-bench`, which compares the engine's numbers with native's closely and
  has always run fp32.
- **The other options the spike tuned were checked against the app's:** the GEMM kernel, the Winograd transforms, the
  batch norm kernel, fusing, scale8, matrix hardware and calls in flight are all `GpuNetwork` defaults already, so the
  app had them. Precision was the only one left behind, and matrix hardware depends on it.

Interim: `packages/engine-webgpu/src/gpu/network.ts` (`GpuNetwork.create`), `apps/web/src/engines/host-worker.ts`.

## 71. GEMM v3's shape follows the call's batch size (packages/engine-webgpu)

The small-batch tuning plan's step for the kernels without the flag (`docs/spikes/results/2026-12-gemm-v3-by-batch.md`).
- **A call of one or two positions uses a narrower GEMM v3 tile** (`GEMM_V3_BY_BATCH`), and larger calls the default,
  as the matrix GEMM already chooses its shape by batch size (§14). Measured on the owner's laptop only: first at the
  GPU's 40 W power limit, then at the normal limit (`2026-12-normal-power.md`), where a tile half as wide again
  (64 × 32) was faster for one and two positions and replaced the first choice. The ranges didn't change.
- **A position's result doesn't depend on its call's size:** GEMM v3's shapes give the same outputs, and the GPU check
  compares a call of one position with a batched call exactly.
- **A caller that names a shape (`gemmV3Config`) gets it for every size**, so the benchmarks that compare shapes
  measure what they name.

Interim: `packages/engine-webgpu/src/gpu/kernels.ts` (`GEMM_V3_BY_BATCH`), `src/gpu/network.ts` (`#gemmKernels`).
