import { describe, expect, it } from "vitest";
import { GLOSSARY_TOPICS } from "@stonemind/domain";
import { ONTOLOGY, OntologyIndex, STYLE_DIMENSIONS, buildGlossary, errorsOf, incompleteOf, validateOntology } from "../src/index.js";

const issues = validateOntology(ONTOLOGY);
const index = new OntologyIndex(ONTOLOGY);

/** The 54 concept ids of the v0.1 seed, as they were in `seed.json`. Each must still resolve (see the change log). */
const SEED_V0_1 = [
  "efficiency", "timing", "balance", "flexibility", "judgment", "fuseki", "joseki", "corner-development", "side-development",
  "framework-development", "direction-of-play", "influence", "territory", "thickness", "aji", "whole-board-judgment", "good-shape",
  "bad-shape", "connectivity", "cutting-points", "sabaki", "attack", "defense", "weak-groups", "strong-groups", "sacrifice",
  "initiative", "reduction", "invasion", "framework", "reading", "life-and-death", "tesuji", "capturing-race", "liberties", "ko",
  "sente", "gote", "counting", "yose", "endgame-prioritization", "pattern-recognition", "conceptual-understanding",
  "practical-application", "review-discipline", "reflection", "aggression", "stability", "territory-orientation",
  "influence-orientation", "tactical-orientation", "strategic-orientation", "risk-tolerance", "complexity-preference",
];

/**
 * Known gaps in the Phase 0 content, to be closed by the content release (Phase 1). A new entry here must be a
 * deliberate decision; when a gap is closed, shrink the list.
 */
const KNOWN_UNCITED: string[] = [];
const KNOWN_MISSING_TERMS = { ja: 51, "zh-Hans": 54, "zh-Hant": 54, ko: 99 };
const KNOWN_GLOSSARY_GAPS = { ja: 54, "zh-Hans": 95, "zh-Hant": 95, ko: 123 };

