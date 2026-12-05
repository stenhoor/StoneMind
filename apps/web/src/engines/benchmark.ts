// The engine benchmark (Engines app): KataGo's `katago benchmark`, run against the browser engine through the engine
// host, so a player can measure speed without a terminal and compare it with native KataGo on the same machine.
//
// As `katago benchmark` does (cpp/command/benchmark.cpp, cpp/program/playutils.cpp, KataGo 1.18):
// - it samples positions from KataGo's built-in benchmark game, chosen with KataGo's own seeded random (`Rand` seeded
//   from the game's moves), so the browser searches the same 10 positions native KataGo does;
// - it searches each with Tromp-Taylor rules and the game's komi, after clearing the network cache, to 800 visits;
// - it runs once per number of search threads, rebuilding the engine (here: restarting it) with a batch as large as
//   the threads;
// - it reports visits/s, nnEvals/s, nnBatches/s and the average batch size, in KataGo's own format.
// Differences: the time is measured around each query (send to final result), so it includes the engine host's
// messaging (well under a millisecond a query); each thread count starts with one short untimed search, where native
// KataGo warms up the network when it builds it; and the network counts are the engine's, so work from another tab
// during the run would be counted too. The Elo estimate and thread auto-tuning are not ported.
//
// Native KataGo through the bridge is restarted by the bridge for each thread count (its `bridge_restart` action, with
// -override-config), and with its own settings at the end. Its network counts don't come through KataGo's analysis
// protocol, so only visits/s is measured for it.

/**
 * KataGo's built-in 19×19 benchmark game, `TestCommon::getBenchmarkSGFData(19)` in KataGo's cpp/tests/testcommon.cpp.
 * KataGo is MIT-licensed, © David J Wu ("lightvector") and/or other authors of KataGo.
 */
export const KATAGO_BENCHMARK_SGF =
  '(;FF[4]GM[1]SZ[19]HA[0]KM[7.5];B[dd];W[pp];B[dp];W[pd];B[qq];W[pq];B[qp];W[qo];B[ro];W[rn];B[qn];W[po];B[rm];W[rp];B[sn];W[rq];B[nc];W[oc];B[qr];W[rr];B[nd];W[pf];B[re];W[lc];B[jc];W[le];B[qc];W[qd];B[ob];W[pc];B[pb];W[rc];B[qb];W[rd];B[lb];W[mb];B[ld];W[kb];B[kc];W[la];B[mc];W[qi];B[ke];W[cc];B[dc];W[cd];B[cf];W[ce];B[de];W[bf];B[cb];W[bb];B[be];W[db];B[bc];W[ca];B[bd];W[cb];B[bg];W[df];B[cg];W[fc];B[nr];W[nq];B[pg];W[qg];B[of];W[ef];B[mq];W[cq];B[dq];W[cp];B[co];W[bo];B[bn];W[cn];B[do];W[bm];B[bp];W[an];B[bq];W[cr];B[br];W[kq];B[iq];W[ko];B[kr];W[cj];B[lq];W[bi];B[qj];W[ph];B[og];W[rf];B[gc];W[gd];B[hc];W[nb];B[rb];W[sb];B[lb];W[fe];B[ri];W[rh];B[pi];W[qh];B[af];W[lc];B[dn];W[dm];B[em];W[in];B[lb];W[fn];B[lc];W[en];B[fp];W[fm];B[pj];W[hp];B[hq];W[ij];B[di];W[dj];B[jl];W[il];B[jm];W[im];B[jk];W[jj];B[kj];W[ki];B[lj];W[li];B[mi];W[jh];B[pn];W[or];B[np];W[ie];B[dh];W[ei];B[eh];W[fh];B[kn];W[oo];B[mn];W[oh];B[ni];W[oq];B[fg];W[gh];B[hg];W[hh];B[ig];W[ih];B[fb];W[eb];B[gb];W[mj];B[mg];W[kf];B[lf];W[je];B[kg];W[kd];B[jg];W[ln];B[lm];W[lo];B[nn];W[ra];B[na];W[gp];B[gq];W[fo];B[rj];W[oe];B[me];W[mr];B[lr];W[ns];B[sp];W[on];B[om];W[pm];B[nm];W[ip];B[jp];W[jo];B[kp];W[lp];B[jq];W[ap];B[dr];W[ar];B[cs];W[aq];B[sr];W[qs];B[ab];W[ea];B[ec];W[fd];B[fa];W[ee];B[ke];W[oi];B[oj];W[le];B[ik];W[hk];B[ke];W[ep];B[fq];W[le];B[eo];W[ke];B[sq];W[pr];B[qm];W[ml];B[mk];W[lk];B[nj];W[kk];B[mj];W[km];B[kl];W[qa];B[hd];W[he];B[gf];W[ge];B[bh];W[nf];B[ng];W[ne];B[ci];W[ai];B[mf];W[eg];B[gg];W[dg];B[ch];W[si];B[ah];W[bj];B[sj];W[sh];B[ma];W[sc];B[pa];W[id];B[ic];W[ls];B[ks];W[ms];B[sa];W[ra];B[od];W[pe];B[kh];W[lh];B[ji];W[ii];B[mh];W[ji];B[lg];W[mp];B[no];W[jn];B[km];W[as];B[fi];W[ej])';

