// When the engine resigns, as KataGo's GTP decides it (`shouldResign` in cpp/command/gtp.cpp, KataGo 1.18, used as a
// reference), with the settings of its example config: `allowResignation = true`, `resignThreshold = -0.90`,
// `resignConsecTurns = 3`; `resignMinScoreDifference` and `resignMinMovesPerBoardArea` unset, so they never hold it
// back. Decided by the owner, 2026-11-30.
import type { Color } from '@stonemind/goban';
import { handicapStones, type History } from '@stonemind/history';

/** The engine resigns when its win/loss value (-1 to 1) stays below this... */
export const RESIGN_THRESHOLD = -0.9;
/** ...on this many of its turns in a row. */
export const RESIGN_TURNS = 3;

/**
 * How far ahead Black starts, in points, as KataGo's `initialBlackAdvantage` reckons it: 7 points for the first move,
 * less komi, plus 15 points (14 under territory scoring) for each handicap stone after the first, less White's handicap
 * bonus.
 */
export function initialBlackAdvantage(history: History, komi: number): number {
  const stones = handicapStones(history);
  if (stones <= 1) return 7 - komi;
  const stoneValue = history.rules.scoring === 'area' ? 15 : 14;
  const bonus = history.rules.whiteHandicapBonus === 'N' ? stones : history.rules.whiteHandicapBonus === 'N-1' ? stones - 1 : 0;
  return stoneValue * (stones - 1) + (7 - komi - bonus);
}

export interface ResignInput {
  /** The position the engine searched, before its move. */
  readonly history: History;
  readonly komi: number;
  /** The engine's colour. */
  readonly engine: Color;
  /** The engine's win/loss values from White's side, one for each of its turns so far, this one last. */
  readonly whiteWinLoss: readonly number[];
  /** How far White leads on this turn, in points. */
  readonly whiteLead: number;
}

/**
 * Whether the engine resigns on this turn: its value has been below the threshold for its own colour on each of its last
 * 3 turns. In a handicap game, White plays at least a fifth of the board's points in moves first, and resigns only when
 * further behind than the handicap it is expected to catch up by then, plus 5 points and 15% of the handicap.
 */
export function shouldResign({ history, komi, engine, whiteWinLoss, whiteLead }: ResignInput): boolean {
  const { width, height } = history.board;
  const points = width * height;
  const advantage = initialBlackAdvantage(history, komi);
  let minMoves = 0;
  let noResignAbove = points;
  if (advantage > 0.9 && engine === 'W') {
    minMoves = 1 + Math.floor(points / 5);
    // White is expected to catch up over 60% of the board's points in moves, after the first moves.
    const toCatchUp = Math.max(0.6 * points - minMoves, 1);
    const spent = Math.min(Math.max(history.moveNumber - minMoves, 0), toCatchUp);
    noResignAbove = -advantage * ((toCatchUp - spent) / toCatchUp) - 5 - advantage * 0.15;
  }
  if (history.moveNumber < minMoves) return false;
  if (engine === 'W' && whiteLead > noResignAbove) return false;
  if (whiteWinLoss.length < RESIGN_TURNS) return false;
  for (const value of whiteWinLoss.slice(-RESIGN_TURNS)) {
    const losing: Color | undefined = value < RESIGN_THRESHOLD ? 'W' : value > -RESIGN_THRESHOLD ? 'B' : undefined;
    if (losing !== engine) return false;
  }
  return true;
}
