// A layout: how a workspace's panels tile its space (design doc, "Tiling and layout presets"). It is a tree of splits.
// Each split puts its second part to the right of its first, or below it, with the first part's share of the space
// as its ratio. Each leaf is a tile holding one panel, or several as tabs, with one showing.
//
// Layouts are plain JSON data, and every edit gives a new layout. Panels are names the app gives; the kit knows nothing
// about what they are.

/** Where a split puts its second part: to the right of the first, or below it. */
export type Side = 'right' | 'below';

export interface Tile {
  readonly kind: 'tile';
  readonly id: string;
  /** The panels, as tabs, in order. Never empty, and a panel is in one tile only. */
  readonly panels: readonly string[];
  /** The tab showing: one of `panels`. */
  readonly showing: string;
}

export interface Split {
  readonly kind: 'split';
  readonly id: string;
  readonly side: Side;
  /** The first part's share of the space, between 0 and 1 (not either). */
  readonly ratio: number;
  readonly first: Layout;
  readonly second: Layout;
}

export type Layout = Tile | Split;

/** A rectangle, in any unit (the view uses CSS pixels). */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Why an edit was refused. */
export type Refused =
  | 'no-tile' // no tile has that id
  | 'no-split' // no split has that id
  | 'no-panel' // no tile holds that panel
  | 'panel-present' // the panel is already in the layout
  | 'last-tile' // the only tile can't be removed
  | 'alone' // the panel is alone in that tile: it has a tile of its own already
  | 'bad-ratio'; // the ratio isn't a number

export type Edited = { readonly ok: true; readonly layout: Layout } | { readonly ok: false; readonly reason: Refused };

/** The smallest share a ratio may give either part, so that neither disappears. */
export const MIN_RATIO = 0.05;

// ------------------------------------------------------------------ reading a layout

/** A tile holding the given panels, the first showing. */
export function tile(id: string, panels: readonly string[], showing: string = panels[0] ?? ''): Tile {
  return { kind: 'tile', id, panels: [...panels], showing };
}

/** A split of two parts. */
export function split(id: string, side: Side, ratio: number, first: Layout, second: Layout): Split {
  return { kind: 'split', id, side, ratio, first, second };
}

/** Every node, parents before children, first parts before second (reading order for tiles). */
export function nodes(layout: Layout): Layout[] {
  const out: Layout[] = [];
  const walk = (n: Layout) => {
    out.push(n);
    if (n.kind === 'split') {
      walk(n.first);
      walk(n.second);
    }
  };
  walk(layout);
  return out;
}

/** The tiles, in reading order: a split's first part before its second. */
export function tiles(layout: Layout): Tile[] {
  return nodes(layout).filter((n): n is Tile => n.kind === 'tile');
}

export function splits(layout: Layout): Split[] {
  return nodes(layout).filter((n): n is Split => n.kind === 'split');
}

/** Every panel, in reading order. */
export function panels(layout: Layout): string[] {
  return tiles(layout).flatMap((t) => t.panels);
}

export function find(layout: Layout, id: string): Layout | undefined {
  return nodes(layout).find((n) => n.id === id);
}

/** The tile holding a panel. */
export function tileOf(layout: Layout, panel: string): Tile | undefined {
  return tiles(layout).find((t) => t.panels.includes(panel));
}

/** An id not yet used in the layout: the prefix and the smallest number free. */
export function freshId(layout: Layout, prefix: string): string {
  const used = new Set(nodes(layout).map((n) => n.id));
  for (let i = 1; ; i++) if (!used.has(`${prefix}${i}`)) return `${prefix}${i}`;
}

// ------------------------------------------------------------------ editing

/** The layout with one node replaced, found by id. */
function replace(layout: Layout, id: string, by: (n: Layout) => Layout): Layout {
  if (layout.id === id) return by(layout);
  if (layout.kind === 'tile') return layout;
  const first = replace(layout.first, id, by);
  const second = replace(layout.second, id, by);
  return first === layout.first && second === layout.second ? layout : { ...layout, first, second };
}

const ok = (layout: Layout): Edited => ({ ok: true, layout });
const refused = (reason: Refused): Edited => ({ ok: false, reason });

/**
 * Splits a tile: the tile keeps the first part, and a new tile with the panel takes the second, to the right or below.
 * The ratio is the old tile's share.
 */
export function splitTile(layout: Layout, tileId: string, side: Side, panel: string, ratio = 0.5): Edited {
  const t = find(layout, tileId);
  if (t?.kind !== 'tile') return refused('no-tile');
  if (tileOf(layout, panel)) return refused('panel-present');
  if (!Number.isFinite(ratio)) return refused('bad-ratio');
  const splitId = freshId(layout, 's');
  const newTile = tile(freshId(layout, 't'), [panel]);
  return ok(replace(layout, tileId, (old) => split(splitId, side, clamp(ratio), old, newTile)));
}

