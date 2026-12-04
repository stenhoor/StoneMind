// A game as SGF (FF[4]), written with the SGF kit, so Files shows it as a game and the SGF kit reads it back as the same
// game. The root gives the game's information and the handicap stones; each move is a node of its own.
//
// - **`RU`** is the rule set's KataGo name (such as `japanese` or `chinese-ogs`), which the rules kit and KataGo both
//   read back as the same rule set.
// - **`BR`, `WR`:** the engine's rank, when it plays as a player of one; its name (`PB`, `PW`) says so in words too.
// - **`RE`** is given once the game is over: counted with the dead stones the player marked, `B+R` or `W+R` after a
//   resignation, or `Void` for no result.
import type { Point } from '@stonemind/goban';
import { namedRuleSet } from '@stonemind/rules';
import type { GameSession } from '@stonemind/session';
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
  /** The players' ranks, as `BR` and `WR`, such as "5k": the engine's, when it plays as a player of a rank. */
  readonly blackRank?: string;
  readonly whiteRank?: string;
}

const prop = (id: string, ...values: string[]): SgfProperty => ({ id, values });

/**
 * Brings a game session up to date with the game by adding to it, never taking anything away. The root's game
 * information is set from the record (the result once there is one); each of the game's moves not yet in the session
 * is played along the game's own line, first among its siblings, so the game stays the main line. Comments,
 * variations and anything else added to the session stay. A move the session refuses is an Error: the session and
 * the game read the same rules, so it would be a fault.
 */
export function followGame(session: GameSession, game: Game, info: RecordInfo): void {
  const tree = gameTree(game, info);
  const root = session.index.root;
  for (const p of tree.properties) session.setProperty(root, p.id, p.values);
  if (!tree.properties.some((p) => p.id === 'RE')) session.setProperty(root, 'RE', null);
  // The route to the game's last move in the session: ids change with each move added, routes don't.
  const route: number[] = [];
  let at = root;
  for (const h of game.history.line()) {
    if (!h.played) continue;
    const { color, move } = h.played;
    let child = session.childWith(color, move, at);
    if (child === undefined) {
      const toPlay = session.history(at).toPlay;
      const played = toPlay === color ? session.play(move, { at, first: true }) : ({ ok: false, reason: 'turn' } as const);
      if (!played.ok) throw new Error(`Move ${h.moveNumber} of the game can’t be added to its session (${played.reason})`);
      child = session.childWith(color, move, session.index.follow(route)!);
    }
    route.push(session.index.place(child!));
    at = child!;
  }
}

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
  root.push(prop('PB', encodeText(info.black)));
  if (info.blackRank) root.push(prop('BR', encodeText(info.blackRank)));
  root.push(prop('PW', encodeText(info.white)));
  if (info.whiteRank) root.push(prop('WR', encodeText(info.whiteRank)));
  root.push(prop('DT', encodeText(info.date)));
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
