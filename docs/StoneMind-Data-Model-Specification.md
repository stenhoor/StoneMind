# StoneMind Data Model Specification

Version: 0.2

Status: Foundational Draft, revised for the ontology plan (Phase 0)

---

# Purpose

The StoneMind Data Model defines the core entities, relationships, and information structures used by the platform.

It provides the bridge between:

- Project Philosophy
- Go Ontology
- Technical Architecture
- User Experience

The Data Model represents the stable conceptual foundation of StoneMind.

Technology choices may change.

AI providers may change.

Storage systems may change.

The core data model should remain stable and evolve slowly.

---

# Design Principles

## Player-Centric

The central entity in StoneMind is the Player.

Everything else exists to help understand and support the player's journey.

---

## Evidence-Based

All conclusions should be rooted in evidence.

StoneMind should not guess.

StoneMind should collect observations and build confidence over time.

---

## Explainable

Every recommendation should be traceable.

The system should be capable of answering:

- Why was this recommendation made?
- What evidence supports this conclusion?
- What assumptions were used?

---

## Extensible

The model should support:

- New concept types
- New AI providers
- New evidence sources
- New coaching strategies

without redesigning the system.

---

# Core Domains

StoneMind consists of five major domains:

```text
Player Domain
Go Ontology Domain
Style Domain
Evidence Domain
Resource Domain
```

All coaching behavior emerges from the interaction of these domains.

---

# Domain: Player

Represents an individual Go player.

## Player

```yaml
Player:
  id:
  displayName:

  createdDate:
  lastActiveDate:

  rankClaimed:
  rankEstimated:

  preferences:

  activeGoals:
  archivedGoals:

  profileMetadata:
```

---

## Player Profile

Represents long-term identity.

Contains:

- Preferences
- Learning history
- Milestones
- Achievements
- Study habits

This is descriptive information.

Not assessment information.

---

# Domain: Goals

Players define success.

---

## Goal

```yaml
Goal:
  id:

  title:

  description:

  category:

  status:

  priority:

  startDate:

  targetDate:

  successCriteria:
```

Examples:

```text
Reach 1 Dan

Improve invasions

Prepare for state tournament

Understand professional games

Improve fighting skill
```

---

## Goal Categories

Examples:

```text
Strength Improvement

Tournament Preparation

Opponent Preparation

Concept Mastery

Teaching

Exploration

Personal Enjoyment
```

---

# Domain: Go Ontology

Represents StoneMind's understanding of Go.

The ontology is shared, versioned and open data. It is one document of flat lists: nodes, terms, edges and sources, plus the style dimensions, archetypes and context factors, and a change log.

The rules (node kinds, edge types and their allowed kinds, acyclicity, assessment modes, the hierarchy rule) are in `docs/StoneMind-Ontology-Design.md`.

The exact types are in `packages/domain/src/ontology.ts`. The sketches below name the fields only.

---

## Ontology Document

```yaml
OntologyDocument:
  format:            # "stonemind-ontology"
  formatVersion:     # 1
  ontologyVersion:   # semver of the content

  nodes:
  terms:
  edges:
  sources:

  styleDimensions:
  archetypes:
  contextFactors:

  changes:           # append-only change log
```

Every record has a stable id that is never reused.

Records refer to each other by id, never by name.

Nothing is nested, so the same JSON can load into a graph database later.

---

## Ontology Node

```yaml
OntologyNode:
  id:                # kebab-case, unique across every kind of record

  kind:              # Domain | Concept | Technique | Goal | Pattern | MoveForm

  status:            # active | draft | deprecated
  replacedBy:        # only when deprecated

  polarity:          # skill | error (absent on patterns and move forms)

  assessment:        # direct | pooled | knowledge-only (estimated kinds only)

  definition:        # original text per language

  band:
  detectability:
  detectionNote:
  rulesNote:
  commonMisunderstandings:

  noTerm:            # languages with no term in use, each with a source

  attributes:        # flat values only
  externalMatches:

  sources:
  since:             # the ontology version that introduced it
```

Domains, concepts, techniques and goals carry an ability estimate.

Patterns and move forms do not. They are used to detect what is on the board and to explain reviews.

Nodes carry no names. Names come from terms.

Examples:

```text
thickness        Concept

influence        Concept

reduction        Technique

invasion         Technique

joseki           Concept

fuseki           Concept

shape            Domain

sabaki           Concept

snapback         Technique

kill             Goal

bulky-five       Pattern

hane             MoveForm
```

---

## Ontology Edge

