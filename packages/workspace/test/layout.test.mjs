import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_RATIO, addTab, ownTile, pathTo, find, fitRatio, freshId, minSize, moveTab, panels, parseLayout, ratios, rects, removePanel, removeTile,
  setRatio, showTab, split, splitTile, tile, tileOf, tiles, withRatios,
} from '../dist/index.js';
import { done, draw, play, review } from './helpers.mjs';

test('reading a layout: tiles in reading order, panels, finding nodes, fresh ids', () => {
  const l = review();
  assert.deepEqual(tiles(l).map((t) => t.id), ['t1', 't2', 't3', 't4']);
  assert.deepEqual(panels(l), ['goban', 'analysis', 'tree', 'notes']);
  assert.equal(tileOf(l, 'tree').id, 't3');
  assert.equal(tileOf(l, 'coach'), undefined);
  assert.equal(find(l, 's3').side, 'right');
  assert.equal(freshId(l, 't'), 't5');
  assert.equal(freshId(tile('t2', ['a']), 't'), 't1');
});

test('splitting a tile right or below: the old tile is first, the new one second, with fresh ids', () => {
  const l = done(splitTile(play(), 't2', 'right', 'analysis', 0.3));
  assert.equal(draw(l), '(t1[*goban] |0.66 ((t2[*game] |0.3 t4[*analysis]) /0.4 t3[*coach,notes]))');
  const below = done(splitTile(tile('t1', ['goban']), 't1', 'below', 'notes'));
  assert.equal(draw(below), '(t1[*goban] /0.5 t2[*notes])');
  assert.equal(below.id, 's1');
  assert.deepEqual(splitTile(play(), 't9', 'right', 'x'), { ok: false, reason: 'no-tile' });
  assert.deepEqual(splitTile(play(), 's1', 'right', 'x'), { ok: false, reason: 'no-tile' });
  assert.deepEqual(splitTile(play(), 't1', 'right', 'notes'), { ok: false, reason: 'panel-present' });
  assert.deepEqual(splitTile(play(), 't1', 'right', 'x', Number.NaN), { ok: false, reason: 'bad-ratio' });
  assert.equal(done(splitTile(play(), 't1', 'right', 'x', 2)).first.ratio, 1 - MIN_RATIO);
});

test('tabs: added at the end and shown, shown, moved between tiles, removed', () => {
  let l = done(addTab(play(), 't2', 'analysis'));
  assert.equal(draw(l.second.first), 't2[game,*analysis]');
  l = done(showTab(l, 'game'));
  assert.equal(draw(l.second.first), 't2[*game,analysis]');
  assert.equal(done(showTab(l, 'game')), l, 'showing the tab already showing changes nothing');
  assert.deepEqual(showTab(l, 'x'), { ok: false, reason: 'no-panel' });
  assert.deepEqual(addTab(l, 't1', 'notes'), { ok: false, reason: 'panel-present' });
  // Moving notes to the game tile; moving within a tile only shows it.
  l = done(moveTab(l, 'notes', 't2'));
  assert.equal(draw(l), '(t1[*goban] |0.66 (t2[game,analysis,*notes] /0.4 t3[*coach]))');
  assert.equal(draw(done(moveTab(l, 'game', 't2')).second.first), 't2[*game,analysis,notes]');
  // Moving a tile's only panel away removes the tile.
  l = done(moveTab(l, 'coach', 't1'));
  assert.equal(draw(l), '(t1[goban,*coach] |0.66 t2[game,analysis,*notes])');
  assert.deepEqual(moveTab(l, 'x', 't1'), { ok: false, reason: 'no-panel' });
  assert.deepEqual(moveTab(l, 'coach', 't9'), { ok: false, reason: 'no-tile' });
});

test('a tile of its own: split off its own tile or another, right or below; its old tile goes if left empty', () => {
  // Notes out of the coach's tile, below it.
  let l = done(ownTile(play(), 'notes', 't3', 'below'));
  assert.equal(draw(l), '(t1[*goban] |0.66 (t2[*game] /0.4 (t3[*coach] /0.5 t4[*notes])))');
  // Coach, alone in its tile, to the right of the goban's: its old tile goes.
  l = done(ownTile(l, 'coach', 't1', 'right', 0.7));
  assert.equal(draw(l), '((t1[*goban] |0.7 t3[*coach]) |0.66 (t2[*game] /0.4 t4[*notes]))');
  assert.deepEqual(ownTile(l, 'coach', 't3', 'below'), { ok: false, reason: 'alone' });
  assert.deepEqual(ownTile(l, 'x', 't1', 'below'), { ok: false, reason: 'no-panel' });
  assert.deepEqual(ownTile(l, 'coach', 's1', 'below'), { ok: false, reason: 'no-tile' });
  // The path from the root to a node.
  assert.deepEqual(pathTo(l, 't4').map((n) => n.id), ['s1', 's2', 't4']);
  assert.deepEqual(pathTo(l, 'nope'), []);
});

test('removing a panel shows its neighbour; removing the last panel removes the tile; the last tile stays', () => {
  const l = done(addTab(done(addTab(play(), 't2', 'a')), 't2', 'b'));
  assert.equal(draw(done(removePanel(done(showTab(l, 'a')), 'a')).second.first), 't2[game,*b]', 'the tab after it');
  assert.equal(draw(done(removePanel(l, 'b')).second.first), 't2[game,*a]', 'the last tab: the one before it');
  assert.equal(draw(done(removePanel(l, 'game')).second.first), 't2[a,*b]', 'a tab not showing: nothing else changes');
  assert.equal(draw(done(removePanel(play(), 'goban'))), '(t2[*game] /0.4 t3[*coach,notes])');
  assert.deepEqual(removePanel(tile('t1', ['goban']), 'goban'), { ok: false, reason: 'last-tile' });
  assert.deepEqual(removePanel(play(), 'x'), { ok: false, reason: 'no-panel' });
});

