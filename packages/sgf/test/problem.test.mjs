// Reading problems (Milestone 6, step 2): one problem of our own in each convention that docs/reports/problem-sources.md
// found, written for these tests (no source's file is copied).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isProblemSet, parseSgf, readProblems, sgfKind } from '../dist/index.js';

const read = (text) => readProblems(parseSgf(text).trees);
const pt = (s) => ({ x: s.charCodeAt(0) - 97, y: s.charCodeAt(1) - 97 });
/** A node's marks along a route of child places, as "mark/solves" for each node. */
const along = (p, route) => {
  let nodes = p.next;
  return route.map((i) => {
    const n = nodes[i];
    nodes = n.next;
    return `${n.mark}${n.solves ? '/solves' : ''}`;
  });
};

// A comment starting "Correct" ends a right line (GoGameGuru's convention). Two right lines after B[ba]; B[ca] fails to
// a reply; B[da] ends with Black's own move, explained, and is wrong.
const CORRECT = `(;GM[1]FF[4]SZ[19]AB[aa][ab]AW[ac][bc][cb]C[Black to play.

From our own tests.]
(;B[ba](;W[ca];B[da]C[Correct. Black lives.])(;W[da];B[ca]C[Correct]))
(;B[ca];W[ba])
(;B[da];W[ba];B[ea]C[It's a ko, but Black can do better.]))`;

test('a comment starting "Correct" marks a right answer; every other line is wrong, whoever moves last', () => {
  const [p] = read(CORRECT);
  assert.equal(p.answers, 'correct-comment');
  assert.equal(p.why, 'Right answers are marked "Correct" in the file.');
  assert.deepEqual([p.tree, p.route], [0, []]);
  assert.deepEqual(p.size, { width: 19, height: 19 });
  assert.deepEqual(p.black, [pt('aa'), pt('ab')]);
  assert.deepEqual(p.white, [pt('ac'), pt('bc'), pt('cb')]);
  assert.equal(p.goal, 'Black to play.\n\nFrom our own tests.');
  // The answers start with Black: that comes before the comment.
  assert.deepEqual([p.toPlay, p.toPlayFrom], ['B', 'first move']);
  assert.deepEqual(along(p, [0, 0, 0]), ['right', 'right', 'right/solves']);
  assert.deepEqual(along(p, [0, 1, 0]), ['right', 'right', 'right/solves']);
  assert.deepEqual(along(p, [1, 0]), ['wrong', 'wrong']);
  assert.deepEqual(along(p, [2, 0, 0]), ['wrong', 'wrong', 'wrong']);
  assert.deepEqual(p.next[0].move, { colour: 'B', at: pt('ba') });
  assert.equal(p.next[0].next[0].next[0].comment, 'Correct. Black lives.');
  assert.equal(p.next[2].next[0].next[0].comment, "It's a ko, but Black can do better.");
  // "Incorrect" is not "Correct".
  assert.equal(read('(;AB[aa];B[ba]C[Incorrect])')[0].answers, 'unreadable');
});

// The word RIGHT at a right line's last node (goproblems.com's convention), with NOTTHIS on a line that isn't allowed.
const RIGHT = '(;GM[1]FF[4]SZ[9]PL[W]AB[cc][dc]AW[bc]C[White to kill\nFORCE]' +
  '(;W[bb];B[cb];W[db]C[RIGHT White kills.])(;W[cb];B[bb]C[NOTTHIS The corner lives.])(;W[ab];B[bb]))';

test('the word RIGHT marks a right answer, and is taken out of the comments with NOTTHIS and FORCE', () => {
  const [p] = read(RIGHT);
  assert.equal(p.answers, 'right-word');
  assert.deepEqual(p.size, { width: 9, height: 9 });
  assert.deepEqual([p.toPlay, p.toPlayFrom], ['W', 'PL']);
  assert.equal(p.goal, 'White to kill');
  assert.deepEqual(along(p, [0, 0, 0]), ['right', 'right', 'right/solves']);
  assert.equal(p.next[0].next[0].next[0].comment, 'White kills.');
  assert.deepEqual(along(p, [1, 0]), ['wrong', 'wrong']);
  assert.equal(p.next[1].next[0].comment, 'The corner lives.');
  assert.deepEqual(along(p, [2, 0]), ['wrong', 'wrong']);
  // RIGHT counts only as a word, in capitals.
  assert.equal(read('(;AB[aa];B[ba]C[Alright, right.])')[0].answers, 'unreadable');
});

