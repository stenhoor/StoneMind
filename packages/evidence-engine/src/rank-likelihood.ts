// The rank likelihood source (ontology plan, 6.5 and D12; build plan, Milestone 7, step 10): for each move of a game
// and each rank, how likely a player of that rank is to play that move, P(move | position, rank). The ontology's
// update for game moves reads it as L(r) = ε + (1 − ε) · P(move | position, rank r).
//
// The source here asks an engine that speaks KataGo's Analysis Engine protocol and runs KataGo's human network
// (b18c384nbt-humanv0) beside its own: the browser engine, or native KataGo through the bridge. The same queries work
// on both. As decided for Milestone 7 (2026-12-02), it uses KataGo's protocol as it is: one query for each rank
// profile, each asking for every turn, with `maxVisits: 1` (no search: only the networks' own outputs are read).
import type { AnalysisEngine, AnalysisQuery, AnalysisResponse, Location, Move, Player } from '@stonemind/engine';

/** KataGo's rank profiles of modern games, weakest first: `rank_20k` to `rank_9d`. */
export const RANK_PROFILES: readonly string[] = [
  ...Array.from({ length: 20 }, (_, i) => `rank_${20 - i}k`),
  ...Array.from({ length: 9 }, (_, i) => `rank_${i + 1}d`),
];

/** A game whose moves are asked about, as KataGo's analysis protocol gives a position. */
export interface RankedGame {
  readonly rules: AnalysisQuery['rules'];
  /** Without it, KataGo uses its default for the rules. */
  readonly komi?: number;
  readonly boardXSize: number;
  readonly boardYSize: number;
  /** Stones on the board before the first move (handicap stones, a set-up position). */
  readonly initialStones?: readonly Move[];
  /** Who moves first; KataGo works it out from the moves without it. */
  readonly initialPlayer?: Player;
  /** The game's moves, in order. */
  readonly moves: readonly Move[];
}

/** The likelihoods of a game's moves, by turn and by rank profile. */
export interface RankLikelihoods {
  /** The rank profiles, in the order of each row's numbers. */
  readonly profiles: readonly string[];
  /** The turns asked about: turn t is the game's move `moves[t]`, played from the position after t moves. */
  readonly turns: readonly number[];
  /**
   * `likelihoods[i][p]` is P(the move of `turns[i]` | the position before it, `profiles[p]`), from 0 to 1. A move the
   * engine's rules don't allow there has 0.
   */
  readonly likelihoods: readonly (readonly number[])[];
}

export interface LikelihoodOptions {
  /** The turns to ask about; every move of the game without it. */
  readonly turns?: readonly number[];
  /** Stops the work; the promise then rejects with the signal's reason. */
  readonly signal?: AbortSignal;
}

/** Where rank likelihoods come from. */
export interface RankLikelihoodSource {
  /** The rank profiles it gives likelihoods for. */
  readonly profiles: readonly string[];
  /** The likelihood of each move asked about, for each profile. */
  likelihoods(game: RankedGame, options?: LikelihoodOptions): Promise<RankLikelihoods>;
}

/** The source couldn't give likelihoods: the engine has no human network, refused a query, or gave less than asked. */
export class RankLikelihoodError extends Error {
  override name = 'RankLikelihoodError';
}

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';

/**
 * A location's place in KataGo's policy: row by row from the top, the pass last. Undefined if it isn't a location on
 * the board ("Q16", two letters on a wide board, "(x,y)" from the top left, or "pass").
 */
export function policyIndex(location: Location, width: number, height: number): number | undefined {
  const s = location.trim();
  if (/^pass$/i.test(s)) return width * height;
  let x: number;
  let y: number;
  const explicit = /^\((\d+),(\d+)\)$/.exec(s);
  const named = /^([A-HJ-Z])([A-HJ-Z])?(\d+)$/i.exec(s);
  if (explicit) [x, y] = [Number(explicit[1]), Number(explicit[2])];
  else if (named) {
    const first = LETTERS.indexOf(named[1]!.toUpperCase());
    x = named[2] ? (first + 1) * 25 + LETTERS.indexOf(named[2].toUpperCase()) : first;
    y = height - Number(named[3]);
  } else return undefined;
  if (x < 0 || y < 0 || x >= width || y >= height) return undefined;
  return y * width + x;
}

/**
 * The query for one profile: every turn asked about, the networks' outputs only (`maxVisits: 1`), with the policy. The
 * networks see the moves before each position (`ignorePreRootHistory: false`), as KataGo's documentation says to ask
 * for a rank's moves: players answer the last move, and the analysis engine otherwise hides it.
 */