```yaml
OntologyEdge:
  id:                # "TYPE|from|to"

  type:

  from:
  to:

  status:

  weight:            # IS_A, PART_OF, APPLIED_IN mixing weight; EXERCISES, SERVES evidence weight
  strength:          # EXPRESSES, ENABLES
  pole:              # left | right (EXPRESSES, ENABLES, LEANS)
  preferred:         # DENOTES: the default term for its language
  sense:             # DENOTES: which sense of the term
  note:              # required on OVERLAPS_WITH: how the two differ

  sources:
  since:
```

Each edge type has one canonical direction and is stored once.

Symmetric types are stored with `from` before `to`.

---

## Edge Types

```text
IS_A

PART_OF

APPLIED_IN

SERVES

REQUIRES

USES

EXERCISES

RESULTS_IN

SUPPORTS

FAILURE_OF

CONTRASTS_WITH

OVERLAPS_WITH

EXPRESSES

ENABLES

LEANS

DENOTES
```

Meaning, direction and allowed kinds of each type are defined in `docs/StoneMind-Ontology-Design.md`.

Replaced from version 0.1: `INFLUENCES`, `REINFORCES` and `EMERGES_FROM` were dropped; `PREREQUISITE_FOR` and `DEPENDS_ON` became `REQUIRES`.

---

## Term

A word or phrase in one language, kept apart from the nodes it names.

```yaml
Term:
  id:                # starts with "term-"

  lang:              # en | ja | zh-Hans | zh-Hant | ko

  written:           # in the language's own script
  reading:           # Japanese kana reading

  romanizations:

  literalMeaning:
  usageNote:

  definition:        # only for terms that name no node

  status:
  sources:
  since:
```

A term's meaning comes from `DENOTES` edges. One term can denote several nodes, and one node has several terms.

---

## Romanization

```yaml
Romanization:
  scheme:            # hepburn | pinyin | revised-romanization | mccune-reischauer
  text:              # with marks (shichō)
  ascii:             # without marks (shicho)
  reviewed:          # checked by hand
```

---

## Source

```yaml
Source:
  id:

  kind:              # book | web | game-commentary | editorial | paper

  title:

  url:

  locator:           # page, section or chapter
```

Every node, term and edge cites at least one source.

---

## Ontology Change

An append-only log of changes to the ontology.

```yaml
OntologyChange:
  op:                # add | edit | deprecate | split | merge

  ids / id / from / into / replacedBy / weights:

  version:

  at:

  note:
```

Player data records the ontology version it was built on.

When the ontology changes, a migrator replays the changes after that version.

A split copies the parent's estimate to each child with a larger sigma. A merge combines estimates by precision weighting.

---

# Domain: Player Understanding

Represents the player's ability on each concept.

Ability is one number per concept on a rank scale, with uncertainty.

Each evidence source has a measured offset from it. The player's own games anchor the scale.

The exact types are in `packages/domain/src/understanding.ts`. The inference model is in `docs/StoneMind-Heuristics-and-Inference-Engine.md`.

---

## Ability Scale

```yaml
AbilityScale:
  id:

  description:

  version:
```

Version 1: 1 unit = 1 stone, 1k = 0, 1d = 1, no gap. The axis is KGS-like.

---

## Ability Estimate

The stored record. Append-only: history is never overwritten.

```yaml
AbilityEstimate:
  id:

  playerId:

  targetKind:        # overall | concept | source-offset | collection-offset | server-offset
  targetId:          # absent only for overall

  scaleId:

  mu:                # posterior mean, in scale units
  sigma:             # posterior standard deviation

  validAt:           # when the ability held (the game date)
  recordedAt:        # when StoneMind computed it

  modelVersion:
  ontologyVersion:

  basedOn:           # evidence record ids

  supersedes:

  origin:            # prior | inference | migration | self-report
```

The current estimate is the latest record per player and target.

The joint model state is a cache. It can be rebuilt from the evidence.

---

## Concept Assessment

A report view, derived from estimates. Never stored as the source of truth.

```yaml
ConceptAssessment:

  playerId:

  conceptId:

  mode:                  # direct | pooled | knowledge-only, from the ontology node

  application:           # games view: rank with 80% range

  understanding:         # isolated-solving view: rank with 80% range

  relativeToOverall:     # concept minus overall level

  probabilityStronger:   # P(concept is stronger than the overall level)

  finding:               # strength | weakness | no-difference | insufficient-evidence

  confidence:

  trend:

  lastUpdated:
```

Each range is a `RankInterval` (`mu`, `low`, `high`).

---

# Understanding

Measures:

```text
Solving in isolation
```

Can the player find the answer when the problem is set apart from a game?

The understanding view is the concept's ability plus the measured tsumego offset.

It is absent until there is problem evidence.