describe("the shipped ontology", () => {
  it("has no structural errors", () => {
    expect(errorsOf(issues)).toEqual([]);
  });

  it("has only the known completeness gaps", () => {
    const rest = incompleteOf(issues).filter((i) => i.kind !== "missing-term" && i.kind !== "no-literature-source" && i.kind !== "glossary-gap");
    expect(rest).toEqual([]);

    expect(incompleteOf(issues).filter((i) => i.kind === "no-literature-source").map((i) => i.id).sort()).toEqual(KNOWN_UNCITED);

    const missing: Record<string, number> = {};
    for (const i of incompleteOf(issues).filter((x) => x.kind === "missing-term")) {
      const lang = i.message.replace(/ term\.$/, "").split(" ").pop()!;
      missing[lang] = (missing[lang] ?? 0) + 1;
    }
    expect(missing).toEqual(KNOWN_MISSING_TERMS);

    const gaps: Record<string, number> = {};
    for (const i of incompleteOf(issues).filter((x) => x.kind === "glossary-gap")) {
      const lang = i.message.replace(/ term\.$/, "").split(" ").pop()!;
      gaps[lang] = (gaps[lang] ?? 0) + 1;
    }
    expect(gaps).toEqual(KNOWN_GLOSSARY_GAPS);
  });

  it("is plain JSON, so every record can be exported", () => {
    expect(JSON.parse(JSON.stringify(ONTOLOGY))).toEqual(ONTOLOGY);
  });

  it("has the twelve domains", () => {
    expect(index.nodes("Domain").map((n) => n.id).sort()).toEqual([
      "capturing", "capturing-race", "connection-and-cutting", "endgame", "fighting", "fundamentals", "initiative",
      "ko", "life-and-death", "principles", "shape", "whole-board-strategy",
    ]);
  });

  it("carries every concept of the v0.1 seed forward, as active or retired with a log entry", () => {
    for (const id of SEED_V0_1) {
      const resolved = index.resolve(id);
      expect(resolved, `${id} should resolve`).toBeDefined();
      for (const target of resolved!) expect(index.node(target)?.status, `${id} -> ${target}`).not.toBe("deprecated");
    }
    expect(ONTOLOGY.nodes.filter((n) => n.status === "deprecated")).toHaveLength(22);
  });

  it("settles the seed's open questions", () => {
    // OQ 1: direction of play and whole-board judgment no longer depend on each other.
    expect(index.prerequisitesOf("direction-of-play")).not.toContain("positional-judgment");
    expect(index.prerequisitesOf("positional-judgment")).not.toContain("direction-of-play");
    expect(index.resolve("whole-board-judgment")).toEqual(["positional-judgment"]);
    // OQ 2 and 4: Shape, Fighting and Endgame are domains; the two framework concepts are one.
    for (const id of ["shape", "fighting", "endgame"]) expect(index.node(id)?.kind).toBe("Domain");
    expect(index.resolve("framework")).toEqual(["moyo"]);
    expect(index.resolve("framework-development")).toEqual(["moyo"]);
    // OQ 5: one dependency type, in one direction.
    expect(ONTOLOGY.edges.some((e) => (e.type as string) === "DEPENDS_ON" || (e.type as string) === "PREREQUISITE_FOR")).toBe(false);
    // OQ 6: style concepts are retired in favour of the dimensions.
    expect(index.resolve("aggression")).toEqual(["calm-fighting"]);
    expect(index.resolve("risk-tolerance")).toEqual(["volatility"]);
    expect(index.resolve("tactical-orientation")).toEqual([]);
  });

  it("drops the study-habit concepts", () => {
    for (const id of ["pattern-recognition", "conceptual-understanding", "practical-application", "review-discipline", "reflection"]) {
      expect(index.resolve(id)).toEqual([]);
    }
  });

  it("has the seven revised style dimensions", () => {
    expect(STYLE_DIMENSIONS.map((d) => d.id)).toEqual([
      "territory-influence", "calm-fighting", "volatility", "solidity-speed", "local-tenuki", "orthodox-novel", "save-trade",
    ]);
    expect(STYLE_DIMENSIONS.find((d) => d.id === "tactical-strategic")).toBeUndefined();
    for (const d of STYLE_DIMENSIONS) expect(d.indicators.length).toBeGreaterThan(0);
  });

  it("has archetypes and context factors", () => {
    expect(ONTOLOGY.archetypes.map((a) => a.id)).toEqual(["cosmic", "amashi", "honte-classicist", "fighter", "trader", "balanced"]);
    expect(ONTOLOGY.contextFactors.map((c) => c.id)).toEqual([
      "score-state", "game-phase", "handicap", "colour", "opponent-strength", "time-pressure", "reference-era",
    ]);
    expect(ONTOLOGY.edges.filter((e) => e.type === "LEANS" && e.from === "balanced")).toEqual([]);
  });

  it("makes the overlaps it keeps explicit", () => {
    const overlaps = ONTOLOGY.edges.filter((e) => e.type === "OVERLAPS_WITH");
    expect(overlaps.length).toBeGreaterThan(0);
    for (const e of overlaps) expect(e.note?.length ?? 0).toBeGreaterThan(20);
  });

  it("marks error forms and links them to the skill they fail", () => {
    const errors = ONTOLOGY.nodes.filter((n) => n.polarity === "error").map((n) => n.id).sort();
    expect(errors).toEqual(["aji-keshi", "bad-aji", "bad-shape", "heavy", "overconcentration", "overplay", "thin"]);
    expect(index.edgesFrom("overconcentration", "FAILURE_OF").map((e) => e.to).sort()).toEqual(["efficiency", "thickness"]);
  });

  it("gives every active node an English name", () => {
    for (const n of index.nodes()) expect(index.preferredTerm(n.id, "en"), n.id).toBeDefined();
  });
});

describe("terms in the shipped ontology", () => {
  it("keeps the romanizations of the Sensei's Library forms", () => {
    const joseki = ONTOLOGY.terms.find((t) => t.id === "term-ja-joseki")!;
    expect(joseki.romanizations).toEqual([{ scheme: "hepburn", text: "jōseki", ascii: "joseki" }]);
    const endgame = ONTOLOGY.terms.find((t) => t.id === "term-ko-kkeunnaegi")!;
    expect(endgame.romanizations?.[0]).toEqual({ scheme: "revised-romanization", text: "kkeunnaegi", ascii: "kkeunnaegi" });
    expect(endgame.romanizations?.[1]).toMatchObject({ scheme: "mccune-reischauer", text: "Kkŭnnaegi", ascii: "kkunnaegi" });
  });

  it("holds Simplified and Traditional Chinese as separate terms", () => {
    const hans = ONTOLOGY.terms.find((t) => t.id === "term-zh-hans-buju")!;
    const hant = ONTOLOGY.terms.find((t) => t.id === "term-zh-hant-buju")!;
    expect([hans.written, hant.written]).toEqual(["布局", "佈局"]);
    expect(hans.romanizations).toEqual(hant.romanizations);
  });

  it("lets one term name two things, with a sense for the second", () => {
    expect(index.meaningsOf("term-ja-yose")).toEqual([
      { node: "yose", preferred: true },
      { node: "endgame", preferred: true, sense: "endgame as a phase of the game" },
    ]);
  });
});

