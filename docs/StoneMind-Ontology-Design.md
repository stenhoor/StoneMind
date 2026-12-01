# StoneMind Ontology Design Specification

Version: 0.2

Status: Specification (ontology plan, Phase 0)

---

# Purpose

The StoneMind Ontology models what is known about Go, so that StoneMind can understand players.

The ontology is not a joseki dictionary.

The ontology is not a KataGo analysis database.

It is a shared, versioned graph of Go ideas: the concepts, techniques, goals and named shapes of the game, and the
typed relationships between them. Two private graphs for each player sit on top of it: what the player can do, and how
they prefer to play.

The ontology is the foundation for:

- player ability modelling
- style modelling
- coaching and teaching
- study recommendations
- goal planning
- a multilingual dictionary of Go terms

This document is the ontology specification. It replaces the v0.1 foundational draft and the v0.1 seed
(`docs/StoneMind-Ontology-Seed.md`, now superseded). The data lives in `packages/ontology/src/ontology.json`. The exact
types are in `packages/domain` (`src/ontology.ts`, `src/style.ts`, `src/understanding.ts`).

---

# Core Principles

StoneMind does not seek the best move. KataGo already does that.

StoneMind seeks to understand why players choose the moves they choose: which concepts drive those choices, where the
player is strong, where they are weak, and how their style shapes their decisions. The ontology exists to make this
possible.

Four principles follow.

1. **The right move at the right time.** Evidence measures whether a move was right *in its position*, using the
   likelihood of the move at each rank and its score loss. It never measures how often a player uses a shape or a
   pattern. StoneMind never encourages or discourages a shape for its own sake: an empty triangle can be the right move,
   and a tiger's mouth can be the wrong one.
2. **Style is preference, not error or strength.** Style records what a player chooses among moves that a player of
   their rank would realistically consider. It is never a measure of skill, and a style is never a weakness in itself.
3. **Every claim is traceable and honest about uncertainty.** Every estimate links to the evidence behind it. Ranks are
   shown with a range. Where the evidence is thin, StoneMind says so.
4. **Original text and cited sources only.** Definitions and descriptions are written for StoneMind and cite their
   sources. No text or diagrams are copied. Tagged problem data from outside collections is used only with permission,
   and only for evaluation.

These principles serve the Charter's Invariants, in particular "Style diversity is valuable" and "Understanding the
player is more important than analyzing moves".

---

# The Three Graphs

StoneMind keeps three linked graphs over one shared vocabulary.

| Graph | Owner | Answers | Where specified |
|---|---|---|---|
| Go Ontology | shared, versioned, open data | "What is known about Go?" | this document |
| Player Ability Graph | the player (private, exportable) | "What can the player do?" | this document (headline); `docs/StoneMind-Heuristics-and-Inference-Engine.md` (maths) |
| Player Style Graph | the player (private, exportable) | "How does the player choose to play?" | `docs/StoneMind-Style-Model.md` |

## Go Ontology

Nodes for domains, concepts, techniques, goals, patterns and move forms, joined by typed edges, plus dictionary terms
and the style vocabulary (dimensions, archetypes, context factors). It is the same for every player.

## Player Ability Graph

The ability model is specified in `docs/StoneMind-Heuristics-and-Inference-Engine.md`. In headline:

- Ability is measured on a **rank-anchored scale**: "your life-and-death plays like about 5k (3k–7k); overall 2k".
- There is **one joint estimate per estimated concept**, with uncertainty. Estimates are **pooled through the
  hierarchy**, so evidence about a snapback also informs capturing techniques, the capturing domain and the overall
  level.
- Each evidence source has a measured **source offset**. The player's own **games anchor the scale**.
- **"Application"** is what games show. **"Understanding"** is what the player shows solving problems in isolation (the
  games view plus the tsumego offset). Explaining a concept in words is a later kind of evidence.

The types are in `packages/domain/src/understanding.ts`, which calls this graph the Player Understanding Graph.

## Player Style Graph

The style model is specified in `docs/StoneMind-Style-Model.md`. Style is a set of preference dimensions, each with a
location and a consistency, sliced by context (score state, phase, handicap and others). Named archetypes are derived
from the dimensions. Style evidence comes only from choices: each move counts by the probability that it was a
deliberate choice rather than an error, relative to a typical player of the player's rank.

The style vocabulary (dimensions, archetypes, context factors) is stored in the ontology document, so that ontology
nodes can link to it. Player style estimates are private.

---

# Node Kinds

| Kind | Meaning | Examples | Ability estimate |
|---|---|---|---|
| `Domain` | A top-level area of the game | `life-and-death`, `capturing-race`, `initiative` | yes, pooled from its children and its own evidence |
| `Concept` | An idea or skill | `eye-space`, `thickness`, `kikashi`, `miai` | yes |
| `Technique` | A purposeful tactical motif or method, or a family of them | `snapback`, `net`, `throw-in`; `capturing-tesuji`, `eye-tesuji` | yes |
| `Goal` | What a move or sequence tries to achieve | `kill`, `live`, `capture`, `connect` | yes |
| `Pattern` | A named configuration: an eye shape, a corner group, a stone shape | `bulky-five`, `l-group`, `carpenters-square`, `ponnuki`, `empty-triangle` | no |
| `MoveForm` | A geometric type of move | `hane`, `clamp`, `placement`, `descent`, `peep` | no |

