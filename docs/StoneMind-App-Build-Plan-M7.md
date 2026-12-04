# StoneMind App Build Plan: Milestone 7 (KataGo's human network)

**Status:** approved by the owner (2026-12-02), from issue #163 and the owner's answers to it; no question is open.
Each item is marked **Decided** (by the owner, with the date) or **Proposed** (by this plan, approved with it).

# Purpose

The ontology measures a player's ability on a rank scale, and their style against a typical player of the same rank
(`docs/StoneMind-Ontology-Plan.md`, D12 and D30). Both use KataGo's human network, `b18c384nbt-humanv0`: how likely a
player of a given rank is to play each move. Native KataGo, through the bridge, supports it today; the browser engine
refuses it, so a player without native KataGo gets only a weaker fallback from score loss. Issue #163 ports it to the
browser engine. This milestone does that, and builds the app's uses of it: playing against an opponent of a chosen
rank, showing what a player of a rank would play, and the ontology's rank likelihood.

# What is already decided

The owner's answers (2026-12-02), listed at the end:
- **All of #163:** the network, `humanSLProfile`, the outputs (`humanPolicy`, `humanPrior` and the root `human*` values),
  and all twelve `humanSL*` search settings, each matching native KataGo 1.18.2.
- **The human network beside the main one,** as native's `-human-model` does, **and on its own,** as native's
  `-model b18c384nbt-humanv0.bin.gz` does (KataGo's `docs/Analysis_Engine.md`, "Human SL Analysis Guide").
- **KataGo's protocol for batch use:** one standard query per rank profile, with `humanSLProfile` in
  `overrideSettings` and `maxVisits: 1`. No StoneMind extension; the same queries work on native KataGo.
- **Players import the network in Files,** as they do today's networks. The app makes no outside call for it.
- **Parity tests run here only,** like the b18 goldens: those that need the 99 MB network run when
  `STONEMIND_HUMAN_MODEL` points at it and are skipped in CI.
- **The app's parts:** Files and Engines; Play against a chosen rank; a rank's human policy in the analysis panel; and
  the ontology's rank likelihood source on the browser engine.

# What exists to build on

- **The model parser** (`packages/engine-webgpu/src/model/parse.ts`) already reads the human network: model version
  15, a metadata encoder (`metaEncoderVersion` 1, 192 input channels). It was checked on the downloaded file. Every
  compute path then refuses it: the reference forward pass, the 8-bit scaling and the WebGPU network ("models with an
  SGF metadata encoder are not supported yet").
- **The query settings** refuse all thirteen `humanSL*` keys (`UNPORTED_KEYS` in `src/search/query-settings.ts`).
  `query_models` already reports `usesHumanSLProfile`.
- **The engine contract** (`packages/engine/src/protocol.ts`) already types `humanPolicy`, `humanPrior`, the root
  `human*` values, `playSelectionValue` and `usesHumanSLProfile`.
- **The bridge** already passes `--human-model` to native KataGo.
- **Native KataGo 1.18.2** is on this machine, with its source (the version the goldens name). GTP's
  `kata-raw-human-nn` gives the human network's raw outputs, as `kata-raw-nn` does for the main network's goldens.
- **The network** is on this machine: `b18c384nbt-humanv0.bin.gz`, 99,066,230 bytes, from KataGo's release v1.15.0,
  SHA-256 `637746e44f0efe00ad1245a50aa9bbf0716efe364c43965ead97bd6835d84ab5` (downloaded 2026-12-02 with the owner's
  permission; KataGo publishes no checksum).

# What KataGo does with it (from its source, v1.18.2)

- **The rank input** (`neuralnet/sgfmetadata.cpp`): a profile (`rank_20k` to `rank_9d`, modern openings; `preaz_20k`
  to `preaz_9d`, 2016 openings; `proyear_1800` to `proyear_2023`, pros of a year; and `rank_{BR}_{WR}` for two ranks)
  becomes 192 numbers: whether each player is human and ranked, their ranks as thermometers, ratedness, time control,
  board area, the date as 32 sine and cosine pairs, and the game source. A small encoder (three matrix products) adds
  them to the trunk's input, beside the global inputs.
- **In the search:** each node is evaluated by the human network too, for its policy. Six settings explore the human
  policy's moves at the root and at the player's and the opponent's nodes, with and without weight
  (`searchexplorehelpers.cpp`). Two set the exploration constant used for them. Three blend the human policy into the
  play-selection values (`searchresults.cpp`), which order the analysis's moves and which KataGo's GTP picks a move
  from.
- **The analysis output** gives each move's `playSelectionValue`, so StoneMind's Play can pick a move as KataGo's GTP
  does (with its temperatures) from an analysis, without a `genmove`.

# Steps

One pull request each. Steps 1 to 5 are the engine; step 6 measures its speed; steps 7 to 10 are the app.

## Step 1: Goldens from native KataGo (tests and data only)

**Builds**, **Proposed:** capture scripts, like the existing ones, run against native KataGo 1.18.2 (Eigen, one thread):
- the human network's raw outputs (`kata-raw-human-nn`) on the golden positions, for several profiles of each family;
- analysis queries with the human network beside the b18 network, and alone, for several profiles: `humanPolicy`,
  `humanPrior`, the root `human*` values, and each move's order, visits and play-selection value, with each `humanSL*`
  setting changed in turn.

The goldens are committed (JSON, as now). The network is not.

**Tests:** the scripts' output is read back by the next steps' tests.

**Built (2026-12-02):** `packages/engine-webgpu/scripts/capture-human-goldens.mjs`, with `scripts/native/meta-dump.cpp`,
writing three goldens from native KataGo 1.18.2 (Eigen): `human-meta.json` (the metadata inputs for 41 profile names,
from KataGo's own code, built from its source), `b18c384nbt-humanv0.json` (raw outputs for eight profiles) and
`search-human.json` (48 analyses). The main network beside the human one is the b6 test network, which keeps the
port's reference searches quick. Native gave identical answers on two runs. Found while capturing:
- the six `humanSL*ExploreProb*` settings choose the human policy at random for a share of visits, so the exact goldens
  set them to 0 or 1; values in between need a statistical check, as wide root noise has (step 5);
- native refuses a query's profile when no network uses one, and stops with a fatal error for the human network alone
  with no profile (step 4 now says so);
- `kata-raw-human-nn` takes no policy optimism; the capture sets `rootPolicyOptimism=0` instead.

## Step 2: The rank input and the reference forward pass (no GPU)

**Builds**, **Proposed:** the profile parser and the 192 metadata inputs, ported from `sgfmetadata.cpp`; the metadata
encoder in the reference forward pass. A profile KataGo refuses is refused with its message.

**Tests:** `node --test`: each profile family's 192 numbers against KataGo's; the reference pass on the human network
against step 1's raw outputs (gated on `STONEMIND_HUMAN_MODEL`); in CI, the encoder on a small hand-made model.

**Built (2026-12-02):** `parseHumanProfile` and `fillMetadataRow` in `packages/engine-webgpu/src/features/meta.ts`, and
the encoder in the reference forward pass (`NetInput.meta`). All 41 profile names give KataGo's refusal, its unset
profile, or its inputs float for float. The reference pass on `b18c384nbt-humanv0` matches native's raw outputs on all
14 golden positions for eight profiles (28 minutes on this machine). KataGo trims spaces around a `proyear_` year and
accepts a `+` sign; the port does the same.

## Step 3: The human network on WebGPU

**Builds**, **Proposed:** the metadata encoder in the WebGPU network and its 8-bit path; the engine holds two networks,
the main one and the human one, or the human one alone.

**Tests:** the GPU check compares the WebGPU human network with the reference pass and with step 1's raw outputs
(here, gated); the GPU check in CI runs the encoder on the small hand-made model.

**Built (2026-12-02):** the metadata encoder in `GpuNetwork` (its two hidden layers as matrix-vector products, the last
matrix multiply merged with the global inputs') and in scale8 (the encoder's last layer scaled, as KataGo does). On this
machine's NVIDIA GPU, every fp32 variant of the GPU check, scale8 included, matches native's raw outputs for `rank_5k` on
all 14 golden positions, and every fp16 variant is within KataGo's own fp16 limits (at most 4% of them). In CI, the GPU
check runs a hand-made encoder on the b6 network against the reference pass. The engine holding two networks moves to
step 4, where the search first uses the second.

## Step 4: The outputs, beside the main network and alone

**Builds**, **Proposed:** the engine holds two networks, the main one and the human one, or the human one alone
(moved from step 3); `humanSLProfile` accepted; each node evaluated by the human network when a profile is set;
`humanPolicy` (with `includePolicy`), `humanPrior` per move and the root `human*` values, as native gives them; the
human network as the only network. Queries that arrive together are evaluated in one batch on the GPU, so many profiles
of one position, at `maxVisits: 1`, are cheap.

**Tests:** step 1's analysis goldens, gated; node tests of the outputs' shape and of what native refuses: a query's
profile when no network uses one ("Could not set settings: WARNING: humanSLProfile is specified as config param but
model(s) don't use it", `Setup::maybeWarnHumanSLParams`), and a profile it doesn't know. With the human network alone
and no profile, native stops with a fatal error ("SGFMetadata is required … but was not initialized"); the browser
engine refuses that query instead, with the same message, and goes on.

**Built (2026-12-02):** `humanSLProfile` read as KataGo reads it; `Search` takes a second network (`HumanNetwork`) that
evaluates the root, with its own cache and symmetries, at the same time as the main network; a network with metadata
inputs gets the profile's inputs wherever it is used, the human network alone included; the analysis engine takes the
human network as `human`, reports native's human outputs, both networks in `query_models`, and native's refusals and
startup warnings (`docs/OPEN-QUESTIONS.md`, section 64). Found while comparing with native: KataGo gives a network with
metadata inputs no policy optimism (`NNEvaluator::evaluate`); with it, policies were off by up to 9e-4. On the
reference pass, the engine matches native's analyses for all 17 of step 1's queries without the human search settings
(gated, about 6 minutes). CI checks the outputs, refusals, caching and shared batches with the hand-made encoder.

## Step 5: The human search settings

**Builds**, **Proposed:** the six exploration settings, the two exploration constants and the three play-selection
settings, as KataGo reads and uses them, with its ranges; each is refused without a second, human network, with native's
message ("Provided parameter … but no human model was specified"). Nothing of `humanSL*` stays in `UNPORTED_KEYS`.

**Tests:** step 1's goldens for each setting, gated; node tests of the settings' parsing and ranges.

**Built (2026-12-02):** all eleven settings, read with KataGo's ranges and refused without a human network with native's
message; human exploration in the child selection (the human policy, its own exploration constants, weightless visits
that count toward `maxVisits` but add nothing to the parent, as KataGo counts `numPlayouts`); the human network
evaluating every node, in the same batches as the main network, when the search explores by it below the root; and the
human policy blended into the play selection values. Range messages now write doubles as KataGo does (`1e-08`, not
`1e-8`), for every setting. On the reference pass, the engine matches native's analyses for all 48 of step 1's queries
(gated, about 49 minutes). CI checks the parsing, ranges and refusals, weightless counting (against the binomial spread
for a probability of one half), where the human network evaluates, and the blend at `humanSLChosenMoveProp` 1, in about
30 seconds; a deliberate break, counting weightless visits as ordinary ones, was caught.

## Step 6: The human network's speed, against native

**Builds**, **Decided (2026-12-02):** measured after step 5, before the app's steps, so that Play's and the ontology's
designs start from real numbers. **Proposed:** on this machine (the NVIDIA GPU, the separate test Edge with and without
the WebGPU flag, as spike 0001's runs), against native KataGo 1.18.2 (CUDA) on the same work, each result with its
difference from the previous measurement and from native:
- **Evaluations per second by batch**, the human network alone (the GPU check page already reports them), against the
  b18 network on the same page, and against native. Whether native's `benchmarknn` runs a network with metadata inputs
  is not yet checked; if it doesn't, native's figure comes from its analysis engine at `maxVisits: 1`.
- **The ontology's use:** every `rank_` profile (`rank_20k` to `rank_9d`, 29 queries) of one position at `maxVisits: 1`,
  arriving together; time per position, on each of the 14 golden positions.
- **Play's use:** KataGo's `gtp_human5k_example.cfg` settings with the human network beside b18; time per move over a
  fixed game, and visits per second.
- **What the human network adds to a search:** the live search and the review (spike 0001's benchmarks) with a profile
  set and the human network beside b18, against the same without it.

The results go in `docs/spikes/results/`, like spike 0001's. **Proposed:** tuning follows where the numbers point, each
change in its own pull request with the same measurements before and after; which changes, and whether any wait until
after this milestone, the owner decides from the results.

**Tests:** none new; the GPU check and the parity tests still pass after any tuning.

**Measured (2026-12-03):** `docs/spikes/results/2026-12-human-speed.md`, with the GPU's power limit at 40 W (the owner
chose to measure as it was), so its ratios to native compare like with like and its deltas from earlier reports don't.
Per evaluation, the human network costs what b18 does, in the browser and native. The ontology's 29 profiles of a
position take 3.6–4.2 times native's time, a move of Play's human 5k settings 3.9–4.0 times, and the human network adds
22.9% to native's review and 2.6–9.6% to the browser's. The browser engine refuses `rootNumSymmetriesToSample`, which
KataGo's human 5k example sets to 2 (step 8). The benchmark code: `test/gpu/analysis-bench.js`, the page's
`runAnalysisBench`, and `scripts/native-analysis-bench.mjs`.

**Decided (2026-12-03, the owner):** step 7 next; tuning for small batches waits until after this milestone, as a plan
of its own, measured before and after each change with the GPU at its normal power limit.

## Step 7: Files and Engines

**Builds**, **Proposed:** Files recognises a human network from its first bytes (a metadata encoder), and says so. In
the Engines app, a browser engine can name a human network beside its main network, or use one alone; a native engine
reports whether its bridge was started with `--human-model`. The Engines app says when a device can't hold both
networks.

**Tests:** browser tests in all three browsers with a small hand-made human model; node tests of the recognition.

**Built:** Files reads a weights file's header to the metadata encoder's version (`readWeightsHeader`'s
`humanNetwork`), and a human network's kind and details say so. An engine definition has a human network beside its
weights; Engines offers only the human networks in Files for it, and a note says what the choice does. The host worker
builds the human network on the same GPU with the main network's batch size and gives it to the engine
(`KataGoAnalysisLines`'s `human`); where the build fails, it frees the main network and fails the start with "This GPU
can't hold both networks (…)" and the GPU's error. The engine's state says whether a human network runs beside it, alone
or not at all; for native KataGo, from `query_models` (the human network is the second model listed). The small human
model is `apps/web/test/fixtures/tiny-humanv0.txt.gz`, written by `make-tiny-human.mjs` beside it, and the browser test
runs it beside b6 in Chromium's WebGPU and checks a query with a rank gets `humanPolicy`. Not tested: the message when
the GPU can't hold both networks, as no test browser here runs out of GPU memory on demand. Decisions:
`docs/OPEN-QUESTIONS.md`, 65.

## Step 8: Play against a chosen rank

**Builds**, **Proposed:** a new game's opponent can be "KataGo" (as now) or "a player of rank R". With a rank, its
queries carry the profile and the settings of KataGo's own example (`configs/gtp_human5k_example.cfg`: the human
policy's whole weight in the move choice, passing left to KataGo, a small search), and Play picks a move from the
moves' play-selection values with KataGo's GTP temperatures, as its `getChosenMoveLoc` does. The game record names the
opponent's rank.

**Decided (2026-12-02):** the player chooses the family, `rank_` (modern openings, the default) or `preaz_` (2016
openings, as KataGo's example uses), with the rank.

**Tests:** node tests of the move choice against KataGo's (with a fixed random seed where KataGo's code allows a
check); a browser test of a game against a rank with the fake engine.

**Built, part 1 (2026-12-03):** the browser engine takes `rootNumSymmetriesToSample` (1 to 8), which KataGo's example
sets to 2 and the engine refused until now: the root evaluated in that many different symmetries, drawn as KataGo's
`averageMultipleSymmetries` draws them, and averaged, for the main network and the human one. As in KataGo, the score
centre still comes from one ordinary evaluation of the root (`computeRootValues`), not the average. Four cases against
native KataGo, with all 8 symmetries so no chance is in them: an opening and a late position with the main network, and
the human network beside it and alone. Part 2 is Play itself. See `docs/OPEN-QUESTIONS.md` §66.

**Measured (2026-12-03):** `docs/spikes/results/2026-12-root-symmetries-speed.md`, at the 40 W power limit. Two root
symmetries cost the browser 11.1–11.3% a move of Play's human 5k settings, and native 15.5%. With the example as
written, a move takes the browser 374–376 ms, 3.35–3.37 times native's 111.6 ms. With one symmetry, the browser was
2.6–3.9% slower than in step 6's report and native 17.7% slower; why isn't established.

**Built, part 2 (2026-12-04):** a new game's engine plays as KataGo, or as a player of a rank from 20 kyu to 9 dan
with modern or 2016 openings; a rank is offered only with an engine that runs a human network beside its own. The
game's queries carry the rank and the search settings of KataGo's example, and Play draws the move as KataGo's
`getChosenMoveLoc` does (`apps/web/src/play/rank.ts`): the human policy over every legal move, the pass left to the
search, mirror-image moves left out, and KataGo's temperatures. The engine resigns by the example's settings. The record
names the rank. Checked against native KataGo: its GTP's moves in 4,000 `genmove`s from each of three positions (an
empty board, a symmetric reply, the middle of a game) match Play's chances for them, for example 81.6% against 82.3%
for the likeliest opening move. A browser test plays a game against a rank with the stand-in engine, and the real
browser engine answers Play's query in Chromium. No thinking delay. See `docs/OPEN-QUESTIONS.md` §67.

**Speed, part 2:** the engine isn't changed, so a move costs what part 1 measured (374–376 ms in the browser, 3.35–3.37
times native's 111.6 ms). Play's draw adds 0.14 ms a move (2,000 draws from the middle-game fixture, under node).

## Step 9: A rank's human policy in the analysis panel

**Builds**, **Proposed:** the analysis panel can show, for a chosen rank, the moves a player of that rank would likely
play, with their likelihood, beside the engine's own candidates. Shown only when the engine has a human network.

**Tests:** browser tests in all three browsers with the fake engine.

**Built (2026-12-04):** where the workspace's engine runs a human network beside its own, the analysis panel offers
"A rank's moves": a rank from 20 kyu to 9 dan, and its openings (modern or 2016). With one chosen, the live search names
it and asks for the policy, and the panel lists the moves the human policy gives a chance, likeliest first, up to 10,
with their likelihood, under the engine's candidates. The choice is kept in this browser. The moves are listed, not
drawn on the board. See `docs/OPEN-QUESTIONS.md` §68.

**Changed (2026-12-04, the owner's decision):** the rank's moves come from a query of their own (no search, the moves
before the position shown to the networks, as KataGo's documentation says for a rank's moves), so the live search is
the same with a rank chosen as without. It costs one more evaluation by each network for each position shown.

**Speed:** the engine isn't changed. Step 6 measured what naming a rank does to the live search (2,000 visits, the
human network beside b18, at 40 W): −1.0% in the browser's visits a second and −3.0% in native's, with the browser at
about a third of native's speed either way (`docs/spikes/results/2026-12-human-speed.md`).

## Step 10: The ontology's rank likelihood on the browser engine

**Builds**, **Decided (2026-12-02):** the interface too. A new package, `@stonemind/evidence-engine` (planned in
`docs/MONOREPO.md` for the ontology plan's Phase 5), starts with the `RankLikelihoodSource` interface: P(move | position,
rank) for each move of a game and each rank profile. **Proposed:** its source on the browser engine (one query per
profile, `maxVisits: 1`), and on native KataGo through the bridge, since the same queries work on both. The rest of
Phase 5 (the browser score-loss fallback, evidence, episodes) and Phase 3's problem evidence, which the ontology plan
also puts in this package, stay with the ontology plan (handed over in issue #176; no one is building them now). MONOREPO
moves the package from planned to current.

**Tests:** node tests on a few positions against the same likelihoods from native KataGo, gated.

**Built (2026-12-04):** `packages/evidence-engine`, with `RankLikelihoodSource` and its source on an `AnalysisEngine`
(`engineRankLikelihoodSource`): one query for each profile, sent together, each asking for every turn at
`maxVisits: 1` with the policy, the rank, and the moves before each position shown to the networks
(`ignorePreRootHistory: false`, as KataGo's documentation says for a rank's moves). A move's likelihood is the reply's
`humanPolicy` value for it. Checked against native KataGo 1.18.2 (Eigen): three moves of a 19×19 game at four ranks,
on the browser engine's reference pass, agree with native's to within 0.0001 (the gated test, about 3 minutes here). KataGo's
CUDA build gives numbers that differ from the fourth decimal place, so the fixture is from Eigen, as the engine's goldens
are. The same source, run on native KataGo's analysis engine itself (its lines, not through the bridge's WebSocket),
gave the fixture's numbers exactly. MONOREPO lists the package as current. See `docs/OPEN-QUESTIONS.md` §69.

**Speed:** the engine isn't changed, and the source's work is what step 6 measured as "the ontology's use": 29 profiles
of a position at `maxVisits: 1`, sent together, take the browser 396–454 ms beside b18 and native 107.1 ms, 3.7–4.2
times native (at 40 W). Not measured again through the source.

# Not in this milestone

**Proposed:**
- The human network's score and value outputs used anywhere in the app (KataGo warns they are biased by resignations
  and timeouts).
- Two ranks against each other (`rank_{BR}_{WR}`) in Play.
- The ontology's other phases.

# Milestone 7 is done when

1. The browser engine gives the same human outputs as native KataGo 1.18.2 on the goldens, beside the main network and
   alone, with every `humanSL*` setting.
2. A player imports the human network in Files and uses it in a browser engine.
3. In Chromium, Firefox and WebKit: a game against a chosen rank, and a rank's human policy in the analysis panel.
4. The ontology's rank likelihoods come from the browser engine.
5. The human network's speed is measured against native (step 6), and the owner has decided the tuning from it.

# The owner's answers (2026-12-02)

1. **Scope: Decided,** everything in #163, the twelve search settings included.
2. **Two networks: Decided,** the human network beside the main one and on its own.
3. **Batch queries: Decided,** KataGo's protocol, one query per profile.
4. **Getting the network: Decided,** players import it in Files.
5. **Downloading it for the goldens: Decided,** yes, to this machine, never into the repository.
6. **Where the parity tests run: Decided,** here only, gated on `STONEMIND_HUMAN_MODEL`, like the b18 goldens.
7. **The app's parts: Decided,** Files and Engines, Play against a rank, a rank's policy in the analysis panel, and the
   ontology's rank likelihood source.
8. **How to go ahead: Decided,** this plan first, for the owner's approval.
9. **Play's rank family: Decided,** the player chooses `rank_` (the default) or `preaz_` (step 8).
10. **The rank likelihood source: Decided,** step 10 builds the `RankLikelihoodSource` interface too, in a new
    `evidence-engine` package (step 10).
11. **Speed: Decided,** measured after step 5, before the app's steps (step 6). The first version of this plan had no
    speed measurement; the owner added it.
