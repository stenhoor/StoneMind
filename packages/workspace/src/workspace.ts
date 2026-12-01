// A workspace's layout state (design doc, "Workspaces" and "Tiling and layout presets"): the preset it follows, its own
// copy of the layout (so dragging a split changes the workspace, not the preset), its maximised tile and its focused
// tile. Its goban, source and game session are the app's.
import {
  type Edited,
  type Layout,
  type Parsed,
  type Tile,
  addTab,
  find,
  panels,
  pathTo,
  splitTile,
  parseLayout,
  ratios,
  tileOf,
  tiles,
  withRatios,
} from './layout.js';
import type { Preset } from './presets.js';

export interface Workspace {
  readonly id: string;
  /** The goban type, such as the app's "play". */
  readonly type: string;
  /** Its name, from its source (for an SGF, its players or file name). */
  readonly name: string;
  /** The preset it follows. */
  readonly preset: string;
  /** Its own layout: the preset's, with the workspace's own splits, tabs and added panels. */
  readonly layout: Layout;
  /** The tile filling the workspace, if one is maximised. */
  readonly maximised: string | null;
  /** The focused tile, where an added panel goes. */
  readonly focus: string;
}

/** A new workspace following a preset. Its first tile has the focus. */
export function openWorkspace(id: string, name: string, preset: Preset): Workspace {
  return { id, type: preset.type, name, preset: preset.id, layout: preset.layout, maximised: null, focus: tiles(preset.layout)[0]!.id };
}

/** The workspace with a new layout from an edit; a maximised or focused tile that is gone is let go. */
export function withLayout(ws: Workspace, edited: Edited): Workspace {
  if (!edited.ok) return ws;
  const layout = edited.layout;
  const isTile = (id: string | null) => id !== null && find(layout, id)?.kind === 'tile';
  return { ...ws, layout, maximised: isTile(ws.maximised) ? ws.maximised : null, focus: isTile(ws.focus) ? ws.focus : tiles(layout)[0]!.id };
}

/** Reset splits: the preset's ratios, on the splits the workspace still shares with it. */
export function resetSplits(ws: Workspace, preset: Preset): Workspace {
  return { ...ws, layout: withRatios(ws.layout, ratios(preset.layout)) };
}

/**
 * Switches to another preset of the workspace's type. The layout becomes the preset's; panels the workspace has that
 * the preset doesn't are kept, as tabs of the preset's last tile. The panel showing in the focused tile stays showing,
 * and its tile takes the focus; in the other tiles, a tab that was showing stays showing.
 */
export function usePreset(ws: Workspace, preset: Preset): Workspace {
  let layout = preset.layout;
  const last = () => tiles(layout).at(-1)!.id;
  for (const p of panels(ws.layout)) {
    if (!tileOf(layout, p)) {
      const added = addTab(layout, last(), p);
      if (added.ok) layout = added.layout;
    }
  }
  const focused = tiles(ws.layout).find((t) => t.id === ws.focus)?.showing;
  const showing = new Set(tiles(ws.layout).map((t) => t.showing));
  layout = tiles(layout).reduce<Layout>((l, t) => {
    const show = focused && t.panels.includes(focused) ? focused : t.panels.find((p) => showing.has(p));
    return show && show !== t.showing ? replaceShowing(l, t.id, show) : l;
  }, layout);
  const focus = (focused && tileOf(layout, focused)?.id) ?? tiles(layout)[0]!.id;
  return { ...ws, preset: preset.id, layout, maximised: null, focus };
}

function replaceShowing(layout: Layout, tileId: string, panel: string): Layout {
  if (layout.kind === 'tile') return layout.id === tileId ? { ...layout, showing: panel } : layout;
  return { ...layout, first: replaceShowing(layout.first, tileId, panel), second: replaceShowing(layout.second, tileId, panel) };
}

export interface AddPanelOptions {
  /** Panels whose tile an added panel never joins or splits, such as the app's goban: they stay in view. */
  readonly keepClear?: readonly string[];
  /** Whether the panel gets a tile of its own (the default), or a tab, as a layout of one tile must have it. */
  readonly ownTile?: boolean;
}

