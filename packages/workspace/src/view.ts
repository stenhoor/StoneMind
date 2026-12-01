// The workspace kit's drawing (build plan, Milestone 4, step 2): <sm-tiles>, a custom element in light DOM that lays out
// a workspace's tiles from its layout, on the brand's tokens (styles/workspace.css).
//
// - Tiles are placed from the model's own geometry (`rects`), so the drawing is exactly what the model computes, and
//   placed again when the element's size changes.
// - Splits are dragged with the pointer, and moved with the arrow keys, Home and End when focused: the ARIA window
//   splitter pattern. A dragged split is fitted so no tile is smaller than the minimum (`fitRatio`).
// - Each tile has its panels as tabs (the ARIA tabs pattern: arrow keys, Home and End move between tabs and show them),
//   and a button to maximise it, or restore the layout.
// - Panels are elements the app registers by name with `setPanel`. The element only places them: a panel's element is
//   kept, and moved between tiles, never rebuilt, so its own state survives any change of layout.
// - Every change the player makes (a split, a tab, maximise or restore, the focused tile) is applied and announced in a
//   `tiles-change` event with the new workspace, for the app to keep.
// - Drawing again changes only what changed, so nothing under the pointer is replaced while it is pressed.
import { type Layout, type Rect, type Size, type Split, type Tile, fitRatio, nodes, rects, setRatio, showTab, tiles } from './layout.js';
import { type Workspace, focusTile, maximise, restore, withLayout } from './workspace.js';

/** What changed, in a `tiles-change` event. */
export type TilesCause = 'ratio' | 'tab' | 'maximise' | 'restore' | 'focus';

export interface TilesChangeDetail {
  readonly workspace: Workspace;
  readonly cause: TilesCause;
}

export interface PanelEntry {
  readonly element: HTMLElement;
  /** The panel's name in its tab, and in what's announced. */
  readonly label: string;
}

/** The gap between parts, in CSS pixels; the dividers sit in it. */
export const TILE_GAP = 8;
/** The smallest a tile may be dragged to, in CSS pixels. */
export const MIN_TILE: Size = { width: 160, height: 120 };
/** How far an arrow key moves a split: a share of the split's space. */
export const KEY_STEP = 0.02;

const SVG = 'http://www.w3.org/2000/svg';
// Maximise: corners pointing out. Restore: corners pointing in.
const ICONS = {
  maximise: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  restore: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
};

let instances = 0;

interface TileView {
  readonly root: HTMLElement;
  readonly tablist: HTMLElement;
  readonly body: HTMLElement;
  readonly toggle: HTMLButtonElement;
}

export class SmTiles extends HTMLElement {
  #uid = `sm-tiles-${++instances}`;
  #workspace: Workspace | null = null;
  #panels = new Map<string, PanelEntry>();
  /** Each panel's tab panel (its wrapper), kept for the element's life and moved between tiles. */
  #wrappers = new Map<string, HTMLElement>();
  #tiles = new Map<string, TileView>();
  #dividers = new Map<string, HTMLElement>();
  #resize: ResizeObserver | null = null;
  #dragging: { split: string; pointer: number; from: Workspace } | null = null;

  connectedCallback(): void {
    this.classList.add('sm-tiles');
    this.#resize ??= new ResizeObserver(() => this.#place());
    this.#resize.observe(this);
    this.#render();
  }

  disconnectedCallback(): void {
    this.#resize?.disconnect();
  }

  /** Registers a panel's element by name. Its tab says `label`. */
  setPanel(name: string, element: HTMLElement, label = name): void {
    this.#panels.set(name, { element, label });
    const wrapper = this.#wrappers.get(name);
    if (wrapper) wrapper.replaceChildren(element);
    if (this.#workspace) this.#render();
  }

  get workspace(): Workspace | null {
    return this.#workspace;
  }

  /** Draws a workspace. Its panels must have been registered. */
  set workspace(ws: Workspace | null) {
    this.#workspace = ws;
    this.#render();
  }

  #label(panel: string): string {
    return this.#panels.get(panel)?.label ?? panel;
  }

