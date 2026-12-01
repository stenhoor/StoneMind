// The desk's pure parts (src/workspaces/presets.ts and saved.ts), on the built modules: the app's starting presets, and
// the saved workspaces read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, defaultPreset, openWorkspace, panels, presetsOf, readPresets, savePreset, split, tile, writePresets } from '@stonemind/workspace';
import { PANELS, profilePresets, startingPresets } from '../dist/js/workspaces/presets.js';
import { EMPTY_DESK, freshWorkspaceId, readDesk, writeDesk } from '../dist/js/workspaces/saved.js';

test('the starting presets: Play is the goban with the game panel beside it, one tile of tabs on mobile', () => {
  for (const profile of PROFILES) {
    const set = startingPresets(profile);
    // What the kit writes, it reads back whole: the presets are valid for their profile.
    assert.deepEqual(readPresets(writePresets(set), profile), { set, problems: [] }, profile);
    const play = defaultPreset(set, 'play');
    assert.equal(play.id, 'play');
    for (const p of presetsOf(set, 'play')) assert.deepEqual([...panels(p.layout)].sort(), Object.keys(PANELS).sort(), `${profile} ${p.id}`);
    if (profile === 'mobile') assert.equal(play.layout.kind, 'tile');
    else {
      assert.equal(play.layout.kind, 'split');
      assert.equal(play.layout.side, 'right');
      assert.deepEqual(panels(play.layout), ['goban', 'game'], 'the board first');
    }
  }
});

test('a profile’s presets: the saved file’s, with the starting ones for a type it lacks; a file that can’t be used gives the starting ones', () => {
  const start = startingPresets('desktop');
  assert.deepEqual(profilePresets('desktop', null), { set: start, problems: [] });
  const mine = savePreset(start, { id: 'mine', name: 'Mine', type: 'play', layout: split('s1', 'below', 0.5, tile('a', ['game']), tile('b', ['goban'])) }).set;
  const own = { ...mine, defaults: { play: 'mine' } };
  assert.deepEqual(profilePresets('desktop', writePresets(own)).set, own);
  const none = { version: 1, profile: 'desktop', presets: [], defaults: {} };
  assert.deepEqual(profilePresets('desktop', writePresets(none)).set.presets, start.presets, 'the type it lacks');
  const broken = profilePresets('desktop', '{');
  assert.deepEqual(broken.set, start);
  assert.match(broken.problems[0], /not JSON/);
  assert.deepEqual(profilePresets('tablet', writePresets(start)).set, startingPresets('tablet'), 'another profile’s file');
});

test('the saved workspaces read back; damaged ones, unknown types and repeated ids are left out and reported', () => {
  const preset = defaultPreset(startingPresets('desktop'), 'play');
  const w1 = openWorkspace('w1', 'You vs Browser engine', preset);
  const w2 = openWorkspace('w2', 'New game', preset);
  const desk = { version: 1, workspaces: [{ workspace: w1, data: { game: null } }, { workspace: w2, data: null }], current: 'w2' };
  assert.deepEqual(readDesk(writeDesk(desk)), { desk, problems: [] });

  const read = readDesk(JSON.stringify({
    version: 1,
    workspaces: [{ workspace: w1, data: 1 }, { workspace: { ...w2, type: 'review' } }, { workspace: { ...w1, layout: 'x' } }, { workspace: w1 }],
    current: 'gone',
  }));
  assert.deepEqual(read.desk.workspaces.map((w) => w.workspace.id), ['w1']);
  assert.equal(read.desk.current, 'w1', 'a current workspace that is gone gives way to the first');
  assert.equal(read.problems.length, 3);
  assert.match(read.problems.join('\n'), /no goban type "review"/);
  assert.match(read.problems.join('\n'), /"w1" is used twice/);

  assert.deepEqual(readDesk('nope').desk, EMPTY_DESK);
  assert.deepEqual(readDesk('{"version":2}'), { desk: EMPTY_DESK, problems: ['not a version 1 workspaces file'] });
});

test('a new workspace’s id is the smallest free', () => {
  assert.equal(freshWorkspaceId([]), 'w1');
  assert.equal(freshWorkspaceId(['w1', 'w3']), 'w2');
});
