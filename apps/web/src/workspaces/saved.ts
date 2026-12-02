// The open workspaces as saved between visits (Milestone 4 plan, step 3: they come back after a reload), free of the
// DOM. Each is the workspace kit's layout state with its goban type's own data (for Play, its game), in one JSON file.
import { PROFILES, type Profile, type Workspace, parseWorkspace } from '@stonemind/workspace';

export const WORKSPACES_PATH = '/settings/workspaces.json';

export interface SavedWorkspace {
  readonly workspace: Workspace;
  /** The goban type's own data, which that type reads back (Play: its game and new-game choices). */
  readonly data: unknown;
  /** The device profile the workspace is laid out for (from step 4; a file without it is read as the profile now). */
  readonly profile?: Profile;
  /** Its layouts in the other profiles it has been shown in, to go back to when the profile changes back. */
  readonly layouts?: Partial<Record<Profile, Workspace>>;
}

export interface SavedDesk {
  readonly version: 1;
  readonly workspaces: readonly SavedWorkspace[];
  /** The workspace shown, by id. */
  readonly current: string | null;
}

export const EMPTY_DESK: SavedDesk = { version: 1, workspaces: [], current: null };

export function writeDesk(desk: SavedDesk): string {
  return `${JSON.stringify(desk)}\n`;
}

const TYPES = new Set(['play', 'review', 'problems']);

/**
 * Reads the saved workspaces. A damaged workspace, or one of a type this app doesn't have, is left out and reported;
 * the rest come back. A current workspace that isn't there gives way to the first.
 */
export function readDesk(text: string): { readonly desk: SavedDesk; readonly problems: readonly string[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { desk: EMPTY_DESK, problems: [`not JSON: ${e instanceof Error ? e.message : String(e)}`] };
  }
  if (typeof data !== 'object' || data === null || (data as Record<string, unknown>)['version'] !== 1) {
    return { desk: EMPTY_DESK, problems: ['not a version 1 workspaces file'] };
  }
  const d = data as Record<string, unknown>;
  const problems: string[] = [];
  const workspaces: SavedWorkspace[] = [];
  for (const [i, entry] of (Array.isArray(d['workspaces']) ? d['workspaces'] : []).entries()) {
    const ws = parseWorkspace((entry as Record<string, unknown> | null)?.['workspace'], `workspaces[${i}]`);
    if (!ws.ok) problems.push(...ws.problems);
    else if (!TYPES.has(ws.value.type)) problems.push(`workspaces[${i}]: no goban type "${ws.value.type}"`);
    else if (workspaces.some((w) => w.workspace.id === ws.value.id)) problems.push(`workspaces[${i}]: the id "${ws.value.id}" is used twice`);
    else {
      const e = entry as Record<string, unknown>;
      const profile = PROFILES.find((p) => p === e['profile']);
      const layouts: Partial<Record<Profile, Workspace>> = {};
      const given = e['layouts'];
      for (const p of PROFILES) {
        const value = typeof given === 'object' && given !== null ? (given as Record<string, unknown>)[p] : undefined;
        if (value === undefined || p === profile) continue;
        const other = parseWorkspace(value, `workspaces[${i}].layouts.${p}`);
        if (other.ok) layouts[p] = other.value;
        else problems.push(...other.problems);
      }
      workspaces.push({ workspace: ws.value, data: e['data'] ?? null, ...(profile ? { profile } : {}), ...(Object.keys(layouts).length ? { layouts } : {}) });
    }
  }
  const current = workspaces.some((w) => w.workspace.id === d['current']) ? (d['current'] as string) : (workspaces[0]?.workspace.id ?? null);
  return { desk: { version: 1, workspaces, current }, problems };
}

/** An id for a new workspace, not used by any open one. */
export function freshWorkspaceId(ids: readonly string[]): string {
  const used = new Set(ids);
  for (let i = 1; ; i++) if (!used.has(`w${i}`)) return `w${i}`;
}