`Domain`, `Concept`, `Technique` and `Goal` are the estimated kinds (`ESTIMATED_NODE_KINDS`).

**Patterns and move forms have no estimate and no polarity.** They are used to recognise what is on the board, to map
problem-collection tags, and to explain reviews. Evidence from a position that contains a pattern goes to the concepts
the pattern exercises (`EXERCISES`), never to the pattern. A review may say "the group's eye space was a bulky five;
the vital point was here". It never says "you are weak at bulky five".

## Polarity

Estimated nodes have a `polarity`: `skill` (the default) or `error`.

An error node is a failure form of a skill, linked to it by `FAILURE_OF`. Examples: `overplay` (of `attack`),
`aji-keshi` (of `kikashi`), `heavy` (of `light-play`), `thin` (of `thick-play`), `bad-shape` (of `good-shape`),
`overconcentration`. Evidence tagged with an error node updates the skill it fails.

## Assessment modes

Every estimated node declares how its estimate may be used.

| Mode | Meaning | May be called a strength or weakness |
|---|---|---|
| `direct` | A source with known reliability feeds it: a calibrated detector, problem tags, rule events | yes |
| `pooled` | Has an estimate, borrowed from parents, related nodes and low-weight soft tags. Shown as context ("probably near your fighting level") | no |
| `knowledge-only` | In the ontology for teaching, links and recommendations | no estimate |

Some concepts are hard to detect from a game record today. Kikashi, sente, miai, sabaki, aji and yosu-miru are examples.
These start as `pooled`. A node moves up a mode when a calibrated source with measured reliability exists for it
(Phase 8). The change is recorded per node in the change log.

## Other node fields

| Field | Meaning |
|---|---|
| `definition` | Original text per language. Names are not stored on nodes; they come from dictionary terms |
| `band` | Typical learning band, e.g. `"20k-12k"` |
| `detectability`, `detectionNote` | `high`, `medium` or `low`, and how the node is detected |
| `rulesNote` | Where the answer depends on the rule set (bent four in the corner, superko) |
| `commonMisunderstandings` | Original text |
| `attributes` | Flat values only. Variants of a pattern and secondary classification axes live here |
| `externalMatches` | Links to outside vocabularies: `scheme`, `ref` (the outside name as written), `kind` (`exact`, `close`, `broad`, `narrow`, `related`, read from the node to the outside name) and a `note` where the match is not exact. Each scheme has a source `src-<scheme>` |
| `sources`, `since` | Citations, and the ontology version that introduced the node |

## The twelve domains

| Domain | Covers | Starting mode |
|---|---|---|
| `fundamentals` | liberties, shortage of liberties, reading, vital point, double threat, move order, sacrifice | `direct` |
| `capturing` | ladders, nets, snapbacks, connect-and-die, squeezes and other capturing techniques | `direct` |
| `connection-and-cutting` | connectivity, cutting points, crosscuts, bridging under | `direct` |
| `life-and-death` | group status, eyes, eye space, seki, nakade, killing and living techniques | `direct` |
| `capturing-race` | liberty counting, outside and shared liberties, eye-versus-no-eye races | `direct` |
| `ko` | ko fights, ko threats and kinds of ko | `direct` |
| `shape` | good and bad shape, shape points, honte, light and heavy, thick and thin | `direct` |
| `fighting` | attack, defence, weak and strong groups, sabaki, overplay, trades | `direct` |
| `initiative` | sente, gote, tenuki, kikashi, aji, miai, timing | `pooled` |
| `whole-board-strategy` | fuseki, joseki, direction of play, influence, thickness, territory, moyo, positional judgment | `pooled` |
| `endgame` | yose, endgame values, reverse and double sente, endgame order | `direct` |
| `principles` | efficiency, balance, flexibility, timing | `knowledge-only` |

The full concept inventory is not listed in this document. It is the content of `packages/ontology/src/ontology.json`,
and a concept catalogue is generated from that file.

---

# Relationship Types

Concepts do not exist on their own. StoneMind models the relationships between them with a fixed set of typed edges.

