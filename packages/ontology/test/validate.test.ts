import { describe, expect, it } from "vitest";
import type { OntologyDocument } from "@stonemind/domain";
import { compareSemver, errorsOf, findCycles, incompleteOf, validateOntology } from "../src/index.js";
import { V, after, edge, kinds, term, validDocument } from "./fixtures.js";

const node = (doc: OntologyDocument, id: string) => doc.nodes.find((n) => n.id === id)!;

describe("a valid document", () => {
  it("has no errors", () => {
    expect(errorsOf(validateOntology(validDocument()))).toEqual([]);
  });

  it("is incomplete only where terms are missing", () => {
    const missing = incompleteOf(validateOntology(validDocument())).map((i) => `${i.kind}:${i.id ?? ""}`);
    expect(missing).toContain("missing-term:kill");
    expect(missing.some((m) => m.startsWith("no-literature-source"))).toBe(false);
  });
});

describe("format, ids and sources", () => {
  it("rejects another format and a bad version", () => {
    expect(after((d) => { (d as { format: string }).format = "other"; })).toContain("format");
    expect(after((d) => { d.ontologyVersion = "1.0"; })).toContain("version");
  });

  it("rejects duplicate ids across kinds of record", () => {
    expect(after((d) => { d.archetypes[0]!.id = "nakade"; })).toContain("duplicate-id");
  });

  it("requires kebab-case ids and the reserved prefixes", () => {
    expect(after((d) => { node(d, "nakade").id = "Nakade"; })).toContain("id-format");
    expect(after((d) => { d.terms[0]!.id = "en-life"; })).toContain("id-format");
    expect(after((d) => { d.sources[0]!.id = "book"; })).toContain("id-format");
    expect(after((d) => { node(d, "kill").id = "term-kill"; })).toContain("id-format");
  });

  it("needs a definition, a source that exists, and a version not after the document's", () => {
    expect(after((d) => { node(d, "nakade").definition = {}; })).toContain("missing-definition");
    expect(after((d) => { node(d, "nakade").sources = []; })).toContain("missing-source");
    expect(after((d) => { node(d, "nakade").sources = ["src-none"]; })).toContain("unknown-source");
    expect(after((d) => { node(d, "nakade").since = "2.0.0"; })).toContain("version");
  });
});

describe("kinds, assessment and polarity", () => {
  it("needs an assessment on estimated kinds and none on patterns and move forms", () => {
    expect(after((d) => { delete node(d, "nakade").assessment; })).toContain("assessment");
    expect(after((d) => { node(d, "bulky-five").assessment = "direct"; })).toContain("assessment");
    expect(after((d) => { node(d, "placement").assessment = "pooled"; })).toContain("assessment");
  });

  it("allows a polarity only on concepts and techniques", () => {
    expect(after((d) => { node(d, "bulky-five").polarity = "skill"; })).toContain("polarity");
    expect(after((d) => { node(d, "life-and-death").polarity = "error"; })).toContain("polarity");
  });

  it("needs an error node to be linked to the skill it fails", () => {
    expect(after((d) => { d.edges = d.edges.filter((e) => e.type !== "FAILURE_OF"); })).toContain("error-node");
  });

  it("makes FAILURE_OF start at an error node and end at a skill", () => {
    expect(after((d) => { d.edges.push(edge("FAILURE_OF", "eye-stealing", "nakade")); })).toContain("error-node");
    expect(after((d) => { d.edges.push(edge("FAILURE_OF", "misread-nakade", "misread-nakade")); })).toContain("self-reference");
  });
});

