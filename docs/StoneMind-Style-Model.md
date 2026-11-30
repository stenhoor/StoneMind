# StoneMind Style Model Specification

Version: 0.2

Status: Research Draft, revised for the ontology plan (Phase 0)

---

# Purpose

The Style Model defines how StoneMind understands the unique way a player approaches Go.

Style is separate from:

- Understanding
- Strength
- Weakness
- Rank
- Goals

A player may possess the same level of understanding as another player while expressing that understanding in a very different way.

The objective of the Style Model is to understand and preserve a player's individuality while supporting growth.

Related specifications:

- `docs/StoneMind-Ontology-Design.md`: the ontology, including the `EXPRESSES`, `ENABLES` and `LEANS` edges that link concepts and archetypes to style dimensions.
- `docs/StoneMind-Heuristics-and-Inference-Engine.md`: the inference model that produces style estimates.
- `packages/domain/src/style.ts`: the exact types (`StyleDimension`, `Archetype`, `StyleContextFactor`, `StyleAssessment`, `StyleEstimate`).

---

# Guiding Principle

StoneMind does not seek to eliminate style.

StoneMind seeks to understand style.

Improve style.

Support style.

Strengthen style.

A player's style is not a flaw.

A weakness is not automatically a style.

A style is not automatically a weakness.

---

# Style Definition

Style is the set of preferences a player shows when choosing among moves of about equal value.

Style is never an error.

Style is never a strength.

A move that loses many points is not a style signal. It is evidence about ability.

A preference is recurring: one game does not make a style.

---

# Style Dimensions

StoneMind uses seven style dimensions.

Each dimension runs from -1 (the left pole) to +1 (the right pole).

The dimensions are records in the ontology document (`styleDimensions`), with ids, original descriptions, indicators and sources.

```text
territory-influence   Territory            ↔ Influence
calm-fighting         Calm                 ↔ Fighting
volatility            Low                  ↔ High
solidity-speed        Solidity (honte)     ↔ Speed
local-tenuki          Answer locally       ↔ Tenuki
orthodox-novel        Orthodox             ↔ Novel
save-trade            Save stones          ↔ Trade / sacrifice
```

Every indicator is computed only among the moves a player of that rank would realistically consider (see "Style Evidence").

---

## territory-influence: Territory ↔ Influence

Questions:

- Does the player prefer secure points now?
- Does the player prefer potential that pays later?

Indicators:

- Change in secured ownership (ownership above 0.8) against change in potential (ownership 0.3 to 0.8)
- Line height of moves in the opening
- Undercut against pincer or cap
- Early 3-3 entries
- Invasion depth

Replaces: Territorial ↔ Influence.

---

## calm-fighting: Calm ↔ Fighting

Questions:

- Does the player start contact and cuts?
- Does the player prefer to keep groups settled?

Indicators:

- Rate of contact, cutting and attaching moves
- Moves that lower the minimum ownership of the opponent's groups
- Number of unsettled groups on the board

Replaces: Aggressive ↔ Conservative.

---

## volatility: Low ↔ High

Questions:

- Does the player choose positions with wide outcomes?
- Does the player simplify?
- Does that change when ahead or behind?

Indicators:

- Score spread (KataGo `scoreStdev`) of the chosen move compared with the alternatives
- Ownership entropy after the move
- Starting or accepting a ko (ko appetite)
- The slope by score state: how volatility changes between ahead and behind, kept as its own parameter

Replaces: Risk Seeking ↔ Risk Avoiding, and Complexity ↔ Simplification.

---

## solidity-speed: Solidity (honte) ↔ Speed

Questions:

- Does the player make the solid, proper move?
- Does the player leave weaknesses to play elsewhere first?

Indicators:

- Defensive and connecting moves against tenuki
- Cutting points left behind
- Voluntary gote

Replaces: Initiative ↔ Stability.

---

## local-tenuki: Answer locally ↔ Tenuki

Questions:

- When the opponent plays, does the player answer nearby?
- Does the player turn elsewhere when both are reasonable?

Indicators:

- Fraction of replies within a set distance of the opponent's last move, counted only when both a local and a distant reply are realistic

Replaces: Local ↔ Whole Board.

---

## orthodox-novel: Orthodox ↔ Novel

Questions:

- Does the player choose the moves most players of their level would choose?
- Does the player choose unusual moves?

Indicators:

- How unlikely the chosen move is under a model of typical human play at the player's rank (−log P(move)), relative to the baseline for that rank and reference era

Replaces: none. New dimension, after Moudřík's orthodoxy measure.

---

## save-trade: Save stones ↔ Trade / sacrifice

Questions:

- Does the player rescue stones in trouble?
- Does the player give stones up for something elsewhere?

Indicators:

- Abandoning own stones without score loss
- Trades (furikawari)
- Reduction against heavy rescue

Replaces: none. New dimension.

---

## What changed from version 0.1

Removed: Tactical ↔ Strategic.

Reading and whole-board judgment are skills, not preferences.

They are measured as abilities on the `reading` and `positional-judgment` concepts.

Settled: the earlier names Complexity ↔ Simplification (Style Model), Complexity ↔ Simplicity (Ontology Design) and Complicated ↔ Simplifying (Data Model, Roadmap) all named the same idea. It is now part of `volatility`.

Merged: Risk Seeking ↔ Risk Avoiding is also part of `volatility`.

Renamed with a narrower meaning: Aggressive ↔ Conservative is now `calm-fighting`; Initiative ↔ Stability is now `solidity-speed`; Local ↔ Whole Board is now `local-tenuki`.

Added: `orthodox-novel` and `save-trade`.

The style concepts in the v0.1 ontology seed (aggression, stability and others) moved here. Concepts link to style through `EXPRESSES` and `ENABLES` edges instead.

