// The app's panels and its starting layout presets (design doc, "Tiling and layout presets"), free of the DOM. The
// workspace kit holds no Go knowledge, so the presets that name the app's panels live here (OPEN-QUESTIONS §42).
import { type Preset, type PresetSet, type Profile, defaultPreset, readExport, readPresets, split, tile, writePresets } from '@stonemind/workspace';

/** The goban types with a workspace so far. */
export type GobanType = 'play' | 'review' | 'problems';

/**
 * The panels, by name, with what their tabs say: the goban and the game panel, which each goban type has, and the
 * optional panels the player adds (Milestone 5, step 3; design doc, "Workspaces").
 */
export const PANELS = {
  goban: 'Goban',
  game: 'Game',
  tree: 'Game tree',
  analysis: 'Analysis',
  notes: 'Notes',
  territory: 'Territory',
} as const;

export type PanelName = keyof typeof PANELS;

/** The optional panels' names: every panel but the goban and the game panel. */
export type OptionalPanelName = Exclude<PanelName, 'goban' | 'game'>;

/** The optional panels, in the Apps bar's order: the player adds and closes them; a preset may name them. */
export const OPTIONAL_PANELS: readonly OptionalPanelName[] = ['tree', 'analysis', 'notes', 'territory'];

/** Whether a name is one of the optional panels. */
export function isOptionalPanel(name: string): name is OptionalPanelName {
  return (OPTIONAL_PANELS as readonly string[]).includes(name);
}

/**
 * Play's starting presets. The design's Play preset is the goban with the game panel beside it (coach and notes
 * join it when they exist); "Game below" puts the game panel under the board, for tall windows. Mobile shows one panel
 * at a time, so its preset is the order of the tabs.
 */
function playPresets(profile: Profile): Preset[] {
  if (profile === 'mobile') return [{ id: 'play', name: 'Play', type: 'play', layout: tile('t1', ['goban', 'game']) }];
  const beside = profile === 'desktop' ? 0.66 : 0.6;
  return [
    { id: 'play', name: 'Play', type: 'play', layout: split('s1', 'right', beside, tile('t1', ['goban']), tile('t2', ['game'])) },
    { id: 'play-below', name: 'Game below', type: 'play', layout: split('s1', 'below', 0.7, tile('t1', ['goban']), tile('t2', ['game'])) },
  ];
}

/**
 * Review's starting presets: as Play's, the goban with the game panel beside it or below it. The panels (game tree,
 * notes, analysis, territory) join them in later steps.
 */
function reviewPresets(profile: Profile): Preset[] {
  if (profile === 'mobile') return [{ id: 'review', name: 'Review', type: 'review', layout: tile('t1', ['goban', 'game']) }];
  const beside = profile === 'desktop' ? 0.66 : 0.6;
  return [
    { id: 'review', name: 'Review', type: 'review', layout: split('s1', 'right', beside, tile('t1', ['goban']), tile('t2', ['game'])) },
    { id: 'review-below', name: 'Game below', type: 'review', layout: split('s1', 'below', 0.7, tile('t1', ['goban']), tile('t2', ['game'])) },
  ];
}

/**
 * Problems' starting presets (Milestone 6, step 4). The design's: the goban, cropped to the problem, with the problem
 * panel above and the game tree and notes as tabs below, beside it; "Problem below" puts the panels under the board, for
 * tall windows. Mobile shows one panel at a time.
 */
function problemsPresets(profile: Profile): Preset[] {
  if (profile === 'mobile') return [{ id: 'problems', name: 'Problems', type: 'problems', layout: tile('t1', ['goban', 'game']) }];
  const beside = profile === 'desktop' ? 0.62 : 0.56;
  const panels = (dir: 'below' | 'right') => split('s2', dir, 0.68, tile('t2', ['game']), tile('t3', ['tree', 'notes']));
  return [
    { id: 'problems', name: 'Problems', type: 'problems', layout: split('s1', 'right', beside, tile('t1', ['goban']), panels('below')) },
    { id: 'problems-below', name: 'Problem below', type: 'problems', layout: split('s1', 'below', 0.62, tile('t1', ['goban']), panels('right')) },
  ];
}

/** A profile's starting presets. */
export function startingPresets(profile: Profile): PresetSet {
  return {
    version: 1,
    profile,
    presets: [...playPresets(profile), ...reviewPresets(profile), ...problemsPresets(profile)],
    defaults: { play: 'play', review: 'review', problems: 'problems' },
  };
}

/**
 * The presets a profile uses: the player's saved ones (the presets file's text, if there is one), and for any goban
 * type the file has no preset for, the starting ones.
 */
export function profilePresets(profile: Profile, saved: string | null): { readonly set: PresetSet; readonly problems: readonly string[] } {
  const start = startingPresets(profile);
  if (saved === null) return { set: start, problems: [] };
  const read = readPresets(saved, profile);
  if (!read.set) return { set: start, problems: read.problems };
  const missing = start.presets.filter((p) => !defaultPreset(read.set!, p.type));
  const defaults = { ...Object.fromEntries(Object.entries(start.defaults).filter(([type]) => missing.some((p) => p.type === type))), ...read.set.defaults };
  return { set: { ...read.set, presets: [...read.set.presets, ...missing], defaults }, problems: read.problems };
}

/**
 * The profiles in an exported layouts file, each as the app uses it: a goban type the file has no preset for gets its
 * starting presets. Profiles the file doesn't have aren't in the result.
 */
export function importedPresets(text: string): { readonly sets: readonly PresetSet[]; readonly problems: readonly string[] } {
  const read = readExport(text);
  return { sets: read.sets.map((set) => profilePresets(set.profile, writePresets(set)).set), problems: read.problems };
}