export const DEFAULT_THREADS: readonly number[] = [1, 2, 4, 8, 16, 32];
/** `katago benchmark`'s defaults: visits per search (800 on GPU backends) and positions per game. */
export const DEFAULT_VISITS = 800;
export const DEFAULT_POSITIONS = 10;

export interface SgfMove {
  readonly color: 'B' | 'W';
  /** Column and row from the top-left, as in SGF; null for a pass. */
  readonly at: { readonly x: number; readonly y: number } | null;
}

export interface SgfGame {
  readonly size: number;
  readonly komi: number;
  readonly moves: readonly SgfMove[];
}

/** Reads the size, komi and main-line moves of a simple SGF game (no variations), as the benchmark needs. */
export function parseSgfGame(sgf: string): SgfGame {
  const size = Number(/SZ\[(\d+)\]/.exec(sgf)?.[1] ?? 19);
  const komi = Number(/KM\[([-\d.]+)\]/.exec(sgf)?.[1] ?? 7.5);
  const moves: SgfMove[] = [];
  for (const m of sgf.matchAll(/;\s*([BW])\[([a-z]{0,2})\]/g)) {
    const coord = m[2] ?? '';
    const pass = coord === '' || (coord === 'tt' && size <= 19);
    moves.push({ color: m[1] as 'B' | 'W', at: pass ? null : { x: coord.charCodeAt(0) - 97, y: coord.charCodeAt(1) - 97 } });
  }
  return { size, komi, moves };
}

/** KataGo `Location::getLoc`: (x+1) + (y+1)·(xSize+1); a pass is `Board::PASS_LOC`, 1. */
export function kataGoLoc(move: SgfMove, size: number): number {
  return move.at ? move.at.x + 1 + (move.at.y + 1) * (size + 1) : 1;
}

/** A move in GTP form, as KataGo's analysis queries take it: column letters without I, rows from the bottom. */
export function gtpMove(move: SgfMove, size: number): [string, string] {
  if (!move.at) return [move.color, 'pass'];
  return [move.color, 'ABCDEFGHJKLMNOPQRSTUVWXYZ'[move.at.x] + String(size - move.at.y)];
}

/** The part of KataGo's `Rand` the benchmark uses. */
export interface KataGoRandLike {
  nextUInt(): number;
}

/** KataGo `Rand::nextUInt(uint32_t n)`: uniform in [0, n), rejecting the values that would bias it. */
export function nextUIntBelow(rand: KataGoRandLike, n: number): number {
  for (;;) {
    const bits = rand.nextUInt() >>> 0;
    const val = bits % n;
    // KataGo: while((uint32_t)(bits - val + (n-1)) < (uint32_t)(bits - val))
    if (((bits - val + (n - 1)) >>> 0) >= ((bits - val) >>> 0)) return val;
  }
}