describe("edges", () => {
  it("rejects an endpoint that does not exist, or is not a record edges can name", () => {
    expect(after((d) => { d.edges.push(edge("SUPPORTS", "nakade", "nowhere")); })).toContain("dangling-reference");
    expect(after((d) => { d.edges.push(edge("SUPPORTS", "nakade", "src-book")); })).toContain("dangling-reference");
    expect(after((d) => { d.edges.push(edge("SUPPORTS", "nakade", "score-state")); })).toContain("dangling-reference");
  });

  it("rejects an edge that points at itself", () => {
    expect(after((d) => { d.edges.push(edge("SUPPORTS", "nakade", "nakade")); })).toContain("self-reference");
  });

  it("checks the edge id and duplicates", () => {
    expect(after((d) => { d.edges[0]!.id = "wrong"; })).toContain("edge-id");
    expect(after((d) => { d.edges.push({ ...d.edges[0]! }); })).toContain("duplicate-edge");
  });

  it("allows each type only between the kinds it declares", () => {
    expect(after((d) => { d.edges.push(edge("IS_A", "bulky-five", "nakade")); })).toContain("edge-kind");
    expect(after((d) => { d.edges.push(edge("PART_OF", "life-and-death", "nakade")); })).toContain("edge-kind");
    expect(after((d) => { d.edges.push(edge("USES", "nakade", "kill")); })).toContain("edge-kind");
    expect(after((d) => { d.edges.push(edge("SERVES", "nakade", "eye-stealing")); })).toContain("edge-kind");
    expect(after((d) => { d.edges.push(edge("EXERCISES", "nakade", "kill")); })).toContain("edge-kind");
    expect(after((d) => { d.edges.push(edge("DENOTES", "nakade", "kill")); })).toContain("edge-kind");
  });

  it("lets a pattern exercise a goal", () => {
    expect(after((d) => { d.edges.push(edge("EXERCISES", "bulky-five", "kill")); })).not.toContain("edge-kind");
  });

  it("stores symmetric edges with from < to", () => {
    expect(after((d) => {
      d.edges.push(edge("CONTRASTS_WITH", "nakade", "eye-stealing"));
    })).toContain("edge-order");
    expect(after((d) => {
      d.edges = d.edges.filter((e) => e.type !== "OVERLAPS_WITH");
      d.edges.push(edge("OVERLAPS_WITH", "nakade", "eye-stealing", { note: "differs" }));
    })).toContain("edge-order");
  });

  it("requires the fields each type needs, and no others", () => {
    expect(after((d) => { delete d.edges.find((e) => e.type === "EXPRESSES")!.pole; })).toContain("edge-field");
    expect(after((d) => { delete d.edges.find((e) => e.type === "LEANS")!.weight; })).toContain("edge-field");
    expect(after((d) => { d.edges.find((e) => e.type === "OVERLAPS_WITH")!.note = " "; })).toContain("edge-field");
    expect(after((d) => { d.edges.find((e) => e.type === "PART_OF")!.pole = "left"; })).toContain("edge-field");
    expect(after((d) => { d.edges.find((e) => e.type === "PART_OF")!.preferred = true; })).toContain("edge-field");
    expect(after((d) => { d.edges.find((e) => e.type === "EXERCISES")!.weight = 1.5; })).toContain("edge-field");
  });

  it("does not let an active edge touch a deprecated node", () => {
    expect(after((d) => {
      node(d, "eye-stealing").status = "deprecated";
      node(d, "eye-stealing").replacedBy = ["nakade"];
      d.changes.push({ op: "deprecate", id: "eye-stealing", replacedBy: ["nakade"], version: V, at: "2026-01-02" });
    })).toContain("edge-to-deprecated");
  });
});

describe("parents and acyclicity", () => {
  it("needs a concept or technique to have an IS_A or PART_OF parent", () => {
    expect(after((d) => { d.edges = d.edges.filter((e) => !(e.type === "PART_OF" && e.from === "nakade")); })).toContain("missing-parent");
  });

  it("does not need goals to have a parent, and keeps domains as roots", () => {
    expect(after(() => undefined)).not.toContain("missing-parent");
    expect(after((d) => { d.edges.push(edge("PART_OF", "life-and-death", "eye-stealing")); })).toContain("edge-kind");
  });

  it("rejects a cycle in IS_A and PART_OF together", () => {
    expect(after((d) => {
      d.edges.push(edge("IS_A", "nakade", "eye-stealing"));
      d.edges.push(edge("IS_A", "eye-stealing", "nakade"));
    })).toContain("cycle");
    expect(after((d) => {
      d.edges.push(edge("IS_A", "nakade", "eye-stealing"));
      d.edges.push(edge("PART_OF", "eye-stealing", "nakade"));
    })).toContain("cycle");
  });

  it("rejects a cycle in REQUIRES, but not in symmetric or supporting links", () => {
    expect(after((d) => { d.edges.push(edge("REQUIRES", "nakade", "eye-stealing")); })).toContain("cycle");
    expect(after((d) => {
      d.edges.push(edge("SUPPORTS", "nakade", "eye-stealing"));
      d.edges.push(edge("SUPPORTS", "eye-stealing", "nakade"));
    })).not.toContain("cycle");
  });
});

