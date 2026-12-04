# @stonemind/evidence-engine

The StoneMind evidence engine: it turns what a player does into evidence on the Go Ontology's nodes
([docs/StoneMind-Ontology-Plan.md](../../docs/StoneMind-Ontology-Plan.md), section 6.5). So far it holds one part, the
**rank likelihood source** (Milestone 7, step 10). The rest (problem evidence, episodes, the browser score-loss
fallback) is the ontology plan's Phases 3 and 5, tracked in issue #176; no one is building them now.

## The rank likelihood source

For each move of a game and each rank, how likely a player of that rank is to play that move: P(move | position, rank).
The ontology's update for game moves reads it as L(r) = ε + (1 − ε) · P(move | position, rank r).

```ts
import { engineRankLikelihoodSource, RANK_PROFILES } from '@stonemind/evidence-engine';

const source = engineRankLikelihoodSource(engine); // any AnalysisEngine with KataGo's human network beside its own
const { profiles, turns, likelihoods } = await source.likelihoods({
  rules: 'japanese', komi: 6.5, boardXSize: 19, boardYSize: 19,
  moves: [['B', 'Q16'], ['W', 'D4']],
});
// likelihoods[t][p]: how likely a player of profiles[p] is to play moves[turns[t]]
```

- **`RankLikelihoodSource`** is the interface: `profiles`, and `likelihoods(game, { turns?, signal? })`.
- **`engineRankLikelihoodSource(engine, { profiles?, idPrefix? })`** is the source on an engine that speaks KataGo's
  Analysis Engine protocol and runs KataGo's human network (b18c384nbt-humanv0) beside its own: the browser engine, or
  native KataGo through the bridge. The same queries work on both.
- **The queries** are KataGo's protocol as it is (decided 2026-12-02): one query for each rank profile, each asking for
  every turn, with `maxVisits: 1`, `includePolicy`, and `humanSLProfile` and `ignorePreRootHistory: false` in
  `overrideSettings`. They are sent together, so an engine that evaluates waiting positions in one batch can.
- **The likelihood** of a move is the reply's `humanPolicy` value for it. A move the engine's rules don't allow has 0.
- **The profiles** are KataGo's 29 of modern games, `rank_20k` to `rank_9d` (`RANK_PROFILES`), unless others are given.
- **Errors:** a `RankLikelihoodError` says why: the engine has no human network, refused a query, or gave less than
  asked.

Not here yet: likelihoods between two ranks (the ontology plan's interpolation), and a source for an engine without
the human network (its score-loss fallback). See [docs/OPEN-QUESTIONS.md](../../docs/OPEN-QUESTIONS.md), 69.

## Depends on

`@stonemind/engine` (the `AnalysisEngine` contract and the protocol's types).

Dev only: `@stonemind/engine-webgpu`, for the gated test of the source on the browser engine.

## Used by

Nothing yet. Planned: the ontology's game-review evidence (in this package), `@stonemind/player-graph`, `apps/web`.

## Tests

```bash
npm run check -w @stonemind/evidence-engine
```

`node --test` on the built `dist/`, with a scripted engine: the queries sent and what is read from the replies.

With `STONEMIND_HUMAN_MODEL` set to `b18c384nbt-humanv0.bin.gz`'s path, one more test runs the source on the browser
engine (its reference forward pass, on the CPU: about 3 minutes) and compares the likelihoods with native KataGo's for
the same moves (`test/fixtures/katago-rank-likelihoods.json`, captured by `scripts/capture-rank-likelihoods.mjs`). It
needs `npm run fixtures -w @stonemind/engine-webgpu` for the main network. CI doesn't run it, like the engine's own
tests with that network.