It does not measure whether the player can explain a concept. That would need teaching-dialogue evidence, which is a later phase.

---

# Application

Measures:

```text
Practical execution
```

Can the player use the concept in games?

The application view is the concept's ability itself. The player's own games anchor the scale, so games have no offset.

Example:

```text
Life and death, understanding:   3k (1k–5k)
Life and death, application:     5k (3k–7k)
```

"You solve life-and-death like 3k but play it like 5k."

---

# Confidence

Measures:

```text
How certain StoneMind is.
```

The posterior's `sigma` gives the number: the narrower the range, the more certain.

The report label stays `ConfidenceLevel`: low, moderate or high.

A strength or weakness is called only when the probability is above about 0.8 and the node's mode is `direct`. Otherwise StoneMind says "not enough evidence yet".

---

# Domain: Style

Represents how the player chooses to play.

Style is separate from skill.

Style records preferences among moves of about equal value. See `docs/StoneMind-Style-Model.md`.

The exact types are in `packages/domain/src/style.ts`.

---

## Style Dimension

```yaml
StyleDimension:
  id:

  name:

  leftExtreme:

  rightExtreme:

  description:

  indicators:

  sources:

  since:
```

The seven dimensions:

```text
territory-influence    Territory ↔ Influence

calm-fighting          Calm ↔ Fighting

volatility             Low ↔ High

solidity-speed         Solidity (honte) ↔ Speed

local-tenuki           Answer locally ↔ Tenuki

orthodox-novel         Orthodox ↔ Novel

save-trade             Save stones ↔ Trade / sacrifice
```

---

## Archetype

A named style, derived from the dimensions through `LEANS` edges.

```yaml
Archetype:
  id:

  name:

  description:

  sources:

  since:
```

A player is described by distance to each archetype, never assigned to one.

---

## Style Context Factor

A situation a style estimate can be sliced by. Not a dimension.

```yaml
StyleContextFactor:
  id:

  name:

  description:

  levels:            # e.g. ahead | even | behind

  sources:

  since:
```

Factors: score state, game phase, handicap, colour, opponent strength, time pressure, reference era.

A context reference is a `factorId` and a `levelId`.

---

## Style Assessment

```yaml
StyleAssessment:

  playerId:

  dimensionId:

  context:           # absent: pooled over all contexts

  value:             # -1..+1

  spread:            # consistency, same units

  confidence:

  trend:

  evidenceCount:

  stability:         # stable | experimental | unknown
```

---

## Style Estimate

Tracks changes over time. Append-only: the assessment is the latest record per player, dimension and context.

```yaml
StyleEstimate:
  id:

  playerId:

  dimensionId:

  context:

  mu:                # location, -1..+1
  sigma:             # uncertainty about the location
  spread:            # consistency

  validAt:
  recordedAt:

  modelVersion:
  ontologyVersion:

  basedOn:           # evidence record ids

  note:
```

Examples of evolution:

```text
Increasing appetite for fighting

Simplifying more when ahead

Experimenting with influence-based play
```

---

# Domain: Strengths

Represents demonstrated capabilities.

A strength is a derived record. It is computed from ability estimates, not entered by hand.

---

## Strength

```yaml
Strength:
  id:

  playerId:

  conceptId:

  evidenceWeight:

  confidence:

  impact:

  amplifiesStyle:    # StyleImpact paths, when it amplifies the preferred style
```

---

# Domain: Weaknesses

Represents recurring limitations.

A weakness is a derived record. It is computed from ability estimates, not entered by hand.

---

## Weakness

```yaml
Weakness:
  id:

  playerId:

  conceptId:

  evidenceWeight:

  confidence:

  impact:

  status:            # not-a-weakness | potential | confirmed

  limitsStyle:       # StyleImpact paths, when it limits the preferred style
```

---

# Style-Limiting Weakness

A special class of weakness.

Definition:

A weakness that directly prevents a player from successfully expressing their preferred style.

It is not a flag set by hand. It is computed from the graph and carries the path that links the two.

```yaml
StyleImpact:
  dimensionId:

  pole:              # left | right

  viaEdgeId:         # the ENABLES edge

  evidenceIds:       # evidence behind both ends
```

A weakness with a `limitsStyle` path is style-limiting. A strength with an `amplifiesStyle` path is style-amplifying.

The rule is in `docs/StoneMind-Style-Model.md`.

Example:

```text
Player Style:
Fighting (calm-fighting, right pole)

Weakness:
Reading (ENABLES calm-fighting, right pole)

Impact:
Attacks often fail.
```

These should receive elevated coaching priority.

---

# Domain: Evidence

Evidence drives understanding.

---

## Observation

Atomic unit of evidence.

