// KataGo's human network in the analysis engine (Milestone 7, step 4): the network beside the main one and alone, its
// outputs (humanPolicy, humanPrior, the root's human* values), and what native refuses.
//
// In CI, the b6 test network with a small hand-made metadata encoder (test/gpu/hand-made-encoder.js) stands in for the
// human network. With STONEMIND_HUMAN_MODEL set to b18c384nbt-humanv0's path, the engine is compared with native KataGo's
// analyses (test/goldens/search-human.json, scripts/capture-human-goldens.mjs), on the reference forward pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withHandMadeEncoder } from './gpu/hand-made-encoder.js';
import { AnalysisConfigError, KataGoAnalysisLines, forward, loadModel, loadPositionHashes } from '../dist/index.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const B6 = here('./fixtures/g170-b6c96-s175395328-d26788732.bin.gz');
const b6 = await loadModel(new Uint8Array(readFileSync(B6)));
await loadPositionHashes();

/** The reference pass as a network, counting its calls and the positions it evaluates. */
const referenceNet = (model, maxBatch = 16) => {
  const net = { maxBatch, calls: 0, evaluated: 0, evaluate: async (inputs) => ((net.calls += 1), (net.evaluated += inputs.length), inputs.map((i) => forward(model, i))) };
  return net;
};

/** Sends lines and collects what the engine writes until `done` says the lines so far are enough. */
async function session(engine, lines, done) {
  const out = [];
  engine.onLine((l) => out.push(JSON.parse(l)));
  for (const l of lines) engine.send(typeof l === 'string' ? l : JSON.stringify(l));
  for (const start = Date.now(); !done(out) && Date.now() - start < 600_000; ) await new Promise((r) => setTimeout(r, 10));
  engine.close();
  return out;
}
const answered = (ids) => (out) => ids.every((id) => out.some((o) => o.id === id && ('error' in o || (o.turnNumber !== undefined && !o.isDuringSearch))));

const CONFIG = { numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '1', nnRandomize: 'false', wideRootNoise: '0' };
const query = (id, fields = {}) => ({ id, rules: 'tromp-taylor', komi: 7.5, boardXSize: 9, boardYSize: 9, moves: [['B', 'E5'], ['W', 'C3']], maxVisits: 8, ...fields });
const profile = (name, more = {}) => ({ overrideSettings: { humanSLProfile: name, ...more } });

// The stand-in human network: b6 with a hand-made encoder.
const handMade = withHandMadeEncoder(b6);

