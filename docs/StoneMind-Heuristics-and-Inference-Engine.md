# StoneMind Heuristics & Inference Engine Specification

Version: 0.2

Status: Research Draft, revised for the ontology plan (Phase 0)

---

# Purpose

The Heuristics & Inference Engine is responsible for transforming evidence into understanding.

This is the core intelligence layer of StoneMind.

It interprets:

- Human games
- Tsumego performance
- Teaching games
- Study activity
- Professional game analysis

and updates:

- Player Graph
- Style Graph
- Goal Progress
- Recommendations

The purpose of this engine is not to identify the best move.

The purpose is to understand the player.

Related specifications:

- `docs/StoneMind-Ontology-Design.md`: node kinds, edge types, assessment modes and the hierarchy the model's prior is built from.
- `docs/StoneMind-Style-Model.md`: the style dimensions.
- `docs/StoneMind-Data-Model-Specification.md` and `packages/domain`: the records this engine reads and writes.

---

# Core Principle

StoneMind does not directly observe understanding.

StoneMind observes evidence.

Understanding is inferred.

Example:

StoneMind cannot observe:

    "Player misunderstands thickness."

StoneMind can observe:

    - Failed invasion
    - Multiple failed reductions
    - Consistently attacking from weak groups

and infer:

    Possible weakness in thickness evaluation.

---

# Inference Pipeline

```text
Evidence
     ↓

Observations
     ↓

Indicators
     ↓

Hypotheses
     ↓

Confidence Calculations
     ↓

Graph Updates
     ↓

Recommendations
```

---

## Pipeline and Records

Each stage maps onto a record or a step of the inference model.

```text
Observation / EvidenceRecord   the evidence: a fact, stored as its own record

Indicator                      a set of soft concept tags with probabilities, from the tag sources

Confidence Calculations        the Bayesian update of the joint state (see "Inference Model")

Hypothesis                     a posterior claim that passes the reporting rule

Graph Update                   an appended AbilityEstimate or StyleEstimate record
```

Graph updates never overwrite history. The joint state can be rebuilt by replaying the evidence.

---

# Evidence Sources

## Human vs Human Games

Highest value evidence source.

Measures:

- Real decisions
- Competitive performance
- Practical application

Weighting:

Very High

The player's own games anchor the ability scale (see "Understanding vs Application").

---

## Tsumego

Measures:

- Reading
- Tactical understanding
- Pattern recognition

Weighting:

High

---

## Teaching Games

Measures:

- Ability to learn
- Adaptation
- Instruction application

Weighting:

Medium-High

StoneMind (KataGo) is the teacher.

---

## Professional Study

Measures:

- Conceptual understanding

Weighting:

Medium

---

## Self Reflection

Measures:

- Self-awareness
- Motivation

Weighting:

Low

Never used as sole evidence.

---

## Starting Weights

The inference model uses these starting weights (ω) for the sources it updates from:

```text
Own games        1.0
Teaching games   0.7
Tsumego          0.5
```

These are provisional defaults, tuned in the Phase 2 simulation study.

---

# Observation Model

Observations are atomic evidence.

Examples:

```yaml
Observation:
  source: Game

  type:
    FailedInvasion

  confidence:
    High
```

```yaml
Observation:
  source: Tsumego

  type:
    RepeatedFailure

  concept:
    LifeAndDeath
```

Observations are facts.

No interpretation occurs here.

---

# Indicator Model

Indicators group observations.

Example:

```text
Failed Invasion

Failed Invasion

Failed Invasion

Incorrect Reduction

⇒ Indicator:
Poor Invasion Performance
```

Indicators represent patterns.

In the inference model an indicator is a set of soft tags: each concept a piece of evidence may involve, with a calibrated probability.

---

# Hypothesis Model

StoneMind forms hypotheses.

Examples:

```text
Hypothesis:
Weak Invasion Judgment
```

```text
Hypothesis:
Weak Thickness Evaluation
```

```text
Hypothesis:
Overly Aggressive Risk Taking
```

Hypotheses are provisional.

They require confidence.

A hypothesis becomes a claim only when the posterior passes the reporting rule.