// A set of problems in one file, each in a child of the root, with no answers (the classical collections' form).
const SET = `(;FF[4]GM[1]SZ[19]C[A collection of our own: three problems with no answers.]
(;C[problem 1, white to play]PL[W]AB[aa][ba]AW[ca])
(;C[problem 2, black to live]AB[ab]AW[bb][cb])
(;C[problem 3]AB[ac:bd]AW[cc]))`;

test('a set of problems in the root\'s children, with no answers; who plays from PL, the comment, or not at all', () => {
  const ps = read(SET);
  assert.equal(ps.length, 3);
  assert.deepEqual(ps.map((p) => [p.tree, p.route]), [[0, [0]], [0, [1]], [0, [2]]]);
  assert.ok(ps.every((p) => p.answers === 'none' && p.next.length === 0));
  assert.equal(ps[0].why, 'The file gives no answers to this problem.');
  assert.deepEqual([ps[0].toPlay, ps[0].toPlayFrom, ps[0].goal], ['W', 'PL', 'problem 1, white to play']);
  assert.deepEqual([ps[1].toPlay, ps[1].toPlayFrom], ['B', 'comment']);
  assert.equal('toPlay' in ps[2], false);
  // A compressed rectangle is expanded.
  assert.deepEqual(ps[2].black, [pt('ac'), pt('bc'), pt('ad'), pt('bd')]);
  assert.equal(isProblemSet(parseSgf(SET).trees[0]), true);
});

test('moves with no mark: the answers can\'t be read, and every move is unknown', () => {
  const [p] = read('(;AB[aa]AW[ba](;B[ca];W[da])(;B[da]))');
  assert.equal(p.answers, 'unreadable');
  assert.match(p.why, /doesn't mark which are right/);
  assert.deepEqual(along(p, [0, 0]), ['unknown', 'unknown']);
  assert.deepEqual(along(p, [1]), ['unknown']);
});

test('several game trees, each a problem; games and an empty board hold none', () => {
  const ps = read(`${RIGHT}${CORRECT}(;GM[1]PB[a]PW[b];B[pd])`);
  assert.deepEqual(ps.map((p) => [p.tree, p.answers]), [[0, 'right-word'], [1, 'correct-comment']]);
  assert.deepEqual(read('(;GM[1]SZ[19];B[pd];W[dp])'), []);
  assert.deepEqual(read('(;GM[1]SZ[19])'), []);
});

test('a long answer line is read without recursion', () => {
  let line = '';
  for (let i = 0; i < 20000; i++) line += `;${i % 2 ? 'W' : 'B'}[${i % 2 ? 'aa' : 'bb'}]`;
  const [p] = read(`(;AB[cc]${line}C[Correct])`);
  let n = p.next[0];
  let depth = 1;
  while (n.next.length) [n, depth] = [n.next[0], depth + 1];
  assert.deepEqual([depth, n.solves, p.next[0].mark], [20000, true, 'right']);
});

test('the kind of file: a root each of whose children sets up stones is a set of problems', () => {
  const root = (text) => parseSgf(text).trees[0];
  assert.deepEqual(sgfKind(root(SET)), { kind: 'problem', why: 'It holds 3 problems, each setting up stones, and names no players or result.' });
  // One child that doesn't set up stones, or players named, and it's a game.
  assert.equal(sgfKind(root('(;SZ[19](;AB[aa])(;B[pd]))')).kind, 'game');
  assert.equal(sgfKind(root('(;PB[a](;AB[aa])(;AB[bb]))')).kind, 'game');
  assert.equal(isProblemSet(root('(;SZ[19])')), false);
});
