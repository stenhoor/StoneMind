/**
 * A problem being solved (Milestone 6, step 3; OPEN-QUESTIONS 59). It has no DOM.
 *
 * - **Two trees:** the file's answers (the SGF kit's `readProblems`), which the player doesn't see, and the player's
 *   tries, a game session (`tries`) whose root is the problem's position. The workspace's goban and panels show the
 *   tries, as they would any game: each try is a line in it, and a try that starts with the same moves shares them.
 * - **Where the player is in the answers** follows the node shown in the tries, by its moves, so going back in the
 *   game tree and playing on works as a fresh try from there.
 * - **The player plays** (`play`): a move with an answer in the file is answered with the file's reply (its first, in
 *   the file's order) until the line ends. The end of a right line is solved; the end of any other line is failed, with
 *   the file's comment saying why; a move the file has no answer for is failed, saying so (the owner's decision,
 *   2026-12-02). A file with no answers, or whose answers can't be read, is played freely, and nothing is judged.
 * - **Try again** shows the start. **Hint** gives the area around a right first move. **Solution** plays out a right
 *   line, from the node shown if it's on one, or else from the start. Each try that ends, and each solution shown, is
 *   logged.
 * - **The region** to crop the board to holds the problem's stones and every move in its answers, with a margin, and
 *   reaches the board's edge wherever it comes near it.
 * - **Events:** `log` when the log changes. The tries session's own events say when the node shown or the tree changes;
 *   `state` is worked out from the node shown.
 */
import type { Color, Move, Region } from '@stonemind/goban';
import { encodePoint, encodeText, type ProblemNode, type SgfNode, type SgfProblem, type SgfProperty } from '@stonemind/sgf';
import type { HistoryIllegal } from '@stonemind/history';
import { GameSession, type SavedSession } from './session.js';

type Point = { readonly x: number; readonly y: number };

export interface ProblemState {
  /**
   * `solving`: on a line of the file's answers, not yet at its end. `solved`: a right answer reached. `failed`: a line
   * ended that isn't right, or a move the file has no answer for. `free`: the file gives no answers that can be read,
   * so moves are played without being judged.
   */
  readonly status: 'solving' | 'solved' | 'failed' | 'free';
  /** Why: the file's comment where the line reached is, or a sentence of ours for a move the file has no answer for. */
  readonly comment?: string;
  /** True when the move shown has no answer in the file. */
  readonly offFile: boolean;
}

export interface ProblemTry {
  /** The moves, from the start: the player's and the replies. */
  readonly moves: readonly { readonly colour: Color; readonly at: Point | 'pass' }[];
  /** `shown` for a solution shown, not found. */
  readonly outcome: 'solved' | 'failed' | 'shown';
  /** Whether a hint was taken during the try. */
  readonly hint: boolean;
}

export type ProblemPlay =
  | { readonly ok: true; readonly state: ProblemState }
  /** `ended`: the line shown has ended (solved or failed), so a move there starts nothing: go back, or Try again. */
  | { readonly ok: false; readonly reason: HistoryIllegal | 'ended' };

/** A problem session as JSON, for keeping between visits. */
export interface SavedProblem {
  readonly tries: SavedSession;
  readonly log: readonly ProblemTry[];
}

export const NO_ANSWER = 'The file has no answer for this move.';

/** The margin around a problem's stones and moves, and how near the edge the region is taken to it. */
const MARGIN = 2;
const NEAR_EDGE = 2;

const same = (a: Point | 'pass', b: Point | 'pass') => (a === 'pass' || b === 'pass' ? a === b : a.x === b.x && a.y === b.y);

/** The game tree a problem's tries start from: its size, its stones, who plays, and its goal. */
function startNode(problem: SgfProblem): SgfNode {
  const { width, height } = problem.size;
  const properties: SgfProperty[] = [{ id: 'GM', values: ['1'] }, { id: 'FF', values: ['4'] }];
  properties.push({ id: 'SZ', values: [width === height ? `${width}` : `${width}:${height}`] });
  if (problem.black.length) properties.push({ id: 'AB', values: problem.black.map(encodePoint) });
  if (problem.white.length) properties.push({ id: 'AW', values: problem.white.map(encodePoint) });
  if (problem.toPlay) properties.push({ id: 'PL', values: [problem.toPlay] });
  if (problem.goal !== undefined) properties.push({ id: 'C', values: [encodeText(problem.goal)] });
  return { properties, children: [] };
}

/** The region a problem's board is cropped to. */
export function problemRegion(problem: SgfProblem): Region {
  const { width, height } = problem.size;
  const points: Point[] = [...problem.black, ...problem.white];
  const stack = [...problem.next];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.move && node.move.at !== 'pass') points.push(node.move.at);
    stack.push(...node.next);
  }
  if (!points.length) return { left: 0, top: 0, right: width - 1, bottom: height - 1 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const side = (low: number, high: number, last: number): [number, number] => {
    let a = Math.max(0, low - MARGIN);
    let b = Math.min(last, high + MARGIN);
    if (a <= NEAR_EDGE) a = 0;
    if (last - b <= NEAR_EDGE) b = last;
    return [a, b];
  };
  const [left, right] = side(Math.min(...xs), Math.max(...xs), width - 1);
  const [top, bottom] = side(Math.min(...ys), Math.max(...ys), height - 1);
  return { left, top, right, bottom };
}

export class ProblemSession extends EventTarget {
  readonly problem: SgfProblem;
  /** The player's tries, as a game: what the workspace's goban and panels show. */
  readonly tries: GameSession;
  readonly region: Region;
  #log: ProblemTry[];
  #hint = false;

