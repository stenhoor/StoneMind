import type { ConfidenceLevel, Id, IsoDateTime, Trend } from "./common.js";

/**
 * Style is separate from skill: it records what the player prefers among moves that are about equally good, never how
 * well they play. See docs/StoneMind-Style-Model.md.
 */

/** Which end of a style dimension: `left` is -1, `right` is +1. */
export type StylePole = "left" | "right";

export interface StyleDimension {
  id: Id;
  name: string;
  leftExtreme: string;
  rightExtreme: string;
  /** Original text. */
  description: string;
  /** How the dimension is observed from a game record with engine analysis, in prose. */
  indicators: string[];
  sources: Id[];
  since: string;
}

/**
 * A named style, derived from the dimensions (LEANS edges give each its dimension weights). A player is described by
 * distance in dimension space, never assigned to one.
 */
export interface Archetype {
  id: Id;
  name: string;
  /** Original text. */
  description: string;
  sources: Id[];
  since: string;
}

export interface StyleContextLevel {
  /** Unique within its factor. */
  id: string;
  name: string;
}

/**
 * A situation a style estimate can be sliced by: score state (ahead, even, behind), game phase, handicap, colour,
 * opponent strength, time pressure, reference era. Contexts are not dimensions: they let StoneMind say "when ahead you
 * simplify" without calling that a separate style.
 */
export interface StyleContextFactor {
  id: Id;
  name: string;
  description: string;
  levels: StyleContextLevel[];
  sources: Id[];
  since: string;
}

export interface StyleContextRef {
  factorId: Id;
  levelId: string;
}

export interface StyleAssessment {
  playerId: Id;
  dimensionId: Id;
  /** Absent: pooled over all contexts. */
  context?: StyleContextRef;
  /** Position on the dimension: -1 = leftExtreme, 0 = balanced, +1 = rightExtreme. */
  value: number;
  /**
   * Consistency: the spread of the player's choices around `value`, in the same -1..+1 units. A value near 0 with a
   * low spread is balanced; a high spread means inconsistent or context-driven.
   */
  spread: number;
  /** How certain StoneMind is, not how strong the preference is. */
  confidence: ConfidenceLevel;
  trend: Trend;
  evidenceCount: number;
  /** Stable style vs. a style the player is currently experimenting with. */
  stability?: "stable" | "experimental" | "unknown";
}

/** One append-only record of a style estimate. The current state is the latest per (player, dimension, context). */
export interface StyleEstimate {
  id: Id;
  playerId: Id;
  dimensionId: Id;
  context?: StyleContextRef;
  /** Location, -1..+1. */
  mu: number;
  /** Uncertainty about the location (standard deviation). */
  sigma: number;
  /** Consistency, as in StyleAssessment. */
  spread: number;
  /** When the preference held (the game date). */
  validAt: IsoDateTime;
  /** When StoneMind computed it. */
  recordedAt: IsoDateTime;
  modelVersion: string;
  /** The ontology version the dimension ids refer to. */
  ontologyVersion: string;
  /** Evidence record ids. */
  basedOn: Id[];
  note?: string;
}
