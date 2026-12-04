// A game between a player and an engine (Milestone 3, step 1), with no page: whose turn it is, the player's moves
// checked by the history kit, the engine's replies, passing, resigning, the end and the count. A game is a value: each
// change gives a new game, so a page can keep the ones before.
//
// - **The end:** two passes in a row, under every rule set (the owner's decision, 2026-11-30; `History`). Under simple
//   ko, also the history kit's other two ends: a pass repeated in the same position (counted), and a position seen a
//   third time (no result).
// - **Resigning:** the player at any time on a game not over; the engine as KataGo's GTP does (`resign.ts`).
// - **The opponent:** KataGo at a strength (the move it ranks first), or a player of a chosen rank (`rank.ts`): a move
//   drawn from those the engine's human network gives a player of that rank.
// - **The count:** with the dead stones the player marks; the engine's ownership suggests them (`deadFromOwnership`).
import { Board, type Color, type Move, type Point } from '@stonemind/goban';
import { History, count, type Count, type HistoryIllegal } from '@stonemind/history';
import { namedRuleSet, type RuleSetId } from '@stonemind/rules';
import type { AnalysisEngine, AnalysisQuery, AnalysisResponse } from '@stonemind/engine';
import { DEAD_STONE_VISITS, deadFromOwnership, engineChoice, positionQuery, type EngineChoice } from './engine.js';
import { handicapPoints } from './handicap.js';
import { RANK_RESIGN, RANK_SETTINGS, RANK_VISITS, rankChoice, readRankProfile } from './rank.js';
import { shouldResign } from './resign.js';

/** A new game's settings. Plain JSON. */
export interface GameSetup {
  readonly width: number;
  readonly height: number;
  /** One of the rules kit's named rule sets. */
  readonly rules: RuleSetId;
  /** White's komi: a whole or half point, as KataGo takes it. */
  readonly komi: number;
  /** Black's handicap stones, in the standard places: 0 for none, or 2 to 9. White moves first in a handicap game. */
  readonly handicap: number;
  /** The player's colour; the engine plays the other. */
  readonly player: Color;
  /** The engine's strength: the visits it searches for each move. Against a rank, KataGo's example's (`RANK_VISITS`). */
  readonly visits: number;
  /**
   * The engine plays as a player of this rank: KataGo's `humanSLProfile`, such as "rank_5k" or "preaz_3d" (`rank.ts`).
   * Its engine needs a human network beside its own. Without it, the engine plays as KataGo.
   */
  readonly profile?: string;
}

/** The strengths a player can choose (the owner's decision, 2026-11-30): visits for each move. */
export const STRENGTHS: readonly number[] = [1, 10, 100, 1000];

/** A game as JSON data (`Game.toJSON`, `Game.restore`). */
export interface SavedGame {
  readonly setup: GameSetup;
  readonly moves: readonly Move[];
  readonly resigned: Color | null;
  readonly engineValues: readonly number[];
}

export type GameOver =
  /** Two passes in a row, or under simple ko a repeated pass: counted. */
  | { readonly reason: 'passes' | 'repeated-pass' }
  | { readonly reason: 'resigned'; readonly by: Color }
  /** Under simple ko, the same position a third time. */
  | { readonly reason: 'no-result' };

export type PlayOutcome = { readonly ok: true; readonly game: Game } | { readonly ok: false; readonly reason: HistoryIllegal | 'over' };

/** The engine's turn: the game after it, and what it did. */
export interface EngineTurn {
  readonly game: Game;
  readonly move: Move | 'resign';
  readonly choice: EngineChoice;
}

const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');

export class Game {
  private constructor(
    readonly setup: GameSetup,
    readonly history: History,
    /** Who resigned, if anyone did. */
    readonly resigned: Color | undefined,
    /** The engine's win/loss value from White's side on each of its turns, for its resignation. */
    readonly engineValues: readonly number[],
  ) {}

