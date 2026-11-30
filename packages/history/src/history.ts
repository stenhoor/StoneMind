/**
 * A game's history along one line of play: the positions in order, and the rules that need earlier positions, which
 * one board alone can't judge: whose turn it is, superko, passes and the end of the game, and the button.
 *
 * Histories are immutable. A move gives a new history whose parent is the old one, so the lines of a game tree share
 * their common start.
 *
 * It follows native KataGo's `BoardHistory` (`cpp/game/boardhistory.cpp`, used as a reference) in the main phase of a
 * game:
 * - **Superko** (positional or situational): a move may not recreate a position the history remembers. Positional
 *   superko compares the stones; situational superko compares the stones and whose turn it is. The simple ko point
 *   applies under every ko rule.
 * - **What the history remembers:** every position since the game's start, or since its memory last restarted.
 *   Taking the button restarts it. Under simple ko, so does every pass.
 * - **The end:**
 *   - two passes in a row end the game;
 *   - under simple ko, so does a pass by a player who passed before in the same position with the same player to move;
 *   - under simple ko, a move that brings about the same position, with the same player to move, for the third time
 *     since the last pass ends the game with no result (a long cycle such as triple ko).
 *   A move after the end carries on the game, as in KataGo.
 * - **The button:** under a rule set with the button, the first pass takes it. That pass doesn't count towards the end.
 * - **Territory scoring** also ends at two passes. KataGo plays on instead, in an "encore" it uses to settle dead
 *   stones in self-play; here, the player marks dead stones when counting.
 */
import type { Board, Color, Illegal, Move, Point, PlayResult } from '@stonemind/goban';
import type { RuleSet } from '@stonemind/rules';

export type HistoryIllegal = Illegal | 'superko' | 'turn';

export type GameEnd =
  /** Two passes in a row. */
  | 'passes'
  /** Under simple ko, a pass where the same player passed before, in the same position. */
  | 'repeated-pass'
  /** Under simple ko, the same position, with the same player to move, for the third time: no result. */
  | 'no-result';

export interface Played {
  readonly color: Color;
  readonly move: Move;
}

export type HistoryResult =
  | {
      readonly ok: true;
      readonly history: History;
      readonly captured: readonly Point[];
      readonly suicided: readonly Point[];
    }
  | { readonly ok: false; readonly reason: HistoryIllegal };

// A remembered situation: the stones, and whose turn it is. A linked list, newest first, shared between histories.
interface Situation {
  readonly board: Board;
  readonly toPlay: Color;
  readonly older: Situation | undefined;
}

const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');

// The points holding stones, under a superko rule (simple ko needs none).
function occupiedBy(board: Board, rules: RuleSet): Uint8Array | undefined {
  if (rules.ko === 'simple') return undefined;
  const out = new Uint8Array(board.width * board.height);
  for (let y = 0; y < board.height; y++) for (let x = 0; x < board.width; x++) if (board.at({ x, y })) out[y * board.width + x] = 1;
  return out;
}

export class History {
  readonly rules: RuleSet;
  readonly board: Board;
  /** Whose move it is. */
  readonly toPlay: Color;
  /** The history before the last move or setup, if any. */
  readonly parent: History | undefined;
  /** The move that made this position; undefined at the start and after setup. */
  readonly played: Played | undefined;
  /** Moves (passes included) since the start. */
  readonly moveNumber: number;
  /** Passes in a row that count towards the end (the pass that takes the button doesn't). */
  readonly passes: number;
  /** Who took the button, under a rule set with it. */
  readonly button: Color | undefined;
  /** How the game ended, if this move ended it. */
  readonly end: GameEnd | undefined;
  /**
   * Where this line last started afresh: the start, setup, a change of turn, or a move out of turn (then, the position
   * before that move). Counting finds the handicap from here.
   */
  readonly origin: History;
  // The situations a move may not recreate (superko), or count towards a long cycle (simple ko), newest first.
  private readonly memory: Situation;
  // Under simple ko: the situations in which each player passed.
  private readonly passedIn: Situation | undefined;
  // Under superko: each point that held a stone, or was played, since the history last started afresh. A move that
  // leaves a stone on a point that never held one makes a new position, so needs no search (KataGo's shortcut).
  private readonly occupied: Uint8Array | undefined;

  private constructor(
    fields: Pick<History, 'rules' | 'board' | 'toPlay' | 'parent' | 'played' | 'moveNumber' | 'passes' | 'button' | 'end'> & {
      memory: Situation;
      passedIn: Situation | undefined;
      occupied: Uint8Array | undefined;
      origin: History | undefined;
    },
  ) {
    this.rules = fields.rules;
    this.board = fields.board;
    this.toPlay = fields.toPlay;
    this.parent = fields.parent;
    this.played = fields.played;
    this.moveNumber = fields.moveNumber;
    this.passes = fields.passes;
    this.button = fields.button;
    this.end = fields.end;
    this.memory = fields.memory;
    this.passedIn = fields.passedIn;
    this.occupied = fields.occupied;
    this.origin = fields.origin ?? this;
  }

  /** A history starting from a board (with any setup stones on it), with a player to move. */
  static start(board: Board, rules: RuleSet, toPlay: Color = 'B'): History {
    return new History({
      rules,
      board,
      toPlay,
      parent: undefined,
      played: undefined,
      moveNumber: 0,
      passes: 0,
      button: undefined,
      end: undefined,
      memory: { board, toPlay, older: undefined },
      passedIn: undefined,
      occupied: occupiedBy(board, rules),
      origin: undefined,
    });
  }

