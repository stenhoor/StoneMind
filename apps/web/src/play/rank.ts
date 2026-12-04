// A game against "a player of rank R": the engine's human network gives the moves a player of that rank would likely
// play, and the engine's move is drawn from them as KataGo's GTP draws it with the settings of its own example,
// `cpp/configs/gtp_human5k_example.cfg` (KataGo 1.18, used as a reference; Milestone 7, step 8).
//
// The engine contract has no `genmove`, so the draw is rebuilt here from the analysis reply, step by step as KataGo's
// `Search::getChosenMoveLoc` makes it:
// 1. the play-selection values of the moves searched (the reply's `playSelectionValue`; the analysis engine scales them
//    so the largest is at least 1, which changes nothing below, as only their proportions count);
// 2. every other legal move the root allows joins them with a value of 0 (`getPlaySelectionValues`, with direct policy
//    moves allowed, as GTP calls it): where the position is symmetric, only one of each set of mirror-image moves;
// 3. the human policy is averaged in (`humanSLChosenMoveProp` 1: it replaces the values), each move's weighted by its
//    utility (`humanSLChosenMovePiklLambda`), with the pass keeping the share the search gave it
//    (`humanSLChosenMoveIgnorePass`);
// 4. a temperature that falls as the game goes on (`interpolateEarly`) dampens the unlikely moves
//    (`chooseIndexWithTemperature`), and a move is drawn in proportion.
//
// KataGo's example also waits before it answers (`delayMoveScale`, `delayMoveMax`), so its moves take a human time; Play
// answers when the search ends (docs/OPEN-QUESTIONS.md, 66 and 67).
import type { Board, Color, Move, Point } from '@stonemind/goban';
import type { History } from '@stonemind/history';
import type { AnalysisResponse } from '@stonemind/engine';
import { EngineReplyError, type EngineChoice, locationOf, moveOf } from './engine.js';
import type { ResignSettings } from './resign.js';

/** The ranks the human network knows, weakest first: 20 kyu to 9 dan. */
export const RANKS: readonly string[] = [
  ...Array.from({ length: 20 }, (_, i) => `${20 - i}k`),
  ...Array.from({ length: 9 }, (_, i) => `${i + 1}d`),
];

/**
 * The two families of rank profiles (the owner's decision, 2026-12-02): `rank` plays the openings of 2020, `preaz` those
 * of 2016, before AlphaZero changed them, as KataGo's example uses.
 */
export type RankFamily = 'rank' | 'preaz';
export const RANK_FAMILIES: readonly RankFamily[] = ['rank', 'preaz'];

/** KataGo's `humanSLProfile` for a family and rank: "rank_5k", "preaz_3d". */
export function rankProfile(family: RankFamily, rank: string): string {
  return `${family}_${rank}`;
}

/** A profile's family and rank, or undefined if it isn't one of Play's. */
export function readRankProfile(profile: unknown): { family: RankFamily; rank: string } | undefined {
  const m = typeof profile === 'string' ? /^(rank|preaz)_(\d+[kd])$/.exec(profile) : null;
  if (!m || !RANKS.includes(m[2]!)) return undefined;
  return { family: m[1] as RankFamily, rank: m[2]! };
}

/** A rank in words: "5 kyu", "3 dan". */
export function rankText(rank: string): string {
  return `${rank.slice(0, -1)} ${rank.endsWith('k') ? 'kyu' : 'dan'}`;
}

/** A profile in words: "a 5 kyu player", "a 3 dan player (2016 openings)". */
export function profileText(profile: string): string {
  const read = readRankProfile(profile);
  if (!read) return profile;
  return `a ${rankText(read.rank)} player${read.family === 'preaz' ? ' (2016 openings)' : ''}`;
}

/** The visits KataGo's example searches for each move. */
export const RANK_VISITS = 40;

/**
 * The search settings of KataGo's example, as overrides of a query. `ignorePreRootHistory` is the example's too: the
 * analysis engine otherwise hides the moves before the position from the networks, and a player answers the last move.
 * The settings of the draw itself (`humanSLChosenMove*`, `chosenMoveTemperature*`) aren't sent: the draw is made here.
 */