describe("OntologyIndex", () => {
  it("finds a node's parents with the weight of each link type", () => {
    expect(index.parentsOf("sacrifice")).toEqual([
      { parent: "fundamentals", type: "PART_OF", weight: 0.7 },
      { parent: "fighting", type: "PART_OF", weight: 0.7 },
    ]);
    const liberties = index.parentsOf("liberties");
    expect(liberties.find((p) => p.parent === "life-and-death")).toEqual({ parent: "life-and-death", type: "APPLIED_IN", weight: 0.3 });
    expect(liberties.find((p) => p.parent === "fundamentals")?.weight).toBe(0.7);
  });

  it("lets an edge's own weight replace the default", () => {
    const doc = structuredClone(ONTOLOGY);
    doc.edges.find((e) => e.id === "PART_OF|sacrifice|fighting")!.weight = 0.2;
    expect(new OntologyIndex(doc).parentsOf("sacrifice").find((p) => p.parent === "fighting")?.weight).toBe(0.2);
  });

  it("lists children and ancestors", () => {
    expect(index.childrenOf("initiative", "PART_OF").sort()).toEqual(["aji", "aji-keshi", "bad-aji", "gote", "kikashi", "miai", "sente", "tenuki", "timing", "yosu-miru"]);
    expect(index.ancestorsOf("sacrifice")).toEqual(["fundamentals", "fighting"]);
    expect(index.ancestorsOf("fighting")).toEqual([]);
  });

  it("follows prerequisites to any depth, nearest first", () => {
    expect(index.prerequisitesOf("yose", 1).sort()).toEqual(["counting", "gote", "sente"]);
    const defense = index.prerequisitesOf("defense");
    expect(defense).toEqual(expect.arrayContaining(["good-shape", "positional-judgment", "counting", "influence", "territory", "thickness"]));
    expect(defense.indexOf("positional-judgment")).toBeLessThan(defense.indexOf("counting"));
    expect(index.prerequisitesOf("reading")).toEqual([]);
  });

  it("names nodes in a language, falling back to English", () => {
    expect(index.name("whole-board-strategy")).toBe("Whole-Board Strategy");
    expect(index.name("sente", "ja")).toBe("先手");
    expect(index.name("balance", "ko")).toBe("Balance");
    expect(index.name("calm-fighting")).toBe("Calm ↔ Fighting");
    expect(index.name("no-such-id")).toBe("no-such-id");
  });

  it("lists terms with the preferred one first", () => {
    expect(index.termsOf("positional-judgment", "en").map((t) => t.written)).toEqual(["Positional Judgment", "Whole Board Judgment", "Positional Judgement"]);
    expect(index.termsOf("aji", "zh-Hans").map((t) => t.written)).toEqual(["味道", "余味"]);
    expect(index.preferredTerm("aji", "ko")?.romanizations?.[0]?.text).toBe("dwinmat");
  });

  it("resolves retired ids to what replaced them", () => {
    expect(index.resolve("sente")).toEqual(["sente"]);
    expect(index.resolve("weak-groups")).toEqual(["weak-group"]);
    expect(index.resolve("judgment")).toEqual(["positional-judgment"]);
    expect(index.resolve("calm-fighting")).toEqual(["calm-fighting"]);
    expect(index.resolve("no-such-id")).toBeUndefined();
  });

  it("returns only active records", () => {
    expect(index.nodes().every((n) => n.status !== "deprecated")).toBe(true);
    expect(index.nodes("Concept").length + index.nodes("Technique").length + index.nodes("Domain").length).toBe(153);
  });
});

