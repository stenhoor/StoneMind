// The starter set (Milestone 6, step 6): Go Game Guru's Weekly Go Problems, 420 from easy to hard, shipped with the app
// under their own licence, CC BY-NC-SA 4.0 (@stonemind/problems-gogameguru). The owner's decisions (2026-12-02): it is
// copied into Files when the player asks, from Problems or Files, as a folder of its own with a README that gives the
// credit and the licence, and the player owns the copy like any file. OPEN-QUESTIONS 63.
//
// - **The site serves it as one file,** starter/gogameguru.json, made by the package's build.
// - **The folder:** GoGameGuru problems, with 1 Easy, 2 Intermediate and 3 Hard, so a set opened on the whole folder
//   goes from easy to hard.
// - **Adding it again** writes only the files missing from the folder: a problem the player deleted comes back, and
//   nothing the player changed is replaced.
// The paths and the README are free of the DOM; adding it needs a store and a way to fetch the set.
import type { FileStore } from '@stonemind/files';

export const STARTER_FOLDER = '/GoGameGuru problems';
export const STARTER_COUNT = 420;
const LEVELS: Readonly<Record<string, string>> = { easy: '1 Easy', intermediate: '2 Intermediate', hard: '3 Hard' };

/** The set as the site serves it. */
export interface StarterSet {
  readonly name: string;
  readonly credit: string;
  readonly source: string;
  readonly licence: string;
  readonly licenceUrl: string;
  readonly changes: string;
  /** Each problem file's text, by its path in the package ("easy/ggg-easy-01.sgf"). */
  readonly files: Readonly<Record<string, string>>;
}

/** Who made the set and its licence, in a line for the page. */
export const STARTER_CREDIT = 'Go Game Guru’s Weekly Go Problems, by David Ormerod and An Younggil (8 dan pro). CC BY-NC-SA 4.0.';
export const STARTER_LICENCE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';

/** Where a problem file of the set goes in Files, or null for a path that isn't one. */
export function starterPath(path: string): string | null {
  const parts = path.split('/');
  const level = parts.length === 2 ? LEVELS[parts[0]!] : undefined;
  const name = parts[1];
  return level && name && /^[\w.-]+\.sgf$/.test(name) ? `${STARTER_FOLDER}/${level}/${name}` : null;
}

/** The README written beside the problems: the credit, the licence and the changes, so they go with the copy. */
export function readmeText(set: StarterSet): string {
  return [
    `${set.name}`,
    '',
    `${set.credit}.`,
    `From ${set.source}`,
    '',
    `Licence: ${set.licence} (${set.licenceUrl}). You may share and adapt these problems with credit, not for commercial`,
    'purposes, and copies you adapt keep the same licence. StoneMind itself is under the MIT licence; these problems are',
    'not.',
    '',
    set.changes,
    '',
  ].join('\n');
}

const isSet = (v: unknown): v is StarterSet => {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return ['name', 'credit', 'source', 'licence', 'licenceUrl', 'changes'].every((k) => typeof s[k] === 'string')
    && typeof s['files'] === 'object' && s['files'] !== null && Object.values(s['files']).every((t) => typeof t === 'string');
};

/** The set from the site. */
export async function fetchStarterSet(): Promise<StarterSet> {
  const response = await fetch(new URL('../../starter/gogameguru.json', import.meta.url));
  if (!response.ok) throw new Error(`the set couldn’t be fetched (${response.status})`);
  const set: unknown = await response.json();
  if (!isSet(set)) throw new Error('the set’s file isn’t as expected');
  return set;
}

/** Whether Files has the set's folder. */
export async function hasStarterSet(store: FileStore): Promise<boolean> {
  return (await store.stat(STARTER_FOLDER))?.kind === 'directory';
}

/**
 * Copies the set into Files, writing only the files missing from its folder; gives how many were written. `onProgress`
 * is told how many of the set's files are done.
 */
export async function addStarterSet(store: FileStore, fetchSet: () => Promise<StarterSet> = fetchStarterSet, onProgress?: (done: number, count: number) => void): Promise<number> {
  const set = await fetchSet();
  const files = Object.entries(set.files).flatMap(([path, text]) => {
    const to = starterPath(path);
    return to ? [[to, text] as const] : [];
  });
  files.push([`${STARTER_FOLDER}/README.txt`, readmeText(set)]);
  let written = 0;
  for (const [index, [path, text]] of files.entries()) {
    if (!(await store.stat(path))) {
      await store.write(path, text);
      written++;
    }
    onProgress?.(index + 1, files.length);
  }
  return written;
}
