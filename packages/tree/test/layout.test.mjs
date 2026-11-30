// The lane layout: lanes for known shapes, and, on many random trees and the sample files, nothing drawn across
// anything else (checked geometrically, independently of how lanes were chosen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TreeIndex, laneLayout } from '../dist/index.js';
import { collisions, random, randomTree, sgfShape, t } from './helpers.mjs';

// Lanes by node name.
function lanes(root) {
  const tree = new TreeIndex(root);
  const layout = laneLayout(tree);
  assert.deepEqual(collisions(tree, layout), []);
  assert.equal(layout.crossings, 0);
  const out = {};
  for (let id = 0; id < tree.size; id++) out[tree.node(id).name] = layout.lane[id];
  return { lanes: out, count: layout.lanes, columns: layout.columns };
}
// A line of nodes named prefix1, prefix2, …, with `children` under the last.
const line = (prefix, length, ...children) => {
  let node = t(`${prefix}${length}`, ...children);
  for (let i = length - 1; i >= 1; i--) node = t(`${prefix}${i}`, node);
  return node;
};

test('one line: lane 0, a column per node', () => {
  const r = lanes(line('m', 5));
  assert.deepEqual(r.lanes, { m1: 0, m2: 0, m3: 0, m4: 0, m5: 0 });
  assert.equal(r.count, 1);
  assert.equal(r.columns, 5);
});

test('a variation goes in the lane below; a line keeps its lane', () => {
  const r = lanes(t('A', t('B', t('D')), t('C', t('E'))));
  assert.deepEqual(r.lanes, { A: 0, B: 0, D: 0, C: 1, E: 1 });
  assert.equal(r.count, 2);
});

test('a node\'s variations read top to bottom in their order', () => {
  assert.deepEqual(lanes(t('A', t('B'), t('C'), t('D'), t('E'))).lanes, { A: 0, B: 0, C: 1, D: 2, E: 3 });
  // Even when a later one is shorter and would fit higher.
  assert.deepEqual(lanes(t('A', t('B', t('B2', t('B3'))), line('c', 4), t('d1'))).lanes.d1, 2);
});

test('variations that don\'t overlap share a lane', () => {
  // m1 … m6; x from m1 covers columns 1–2; y from m3 covers 3–4.
  const root = t('m1', t('m2', t('m3', t('m4', t('m5', t('m6'))), line('y', 2))), line('x', 2));
  const r = lanes(root);
  assert.equal(r.lanes.x1, 1);
  assert.equal(r.lanes.y1, 1);
  assert.equal(r.count, 2);
});

test('a later variation is placed nearer its line, so an earlier, longer one passes below it', () => {
  // x from m1 covers columns 1–4; y from m3 covers 3–4. y is placed first, in lane 1; x can't share it, so it goes to
  // lane 2, its connector passing lane 1 at column 0, which y leaves free.
  const root = t('m1', t('m2', t('m3', t('m4', t('m5')), line('y', 2))), line('x', 4));
  const r = lanes(root);
  assert.equal(r.lanes.y1, 1);
  assert.equal(r.lanes.x1, 2);
});

test('a variation\'s own variations go below it', () => {
  // x from m1, and z from x1.
  const root = t('m1', t('m2', t('m3')), t('x1', t('x2', t('x3')), line('z', 2)));
  const r = lanes(root);
  assert.deepEqual([r.lanes.x1, r.lanes.z1], [1, 2]);
});

test('a comb: one short variation from every move fits in one lane', () => {
  let node = t('m200');
  for (let i = 199; i >= 1; i--) node = t(`m${i}`, node, t(`v${i}`));
  const r = lanes(node);
  for (let i = 1; i < 200; i++) assert.equal(r.lanes[`v${i}`], 1);
  assert.equal(r.count, 2);
});

test('nothing crosses, on 400 random trees of 2 to 600 nodes', () => {
  const rand = random(20261130);
  let most = 0;
  for (let i = 0; i < 400; i++) {
    const size = 2 + Math.floor(rand() * 600);
    const tree = new TreeIndex(randomTree(size, rand, i % 2 ? 0.3 : 0.1));
    const layout = laneLayout(tree);
    assert.equal(layout.crossings, 0, `tree ${i}`);
    assert.deepEqual(collisions(tree, layout), [], `tree ${i}`);
    assert.equal(layout.columns, Math.max(...Array.from({ length: tree.size }, (_, id) => tree.depth(id))) + 1);
    most = Math.max(most, layout.lanes);
  }
  assert.ok(most > 10, 'some trees need many lanes');
});

test('the FF[4] example\'s first tree', () => {
  const tree = new TreeIndex(sgfShape('ff4_ex.sgf')[0]);
  const layout = laneLayout(tree);
  assert.deepEqual(collisions(tree, layout), []);
  // The root's five variations, top to bottom; the text node's six variations below its own lane.
  const top = tree.children(tree.root).map((id) => layout.lane[id]);
  assert.deepEqual(top, [...top].sort((a, b) => a - b));
  assert.equal(layout.columns, 22);
});

test('a variation of two or more moves at every move makes a staircase, one lane each', () => {
  // Each variation's connector drops down its parent's column, which the previous move's variation covers, so that one
  // must go below: no arrangement with fewer lanes avoids a crossing.
  let node = t('m300');
  for (let i = 299; i >= 1; i--) node = t(`m${i}`, node, line(`v${i}.`, 2));
  const r = lanes(node);
  assert.equal(r.count, 300);
  for (let i = 1; i < 299; i++) assert.equal(r.lanes[`v${i}.1`], r.lanes[`v${i + 1}.1`] + 1);
});

test('deep trees lay out without recursion: 100000 moves, a variation every 1000, each with one of its own', () => {
  let node = t(0);
  const root = node;
  for (let i = 1; i < 100000; i++) {
    const next = t(i);
    node.children.push(next);
    if (i % 1000 === 0) node.children.push(line(`v${i}.`, 5, t(`v${i}.6`), line(`w${i}.`, 3)));
    node = next;
  }
  const tree = new TreeIndex(root);
  const layout = laneLayout(tree);
  assert.equal(layout.crossings, 0);
  assert.equal(layout.columns, 100000);
  assert.equal(layout.lanes, 3);
});
