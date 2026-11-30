import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_WIDTHS, defaultPreset, deletePreset, freshPresetId, parsePreset, presetsOf, presetsPath, profileFor, readExport,
  readPresets, savePreset, setDefault, tile, writeExport, writePresets,
} from '../dist/index.js';
import { play, review } from './helpers.mjs';

const desktop = () => ({
  version: 1,
  profile: 'desktop',
  presets: [
    { id: 'review', name: 'Review', type: 'review', layout: review() },
    { id: 'compact', name: 'Compact', type: 'review', layout: tile('t1', ['goban', 'analysis', 'tree', 'notes']) },
    { id: 'play', name: 'Play', type: 'play', layout: play() },
  ],
  defaults: { review: 'review', play: 'play' },
});

test('the profile follows the app’s width: Mobile below 760px, Tablet below 1180px, Desktop above; the widths can change', () => {
  assert.deepEqual([759, 760, 1179, 1180].map((w) => profileFor(w)), ['mobile', 'tablet', 'tablet', 'desktop']);
  assert.deepEqual(PROFILE_WIDTHS, { tablet: 760, desktop: 1180 });
  assert.equal(profileFor(900, { tablet: 600, desktop: 900 }), 'desktop');
  assert.equal(presetsPath('tablet'), '/settings/layouts-tablet.json');
});

test('defaults: the one named, else the type’s first; set, and kept when presets are deleted', () => {
  const set = desktop();
  assert.equal(defaultPreset(set, 'review').id, 'review');
  assert.equal(defaultPreset({ ...set, defaults: {} }, 'review').id, 'review');
  assert.equal(defaultPreset(set, 'problems'), undefined);
  const changed = setDefault(set, 'compact');
  assert.ok(changed.ok);
  assert.equal(defaultPreset(changed.set, 'review').id, 'compact');
  assert.deepEqual(setDefault(set, 'nope'), { ok: false, reason: 'no-preset' });
  // Deleting the default makes the type's next one the default; a type keeps one preset.
  const deleted = deletePreset(set, 'review');
  assert.ok(deleted.ok);
  assert.deepEqual(presetsOf(deleted.set, 'review').map((p) => p.id), ['compact']);
  assert.equal(deleted.set.defaults.review, 'compact');
  assert.deepEqual(deletePreset(deleted.set, 'compact'), { ok: false, reason: 'last-of-type' });
  assert.deepEqual(deletePreset(set, 'nope'), { ok: false, reason: 'no-preset' });
});

test('saving presets: added, or replaced by id; a mobile preset is one tile', () => {
  const set = desktop();
  const id = freshPresetId(set);
  assert.equal(id, 'preset-1');
  const added = savePreset(set, { id, name: 'Study', type: 'review', layout: review() });
  assert.ok(added.ok);
  assert.deepEqual(added.set.presets.map((p) => p.id), ['review', 'compact', 'play', 'preset-1']);
  const renamed = savePreset(added.set, { ...added.set.presets[0], name: 'Wide review' });
  assert.deepEqual(renamed.set.presets.map((p) => p.name), ['Wide review', 'Compact', 'Play', 'Study']);
  const mobile = { version: 1, profile: 'mobile', presets: [], defaults: {} };
  assert.deepEqual(savePreset(mobile, { id: 'p', name: 'Play', type: 'play', layout: play() }), { ok: false, reason: 'mobile-one-tile' });
  assert.ok(savePreset(mobile, { id: 'p', name: 'Play', type: 'play', layout: tile('t1', ['goban', 'game', 'notes']) }).ok);
});

test('the presets file: written and read back the same', () => {
  const text = writePresets(desktop());
  assert.ok(text.endsWith('}\n'));
  assert.deepEqual(readPresets(text, 'desktop'), { set: desktop(), problems: [] });
});

test('a damaged preset is reported and left out, never half-used; the rest are read', () => {
  const data = JSON.parse(writePresets(desktop()));
  data.presets[1].layout.panels = [];
  data.presets.push({ id: 'play', name: 'Again', type: 'play', layout: tile('t1', ['goban']) });
  data.presets.push({ id: '', name: 3, type: 'play', layout: null });
  data.defaults.review = 'compact';
  data.defaults.problems = 'nope';
  const read = readPresets(JSON.stringify(data), 'desktop');
  assert.deepEqual(read.set.presets.map((p) => p.id), ['review', 'play']);
  assert.deepEqual(read.set.defaults, { play: 'play' });
  assert.deepEqual(read.problems, [
    'presets[1].layout.panels: not a list of panel names',
    'presets[3].id: "play" is used twice',
    'presets[4].id: not a non-empty string',
    'presets[4].name: not a non-empty string',
    'presets[4].layout: not an object',
    'defaults.review: no preset of that type has the id "compact"',
    'defaults.problems: no preset of that type has the id "nope"',
  ]);
});

test('a presets file that can’t be used at all says why', () => {
  assert.match(readPresets('{', 'desktop').problems[0], /^not JSON: /);
  assert.deepEqual(readPresets('[]', 'desktop'), { set: undefined, problems: ['not an object'] });
  assert.deepEqual(readPresets('{"version":2}', 'desktop'), { set: undefined, problems: ['version 2 is not one this kit reads (1)'] });
  assert.deepEqual(readPresets(writePresets(desktop()), 'tablet'), { set: undefined, problems: ['it is for the "desktop" profile, not "tablet"'] });
  assert.deepEqual(readPresets('{"version":1,"profile":"desktop"}', 'desktop'), { set: { version: 1, profile: 'desktop', presets: [], defaults: {} }, problems: ['presets: not a list'] });
  // A mobile preset that isn't one tile is a damaged one.
  const mobile = JSON.stringify({ version: 1, profile: 'mobile', presets: [{ id: 'p', name: 'Play', type: 'play', layout: play() }] });
  assert.deepEqual(readPresets(mobile, 'mobile').problems, ['presets[0].layout: a mobile preset is one tile']);
  assert.deepEqual(parsePreset(7, 'desktop').problems, ['preset: not an object']);
});

test('export and import: every profile in one file, read back the same, with problems named by profile', () => {
  const mobile = { version: 1, profile: 'mobile', presets: [{ id: 'p', name: 'Play', type: 'play', layout: tile('t1', ['goban', 'game']) }], defaults: { play: 'p' } };
  const text = writeExport([mobile, desktop()]);
  assert.deepEqual(readExport(text), { sets: [mobile, desktop()], problems: [] });
  const data = JSON.parse(text);
  data.profiles.push({ ...data.profiles[0] }, { profile: 'watch' });
  data.profiles[1].presets[0].layout.ratio = 7;
  const read = readExport(JSON.stringify(data));
  assert.deepEqual(read.sets.map((s) => [s.profile, s.presets.length]), [['mobile', 1], ['desktop', 2]]);
  assert.deepEqual(read.problems, [
    'desktop: presets[0].layout.ratio: not a number between 0 and 1',
    'desktop: defaults.review: no preset of that type has the id "review"',
    'profiles[2]: "mobile" is in the file twice',
    'profiles[3]: no known profile',
  ]);
  assert.deepEqual(readExport('{"version":1}').problems, ['not a StoneMind layouts export']);
  assert.match(readExport('nope').problems[0], /^not JSON/);
  assert.deepEqual(readExport('{"stonemind":"layouts","version":9}').problems, ['version 9 is not one this kit reads (1)']);
});
