/**
 * A Go board: its stones, the stones each colour has lost, and the ko point, with moves played under a rule set's
 * suicide rule. It draws nothing, so SGF import, problem checking and the history kit can use it without a screen.
 *
 * Boards are immutable: a move gives a new board. Points are counted from the top left, as SGF counts them; a board is
 * 1 to 52 points a side (SGF's limit), and may be rectangular.
 *
 * What a move may do follows native KataGo's board (`cpp/game/board.cpp`, used as a reference; the goldens in
 * `test/goldens/` are captured from it):
 * - A move on an occupied point is illegal.
 * - **The ko point:** a move that captures exactly one stone, leaving the capturing stone alone with one liberty, makes
 *   the captured point the ko point; playing there next is illegal. Any other move, or a pass, clears it. Superko,
 *   which needs earlier positions, is the history kit's.
 * - **Suicide:** a move that leaves its own stones without a liberty, capturing nothing, is suicide. A single stone's
 *   suicide is always illegal. A group's suicide (the stone joins stones of its colour) is legal when the rule set
 *   allows multi-stone suicide, and removes the group, which counts as captured.
 * - **Setup stones** (SGF `AE`, `AB`, `AW`) are placed as given; then every group left without a liberty is removed,
 *   all at once, as KataGo does with setup that leaves one. Setup clears the ko point.
 */

import type { RuleSet } from '@stonemind/rules';

export type Color = 'B' | 'W';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Move = Point | 'pass';

/** What a board needs of a rule set: whether a group's suicide is legal. Any of the rules kit's rule sets will do. */
export type BoardRules = Pick<RuleSet, 'multiStoneSuicide'>;

export type Illegal = 'off-board' | 'occupied' | 'ko' | 'suicide';

export type PlayResult =
  | {
      readonly ok: true;
      readonly board: Board;
      /** The other colour's stones the move captured, in board order (rows top first). */
      readonly captured: readonly Point[];
      /** The mover's own stones removed by a legal multi-stone suicide, in board order. */
      readonly suicided: readonly Point[];
    }
  | { readonly ok: false; readonly reason: Illegal };

/** A board as plain JSON data. `stones` has a row per line, top first: `.` empty, `X` black, `O` white. */
export interface BoardData {
  readonly width: number;
  readonly height: number;
  readonly stones: string;
  readonly ko?: Point;
  /** The stones of each colour captured so far. */
  readonly captures: { readonly B: number; readonly W: number };
}

const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;
const CODE = { B: BLACK, W: WHITE } as const;
const CHAR = ['.', 'X', 'O'] as const;
export const MAX_SIZE = 52;

export class Board {
  readonly width: number;
  readonly height: number;
  /** The stones of each colour captured so far, its own suicided stones included. */
  readonly captures: { readonly B: number; readonly W: number };
  private readonly cells: Uint8Array;
  private readonly koIndex: number;
  private stonesHash: number | undefined;

  private constructor(width: number, height: number, cells: Uint8Array, koIndex: number, captures: { B: number; W: number }) {
    this.width = width;
    this.height = height;
    this.cells = cells;
    this.koIndex = koIndex;
    this.captures = Object.freeze({ ...captures });
  }

  /** An empty board, `width` by `height` (square if no height is given). */
  static empty(width: number, height: number = width): Board {
    for (const n of [width, height]) {
      if (!Number.isInteger(n) || n < 1 || n > MAX_SIZE) throw new RangeError(`A board is 1 to ${MAX_SIZE} points a side, not ${n}`);
    }
    return new Board(width, height, new Uint8Array(width * height), -1, { B: 0, W: 0 });
  }

  private onBoard(p: Point): boolean {
    return Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < this.width && p.y < this.height;
  }

  private point(i: number): Point {
    return { x: i % this.width, y: Math.floor(i / this.width) };
  }

  /** The stone on a point, or undefined if it's empty or off the board. */
  at(p: Point): Color | undefined {
    if (!this.onBoard(p)) return undefined;
    const c = this.cells[p.y * this.width + p.x];
    return c === BLACK ? 'B' : c === WHITE ? 'W' : undefined;
  }

  /**
   * A 32-bit hash of the stones alone (FNV-1a over the points and the size), for finding repeated positions quickly.
   * Equal stones give equal hashes; compare with `sameStones` to be sure.
   */
  get hash(): number {
    if (this.stonesHash === undefined) {
      let h = Math.imul(0x811c9dc5 ^ this.width, 0x01000193) ^ this.height;
      for (let i = 0; i < this.cells.length; i++) h = Math.imul(h ^ this.cells[i]!, 0x01000193);
      this.stonesHash = h >>> 0;
    }
    return this.stonesHash;
  }