test('removing a tile: its split’s other part takes the split’s place, at any depth', () => {
  assert.equal(draw(done(removeTile(review(), 't3'))), '(t1[*goban] |0.62 (t2[*analysis] /0.5 t4[*notes]))');
  assert.equal(draw(done(removeTile(review(), 't1'))), '(t2[*analysis] /0.5 (t3[*tree] |0.5 t4[*notes]))');
  assert.deepEqual(removeTile(tile('t1', ['goban']), 't1'), { ok: false, reason: 'last-tile' });
  assert.deepEqual(removeTile(review(), 's2'), { ok: false, reason: 'no-tile' });
});

test('ratios: set within limits, read by split, and put back from a preset (Reset splits)', () => {
  const l = done(setRatio(review(), 's2', 0.7));
  assert.deepEqual(ratios(l), { s1: 0.62, s2: 0.7, s3: 0.5 });
  assert.equal(done(setRatio(l, 's1', 0)).ratio, MIN_RATIO);
  assert.equal(done(setRatio(l, 's1', 1)).ratio, 1 - MIN_RATIO);
  assert.deepEqual(setRatio(l, 't1', 0.5), { ok: false, reason: 'no-split' });
  assert.deepEqual(setRatio(l, 's1', Number.POSITIVE_INFINITY), { ok: false, reason: 'bad-ratio' });
  // The preset's ratios go back on the splits both have; a split the preset doesn't have keeps its own.
  const edited = done(splitTile(l, 't1', 'below', 'game', 0.8));
  assert.deepEqual(ratios(withRatios(edited, ratios(review()))), { s1: 0.62, s4: 0.8, s2: 0.5, s3: 0.5 });
  const same = review();
  assert.equal(withRatios(same, ratios(same)), same, 'unchanged ratios give the same layout back');
});

test('geometry: each node’s rectangle, with gaps', () => {
  const r = rects(play(), { x: 0, y: 0, width: 1010, height: 610 }, 10);
  assert.deepEqual(r.get('s1'), { x: 0, y: 0, width: 1010, height: 610 });
  assert.deepEqual(r.get('t1'), { x: 0, y: 0, width: 660, height: 610 });
  assert.deepEqual(r.get('s2'), { x: 670, y: 0, width: 340, height: 610 });
  assert.deepEqual(r.get('t2'), { x: 670, y: 0, width: 340, height: 240 });
  assert.deepEqual(r.get('t3'), { x: 670, y: 250, width: 340, height: 360 });
  assert.equal(r.size, 5);
  // Every tile's area and the gaps fill the box exactly.
  const area = tiles(review()).reduce((sum, t) => {
    const b = rects(review(), { x: 0, y: 0, width: 800, height: 600 }).get(t.id);
    return sum + b.width * b.height;
  }, 0);
  assert.ok(Math.abs(area - 800 * 600) < 1e-6);
  // A box smaller than the gap gives empty tiles, never negative ones.
  for (const b of rects(play(), { x: 0, y: 0, width: 5, height: 5 }, 10).values()) assert.ok(b.width >= 0 && b.height >= 0);
});

test('the smallest size a layout fits, and ratios fitted so no tile is too small', () => {
  const min = { width: 200, height: 120 };
  assert.deepEqual(minSize(review(), min, 10), { width: 200 + 10 + 410, height: 120 + 10 + 120 });
  const box = { x: 0, y: 0, width: 1010, height: 610 };
  // s1: the right side holds two tiles side by side below, so it needs 410 of the 1000.
  assert.ok(Math.abs(fitRatio(review(), 's1', 0.9, box, min, 10) - 0.59) < 1e-12);
  assert.equal(fitRatio(review(), 's1', 0.1, box, min, 10), 0.2);
  assert.equal(fitRatio(review(), 's1', 0.5, box, min, 10), 0.5);
  // Too small for both: shared in proportion to what each side needs.
  assert.equal(fitRatio(review(), 's1', 0.9, { x: 0, y: 0, width: 300, height: 610 }, min, 10), 200 / 610);
  assert.equal(fitRatio(review(), 'nope', 0.99, box, min, 10), 1 - MIN_RATIO);
});

test('JSON: a layout survives the round trip; every problem in a damaged one is reported, and none is half-used', () => {
  const back = parseLayout(JSON.parse(JSON.stringify(review())));
  assert.ok(back.ok);
  assert.deepEqual(back.value, review());
  const bad = {
    kind: 'split', id: 's1', side: 'left', ratio: 1, first: { kind: 'tile', id: 's1', panels: ['a', 'a'], showing: 'b' },
    second: { kind: 'split', id: 'x', side: 'below', ratio: 0.5, first: { kind: 'tile', id: '', panels: [] }, second: { kind: 'box', id: 'y' } },
  };
  const read = parseLayout(bad);
  assert.equal(read.ok, false);
  assert.deepEqual(read.problems, [
    'layout.side: not "right" or "below"',
    'layout.ratio: not a number between 0 and 1',
    'layout.first.id: "s1" is used twice',
    'layout.first.panels: "a" is in the layout twice',
    'layout.first.showing: not one of its panels',
    'layout.second.first.id: not a non-empty string',
    'layout.second.first.panels: not a list of panel names',
    'layout.second.second.kind: not "tile" or "split"',
  ]);
  assert.deepEqual(parseLayout(null).problems, ['layout: not an object']);
  assert.deepEqual(parseLayout(split('s1', 'right', 0.5, tile('t1', ['a']), tile('t2', ['a']))).problems, ['layout.second.panels: "a" is in the layout twice']);
});
