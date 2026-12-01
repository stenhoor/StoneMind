// The open workspaces as saved between visits (Milestone 4 plan, step 3: they come back after a reload), free of the
// DOM. Each is the workspace kit's layout state with its goban type's own data (for Play, its game), in one JSON file.
import { type Workspace, parseWorkspace } from '@stonemind/workspace';

export const WORKSPACES_PATH = '/settings/workspaces.json';

export interface SavedWorkspace {
  readonly workspace: Workspace;
  /** The goban type's own data, which that type reads back (Play: its game and new-game choices). */
  readonly data: unknown;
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

const TYPES = new Set(['play']);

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
    else workspaces.push({ workspace: ws.value, data: (entry as Record<string, unknown>)['data'] ?? null });
  }
  const current = workspaces.some((w) => w.workspace.id === d['current']) ? (d['current'] as string) : (workspaces[0]?.workspace.id ?? null);
  return { desk: { version: 1, workspaces, current }, problems };
}

/** An id for a new workspace, not used by any open one. */
export function freshWorkspaceId(ids: readonly string[]): string {
  const used = new Set(ids);
  for (let i = 1; ; i++) if (!used.has(`w${i}`)) return `w${i}`;
}
