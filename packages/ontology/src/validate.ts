import {
  EDGE_TYPES,
  ESTIMATED_NODE_KINDS,
  EXTERNAL_MATCH_KINDS,
  GLOSSARY_TOPICS,
  ONTOLOGY_NODE_KINDS,
  ROMANIZATION_SCHEMES,
  TERM_LANGUAGES,
} from "@stonemind/domain";
import type {
  EdgeType,
  OntologyDocument,
  OntologyEdge,
  Romanization,
  Term,
  TermLanguage,
} from "@stonemind/domain";
import { hepburn, isPinyinSyllables, normalizeRomanization, revisedRomanization, romanizationConsistent } from "./romanization.js";
import { ACYCLIC_GROUPS, EDGE_RULES, ID_FORMAT, SEMVER } from "./rules.js";
import type { EndpointKind } from "./rules.js";

/**
 * `error`: the document is structurally wrong and must not ship.
 * `incomplete`: the document is sound but not finished (a language with no term yet, a node cited only to the
 * project's own notes). Content releases drive these to zero.
 */
export type IssueSeverity = "error" | "incomplete";

export type IssueKind =
  | "format"
  | "version"
  | "id-format"
  | "duplicate-id"
  | "missing-definition"
  | "missing-source"
  | "unknown-source"
  | "assessment"
  | "polarity"
  | "replacement"
  | "dangling-reference"
  | "self-reference"
  | "edge-id"
  | "edge-kind"
  | "edge-order"
  | "duplicate-edge"
  | "edge-field"
  | "edge-to-deprecated"
  | "missing-parent"
  | "error-node"
  | "cycle"
  | "term"
  | "romanization"
  | "orphan-term"
  | "preferred-term"
  | "style"
  | "change-log"
  | "missing-term"
  | "no-literature-source"
  | "missing-detectability"
  | "external-match"
  | "glossary"
  | "glossary-gap";

export interface ValidationIssue {
  kind: IssueKind;
  severity: IssueSeverity;
  message: string;
  /** The record the issue is about. */
  id?: string;
}

const KANA = /^[\u3041-\u3096\u30A1-\u30FA\u30FC\u30FB\u3000 -]+$/;
const HANGUL = /^[\uAC00-\uD7A3 -]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}/;

export function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Every elementary cycle in a directed graph, each reported once and rotated to start at its smallest id. */
export function findCycles(edges: readonly { from: string; to: string }[]): string[][] {
  const adj = new Map<string, Set<string>>();
  for (const { from, to } of edges) {
    if (!adj.has(from)) adj.set(from, new Set());
    adj.get(from)!.add(to);
  }
  const seen = new Set<string>();
  const cycles: string[][] = [];
  const path: string[] = [];
  const onPath = new Set<string>();
  const done = new Set<string>();

  const visit = (node: string): void => {
    path.push(node);
    onPath.add(node);
    for (const next of adj.get(node) ?? []) {
      if (onPath.has(next)) {
        const cycle = path.slice(path.indexOf(next));
        const start = cycle.indexOf([...cycle].sort()[0]!);
        const canonical = [...cycle.slice(start), ...cycle.slice(0, start)];
        const key = canonical.join(">");
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(canonical);
        }
      } else if (!done.has(next)) {
        visit(next);
      }
    }
    path.pop();
    onPath.delete(node);
    done.add(node);
  };

  for (const node of adj.keys()) if (!done.has(node)) visit(node);
  return cycles;
}

