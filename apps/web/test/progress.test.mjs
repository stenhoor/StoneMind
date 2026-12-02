// Progress through problem sets (src/problems/progress.ts), on the built module (Milestone 6, step 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROGRESS_PATH,
  emptyProgress,
  fileProgressText,
  loadProgress,
  nextUnsolved,
  problemKey,
  readProgress,
  statusOf,
  updateProgress,
  withCounts,
  withTries,
  writeProgress,
} from '../dist/js/problems/progress.js';

const solved = { moves: [{ colour: 'B', at: { x: 3, y: 3 } }], outcome: 'solved', hint: false };
const failed = { moves: [{ colour: 'B', at: 'pass' }], outcome: 'failed', hint: true };
const shown = { moves: [], outcome: 'shown', hint: false };

test('a problem\'s key and status: solved once a try solves it, a solution shown not counting', () => {
  assert.equal(problemKey('/set/a.sgf', 0, []), '/set/a.sgf#0');
  assert.equal(problemKey('/b.sgf', 1, [4]), '/b.sgf#1/4');
  let p = emptyProgress();
  assert.equal(statusOf(p, 'k'), 'new');
  p = withTries(p, 'k', [failed, shown]);
  assert.equal(statusOf(p, 'k'), 'tried');
  p = withTries(p, 'k', [failed, shown, solved]);
  assert.equal(statusOf(p, 'k'), 'solved');
});

test('the file read back; what can\'t be read is left out, and a file that can\'t be read at all is empty', () => {
  const p = withCounts(withTries(emptyProgress(), '/a.sgf#0', [solved, failed]), { '/a.sgf': 3 });
  assert.deepEqual(readProgress(writeProgress(p)), p);
  assert.deepEqual(readProgress('{'), emptyProgress());
  assert.deepEqual(readProgress('{"version":2}'), emptyProgress());
  const damaged = readProgress(JSON.stringify({ version: 1, problems: { a: { tries: [solved, { outcome: 'won' }] }, b: 'x' }, files: { '/a.sgf': -1, '/b.sgf': 2 } }));
  assert.deepEqual(damaged, { version: 1, problems: { a: { tries: [solved] } }, files: { '/b.sgf': 2 } });
});

test('the next problem not yet solved, going round; none when every other is solved', () => {
  assert.equal(nextUnsolved(['solved', 'new', 'tried'], 0), 1);
  assert.equal(nextUnsolved(['new', 'solved', 'solved'], 1), 0);
  assert.equal(nextUnsolved(['tried', 'solved', 'solved'], 0), undefined);
  assert.equal(nextUnsolved(['new'], 0), undefined);
});

test('Files\' words for a file: solved of how many, or nothing before it\'s tried', () => {
  let p = withCounts(emptyProgress(), { '/a.sgf': 5 });
  assert.equal(fileProgressText(p, '/a.sgf'), '0 of 5 solved');
  assert.equal(fileProgressText(p, '/b.sgf'), null);
  p = withTries(withTries(p, '/a.sgf#0/1', [solved]), '/a.sgf#0/2', [failed]);
  assert.equal(fileProgressText(p, '/a.sgf'), '1 of 5 solved');
  // Another file whose name starts the same isn't counted.
  p = withTries(p, '/a.sgf2#0', [solved]);
  assert.equal(fileProgressText(p, '/a.sgf'), '1 of 5 solved');
  assert.equal(fileProgressText(withTries(emptyProgress(), '/c.sgf#0', [solved]), '/c.sgf'), '1 solved');
});

test('changes are read, made and written in turn, so two at once both stay: under Web Locks, and without them', async () => {
  const files = new Map();
  const store = {
    stat: async (path) => (files.has(path) ? { kind: 'file', path } : null),
    read: async (path) => new Blob([files.get(path)]),
    write: async (path, text) => {
      await new Promise((r) => setTimeout(r, 5));
      files.set(path, text);
    },
  };
  assert.deepEqual(await loadProgress(store), emptyProgress());
  await Promise.all([
    updateProgress(store, (p) => withTries(p, 'a', [solved])),
    updateProgress(store, (p) => withTries(p, 'b', [failed])),
  ]);
  assert.deepEqual(Object.keys(readProgress(files.get(PROGRESS_PATH)).problems).sort(), ['a', 'b']);
  // Without Web Locks (Node before 24, say): one after another in this page.
  const saved = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true, writable: true });
  try {
    files.clear();
    await Promise.all([
      updateProgress(store, (p) => withTries(p, 'c', [solved])),
      updateProgress(store, (p) => withTries(p, 'd', [failed])),
    ]);
    assert.deepEqual(Object.keys(readProgress(files.get(PROGRESS_PATH)).problems).sort(), ['c', 'd']);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: saved, configurable: true, writable: true });
  }
});
