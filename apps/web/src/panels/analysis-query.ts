// The analysis panel's side of KataGo's analysis protocol (build plan, Milestone 5, step 6), free of the DOM: the live
// search of the node shown, the full review of the main line, and what their results show.
//
// - **The live search** asks KataGo to report from the side to move (`reportAnalysisWinratesAs: SIDETOMOVE`), so the
//   win rates and scores listed, and on the board, are the player to move's. It reports every half second, and stops
//   at LIVE_VISITS unless it is stopped first.
// - **The full review** analyses every turn of the main line in one query (`analyzeTurns`), from Black's side (KataGo's
//   own default for analysis), so the score graph reads the same way for the whole game.
// - **A rank's moves** (Milestone 7, step 9): with a rank chosen, a second query of the node shown names the rank
//   (`humanSLProfile`) and asks for the policy, and the engine's human network gives the moves a player of that rank
//   would likely play (`humanPolicy`). It shows the networks the moves before the position
//   (`ignorePreRootHistory: false`), as KataGo's documentation says for a rank's moves: people answer the last move.
//   It is a query of its own, with no search (`maxVisits: 1`), so the live search and its candidates are the same
//   with a rank chosen as without (the owner's decision, 2026-12-04).
// - KataGo's other analysis settings are left as the engine has them; komi comes from the file, or KataGo's default
//   for the rules when the file gives none.
import type { AnalysisQuery, AnalysisResponse } from '@stonemind/engine';
import type { Point } from '@stonemind/goban';
import type { GameSession } from '@stonemind/session';
import { gameInfo } from '@stonemind/sgf';
import { locationOf, moveOf, positionQuery } from '../play/engine.js';

/** Where the live search stops, if nothing stops it first. */
export const LIVE_VISITS = 10_000;
/** How often the live search reports, in seconds. */
export const REPORT_EVERY = 0.5;
/** Visits for each turn of a full review. */
export const REVIEW_VISITS = 100;
/** How many candidates the board shows. */
export const BOARD_CANDIDATES = 5;

/** A query of a node's position (the node shown by default). */
function nodeQuery(session: GameSession, id: string, node: number, maxVisits: number): AnalysisQuery {
  const komi = gameInfo(session.root).KM;
  return positionQuery(session.history(node), { id, maxVisits, ...(komi === undefined ? {} : { komi }) });
}

/** The live search of the node shown. */
export function liveQuery(session: GameSession, id: string, node: number = session.current): AnalysisQuery {
  const q = nodeQuery(session, id, node, LIVE_VISITS);
  q.overrideSettings = { reportAnalysisWinratesAs: 'SIDETOMOVE' };
  q.reportDuringSearchEvery = REPORT_EVERY;
  return q;
}

/**
 * The query for the moves a player of a rank would likely play at the node shown: the rank's profile (KataGo's
 * `humanSLProfile`, such as "rank_5k"), the policy, the moves before the position shown to the networks, and no
 * search. The engine needs a human network beside its own.
 */
export function rankMovesQuery(session: GameSession, id: string, profile: string, node: number = session.current): AnalysisQuery {
  const q = nodeQuery(session, id, node, 1);
  q.overrideSettings = { humanSLProfile: profile, ignorePreRootHistory: false };
  q.includePolicy = true;
  return q;
}

/** A full review's query, and which node of the main line each turn it analyses is. */
export interface ReviewPlan {
  readonly query: AnalysisQuery;
  /** Each analysed turn's node, by turn number. */
  readonly nodes: readonly number[];
}

/**
 * The full review of the main line: every turn from where its moves start (its origin: the start, or the last setup
 * on the way) to its end, in one query.
 */
