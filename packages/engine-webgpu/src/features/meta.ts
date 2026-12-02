// The human network's metadata input: a profile name (KataGo's humanSLProfile) becomes the 192 numbers the network's
// metadata encoder reads, as KataGo's SGFMetadata::getProfile and fillMetadataRow make them
// (cpp/neuralnet/sgfmetadata.cpp, v1.18.2, MIT, © David J Wu).
import type { Player } from '../reference/postprocess.js';

export const METADATA_INPUT_NUM_CHANNELS = 192;

/** The game sources KataGo's metadata knows (SGFMetadata::SOURCE_*). Profiles use only KGS, GoGoD and Go4Go. */
const SOURCE_KGS = 2;
const SOURCE_GOGOD = 5;
const SOURCE_GO4GO = 6;

/** A date as KataGo's SimpleDate holds it. */
interface SimpleDate {
  year: number;
  month: number;
  day: number;
}

/**
 * The parts of KataGo's SGFMetadata a profile sets. Ranks are inverse: 1 is 9d, 9 is 1d, 10 is 1k, 29 is 20k.
 * Fields a profile never sets (unranked players, unknown ranks, an unrated game, time controls other than
 * byo-yomi and unknown) are left out, and their inputs stay 0.
 */
export interface HumanProfile {
  /** The name it was made from. */
  name: string;
  inverseBRank: number;
  inverseWRank: number;
  /** True for the rank profiles, whose games' ratedness is unknown (input 0.5); pro profiles leave it 0. */
  gameRatednessIsUnknown: boolean;
  /** Byo-yomi time (the rank profiles: 20 minutes and 5 × 30 seconds), or unknown (the pro profiles). */
  timeControl: 'byo-yomi' | 'unknown';
  mainTimeSeconds: number;
  periodTimeSeconds: number;
  byoYomiPeriods: number;
  gameDate: SimpleDate;
  source: number;
}

/** A profile name KataGo doesn't know, with KataGo's message. */
export class HumanProfileError extends Error {
  constructor(name: string) {
    super(`Unknown human SL network profile: ${name}`);
    this.name = 'HumanProfileError';
  }
}

/** KataGo's getInverseRank: 9d is 1, 1d is 9, 1k is 10, 20k is 29; anything else -1. */
function inverseRank(rank: string): number {
  const m = /^([1-9]|1[0-9]|20)([kd])$/.exec(rank);
  if (!m) return -1;
  const n = Number(m[1]);
  if (m[2] === 'd') return n <= 9 ? 10 - n : -1;
  return 9 + n;
}

function rankProfile(name: string, inverseBRank: number, inverseWRank: number, preAZ: boolean): HumanProfile {
  return {
    name,
    inverseBRank,
    inverseWRank,
    gameRatednessIsUnknown: true,
    timeControl: 'byo-yomi',
    mainTimeSeconds: 1200,
    periodTimeSeconds: 30,
    byoYomiPeriods: 5,
    gameDate: preAZ ? { year: 2016, month: 9, day: 1 } : { year: 2020, month: 3, day: 1 },
    source: SOURCE_KGS,
  };
}

function proProfile(name: string, year: number, source: number): HumanProfile {
  return {
    name,
    inverseBRank: 1,
    inverseWRank: 1,
    gameRatednessIsUnknown: false,
    timeControl: 'unknown',
    mainTimeSeconds: 0,
    periodTimeSeconds: 0,
    byoYomiPeriods: 0,
    gameDate: { year, month: 6, day: 1 },
    source,
  };
}

