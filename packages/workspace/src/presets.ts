// Layout presets and device profiles (design doc, "Tiling and layout presets" and "Device profiles").
//
// - A preset is a named layout for one goban type. The type is a name the app gives (the kit has no Go knowledge).
// - Each profile (mobile, tablet, desktop) keeps its own presets, in one JSON file, and a default preset for each type.
// - On Mobile one panel shows at a time, so a mobile preset is a single tile: its tabs are the order of the panels.
import { type Layout, type Parsed, parseLayout } from './layout.js';

export type Profile = 'mobile' | 'tablet' | 'desktop';

export const PROFILES: readonly Profile[] = ['mobile', 'tablet', 'desktop'];

/** The widths, of the app, at which Tablet and then Desktop start. Player settings; these are the defaults. */
export interface ProfileWidths {
  readonly tablet: number;
  readonly desktop: number;
}

export const PROFILE_WIDTHS: ProfileWidths = { tablet: 760, desktop: 1180 };

/** The profile for the app's width: Mobile below the tablet width, Tablet below the desktop width, else Desktop. */
export function profileFor(width: number, widths: ProfileWidths = PROFILE_WIDTHS): Profile {
  if (width < widths.tablet) return 'mobile';
  if (width < widths.desktop) return 'tablet';
  return 'desktop';
}

export interface Preset {
  readonly id: string;
  readonly name: string;
  /** The goban type it belongs to, such as the app's "play". */
  readonly type: string;
  readonly layout: Layout;
}

/** One profile's presets, as stored. */
export interface PresetSet {
  readonly version: 1;
  readonly profile: Profile;
  readonly presets: readonly Preset[];
  /** The default preset's id, by goban type. */
  readonly defaults: Readonly<Record<string, string>>;
}

/** Where a profile's presets are kept in the player's storage. */
export function presetsPath(profile: Profile): string {
  return `/settings/layouts-${profile}.json`;
}

/** The default preset of a type: the one named default, else the type's first. */
export function defaultPreset(set: PresetSet, type: string): Preset | undefined {
  const id = set.defaults[type];
  return set.presets.find((p) => p.type === type && p.id === id) ?? set.presets.find((p) => p.type === type);
}

/** The presets of a type, in order. */
export function presetsOf(set: PresetSet, type: string): Preset[] {
  return set.presets.filter((p) => p.type === type);
}

export type PresetRefused = 'no-preset' | 'mobile-one-tile' | 'last-of-type';
export type PresetEdited = { readonly ok: true; readonly set: PresetSet } | { readonly ok: false; readonly reason: PresetRefused };

/** Makes a preset its type's default. */
export function setDefault(set: PresetSet, presetId: string): PresetEdited {
  const p = set.presets.find((x) => x.id === presetId);
  if (!p) return { ok: false, reason: 'no-preset' };
  return { ok: true, set: { ...set, defaults: { ...set.defaults, [p.type]: p.id } } };
}

/** Adds a preset, or replaces the one with its id. A mobile preset must be a single tile. */
export function savePreset(set: PresetSet, preset: Preset): PresetEdited {
  if (set.profile === 'mobile' && preset.layout.kind !== 'tile') return { ok: false, reason: 'mobile-one-tile' };
  const at = set.presets.findIndex((p) => p.id === preset.id);
  const presets = at < 0 ? [...set.presets, preset] : set.presets.map((p, i) => (i === at ? preset : p));
  return { ok: true, set: { ...set, presets } };
}

/** Deletes a preset. A type keeps at least one; if the default goes, the type's first left becomes the default. */
export function deletePreset(set: PresetSet, presetId: string): PresetEdited {
  const p = set.presets.find((x) => x.id === presetId);
  if (!p) return { ok: false, reason: 'no-preset' };
  if (presetsOf(set, p.type).length === 1) return { ok: false, reason: 'last-of-type' };
  const presets = set.presets.filter((x) => x.id !== presetId);
  const defaults = { ...set.defaults };
  if (defaults[p.type] === presetId) defaults[p.type] = presets.find((x) => x.type === p.type)!.id;
  return { ok: true, set: { ...set, presets, defaults } };
}

/** A preset id not yet used in the set: the prefix and the smallest number free. */
export function freshPresetId(set: PresetSet, prefix = 'preset-'): string {
  const used = new Set(set.presets.map((p) => p.id));
  for (let i = 1; ; i++) if (!used.has(`${prefix}${i}`)) return `${prefix}${i}`;
}