| Type | Direction | Allowed kinds (from → to) | Acyclic | Used for |
|---|---|---|---|---|
| `IS_A` | kind → class | Concept, Technique, Goal → the same kinds (domains are roots) | yes, together with `PART_OF` | "A kind of": snapback IS_A capturing-tesuji IS_A tesuji. Several parents allowed. The main source of the starting estimate |
| `PART_OF` | component → whole | Concept, Technique, Goal → Domain, Concept, Technique | yes, together with `IS_A` | "A component of": liberty-counting PART_OF capturing-race; ko-threat PART_OF ko-fight. Feeds the starting estimate |
| `APPLIED_IN` | technique → setting | Technique, Concept → Domain, Concept | yes | "Used in": throw-in APPLIED_IN life-and-death. Feeds the starting estimate with a smaller weight, and says which setting a piece of evidence also informs |
| `SERVES` | technique → goal | Technique, Concept → Goal | no check | The purpose axis: snapback SERVES capture. Evidence is shared with the goal |
| `REQUIRES` | dependent → prerequisite | Domain, Concept, Technique → the same kinds | yes | Learning paths and recommendations: invasion REQUIRES life-and-death |
| `USES` | motif → component | Concept, Technique → Concept, Technique, MoveForm | yes | Detection and explanation: snapback USES throw-in; eye-stealing-placement USES placement |
| `EXERCISES` | pattern → concept | Pattern → Concept, Technique, Domain, Goal | no check | Where evidence from a position containing the pattern goes, with a `weight`: bulky-five EXERCISES nakade, eye-space |
| `RESULTS_IN` | situation → outcome | Domain, Concept, Technique → Domain, Concept, Technique, Pattern | no | What a situation can lead to: capturing-race RESULTS_IN seki, ko |
| `SUPPORTS` | enabler → beneficiary | Domain, Concept, Technique → the same kinds | no | Strategic usefulness: thickness SUPPORTS attack |
| `FAILURE_OF` | error → skill | error node → skill node | yes | Mistakes count as evidence on the skill they fail |
| `CONTRASTS_WITH` | symmetric | Concept, Technique ↔ Concept, Technique | no check | Opposites: territory and influence, light-play and heavy |
| `OVERLAPS_WITH` | symmetric | any node ↔ any node, except move forms | no check | Concepts that share ground. The `note` is required and must say how the two differ |
| `EXPRESSES` | concept → style dimension | Concept, Technique → style dimension | no check | Choosing this concept is a style signal. Carries `pole` and `strength` |
| `ENABLES` | ability → style dimension | Domain, Concept, Technique → style dimension | no check | Skill at this concept makes a style workable. Carries `pole` and `strength` |
| `LEANS` | archetype → style dimension | archetype → style dimension | no check | Defines an archetype. Carries `pole` and `weight` |
| `DENOTES` | term → meaning | Term → ontology node, style dimension or archetype | no check | Names in every language. Carries `preferred` and `sense` |

The allowed kinds and acyclicity of each type are declared once, in `@stonemind/ontology` (`EDGE_RULES`), and enforced
by the validator.

## Rules

- **One canonical direction per type.** Each relationship is stored once, in the direction shown. There are no inverse
  types ("prerequisite for" is `REQUIRES` read backwards).
- **Symmetric types** (`CONTRASTS_WITH`, `OVERLAPS_WITH`) are stored with `from < to`, so each pair appears once.
- **Direct prerequisites only.** `REQUIRES` names the immediate prerequisite. Indirect ones are found by following the
  graph, never stored.
- **`REQUIRES` stays out of the pooling maths in v1.** Prerequisites shape learning paths and recommendations. They do
  not link ability estimates.
- **Every estimated node except domains and goals has at least one `IS_A` or `PART_OF` parent.** Goals form their own
  axis and take the overall level as their only parent.

## Exported as SKOS

`IS_A` exports as `skos:broader` (generic) and `PART_OF` as `skos:broader` (partitive; ISO 25964 distinguishes the
two), with StoneMind's own `sm:partOf` beside it. The symmetric types export as `skos:related`. Every other type exports
as a StoneMind sub-property of `skos:semanticRelation`. Edge properties (`pole`, `weight`, `strength`, `note`) cannot be
expressed in plain SKOS and are dropped. Labels follow SKOS-XL, so each term stays a resource of its own, and romanized
forms are hidden labels with language tags such as `ja-Latn-hepburn`. The namespace is an interim choice (see
`docs/OPEN-QUESTIONS.md`).

## Dropped relationship types

| Dropped | Why |
|---|---|
| `BROADER` | Split into `IS_A`, `PART_OF` and `APPLIED_IN`, which mean different things and feed the estimates differently |
| `RELATED_TO` | Too vague to act on. Each use became `OVERLAPS_WITH`, `SUPPORTS` or `CONTRASTS_WITH` |
| `DEPENDS_ON`, `PREREQUISITE_FOR` | The same relation in opposite directions. Merged into `REQUIRES` |
| `LEADS_TO`, `PRODUCES` | Merged into `RESULTS_IN` |
| `INFLUENCES`, `REINFORCES`, `EMERGES_FROM` | No use found. Re-added only if a real use appears |

---

# The Hierarchy Rule

Larger topics connect to their subsets in three ways. Choose the link by this rule:

- **`IS_A`**: every instance of the child is an instance of the parent. "A snapback is a capturing tesuji."
- **`PART_OF`**: the child is a component or step of the parent. "Liberty counting is part of handling a capturing
  race."
