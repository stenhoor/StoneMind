// The rank likelihood source (src/rank-likelihood.ts; Milestone 7, step 10), on the built module.
//
// - With a scripted engine: the queries it sends and what it reads from the replies.
// - With STONEMIND_HUMAN_MODEL set to b18c384nbt-humanv0's path: the source on the browser engine (its reference
//   forward pass, the b6 test network as the main one) against native KataGo's likelihoods for the same moves
//   (test/fixtures/katago-rank-likelihoods.json, scripts/capture-rank-likelihoods.mjs). 12 evaluations of the human
//   network on the CPU: about 3 minutes. Not run in CI, like the engine's own tests with that network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AnalysisError, JsonLineSession } from '@stonemind/engine';
import { RANK_PROFILES, RankLikelihoodError, engineRankLikelihoodSource, policyIndex, rankQuery } from '../dist/index.js';

const GAME = { rules: 'japanese', komi: 6.5, boardXSize: 3, boardYSize: 3, moves: [['B', 'B2'], ['W', 'A3'], ['B', 'pass']] };

/**
 * An engine that answers each turn of a query with a human policy from `policy(profile, turn)` (9 points and the pass),
 * or what `answer` gives instead.
 */
function scripted(policy, answer) {
  const queries = [];
  return {
    queries,
    descriptor: { id: 'scripted', kind: 'browser', displayName: 'Scripted' },
    async *analyze(query, options) {
      queries.push(query);
      const profile = query.overrideSettings.humanSLProfile;
      for (const turnNumber of query.analyzeTurns) {
        await null;
        options?.signal?.throwIfAborted();
        const custom = answer?.(profile, turnNumber, query);
        if (custom === 'skip') continue;
        yield { id: query.id, turnNumber, isDuringSearch: true, moveInfos: [] };
        yield custom ?? { id: query.id, turnNumber, isDuringSearch: false, moveInfos: [], rootInfo: { winrate: 0.5, scoreLead: 0, visits: 1, currentPlayer: 'B' }, humanPolicy: policy(profile, turnNumber) };
      }
    },
    async action() {
      throw new Error('not scripted');
    },
    async close() {},
  };
}

/** A policy whose value at index i is (rank's place + 1) × (turn + 1) × (i + 1) / 10000, and -1 at index 0. */
const numbered = (profiles) => (profile, turn) => Array.from({ length: 10 }, (_, i) => (i === 0 ? -1 : ((profiles.indexOf(profile) + 1) * (turn + 1) * (i + 1)) / 10000));

test('the rank profiles: KataGo’s 29 of modern games, 20 kyu to 9 dan', () => {
  assert.equal(RANK_PROFILES.length, 29);
  assert.equal(RANK_PROFILES[0], 'rank_20k');
  assert.equal(RANK_PROFILES[19], 'rank_1k');
  assert.equal(RANK_PROFILES[20], 'rank_1d');
  assert.equal(RANK_PROFILES[28], 'rank_9d');
});

test('a location’s place in KataGo’s policy: row by row from the top, the pass last', () => {
  assert.equal(policyIndex('A19', 19, 19), 0);
  assert.equal(policyIndex('T1', 19, 19), 360);
  assert.equal(policyIndex('J10', 19, 19), 9 * 19 + 8, 'there is no I column');
  assert.equal(policyIndex('q16', 19, 19), 3 * 19 + 15);
  assert.equal(policyIndex('pass', 19, 19), 361);
  assert.equal(policyIndex('(2,1)', 9, 9), 11);
  assert.equal(policyIndex('AA1', 30, 30), 29 * 30 + 25);
  for (const bad of ['T20', 'I5', 'U1', '(19,0)', 'resign', '']) assert.equal(policyIndex(bad, 19, 19), undefined, bad);
});

