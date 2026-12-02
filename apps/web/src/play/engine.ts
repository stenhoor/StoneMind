// A game's side of KataGo's analysis protocol: a position as a query, the engine's move from the reply, and the stones
// its ownership says are dead. The engine contract has no `genmove`, so the move is chosen here as KataGo's GTP chooses
// it without randomising (KataGo 1.18, used as a reference): the move it ranks first, or with nothing searched, the
// policy's best legal move.
import { pointName, type Board, type Color, type Move, type Point } from '@stonemind/goban';
import type { History } from '@stonemind/history';
import { toKataGoRules, type RuleSetId } from '@stonemind/rules';
import type { AnalysisQuery, AnalysisResponse, Location, Move as EngineMove } from '@stonemind/engine';

/**
 * Settings every query of a game overrides:
 * - **`reportAnalysisWinratesAs: WHITE`:** win rates, scores and ownership from White's side, whatever the engine's
 *   config says. KataGo's own resignation works on White's values.
 * - **`wideRootNoise: 0`:** KataGo's analysis engine adds this noise (0.04) to explore more moves; its GTP doesn't,
 *   and its config says to set it to 0 for playing.
 */
export const GAME_SETTINGS: Readonly<Record<string, unknown>> = Object.freeze({ reportAnalysisWinratesAs: 'WHITE', wideRootNoise: 0 });

/** The visits for the search whose ownership suggests the dead stones: at least KataGo's GTP minimum, 100. */
export const DEAD_STONE_VISITS = 100;

/** A move's name in KataGo's protocol: GTP's, such as "Q16" or "pass". */
export function locationOf(move: Move, height: number): Location {
  return move === 'pass' ? 'pass' : pointName(move, height);
}

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';

/**
 * A location from KataGo's protocol as a move, as KataGo's `Location::tryOfString` reads it: "pass", a GTP name (one or
 * two letters, then the row from the bottom), or explicit coordinates "(x,y)" from the top left. Undefined if it isn't
 * one, or is off the board.
 */
export function moveOf(location: Location, width: number, height: number): Move | undefined {
  const s = location.trim();
  if (/^(pass|pss)$/i.test(s)) return 'pass';
  let p: Point | undefined;
  const explicit = /^\((-?\d+),(-?\d+)\)$/.exec(s);
  const named = /^([A-HJ-Z])([A-HJ-Z])?(\d+)$/i.exec(s);
  if (explicit) p = { x: Number(explicit[1]), y: Number(explicit[2]) };
  else if (named) {
    const first = LETTERS.indexOf(named[1]!.toUpperCase());
    const x = named[2] ? (first + 1) * 25 + LETTERS.indexOf(named[2].toUpperCase()) : first;
    p = { x, y: height - Number(named[3]) };
  }
  if (!p || p.x < 0 || p.y < 0 || p.x >= width || p.y >= height) return undefined;
  return p;
}

export interface QueryOptions {
  readonly id: string;
  /** The rule set, by name, so the query can give KataGo its own name for it (without one, the rules in full). */
  readonly rules?: RuleSetId;
  /** Komi; without it, KataGo uses its default for the rules (a game file may give none). */
  readonly komi?: number;
  readonly maxVisits: number;
  readonly includeOwnership?: boolean;
  readonly includePolicy?: boolean;
}

/**
 * A position as an analysis query: the stones and player where the line last started afresh (`History.origin`, such as
 * the handicap stones with White to move), the moves played since, the board's size, the rule set in KataGo's form, and
 * komi. White's handicap bonus is part of the rule set. The last turn is analysed.
 */
