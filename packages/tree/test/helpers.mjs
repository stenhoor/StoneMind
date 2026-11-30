// Test helpers: hand-built trees, the shape of an SGF file's game trees, random trees, and a geometric check that a lane
// layout draws nothing across anything else.
import { readFileSync } from 'node:fs';

/** A node named `name` with these children. */
export const t = (name, ...children) => ({ name, children });

/**
 * The game trees in an SGF file, as their shape only (nodes with children, each named by its order in the file). Enough
 * for these tests; the SGF kit reads files properly. Values are skipped, escapes included.
 */
export function sgfShape(file) {
  const text = readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'latin1');
  const roots = [];
  const open = [];
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '[') {
      for (i++; text[i] !== ']'; i++) if (text[i] === '\\') i++;
    } else if (c === '(') {
      open.push({ last: undefined, parent: open.at(-1)?.last });
    } else if (c === ')') {
      open.pop();
    } else if (c === ';') {
      const top = open.at(-1);
      const node = t(count++);
      (top.last ?? top.parent)?.children.push(node) ?? roots.push(node);
      top.last = node;
    }
  }
  return roots;
}

/** A deterministic random number generator (mulberry32). */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A random tree of `size` nodes, shaped like a reviewed game: mostly long lines (a new node usually continues the last
 * one), with variations branching from anywhere, some of them long.
 */
export function randomTree(size, rand, branching = 0.15) {
  const root = t(0);
  const nodes = [root];
  let last = root;
  for (let i = 1; i < size; i++) {
    const parent = rand() < branching ? nodes[Math.floor(rand() * nodes.length)] : last;
    const node = t(i);
    parent.children.push(node);
    nodes.push(node);
    last = rand() < 0.1 ? nodes[Math.floor(rand() * nodes.length)] : node;
  }
  return root;
}

/**
 * Draws a layout on a half-step grid and returns every place where two things meet that shouldn't: two nodes, a node and
 * an edge that doesn't end there, or two edges that don't share a parent or an end node. Edges: a first child's
 * horizontal from its parent; a variation's vertical down its parent's column (shared by its siblings), then its
 * diagonal to its first node. Independent of how the layout placed things.
 */
export function collisions(tree, layout) {
  const at = new Map();
  const mark = (x, y, item) => {
    const key = `${x},${y}`;
    let list = at.get(key);
    if (!list) at.set(key, (list = []));
    list.push(item);
  };
  const point = (id) => [tree.depth(id), layout.lane[id]];
  for (let id = 0; id < tree.size; id++) {
    const [x, y] = point(id);
    mark(x, y, { node: id });
    const parent = tree.parent(id);
    if (parent === undefined) continue;
    const [px, py] = point(parent);
    const edge = { parent, child: id };
    if (tree.place(id) === 0) {
      if (y !== py || x !== px + 1) throw new Error(`first child ${id} isn't beside its parent`);
      for (let s = 0; s <= 2; s++) mark(px + s / 2, py, edge);
    } else {
      if (y <= py || x !== px + 1) throw new Error(`variation ${id} isn't below and right of its parent`);
      for (let v = 2 * py; v <= 2 * (y - 1); v++) mark(px, v / 2, edge);
      for (let s = 0; s <= 2; s++) mark(px + s / 2, y - 1 + s / 2, edge);
    }
  }
  const bad = [];
  const ends = (e) => [e.parent, e.child];
  for (const [key, items] of at) {
    const nodes = items.filter((i) => 'node' in i).map((i) => i.node);
    const edges = items.filter((i) => 'parent' in i);
    if (nodes.length > 1) bad.push(`${key}: nodes ${nodes}`);
    for (const e of edges) {
      if (nodes.length === 1 && !ends(e).includes(nodes[0])) bad.push(`${key}: node ${nodes[0]} on edge ${e.parent}->${e.child}`);
    }
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        const a = edges[i];
        const b = edges[j];
        const shareEnd = nodes.length === 1 && ends(a).includes(nodes[0]) && ends(b).includes(nodes[0]);
        if (a.parent !== b.parent && !shareEnd) bad.push(`${key}: edges ${a.parent}->${a.child} and ${b.parent}->${b.child}`);
      }
    }
  }
  return bad;
}
