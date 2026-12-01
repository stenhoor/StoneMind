/**
 * The goban's drawing: a board drawn in SVG on the brand's board tokens, with its stones, marks, the last move,
 * candidate moves, ownership and coordinates, a cropped view for problems, and input by pointer and keyboard.
 *
 * Load `goban.css` (this kit's stylesheet) after the brand's `tokens.css` and `components.css`. The view sizes itself
 * to the element it's put in and stays centred there. It holds no game: give it a board with `update`, and listen for
 * `goban-play` events, whose detail is `{ point, color }`, when a player chooses an empty point. While stones can be
 * picked (`pickStones`, as when dead stones are marked at the end of a game), choosing a stone sends a `goban-pick`
 * event instead, whose detail is `{ point }`.
 */
import type { Board, Color, Point } from './board.js';
import { geometry, pointAt, pointName, type Geometry, type Region } from './geometry.js';

export type MarkKind = 'circle' | 'square' | 'triangle' | 'cross' | 'label';

/** A mark on a point, as SGF's markup has them (`CR`, `SQ`, `TR`, `MA`, `LB`). */
export interface Mark {
  readonly point: Point;
  readonly kind: MarkKind;
  /** A label's text, kept short (a letter or a number). */
  readonly text?: string;
}

/** A move an engine suggests, with an optional short text (such as a win rate). */
export interface Candidate {
  readonly point: Point;
  readonly text?: string;
}

export interface GobanState {
  readonly board: Board;
  readonly lastMove?: Point;
  readonly marks?: readonly Mark[];
  readonly candidates?: readonly Candidate[];
  /**
   * Who owns each point, row by row from the top: 1 black, -1 white, 0 neither. Drawn on the points without a stone.
   */
  readonly ownership?: ArrayLike<number>;
  /** Whose move it is. Input is on when it's given, or when stones can be picked. */
  readonly toPlay?: Color;
  /** Whether the player picks stones, by pointer or keyboard, rather than playing (default false). */
  readonly pickStones?: boolean;
}

export interface GobanOptions {
  /** Coordinates along the top and the left (default true). */
  readonly coordinates?: boolean;
  /** How the last move is marked (default a ring). */
  readonly lastMove?: 'ring' | 'dot' | 'none';
  /** Draw only this part of the board: the board's real edges are drawn, and the lines run on past the other sides. */
  readonly region?: Region;
  /** The board's accessible name (default "Go board, 19 by 19" and so on). */
  readonly label?: string;
  /**
   * Whether the board takes moves (default true). A board that never does, such as a preview, is an image to assistive
   * technology, and never takes focus; one that does is an application, focusable while a player is to move.
   */
  readonly interactive?: boolean;
}

export interface PlayDetail {
  readonly point: Point;
  readonly color: Color;
}

export interface PickDetail {
  readonly point: Point;
}

const SVG = 'http://www.w3.org/2000/svg';
const STONE = 0.47;

export class GobanView {
  /** The element to put in the page: it fills its parent and centres the board in it. */
  readonly element: HTMLElement;
  private readonly doc: Document;
  private readonly svg: SVGSVGElement;
  private readonly status: HTMLElement;
  private readonly layers: Record<'grid' | 'ownership' | 'stones' | 'marks' | 'candidates' | 'ghost' | 'cursor', SVGGElement>;
  private options: GobanOptions;
  private g: Geometry | undefined;
  private state: GobanState | undefined;
  private cursor: Point | undefined;
  private hover: Point | undefined;

