// The engine benchmark (src/engines/benchmark.ts) and the host's stats (src/engines/host.ts), on the built modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KATAGO_BENCHMARK_SGF, benchmarkPositions, formatResult, gtpMove, kataGoLoc, nextUIntBelow, parseSgfGame, parseThreads, runBenchmark } from '../dist/js/engines/benchmark.js';
import { EngineHost } from '../dist/js/engines/host.js';
import { fakeEngine } from '../dist/js/engines/fake.js';
import { KataGoRand } from '../../../packages/engine-webgpu/dist/index.js';

const game = parseSgfGame(KATAGO_BENCHMARK_SGF);

test('KataGo’s built-in benchmark game reads as 276 moves, komi 7.5, on 19×19', () => {
  assert.equal(game.size, 19);
  assert.equal(game.komi, 7.5);
  assert.equal(game.moves.length, 276);
  assert.deepEqual(game.moves[0], { color: 'B', at: { x: 3, y: 3 } });
});

test('moves map to KataGo locations and to GTP as analysis queries take them', () => {
  // KataGo Location::getLoc: (x+1) + (y+1)*(xSize+1); a pass is 1.
  assert.equal(kataGoLoc(game.moves[0], 19), 4 + 4 * 20);
  assert.equal(kataGoLoc({ color: 'B', at: null }, 19), 1);
  assert.deepEqual(gtpMove(game.moves[0], 19), ['B', 'D16']);
  assert.deepEqual(gtpMove({ color: 'W', at: { x: 8, y: 0 } }, 19), ['W', 'J19'], 'no I column');
  assert.deepEqual(gtpMove({ color: 'W', at: null }, 19), ['W', 'pass']);
});

test('nextUIntBelow is KataGo’s Rand::nextUInt(n): it rejects the top values that would bias it', () => {
  const seq = (values) => ({ nextUInt: () => values.shift() });
  assert.equal(nextUIntBelow(seq([17]), 5), 2);
  // For n = 3, 0xFFFFFFFF would overflow when (n-1) is added to bits - val, so it is rejected and the next value used.
  assert.equal(nextUIntBelow(seq([0xffffffff, 7]), 3), 1);
});

test('the positions are the ones KataGo’s method picks, using the port of KataGo’s seeded Rand', async () => {
  const positions = await benchmarkPositions(game, 10, (seed) => KataGoRand.create(seed));
  assert.deepEqual(positions, [10, 57, 116, 122, 128, 133, 168, 184, 260, 262]);
  // Fewer positions are the first of the same shuffle, then sorted (so not a prefix of the 10).
  const three = await benchmarkPositions(game, 3, (seed) => KataGoRand.create(seed));
  assert.equal(three.length, 3);
  assert.deepEqual(three, [...three].sort((a, b) => a - b));
});

test('results print as KataGo’s BenchmarkResults::toString does', () => {
  const r = { numThreads: 4, positionsSearched: 10, positions: 10, seconds: 20, visits: 8000, nnEvals: 6000, nnBatches: 2000 };
  assert.equal(formatResult(r), 'numSearchThreads =  4: 10 / 10 positions, visits/s = 400.00 nnEvals/s = 300.00 nnBatches/s = 100.00 avgBatchSize = 3.00 (20.0 secs)');
  assert.equal(formatResult({ ...r, positionsSearched: 3, seconds: 6 }, false), 'numSearchThreads =  4: 3 / 10 positions, visits/s = 1333.33 (6.0 secs)');
  assert.deepEqual(parseThreads('1, 2,4 8'), [1, 2, 4, 8]);
  assert.throws(() => parseThreads('1, two'), /whole numbers from 1 to 1024/);
});

test('the run restarts the engine for each thread count, clears the cache before each position, and sums as KataGo does', async () => {
  const log = [];
  let evals = 0;
  const host = {
    start: async (r) => (log.push(['start', r.config]), { state: 'running' }),
    requestStats: async () => ({ nnEvals: evals, nnBatches: evals / 2 }),
    engine: () => ({
      action: async (a) => void log.push([a.action]),
      analyze: (q) => ({
        async *[Symbol.asyncIterator]() {
          evals += q.maxVisits;
          log.push(['analyze', q.moves.length, q.maxVisits, q.rules, q.komi]);
          yield { isDuringSearch: false, rootInfo: { visits: q.maxVisits } };
        },
      }),
    }),
  };
  const progress = [];
  const results = await runBenchmark(host, { engineId: 'e', weightsPath: '/n', threads: [2, 4], visits: 10, positions: 2, createRand: (s) => KataGoRand.create(s), onProgress: (r, done) => progress.push(done) });
  assert.deepEqual(log[0], ['start', { numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '2', nnMaxBatchSize: '2', maxVisits: '10', minPlayoutsPerThread: '0' }]);
  // Warm-up (untimed, visits = threads), then for each position: clear_cache, then the search.
  assert.deepEqual(log.slice(1, 6).map((e) => e[0]), ['analyze', 'clear_cache', 'analyze', 'clear_cache', 'analyze']);
  const [first] = await benchmarkPositions(game, 2, (s) => KataGoRand.create(s));
  assert.deepEqual(log[3].slice(1), [first, 10, 'tromp-taylor', 7.5], 'the position after that many moves, KataGo’s rules and komi');
  assert.equal(results.length, 2);
  assert.equal(results[0].visits, 20);
  assert.equal(results[0].nnEvals, 20, 'the warm-up is not counted');
  assert.equal(results[0].nnBatches, 10);
  assert.ok(results[0].seconds >= 0);
  assert.deepEqual(progress, [false, false, true, false, false, true]);
});

