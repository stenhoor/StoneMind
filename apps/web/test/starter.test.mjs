// The starter set's copy into Files (src/problems/starter.ts) and coalesced refreshes (src/files/coalesce.ts), on the
// built modules (Milestone 6, step 6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coalesced } from '../dist/js/files/coalesce.js';
import { STARTER_FOLDER, addStarterSet, hasStarterSet, readmeText, starterPath } from '../dist/js/problems/starter.js';

const SET = {
  name: 'Weekly Go Problems',
  credit: 'Go Game Guru’s Weekly Go Problems, by David Ormerod and An Younggil (8 dan pro)',
  source: 'https://github.com/gogameguru/go-problems',
  licence: 'CC BY-NC-SA 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  changes: 'Two files changed by StoneMind.',
  files: { 'easy/ggg-easy-01.sgf': '(;A)', 'intermediate/ggg-intermediate-01.sgf': '(;B)', 'hard/ggg-hard-01.sgf': '(;C)', 'other/x.sgf': '(;D)', '../evil.sgf': '(;E)' },
};

/** A store in memory, with what it was asked to write. */
const memoryStore = () => {
  const files = new Map();
  const writes = [];
  return {
    files,
    writes,
    stat: async (path) => (files.has(path) ? { kind: 'file', path } : [...files.keys()].some((p) => p.startsWith(`${path}/`)) ? { kind: 'directory', path } : null),
    write: async (path, text) => {
      writes.push(path);
      files.set(path, text);
    },
  };
};

test('each level goes in a numbered folder of its own; other paths are refused', () => {
  assert.equal(starterPath('easy/ggg-easy-01.sgf'), `${STARTER_FOLDER}/1 Easy/ggg-easy-01.sgf`);
  assert.equal(starterPath('intermediate/ggg-intermediate-140.sgf'), `${STARTER_FOLDER}/2 Intermediate/ggg-intermediate-140.sgf`);
  assert.equal(starterPath('hard/ggg-hard-7.sgf'), `${STARTER_FOLDER}/3 Hard/ggg-hard-7.sgf`);
  for (const path of ['other/x.sgf', '../evil.sgf', 'easy/../x.sgf', 'easy/a/b.sgf', 'easy/notes.txt', 'easy/']) assert.equal(starterPath(path), null, path);
});

test('the README gives the credit, the source, the licence and the changes', () => {
  const text = readmeText(SET);
  for (const part of ['David Ormerod and An Younggil', SET.source, 'CC BY-NC-SA 4.0', SET.licenceUrl, 'not for commercial', 'MIT', SET.changes]) assert.ok(text.includes(part), part);
});

test('adding the set writes its problems and README; adding it again writes only what is missing', async () => {
  const store = memoryStore();
  assert.equal(await hasStarterSet(store), false);
  const progress = [];
  assert.equal(await addStarterSet(store, async () => SET, (done, count) => progress.push(`${done}/${count}`)), 4);
  assert.deepEqual(store.writes, [
    `${STARTER_FOLDER}/1 Easy/ggg-easy-01.sgf`,
    `${STARTER_FOLDER}/2 Intermediate/ggg-intermediate-01.sgf`,
    `${STARTER_FOLDER}/3 Hard/ggg-hard-01.sgf`,
    `${STARTER_FOLDER}/README.txt`,
  ]);
  assert.deepEqual(progress, ['1/4', '2/4', '3/4', '4/4']);
  assert.equal(await hasStarterSet(store), true);

  // The player changed one problem and deleted another: only the deleted one comes back.
  store.files.set(`${STARTER_FOLDER}/1 Easy/ggg-easy-01.sgf`, '(;mine)');
  store.files.delete(`${STARTER_FOLDER}/3 Hard/ggg-hard-01.sgf`);
  store.writes.length = 0;
  assert.equal(await addStarterSet(store, async () => SET), 1);
  assert.deepEqual(store.writes, [`${STARTER_FOLDER}/3 Hard/ggg-hard-01.sgf`]);
  assert.equal(store.files.get(`${STARTER_FOLDER}/1 Easy/ggg-easy-01.sgf`), '(;mine)');
});

test('coalesced: never two runs at once, one more run after calls made meanwhile, and each call waits for a run after it', async () => {
  let runs = 0;
  let active = 0;
  let most = 0;
  let release;
  const fn = coalesced(async () => {
    runs++;
    active++;
    most = Math.max(most, active);
    await new Promise((r) => (release = r));
    active--;
  });
  const first = fn();
  const later = [fn(), fn(), fn()];
  assert.equal(runs, 1);
  release();
  await first;
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(runs, 2);
  let settled = false;
  const waiting = Promise.all(later).then(() => (settled = true));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(settled, false, 'calls made during the first run wait for the second');
  release();
  await waiting;
  assert.equal(most, 1);
  assert.equal(runs, 2);
  // A failed run doesn't stop the next.
  const failing = coalesced(async () => {
    throw new Error('no');
  });
  await assert.rejects(failing(), /no/);
  await assert.rejects(failing(), /no/);
});
