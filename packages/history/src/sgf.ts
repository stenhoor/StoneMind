/**
 * A game record's line of play, read into histories: one for each node on a path from the root, so a viewer can show
 * the position at any node. Reading is tolerant, as engines replay a record (see `History.playTolerant`). A move the
 * board can't hold (off the board, on a stone, a single stone's suicide) is left out, with a warning. So is a value
 * the SGF kit can't read.
 */
import { Board, type Color, type Point } from '@stonemind/goban';
import type { RuleSet } from '@stonemind/rules';
import { boardSize, decodeMove, expandPoints, propertyValue, propertyValues, type BoardSize, type SgfNode } from '@stonemind/sgf';
import { History } from './history.js';

export interface SgfLine {
  /** The history after each node of the path, in order. */
  readonly histories: readonly History[];
  readonly warnings: readonly string[];
}

/**
 * Reads a path of nodes, root first (such as a tree index's `path`, mapped to its nodes). The root gives the board's
 * size (`SZ`, 19 if absent). At any node, setup (`AB`, `AW`, `AE`) and whose turn it is (`PL`) start the history afresh
 * from that position, then its move (`B` or `W`) is played.
 */
export function readSgfLine(path: readonly SgfNode[], rules: RuleSet): SgfLine {
  const root = path[0];
  if (!root) throw new RangeError('A path has at least its root');
  const warnings: string[] = [];
  const size: BoardSize = boardSize(propertyValue(root, 'SZ')) ?? { width: 19, height: 19 };
  if (!boardSize(propertyValue(root, 'SZ'))) warnings.push(`SZ[${propertyValue(root, 'SZ')}] can't be read; read as 19×19`);
  let history = History.start(Board.empty(size.width, size.height), rules);
  const histories: History[] = [];
  path.forEach((node, n) => {
    const where = `node ${n}`;
    const points = (id: string): Point[] => {
      const held = propertyValues(node, id);
      const read = expandPoints(held, size);
      if (!read) warnings.push(`${where}: ${id} has a point that can't be read`);
      return read ?? [];
    };
    const setup = { AB: points('AB'), AW: points('AW'), AE: points('AE') };
    const pl = propertyValue(node, 'PL');
    let toPlay: Color | undefined;
    if (pl !== undefined) {
      const upper = pl.toUpperCase();
      if (upper === 'B' || upper === 'W') toPlay = upper;
      else warnings.push(`${where}: PL[${pl}] isn't B or W`);
    }
    if (setup.AB.length || setup.AW.length || setup.AE.length || (toPlay && toPlay !== history.toPlay)) {
      const placed = history.setup(setup, toPlay ?? history.toPlay);
      if (placed.removed.length) warnings.push(`${where}: setup left ${placed.removed.length} stones without a liberty; removed`);
      history = placed.history;
    }
    for (const color of ['B', 'W'] as const) {
      const held = propertyValue(node, color);
      if (held === undefined) continue;
      const move = decodeMove(held, size);
      if (!move) {
        warnings.push(`${where}: ${color}[${held}] isn't a move`);
        continue;
      }
      const played = history.playTolerant(move, color);
      if (played.ok) history = played.history;
      else warnings.push(`${where}: ${color}[${held}] can't be played (${played.reason}); left out`);
    }
    histories.push(history);
  });
  return { histories, warnings };
}
