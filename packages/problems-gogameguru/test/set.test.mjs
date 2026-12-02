// The starter set (Milestone 6, step 6): every problem reads with the SGF kit's problem reader, as one problem with its
// answers marked by "Correct" comments and at least one right line; Files calls each file a problem; and the bundle
// holds every file, unchanged, with the credit and licence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRootNode, parseSgf, readProblems, sgfKind } from '@stonemind/sgf';
import { LEVELS, problemFiles } from '../scripts/bundle.mjs';

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = problemFiles();

test('420 problems, 140 at each level, in order of number', () => {
  assert.equal(files.length, 420);
  for (const level of LEVELS) assert.equal(files.filter((f) => f.startsWith(`${level}/`)).length, 140);
  assert.deepEqual(files.slice(0, 3), ['easy/ggg-easy-01.sgf', 'easy/ggg-easy-02.sgf', 'easy/ggg-easy-03.sgf']);
  assert.equal(files[140], 'intermediate/ggg-intermediate-01.sgf');
  assert.equal(files.at(-1), 'hard/ggg-hard-140.sgf');
});

test('every problem reads: one problem, a problem by its root, Black to play, answers marked and at least one right line', () => {
  const unread = [];
  for (const path of files) {
    const text = readFileSync(join(pkg, 'problems', path), 'utf8');
    const why = (w) => unread.push(`${path}: ${w}`);
    let problems;
    try {
      problems = readProblems(parseSgf(text).trees);
    } catch (e) {
      why(e.message);
      continue;
    }
    if (problems.length !== 1) why(`${problems.length} problems`);
    const p = problems[0];
    if (!p) continue;
    const kind = sgfKind(parseRootNode(text).node).kind;
    if (kind !== 'problem') why(`Files calls it a ${kind}`);
    if (p.toPlay !== 'B') why(`${p.toPlay} to play`);
    if (p.answers !== 'correct-comment') why(`answers ${p.answers}`);
    const right = (nodes) => nodes.some((n) => n.mark === 'right' || right(n.next));
    if (!right(p.next)) why('no right line');
  }
  assert.deepEqual(unread, []);
});

test('the bundle holds every file unchanged, with the credit and licence', () => {
  const set = JSON.parse(readFileSync(join(pkg, 'dist', 'set.json'), 'utf8'));
  assert.deepEqual(Object.keys(set.files), files);
  for (const path of files) assert.equal(set.files[path], readFileSync(join(pkg, 'problems', path), 'utf8'));
  assert.equal(set.licence, 'CC BY-NC-SA 4.0');
  assert.match(set.credit, /David Ormerod and An Younggil/);
});