- **`APPLIED_IN`**: the child is used in the parent setting, but is not a kind of it. "A throw-in is used in life and
  death", although a throw-in is not a kind of life and death.

## Worked example: the tesuji families

`tesuji` is a Concept, APPLIED_IN capturing, life-and-death, capturing-race, connection-and-cutting and endgame. Family
nodes group the techniques beneath it. The families carry estimates of their own.

```text
tesuji
├─ capturing-tesuji  ◄IS_A─ ladder, loose-ladder, net, snapback, connect-and-die, squeeze,
│                           under-the-stones, double-atari, ...
├─ eye-tesuji        ◄IS_A─ eye-stealing-placement, two-one-point, falsify-eye, ...
├─ liberty-tesuji    ◄IS_A─ increase-liberties, reduce-liberties, ...
├─ connection-tesuji ◄IS_A─ watari, wedge-tesuji, crosscut, ...
├─ sacrifice-tesuji  ◄IS_A─ throw-in, squeeze, sending-two-returning-one, ...
└─ endgame-tesuji    ◄IS_A─ monkey-jump, first-line-hane-connect, ...

snapback ─IS_A──────→ capturing-tesuji
         ─USES──────→ throw-in
         ─SERVES────→ capture
         ─APPLIED_IN→ life-and-death, capturing-race

throw-in ─IS_A──────→ sacrifice-tesuji
         ─APPLIED_IN→ life-and-death, capturing-race, connection-and-cutting
```

A node may have several `IS_A` parents: a squeeze is both a capturing tesuji and a sacrifice tesuji.

The same pattern is used elsewhere where it fits: an attack family and a defence family in fighting, kinds of ko by the
nature of the fight, and endgame techniques. Joseki and fuseki families come in a later content release.

## Goals

Goals are a separate axis: what a move or sequence is trying to achieve. They are the same list as the "goal" facet of
problem import, so "Black to kill" maps straight onto a goal.

`kill` · `live` · `capture` · `escape` · `connect` · `cut` · `gain-liberties` · `reduce-eye-space` · `gain-tempo` ·
`make-seki` · `win-ko`

Goals carry estimates ("you find killing moves well but miss liberty-gaining ones"). Techniques and concepts reach them
through `SERVES`.

Ids are unique across all kinds of record. Two goal names are also used by other nodes: `reduce-eye-space` is also a
technique and `cut` is also a move form. Phase 1 gives one of each pair a distinct id.

---

# How Concepts Overlap

Go concepts overlap. A stone can be a kikashi, a probe and a mistake depending on its timing. StoneMind does not
remove these overlaps by forcing each idea into one box. It models them with typed edges, and every `OVERLAPS_WITH` edge
says how the two concepts differ.

| Overlap | How it is modelled |
|---|---|
| kikashi, yosu-miru, aji-keshi | One "forcing move" family in `initiative`. `yosu-miru` OVERLAPS_WITH `kikashi`: a kikashi gains, a probe asks. `aji-keshi` is an error node, FAILURE_OF `kikashi`: the same move, badly timed |
| miai and sabaki | `miai` OVERLAPS_WITH `sabaki`: miai is a structure; sabaki creates it |
| sabaki and its neighbours | `sabaki` OVERLAPS_WITH `light-play`, `sacrifice`, `furikawari` and `shinogi` |
| thickness | Three separate things. `thickness` (atsumi) is the whole-board asset, which SUPPORTS attack. `thick-play` (atsui) is the quality of a move, in `shape`. Solidity as a preference is a pole of a style dimension, in the style graph |
| light and thin | `light-play` is a choice; `thin` is a defect. `thin` is an error node, FAILURE_OF `thick-play`, and CONTRASTS_WITH `light-play`. `heavy` is FAILURE_OF `light-play` |
| atari, self-atari, capture | `atari` is a pattern: the one-liberty state. It EXERCISES `liberties` and the goals `capture` and `escape`. `self-atari` is a move form with no error marking: a losing self-atari is evidence against liberties or reading, a correct one is evidence for a throw-in or sacrifice. `capture` is a goal only, which removes a duplicate. Beginner emphasis comes from the `liberties` band and from teaching content |

---

# The Go Terms Dictionary

A `Term` is a word or phrase in one language. Terms are kept apart from the nodes they name, because terms and nodes
are many-to-many:

- One node has several terms per language. The ladder is シチョウ (shichō) in Japanese, 征子 (zhēngzi) in Chinese and
  축 (chuk) in Korean.
- One term can have several senses. Korean 수 (su) means both a liberty and a move. "Thickness" has several senses in
  English.
- Some English Go terms are Japanese loanwords: sente, gote, aji, miai, sabaki.
- Some similar-looking terms are false friends. Chinese 扑 (pū) is a throw-in; 倒扑 (dàopū) is a snapback.

## Languages and romanization

Terms are recorded in five languages: `en`, `ja`, `zh-Hans`, `zh-Hant`, `ko`.