describe("Phase 1, slice 1a: capturing, fundamentals, connection, goals and move forms", () => {
  const edge = (type: string, from: string, to: string) => ONTOLOGY.edges.some((e) => e.type === type && e.from === from && e.to === to && e.status === "active");

  it("has the goals, one pattern and the move forms", () => {
    expect(index.nodes("Goal").map((n) => n.id).sort()).toEqual([
      "capture", "connect", "cut", "escape", "gain-liberties", "gain-tempo", "kill", "live", "make-seki", "shrink-eye-space", "win-ko",
    ]);
    expect(index.nodes("Pattern").map((n) => n.id)).toContain("atari");
    expect(index.nodes("MoveForm").map((n) => n.id).sort()).toEqual([
      "attachment", "clamp", "crawl", "cutting-move", "descent", "extension", "hane", "knights-move", "one-space-jump", "peep", "placement",
      "self-atari", "wedge",
    ]);
  });

  it("gives patterns and move forms no estimate and no polarity, and goals no parent", () => {
    for (const n of [...index.nodes("Pattern"), ...index.nodes("MoveForm")]) {
      expect(n.assessment, n.id).toBeUndefined();
      expect(n.polarity, n.id).toBeUndefined();
    }
    for (const g of index.nodes("Goal")) expect(index.parentsOf(g.id), g.id).toEqual([]);
  });

  it("groups the capturing techniques in families under tesuji", () => {
    for (const family of ["capturing-tesuji", "sacrifice-tesuji", "liberty-tesuji", "connection-tesuji"]) {
      expect(edge("IS_A", family, "tesuji"), family).toBe(true);
    }
    expect(edge("IS_A", "snapback", "capturing-tesuji")).toBe(true);
    expect(edge("IS_A", "throw-in", "sacrifice-tesuji")).toBe(true);
    expect(edge("IS_A", "squeeze", "capturing-tesuji")).toBe(true);
    expect(edge("IS_A", "squeeze", "sacrifice-tesuji")).toBe(true);
    expect(index.ancestorsOf("snapback")).toEqual(expect.arrayContaining(["capturing-tesuji", "tesuji", "capturing", "fundamentals"]));
  });

  it("files six techniques where the sources do, not under the capturing family", () => {
    const parentsOf = (id: string) => index.parentsOf(id).map((p) => `${p.type} ${p.parent}`).sort();
    expect(parentsOf("driving-tesuji")).toEqual(["PART_OF fighting"]);
    expect(parentsOf("hane-at-head-of-two")).toEqual(["PART_OF fighting"]);
    expect(parentsOf("under-the-stones")).toEqual(["PART_OF life-and-death"]);
    expect(parentsOf("oshitsubushi")).toEqual(["PART_OF life-and-death"]);
    expect(parentsOf("nose-tesuji")).toEqual(["IS_A double-threat"]);
    expect(parentsOf("sending-two-returning-one")).toEqual(["PART_OF ko"]);
    expect(edge("IS_A", "oshitsubushi", "capturing-tesuji")).toBe(false);
  });

  it("links techniques to their components and goals", () => {
    expect(edge("USES", "snapback", "throw-in")).toBe(true);
    expect(edge("SERVES", "snapback", "capture")).toBe(true);
    expect(edge("APPLIED_IN", "throw-in", "life-and-death")).toBe(true);
    expect(edge("REQUIRES", "connect-and-die", "shortage-of-liberties")).toBe(true);
    expect(edge("IS_A", "double-atari", "double-threat")).toBe(true);
  });

  it("treats atari as a pattern that exercises liberties and the capture and escape goals", () => {
    const targets = index.edgesFrom("atari", "EXERCISES").map((e) => e.to).sort();
    expect(targets).toEqual(["capture", "escape", "liberties"]);
  });

  it("names a node's alternatives as terms, with a sense where a term has two meanings", () => {
    expect(index.termsOf("cutting-move", "en").map((t) => t.written)).toContain("Cut");
    expect(index.termsOf("cut", "en").map((t) => t.written)).toContain("Cut");
    expect(index.termsOf("watari", "en").map((t) => t.written)).toContain("Undercut");
  });

  it("keeps the ids the design said must differ between goals and other nodes", () => {
    expect(index.node("shrink-eye-space")?.kind).toBe("Goal");
    expect(index.node("cutting-move")?.kind).toBe("MoveForm");
    expect(index.node("cut")?.kind).toBe("Goal");
  });
});

