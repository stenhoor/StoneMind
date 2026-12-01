# Phase 1: authoring brief (shared by all research agents; written for slice 1a, reused for later slices)

You are writing content for the StoneMind Go Ontology. StoneMind is a Go coaching app. The ontology is a graph of Go
concepts used to model what a player can do. Read these before you start (repo root is
/home/stenhoor/develop/StoneMind-OpenCode):
- docs/StoneMind-Ontology-Design.md (the specification: node kinds, edge types, the hierarchy rule, the terms dictionary,
  content rules). Read it fully.
- packages/ontology/src/ontology.json: the current data. Look at 4 or 5 existing nodes (for example `thickness`,
  `liberties`, `sente`, `reduction`) and their terms and edges, to match the style and depth.

## Hard rules (the project depends on these)

1. **Original text only.** Write every definition in your own words. Do not copy or closely paraphrase sentences from
   Sensei's Library (OpenContent licence), books or anything else. Cite sources for where to read about the idea.
2. **Cite only pages you actually fetched and read.** Fetch each Sensei's Library page (https://senseis.xmp.net/?PageName)
   with the webfetch tool. If a page does not exist or is about something else, do not cite it. A page that exists but
   whose subject you did not confirm must not be cited.
3. **Terms only from cited sources.** Japanese, Chinese and Korean terms must come from these three pages, which you must
   fetch and search (they are long; fetch each once, then search the saved output with grep):
   - https://senseis.xmp.net/?JapaneseGoTerms (kanji/kana, romanised)
   - https://senseis.xmp.net/?ChineseGoTerms (simplified, traditional in parentheses, pinyin)
   - https://senseis.xmp.net/?KoreanGoTerms (Hangul, Revised Romanization and McCune-Reischauer)
   Another named source (a book, a glossary page you fetched) is allowed if you cite it as the term's source. **Never add a
   term from memory.** If you cannot find a term for a language, leave it out: the gap is recorded and is fine.
4. **Judge the move in its position, never the pattern** (design rule D32). Do not write definitions that call a shape or
   pattern good or bad in itself. Patterns and move forms are neutral.
5. **Say how overlapping concepts differ.** Every OVERLAPS_WITH relation needs a `note` saying how the two differ.
6. **Do not invent.** Where sources disagree or you are unsure, say so in the `uncertain` list. Do not paper over it.
7. Write plain, concise English. No marketing language. Never use the word "just". A definition is 1 to 3 sentences
   saying what the thing is and, where useful, when it matters. Add `commonMisunderstandings` only where a source shows one.
8. Only reference node ids from the lists given in your task, or ids that already exist in packages/ontology/src/ontology.json.
   If a relation you want points at a node from a later slice, put it in `deferred` instead (see schema).

## Output

Write ONE JSON file at the path given in your task. Valid JSON, no comments. Schema:

```json
{
  "slice": "1a-xxx",
  "sources": [
    { "id": "src-sl-ladder", "kind": "web", "title": "Sensei's Library: Ladder", "url": "https://senseis.xmp.net/?Ladder" },
    { "id": "src-davies-tesuji", "kind": "book", "title": "Davies, Tesuji (Elementary Go Series)", "locator": "chapter 1" }
  ],
  "nodes": [
    {
      "id": "ladder",
      "kind": "Technique",
      "assessment": "direct",
      "polarity": "skill",
      "definition": "A sequence of ataris that chases a stone or group across the board...",
      "band": "25k-15k",
      "detectability": "high",
      "detectionNote": "One sentence on how a program could detect it.",
      "rulesNote": "Only where the answer depends on the rule set.",
      "commonMisunderstandings": ["Optional, only if a source shows one."],
      "attributes": { "flat": "values only" },
      "sources": ["src-sl-ladder"],
      "relations": [
        { "type": "IS_A", "to": "capturing-tesuji" },
        { "type": "SERVES", "to": "capture" },
        { "type": "OVERLAPS_WITH", "to": "net", "note": "How the two differ." },
        { "type": "EXERCISES", "to": "liberties", "weight": 0.8 },
        { "type": "EXPRESSES", "to": "calm-fighting", "pole": "right", "strength": 0.4 }
      ],
      "terms": {
        "en": { "preferred": "Ladder", "alt": ["Shicho"] },
        "ja": [ { "written": "シチョウ", "reading": "しちょう", "preferred": true } ],
        "zh": [ { "hans": "征子", "hant": "征子", "pinyin": "zhēng zǐ", "preferred": true } ],
        "ko":  [ { "written": "축", "mr": "Ch'uk", "preferred": true } ]
      },
      "uncertain": ["Anything you are unsure of, one line each."]
    }
  ],
  "existing": [
    { "id": "reading", "terms": { "ja": [ ... ] }, "sources": ["src-..."], "uncertain": [] }
  ],
  "deferred": [
    { "from": "ladder", "type": "SUPPORTS", "to": "some-later-node", "note": "why" }
  ]
}
```

