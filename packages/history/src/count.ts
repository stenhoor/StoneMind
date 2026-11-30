/**
 * Counting at the end of a game, with the dead stones the players mark. The rule set's scoring decides how:
 * - **Area** (Chinese-style): each player's stones on the board plus the points they surround.
 * - **Territory** (Japanese-style): the points each player surrounds plus their prisoners: the stones they captured
 *   (the other colour's suicided stones included) and the dead stones taken off at the end.
 *
 * Who owns each point is the goban kit's `areaOwners`, KataGo's area count, after the marked dead stones come off:
 * - **Stones that are dead whatever is played** (inside the other colour's pass-alive territory) come off too, without
 *   being marked.
 * - **Every other stone** counts as alive.
 * - **Empty points** belong to the colour that alone surrounds them. Points bordering both colours, such as a seki's
 *   shared liberties, are no one's.
 *
 * To the board's count come:
 * - **komi**, which the game records (SGF `KM`), not the rule set;
 * - **the button**'s half point, under a rule set with it. If no one took it, it goes to the player to move at the
 *   end, as in KataGo.
 * - **White's handicap bonus**, as the rule set gives it.
 *
 * Handicap stones are counted from where the line last started afresh (`History.origin`), as KataGo counts them:
 * - the black stones on the board there, if it has no white stones;
 * - plus Black's moves in a row from there, with White's passes between them.
 * One stone or move is no handicap.
 *
 * Under area scoring with no stones marked, this is KataGo's own count of a finished game. Territory scoring isn't
 * checked against KataGo, which scores it only after its encore (see `History`). The rule sets' taxes (no points in
 * seki; two points a group) aren't applied yet: `taxNotApplied` says when the rule set has one.
 */
import { areaOwners, type Color, type Point } from '@stonemind/goban';
import type { History } from './history.js';

export interface CountOptions {
  /** White's komi, from the game (SGF `KM`). */
  readonly komi: number;
  /** Stones the players agree are dead. */
  readonly dead?: readonly Point[];
}

export interface Count {
  readonly scoring: 'area' | 'territory';
  /** Each player's points on the board: area (stones and territory) or territory and prisoners. */
  readonly points: { readonly B: number; readonly W: number };
  /** Empty points, and dead stones' points, that each player alone surrounds. */
  readonly territory: { readonly B: number; readonly W: number };
  /** Area scoring: each player's stones left on the board. */
  readonly stones: { readonly B: number; readonly W: number };
  /** Territory scoring: the other colour's stones each player captured, and the dead stones taken off. */
  readonly prisoners: { readonly B: number; readonly W: number };
  readonly komi: number;
  /** The button's half point, as White's gain: 0.5, -0.5, or 0 without the button. */
  readonly button: number;
  /** White's handicap bonus, and the handicap stones it's counted from. */
  readonly handicapBonus: number;
  readonly handicapStones: number;
  /** White's score minus Black's, everything included. */
  readonly score: number;
  /** As SGF writes it: "B+3.5", "W+0.5", or "Draw". */
  readonly result: string;
  /** Each point's owner at the end, row by row from the top: a stone's colour, or the colour that surrounds it. */
  readonly owner: readonly (Color | undefined)[];
  /** The dead stones of each colour: those marked, and those inside the other colour's pass-alive territory. */
  readonly dead: { readonly B: number; readonly W: number };
  /** Whether the rule set has a tax this count doesn't apply. */
  readonly taxNotApplied: boolean;
}

/** The handicap stones, counted as KataGo counts them, from where the line last started afresh. */
export function handicapStones(history: History): number {
  const origin = history.origin;
  let onBoard = 0;
  for (let y = 0; y < origin.board.height; y++) {
    for (let x = 0; x < origin.board.width; x++) {
      const c = origin.board.at({ x, y });
      // A start with white stones is a set-up position, not a handicap.
      if (c === 'W') return 0;
      if (c === 'B') onBoard++;
    }
  }
  // Black's moves in a row from there. Moves after the origin alternate (a move out of turn starts afresh), so the run
  // is Black's moves with White's passes between them, and ends at White's first move on the board.
  const moves: History[] = [];
  for (let h: History = history; h.moveNumber > origin.moveNumber && h.played; h = h.parent!) moves.push(h);
  let blackMoves = 0;
  for (const h of moves.reverse()) {
    const { color, move } = h.played!;
    if (color === 'W' && move !== 'pass') break;
    if (color === 'B' && move !== 'pass') blackMoves++;
  }
  const stones = onBoard + blackMoves;
  return stones > 1 ? stones : 0;
}

/** Counts the game as it stands at this history. */
export function count(history: History, options: CountOptions): Count {
  const { rules } = history;
  // The marked dead stones come off first.
  const marked = { B: 0, W: 0 };
  const off: Point[] = [];
  const seenDead = new Set<number>();
  for (const p of options.dead ?? []) {
    const c = history.board.at(p);
    if (!c) throw new RangeError(`(${p.x}, ${p.y}) has no stone to be dead`);
    const i = p.y * history.board.width + p.x;
    if (seenDead.has(i)) continue;
    seenDead.add(i);
    marked[c]++;
    off.push(p);
  }
  const board = off.length ? history.board.setup({ AE: off }).board : history.board;
  const { width } = board;
  const n = width * board.height;
  // Who owns each point. A stone owned by the other colour is dead whatever is played (inside the other colour's
  // pass-alive territory): it comes off as dead without being marked.
  const owner = areaOwners(board, rules);
  const territory = { B: 0, W: 0 };
  const stones = { B: 0, W: 0 };
  const dead = { B: marked.B, W: marked.W };
  for (let i = 0; i < n; i++) {
    const c = board.at({ x: i % width, y: Math.floor(i / width) });
    const o = owner[i];
    if (c && c === o) stones[c]++;
    else {
      if (c) dead[c]++;
      if (o) territory[o]++;
    }
  }
  const prisoners = { B: board.captures.W + dead.W, W: board.captures.B + dead.B };
  const deadStones = dead;
  const area = rules.scoring === 'area';
  const points = area
    ? { B: stones.B + territory.B, W: stones.W + territory.W }
    : { B: territory.B + prisoners.B, W: territory.W + prisoners.W };
  let button = 0;
  if (rules.button) {
    const taker = history.button ?? history.toPlay;
    button = taker === 'W' ? 0.5 : -0.5;
  }
  const stonesForHandicap = handicapStones(history);
  const handicapBonus =
    rules.whiteHandicapBonus === 'N' ? stonesForHandicap : rules.whiteHandicapBonus === 'N-1' && stonesForHandicap > 1 ? stonesForHandicap - 1 : 0;
  const score = points.W - points.B + options.komi + button + handicapBonus;
  const result = score > 0 ? `W+${score}` : score < 0 ? `B+${-score}` : 'Draw';
  return {
    scoring: rules.scoring,
    points,
    territory,
    stones,
    prisoners,
    komi: options.komi,
    button,
    handicapBonus,
    handicapStones: stonesForHandicap,
    score,
    result,
    owner,
    dead: deadStones,
    taxNotApplied: rules.tax !== 'none',
  };
}