export function positionQuery(history: History, options: QueryOptions): AnalysisQuery {
  const { origin } = history;
  const { board } = origin;
  const height = board.height;
  const initialStones: EngineMove[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < board.width; x++) {
      const c = board.at({ x, y });
      if (c) initialStones.push([c, pointName({ x, y }, height)]);
    }
  }
  // The moves since the origin. Its own move, if it has one, came before it.
  const moves: EngineMove[] = [];
  for (let h: History = history; h.moveNumber > origin.moveNumber && h.played; h = h.parent!) {
    moves.push([h.played.color, locationOf(h.played.move, height)]);
  }
  moves.reverse();
  const query: AnalysisQuery = {
    id: options.id,
    moves,
    initialStones,
    initialPlayer: origin.toPlay,
    rules: toKataGoRules(history.rules, options.rules),
    boardXSize: board.width,
    boardYSize: height,
    maxVisits: options.maxVisits,
    overrideSettings: { ...GAME_SETTINGS },
  };
  if (options.komi !== undefined) query.komi = options.komi;
  if (options.includeOwnership) query.includeOwnership = true;
  if (options.includePolicy) query.includePolicy = true;
  return query;
}

/** The engine's move, and its view of the position it was searched from, from White's side. */
export interface EngineChoice {
  readonly move: Move;
  /** KataGo's win/loss value: from -1 (White loses) to 1 (White wins). */
  readonly whiteWinLoss: number;
  /** How far White leads, in points. */
  readonly whiteLead: number;
  readonly visits: number;
}

/** Thrown when an engine's reply can't give a move for the position. */
export class EngineReplyError extends Error {
  override name = 'EngineReplyError';
}

/**
 * The engine's move from its final reply to `positionQuery` (with `GAME_SETTINGS`): the move it ranks first (`order` 0).
 * If it searched no move (as with 1 visit), the legal move with the highest policy, as KataGo's GTP plays then; the
 * query needs `includePolicy` for that. A move the history kit finds illegal is an error, not skipped: the engine and
 * the kits disagree about the rules.
 */
export function engineChoice(response: AnalysisResponse, history: History): EngineChoice {
  const { width, height } = history.board;
  const root = response.rootInfo;
  if (!root) throw new EngineReplyError(`The engine's reply to ${response.id} has no result`);
  let move: Move | undefined;
  const infos = response.moveInfos ?? [];
  if (infos.length) {
    const first = infos.reduce((a, b) => (b.order < a.order ? b : a));
    move = moveOf(first.move, width, height);
    if (!move) throw new EngineReplyError(`The engine chose "${first.move}", which isn't a move on this board`);
  } else if (response.policy) {
    let best = -1;
    response.policy.forEach((p, i) => {
      if (p < 0 || (move !== undefined && p <= best)) return;
      const m: Move = i === width * height ? 'pass' : { x: i % width, y: Math.floor(i / width) };
      if (history.legality(m) !== undefined) return;
      best = p;
      move = m;
    });
    if (!move) throw new EngineReplyError(`The engine's policy for ${response.id} has no legal move`);
  } else {
    throw new EngineReplyError(`The engine searched no move for ${response.id}, and its reply has no policy`);
  }
  const illegal = history.legality(move);
  if (illegal) throw new EngineReplyError(`The engine chose ${locationOf(move, height)}, which the rules don't allow here (${illegal})`);
  return { move, whiteWinLoss: 2 * root.winrate - 1, whiteLead: root.scoreLead, visits: root.visits };
}

/**
 * The stones the engine's ownership (from White's side, row by row from the top) says are dead, as KataGo's GTP
 * decides it (`PlayUtils::computeAnticipatedStatusesWithOwnership`): a chain is dead when its average ownership for its
 * own colour is 0.2 or less, or its worst point's is -0.6 or less.
 */
export function deadFromOwnership(board: Board, ownership: readonly number[]): Point[] {
  const { width, height } = board;
  if (ownership.length !== width * height) throw new RangeError(`Ownership has ${ownership.length} points, not ${width * height}`);
  const seen = new Uint8Array(width * height);
  const dead: Point[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const colour: Color | undefined = board.at({ x, y });
      if (!colour || seen[y * width + x]) continue;
      const { stones } = board.group({ x, y })!;
      const own = stones.map((p) => (colour === 'W' ? 1 : -1) * ownership[p.y * width + p.x]!);
      for (const p of stones) seen[p.y * width + p.x] = 1;
      const average = own.reduce((a, b) => a + b, 0) / own.length;
      const alive = average > 0.2 && Math.min(...own) > -0.6;
      if (!alive) dead.push(...stones);
    }
  }
  return dead;
}