  #change(ws: Workspace, cause: TilesCause): void {
    if (ws === this.#workspace) return;
    this.#workspace = ws;
    this.#render();
    this.dispatchEvent(new CustomEvent<TilesChangeDetail>('tiles-change', { detail: { workspace: ws, cause }, bubbles: true }));
  }

  // ---------------------------------------------------------------- building

  #wrapper(panel: string): HTMLElement {
    let w = this.#wrappers.get(panel);
    if (!w) {
      w = document.createElement('div');
      w.className = 'sm-tile-panel';
      w.id = `${this.#uid}-panel-${panel}`;
      w.setAttribute('role', 'tabpanel');
      w.setAttribute('aria-labelledby', `${this.#uid}-tab-${panel}`);
      const entry = this.#panels.get(panel);
      if (entry) w.append(entry.element);
      this.#wrappers.set(panel, w);
    }
    return w;
  }

  #tileView(id: string): TileView {
    let view = this.#tiles.get(id);
    if (view) return view;
    const root = document.createElement('section');
    root.className = 'sm-tile sm-glass';
    root.dataset['tile'] = id;
    const header = document.createElement('div');
    header.className = 'sm-tile-header';
    const tablist = document.createElement('div');
    tablist.className = 'sm-tile-tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.addEventListener('keydown', (e) => this.#tabKey(e, id));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sm-btn sm-icon-btn sm-tile-toggle';
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(document.createElementNS(SVG, 'path'));
    toggle.append(svg);
    toggle.addEventListener('click', () => {
      const ws = this.#workspace;
      if (!ws) return;
      if (ws.maximised === id) this.#change(restore(ws), 'restore');
      else this.#change(maximise(ws, id), 'maximise');
      this.#tiles.get(id)?.toggle.focus();
    });
    const body = document.createElement('div');
    body.className = 'sm-tile-body';
    header.append(tablist, toggle);
    root.append(header, body);
    // The tile the player works in takes the focus, by keyboard or pointer.
    const focus = () => {
      const ws = this.#workspace;
      if (ws && ws.focus !== id) this.#change(focusTile(ws, id), 'focus');
    };
    root.addEventListener('focusin', focus);
    root.addEventListener('pointerdown', focus);
    view = { root, tablist, body, toggle };
    this.#tiles.set(id, view);
    return view;
  }

  #divider(id: string): HTMLElement {
    let d = this.#dividers.get(id);
    if (d) return d;
    d = document.createElement('div');
    d.className = 'sm-tiles-divider';
    d.dataset['split'] = id;
    d.tabIndex = 0;
    d.setAttribute('role', 'separator');
    d.setAttribute('aria-valuemin', '0');
    d.setAttribute('aria-valuemax', '100');
    d.addEventListener('pointerdown', (e) => this.#dragStart(e, id));
    d.addEventListener('pointermove', (e) => this.#dragMove(e));
    d.addEventListener('pointerup', (e) => this.#dragEnd(e));
    d.addEventListener('pointercancel', (e) => this.#dragEnd(e));
    d.addEventListener('keydown', (e) => this.#splitKey(e, id));
    this.#dividers.set(id, d);
    return d;
  }

  #render(): void {
    const ws = this.#workspace;
    if (!this.isConnected) return;
    if (!ws) {
      this.replaceChildren();
      this.#tiles.clear();
      this.#dividers.clear();
      return;
    }
    const layout = ws.layout;
    const all = tiles(layout);
    const liveTiles = new Set(all.map((t) => t.id));
    const liveSplits = new Set(nodes(layout).filter((n) => n.kind === 'split').map((n) => n.id));
    for (const [id, v] of this.#tiles) if (!liveTiles.has(id)) (v.root.remove(), this.#tiles.delete(id));
    for (const [id, d] of this.#dividers) if (!liveSplits.has(id)) (d.remove(), this.#dividers.delete(id));
    for (const t of all) this.#fillTile(t, ws);
    for (const n of nodes(layout)) if (n.kind === 'split') this.#labelDivider(n);
    const wanted = [...all.map((t) => this.#tileView(t.id).root), ...[...liveSplits].map((id) => this.#divider(id))];
    if (wanted.some((n, i) => this.children[i] !== n) || this.children.length !== wanted.length) this.replaceChildren(...wanted);
    this.dataset['maximised'] = ws.maximised ? 'true' : 'false';
    this.#place();
  }

  #fillTile(t: Tile, ws: Workspace): void {
    const view = this.#tileView(t.id);
    view.root.classList.toggle('is-focused', ws.focus === t.id);
    view.root.setAttribute('aria-label', t.panels.map((p) => this.#label(p)).join(', '));
    view.tablist.setAttribute('aria-label', `Panels: ${t.panels.map((p) => this.#label(p)).join(', ')}`);
    const tabs = t.panels.map((panel) => {
      const id = `${this.#uid}-tab-${panel}`;
      let tab = view.tablist.querySelector<HTMLButtonElement>(`[data-panel="${CSS.escape(panel)}"]`);
      if (!tab) {
        tab = document.getElementById(id) as HTMLButtonElement | null;
        tab ??= document.createElement('button');
        tab.type = 'button';
        tab.id = id;
        tab.className = 'sm-tile-tab';
        tab.dataset['panel'] = panel;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', `${this.#uid}-panel-${panel}`);
        tab.onclick = () => this.#show(panel);
      }
      const selected = panel === t.showing;
      // Only what changed is written: a press on a tab takes the tile's focus, which draws the tile again, and the
      // node pressed must still be there when the press ends, or WebKit sends no click.
      if (tab.textContent !== this.#label(panel)) tab.textContent = this.#label(panel);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      return tab;
    });
    if (tabs.some((tab, i) => view.tablist.children[i] !== tab) || view.tablist.children.length !== tabs.length) view.tablist.replaceChildren(...tabs);
    const wrappers = t.panels.map((p) => {
      const w = this.#wrapper(p);
      w.hidden = p !== t.showing;
      return w;
    });
    for (const [i, w] of wrappers.entries()) if (view.body.children[i] !== w) view.body.insertBefore(w, view.body.children[i] ?? null);
    while (view.body.children.length > wrappers.length) view.body.lastElementChild!.remove();
    const maximised = ws.maximised === t.id;
    const label = maximised ? 'Restore the layout' : `Maximise ${this.#label(t.showing)}`;
    view.toggle.setAttribute('aria-label', label);
    view.toggle.title = label;
    view.toggle.setAttribute('aria-pressed', String(maximised));
    // The icon is changed in place, never rebuilt: a press that lands on it must still be on the page when it ends.
    view.toggle.querySelector('path')?.setAttribute('d', maximised ? ICONS.restore : ICONS.maximise);
  }

  #labelDivider(s: Split): void {
    const d = this.#divider(s.id);
    const name = (n: Layout) => tiles(n).map((t) => this.#label(t.showing)).join(', ');
    d.setAttribute('aria-label', `Resize ${name(s.first)} and ${name(s.second)}`);
    // The divider between parts side by side is a vertical line, and the other way round.
    d.setAttribute('aria-orientation', s.side === 'right' ? 'vertical' : 'horizontal');
    d.setAttribute('aria-valuenow', String(Math.round(s.ratio * 100)));
    d.setAttribute('aria-valuetext', `${Math.round(s.ratio * 100)}%`);
    d.dataset['side'] = s.side;
  }

  // ---------------------------------------------------------------- placing

  #box(): Rect {
    return { x: 0, y: 0, width: this.clientWidth, height: this.clientHeight };
  }

  #place(): void {
    const ws = this.#workspace;
    if (!ws || !this.isConnected) return;
    const box = this.#box();
    const at = rects(ws.layout, box, TILE_GAP);
    const put = (el: HTMLElement, r: Rect) => {
      el.style.left = `${r.x}px`;
      el.style.top = `${r.y}px`;
      el.style.width = `${r.width}px`;
      el.style.height = `${r.height}px`;
    };
    for (const [id, view] of this.#tiles) {
      const shown = !ws.maximised || ws.maximised === id;
      view.root.hidden = !shown;
      const r = ws.maximised === id ? box : at.get(id);
      if (shown && r) put(view.root, r);
    }
    for (const n of nodes(ws.layout)) {
      if (n.kind !== 'split') continue;
      const d = this.#dividers.get(n.id);
      const first = at.get(n.first.id);
      const r = at.get(n.id);
      if (!d || !first || !r) continue;
      d.hidden = ws.maximised !== null;
      put(d, n.side === 'right' ? { x: first.x + first.width, y: r.y, width: TILE_GAP, height: r.height } : { x: r.x, y: first.y + first.height, width: r.width, height: TILE_GAP });
    }
  }

  // ---------------------------------------------------------------- input

  #show(panel: string): void {
    const ws = this.#workspace;
    if (!ws) return;
    const shown = showTab(ws.layout, panel);
    if (shown.ok && shown.layout !== ws.layout) this.#change(withLayout(ws, shown), 'tab');
  }

  #tabKey(e: KeyboardEvent, tileId: string): void {
    const ws = this.#workspace;
    const t = ws && tiles(ws.layout).find((x) => x.id === tileId);
    if (!t) return;
    const at = t.panels.indexOf(t.showing);
    const n = t.panels.length;
    const to = { ArrowRight: (at + 1) % n, ArrowLeft: (at - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const panel = t.panels[to]!;
    this.#show(panel);
    this.#tiles.get(tileId)?.tablist.querySelector<HTMLElement>(`[data-panel="${CSS.escape(panel)}"]`)?.focus();
  }

  #setRatio(splitId: string, ratio: number, announce: boolean): void {
    const ws = this.#workspace;
    if (!ws) return;
    const fitted = fitRatio(ws.layout, splitId, ratio, this.#box(), MIN_TILE, TILE_GAP);
    const next = withLayout(ws, setRatio(ws.layout, splitId, fitted));
    if (next === ws) return;
    if (announce) this.#change(next, 'ratio');
    else {
      this.#workspace = next;
      this.#render();
    }
  }

  #splitKey(e: KeyboardEvent, splitId: string): void {
    const ws = this.#workspace;
    const s = ws && nodes(ws.layout).find((n): n is Split => n.kind === 'split' && n.id === splitId);
    if (!s) return;
    const back = s.side === 'right' ? 'ArrowLeft' : 'ArrowUp';
    const on = s.side === 'right' ? 'ArrowRight' : 'ArrowDown';
    const to = e.key === back ? s.ratio - KEY_STEP : e.key === on ? s.ratio + KEY_STEP : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : undefined;
    if (to === undefined) return;
    e.preventDefault();
    this.#setRatio(splitId, to, true);
  }

  #dragStart(e: PointerEvent, splitId: string): void {
    if (e.button !== 0 || !this.#workspace) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    (e.currentTarget as HTMLElement).focus();
    this.#dragging = { split: splitId, pointer: e.pointerId, from: this.#workspace };
    this.classList.add('is-dragging');
  }

  #dragMove(e: PointerEvent): void {
    const drag = this.#dragging;
    const ws = this.#workspace;
    if (!drag || drag.pointer !== e.pointerId || !ws) return;
    const s = nodes(ws.layout).find((n): n is Split => n.kind === 'split' && n.id === drag.split);
    const r = s && rects(ws.layout, this.#box(), TILE_GAP).get(s.id);
    if (!s || !r) return;
    const host = this.getBoundingClientRect();
    const room = Math.max(1, (s.side === 'right' ? r.width : r.height) - TILE_GAP);
    const first = s.side === 'right' ? e.clientX - host.left - this.clientLeft - r.x - TILE_GAP / 2 : e.clientY - host.top - this.clientTop - r.y - TILE_GAP / 2;
    this.#setRatio(s.id, first / room, false);
  }

  #dragEnd(e: PointerEvent): void {
    const drag = this.#dragging;
    if (!drag || drag.pointer !== e.pointerId) return;
    this.#dragging = null;
    this.classList.remove('is-dragging');
    const ws = this.#workspace;
    if (ws && ws !== drag.from) this.dispatchEvent(new CustomEvent<TilesChangeDetail>('tiles-change', { detail: { workspace: ws, cause: 'ratio' }, bubbles: true }));
  }
}

if (!customElements.get('sm-tiles')) customElements.define('sm-tiles', SmTiles);

declare global {
  interface HTMLElementTagNameMap {
    'sm-tiles': SmTiles;
  }
}