  /** The histories from the start to this one. */
  line(): History[] {
    const out: History[] = [];
    for (let h: History | undefined = this; h; h = h.parent) out.push(h);
    return out.reverse();
  }

  private remembers(board: Board, toPlay: Color | undefined, from: Situation | undefined): number {
    let n = 0;
    for (let s = from; s; s = s.older) if ((toPlay === undefined || s.toPlay === toPlay) && s.board.sameStones(board)) n++;
    return n;
  }

  /** Why a move is illegal here, or undefined if it's legal. The colour defaults to the player to move. */
  legality(move: Move, color: Color = this.toPlay): HistoryIllegal | undefined {
    if (color !== this.toPlay) return 'turn';
    const illegal = this.board.legality(color, move, this.rules);
    if (illegal || move === 'pass' || this.rules.ko === 'simple') return illegal;
    // Without multi-stone suicide, a legal move's stone stays; on a point that never held one, the position is new.
    if (!this.rules.multiStoneSuicide && this.occupied && !this.occupied[move.y * this.board.width + move.x]) return undefined;
    const after = this.board.play(color, move, this.rules);
    if (!after.ok) return after.reason;
    const toPlay = this.rules.ko === 'situational' ? other(color) : undefined;
    return this.remembers(after.board, toPlay, this.memory) > 0 ? 'superko' : undefined;
  }

  /** Plays a move by the player to move (or the colour given), giving the new history, or why it's illegal. */
  play(move: Move, color: Color = this.toPlay): HistoryResult {
    const illegal = this.legality(move, color);
    if (illegal) return { ok: false, reason: illegal };
    return this.next(this.board.play(color, move, this.rules), color, move);
  }

  /**
   * Plays a move as engines replay a game's record (KataGo's tolerant replay): ko and superko are ignored and a group's
   * suicide is allowed, whatever the rules. Only a move off the board, on an occupied point, or a single stone's
   * suicide is refused. A move out of turn first starts the history afresh from this position, with that player to
   * move: its memory, passes and button, as KataGo does.
   */
  playTolerant(move: Move, color: Color = this.toPlay): HistoryResult {
    const from = color === this.toPlay ? this : this.restart(this.board.withoutKo(), color);
    return from.next(from.board.playTolerant(color, move), color, move, this);
  }

  /**
   * Places setup stones (SGF `AB`, `AW`, `AE`), and optionally changes whose turn it is (SGF `PL`). The history starts
   * afresh from the new position, as KataGo does with setup in a record. Also returns the stones removed for having no
   * liberty.
   */
  setup(stones: Parameters<Board['setup']>[0], toPlay: Color = this.toPlay): { history: History; removed: Point[] } {
    const { board, removed } = this.board.setup(stones);
    const history = this.restart(board, toPlay);
    return { history: new History({ ...history.fields(), parent: this, played: undefined, moveNumber: this.moveNumber, origin: undefined }), removed };
  }

  private fields() {
    return {
      rules: this.rules,
      board: this.board,
      toPlay: this.toPlay,
      parent: this.parent,
      played: this.played,
      moveNumber: this.moveNumber,
      passes: this.passes,
      button: this.button,
      end: this.end,
      memory: this.memory,
      passedIn: this.passedIn,
      occupied: this.occupied,
      origin: this.origin as History | undefined,
    };
  }

  // This position with a fresh memory, passes and button; its parent and move stay this history's.
  private restart(board: Board, toPlay: Color): History {
    return new History({
      ...this.fields(),
      board,
      toPlay,
      passes: 0,
      button: undefined,
      end: undefined,
      memory: { board, toPlay, older: undefined },
      passedIn: undefined,
      occupied: occupiedBy(board, this.rules),
      origin: undefined,
    });
  }

  private next(result: PlayResult, color: Color, move: Move, parent: History = this): HistoryResult {
    if (!result.ok) return { ok: false, reason: result.reason };
    const board = result.board;
    const toPlay = other(color);
    const simple = this.rules.ko === 'simple';
    let passes = 0;
    let button = this.button;
    let memory: Situation | undefined = this.memory;
    let passedIn = this.passedIn;
    let end: GameEnd | undefined;
    if (move === 'pass') {
      if (this.rules.button && button === undefined) {
        // Taking the button: it doesn't count towards the end, and the history's memory starts afresh.
        button = color;
        memory = undefined;
        passedIn = undefined;
      } else {
        passes = this.passes + 1;
        if (simple) {
          if (this.remembers(this.board, color, passedIn) > 0) end = 'repeated-pass';
          passedIn = { board: this.board, toPlay: color, older: passedIn };
          memory = undefined;
        }
        if (passes >= 2) end = 'passes';
      }
    }
    memory = { board, toPlay, older: memory };
    if (move !== 'pass' && simple && this.remembers(board, toPlay, memory) >= 3) end = 'no-result';
    let occupied = this.occupied;
    if (occupied && move !== 'pass' && !occupied[move.y * board.width + move.x]) {
      occupied = occupied.slice();
      occupied[move.y * board.width + move.x] = 1;
    }
    const history = new History({
      rules: this.rules,
      board,
      toPlay,
      parent,
      played: { color, move },
      moveNumber: parent.moveNumber + 1,
      passes,
      button,
      end,
      memory,
      passedIn,
      occupied,
      origin: this.origin,
    });
    return { ok: true, history, captured: result.captured, suicided: result.suicided };
  }
}
