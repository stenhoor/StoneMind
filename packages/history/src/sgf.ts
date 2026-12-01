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

/** One node read: the history after it, and what reading it noticed. */
export interface SgfNodeRead {
  readonly history: History;
  readonly warnings: readonly string[];
}

/**
 * The empty board a record starts from, before its root is read: the root's size (`SZ`, 19 if absent or unreadable,
 * with a warning), Black to play, under these rules.
 */
export function sgfStart(root: SgfNode, rules: RuleSet): SgfNodeRead {
  const held = propertyValue(root, 'SZ');
  const size: BoardSize | undefined = boardSize(held);
  const warnings = size ? [] : [`SZ[${held}] can't be read; read as 19×19`];
  const { width, height } = size ?? { width: 19, height: 19 };
  return { history: History.start(Board.empty(width, height), rules), warnings };
}

/**
 * Reads one node after the history before it (`sgfStart` for the root): its setup (`AB`, `AW`, `AE`) and whose turn it
 * is (`PL`) start the history afresh from that position, then its move (`B` or `W`) is played. Warnings begin with
 * `where`. So a game tree can be read a node at a time, each from its parent's history.
 */
export function readSgfNode(node: SgfNode, before: History, where = 'the node'): SgfNodeRead {
  const warnings: string[] = [];
  const size: BoardSize = { width: before.board.width, height: before.board.height };
  let history = before;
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
  return { history, warnings };
}

/**
 * Reads a path of nodes, root first (such as a tree index's `path`, mapped to its nodes): `sgfStart`, then
 * `readSgfNode` for each node.
 */
export function readSgfLine(path: readonly SgfNode[], rules: RuleSet): SgfLine {
  const root = path[0];
  if (!root) throw new RangeError('A path has at least its root');
  const start = sgfStart(root, rules);
  const warnings: string[] = [...start.warnings];
  let history = start.history;
  const histories: History[] = [];
  path.forEach((node, n) => {
    const read = readSgfNode(node, history, `node ${n}`);
    warnings.push(...read.warnings);
    history = read.history;
    histories.push(history);
  });
  return { histories, warnings };
}