test('for native KataGo, the bridge restarts it for each thread count and with its own settings at the end, even when the run fails', async () => {
  const log = [];
  const host = (failOn = 0) => ({
    start: async () => assert.fail('native KataGo is restarted by the bridge, not by the host'),
    requestStats: async () => ({ nnEvals: 0, nnBatches: 0 }),
    engine: () => ({
      action: async (a) => {
        log.push(a.action === 'bridge_restart' ? ['restart', a.threads] : [a.action]);
        if (a.action === 'bridge_restart' && a.threads === failOn) throw new Error('KataGo could not restart');
      },
      analyze: (q) => ({
        async *[Symbol.asyncIterator]() {
          yield { isDuringSearch: false, rootInfo: { visits: q.maxVisits } };
        },
      }),
    }),
  });
  const options = { engineId: 'e', kind: 'bridge', weightsPath: '', threads: [2, 4], visits: 10, positions: 1, createRand: (s) => KataGoRand.create(s) };
  const results = await runBenchmark(host(), options);
  assert.deepEqual(log.filter((e) => e[0] === 'restart'), [['restart', 2], ['restart', 4], ['restart', undefined]]);
  assert.equal(results[0].nnEvals, null, 'native KataGo’s network counts don’t come through the bridge');
  assert.match(formatResult(results[0]), /^numSearchThreads = {2}2: 1 \/ 1 positions, visits\/s = [\d.]+ nnEvals\/s, nnBatches\/s and avgBatchSize not available through the bridge \(/);
  log.length = 0;
  await assert.rejects(runBenchmark(host(4), options), /KataGo could not restart/);
  assert.deepEqual(log.filter((e) => e[0] === 'restart'), [['restart', 2], ['restart', 4], ['restart', undefined]], 'its own settings back after a failure too');
});

// ------------------------------------------------------------------ the host's stats

const tick = () => new Promise((r) => setTimeout(r, 0));

test('the host counts each tab’s work: queries sent, open, results and visits, and tells each tab its own id', async () => {
  const host = new EngineHost(true, false, { fake: async () => ({ lines: fakeEngine(), counters: () => ({ nnEvals: 0, nnBatches: 0, nnBusyMs: 0, maxBatch: 1 }) }) });
  const gotA = [];
  const gotB = [];
  const a = host.connect({ post: (m) => gotA.push(m) });
  const b = host.connect({ post: (m) => gotB.push(m) });
  a.receive({ type: 'hello' });
  b.receive({ type: 'hello' });
  const tabA = gotA.find((m) => m.type === 'status').tab;
  const tabB = gotB.find((m) => m.type === 'status').tab;
  assert.ok(tabA && tabB && tabA !== tabB, 'each tab is told its own id');
  a.receive({ type: 'start', request: { engineId: 'e', kind: 'fake', weightsPath: '/n' } });
  await tick();
  await tick();
  a.receive({ type: 'line', engineId: 'e', line: JSON.stringify({ id: 'q', moves: [], maxVisits: 5 }) });
  b.receive({ type: 'line', engineId: 'e', line: JSON.stringify({ id: 'q', moves: [], analyzeTurns: [0, 1], maxVisits: 7 }) });
  // Actions aren't counted as work.
  b.receive({ type: 'line', engineId: 'e', line: JSON.stringify({ id: 'v', action: 'query_version' }) });
  const open = host.stats('e').tabs;
  assert.deepEqual(open.map((w) => [w.tab, w.queries, w.open]), [[tabA, 1, 1], [tabB, 1, 1]]);
  await tick();
  const done = host.stats('e').tabs;
  assert.deepEqual(done.map((w) => [w.tab, w.queries, w.open, w.finals, w.visits]), [[tabA, 1, 0, 1, 5], [tabB, 1, 0, 2, 14]]);
});

test('the host counts visits and finished results, keeps queries open until their last final, and publishes stats each time', async () => {
  let counters = { nnEvals: 0, nnBatches: 0, nnBusyMs: 0, maxBatch: 8 };
  const host = new EngineHost(true, false, { fake: async () => ({ lines: fakeEngine(), counters: () => counters }) });
  const got = [];
  const tab = host.connect({ post: (m) => got.push(m) });
  tab.receive({ type: 'start', request: { engineId: 'e', kind: 'fake', weightsPath: '/n' } });
  await tick();
  await tick();
  tab.receive({ type: 'line', engineId: 'e', line: JSON.stringify({ id: 'q', moves: [], analyzeTurns: [0, 1], maxVisits: 5 }) });
  assert.equal(host.stats('e').open, 1);
  await tick();
  const s = host.stats('e');
  assert.equal(s.visits, 10);
  assert.equal(s.finals, 2);
  assert.equal(s.open, 0);
  counters = { ...counters, nnEvals: 10, nnBatches: 4 };
  host.publishStats();
  host.publishStats();
  const published = got.filter((m) => m.type === 'stats');
  assert.equal(published.length, 2, 'sent each time, so graphs keep moving while the engine is idle');
  assert.equal(published[0].stats.nnEvals, 10);
  assert.equal(published[0].stats.maxBatch, 8);
  // A tab can ask for them now, and is always answered: null for an engine that isn't running, so it never waits.
  tab.receive({ type: 'stats', engineId: 'e' });
  assert.equal(got.at(-1).type, 'stats-answer');
  assert.equal(got.at(-1).stats.nnEvals, 10);
  tab.receive({ type: 'stats', engineId: 'none' });
  assert.deepEqual(got.at(-1), { type: 'stats-answer', engineId: 'none', stats: null });
});
