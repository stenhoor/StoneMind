// Navigation, on hand-built trees and on the sample files' trees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TreeIndex } from '../dist/index.js';
import { sgfShape, t } from './helpers.mjs';

// A ─ B ─ D ─ F
//  ╲ C    ╲ E
//  ╲ G ─ H
const sample = () => t('A', t('B', t('D', t('F')), t('E')), t('C'), t('G', t('H')));
const names = (tree, ids) => ids.map((id) => tree.node(id).name);

test('ids are in preorder; parent, children, depth and place', () => {
  const tree = new TreeIndex(sample());
  assert.equal(tree.size, 8);
  assert.deepEqual(names(tree, [0, 1, 2, 3, 4, 5, 6, 7]), ['A', 'B', 'D', 'F', 'E', 'C', 'G', 'H']);
  assert.equal(tree.root, 0);
  assert.equal(tree.parent(0), undefined);
  assert.equal(tree.parent(4), 1);
  assert.deepEqual(names(tree, tree.children(0)), ['B', 'C', 'G']);
  assert.deepEqual(tree.children(3), []);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((id) => tree.depth(id)), [0, 1, 2, 3, 2, 1, 1, 2]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((id) => tree.place(id)), [0, 0, 0, 0, 1, 1, 2, 0]);
  const root = sample();
  const other = new TreeIndex(root);
  assert.equal(other.id(root.children[2]), 6);
  assert.equal(other.id(t('A')), undefined);
});

test('variations: siblings, next and previous', () => {
  const tree = new TreeIndex(sample());
  assert.deepEqual(names(tree, tree.variations(5)), ['B', 'C', 'G']);
  assert.deepEqual(tree.variations(0), [0]);
  assert.equal(tree.nextVariation(1), 5);
  assert.equal(tree.nextVariation(5), 6);
  assert.equal(tree.nextVariation(6), undefined);
  assert.equal(tree.previousVariation(6), 5);
  assert.equal(tree.previousVariation(1), undefined);
  assert.equal(tree.nextVariation(0), undefined);
  assert.equal(tree.previousVariation(0), undefined);
});

test('lines, the main line, and paths', () => {
  const tree = new TreeIndex(sample());
  assert.deepEqual(names(tree, tree.line()), ['A', 'B', 'D', 'F']);
  assert.deepEqual(names(tree, tree.line(6)), ['G', 'H']);
  assert.equal(tree.node(tree.lineEnd(4)).name, 'E');
  assert.equal(tree.node(tree.lineEnd(1)).name, 'F');
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((id) => tree.onMainLine(id)), [true, true, true, true, false, false, false, false]);
  assert.deepEqual(names(tree, tree.path(7)), ['A', 'G', 'H']);
  assert.deepEqual(tree.path(0), [0]);
  assert.deepEqual(tree.route(4), [0, 1]);
  assert.deepEqual(tree.route(7), [2, 0]);
  assert.equal(tree.follow([2, 0]), 7);
  assert.equal(tree.follow([]), 0);
  assert.equal(tree.follow([3]), undefined);
});

test('ids out of range are refused; a node in two places is refused', () => {
  const tree = new TreeIndex(sample());
  for (const id of [-1, 8, 1.5, NaN]) assert.throws(() => tree.node(id), RangeError);
  const shared = t('S');
  assert.throws(() => new TreeIndex(t('A', shared, shared)), /appears twice/);
});

test('another shape of node, through a children function', () => {
  const tree = new TreeIndex({ v: 1, kids: [{ v: 2, kids: [] }, { v: 3, kids: [] }] }, (n) => n.kids);
  assert.equal(tree.size, 3);
  assert.equal(tree.node(tree.nextVariation(1)).v, 3);
});

test('the FF[4] example\'s trees', () => {
  const [one, two] = sgfShape('ff4_ex.sgf');
  const tree = new TreeIndex(one);
  // The root, then five variations, each a line of this many nodes (counted with the SGF kit): moves, setup, markup,
  // text (whose first node has six variations, the first of them four), and time.
  assert.deepEqual(tree.children(tree.root).map((id) => tree.line(id).length), [13, 4, 4, 3, 21]);
  assert.equal(tree.line().length, 14);
  const text = tree.children(tree.root)[3];
  const below = tree.children(text);
  assert.equal(below.length, 6);
  assert.equal(tree.children(below[0]).length, 4);
  assert.equal(tree.size, 54);
  // Every node's route leads back to it.
  for (let id = 0; id < tree.size; id++) assert.equal(tree.follow(tree.route(id)), id);
  const second = new TreeIndex(two);
  // Its root, a first move, then three games' variations.
  assert.equal(second.size, 8);
  assert.equal(second.line().length, 3);
  assert.equal(second.children(1).length, 3);
});

test('an OGS game, written as one nested variation per move, is one main line', () => {
  const [root] = sgfShape('ogs-chinese-60000028.sgf');
  const tree = new TreeIndex(root);
  assert.equal(tree.line().length, tree.size);
  assert.equal(tree.size, 216);
  assert.ok(tree.onMainLine(tree.size - 1));
});

test('deep trees: 100000 nodes in one line', () => {
  let node = t(0);
  const root = node;
  for (let i = 1; i < 100000; i++) node = node.children[0] = t(i);
  const tree = new TreeIndex(root);
  assert.equal(tree.line().length, 100000);
  assert.equal(tree.path(99999).length, 100000);
  assert.equal(tree.lineEnd(0), 99999);
  assert.ok(tree.onMainLine(99999));
});