export function reviewPlan(session: GameSession, id: string): ReviewPlan {
  const { index } = session;
  const line = index.line(index.root);
  const end = line[line.length - 1]!;
  const query = nodeQuery(session, id, end, REVIEW_VISITS);
  const origin = session.history(end).origin.moveNumber;
  const turns = query.moves?.length ?? 0;
  // Turn t is the first node on the line at move origin + t.
  const nodes: number[] = [];
  for (const node of line) {
    const t = session.history(node).moveNumber - origin;
    if (t >= 0 && t <= turns && nodes[t] === undefined) nodes[t] = node;
  }
  query.analyzeTurns = nodes.map((_, t) => t);
  query.overrideSettings = { reportAnalysisWinratesAs: 'BLACK' };
  return { query, nodes };
}

/** A candidate move, from the side to move. */
export interface CandidateRow {
  /** Its name, such as "Q16" or "pass". */
  readonly move: string;
  /** Its point; none for a pass. */
  readonly point?: Point;
  readonly winrate: number;
  readonly scoreLead: number;
  readonly visits: number;
}

/** A result's candidates, in KataGo's order (best first). */
export function candidates(response: AnalysisResponse, width: number, height: number): CandidateRow[] {
  return [...(response.moveInfos ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((m) => {
      const move = moveOf(m.move, width, height);
      const row = { move: m.move, winrate: m.winrate, scoreLead: m.scoreLead, visits: m.visits };
      return move && move !== 'pass' ? { ...row, point: move } : row;
    });
}

/** A move a player of the chosen rank would likely play. */
export interface RankMoveRow {
  /** Its name, such as "Q16" or "pass". */
  readonly move: string;
  /** Its point; none for a pass. */
  readonly point?: Point;
  /** How likely the rank's player is to play it, from 0 to 1. */
  readonly likelihood: number;
}

/**
 * The moves a result's human policy gives a chance, likeliest first; none when the result has no human policy. The
 * policy is row by row from the top, the pass last, with -1 for a move the rules don't allow.
 */
export function rankMoves(response: AnalysisResponse, width: number, height: number): RankMoveRow[] {
  const policy = response.humanPolicy;
  if (!policy || policy.length !== width * height + 1) return [];
  const rows: RankMoveRow[] = [];
  policy.forEach((likelihood, i) => {
    if (!(likelihood > 0)) return;
    if (i === width * height) rows.push({ move: 'pass', likelihood });
    else {
      const point = { x: i % width, y: Math.floor(i / width) };
      rows.push({ move: locationOf(point, height), point, likelihood });
    }
  });
  return rows.sort((a, b) => b.likelihood - a.likelihood);
}

/** A likelihood as a percentage, to one place: "54.2%"; under a twentieth of a percent, "<0.1%". */
export function likelihoodText(p: number): string {
  return p < 0.0005 ? '<0.1%' : `${(p * 100).toFixed(1)}%`;
}

/** A win rate as a percentage, to one place: "54.2%". */
export function winrateText(w: number): string {
  return `${(w * 100).toFixed(1)}%`;
}

/** A score lead, signed, to one place: "+3.5", "−1.2" (a minus sign), "0.0". */
export function leadText(lead: number): string {
  const v = Math.round(lead * 10) / 10;
  return v > 0 ? `+${v.toFixed(1)}` : v < 0 ? `−${(-v).toFixed(1)}` : '0.0';
}

/** A visit count with thousands separated: "12,345". */
export function visitsText(visits: number): string {
  return visits.toLocaleString('en-US');
}

/** One point of the score graph: a turn and Black's score lead after it. */
export interface ScorePoint {
  readonly turn: number;
  readonly lead: number;
}

/** The score graph's points, from a full review's final results, by turn. Turns without results are left out. */
export function scorePoints(finals: ReadonlyMap<number, AnalysisResponse>): ScorePoint[] {
  return [...finals.entries()]
    .filter(([, r]) => r.rootInfo !== undefined)
    .map(([turn, r]) => ({ turn, lead: r.rootInfo!.scoreLead }))
    .sort((a, b) => a.turn - b.turn);
}
