// The territory panel's side of KataGo's analysis protocol (build plan, Milestone 5, step 7), free of the DOM: the
// engine's ownership of the node shown and its estimated score, and the count of a finished game.
//
// - **The query** asks for ownership, at DEAD_STONE_VISITS (as Play's count does), with the values from White's side
//   (`reportAnalysisWinratesAs: WHITE`, as Play's queries); the goban's are from Black's, so they are turned round.
// - **A finished game** is the end of a line whose last two moves are passes, or the end of the main line of a game
//   the record says was won on points. Its position is searched from before the passes, as Play's count is.
import type { AnalysisQuery, AnalysisResponse } from '@stonemind/engine';
import type { Board, Point } from '@stonemind/goban';
import { type Count, type History, count } from '@stonemind/history';
import type { GameSession } from '@stonemind/session';
import { gameInfo } from '@stonemind/sgf';
import { DEAD_STONE_VISITS, deadFromOwnership, positionQuery } from '../play/engine.js';

/** Whether the node is the end of a finished game, so is counted. */
export function finished(session: GameSession, node: number = session.current): boolean {
  const { index } = session;
  if (index.children(node).length) return false;
  const h = session.history(node);
  if (h.played?.move === 'pass' && h.parent?.played?.move === 'pass') return true;
  const line = index.line(index.root);
  return line[line.length - 1] === node && gameInfo(session.root).RE?.by === 'score';
}

/** The territory query of a node: for a finished game, from before its last passes. */
export function territoryQuery(session: GameSession, id: string, node: number = session.current): AnalysisQuery {
  let h: History = session.history(node);
  if (finished(session, node)) while (h.played?.move === 'pass' && h.parent && h.moveNumber > h.origin.moveNumber) h = h.parent;
  const komi = gameInfo(session.root).KM;
  const q = positionQuery(h, { id, maxVisits: DEAD_STONE_VISITS, includeOwnership: true, ...(komi === undefined ? {} : { komi }) });
  q.overrideSettings = { reportAnalysisWinratesAs: 'WHITE' };
  return q;
}

/** The engine's view of the position: who owns each point (Black positive, as the goban draws it) and Black's lead. */
export interface Estimate {
  readonly ownership: number[];
  readonly blackLead: number;
}

export function estimate(response: AnalysisResponse): Estimate | null {
  if (!response.ownership || !response.rootInfo) return null;
  return { ownership: response.ownership.map((o) => (o === 0 ? 0 : -o)), blackLead: -response.rootInfo.scoreLead };
}

/** The engine's estimated score in words: "Black leads by 3.5 points", "Even". */
export function leadWords(blackLead: number): string {
  const v = Math.round(Math.abs(blackLead) * 10) / 10;
  if (v === 0) return 'Even';
  return `${blackLead > 0 ? 'Black' : 'White'} leads by ${v.toFixed(1)} ${v === 1 ? 'point' : 'points'}`;
}

/** The stones the engine's ownership suggests are dead (`Estimate.ownership`, Black positive). */
export function suggestedDead(board: Board, ownership: readonly number[]): Point[] {
  return deadFromOwnership(board, ownership.map((o) => (o === 0 ? 0 : -o)));
}

/** A finished game's count, with these stones dead; komi from the file, or none if it gives none. */
export function countGame(session: GameSession, dead: readonly Point[], node: number = session.current): Count {
  return count(session.history(node), { komi: gameInfo(session.root).KM ?? 0, dead });
}

/**
 * A count's owners as the goban draws ownership, as Play draws its count: half-size squares on the points without a
 * stone (Black positive), so the stones stay the clearest thing on the board.
 */
export function countOwnership(board: Board, c: Count): number[] {
  return c.owner.map((o, i) => (board.at({ x: i % board.width, y: Math.floor(i / board.width) }) ? 0 : o === 'B' ? 0.5 : o === 'W' ? -0.5 : 0));
}

/** The chain at a point added to the dead stones, or taken off them if it is there: as Play marks them. */
export function toggleDead(board: Board, dead: readonly Point[], point: Point): Point[] {
  const chain = board.group(point)?.stones ?? [];
  if (!chain.length) return [...dead];
  const key = (p: Point) => `${p.x},${p.y}`;
  const marked = new Set(dead.map(key));
  return marked.has(key(point)) ? dead.filter((p) => !chain.some((c) => key(c) === key(p))) : [...dead, ...chain];
}
