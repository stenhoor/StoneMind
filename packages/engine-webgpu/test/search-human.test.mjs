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
import {
  AnalysisConfigError, ConfigValueError, KataGoAnalysisLines, PASS_LOC, Search, analysisHistory, forward, loadModel, loadPositionHashes,
  parseRules, searchParamsFromConfig,
} from '../dist/index.js';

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

test('the human search settings: KataGo\'s ranges, and refused without a human network', () => {
  const refused = (key) => (e) => e instanceof ConfigValueError && e.message === `Provided parameter ${key} but no human model was specified (e.g -human-model b18c384nbt-humanv0.bin.gz)`;
  assert.throws(() => searchParamsFromConfig({ humanSLChosenMoveProp: '1' }), refused('humanSLChosenMoveProp'));
  // The first in KataGo's order.
  assert.throws(() => searchParamsFromConfig({ humanSLChosenMoveProp: '1', humanSLCpuctPermanent: '1' }), refused('humanSLCpuctPermanent'));
  // The profile alone is read whatever the networks, as the human network may be the main one.
  assert.equal(searchParamsFromConfig({ humanSLProfile: 'rank_5k' }).params.humanSLProfile.name, 'rank_5k');
  const human = { hasHumanModel: true };
  const { params, unusedKeys } = searchParamsFromConfig(
    {
      humanSLCpuctExploration: '0.5', humanSLCpuctPermanent: '2', humanSLRootExploreProbWeightless: '0.1', humanSLRootExploreProbWeightful: '0.2',
      humanSLPlaExploreProbWeightless: '0.3', humanSLPlaExploreProbWeightful: '0.4', humanSLOppExploreProbWeightless: '0.5',
      humanSLOppExploreProbWeightful: '0.6', humanSLChosenMoveProp: '0.7', humanSLChosenMoveIgnorePass: 'true', humanSLChosenMovePiklLambda: '0.06',
    },
    {},
    human,
  );
  assert.deepEqual(unusedKeys, []);
  assert.deepEqual(
    [params.humanSLCpuctExploration, params.humanSLCpuctPermanent, params.humanSLRootExploreProbWeightless, params.humanSLRootExploreProbWeightful,
      params.humanSLPlaExploreProbWeightless, params.humanSLPlaExploreProbWeightful, params.humanSLOppExploreProbWeightless,
      params.humanSLOppExploreProbWeightful, params.humanSLChosenMoveProp, params.humanSLChosenMoveIgnorePass, params.humanSLChosenMovePiklLambda],
    [0.5, 2, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, true, 0.06],
  );
  const defaults = searchParamsFromConfig({}, {}, human).params;
  assert.deepEqual([defaults.humanSLCpuctExploration, defaults.humanSLChosenMovePiklLambda, defaults.humanSLChosenMoveIgnorePass], [1, 1e9, false]);
  const range = (config, message) => assert.throws(() => searchParamsFromConfig(config, {}, human), (e) => e instanceof ConfigValueError && e.message === message);
  range({ humanSLCpuctExploration: '1001' }, "Key 'humanSLCpuctExploration' must be in the range 0 to 1000");
  range({ humanSLOppExploreProbWeightful: '1.5' }, "Key 'humanSLOppExploreProbWeightful' must be in the range 0 to 1");
  range({ humanSLChosenMovePiklLambda: '2e9' }, "Key 'humanSLChosenMovePiklLambda' must be in the range 0 to 1e+09");
  assert.throws(() => searchParamsFromConfig({ humanSLChosenMoveIgnorePass: 'yes' }, {}, human), ConfigValueError);
});

test('the analysis engine refuses the human search settings without a human network, with native\'s message', async () => {
  const out = await session(
    new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: referenceNet(b6), config: CONFIG }),
    [query('setting', profile('rank_5k', { humanSLChosenMoveProp: 1 }))],
    answered(['setting']),
  );
  assert.deepEqual(out, [{
    id: 'setting', field: 'overrideSettings',
    error: 'Could not set settings: Provided parameter humanSLChosenMoveProp but no human model was specified (e.g -human-model b18c384nbt-humanv0.bin.gz)',
  }]);
  assert.throws(
    () => new KataGoAnalysisLines({ model: b6, modelName: 'b6', net: referenceNet(b6), config: { ...CONFIG, humanSLCpuctPermanent: '1' } }),
    (e) => e instanceof AnalysisConfigError && /^Provided parameter humanSLCpuctPermanent but no human model/.test(e.message),
  );
});

