// What the Play app says and suggests, free of the DOM: a new game's defaults, results and counts in words, refused
// moves, and the record's file name.
import type { Count, HistoryIllegal } from '@stonemind/history';
import { namedRuleSet, type RuleSetId } from '@stonemind/rules';

export const BOARD_SIZES: readonly number[] = [9, 13, 19];

/** Komi for a new game: the rule set's own, or half a point with a handicap. */
export function defaultKomi(rules: RuleSetId, handicap: number): number {
  return handicap ? 0.5 : (namedRuleSet(rules)?.komi ?? 7.5);
}

/** A strength in words: "1 visit a move", "1,000 visits a move". */
export function strengthText(visits: number): string {
  return `${visits.toLocaleString('en')} ${visits === 1 ? 'visit' : 'visits'} a move`;
}

const COLOUR = { B: 'Black', W: 'White' } as const;

/** A result as SGF writes it, in words: "Black wins by 3.5 points", "White wins by resignation", "A draw". */
export function resultText(result: string): string {
  if (result === 'Draw') return 'A draw';
  if (result === 'Void') return 'No result: the same position came round a third time';
  const m = /^([BW])\+(.+)$/.exec(result);
  if (!m) return result;
  const winner = COLOUR[m[1] as 'B' | 'W'];
  if (m[2] === 'R') return `${winner} wins by resignation`;
  const points = Number(m[2]);
  return `${winner} wins by ${m[2]} ${points === 1 ? 'point' : 'points'}`;
}

/** Why a move was refused, in words. */
export function refusedText(reason: HistoryIllegal | 'over'): string {
  switch (reason) {
    case 'occupied':
      return 'There is already a stone there.';
    case 'ko':
      return 'That retakes the ko at once: play elsewhere first.';
    case 'superko':
      return 'That would repeat an earlier position, which these rules don’t allow.';
    case 'suicide':
      return 'That stone would have no liberties.';
    case 'off-board':
      return 'That point is off the board.';
    case 'turn':
      return 'It isn’t your turn.';
    case 'over':
      return 'The game is over.';
  }
}

const n = (x: number) => x.toLocaleString('en');
const count = (x: number, word: string) => `${n(x)} ${word}${x === 1 ? '' : 's'}`;

/** The count in lines: each player's points and what they are made of, then what White adds. */
export function countLines(c: Count): string[] {
  const parts = (p: 'B' | 'W') =>
    c.scoring === 'area'
      ? `${count(c.stones[p], 'stone')} and ${n(c.territory[p])} territory`
      : `${n(c.territory[p])} territory and ${count(c.prisoners[p], 'prisoner')}`;
  const lines = [`Black: ${count(c.points.B, 'point')} (${parts('B')})`, `White: ${count(c.points.W, 'point')} (${parts('W')})`, `Komi: ${n(c.komi)} to White`];
  if (c.handicapBonus) lines.push(`Handicap bonus: ${n(c.handicapBonus)} to White`);
  if (c.button) lines.push(`Button: half a point to ${c.button > 0 ? 'White' : 'Black'}`);
  if (c.taxNotApplied) lines.push('These rules count seki differently, which this count doesn’t do yet.');
  return lines;
}

const pad = (x: number) => String(x).padStart(2, '0');

/** A date as FF[4] writes it, in the player's own time zone: YYYY-MM-DD. */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The record's file name, from when the game started: "Play 2026-11-30 14.05.sgf". */
export function recordName(d: Date): string {
  return `Play ${isoDate(d)} ${pad(d.getHours())}.${pad(d.getMinutes())}.sgf`;
}

/** A name not yet taken: the name, or with " (2)", " (3)" and so on before its extension. */
export function freeName(name: string, taken: (candidate: string) => boolean): string {
  if (!taken(name)) return name;
  const dot = name.lastIndexOf('.');
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let i = 2; ; i++) if (!taken(`${stem} (${i})${ext}`)) return `${stem} (${i})${ext}`;
}