export function rankQuery(game: RankedGame, profile: string, turns: readonly number[], id: string): AnalysisQuery {
  const query: AnalysisQuery = {
    id,
    moves: [...game.moves],
    rules: game.rules,
    boardXSize: game.boardXSize,
    boardYSize: game.boardYSize,
    analyzeTurns: [...turns],
    maxVisits: 1,
    includePolicy: true,
    overrideSettings: { humanSLProfile: profile, ignorePreRootHistory: false },
  };
  if (game.komi !== undefined) query.komi = game.komi;
  if (game.initialStones?.length) query.initialStones = [...game.initialStones];
  if (game.initialPlayer) query.initialPlayer = game.initialPlayer;
  return query;
}

export interface EngineSourceOptions {
  /** The profiles to ask for; `RANK_PROFILES` without it. */
  readonly profiles?: readonly string[];
  /** The start of its queries' ids, to tell them from others on a shared engine; "rank-likelihood" without it. */
  readonly idPrefix?: string;
}

let sources = 0;

/**
 * A rank likelihood source on an engine with KataGo's human network beside its own. Each call sends one query for each
 * profile, all at once, so an engine that evaluates waiting positions together (the browser engine does) can.
 */
export function engineRankLikelihoodSource(engine: AnalysisEngine, options: EngineSourceOptions = {}): RankLikelihoodSource {
  const profiles = [...(options.profiles ?? RANK_PROFILES)];
  const prefix = `${options.idPrefix ?? 'rank-likelihood'}-${++sources}`;
  let calls = 0;
  return {
    profiles,
    async likelihoods(game, { turns: asked, signal } = {}) {
      const { boardXSize: width, boardYSize: height, moves } = game;
      const turns = [...(asked ?? moves.keys())];
      const index: number[] = [];
      for (const t of turns) {
        const move = Number.isInteger(t) ? moves[t] : undefined;
        if (!move) throw new RangeError(`Turn ${t} isn't a move of the game (it has ${moves.length})`);
        const i = policyIndex(move[1], width, height);
        if (i === undefined) throw new RangeError(`Move ${t + 1}, "${move[1]}", isn't a move on a ${width}×${height} board`);
        index.push(i);
      }
      signal?.throwIfAborted();
      const call = ++calls;
      const likelihoods = turns.map(() => new Array<number>(profiles.length).fill(Number.NaN));
      if (!turns.length) return { profiles, turns, likelihoods };
      const place = new Map(turns.map((t, i) => [t, i]));
      // One of them failing stops the others.
      const stop = new AbortController();
      const stopAll = () => stop.abort();
      signal?.addEventListener('abort', stopAll, { once: true });
      const one = async (profile: string, p: number): Promise<void> => {
        const query = rankQuery(game, profile, turns, `${prefix}-${call}-${profile}`);
        for await (const r of engine.analyze(query, { signal: stop.signal })) {
          if (r.isDuringSearch) continue;
          const i = place.get(r.turnNumber);
          if (i === undefined) continue;
          if (r.noResults) continue;
          likelihoods[i]![p] = readLikelihood(r, index[i]!, width * height + 1, profile);
        }
      };
      try {
        await Promise.all(profiles.map((profile, p) => one(profile, p)));
      } catch (e) {
        stop.abort();
        signal?.throwIfAborted();
        if (e instanceof RankLikelihoodError) throw e;
        throw new RankLikelihoodError(`The engine couldn't give rank likelihoods: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
      } finally {
        signal?.removeEventListener('abort', stopAll);
      }
      signal?.throwIfAborted();
      for (const [i, row] of likelihoods.entries()) {
        const p = row.findIndex((v) => Number.isNaN(v));
        if (p >= 0) throw new RankLikelihoodError(`The engine gave no result for turn ${turns[i]} with ${profiles[p]}`);
      }
      return { profiles, turns, likelihoods };
    },
  };
}

/** The played move's likelihood from a turn's final result. */
function readLikelihood(r: AnalysisResponse, index: number, size: number, profile: string): number {
  const policy = r.humanPolicy;
  if (!policy) {
    throw new RankLikelihoodError(`The engine's result for ${profile} has no human policy: it needs KataGo's human network beside its own`);
  }
  if (policy.length !== size) throw new RankLikelihoodError(`The human policy has ${policy.length} moves, not ${size}`);
  // KataGo marks a move its rules don't allow with -1.
  return Math.max(0, policy[index]!);
}