| Language | Romanization | Stored as |
|---|---|---|
| Japanese | Hepburn with macrons, plus an ASCII form | `hepburn` |
| Chinese | Pinyin with tone marks, plus a toneless form | `pinyin` |
| Korean | Revised Romanization, plus McCune–Reischauer where Go literature uses it ("paduk") | `revised-romanization`, `mccune-reischauer` |

A term records its `written` form in its own script, the kana `reading` for Japanese, `romanizations`, a
`literalMeaning` (geta = "wooden clogs"), a `usageNote` (regional use, register, false-friend warnings) and its
`sources`. A term that names no node (komi, nigiri, byo-yomi) belongs to a glossary entry (below).

## Glossary entries

A general Go word that is not a concept (komi, nigiri, byo-yomi, tengen, kyu) is a `GlossaryEntry`: an `id`, a `topic`
(`rules`, `scoring`, `equipment`, `board`, `play`, `timing`, `ranks`, `competition`, `etiquette` or `proverbs`), an
original `definition`, an optional `note`, `sources`, and `terms`, the ids of the terms that name it. The first term of a
language is the one shown. An entry carries no estimate and no edges, so it stays out of the concept graph; a word that a
node already covers gets no entry. Each term belongs to at most one entry. Entries share the id space of every other
record. A proverb entry says in its `note` that it is a rule of thumb, judged in its position.

`buildGlossary(doc, lang)` makes the glossary the app and the site show: entries grouped by topic and sorted by the name
shown, falling back to English where a language has no term. `findGlossaryEntries(doc, text)` finds an entry by any
written form or romanization. The SKOS export carries each entry as a `sm:GlossaryEntry` concept.

## Links

`Term -[DENOTES {preferred, sense}]-> node`. Each node's label in each language is its preferred term: one source of
truth, so labels are not stored on nodes. A term may denote several nodes, each with a `sense` note.

Search aliases are terms too. "Undercut" is not a node: it is an English term with two senses, denoting
`reduce-eye-space` (the edge undercut) and `watari` (connecting underneath).

## What the validator checks

- Every term is sourced, and each node has exactly one preferred English term (that is its name).
- Each target has at most one preferred term per language.
- Hepburn is recomputed from the kana reading, and Revised Romanization from Hangul, by StoneMind's own code, in
  `packages/ontology`. Hepburn is held to its macrons. A form marked `reviewed` is not recomputed: it was checked by
  hand because Go literature spells it differently.
- Pinyin is checked for shape (syllables, tone marks consistent with the toneless form) and stored and reviewed by hand.
  McCune–Reischauer is stored and reviewed by hand. Using an outside dictionary such as CC-CEDICT (CC BY-SA) would need
  the owner's approval.
- A romanization scheme is allowed only for its language: Hepburn for Japanese, Pinyin for Chinese, Revised
  Romanization and McCune–Reischauer for Korean.
- Completeness (a finding, driven to zero in Phase 1): every estimated node has a preferred term in each of the other
  four languages. Where Korean or traditional Chinese has no term in use, the node records that, with a source
  (`noTerm`).

## Scope

- **Phase 1:** terms for every ontology node.
- **Phase 1b:** general Go vocabulary that names no node (about 160 entries: rules, scoring, equipment, board points,
  play, timing, ranks, competition, etiquette, common proverbs) as glossary entries, and a glossary generated from them.

The dictionary serves search (any script or romanization finds the node), problem-tag import (Chinese and romaji tags
map through terms), a player setting for how Go terms are shown, AI-provider prompts, and the glossary.

---

# How Evidence Reaches Estimates

The full update method is in `docs/StoneMind-Heuristics-and-Inference-Engine.md`. This section says which edges carry
evidence.

An item of evidence (a problem attempt, a move in a game) is tagged with one or more nodes, each with a probability.
Any share of the evidence that no tag claims goes to the overall level, rather than being forced onto a concept.

| Edge | Role in the estimates |
|---|---|
| `IS_A`, `PART_OF`, `APPLIED_IN` | Pooling. Each node's starting estimate is built from its parents, `IS_A` weighted most, then `PART_OF`, then `APPLIED_IN`. Evidence on a node then informs its parents and siblings through the joint estimate |
| `APPLIED_IN` | Also says where a piece of evidence occurred: a technique played in a capturing race shares its evidence with `capturing-race` |
| `SERVES` | A tagged technique shares its evidence with the goals it serves |
| `EXERCISES` | Evidence from a position containing a pattern goes to the nodes the pattern exercises, by `weight` |
| `FAILURE_OF` | Evidence tagged with an error node updates the skill it fails, as a negative outcome |

`REQUIRES`, `USES`, `RESULTS_IN`, `SUPPORTS`, `CONTRASTS_WITH`, `OVERLAPS_WITH` and `DENOTES` carry no evidence. They
serve learning paths, detection, explanation and naming. `EXPRESSES`, `ENABLES` and `LEANS` belong to the link between
ability and style.

## Example: a bulky five

`bulky-five` is a pattern, so it has no estimate. It EXERCISES `nakade` and `eye-space`.

