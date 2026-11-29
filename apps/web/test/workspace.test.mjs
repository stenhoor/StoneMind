// The Engines app's pure parts (src/engines/workspace.ts), on the built modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { configText, joinSettings, parseConfigText, parsePairingLink, settingsConfig, splitSettings, DEFAULT_SETTINGS, SETTING_FIELDS } from '../dist/js/engines/workspace.js';

const TOKEN = '0123456789abcdef0123456789abcdef';

test('the bridge’s pairing link gives its loopback address and token; anything else is refused', () => {
  const link = `http://localhost:8080/#bridge=${encodeURIComponent('ws://127.0.0.1:6565')}&token=${TOKEN}`;
  assert.deepEqual(parsePairingLink(link), { url: 'ws://127.0.0.1:6565', token: TOKEN });
  assert.deepEqual(parsePairingLink(`#bridge=ws%3A%2F%2Flocalhost%3A7000&token=${TOKEN}`), { url: 'ws://localhost:7000', token: TOKEN });
  assert.equal(parsePairingLink(`#bridge=${encodeURIComponent('ws://example.com:6565')}&token=${TOKEN}`), null, 'loopback only');
  assert.equal(parsePairingLink(`#bridge=${encodeURIComponent('ws://127.0.0.1:6565')}&token=short`), null);
  assert.equal(parsePairingLink('http://localhost:8080/'), null);
});

test('KataGo settings read and write as key = value lines', () => {
  assert.deepEqual(parseConfigText('# comment\nmaxVisits = 500\n\nnumSearchThreads=8 # eight'), { maxVisits: '500', numSearchThreads: '8' });
  assert.throws(() => parseConfigText('maxVisits 500'), /Line 1 of the settings is not "key = value"/);
  assert.equal(configText({ a: '1', b: 'x' }), 'a = 1\nb = x');
});

test('the settings form: KataGo’s defaults, each key once, saved text that round-trips, and plain refusals', () => {
  const { known, other } = splitSettings(DEFAULT_SETTINGS);
  assert.equal(other, '', 'every default has a field');
  assert.deepEqual(Object.keys(known).sort(), SETTING_FIELDS.map((f) => f.key).sort());
  const saved = joinSettings({ ...known, maxVisits: '800' }, 'wideRootNoise = 0.04\n# a note');
  assert.match(saved, /^maxVisits = 800$/m);
  assert.deepEqual(splitSettings(saved), { known: { ...known, maxVisits: '800' }, other: 'wideRootNoise = 0.04\n# a note' });
  assert.equal(settingsConfig(known, 'wideRootNoise = 0.04').wideRootNoise, '0.04');
  assert.equal(settingsConfig({ ...known, maxVisits: '' }, '').maxVisits, undefined, 'an empty field is left to the default');
  assert.throws(() => settingsConfig({ ...known, numAnalysisThreads: '2.5' }, ''), /“Positions searched at once” must be a whole number from 1 to 16384/);
  assert.throws(() => settingsConfig(known, 'oops'), /Line 1 of the other settings is not "key = value"/);
});
