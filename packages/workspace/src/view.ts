// The workspace kit's drawing (build plan, Milestone 4, step 2): <sm-tiles>, a custom element in light DOM that lays out
// a workspace's tiles from its layout, on the brand's tokens (styles/workspace.css).
//
// - Tiles are placed from the model's own geometry (`rects`), so the drawing is exactly what the model computes, and
//   placed again when the element's size changes.
// - Splits are dragged with the pointer, and moved with the arrow keys, Home and End when focused: the ARIA window
//   splitter pattern. A dragged split is fitted so no tile is smaller than the minimum (`fitRatio`).
// - Each tile has its panels as tabs (the ARIA tabs pattern: arrow keys, Home and End move between tabs and show them),
//   and a button to maximise it, or restore the layout. A panel the app registers as closable has a close button in its
//   tile's header while it shows, and Delete closes its tab (the pattern's optional key).
// - Panels are arranged by the player (design doc, decided 2026-12-01): a tab dragged onto another tile's tabs joins
//   them; dragged onto a tile's panel, it gets a tile of its own there, to the right or below, whichever edge is
//   nearer. Each tile's Move button (and the context-menu key, or Shift+F10, on a tab) opens a menu that does the same
//   from the keyboard: a tile of its own to the right or below, or joining another tile. A panel the app registers with
//   actions has them in the same menu, after the moves (such as the app's "Open in a new tab").
// - Panels are elements the app registers by name with `setPanel`. The element only places them: a panel's element is
//   kept, and moved between tiles, never rebuilt, so its own state survives any change of layout.
// - Every change the player makes (a split, a tab, maximise or restore, the focused tile) is applied and announced in a
//   `tiles-change` event with the new workspace, for the app to keep.
// - Drawing again changes only what changed, so nothing under the pointer is replaced while it is pressed.
import { type Edited, type Layout, type Rect, type Side, type Size, type Split, type Tile, find, fitRatio, moveTab, nodes, ownTile, rects, removePanel, setRatio, showTab, tileOf, tiles } from './layout.js';
import { type Workspace, focusTile, maximise, restore, withLayout } from './workspace.js';

/** What changed, in a `tiles-change` event. */
export type TilesCause = 'ratio' | 'tab' | 'maximise' | 'restore' | 'focus' | 'close' | 'move';

export interface TilesChangeDetail {
  readonly workspace: Workspace;
  readonly cause: TilesCause;
  /** The panel closed, for 'close'. */
  readonly panel?: string;
}

export interface PanelEntry {
  readonly element: HTMLElement;
  /** The panel's name in its tab, and in what's announced. */
  readonly label: string;
  /** Whether the player can close it. */
  readonly closable: boolean;
  /** What its Move menu offers besides moves. */
  readonly actions: readonly PanelAction[];
}

/** Something the app offers for a panel in its Move menu, after the moves. */
export interface PanelAction {
  /** The menu item's text. */
  readonly label: string;
  /** Called when the player chooses it; the menu has closed. */
  readonly run: () => void;
}

export interface PanelOptions {
  /** The player can close it: its tile has a close button while it shows, and Delete on its tab closes it. */
  readonly closable?: boolean;
  /** What its Move menu offers besides moves, after them. */
  readonly actions?: readonly PanelAction[];
}

/** The gap between parts, in CSS pixels; the dividers sit in it. */
export const TILE_GAP = 8;
/** The smallest a tile may be dragged to, in CSS pixels. */
export const MIN_TILE: Size = { width: 160, height: 120 };
/** How far an arrow key moves a split: a share of the split's space. */
export const KEY_STEP = 0.02;

const SVG = 'http://www.w3.org/2000/svg';
// Maximise: corners pointing out. Restore: corners pointing in. Close: a cross.
const ICONS = {
  maximise: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  restore: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  close: 'M6 6l12 12M18 6L6 18',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
};

/** How far a pressed tab moves before it is dragged rather than clicked, in CSS pixels. */
const DRAG_START = 6;

/** Where a dragged tab would go. */
type Drop = { readonly tile: string; readonly kind: 'join' } | { readonly tile: string; readonly kind: 'own'; readonly side: Side };

