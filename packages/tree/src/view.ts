// The tree kit's drawing (build plan, Milestone 5, step 4): <sm-game-tree>, a custom element in light DOM that draws a
// tree's lane layout in SVG, on the brand's tokens (styles/tree.css). It holds no Go knowledge: the app says what each
// node shows.
//
// - Each node is drawn where `treeDrawing` puts it: a stone-like disc of a tone the app gives (dark, light or plain),
//   with its label (a move's number) and a dot if it has one (a comment). The root is a small square, the start.
// - The current node has a shu ring, and is scrolled into view when it changes.
// - It is a listbox (the ARIA pattern), focusable as one: each node is an option, named by the app, and the current one
//   is the active descendant. A click on a node, or a key, asks for a node with a `tree-choose` event; the app decides,
//   and sets `current`. The keys: Left and Right go back and forward along the line, Up and Down to the previous and
//   next variation, Home to the start and End to the end of the line. Keys with a modifier are left to the page.
// - With `choosable` false it only follows: no event is sent, and it is marked read-only.
// - `show` draws a whole tree at once, as one string of markup: the measured way to draw thousands of nodes quickly.
import { type TreeCell, TREE_CELL, scrollToShow, treeDrawing } from './draw.js';
import { type LaneLayout, laneLayout } from './layout.js';
import type { TreeIndex } from './tree.js';

/** What a node shows. */
export interface TreeNodeLook {
  /** Its label, such as a move's number; empty for none. */
  readonly label: string;
  /** Its disc's tone. */
  readonly tone: 'dark' | 'light' | 'plain';
  /** A dot beside it (a comment, say). */
  readonly dot: boolean;
  /** Its name for assistive technology. */
  readonly name: string;
}

export interface TreeChooseDetail {
  readonly id: number;
}

const RADIUS = 11;
const RING = 15;
let instances = 0;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class SmGameTree extends HTMLElement {
  #uid = `sm-game-tree-${++instances}`;
  #index: TreeIndex<unknown> | null = null;
  #at: readonly { x: number; y: number }[] = [];
  #current = 0;
  #choosable = true;
  #cell: TreeCell = TREE_CELL;
  #ring: SVGGElement | null = null;

  connectedCallback(): void {
    this.classList.add('sm-game-tree');
    this.setAttribute('role', 'listbox');
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'Game tree');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    this.addEventListener('click', this.#click);
    this.addEventListener('keydown', this.#key);
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.#click);
    this.removeEventListener('keydown', this.#key);
  }

  /** Draws a tree: `look` says what each node shows. The layout is worked out if not given. */
  show(index: TreeIndex<unknown>, look: (id: number) => TreeNodeLook, layout: LaneLayout = laneLayout(index), cell: TreeCell = TREE_CELL): void {
    this.#index = index;
    this.#cell = cell;
    const drawing = treeDrawing(index, layout, cell);
    this.#at = drawing.at;
    if (this.#current >= index.size) this.#current = index.root;
    const parts: string[] = [];
    parts.push(`<svg class="sm-game-tree-svg" role="presentation" width="${drawing.width}" height="${drawing.height}" viewBox="0 0 ${drawing.width} ${drawing.height}">`);
    parts.push(`<path class="sm-game-tree-edges" aria-hidden="true" d="${drawing.edges.map((e) => e.d).join('')}"/>`);
    for (let id = 0; id < index.size; id++) {
      const p = drawing.at[id]!;
      const n = look(id);
      const shape = id === index.root
        ? `<rect class="sm-game-tree-disc" x="${-RADIUS + 3}" y="${-RADIUS + 3}" width="${2 * RADIUS - 6}" height="${2 * RADIUS - 6}" rx="2"/>`
        : `<circle class="sm-game-tree-disc" r="${RADIUS}"/>`;
      parts.push(
        `<g class="sm-game-tree-node is-${n.tone}" id="${this.#uid}-${id}" data-id="${id}" role="option" aria-selected="${id === this.#current}" aria-label="${escape(n.name)}" transform="translate(${p.x} ${p.y})">`,
        shape,
        n.label ? `<text class="sm-game-tree-label">${escape(n.label)}</text>` : '',
        n.dot ? `<circle class="sm-game-tree-dot" cx="${RADIUS - 1}" cy="${-RADIUS + 1}" r="3.5"/>` : '',
        '</g>',
      );
    }
    parts.push(`<g class="sm-game-tree-ring" aria-hidden="true"><circle class="sm-game-tree-halo" r="${RING}"/><circle class="sm-game-tree-shu" r="${RING}"/></g>`, '</svg>');
    this.innerHTML = parts.join('');
    this.#ring = this.querySelector<SVGGElement>('.sm-game-tree-ring');
    this.#mark(this.#current, true);
  }

  /** The node with the ring. */
  get current(): number {
    return this.#current;
  }

  set current(id: number) {
    if (!this.#index || id < 0 || id >= this.#index.size) {
      this.#current = id;
      return;
    }
    if (id === this.#current) return;
    this.#find(this.#current)?.setAttribute('aria-selected', 'false');
    this.#current = id;
    this.#mark(id, false);
  }

  /** Whether the player can choose a node here; if not, the tree only follows. */
  get choosable(): boolean {
    return this.#choosable;
  }

  set choosable(on: boolean) {
    this.#choosable = on;
    if (on) this.removeAttribute('aria-readonly');
    else this.setAttribute('aria-readonly', 'true');
  }

  #find(id: number): Element | null {
    return this.querySelector(`#${this.#uid}-${id}`);
  }

  /** Puts the ring on a node, makes it the selected option, and scrolls it into view. */
  #mark(id: number, drawn: boolean): void {
    const p = this.#at[id];
    if (!p) return;
    if (!drawn) this.#find(id)?.setAttribute('aria-selected', 'true');
    this.#ring?.setAttribute('transform', `translate(${p.x} ${p.y})`);
    this.setAttribute('aria-activedescendant', `${this.#uid}-${id}`);
    const left = scrollToShow(this.scrollLeft, this.clientWidth, p.x, this.#cell.width);
    const top = scrollToShow(this.scrollTop, this.clientHeight, p.y, this.#cell.height);
    if (left !== this.scrollLeft || top !== this.scrollTop) this.scrollTo({ left, top, behavior: 'instant' });
  }

  #choose(id: number | undefined): void {
    if (id === undefined || !this.#choosable || id === this.#current) return;
    this.dispatchEvent(new CustomEvent<TreeChooseDetail>('tree-choose', { detail: { id }, bubbles: true }));
  }

  #click = (e: MouseEvent): void => {
    const node = (e.target as Element).closest?.('[data-id]');
    if (node && this.contains(node)) this.#choose(Number(node.getAttribute('data-id')));
  };

  #key = (e: KeyboardEvent): void => {
    const tree = this.#index;
    if (!tree || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const at = this.#current;
    const to: Record<string, () => number | undefined> = {
      ArrowLeft: () => tree.parent(at),
      ArrowRight: () => tree.children(at)[0],
      ArrowUp: () => tree.previousVariation(at),
      ArrowDown: () => tree.nextVariation(at),
      Home: () => tree.root,
      End: () => tree.lineEnd(at),
    };
    const step = to[e.key];
    if (!step) return;
    // The key is the tree's, even where there is nowhere to go: the page doesn't scroll instead.
    e.preventDefault();
    this.#choose(step());
  };
}

if (!customElements.get('sm-game-tree')) customElements.define('sm-game-tree', SmGameTree);

declare global {
  interface HTMLElementTagNameMap {
    'sm-game-tree': SmGameTree;
  }
}
