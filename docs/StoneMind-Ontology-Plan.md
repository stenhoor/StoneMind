# StoneMind Ontology v1: Design Decisions and Phased Implementation Plan

Status: **approved design, kept as the record of the decisions.** Written 2026-11-30 as a plan-mode draft and approved by the
owner; Phases 0, 1, 1b and 1f are built and merged (PRs #166, #171, #173, #174). Phases 2 to 9 are still to do.
**Where this document and the code differ, the specification (`StoneMind-Ontology-Design.md`) and `OPEN-QUESTIONS.md` win.**
The differences found while building are listed at the end, under "Changes made while building". The ontology work is
handed over in issue #176.
Inputs: review of `docs/` (Charter, Ontology Design, Ontology Seed, Style Model, Heuristics & Inference, Data Model,
Technical Architecture, OPEN-QUESTIONS §1–7), `packages/ontology`, `packages/domain`, the engine-webgpu query settings;
five research reports (tactics taxonomy, strategy & style, Bayesian modelling, KataGo signals & classifiers,
graph modelling & migration). Owner decisions from two interview rounds are in §1.

---

## 0. Summary

StoneMind gets **three linked graphs over one shared vocabulary**:

1. **Go Ontology** (shared, versioned, open data): ~227 nodes in 12 domains: tactics, shape, fighting, initiative,
   whole-board strategy, endgame, principles, plus a **goal** axis (kill, live, capture, connect, …) and non-estimated
   *patterns* and *move forms*. Larger topics connect to their subsets in three ways: a kind of (`IS_A`), a part of
   (`PART_OF`) and used in (`APPLIED_IN`). For example, snapback IS_A capturing-tesuji IS_A tesuji, SERVES capture, and is
   APPLIED_IN life-and-death and capturing races. Other typed links say how concepts *overlap*, *support*, *require*,
   *use*, *result in* and *fail* (error forms).
2. **Player Ability Graph** (private, exportable): one Bayesian estimate per concept on a **rank-anchored scale**
   ("your life-and-death plays like ~5k (3k–7k); overall 2k"). The ontology hierarchy links the estimates, so evidence
   about a snapback also informs capturing techniques and the overall level. The specs' understanding/application split
   becomes **one ability plus a measured offset for each evidence source** (games anchor the scale, tsumego measure
   solving in isolation).
3. **Player Style Graph** (private, exportable): **7 revised preference dimensions**, each a location *and* a
   consistency, reported by context (ahead/behind, phase, handicap). Named **archetypes** are derived from them. Style
   evidence comes only from *choices*: each move counts by the probability that it was a deliberate choice rather than
   an error, measured relative to a typical player of the player's rank. This is the principled form of the owner's
   "weight by KataGo score loss".

The ontology connects ability to style with `EXPRESSES` and `ENABLES` edges, which is what makes
**style-limiting weaknesses** and **style-amplifying strengths** computable (Ontology Design spec).

Data is authored as **property-graph-shaped JSON** (flat nodes and edges, stable ids, one canonical direction per edge
type). It can be exported as SKOS/JSON-LD and moved into a Cypher/GQL store when Smaltworks arrives, with no
architectural change.

---

## 1. Decisions taken in interview

| # | Decision | Choice |
|---|---|---|
| D1 | "Undercut" | Not a specific term; a general capture. Becomes a search alias, not a node (§4.9) |
| D2 | Style representation | Dimensions are the core latent variables; archetypes are derived labels |
| D3 | Preference vs. inability | Owner's idea, made principled: weight each move by P(deliberate choice), which falls with score loss; style relative to a rank-typical player |
| D4 | Ability scale | Rank-anchored per concept |
| D5 | Tag sources | Rule-based detectors, KataGo signals, opt-in LLM/decision models (BYO AI), problem-collection metadata, player/teacher tags |
| D6 | Priors | Curated providers first; explore a classifier (ML or a decision model such as Jev) as an extra input, after testing |
| D7 | Size | ~150–250 nodes, layered |
| D8 | Format | JSON now; plan for graph-DB migration; avoid choices that block it |
| D9 | Teaching games | StoneMind (KataGo) is the teacher |
| D10 | Validation | Literature; every node and edge carries citations |
| D11 | Old open questions | Settle OPEN-QUESTIONS §1–7 in this effort |
| D12 | Human-like model | Pluggable "rank likelihood" source; native KataGo human model now; browser fallback from score loss; porting the model to engine-webgpu is a separate engine task |
| D13 | Style dimensions | Revised 7 (§5.1) |
| D14 | Style weighting | Choice-or-error weighting relative to the rank-typical player (§6.6) |
| D15 | Understanding/application | One ability + source offsets (§6.4) |
| D16 | Concepts not yet detectable | Each node declares its assessment mode: `direct` / `pooled` / `knowledge-only` (§3.3) |
| D17 | Gold test set | Deferred. v1 uses auto-labels (detectors + KataGo, checked by sampling) and literature examples |
| D18 | Estimated node kinds | All but move forms (and, after D31, patterns) |
| D19 | First evidence source | Tsumego first, then game review |
| D20 | Content licensing | Original text, cited; copy no text or diagrams; permission needed for any tagged problem data (evaluation only) |
| D21 | Display | Rank with credible range. Call a strength or weakness only when P > ~0.8, otherwise "not enough evidence yet" |
| D22 | Canonical rank axis | KGS-like (the human-model axis); server ranks map onto it through offsets that are priors |
| D23 | Professional comparisons | **Archetypes only.** No named professionals in the product |
| D24 | Board detectors | New package `@stonemind/tactics` (depends on rules) |
| D25 | v0.1 learning concepts | **Dropped** (no study-habits scheme) |
| D26 | Spec documents | Rewrite `StoneMind-Ontology-Design.md` as the spec; generate the concept catalogue from the JSON; retire `StoneMind-Ontology-Seed.md` |
| D27 | Ids | Plain kebab-case, unique across all kinds; `kind` is a field |
| D28 | Tuning values | Ship the defaults; record them in OPEN-QUESTIONS; tune in the Phase 2 simulation |
| D29 | Problem conventions | Recorded per collection on import; a ko answer gets partial credit 0.5 unless the collection says otherwise |
| D30 | Human-model port to engine-webgpu | Owner opens a separate engine work item; filed as GitHub issue #163 |
| D31 | Shape granularity | **General shape concepts only.** Named shapes (eye shapes, corner groups, tiger's mouth, empty triangle, …) become `Pattern` nodes with no ability estimate, used to spot what's on the board, map problem tags and explain reviews. Evidence goes to the general concept (shape, good-shape, eye-space, nakade, …) |
| D32 | Right move, right time | **Design rule:** evidence measures whether a move was right *in its position* (rank likelihood, score loss). It never measures how often a player uses a particular shape or pattern, so StoneMind never encourages or discourages a shape for its own sake |
| D33 | Hierarchy links | `BROADER` is replaced by three links: `IS_A` (a kind of), `PART_OF` (a component of) and `APPLIED_IN` (a technique used in a domain or situation). A purpose axis is added: node kind `Goal` with `SERVES` links |
| D34 | Mid-level families | Family nodes (capturing-tesuji, eye-tesuji, liberty-tesuji, connection-tesuji, sacrifice-tesuji, endgame-tesuji, and the same for other areas) are included **with estimates** |
| D35 | Atari, self-atari, capture | `atari` → pattern (no estimate; exercises liberties and the capture/escape goals); `self-atari` → move form (no error marking, judged in its position per D32); `capture` → goal only (removes a duplicate). Beginner emphasis comes from the `liberties` band and from teaching content |
| D36 | Go terms dictionary | `Term` records in the ontology package, linked to concepts by `DENOTES` (many-to-many, with sense notes). Covers every ontology node plus general Go vocabulary (rules, equipment, ranks, timing, etiquette, proverbs). Languages: en, ja, zh-Hans, zh-Hant, ko. Romanization: Hepburn with macrons + ASCII; Pinyin with tones + toneless; Korean Revised Romanization + McCune–Reischauer where Go literature uses it. Node labels are taken from the preferred terms (one source of truth) |

---

## 2. Conflicts and limits found (what the directions can and can't do)

1. **Style vs. skill confound.** Style inferred from moves turns back into skill unless the model separates the two.
   Resolved by D3/D14: preference is measured among options a player of that rank would realistically consider.
   A residual case remains: a player who calmly avoids fights *because* they can't read them, at little point cost, is
   recorded as a calm style. That is arguably correct (it is their revealed preference), and the `ENABLES` edges let
   coaching flag it as possibly style-limiting.
2. **The gold-standard source is the hardest to attribute.** A game shows real performance, but which concept a
   move involved is uncertain. Resolution: soft concept tags with calibrated probabilities. Any share of a move's
   evidence that no tag claims goes to the overall level rather than being forced onto a concept.
3. **Detection limits are real.** Ladders, snapbacks, ko, eye shapes and liberty counts can be found almost exactly.
   Nets, squeezes and capturing-race outcomes are fairly reliable. Kikashi, sente, miai, sabaki, aji and yosu-miru
   reach only about 50–70% with current methods. Hence D16: these start as `pooled`, and StoneMind does not claim
   them on their own.
4. **Local-first means no population data.** Problem difficulty, discrimination and correlation parameters can't be
   fitted across players. Everything rests on curated priors plus one player's data, with honest uncertainty.
   Simulation studies replace population calibration in v1.
5. **A graph DB doesn't run Bayesian inference.** The joint model is a vector and covariance matrix, not a graph. The
   graph stores the ontology, the evidence (reified as nodes) and the per-concept estimates; inference runs in
   TypeScript, and the joint state is a snapshot cache that can be rebuilt from the evidence log.
6. **"Understanding" narrows.** Tsumego measure *solving in isolation*, not *can explain*. Explanation-level
   understanding would need teaching-dialogue evidence, which is a later phase.
7. **Per-concept precision is limited.** Published rank estimators need about 15–20 games for the overall rank. Each
   concept sees only a small share of moves, so expect ±1.5–3 ranks after 10–20 games. D21 keeps claims honest.
8. **Rules-dependent truths.** Bent four in the corner, seki scoring and superko outcomes differ by rule set. Nodes
   carry a `rulesNote`, and problem import records the collection's conventions (e.g. whether "ko = failure").

---

## 3. Ontology model

### 3.1 Node kinds

| Kind | Meaning | Examples | Ability estimate? |
|---|---|---|---|
| `Domain` | Top-level area | life-and-death, capturing-race, initiative | yes (pooled from children + own evidence) |
| `Concept` | An idea or skill | eye-space, thickness, kikashi, miai | yes |
| `Technique` | A purposeful tactical motif or method; families group techniques (D34) | snapback, net, throw-in; capturing-tesuji, eye-tesuji | yes |
| `Goal` | What a move or sequence is trying to achieve (D33); same list as the problem-import "goal" facet | kill, live, capture, escape, connect, cut, gain-liberties, reduce-eye-space, gain-tempo, make-seki, win-ko | yes ("you find killing moves well but miss liberty-gaining ones") |
| `Pattern` | A named configuration (eye shape, corner group, stone shape) | bulky-five, l-group, carpenters-square, ponnuki, empty-triangle | **no** (D31). Used for detection, problem-tag mapping and explanation |
| `MoveForm` | Geometric move type; detection feature only | hane, clamp, placement, descent, peep | **no** (D18) |

Patterns and move forms have no estimate and no polarity: an empty triangle can be right, and a tiger's mouth can be
wrong. Whether a move was right is judged in its position (D32).

Node attributes beyond the schema in §8:
- `polarity: "skill" | "error"`. Error nodes (overplay, aji-keshi, overconcentration, heavy, thin, empty-triangle)
  are *failure forms* of a skill and are linked by `FAILURE_OF`. Evidence on them updates the skill they fail.
- `assessment: "direct" | "pooled" | "knowledge-only"` (D16).
- `band`: typical learning band, e.g. `"20k-12k"`.
- `detectability`: `high | medium | low`, plus a method note.
- `rulesNote` where needed.
- Names come from the dictionary (§3.4): the preferred `Term` per language gives the label; other terms are aliases.

### 3.2 Relationship types

Each type has one canonical direction, declared source and target kinds, and is checked by the validator.

| Type | Direction | Allowed kinds | Acyclic? | Used for |
|---|---|---|---|---|
| `IS_A` | kind → class | Technique/Concept/Goal/Domain → same kinds | yes | "A kind of": snapback IS_A capturing-tesuji IS_A tesuji; approach-ko IS_A ko. Several parents allowed (squeeze IS_A capturing-tesuji, sacrifice-tesuji). **Main source of the starting estimate** |
| `PART_OF` | component → whole | Concept/Technique → Concept/Technique/Domain | yes | "A component of": liberty-counting PART_OF capturing-race; ko-threat PART_OF ko-fight. Feeds the starting estimate |
| `APPLIED_IN` | technique → setting | Technique/Concept → Domain/Concept | yes | "Used in": throw-in APPLIED_IN life-and-death, capturing-race, connection-and-cutting. Feeds the starting estimate with a smaller weight, and says which setting a piece of evidence also informs |
| `SERVES` | technique → goal | Technique/Concept → Goal | n/a | The purpose axis: throw-in SERVES reduce-liberties, falsify-eye; snapback SERVES capture. Evidence is shared with the goals |
| `REQUIRES` | dependent → prerequisite | Concept/Technique/Domain → same | yes; direct edges only | Learning paths and recommendations; **not** in the covariance (v1) |
| `USES` | motif → component | Technique/Concept → Technique/MoveForm | yes | Detection and explanation ("snapback uses a throw-in") |
| `EXERCISES` | pattern → concept | Pattern → Concept/Technique/Domain | n/a | `weight`. Where evidence from a position containing the pattern goes ("bulky five exercises nakade, eye-space") |
| `RESULTS_IN` | situation → outcome | Concept/Technique → Concept/Pattern | no | capturing-race → seki / ko; replaces seed `LEADS_TO`/`PRODUCES` |
| `SUPPORTS` | enabler → beneficiary | Concept → Concept | no | Strategic usefulness ("thickness supports attack") |
| `FAILURE_OF` | error → skill | error node → skill node | yes | Mistakes count as evidence on the skill |
| `CONTRASTS_WITH` | symmetric, stored from<to | Concept ↔ Concept | n/a | territory/influence, light/heavy, thick/thin |
| `OVERLAPS_WITH` | symmetric, stored from<to | any ↔ any (not MoveForm) | n/a | Overlaps the owner expected; the **`note` must say how the two differ** |
| `EXPRESSES` | concept → style dimension | Concept/Technique → StyleDimension | n/a | `pole: left\|right`, `strength`. Choosing this concept is a style signal |
| `ENABLES` | ability → style dimension | Concept/Technique/Domain → StyleDimension | n/a | `pole`, `strength`. Finds style-limiting weaknesses and style-amplifying strengths |
| `LEANS` | archetype → style dimension | Archetype → StyleDimension | n/a | `pole`, `weight`. Defines archetypes |
| `DENOTES` | term → meaning | Term → any ontology node, style dimension or goal | n/a | `preferred` (one per language per node), `sense` note. A term can denote several nodes (Korean 수 = liberty / move) |

Every estimated node except domains must have at least one `IS_A` or `PART_OF` parent. `IS_A` and `PART_OF` together
must be acyclic, and so must `APPLIED_IN`. SKOS export: `IS_A` → `skos:broader` (generic), `PART_OF` → `skos:broader`
(partitive; ISO 25964 distinguishes the two), `APPLIED_IN` and `SERVES` → custom sub-properties of
`skos:semanticRelation`.

Dropped: `BROADER` (split, D33), `RELATED_TO` (too vague; each use becomes `OVERLAPS_WITH`, `SUPPORTS` or `CONTRASTS_WITH`), `DEPENDS_ON` and
`PREREQUISITE_FOR` (merged into `REQUIRES`), `INFLUENCES`, `REINFORCES` and `EMERGES_FROM` (unused; re-add only if a
use appears), `LEADS_TO` and `PRODUCES` (→ `RESULTS_IN`).

### 3.3 Assessment modes (D16)

- **`direct`**: has an evidence source with known reliability (calibrated detector, problem tags, rule events). Gets
  its own estimate and may be called a strength or weakness.
- **`pooled`**: has an estimate, but it is borrowed only from parents, related nodes and low-weight soft tags. It is
  shown as context ("probably near your fighting level") and never claimed as a finding.
- **`knowledge-only`**: in the ontology for teaching, links and recommendations; no estimate.

A node moves up a mode when a calibrated source with measured reliability exists (Phase 8). This is recorded per node.

### 3.4 Go terms dictionary (D36)

A `Term` is a word or phrase in one language, kept apart from the concepts it names, because terms and concepts are
many-to-many:
- one concept has several terms per language (ladder: シチョウ shichō; 征子 zhēngzi; 축 chuk);
- one term can have several senses (Korean 수 su = liberty and move; "thickness" has five senses; Japanese *atari* is
  also used loosely for "contact");
- some English Go terms *are* Japanese loanwords (sente, gote, aji, miai, sabaki);
- some similar-looking terms are false friends (Chinese 扑 pū = throw-in, 倒扑 dàopū = snapback).

**Fields:**
- `lang`: en, ja, zh-Hans, zh-Hant, ko.
- `written`: the form in its own script.
- `reading`: the kana reading for Japanese.
- `romanizations`:
  - Japanese: Hepburn with macrons, plus an ASCII form.
  - Chinese: Pinyin with tone marks, plus a toneless form.
  - Korean: Revised Romanization, plus McCune–Reischauer where Go literature uses it ("paduk").
- `literalMeaning`: e.g. geta = "wooden clogs".
- `usageNote`: regional use, register, false-friend warnings.
- `definition`: only for terms with no concept behind them (komi, nigiri, byo-yomi, tengen, kyu/dan…). Original text,
  cited (D20).
- `sources`.

**Links:** `Term -[:DENOTES {preferred, sense}]-> node`. Each node's label in each language is its preferred term,
so labels are no longer stored on nodes.

**Validator checks:**
- every estimated node has a preferred term in each of the five languages (Korean or traditional Chinese may be marked
  "none in use" with a source);
- Hepburn is recomputed from the kana reading and Revised Romanization from Hangul by our own small code;
- Pinyin is stored and reviewed by hand (a dictionary such as CC-CEDICT, CC BY-SA, would need owner approval);
- no unsourced term.

**Scope:** terms for every ontology node in Phase 1; general Go vocabulary (about 150 entries: rules, equipment, board
points, ranks, timing, etiquette, common proverbs) in Phase 1b. Non-concept terms have a definition but no `DENOTES`.

**Used by:**
- search (any script or romanization finds the concept);
- problem-tag import (101weiqi's Chinese tags and Tsumego Hero's romaji tags map through terms);
- a player setting for how Go terms are shown (English / Japanese loanwords / Korean / Chinese);
- AI-provider prompts (exact term and meaning);
- a generated glossary for the app and stonemind.org.

---

## 4. Concept inventory v1 (~227 nodes: ~190 estimated, ~25 patterns and ~12 move forms without estimates)

Notation: `id` (kind: D domain, C concept, T technique, G goal, P pattern (no estimate, D31), F move form; `!` = error
polarity; mode d/p/k = direct/pooled/knowledge-only). Several parents are shown as `↑a,b`. In Phase 1 each `↑` link is
classified as `IS_A`, `PART_OF` or `APPLIED_IN` by the rule in §4.0. Terms and citations go into the seed
in Phase 1; the research reports hold the sources.

### 4.0 Hierarchy rule, goals and technique families (D33, D34)

**Which link to use:**
- **`IS_A`**: every instance of the child is an instance of the parent ("a snapback is a capturing tesuji").
- **`PART_OF`**: the child is a component or step of the parent ("liberty counting is part of handling a capturing race").
- **`APPLIED_IN`**: the child is used in the parent setting, but isn't a kind of it ("a throw-in is used in life and
  death", although a throw-in is not a kind of life and death).

**Goals** (G, d; 11 nodes, ↑ none, a separate axis): `kill` · `live` · `capture` · `escape` · `connect` · `cut` ·
`gain-liberties` · `reduce-eye-space` (goal form; the technique keeps its own id) · `gain-tempo` · `make-seki` · `win-ko`.
Problem import maps the collection's goal ("Black to kill") straight onto these.

**Tesuji families** (T, d; IS_A `tesuji`, which is a Concept APPLIED_IN capturing, life-and-death, capturing-race,
connection-and-cutting and endgame):

```text
tesuji
├─ capturing-tesuji ◄IS_A─ ladder, loose-ladder, net, snapback, connect-and-die, squeeze, under-the-stones,
│                          cranes-nest, golden-chicken, oshitsubushi, double-atari, driving-tesuji …
├─ eye-tesuji ◄IS_A─ eye-stealing-placement, two-one-point, falsify-eye, death-in-the-hane, make-eye-shape …
├─ liberty-tesuji ◄IS_A─ increase-liberties, reduce-liberties, belly-attachment …
├─ connection-tesuji ◄IS_A─ watari, wedge-tesuji, crosscut, nose-tesuji …
├─ sacrifice-tesuji ◄IS_A─ throw-in, squeeze, sending-two-returning-one (several parents allowed)
└─ endgame-tesuji ◄IS_A─ monkey-jump, first-line-hane-connect …

snapback ─IS_A→ capturing-tesuji     throw-in ─IS_A→ sacrifice-tesuji
         ─USES→ throw-in                      ─SERVES→ reduce-liberties, falsify-eye
         ─SERVES→ capture                     ─APPLIED_IN→ life-and-death, capturing-race, connection-and-cutting
         ─APPLIED_IN→ life-and-death, capturing-race
```

The same pattern is used elsewhere where it fits: fighting techniques (attack family: leaning-attack, splitting-attack,
sealing; defence family: running, base-making, sabaki), ko (IS_A by the nature of the fight), and endgame (by technique;
values are attributes). Joseki and fuseki families come in a later content release.

### 4.1 Tactical fundamentals: `fundamentals` (D, d)
`liberties` C d (band 30k–20k; the beginner anchor for atari, capturing and escaping) · `shortage-of-liberties`
(damezumari) C d ↑fundamentals,capturing-race,life-and-death · `reading` C p (cross-cutting; REQUIRED by most tactics) ·
`vital-point` C d ↑fundamentals,life-and-death,shape · `double-threat` C d · `move-order` C p ·
`sacrifice` C p ↑fundamentals,fighting (OVERLAPS furikawari, sabaki).
Pattern (D35): `atari` P (the one-liberty state; EXERCISES liberties, and the goals capture and escape). `capture` is a
goal only (§4.0), not a concept.

### 4.2 Capturing techniques: `capturing` (D, d)
`ladder` T d · `ladder-breaker` T d (also SUPPORTS direction-of-play) · `loose-ladder` T d · `net` (geta) T d ·
`double-atari` T d ↑capturing,double-threat · `snapback` T d ↑capturing,life-and-death,capturing-race (USES throw-in) ·
`connect-and-die` (oiotoshi) T d (REQUIRES shortage-of-liberties) · `throw-in` T d ↑capturing,life-and-death,capturing-race ·
`squeeze` (shibori) T d (USES throw-in, sacrifice) · `under-the-stones` T d ↑capturing,life-and-death ·
`cranes-nest` T d · `golden-chicken` T d · `oshitsubushi` T d · `driving-tesuji` T p · `hane-at-head-of-two` T d
↑capturing,fighting · `belly-attachment` T p · `nose-tesuji` T p · `sending-two-returning-one` T d ↑capturing,ko

### 4.3 Connection and cutting: `connection-and-cutting` (D, d)
`connectivity` C d · `cutting-points` C d · `crosscut` T d · `watari` (bridge under) T d · `wedge-tesuji` T d

### 4.4 Life and death: `life-and-death` (D, d)
Concepts: `group-status` C d · `eye` C d · `false-eye` C d · `half-eye` C d · `eye-space` C d · `two-eyes` C d ·
`seki` C d ↑life-and-death,capturing-race · `nakade` C d · `corner-special-properties` C k · `killing` C d ·
`living` C d.
Killing techniques (↑killing): `reduce-eye-space` T d · `eye-stealing-placement` T d (USES placement, vital-point) ·
`falsify-eye` T d · `seal-in` T p ↑killing,fighting · `death-in-the-hane` T d · `two-one-point` T d ·
`descent-to-kill` T d.
Living techniques (↑living): `enlarge-eye-space` T d · `make-eye-shape` T d · `live-in-seki` T d · `live-or-connect`
T d (OVERLAPS miai) · `gain-tempo-to-live` T p.
Patterns (P, no estimate; D31): `straight-three`, `bent-three`, `square-four`, `pyramid-four`, `bulky-five`,
`crossed-five`, `rabbity-six`, `rectangular-six`, `bent-four-in-corner` (rulesNote), `second-line-group` (six die,
eight live), `third-line-group`, `l-group`, `j-group`, `tripod-group`, `carpenters-square`, `comb-formation`,
`door-group`, `two-headed-dragon`. Each pattern links to the concepts it exercises (`EXERCISES` → nakade, eye-space,
corner-special-properties, ko, …). Evidence from a position with one of these patterns goes to those concepts.
Variants (L+1, weak carpenter's square, notchers, long L) are attributes of their base pattern.

### 4.5 Capturing races: `capturing-race` (D, d)
`liberty-counting` C d · `outside-liberties` C d · `shared-liberties` C d · `eye-liberties` C d · `big-eye-liberties`
C d · `approach-move` C d · `eye-vs-no-eye` C d · `big-eye-vs-small-eye` C d · `no-eye-race` C d (RESULTS_IN seki) ·
`increase-liberties` T d · `reduce-liberties` T d (USES throw-in, squeeze) · `fill-order` C p.
`capturing-race` RESULTS_IN capture | seki | ko.

### 4.6 Ko: `ko` (D, d) (also APPLIED_IN fighting and whole-board-strategy)
`ko-fight` C d · `ko-threat` C d · `ko-threat-counting` C p ↑ko,positional-judgment · `direct-ko` C d · `approach-ko`
C d · `two-stage-ko` C p · `ten-thousand-year-ko` C p (OVERLAPS seki) · `double-ko` C d · `superko-cycles` C k
(rulesNote) · `picnic-ko` C p · `decisive-ko` C p.
Ko classification uses one axis for the hierarchy (the nature of the fight). Other axes (shape, value, result) are
attributes. Ko-in-a-ladder and throw-in-ko are attributes.

### 4.7 Shape: `shape` (D, d)
`good-shape` C d · `bad-shape` C! d (FAILURE_OF good-shape) · `shape-point` C d ↑shape,vital-point · `honte` C p
(EXPRESSES solidity) · `light-play` C p (CONTRASTS heavy; EXPRESSES trade) · `heavy` C! p (FAILURE_OF light-play) ·
`thick-play` C p (the move quality "atsui") · `thin` C! p (FAILURE_OF thick-play; CONTRASTS light-play: thin is a
defect, light is a choice) · `connection-shape` C d (choosing a sound connection or link in context).
Patterns (P, no estimate): `empty-triangle`, `tigers-mouth`, `bamboo-joint`, `ponnuki`, `dumpling`, `table-shape`,
each linked with `EXERCISES` to good-shape, connection-shape, thick-play or shortage-of-liberties as appropriate.

### 4.8 Fighting: `fighting` (D, d)
`attack` C p (EXPRESSES fighting) · `defence` C p · `weak-group` C d · `strong-group` C d · `leaning-attack` T p ·
`splitting-attack` T p · `sabaki` C p (OVERLAPS light-play, sacrifice, furikawari, shinogi) · `shinogi` C p ·
`running` T p · `base-making` T p · `overplay` C! d (FAILURE_OF attack; separated from aggressive *style* by score loss) ·
`furikawari` C p ↑fighting,whole-board-strategy (USES sacrifice; EXPRESSES trade)

### 4.9 Initiative: `initiative` (D, p)
`sente` C d · `gote` C d · `tenuki` C d (EXPRESSES tenuki) · `kikashi` C p · `aji-keshi` C! p (FAILURE_OF kikashi;
"the same move, badly timed") · `yosu-miru` C p (OVERLAPS kikashi: *kikashi gains, a probe asks*) · `aji` C p ·
`bad-aji` C! p (FAILURE_OF aji) · `miai` C p (OVERLAPS sabaki: *miai is a structure, sabaki creates it*) ·
`timing` C p ↑initiative,principles.
`kikashi`, `aji-keshi` and `yosu-miru` form one "forcing move" family. Ko threats link here: aji-keshi RESULTS_IN fewer
ko threats.

### 4.10 Whole-board strategy: `whole-board-strategy` (D, p)
`fuseki` C p · `joseki` C d (exact-line lookup; licence permitting) · `big-point-vs-urgent` C p · `direction-of-play`
C p · `influence` C p · `thickness` C p (the *asset* "atsumi"; SUPPORTS attack; distinct from thick-play and from the
style pole) · `wall` C p · `territory` C p · `moyo` C p (merges seed Framework + Framework Development) · `reduction` T p ·
`invasion` T p (REQUIRES life-and-death) · `early-three-three` T d (AI-era) · `play-away-from-thickness` C p ·
`overconcentration` C! p (FAILURE_OF efficiency, thickness) · `positional-judgment` C p (was "whole-board-judgment") ·
`counting` C p ↑whole-board-strategy,endgame

### 4.11 Endgame: `endgame` (D, d)
`yose` C d · `endgame-value` C d (deiri/miai counting) · `reverse-sente` C d · `double-sente` C d · `endgame-order` C d ·
`monkey-jump` T d ↑endgame,reduce-eye-space · `first-line-hane-connect` T d · `endgame-tesuji` T p · `dame` C d

### 4.12 Principles: `principles` (D, k)
`efficiency` C p · `balance` C k · `flexibility` C k · `timing` (shared with initiative). (Judgment is covered by
positional-judgment.)

### 4.13 Move forms (F, no estimate; detection features)
`hane` · `descent` · `attachment` · `clamp` · `placement` · `wedge` · `peep` · `cut` · `extension` · `one-space-jump` ·
`knights-move` · `crawl` · `self-atari` (D35: no error marking; judged in its position. A losing self-atari is evidence
against liberties/reading; a correct one is evidence for throw-in or sacrifice).
**"undercut"** becomes an English `Term` (search alias, two senses) on `reduce-eye-space` (edge undercut) and on `watari`
(connecting underneath), not a node (D1).

### 4.14 What happens to the v0.1 seed (52 concepts)
- **Kept and remapped** (ids preserved, so tests and links stay stable): efficiency, timing, balance, flexibility,
  fuseki, joseki, direction-of-play, influence, territory, thickness, aji, good-shape, bad-shape, connectivity,
  cutting-points, sabaki, attack, defence (renamed from `defense`, with an alias), weak-groups → `weak-group`
  (deprecated, replacedBy), strong-groups → `strong-group`, sacrifice, reduction, invasion, reading, life-and-death,
  tesuji → the root Concept of the tesuji families (§4.0), capturing-race, liberties, ko, sente, gote, counting, yose,
  endgame-prioritization → `endgame-order`.
- **Merged:** framework + framework-development → `moyo`; whole-board-judgment → `positional-judgment`;
  judgment → positional-judgment; initiative becomes the Domain `initiative`; corner-development and side-development →
  attributes of fuseki.
- **Dropped (D25):** the *learning* concepts (pattern-recognition, conceptual-understanding,
  practical-application, review-discipline, reflection). **Moved:** the *style* concepts (aggression, stability, …,
  complexity-preference) go to the style graph as dimensions (settles OQ §6).

---

## 5. Style graph

### 5.1 Dimensions (revised 7, D13)

Scale −1 … +1. Each dimension is stored as a **location μ plus a consistency (spread) s**: a low |μ| with a low s means
balanced; a high s means inconsistent or context-driven.

| id | Poles (−1 ↔ +1) | Replaces | Indicators (computed only within the realistic choice set; §6.6) |
|---|---|---|---|
| `territory-influence` | Territory ↔ Influence | Territorial↔Influence | Change in secured ownership (|o|>0.8) vs. potential (0.3–0.8); line height in the opening; undercut vs. pincer/cap; early 3-3 entries; invasion depth |
| `calm-fighting` | Calm ↔ Fighting | Aggressive↔Conservative | Contact, cut and attach rate; moves that lower the opponent groups' minimum ownership; number of unsettled groups |
| `volatility` | Low ↔ High | Risk↔, Complexity↔Simplification | scoreStdev of the chosen move within the set; ownership entropy after it; starting or accepting ko; **slope by score state** (ahead vs. behind) as its own parameter |
| `solidity-speed` | Solidity (honte) ↔ Speed | Initiative↔Stability | Defensive/connecting moves vs. tenuki; cutting points left; voluntary gote |
| `local-tenuki` | Answer locally ↔ Tenuki | Local↔Whole Board | Fraction of replies within distance d of the last move when both kinds are realistic |
| `orthodox-novel` | Orthodox ↔ Novel | (new; Moudřík's orthodoxy) | −log P(move) under the rank-typical human model, relative to the era/rank baseline |
| `save-trade` | Save stones ↔ Trade/sacrifice | (new) | Abandoning own stones without score loss; furikawari events; reduction vs. heavy rescue |

Removed: Tactical↔Strategic (a skill, not a preference; kept as abilities via reading and positional-judgment).

**Context factors**, not dimensions: score state (ahead/even/behind), phase, handicap, colour, opponent strength,
time pressure, reference era. Estimates are pooled across contexts and shown as slices ("when ahead you simplify").

### 5.2 Archetypes (derived; D2)
Defined by `LEANS` edges with weights; a player is described by distance in dimension space, never boxed into one.
Initial set: **Cosmic/Moyo** (Influence, Speed, high Volatility) · **Amashi/Shinogi** (Territory, deep invasion via
territory-influence, Calm) · **Honte classicist** (Solidity, Orthodox, Calm) · **Fighter** (Fighting, high Volatility) ·
**Trader** (Trade, Novel, Speed) · **Balanced** (all near 0, low spread). No named professionals in the product (D23).
The published expert ratings of pros (Baudiš & Moudřík 2012) are used only as research input when designing the
archetypes.

### 5.3 Links between ability and style
- `EXPRESSES` examples: furikawari → save-trade(+), tenuki → local-tenuki(+), honte → solidity-speed(−), moyo →
  territory-influence(+), invasion → territory-influence(−), ko-fight → volatility(+).
- `ENABLES` examples: life-and-death, capturing-race and reading → calm-fighting(+); sabaki and shinogi →
  territory-influence(−) (amashi); positional-judgment and counting → volatility(−) (simplifying when ahead);
  invasion and life-and-death → territory-influence(−).
- **Style-limiting weakness** = the style is confidently at a pole, an `ENABLES` concept for that pole has
  δ_c = θ_c − g < 0 with P > 0.8, and its evidence comes from games of that style. **Style-amplifying strength** is the
  mirror case. Both are computed from the graph, not stored as hand-written flags (replaces
  `Weakness.limitsStyleDimensionId` with a derived record that carries its evidence path).

---

## 6. Inference model (player ability and style)

### 6.1 Scale
Rank units: 1 unit = 1 stone, 1k = 0, 1d = 1, no gap. The canonical axis is **KGS-like**, because KataGo's human-like
model uses it (§11 Q1). Server ranks (OGS, EGF, AGA, KGS) map onto it through offsets that are priors with σ ≈ 1–2
ranks, since servers drift. Displayed as a rank with a range (D21).

### 6.2 State
One joint Gaussian θ ~ N(μ, Σ) over: the overall level g, every estimated node (~190), source offsets (tsumego,
teaching game), and collection offsets. Full covariance, about 260² floats ≈ 540 KB. A rank-1 update is about 68k
multiply-adds, well under 1 ms. No outside libraries.

### 6.3 Prior from the hierarchy
θ_c = Σ_{p∈parents(c)} α_cp θ_p + ε_c, with ε_c ~ N(0, τ_c²) and Σα = 1. Then Σ₀ = (I−B)⁻¹D(I−B)⁻ᵀ.
Parents are the `IS_A`, `PART_OF` and `APPLIED_IN` targets. Starting weights by link type before normalising:
`IS_A` 1.0, `PART_OF` 0.7, `APPLIED_IN` 0.3 (tuned in the Phase 2 simulation). Goals have g as their only parent.
Starting values: τ_domain ≈ 2, τ_family/concept/goal ≈ 1.5, τ_technique ≈ 1. g ~ N(declared rank + server offset, 1.5²).
`REQUIRES` edges stay out of Σ in v1.

### 6.4 Sources (D15)
θ^source_c = θ_c + bias_source. bias_game = 0, so the player's own games anchor the scale (the gold standard, now as an
identifying assumption). "Understanding" is the tsumego view and "application" the game view. The domain types change
accordingly (§9). Starting weights ω: own games 1.0, teaching games 0.7, tsumego 0.5.

### 6.5 One update method for all evidence
Each item gives a likelihood of a scalar projection z = aᵀθ − b:
1. m = aᵀμ − μ_b, S = aᵀΣa + σ_b², k = Σa.
2. Moment-match N(z; m, S)·L(z)^ω. Use a probit closed form, or a 200-point 1-D grid for any L.
3. μ ← μ + k(m′−m)/S, Σ ← Σ + kkᵀ(S′−S)/S².

- **Tsumego.** a = Σ w_c e_c + e_src:tsumego − e_collection. b comes from the label plus the collection offset;
  σ_b = 2–3 when labelled, 5 when not. Partial credit for hints (y ∈ [0,1]). Lapse floor ε ≈ 0.05. **First attempts
  only.** Abandoned problems count as failures. Time only mildly adjusts y.
- **Game moves.** L(r) = ε + (1−ε)·P(move | position, rank r) from a **RankLikelihoodSource** (D12):
  native KataGo's human model profiles rank_20k…9d, interpolated, or the browser fallback from score loss. Moves
  with the same likelihood at every rank carry no information, automatically.
- **Soft tags.** Normalise p̃ = p/max(1, Σp) and set a = (1−Σp̃)e_g + Σp̃_c e_c: whatever no tag claims goes to the
  overall level. A mixture over tags is a v2 option.
- **Correlated moves.** Group the moves of one local fight into an *episode*. Weight each move
  ω/(1+(n−1)ρ) with ρ ≈ 0.1–0.3 (design effect).
- **Sharing out evidence (D33).** A tagged technique also passes evidence to the goals it `SERVES` and the setting it
  occurred in (one of its `APPLIED_IN` targets, from the detector's context). Example: a throw-in played in a
  capturing race gives a ≈ 0.5·e_throw-in + 0.25·e_reduce-liberties + 0.25·e_capturing-race (weights tuned in
  Phase 2). The hierarchy then carries it on to families and domains through the covariance.
- **Error nodes.** Evidence tagged with an error node updates the skill it is a `FAILURE_OF`, with a negative outcome.
- **Time.** Before each update, Σ += Δt·q·C (correlated drift, capped at the prior). Larger q at weak ranks. Evidence
  is processed in the order it **happened** (by game date), so the evidence log can be replayed.
- **Surprise check.** Track |m−y|/√S. A run of surprises raises q for a while (a real change) or flags a bad tag.

### 6.6 Style choice model (D3/D14)
P(m | x) ∝ P_human(m | x, r̂) · exp(wᵀf(m)), over the candidate set (KataGo top-N plus the played move). It is mixed
with an error component: P = π·P_choice + (1−π)·P_error. Each move's style weight is its posterior **responsibility**
r = πP_choice / P. That weight falls smoothly with score loss, and a costly deliberate choice such as a big trade still
counts. w/β reads as "points the player is willing to pay" for a feature. A Gaussian (ridge) prior on w. Laplace/Newton
updates in 7 dimensions. Context slices are hierarchical offsets. Without the human model, fall back to
exp(β·V(m) + wᵀf) with β tied to the ability estimate.

### 6.7 Reporting rule (D21)
Report θ_c with an 80% interval, and δ_c = θ_c − g. Call it a strength or weakness only if P(δ_c ≷ 0) > 0.8 **and**
the node is `direct`. Every claim links to its evidence (explainability requirement).

---

## 7. Evidence pipeline and tagging

How the specs' pipeline (Observations → Indicators → Hypotheses → updates) maps onto this design:
**Observation** = an Evidence record (a reified node). **Indicator** = a soft tag set from detectors. **Hypothesis**
= a posterior claim that passes D21. **Graph update** = an appended estimate record.

| Tag source | Covers | Reliability (expected) | Phase |
|---|---|---|---|
| Rule detectors (board) | liberties, atari, capture, ko events, ladders (KataGo's ladder algorithm), snapback, throw-in, eye shapes (canonicalised over the 8 board symmetries), semeai liberty counts, double atari, under-the-stones | near exact to ~0.9 | 4 |
| Short local search + KataGo check | net, squeeze, connect-and-die, semeai outcome, seki, group status | 0.7–0.9 | 4–5 |
| KataGo signals (ownership, ownershipStdev, avoidMoves tenuki tests, score deltas) | sacrifice/furikawari, kikashi, sente/gote, miai, thickness/moyo, aji | 0.5–0.75 | 5 |
| Problem-collection metadata | facets: goal, technique, shape, region, rank; mapping tables for 101weiqi, Tsumego Hero, goproblems, OGS, Gokyo Shumyo, Davies | as good as the source | 3 |
| Player/teacher tags | anything | high, but sparse | 3+ |
| Local classifiers (probes and kNN on KataGo internal features) | strategic concepts | to be measured (published: 0.6–0.9 AUC) | 8 |
| Decision models / LLMs (Jev, OpenAI Decisions), opt-in via provider-sdk with DataDisclosure | fuzzy strategic concepts, given *pre-computed facts* | weak; recalibrate | 8 |

Every tag records source, version, network hash and calibrator version. Each source is calibrated per concept
(Platt or isotonic scaling). The engine-webgpu port already supports avoidMoves/allowMoves, (moves) ownership and
ownershipStdev. **It does not support the human model** (`humanSLProfile` is in `UNPORTED_KEYS`).

---

## 8. Data format (JSON now, graph DB later)

```ts
// Ontology document (shared, versioned): packages/ontology/src/ontology.json (replaces seed.json)
interface OntologyDocument {
  format: "stonemind-ontology"; formatVersion: 1; ontologyVersion: string;   // semver of content
  nodes: OntologyNode[]; terms: Term[]; edges: OntologyEdge[]; sources: Source[];
  styleDimensions: StyleDimensionNode[]; archetypes: ArchetypeNode[]; contexts: ContextNode[];
  changes: OntologyChange[];                                                   // append-only migration log
}
interface OntologyNode {
  id: string;                       // kebab-case, unique across ALL kinds, never reused
  kind: "Domain" | "Concept" | "Technique" | "Goal" | "Pattern" | "MoveForm";
  status: "active" | "draft" | "deprecated"; replacedBy?: string[];
  polarity: "skill" | "error"; assessment: "direct" | "pooled" | "knowledge-only";
  definition: Record<string, string>;  // original text (D20); names come from Terms (§3.4)
  band?: string; detectability?: "high" | "medium" | "low"; detectionNote?: string; rulesNote?: string;
  attributes?: Record<string, string | number | boolean | string[]>;           // flat values only
  externalMatches?: { scheme: string; ref: string; kind: "exact" | "close" | "broad" | "narrow" | "related" }[];
  sources: string[]; since: string;
}
interface Term {
  id: string; lang: "en" | "ja" | "zh-Hans" | "zh-Hant" | "ko"; written: string; reading?: string;
  romanizations?: { scheme: "hepburn" | "pinyin" | "revised-romanization" | "mccune-reischauer"; text: string; ascii: string }[];
  literalMeaning?: string; usageNote?: string; definition?: Record<string, string>; sources: string[]; since: string;
}                                    // DENOTES edges: Term → node, with `preferred` and `sense`
interface OntologyEdge {
  id: string;                       // `${type}|${from}|${to}`; symmetric types stored with from < to
  type: EdgeType; from: string; to: string; status: "active" | "draft" | "deprecated";
  weight?: number; strength?: number; pole?: "left" | "right"; note?: string; sources: string[]; since: string;
}
```

Player data (private, exportable) uses `Evidence` (reified n-ary node), `AbilityEstimate` (append-only: mu, sigma,
facet/source view, validAt, recordedAt, modelVersion, basedOn[]), `StyleEstimate` (mu, spread, context, …), and
`ModelSnapshot` (the joint μ/Σ cache, rebuildable). Every record carries `ontologyVersion`. On load, a migrator replays
`changes` (split: the parent's estimate goes to each child with a larger sigma; merge: precision-weighted).

**Rules that keep migration open:**
- Flat edge lists, never nested.
- Refer to nodes by id, never by name.
- One canonical direction per edge type.
- Edge types declare their allowed source and target kinds.
- No parentId and no path strings.
- Store direct prerequisites only.
- No engine-internal ids.
- Flat property values only.
- Evidence is a node, not an edge property.
- History is append-only.
- Queries go through named repository functions (`prerequisitesOf`, `childrenOf`, …): an in-memory version now, a
  Cypher version later, never raw Cypher spread through app code.
- Don't adopt an embedded graph DB yet. Kùzu is archived, CozoDB dormant, DuckPGQ pinned to an old version. LadybugDB
  is the one to watch.
- SKOS/JSON-LD is an export *view*, not the store. No OWL reasoning.

---

## 9. Settling OPEN-QUESTIONS §1–7

| § | Resolution |
|---|---|
| 1 Cycle DoP ↔ WBJ | direction-of-play REQUIRES influence, thickness; positional-judgment REQUIRES counting, influence, territory; DoP OVERLAPS_WITH positional-judgment. No cycle |
| 2 21 dangling names | Shape, Fighting, Endgame become Domains. Tactics → the tactical domains. Opening Balance → balance. Scoring/Endgame Decisions → counting, endgame-order. Weaknesses → cutting-points, weak-group. Overconcentration → a node. Strategic Pressure → attack. Reduction/Invasion Decisions → reduction/invasion. Shape Recognition → good-shape. Strategic Decisions → positional-judgment. Secure Profit → territory. Tactical Variation → the volatility dimension. Future Development → aji. Memorization, Experience, Improvement, Self-Awareness → dropped (D25) |
| 3 Aliases | Replaced by ids plus dictionary terms (§3.4); name resolution goes away |
| 4 Framework vs. Framework Development | Merged into `moyo` |
| 5 Relationship taxonomy | §3.2 |
| 6 Style concepts vs. dimensions | Style lives in the style graph; concepts link to it via EXPRESSES and ENABLES |
| 7 Dimension names/count | Revised 7 (§5.1); update Style Model, Data Model, Ontology Design and Roadmap together |

---

## 10. Phased implementation plan

Each phase is independently shippable and follows the repository rules: tests, README "Depends on / Used by",
MONOREPO.md, and OPEN-QUESTIONS for spec gaps. New packages follow the newer `node --test` on `dist/` standard.

| Phase | Scope | Packages / docs | Depends on | Exit criteria |
|---|---|---|---|---|
| **0 Spec & schema** | Write the ontology spec (§3, §5, §8, §9); revise Style Model, Data Model, Heuristics (inference §6), Ontology Design; new ontology JSON format; validator (kinds, edge constraints, acyclicity of IS_A+PART_OF, APPLIED_IN, REQUIRES, USES and FAILURE_OF, symmetric canonical form, ids, every node sourced, every estimated non-domain node has an IS_A or PART_OF parent); Term model, DENOTES links and the romanization checks (Hepburn from kana, Revised Romanization from Hangul); migrate the 52 v0.1 concepts; SKOS/JSON-LD export function; domain type changes (ConceptAssessment → ability + source views; StyleAssessment adds spread and context; derived style-limiting records) | `packages/ontology` (major bump), `packages/domain` (major), `provider-sdk` if contracts are touched, docs | none | All validator tests pass; OQ §1–7 closed; MONOREPO contracts table updated |
| **1 Content v1** | ~227 nodes with original definitions; dictionary terms for every node (en, ja, zh-Hans, zh-Hant, ko, with romanizations, sourced); bands, detectability, assessment modes, citations; edges incl. OVERLAPS_WITH notes; style dimensions, archetypes, contexts; problem-tag mapping tables (names only) | `packages/ontology` (minor) | 0 | Literature review pass; every node and edge cited; counts within target |
| **1b General vocabulary** | ~150 dictionary entries for Go words that aren't concepts (rules, equipment, board points, ranks, timing, etiquette, proverbs), with definitions; a glossary generated from the terms for the app and site | `packages/ontology` (minor) | 1 | Every entry sourced; romanization checks pass |
| **2 Inference core** | Gaussian state, prior from IS_A/PART_OF/APPLIED_IN, update method, decay, surprise check, evidence log and replay, migration on ontology change, export; **simulation study** (synthetic players: recovery, interval coverage, tuning of τ, ρ, q, ω) | new `@stonemind/player-graph` (deps: domain, ontology, storage types) | 0 (1 for real priors) | Simulated recovery within the stated intervals; < 1 ms per update; JSON round-trip |
| **3 Tsumego evidence** | Problem facets from SGF (sgf kit) and collection metadata; difficulty priors and collection offsets; attempt recording rules (first attempt, hints, abandon) | new `@stonemind/evidence-engine` (tsumego part; deps: domain, ontology, sgf) | 2; app problem-solving UI (separate effort) | Estimates update from a real collection; mapping tests |
| **4 Board detectors** | Liberties, ko events, ladder (port of KataGo's algorithm, reimplemented), snapback, throw-in, double atari, eye-space extraction and shape matching, semeai liberty counts, under-the-stones, net via bounded capture search | new `@stonemind/tactics` (deps: rules) or part of the planned goban kit (§11 Q3) | rules kit; can run alongside 3 | Precision/recall on generated positions; deterministic tests |
| **5 Game-review evidence** | `RankLikelihoodSource` interface; native human-model source via the bridge; browser score-loss fallback; KataGo-signal tags; episodes; design-effect weights; teaching-game offset | evidence-engine (games part); engine task: **port the human model to engine-webgpu** (separate effort) | 2, 4, engine | Overall rank estimate matches known ranks on public games (OGS) within ±1–2 |
| **6 Style engine** | Features, candidate sets, choice-or-error model, context slices, archetype distances | `@stonemind/style-engine` | 5 | Recovers styles from synthetic agents; stable on pro game sets |
| **7 Teaching games** | KataGo steers positions toward the concepts where a position would tell StoneMind most (largest expected information gain); a source offset for teaching games | evidence-engine, app | 5 | Information gain per game beats random play in simulation |
| **8 Classifiers & calibration** | Labelling tool and gold set (deferred design, D17); probes and kNN on engine internals (needs engine access to internal activations); opt-in decision-model provider (Jev etc.) via provider-sdk; calibration per concept × source; nodes move up assessment modes | evidence-engine, `provider-*`, engine-webgpu | 5 | Per-concept reliability measured and calibrated (published reliability curves and calibration error) |
| **9 Graph DB migration** | GraphStore adapter, repository functions in Cypher/GQL, import from JSON | storage adapter | Smaltworks | Same queries return the same results from JSON and from the DB |

Mapping to the roadmap: Phases 0–1 ≈ M1 (Ontology v1); 2–3 ≈ M1–M2 (evidence-engine, player-graph); 4–5 ≈ M2
(alongside the goban/history kits); 6 ≈ M4 (style-engine); 7–9 later.

**Owner approvals needed along the way** (outside code or data rule): KataGo human-model weights (permissive network
licence; download size to be confirmed), any problem or comment dataset (permission or licence check), any reuse of a
TypeScript ladder/Benson port, and any decision-model provider.

---

## 11. Questions from the review interview

Q1–Q10 are resolved as D22–D32 (§1). Q10 (shape granularity) was decided against separate shape estimates (D31), with
the owner's reason made a design rule (D32). Patterns could gain estimates later if a need appears; the change log
supports adding them without migrating player data.

---

## 12. Key sources
Sensei's Library (concept pages, cited per node); Davies *Tesuji* / *Life and Death*; Kageyama *Lessons in the
Fundamentals*; Kajiwara *The Direction of Play*; Ishida & Davies *Attack and Defense*; Baudiš & Moudřík 2012
(arXiv 1209.5251); Moudřík et al. 2015 (arXiv 1512.08969); Shin et al. PNAS 2023; McIlroy-Young et al. (Maia,
stylometry); Maia-2 (arXiv 2409.20553); Chen et al. ICLR 2025 (strength estimation); Pelánek 2016 (Elo for learning);
Herbrich et al. 2006 (TrueSkill); Weng & Lin 2011; Glickman (Glicko-2); EGF/OGS/KGS rating docs; KataGo Analysis
Engine docs and network licence; Tomlin et al. ACL 2022 (Go concept probes); McGrath et al. PNAS 2022; SKOS
Reference; JSON-LD 1.1; ISO GQL 39075; PG-Schema/PG-Keys (Angles et al.). The five research reports are not kept in the repository; the sources actually used are in `sources[]` of
`ontology.json`.

---

## Appendix A. How shape evidence is assessed (example: a bulky five in the position)

`bulky-five` is a **Pattern** (no estimate, D31). It is linked by `EXERCISES` to `nakade` and `eye-space` (and
through them to life-and-death). The detector recognises it so the review can explain the position, and so problem tags
can be mapped. It never gets an estimate of its own, and the player is never scored on playing or avoiding it (D32).

1. **Tsumego.** A problem is tagged "Bulky Five" by its collection, or the detector recognises the target group's eye
   space as one. The tag is mapped through `EXERCISES` to `nakade` and `eye-space`. A first-attempt failure updates
   those concepts (and, a little, life-and-death and the overall level), with difficulty b from the problem label.
2. **Own game, the player must act.** A group's eye space is a bulky five, KataGo says it is unsettled, and the vital
   point is KataGo's top move. The player's move gives a rank likelihood L(r) = P(move | position, rank r). Playing the
   vital point is likely for strong ranks; playing elsewhere and losing the group is likely only for weak ranks. The
   evidence goes to `nakade` / `eye-space`, weighted by the tag's probability.
3. **Missed opportunity.** The opponent leaves a killable eye space with the vital point open and the player plays
   elsewhere at a large loss. That is evidence on the same concepts, even though the player never played inside it.
4. **No information.** The position is settled, or every rank would play the same move. The likelihood is flat, so
   nothing updates.

**Stone shapes work the same way.** An empty triangle the player creates is judged by the move's rank likelihood and
score loss in that position, credited to `good-shape` / `connection-shape`. If it was the right move (a "good empty
triangle"), it counts as good evidence. A tiger's mouth played when a solid connection was needed counts against.
What the shape looks like never decides anything on its own.

**Reports** can still name the pattern as an explanation ("the group's eye space was a bulky five; the vital point was
here"). It is never named as a skill ("you are weak at bulky five").

---

## Changes made while building (to 2026-12-01)

These are the places where the built ontology differs from this plan. Each is recorded in `OPEN-QUESTIONS.md` (§35, §43,
§44, §46).

- **Size:** 202 active nodes (91 concepts, 50 techniques, 12 domains, 11 goals, 25 patterns, 13 move forms) against the
  plan's ~227. Every id in §4 is written, except `defence` (spelt `defense`) and `first-line-hane-connect` (renamed
  `hane-connect`, because the sources show the technique on the second line too). The plan's ~227 was an estimate; §4
  lists about 200 ids.
- **Renames:** the goal `reduce-eye-space` is `shrink-eye-space` (the technique keeps `reduce-eye-space`); the move form `cut` is
  `cutting-move` (the goal keeps `cut`).
- **Six techniques are filed where Sensei's Library files them,** not under the capturing family: driving tesuji and hane at
  the head of two (fighting), under the stones and oshitsubushi (life and death), nose tesuji (double-threat only), and
  sending two returning one (ko).
- **Ko types** hang off the `ko` domain along one axis (the nature of the fight); each node records the axis in `koTypesAxis`.
- **D36 changed:** a word that names no node (komi, nigiri, byo-yomi, kyu) is not a term with its own `definition` but a
  `GlossaryEntry` that ties its terms in five languages to one definition (owner's choice, 2026-12-01). 162 entries.
- **`ExternalMatch` has a `note`;** problem-tag mappings are `externalMatches` on nodes, scheme by scheme, with a source per scheme.
- **Versions:** the Phase 1 content release is data version 0.3.0, the tag and style release 0.4.0, the glossary 0.5.0;
  **1.0.0 is kept for when the owner declares the ontology complete.** `@stonemind/domain` is 0.2.0 and `@stonemind/ontology` 0.4.0.
- **Definitions of twelve Phase 0 nodes were rewritten** after Sensei's Library pages showed them wrong or thin (sente, gote, aji,
  joseki, thickness, reduction, endgame-order, yose, principles, efficiency, balance, flexibility), and the link `aji SUPPORTS
  flexibility` was removed because no page supports it.
- **Not built from §10 (the phases ahead):** Phases 2 to 9. Phase 5 depends on engine issue #163.
