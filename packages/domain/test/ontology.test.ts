import { describe, expect, it } from "vitest";
import {
  EDGE_TYPES,
  ESTIMATED_NODE_KINDS,
  ONTOLOGY_NODE_KINDS,
  ROMANIZATION_SCHEMES,
  TERM_LANGUAGES,
} from "../src/index.js";

describe("ontology vocabularies", () => {
  it("lists each node kind, edge type, language and scheme once", () => {
    for (const list of [ONTOLOGY_NODE_KINDS, EDGE_TYPES, TERM_LANGUAGES, ROMANIZATION_SCHEMES]) {
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it("names edge types in UPPER_SNAKE_CASE, as graph databases expect", () => {
    for (const type of EDGE_TYPES) expect(type).toMatch(/^[A-Z]+(_[A-Z]+)*$/);
  });

  it("estimates domains, concepts, techniques and goals but not patterns or move forms", () => {
    expect([...ESTIMATED_NODE_KINDS].sort()).toEqual(["Concept", "Domain", "Goal", "Technique"]);
    for (const kind of ESTIMATED_NODE_KINDS) expect(ONTOLOGY_NODE_KINDS).toContain(kind);
  });
});