test('one query for each profile, sent together: every turn, the networks alone, with the policy and the moves before', async () => {
  const engine = scripted(numbered(RANK_PROFILES));
  const source = engineRankLikelihoodSource(engine, { idPrefix: 'test' });
  assert.deepEqual(source.profiles, RANK_PROFILES);
  const game = { ...GAME, initialStones: [['B', 'C1']], initialPlayer: 'B' };
  const result = await source.likelihoods(game);
  assert.equal(engine.queries.length, 29);
  assert.deepEqual(engine.queries.map((q) => q.overrideSettings.humanSLProfile), RANK_PROFILES);
  assert.equal(new Set(engine.queries.map((q) => q.id)).size, 29, 'each query has its own id');
  const { id, ...first } = engine.queries[0];
  assert.match(id, /^test-\d+-1-rank_20k$/);
  assert.deepEqual(first, {
    moves: GAME.moves,
    rules: 'japanese',
    boardXSize: 3,
    boardYSize: 3,
    analyzeTurns: [0, 1, 2],
    maxVisits: 1,
    includePolicy: true,
    overrideSettings: { humanSLProfile: 'rank_20k', ignorePreRootHistory: false },
    komi: 6.5,
    initialStones: [['B', 'C1']],
    initialPlayer: 'B',
  });
  // No komi, stones or first player given: none sent, so KataGo uses its own.
  assert.deepEqual(Object.keys(rankQuery({ ...GAME, komi: undefined }, 'rank_5k', [0], 'q')).sort(), ['analyzeTurns', 'boardXSize', 'boardYSize', 'id', 'includePolicy', 'maxVisits', 'moves', 'overrideSettings', 'rules']);

  // Each move's likelihood is the human policy's value for it at its turn: B2 is index 4, A3 index 0, the pass index 9.
  assert.deepEqual(result.profiles, RANK_PROFILES);
  assert.deepEqual(result.turns, [0, 1, 2]);
  assert.equal(result.likelihoods.length, 3);
  for (const [p] of RANK_PROFILES.entries()) {
    assert.equal(result.likelihoods[0][p], ((p + 1) * 1 * 5) / 10000);
    assert.equal(result.likelihoods[1][p], 0, 'a move KataGo marks as not allowed (-1) has no likelihood');
    assert.equal(result.likelihoods[2][p], ((p + 1) * 3 * 10) / 10000);
  }
  // A second call's queries have other ids.
  await source.likelihoods(game);
  assert.match(engine.queries[29].id, /^test-\d+-2-rank_20k$/);
});

