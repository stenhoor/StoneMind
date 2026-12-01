import { describe, expect, it } from "vitest";
import { DEFAULT_BASE_IRI, ONTOLOGY, exportSkosJsonLd, romanizationLanguageTag } from "../src/index.js";
import type { JsonLdNode } from "../src/index.js";

const out = exportSkosJsonLd(ONTOLOGY);
const graph = out["@graph"];
const byId = new Map(graph.map((g) => [g["@id"] as string, g]));
const at = (id: string): JsonLdNode => byId.get(`${DEFAULT_BASE_IRI}${id}`)!;
const ids = (node: JsonLdNode, key: string): string[] => ((node[key] ?? []) as { "@id": string }[]).map((x) => x["@id"].replace(DEFAULT_BASE_IRI, ""));
const values = (node: JsonLdNode, key: string): [string, string][] =>
  ((node[key] ?? []) as { "@value": string; "@language": string }[]).map((x) => [x["@language"], x["@value"]]);

describe("SKOS JSON-LD export", () => {
  it("declares a concept scheme with the domains as top concepts", () => {
    const scheme = byId.get(`${DEFAULT_BASE_IRI}scheme`)!;
    expect(scheme["@type"]).toBe("skos:ConceptScheme");
    expect(scheme["owl:versionInfo"]).toBe(ONTOLOGY.ontologyVersion);
    expect(ids(scheme, "skos:hasTopConcept")).toHaveLength(12);
  });

  it("exports each active node as a SKOS concept of its kind", () => {
    expect(at("no-such-node")).toBeUndefined();
    expect(at("snapback")["@type"]).toEqual(["skos:Concept", "sm:Technique"]);
    expect(at("atari")["@type"]).toEqual(["skos:Concept", "sm:Pattern"]);
    expect(at("sente")["@type"]).toEqual(["skos:Concept", "sm:Concept"]);
    expect(at("reduction")["@type"]).toEqual(["skos:Concept", "sm:Technique"]);
    expect(at("ko")["@type"]).toEqual(["skos:Concept", "sm:Domain"]);
    expect(at("ko")["skos:topConceptOf"]).toEqual({ "@id": `${DEFAULT_BASE_IRI}scheme` });
  });

  it("gives one preferred label per language, other terms as alternative labels", () => {
    const pj = at("positional-judgment");
    expect(values(pj, "skos:prefLabel")).toEqual([["en", "Positional Judgment"], ["ja", "形勢判断"], ["zh-Hans", "形势判断"], ["zh-Hant", "形勢判斷"]]);
    expect(values(pj, "skos:altLabel")).toEqual([["en", "Whole Board Judgment"], ["en", "Positional Judgement"]]);
    expect(ids(pj, "skosxl:prefLabel")).toContain("term-ja-keisei-handan");
  });

  it("adds romanized forms as hidden labels with language tags, so a search in Latin letters finds the concept", () => {
    const joseki = values(at("joseki"), "skos:hiddenLabel");
    expect(joseki).toContainEqual(["ja-Latn-hepburn", "jōseki"]);
    expect(joseki).toContainEqual(["ja-Latn-hepburn", "joseki"]);
    expect(joseki).toContainEqual(["zh-Latn-pinyin", "dìng shì"]);
    expect(joseki).toContainEqual(["ko-Latn", "jeongseok"]);
    expect(joseki).toContainEqual(["ko-Latn-x-mccune", "Chŏngsŏk"]);
  });

  it("maps IS_A and PART_OF to skos:broader, keeping PART_OF's own predicate", () => {
    expect(ids(at("sacrifice"), "skos:broader")).toEqual(["fundamentals", "fighting"]);
    expect(ids(at("sacrifice"), "sm:partOf")).toEqual(["fundamentals", "fighting"]);
  });

  it("maps the symmetric links to skos:related and keeps the other links as custom predicates", () => {
    expect(ids(at("invasion"), "skos:related")).toContain("reduction");
    expect(ids(at("invasion"), "sm:overlapsWith")).toContain("reduction");
    expect(ids(at("invasion"), "skos:related")).toEqual(ids(at("invasion"), "sm:overlapsWith"));
    expect(ids(at("yose"), "sm:requires").sort()).toEqual(["counting", "gote", "sente"]);
    expect(ids(at("overconcentration"), "sm:failureOf").sort()).toEqual(["efficiency", "thickness"]);
  });

  it("defines each custom predicate as a refinement of a SKOS one", () => {
    const part = byId.get("sm:partOf")!;
    expect(part["rdfs:subPropertyOf"]).toEqual({ "@id": "skos:broader" });
    expect(byId.get("sm:requires")!["rdfs:subPropertyOf"]).toEqual({ "@id": "skos:semanticRelation" });
    expect(byId.get("sm:overlapsWith")!["rdfs:subPropertyOf"]).toEqual({ "@id": "skos:related" });
  });

  it("marks retired nodes as deprecated with their replacements, and gives them no labels", () => {
    const old = at("whole-board-judgment");
    expect(old["owl:deprecated"]).toBe(true);
    expect(ids(old, "dcterms:isReplacedBy")).toEqual(["positional-judgment"]);
    expect(old["skos:prefLabel"]).toBeUndefined();
  });

  it("exports style dimensions and archetypes as concepts", () => {
    expect(values(at("territory-influence"), "skos:prefLabel")).toEqual([["en", "Territory ↔ Influence"]]);
    expect(at("territory-influence")["sm:leftPole"]).toEqual({ "@value": "Territory", "@language": "en" });
    expect(ids(at("cosmic"), "sm:leans")).toEqual(["territory-influence", "solidity-speed", "volatility"]);
  });

  it("exports each term as a SKOS-XL label", () => {
    const term = at("term-ko-kkeunnaegi");
    expect(term["@type"]).toBe("skosxl:Label");
    expect(term["skosxl:literalForm"]).toEqual({ "@value": "끝내기", "@language": "ko" });
  });

  it("cites a source by URL where it has one and by title where it has none", () => {
    expect(at("aji")["dcterms:source"]).toContainEqual({ "@id": "https://senseis.xmp.net/?Aji" });
    expect(at("aji")["dcterms:source"]).toContain("StoneMind Ontology Seed v0.1 (superseded)");
  });

  it("uses the base IRI given", () => {
    const other = exportSkosJsonLd(ONTOLOGY, { baseIri: "https://example.org/go/" });
    expect(other["@graph"][1]!["@id"]).toMatch(/^https:\/\/example\.org\/go\//);
    expect(other["@context"]["sm"]).toBe("https://example.org/go/vocab#");
  });

  it("is plain JSON", () => {
    expect(JSON.parse(JSON.stringify(out))).toEqual(out);
  });
});

describe("romanizationLanguageTag", () => {
  it("tags each scheme with a BCP 47 tag", () => {
    expect(romanizationLanguageTag("ja", "hepburn")).toBe("ja-Latn-hepburn");
    expect(romanizationLanguageTag("zh-Hans", "pinyin")).toBe("zh-Latn-pinyin");
    expect(romanizationLanguageTag("ko", "revised-romanization")).toBe("ko-Latn");
    expect(romanizationLanguageTag("ko", "mccune-reischauer")).toBe("ko-Latn-x-mccune");
  });
});