```yaml
Observation:
  id:

  source:

  timestamp:

  summary:

  associatedConcepts:

  confidence:
```

---

## Evidence Source Types

```text
Human Game

Teaching Game

Tsumego

Problem Set

Professional Study

Journal Entry

Teacher Review

User Feedback
```

---

## Evidence Record

```yaml
Evidence:
  id:

  playerId:

  observationId:

  concepts:

  weight:

  confidence:
```

`AbilityEstimate.basedOn` and `StyleEstimate.basedOn` reference `EvidenceRecord` ids. The per-concept weights and outcomes of `EvidenceRecord` are refined when the evidence engine is built.

---

# Domain: Games

Historical game records.

---

## Game

```yaml
Game:
  id:

  sgfReference:

  date:

  opponent:

  source:

  result:

  metadata:
```

---

## Game Analysis

```yaml
GameAnalysis:
  id:

  gameId:

  provider:

  findings:

  concepts:

  summary:
```

Examples:

```text
KataGo

OGS AI Review

Human Teacher Review
```

---

# Domain: Tsumego

Tracks problem-solving performance.

---

## Problem

```yaml
Problem:
  id:

  title:

  source:

  concepts:

  difficulty:
```

---

## Problem Attempt

```yaml
ProblemAttempt:
  id:

  problemId:

  playerId:

  result:

  attemptTime:

  hintsUsed:

  notes:
```

---

# Domain: Teaching Games

Interactive learning experiences.

---

## Teaching Session

```yaml
TeachingSession:
  id:

  playerId:

  provider:

  startDate:

  endDate:

  objectives:

  findings:
```

---

# Domain: Resources

Resources are external sources of knowledge.

---

## Resource

```yaml
Resource:
  id:

  title:

  type:

  author:

  location:
```

---

## Resource Types

Examples:

```text
Book

Article

Video

Professional Game

Course

Problem Collection

Study Note

Journal Entry
```

---

## Resource Relationship

Connects knowledge to learning resources.

```yaml
ResourceRelationship:

  resourceId:

  conceptId:

  relationshipType:
```

Examples:

```text
TEACHES

EXPLAINS

DEMONSTRATES

ILLUSTRATES
```

---

# Domain: Recommendations

Recommendations are coaching outputs.

---

## Recommendation

```yaml
Recommendation:
  id:

  playerId:

  goalId:

  category:

  rationale:

  supportingEvidence:

  confidence:

  priority:
```

---

## Recommendation Categories

```text
Study

Practice

Review

Reading

Teaching Game

Problem Set

Tournament Preparation

Opponent Preparation
```

---

# Domain: Study Plans

Structured coaching plans.

---

## Study Plan

```yaml
StudyPlan:
  id:

  playerId:

  goalId:

  createdDate:

  summary:
```

---

## Study Activity

```yaml
StudyActivity:
  id:

  studyPlanId:

  type:

  description:

  estimatedDuration:

  linkedConcepts:
```

---

# Entity Relationship Overview

```text
Player
    │
    ├── Goals
    │
    ├── Ability Estimates     (append-only)
    │       └── Concept Assessments   (derived view)
    │
    ├── Style Estimates       (append-only)
    │       └── Style Assessments     (derived view)
    │
    ├── Strengths             (derived, with amplifiesStyle paths)
    │
    ├── Weaknesses            (derived, with limitsStyle paths)
    │
    ├── Recommendations
    │
    └── Study Plans

Ontology Document
    │
    ├── Nodes
    ├── Edges
    ├── Terms
    ├── Sources
    ├── Style Dimensions, Archetypes, Context Factors
    └── Changes

Ontology Nodes
    │
    └── Resources

Evidence
    │
    ├── Games
    ├── Problems
    ├── Teaching Sessions
    └── Studies

Evidence
    │
    ▼

Player Graph Updates

Player Graph
    +
Style Graph
    +
Goals

    ▼

Coaching Engine

    ▼

Recommendations
```

---

# Future Extensions

Potential future entities:

```text
Opponent Profile

Tournament

Teacher

Study Group

Opening Repertoire

AI Persona

Book Notes

Voice Sessions

Video Analysis
```

These should not be required for V1.

---

# Data Model Success Criteria

The Data Model succeeds when StoneMind can reliably answer:

- What kind of player is this?
- What are their goals?
- What are their strengths?
- What are their weaknesses?
- What evidence supports those conclusions?
- What style do they prefer?
- Which weaknesses most hinder that style?
- What should they study next?
- Why did StoneMind recommend that?
- How has the player evolved over time?

The ultimate purpose of the data model is to support StoneMind's mission:

**Help every player understand themselves, strengthen their game, and unlock their Go.**
