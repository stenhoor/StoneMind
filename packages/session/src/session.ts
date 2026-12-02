/**
 * A game session (design doc, Components): one per workspace, shared by its goban and its panels. It holds an SGF game
 * tree and the node shown, and gives the position there; it moves through the tree, and edits it. Panels listen for
 * its events and act through it. It has no DOM.
 *
 * - **The tree** is the SGF kit's plain JSON. An edit gives a new tree: the edited node and each node above it are
 *   copied, the rest are shared. Ids are the tree kit's index into the current tree, so they hold until the next
 *   `tree` event.
 * - **Positions** come from the history kit, each node read after its parent's history (`readSgfNode`), and kept for
 *   the nodes already read. Reading is tolerant, as for a record: what can't be played is left out, with a warning.
 * - **The rules** are the root's `RU`, through the rules kit; rules it doesn't know are read as Japanese, and
 *   `assumedRules` says so (as Files' preview does).
 * - **Events:** `current` when a different node is shown; `tree` when the tree changes (an edit or a new tree);
 *   `edited` when whether there are unsaved edits changes; `hold` when `holdAnalysis` changes.
 * - **A copy kept in step** with another session takes its state with `adopt` (a panel in a tab of its own).
 */
import type { Color, Move } from '@stonemind/goban';
import { readSgfNode, sgfStart, type History, type HistoryIllegal, type SgfNodeRead } from '@stonemind/history';
import { namedRuleSet, type RuleSet } from '@stonemind/rules';
import {
  decodeMove,
  decodeText,
  encodePoint,
  encodeText,
  gameInfo,
  parseSgf,
  propertyValue,
  writeSgf,
  type BoardSize,
  type SgfNode,
  type SgfProperty,
} from '@stonemind/sgf';
import { TreeIndex } from '@stonemind/tree';

/** A session as JSON, for keeping between visits (`toJSON`, `GameSession.restore`). */
export interface SavedSession {
  /** The game tree, as SGF text. */
  readonly sgf: string;
  /** The node shown, as its route: the child taken at each step from the root. */
  readonly route: readonly number[];
  /** Whether the tree has edits not yet saved to its file. */
  readonly edited: boolean;
}

export interface SessionOptions {
  /** The node to show, by route; the root if absent, or if the tree has no such node. */
  readonly route?: readonly number[];
  readonly edited?: boolean;
}

export interface PlayOptions {
  /** The node to play at: the node shown by default. The move is shown only if this is the node shown. */
  readonly at?: number;
  /** A new node goes first among its siblings (the line it continues), not last (a new variation). */
  readonly first?: boolean;
}

export type SessionPlay =
  /** The move was played: `added` if it made a new node, not if the node shown already had it as a child. */
  | { readonly ok: true; readonly added: boolean }
  | { readonly ok: false; readonly reason: HistoryIllegal };

/** The properties a position depends on: changing one makes every position below it be read again. */
const POSITION = new Set(['SZ', 'RU', 'B', 'W', 'AB', 'AW', 'AE', 'PL']);

const sameMove = (a: Move, b: Move): boolean =>
  a === 'pass' || b === 'pass' ? a === b : a.x === b.x && a.y === b.y;

export class GameSession extends EventTarget {
  #root: SgfNode;
  #index: TreeIndex<SgfNode>;
  #current: number;
  #edited: boolean;
  #rules!: RuleSet;
  #assumedRules!: boolean;
  #start!: SgfNodeRead;
  #reads = new WeakMap<SgfNode, SgfNodeRead>();
  #hold = false;
  /** The SGF text last written, and the tree it is of. */
  #written: { root: SgfNode; sgf: string } | null = null;

  /** A session on a game tree (such as the SGF kit's `parseSgf(text).trees[0]`). */
  constructor(root: SgfNode, options: SessionOptions = {}) {
    super();
    this.#root = root;
    this.#index = new TreeIndex(root);
    this.#readRoot();
    this.#current = (options.route && this.#index.follow(options.route)) ?? this.#index.root;
    this.#edited = options.edited ?? false;
  }