1. **A problem** tagged "Bulky Five" by its collection maps through `EXERCISES` to `nakade` and `eye-space`. A
   first-attempt failure updates those concepts, and a little of life-and-death and the overall level.
2. **The player's own game.** A group's eye space is a bulky five and the vital point is the right move. The player's
   move is judged by how likely it is at each rank. The evidence goes to `nakade` and `eye-space`.
3. **A missed opportunity.** The opponent leaves the vital point open and the player plays elsewhere at a large loss.
   That is evidence on the same concepts, although the player never played inside the shape.
4. **No information.** The position is settled, or every rank would play the same move. Nothing updates.

---

# Linking Ability to Style

Three edge types connect the ontology to the style graph.

- **`EXPRESSES`** (concept → dimension pole): choosing this concept is a style signal. Examples: `furikawari` expresses
  trading; `tenuki` expresses playing away; `honte` expresses solidity; `moyo` expresses influence; `invasion` expresses
  territory; `ko-fight` expresses volatility.
- **`ENABLES`** (ability → dimension pole): skill at this concept makes a style workable. Examples: life-and-death,
  capturing-race and reading enable a fighting style; sabaki and shinogi enable a territorial style that invades deep;
  positional judgment and counting enable simplifying when ahead.
- **`LEANS`** (archetype → dimension pole): defines a named archetype by weights on the dimensions.

The dimension ids and poles are defined in `docs/StoneMind-Style-Model.md`.

## Strengths and weaknesses

Strengths are not simply high skill. A strength is demonstrated, repeatable and useful.

Weaknesses are not simply mistakes. A weakness is a recurring limitation that affects the player's goals. It may be
`potential` (repeated) or `confirmed` (repeated across games, over time, and supported by more than one source).

Both are derived from the estimates. They are never stored as the source of truth.

## Style-limiting weaknesses and style-amplifying strengths

A **style-limiting weakness** is a weakness that stops the player expressing their preferred style. An aggressive
fighter who is weak at life and death sees attacks fail. The player should not stop attacking. The player should
improve the skill that supports their attacks.

These are **computed from the graph**, not flagged by hand:

1. The player's style is confidently at a pole of a dimension.
2. A `direct` concept has an `ENABLES` edge to that pole.
3. The concept is weaker than the player's overall level with probability above about 0.8, on evidence from games
   played in that style.

The weakness then carries a `limitsStyle` record (`StyleImpact`): the dimension, the pole, the `ENABLES` edge and the
evidence behind both ends. A **style-amplifying strength** is the mirror case and carries `amplifiesStyle`.

One case stays ambiguous by design. A player who calmly avoids fights *because* they cannot read them, at little point
cost, is recorded as having a calm style. That is their revealed preference. The `ENABLES` edges let coaching point out
that the style may be limited by reading.

## Coaching priorities

StoneMind optimises for:

1. The player's goals.
2. Preserving their style.
3. Reducing weaknesses, style-limiting ones first.
4. Amplifying strengths.
5. Long-term understanding.

Not every weakness deserves equal attention.

---

# Assessment and Reporting Rules

- A concept is reported as a **rank with a credible range** (80%), for example "about 5k (3k–7k)", alongside its
  difference from the player's overall level.
- StoneMind calls a concept a **strength or weakness only when** the probability that it differs from the overall level
  is above about 0.8 **and** the node is `direct`.
- Otherwise it says **"not enough evidence yet"**. A `pooled` node is shown only as context, never as a finding.
- Every claim links to its evidence.

In the types, this is `ConceptAssessment.finding`: `strength`, `weakness`, `no-difference` or `insufficient-evidence`.

Each concept sees only a small share of a player's moves, so per-concept ranges stay wide for a long time. These rules
keep the claims honest while they do.

---

# The JSON Document Format

The ontology is authored as one JSON document shaped as a property graph: flat lists of records with stable ids. The
exact types are in `packages/domain/src/ontology.ts`; this is the outline.

```ts
interface OntologyDocument {
  format: "stonemind-ontology";
  formatVersion: 1;
  ontologyVersion: string;        // semver of the content
  nodes: OntologyNode[];
  terms: Term[];
  edges: OntologyEdge[];
  sources: Source[];
  styleDimensions: StyleDimension[];
  archetypes: Archetype[];
  contextFactors: StyleContextFactor[];
  changes: OntologyChange[];      // append-only change log
}

interface OntologyEdge {
  id: string;                     // `${type}|${from}|${to}`
  type: EdgeType;
  from: string;
  to: string;
  status: "active" | "draft" | "deprecated";
  weight?: number;                // IS_A, PART_OF, APPLIED_IN, EXERCISES, SERVES
  strength?: number;              // EXPRESSES, ENABLES
  pole?: "left" | "right";        // EXPRESSES, ENABLES, LEANS
  preferred?: boolean;            // DENOTES
  sense?: string;                 // DENOTES
  note?: string;                  // required on OVERLAPS_WITH
  sources: string[];
  since: string;
}
```

