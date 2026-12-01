import type { Id, IsoDateTime, UnitInterval } from "./common.js";
import type { Archetype, StyleContextFactor, StyleDimension, StylePole } from "./style.js";

/**
 * The Go Ontology document model. See docs/StoneMind-Ontology-Design.md.
 *
 * The ontology is a property graph written as flat lists (nodes, terms, edges, sources): every record has a stable id
 * that is never reused, every edge type has one canonical direction, and nothing is nested, so the same JSON loads
 * into a Cypher/GQL store later without a redesign.
 */

/**
 * What a node is. Domains, concepts, techniques and goals can carry an ability estimate; patterns and move forms are
 * detection and explanation features only (a clamp is not a skill, and an empty triangle can be the right move).
 */
export const ONTOLOGY_NODE_KINDS = ["Domain", "Concept", "Technique", "Goal", "Pattern", "MoveForm"] as const;
export type OntologyNodeKind = (typeof ONTOLOGY_NODE_KINDS)[number];

/** Kinds that carry an ability estimate (and therefore an assessment mode). */
export const ESTIMATED_NODE_KINDS: readonly OntologyNodeKind[] = ["Domain", "Concept", "Technique", "Goal"];

/** `deprecated` nodes stay in the document so player data that names them can be migrated (see `replacedBy`). */
export type OntologyStatus = "active" | "draft" | "deprecated";

/** `error` nodes are failure forms of a skill (linked by FAILURE_OF). Absent means `skill`. */
export type NodePolarity = "skill" | "error";

/**
 * How a node's ability estimate may be used.
 * - `direct`: a source with known reliability feeds it; it may be called a strength or weakness.
 * - `pooled`: estimated only from parents and related nodes; shown as context, never claimed as a finding.
 * - `knowledge-only`: in the ontology for teaching and links; no estimate.
 */
export type AssessmentMode = "direct" | "pooled" | "knowledge-only";

export type Detectability = "high" | "medium" | "low";

export interface ExternalMatch {
  /** The outside vocabulary, e.g. "senseis-library". */
  scheme: string;
  ref: string;
  kind: "exact" | "close" | "broad" | "narrow" | "related";
  /** Where the two differ, for any match that is not exact. */
  note?: string;
}

export const EXTERNAL_MATCH_KINDS = ["exact", "close", "broad", "narrow", "related"] as const;

export interface OntologyNode {
  /** kebab-case, unique across every kind of record in the document, never reused. */
  id: Id;
  kind: OntologyNodeKind;
  status: OntologyStatus;
  /** Only when `deprecated`: the node or nodes that took its place. */
  replacedBy?: Id[];
  /** Absent on patterns and move forms. */
  polarity?: NodePolarity;
  /** Present exactly on the kinds in ESTIMATED_NODE_KINDS. */
  assessment?: AssessmentMode;
  /** Original text per BCP 47 language ("en"). Names live in `terms`, not here. */
  definition: Record<string, string>;
  /** Typical learning band, e.g. "20k-12k". */
  band?: string;
  detectability?: Detectability;
  detectionNote?: string;
  /** Where the answer depends on the rule set (bent four in the corner, superko). */
  rulesNote?: string;
  commonMisunderstandings?: string[];
  /** Languages with no term in use for this node, each with the id of a `Source` that shows it. */
  noTerm?: Partial<Record<TermLanguage, Id>>;
  /** Flat values only: graph databases cannot hold nested property values. */
  attributes?: Record<string, string | number | boolean | string[]>;
  externalMatches?: ExternalMatch[];
  /** Ids of `Source` records. */
  sources: Id[];
  /** The ontology version that introduced this node. */
  since: string;
}

/**
 * Edge types. One canonical direction each, stored once; symmetric types are stored with `from < to`.
 * Which kinds each type connects, and which must be acyclic, is declared in `@stonemind/ontology` (`EDGE_RULES`).
 */
export const EDGE_TYPES = [
  "IS_A",
  "PART_OF",
  "APPLIED_IN",
  "SERVES",
  "REQUIRES",
  "USES",
  "EXERCISES",
  "RESULTS_IN",
  "SUPPORTS",
  "FAILURE_OF",
  "CONTRASTS_WITH",
  "OVERLAPS_WITH",
  "EXPRESSES",
  "ENABLES",
  "LEANS",
  "DENOTES",
] as const;
export type EdgeType = (typeof EDGE_TYPES)[number];

export interface OntologyEdge {
  /** `${type}|${from}|${to}`, so each (type, from, to) appears once. */
  id: Id;
  type: EdgeType;
  from: Id;
  to: Id;
  status: OntologyStatus;
  /** Mixing weight (IS_A, PART_OF, APPLIED_IN) or evidence weight (EXERCISES, SERVES). */
  weight?: UnitInterval;
  /** How strongly the link holds (EXPRESSES, ENABLES). */
  strength?: UnitInterval;
  /** Which end of a style dimension (EXPRESSES, ENABLES, LEANS). */
  pole?: StylePole;
  /** DENOTES: this is the term a language uses by default for the target (one per language per target). */
  preferred?: boolean;
  /** DENOTES: which sense of the term this link carries, when the term has several. */
  sense?: string;
  /** Required on OVERLAPS_WITH: how the two differ. */
  note?: string;
  sources: Id[];
  since: string;
}