  /** Whether two boards have the same size and stones, whatever their ko points and captures. */
  sameStones(other: Board): boolean {
    if (this === other) return true;
    if (this.width !== other.width || this.height !== other.height || this.hash !== other.hash) return false;
    return this.cells.every((c, i) => c === other.cells[i]);
  }

  /** The same board without a ko point, as when the same player moves twice or setup is placed. */
  withoutKo(): Board {
    return this.koIndex < 0 ? this : new Board(this.width, this.height, this.cells, -1, this.captures);
  }

  /** The ko point: where the next move may not play, or undefined. */
  get ko(): Point | undefined {
    return this.koIndex < 0 ? undefined : this.point(this.koIndex);
  }

  // The four neighbours of cell i, written into `out`; returns how many.
  private neighbours(i: number, out: Int32Array): number {
    const w = this.width;
    const x = i % w;
    let n = 0;
    if (x > 0) out[n++] = i - 1;
    if (x < w - 1) out[n++] = i + 1;
    if (i >= w) out[n++] = i - w;
    if (i + w < this.cells.length) out[n++] = i + w;
    return n;
  }

  /**
   * The group through cell `start` in `cells`: its cells, and whether it has a liberty other than `except`. With
   * `stopAtLiberty`, it stops at the first such liberty (the cells are then incomplete).
   */
  private flood(cells: Uint8Array, start: number, except: number, stopAtLiberty: boolean): { stones: number[]; free: boolean } {
    const color = cells[start];
    const seen = new Uint8Array(cells.length);
    const stack = [start];
    const stones: number[] = [];
    const adj = new Int32Array(4);
    seen[start] = 1;
    let free = false;
    while (stack.length > 0) {
      const i = stack.pop()!;
      stones.push(i);
      const n = this.neighbours(i, adj);
      for (let k = 0; k < n; k++) {
        const j = adj[k]!;
        if (seen[j]) continue;
        const c = cells[j];
        if (c === EMPTY) {
          if (j !== except) {
            free = true;
            if (stopAtLiberty) return { stones, free };
          }
        } else if (c === color) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    return { stones, free };
  }

  /** Why a move is illegal on this board, or undefined if it's legal. A pass is always legal. */
  legality(color: Color, move: Move, rules: BoardRules): Illegal | undefined {
    return this.check(color, move, rules.multiStoneSuicide, false);
  }

  private check(color: Color, move: Move, multiStoneSuicide: boolean, ignoreKo: boolean): Illegal | undefined {
    if (move === 'pass') return undefined;
    if (!this.onBoard(move)) return 'off-board';
    const i = move.y * this.width + move.x;
    if (this.cells[i] !== EMPTY) return 'occupied';
    if (i === this.koIndex && !ignoreKo) return 'ko';
    const own = CODE[color];
    const adj = new Int32Array(4);
    const n = this.neighbours(i, adj);
    let joinsOwn = false;
    for (let k = 0; k < n; k++) {
      const j = adj[k]!;
      const c = this.cells[j];
      if (c === EMPTY) return undefined;
      if (c === own) {
        joinsOwn = true;
        if (this.flood(this.cells, j, i, true).free) return undefined;
      } else if (!this.flood(this.cells, j, i, true).free) {
        return undefined; // It captures.
      }
    }
    return joinsOwn && multiStoneSuicide ? undefined : 'suicide';
  }

  /** Plays a move, giving the new board and what it captured, or why the move is illegal. */
  play(color: Color, move: Move, rules: BoardRules): PlayResult {
    return this.move(color, move, this.check(color, move, rules.multiStoneSuicide, false));
  }

  /**
   * Plays a move as engines replay a game's moves (KataGo's `makeBoardMoveTolerant`): the ko point is ignored and a
   * group's suicide is allowed, whatever the rules; only a move off the board, on an occupied point, or a single
   * stone's suicide is refused. For reading a record that breaks its own rules.
   */
  playTolerant(color: Color, move: Move): PlayResult {
    return this.move(color, move, this.check(color, move, true, true));
  }

  private move(color: Color, move: Move, illegal: Illegal | undefined): PlayResult {
    if (illegal) return { ok: false, reason: illegal };
    if (move === 'pass') return { ok: true, board: new Board(this.width, this.height, this.cells, -1, this.captures), captured: [], suicided: [] };
    const own = CODE[color];
    const cells = this.cells.slice();
    const i = move.y * this.width + move.x;
    cells[i] = own;
    const captured: number[] = [];
    const adj = new Int32Array(4);
    const n = this.neighbours(i, adj);
    for (let k = 0; k < n; k++) {
      const j = adj[k]!;
      const c = cells[j];
      if (c === EMPTY || c === own) continue;
      const group = this.flood(cells, j, -1, false);
      if (!group.free) {
        for (const s of group.stones) cells[s] = EMPTY;
        captured.push(...group.stones);
      }
    }
    const mine = this.flood(cells, i, -1, false);
    let suicided: number[] = [];
    if (!mine.free) {
      suicided = mine.stones;
      for (const s of suicided) cells[s] = EMPTY;
    }
    // A ko: one stone captured, and the capturing stone alone, with that point its only liberty.
    let ko = -1;
    if (captured.length === 1 && mine.stones.length === 1) {
      let liberties = 0;
      for (let k = 0; k < n; k++) if (cells[adj[k]!] === EMPTY) liberties++;
      if (liberties === 1) ko = captured[0]!;
    }
    const other: Color = color === 'B' ? 'W' : 'B';
    const captures = { ...this.captures };
    captures[other] += captured.length;
    captures[color] += suicided.length;
    return {
      ok: true,
      board: new Board(this.width, this.height, cells, ko, captures),
      captured: captured.sort((a, b) => a - b).map((c) => this.point(c)),
      suicided: suicided.sort((a, b) => a - b).map((c) => this.point(c)),
    };
  }

  /**
   * Places setup stones: `AE` emptied, then `AB` and `AW` placed (a point in both takes the later); then every group
   * left without a liberty is removed, all at once. Gives the new board and the stones removed.
   */
  setup(stones: { readonly AB?: readonly Point[]; readonly AW?: readonly Point[]; readonly AE?: readonly Point[] }): { board: Board; removed: Point[] } {
    const cells = this.cells.slice();
    for (const [list, code] of [[stones.AE, EMPTY], [stones.AB, BLACK], [stones.AW, WHITE]] as const) {
      for (const p of list ?? []) {
        if (!this.onBoard(p)) throw new RangeError(`(${p.x}, ${p.y}) is off a ${this.width}×${this.height} board`);
        cells[p.y * this.width + p.x] = code;
      }
    }
    const dead: number[] = [];
    const done = new Uint8Array(cells.length);
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === EMPTY || done[i]) continue;
      const group = this.flood(cells, i, -1, false);
      for (const s of group.stones) done[s] = 1;
      if (!group.free) dead.push(...group.stones);
    }
    for (const s of dead) cells[s] = EMPTY;
    dead.sort((a, b) => a - b);
    return { board: new Board(this.width, this.height, cells, -1, this.captures), removed: dead.map((c) => this.point(c)) };
  }

