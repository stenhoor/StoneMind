// The desk's pure parts (src/workspaces/presets.ts and saved.ts), on the built modules: the app's starting presets, and
// the saved workspaces read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, defaultPreset, openWorkspace, panels, presetsOf, readPresets, savePreset, split, tile, writeExport, writePresets } from '@stonemind/workspace';
import { OPTIONAL_PANELS, PANELS, isOptionalPanel, profilePresets, startingPresets } from '../dist/js/workspaces/presets.js';
import { EMPTY_DESK, freshWorkspaceId, readDesk, writeDesk } from '../dist/js/workspaces/saved.js';

test('the starting presets: Play and Review are the goban with the game panel beside it, one tile of tabs on mobile', () => {
  for (const profile of PROFILES) {
    const set = startingPresets(profile);
    // What the kit writes, it reads back whole: the presets are valid for their profile.
    assert.deepEqual(readPresets(writePresets(set), profile), { set, problems: [] }, profile);
    for (const type of ['play', 'review']) {
      const preset = defaultPreset(set, type);
      assert.equal(preset.id, type);
      for (const p of presetsOf(set, type)) assert.deepEqual([...panels(p.layout)].sort(), ['game', 'goban'], `${profile} ${p.id}: no optional panels`);
      assert.equal(presetsOf(set, type).length, profile === 'mobile' ? 1 : 2);
      if (profile === 'mobile') assert.equal(preset.layout.kind, 'tile');
      else {
        assert.equal(preset.layout.kind, 'split');
        assert.equal(preset.layout.side, 'right');
        assert.deepEqual(panels(preset.layout), ['goban', 'game'], 'the board first');
      }
    }
  }
});

test('Problems\' starting presets: the goban, with the problem panel above the game tree and notes beside it; one tile of tabs on mobile', () => {
  for (const profile of PROFILES) {
    const set = startingPresets(profile);
    const preset = defaultPreset(set, 'problems');
    assert.equal(preset.id, 'problems');
    assert.equal(presetsOf(set, 'problems').length, profile === 'mobile' ? 1 : 2);
    if (profile === 'mobile') assert.deepEqual(preset.layout, tile('t1', ['goban', 'game']));
    else {
      assert.equal(preset.layout.side, 'right');
      assert.deepEqual(panels(preset.layout), ['goban', 'game', 'tree', 'notes'], 'the board first, then the problem panel');
      assert.equal(preset.layout.second.side, 'below', 'the problem panel above the tree and notes');
      assert.deepEqual(preset.layout.second.second.panels, ['tree', 'notes'], 'as tabs of one tile');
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
    workspaces: [{ workspace: w1, data: 1 }, { workspace: { ...w2, type: 'puzzles' } }, { workspace: { ...w1, layout: 'x' } }, { workspace: w1 }],
    current: 'gone',
  }));
  assert.deepEqual(read.desk.workspaces.map((w) => w.workspace.id), ['w1']);
  assert.equal(read.desk.current, 'w1', 'a current workspace that is gone gives way to the first');
  assert.equal(read.problems.length, 3);
  assert.match(read.problems.join('\n'), /no goban type "puzzles"/);
  const review = openWorkspace('w3', 'Lee vs Cho', defaultPreset(startingPresets('desktop'), 'review'));
  assert.deepEqual(readDesk(JSON.stringify({ version: 1, workspaces: [{ workspace: review, data: null }], current: 'w3' })).problems, [], 'Review is a goban type');
  const problems = openWorkspace('w4', 'Problems', defaultPreset(startingPresets('desktop'), 'problems'));
  assert.deepEqual(readDesk(JSON.stringify({ version: 1, workspaces: [{ workspace: problems, data: null }], current: 'w4' })).problems, [], 'Problems is a goban type');
  assert.match(read.problems.join('\n'), /"w1" is used twice/);

  assert.deepEqual(readDesk('nope').desk, EMPTY_DESK);
  assert.deepEqual(readDesk('{"version":2}'), { desk: EMPTY_DESK, problems: ['not a version 1 workspaces file'] });
});

test('a new workspace’s id is the smallest free', () => {
  assert.equal(freshWorkspaceId([]), 'w1');
  assert.equal(freshWorkspaceId(['w1', 'w3']), 'w2');
});

test('the profile widths: whole pixels, Tablet below Desktop, within limits; anything else is the standard widths', async () => {
  const { checkWidths, parseWidths, writeWidths, WIDTH_LIMITS } = await import('../dist/js/workspaces/profiles.js');
  assert.equal(checkWidths({ tablet: 700, desktop: 1400 }), null);
  assert.match(checkWidths({ tablet: 700.5, desktop: 1400 }), /whole numbers/);
  assert.match(checkWidths({ tablet: 1400, desktop: 1400 }), /smaller width than Desktop/);
  assert.match(checkWidths({ tablet: WIDTH_LIMITS.min - 1, desktop: 1400 }), /between 320 and 3840/);
  assert.match(checkWidths({ tablet: 700, desktop: WIDTH_LIMITS.max + 1 }), /between/);
  assert.deepEqual(parseWidths(writeWidths({ tablet: 700, desktop: 1400 })), { tablet: 700, desktop: 1400 });
  assert.equal(writeWidths({ tablet: 760, desktop: 1180 }), null, 'the standard widths are not saved');
  for (const bad of [null, '{', '{"tablet":900,"desktop":800}', '[]']) assert.deepEqual(parseWidths(bad), { tablet: 760, desktop: 1180 }, String(bad));
});

