// Progress through problem sets (Milestone 6, step 5), free of the DOM: each problem's tries, kept in one JSON file in
// the settings folder (the owner's decision, 2026-12-02), until the materials kit exists. OPEN-QUESTIONS 61.
//
// - **A problem's key** is its file, which game tree, and where in it: a set in one file and a folder of files are kept
//   alike, and a problem keeps its progress in any set it is opened in.
// - **Its status** comes from its tries: `solved` once a try solved it (a solution shown doesn't count), `tried` if it
//   has tries but none solved it, `new` with none.
// - **How many problems a file holds** is kept when Problems reads it, so Files can say "3 of 5 solved".
// - **Two tabs** may change it at once: each change reads the file, changes one problem, and writes it, under one Web
//   Lock, so neither loses the other's.
import type { FileStore } from '@stonemind/files';
import type { ProblemTry } from '@stonemind/session';

export const PROGRESS_PATH = '/settings/problems-progress.json';
const LOCK = 'stonemind.problems-progress';

export type ProblemStatus = 'solved' | 'tried' | 'new';

export interface Progress {
  readonly version: 1;
  /** Each problem's tries, by its key. */
  readonly problems: Readonly<Record<string, { readonly tries: readonly ProblemTry[] }>>;
  /** How many problems each file holds, by its path, as last read. */
  readonly files: Readonly<Record<string, number>>;
}

export const emptyProgress = (): Progress => ({ version: 1, problems: {}, files: {} });

/** A problem's key: its file, its game tree, and its route there. */
export function problemKey(path: string, tree: number, route: readonly number[]): string {
  return `${path}#${tree}${route.length ? `/${route.join('/')}` : ''}`;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const isTry = (t: unknown): t is ProblemTry =>
  isObject(t) && Array.isArray(t['moves']) && ['solved', 'failed', 'shown'].includes(t['outcome'] as string) && typeof t['hint'] === 'boolean';

/** Reads the progress file's text; what can't be read is left out, and a file that can't be read at all is empty. */
export function readProgress(text: string): Progress {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return emptyProgress();
  }
  if (!isObject(data) || data['version'] !== 1) return emptyProgress();
  const problems: Record<string, { tries: ProblemTry[] }> = {};
  if (isObject(data['problems'])) {
    for (const [key, entry] of Object.entries(data['problems'])) {
      if (isObject(entry) && Array.isArray(entry['tries'])) problems[key] = { tries: entry['tries'].filter(isTry) };
    }
  }
  const files: Record<string, number> = {};
  if (isObject(data['files'])) {
    for (const [path, n] of Object.entries(data['files'])) if (Number.isInteger(n) && (n as number) >= 0) files[path] = n as number;
  }
  return { version: 1, problems, files };
}

export function writeProgress(progress: Progress): string {
  return `${JSON.stringify(progress)}\n`;
}

/** A problem's status, from its tries. */
export function statusOf(progress: Progress, key: string): ProblemStatus {
  const tries = progress.problems[key]?.tries ?? [];
  if (tries.some((t) => t.outcome === 'solved')) return 'solved';
  return tries.length ? 'tried' : 'new';
}

/** With a problem's tries set. */
export function withTries(progress: Progress, key: string, tries: readonly ProblemTry[]): Progress {
  return { ...progress, problems: { ...progress.problems, [key]: { tries } } };
}

/** With how many problems files hold. */
export function withCounts(progress: Progress, counts: Readonly<Record<string, number>>): Progress {
  return { ...progress, files: { ...progress.files, ...counts } };
}

/**
 * The place of the next problem not yet solved after `at`, going round to the start; undefined if every other problem
 * is solved.
 */
export function nextUnsolved(statuses: readonly ProblemStatus[], at: number): number | undefined {
  for (let i = 1; i < statuses.length; i++) {
    const j = (at + i) % statuses.length;
    if (statuses[j] !== 'solved') return j;
  }
  return undefined;
}

/** How many of a file's problems are solved, and how many it holds if known: Files' words for it, or null if none. */
export function fileProgressText(progress: Progress, path: string): string | null {
  const prefix = `${path}#`;
  const solved = Object.keys(progress.problems).filter((k) => k.startsWith(prefix) && statusOf(progress, k) === 'solved').length;
  const tried = Object.keys(progress.problems).filter((k) => k.startsWith(prefix) && statusOf(progress, k) !== 'new').length;
  const count = progress.files[path];
  if (!tried && count === undefined) return null;
  return count === undefined ? `${solved} solved` : `${solved} of ${count} solved`;
}

/** The progress file as it is now. */
export async function loadProgress(store: FileStore): Promise<Progress> {
  if ((await store.stat(PROGRESS_PATH))?.kind !== 'file') return emptyProgress();
  return readProgress(await (await store.read(PROGRESS_PATH)).text());
}

/** This page's changes, one after another, where Web Locks aren't offered. */
let queue: Promise<unknown> = Promise.resolve();

/**
 * Changes the progress file: read, changed and written one change at a time, under one Web Lock so tabs don't lose each
 * other's changes (or, without Web Locks, one after another in this page).
 */
export async function updateProgress(store: FileStore, change: (p: Progress) => Progress): Promise<Progress> {
  const run = async () => {
    const next = change(await loadProgress(store));
    await store.write(PROGRESS_PATH, writeProgress(next));
    return next;
  };
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (locks) return (await locks.request(LOCK, run)) as Progress;
  const done = queue.then(run, run);
  queue = done.catch(() => undefined);
  return done;
}