---

# Confidence Framework

Every conclusion must have confidence.

Confidence is not counted from observations. It comes from the Bayesian model in "Inference Model".

- Every estimate has a posterior standard deviation (`sigma`). The narrower it is, the more certain StoneMind is.
- Every estimate is shown with an 80% credible range.
- The report label stays `ConfidenceLevel`: low, moderate or high.

How StoneMind words a conclusion:

```text
Wide range, no finding            "Not enough evidence yet."

Finding passes the reporting rule "Evidence indicates..."

Narrow range, finding confirmed
across sources and over time      "Strong evidence supports..."
```

---

# Cross-Validation

Strongest conclusions require multiple sources.

Example:

```text
Game Reviews:
Invasion failures

Tsumego:
Invasion failures

Teaching Games:
Invasion failures
```

Confidence increases substantially.

In the inference model, each source updates the same ability. Agreement between sources narrows the range. Disagreement shows up as a source offset.

---

# Understanding vs Application

StoneMind tracks both, as one ability per concept plus a measured offset per evidence source.

The player's own games anchor the scale. Games have no offset.

Tsumego and teaching games each have an offset that the model estimates from the player's data.

---

## Understanding

Can the player solve isolated examples?

The understanding view is the concept's ability plus the tsumego offset.

It measures solving in isolation. It does not measure whether the player can explain the concept; that needs teaching-dialogue evidence, which is a later phase.

---

## Application

Can the player use the concept during actual games?

Stress matters.

Time pressure matters.

Complexity matters.

The application view is the concept's ability itself.

---

# Example

```text
Life & Death

Understanding:
3k (1k–5k)

Application:
5k (3k–7k)
```

Conclusion:

"You solve life-and-death like 3k but play it like 5k."

The player understands the concept but struggles to apply it.

Coaching differs significantly from a player who scores:

```text
Understanding:
8k (6k–10k)

Application:
8k (6k–10k)
```

---

# Inference Model

This section defines how evidence becomes ability estimates.

Every parameter value below is a provisional default. Values are tuned in the Phase 2 simulation study and recorded in `docs/OPEN-QUESTIONS.md`.

---

## Scale

Ability is measured on a rank-anchored scale.

```text
1 unit   = 1 stone
1k       = 0
1d       = 1          (no gap between kyu and dan)
```

The axis is KGS-like, because KataGo's human-style model uses it.

Server ranks (OGS, EGF, AGA, KGS) map onto it through offsets. The offsets are priors with a standard deviation of about 1 to 2 ranks, because servers drift.

Estimates are shown as a rank with a range.

---

## State

One joint Gaussian θ ~ N(μ, Σ) over:

- the player's overall level g;
- every estimated ontology node (domains, concepts, techniques, goals);
- the source offsets (tsumego, teaching game);
- the collection offsets (one per problem collection).

The covariance is full. About 260 variables need about 540 KB. A single update is well under 1 ms.

No outside libraries are needed.

The joint state is a cache. The stored records are the append-only `AbilityEstimate` records.

---

## Prior from the Hierarchy

Each estimated node starts near its parents.

```text
θ_c = Σ_{p ∈ parents(c)} α_cp θ_p + ε_c,    ε_c ~ N(0, τ_c²),    Σ α_cp = 1

Σ₀ = (I − B)⁻¹ D (I − B)⁻ᵀ
```

B holds the weights α. D holds the variances τ².

Parents are the targets of `IS_A`, `PART_OF` and `APPLIED_IN` edges. Starting weights by edge type, before normalising:

```text
IS_A         1.0
PART_OF      0.7
APPLIED_IN   0.3
```

Goals have the overall level g as their only parent.

Starting values for τ:

```text
τ domain                     ≈ 2
τ family, concept, goal      ≈ 1.5
τ technique                  ≈ 1
```

The overall level starts at g ~ N(declared rank + server offset, 1.5²).

`REQUIRES` edges stay out of the covariance in version 1. They are used for learning paths and recommendations.

The effect: evidence about a snapback also informs capturing techniques, the tesuji family and the overall level.

---

## One Update Method