/** Adds a panel as a tab of a tile, at the end, and shows it. */
export function addTab(layout: Layout, tileId: string, panel: string): Edited {
  const t = find(layout, tileId);
  if (t?.kind !== 'tile') return refused('no-tile');
  if (tileOf(layout, panel)) return refused('panel-present');
  return ok(replace(layout, tileId, () => tile(t.id, [...t.panels, panel], panel)));
}

/** Shows a panel's tab in its tile. */
export function showTab(layout: Layout, panel: string): Edited {
  const t = tileOf(layout, panel);
  if (!t) return refused('no-panel');
  return ok(t.showing === panel ? layout : replace(layout, t.id, () => tile(t.id, t.panels, panel)));
}

/** Removes a tile; the other part of its split takes the split's place. */
export function removeTile(layout: Layout, tileId: string): Edited {
  const t = find(layout, tileId);
  if (t?.kind !== 'tile') return refused('no-tile');
  if (layout.id === tileId) return refused('last-tile');
  const cut = (n: Layout): Layout => {
    if (n.kind === 'tile') return n;
    if (n.first.id === tileId) return n.second;
    if (n.second.id === tileId) return n.first;
    const first = cut(n.first);
    const second = cut(n.second);
    return first === n.first && second === n.second ? n : { ...n, first, second };
  };
  return ok(cut(layout));
}

/**
 * Removes a panel. Its tile shows the tab after it (or before it, if it was last); a tile left with no panels is
 * removed. The last panel of the last tile can't be removed.
 */
export function removePanel(layout: Layout, panel: string): Edited {
  const t = tileOf(layout, panel);
  if (!t) return refused('no-panel');
  if (t.panels.length === 1) return removeTile(layout, t.id);
  const at = t.panels.indexOf(panel);
  const rest = t.panels.filter((p) => p !== panel);
  const showing = t.showing === panel ? (rest[Math.min(at, rest.length - 1)] ?? rest[0]!) : t.showing;
  return ok(replace(layout, t.id, () => tile(t.id, rest, showing)));
}

/** Moves a panel to the end of another tile's tabs, and shows it there. Its old tile goes if left empty. */
export function moveTab(layout: Layout, panel: string, tileId: string): Edited {
  const from = tileOf(layout, panel);
  if (!from) return refused('no-panel');
  const to = find(layout, tileId);
  if (to?.kind !== 'tile') return refused('no-tile');
  if (from.id === tileId) return showTab(layout, panel);
  const removed = removePanel(layout, panel);
  if (!removed.ok) return removed;
  return addTab(removed.layout, tileId, panel);
}

/**
 * Moves a panel out to a tile of its own, split off a tile to the right or below (its old tile, or another). Its old tile
 * goes if left empty. A panel alone in its tile can't be split off that same tile.
 */
export function ownTile(layout: Layout, panel: string, tileId: string, side: Side, ratio = 0.5): Edited {
  const from = tileOf(layout, panel);
  if (!from) return refused('no-panel');
  if (find(layout, tileId)?.kind !== 'tile') return refused('no-tile');
  if (from.id === tileId && from.panels.length === 1) return refused('alone');
  const removed = removePanel(layout, panel);
  if (!removed.ok) return removed;
  return splitTile(removed.layout, tileId, side, panel, ratio);
}

/** The nodes from the root down to a node, both included; empty if it isn't in the layout. */
export function pathTo(layout: Layout, id: string): Layout[] {
  if (layout.id === id) return [layout];
  if (layout.kind === 'tile') return [];
  for (const part of [layout.first, layout.second]) {
    const below = pathTo(part, id);
    if (below.length) return [layout, ...below];
  }
  return [];
}

function clamp(ratio: number): number {
  return Math.min(1 - MIN_RATIO, Math.max(MIN_RATIO, ratio));
}

/** Sets a split's ratio, kept between MIN_RATIO and 1 - MIN_RATIO. */
export function setRatio(layout: Layout, splitId: string, ratio: number): Edited {
  const s = find(layout, splitId);
  if (s?.kind !== 'split') return refused('no-split');
  if (!Number.isFinite(ratio)) return refused('bad-ratio');
  return ok(replace(layout, splitId, () => ({ ...s, ratio: clamp(ratio) })));
}

/** Each split's ratio, by id. */
export function ratios(layout: Layout): Record<string, number> {
  return Object.fromEntries(splits(layout).map((s) => [s.id, s.ratio]));
}

/** The layout with the given ratios on the splits that have them (Reset splits, from a preset's). */
export function withRatios(layout: Layout, given: Readonly<Record<string, number>>): Layout {
  const set = (n: Layout): Layout => {
    if (n.kind === 'tile') return n;
    const r = given[n.id];
    const first = set(n.first);
    const second = set(n.second);
    const ratio = r !== undefined && Number.isFinite(r) ? clamp(r) : n.ratio;
    return first === n.first && second === n.second && ratio === n.ratio ? n : { ...n, ratio, first, second };
  };
  return set(layout);
}

