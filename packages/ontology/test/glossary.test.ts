import { describe, expect, it } from "vitest";
import type { GlossaryEntry } from "@stonemind/domain";
import { buildGlossary, exportSkosJsonLd, findGlossaryEntries, incompleteOf, validateOntology } from "../src/index.js";
import type { ValidationIssue } from "../src/index.js";
import { V, after, term, validDocument } from "./fixtures.js";

const entry = (id: string, terms: string[], extra: Partial<GlossaryEntry> = {}): GlossaryEntry => ({
  id, topic: "rules", definition: { en: "A word." }, terms, sources: ["src-book"], since: V, ...extra,
});

describe("glossary entries in the validator", () => {
  it("accepts the fixture's entry", () => {
    expect(after(() => undefined)).toEqual([]);
  });

  it("rejects an unknown topic, a missing English definition and no term", () => {
    expect(after((d) => { d.glossary[0]!.topic = "cooking" as never; })).toContain("glossary");
    expect(after((d) => { d.glossary[0]!.definition = { ja: "コミ" }; })).toContain("missing-definition");
    expect(after((d) => { d.glossary[0]!.terms = []; })).toContain("glossary");
  });

  it("rejects an unknown term, an entry with no English term and a term listed twice", () => {
    expect(after((d) => { d.glossary[0]!.terms.push("term-en-nope"); })).toContain("dangling-reference");
    expect(after((d) => { d.glossary[0]!.terms = ["term-ja-komi"]; })).toContain("glossary");
    expect(after((d) => { d.glossary.push(entry("komi-again", ["term-en-komi"])); })).toContain("glossary");
  });

  it("shares one id space with every other record", () => {
    expect(after((d) => { d.glossary.push(entry("nakade", ["term-en-nakade"])); })).toContain("duplicate-id");
    expect(after((d) => { d.glossary.push(entry("term-oops", ["term-en-nakade"])); })).toContain("id-format");
  });

  it("lets a glossary entry stand for a term that names no node, but not an unlisted one", () => {
    expect(after((d) => { d.terms.push(term("term-en-nigiri", "en", "Nigiri")); d.glossary.push(entry("nigiri", ["term-en-nigiri"])); })).toEqual([]);
    expect(after((d) => { d.terms.push(term("term-en-nigiri", "en", "Nigiri")); })).toContain("orphan-term");
  });

  it("reports an entry with no term in a language as a gap, and an editorial-only entry as uncited", () => {
    const issues: ValidationIssue[] = (() => {
      const d = validDocument();
      d.sources.push({ id: "src-x", kind: "editorial", title: "Notes" });
      d.glossary[0]!.sources = ["src-x"];
      return validateOntology(d);
    })();
    const gaps = incompleteOf(issues).filter((i) => i.kind === "glossary-gap").map((i) => i.message);
    expect(gaps.some((m) => m.includes("zh-Hans"))).toBe(true);
    expect(gaps.some((m) => m.includes(" ja "))).toBe(false);
    expect(incompleteOf(issues).some((i) => i.kind === "no-literature-source" && i.id === "komi")).toBe(true);
  });
});

describe("the glossary", () => {
  it("groups entries by topic and shows a name in the language asked for", () => {
    const sections = buildGlossary(validDocument(), "ja");
    expect(sections.map((s) => s.topic)).toEqual(["scoring"]);
    const komi = sections[0]!.items[0]!;
    expect(komi.name).toEqual({ lang: "ja", written: "コミ", romanization: "komi" });
    expect(komi.otherNames).toEqual([{ lang: "en", written: "Komi" }]);
    expect(komi.definition).toBe("Points added to White's score to offset Black's first move.");
  });

  it("falls back to English for a language the entry has no term in", () => {
    const item = buildGlossary(validDocument(), "ko")[0]!.items[0]!;
    expect(item.name.written).toBe("Komi");
  });

  it("sorts the entries of a topic and leaves out deprecated entries", () => {
    const d = validDocument();
    d.terms.push(term("term-en-area", "en", "Area scoring"), term("term-en-terr", "en", "Territory scoring"), term("term-en-old", "en", "Old"));
    d.glossary.push(entry("territory-scoring", ["term-en-terr"], { topic: "scoring" }), entry("area-scoring", ["term-en-area"], { topic: "scoring" }), entry("old", ["term-en-old"], { topic: "scoring", status: "deprecated" }));
    expect(buildGlossary(d)[0]!.items.map((i) => i.id)).toEqual(["area-scoring", "komi", "territory-scoring"]);
  });

  it("finds an entry by a written form or a romanization of any term, ignoring case", () => {
    const d = validDocument();
    expect(findGlossaryEntries(d, "KOMI").map((g) => g.id)).toEqual(["komi"]);
    expect(findGlossaryEntries(d, "コミ").map((g) => g.id)).toEqual(["komi"]);
    expect(findGlossaryEntries(d, "  ")).toEqual([]);
    expect(findGlossaryEntries(d, "nothing")).toEqual([]);
  });

  it("exports an entry as a SKOS concept with its labels", () => {
    const graph = exportSkosJsonLd(validDocument())["@graph"];
    const komi = graph.find((n) => Array.isArray(n["@type"]) && n["@type"].includes("sm:GlossaryEntry")) as Record<string, unknown>;
    expect(komi["@type"]).toEqual(["skos:Concept", "sm:GlossaryEntry"]);
    expect(komi["sm:glossaryTopic"]).toBe("scoring");
    expect((komi["skos:prefLabel"] as { "@language": string }[]).map((l) => l["@language"])).toEqual(["en", "ja"]);
  });
});