export const RANK_SETTINGS: Readonly<Record<string, unknown>> = Object.freeze({
  humanSLRootExploreProbWeightless: 0,
  humanSLRootExploreProbWeightful: 0,
  humanSLPlaExploreProbWeightless: 0,
  humanSLPlaExploreProbWeightful: 0,
  humanSLOppExploreProbWeightless: 0,
  humanSLOppExploreProbWeightful: 0,
  humanSLCpuctExploration: 0.5,
  humanSLCpuctPermanent: 0.2,
  chosenMoveSubtract: 0,
  chosenMovePrune: 0,
  rootNumSymmetriesToSample: 2,
  useLcbForSelection: false,
  winLossUtilityFactor: 1,
  staticScoreUtilityFactor: 0.3,
  dynamicScoreUtilityFactor: 0,
  useUncertainty: false,
  subtreeValueBiasFactor: 0,
  useNoisePruning: false,
  ignorePreRootHistory: false,
});

/** The draw's settings in KataGo's example. */
export const RANK_DRAW = Object.freeze({
  /** `humanSLChosenMoveProp`: how much of the draw is the human policy. */
  humanProp: 1,
  /** `humanSLChosenMoveIgnorePass`: the pass keeps the share the search gave it. */
  ignorePass: true,
  /** `humanSLChosenMovePiklLambda`: a utility difference this large shifts the human policy by a factor of e. */
  piklLambda: 100000000,
  /** `chosenMoveTemperatureEarly`, `chosenMoveTemperature`, `chosenMoveTemperatureHalflife`. */
  temperatureEarly: 0.85,
  temperature: 0.7,
  temperatureHalflife: 80,
  /** `chosenMoveTemperatureOnlyBelowProb`: the temperature dampens only moves less likely than this. */
  onlyBelowProb: 0.01,
});

/** When the engine resigns in KataGo's example: far behind, for a long time, and never early or in a close game. */
export const RANK_RESIGN: ResignSettings = Object.freeze({ threshold: -0.99, turns: 20, minScoreDifference: 40, minMovesPerBoardArea: 0.4 });

const key = (p: Point, width: number) => p.y * width + p.x;

/**
 * The points the root doesn't search because each mirrors another (KataGo's `SymmetryHelpers::markDuplicateMoveLocs`,
 * with root symmetry pruning, which its GTP and analysis engines have on): for each symmetry that leaves the stones as
 * they are, one of each set of mirror-image points is kept. Black keeps the first from the right, top first; White the
 * first from the left, bottom first. With a point banned by ko, no symmetry counts. Gives a flag for each point, row by
 * row from the top.
 */
export function symmetryDuplicates(board: Board, toPlay: Color, koBanned: boolean): Uint8Array {
  const { width, height } = board;
  const dup = new Uint8Array(width * height);
  if (koBanned) return dup;
  // The 8 symmetries: flips of each axis, then a transpose on a square board.
  const image = (p: Point, s: number): Point => {
    let { x, y } = p;
    if (s & 4) [x, y] = [y, x];
    if (s & 2) x = width - 1 - x;
    if (s & 1) y = height - 1 - y;
    return { x, y };
  };
  const valid: number[] = [];
  for (let s = 1; s < (width === height ? 8 : 4); s++) {
    let same = true;
    for (let y = 0; y < height && same; y++) for (let x = 0; x < width && same; x++) same = board.at({ x, y }) === board.at(image({ x, y }, s));
    if (same) valid.push(s);
  }
  if (!valid.length) return dup;
  const visit = (p: Point) => {
    if (dup[key(p, width)]) return;
    for (const s of valid) {
      const q = image(p, s);
      if (q.x !== p.x || q.y !== p.y) dup[key(q, width)] = 1;
    }
  };
  if (toPlay === 'B') for (let x = width - 1; x >= 0; x--) for (let y = 0; y < height; y++) visit({ x, y });
  else for (let x = 0; x < width; x++) for (let y = height - 1; y >= 0; y--) visit({ x, y });
  return dup;
}

/** The moves a draw is made from, and each one's value: the chance of each is in proportion. */
export interface MoveValues {
  readonly moves: readonly Move[];
  readonly values: readonly number[];
}

