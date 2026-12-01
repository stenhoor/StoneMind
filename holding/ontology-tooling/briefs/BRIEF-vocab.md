# Phase 1b: general Go vocabulary (brief for research agents)

StoneMind is a Go coaching app. Its ontology (packages/ontology/src/ontology.json in
/home/stenhoor/develop/StoneMind-OpenCode) is a graph of Go concepts (about 200 nodes: tactics, shape, strategy, endgame...).
Phase 1b adds the **general Go vocabulary**: words that are *not* concepts or skills, such as komi, nigiri, byo-yomi, tengen,
kyu and dan. Each is a **glossary entry**: one original English definition, tied to the terms that name it in English,
Japanese, Chinese (simplified and traditional) and Korean. Read docs/StoneMind-Ontology-Design.md section "Go terms
dictionary" (3.4) first, then look at the `terms` and `glossary` arrays of ontology.json.

## Hard rules

1. **Original text only.** Write each definition in your own words (1 to 3 sentences, plain and concise, no marketing
   language, never the word "just"). Do not copy or closely paraphrase Sensei's Library (OpenContent licence) or a book. Cite where
   to read about the word.
2. **Cite only pages you actually fetched and read.** Fetch pages from https://senseis.xmp.net/?PageName with
   `curl -sL -A "StoneMind research (read-only)"` and wait at least 1.5 seconds between requests (webfetch is often blocked). If a page
   is missing (404) or is about something else, do not cite it.
3. **Terms only from cited sources.** Japanese, Chinese and Korean terms must come from these three pages (fetch each once, save
   it under your scratch folder, search it with grep):
   - https://senseis.xmp.net/?JapaneseGoTerms
   - https://senseis.xmp.net/?ChineseGoTerms (simplified, traditional in parentheses, pinyin)
   - https://senseis.xmp.net/?KoreanGoTerms (Hangul, Revised Romanization, McCune-Reischauer)
   or from the word's own Sensei's Library page (then name that page as the term's `termSource`). **Never add a term from
   memory.** If a language has no term in a cited source, leave it out: the gap is recorded and is fine. Leave out a term the
   page marks as not specific to Go or as doubtful, a verb phrase for a noun, and an everyday word that the page does not give as the Go term.
4. **Only words that are not already nodes.** Search ontology.json before you write an entry: if a node already covers the idea
   (ladder, ko, seki, sente, tenuki, dame, joseki, fuseki, yose...), do not write an entry for it; list it under `skipped` with the node id.
   An entry id must not equal any existing id of a node, term (`term-...`) or source (`src-...`).
5. **Proverbs and rules of thumb** are not always right (design rule D32: a move is judged in its position). Say so in `note`. Write
   the English name as your own short rendering, and the original-language text as the term.
6. **Do not invent.** Where sources disagree or you are unsure, say so in `uncertain`. Rules that differ between rule sets (area, territory,
   Ing, AGA) must say so, citing a page you read.
7. Keep to your topic. Aim for the number of entries in your task; fewer good ones beat more doubtful ones.

## Entry fields

- `id`: kebab-case English, for example `komi`, `byo-yomi`, `star-point`.
- `topic`: one of `rules`, `scoring`, `equipment`, `board`, `play`, `timing`, `ranks`, `competition`, `etiquette`, `proverbs`.
- `definition`: original English.
- `note` (optional): where usage or rules differ, a false friend, a loan-word oddity.
- `terms`: the names, in the order shown (the first of each language is the one displayed):
  - `en`: `{ "preferred": "Komi", "alt": ["Compensation"] }` (an alt may be `{ "written": "...", "sense": "..." }`).
  - `ja`: list of `{ "written": "コミ", "reading": "こみ", "usageNote": "...", "termSource": "src-..." }`. Give the kana reading. We compute Hepburn
    ourselves. Mark nothing else; the first listed is shown.
  - `zh`: list of `{ "hans": "贴目", "hant": "貼目", "pinyin": "tiē mù", "usageNote": "...", "termSource": "src-..." }`. Pinyin with tone marks and spaces
    between syllables. `hant` only if it differs.
  - `ko`: list of `{ "written": "덤", "mr": "tŏm", "usageNote": "...", "termSource": "src-..." }`. `mr` (McCune-Reischauer) only if a source gives it.
- `sources`: ids of the sources (defined in the file's `sources`) the definition rests on.
- `uncertain`: one-line doubts for this entry.

## Output

ONE JSON file at the path in your task, valid JSON:

```json
{
  "slice": "1b-vocab-rules",
  "sources": [ { "id": "src-sl-komi", "kind": "web", "title": "Sensei's Library: Komi", "url": "https://senseis.xmp.net/?Komi" } ],
  "entries": [ { "id": "komi", "topic": "scoring", "definition": "...", "note": "...", "terms": { "en": {"preferred": "Komi"}, "ja": [...], "zh": [...], "ko": [...] }, "sources": ["src-sl-komi"], "uncertain": [] } ],
  "skipped": [ { "word": "dame", "node": "dame" } ],
  "uncertain": ["file-level doubts"]
}
```
Source ids start with `src-` and must not be reused for a different URL. The three term-page sources already exist in the ontology as
`src-sl-japanese-go-terms`, `src-sl-chinese-go-terms` and `src-sl-korean-go-terms` (do not redefine them; reuse is automatic). Sensei's Library
page sources: check ontology.json first (for example `src-sl-komi` may exist); reuse an existing id for the same URL.

## When you finish

Reply with at most 20 lines: the file path; how many entries; which topics; the terms you looked for and could not find (by language);
the weakest entries; anything doubtful you kept; the words you skipped because a node covers them. Do not paste the JSON. Edit only your
output file and your scratch folder under /tmp/opencode/phase1/. Do not run git or npm.