describe("findCycles", () => {
  it("returns nothing for a DAG", () => {
    expect(findCycles([{ from: "c", to: "b" }, { from: "b", to: "a" }, { from: "c", to: "a" }])).toEqual([]);
  });

  it("reports each cycle once, starting at its smallest id", () => {
    expect(findCycles([{ from: "b", to: "c" }, { from: "c", to: "a" }, { from: "a", to: "b" }])).toEqual([["a", "b", "c"]]);
  });

  it("finds a two-node cycle and a cycle behind a tail", () => {
    expect(findCycles([{ from: "x", to: "b" }, { from: "b", to: "c" }, { from: "c", to: "b" }])).toEqual([["b", "c"]]);
  });
});

describe("terms", () => {
  it("needs a known language and a written form", () => {
    expect(after((d) => { (d.terms[0] as { lang: string }).lang = "fr"; })).toContain("term");
    expect(after((d) => { d.terms[0]!.written = " "; })).toContain("term");
  });

  it("needs a term to denote something or define itself", () => {
    expect(after((d) => { d.terms.push(term("term-en-orphan", "en", "Orphan")); })).toContain("orphan-term");
    expect(after((d) => { d.terms.push(term("term-en-byoyomi", "en", "Byo-yomi", { definition: { en: "Overtime." } })); })).not.toContain("orphan-term");
  });

  it("needs each node to have exactly one preferred English term", () => {
    expect(after((d) => { d.edges.find((e) => e.id === "DENOTES|term-en-nakade|nakade")!.preferred = false; })).toContain("preferred-term");
    expect(after((d) => {
      d.terms.push(term("term-en-nakade-two", "en", "Nakade Two"));
      d.edges.push(edge("DENOTES", "term-en-nakade-two", "nakade", { preferred: true }));
    })).toContain("preferred-term");
  });

  it("recomputes Hepburn from the kana reading", () => {
    const ja = (d: OntologyDocument) => d.terms.find((t) => t.id === "term-ja-nakade")!;
    expect(after((d) => { ja(d).romanizations![0]!.text = "nakate"; ja(d).romanizations![0]!.ascii = "nakate"; })).toContain("romanization");
    expect(after((d) => { delete ja(d).reading; })).toContain("romanization");
    expect(after((d) => { ja(d).reading = "中で"; })).toContain("romanization");
    expect(after((d) => { ja(d).romanizations![0]!.text = "nakate"; ja(d).romanizations![0]!.ascii = "nakate"; ja(d).romanizations![0]!.reviewed = true; })).not.toContain("romanization");
  });

  it("accepts Hepburn with macrons, spaces or hyphens, as long as the letters and marks agree", () => {
    const ja = (d: OntologyDocument) => d.terms.find((t) => t.id === "term-ja-nakade")!;
    expect(after((d) => {
      ja(d).reading = "じょうせき";
      ja(d).romanizations = [{ scheme: "hepburn", text: "jōseki", ascii: "joseki" }];
    })).not.toContain("romanization");
    expect(after((d) => {
      ja(d).reading = "よう すみる";
      ja(d).romanizations = [{ scheme: "hepburn", text: "yō-sumiru", ascii: "yo sumiru" }];
    })).not.toContain("romanization");
  });

  it("holds Hepburn to its macrons", () => {
    const ja = (d: OntologyDocument) => d.terms.find((t) => t.id === "term-ja-nakade")!;
    expect(after((d) => {
      ja(d).reading = "じょうせき";
      ja(d).romanizations = [{ scheme: "hepburn", text: "joseki", ascii: "joseki" }];
    })).toContain("romanization");
  });

  it("recomputes Revised Romanization from Hangul", () => {
    const ko = (d: OntologyDocument) => d.terms.find((t) => t.id === "term-ko-sahwal")!;
    expect(after((d) => { ko(d).romanizations![0]!.text = "sahal"; ko(d).romanizations![0]!.ascii = "sahal"; })).toContain("romanization");
    expect(after((d) => { ko(d).written = "死活"; })).toContain("romanization");
    expect(after((d) => { ko(d).written = "死活"; ko(d).romanizations![0]!.reviewed = true; })).not.toContain("romanization");
  });

  it("checks that a Pinyin form is made of syllables and matches its plain form", () => {
    const zh = (d: OntologyDocument) => d.terms.find((t) => t.id === "term-zh-hans-sihuo")!;
    expect(after((d) => { zh(d).romanizations![0]!.text = "sǐ huó!"; })).toContain("romanization");
    expect(after((d) => { zh(d).romanizations![0]!.ascii = "si hou"; })).toContain("romanization");
  });

  it("allows a scheme only for its language", () => {
    expect(after((d) => { d.terms.find((t) => t.id === "term-ko-sahwal")!.romanizations![0]!.scheme = "hepburn"; })).toContain("romanization");
    expect(after((d) => { d.terms.find((t) => t.id === "term-en-nakade")!.romanizations = [{ scheme: "pinyin", text: "na", ascii: "na" }]; })).toContain("romanization");
  });
});