describe("Phase 1, slice 1b: life and death", () => {
  const edge = (type: string, from: string, to: string) => ONTOLOGY.edges.some((e) => e.type === type && e.from === from && e.to === to && e.status === "active");
  const SHAPES = [
    "straight-three", "bent-three", "square-four", "pyramid-four", "bulky-five", "crossed-five", "rabbity-six", "rectangular-six",
    "bent-four-in-corner", "second-line-group", "third-line-group", "l-group", "j-group", "tripod-group", "carpenters-square",
    "comb-formation", "door-group", "two-headed-dragon",
  ];

  it("has the core concepts under life-and-death", () => {
    for (const id of ["group-status", "eye", "false-eye", "half-eye", "eye-space", "two-eyes", "seki", "nakade", "killing", "living"]) {
      expect(edge("PART_OF", id, "life-and-death"), id).toBe(true);
    }
    expect(edge("PART_OF", "seki", "capturing-race")).toBe(true);
    expect(edge("IS_A", "eye-tesuji", "tesuji")).toBe(true);
  });

  it("holds the eighteen named shapes as patterns with no estimate", () => {
    for (const id of SHAPES) {
      const n = index.node(id)!;
      expect(n.kind, id).toBe("Pattern");
      expect(n.assessment, id).toBeUndefined();
      expect(n.polarity, id).toBeUndefined();
      expect(index.edgesFrom(id, "EXERCISES").length, `${id} exercises a concept`).toBeGreaterThan(0);
    }
  });

  it("sends evidence from a shape to the concepts it exercises, never to the shape", () => {
    const targets = (id: string) => index.edgesFrom(id, "EXERCISES").map((e) => e.to);
    expect(targets("bulky-five")).toEqual(expect.arrayContaining(["nakade", "eye-space"]));
    expect(targets("bent-four-in-corner")).toContain("ko");
    expect(index.parentsOf("bulky-five")).toEqual([]);
  });

  it("notes where a shape's result depends on the rule set", () => {
    expect(index.node("bent-four-in-corner")?.rulesNote?.length ?? 0).toBeGreaterThan(40);
  });

  it("files the killing and living techniques under their concepts", () => {
    for (const id of ["reduce-eye-space", "eye-stealing-placement", "falsify-eye", "seal-in", "death-in-the-hane", "two-one-point", "descent-to-kill"]) {
      expect(edge("PART_OF", id, "killing"), id).toBe(true);
    }
    for (const id of ["enlarge-eye-space", "make-eye-shape", "live-in-seki", "live-or-connect", "gain-tempo-to-live"]) {
      expect(edge("PART_OF", id, "living"), id).toBe(true);
    }
    expect(edge("CONTRASTS_WITH", "enlarge-eye-space", "reduce-eye-space")).toBe(true);
    expect(edge("SERVES", "reduce-eye-space", "shrink-eye-space")).toBe(true);
  });

  it("lets one term name two nodes: Undercut for watari and for reduce-eye-space, seki for the concept and its goal", () => {
    const undercut = index.meaningsOf("term-en-undercut").map((m) => m.node).sort();
    expect(undercut).toEqual(["reduce-eye-space", "watari"]);
    const seki = index.meaningsOf("term-ja-seki").map((m) => m.node).sort();
    expect(seki).toEqual(["make-seki", "seki"]);
  });

  it("closed the links slice 1a had to leave open", () => {
    expect(edge("APPLIED_IN", "vital-point", "eye-space")).toBe(true);
    expect(index.edgesFrom("nakade", "OVERLAPS_WITH").some((e) => e.to === "vital-point" && (e.note?.length ?? 0) > 20)).toBe(true);
  });
});

