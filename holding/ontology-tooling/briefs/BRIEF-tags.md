# Phase 1f: mapping outside problem-tag names to ontology nodes (brief for research agents)

StoneMind is a Go coaching app. Its ontology (packages/ontology/src/ontology.json in
/home/stenhoor/develop/StoneMind-OpenCode) is a graph of Go concepts. When a player does a tsumego (a life-and-death problem or
other Go problem) from an outside collection, the problem often carries tags from that site. StoneMind will map those tags onto
ontology nodes so the result of the problem updates the right concepts. Your job: read one site's published tag list and record a
mapping from each tag NAME to the ontology node or nodes it names.

## What the owner approved, and the limits

The owner approved reading PUBLIC tag lists and recording **only**: the site, the tag's name as the site writes it, the ontology node
it maps to, and how close the match is. **Do not copy** any problem, description, explanation, diagram, rating or other site text.
Tag names are short labels; record them exactly as the site writes them (a Chinese tag stays in Chinese). Read pages politely: use
`curl -sL -A "StoneMind research (read-only)"` with at least 1.5 seconds between requests; do not crawl; fetch only the few pages
needed to see the tag list. If a page needs a login, a script or a heavy crawl to show the tags, stop and say so: do not work
around it.

## The ontology

Read ontology.json: each node has an `id`, a `kind`, an English definition (`definition.en`), and its names are the terms linked by
DENOTES edges (use the Japanese/Chinese/Korean terms to match non-English tags: the `terms` list and the `edges` with type
`DENOTES`). Node kinds: Domain, Concept, Technique, Goal (these carry skill estimates), Pattern and MoveForm (recognisers with no
estimate). A tag can map to any kind: a tag like "Snapback" maps to the Technique `snapback`; "Bulky Five" to the Pattern
`bulky-five`; "Ko" to the Domain `ko` (or a ko concept if the tag is narrower).

## Match kinds (SKOS mapping relations, read from the ontology node to the outside tag)

- `exact`: the tag and the node mean the same thing.
- `close`: nearly the same; small differences in scope or sense (say which in `note`).
- `broad`: the OUTSIDE tag is broader than the node (the node is a kind of what the tag names).
- `narrow`: the OUTSIDE tag is narrower than the node (the tag names a kind of what the node names).
- `related`: connected but not a kind-of relation; use sparingly.
One tag may map to several nodes (for example a tag "Semeai Type 1" is `narrow` to `capturing-race`). Prefer the MOST SPECIFIC node
that fits. Do not map a tag to a node because the words look alike: check the definition. If a tag has no fitting node, put it in
`unmapped` with a one-line reason: those are the useful signal of what the ontology may be missing.
Some site tags are not about technique at all (rank, board size, the problem's goal "Black to live", "Easy", "Beginner", authors,
collections): list them in `unmapped` with reason "not a concept" ONLY if they appear among the tag names; do not map them.
A tag that names a GOAL ("live", "kill", "ko", "seki", "capture") maps to the Goal nodes (kill, live, win-ko, make-seki, capture...)
where that is what the tag means, or to the concept node if it names a topic.

## Output

Write ONE JSON file at the path given in your task:

```json
{
  "site": "tsumego-hero",
  "scheme": "tsumego-hero",
  "source": { "id": "src-tsumego-hero", "kind": "web", "title": "Tsumego Hero: problem tags", "url": "https://tsumego.com/sets" },
  "accessed": "2026-12-01",
  "matches": [
    { "node": "snapback", "ref": "Snapback", "kind": "exact" },
    { "node": "capturing-race", "ref": "Semeai Type 1", "kind": "narrow", "note": "optional, one line" }
  ],
  "unmapped": [ { "ref": "Under the stones", "reason": "..." } ],
  "uncertain": ["one line each: doubts, tags whose meaning you could not confirm, pages you could not read"]
}
```
`scheme` is the id used in the ontology (given in your task); `source.id` must be `src-` + the scheme. `ref` is the tag name exactly as
shown. Use only node ids that exist. Every matched tag must really appear on the page you read.

## When you finish

Reply with at most 20 lines: the file path, how many tags you found, how many you mapped and how many are unmapped, what the
unmapped tags suggest the ontology lacks, and anything you could not read. Do not paste the JSON. Do not edit any file except your
output file and your scratch folder under /tmp/opencode/phase1/. Do not run git or npm commands.