export const TERM_LANGUAGES = ["en", "ja", "zh-Hans", "zh-Hant", "ko"] as const;
export type TermLanguage = (typeof TERM_LANGUAGES)[number];

export const ROMANIZATION_SCHEMES = ["hepburn", "pinyin", "revised-romanization", "mccune-reischauer"] as const;
export type RomanizationScheme = (typeof ROMANIZATION_SCHEMES)[number];

export interface Romanization {
  scheme: RomanizationScheme;
  /** With the scheme's marks: macrons (shichō), tone marks (zhēngzi), breves (ŏ). */
  text: string;
  /** The same without marks, for search and plain-text use (shicho, zhengzi). */
  ascii: string;
  /**
   * Checked by hand, so the validator does not recompute it. Always true for Pinyin and McCune–Reischauer, which have
   * no rule-based check here; set on a Hepburn or Revised Romanization form only where the rules give a different
   * spelling than Go literature uses.
   */
  reviewed?: boolean;
}

/**
 * A word or phrase in one language, kept apart from the nodes it names: one node has several terms per language, one
 * term can have several senses (Korean 수 is both "liberty" and "move"), and some terms (komi, nigiri) name no node.
 * A term's meaning comes from DENOTES edges.
 */
export interface Term {
  /** Starts with `term-`, e.g. "term-ja-shicho". */
  id: Id;
  lang: TermLanguage;
  /** In the language's own script. */
  written: string;
  /** Japanese: the kana reading, from which Hepburn is recomputed. */
  reading?: string;
  romanizations?: Romanization[];
  /** e.g. geta = "wooden clogs". */
  literalMeaning?: string;
  /** Regional use, register, false-friend warnings. */
  usageNote?: string;
  /** Only for terms that name no node and belong to no glossary entry. Original text per language. */
  definition?: Record<string, string>;
  status?: OntologyStatus;
  sources: Id[];
  since: string;
}

export const GLOSSARY_TOPICS = ["rules", "scoring", "equipment", "board", "play", "timing", "ranks", "competition", "etiquette", "proverbs"] as const;
export type GlossaryTopic = (typeof GLOSSARY_TOPICS)[number];

/**
 * A general Go word that is not a concept (komi, nigiri, byo-yomi, kyu). It ties the terms that name it, one or more per
 * language, to one original definition. The first listed term of a language is the one shown. It carries no estimate and
 * no edges, so it stays out of the concept graph.
 */
export interface GlossaryEntry {
  /** kebab-case, unique across every kind of record in the document. */
  id: Id;
  topic: GlossaryTopic;
  /** Original text per BCP 47 language ("en"). */
  definition: Record<string, string>;
  /** Ids of `Term` records, at least one English. */
  terms: Id[];
  /** Regional use, a false friend, or where sources differ. */
  note?: string;
  status?: OntologyStatus;
  sources: Id[];
  since: string;
}

export type SourceKind = "book" | "web" | "game-commentary" | "editorial" | "paper";

export interface Source {
  id: Id;
  kind: SourceKind;
  title: string;
  url?: string;
  /** Page, section or chapter. */
  locator?: string;
}

/**
 * The append-only change log. Player data records the ontology version it was built on; a migrator replays the changes
 * after that version. Splits copy the parent's estimate to each child with a larger sigma, merges combine estimates by
 * precision weighting.
 */
export type OntologyChange =
  | { op: "add"; ids: Id[]; version: string; at: IsoDateTime; note?: string }
  | { op: "edit"; ids: Id[]; version: string; at: IsoDateTime; note?: string }
  | { op: "deprecate"; id: Id; replacedBy: Id[]; version: string; at: IsoDateTime; note?: string }
  | { op: "split"; from: Id; into: Id[]; weights?: number[]; version: string; at: IsoDateTime; note?: string }
  | { op: "merge"; from: Id[]; into: Id; version: string; at: IsoDateTime; note?: string };

export interface OntologyDocument {
  format: "stonemind-ontology";
  formatVersion: 1;
  /** Semver of the content: patch for text fixes, minor for added nodes or edges, major for splits, merges, removals. */
  ontologyVersion: string;
  nodes: OntologyNode[];
  terms: Term[];
  /** General vocabulary that names no node. */
  glossary: GlossaryEntry[];
  edges: OntologyEdge[];
  sources: Source[];
  styleDimensions: StyleDimension[];
  archetypes: Archetype[];
  contextFactors: StyleContextFactor[];
  changes: OntologyChange[];
}
