import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addPanel, focusTile, maximise, split, openWorkspace, parseWorkspace, removePanel, resetSplits, restore, setRatio, tile, usePreset,
  visibleTiles, withLayout,
} from '../dist/index.js';
import { draw, play, review } from './helpers.mjs';

const reviewPreset = { id: 'review', name: 'Review', type: 'review', layout: review() };
const compact = { id: 'compact', name: 'Compact', type: 'review', layout: tile('t1', ['goban', 'analysis', 'tree']) };
const playPreset = { id: 'play', name: 'Play', type: 'play', layout: play() };

test('a new workspace follows its preset, with its first tile focused', () => {
  const ws = openWorkspace('w1', 'Lee Sedol – AlphaGo', reviewPreset);
  assert.deepEqual(ws, { id: 'w1', type: 'review', name: 'Lee Sedol – AlphaGo', preset: 'review', layout: review(), maximised: null, focus: 't1' });
});

test('dragging a split changes the workspace, not the preset; Reset splits puts the preset’s ratios back', () => {
  const ws = withLayout(openWorkspace('w1', 'Game', playPreset), setRatio(play(), 's1', 0.8));
  assert.equal(ws.layout.ratio, 0.8);
  assert.equal(playPreset.layout.ratio, 0.66);
  assert.equal(resetSplits(ws, playPreset).layout.ratio, 0.66);
  // A refused edit leaves the workspace as it was.
  assert.equal(withLayout(ws, setRatio(ws.layout, 'nope', 0.5)), ws);
});

test('maximise and restore; the tiles on screen', () => {
  const ws = maximise(openWorkspace('w1', 'Game', reviewPreset), 't3');
  assert.equal(ws.maximised, 't3');
  assert.equal(ws.focus, 't3');
  assert.deepEqual(visibleTiles(ws).map((t) => t.id), ['t3']);
  assert.deepEqual(visibleTiles(restore(ws)).map((t) => t.id), ['t1', 't2', 't3', 't4']);
  assert.equal(maximise(ws, 's1'), ws, 'only a tile can be maximised');
  // Removing the maximised tile restores the layout; removing the focused tile moves the focus to the first.
  const gone = withLayout(ws, removePanel(ws.layout, 'tree'));
  assert.equal(gone.maximised, null);
  assert.equal(gone.focus, 't1');
});

test('adding a panel the preset has no tile for: a tab of the focused tile; one already there is shown', () => {
  let ws = focusTile(openWorkspace('w1', 'Game', playPreset), 't2');
  ws = addPanel(ws, 'analysis');
  assert.equal(draw(ws.layout.second.first), 't2[game,*analysis]');
  ws = addPanel(ws, 'notes');
  assert.equal(draw(ws.layout.second.second), 't3[coach,*notes]');
  assert.equal(ws.focus, 't3');
  assert.equal(focusTile(ws, 's1'), ws, 'only a tile takes the focus');
});

test('switching preset: the preset’s layout, with the workspace’s extra panels as tabs of its last tile, and the focused panel still showing', () => {
  // Coach added beside goban (t1), then notes (t4) maximised, so focused.
  let ws = addPanel(openWorkspace('w1', 'Game', reviewPreset), 'coach');
  ws = maximise(ws, 't4');
  const switched = usePreset(ws, compact);
  assert.equal(switched.preset, 'compact');
  assert.equal(draw(switched.layout), 't1[goban,analysis,tree,coach,*notes]');
  assert.equal(switched.maximised, null);
  assert.equal(switched.focus, 't1');
  // Back to Review: its four tiles; coach, which Review has no tile for, joins the last; notes keeps the focus.
  const back = usePreset(switched, reviewPreset);
  assert.equal(draw(back.layout), '(t1[*goban] |0.62 (t2[*analysis] /0.5 (t3[*tree] |0.5 t4[*notes,coach])))');
  assert.equal(back.focus, 't4');
  // With the focus on the goban, Compact shows it; other tiles keep the tabs they were showing.
  assert.equal(draw(usePreset(openWorkspace('w2', 'Game', reviewPreset), compact).layout), 't1[*goban,analysis,tree,notes]');
  const two = { id: 'two', name: 'Two', type: 'review', layout: split('s1', 'right', 0.5, tile('t1', ['goban']), tile('t2', ['analysis', 'tree', 'notes'])) };
  assert.equal(draw(usePreset(openWorkspace('w3', 'Game', reviewPreset), two).layout), '(t1[*goban] |0.5 t2[*analysis,tree,notes])');
});

test('JSON: a workspace survives the round trip; a damaged one is reported whole', () => {
  const ws = maximise(openWorkspace('w1', 'Game', reviewPreset), 't2');
  const back = parseWorkspace(JSON.parse(JSON.stringify(ws)));
  assert.deepEqual(back, { ok: true, value: ws });
  const bad = { ...JSON.parse(JSON.stringify(ws)), name: '', focus: 's1', maximised: 't9' };
  assert.deepEqual(parseWorkspace(bad).problems, [
    'workspace.name: not a non-empty string',
    'workspace.focus: no tile has the id "s1"',
    'workspace.maximised: no tile has the id "t9"',
  ]);
  assert.deepEqual(parseWorkspace({ ...ws, maximised: 3, layout: {} }).problems, [
    'workspace.layout.id: not a non-empty string',
    'workspace.layout.kind: not "tile" or "split"',
    'workspace.maximised: not null or a tile id',
  ]);
  assert.deepEqual(parseWorkspace('w').problems, ['workspace: not an object']);
});