## Ids

- Node ids are plain kebab-case (`snapback`, `life-and-death`). Term ids start with `term-` (`term-ja-shicho`), source
  ids with `src-`, and no other record may use those prefixes. Edge ids are `${type}|${from}|${to}`.
- Ids are **unique across all record kinds** in the document (nodes, terms, style dimensions, archetypes, context
  factors and sources). The `kind` is a field, not part of the id.
- Ids are **never reused**. A node that is no longer wanted is set to `deprecated`, with `replacedBy` naming the node or
  nodes that took its place. It stays in the document so player data that names it can be migrated.

## Versioning

- `ontologyVersion` is semver: patch for text fixes, minor for added nodes or edges, major for splits, merges and
  removals.
- `changes` is an append-only log of `add`, `edit`, `deprecate`, `split` and `merge` operations, each with the version
  and time it happened.
- Every player record built on the ontology (`AbilityEstimate`, `StyleEstimate`) records the `ontologyVersion` its ids
  refer to.
- On load, a migrator replays the changes after that version. A **split** copies the parent's estimate to each child
  with a larger uncertainty. A **merge** combines the estimates by precision weighting.

## Rules that keep a graph-database migration open

The JSON is designed to load into a Cypher/GQL store later without redesign.

- Flat lists of nodes and edges, never nested.
- Records refer to each other by id, never by name.
- One canonical direction per edge type.
- Each edge type declares its allowed source and target kinds.
- No parent ids or path strings on nodes.
- Direct prerequisites only.
- No engine-internal or database-internal ids.
- Flat property values only.
- Evidence is a record of its own, not a property on an edge.
- History is append-only.
- Queries go through named repository functions (`prerequisitesOf`, `childrenOf`, and so on): an in-memory version
  now, a Cypher version later. No raw query language spread through app code.
- No embedded graph database yet. The candidates reviewed are archived, dormant or pinned to old versions.
- SKOS and JSON-LD are an export view, not the store. No OWL reasoning.

Inference does not run in a graph database. The joint ability model is a vector and a covariance matrix. The graph
stores the ontology, the evidence and the estimate records; the joint state is a cache that can be rebuilt from the
evidence log.

---

# Content and Validation Rules

## Content

- All definitions, descriptions and notes are original text.
- Every node and every edge cites at least one source. Validation is against the Go literature (Sensei's Library, the
  standard books on tesuji, life and death, direction of play, attack and defence, and others), cited per record.
- No copied text or diagrams. Joseki lines are looked up only where a licence allows.
- Problem data tagged by outside collections needs permission and is used only for evaluation. Each collection's
  conventions (for example whether a ko counts as failure) are recorded on import.
- Where the answer depends on the rule set, the node carries a `rulesNote`.

## Validation

The validator in `packages/ontology` (`validateOntology`) reports two classes of finding.

**Errors** (the document must have none):

- Format and version: another document format; a version that is not major.minor.patch; a `since` after the document's
  version.
- Ids: not kebab-case, not unique across the document, or using a reserved prefix.
- Records: a node without an English definition; a record that cites no source, or cites one that does not exist.
- Kinds: `assessment` missing on an estimated kind, or present on a pattern or move form; `polarity` on anything but a
  concept or technique; an error node not linked by `FAILURE_OF` to the skill it fails, or `FAILURE_OF` between the
  wrong kinds of node.
- Edges: an id that is not `${type}|${from}|${to}`; an edge stored twice; an endpoint that does not exist or is not a
  node, term, style dimension or archetype; an edge pointing at itself; a source or target kind not allowed for its
  type; a symmetric edge not stored with `from < to`; a missing `pole`, `weight` or `note` where its type needs one, or
  one where it does not belong; a `weight` or `strength` outside 0 to 1; an active edge that touches a deprecated node.
- Hierarchy: a concept or technique with no `IS_A` or `PART_OF` parent (goals and domains are exempt); a cycle in
  `IS_A` and `PART_OF` together, or in `APPLIED_IN`, `REQUIRES`, `USES` or `FAILURE_OF`.
- Terms: an unknown language; an empty written form; a term that denotes nothing, belongs to no glossary entry and has no definition; a node without
  exactly one preferred English term; more than one preferred term per language for a target; a romanization that
  fails the checks above.
- Deprecation: `replacedBy` missing on a deprecated node or present on an active one, or naming an unknown record.
- Glossary entries: an unknown topic; no English definition; no term, an unknown term, no English term, or a term listed by
  two entries; a missing source.
- External matches: an unknown kind, an empty reference, the same reference twice on a node, or a scheme with no source
  `src-<scheme>`.
- Style records: missing names, poles or descriptions; a context factor with fewer than two levels or a repeated level.
- Change log: an entry naming an unknown id, a version after the document's or out of order, or no date; a deprecated
  node with no `deprecate`, `split` or `merge` entry; a `deprecate` or `merge` that disagrees with the node's
  `replacedBy`; split weights that do not match the targets.