/**
 * KataGo's `getPlaySelectionValues` for the root as its GTP calls it, from the final reply to a query with
 * `RANK_SETTINGS`, `GAME_SETTINGS` and `includePolicy` (steps 1 to 3 above). The reply's utilities are from White's side
 * (`reportAnalysisWinratesAs: WHITE`).
 */
export function playSelectionValues(response: AnalysisResponse, history: History, draw: typeof RANK_DRAW = RANK_DRAW): MoveValues {
  const { board } = history;
  const { width, height } = board;
  const human = response.humanPolicy;
  if (!human) throw new EngineReplyError(`The engine's reply to ${response.id} has no human policy: its engine needs a human network beside its own`);
  if (human.length !== width * height + 1) throw new EngineReplyError(`The human policy has ${human.length} moves, not ${width * height + 1}`);
  const policyIndex = (m: Move) => (m === 'pass' ? width * height : key(m, width));
  const moveAt = (i: number): Move => (i === width * height ? 'pass' : { x: i % width, y: Math.floor(i / width) });
  const sign = history.toPlay === 'W' ? 1 : -1;

  // 1. The moves searched. A move listed only because it mirrors a searched one isn't a child of the root.
  const moves: Move[] = [];
  const values: number[] = [];
  const utilities: number[] = [];
  const listed = new Set<number>();
  for (const info of response.moveInfos ?? []) {
    if (info.isSymmetryOf !== undefined) continue;
    const move = moveOf(info.move, width, height);
    if (!move) throw new EngineReplyError(`The engine searched "${info.move}", which isn't a move on this board`);
    if (info.playSelectionValue === undefined || info.utility === undefined) {
      throw new EngineReplyError(`The engine's reply to ${response.id} lacks ${info.move}'s play-selection value or utility`);
    }
    moves.push(move);
    values.push(Math.max(0, info.playSelectionValue));
    utilities.push(sign * info.utility);
    listed.add(policyIndex(move));
  }
  const searched = moves.length;
  // With nothing searched (1 visit), the values are the policy's, over the moves the root allows.
  const koBanned = (() => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const why = board.at({ x, y }) ? undefined : history.legality({ x, y });
        if (why === 'ko' || why === 'superko') return true;
      }
    }
    return false;
  })();
  const dup = symmetryDuplicates(board, history.toPlay, koBanned);
  const allowed = (i: number, prob: number): boolean => {
    if (prob < 0) return false;
    const m = moveAt(i);
    if (m !== 'pass' && dup[i]) return false;
    return history.legality(m) === undefined;
  };
  if (!searched) {
    const policy = response.policy;
    if (!policy) throw new EngineReplyError(`The engine searched no move for ${response.id}, and its reply has no policy`);
    policy.forEach((p, i) => {
      if (!allowed(i, p)) return;
      moves.push(moveAt(i));
      values.push(p);
      listed.add(i);
    });
    if (!moves.length) throw new EngineReplyError(`The engine's policy for ${response.id} has no legal move`);
  }
  if (!values.some((v) => v > 0)) throw new EngineReplyError(`The engine's reply to ${response.id} gives no move a chance`);

  // 2. Every other move the root allows, with no value yet.
  if (draw.humanProp > 0) {
    human.forEach((p, i) => {
      if (listed.has(i) || !allowed(i, p)) return;
      moves.push(moveAt(i));
      values.push(0);
    });

    // 3. The human policy, shifted by utility; a move not searched takes the searched moves' average utility.
    let utilityMax = -1e10;
    let utilitySum = 0;
    for (const u of utilities) {
      utilityMax = Math.max(utilityMax, u);
      utilitySum += u;
    }
    const utilityAvg = utilitySum / Math.max(1, utilities.length);
    utilityMax = Math.max(utilityMax, utilityAvg);
    const shifted = moves.map((m, i) => {
      const prob = Math.max(0, human[policyIndex(m)]!);
      return prob * Math.exp(((i < searched ? utilities[i]! : utilityAvg) - utilityMax) / draw.piklLambda);
    });
    const shiftedSum = shifted.reduce((a, b) => a + b, 0);
    if (shiftedSum > 0) {
      for (let i = 0; i < shifted.length; i++) shifted[i] = shifted[i]! / shiftedSum;
      let sum = 0;
      let nonPassSum = 0;
      moves.forEach((m, i) => {
        sum += values[i]!;
        if (m !== 'pass') nonPassSum += values[i]!;
      });
      if (draw.ignorePass) {
        let shiftedNonPassSum = 0;
        moves.forEach((m, i) => {
          if (m !== 'pass') shiftedNonPassSum += shifted[i]!;
        });
        if (shiftedNonPassSum > 0) {
          moves.forEach((m, i) => {
            shifted[i] = m !== 'pass' ? ((shifted[i]! / shiftedNonPassSum) * nonPassSum) / sum : (sum - nonPassSum) / sum;
          });
        }
      }
      for (let i = 0; i < values.length; i++) values[i] = values[i]! + draw.humanProp * (sum * shifted[i]! - values[i]!);
    }
  }
  return { moves, values };
}