  constructor(problem: SgfProblem, saved?: SavedProblem) {
    super();
    this.problem = problem;
    this.tries = saved ? GameSession.restore(saved.tries) : new GameSession(startNode(problem));
    this.#log = saved ? [...saved.log] : [];
    this.region = problemRegion(problem);
  }

  /** A problem session saved by `toJSON`, on its problem. What can't be read is a RangeError saying why. */
  static restore(problem: SgfProblem, saved: unknown): ProblemSession {
    const { tries, log } = (saved ?? {}) as Record<string, unknown>;
    const entry = (t: unknown) => {
      const { moves, outcome, hint } = (t ?? {}) as Record<string, unknown>;
      return Array.isArray(moves) && ['solved', 'failed', 'shown'].includes(outcome as string) && typeof hint === 'boolean';
    };
    if (!Array.isArray(log) || !log.every(entry)) throw new RangeError('A saved problem has a log of tries');
    return new ProblemSession(problem, { tries: GameSession.restore(tries).toJSON(), log: log as ProblemTry[] });
  }

  toJSON(): SavedProblem {
    return { tries: this.tries.toJSON(), log: this.#log };
  }

  get log(): readonly ProblemTry[] {
    return this.#log;
  }

  /** Whether the file's answers are judged: it has answers, and they can be read. */
  get judged(): boolean {
    return this.problem.answers === 'right-word' || this.problem.answers === 'correct-comment';
  }

  /** The moves from the start to a node of the tries. */
  #moves(id: number): ProblemTry['moves'] {
    const out: { colour: Color; at: Point | 'pass' }[] = [];
    for (const n of this.tries.index.path(id)) {
      const m = this.tries.move(n);
      if (m) out.push({ colour: m.color, at: m.move });
    }
    return out;
  }

  /** The answer node a node of the tries is at: null at the start, undefined when off the file's answers. */
  #answerAt(id: number): ProblemNode | null | undefined {
    let nodes = this.problem.next;
    let at: ProblemNode | null = null;
    for (const m of this.#moves(id)) {
      const found = nodes.find((n) => n.move && n.move.colour === m.colour && same(n.move.at, m.at));
      if (!found) return undefined;
      at = found;
      nodes = found.next;
    }
    return at;
  }

  /** The state at a node of the tries (the node shown by default). */
  state(id: number = this.tries.current): ProblemState {
    if (!this.judged) return { status: 'free', offFile: false };
    const at = this.#answerAt(id);
    if (at === undefined) return { status: 'failed', comment: NO_ANSWER, offFile: true };
    if (at === null) return { status: 'solving', offFile: false };
    const comment = at.comment !== undefined ? { comment: at.comment } : {};
    if (at.solves) return { status: 'solved', ...comment, offFile: false };
    if (!at.next.some((n) => n.move)) return { status: 'failed', ...comment, offFile: false };
    return { status: 'solving', ...comment, offFile: false };
  }

  /**
   * The player's move at the node shown, then the file's replies until the line needs the player again or ends. A move
   * the rules refuse isn't played, and nor is one where the line shown has ended.
   */
  play(at: Point | 'pass'): ProblemPlay {
    const status = this.state().status;
    if (status === 'solved' || status === 'failed') return { ok: false, reason: 'ended' };
    const played = this.tries.play(at as Move);
    if (!played.ok) return { ok: false, reason: played.reason };
    if (!this.judged) return { ok: true, state: this.state() };
    const solver = this.tries.move()!.color;
    for (;;) {
      const node = this.#answerAt(this.tries.current);
      if (!node || node.solves) break;
      const reply = node.next.find((n) => n.move);
      if (!reply || reply.move!.colour === solver) break;
      const r = this.tries.play(reply.move!.at as Move);
      if (!r.ok) break;
    }
    const state = this.state();
    if (state.status === 'solved' || state.status === 'failed') this.#record(state.status);
    return { ok: true, state };
  }

  #record(outcome: ProblemTry['outcome']): void {
    this.#log = [...this.#log, { moves: this.#moves(this.tries.current), outcome, hint: this.#hint }];
    this.#hint = false;
    this.dispatchEvent(new Event('log'));
  }

  /** Shows the start, for a new try. */
  tryAgain(): void {
    this.#hint = false;
    this.tries.toStart();
  }

  /**
   * The area around a right first move (the first in the file's order), a point each side, on the board; undefined if
   * the file has none. Taking it is noted in the try's log entry.
   */
  hint(): Region | undefined {
    if (!this.judged) return undefined;
    const right = this.problem.next.find((n) => n.mark === 'right' && n.move && n.move.at !== 'pass');
    if (!right) return undefined;
    this.#hint = true;
    const { x, y } = right.move!.at as Point;
    const { width, height } = this.problem.size;
    return { left: Math.max(0, x - 1), top: Math.max(0, y - 1), right: Math.min(width - 1, x + 1), bottom: Math.min(height - 1, y + 1) };
  }

  /**
   * Plays out a right line, the first in the file's order at each step, from the node shown if a right answer can still
   * be reached from it, or else from the start; it is shown, and logged. False if the file has no right answer.
   */
  solution(): boolean {
    if (!this.judged) return false;
    let at = this.#answerAt(this.tries.current);
    if (at === undefined || (at !== null && at.mark !== 'right')) {
      this.tries.toStart();
      at = null;
    }
    let nodes = at ? at.next : this.problem.next;
    if (at?.solves) return true;
    for (;;) {
      const next = nodes.find((n) => n.mark === 'right' && n.move);
      if (!next) return false;
      if (!this.tries.play(next.move!.at as Move).ok) return false;
      if (next.solves) break;
      nodes = next.next;
    }
    this.#record('shown');
    return true;
  }
}