test('beside the main network: the human network evaluates the root, and the analysis reports it', async () => {
  const main = referenceNet(b6);
  const human = referenceNet(handMade);
  const engine = new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: main, human: { model: handMade, modelName: 'hand-made', net: human }, config: CONFIG });
  assert.deepEqual(engine.startupWarnings, [
    'Warning: Provided -human-model but humanSLProfile is not yet set. The human SL model will only be used on queries that provide humanSLProfile in overrideSettings.',
  ]);
  const out = await session(
    engine,
    [
      query('plain', { includePolicy: true }),
      query('5k', { includePolicy: true, ...profile('rank_5k') }),
      query('5k-again', { includePolicy: true, ...profile('rank_5k') }),
      query('1d', { includePolicy: true, ...profile('rank_1d') }),
      query('no-policy', profile('rank_5k')),
      { id: 'models', action: 'query_models' },
    ],
    answered(['plain', '5k', '5k-again', '1d', 'no-policy']),
  );
  const r = Object.fromEntries(out.filter((o) => o.turnNumber !== undefined).map((o) => [o.id, o]));
  // No profile: the human network isn't used.
  assert.equal(r.plain.humanPolicy, undefined);
  assert.equal(r.plain.rootInfo.humanWinrate, undefined);
  assert.ok(r.plain.moveInfos.every((m) => !('humanPrior' in m)));
  // A profile: the human outputs, and the main search unchanged.
  const h = r['5k'];
  assert.equal(h.humanPolicy.length, 82);
  assert.ok(Math.abs(h.humanPolicy.filter((p) => p >= 0).reduce((a, b) => a + b, 0) - 1) < 1e-6, 'the human policy sums to 1');
  assert.ok(h.humanPolicy.some((p, i) => Math.abs(p - h.policy[i]) > 1e-3), 'the human policy differs from the main one');
  for (const key of ['humanWinrate', 'humanScoreMean', 'humanScoreStdev', 'humanStWrError', 'humanStScoreError']) {
    assert.equal(typeof h.rootInfo[key], 'number', key);
  }
  for (const m of h.moveInfos) {
    const [x, y] = [m.move.charCodeAt(0) - 65 - (m.move[0] > 'I' ? 1 : 0), 9 - Number(m.move.slice(1))];
    assert.equal(m.humanPrior, Math.max(0, h.humanPolicy[y * 9 + x]), m.move);
  }
  assert.deepEqual(r['5k'].moveInfos, r.plain.moveInfos.map((m, i) => ({ ...m, humanPrior: r['5k'].moveInfos[i].humanPrior })));
  assert.deepEqual(r['5k'].policy, r.plain.policy);
  // The human evaluation is cached by profile.
  assert.deepEqual(r['5k-again'].humanPolicy, h.humanPolicy);
  assert.notDeepEqual(r['1d'].humanPolicy, h.humanPolicy);
  // humanPolicy only with includePolicy, as native; humanPrior and the values whatever.
  assert.equal(r['no-policy'].humanPolicy, undefined);
  assert.equal(r['no-policy'].rootInfo.humanWinrate, h.rootInfo.humanWinrate);
  // 5k, 1d (5k-again and no-policy found 5k in the cache).
  assert.equal(human.evaluated, 2);
  const models = out.find((o) => o.id === 'models').models;
  assert.deepEqual(models.map((m) => [m.name, m.usesHumanSLProfile]), [['b6', false], ['hand-made', true]]);
});

test('alone: the human network as the only one needs a profile in every query', async () => {
  const net = referenceNet(handMade);
  const engine = new KataGoAnalysisLines({ model: handMade, modelName: 'hand-made', net, config: CONFIG });
  assert.deepEqual(engine.startupWarnings, []);
  const out = await session(
    engine,
    [query('none'), query('5k', profile('rank_5k')), query('20k', profile('rank_20k')), query('unset', profile(''))],
    answered(['none', '5k', '20k', 'unset']),
  );
  const byId = (id) => out.find((o) => o.id === id);
  const refusal = "SGFMetadata is required for hand-made but was not initialized. Did you specify humanSLProfile=... in katago's config or via overrides?";
  assert.deepEqual(byId('none'), { id: 'none', field: 'overrideSettings', error: refusal });
  assert.deepEqual(byId('unset'), { id: 'unset', field: 'overrideSettings', error: refusal });
  assert.equal(byId('5k').rootInfo.visits, 8);
  assert.equal(byId('5k').humanPolicy, undefined, 'no second network, no human outputs');
  assert.notEqual(byId('5k').rootInfo.rawWinrate, byId('20k').rootInfo.rawWinrate, 'the profile changes the evaluation');
  // With a profile in the config, a query needs none.
  const configured = new KataGoAnalysisLines({ model: handMade, modelName: 'hand-made', net, config: { ...CONFIG, humanSLProfile: 'rank_5k' } });
  const again = await session(configured, [query('5k')], answered(['5k']));
  assert.equal(again[0].rootInfo.rawWinrate, byId('5k').rootInfo.rawWinrate);
});