/** Letters only, marks kept: Hepburn's macrons are part of the form being checked. */
const squash = (s: string): string => s.normalize("NFC").toLowerCase().replace(/[\s\-'’ʼʻ·・]/g, "");

function checkRomanization(term: Term, r: Romanization, report: (message: string) => void): void {
  const allowed: Record<TermLanguage, readonly string[]> = {
    en: [],
    ja: ["hepburn"],
    "zh-Hans": ["pinyin"],
    "zh-Hant": ["pinyin"],
    ko: ["revised-romanization", "mccune-reischauer"],
  };
  if (!ROMANIZATION_SCHEMES.includes(r.scheme)) return report(`unknown romanization scheme "${r.scheme}"`);
  if (!allowed[term.lang].includes(r.scheme)) return report(`${r.scheme} is not used for ${term.lang}`);
  if (!r.text.trim() || !r.ascii.trim()) return report(`${r.scheme} form is empty`);
  if (!romanizationConsistent(r.text, r.ascii)) {
    return report(`${r.scheme} "${r.text}" and its plain form "${r.ascii}" differ beyond marks and separators`);
  }

  if (r.scheme === "pinyin" && !isPinyinSyllables(r.text)) report(`pinyin "${r.text}" is not made of pinyin syllables`);

  if (r.scheme === "hepburn" && !r.reviewed) {
    if (!term.reading) return report(`Hepburn form "${r.text}" needs a kana \`reading\` to check it against`);
    if (!KANA.test(term.reading)) return report(`reading "${term.reading}" is not kana`);
    const computed = hepburn(term.reading);
    if (squash(computed) !== squash(r.text)) {
      report(`Hepburn "${r.text}" differs from "${computed}", computed from the reading "${term.reading}"`);
    }
  }

  if (r.scheme === "revised-romanization" && !r.reviewed) {
    if (!HANGUL.test(term.written)) return report(`"${term.written}" is not plain Hangul, so its Revised Romanization must be marked reviewed`);
    const computed = revisedRomanization(term.written);
    if (normalizeRomanization(computed) !== normalizeRomanization(r.text)) {
      report(`Revised Romanization "${r.text}" differs from "${computed}", computed from "${term.written}"`);
    }
  }
}

/**
 * Checks a document. Structure, ids, edge rules, acyclicity, terms and romanization, and the change log are errors;
 * language coverage and literature citations are `incomplete` findings.
 */
export function validateOntology(doc: OntologyDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const error = (kind: IssueKind, message: string, id?: string): void => {
    issues.push({ kind, severity: "error", message, ...(id === undefined ? {} : { id }) });
  };
  const incomplete = (kind: IssueKind, message: string, id?: string): void => {
    issues.push({ kind, severity: "incomplete", message, ...(id === undefined ? {} : { id }) });
  };

  if (doc.format !== "stonemind-ontology" || doc.formatVersion !== 1) error("format", "Not a stonemind-ontology document, format version 1.");
  if (!SEMVER.test(doc.ontologyVersion)) error("version", `ontologyVersion "${doc.ontologyVersion}" is not major.minor.patch.`);

  // Every record shares one id space, so edges and replacements can name any of them without a namespace.
  const kindOf = new Map<string, string>();
  const claim = (id: string, kind: string): void => {
    if (!ID_FORMAT.test(id)) error("id-format", `Id "${id}" is not kebab-case.`, id);
    if (kindOf.has(id)) error("duplicate-id", `Id "${id}" is used by more than one record.`, id);
    else kindOf.set(id, kind);
    const prefixed = id.startsWith("term-") || id.startsWith("src-");
    if (kind === "Term" && !id.startsWith("term-")) error("id-format", `Term id "${id}" must start with "term-".`, id);
    if (kind === "Source" && !id.startsWith("src-")) error("id-format", `Source id "${id}" must start with "src-".`, id);
    if (kind !== "Term" && kind !== "Source" && prefixed) error("id-format", `Id "${id}" uses a prefix reserved for terms and sources.`, id);
  };
  for (const n of doc.nodes) claim(n.id, n.kind);
  for (const d of doc.styleDimensions) claim(d.id, "StyleDimension");
  for (const a of doc.archetypes) claim(a.id, "Archetype");
  for (const c of doc.contextFactors) claim(c.id, "ContextFactor");
  for (const t of doc.terms) claim(t.id, "Term");
  for (const g of doc.glossary) claim(g.id, "GlossaryEntry");
  for (const s of doc.sources) claim(s.id, "Source");

  const nodeById = new Map(doc.nodes.map((n) => [n.id, n]));
  const termById = new Map(doc.terms.map((t) => [t.id, t]));
  const sourceById = new Map(doc.sources.map((s) => [s.id, s]));
  const isReplaceable = (id: string): boolean => {
    const kind = kindOf.get(id);
    return kind !== undefined && kind !== "Term" && kind !== "Source" && kind !== "ContextFactor";
  };

  const checkSources = (owner: string, sources: readonly string[], since: string): void => {
    if (sources.length === 0) error("missing-source", `"${owner}" cites no source.`, owner);
    for (const s of sources) if (!sourceById.has(s)) error("unknown-source", `"${owner}" cites unknown source "${s}".`, owner);
    if (!SEMVER.test(since)) error("version", `"${owner}" has a \`since\` that is not major.minor.patch.`, owner);
    else if (SEMVER.test(doc.ontologyVersion) && compareSemver(since, doc.ontologyVersion) > 0) {
      error("version", `"${owner}" is marked since ${since}, after the document's ${doc.ontologyVersion}.`, owner);
    }
  };

  // Nodes
  for (const n of doc.nodes) {
    if (!ONTOLOGY_NODE_KINDS.includes(n.kind)) error("format", `Node "${n.id}" has unknown kind "${n.kind}".`, n.id);
    if (!n.definition["en"]?.trim()) error("missing-definition", `Node "${n.id}" has no English definition.`, n.id);
    checkSources(n.id, n.sources, n.since);
    const seenMatches = new Set<string>();
    for (const m of n.externalMatches ?? []) {
      const key = `${m.scheme}|${m.ref}`;
      if (!EXTERNAL_MATCH_KINDS.includes(m.kind)) error("external-match", `Node "${n.id}" has an external match of unknown kind "${m.kind}".`, n.id);
      if (!m.ref.trim()) error("external-match", `Node "${n.id}" has an external match with an empty reference.`, n.id);
      if (seenMatches.has(key)) error("external-match", `Node "${n.id}" lists ${m.scheme} "${m.ref}" twice.`, n.id);
      seenMatches.add(key);
      if (!sourceById.has(`src-${m.scheme}`)) error("unknown-source", `Node "${n.id}" matches ${m.scheme} "${m.ref}", but no source "src-${m.scheme}" describes that scheme.`, n.id);
    }
    for (const [lang, src] of Object.entries(n.noTerm ?? {})) {
      if (!sourceById.has(src)) error("unknown-source", `Node "${n.id}" says no ${lang} term is in use, citing unknown source "${src}".`, n.id);
    }

    if (n.status === "deprecated") {
      if (n.replacedBy === undefined) error("replacement", `Deprecated node "${n.id}" must list \`replacedBy\` (empty if retired with no replacement).`, n.id);
      for (const r of n.replacedBy ?? []) {
        if (r === n.id) error("replacement", `Node "${n.id}" is replaced by itself.`, n.id);
        else if (!isReplaceable(r)) error("replacement", `Node "${n.id}" is replaced by unknown "${r}".`, n.id);
      }
      continue;
    }
    if (n.replacedBy !== undefined) error("replacement", `Node "${n.id}" has \`replacedBy\` but is not deprecated.`, n.id);

    const estimated = ESTIMATED_NODE_KINDS.includes(n.kind);
    if (estimated && n.assessment === undefined) error("assessment", `${n.kind} "${n.id}" needs an assessment mode.`, n.id);
    if (!estimated && n.assessment !== undefined) error("assessment", `${n.kind} "${n.id}" must not have an assessment mode: it carries no estimate.`, n.id);
    if (n.polarity !== undefined && n.kind !== "Concept" && n.kind !== "Technique") {
      error("polarity", `${n.kind} "${n.id}" must not have a polarity; only concepts and techniques can be error forms.`, n.id);
    }
  }

  // Terms
  for (const t of doc.terms) {
    if (!TERM_LANGUAGES.includes(t.lang)) error("term", `Term "${t.id}" has unknown language "${t.lang}".`, t.id);
    if (!t.written.trim()) error("term", `Term "${t.id}" has no written form.`, t.id);
    checkSources(t.id, t.sources, t.since);
    for (const r of t.romanizations ?? []) checkRomanization(t, r, (message) => error("romanization", `Term "${t.id}": ${message}.`, t.id));
  }

  // Edges
  const edgeIds = new Set<string>();
  const activeEdges: OntologyEdge[] = [];
  for (const e of doc.edges) {
    if (!EDGE_TYPES.includes(e.type)) {
      error("edge-kind", `Edge "${e.id}" has unknown type "${e.type}".`, e.id);
      continue;
    }
    const rule = EDGE_RULES[e.type];
    if (e.id !== `${e.type}|${e.from}|${e.to}`) error("edge-id", `Edge id "${e.id}" should be "${e.type}|${e.from}|${e.to}".`, e.id);
    if (edgeIds.has(e.id)) error("duplicate-edge", `Edge "${e.id}" appears more than once.`, e.id);
    edgeIds.add(e.id);
    checkSources(e.id, e.sources, e.since);

    let endpointsOk = true;
    for (const end of [e.from, e.to]) {
      const kind = kindOf.get(end);
      if (kind === undefined || kind === "Source" || kind === "ContextFactor") {
        error("dangling-reference", `Edge "${e.id}" names "${end}", which is not a node, term, style dimension or archetype.`, e.id);
        endpointsOk = false;
      }
    }
    if (e.from === e.to) error("self-reference", `Edge "${e.id}" points at itself.`, e.id);
    if (!endpointsOk) continue;

    const fromKind = kindOf.get(e.from) as EndpointKind;
    const toKind = kindOf.get(e.to) as EndpointKind;
    if (!rule.from.includes(fromKind)) error("edge-kind", `${e.type} cannot start at a ${fromKind} ("${e.from}").`, e.id);
    if (!rule.to.includes(toKind)) error("edge-kind", `${e.type} cannot end at a ${toKind} ("${e.to}").`, e.id);
    if (rule.symmetric && e.from >= e.to) error("edge-order", `${e.type} is symmetric: "${e.id}" must be stored with from < to.`, e.id);

    const needs = rule.requires ?? [];
    for (const field of needs) {
      const value = e[field];
      if (value === undefined || (typeof value === "string" && !value.trim())) error("edge-field", `${e.type} edge "${e.id}" needs \`${field}\`.`, e.id);
    }
    if (e.pole !== undefined && !needs.includes("pole")) error("edge-field", `${e.type} edge "${e.id}" must not have a \`pole\`.`, e.id);
    if ((e.preferred !== undefined || e.sense !== undefined) && e.type !== "DENOTES") error("edge-field", `Only DENOTES edges have \`preferred\` or \`sense\` ("${e.id}").`, e.id);
    for (const field of ["weight", "strength"] as const) {
      const v = e[field];
      if (v !== undefined && !(v >= 0 && v <= 1)) error("edge-field", `Edge "${e.id}" has ${field} ${v}, outside 0 to 1.`, e.id);
    }

    if (e.status === "deprecated") continue;
    activeEdges.push(e);
    for (const end of [e.from, e.to]) {
      const n = nodeById.get(end);
      if (n?.status === "deprecated") error("edge-to-deprecated", `Active edge "${e.id}" touches deprecated node "${end}".`, e.id);
    }
    if (e.type === "FAILURE_OF") {
      const from = nodeById.get(e.from);
      const to = nodeById.get(e.to);
      if (from && from.polarity !== "error") error("error-node", `FAILURE_OF "${e.id}" must start at an error node ("${e.from}" is not).`, e.id);
      if (to && to.polarity === "error") error("error-node", `FAILURE_OF "${e.id}" must end at a skill node ("${e.to}" is an error form).`, e.id);
    }
  }

  // Parents, error forms
  const outgoing = (id: string, ...types: EdgeType[]): OntologyEdge[] => activeEdges.filter((e) => e.from === id && types.includes(e.type));
  for (const n of doc.nodes) {
    if (n.status === "deprecated") continue;
    if ((n.kind === "Concept" || n.kind === "Technique") && outgoing(n.id, "IS_A", "PART_OF").length === 0) {
      error("missing-parent", `${n.kind} "${n.id}" has no IS_A or PART_OF parent.`, n.id);
    }
    if (n.polarity === "error" && outgoing(n.id, "FAILURE_OF").length === 0) {
      error("error-node", `Error node "${n.id}" is not linked by FAILURE_OF to the skill it fails.`, n.id);
    }
  }

  // Acyclic groups
  for (const [group, types] of Object.entries(ACYCLIC_GROUPS)) {
    for (const cycle of findCycles(activeEdges.filter((e) => types.includes(e.type)))) {
      error("cycle", `${group} cycle: ${[...cycle, cycle[0]].join(" -> ")}.`, cycle[0]);
    }
  }

  // Terms and meanings
  const denoting = new Map<string, { term: Term; edge: OntologyEdge }[]>();
  const denotesFrom = new Set<string>();
  for (const e of activeEdges) {
    if (e.type !== "DENOTES") continue;
    const term = termById.get(e.from);
    if (!term) continue;
    denotesFrom.add(term.id);
    const list = denoting.get(e.to) ?? [];
    list.push({ term, edge: e });
    denoting.set(e.to, list);
  }
  // Glossary entries
  const entryOf = new Map<string, string>();
  for (const g of doc.glossary) {
    if (!GLOSSARY_TOPICS.includes(g.topic)) error("glossary", `Glossary entry "${g.id}" has unknown topic "${g.topic}".`, g.id);
    if (!g.definition["en"]?.trim()) error("missing-definition", `Glossary entry "${g.id}" has no English definition.`, g.id);
    checkSources(g.id, g.sources, g.since);
    if (g.terms.length === 0) error("glossary", `Glossary entry "${g.id}" lists no term.`, g.id);
    for (const id of g.terms) {
      const t = termById.get(id);
      if (!t) {
        error("dangling-reference", `Glossary entry "${g.id}" lists unknown term "${id}".`, g.id);
        continue;
      }
      const other = entryOf.get(id);
      if (other !== undefined) error("glossary", `Term "${id}" is listed by both "${other}" and "${g.id}".`, g.id);
      entryOf.set(id, g.id);
    }
    if (g.terms.length > 0 && !g.terms.some((id) => termById.get(id)?.lang === "en")) error("glossary", `Glossary entry "${g.id}" has no English term, so it has no name.`, g.id);
  }
  for (const t of doc.terms) {
    if (t.status !== "deprecated" && !denotesFrom.has(t.id) && !entryOf.has(t.id) && !t.definition) {
      error("orphan-term", `Term "${t.id}" denotes nothing, belongs to no glossary entry and has no definition of its own.`, t.id);
    }
  }
  const preferredIn = (id: string, lang: TermLanguage): Term[] =>
    (denoting.get(id) ?? []).filter(({ term, edge }) => edge.preferred === true && term.lang === lang && term.status !== "deprecated").map(({ term }) => term);
  const meanings: string[] = [...doc.nodes.filter((n) => n.status !== "deprecated").map((n) => n.id), ...doc.styleDimensions.map((d) => d.id), ...doc.archetypes.map((a) => a.id)];
  for (const id of meanings) {
    for (const lang of TERM_LANGUAGES) {
      if (preferredIn(id, lang).length > 1) error("preferred-term", `"${id}" has more than one preferred ${lang} term.`, id);
    }
  }
  for (const n of doc.nodes) {
    if (n.status === "deprecated") continue;
    if (preferredIn(n.id, "en").length === 0) error("preferred-term", `Node "${n.id}" has no preferred English term, so it has no name.`, n.id);
  }

  // Style records
  for (const d of doc.styleDimensions) {
    if (!d.name.trim() || !d.leftExtreme.trim() || !d.rightExtreme.trim() || !d.description.trim()) error("style", `Style dimension "${d.id}" needs a name, both poles and a description.`, d.id);
    checkSources(d.id, d.sources, d.since);
  }
  for (const a of doc.archetypes) {
    if (!a.name.trim() || !a.description.trim()) error("style", `Archetype "${a.id}" needs a name and a description.`, a.id);
    checkSources(a.id, a.sources, a.since);
  }
  for (const c of doc.contextFactors) {
    const levels = c.levels.map((l) => l.id);
    if (levels.length < 2) error("style", `Context factor "${c.id}" needs at least two levels.`, c.id);
    if (new Set(levels).size !== levels.length) error("style", `Context factor "${c.id}" repeats a level id.`, c.id);
    checkSources(c.id, c.sources, c.since);
  }

  // Change log
  const logged = new Set<string>();
  let lastVersion = "0.0.0";
  for (const [i, c] of doc.changes.entries()) {
    const where = `Change ${i + 1} (${c.op})`;
    if (!SEMVER.test(c.version)) error("change-log", `${where} has a version that is not major.minor.patch.`);
    else {
      if (compareSemver(c.version, doc.ontologyVersion) > 0) error("change-log", `${where} is for ${c.version}, after the document's ${doc.ontologyVersion}.`);
      if (compareSemver(c.version, lastVersion) < 0) error("change-log", `${where} is out of order: ${c.version} after ${lastVersion}.`);
      lastVersion = c.version;
    }
    if (!DATE.test(c.at)) error("change-log", `${where} has no date.`);
    const known = (id: string): void => {
      if (!isReplaceable(id)) error("change-log", `${where} names unknown id "${id}".`);
    };
    const exists = (id: string): void => {
      const kind = kindOf.get(id);
      if (kind === undefined || kind === "Source") error("change-log", `${where} names unknown id "${id}".`);
    };
    if (c.op === "add" || c.op === "edit") c.ids.forEach(exists);
    if (c.op === "deprecate") {
      known(c.id);
      c.replacedBy.forEach(known);
      logged.add(c.id);
      const n = nodeById.get(c.id);
      if (n && n.status !== "deprecated") error("change-log", `${where} deprecates "${c.id}", which is not deprecated in the nodes.`);
      if (n && n.replacedBy && n.replacedBy.join(",") !== c.replacedBy.join(",")) error("change-log", `${where} replacement for "${c.id}" differs from the node's \`replacedBy\`.`);
    }
    if (c.op === "split") {
      known(c.from);
      c.into.forEach(known);
      logged.add(c.from);
      if (c.weights && c.weights.length !== c.into.length) error("change-log", `${where} has ${c.weights.length} weights for ${c.into.length} targets.`);
    }
    if (c.op === "merge") {
      c.from.forEach((f) => {
        known(f);
        logged.add(f);
      });
      known(c.into);
      for (const f of c.from) {
        const n = nodeById.get(f);
        if (n && !(n.replacedBy ?? []).includes(c.into)) error("change-log", `${where} merges "${f}" into "${c.into}", but the node's \`replacedBy\` does not name it.`);
      }
    }
  }
  for (const n of doc.nodes) {
    if (n.status === "deprecated" && !logged.has(n.id)) error("change-log", `Deprecated node "${n.id}" has no deprecate, split or merge entry in the change log.`, n.id);
  }

  // Completeness
  for (const n of doc.nodes) {
    if (n.status === "deprecated" || !ESTIMATED_NODE_KINDS.includes(n.kind)) continue;
    for (const lang of TERM_LANGUAGES) {
      if (preferredIn(n.id, lang).length === 0 && !n.noTerm?.[lang]) incomplete("missing-term", `${n.kind} "${n.id}" has no preferred ${lang} term.`, n.id);
    }
    if (n.sources.every((s) => sourceById.get(s)?.kind === "editorial")) incomplete("no-literature-source", `Node "${n.id}" cites only the project's own notes.`, n.id);
    if (n.assessment === "direct" && n.detectability === undefined) incomplete("missing-detectability", `Direct node "${n.id}" says nothing about how it is detected.`, n.id);
  }

  for (const g of doc.glossary) {
    if (g.status === "deprecated") continue;
    if (g.sources.every((s) => sourceById.get(s)?.kind === "editorial")) incomplete("no-literature-source", `Glossary entry "${g.id}" cites only the project's own notes.`, g.id);
    for (const lang of TERM_LANGUAGES) {
      if (!g.terms.some((id) => termById.get(id)?.lang === lang)) incomplete("glossary-gap", `Glossary entry "${g.id}" has no ${lang} term.`, g.id);
    }
  }

  return issues;
}

export const errorsOf = (issues: readonly ValidationIssue[]): ValidationIssue[] => issues.filter((i) => i.severity === "error");
export const incompleteOf = (issues: readonly ValidationIssue[]): ValidationIssue[] => issues.filter((i) => i.severity === "incomplete");