describe("Phase 1, slice 1c: capturing races and ko", () => {
  const edge = (type: string, from: string, to: string) => ONTOLOGY.edges.some((e) => e.type === type && e.from === from && e.to === to && e.status === "active");

  it("builds the liberty-counting tree under capturing-race", () => {
    expect(edge("PART_OF", "liberty-counting", "capturing-race")).toBe(true);
    for (const id of ["outside-liberties", "shared-liberties", "eye-liberties", "big-eye-liberties"]) {
      expect(edge("PART_OF", id, "liberty-counting"), id).toBe(true);
    }
    for (const id of ["approach-move", "eye-vs-no-eye", "big-eye-vs-small-eye", "no-eye-race", "fill-order"]) {
      expect(edge("PART_OF", id, "capturing-race"), id).toBe(true);
    }
  });

  it("files the two liberty techniques under the liberty-tesuji family", () => {
    expect(edge("IS_A", "increase-liberties", "liberty-tesuji")).toBe(true);
    expect(edge("IS_A", "reduce-liberties", "liberty-tesuji")).toBe(true);
    expect(edge("SERVES", "increase-liberties", "gain-liberties")).toBe(true);
  });

  it("says what a capturing race can end in", () => {
    expect(edge("RESULTS_IN", "no-eye-race", "seki")).toBe(true);
    expect(edge("RESULTS_IN", "capturing-race", "seki")).toBe(true);
  });

  it("holds the ko concepts under ko, classified along one axis", () => {
    const KO = ["ko-fight", "ko-threat-counting", "direct-ko", "approach-ko", "two-stage-ko", "ten-thousand-year-ko", "double-ko", "superko-cycles", "picnic-ko", "decisive-ko"];
    for (const id of KO) expect(edge("PART_OF", id, "ko"), id).toBe(true);
    expect(edge("PART_OF", "ko-threat", "ko-fight")).toBe(true);
    expect(edge("SERVES", "ko-fight", "win-ko")).toBe(true);
    for (const id of ["direct-ko", "approach-ko", "two-stage-ko", "ten-thousand-year-ko", "double-ko", "picnic-ko", "decisive-ko"]) {
      expect(index.node(id)?.attributes?.["koTypesAxis"], id).toBeDefined();
    }
  });

  it("records that superko results depend on the rule set", () => {
    expect(index.node("superko-cycles")?.assessment).toBe("knowledge-only");
    expect(index.node("superko-cycles")?.rulesNote?.length ?? 0).toBeGreaterThan(40);
  });

  it("states how overlapping ko and race concepts differ", () => {
    const note = (from: string, to: string) => ONTOLOGY.edges.find((e) => e.type === "OVERLAPS_WITH" && e.from === from && e.to === to)?.note ?? "";
    for (const [a, b] of [["approach-ko", "approach-move"], ["seki", "ten-thousand-year-ko"], ["sending-two-returning-one", "superko-cycles"]] as const) {
      expect(note(a, b).length, `${a} / ${b}`).toBeGreaterThan(40);
    }
  });
});

describe("Phase 1, slice 1d: shape and fighting", () => {
  const edge = (type: string, from: string, to: string) => ONTOLOGY.edges.some((e) => e.type === type && e.from === from && e.to === to && e.status === "active");
  const note = (from: string, to: string) => ONTOLOGY.edges.find((e) => e.type === "OVERLAPS_WITH" && e.from === from && e.to === to)?.note ?? "";

  it("holds the six stone shapes as patterns with no estimate", () => {
    for (const id of ["empty-triangle", "tigers-mouth", "bamboo-joint", "ponnuki", "dumpling", "table-shape"]) {
      const n = index.node(id)!;
      expect(n.kind, id).toBe("Pattern");
      expect(n.assessment, id).toBeUndefined();
      expect(index.edgesFrom(id, "EXERCISES").length, `${id} exercises a skill`).toBeGreaterThan(0);
    }
    expect(edge("EXERCISES", "empty-triangle", "good-shape")).toBe(true);
    expect(edge("EXERCISES", "tigers-mouth", "connection-shape")).toBe(true);
  });

  it("never calls a shape bad or good in itself", () => {
    for (const id of ["empty-triangle", "tigers-mouth", "bamboo-joint", "ponnuki", "dumpling", "table-shape"]) {
      expect(index.node(id)!.definition["en"], id).not.toMatch(/\b(is|are) (a )?(bad|good) shape\b/i);
    }
  });

  it("puts the verdict-carrying Chinese term on bad-shape, not on the dumpling pattern", () => {
    expect(index.termsOf("bad-shape", "zh-Hans").map((t) => t.written)).toContain("愚形");
    expect(index.termsOf("dumpling", "zh-Hans").map((t) => t.written)).not.toContain("愚形");
  });

  it("links each error form to the skill it fails", () => {
    expect(edge("FAILURE_OF", "heavy", "light-play")).toBe(true);
    expect(edge("FAILURE_OF", "thin", "thick-play")).toBe(true);
    expect(edge("FAILURE_OF", "overplay", "attack")).toBe(true);
    for (const id of ["heavy", "thin", "overplay"]) expect(index.node(id)?.polarity, id).toBe("error");
  });

  it("separates light from thin and thick play from thickness", () => {
    expect(edge("CONTRASTS_WITH", "heavy", "light-play")).toBe(true);
    expect(edge("CONTRASTS_WITH", "light-play", "thin")).toBe(true);
    expect(note("thick-play", "thickness").length).toBeGreaterThan(40);
    expect(note("light-play", "sabaki").length).toBeGreaterThan(40);
  });

  it("files the fighting techniques under attack and defense", () => {
    expect(edge("IS_A", "leaning-attack", "attack")).toBe(true);
    expect(edge("IS_A", "splitting-attack", "attack")).toBe(true);
    expect(edge("IS_A", "running", "defense")).toBe(true);
    expect(edge("IS_A", "base-making", "defense")).toBe(true);
    for (const id of ["shinogi", "overplay", "furikawari"]) expect(edge("PART_OF", id, "fighting"), id).toBe(true);
    expect(edge("PART_OF", "furikawari", "whole-board-strategy")).toBe(true);
  });

  it("links style-expressing ideas to their style dimensions", () => {
    const pole = (type: string, from: string, to: string) => ONTOLOGY.edges.find((e) => e.type === type && e.from === from && e.to === to)?.pole;
    expect(pole("EXPRESSES", "honte", "solidity-speed")).toBe("left");
    expect(pole("EXPRESSES", "light-play", "save-trade")).toBe("right");
    expect(pole("EXPRESSES", "furikawari", "save-trade")).toBe("right");
    expect(pole("ENABLES", "shinogi", "territory-influence")).toBe("left");
  });
});