test("what native refuses: a profile no network uses, and a profile it doesn't know", async () => {
  const unused = "Could not set settings: WARNING: humanSLProfile is specified as config param but model(s) don't use it: ";
  const plain = new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: referenceNet(b6), config: CONFIG });
  const out = await session(
    plain,
    [query('profile', profile('rank_5k')), query('bad', profile('rank_10d')), query('typo', profile('rank_5k', { humanSLTypo: 1 }))],
    answered(['profile', 'bad', 'typo']),
  );
  assert.deepEqual(out.find((o) => o.id === 'profile'), { id: 'profile', field: 'overrideSettings', error: `${unused}b6\n` });
  assert.deepEqual(out.find((o) => o.id === 'bad'), { id: 'bad', field: 'overrideSettings', error: 'Could not set settings: Unknown human SL network profile: rank_10d' });
  // Native warns about the unknown key before it refuses.
  assert.deepEqual(out.filter((o) => o.id === 'typo'), [
    { id: 'typo', field: 'overrideSettings', warning: 'Unknown config params: humanSLTypo' },
    { id: 'typo', field: 'overrideSettings', error: `${unused}b6\n` },
  ]);
  // A second network that takes no profile: both named.
  const two = new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: referenceNet(b6), human: { model: b6, modelName: 'b6-again', net: referenceNet(b6) }, config: CONFIG });
  assert.deepEqual(two.startupWarnings, ['WARNING: Human model was not trained from SGF metadata to vary by rank! Did you pass the wrong model for -human-model?']);
  const twoOut = await session(two, [query('profile', profile('rank_5k')), query('none')], answered(['profile', 'none']));
  assert.deepEqual(twoOut.find((o) => o.id === 'profile'), { id: 'profile', field: 'overrideSettings', error: `${unused}b6 and b6-again\n` });
  // KataGo's needsHumanOutputAtRoot: a human network without an encoder is used with no profile.
  assert.equal(twoOut.find((o) => o.id === 'none').rootInfo.humanWinrate, twoOut.find((o) => o.id === 'none').rootInfo.rawWinrate);
  // In the startup config: native warns of a profile no network uses, and stops at one it doesn't know.
  assert.deepEqual(new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: referenceNet(b6), config: { ...CONFIG, humanSLProfile: 'rank_5k' } }).startupWarnings, [
    "WARNING: humanSLProfile is specified as config param but model(s) don't use it: b6",
  ]);
  assert.throws(
    () => new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: referenceNet(b6), config: { ...CONFIG, humanSLProfile: 'rank_10d' } }),
    (e) => e instanceof AnalysisConfigError && e.message === 'Unknown human SL network profile: rank_10d',
  );
});

test('queries that arrive together share the human network\'s batches', async () => {
  const main = referenceNet(b6);
  const human = referenceNet(handMade);
  const engine = new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: main, human: { model: handMade, modelName: 'hand-made', net: human }, config: { ...CONFIG, numAnalysisThreads: '8' } });
  const profiles = ['rank_20k', 'rank_10k', 'rank_5k', 'rank_1k', 'rank_1d', 'rank_5d', 'rank_9d', 'proyear_1950'];
  const ids = profiles.map((p) => `q-${p}`);
  const out = await session(engine, profiles.map((p, i) => query(ids[i], { maxVisits: 1, ...profile(p) })), answered(ids));
  assert.equal(out.length, 8);
  assert.ok(out.every((o) => typeof o.rootInfo.humanWinrate === 'number'));
  assert.equal(human.evaluated, 8);
  assert.ok(human.calls < 8, `${human.calls} calls for 8 profiles`);
});