let instances = 0;

interface TileView {
  readonly root: HTMLElement;
  readonly tablist: HTMLElement;
  readonly body: HTMLElement;
  readonly close: HTMLButtonElement;
  readonly toggle: HTMLButtonElement;
  readonly move: HTMLButtonElement;
  readonly menu: HTMLElement;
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
  #tabDrag: { panel: string; pointer: number; x: number; y: number; moving: boolean; drop: Drop | null } | null = null;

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
  setPanel(name: string, element: HTMLElement, label = name, options: PanelOptions = {}): void {
    this.#panels.set(name, { element, label, closable: options.closable ?? false, actions: options.actions ?? [] });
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

  #closable(panel: string): boolean {
    return this.#panels.get(panel)?.closable ?? false;
  }

  #change(ws: Workspace, cause: TilesCause, panel?: string): void {
    if (ws === this.#workspace) return;
    this.#workspace = ws;
    this.#render();
    const detail: TilesChangeDetail = panel === undefined ? { workspace: ws, cause } : { workspace: ws, cause, panel };
    this.dispatchEvent(new CustomEvent<TilesChangeDetail>('tiles-change', { detail, bubbles: true }));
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
    const iconButton = (className: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sm-btn sm-icon-btn ${className}`;
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.append(document.createElementNS(SVG, 'path'));
      b.append(svg);
      return b;
    };
    const move = iconButton('sm-tile-move');
    move.querySelector('path')!.setAttribute('d', ICONS.move);
    move.setAttribute('aria-haspopup', 'menu');
    move.setAttribute('aria-expanded', 'false');
    move.addEventListener('click', () => {
      const t = this.#workspace && find(this.#workspace.layout, id);
      if (t?.kind === 'tile') this.#openMenu(id, t.showing);
    });
    const menu = document.createElement('div');
    menu.className = 'sm-tile-menu sm-glass';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    menu.addEventListener('keydown', (e) => this.#menuKey(e, id));
    menu.addEventListener('focusout', (e) => {
      if (!menu.contains(e.relatedTarget as Node | null)) this.#closeMenu(id, false);
    });
    const close = iconButton('sm-tile-close');
    close.querySelector('path')!.setAttribute('d', ICONS.close);
    close.addEventListener('click', () => {
      const showing = this.#workspace && find(this.#workspace.layout, id);
      if (showing?.kind === 'tile') this.#close(showing.showing);
    });
    const toggle = iconButton('sm-tile-toggle');
    toggle.addEventListener('click', () => {
      const ws = this.#workspace;
      if (!ws) return;
      if (ws.maximised === id) this.#change(restore(ws), 'restore');
      else this.#change(maximise(ws, id), 'maximise');
      this.#tiles.get(id)?.toggle.focus();
    });
    const body = document.createElement('div');
    body.className = 'sm-tile-body';
    header.append(tablist, move, close, toggle, menu);
    root.append(header, body);
    // The tile the player works in takes the focus, by keyboard or pointer.
    const focus = () => {
      const ws = this.#workspace;
      if (ws && ws.focus !== id) this.#change(focusTile(ws, id), 'focus');
    };
    root.addEventListener('focusin', focus);
    root.addEventListener('pointerdown', focus);
    view = { root, tablist, body, close, toggle, move, menu };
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
        tab.addEventListener('pointerdown', (e) => this.#tabDown(e, panel));
        tab.addEventListener('pointermove', (e) => this.#tabMove(e));
        tab.addEventListener('pointerup', (e) => this.#tabUp(e));
        tab.addEventListener('pointercancel', (e) => this.#tabUp(e, true));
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
    const closable = this.#closable(t.showing);
    view.close.hidden = !closable;
    if (closable) {
      view.close.setAttribute('aria-label', `Close ${this.#label(t.showing)}`);
      view.close.title = `Close ${this.#label(t.showing)} (Delete on its tab)`;
    }
    view.move.setAttribute('aria-label', `Move ${this.#label(t.showing)}`);
    view.move.title = `Move ${this.#label(t.showing)} (drag its tab, or Shift+F10 on it)`;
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

  /**
   * Closes a closable panel: its tab goes, and a tile left with none goes too. The focus goes to the tab its tile shows
   * now, or, if the tile went, to the focused tile's.
   */
  #close(panel: string): void {
    const ws = this.#workspace;
    if (!ws || !this.#closable(panel)) return;
    const tileId = tileOf(ws.layout, panel)?.id;
    const removed = removePanel(ws.layout, panel);
    if (!removed.ok) return;
    const next = withLayout(ws, removed);
    this.#change(next, 'close', panel);
    const shown = (tileId && find(next.layout, tileId)?.kind === 'tile' ? tileId : null) ?? next.focus;
    this.#tiles.get(shown)?.tablist.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }

  #tabKey(e: KeyboardEvent, tileId: string): void {
    const ws = this.#workspace;
    const t = ws && tiles(ws.layout).find((x) => x.id === tileId);
    if (!t) return;
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      const panel = (e.target as HTMLElement).closest<HTMLElement>('[role="tab"]')?.dataset['panel'];
      if (panel) {
        e.preventDefault();
        this.#openMenu(tileId, panel);
      }
      return;
    }
    if (e.key === 'Delete') {
      const panel = (e.target as HTMLElement).closest<HTMLElement>('[role="tab"]')?.dataset['panel'];
      if (panel && this.#closable(panel)) {
        e.preventDefault();
        this.#close(panel);
      }
      return;
    }
    const at = t.panels.indexOf(t.showing);
    const n = t.panels.length;
    const to = { ArrowRight: (at + 1) % n, ArrowLeft: (at - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const panel = t.panels[to]!;
    this.#show(panel);
    this.#tiles.get(tileId)?.tablist.querySelector<HTMLElement>(`[data-panel="${CSS.escape(panel)}"]`)?.focus();
  }

  // ---------------------------------------------------------------- arranging panels

  /** Moves a panel by an edit of the layout, and keeps the focus on its tab. */
  #arrange(panel: string, edit: (layout: Layout) => Edited): void {
    const ws = this.#workspace;
    if (!ws) return;
    const edited = edit(ws.layout);
    if (!edited.ok) return;
    const next = withLayout(ws, edited);
    const to = tileOf(next.layout, panel);
    this.#change(to ? focusTile(next, to.id) : next, 'move', panel);
    document.getElementById(`${this.#uid}-tab-${panel}`)?.focus();
  }

  /** The moves the Move menu offers for a panel in a tile: a tile of its own, or another tile to join. */
  #moves(tileId: string, panel: string): { label: string; edit: (layout: Layout) => Edited }[] {
    const ws = this.#workspace;
    const t = ws && find(ws.layout, tileId);
    if (!ws || t?.kind !== 'tile') return [];
    const out: { label: string; edit: (layout: Layout) => Edited }[] = [];
    if (t.panels.length > 1) {
      out.push({ label: 'Own tile, to the right', edit: (l) => ownTile(l, panel, tileId, 'right') });
      out.push({ label: 'Own tile, below', edit: (l) => ownTile(l, panel, tileId, 'below') });
    }
    for (const other of tiles(ws.layout)) {
      if (other.id === tileId) continue;
      out.push({ label: `Join ${other.panels.map((p) => this.#label(p)).join(', ')}`, edit: (l) => moveTab(l, panel, other.id) });
    }
    return out;
  }

  #openMenu(tileId: string, panel: string): void {
    const view = this.#tiles.get(tileId);
    if (!view) return;
    const item = (label: string, run: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sm-tile-menu-item';
      b.setAttribute('role', 'menuitem');
      b.tabIndex = -1;
      b.textContent = label;
      b.addEventListener('click', () => {
        this.#closeMenu(tileId, false);
        run();
      });
      return b;
    };
    const items = [
      ...this.#moves(tileId, panel).map((m) => item(m.label, () => this.#arrange(panel, m.edit))),
      ...(this.#panels.get(panel)?.actions ?? []).map((a) => item(a.label, a.run)),
    ];
    if (!items.length) {
      const none = document.createElement('p');
      none.className = 'sm-tile-menu-none';
      none.setAttribute('role', 'none');
      none.textContent = 'It is the only panel: nowhere to move it.';
      items.push(none as unknown as HTMLButtonElement);
    }
    view.menu.setAttribute('aria-label', `Move ${this.#label(panel)}`);
    view.menu.replaceChildren(...items);
    view.menu.hidden = false;
    view.move.setAttribute('aria-expanded', 'true');
    (view.menu.querySelector<HTMLElement>('[role="menuitem"]') ?? view.menu).focus();
    if (!view.menu.querySelector('[role="menuitem"]')) view.menu.tabIndex = -1;
  }

  #closeMenu(tileId: string, refocus: boolean): void {
    const view = this.#tiles.get(tileId);
    if (!view || view.menu.hidden) return;
    view.menu.hidden = true;
    view.move.setAttribute('aria-expanded', 'false');
    if (refocus) view.move.focus();
  }

