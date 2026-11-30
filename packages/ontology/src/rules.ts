import type { EdgeType, OntologyNodeKind } from "@stonemind/domain";

/** What an edge endpoint can be: a node, or one of the other record kinds that edges connect. */
export type EndpointKind = OntologyNodeKind | "StyleDimension" | "Archetype" | "Term";

export interface EdgeRule {
  from: readonly EndpointKind[];
  to: readonly EndpointKind[];
  /** Stored once with `from < to`; queried without direction. */
  symmetric?: true;
  /** Edge types in the same group must be acyclic together. */
  acyclicGroup?: string;
  /** The edge must carry these fields (and no other edge type may carry `pole`). */
  requires?: readonly ("pole" | "weight" | "note")[];
}

const ESTIMATED: readonly EndpointKind[] = ["Domain", "Concept", "Technique", "Goal"];
const SKILLS: readonly EndpointKind[] = ["Concept", "Technique"];
const ABILITY: readonly EndpointKind[] = ["Domain", "Concept", "Technique"];
const ANY_NODE: readonly EndpointKind[] = ["Domain", "Concept", "Technique", "Goal", "Pattern", "MoveForm"];

/**
 * Which kinds each edge type connects, and which types must be acyclic. One canonical direction per type.
 * See docs/StoneMind-Ontology-Design.md. Domains are roots: they have no IS_A or PART_OF parent.
 */
export const EDGE_RULES: Readonly<Record<EdgeType, EdgeRule>> = {
  IS_A: { from: [...SKILLS, "Goal"], to: [...SKILLS, "Goal"], acyclicGroup: "hierarchy" },
  PART_OF: { from: [...SKILLS, "Goal"], to: ABILITY, acyclicGroup: "hierarchy" },
  APPLIED_IN: { from: SKILLS, to: ["Domain", "Concept"], acyclicGroup: "applied" },
  SERVES: { from: SKILLS, to: ["Goal"] },
  REQUIRES: { from: ABILITY, to: ABILITY, acyclicGroup: "requires" },
  USES: { from: SKILLS, to: ["Concept", "Technique", "MoveForm"], acyclicGroup: "uses" },
  EXERCISES: { from: ["Pattern"], to: [...ESTIMATED] },
  RESULTS_IN: { from: ABILITY, to: [...ABILITY, "Pattern"] },
  SUPPORTS: { from: ABILITY, to: ABILITY },
  FAILURE_OF: { from: SKILLS, to: SKILLS, acyclicGroup: "failure" },
  CONTRASTS_WITH: { from: SKILLS, to: SKILLS, symmetric: true },
  OVERLAPS_WITH: { from: ["Domain", "Concept", "Technique", "Goal", "Pattern"], to: ["Domain", "Concept", "Technique", "Goal", "Pattern"], symmetric: true, requires: ["note"] },
  EXPRESSES: { from: SKILLS, to: ["StyleDimension"], requires: ["pole"] },
  ENABLES: { from: ABILITY, to: ["StyleDimension"], requires: ["pole"] },
  LEANS: { from: ["Archetype"], to: ["StyleDimension"], requires: ["pole", "weight"] },
  DENOTES: { from: ["Term"], to: [...ANY_NODE, "StyleDimension", "Archetype"] },
};

/** The acyclic groups and the edge types in each. */
export const ACYCLIC_GROUPS: Readonly<Record<string, readonly EdgeType[]>> = {
  hierarchy: ["IS_A", "PART_OF"],
  applied: ["APPLIED_IN"],
  requires: ["REQUIRES"],
  uses: ["USES"],
  failure: ["FAILURE_OF"],
};

/**
 * How much of a node's starting estimate each kind of parent link supplies before the weights are normalised
 * (a provisional default, tuned in the player-graph simulation study). An edge's own `weight` overrides it.
 */
export const PARENT_LINK_WEIGHTS = { IS_A: 1.0, PART_OF: 0.7, APPLIED_IN: 0.3 } as const;

export type ParentLinkType = keyof typeof PARENT_LINK_WEIGHTS;
export const PARENT_LINK_TYPES = Object.keys(PARENT_LINK_WEIGHTS) as ParentLinkType[];

export const SEMVER = /^\d+\.\d+\.\d+$/;
export const ID_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;