  constructor(doc: Document, options: GobanOptions = {}) {
    this.doc = doc;
    this.options = options;
    this.element = doc.createElement('div');
    this.element.className = 'sm-goban';
    this.svg = doc.createElementNS(SVG, 'svg');
    this.svg.setAttribute('class', 'sm-board sm-goban-board');
    this.status = doc.createElement('p');
    this.status.className = 'sm-goban-status';
    this.status.setAttribute('aria-live', 'polite');
    this.element.append(this.svg, this.status);
    const layer = (name: string) => {
      const g = doc.createElementNS(SVG, 'g');
      g.setAttribute('class', `sm-goban-layer-${name}`);
      this.svg.append(g);
      return g;
    };
    this.layers = {
      grid: layer('grid'),
      ownership: layer('ownership'),
      stones: layer('stones'),
      marks: layer('marks'),
      candidates: layer('candidates'),
      ghost: layer('ghost'),
      cursor: layer('cursor'),
    };
    this.svg.addEventListener('pointermove', (e) => this.setHover(this.pointFrom(e)));
    this.svg.addEventListener('pointerleave', () => this.setHover(undefined));
    this.svg.addEventListener('click', (e) => {
      const p = this.pointFrom(e);
      if (p) this.play(p);
    });
    this.svg.addEventListener('keydown', (e) => this.key(e));
  }

  /** Changes the options; the board is drawn again. */
  configure(options: GobanOptions): void {
    this.options = options;
    this.g = undefined;
    if (this.state) this.update(this.state);
  }

  /** Draws a position. */
  update(state: GobanState): void {
    const { board } = state;
    const sized = this.g && this.g.width === board.width && this.g.height === board.height;
    const interactive = this.options.interactive ?? true;
    // A board that takes no moves ignores whose turn it is: no ghost stone, cursor, plays or picks.
    const { toPlay: _ignored, pickStones: _neither, ...still } = state;
    this.state = interactive ? state : still;
    if (!sized) this.layout(board.width, board.height);
    const g = this.g!;
    const enabled = this.inputOn();
    if (interactive) {
      this.svg.setAttribute('role', 'application');
      this.svg.setAttribute('aria-roledescription', 'board');
      this.svg.setAttribute('tabindex', enabled ? '0' : '-1');
      if (enabled) this.svg.removeAttribute('aria-disabled');
      else this.svg.setAttribute('aria-disabled', 'true');
    } else {
      this.svg.setAttribute('role', 'img');
      for (const a of ['aria-roledescription', 'tabindex', 'aria-disabled']) this.svg.removeAttribute(a);
    }
    this.drawStones(g, board);
    this.drawOwnership(g, board, state.ownership);
    this.drawMarks(g, board, state);
    this.drawCandidates(g, state.candidates ?? []);
    this.drawGhost();
    this.drawCursor();
  }

  // Whether the board takes input now: a move, or a stone picked.
  private inputOn(): boolean {
    return this.state?.toPlay !== undefined || this.state?.pickStones === true;
  }

  /** A point's centre, in the page's client pixels, or undefined if it isn't drawn. */
  clientPoint(p: Point): { x: number; y: number } | undefined {
    const g = this.g;
    const matrix = this.svg.getScreenCTM();
    if (!g || !matrix || p.x < g.region.left || p.x > g.region.right || p.y < g.region.top || p.y > g.region.bottom) return undefined;
    const pt = new DOMPoint(p.x, p.y).matrixTransform(matrix);
    return { x: pt.x, y: pt.y };
  }

