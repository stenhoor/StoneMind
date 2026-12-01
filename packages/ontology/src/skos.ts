import type { EdgeType, OntologyDocument, OntologyEdge, RomanizationScheme, Term, TermLanguage } from "@stonemind/domain";

/**
 * SKOS / JSON-LD export of an ontology document. This is a view for other tools, never the store: plain SKOS cannot
 * carry edge properties (pole, weight, strength, note), so those are dropped, and the validator's rules do not
 * apply to the output. Labels follow SKOS-XL, so each term stays a resource of its own.
 */

/** Interim namespace. The ontology's identity on the web is not decided yet (docs/OPEN-QUESTIONS.md). */
export const DEFAULT_BASE_IRI = "https://stonemind.org/ontology/";

export interface SkosExportOptions {
  baseIri?: string;
}

export type JsonLdNode = Record<string, unknown>;

export interface JsonLdDocument {
  "@context": Record<string, string>;
  "@graph": JsonLdNode[];
}

/** BCP 47 tags for romanized forms, so a search for "shicho" or "zhengzi" can be matched by language. */
export function romanizationLanguageTag(lang: TermLanguage, scheme: RomanizationScheme): string {
  switch (scheme) {
    case "hepburn":
      return "ja-Latn-hepburn";
    case "pinyin":
      return "zh-Latn-pinyin";
    case "revised-romanization":
      return "ko-Latn";
    case "mccune-reischauer":
      return "ko-Latn-x-mccune";
  }
  return lang;
}

type Predicates = { skos: string[]; sm?: string };

const PREDICATES: Record<Exclude<EdgeType, "DENOTES">, Predicates> = {
  IS_A: { skos: ["skos:broader"] },
  PART_OF: { skos: ["skos:broader"], sm: "sm:partOf" },
  APPLIED_IN: { skos: [], sm: "sm:appliedIn" },
  SERVES: { skos: [], sm: "sm:serves" },
  REQUIRES: { skos: [], sm: "sm:requires" },
  USES: { skos: [], sm: "sm:uses" },
  EXERCISES: { skos: [], sm: "sm:exercises" },
  RESULTS_IN: { skos: [], sm: "sm:resultsIn" },
  SUPPORTS: { skos: [], sm: "sm:supports" },
  FAILURE_OF: { skos: [], sm: "sm:failureOf" },
  CONTRASTS_WITH: { skos: ["skos:related"], sm: "sm:contrastsWith" },
  OVERLAPS_WITH: { skos: ["skos:related"], sm: "sm:overlapsWith" },
  EXPRESSES: { skos: [], sm: "sm:expresses" },
  ENABLES: { skos: [], sm: "sm:enables" },
  LEANS: { skos: [], sm: "sm:leans" },
};

/** The custom predicates that refine a SKOS one; every other custom predicate refines skos:semanticRelation. */
const SUBPROPERTY_OF: Record<string, string> = {
  "sm:partOf": "skos:broader",
  "sm:contrastsWith": "skos:related",
  "sm:overlapsWith": "skos:related",
};

