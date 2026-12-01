import type { OntologyDocument, OntologyEdge, Term } from "@stonemind/domain";
import { validateOntology } from "../src/index.js";
import type { IssueKind, IssueSeverity, ValidationIssue } from "../src/index.js";

export const V = "1.0.0";

const term = (id: string, lang: Term["lang"], written: string, extra: Partial<Term> = {}): Term => ({
  id, lang, written, sources: ["src-book"], since: V, ...extra,
});

const edge = (type: OntologyEdge["type"], from: string, to: string, extra: Partial<OntologyEdge> = {}): OntologyEdge => ({
  id: `${type}|${from}|${to}`, type, from, to, status: "active", sources: ["src-book"], since: V, ...extra,
});

/** A small document that passes every check, with one record of each kind. Tests change a copy and look for the issue. */
export function validDocument(): OntologyDocument {
  const doc: OntologyDocument = {
    format: "stonemind-ontology",
    formatVersion: 1,
    ontologyVersion: V,
    nodes: [
      { id: "life-and-death", kind: "Domain", status: "active", assessment: "direct", definition: { en: "Whether a group lives." }, detectability: "medium", sources: ["src-book"], since: V },
      { id: "nakade", kind: "Concept", status: "active", assessment: "direct", definition: { en: "Playing the vital point of an eye space." }, detectability: "high", sources: ["src-book"], since: V },
      { id: "eye-stealing", kind: "Technique", status: "active", assessment: "pooled", definition: { en: "Removing an eye while staying safe." }, sources: ["src-book"], since: V },
      { id: "misread-nakade", kind: "Concept", status: "active", polarity: "error", assessment: "pooled", definition: { en: "Missing the vital point." }, sources: ["src-book"], since: V },
      { id: "kill", kind: "Goal", status: "active", assessment: "pooled", definition: { en: "Capture the group." }, sources: ["src-book"], since: V },
      { id: "bulky-five", kind: "Pattern", status: "active", definition: { en: "A five-point eye space with one vital point." }, sources: ["src-book"], since: V },
      { id: "placement", kind: "MoveForm", status: "active", definition: { en: "A move inside the opponent's eye space." }, sources: ["src-book"], since: V },
    ],
    terms: [
      term("term-en-life-and-death", "en", "Life and Death"),
      term("term-en-nakade", "en", "Nakade"),
      term("term-en-eye-stealing", "en", "Eye Stealing"),
      term("term-en-misread-nakade", "en", "Misread Nakade"),
      term("term-en-kill", "en", "Kill"),
      term("term-en-bulky-five", "en", "Bulky Five"),
      term("term-en-placement", "en", "Placement"),
      term("term-ja-nakade", "ja", "中手", { reading: "なかで", romanizations: [{ scheme: "hepburn", text: "nakade", ascii: "nakade" }] }),
      term("term-ko-sahwal", "ko", "사활", { romanizations: [{ scheme: "revised-romanization", text: "sahwal", ascii: "sahwal" }, { scheme: "mccune-reischauer", text: "Sahwal", ascii: "sahwal", reviewed: true }] }),
      term("term-zh-hans-sihuo", "zh-Hans", "死活", { romanizations: [{ scheme: "pinyin", text: "sǐ huó", ascii: "si huo" }] }),
      term("term-en-komi", "en", "Komi"),
      term("term-ja-komi", "ja", "コミ", { reading: "こみ", romanizations: [{ scheme: "hepburn", text: "komi", ascii: "komi" }] }),
    ],
    glossary: [
      { id: "komi", topic: "scoring", definition: { en: "Points added to White's score to offset Black's first move." }, terms: ["term-en-komi", "term-ja-komi"], sources: ["src-book"], since: V },
    ],
    edges: [
      edge("PART_OF", "nakade", "life-and-death"),
      edge("PART_OF", "eye-stealing", "life-and-death"),
      edge("PART_OF", "misread-nakade", "life-and-death"),
      edge("FAILURE_OF", "misread-nakade", "nakade"),
      edge("USES", "eye-stealing", "placement"),
      edge("SERVES", "eye-stealing", "kill"),
      edge("EXERCISES", "bulky-five", "nakade", { weight: 0.8 }),
      edge("REQUIRES", "eye-stealing", "nakade"),
      edge("OVERLAPS_WITH", "eye-stealing", "nakade", { note: "Eye stealing removes an eye; nakade makes a shape unable to make two." }),
      edge("EXPRESSES", "nakade", "calm-fighting", { pole: "right", strength: 0.4 }),
      edge("ENABLES", "life-and-death", "calm-fighting", { pole: "right", strength: 0.6 }),
      edge("LEANS", "fighter", "calm-fighting", { pole: "right", weight: 0.9 }),
      edge("DENOTES", "term-en-life-and-death", "life-and-death", { preferred: true }),
      edge("DENOTES", "term-en-nakade", "nakade", { preferred: true }),
      edge("DENOTES", "term-en-eye-stealing", "eye-stealing", { preferred: true }),
      edge("DENOTES", "term-en-misread-nakade", "misread-nakade", { preferred: true }),
      edge("DENOTES", "term-en-kill", "kill", { preferred: true }),
      edge("DENOTES", "term-en-bulky-five", "bulky-five", { preferred: true }),
      edge("DENOTES", "term-en-placement", "placement", { preferred: true }),
      edge("DENOTES", "term-ja-nakade", "nakade", { preferred: true }),
      edge("DENOTES", "term-ko-sahwal", "life-and-death", { preferred: true }),
      edge("DENOTES", "term-zh-hans-sihuo", "life-and-death", { preferred: true }),
    ],
    sources: [
      { id: "src-book", kind: "book", title: "A book about life and death" },
      { id: "src-notes", kind: "editorial", title: "The project's own notes" },
    ],
    styleDimensions: [
      { id: "calm-fighting", name: "Calm ↔ Fighting", leftExtreme: "Calm", rightExtreme: "Fighting", description: "Whether the player prefers quiet or fighting.", indicators: ["Contact rate"], sources: ["src-book"], since: V },
    ],
    archetypes: [{ id: "fighter", name: "Fighter", description: "Looks for conflict.", sources: ["src-book"], since: V }],
    contextFactors: [
      { id: "score-state", name: "Score state", description: "Ahead, even or behind.", levels: [{ id: "ahead", name: "Ahead" }, { id: "behind", name: "Behind" }], sources: ["src-book"], since: V },
    ],
    changes: [{ op: "add", ids: ["life-and-death", "nakade"], version: V, at: "2026-01-01" }],
  };
  return structuredClone(doc);
}

export const kinds = (issues: readonly ValidationIssue[], severity?: IssueSeverity): IssueKind[] =>
  issues.filter((i) => severity === undefined || i.severity === severity).map((i) => i.kind);

/** The issue kinds found after changing a fresh valid document. */
export function after(change: (doc: OntologyDocument) => void, severity: IssueSeverity = "error"): IssueKind[] {
  const doc = validDocument();
  change(doc);
  return kinds(validateOntology(doc), severity);
}

export { edge, term };
