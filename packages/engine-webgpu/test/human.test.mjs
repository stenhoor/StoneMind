// KataGo's human network (Milestone 7, step 2): the profile names and their 192 metadata inputs (src/features/meta.ts)
// against KataGo's own code (test/goldens/human-meta.json), and the metadata encoder in the reference forward pass.
//
// The encoder is checked in CI on the b6 test network with a small encoder added by hand. The human network itself
// (b18c384nbt-humanv0, 99 MB) isn't downloaded in CI: set STONEMIND_HUMAN_MODEL to its path to compare the reference
// pass with native KataGo's raw outputs (test/goldens/b18c384nbt-humanv0.json, scripts/capture-human-goldens.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HumanProfileError, encodePositionV7, evaluateWithSymmetry, fillMetadataRow, forward, gtpMove, loadModel, parseHumanProfile } from '../dist/index.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const metaGolden = JSON.parse(readFileSync(here('./goldens/human-meta.json'), 'utf8'));

test('profile names: KataGo\'s refusals, its unset names, and every input of the others, float for float', () => {
  let rows = 0;
  for (const want of metaGolden.profiles) {
    const name = JSON.stringify(want.profile);
    if (want.error) {
      assert.throws(() => parseHumanProfile(want.profile), (e) => e instanceof HumanProfileError && e.message === want.error, name);
      continue;
    }
    const profile = parseHumanProfile(want.profile);
    if (!want.initialized) {
      assert.equal(profile, null, name);
      continue;
    }
    assert.ok(profile, name);
    for (const { player, boardArea, row } of want.rows) {
      const got = fillMetadataRow(profile, player, boardArea);
      assert.equal(got.length, 192);
      for (let i = 0; i < 192; i++) assert.equal(got[i], row[i], `${name}, ${player} to move, area ${boardArea}: input ${i}`);
      rows++;
    }
  }
  assert.ok(rows >= 200, `compared ${rows} rows`);
});

const b6 = await loadModel(new Uint8Array(readFileSync(here('./fixtures/g170-b6c96-s175395328-d26788732.bin.gz'))));
const position = encodePositionV7({ xSize: 9, ySize: 9, rules: 'tromp-taylor', komi: 7.5, moves: [gtpMove('B', 'E5', 9), gtpMove('W', 'C3', 9)] });

/** A small encoder: 192 → 5 (ReLU) → 4 (Mish) → the trunk's channels, with weights from a fixed sequence. */
function handMadeEncoder(trunkChannels) {
  let seed = 1;
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6;
  const mat = (name, inChannels, outChannels) => ({ name, inChannels, outChannels, weights: Float32Array.from({ length: inChannels * outChannels }, next) });
  const bias = (name, numChannels) => ({ name, numChannels, weights: Float32Array.from({ length: numChannels }, next) });
  return {
    name: 'hand-made',
    metaEncoderVersion: 1,
    numInputMetaChannels: 192,
    mul1: mat('mul1', 192, 5),
    bias1: bias('bias1', 5),
    act1: { name: 'act1', activation: 'relu' },
    mul2: mat('mul2', 5, 4),
    bias2: bias('bias2', 4),
    act2: { name: 'act2', activation: 'mish' },
    mul3: mat('mul3', 4, trunkChannels),
  };
}

test('the metadata encoder adds its output to the trunk as the global inputs do', () => {
  const encoder = handMadeEncoder(b6.trunk.trunkNumChannels);
  const withEncoder = { ...b6, trunk: { ...b6.trunk, sgfMetadataEncoder: encoder } };
  const meta = fillMetadataRow(parseHumanProfile('rank_5k'), position.nextPlayer, 81);

  // The encoder's output, worked out here in double precision.
  const layer = (m, x) => Array.from({ length: m.outChannels }, (_, oc) => x.reduce((s, v, ic) => s + v * m.weights[ic * m.outChannels + oc], 0));
  const mish = (x) => x * Math.tanh(Math.log1p(Math.exp(x)));
  const h1 = layer(encoder.mul1, Array.from(meta)).map((v, i) => Math.max(0, v + encoder.bias1.weights[i]));
  const h2 = layer(encoder.mul2, h1).map((v, i) => mish(v + encoder.bias2.weights[i]));
  const added = layer(encoder.mul3, h2);

  // The same network without the encoder, its output folded into the initial matmul's row for the komi input.
  const k = 5;
  const komi = position.input.global[k];
  assert.notEqual(komi, 0);
  const weights = Float32Array.from(b6.trunk.initialMatMul.weights);
  for (let oc = 0; oc < added.length; oc++) weights[k * added.length + oc] += added[oc] / komi;
  const folded = { ...b6, trunk: { ...b6.trunk, initialMatMul: { ...b6.trunk.initialMatMul, weights } } };

  const got = forward(withEncoder, { ...position.input, meta });
  const want = forward(folded, position.input);
  const plain = forward(b6, position.input);
  const maxDiff = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
  assert.ok(maxDiff(got.value, want.value) < 1e-4, `value ${got.value} vs ${want.value}`);
  assert.ok(maxDiff(got.policy[0], want.policy[0]) < 1e-3);
  assert.ok(maxDiff(got.ownership, want.ownership) < 1e-3);
  assert.ok(maxDiff(got.policy[0], plain.policy[0]) > 0.01, 'the encoder changes the outputs');
  // Through the symmetry wrapper too.
  const options = { nextPlayer: position.nextPlayer, legal: position.legal, koRuleSimple: position.koRuleSimple, scoringTerritory: position.scoringTerritory };
  const viaWrapper = evaluateWithSymmetry(withEncoder, { ...position.input, meta }, 0, options);
  assert.ok(Math.abs(viaWrapper.whiteWinProb - evaluateWithSymmetry(folded, position.input, 0, options).whiteWinProb) < 1e-4);
});