export function exportSkosJsonLd(doc: OntologyDocument, options: SkosExportOptions = {}): JsonLdDocument {
  const base = options.baseIri ?? DEFAULT_BASE_IRI;
  const iri = (id: string): string => `${base}${id}`;
  const ref = (id: string): { "@id": string } => ({ "@id": iri(id) });
  const lit = (value: string, language: string): { "@value": string; "@language": string } => ({ "@value": value, "@language": language });

  const termById = new Map(doc.terms.map((t) => [t.id, t]));
  const sourceById = new Map(doc.sources.map((s) => [s.id, s]));
  const activeEdges = doc.edges.filter((e) => e.status !== "deprecated");

  const denoting = new Map<string, { term: Term; edge: OntologyEdge }[]>();
  for (const e of activeEdges) {
    if (e.type !== "DENOTES") continue;
    const term = termById.get(e.from);
    if (!term) continue;
    const list = denoting.get(e.to) ?? [];
    list.push({ term, edge: e });
    denoting.set(e.to, list);
  }

  const sourcesOf = (ids: readonly string[]): unknown[] =>
    ids.flatMap((id) => {
      const s = sourceById.get(id);
      if (!s) return [];
      return [s.url ? { "@id": s.url } : s.title];
    });

  const put = (target: JsonLdNode, key: string, values: readonly unknown[]): void => {
    if (values.length > 0) target[key] = values;
  };

  const labelsFor = (id: string, target: JsonLdNode): void => {
    const entries = denoting.get(id) ?? [];
    const pref = entries.filter((x) => x.edge.preferred === true);
    const alt = entries.filter((x) => x.edge.preferred !== true);
    put(target, "skos:prefLabel", pref.map((x) => lit(x.term.written, x.term.lang)));
    put(target, "skos:altLabel", alt.map((x) => lit(x.term.written, x.term.lang)));
    put(target, "skosxl:prefLabel", pref.map((x) => ref(x.term.id)));
    put(target, "skosxl:altLabel", alt.map((x) => ref(x.term.id)));
    const hidden: unknown[] = [];
    for (const { term } of entries) {
      for (const r of term.romanizations ?? []) {
        const tag = romanizationLanguageTag(term.lang, r.scheme);
        hidden.push(lit(r.text, tag));
        if (r.ascii !== r.text) hidden.push(lit(r.ascii, tag));
      }
    }
    put(target, "skos:hiddenLabel", hidden);
  };

  const relationsFor = (id: string, target: JsonLdNode): void => {
    const by = new Map<string, unknown[]>();
    for (const e of activeEdges) {
      if (e.from !== id || e.type === "DENOTES") continue;
      const p = PREDICATES[e.type];
      for (const key of [...p.skos, ...(p.sm ? [p.sm] : [])]) {
        const list = by.get(key) ?? [];
        list.push(ref(e.to));
        by.set(key, list);
      }
    }
    for (const [key, values] of by) target[key] = values;
  };

  const schemeId = iri("scheme");
  const graph: JsonLdNode[] = [];

  graph.push({
    "@id": schemeId,
    "@type": "skos:ConceptScheme",
    "dcterms:title": lit("StoneMind Go Ontology", "en"),
    "owl:versionInfo": doc.ontologyVersion,
    "skos:hasTopConcept": doc.nodes.filter((n) => n.kind === "Domain" && n.status !== "deprecated").map((n) => ref(n.id)),
  });

  for (const n of doc.nodes) {
    const entry: JsonLdNode = {
      "@id": iri(n.id),
      "@type": ["skos:Concept", `sm:${n.kind}`],
      "skos:inScheme": ref("scheme"),
    };
    if (n.kind === "Domain" && n.status !== "deprecated") entry["skos:topConceptOf"] = ref("scheme");
    put(entry, "skos:definition", Object.entries(n.definition).map(([lang, text]) => lit(text, lang)));
    if (n.rulesNote) entry["skos:scopeNote"] = lit(n.rulesNote, "en");
    if (n.status === "deprecated") {
      entry["owl:deprecated"] = true;
      put(entry, "dcterms:isReplacedBy", (n.replacedBy ?? []).map(ref));
    } else {
      labelsFor(n.id, entry);
      relationsFor(n.id, entry);
    }
    put(entry, "dcterms:source", sourcesOf(n.sources));
    graph.push(entry);
  }

  for (const d of doc.styleDimensions) {
    const entry: JsonLdNode = {
      "@id": iri(d.id),
      "@type": ["skos:Concept", "sm:StyleDimension"],
      "skos:inScheme": ref("scheme"),
      "skos:prefLabel": [lit(d.name, "en")],
      "skos:definition": [lit(d.description, "en")],
      "sm:leftPole": lit(d.leftExtreme, "en"),
      "sm:rightPole": lit(d.rightExtreme, "en"),
    };
    labelsFor(d.id, entry);
    put(entry, "dcterms:source", sourcesOf(d.sources));
    graph.push(entry);
  }

  for (const a of doc.archetypes) {
    const entry: JsonLdNode = {
      "@id": iri(a.id),
      "@type": ["skos:Concept", "sm:Archetype"],
      "skos:inScheme": ref("scheme"),
      "skos:prefLabel": [lit(a.name, "en")],
      "skos:definition": [lit(a.description, "en")],
    };
    relationsFor(a.id, entry);
    put(entry, "dcterms:source", sourcesOf(a.sources));
    graph.push(entry);
  }

  for (const t of doc.terms) {
    const entry: JsonLdNode = {
      "@id": iri(t.id),
      "@type": "skosxl:Label",
      "skosxl:literalForm": lit(t.written, t.lang),
    };
    if (t.definition) put(entry, "skos:definition", Object.entries(t.definition).map(([lang, text]) => lit(text, lang)));
    if (t.usageNote) entry["skos:scopeNote"] = lit(t.usageNote, "en");
    put(entry, "dcterms:source", sourcesOf(t.sources));
    graph.push(entry);
  }

  for (const g of doc.glossary) {
    const terms = g.terms.map((id) => termById.get(id)).filter((t): t is Term => t !== undefined);
    const first = new Set<string>();
    const pref = terms.filter((t) => !first.has(t.lang) && first.add(t.lang));
    const alt = terms.filter((t) => !pref.includes(t));
    const entry: JsonLdNode = {
      "@id": iri(g.id),
      "@type": ["skos:Concept", "sm:GlossaryEntry"],
      "skos:inScheme": ref("scheme"),
      "sm:glossaryTopic": g.topic,
    };
    put(entry, "skos:definition", Object.entries(g.definition).map(([lang, text]) => lit(text, lang)));
    if (g.note) entry["skos:scopeNote"] = lit(g.note, "en");
    if (g.status === "deprecated") entry["owl:deprecated"] = true;
    put(entry, "skos:prefLabel", pref.map((t) => lit(t.written, t.lang)));
    put(entry, "skos:altLabel", alt.map((t) => lit(t.written, t.lang)));
    put(entry, "skosxl:prefLabel", pref.map((t) => ref(t.id)));
    put(entry, "skosxl:altLabel", alt.map((t) => ref(t.id)));
    const hidden: unknown[] = [];
    for (const t of terms) {
      for (const r of t.romanizations ?? []) {
        const tag = romanizationLanguageTag(t.lang, r.scheme);
        hidden.push(lit(r.text, tag));
        if (r.ascii !== r.text) hidden.push(lit(r.ascii, tag));
      }
    }
    put(entry, "skos:hiddenLabel", hidden);
    put(entry, "dcterms:source", sourcesOf(g.sources));
    graph.push(entry);
  }

  const used = new Set<string>();
  for (const e of activeEdges) if (e.type !== "DENOTES") for (const key of [...PREDICATES[e.type].skos, ...(PREDICATES[e.type].sm ? [PREDICATES[e.type].sm!] : [])]) used.add(key);
  for (const key of [...used].filter((k) => k.startsWith("sm:")).sort()) {
    graph.push({
      "@id": key,
      "@type": "rdf:Property",
      "rdfs:subPropertyOf": { "@id": SUBPROPERTY_OF[key] ?? "skos:semanticRelation" },
    });
  }

  return {
    "@context": {
      skos: "http://www.w3.org/2004/02/skos/core#",
      skosxl: "http://www.w3.org/2008/05/skos-xl#",
      rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
      rdfs: "http://www.w3.org/2000/01/rdf-schema#",
      dcterms: "http://purl.org/dc/terms/",
      owl: "http://www.w3.org/2002/07/owl#",
      sm: `${base}vocab#`,
    },
    "@graph": graph,
  };
}