/**
 * KataGo's `interpolateEarly` for the draw's temperature: the early temperature at the first move, falling halfway to
 * the later one every `temperatureHalflife` turns on a 19×19 board, and sooner on a smaller one.
 */
export function drawTemperature(turn: number, width: number, height: number, draw: typeof RANK_DRAW = RANK_DRAW): number {
  const halflives = ((turn / draw.temperatureHalflife) * 19) / Math.sqrt(width * height);
  return draw.temperature + (draw.temperatureEarly - draw.temperature) * Math.pow(0.5, halflives);
}

/**
 * KataGo's `chooseIndexWithTemperature`, before its draw: each value as the chance it is drawn with, in proportion. A
 * move whose share of the whole is under `onlyBelowProb` is dampened, by raising how far it is below that to the power
 * 1/temperature; the others stay as they are. With a temperature of almost 0 and nothing kept, only the largest stays.
 */
export function temperedValues(values: readonly number[], temperature: number, onlyBelowProb: number): number[] {
  let max = 0;
  let sum = 0;
  for (const v of values) {
    sum += Math.max(0, v);
    if (v > max) max = v;
  }
  if (!(max > 0)) throw new RangeError('No value is above 0');
  if (temperature <= 1e-4 && onlyBelowProb >= 1) {
    const best = values.indexOf(max);
    return values.map((_, i) => (i === best ? 1 : 0));
  }
  const logMax = Math.log(max);
  const threshold = Math.min(0, Math.log(Math.max(1e-50, onlyBelowProb)) + Math.log(sum) - logMax);
  return values.map((v) => {
    if (v <= 0) return 0;
    const log = Math.log(v) - logMax;
    return Math.exp(log > threshold ? log : (log - threshold) / temperature + threshold);
  });
}

/**
 * KataGo's `Rand::nextUInt` over relative chances: the first index whose running total passes `random() × total`.
 * `random` gives a number from 0 to 1, 1 excluded.
 */
export function drawIndex(chances: readonly number[], random: () => number): number {
  const total = chances.reduce((a, b) => a + b, 0);
  if (!(total > 0) || !Number.isFinite(total)) throw new RangeError('The chances don’t add up to a number above 0');
  const d = random() * total;
  let sum = 0;
  let last = 0;
  for (let i = 0; i < chances.length; i++) {
    sum += chances[i]!;
    if (chances[i]! > 0) last = i;
    if (sum > d) return i;
  }
  return last;
}

/**
 * The engine's move as a player of its rank, from its final reply to the game's query: KataGo's `getChosenMoveLoc` with
 * its example's settings. `random` is the draw's chance (0 to 1, 1 excluded).
 */
export function rankChoice(response: AnalysisResponse, history: History, random: () => number = Math.random): EngineChoice {
  const root = response.rootInfo;
  if (!root) throw new EngineReplyError(`The engine's reply to ${response.id} has no result`);
  const { width, height } = history.board;
  const { moves, values } = playSelectionValues(response, history);
  const temperature = drawTemperature(history.moveNumber, width, height);
  const move = moves[drawIndex(temperedValues(values, temperature, RANK_DRAW.onlyBelowProb), random)]!;
  const illegal = history.legality(move);
  if (illegal) throw new EngineReplyError(`The engine chose ${locationOf(move, height)}, which the rules don't allow here (${illegal})`);
  return { move, whiteWinLoss: 2 * root.winrate - 1, whiteLead: root.scoreLead, visits: root.visits };
}
