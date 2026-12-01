// The drawing's geometry (src/draw.ts): each node at its cell's centre, the joins along a lane, straight down a
// diagonal, and down a column then a diagonal; the drawing's size; and scrolling the least that shows a point. And the
// stylesheet: every colour a token.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TREE_CELL, TreeIndex, laneLayout, scrollToShow, treeDrawing } from '../dist/index.js';
import { random, randomTree, t } from './helpers.mjs';

const cell = { width: 10, height: 20 };

test('nodes at the centre of their cells; a line joined along its lane, variations down and across', () => {
  // r - a - b - c, with b2 a variation of b (lane 1) and a2 a variation of a, pushed to lane 2 by b2's line.
  const root = t('r', t('a', t('b', t('c')), t('b2', t('c2'))), t('a2', t('b3', t('c3', t('d3')))));
  const tree = new TreeIndex(root);
  const layout = laneLayout(tree);
  const d = treeDrawing(tree, layout, cell);
  const id = (name) => [...Array(tree.size).keys()].find((i) => tree.node(i).name === name);
  const at = (name) => d.at[id(name)];
  assert.deepEqual(at('r'), { x: 5, y: 10 });
  assert.deepEqual(at('c'), { x: 35, y: 10 });
  assert.deepEqual([layout.lane[id('b2')], layout.lane[id('a2')]], [1, 2]);
  assert.deepEqual(at('b2'), { x: 25, y: 30 });
  const edge = (name) => d.edges.find((e) => e.to === id(name)).d;
  assert.equal(edge('c'), 'M25 10H35', 'along the lane');
  assert.equal(edge('b2'), 'M15 10L25 30', 'the lane just below: a diagonal');
  assert.equal(edge('a2'), 'M5 10V30L15 50', 'two lanes below: down the column to the lane above, then a diagonal');
  assert.equal(edge('c2'), 'M25 30H35');
  assert.deepEqual([d.width, d.height], [layout.columns * 10, layout.lanes * 20]);
  assert.equal(d.edges.length, tree.size - 1);
  assert.deepEqual(d.edges.map((e) => e.to), [...Array(tree.size).keys()].slice(1), 'in id order');
});

test('on random trees: every node in its own cell, inside the drawing, and every join from its parent to it', () => {
  const rand = random(7);
  for (let n = 0; n < 50; n++) {
    const tree = new TreeIndex(randomTree(1 + Math.floor(rand() * 300), rand));
    const layout = laneLayout(tree);
    const d = treeDrawing(tree, layout);
    const cells = new Set(d.at.map((p) => `${p.x},${p.y}`));
    assert.equal(cells.size, tree.size, 'no two nodes in one cell');
    for (const p of d.at) assert.ok(p.x > 0 && p.x < d.width && p.y > 0 && p.y < d.height);
    for (const e of d.edges) {
      const from = d.at[e.from];
      const to = d.at[e.to];
      assert.equal(e.from, tree.parent(e.to));
      assert.ok(e.d.startsWith(`M${from.x} ${from.y}`) && e.d.endsWith(`${to.x}${e.d.includes('L') ? ` ${to.y}` : ''}`), e.d);
    }
  }
  assert.deepEqual(TREE_CELL, { width: 34, height: 34 });
});

test('scrolling to show a point: not at all when it shows, else the least that shows it with the margin', () => {
  assert.equal(scrollToShow(100, 300, 250, 34), 100);
  assert.equal(scrollToShow(100, 300, 110, 34), 76);
  assert.equal(scrollToShow(100, 300, 390, 34), 124);
  assert.equal(scrollToShow(0, 300, 10, 34), 0, 'never before the start');
});

test('the stylesheet takes every colour from a token, and every variable it uses is the brand’s', () => {
  const tokens = readFileSync(createRequire(import.meta.url).resolve('@stonemind/brand/tokens.css'), 'utf8');
  const defined = new Set([...tokens.matchAll(/^\s*--([\w-]+):/gm)].map((m) => m[1]));
  const css = readFileSync(new URL('../styles/tree.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|(?<![-\w])(?:white|black)\b/gi) ?? [], []);
  const used = [...new Set([...css.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]))];
  for (const name of used) assert.ok(defined.has(name), `--${name} isn't one of the brand's tokens`);
});