describe("Phase 1, slice 1e: initiative, whole-board strategy and the endgame", () => {
  const edge = (type: string, from: string, to: string) => ONTOLOGY.edges.some((e) => e.type === type && e.from === from && e.to === to && e.status === "active");
  const pole = (type: string, from: string, to: string) => ONTOLOGY.edges.find((e) => e.type === type && e.from === from && e.to === to)?.pole;

  it("holds the initiative concepts under initiative", () => {
    for (const id of ["tenuki", "kikashi", "aji-keshi", "yosu-miru", "bad-aji", "miai"]) expect(edge("PART_OF", id, "initiative"), id).toBe(true);
    expect(pole("EXPRESSES", "tenuki", "local-tenuki")).toBe("right");
  });

  it("links the forcing-move family and says how its members differ", () => {
    expect(edge("FAILURE_OF", "aji-keshi", "kikashi")).toBe(true);
    expect(edge("FAILURE_OF", "bad-aji", "aji")).toBe(true);
    const note = (from: string, to: string) => ONTOLOGY.edges.find((e) => e.type === "OVERLAPS_WITH" && e.from === from && e.to === to)?.note ?? "";
    expect(note("kikashi", "yosu-miru").length).toBeGreaterThan(40);
    expect(note("kikashi", "move-order").length).toBeGreaterThan(40);
    expect(note("miai", "sabaki").length).toBeGreaterThan(40);
  });

  it("closed every link earlier slices had to leave open", () => {
    expect(edge("RESULTS_IN", "double-threat", "miai")).toBe(true);
    expect(index.edgesFrom("live-or-connect", "OVERLAPS_WITH").some((e) => e.to === "miai")).toBe(true);
    expect(index.edgesFrom("gain-tempo-to-live", "OVERLAPS_WITH").some((e) => e.to === "kikashi")).toBe(true);
  });

  it("adds the whole-board nodes, with the 3-3 invasion filed under invasion", () => {
    for (const id of ["big-point-vs-urgent", "wall", "early-three-three", "play-away-from-thickness"]) expect(edge("PART_OF", id, "whole-board-strategy"), id).toBe(true);
    expect(edge("IS_A", "early-three-three", "invasion")).toBe(true);
    expect(pole("EXPRESSES", "early-three-three", "territory-influence")).toBe("left");
    expect(edge("REQUIRES", "play-away-from-thickness", "thickness")).toBe(true);
  });

  it("adds the endgame nodes under endgame", () => {
    for (const id of ["endgame-value", "reverse-sente", "double-sente", "dame", "monkey-jump", "hane-connect", "endgame-tesuji"]) {
      expect(edge("PART_OF", id, "endgame"), id).toBe(true);
    }
    expect(edge("IS_A", "monkey-jump", "endgame-tesuji")).toBe(true);
    expect(index.node("first-line-hane-connect")).toBeUndefined();
  });

  it("cites a literature source for every active node", () => {
    expect(incompleteOf(issues).filter((i) => i.kind === "no-literature-source")).toEqual([]);
  });
});