Field rules:
- `kind`: Domain, Concept, Technique, Goal, Pattern or MoveForm. Use the kind your task gives.
- `assessment`: `direct`, `pooled` or `knowledge-only` for Domain/Concept/Technique/Goal only. **Omit it for Pattern and
  MoveForm.** `polarity` only on Concept/Technique and only `"error"` for failure forms; omit for normal skills.
- `band`: typical learning band like "20k-12k" (a judgement from the sources; omit if unsure). `detectability`: high, medium or low.
- `relations` types and what they allow (the validator enforces kinds; direction is always from this node):
  IS_A (kind-of; Concept/Technique/Goal to Concept/Technique/Goal), PART_OF (component of; to a Domain, Concept or Technique),
  APPLIED_IN (used in; Technique/Concept to a Domain or Concept), SERVES (to a Goal), REQUIRES (prerequisite; Domain/Concept/Technique),
  USES (to Concept/Technique/MoveForm), EXERCISES (Pattern to Domain/Concept/Technique/Goal; give `weight` 0-1), RESULTS_IN,
  SUPPORTS, CONTRASTS_WITH (symmetric; give only once, from the node whose id sorts first; Concept/Technique only),
  OVERLAPS_WITH (symmetric; once, from the id that sorts first; `note` required), EXPRESSES and ENABLES (to a style dimension id:
  territory-influence, calm-fighting, volatility, solidity-speed, local-tenuki, orthodox-novel, save-trade; need `pole` left or right
  and `strength` 0-1). Do not put DENOTES in relations: terms are written under `terms`.
  Every Concept and Technique needs at least one IS_A or PART_OF. Goals, Patterns and MoveForms do not.
- `terms.en.preferred` is required for every node. `alt` lists other English names in real use (a Japanese loanword used by
  English speakers, a spelling variant). Do not list more than a few.
- `terms.ja`: `written` in Japanese script, `reading` in hiragana (required; spaces allowed between words); `preferred` true for
  the one default Japanese term. Katakana-only terms are written in katakana with a hiragana reading.
- `terms.zh`: `hans` simplified, `hant` traditional (same as hans if the page gives only one), `pinyin` with tone marks exactly
  as the page gives (spaces between syllables as the page does).
- `terms.ko`: `written` Hangul; `mr` (McCune-Reischauer) only if the page gives it. Do not supply Revised Romanization: the
  tooling computes it.
- A term that has two senses may be given on two nodes; put `"sense": "..."` on it for the second node.
- Every term must be on one of the three term pages (or on a source you cite and name in `termSource`).
- `existing`: for nodes that already exist in ontology.json and only need more terms. Same `terms` object; optional `sources`.
- `uncertain`: honest doubts, one line each, per node. Put any wider doubt in your final reply.

## When you finish

Reply with at most 25 lines: the file path, how many nodes and terms you wrote, which nodes have the weakest evidence, any term
you looked for and could not find, and any disagreement among sources that affected a definition. Do not paste the JSON.
Do not edit any file except your output file. Do not run git commands that change state. Do not run npm commands.

## Lessons from slice 1a (read these)

- **Fetching.** Sensei's Library rate-limits fast requests and the webfetch tool is often blocked with 403. Use `curl -sL`
  with a descriptive `-A "StoneMind research (read-only)"` header, wait at least 1.5 seconds between requests, save each page
  under /tmp/opencode/phase1/<your-task-name>/ and read the saved copy. Fetch the three term pages once and search them with
  grep. If a page is missing (HTTP 404 or a page that says it does not exist) do not cite it.
- **Do not list romanised Japanese as English alternates.** The Japanese term already carries its romanisation as a search form.
  `terms.en.alt` is for genuine English names or spellings (for example "Snap-back"), not "Geta" or "Hourikomi".
- **Leave out doubtful terms.** Do not add a term the source itself marks uncertain, a verb phrase where the node is a noun, a
  proverb as the name, or a general everyday word that the term page marks as not specific to Go, unless it is clearly the usual
  Go term (and then say so in `uncertain`). A gap is better than a doubtful term.
- **Say when the sources file an idea somewhere else** than the parent you were told to use, in `uncertain`. The owner decides.
- **Bands are written like "20k-12k" or "5k-1d"**, never "dan" alone. Omit a band you cannot support.
- **Existing nodes now include everything from slice 1a** (for example throw-in, snapback, double-threat, vital-point, atari,
  the goals kill/live/capture/escape/make-seki/shrink-eye-space/gain-tempo, and the move forms hane, descent, placement, wedge).
  Read packages/ontology/src/ontology.json for the exact ids before you reference any.
- A term that already exists in ontology.json (same script and form) is reused automatically if you list it again on another
  node: do that when one term really names two nodes, and give `"sense"` for the second.

## Reviewing existing nodes (from slice 1e)

An `existing` entry may also carry `"proposedDefinition"` and `"proposedReason"` when a page you read shows that the
current definition of an existing node (in ontology.json) is wrong, misleading or too thin. Nothing is applied automatically: the
owner decides. Use it only where you read a page that contradicts or clearly improves the current text, write the proposed text in
original words, and say which page. For an existing node whose only sources are the project's own notes, add a literature
source: put the Sensei's Library page you read for the idea in the entry's `sources` (and define the source in `sources`).