describe("style records", () => {
  it("needs names, poles and descriptions", () => {
    expect(after((d) => { d.styleDimensions[0]!.leftExtreme = ""; })).toContain("style");
    expect(after((d) => { d.archetypes[0]!.description = ""; })).toContain("style");
  });

  it("needs a context factor to have two distinct levels", () => {
    expect(after((d) => { d.contextFactors[0]!.levels.pop(); })).toContain("style");
    expect(after((d) => { d.contextFactors[0]!.levels[1]!.id = "ahead"; })).toContain("style");
  });
});

describe("deprecation and the change log", () => {
  const retire = (d: OntologyDocument, replacedBy: string[] = ["nakade"]): void => {
    d.nodes.push({ id: "old-nakade", kind: "Concept", status: "deprecated", replacedBy, definition: { en: "Old." }, sources: ["src-book"], since: V });
  };

  it("needs a deprecated node to say what replaced it, and to be logged", () => {
    expect(after((d) => { retire(d); d.changes.push({ op: "deprecate", id: "old-nakade", replacedBy: ["nakade"], version: V, at: "2026-01-02" }); })).toEqual([]);
    expect(after((d) => { retire(d); delete node(d, "old-nakade").replacedBy; })).toContain("replacement");
    expect(after((d) => { retire(d, ["nowhere"]); })).toContain("replacement");
    expect(after((d) => { retire(d); })).toContain("change-log");
  });

  it("allows retiring with no replacement", () => {
    expect(after((d) => { retire(d, []); d.changes.push({ op: "deprecate", id: "old-nakade", replacedBy: [], version: V, at: "2026-01-02" }); })).toEqual([]);
  });

  it("rejects replacedBy on an active node", () => {
    expect(after((d) => { node(d, "nakade").replacedBy = ["kill"]; })).toContain("replacement");
  });

  it("checks that log entries match the nodes", () => {
    expect(after((d) => { d.changes.push({ op: "add", ids: ["nowhere"], version: V, at: "2026-01-02" }); })).toContain("change-log");
    expect(after((d) => { d.changes.push({ op: "add", ids: ["src-book"], version: V, at: "2026-01-02" }); })).toContain("change-log");
    expect(after((d) => { d.changes.push({ op: "add", ids: ["score-state"], version: V, at: "2026-01-02" }); })).not.toContain("change-log");
    expect(after((d) => { d.changes.push({ op: "add", ids: ["nakade"], version: "9.0.0", at: "2026-01-02" }); })).toContain("change-log");
    expect(after((d) => { d.changes.push({ op: "add", ids: ["nakade"], version: V, at: "soon" }); })).toContain("change-log");
    expect(after((d) => { d.changes.unshift({ op: "add", ids: ["nakade"], version: "1.0.0", at: "2026-01-02" }); d.changes.push({ op: "add", ids: ["nakade"], version: "0.9.0", at: "2026-01-02" }); })).toContain("change-log");
  });

  it("checks a deprecate entry against the node it names", () => {
    expect(after((d) => { retire(d); d.changes.push({ op: "deprecate", id: "old-nakade", replacedBy: ["kill"], version: V, at: "2026-01-02" }); })).toContain("change-log");
    expect(after((d) => { d.changes.push({ op: "deprecate", id: "nakade", replacedBy: ["kill"], version: V, at: "2026-01-02" }); })).toContain("change-log");
  });

  it("checks a merge names the target in each retired node", () => {
    const merge = (d: OntologyDocument, replacedBy: string[]): void => {
      retire(d, replacedBy);
      d.changes.push({ op: "merge", from: ["old-nakade"], into: "nakade", version: V, at: "2026-01-02" });
    };
    expect(after((d) => { merge(d, ["nakade"]); })).toEqual([]);
    expect(after((d) => { merge(d, ["kill"]); })).toContain("change-log");
  });

  it("checks split weights against the targets", () => {
    expect(after((d) => {
      retire(d, ["nakade", "kill"]);
      d.changes.push({ op: "split", from: "old-nakade", into: ["nakade", "kill"], weights: [1], version: V, at: "2026-01-02" });
    })).toContain("change-log");
  });
});