/**
 * The positions `katago benchmark` searches, as move counts (the position after that many moves), in order: KataGo's
 * `benchmarkSearchOnPositionsAndPrint`, with its `Rand` seeded from "benchmarkPosSeed|" and every move's location.
 */
export async function benchmarkPositions(game: SgfGame, count: number, createRand: (seed: string) => Promise<KataGoRandLike>): Promise<number[]> {
  const moves = game.moves.slice(0, 0xffff);
  const seed = 'benchmarkPosSeed|' + moves.map((m) => `${kataGoLoc(m, game.size)}|`).join('');
  const idx = moves.map((_, i) => i);
  if (idx.length > 0) {
    const rand = await createRand(seed);
    for (let i = idx.length - 1; i > 1; i--) {
      const r = nextUIntBelow(rand, i);
      [idx[i], idx[r]] = [idx[r] as number, idx[i] as number];
    }
  }
  return idx.slice(0, count).sort((a, b) => a - b);
}

export interface BenchmarkResult {
  readonly numThreads: number;
  readonly positionsSearched: number;
  readonly positions: number;
  readonly seconds: number;
  readonly visits: number;
  /** null for native KataGo through the bridge: its network counts don't come through KataGo's analysis protocol. */
  readonly nnEvals: number | null;
  readonly nnBatches: number | null;
}

const f2 = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '0.00');

/** KataGo's `BenchmarkResults::toString` (or `toStringNotDone` while it runs). */
export function formatResult(r: BenchmarkResult, done = true): string {
  const s = r.seconds || Number.EPSILON;
  const head = `numSearchThreads = ${String(r.numThreads).padStart(2)}: ${r.positionsSearched} / ${r.positions} positions, visits/s = ${f2(r.visits / s)}`;
  if (!done) return `${head} (${r.seconds.toFixed(1)} secs)`;
  if (r.nnEvals === null || r.nnBatches === null) return `${head} nnEvals/s, nnBatches/s and avgBatchSize not available through the bridge (${r.seconds.toFixed(1)} secs)`;
  return `${head} nnEvals/s = ${f2(r.nnEvals / s)} nnBatches/s = ${f2(r.nnBatches / s)} avgBatchSize = ${f2(r.nnBatches ? r.nnEvals / r.nnBatches : 0)} (${r.seconds.toFixed(1)} secs)`;
}

/** Parses "1, 2, 4" into thread counts (1 to 1024). Throws a plain message on anything else. */
export function parseThreads(text: string): number[] {
  const out = text.split(/[\s,]+/).filter(Boolean).map((t) => Number(t));
  if (!out.length || out.some((n) => !Number.isInteger(n) || n < 1 || n > 1024)) throw new Error('Threads must be whole numbers from 1 to 1024, separated by commas, e.g. 1, 2, 4, 8.');
  return out;
}

// ---------------------------------------------------------------- running it

/** What the runner needs from the engine host client. */
export interface BenchmarkHost {
  start(request: { engineId: string; kind: 'webgpu' | 'fake'; weightsPath: string; config: Record<string, string> }): Promise<{ state: string; error?: string }>;
  requestStats(engineId: string): Promise<{ nnEvals: number; nnBatches: number } | undefined>;
  engine(engineId: string): {
    analyze(query: Record<string, unknown>): AsyncIterable<{ rootInfo?: { visits?: number }; isDuringSearch: boolean }>;
    action(action: { action: string; threads?: number }): Promise<unknown>;
  };
}

export interface BenchmarkOptions {
  readonly engineId: string;
  /** The browser engine (restarted by the host), or native KataGo (restarted by the bridge). */
  readonly kind?: 'webgpu' | 'fake' | 'bridge';
  readonly weightsPath: string;
  readonly threads: readonly number[];
  readonly visits?: number;
  readonly positions?: number;
  readonly game?: SgfGame;
  readonly createRand: (seed: string) => Promise<KataGoRandLike>;
  /** Called as each position finishes (the current thread count's partial result) and as each thread count ends. */
  readonly onProgress?: (result: BenchmarkResult, done: boolean) => void;
  readonly signal?: AbortSignal;
}