/**
 * Adds a panel the workspace doesn't show (design doc, decided 2026-12-01: what the app does on its own never covers
 * the board). It gets a tile of its own, split below the focused tile, or, if that tile holds a panel to keep clear,
 * below the nearest tile that doesn't; with every tile kept clear, the focused one is split to the right. Without
 * `ownTile`, it is a tab of that tile instead. It takes the focus. A panel already there is shown.
 */
export function addPanel(ws: Workspace, panel: string, options: AddPanelOptions = {}): Workspace {
  const at = tileOf(ws.layout, panel);
  if (at) return { ...ws, layout: replaceShowing(ws.layout, at.id, panel), focus: at.id };
  const keep = options.keepClear ?? [];
  const clear = (t: Tile) => !t.panels.some((p) => keep.includes(p));
  const all = tiles(ws.layout);
  const focused = all.find((t) => t.id === ws.focus) ?? all[0]!;
  const target = clear(focused) ? focused : nearest(ws.layout, focused.id, clear);
  const edited =
    options.ownTile === false
      ? addTab(ws.layout, (target ?? focused).id, panel)
      : target
        ? splitTile(ws.layout, target.id, 'below', panel)
        : splitTile(ws.layout, focused.id, 'right', panel);
  const next = withLayout(ws, edited);
  const added = tileOf(next.layout, panel);
  return added ? { ...next, focus: added.id } : next;
}

/** The tile nearest another that passes a test: the first, in reading order, under the closest split around it. */
function nearest(layout: Layout, tileId: string, test: (t: Tile) => boolean): Tile | undefined {
  const path = pathTo(layout, tileId);
  for (let i = path.length - 2; i >= 0; i--) {
    const s = path[i]!;
    if (s.kind !== 'split') continue;
    const other = s.first === path[i + 1] ? s.second : s.first;
    const found = tiles(other).find(test);
    if (found) return found;
  }
  return undefined;
}

export function focusTile(ws: Workspace, tileId: string): Workspace {
  return find(ws.layout, tileId)?.kind === 'tile' ? { ...ws, focus: tileId } : ws;
}

/** Maximise: one tile fills the workspace. */
export function maximise(ws: Workspace, tileId: string): Workspace {
  return find(ws.layout, tileId)?.kind === 'tile' ? { ...ws, maximised: tileId, focus: tileId } : ws;
}

/** Restore: the layout comes back. */
export function restore(ws: Workspace): Workspace {
  return { ...ws, maximised: null };
}

/** The tiles on screen: the maximised one alone, or all of them. */
export function visibleTiles(ws: Workspace): Tile[] {
  const all = tiles(ws.layout);
  return ws.maximised ? all.filter((t) => t.id === ws.maximised) : all;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isName = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** Reads a workspace from JSON data, checking all of it, as `parseLayout` does. */
export function parseWorkspace(value: unknown, at = 'workspace'): Parsed<Workspace> {
  if (!isObject(value)) return { ok: false, problems: [`${at}: not an object`] };
  const problems: string[] = [];
  for (const key of ['id', 'type', 'name', 'preset', 'focus'] as const) {
    if (!isName(value[key])) problems.push(`${at}.${key}: not a non-empty string`);
  }
  const layout = parseLayout(value['layout'], `${at}.layout`);
  if (!layout.ok) problems.push(...layout.problems);
  const maximised = value['maximised'];
  if (maximised !== null && !isName(maximised)) problems.push(`${at}.maximised: not null or a tile id`);
  if (layout.ok) {
    for (const key of ['focus', 'maximised'] as const) {
      const id = value[key];
      if (isName(id) && find(layout.value, id)?.kind !== 'tile') problems.push(`${at}.${key}: no tile has the id "${id}"`);
    }
  }
  if (problems.length || !layout.ok) return { ok: false, problems };
  const v = value as Record<string, string>;
  return { ok: true, value: { id: v['id']!, type: v['type']!, name: v['name']!, preset: v['preset']!, layout: layout.value, maximised: (maximised as string | null) ?? null, focus: v['focus']! } };
}
