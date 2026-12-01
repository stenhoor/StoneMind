# @stonemind/ontology

The Go Ontology: its data (`src/ontology.json`), the checks that keep it sound, queries over it, romanization checks for the Go terms dictionary, and a SKOS/JSON-LD export.

The ontology is a property graph written as flat JSON lists: nodes (domains, concepts, techniques, goals, patterns, move forms), dictionary terms in five languages, typed edges, sources, style dimensions, archetypes, context factors and an append-only change log. Estimated nodes carry a rank-anchored ability estimate for each player; patterns and move forms do not.

Specification: docs/StoneMind-Ontology-Design.md. Style: docs/StoneMind-Style-Model.md. Ability model: docs/StoneMind-Heuristics-and-Inference-Engine.md.

## What it exports

| Export | What it is |
|---|---|
| `ONTOLOGY`, `STYLE_DIMENSIONS` | The shipped document (version 0.5.0: 202 active nodes, 162 glossary entries, about 1,600 terms, and outside problem-tag names matched to 130 of the nodes) and its seven style dimensions |
| `validateOntology`, `errorsOf`, `incompleteOf`, `findCycles` | The checks. `error` findings must be none; `incomplete` findings are content still to write |
| `EDGE_RULES`, `ACYCLIC_GROUPS`, `PARENT_LINK_WEIGHTS` | Which kinds each edge type connects, which types must be acyclic, and the starting weight of each parent link |
| `OntologyIndex` | Named queries: `parentsOf`, `childrenOf`, `ancestorsOf`, `prerequisitesOf`, `termsOf`, `preferredTerm`, `name`, `meaningsOf`, `resolve` (retired id → active ids) |
| `buildGlossary`, `findGlossaryEntries` | The general-vocabulary glossary by topic and language, and a search over it by any written form or romanization |
| `hepburn`, `revisedRomanization`, `stripDiacritics`, `normalizeRomanization`, `isPinyinSyllables`, `romanizationConsistent` | The romanization code the validator uses |
| `exportSkosJsonLd` | SKOS / JSON-LD view of the ontology, for other tools. Not the store |

`@stonemind/ontology/ontology.json` is the data on its own, an open-format artifact.

## Depends on

`@stonemind/domain`: the document types (`OntologyDocument`, `OntologyNode`, `OntologyEdge`, `Term`, `Source`, `StyleDimension`, and the others) and the run-time lists `ONTOLOGY_NODE_KINDS`, `ESTIMATED_NODE_KINDS`, `EDGE_TYPES`, `TERM_LANGUAGES`, `ROMANIZATION_SCHEMES`, `EXTERNAL_MATCH_KINDS` and `GLOSSARY_TOPICS`.

## Used by

Nothing yet. Planned: the evidence engine, the player graph, the style engine, the board detectors (`@stonemind/tactics`) and the web app.

## Deployment

Published as an npm package. `src/ontology.json` is copied to `dist/ontology.json` and exported as `@stonemind/ontology/ontology.json`.

## Development

Run these from this directory (`packages/ontology`) after `npm install` at the repository root:

```bash
npm run check      # typecheck + tests
npm run build      # emit dist/
```

## Notes

- Contributors editing the ontology touch `src/ontology.json` and run `npm test`. The tests validate the document, and pin the content still unfinished (missing terms in Japanese, Chinese and Korean, mostly Korean). Every node cites a literature source; keep it so. Close a gap, then shrink the pinned count in `test/ontology.test.ts`.
- Ids are unique across every kind of record and never reused. Retire a node by setting it `deprecated` with `replacedBy`, and add a `deprecate`, `split` or `merge` entry to `changes`. Player data records the ontology version it was built on.
- Names are not stored on nodes: each node's name in a language is its preferred dictionary term (`DENOTES` edge with `preferred: true`).
- Hepburn is recomputed from the kana reading and Revised Romanization from Hangul. Pinyin and McCune–Reischauer are reviewed by hand. See `docs/OPEN-QUESTIONS.md` §38.
- The tests import `@stonemind/domain` at run time, so `vitest.config.ts` sets `ssr.resolve.conditions` (`docs/OPEN-QUESTIONS.md` §40).
- Content is original text. Cite sources, and copy no text or diagrams (docs/StoneMind-Ontology-Design.md, Content and Validation Rules).

See `docs/MONOREPO.md` for how this package fits with the other sub-projects.