// ------------------------------------------------------------------ JSON

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isName = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** Reads one preset, checking all of it, as `parseLayout` does for its layout. */
export function parsePreset(value: unknown, profile: Profile, at = 'preset'): Parsed<Preset> {
  if (!isObject(value)) return { ok: false, problems: [`${at}: not an object`] };
  const problems: string[] = [];
  const { id, name, type } = value;
  if (!isName(id)) problems.push(`${at}.id: not a non-empty string`);
  if (!isName(name)) problems.push(`${at}.name: not a non-empty string`);
  if (!isName(type)) problems.push(`${at}.type: not a non-empty string`);
  const layout = parseLayout(value['layout'], `${at}.layout`);
  if (!layout.ok) problems.push(...layout.problems);
  else if (profile === 'mobile' && layout.value.kind !== 'tile') problems.push(`${at}.layout: a mobile preset is one tile`);
  if (problems.length || !layout.ok) return { ok: false, problems };
  return { ok: true, value: { id: id as string, name: name as string, type: type as string, layout: layout.value } };
}

/** What reading a profile's presets gave: the presets that are whole, and every problem with the rest. */
export interface ReadPresets {
  /** Undefined when the file itself can't be used (not JSON, another profile's, or a version this kit doesn't know). */
  readonly set: PresetSet | undefined;
  readonly problems: readonly string[];
}

/**
 * Reads a profile's presets file. A damaged preset is reported and left out, never half-used; a default naming a
 * preset that isn't there is reported and dropped.
 */
export function readPresets(text: string, profile: Profile): ReadPresets {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { set: undefined, problems: [`not JSON: ${e instanceof Error ? e.message : String(e)}`] };
  }
  if (!isObject(data)) return { set: undefined, problems: ['not an object'] };
  if (data['version'] !== 1) return { set: undefined, problems: [`version ${JSON.stringify(data['version'])} is not one this kit reads (1)`] };
  if (data['profile'] !== profile) return { set: undefined, problems: [`it is for the ${JSON.stringify(data['profile'])} profile, not "${profile}"`] };
  const problems: string[] = [];
  const presets: Preset[] = [];
  const list = Array.isArray(data['presets']) ? data['presets'] : (problems.push('presets: not a list'), []);
  list.forEach((v, i) => {
    const p = parsePreset(v, profile, `presets[${i}]`);
    if (!p.ok) problems.push(...p.problems);
    else if (presets.some((x) => x.id === p.value.id)) problems.push(`presets[${i}].id: "${p.value.id}" is used twice`);
    else presets.push(p.value);
  });
  const defaults: Record<string, string> = {};
  const given = data['defaults'];
  if (given !== undefined && !isObject(given)) problems.push('defaults: not an object');
  for (const [type, id] of Object.entries(isObject(given) ? given : {})) {
    if (presets.some((p) => p.type === type && p.id === id)) defaults[type] = id as string;
    else problems.push(`defaults.${type}: no preset of that type has the id ${JSON.stringify(id)}`);
  }
  return { set: { version: 1, profile, presets, defaults }, problems };
}

/** A profile's presets as the file's text. */
export function writePresets(set: PresetSet): string {
  return `${JSON.stringify({ version: set.version, profile: set.profile, presets: set.presets, defaults: set.defaults }, null, 2)}\n`;
}

/** All profiles' presets in one file, for export; read back with `readExport`. */
export interface ProfilesExport {
  readonly stonemind: 'layouts';
  readonly version: 1;
  readonly profiles: readonly PresetSet[];
}

export function writeExport(sets: readonly PresetSet[]): string {
  const data: ProfilesExport = { stonemind: 'layouts', version: 1, profiles: sets };
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** Reads an export: each profile in it, as `readPresets` reads one, with problems named by profile. */
export function readExport(text: string): { readonly sets: readonly PresetSet[]; readonly problems: readonly string[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { sets: [], problems: [`not JSON: ${e instanceof Error ? e.message : String(e)}`] };
  }
  if (!isObject(data) || data['stonemind'] !== 'layouts') return { sets: [], problems: ['not a StoneMind layouts export'] };
  if (data['version'] !== 1) return { sets: [], problems: [`version ${JSON.stringify(data['version'])} is not one this kit reads (1)`] };
  const sets: PresetSet[] = [];
  const problems: string[] = [];
  for (const [i, v] of (Array.isArray(data['profiles']) ? data['profiles'] : []).entries()) {
    const profile = isObject(v) ? v['profile'] : undefined;
    if (!PROFILES.includes(profile as Profile)) {
      problems.push(`profiles[${i}]: no known profile`);
      continue;
    }
    if (sets.some((s) => s.profile === profile)) {
      problems.push(`profiles[${i}]: "${String(profile)}" is in the file twice`);
      continue;
    }
    const read = readPresets(JSON.stringify(v), profile as Profile);
    problems.push(...read.problems.map((p) => `${String(profile)}: ${p}`));
    if (read.set) sets.push(read.set);
  }
  return { sets, problems };
}
