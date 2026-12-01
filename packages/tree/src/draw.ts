/**
 * Where the game tree's drawing puts things (Interface Design, "Game tree"), free of the DOM: each node at the centre of
 * its cell (its column is its depth, its row its lane), and the lines between them.
 *
 * - A line's next node is joined to the node before it by a straight line along their lane.
 * - A variation is joined to the node it branches from by a line straight down that node's column to the lane above
 *   the variation's, then a short diagonal to the variation's first node. A variation in the lane just below goes
 *   straight down the diagonal. Variations of one node share the vertical part.
 */
import type { LaneLayout } from './layout.js';
import type { TreeIndex } from './tree.js';

/** The size of a cell, in CSS pixels. */
export interface TreeCell {
  readonly width: number;
  readonly height: number;
}

/** The standard cell: room for a node of 22 pixels with a three-digit number, and the ring around it. */
export const TREE_CELL: TreeCell = { width: 34, height: 34 };

export interface TreePoint {
  readonly x: number;
  readonly y: number;
}

/** A join between a node and its parent, as an SVG path's data. */
export interface TreeEdge {
  readonly from: number;
  readonly to: number;
  readonly d: string;
}

export interface TreeDrawing {
  readonly width: number;
  readonly height: number;
  /** Each node's centre, by id. */
  readonly at: readonly TreePoint[];
  /** The joins, one for each node but the root, in id order. */
  readonly edges: readonly TreeEdge[];
}

/** Where each node and join of a laid-out tree is drawn. */
export function treeDrawing<T>(tree: TreeIndex<T>, layout: LaneLayout, cell: TreeCell = TREE_CELL): TreeDrawing {
  const x = (column: number) => column * cell.width + cell.width / 2;
  const y = (lane: number) => lane * cell.height + cell.height / 2;
  const at: TreePoint[] = [];
  for (let id = 0; id < tree.size; id++) at.push({ x: x(tree.depth(id)), y: y(layout.lane[id]!) });
  const edges: TreeEdge[] = [];
  for (let id = 1; id < tree.size; id++) {
    const parent = tree.parent(id)!;
    const p = at[parent]!;
    const c = at[id]!;
    const lane = layout.lane[id]!;
    const parentLane = layout.lane[parent]!;
    let d: string;
    if (lane === parentLane) d = `M${p.x} ${p.y}H${c.x}`;
    else if (lane === parentLane + 1) d = `M${p.x} ${p.y}L${c.x} ${c.y}`;
    else d = `M${p.x} ${p.y}V${y(lane - 1)}L${c.x} ${c.y}`;
    edges.push({ from: parent, to: id, d });
  }
  return { width: layout.columns * cell.width, height: layout.lanes * cell.height, at, edges };
}

/**
 * How far to scroll so a point is in view with a margin, the least move that does it: the new scroll position, or the
 * same one if it is in view already. Along one axis.
 */
export function scrollToShow(scroll: number, view: number, point: number, margin: number): number {
  if (point - margin < scroll) return Math.max(0, point - margin);
  if (point + margin > scroll + view) return point + margin - view;
  return scroll;
}