/**
 * Runs the benchmark: for each thread count, restarts the engine and searches every position. Native KataGo is
 * restarted by the bridge (its `bridge_restart` action, with `-override-config`), and restarted with its own settings
 * at the end, however the run ends.
 */
export async function runBenchmark(host: BenchmarkHost, options: BenchmarkOptions): Promise<BenchmarkResult[]> {
  if (options.kind !== 'bridge') return run(host, options);
  try {
    return await run(host, options);
  } finally {
    await host.engine(options.engineId).action({ action: 'bridge_restart' });
  }
}

async function run(host: BenchmarkHost, options: BenchmarkOptions): Promise<BenchmarkResult[]> {
  const bridge = options.kind === 'bridge';
  const game = options.game ?? parseSgfGame(KATAGO_BENCHMARK_SGF);
  const visits = options.visits ?? DEFAULT_VISITS;
  const positions = await benchmarkPositions(game, options.positions ?? DEFAULT_POSITIONS, options.createRand);
  const results: BenchmarkResult[] = [];
  let n = 0;
  for (const threads of options.threads) {
    if (options.signal?.aborted) break;
    // As native KataGo rebuilds its evaluator for each thread count: one analysis thread, this many search threads,
    // and a batch as large as the threads. `katago benchmark` loads its search settings without the analysis engine's
    // cap on threads for a short search (SETUP_FOR_BENCHMARK: minPlayoutsPerThread 0), so neither is it capped here.
    if (bridge) {
      // maxVisits is on each query; the bridge sets the threads and the batch.
      await host.engine(options.engineId).action({ action: 'bridge_restart', threads });
    } else {
      const s = await host.start({
        engineId: options.engineId,
        kind: options.kind === 'fake' ? 'fake' : 'webgpu',
        weightsPath: options.weightsPath,
        config: { numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: String(threads), nnMaxBatchSize: String(threads), maxVisits: String(visits), minPlayoutsPerThread: '0' },
      });
      if (s.state !== 'running') throw new Error(s.error ?? `The engine did not start with ${threads} threads.`);
    }
    const engine = host.engine(options.engineId);
    const query = (moveCount: number, maxVisits: number) => ({
      id: `bench-${++n}`,
      moves: game.moves.slice(0, moveCount).map((m) => gtpMove(m, game.size)),
      rules: 'tromp-taylor',
      komi: game.komi,
      boardXSize: game.size,
      boardYSize: game.size,
      maxVisits,
    });
    // An untimed warm-up search, where native KataGo warms the network up as it builds it.
    for await (const _ of engine.analyze(query(positions[0] ?? 0, threads))) void _;
    const before = (await host.requestStats(options.engineId)) ?? { nnEvals: 0, nnBatches: 0 };
    let result: BenchmarkResult = { numThreads: threads, positionsSearched: 0, positions: positions.length, seconds: 0, visits: 0, nnEvals: 0, nnBatches: 0 };
    for (const moveCount of positions) {
      if (options.signal?.aborted) break;
      await engine.action({ action: 'clear_cache' });
      const t0 = performance.now();
      let rootVisits = 0;
      for await (const r of engine.analyze(query(moveCount, visits))) if (!r.isDuringSearch) rootVisits = r.rootInfo?.visits ?? 0;
      const seconds = (performance.now() - t0) / 1000;
      result = { ...result, positionsSearched: result.positionsSearched + 1, seconds: result.seconds + seconds, visits: result.visits + rootVisits };
      options.onProgress?.(result, false);
    }
    const after = (await host.requestStats(options.engineId)) ?? before;
    result = bridge ? { ...result, nnEvals: null, nnBatches: null } : { ...result, nnEvals: after.nnEvals - before.nnEvals, nnBatches: after.nnBatches - before.nnBatches };
    results.push(result);
    options.onProgress?.(result, true);
  }
  return results;
}