Every piece of evidence is handled the same way.

It gives a likelihood L for a single number z = aᵀθ − b: a weighted combination of abilities, minus a difficulty b with mean μ_b and spread σ_b.

```text
1.  m = aᵀμ − μ_b        S = aᵀΣa + σ_b²        k = Σa

2.  Moment-match N(z; m, S) · L(z)^ω  →  mean m′, variance S′
    (a closed form for probit likelihoods; a 200-point grid for any other L)

3.  μ ← μ + k (m′ − m) / S
    Σ ← Σ + k kᵀ (S′ − S) / S²
```

ω is the source weight.

---

## Tsumego

- a = Σ w_c e_c + e_tsumego − e_collection: the tagged concepts, plus the tsumego offset, against the collection offset.
- b comes from the problem's difficulty label plus the collection offset. σ_b is 2 to 3 ranks when labelled, 5 when not.
- First attempts only. A second try at a known problem measures memory.
- Partial credit for hints: the outcome y runs from 0 to 1.
- A ko answer gets partial credit 0.5, unless the collection's conventions say otherwise.
- Lapse floor ε ≈ 0.05: a strong player can still misclick.
- Abandoned problems count as failures.
- Solving time adjusts y only mildly.
- Each collection's conventions are recorded on import.

---

## Game Moves

- The likelihood of a move at rank r is L(r) = ε + (1 − ε) · P(move | position, rank r).
- P comes from a pluggable `RankLikelihoodSource`.
- With native KataGo, the human-style model gives profiles from 20k to 9d, interpolated between ranks.
- Without it (the browser engine does not support the human model yet), a fallback built from score loss is used.
- A move that is equally likely at every rank carries no information. The method handles that without a special case.

---

## Soft Tags

A move's concept tags are probabilities, not certainties.

```text
p̃_c = p_c / max(1, Σ p)

a = (1 − Σ p̃) e_g + Σ p̃_c e_c
```

Whatever share no tag claims goes to the overall level. It is never forced onto a concept.

A mixture over tags is a later option.

---

## Episodes

Moves in one local fight are not independent.

They are grouped into an episode. Each move's weight is reduced:

```text
ω / (1 + (n − 1) ρ),    ρ ≈ 0.1 to 0.3
```

n is the number of moves in the episode. This is the design effect.

---

## Sharing Evidence

A tagged technique also passes evidence to:

- the goals it `SERVES`;
- the setting it was used in (one of its `APPLIED_IN` targets, from the detector's context).

Example: a throw-in played in a capturing race:

```text
a ≈ 0.5 · e_throw-in + 0.25 · e_reduce-liberties + 0.25 · e_capturing-race
```

The covariance then carries the update on to families and domains.

---

## Error Nodes

Evidence tagged with an error node (overplay, aji-keshi, heavy) updates the skill it is a `FAILURE_OF`, with a negative outcome.

---

## Time

Ability changes.

Before each update, the uncertainty grows: Σ += Δt · q · C, a correlated drift, capped at the prior. q is larger at weak ranks, where players improve faster.

Evidence is processed in the order things happened (by game date), so the evidence log can be replayed and give the same result.

---

## Surprise Check

StoneMind tracks how surprising each outcome is: |m − y| / √S.

A run of surprises either raises q for a while (the player really changed) or flags a bad tag.

---

## Reporting Rule

- Report each estimate θ_c with an 80% interval.
- Report δ_c = θ_c − g: the concept against the player's overall level.
- Call it a strength or weakness only if P(δ_c > 0) or P(δ_c < 0) is above about 0.8 **and** the node's mode is `direct`.
- Otherwise: "not enough evidence yet".
- Every claim links to its evidence.

---

## Assessment Modes

Each ontology node declares how its estimate may be used.

```text
direct            fed by a source with known reliability; may be a strength or weakness

pooled            estimated from parents, related nodes and low-weight soft tags;
                  shown as context ("probably near your fighting level"), never a finding

knowledge-only    no estimate; used for teaching, links and recommendations
```

A node moves up a mode when a calibrated source with measured reliability exists.

---

## Limits

The model is honest about what it cannot do.

- **No population data.** StoneMind is local-first. Problem difficulty and the correlations between concepts cannot be fitted across players. The model rests on curated priors and one player's data. Simulation studies replace population calibration in version 1.
- **Per-concept precision.** An overall rank needs about 15 to 20 games. Each concept sees only a share of the moves, so expect ±1.5 to 3 ranks after 10 to 20 games.
- **Tag reliability.** Ladders, snapbacks, ko and eye shapes can be found almost exactly. Kikashi, sente, miai, sabaki and aji reach only about 50 to 70% with current methods. Those nodes start as `pooled`.
- **Human-model dependence.** Game evidence is best with KataGo's human-style model. The score-loss fallback is weaker.
- **Understanding narrows.** Tsumego measure solving in isolation, not the ability to explain.

---

# Tag Sources and Reliability

Tags say which concepts a piece of evidence involved.

```text
Source                                  Covers                                       Expected reliability

Rule detectors (board)                  liberties, atari, capture, ko events,        near exact to ~0.9
                                        ladders, snapback, throw-in, eye shapes,
                                        capturing-race liberty counts,
                                        double atari, under-the-stones

Short local search + KataGo check       net, squeeze, connect-and-die,               0.7 to 0.9
                                        capturing-race outcome, seki, group status

KataGo signals (ownership, ownership    sacrifice and trades, kikashi, sente/gote,   0.5 to 0.75
spread, tenuki tests, score deltas)     miai, thickness, moyo, aji

Problem-collection metadata             goal, technique, shape, region, rank         as good as the source

Player and teacher tags                 anything                                     high, but sparse

Local classifiers (on KataGo            strategic concepts                           to be measured
internal features)

Decision models and LLMs                fuzzy strategic concepts, given              weak; recalibrate
(opt-in)                                pre-computed facts
```

Rules:

- Every tag records its source, version, network hash and calibrator version.
- Each source is calibrated per concept.
- Decision models and LLMs are opt-in. They go through `@stonemind/provider-sdk` providers, which declare a `DataDisclosure` and require consent.

---

# Style Inference

Style is inferred.

Never declared.

The dimensions are defined in `docs/StoneMind-Style-Model.md`: territory-influence, calm-fighting, volatility, solidity-speed, local-tenuki, orthodox-novel, save-trade.

---

# Style Evidence

Examples:

Repeated early fighting

Repeated invasions

High-volatility joseki selection

Sacrificial play

Repeated tenuki

These are indicators.

Not conclusions.

---

# Choice-or-Error Model

Style evidence comes only from choices.

For each move, StoneMind models the choice among the candidates (KataGo's top moves plus the move played):

```text
P_choice(m | x) ∝ P_human(m | x, r̂) · exp(wᵀ f(m))

P = π · P_choice + (1 − π) · P_error

r = π · P_choice / P
```

- P_human is the probability that a typical player of the player's rank r̂ chooses m.
- f(m) are the move's style features; w are the player's preferences.
- r is the move's responsibility: the probability it was a deliberate choice. It is the move's style weight.
- r falls smoothly with score loss. A costly deliberate choice, such as a repeated large trade, still counts.
- w divided by the score sensitivity reads as "points the player is willing to pay" for a feature.
- w has a Gaussian (ridge) prior and is updated by Laplace/Newton steps in seven dimensions.
- Context slices (ahead, behind, phase) are hierarchical offsets.
- Without the human model, StoneMind falls back to exp(β · V(m) + wᵀ f), with β tied to the player's ability estimate.

Each update appends a `StyleEstimate`.

---

# Weakness Identification

Weakness != Mistake

A weakness must be:

- Recurring
- Relevant
- Influential

A weakness is a derived record. It is computed from the ability estimates and needs the reporting rule.

---

## Not a Weakness

```text
One bad ladder.
```

---

## Potential Weakness

```text
Repeated ladder failures.
```

---

## Confirmed Weakness

```text
Repeated ladder failures

Across multiple games

Across multiple months

Supported by tsumego performance
```

---

# Strength Identification

Strength != Success

A strength must be:

- Repeatable
- Demonstrated
- Reliable

A strength is a derived record. It is computed from the ability estimates and needs the reporting rule.

---

# Example

```text
Attack Planning

Strong in games

Strong in reviews

Strong in teaching games

⇒ Strength
```

---

# Style-Limiting Weaknesses

Special class of weakness.

Defined as:

A weakness that directly undermines
the player's preferred style.

Computed, not flagged by hand:

- the style is confidently at one pole of a dimension;
- a concept `ENABLES` that pole;
- the concept is below the player's overall level with probability above about 0.8;
- the evidence comes from games played in that style.

The weakness carries a `limitsStyle` path (`StyleImpact`): the dimension, the pole, the `ENABLES` edge and the evidence.

---

# Example

```text
Style:

Fighting (calm-fighting, right pole)

Weakness:

Life and death

Result:

Attacks fail to convert.

Priority:

Critical
```

StoneMind should prioritize these weaknesses.

---

# Style-Amplifying Strengths

Special class of strength.

Defined as:

Strengths that reinforce the player's preferred style.

The mirror case of a style-limiting weakness. The strength carries an `amplifiesStyle` path.

---

Example:

```text
Style:
Low volatility (simplifies when ahead)

Strength:
Positional judgment
```

StoneMind should actively reinforce these strengths.

---

# Root Cause Analysis

StoneMind should search beyond symptoms.

---

## Example

Observed:

Failed invasion

Possible causes:

- Reading
- Life and death
- Thickness understanding
- Risk assessment
- Reduction timing

StoneMind should avoid assigning immediate blame.

Instead:

```text
Generate hypotheses

Collect evidence

Update confidence
```

Soft tags make this explicit: the failed invasion's evidence is shared across the possible causes by their tag probabilities, and the remainder goes to the overall level.

---

# Recommendation Generation

Recommendations are evidence-based.

---

Formula:

```text
Player Graph

+
Style Graph

+
Goals

+
Evidence

↓

Recommendations
```

---

# Example

```text
Goal:

Improve tournament performance

Evidence:

Weak invasion timing

Strong influence play

Style:

Influence (territory-influence, right pole)
```

Recommendation:

Do not become more aggressive.

Study:

- Reduction timing
- Framework evaluation
- Invasion judgment

---

# Recommendation Prioritization

Order:

1. Goal blockers
2. Style-limiting weaknesses
3. Major weaknesses
4. Strength reinforcement
5. Exploration opportunities

---

# Goal-Aware Inference

Identical evidence may produce different recommendations.

---

```text
Player A Goal:

Reach 1 Dan

Recommendation:

Focused improvement plan.

---

Player B Goal:

Understand professional games

Recommendation:

Concept exploration.
```

Same evidence.

Different coaching.

---

# Uncertainty Principle

StoneMind should never represent assumptions as facts.

For every conclusion, track:

- Evidence count
- Confidence
- Contradictory evidence
- Last observation

---

# Explainability Requirement

Every recommendation must answer:

Why?

Every graph update must answer:

Why?

Every weakness must answer:

Why?

Every strength must answer:

Why?

StoneMind conclusions must always be traceable.

Each `AbilityEstimate` and `StyleEstimate` lists the evidence it is based on (`basedOn`), and each style-limiting weakness or style-amplifying strength carries its evidence path.

---

# Future Research

Topics requiring investigation:

- Weighting algorithms
- Bayesian confidence models: now specified in "Inference Model"; the parameter values are tuned in the Phase 2 simulation study
- Style emergence metrics
- Concept dependency scoring
- Contradictory evidence handling
- Longitudinal player development
- Recommendation effectiveness

---

# Success Criteria

The Heuristics & Inference Engine succeeds when StoneMind can answer:

- What does this player understand?
- What doesn't this player understand?
- How do they prefer to play?
- What evidence supports those conclusions?
- What weaknesses are most important?
- Which weaknesses inhibit their style?
- Which strengths define them?
- What should they study next?
- Why?

This engine is the reasoning layer that transforms StoneMind from a collection of tools into a genuine coaching system dedicated to helping players unlock their Go.