  private el<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
    const e = this.doc.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    parent.append(e);
    return e;
  }

  private layout(width: number, height: number): void {
    const opts: { region?: Region; coordinates?: boolean } = {};
    if (this.options.region) opts.region = this.options.region;
    if (this.options.coordinates !== undefined) opts.coordinates = this.options.coordinates;
    const g = geometry(width, height, opts);
    this.g = g;
    const { x, y, width: w, height: h } = g.viewBox;
    this.svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    this.svg.style.setProperty('--goban-aspect', String(w / h));
    this.svg.setAttribute('aria-label', this.options.label ?? `Go board, ${width} by ${height}`);
    const grid = this.layers.grid;
    grid.replaceChildren();
    for (const l of g.lines) {
      this.el('line', { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, class: l.edge ? 'sm-goban-line is-edge' : 'sm-goban-line' }, grid);
    }
    for (const s of g.stars) this.el('circle', { cx: s.x, cy: s.y, r: 0.09, class: 'sm-goban-star' }, grid);
    for (const label of [...g.columns, ...g.rows]) {
      this.el('text', { x: label.x, y: label.y, class: 'sm-goban-coordinate' }, grid).textContent = label.text;
    }
    const { region } = g;
    if (this.cursor && (this.cursor.x < region.left || this.cursor.x > region.right || this.cursor.y < region.top || this.cursor.y > region.bottom)) {
      this.cursor = undefined;
    }
  }

  private inRegion(g: Geometry, p: Point): boolean {
    return p.x >= g.region.left && p.x <= g.region.right && p.y >= g.region.top && p.y <= g.region.bottom;
  }

  private drawStones(g: Geometry, board: Board): void {
    const layer = this.layers.stones;
    layer.replaceChildren();
    for (let y = g.region.top; y <= g.region.bottom; y++) {
      for (let x = g.region.left; x <= g.region.right; x++) {
        const c = board.at({ x, y });
        if (c) this.el('circle', { cx: x, cy: y, r: STONE, class: `sm-goban-stone ${c === 'B' ? 'is-black' : 'is-white'}`, 'data-x': x, 'data-y': y }, layer);
      }
    }
  }

  private drawOwnership(g: Geometry, board: Board, ownership: ArrayLike<number> | undefined): void {
    const layer = this.layers.ownership;
    layer.replaceChildren();
    if (!ownership) return;
    if (ownership.length !== board.width * board.height) throw new RangeError(`Ownership has ${ownership.length} values for ${board.width * board.height} points`);
    for (let y = g.region.top; y <= g.region.bottom; y++) {
      for (let x = g.region.left; x <= g.region.right; x++) {
        const v = Math.max(-1, Math.min(1, ownership[y * board.width + x] ?? 0));
        if (Math.abs(v) < 0.05 || board.at({ x, y })) continue;
        const side = 0.45 * Math.abs(v);
        this.el('rect', { x: x - side / 2, y: y - side / 2, width: side, height: side, class: `sm-goban-owner ${v > 0 ? 'is-black' : 'is-white'}`, 'data-x': x, 'data-y': y }, layer);
      }
    }
  }

  // What lies under a point decides a mark's colours, so the mark shows on a black stone, a white stone or the board.
  private under(board: Board, p: Point): string {
    const c = board.at(p);
    return c === 'B' ? 'on-black' : c === 'W' ? 'on-white' : 'on-empty';
  }

  private drawMarks(g: Geometry, board: Board, state: GobanState): void {
    const layer = this.layers.marks;
    layer.replaceChildren();
    const style = this.options.lastMove ?? 'ring';
    const last = state.lastMove;
    if (last && style !== 'none' && this.inRegion(g, last)) {
      const group = this.el('g', { class: `sm-goban-last ${this.under(board, last)}`, 'data-x': last.x, 'data-y': last.y }, layer);
      const r = style === 'ring' ? 0.24 : 0.13;
      this.el('circle', { cx: last.x, cy: last.y, r, class: `sm-goban-halo is-${style}` }, group);
      this.el('circle', { cx: last.x, cy: last.y, r, class: `sm-goban-accent is-${style}` }, group);
    }
    for (const mark of state.marks ?? []) {
      const p = mark.point;
      if (!this.inRegion(g, p)) continue;
      const group = this.el('g', { class: `sm-goban-mark is-${mark.kind} ${this.under(board, p)}`, 'data-x': p.x, 'data-y': p.y }, layer);
      const { x, y } = p;
      switch (mark.kind) {
        case 'circle':
          this.el('circle', { cx: x, cy: y, r: 0.24 }, group);
          break;
        case 'square':
          this.el('rect', { x: x - 0.2, y: y - 0.2, width: 0.4, height: 0.4 }, group);
          break;
        case 'triangle':
          this.el('polygon', { points: `${x},${y - 0.27} ${x + 0.24},${y + 0.15} ${x - 0.24},${y + 0.15}` }, group);
          break;
        case 'cross':
          this.el('path', { d: `M${x - 0.18} ${y - 0.18}L${x + 0.18} ${y + 0.18}M${x + 0.18} ${y - 0.18}L${x - 0.18} ${y + 0.18}` }, group);
          break;
        case 'label':
          // On an empty point, a disc of the board's colour hides the lines under the text.
          if (!board.at(p)) this.el('circle', { cx: x, cy: y, r: 0.36, class: 'sm-goban-clear' }, group);
          this.el('text', { x, y }, group).textContent = mark.text ?? '';
          break;
      }
    }
  }

  private drawCandidates(g: Geometry, candidates: readonly Candidate[]): void {
    const layer = this.layers.candidates;
    layer.replaceChildren();
    for (const c of candidates) {
      if (!this.inRegion(g, c.point)) continue;
      const { x, y } = c.point;
      const group = this.el('g', { class: 'sm-goban-candidate', 'data-x': x, 'data-y': y }, layer);
      this.el('circle', { cx: x, cy: y, r: 0.42 }, group);
      if (c.text) this.el('text', { x, y }, group).textContent = c.text;
    }
  }

  private drawGhost(): void {
    const layer = this.layers.ghost;
    layer.replaceChildren();
    const s = this.state;
    const p = this.hover;
    if (!s?.toPlay || s.pickStones || !p || s.board.at(p)) return;
    this.el('circle', { cx: p.x, cy: p.y, r: STONE, class: `sm-goban-stone is-ghost ${s.toPlay === 'B' ? 'is-black' : 'is-white'}` }, layer);
  }

  private drawCursor(): void {
    const layer = this.layers.cursor;
    layer.replaceChildren();
    const p = this.cursor;
    const s = this.state;
    if (!p || !s || !this.inputOn()) return;
    const group = this.el('g', { class: `sm-goban-cursor ${this.under(s.board, p)}`, 'data-x': p.x, 'data-y': p.y }, layer);
    this.el('rect', { x: p.x - 0.5, y: p.y - 0.5, width: 1, height: 1, class: 'sm-goban-halo' }, group);
    this.el('rect', { x: p.x - 0.5, y: p.y - 0.5, width: 1, height: 1, class: 'sm-goban-focus' }, group);
  }

  private setHover(p: Point | undefined): void {
    if (p?.x === this.hover?.x && p?.y === this.hover?.y) return;
    this.hover = p;
    this.drawGhost();
  }

  private pointFrom(e: MouseEvent): Point | undefined {
    const matrix = this.svg.getScreenCTM();
    if (!this.g || !matrix) return undefined;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    return pointAt(this.g, pt.x, pt.y);
  }

  private play(p: Point): void {
    const s = this.state;
    if (s?.pickStones) {
      if (s.board.at(p)) this.element.dispatchEvent(new CustomEvent<PickDetail>('goban-pick', { detail: { point: p }, bubbles: true }));
      return;
    }
    if (!s?.toPlay || s.board.at(p)) return;
    const detail: PlayDetail = { point: p, color: s.toPlay };
    this.element.dispatchEvent(new CustomEvent<PlayDetail>('goban-play', { detail, bubbles: true }));
  }

  private describe(p: Point): void {
    const s = this.state!;
    const c = s.board.at(p);
    this.status.textContent = `${pointName(p, s.board.height)}, ${c === 'B' ? 'black stone' : c === 'W' ? 'white stone' : 'empty'}`;
  }

  private key(e: KeyboardEvent): void {
    const g = this.g;
    // Keys with a modifier are the page's (Shift and the arrows move through a game in Review).
    if (!g || !this.inputOn() || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    const { left, top, right, bottom } = g.region;
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const move = step[e.key];
    if (move) {
      e.preventDefault();
      const from = this.cursor ?? { x: Math.floor((left + right) / 2), y: Math.floor((top + bottom) / 2) };
      this.cursor = this.cursor
        ? { x: Math.max(left, Math.min(right, from.x + move[0])), y: Math.max(top, Math.min(bottom, from.y + move[1])) }
        : from;
      this.drawCursor();
      this.describe(this.cursor);
    } else if ((e.key === 'Enter' || e.key === ' ') && this.cursor) {
      e.preventDefault();
      this.play(this.cursor);
    }
  }
}
