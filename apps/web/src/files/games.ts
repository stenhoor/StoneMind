// What Files shows for a game or a problem (Milestone 2, step 6): the SGF's own game information for the list's columns
// and the inspector, `RU[]` beside the rule set it maps to, and the main line's last position for the board preview.
// It reads with the SGF kit, maps rules with the rules kit, and plays the line with the history kit.
import type { Board, Point } from '@stonemind/goban';
import { readSgfLine } from '@stonemind/history';
import { namedRuleSet } from '@stonemind/rules';
import { decodeSgf, gameInfo, parseRootNode, parseSgf, type SgfGameInfo, type SgfNode } from '@stonemind/sgf';

/** The game information Files shows, from a file's first game. */
export interface GameSummary {
  readonly info: SgfGameInfo;
  /** What reading the file noticed: an unreadable character set, a node that couldn't be read. */
  readonly warnings: readonly string[];
}

/** A game's columns in the list, in the design's order (Interface Design, "Files"). */
export type GameField = 'black' | 'white' | 'result' | 'date' | 'time' | 'rules' | 'komi' | 'handicap' | 'event' | 'place';

export interface GameColumn {
  readonly field: GameField;
  readonly label: string;
  readonly numeric?: boolean;
  /** The cell's text; empty when the file doesn't say. */
  readonly text: (info: SgfGameInfo) => string;
  /** What the column sorts by. */
  readonly value: (info: SgfGameInfo) => string | number;
}

const withRank = (name: string | undefined, rank: string | undefined): string => [name, rank && `(${rank})`].filter(Boolean).join(' ');

/** A time limit in seconds, as a player reads it: "1h 30m", "5m", "45s". */
export function formatSeconds(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = s % 60;
  const parts = [h && `${h}h`, m && `${m}m`, rest && `${rest}s`].filter(Boolean);
  return parts.length ? parts.join(' ') : '0s';
}

/** The time control: the main time (TM) and the overtime (OT), as written. */
export function timeText(info: SgfGameInfo): string {
  return [info.TM !== undefined ? formatSeconds(info.TM) : '', info.OT ?? ''].filter(Boolean).join(' + ');
}

const number = (n: number | undefined): string => (n === undefined ? '' : String(n));

export const GAME_COLUMNS: readonly GameColumn[] = [
  { field: 'black', label: 'Black', text: (i) => withRank(i.PB, i.BR), value: (i) => withRank(i.PB, i.BR).toLowerCase() },
  { field: 'white', label: 'White', text: (i) => withRank(i.PW, i.WR), value: (i) => withRank(i.PW, i.WR).toLowerCase() },
  { field: 'result', label: 'Result', text: (i) => i.RE?.text ?? '', value: (i) => (i.RE?.text ?? '').toLowerCase() },
  { field: 'date', label: 'Date', text: (i) => i.DT ?? '', value: (i) => i.DT ?? '' },
  { field: 'time', label: 'Time', text: timeText, value: (i) => i.TM ?? -1 },
  { field: 'rules', label: 'Rules', text: (i) => i.RU ?? '', value: (i) => (i.RU ?? '').toLowerCase() },
  { field: 'komi', label: 'Komi', numeric: true, text: (i) => number(i.KM), value: (i) => i.KM ?? -Infinity },
  { field: 'handicap', label: 'Handicap', numeric: true, text: (i) => number(i.HA), value: (i) => i.HA ?? -1 },
  { field: 'event', label: 'Event', text: (i) => i.EV ?? '', value: (i) => (i.EV ?? '').toLowerCase() },
  { field: 'place', label: 'Place', text: (i) => i.PC ?? '', value: (i) => (i.PC ?? '').toLowerCase() },
];

/** Reads the game information from a file's first game: only its first node is parsed. */
export function readGameSummary(bytes: Uint8Array): GameSummary {
  const decoded = decodeSgf(bytes);
  const { node, warnings } = parseRootNode(decoded.text);
  return { info: gameInfo(node), warnings: [...decoded.warnings, ...warnings.map((w) => w.message)] };
}

/** `RU[]` beside the rule set it maps to, for the inspector, and whether StoneMind knows it. */
export function rulesText(info: SgfGameInfo): { text: string; known: boolean } {
  const r = info.rules;
  const written = info.RU === undefined ? 'Not given' : `RU[${info.RU}]`;
  if (r.status === 'unknown') return { text: `${written}: unknown to StoneMind`, known: false };
  if (r.status === 'custom') return { text: `${written}: ${r.why}, a rule set of its own`, known: true };
  return { text: `${written}: ${r.why}`, known: true };
}

/** A position along the main line: after a node's setup and move. */
export interface LinePosition {
  readonly board: Board;
  /** Moves played to reach it, passes included. */
  readonly moveNumber: number;
  /** The stone the node played, if it played one. */
  readonly lastMove?: Point;
}

/** The board preview: a file's first game along its main line, shown at its last position, and played through. */
export interface GamePreview {
  /** Games in the file; the first is the one shown. */
  readonly games: number;
  /** Moves along the main line, passes included. */
  readonly moves: number;
  /** The position after each node of the main line, the root first. */
  readonly positions: readonly LinePosition[];
  readonly board: Board;
  readonly lastMove?: Point;
  /** What reading or playing the line noticed (moves that couldn't be played, say). */
  readonly warnings: readonly string[];
  /** Whether the line was played under Japanese rules because the file's rules are unknown. */
  readonly assumedRules: boolean;
}

/** Plays a file's first game along its main line (each node's first child), for the board preview. */
export function readGamePreview(bytes: Uint8Array): GamePreview {
  const decoded = decodeSgf(bytes);
  const { trees, warnings } = parseSgf(decoded.text);
  const root = trees[0];
  if (!root) throw new Error('The file holds no game');
  const path: SgfNode[] = [];
  for (let node: SgfNode | undefined = root; node; node = node.children[0]) path.push(node);
  const info = gameInfo(root);
  const known = info.rules.status !== 'unknown' ? info.rules.rules : undefined;
  const line = readSgfLine(path, known ?? namedRuleSet('japanese')!.rules);
  // A node with no move of its own (the root, or setup) shows no last move.
  const positions: LinePosition[] = line.histories.map((h, i) => {
    const move = h.played && (i === 0 || h.moveNumber > line.histories[i - 1]!.moveNumber) ? h.played.move : undefined;
    return { board: h.board, moveNumber: h.moveNumber, ...(move && move !== 'pass' ? { lastMove: move } : {}) };
  });
  const last = positions[positions.length - 1]!;
  return {
    games: trees.length,
    moves: last.moveNumber,
    positions,
    board: last.board,
    ...(last.lastMove ? { lastMove: last.lastMove } : {}),
    warnings: [...decoded.warnings, ...warnings.map((w) => w.message), ...line.warnings],
    assumedRules: !known,
  };
}