// A search on b6 with the hand-made human network beside it.
const searchWith = async (settings, maxVisits, human = referenceNet(handMade)) => {
  const hist = analysisHistory({ xSize: 9, ySize: 9, rules: parseRules('tromp-taylor'), komi: 7.5, moves: [] });
  const { params } = searchParamsFromConfig({ wideRootNoise: '0', humanSLProfile: 'rank_5k', ...settings }, { symmetry: 0, batchSize: 4, seed: 7 }, { hasHumanModel: true });
  const search = new Search(b6, referenceNet(b6), hist, params, new Map(), { model: handMade, evaluator: human, cache: new Map() });
  await search.run({ maxVisits });
  return { search, human };
};

test('weightless visits: playouts that count toward maxVisits but add nothing to the root', async () => {
  // All weightless at the root: after its own evaluation, the root gains no visits.
  const all = (await searchWith({ humanSLRootExploreProbWeightless: '1' }, 40)).search;
  assert.equal(all.root.visits, 1);
  assert.equal(all.stats.visits, 40);
  assert.ok(all.root.children.every((e) => e.edgeVisits === 0) && all.root.children.some((e) => e.node.visits > 0));
  // Half of them: the root's visits are about half of the playouts after its first (binomial, 99 draws of 1/2: mean
  // 49.5, standard deviation 5; this allows 4.4 of them).
  const half = (await searchWith({ humanSLRootExploreProbWeightless: '0.5' }, 100)).search;
  assert.equal(half.stats.visits, 100);
  assert.ok(Math.abs(half.root.visits - 1 - 49.5) <= 22, `${half.root.visits} root visits`);
});

test('below the root, the human network evaluates the nodes it explores from, and not otherwise', async () => {
  const atRoot = await searchWith({ humanSLRootExploreProbWeightful: '1' }, 12);
  assert.equal(atRoot.human.evaluated, 1);
  const inTree = await searchWith({ humanSLPlaExploreProbWeightful: '1' }, 12);
  assert.ok(inTree.human.evaluated > 8, `${inTree.human.evaluated} human evaluations`);
  assert.ok(inTree.search.root.children.some((e) => e.node.humanEval !== null));
});

test('the chosen move blend: at 1, the play selection values follow the human policy', async () => {
  // Without symmetry pruning, so every move is a child of its own.
  const { search } = await searchWith({ humanSLChosenMoveProp: '1', rootSymmetryPruning: 'false' }, 20);
  const a = search.analysis();
  const human = search.rootHumanPolicy();
  const b = search.root.hist.board;
  const prior = (loc) => Math.max(0, human[loc === PASS_LOC ? 81 : b.y(loc) * 9 + b.x(loc)]);
  const psvSum = a.moveInfos.reduce((t, m) => t + m.playSelectionValue, 0);
  const priorSum = a.moveInfos.reduce((t, m) => t + prior(m.loc), 0);
  for (const m of a.moveInfos) assert.ok(Math.abs(m.playSelectionValue / psvSum - prior(m.loc) / priorSum) < 1e-9, `move ${m.loc}: ${m.playSelectionValue / psvSum} vs ${prior(m.loc) / priorSum} (${m.playSelectionValue}, ${m.isSymmetryOf}, ${a.moveInfos.length} moves)`);
  // Without it, the values follow the visits.
  const plain = (await searchWith({ rootSymmetryPruning: 'false' }, 20)).search.analysis();
  const plainSum = plain.moveInfos.reduce((t, m) => t + m.playSelectionValue, 0);
  assert.ok(plain.moveInfos.some((m) => Math.abs(m.playSelectionValue / plainSum - prior(m.loc) / priorSum) > 0.01));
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
  for (const q of golden.queries) {
    test(`human network, ${q.nets}: ${q.id} matches native KataGo`, async () => {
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