  /** A session saved by `toJSON`. What can't be read is a RangeError saying why. */
  static restore(saved: unknown): GameSession {
    if (typeof saved !== 'object' || saved === null) throw new RangeError('A saved session is an object');
    const { sgf, route, edited } = saved as Record<string, unknown>;
    if (typeof sgf !== 'string') throw new RangeError('A saved session has its game as SGF text');
    if (!Array.isArray(route) || !route.every((p) => Number.isInteger(p) && p >= 0)) {
      throw new RangeError('A saved session has its node as a route of places');
    }
    let root: SgfNode | undefined;
    try {
      root = parseSgf(sgf).trees[0];
    } catch (e) {
      throw new RangeError(`A saved session’s SGF can’t be read: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (!root) throw new RangeError('A saved session’s SGF holds no game');
    return new GameSession(root, { route, edited: edited === true });
  }

  toJSON(): SavedSession {
    return { sgf: this.#sgf(), route: this.#index.route(this.#current), edited: this.#edited };
  }

  /**
   * Becomes a copy of another session as saved (its `toJSON`): its tree, the node it shows, and whether it has unsaved
   * edits. For a session kept in step with another, such as a panel's in a tab of its own. The tree is read again only
   * if its SGF differs; otherwise the positions already read stay. Events follow as for an edit: `tree` if the tree
   * changed, `current` if a different node is shown, `edited` if that changed. What can't be read is a RangeError saying
   * why, as for `restore`, and changes nothing.
   */
  adopt(saved: unknown): void {
    const copy = GameSession.restore(saved);
    const { sgf, route } = copy.toJSON();
    const was = this.node;
    const changed = sgf !== this.#sgf();
    if (changed) {
      this.#root = copy.#root;
      this.#index = copy.#index;
      this.#rules = copy.#rules;
      this.#assumedRules = copy.#assumedRules;
      this.#start = copy.#start;
      this.#reads = copy.#reads;
      this.#written = { root: copy.#root, sgf };
    }
    this.#current = this.#index.follow(route) ?? this.#index.root;
    if (changed) this.dispatchEvent(new Event('tree'));
    if (this.node !== was) this.dispatchEvent(new Event('current'));
    this.#setEdited(copy.#edited);
  }

  /** The tree as SGF text, written once for each tree. */
  #sgf(): string {
    if (this.#written?.root !== this.#root) this.#written = { root: this.#root, sgf: writeSgf([this.#root]) };
    return this.#written.sgf;
  }

  // ------------------------------------------------------------------ the tree and the node shown

  /** The game tree's root. */
  get root(): SgfNode {
    return this.#root;
  }

  /** The tree kit's index of the tree: ids, parents, children, variations, lines. */
  get index(): TreeIndex<SgfNode> {
    return this.#index;
  }

  /** The id of the node shown. */
  get current(): number {
    return this.#current;
  }

  /** The node shown. */
  get node(): SgfNode {
    return this.#index.node(this.#current);
  }

  /** The board's size, from the root's `SZ` (19 if it can't be read). */
  get size(): BoardSize {
    const { width, height } = this.#start.history.board;
    return { width, height };
  }

  /** The rule set positions are read under. */
  get rules(): RuleSet {
    return this.#rules;
  }

  /** Whether the root's rules aren't known, so the positions are read under Japanese rules. */
  get assumedRules(): boolean {
    return this.#assumedRules;
  }

  /** Whether the tree has edits not yet saved to its file. */
  get edited(): boolean {
    return this.#edited;
  }

  /** The tree was saved: it has no unsaved edits now. */
  markSaved(): void {
    this.#setEdited(false);
  }

  /**
   * Whether engine analysis of this game is held back. A Play workspace holds it while its game against the engine goes
   * on (the owner's decision, 2026-12-01); the analysis and territory panels wait while it is.
   */
  get holdAnalysis(): boolean {
    return this.#hold;
  }

  set holdAnalysis(hold: boolean) {
    if (hold === this.#hold) return;
    this.#hold = hold;
    this.dispatchEvent(new Event('hold'));
  }

  // ------------------------------------------------------------------ positions

  /** The history (the position, and the game up to it) after a node; the node shown by default. */
  history(id: number = this.#current): History {
    return this.#read(id).history;
  }

  /** What reading the path to a node noticed (moves that couldn't be played, say), root first. */
  warnings(id: number = this.#current): string[] {
    return [...this.#start.warnings, ...this.#index.path(id).flatMap((n) => this.#read(n).warnings)];
  }

  /** The move a node played, if it played one (a node with setup alone, or the root, plays none). */
  move(id: number = this.#current): { readonly color: Color; readonly move: Move } | undefined {
    const parent = this.#index.parent(id);
    const before = parent === undefined ? this.#start.history : this.#read(parent).history;
    const after = this.#read(id).history;
    return after.played && after.moveNumber > before.moveNumber ? after.played : undefined;
  }

  /** A node's comment (`C`), decoded; empty if it has none. */
  comment(id: number = this.#current): string {
    const held = propertyValue(this.#index.node(id), 'C');
    return held === undefined ? '' : decodeText(held);
  }

  /** The node's history, read from the nearest node above it already read. */
  #read(id: number): SgfNodeRead {
    const known = this.#reads.get(this.#index.node(id));
    if (known) return known;
    const path = this.#index.path(id);
    let from = path.length - 1;
    while (from > 0 && !this.#reads.has(this.#index.node(path[from - 1]!))) from--;
    let before = from === 0 ? this.#start.history : this.#reads.get(this.#index.node(path[from - 1]!))!.history;
    let read: SgfNodeRead | undefined;
    for (let i = from; i < path.length; i++) {
      const node = this.#index.node(path[i]!);
      read = readSgfNode(node, before, `node ${i}`);
      this.#reads.set(node, read);
      before = read.history;
    }
    return read!;
  }

  /** The root's rules and size: every position is read again. */
  #readRoot(): void {
    const info = gameInfo(this.#root).rules;
    this.#assumedRules = info.status === 'unknown';
    this.#rules = info.status === 'unknown' ? namedRuleSet('japanese')!.rules : info.rules;
    this.#start = sgfStart(this.#root, this.#rules);
    this.#reads = new WeakMap();
  }

  // ------------------------------------------------------------------ navigation

  /** Shows a node. False if it was already shown. */
  go(id: number): boolean {
    this.#index.node(id);
    if (id === this.#current) return false;
    this.#current = id;
    this.dispatchEvent(new Event('current'));
    return true;
  }

  /** On along the line: the first child. */
  forward(): boolean {
    const next = this.#index.children(this.#current)[0];
    return next !== undefined && this.go(next);
  }

  /** Back: the parent. */
  back(): boolean {
    const parent = this.#index.parent(this.#current);
    return parent !== undefined && this.go(parent);
  }

  /** The root. */
  toStart(): boolean {
    return this.go(this.#index.root);
  }

  /** The end of the line through the node shown. */
  toEnd(): boolean {
    return this.go(this.#index.lineEnd(this.#current));
  }

  /** The next variation of the node shown (its next sibling), or the one before with `-1`. */
  variation(step: 1 | -1 = 1): boolean {
    const other = step === 1 ? this.#index.nextVariation(this.#current) : this.#index.previousVariation(this.#current);
    return other !== undefined && this.go(other);
  }

  // ------------------------------------------------------------------ edits

  /**
   * Plays a move at a node (the node shown by default), by the player to move there: the child with that move if there
   * is one, or else a new child (a new variation, if the node has children, unless `first`). If it was played at the
   * node shown, it is shown. A move the rules refuse isn't played.
   */
  play(move: Move, options: PlayOptions = {}): SessionPlay {
    const at = options.at ?? this.#current;
    const before = this.history(at);
    const color = before.toPlay;
    const show = at === this.#current;
    const had = this.childWith(color, move, at);
    if (had !== undefined) {
      if (show) this.go(had);
      return { ok: true, added: false };
    }
    const played = before.play(move);
    if (!played.ok) return { ok: false, reason: played.reason };
    const node = this.#index.node(at);
    const child: SgfNode = { properties: [{ id: color, values: [move === 'pass' ? '' : encodePoint(move)] }], children: [] };
    const children = options.first ? [child, ...node.children] : [...node.children, child];
    this.#commit(at, { ...node, children }, show ? child : undefined, false);
    return { ok: true, added: true };
  }

  /** The child of a node (the node shown by default) that plays this move by this player, if it has one. */
  childWith(color: Color, move: Move, id: number = this.#current): number | undefined {
    return this.#index.children(id).find((child) => {
      const held = propertyValue(this.#index.node(child), color);
      const had = held === undefined ? undefined : decodeMove(held, this.size);
      return had !== undefined && sameMove(had, move);
    });
  }

  /** Sets a node's comment (the node shown by default); an empty one removes it. */
  setComment(text: string, id: number = this.#current): boolean {
    return this.setProperty(id, 'C', text === '' ? null : [encodeText(text)]);
  }

  /**
   * Sets a property of a node to these values, as held (escaped: see the SGF kit's `values.ts`), or removes it with
   * null. False if nothing changed.
   */
  setProperty(id: number, property: string, values: readonly string[] | null): boolean {
    const node = this.#index.node(id);
    const at = node.properties.findIndex((p) => p.id === property);
    const now = node.properties.filter((p) => p.id === property).flatMap((p) => p.values);
    if (values === null ? at < 0 : now.length === values.length && now.every((v, i) => v === values[i])) return false;
    const properties: SgfProperty[] = node.properties.filter((p) => p.id !== property);
    if (values !== null) properties.splice(at < 0 ? properties.length : at, 0, { id: property, values: [...values] });
    this.#commit(id, { ...node, properties }, undefined, POSITION.has(property));
    return true;
  }

  /** Deletes a node and everything below it (not the root). If the node shown goes, its parent is shown. */
  deleteVariation(id: number): boolean {
    const parent = this.#index.parent(id);
    if (parent === undefined) return false;
    const gone = this.#index.path(this.#current).includes(id);
    this.#commit(id, null, gone ? this.#index.node(parent) : undefined, false);
    return true;
  }

  /** Makes the line through a node the main line: each node on its path becomes its parent's first child. */
  makeMainLine(id: number): boolean {
    if (this.#index.onMainLine(id)) return false;
    this.#commit(id, this.#index.node(id), undefined, false, true);
    return true;
  }

  /**
   * A new tree for the same session, such as a game going on elsewhere (Play's). The node shown stays where its route
   * still leads; if it was the end of its line, it is the end of that line now. Unsaved edits are left as they were.
   */
  replace(root: SgfNode): void {
    const route = this.#index.route(this.#current);
    const atEnd = this.#index.children(this.#current).length === 0;
    const was = this.node;
    this.#root = root;
    this.#index = new TreeIndex(root);
    this.#readRoot();
    // As far along the route as the new tree goes.
    let id = this.#index.root;
    for (const place of route) {
      const next = this.#index.children(id)[place];
      if (next === undefined) break;
      id = next;
    }
    if (atEnd) id = this.#index.lineEnd(id);
    this.#current = id;
    this.dispatchEvent(new Event('tree'));
    if (this.node !== was) this.dispatchEvent(new Event('current'));
  }

  /**
   * A new tree, with the node `id` replaced by `next` (or removed, with null), and each node above it copied (moved to
   * first place among its siblings, with `toFront`). `show` is the node to show (a node of the new tree), or else the
   * node shown before, or its copy. With `reread`, every position is read again; else the positions already read stay.
   */
  #commit(id: number, next: SgfNode | null, show: SgfNode | undefined, reread: boolean, toFront = false): void {
    const copies = new Map<SgfNode, SgfNode>();
    const was = this.node;
    const old = this.#index.node(id);
    if (next) copies.set(old, next);
    let child = next;
    let root: SgfNode | null = next;
    for (let n = id; ; ) {
      const p = this.#index.parent(n);
      if (p === undefined) break;
      const parent = this.#index.node(p);
      const children = parent.children.slice();
      const place = this.#index.place(n);
      if (child === null) children.splice(place, 1);
      else if (toFront) {
        children.splice(place, 1);
        children.unshift(child);
      } else children[place] = child;
      const copy: SgfNode = { ...parent, children };
      copies.set(parent, copy);
      child = copy;
      root = copy;
      n = p;
    }
    if (!root) throw new RangeError('The root can’t be removed');
    const kept = copies.get(was) ?? was;
    const shown = show ? (copies.get(show) ?? show) : kept;
    this.#root = root;
    this.#index = new TreeIndex(root);
    if (reread) this.#readRoot();
    else {
      // Only properties no position depends on changed: each copy's position is its original's.
      for (const [from, to] of copies) {
        const read = this.#reads.get(from);
        if (read) this.#reads.set(to, read);
      }
    }
    const current = this.#index.id(shown);
    if (current === undefined) throw new Error('The node to show isn’t in the new tree');
    this.#current = current;
    this.dispatchEvent(new Event('tree'));
    if (shown !== kept) this.dispatchEvent(new Event('current'));
    this.#setEdited(true);
  }

  #setEdited(edited: boolean): void {
    if (edited === this.#edited) return;
    this.#edited = edited;
    this.dispatchEvent(new Event('edited'));
  }
}