**Completeness findings** (the document is sound but not finished; content releases drive them down; glossary entries with no term in a language are reported as `glossary-gap`):

- An estimated node without a preferred term in Japanese, Simplified Chinese, Traditional Chinese or Korean, and without
  a recorded `noTerm` for that language.
- An estimated node whose only sources are the project's own notes (no literature source).
- A `direct` node with no `detectability`.

The tests pin the current completeness findings of the shipped ontology, so a new gap must be a deliberate decision.

---

# What Is Not in the Ontology

- **Learning and study-habit concepts.** The v0.1 seed's learning concepts (pattern recognition, conceptual
  understanding, practical application, review discipline, reflection) were dropped. The ontology describes Go, not
  study habits.
- **Named professionals.** StoneMind does not compare players with named professionals. Styles are described by
  archetypes only.
- **Style vocabulary as concepts.** Aggression, risk tolerance, territory orientation and the like are not ontology
  nodes. They live in the style graph as dimensions, and concepts link to them with `EXPRESSES` and `ENABLES`.
- **Estimates for shapes and move forms.** See Node Kinds.
- **The concept inventory itself.** It is data, not specification (see below).

---

# Where Things Live

| What | Where |
|---|---|
| The ontology data | `packages/ontology/src/ontology.json` (replaces `seed.json`); also exported as `@stonemind/ontology/ontology.json` |
| The types | `packages/domain/src/ontology.ts`, `style.ts`, `understanding.ts` |
| Edge rules, validator, queries (`OntologyIndex`), romanization checks, SKOS/JSON-LD export | `packages/ontology` (`rules.ts`, `validate.ts`, `query.ts`, `romanization.ts`, `skos.ts`) |
| The concept catalogue | Generated from the JSON in Phase 1 |
| Ability and style maths | `docs/StoneMind-Heuristics-and-Inference-Engine.md` |
| Style dimensions and archetypes | `docs/StoneMind-Style-Model.md` |

## Phased plan

The ontology work is planned in phases, each shippable on its own. Phase 0 is this specification, the JSON format and
the validator. Phase 1 writes the content (about 230 nodes with definitions, terms and citations); its tactics, shape,
fighting, initiative, whole-board and endgame content is in `ontology.json` (version 0.3.0, 202 active nodes, every one
citing a literature source), and the style links for the new nodes and the problem-tag mappings follow separately.
Phase 1b is the general Go vocabulary (162 glossary entries, in `ontology.json` since version 0.5.0). Phase 2 builds the inference core, tested by simulation. Phase 3 adds tsumego evidence, Phase 4
board detectors, Phase 5 game-review evidence, Phase 6 the style engine, Phase 7 teaching games, Phase 8 classifiers and
calibration, and Phase 9 the move to a graph database once Smaltworks is available. The phase details and their
progress are tracked in the project's plan notes and issues; porting KataGo's human-like model to the browser engine is
tracked separately, as issue #163.

---

# Resolved Questions

This specification resolves `docs/OPEN-QUESTIONS.md` sections 1–7.

| § | Question | Resolution |
|---|---|---|
| 1 | Cycle between Direction of Play and Whole Board Judgment | `direction-of-play` REQUIRES `influence` and `thickness`; `positional-judgment` (formerly Whole Board Judgment) REQUIRES `counting`, `influence` and `territory`; the two are linked by `OVERLAPS_WITH`. No cycle |
| 2 | 21 names referenced but never defined | Shape, Fighting and Endgame become domains. Tactics maps to the tactical domains. Opening Balance → `balance`. Scoring and Endgame Decisions → `counting`, `endgame-order`. Weaknesses → `cutting-points`, `weak-group`. Overconcentration becomes a node. Strategic Pressure → `attack`. Reduction and Invasion Decisions → `reduction`, `invasion`. Shape Recognition → `good-shape`. Strategic Decisions → `positional-judgment`. Secure Profit → `territory`. Tactical Variation → the volatility style dimension. Future Development → `aji`. Memorization, Experience, Improvement and Self-Awareness are dropped |
| 3 | Aliases chosen during encoding | Replaced by ids plus dictionary terms. Name resolution goes away |
| 4 | Framework vs. Framework Development | Merged into `moyo` |
| 5 | Relationship taxonomy | The Relationship Types section |
| 6 | Style concepts vs. style dimensions | Style lives in the style graph; concepts link to it with `EXPRESSES` and `ENABLES` |
| 7 | Inconsistent style dimension names and count | Seven revised dimensions, defined in `docs/StoneMind-Style-Model.md`, which the Data Model and Roadmap follow |

---

# Ultimate Objective

The ontology should eventually allow StoneMind to answer:

- What kind of player is this?
- What does this player understand?
- What doesn't this player understand?
- Why do they make the mistakes they make?
- What strengths define them?
- What weaknesses hold them back?
- What should they study next?
- How can they become a stronger version of the player they already are?

The purpose of the ontology is not to model Go.

The purpose of the ontology is to help players unlock their Go.