describe("Phase 1f: style links and problem-tag mappings", () => {
  const styleEdges = ONTOLOGY.edges.filter((e) => (e.type === "EXPRESSES" || e.type === "ENABLES") && e.status === "active");
  const matches = ONTOLOGY.nodes.flatMap((n) => (n.externalMatches ?? []).map((m) => ({ node: n.id, ...m })));
  const of = (scheme: string, ref: string) => matches.filter((m) => m.scheme === scheme && m.ref === ref);

  it("gives the new nodes a place on the style dimensions", () => {
    for (const id of ["wall", "thickness", "big-point-vs-urgent", "joseki", "reduction", "leaning-attack", "endgame-value"]) {
      expect(styleEdges.some((e) => e.from === id), id).toBe(true);
    }
    expect(styleEdges.some((e) => e.from === "early-three-three" && e.to === "orthodox-novel")).toBe(true);
  });

  it("records matches under four schemes, each with its source", () => {
    expect([...new Set(matches.map((m) => m.scheme))].sort()).toEqual(["101weiqi-knowledge-point", "101weiqi-problem-type", "ogs-puzzle-type", "tsumego-hero"]);
    for (const scheme of new Set(matches.map((m) => m.scheme))) expect(ONTOLOGY.sources.some((s) => s.id === `src-${scheme}`), scheme).toBe(true);
  });

  it("maps well-known tags to their nodes", () => {
    expect(of("tsumego-hero", "Snapback")).toEqual([{ node: "snapback", scheme: "tsumego-hero", ref: "Snapback", kind: "exact" }]);
    expect(of("ogs-puzzle-type", "life_and_death").map((m) => m.node)).toEqual(["life-and-death"]);
    expect(of("101weiqi-problem-type", "死活题").map((m) => m.node)).toEqual(["life-and-death"]);
  });

  it("explains every match that is not exact", () => {
    const unexplained = matches.filter((m) => m.kind !== "exact" && !m.note);
    expect(unexplained).toEqual([]);
  });

  it("leaves out the tags whose meaning could not be confirmed", () => {
    expect(matches.some((m) => m.ref === "盘龙眼" || m.ref === "相思断")).toBe(false);
  });
});

describe("Phase 1b: the general vocabulary", () => {
  const entry = (id: string) => ONTOLOGY.glossary.find((g) => g.id === id);
  const written = (id: string, lang: string) => (entry(id)?.terms ?? []).map((t) => ONTOLOGY.terms.find((x) => x.id === t)).filter((t) => t?.lang === lang).map((t) => t?.written);

  it("holds about 160 entries, every topic with some", () => {
    expect(ONTOLOGY.glossary.length).toBe(162);
    for (const topic of GLOSSARY_TOPICS) expect(ONTOLOGY.glossary.filter((g) => g.topic === topic).length, topic).toBeGreaterThanOrEqual(6);
  });

  it("names the words the design called out, in the languages the sources give", () => {
    expect(written("komi", "ja")).toContain("コミ");
    expect(written("komi", "ko")).toContain("덤");
    expect(written("nigiri", "ja")).toContain("握り");
    expect(written("byo-yomi", "ko")).toContain("초읽기");
    expect(written("tengen", "ja")).toEqual(["天元"]);
    expect(written("kyu", "zh-Hans")).toContain("级");
  });

  it("keeps words a node already covers out of the glossary", () => {
    for (const id of ["dame", "seki", "ko", "ladder", "sente", "joseki", "fuseki", "handicap"]) expect(entry(id), id).toBeUndefined();
  });

  it("says that a proverb is a rule of thumb, and does not call a move good in itself", () => {
    for (const g of ONTOLOGY.glossary.filter((x) => x.topic === "proverbs")) expect(g.note, g.id).toMatch(/rule of thumb|proverb/i);
    for (const id of ["mistake", "good-move", "slack-move", "useless-move"]) expect(entry(id)?.definition["en"] + (entry(id)?.note ?? ""), id).toMatch(/position/i);
  });

  it("builds a glossary in every section order, with no empty topic", () => {
    const sections = buildGlossary(ONTOLOGY, "ja");
    expect(sections.map((s) => s.topic)).toEqual([...GLOSSARY_TOPICS]);
    expect(sections.flatMap((s) => s.items).length).toBe(162);
    expect(sections.find((s) => s.topic === "scoring")?.items.find((i) => i.id === "komi")?.name.written).toBe("コミ");
  });
});
