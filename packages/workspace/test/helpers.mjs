// Layouts from the design doc's starting presets ("Tiling and layout presets"), as test data. The panel and type names
// are the test's own: the kit gives them no meaning.
import { split, tile } from '../dist/index.js';

/** Review (default): goban left; right: analysis above, game tree and notes side by side below. */
export const review = () =>
  split('s1', 'right', 0.62, tile('t1', ['goban']), split('s2', 'below', 0.5, tile('t2', ['analysis']), split('s3', 'right', 0.5, tile('t3', ['tree']), tile('t4', ['notes']))));

/** Play (default): goban; game panel above, coach and notes as tabs below. */
export const play = () => split('s1', 'right', 0.66, tile('t1', ['goban']), split('s2', 'below', 0.4, tile('t2', ['game']), tile('t3', ['coach', 'notes'])));

/** The edit's layout, failing the test if the edit was refused. */
export function done(edited) {
  if (!edited.ok) throw new Error(`refused: ${edited.reason}`);
  return edited.layout;
}

/** A layout drawn as text: tiles as [panels] with the showing one starred, splits as (first side ratio second). */
export function draw(n) {
  if (n.kind === 'tile') return `${n.id}[${n.panels.map((p) => (p === n.showing ? `*${p}` : p)).join(',')}]`;
  return `(${draw(n.first)} ${n.side === 'right' ? '|' : '/'}${n.ratio} ${draw(n.second)})`;
}