  /** The group on a point: its stones and liberties, or undefined if the point is empty or off the board. */
  group(p: Point): { stones: Point[]; liberties: Point[] } | undefined {
    if (!this.at(p)) return undefined;
    const { stones } = this.flood(this.cells, p.y * this.width + p.x, -1, false);
    const liberties = new Set<number>();
    const adj = new Int32Array(4);
    for (const s of stones) {
      const n = this.neighbours(s, adj);
      for (let k = 0; k < n; k++) if (this.cells[adj[k]!] === EMPTY) liberties.add(adj[k]!);
    }
    const sorted = (list: Iterable<number>) => [...list].sort((a, b) => a - b).map((c) => this.point(c));
    return { stones: sorted(stones), liberties: sorted(liberties) };
  }

  /** The stones, a row per line, top first: `.` empty, `X` black, `O` white. */
  toString(): string {
    const rows: string[] = [];
    for (let y = 0; y < this.height; y++) {
      let row = '';
      for (let x = 0; x < this.width; x++) row += CHAR[this.cells[y * this.width + x]!];
      rows.push(row);
    }
    return rows.join('\n');
  }

  toJSON(): BoardData {
    const data = { width: this.width, height: this.height, stones: this.toString(), captures: this.captures };
    return this.koIndex < 0 ? data : { ...data, ko: this.point(this.koIndex) };
  }

  static fromJSON(data: BoardData): Board {
    const board = Board.empty(data.width, data.height);
    const rows = data.stones.split('\n');
    if (rows.length !== data.height || rows.some((r) => r.length !== data.width)) throw new Error('The stones don\'t match the board\'s size');
    const cells = new Uint8Array(data.width * data.height);
    rows.forEach((row, y) => {
      for (let x = 0; x < data.width; x++) {
        const code = CHAR.indexOf(row[x] as (typeof CHAR)[number]);
        if (code < 0) throw new Error(`"${row[x]}" isn't a stone`);
        cells[y * data.width + x] = code;
      }
    });
    const ko = data.ko ? data.ko.y * data.width + data.ko.x : -1;
    if (data.ko && !board.onBoard(data.ko)) throw new RangeError('The ko point is off the board');
    return new Board(data.width, data.height, cells, ko, { B: data.captures.B, W: data.captures.W });
  }

  /** Whether two boards have the same size, stones, ko point and captures. */
  equals(other: Board): boolean {
    return (
      this.width === other.width &&
      this.height === other.height &&
      this.koIndex === other.koIndex &&
      this.captures.B === other.captures.B &&
      this.captures.W === other.captures.W &&
      this.cells.every((c, i) => c === other.cells[i])
    );
  }
}