test('the editor’s edits: split with a panel (moved if it is elsewhere), add a tab (moved likewise), and the choices offered', async () => {
  const { splitChoices, splitWith, tabChoices, tabWith, freshPresetName, newPresetId } = await import('../dist/js/workspaces/edit.js');
  const beside = defaultPreset(startingPresets('desktop'), 'play').layout;
  // The goban's tile: splitting with the goban would leave nothing, so only the game panel, which moves.
  const optional = ['tree', 'analysis', 'notes', 'territory'];
  assert.deepEqual(splitChoices(beside, 't1', 'desktop'), ['game', ...optional], 'the optional panels too');
  assert.deepEqual(splitChoices(beside, 't1', 'mobile'), [], 'Mobile presets are one tile');
  const below = splitWith(beside, 't1', 'below', 'game');
  assert.ok(below.ok);
  assert.equal(below.layout.side, 'below');
  assert.deepEqual(panels(below.layout), ['goban', 'game']);
  // As a tab: the game panel moves into the goban's tile, which is then the whole layout.
  assert.deepEqual(tabChoices(beside, 't1'), ['game', ...optional]);
  const tabbed = tabWith(beside, 't1', 'game');
  assert.deepEqual(tabbed.layout, tile('t1', ['goban', 'game'], 'game'));
  // A tile with both: either can go to a new part; neither can be added again.
  assert.deepEqual(splitChoices(tabbed.layout, 't1', 'desktop'), ['goban', 'game', ...optional]);
  assert.deepEqual(tabChoices(tabbed.layout, 't1'), optional);
  assert.deepEqual(OPTIONAL_PANELS, optional);
  assert.deepEqual(Object.keys(PANELS).filter(isOptionalPanel), optional, 'every panel but the goban and the game panel');
  assert.deepEqual(panels(splitWith(tabbed.layout, 't1', 'right', 'goban').layout), ['game', 'goban']);
  assert.deepEqual(splitChoices(beside, 'nope', 'desktop'), []);
  const set = startingPresets('desktop');
  assert.equal(freshPresetName(set), 'Preset 1');
  assert.equal(newPresetId(set), 'preset-1');
});

test('an imported layouts file: each profile in it, with the starting presets for a type it lacks; problems named', async () => {
  const { importedPresets } = await import('../dist/js/workspaces/presets.js');
  const mine = { version: 1, profile: 'tablet', presets: [{ id: 'mine', name: 'Mine', type: 'play', layout: tile('a', ['goban', 'game']) }], defaults: { play: 'mine' } };
  const other = { version: 1, profile: 'desktop', presets: [], defaults: {} };
  const read = importedPresets(writeExport([mine, other]));
  assert.deepEqual(read.sets.map((s) => s.profile), ['tablet', 'desktop']);
  const lacking = [...presetsOf(startingPresets('tablet'), 'review'), ...presetsOf(startingPresets('tablet'), 'problems')];
  assert.deepEqual(read.sets[0], { ...mine, presets: [...mine.presets, ...lacking], defaults: { play: 'mine', review: 'review', problems: 'problems' } }, 'with the starting presets of Review and Problems, which it lacks');
  assert.deepEqual(read.sets[1].presets, startingPresets('desktop').presets, 'a profile with no Play preset gets the starting ones');
  assert.deepEqual(importedPresets('{"stonemind":"layouts","version":1,"profiles":[{"profile":"phone"}]}').problems, ['profiles[0]: no known profile']);
  assert.deepEqual(importedPresets('nope').sets, []);
});

test('a saved workspace keeps its profile and its layouts in other profiles; a damaged one of those is left out', () => {
  const desktop = openWorkspace('w1', 'New game', defaultPreset(startingPresets('desktop'), 'play'));
  const tablet = openWorkspace('w1', 'New game', defaultPreset(startingPresets('tablet'), 'play'));
  const entry = { workspace: tablet, data: null, profile: 'tablet', layouts: { desktop } };
  const desk = { version: 1, workspaces: [entry], current: 'w1' };
  assert.deepEqual(readDesk(writeDesk(desk)), { desk, problems: [] });
  const read = readDesk(JSON.stringify({ ...desk, workspaces: [{ ...entry, profile: 'phone', layouts: { desktop: { ...desktop, layout: 1 }, tablet } }] }));
  assert.equal(read.desk.workspaces[0].profile, undefined, 'an unknown profile is read as none');
  assert.deepEqual(read.desk.workspaces[0].layouts, { tablet });
  assert.match(read.problems.join('\n'), /layouts\.desktop/);
});