  #menuKey(e: KeyboardEvent, tileId: string): void {
    const view = this.#tiles.get(tileId);
    if (!view) return;
    const items = Array.from(view.menu.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    const at = items.indexOf(document.activeElement as HTMLElement);
    const n = items.length;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.#closeMenu(tileId, true);
      return;
    }
    if (e.key === 'Tab') {
      this.#closeMenu(tileId, false);
      return;
    }
    if (!n) return;
    const to = { ArrowDown: (at + 1) % n, ArrowUp: (at - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    items[to]!.focus();
  }

  #tabDown(e: PointerEvent, panel: string): void {
    if (e.button !== 0 || !this.#workspace) return;
    this.#tabDrag = { panel, pointer: e.pointerId, x: e.clientX, y: e.clientY, moving: false, drop: null };
  }

  #tabMove(e: PointerEvent): void {
    const drag = this.#tabDrag;
    if (!drag || drag.pointer !== e.pointerId) return;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_START) return;
      drag.moving = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      this.classList.add('is-moving-tab');
    }
    this.#markDrop(this.#dropAt(drag.panel, e.clientX, e.clientY));
  }

  #tabUp(e: PointerEvent, cancelled = false): void {
    const drag = this.#tabDrag;
    if (!drag || drag.pointer !== e.pointerId) return;
    this.#tabDrag = null;
    if (!drag.moving) return;
    this.classList.remove('is-moving-tab');
    const drop = cancelled ? null : this.#dropAt(drag.panel, e.clientX, e.clientY);
    this.#markDrop(null);
    if (!drop) return;
    this.#arrange(drag.panel, (l) => (drop.kind === 'join' ? moveTab(l, drag.panel, drop.tile) : ownTile(l, drag.panel, drop.tile, drop.side)));
  }

  /** Where a tab dropped at a point would go, if anywhere it can: never the tile it is already alone in. */
  #dropAt(panel: string, x: number, y: number): Drop | null {
    const ws = this.#workspace;
    if (!ws) return null;
    const el = document.elementFromPoint(x, y);
    const root = el?.closest<HTMLElement>('.sm-tile');
    const id = root && this.contains(root) ? root.dataset['tile'] : undefined;
    const t = id ? find(ws.layout, id) : undefined;
    const from = tileOf(ws.layout, panel);
    if (!id || t?.kind !== 'tile' || !from) return null;
    if (el?.closest('.sm-tile-header')) return id === from.id ? null : { tile: id, kind: 'join' };
    if (id === from.id && from.panels.length === 1) return null;
    const r = root!.getBoundingClientRect();
    const across = (x - r.left) / r.width;
    const down = (y - r.top) / r.height;
    return { tile: id, kind: 'own', side: across >= down ? 'right' : 'below' };
  }

  #markDrop(drop: Drop | null): void {
    for (const [id, view] of this.#tiles) {
      const mark = drop?.tile === id ? (drop.kind === 'join' ? 'join' : drop.side) : null;
      if (mark) view.root.dataset['drop'] = mark;
      else delete view.root.dataset['drop'];
    }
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
