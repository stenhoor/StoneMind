/**
 * Navigation over any tree whose nodes list their children (such as the SGF kit's game trees), without copying it: an
 * index numbers the nodes in preorder (the root is 0) and keeps each one's parent, depth and place among its siblings.
 * It holds no Go knowledge.
 *
 * Words, as for a game tree: a node's first child continues its line; its other children are variations. The main line
 * runs from the root through first children. A node's variations are its siblings, in order.
 *
 * Building and every step are iterative, so deep trees (long games) don't overflow the stack. The index reflects the
 * tree as it was when built; after the tree changes, build a new one.
 */

export type ChildrenOf<T> = (node: T) => readonly T[];

const childrenField = <T>(node: T): readonly T[] => (node as { readonly children: readonly T[] }).children;

export class TreeIndex<T> {
  /** The nodes, in preorder: a node's id is its place here. */
  private readonly nodes: T[] = [];
  private readonly ids = new Map<T, number>();
  private readonly parents: number[] = [];
  private readonly depths: number[] = [];
  private readonly places: number[] = [];
  private readonly kids: number[][] = [];

  /** Indexes the tree under `root`. `children` defaults to each node's `children` array. */
  constructor(root: T, children: ChildrenOf<T> = childrenField) {
    // Preorder: a stack of nodes still to visit, with their parent and place.
    const stack: Array<{ node: T; parent: number; place: number }> = [{ node: root, parent: -1, place: 0 }];
    while (stack.length > 0) {
      const { node, parent, place } = stack.pop()!;
      if (this.ids.has(node)) throw new Error('The same node appears twice in the tree');
      const id = this.nodes.length;
      this.nodes.push(node);
      this.ids.set(node, id);
      this.parents.push(parent);
      this.depths.push(parent < 0 ? 0 : this.depths[parent]! + 1);
      this.places.push(place);
      this.kids.push([]);
      if (parent >= 0) this.kids[parent]!.push(id);
      const list = children(node);
      for (let i = list.length - 1; i >= 0; i--) stack.push({ node: list[i]!, parent: id, place: i });
    }
  }

  /** How many nodes the tree has. */
  get size(): number {
    return this.nodes.length;
  }

  /** The root's id. */
  readonly root = 0;

  private check(id: number): number {
    if (!Number.isInteger(id) || id < 0 || id >= this.nodes.length) throw new RangeError(`No node ${id}`);
    return id;
  }

  /** The node with this id. */
  node(id: number): T {
    return this.nodes[this.check(id)]!;
  }

  /** A node's id, or undefined if it isn't in the tree. */
  id(node: T): number | undefined {
    return this.ids.get(node);
  }

  /** The parent's id, or undefined for the root. */
  parent(id: number): number | undefined {
    const p = this.parents[this.check(id)]!;
    return p < 0 ? undefined : p;
  }

  /** The children's ids, in order: the first continues the line, the rest are variations. */
  children(id: number): readonly number[] {
    return this.kids[this.check(id)]!;
  }

  /** How many steps from the root (the root is 0); in a game tree, the column it's drawn in. */
  depth(id: number): number {
    return this.depths[this.check(id)]!;
  }

  /** The node's place among its siblings (0 for a first child and for the root). */
  place(id: number): number {
    return this.places[this.check(id)]!;
  }

  /** The node's siblings, itself included, in order (just the root, for the root). */
  variations(id: number): readonly number[] {
    const p = this.parent(id);
    return p === undefined ? [id] : this.kids[p]!;
  }

  /** The next variation (the next sibling), or undefined if this is the last. */
  nextVariation(id: number): number | undefined {
    return this.variations(id)[this.place(id) + 1];
  }

  /** The previous variation (the previous sibling), or undefined if this is the first. */
  previousVariation(id: number): number | undefined {
    const place = this.place(id);
    return place === 0 ? undefined : this.variations(id)[place - 1];
  }

  /** The line from a node (the root by default) to its end, through first children: the main line, from the root. */
  line(from: number = this.root): number[] {
    const out = [this.check(from)];
    for (let next = this.kids[from]![0]; next !== undefined; next = this.kids[next]![0]) out.push(next);
    return out;
  }

  /** The last node of the line through a node (following first children). */
  lineEnd(id: number): number {
    let n = this.check(id);
    for (let next = this.kids[n]![0]; next !== undefined; next = this.kids[n]![0]) n = next;
    return n;
  }

  /** Whether a node is on the main line: it and every node above it are first children. */
  onMainLine(id: number): boolean {
    for (let n: number = this.check(id); n > 0; n = this.parents[n]!) if (this.places[n] !== 0) return false;
    return true;
  }

  /** The path from the root to a node, both included. */
  path(id: number): number[] {
    const out: number[] = [];
    for (let n = this.check(id); n >= 0; n = this.parents[n]!) out.push(n);
    return out.reverse();
  }

  /** The route to a node: the place taken at each step from the root (empty for the root); `follow` reverses it. */
  route(id: number): number[] {
    return this.path(id).slice(1).map((n) => this.places[n]!);
  }

  /** The node reached from the root by taking these places in turn, or undefined if one doesn't exist. */
  follow(places: readonly number[]): number | undefined {
    let n = 0;
    for (const p of places) {
      const next = this.kids[n]![p];
      if (next === undefined) return undefined;
      n = next;
    }
    return n;
  }
}
