import type { ConfidenceLevel, Id, IsoDateTime, Trend, UnitInterval } from "./common.js";
import type { AssessmentMode } from "./ontology.js";
import type { StylePole } from "./style.js";

/**
 * The Player Understanding Graph. Ability is one latent number per concept on a rank scale, with uncertainty, plus a
 * measured offset for each evidence source (the player's own games anchor the scale). "Application" is what games show;
 * "understanding" is what the player shows solving problems in isolation. See docs/StoneMind-Ontology-Design.md.
 */

/** The rank-anchored scale ability is measured on. Version 1: 1 unit = 1 stone, 1k = 0, 1d = 1, no gap. */
export interface AbilityScale {
  id: Id;
  description: string;
  version: number;
}

/** What an estimate is about. */
export type AbilityTargetKind =
  /** The player's overall level (g): every concept estimate is measured against it. */
  | "overall"
  /** `targetId` is an ontology node id. */
  | "concept"
  /** `targetId` is an evidence view: how far tsumego or teaching games run from the games anchor. */
  | "source-offset"
  /** `targetId` is a problem collection id: how its labelled difficulty runs against the scale. */
  | "collection-offset"
  /** `targetId` is a server or federation ("ogs", "egf"): how its rank runs against the scale. */
  | "server-offset";

/** The evidence views a source offset can name. Games are the anchor and have no offset. */
export type EvidenceView = "game" | "teaching-game" | "tsumego";

export type AbilityOrigin = "prior" | "inference" | "migration" | "self-report";

/**
 * One append-only record of an estimate. History is never overwritten: the current estimate is the latest record per
 * (player, target), and the joint model state is a cache that can be rebuilt from the evidence.
 */
export interface AbilityEstimate {
  id: Id;
  playerId: Id;
  targetKind: AbilityTargetKind;
  /** Absent only for `overall`. Never a database-internal id. */
  targetId?: Id;
  scaleId: Id;
  /** Posterior mean, in scale units. */
  mu: number;
  /** Posterior standard deviation, in scale units. */
  sigma: number;
  /** When the ability held (the game date), for replay in the order things happened. */
  validAt: IsoDateTime;
  /** When StoneMind computed it. */
  recordedAt: IsoDateTime;
  modelVersion: string;
  /** The ontology version the ids refer to. */
  ontologyVersion: string;
  /** Evidence record ids. */
  basedOn: Id[];
  supersedes?: Id;
  origin: AbilityOrigin;
}

/** A rank estimate with an 80% credible range, in scale units. */
export interface RankInterval {
  mu: number;
  low: number;
  high: number;
}

/** What StoneMind may claim about a concept. A strength or weakness needs probability above ~0.8 and a `direct` node. */
export type Finding = "strength" | "weakness" | "no-difference" | "insufficient-evidence";

/**
 * The report view of one concept, derived from estimates (never stored as the source of truth).
 * `application` is the games view (the anchor); `understanding` is the isolated-solving view (anchor plus the tsumego
 * offset), absent until there is problem evidence.
 */
export interface ConceptAssessment {
  playerId: Id;
  conceptId: Id;
  /** Copied from the ontology node: `pooled` nodes never get a finding. */
  mode: AssessmentMode;
  application: RankInterval;
  understanding?: RankInterval;
  /** The concept minus the player's overall level: positive is stronger than their general play. */
  relativeToOverall: RankInterval;
  /** P(concept is stronger than the overall level). */
  probabilityStronger: UnitInterval;
  finding: Finding;
  /** How certain StoneMind is, not how good the player is. */
  confidence: ConfidenceLevel;
  trend: Trend;
  lastUpdated: IsoDateTime;
}

/**
 * The path that links an ability to a style: the ENABLES edge, and the evidence behind both ends. Strengths and
 * weaknesses that touch the player's preferred style carry one, which is how style-limiting weaknesses and
 * style-amplifying strengths are computed from the graph rather than flagged by hand.
 */
export interface StyleImpact {
  dimensionId: Id;
  pole: StylePole;
  /** Id of the ENABLES edge. */
  viaEdgeId: Id;
  evidenceIds: Id[];
}

/** Derived: a `direct` concept stronger than the player's overall level with probability above the threshold. */
export interface Strength {
  id: Id;
  playerId: Id;
  conceptId: Id;
  evidenceWeight: number;
  confidence: ConfidenceLevel;
  impact: UnitInterval;
  /** Set when this strength amplifies the player's preferred style. */
  amplifiesStyle?: StyleImpact[];
}

export type WeaknessStatus = "not-a-weakness" | "potential" | "confirmed";

/** Derived: a `direct` concept weaker than the player's overall level, recurring and relevant. */
export interface Weakness {
  id: Id;
  playerId: Id;
  conceptId: Id;
  evidenceWeight: number;
  confidence: ConfidenceLevel;
  impact: UnitInterval;
  status: WeaknessStatus;
  /** Set when this weakness stops the player expressing their preferred style: elevated coaching priority. */
  limitsStyle?: StyleImpact[];
}
