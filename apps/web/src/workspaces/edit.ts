// The preset editor's edits (Milestone 4 plan, step 4; design doc, "Tiling"), free of the DOM: what the player can do
// to the chosen tile of a preset, on the workspace kit's edits. A panel is in one tile only, so a panel already
// elsewhere in the layout moves.
import { type Edited, type Layout, type PresetSet, type Profile, type Side, addTab, find, freshPresetId, moveTab, removePanel, splitTile, tileOf } from '@stonemind/workspace';
import { PANELS, type PanelName } from './presets.js';

const ALL = Object.keys(PANELS) as PanelName[];

/**
 * The panels that can go into a new part beside or below a tile: any panel, but not the tile's only one (moving it
 * would leave nothing to split). On Mobile a preset is one tile, so none.
 */
export function splitChoices(layout: Layout, tileId: string, profile: Profile): PanelName[] {
  const t = find(layout, tileId);
  if (profile === 'mobile' || t?.kind !== 'tile') return [];
  return ALL.filter((p) => !(t.panels.length === 1 && t.panels[0] === p));
}

/** Splits a tile right or below, the panel in the new part (moved, if it was in the layout). */
export function splitWith(layout: Layout, tileId: string, side: Side, panel: string): Edited {
  let from = layout;
  if (tileOf(layout, panel)) {
    const removed = removePanel(layout, panel);
    if (!removed.ok) return removed;
    from = removed.layout;
  }
  return splitTile(from, tileId, side, panel);
}

/** The panels that can become a tab of a tile: those not in it already. */
export function tabChoices(layout: Layout, tileId: string): PanelName[] {
  const t = find(layout, tileId);
  if (t?.kind !== 'tile') return [];
  return ALL.filter((p) => !t.panels.includes(p));
}

/** Adds a panel as the tile's last tab (moved, if it was in another tile). */
export function tabWith(layout: Layout, tileId: string, panel: string): Edited {
  return tileOf(layout, panel) ? moveTab(layout, panel, tileId) : addTab(layout, tileId, panel);
}

/** A name for a new preset: "Preset 2" and so on, not taken by another preset. */
export function freshPresetName(set: PresetSet): string {
  const names = new Set(set.presets.map((p) => p.name));
  for (let i = 1; ; i++) if (!names.has(`Preset ${i}`)) return `Preset ${i}`;
}

/** A new preset's id. */
export function newPresetId(set: PresetSet): string {
  return freshPresetId(set, 'preset-');
}
