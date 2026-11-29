// The Engines app's pure parts (src/engines/workspace.ts), on the built modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { configText, parseConfigText, parsePairingLink } from '../dist/js/engines/workspace.js';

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