/** KataGo's Global::tryStringToInt: whitespace trimmed, then the whole string an optional sign and digits, within an int. */
function toInt(text: string): number | null {
  const s = text.replace(/^[ \t\r\n\v\f]+|[ \t\r\n\v\f]+$/g, '');
  if (!/^[+-]?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n >= -2147483648 && n <= 2147483647 ? n : null;
}

/**
 * KataGo's SGFMetadata::getProfile. Returns null for the names that leave the profile unset ("", "_" and `""`, the
 * two quote characters).
 * - `rank_<r>` and `preaz_<r>`, r from 20k to 9d: players of that rank, modern (2020) or pre-AlphaZero (2016) openings;
 * - `rank_<b>_<w>` and `preaz_<b>_<w>`: Black and White of different ranks;
 * - `proyear_<y>`, y from 1800 to 2023: professionals of that year (GoGoD's games to 2020, Go4Go's after).
 * @throws HumanProfileError for any other name.
 */
export function parseHumanProfile(name: string): HumanProfile | null {
  if (name === '' || name === '_' || name === '""') return null;
  if (name.startsWith('proyear_')) {
    const year = toInt(name.slice('proyear_'.length));
    if (year !== null && year >= 1800 && year <= 2020) return proProfile(name, year, SOURCE_GOGOD);
    if (year !== null && year >= 2021 && year <= 2023) return proProfile(name, year, SOURCE_GO4GO);
  }
  const prefix = name.startsWith('rank_') ? 'rank_' : name.startsWith('preaz_') ? 'preaz_' : null;
  if (prefix) {
    const ranks = name.slice(prefix.length);
    const preAZ = prefix === 'preaz_';
    const one = inverseRank(ranks);
    if (one !== -1) return rankProfile(name, one, one, preAZ);
    // KataGo's Global::split on '_': exactly two pieces.
    const pieces = ranks.split('_');
    if (pieces.length === 2) {
      const b = inverseRank(pieces[0]!);
      const w = inverseRank(pieces[1]!);
      if (b !== -1 && w !== -1) return rankProfile(name, b, w, preAZ);
    }
  }
  throw new HumanProfileError(name);
}

/** Days from 1970-01-01 to the date, as KataGo's SimpleDate::numDaysAfter counts them (the Gregorian calendar). */
function daysSinceEpoch(d: SimpleDate): number {
  return Math.round(Date.UTC(d.year, d.month - 1, d.day) / 86400000);
}

const f = Math.fround;

/**
 * KataGo's SGFMetadata::fillMetadataRow: the 192 inputs for a profile, for the player to move, on a board of
 * `boardArea` points. Each value is computed in double precision and rounded to float32, as KataGo's are.
 */
export function fillMetadataRow(profile: HumanProfile, nextPlayer: Player, boardArea: number): Float32Array {
  const row = new Float32Array(METADATA_INPUT_NUM_CHANNELS);
  // Both players are human, ranked and of known rank in every profile: inputs 2 to 5 stay 0.
  row[0] = 1;
  row[1] = 1;
  const plaRank = nextPlayer === 'W' ? profile.inverseWRank : profile.inverseBRank;
  const oppRank = nextPlayer === 'W' ? profile.inverseBRank : profile.inverseWRank;
  const RANK_START = 6;
  const RANK_LEN = 34;
  for (let i = 0; i < Math.min(plaRank, RANK_LEN); i++) row[RANK_START + i] = 1;
  for (let i = 0; i < Math.min(oppRank, RANK_LEN); i++) row[RANK_START + RANK_LEN + i] = 1;
  row[74] = profile.gameRatednessIsUnknown ? 0.5 : 0;
  row[75] = profile.timeControl === 'unknown' ? 1 : 0;
  row[79] = profile.timeControl === 'byo-yomi' ? 1 : 0;
  const mainTime = Math.min(Math.max(profile.mainTimeSeconds, 0), 3 * 86400);
  const periodTime = Math.min(Math.max(profile.periodTimeSeconds, 0), 86400);
  row[82] = f(0.4 * (Math.log(mainTime + 60) - 6.5));
  row[83] = f(0.3 * (Math.log(periodTime + 1) - 3));
  const periods = Math.min(Math.max(profile.byoYomiPeriods, 0), 50);
  row[84] = f(0.5 * (Math.log(periods + 2) - 1.5));
  // Canadian moves: 0 in every profile.
  row[85] = f(0.25 * (Math.log(2) - 1.5));
  row[86] = f(0.5 * Math.log(boardArea / 361));
  const days = daysSinceEpoch(profile.gameDate);
  const DATE_START = 87;
  const DATE_LEN = 32;
  // Periods from a week (KataGo is curious about a day-of-the-week effect) up by a constant factor.
  let period = 7;
  const factor = Math.pow(80000, 1 / (DATE_LEN - 1));
  const twoPi = 6.283185307179586;
  for (let i = 0; i < DATE_LEN; i++) {
    const revolutions = days / period;
    row[DATE_START + i * 2] = f(Math.cos(revolutions * twoPi));
    row[DATE_START + i * 2 + 1] = f(Math.sin(revolutions * twoPi));
    period *= factor;
  }
  row[151 + profile.source] = 1;
  return row;
}