  /** A new game. Settings the game can't be played with are a RangeError. */
  static start(setup: GameSetup): Game {
    const { width, height, komi, handicap, visits } = setup;
    const named = namedRuleSet(setup.rules);
    if (!named) throw new RangeError(`"${setup.rules}" isn't a rule set StoneMind knows`);
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || width > 52 || height > 52) {
      throw new RangeError(`A board is 2 to 52 points a side, not ${width}×${height}`);
    }
    if (!Number.isInteger(komi * 2) || Math.abs(komi) > 400) throw new RangeError(`Komi is a whole or half point from -400 to 400, not ${komi}`);
    if (!Number.isInteger(visits) || visits < 1) throw new RangeError(`The engine searches at least 1 visit a move, not ${visits}`);
    if (setup.player !== 'B' && setup.player !== 'W') throw new RangeError(`The player is B or W, not ${String(setup.player)}`);
    if (setup.profile !== undefined && !readRankProfile(setup.profile)) throw new RangeError(`"${String(setup.profile)}" isn't a rank the engine can play as`);
    let board = Board.empty(width, height);
    if (handicap !== 0) board = board.setup({ AB: handicapPoints(width, height, handicap) }).board;
    return new Game(setup, History.start(board, named.rules, handicap ? 'W' : 'B'), undefined, []);
  }

  /** The engine's colour. */
  get engine(): Color {
    return other(this.setup.player);
  }

  get over(): GameOver | undefined {
    if (this.resigned) return { reason: 'resigned', by: this.resigned };
    const end = this.history.end;
    return end ? { reason: end } : undefined;
  }

  /** Whose turn it is, or undefined when the game is over. */
  get turn(): 'player' | 'engine' | undefined {
    if (this.over) return undefined;
    return this.history.toPlay === this.setup.player ? 'player' : 'engine';
  }

  /** The player's move or pass, checked by the history kit. */
  play(move: Move): PlayOutcome {
    if (this.over) return { ok: false, reason: 'over' };
    if (this.turn !== 'player') return { ok: false, reason: 'turn' };
    const played = this.history.play(move);
    if (!played.ok) return { ok: false, reason: played.reason };
    return { ok: true, game: new Game(this.setup, played.history, undefined, this.engineValues) };
  }

  /** The player resigns. */
  resign(): Game {
    if (this.over) throw new Error('The game is over');
    return new Game(this.setup, this.history, this.setup.player, this.engineValues);
  }

  /**
   * The query for the engine's move. Its policy is asked for, for when the engine searches no move (`engineChoice`).
   * Against a rank, the query names the rank and carries the search settings of KataGo's example (`RANK_SETTINGS`); the
   * policy asked for brings the human network's too, which the move is drawn from.
   */
  engineQuery(id: string): AnalysisQuery {
    if (this.turn !== 'engine') throw new Error("It isn't the engine's turn");
    const { rules, komi, visits, profile } = this.setup;
    const query = positionQuery(this.history, { id, rules, komi, maxVisits: profile ? RANK_VISITS : visits, includePolicy: true });
    if (profile) query.overrideSettings = { ...query.overrideSettings, ...RANK_SETTINGS, humanSLProfile: profile };
    return query;
  }

  /**
   * The engine's turn, from its final reply to `engineQuery`: it resigns, or plays its move. Against a rank the move is
   * drawn (`rankChoice`), with `random` as its chance (0 to 1, 1 excluded).
   */
  engineReply(response: AnalysisResponse, random: () => number = Math.random): EngineTurn {
    if (this.turn !== 'engine') throw new Error("It isn't the engine's turn");
    const ranked = this.setup.profile !== undefined;
    const choice = ranked ? rankChoice(response, this.history, random) : engineChoice(response, this.history);
    const values = [...this.engineValues, choice.whiteWinLoss];
    const resigns = shouldResign({
      history: this.history,
      komi: this.setup.komi,
      engine: this.engine,
      whiteWinLoss: values,
      whiteLead: choice.whiteLead,
      ...(ranked ? { settings: RANK_RESIGN } : {}),
    });
    if (resigns) return { game: new Game(this.setup, this.history, this.engine, values), move: 'resign', choice };
    const played = this.history.play(choice.move);
    // engineChoice has checked the move's legality.
    if (!played.ok) throw new Error(`The engine's move is illegal: ${played.reason}`);
    return { game: new Game(this.setup, played.history, undefined, values), move: choice.move, choice };
  }

  /**
   * The query whose ownership suggests the dead stones, for a game ended by passes: the position before the passes
   * that ended it (the same stones), searched with `DEAD_STONE_VISITS`.
   */
  deadStoneQuery(id: string): AnalysisQuery {
    if (!this.counted) throw new Error('Only a game ended by passes is counted');
    let h = this.history;
    while (h.played?.move === 'pass' && h.parent && h.moveNumber > h.origin.moveNumber) h = h.parent;
    const { rules, komi, visits } = this.setup;
    // Against a rank too, this search is KataGo's own: the dead stones are a matter of fact, not of the rank.
    return positionQuery(h, { id, rules, komi, maxVisits: Math.max(DEAD_STONE_VISITS, visits), includeOwnership: true });
  }

  /** The dead stones the engine's reply to `deadStoneQuery` suggests. */
  suggestedDead(response: AnalysisResponse): Point[] {
    if (!response.ownership) throw new Error(`The engine's reply to ${response.id} has no ownership`);
    return deadFromOwnership(this.history.board, response.ownership);
  }

  /** Whether the game ended by passes, so is counted. */
  get counted(): boolean {
    const reason = this.over?.reason;
    return reason === 'passes' || reason === 'repeated-pass';
  }

  /** The count, with the dead stones the player marks. */
  count(dead: readonly Point[] = []): Count {
    if (!this.counted) throw new Error('Only a game ended by passes is counted');
    return count(this.history, { komi: this.setup.komi, dead });
  }

  /** The game as JSON data, for saving it: its setup, its moves, who resigned, and the engine's values. */
  toJSON(): SavedGame {
    return {
      setup: this.setup,
      moves: this.history.line().flatMap((h) => (h.played ? [h.played.move] : [])),
      resigned: this.resigned ?? null,
      engineValues: this.engineValues,
    };
  }

  /**
   * A saved game, played again from its setup through the history kit, so it is exactly the game that was saved. Data
   * that isn't a game, or a move the rules refuse, is a RangeError saying what is wrong.
   */
  static restore(saved: unknown): Game {
    if (typeof saved !== 'object' || saved === null) throw new RangeError('A saved game is an object');
    const { setup, moves, resigned, engineValues } = saved as Record<string, unknown>;
    if (typeof setup !== 'object' || setup === null) throw new RangeError('A saved game has its setup');
    const s = setup as Record<string, unknown>;
    if (!Number.isInteger(s['handicap']) || (s['handicap'] as number) < 0) throw new RangeError('A saved game’s handicap is a whole number');
    let game = Game.start(setup as GameSetup);
    if (!Array.isArray(moves)) throw new RangeError('A saved game’s moves are a list');
    let history = game.history;
    for (const [i, m] of moves.entries()) {
      const move = m === 'pass' ? 'pass' : (m as Point | null);
      if (move !== 'pass' && !(Number.isInteger(move?.x) && Number.isInteger(move?.y))) throw new RangeError(`Move ${i + 1} isn't a point or a pass`);
      const played = history.play(move as Move);
      if (!played.ok) throw new RangeError(`Move ${i + 1} is refused: ${played.reason}`);
      history = played.history;
    }
    if (resigned !== null && resigned !== 'B' && resigned !== 'W') throw new RangeError('Who resigned is B, W or no one');
    if (!Array.isArray(engineValues) || !engineValues.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      throw new RangeError('The engine’s values are a list of numbers');
    }
    game = new Game(game.setup, history, (resigned as Color | null) ?? undefined, engineValues as number[]);
    return game;
  }

  /** The result as SGF writes it ("B+3.5", "W+R", "Draw", "Void"), or undefined while the game goes on. */
  result(dead: readonly Point[] = []): string | undefined {
    const over = this.over;
    if (!over) return undefined;
    if (over.reason === 'resigned') return `${other(over.by)}+R`;
    if (over.reason === 'no-result') return 'Void';
    return this.count(dead).result;
  }
}

/** The final reply to a query: the last one not during the search. Aborting stops the search and throws. */
async function finalReply(engine: AnalysisEngine, query: AnalysisQuery, signal?: AbortSignal): Promise<AnalysisResponse> {
  let final: AnalysisResponse | undefined;
  for await (const r of engine.analyze(query, signal ? { signal } : {})) if (!r.isDuringSearch) final = r;
  signal?.throwIfAborted();
  if (!final) throw new Error(`The engine gave no final reply to ${query.id}`);
  return final;
}

/** Asks the engine for its move and plays it. `random` is the chance in a move drawn against a rank. */
export async function engineTurn(game: Game, engine: AnalysisEngine, id: string, signal?: AbortSignal, random?: () => number): Promise<EngineTurn> {
  return game.engineReply(await finalReply(engine, game.engineQuery(id), signal), random);
}

/** Asks the engine which stones are dead at the end. */
export async function suggestDead(game: Game, engine: AnalysisEngine, id: string, signal?: AbortSignal): Promise<Point[]> {
  return game.suggestedDead(await finalReply(engine, game.deadStoneQuery(id), signal));
}
