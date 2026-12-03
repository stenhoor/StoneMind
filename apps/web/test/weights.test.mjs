// What the Files app reads from KataGo weights (src/files/weights.ts), on the built modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { tinyHumanModelText } from './fixtures/make-tiny-human.mjs';
import { describeNetwork, formatBytes, grouped, parseWeightsName, readWeightsHeader } from '../dist/js/files/weights.js';

const NAME = 'kata1-b18c384nbt-s9996604416-d4316597426';

test('a KataGo weights name gives the run, the network and its training', () => {
  const w = parseWeightsName(`${NAME}.bin.gz`);
  assert.deepEqual(w, { run: 'kata1', blocks: 18, channels: 384, kind: 'nbt', samples: 9996604416n, dataRows: 4316597426n, format: 'binary' });
  assert.equal(describeNetwork(w), 'b18c384nbt: 18 blocks, 384 channels, nested bottleneck');
  assert.equal(parseWeightsName('kata1-b6c96-s175395328-d26788732.txt.gz')?.format, 'text');
  assert.equal(describeNetwork(parseWeightsName('kata1-b6c96-s175395328-d26788732.txt.gz')), 'b6c96: 6 blocks, 96 channels, residual');
});

test('other names are not read as weights', () => {
  for (const name of ['game.sgf', `${NAME}.bin`, `${NAME}.zip`, 'kata1-b18c384nbt.bin.gz', `-b18c384-s1-d1.bin.gz`]) assert.equal(parseWeightsName(name), null, name);
});

test('the model name and version come from the start of the file, gzipped or not', async () => {
  const body = `${NAME}\n15\n${'x '.repeat(10000)}`;
  assert.deepEqual(await readWeightsHeader(new Blob([gzipSync(body)])), { name: NAME, modelVersion: 15, humanNetwork: false });
  assert.deepEqual(await readWeightsHeader(new Blob([body])), { name: NAME, modelVersion: 15, humanNetwork: false });
  await assert.rejects(readWeightsHeader(new Blob([gzipSync('not a model at all')])), /does not start like a KataGo model/);
});

test('a human network is told by its header: model version 15 or later, and a metadata encoder version above 0', async () => {
  // As b18c384nbt-humanv0 starts: name, version, input sizes, seven post-processing numbers, then the encoder's version.
  const header = (version, meta) => `net\n${version}\n22\n19\n20.0 20.0 20.0 20.0 40.0 0.25 150.0\n${meta} 0 0 0 0 0 0 0\ntrunk 18 384\n@BIN@`;
  assert.equal((await readWeightsHeader(new Blob([gzipSync(header(15, 1))]))).humanNetwork, true);
  assert.equal((await readWeightsHeader(new Blob([gzipSync(header(15, 0))]))).humanNetwork, false);
  // Before version 15 that token is the trunk's name, not an encoder version.
  assert.equal((await readWeightsHeader(new Blob([gzipSync('net\n14\n22\n19\n20.0 20.0 20.0 20.0 40.0 0.25 150.0\ntrunk 18 384\n')]))).humanNetwork, false);
});

test('the tiny human network the app’s tests use is what its script writes, and reads as a human network', async () => {
  const file = readFileSync(new URL('./fixtures/tiny-humanv0.txt.gz', import.meta.url));
  assert.equal(gunzipSync(file).toString(), tinyHumanModelText(), 'run node test/fixtures/make-tiny-human.mjs to write it again');
  assert.deepEqual(await readWeightsHeader(new Blob([file])), { name: 'tiny-humanv0', modelVersion: 15, humanNetwork: true });
});

test('sizes and counts read the way people write them', () => {
  assert.equal(formatBytes(512), '512 bytes');
  assert.equal(formatBytes(11 * 1024), '11.0 KB');
  assert.equal(formatBytes(98.2 * 1024 * 1024), '98.2 MB');
  assert.equal(formatBytes(150 * 1024 * 1024), '150 MB');
  assert.equal(formatBytes(10 * 1024 ** 3), '10.0 GB');
  assert.equal(grouped(9996604416n, 'en-US'), '9,996,604,416');
});