test('chosen profiles and chosen turns: only those are asked, in the order given', async () => {
  const profiles = ['rank_9d', 'preaz_5k'];
  const engine = scripted(numbered(profiles));
  const source = engineRankLikelihoodSource(engine, { profiles });
  const result = await source.likelihoods(GAME, { turns: [2, 0] });
  assert.deepEqual(engine.queries.map((q) => [q.overrideSettings.humanSLProfile, q.analyzeTurns]), [['rank_9d', [2, 0]], ['preaz_5k', [2, 0]]]);
  assert.deepEqual(result, { profiles, turns: [2, 0], likelihoods: [[0.003, 0.006], [0.0005, 0.001]] });
  // No turns: nothing is asked.
  assert.deepEqual(await source.likelihoods({ ...GAME, moves: [] }), { profiles, turns: [], likelihoods: [] });
  assert.equal(engine.queries.length, 2);
  await assert.rejects(source.likelihoods(GAME, { turns: [3] }), /Turn 3 isn't a move of the game \(it has 3\)/);
  await assert.rejects(source.likelihoods({ ...GAME, moves: [['B', 'D4']] }), /Move 1, "D4", isn't a move on a 3×3 board/);
});

test('an engine that can’t give them: no human network, a refused query, a missing result; the reason is said', async () => {
  const profiles = ['rank_5k', 'rank_1d'];
  const noHuman = scripted(numbered(profiles), (_p, turnNumber, q) => ({ id: q.id, turnNumber, isDuringSearch: false, moveInfos: [], policy: new Array(10).fill(0.1) }));
  await assert.rejects(engineRankLikelihoodSource(noHuman, { profiles }).likelihoods(GAME), (e) => e instanceof RankLikelihoodError && /has no human policy: it needs KataGo's human network beside its own/.test(e.message));
  const wrongSize = scripted(() => [0.5, 0.5]);
  await assert.rejects(engineRankLikelihoodSource(wrongSize, { profiles }).likelihoods(GAME), /The human policy has 2 moves, not 10/);
  const refusing = scripted(numbered(profiles), (profile, _t, q) => {
    if (profile === 'rank_1d') throw new AnalysisError('Could not set settings: Unknown human SL network profile: rank_1d', q.id, 'overrideSettings');
  });
  await assert.rejects(engineRankLikelihoodSource(refusing, { profiles }).likelihoods(GAME), (e) => {
    assert.ok(e instanceof RankLikelihoodError);
    assert.equal(e.message, "The engine couldn't give rank likelihoods: Could not set settings: Unknown human SL network profile: rank_1d");
    assert.ok(e.cause instanceof AnalysisError);
    return true;
  });
  const missing = scripted(numbered(profiles), (profile, turn) => (profile === 'rank_1d' && turn === 1 ? 'skip' : undefined));
  await assert.rejects(engineRankLikelihoodSource(missing, { profiles }).likelihoods(GAME), /The engine gave no result for turn 1 with rank_1d/);
  const stopped = scripted(numbered(profiles), (_p, turnNumber, q) => (turnNumber === 2 ? { id: q.id, turnNumber, isDuringSearch: false, noResults: true } : undefined));
  await assert.rejects(engineRankLikelihoodSource(stopped, { profiles }).likelihoods(GAME), /The engine gave no result for turn 2 with rank_5k/);
});

test('stopped by its signal: the queries stop and the promise rejects with the signal’s reason', async () => {
  const engine = scripted(numbered(RANK_PROFILES));
  const source = engineRankLikelihoodSource(engine);
  const already = AbortSignal.abort(new Error('not now'));
  await assert.rejects(source.likelihoods(GAME, { signal: already }), /not now/);
  assert.equal(engine.queries.length, 0);
  const abort = new AbortController();
  const pending = source.likelihoods(GAME, { signal: abort.signal });
  abort.abort(new Error('enough'));
  await assert.rejects(pending, /enough/);
});

const HUMAN = process.env.STONEMIND_HUMAN_MODEL;
test('on the browser engine, the likelihoods are native KataGo’s (b18c384nbt-humanv0)', { skip: HUMAN && existsSync(HUMAN) ? false : 'set STONEMIND_HUMAN_MODEL to b18c384nbt-humanv0.bin.gz', timeout: 1_800_000 }, async () => {
  const { KataGoAnalysisLines, forward, loadModel, loadPositionHashes } = await import('@stonemind/engine-webgpu');
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/katago-rank-likelihoods.json', import.meta.url), 'utf8'));
  const b6 = await loadModel(new Uint8Array(readFileSync(fileURLToPath(new URL('../../engine-webgpu/test/fixtures/g170-b6c96-s175395328-d26788732.bin.gz', import.meta.url)))));
  const human = await loadModel(new Uint8Array(readFileSync(HUMAN)));
  await loadPositionHashes();
  const net = (model) => ({ maxBatch: 16, evaluate: async (inputs) => inputs.map((i) => forward(model, i)) });
  const lines = new KataGoAnalysisLines({
    model: b6, modelName: 'b6', net: net(b6), human: { model: human, modelName: 'humanv0', net: net(human) },
    config: { numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '1', nnRandomize: 'false' },
  });
  const engine = new JsonLineSession({ id: 'browser', kind: 'browser', displayName: 'Browser engine' }, lines);
  const result = await engineRankLikelihoodSource(engine, { profiles: fixture.profiles }).likelihoods(fixture.game, { turns: fixture.turns });
  await engine.close();
  assert.deepEqual(result.profiles, fixture.profiles);
  assert.deepEqual(result.turns, fixture.turns);
  const off = [];
  for (const [i, row] of fixture.likelihoods.entries()) {
    for (const [p, native] of row.entries()) {
      const ours = result.likelihoods[i][p];
      if (!(Math.abs(ours - native) < 1e-4)) off.push(`turn ${fixture.turns[i]}, ${fixture.profiles[p]}: ${ours} against native's ${native}`);
    }
  }
  assert.deepEqual(off, []);
});
