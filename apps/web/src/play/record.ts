// A game as SGF (FF[4]), written with the SGF kit, so Files shows it as a game and the SGF kit reads it back as the same
// game. The root gives the game's information and the handicap stones; each move is a node of its own.
//
// - **`RU`** is the rule set's KataGo name (such as `japanese` or `chinese-ogs`), which the rules kit and KataGo both
//   read back as the same rule set.
// - **`RE`** is given once the game is over: counted with the dead stones the player marked, `B+R` or `W+R` after a
//   resignation, or `Void` for no result.
import type { Point } from '@stonemind/goban';
import { namedRuleSet } from '@stonemind/rules';
import { encodePoint, encodeText, writeSgf, type SgfNode, type SgfProperty } from '@stonemind/sgf';
import type { Game } from './game.js';

export interface RecordInfo {
  /** The players' names, as `PB` and `PW`. */
  readonly black: string;
  readonly white: string;
  /** When the game was played, as FF[4] writes it: YYYY-MM-DD. */
  readonly date: string;
  /** The dead stones the player marked, for the result of a counted game. */
  readonly dead?: readonly Point[];
  /** The application, as `AP` gives it: name and version. */
  readonly application?: string;
}

const prop = (id: string, ...values: string[]): SgfProperty => ({ id, values });

/** The game as SGF text. */
export function gameRecord(game: Game, info: RecordInfo): string {
  return writeSgf([gameTree(game, info)]);
}

/** The game as an SGF game tree: its root, then one node for each move, in one line (the game session takes it). */
export function gameTree(game: Game, info: RecordInfo): SgfNode {
  const { width, height, komi, handicap } = game.setup;
  const start = game.history.origin.board;
  const root: SgfProperty[] = [
    prop('FF', '4'),
    prop('GM', '1'),
    prop('CA', 'UTF-8'),
    prop('AP', encodeText(info.application ?? 'StoneMind')),
    prop('SZ', width === height ? String(width) : `${width}:${height}`),
    prop('RU', namedRuleSet(game.setup.rules)!.katago),
    prop('KM', String(komi)),
  ];
  if (handicap) root.push(prop('HA', String(handicap)));
  root.push(prop('PB', encodeText(info.black)), prop('PW', encodeText(info.white)), prop('DT', encodeText(info.date)));
  const result = game.result(info.dead);
  if (result) root.push(prop('RE', result));
  const black: string[] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (start.at({ x, y }) === 'B') black.push(encodePoint({ x, y }));
  if (black.length) root.push(prop('AB', ...black));
  if (game.history.origin.toPlay === 'W') root.push(prop('PL', 'W'));
  // The moves, last first, then each node holds the next.
  const moves = game.history.line().flatMap((h) => (h.played ? [h.played] : []));
  let node: SgfNode | undefined;
  for (const { color, move } of moves.reverse()) {
    node = { properties: [prop(color, move === 'pass' ? '' : encodePoint(move))], children: node ? [node] : [] };
  }
  return { properties: root, children: node ? [node] : [] };
}
