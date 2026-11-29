/**
 * A game's information as plain values: the properties Files shows (PB, BR, PW, WR, RE, DT, TM, OT, RU, KM, HA, EV, PC),
 * read from one node (the root, or in a merged collection the node where a game's information is). Text values are
 * decoded as SimpleText and trimmed; an empty one is left out. `RU[]` is mapped by the rules kit.
 */
import { rulesFromSgf, type SgfRulesResult } from '@stonemind/rules';
import { propertyValue, propertyValues, type SgfNode } from './tree.js';
import { decodeNumber, decodeReal, decodeSimpleText } from './values.js';

/** `RE[]`, read as FF[4] writes it: "B+3.5", "W+R", "B+Resign", "W+T", "B+F", "0", "Draw", "Void", "?". */
export interface SgfResult {
  /** The value as text. */
  readonly text: string;
  /** Undefined when the value isn't one of FF[4]'s forms. */
  readonly outcome?: 'B' | 'W' | 'draw' | 'void' | 'unknown';
  /** How the game was won, when the value says (FF[4] allows "B+" alone). */
  readonly by?: 'score' | 'resign' | 'time' | 'forfeit';
  /** The winning margin, when won on score. */
  readonly margin?: number;
}

export function parseResult(text: string): SgfResult {
  const t = text.trim();
  if (/^(0|draw)$/i.test(t)) return { text, outcome: 'draw' };
  if (/^void$/i.test(t)) return { text, outcome: 'void' };
  if (t === '?') return { text, outcome: 'unknown' };
  const m = /^([BW])\+(.*)$/i.exec(t);
  if (!m) return { text };
  const outcome = m[1]!.toUpperCase() as 'B' | 'W';
  const rest = m[2]!.trim();
  if (rest === '') return { text, outcome };
  if (/^(r|resign)$/i.test(rest)) return { text, outcome, by: 'resign' };
  if (/^(t|time)$/i.test(rest)) return { text, outcome, by: 'time' };
  if (/^(f|forfeit)$/i.test(rest)) return { text, outcome, by: 'forfeit' };
  const margin = decodeReal(rest);
  return margin === undefined ? { text } : { text, outcome, by: 'score', margin };
}

export interface SgfGameInfo {
  readonly PB?: string;
  readonly BR?: string;
  readonly PW?: string;
  readonly WR?: string;
  readonly RE?: SgfResult;
  /** As written: FF[4]'s form is YYYY-MM-DD, with partial and several dates allowed. */
  readonly DT?: string;
  /** The time limit, in seconds. */
  readonly TM?: number;
  readonly OT?: string;
  /** `RU[]` as written; `rules` is what it maps to. */
  readonly RU?: string;
  readonly KM?: number;
  readonly HA?: number;
  readonly EV?: string;
  readonly PC?: string;
  /** The rule set, from `RU[]` and the file's source (`AP[]`, `PC[]`); Japanese when the file gives none. */
  readonly rules: SgfRulesResult;
  /** Properties present whose values aren't of their type (a `KM[]` that isn't a number, say). Their values stay in the tree. */
  readonly unreadable: readonly string[];
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** The game information one node gives. */
export function gameInfo(node: SgfNode): SgfGameInfo {
  const text = (id: string): string | undefined => {
    const held = propertyValue(node, id);
    if (held === undefined) return undefined;
    const value = decodeSimpleText(held).trim();
    return value === '' ? undefined : value;
  };
  const unreadable: string[] = [];
  const number = (id: string, decode: (held: string) => number | undefined): number | undefined => {
    const value = text(id);
    if (value === undefined) return undefined;
    const n = decode(value);
    if (n === undefined) unreadable.push(id);
    return n;
  };
  const RU = text('RU');
  const PC = text('PC');
  const AP = propertyValues(node, 'AP').map((v) => decodeSimpleText(v).trim());
  const info: Mutable<SgfGameInfo> = { rules: rulesFromSgf({ RU, AP, PC }), unreadable };
  for (const id of ['PB', 'BR', 'PW', 'WR', 'DT', 'OT', 'EV'] as const) {
    const value = text(id);
    if (value !== undefined) info[id] = value;
  }
  if (PC !== undefined) info.PC = PC;
  if (RU !== undefined) info.RU = RU;
  const RE = text('RE');
  if (RE !== undefined) info.RE = parseResult(RE);
  const TM = number('TM', decodeReal);
  if (TM !== undefined) info.TM = TM;
  const KM = number('KM', decodeReal);
  if (KM !== undefined) info.KM = KM;
  const HA = number('HA', decodeNumber);
  if (HA !== undefined) info.HA = HA;
  return info;
}