test('a network with an encoder needs the metadata inputs, and one without refuses them', () => {
  const withEncoder = { ...b6, trunk: { ...b6.trunk, sgfMetadataEncoder: handMadeEncoder(b6.trunk.trunkNumChannels) } };
  assert.throws(() => forward(withEncoder, position.input), /needs the 192 metadata inputs/);
  assert.throws(() => forward(withEncoder, { ...position.input, meta: new Float32Array(10) }), /needs the 192 metadata inputs/);
  assert.throws(() => forward(b6, { ...position.input, meta: new Float32Array(192) }), /has no metadata input/);
});

// The human network against native KataGo's raw outputs.
const humanModel = process.env.STONEMIND_HUMAN_MODEL ?? '';
if (!humanModel || !existsSync(humanModel)) {
  test('b18c384nbt-humanv0 matches native KataGo', { skip: 'model file not present (set STONEMIND_HUMAN_MODEL for b18c384nbt-humanv0)' }, () => {});
} else {
  const golden = JSON.parse(readFileSync(here('./goldens/b18c384nbt-humanv0.json'), 'utf8'));
  const positions = JSON.parse(readFileSync(here('./goldens/positions.json'), 'utf8')).positions;
  const model = await loadModel(new Uint8Array(readFileSync(humanModel)));
  // As the network goldens (test/goldens.test.mjs): KataGo prints probabilities to 6 decimals, scores to 3.
  const TOL = { prob: 2e-4, score: 2e-3, policy: 2e-4, ownership: 2e-4 };
  for (const { profile, positions: captured } of golden.profiles) {
    const meta = parseHumanProfile(profile);
    for (const want of captured) {
      const p = positions.find((x) => x.id === want.id);
      test(`${model.name}, ${profile}: ${p.id} matches native KataGo`, () => {
        const size = p.boardSize;
        const encoded = encodePositionV7({ xSize: size, ySize: size, rules: p.rules, komi: p.komi, moves: p.moves.map(([c, l]) => gtpMove(c, l, size)) }, model.preferPassAliveUnderSuicideRules);
        const input = { ...encoded.input, meta: fillMetadataRow(meta, encoded.nextPlayer, size * size) };
        const options = { nextPlayer: encoded.nextPlayer, legal: encoded.legal, koRuleSimple: encoded.koRuleSimple, scoringTerritory: encoded.scoringTerritory };
        for (const w of want.evaluations) {
          const got = evaluateWithSymmetry(model, input, w.symmetry, options);
          const where = `${profile}, ${p.id}, symmetry ${w.symmetry}`;
          const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${where}: ${what} ${a} vs KataGo ${b}`);
          near(got.whiteWinProb, w.whiteWin, TOL.prob, 'whiteWin');
          near(got.whiteLossProb, w.whiteLoss, TOL.prob, 'whiteLoss');
          near(got.whiteNoResultProb, w.noResult, TOL.prob, 'noResult');
          near(got.whiteScoreMean, w.whiteScore, TOL.score, 'whiteScore');
          near(got.shorttermWinlossError, w.shorttermWinlossError, TOL.score, 'shorttermWinlossError');
          near(got.shorttermScoreError, w.shorttermScoreError, TOL.score, 'shorttermScoreError');
          near(got.policy[size * size], w.policyPass, TOL.policy, 'policyPass');
          for (let i = 0; i < size * size; i++) {
            if (w.policy[i] === null) assert.equal(got.policy[i], -1, `${where}: point ${i} should be illegal`);
            else near(got.policy[i], w.policy[i], TOL.policy, `policy[${i}]`);
            near(got.whiteOwnership[i], w.whiteOwnership[i], TOL.ownership, `ownership[${i}]`);
          }
        }
      });
    }
  }
}
