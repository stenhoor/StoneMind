/**
 * The lane layout for drawing a tree (Interface Design, "Game tree"): each node is drawn in the column of its depth and
 * in a lane. The main line runs along the top, in lane 0. A line's first children stay in its lane; each variation
 * starts a new lane below the node it branches from, reached by a connector: a line straight down from that node, then a
 * short diagonal to the variation's first node. Lanes are chosen so no line, connector or node crosses another.
 *
 * Grid cells, as the placement keeps them: a line holds its lane from its first node's column to its last; a connector
 * holds its parent's column in every lane its vertical part passes (from just below the parent to just above the
 * variation's lane). Siblings share their parent's vertical. The diagonal runs between cells and crosses nothing,
 * since all diagonals run the same way.
 *
 * Placement is greedy: each variation takes the highest lane where its line and connector fit. The order makes that
 * always possible:
 * - Along a line, the variations of later nodes are placed before those of earlier ones, so an earlier variation's
 *   connector, which passes down its parent's column, never meets what later variations hold, which all lies to its
 *   right. Each variation's own variations are placed before the line goes on to earlier nodes.
 * - A node's variations are placed in order, each below the one before, so they read top to bottom in their order.
 * `crossings` counts any variation that couldn't be placed without crossing (none, if the reasoning above holds; the
 * tests check it on random trees); such a variation is still given a lane.
 */
import type { TreeIndex } from './tree.js';

export interface LaneLayout {
  /** Each node's lane, by id (0 is the top). A node's column is its depth. */
  readonly lane: readonly number[];
  /** How many lanes the drawing uses. */
  readonly lanes: number;
  /** How many columns it uses: the deepest node's depth plus one. */
  readonly columns: number;
  /** Variations that couldn't be placed without crossing (0 expected). */
  readonly crossings: number;
}

// Cells a lane holds: disjoint intervals of columns, sorted, each with its owner: -1 for a line, or the parent whose
// connector passes there (which that parent's other variations may share).
interface Span {
  start: number;
  end: number;
  owner: number;
}

class Grid {
  private readonly lanes: Span[][] = [];

  private spans(lane: number): Span[] {
    while (this.lanes.length <= lane) this.lanes.push([]);
    return this.lanes[lane]!;
  }

  /** The first span in a lane that ends at or after `column`, by binary search. */
  private firstFrom(spans: Span[], column: number): number {
    let lo = 0;
    let hi = spans.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (spans[mid]!.end < column) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  /** Whether a lane's columns start..end are free, or held only by `shared` (a parent's connector). */
  free(lane: number, start: number, end: number, shared = -2): boolean {
    const spans = this.spans(lane);
    for (let i = this.firstFrom(spans, start); i < spans.length && spans[i]!.start <= end; i++) {
      if (spans[i]!.owner !== shared) return false;
    }
    return true;
  }

  /** Holds a lane's columns start..end for `owner`; cells it already holds for the same owner are left as they are. */
  hold(lane: number, start: number, end: number, owner: number): void {
    const spans = this.spans(lane);
    const i = this.firstFrom(spans, start);
    const at = spans[i];
    if (at && at.start <= start && at.end >= end && at.owner === owner) return;
    spans.splice(i, 0, { start, end, owner });
  }
}

/** Lays a tree out in lanes. Iterative, so deep trees don't overflow the stack. */
export function laneLayout<T>(tree: TreeIndex<T>): LaneLayout {
  const lane: number[] = new Array<number>(tree.size).fill(-1);
  const grid = new Grid();
  let lanes = 1;
  let columns = 0;
  let crossings = 0;

  const holdLine = (start: number, onLane: number): number[] => {
    const nodes = tree.line(start);
    for (const n of nodes) lane[n] = onLane;
    const first = tree.depth(start);
    const last = first + nodes.length - 1;
    grid.hold(onLane, first, last, -1);
    columns = Math.max(columns, last + 1);
    lanes = Math.max(lanes, onLane + 1);
    return nodes;
  };

  /** Places a variation `child` of `parent`, in a lane below `below` (the parent's, or the previous variation's). */
  const place = (child: number, parent: number, below: number): number[] => {
    const column = tree.depth(parent);
    const top = lane[parent]!;
    const last = tree.depth(tree.lineEnd(child));
    let chosen = -1;
    // Go down from just below the parent: each lane passed is one the connector's vertical crosses at `column`.
    for (let b = top + 1; ; b++) {
      if (b - 1 > top && !grid.free(b - 1, column, column, parent)) break;
      if (b > below && grid.free(b, column + 1, last)) {
        chosen = b;
        break;
      }
    }
    if (chosen < 0) {
      crossings++;
      chosen = below + 1;
      while (!grid.free(chosen, column + 1, last)) chosen++;
    }
    for (let l = top + 1; l < chosen; l++) grid.hold(l, column, column, parent);
    return holdLine(child, chosen);
  };

  // Each line being worked through: its nodes, the node whose variations come next (from the last back to the first),
  // and the next of that node's children to place (from 1: the first child is the line itself).
  const stack: Array<{ nodes: number[]; at: number; next: number }> = [];
  const main = holdLine(tree.root, 0);
  stack.push({ nodes: main, at: main.length - 1, next: 1 });
  while (stack.length > 0) {
    const frame = stack[stack.length - 1]!;
    if (frame.at < 0) {
      stack.pop();
      continue;
    }
    const node = frame.nodes[frame.at]!;
    const kids = tree.children(node);
    if (frame.next >= kids.length) {
      frame.at--;
      frame.next = 1;
      continue;
    }
    const k = frame.next++;
    const below = k === 1 ? lane[node]! : lane[kids[k - 1]!]!;
    const nodes = place(kids[k]!, node, below);
    stack.push({ nodes, at: nodes.length - 1, next: 1 });
  }
  return { lane, lanes, columns, crossings };
}