// The human network against native KataGo's analyses.
const humanModelPath = process.env.STONEMIND_HUMAN_MODEL ?? '';
if (!humanModelPath || !existsSync(humanModelPath)) {
  test('the human network in the analysis engine matches native KataGo', { skip: 'model file not present (set STONEMIND_HUMAN_MODEL for b18c384nbt-humanv0)' }, () => {});
} else {
  const golden = JSON.parse(readFileSync(here('./goldens/search-human.json'), 'utf8'));
  const humanModel = await loadModel(new Uint8Array(readFileSync(humanModelPath)));
  // The capture's overrides, as config.
  const nativeConfig = Object.fromEntries(golden.capturedWith.overrides.map((o) => o.split('=')));
  const INCLUDE = { includeOwnership: true, includeOwnershipStdev: true, includePolicy: true, includePVVisits: true, includeNoResultValue: true };
  const engineFor = (nets) => {
    const main = { model: b6, modelName: basename(B6), net: referenceNet(b6, 64) };
    const human = { model: humanModel, modelName: golden.capturedWith.humanModelFile, net: referenceNet(humanModel, 64) };
    const models = { beside: { ...main, human }, alone: human, main };
    return new KataGoAnalysisLines({ ...models[nets], config: nativeConfig });
  };
  // As test/search-goldens.mjs: values within what the reference pass and native's rounding allow.
  const exact = new Set(['visits', 'edgeVisits', 'order', 'pvVisits', 'pvEdgeVisits', 'move', 'isSymmetryOf', 'pv', 'currentPlayer', 'thisHash', 'symHash']);
  const prob = new Set(['winrate', 'lcb', 'prior', 'humanPrior', 'rawWinrate', 'humanWinrate', 'rawNoResultProb', 'noResultValue', 'policy', 'humanPolicy', 'ownership']);
  const relative = new Set(['weight', 'edgeWeight', 'playSelectionValue', 'rawStWrError', 'rawStScoreError', 'rawVarTimeLeft', 'humanStWrError', 'humanStScoreError']);
  const score = new Set(['scoreMean', 'scoreLead', 'scoreSelfplay', 'scoreStdev', 'rawLead', 'rawScoreSelfplay', 'rawScoreSelfplayStdev', 'humanScoreMean', 'humanScoreStdev']);
  const utility = new Set(['utility', 'utilityLcb']);
  const compare = (got, want, key, where) => {
    if (Array.isArray(want)) {
      assert.ok(Array.isArray(got) && got.length === want.length, `${where}: length`);
      want.forEach((w, i) => compare(got[i], w, key, `${where}[${i}]`));
    } else if (want !== null && typeof want === 'object') {
      assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort(), `${where}: fields`);
      for (const k of Object.keys(want)) compare(got[k], want[k], k, `${where}.${k}`);
    } else if (typeof want !== 'number' || exact.has(key)) {
      assert.deepEqual(got, want, where);
    } else {
      let tol;
      if (prob.has(key)) tol = 2e-4 + 1e-6;
      else if (score.has(key)) tol = 2e-3 * Math.max(1, Math.abs(want));
      else if (relative.has(key)) tol = 1e-3 * Math.max(1, Math.abs(want));
      else if (utility.has(key)) tol = 1e-3;
      else if (key === 'ownershipStdev') return assert.ok(Math.abs(got * got - want * want) <= 1e-3, `${where}: ${got} vs ${want}`);
      else assert.fail(`${where}: no tolerance for ${key}`);
      assert.ok(Math.abs(got - want) <= tol, `${where}: ${got} vs native ${want}`);
    }
  };
  // The human search settings are step 5's (they're refused until then).
  const forStep5 = (q) => Object.keys(q.extra?.overrideSettings ?? {}).some((k) => k.startsWith('humanSL') && k !== 'humanSLProfile');
  for (const q of golden.queries) {
    test(`human network, ${q.nets}: ${q.id} matches native KataGo`, { skip: forStep5(q) && 'the human search settings come in step 5' }, async () => {
      const id = q.id;
      const lines = await session(
        engineFor(q.nets),
        [{ id, moves: q.moves, rules: q.rules, komi: q.komi, boardXSize: q.size, boardYSize: q.size, maxVisits: q.maxVisits, analysisPVLen: 6, ...INCLUDE, ...q.extra }],
        answered([id]),
      );
      assert.deepEqual(lines.filter((l) => 'warning' in l).map(({ id: _, ...w }) => w), q.warnings ?? []);
      const r = lines.find((l) => !('warning' in l));
      if (q.fatalError) {
        // Native stopped; this engine refuses the query with native's message.
        assert.equal(r.error, q.fatalError);
        return;
      }
      const { id: _id, turnNumber: _t, isDuringSearch: _d, ...response } = r;
      compare(response, q.response, '', id);
    });
  }
}
