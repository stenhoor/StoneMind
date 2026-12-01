// Review's record (Milestone 5, step 2), free of the DOM: a workspace's name for its game, what the panel says about the
// node shown, and the file's text when the game is saved.
//
// - **Which game:** a file can hold several game trees (an SGF collection); Review opens the first, as Files' preview
//   shows it, and saving replaces that one, keeping the others.
// - **Saving writes UTF-8.** The file was read in the character set its `CA[]` names; it is written as UTF-8, so every
//   root that names a character set names UTF-8 then. A root that names none is read as UTF-8 when its bytes are.
import { nameOf } from '@stonemind/files';
import { pointName } from '@stonemind/goban';
import type { GameSession } from '@stonemind/session';
import { gameInfo, parseSgf, writeSgf, type SgfNode } from '@stonemind/sgf';

/** The workspace's name: "Black vs White" from the game's players, or else the file's name without `.sgf`. */
export function reviewName(root: SgfNode, path: string): string {
  const info = gameInfo(root);
  const black = info.PB?.trim();
  const white = info.PW?.trim();
  if (black || white) return `${black || 'Black'} vs ${white || 'White'}`;
  return nameOf(path).replace(/\.sgf$/i, '') || 'Review';
}

/** The file's text with the game reviewed in place of its first game tree; the other trees are kept. */
export function savedText(original: string | null, root: SgfNode): string {
  const trees = original === null ? [] : [...parseSgf(original).trees];
  trees.splice(0, 1, root);
  return writeSgf(trees.map(utf8));
}

/** A root that names a character set names UTF-8. */
function utf8(root: SgfNode): SgfNode {
  if (!root.properties.some((p) => p.id === 'CA')) return root;
  return { ...root, properties: root.properties.map((p) => (p.id === 'CA' ? { id: 'CA', values: ['UTF-8'] } : p)) };
}

/** The lines the game panel shows for the node shown: the move, its variations, and the captures. */
export function nodeText(session: GameSession): { move: string; variations: string; captures: string } {
  const { index, current } = session;
  const history = session.history();
  const played = session.move();
  const who = played?.color === 'B' ? 'Black' : 'White';
  const what = !played ? '' : played.move === 'pass' ? `: ${who} passes` : `: ${who} ${pointName(played.move, session.size.height)}`;
  const move = current === index.root ? 'The start' : `Move ${history.moveNumber}${what}`;
  const siblings = index.variations(current).length;
  const children = index.children(current).length;
  const parts: string[] = [];
  if (siblings > 1) parts.push(`Variation ${index.place(current) + 1} of ${siblings}`);
  if (children > 1) parts.push(`${children} moves to choose from next`);
  const { captures } = history.board;
  return { move, variations: parts.join('. '), captures: `Captured by Black: ${captures.W}, by White: ${captures.B}` };
}

/** The game information the panel lists, as [label, value] pairs. */
export function infoRows(root: SgfNode): [string, string][] {
  const info = gameInfo(root);
  const rows: [string, string | undefined][] = [
    ['Black', [info.PB, info.BR && `(${info.BR})`].filter(Boolean).join(' ')],
    ['White', [info.PW, info.WR && `(${info.WR})`].filter(Boolean).join(' ')],
    ['Result', info.RE?.text],
    ['Date', info.DT],
    ['Komi', info.KM === undefined ? undefined : String(info.KM)],
    ['Handicap', info.HA === undefined ? undefined : String(info.HA)],
    ['Event', info.EV],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}