describe("completeness findings", () => {
  it("reports a language with no preferred term unless the node says none is in use", () => {
    expect(after(() => undefined, "incomplete")).toContain("missing-term");
    expect(after((d) => { node(d, "kill").noTerm = { ja: "src-book", "zh-Hans": "src-book", "zh-Hant": "src-book", ko: "src-book" }; }, "incomplete").filter((k) => k === "missing-term").length)
      .toBeLessThan(after(() => undefined, "incomplete").filter((k) => k === "missing-term").length);
    expect(after((d) => { node(d, "kill").noTerm = { ja: "src-none" }; })).toContain("unknown-source");
  });

  it("reports a node cited only to the project's own notes", () => {
    expect(after((d) => { node(d, "kill").sources = ["src-notes"]; }, "incomplete")).toContain("no-literature-source");
  });

  it("reports a direct node with no detectability", () => {
    expect(after((d) => { delete node(d, "nakade").detectability; }, "incomplete")).toContain("missing-detectability");
  });

  it("does not ask patterns or move forms for terms in every language", () => {
    const issues = validateOntology(validDocument()).filter((i) => i.kind === "missing-term");
    expect(issues.some((i) => i.id === "bulky-five" || i.id === "placement")).toBe(false);
  });
});

describe("compareSemver", () => {
  it("orders by major, minor, then patch", () => {
    expect(compareSemver("1.0.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareSemver("0.2.0", "0.10.0")).toBeLessThan(0);
    expect(compareSemver("1.2.3", "1.2.3")).toBe(0);
  });
});

describe("issue helpers", () => {
  it("splits errors from completeness findings", () => {
    const doc = validDocument();
    delete doc.nodes[1]!.assessment;
    const issues = validateOntology(doc);
    expect(kinds(errorsOf(issues))).toContain("assessment");
    expect(incompleteOf(issues).every((i) => i.severity === "incomplete")).toBe(true);
  });
});

describe("external matches", () => {
  const withMatch = (m: { scheme: string; ref: string; kind: string }) => (d: OntologyDocument) => {
    d.sources.push({ id: "src-example-site", kind: "web", title: "Example", url: "https://example.org" });
    d.nodes[1]!.externalMatches = [m as never];
  };

  it("accepts a match whose scheme has a source", () => {
    expect(after(withMatch({ scheme: "example-site", ref: "Tag", kind: "exact" }))).toEqual([]);
  });

  it("rejects an unknown kind, an empty reference and a scheme without a source", () => {
    expect(after(withMatch({ scheme: "example-site", ref: "Tag", kind: "same" }))).toContain("external-match");
    expect(after(withMatch({ scheme: "example-site", ref: " ", kind: "exact" }))).toContain("external-match");
    expect(after(withMatch({ scheme: "other-site", ref: "Tag", kind: "exact" }))).toContain("unknown-source");
  });

  it("rejects the same reference twice on a node", () => {
    expect(after((d) => {
      withMatch({ scheme: "example-site", ref: "Tag", kind: "exact" })(d);
      d.nodes[1]!.externalMatches!.push({ scheme: "example-site", ref: "Tag", kind: "close" });
    })).toContain("external-match");
  });
});