---

# Location and Consistency

Each dimension is stored as two numbers.

- `value`: the location, from -1 (left pole) through 0 (balanced) to +1 (right pole).
- `spread`: the consistency, in the same units. How far the player's choices scatter around `value`.

Reading the two together:

```text
value near 0,  low spread    balanced: the player chooses both kinds evenly
value near ±1, low spread    a clear, consistent preference
any value,     high spread   inconsistent, or driven by context
```

A high spread is a reason to look at the context slices.

---

# Context Factors

Context factors are not dimensions.

They describe the situation a move was played in:

- Score state (ahead, even, behind)
- Game phase
- Handicap
- Colour
- Opponent strength
- Time pressure
- Reference era

Estimates are pooled across contexts, and can be shown as slices.

Example:

```text
volatility, all games:      0.1   (near balanced)
volatility, when ahead:    -0.5   "when ahead you simplify"
volatility, when behind:    0.6
```

The context factors are records in the ontology document (`contextFactors`), each with its levels.

---

# Archetypes

Archetypes are named styles derived from the dimensions.

They are labels, not the model.

Each archetype is defined by `LEANS` edges to dimensions, with a pole and a weight.

A player is described by distance to each archetype in dimension space. A player is never boxed into one.

Initial set:

```text
Cosmic / Moyo        Influence, Speed, high Volatility
Amashi / Shinogi     Territory (deep invasions), Calm
Honte classicist     Solidity, Orthodox, Calm
Fighter              Fighting, high Volatility
Trader               Trade, Novel, Speed
Balanced             all dimensions near 0, low spread
```

StoneMind names no professional players in the product.

Published expert ratings of professional styles are used only as research input when designing archetypes.

---

# Style Emergence

Style is not selected.

Style is inferred.

StoneMind observes behavior over time.

Style emerges from evidence.

---

# Style Evidence

Style evidence comes only from choices.

The problem: a move can differ from the engine's choice because the player preferred it, or because the player did not see the better move. Only the first is style.

StoneMind separates the two with a choice-or-error model.

- For each move, StoneMind compares the move with the realistic alternatives: the engine's top candidates plus the move played.
- It asks how likely the move was a deliberate choice rather than an error.
- That probability falls as the score loss grows. A move that loses little is almost certainly a choice. A move that loses a lot is probably an error.
- Each move counts toward style by that probability.
- A costly move can still be a deliberate choice. A large trade that the player makes repeatedly still counts.
- Preference is measured relative to a typical player of the player's rank. A 10k who avoids a complex fight is compared with what 10k players usually choose, not with the engine.

The typical player comes from KataGo's human-style model where it is available. Without it, StoneMind falls back to a model based on score loss, tied to the player's ability estimate.

The result can be read as "points the player is willing to pay" for a feature of a move.

The mathematical form is in `docs/StoneMind-Heuristics-and-Inference-Engine.md` ("Style Inference").

Known limit: a player who calmly avoids fights because they cannot read them, at little cost in points, is recorded as calm. That is their revealed preference. The `ENABLES` edges let coaching flag it as possibly style-limiting.

---

# Style Confidence

Each style dimension tracks, per player and optionally per context:

```yaml
StyleAssessment:
  dimensionId:
  context:          # absent: pooled over all contexts
  value:            # -1..+1
  spread:           # consistency
  confidence:       # low | moderate | high
  trend:
  evidenceCount:
  stability:        # stable | experimental | unknown
```

Example:

```yaml
dimensionId: calm-fighting

value: 0.6

spread: 0.2

confidence: moderate

trend: stable
```

Confidence is how certain StoneMind is about the location, not how strong the preference is.

The history is kept as append-only `StyleEstimate` records (location `mu`, uncertainty `sigma`, `spread`, `validAt`, `recordedAt`, `modelVersion`, `ontologyVersion`, `basedOn`). The assessment is the latest record per player, dimension and context.

---

# Stable Style

A style pattern observed consistently over long periods.

Examples:

- Three years of influence-oriented games
- Repeated preference for fighting

---

# Experimental Style

Temporary behavior.

Examples:

- Exploring new openings
- Studying territorial play

Style should not immediately shift due to experimentation.

---

# Style-Limiting Weaknesses

Definition:

A weakness that directly prevents successful expression of preferred style.

StoneMind computes these from the graph. They are not flagged by hand.

A weakness is style-limiting when:

- the player's style is confidently at one pole of a dimension;
- a concept has an `ENABLES` edge to that pole;
- the player's ability on that concept is below their overall level with probability above about 0.8;
- the evidence comes from games played in that style.

The weakness then carries a `limitsStyle` path (`StyleImpact` in `packages/domain/src/understanding.ts`): the dimension, the pole, the `ENABLES` edge and the evidence behind both ends.

Example:

Style:
Fighting (calm-fighting, right pole)

Weakness:
Life and Death (ENABLES calm-fighting, right pole)

Impact:
Attacks frequently fail.

Priority:
High

---

# Style-Amplifying Strengths

Definition:

A strength that reinforces preferred style.

This is the mirror case: a concept that `ENABLES` the player's pole, with ability above the overall level with probability above about 0.8.

The strength carries an `amplifiesStyle` path (`StyleImpact`).

Example:

Style:
Low volatility (simplifying when ahead)

Strength:
Positional Judgment (ENABLES volatility, left pole)

Impact:
Core identity-strength.

Priority:
Strengthen further.

---

# Provisional Values

The thresholds and weights in this document (the 0.8 probability, the score-loss fall-off, the candidate set size) are provisional defaults.

They are tuned in the Phase 2 simulation study and recorded in `docs/OPEN-QUESTIONS.md`.