// ------------------------------------------------------------------ geometry

/**
 * Where every node goes in a box: each split gives its first part its ratio of the space left after the gap between
 * the parts, and its second part the rest. The rectangles are by node id.
 */
export function rects(layout: Layout, box: Rect, gap = 0): Map<string, Rect> {
  const out = new Map<string, Rect>();
  const place = (n: Layout, r: Rect) => {
    out.set(n.id, r);
    if (n.kind === 'tile') return;
    if (n.side === 'right') {
      const room = Math.max(0, r.width - gap);
      const a = room * n.ratio;
      place(n.first, { x: r.x, y: r.y, width: a, height: r.height });
      place(n.second, { x: r.x + a + gap, y: r.y, width: room - a, height: r.height });
    } else {
      const room = Math.max(0, r.height - gap);
      const a = room * n.ratio;
      place(n.first, { x: r.x, y: r.y, width: r.width, height: a });
      place(n.second, { x: r.x, y: r.y + a + gap, width: r.width, height: room - a });
    }
  };
  place(layout, box);
  return out;
}

/** The smallest size a layout fits in when no tile may be smaller than `minTile`. */
export function minSize(layout: Layout, minTile: Size, gap = 0): Size {
  if (layout.kind === 'tile') return minTile;
  const a = minSize(layout.first, minTile, gap);
  const b = minSize(layout.second, minTile, gap);
  return layout.side === 'right'
    ? { width: a.width + gap + b.width, height: Math.max(a.height, b.height) }
    : { width: Math.max(a.width, b.width), height: a.height + gap + b.height };
}

/**
 * The nearest ratio to the one asked for at which no tile on either side of the split is smaller than `minTile`, in
 * the box the layout fills. Where both sides can't fit, the space is shared in proportion to what each needs.
 */
export function fitRatio(layout: Layout, splitId: string, ratio: number, box: Rect, minTile: Size, gap = 0): number {
  const s = find(layout, splitId);
  const r = rects(layout, box, gap).get(splitId);
  if (s?.kind !== 'split' || !r) return clamp(ratio);
  const along = (size: Size) => (s.side === 'right' ? size.width : size.height);
  const room = Math.max(0, along(r) - gap);
  const needA = along(minSize(s.first, minTile, gap));
  const needB = along(minSize(s.second, minTile, gap));
  if (needA + needB >= room || room === 0) return clamp(needA / (needA + needB || 1));
  return clamp(Math.min(1 - needB / room, Math.max(needA / room, ratio)));
}

// ------------------------------------------------------------------ JSON

export type Parsed<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problems: readonly string[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/**
 * Reads a layout from JSON data, checking all of it: each node's shape, ids unique and not empty, ratios strictly
 * between 0 and 1, tiles with panels, the showing tab one of them, and no panel twice. Any problem refuses the whole
 * layout, with every problem found and where.
 */
export function parseLayout(value: unknown, at = 'layout'): Parsed<Layout> {
  const problems: string[] = [];
  const ids = new Set<string>();
  const seen = new Set<string>();
  const read = (v: unknown, path: string): Layout | undefined => {
    if (!isObject(v)) return void problems.push(`${path}: not an object`);
    const id = v['id'];
    if (!isId(id)) problems.push(`${path}.id: not a non-empty string`);
    else if (ids.has(id)) problems.push(`${path}.id: "${id}" is used twice`);
    else ids.add(id);
    if (v['kind'] === 'tile') {
      const list = v['panels'];
      if (!Array.isArray(list) || list.length === 0 || !list.every(isId)) {
        return void problems.push(`${path}.panels: not a list of panel names`);
      }
      for (const p of list) {
        if (seen.has(p)) problems.push(`${path}.panels: "${p}" is in the layout twice`);
        seen.add(p);
      }
      const showing = v['showing'];
      if (typeof showing !== 'string' || !list.includes(showing)) problems.push(`${path}.showing: not one of its panels`);
      return isId(id) ? tile(id, list, String(showing)) : undefined;
    }
    if (v['kind'] === 'split') {
      const side = v['side'];
      const ratio = v['ratio'];
      if (side !== 'right' && side !== 'below') problems.push(`${path}.side: not "right" or "below"`);
      if (typeof ratio !== 'number' || !(ratio > 0 && ratio < 1)) problems.push(`${path}.ratio: not a number between 0 and 1`);
      const first = read(v['first'], `${path}.first`);
      const second = read(v['second'], `${path}.second`);
      return first && second && isId(id) ? split(id, side as Side, ratio as number, first, second) : undefined;
    }
    problems.push(`${path}.kind: not "tile" or "split"`);
    return undefined;
  };
  const layout = read(value, at);
  return layout && problems.length === 0 ? { ok: true, value: layout } : { ok: false, problems };
}
