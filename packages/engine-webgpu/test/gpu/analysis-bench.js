// The human network's speed benchmarks (Milestone 7, step 6): the same KataGo analysis queries sent to the browser
// engine (the GPU check page's "analysis benchmark") and to native KataGo (scripts/native-analysis-bench.mjs), so both
// time the same work. A plan is the engine's config and a list of steps; a step's queries are sent together, and its
// time runs from sending them to the last final response. Plain JavaScript with no imports, for the page and Node alike.

/** The engine settings of native KataGo's `analysis_example.cfg` that the browser engine reads. */
const ANALYSIS_EXAMPLE = {
  numAnalysisThreads: '2',
  numSearchThreadsPerAnalysisThread: '16',
  nnMaxBatchSize: '64',
  nnRandomize: 'true',
  reportAnalysisWinratesAs: 'BLACK',
  maxVisits: '500',
};

/**
 * The search settings of KataGo's `configs/gtp_human5k_example.cfg` (1.18.2), as Play's opponent of a rank uses them.
 * The plan `play-1` runs them with one symmetry at the root, as both engines ran before the browser engine took
 * `rootNumSymmetriesToSample` (Milestone 7, step 8).
 */
const HUMAN5K_EXAMPLE = {
  maxVisits: '40',
  rootNumSymmetriesToSample: '2',
  humanSLProfile: 'preaz_5k',
  humanSLChosenMoveProp: '1.0',
  humanSLChosenMoveIgnorePass: 'true',
  humanSLChosenMovePiklLambda: '100000000',
  humanSLRootExploreProbWeightless: '0.0',
  humanSLRootExploreProbWeightful: '0.0',
  humanSLPlaExploreProbWeightless: '0.0',
  humanSLPlaExploreProbWeightful: '0.0',
  humanSLOppExploreProbWeightless: '0.0',
  humanSLOppExploreProbWeightful: '0.0',
  humanSLCpuctExploration: '0.50',
  humanSLCpuctPermanent: '0.2',
  chosenMoveSubtract: '0',
  chosenMovePrune: '0',
  useLcbForSelection: 'false',
  winLossUtilityFactor: '1.0',
  staticScoreUtilityFactor: '0.30',
  dynamicScoreUtilityFactor: '0.00',
  useUncertainty: 'false',
  subtreeValueBiasFactor: '0.0',
  useNoisePruning: 'false',
};

/**
 * What the app's Play sends with each query for a rank's move (apps/web: `GAME_SETTINGS` and `RANK_SETTINGS`, with
 * `maxVisits: 40` and `includePolicy`), to an engine left at its own settings (`ANALYSIS_EXAMPLE`).
 */
const APP_PLAY_OVERRIDES = {
  reportAnalysisWinratesAs: 'WHITE',
  wideRootNoise: 0,
  humanSLRootExploreProbWeightless: 0,
  humanSLRootExploreProbWeightful: 0,
  humanSLPlaExploreProbWeightless: 0,
  humanSLPlaExploreProbWeightful: 0,
  humanSLOppExploreProbWeightless: 0,
  humanSLOppExploreProbWeightful: 0,
  humanSLCpuctExploration: 0.5,
  humanSLCpuctPermanent: 0.2,
  chosenMoveSubtract: 0,
  chosenMovePrune: 0,
  rootNumSymmetriesToSample: 2,
  useLcbForSelection: false,
  winLossUtilityFactor: 1,
  staticScoreUtilityFactor: 0.3,
  dynamicScoreUtilityFactor: 0,
  useUncertainty: false,
  subtreeValueBiasFactor: 0,
  useNoisePruning: false,
  ignorePreRootHistory: false,
};

/** Every `rank_` profile, 20 kyu to 9 dan: the ontology's rank likelihood asks for each. */
export const RANK_PROFILES = [
  ...Array.from({ length: 20 }, (_, i) => `rank_${20 - i}k`),
  ...Array.from({ length: 9 }, (_, i) => `rank_${i + 1}d`),
];

const position = (p) => ({ rules: p.rules, komi: p.komi, boardXSize: p.boardSize, boardYSize: p.boardSize, moves: p.moves });
// With a profile when the plan's queries have one, so that the human network is warmed up too (alone, it needs one).
const warmUp = (profile) => ({
  name: 'warm-up',
  warmUp: true,
  queries: [{
    id: 'warm-up', rules: 'tromp-taylor', komi: 7.5, boardXSize: 19, boardYSize: 19, moves: [], maxVisits: 200,
    ...(profile ? { overrideSettings: { humanSLProfile: profile } } : {}),
  }],
});

/**
 * The plans, by name. `positions` is test/goldens/positions.json's list and `game` test/goldens/agreement-game.json.
 * - ontology: each golden position's 29 `rank_` profiles at `maxVisits: 1`, arriving together, with the policies;
 *   ontology-wide: the same with 29 analysis threads of one search thread each.
 * - play: the agreement game's turns one after another, as Play asks for its moves, with KataGo's human 5k settings.
 * - play-app, play-app-1: the same turns as the app's Play sends them (the settings with each query, the policy asked
 *   for), on the engine's own settings (16 search threads) and on one search thread; play-app-uncapped: play-app with
 *   `minPlayoutsPerThread` 0 in each query's settings (as play-katago-<visits>-uncapped, below).
 * - play-katago-<visits>: the same turns as the app's Play sends them against KataGo at a strength (the visits), on
 *   the engine's own settings; play-katago-<visits>-uncapped: with `minPlayoutsPerThread` 0 in each query's settings, as
 *   the browser engine searched before it ported KataGo's cap on the threads of a short search.
 * - rank-moves, rank-moves-live: the analysis panel's query for a rank's moves at every fifth turn, alone and while
 *   the panel's live search of the position runs.
 * - search: spike 0001's search benchmark (the live position at 2000 visits, three times, and the game's review at 100
 *   visits a turn) on analysis_example.cfg's settings; with `profile`, every query carries it.
 */
export function analysisPlan(name, { positions, game, profile = null }) {
  if (name === 'ontology' || name === 'ontology-wide') {
    return {
      name,
      // ontology-wide: an analysis thread for each profile, so that one position's queries are searched together.
      config: name === 'ontology' ? { ...ANALYSIS_EXAMPLE } : { ...ANALYSIS_EXAMPLE, numAnalysisThreads: '29', numSearchThreadsPerAnalysisThread: '1' },
      steps: [
        warmUp('rank_5k'),
        ...positions.map((p) => ({
          name: p.id,
          clearCache: true,
          queries: RANK_PROFILES.map((r) => ({ id: `${p.id}/${r}`, ...position(p), maxVisits: 1, includePolicy: true, overrideSettings: { humanSLProfile: r } })),
        })),
      ],
    };
  }
  if (name === 'play' || name === 'play-1') {
    const moves = game.moves;
    return {
      name,
      config: { ...ANALYSIS_EXAMPLE, numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '1', ...HUMAN5K_EXAMPLE, ...(name === 'play-1' ? { rootNumSymmetriesToSample: '1' } : {}) },
      steps: [
        { ...warmUp(null), queries: warmUp(null).queries.map((q) => ({ ...q, maxVisits: 40 })) },
        { name: 'clear', warmUp: true, clearCache: true, queries: [] },
        ...moves.map((_, t) => ({
          name: `turn ${t}`,
          queries: [{ id: `turn-${t}`, rules: game.rules, komi: game.komi, boardXSize: 19, boardYSize: 19, moves: moves.slice(0, t) }],
        })),
      ],
    };
  }
  if (name === 'play-app' || name === 'play-app-1' || name === 'play-app-uncapped') {
    // Play as the app sends it: the settings travel with each query. play-app: the engine at its own settings (16
    // search threads); play-app-1: one search thread, as KataGo's human example config has.
    const moves = game.moves;
    const query = (id, played, maxVisits) => ({
      id, rules: game.rules, komi: game.komi, boardXSize: 19, boardYSize: 19, moves: played, maxVisits, includePolicy: true,
      overrideSettings: { ...APP_PLAY_OVERRIDES, humanSLProfile: 'rank_5k', ...(name === 'play-app-uncapped' ? { minPlayoutsPerThread: 0 } : {}) },
    });
    return {
      name,
      config: name === 'play-app-1' ? { ...ANALYSIS_EXAMPLE, numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '1' } : { ...ANALYSIS_EXAMPLE },
      steps: [
        { name: 'warm-up', warmUp: true, queries: [{ ...query('warm-up', [], 40), rules: 'tromp-taylor', komi: 7.5 }] },
        { name: 'clear', warmUp: true, clearCache: true, queries: [] },
        ...moves.map((_, t) => ({ name: `turn ${t}`, queries: [query(`turn-${t}`, moves.slice(0, t), 40)] })),
      ],
    };
  }
  const playKataGo = /^play-katago-(\d+)(-uncapped)?$/.exec(name);
  if (playKataGo) {
    // apps/web: `Game.engineQuery` without a rank, `positionQuery` with `GAME_SETTINGS`, the policy asked for.
    const visits = Number(playKataGo[1]);
    const overrideSettings = { reportAnalysisWinratesAs: 'WHITE', wideRootNoise: 0, ...(playKataGo[2] ? { minPlayoutsPerThread: 0 } : {}) };
    const moves = game.moves;
    const query = (id, played) => ({ id, rules: game.rules, komi: game.komi, boardXSize: 19, boardYSize: 19, moves: played, maxVisits: visits, includePolicy: true, overrideSettings });
    return {
      name,
      config: { ...ANALYSIS_EXAMPLE },
      steps: [
        { name: 'warm-up', warmUp: true, queries: [{ ...query('warm-up', []), rules: 'tromp-taylor', komi: 7.5 }] },
        { name: 'clear', warmUp: true, clearCache: true, queries: [] },
        ...moves.map((_, t) => ({ name: `turn ${t}`, queries: [query(`turn-${t}`, moves.slice(0, t))] })),
      ],
    };
  }
  if (name === 'rank-moves' || name === 'rank-moves-live') {
    // The analysis panel's query for a rank's moves (apps/web: `rankMovesQuery`), at every fifth turn of the game:
    // alone, or (rank-moves-live) sent while the panel's live search of the same position runs (`liveQuery`), which is
    // stopped once the rank's moves have come.
    const moves = game.moves;
    const base = (t) => ({ rules: game.rules, komi: game.komi, boardXSize: 19, boardYSize: 19, moves: moves.slice(0, t) });
    const turns = [...moves.keys()].filter((t) => t % 5 === 0);
    return {
      name,
      config: { ...ANALYSIS_EXAMPLE },
      steps: [
        warmUp('rank_5k'),
        { name: 'clear', warmUp: true, clearCache: true, queries: [] },
        ...turns.map((t) => ({
          name: `turn ${t}`,
          ...(name === 'rank-moves-live'
            ? { background: { id: `live-${t}`, ...base(t), maxVisits: 10000, reportDuringSearchEvery: 0.5, overrideSettings: { reportAnalysisWinratesAs: 'SIDETOMOVE' } } }
            : {}),
          queries: [{ id: `rank-${t}`, ...base(t), maxVisits: 1, includePolicy: true, overrideSettings: { humanSLProfile: 'rank_5k', ignorePreRootHistory: false } }],
        })),
      ],
    };
  }
  if (name === 'search') {
    const fight = positions.find((p) => p.id === 'fight-19');
    const extra = profile ? { overrideSettings: { humanSLProfile: profile } } : {};
    const turns = [...game.moves.keys()];
    return {
      name,
      profile,
      config: { ...ANALYSIS_EXAMPLE },
      steps: [
        warmUp(profile),
        ...[0, 1, 2].map((i) => ({ name: `live ${i}`, clearCache: true, queries: [{ id: `live-${i}`, ...position(fight), maxVisits: 2000, ...extra }] })),
        {
          name: 'review',
          clearCache: true,
          queries: [{ id: 'review', rules: game.rules, komi: game.komi, boardXSize: 19, boardYSize: 19, moves: game.moves, analyzeTurns: turns, maxVisits: 100, ...extra }],
        },
      ],
    };
  }
  throw new Error(`no such plan: ${name}`);
}

/**
 * Run a plan's steps on an engine speaking KataGo's analysis protocol: `send(line)`, and `onLine(receiver)` for its
 * output lines. Returns each step's wall time (ms), final responses, root visits and recommended moves, and the engine's
 * warnings. `keepReplies`: each timed step also keeps, of every final response, what Play's draw of a move reads
 * (apps/web `playSelectionValues`): the searched moves' play-selection values and utilities, and the policies.
 */
export async function runAnalysisPlan(plan, { send, onLine, keepReplies = false }) {
  const waiting = new Map();
  const reporting = new Map();
  const warnings = [];
  onLine((line) => {
    if (!line.trim()) return;
    const r = JSON.parse(line);
    if (r.warning) {
      warnings.push(`${r.id ?? ''} ${r.field ?? ''} ${r.warning}`.trim());
      return;
    }
    if (r.error) {
      const failure = `${r.id ?? ''} ${r.field ?? ''} ${r.error}`.trim();
      for (const w of waiting.values()) w.reject(new Error(failure));
      waiting.clear();
      return;
    }
    if (r.isDuringSearch) {
      reporting.get(r.id)?.();
      return;
    }
    const w = waiting.get(r.id);
    if (!w) return;
    w.responses.push(r);
    if (w.responses.length === w.expected) {
      waiting.delete(r.id);
      w.resolve(w.responses);
    }
  });
  const ask = (q, expected) => new Promise((resolve, reject) => {
    waiting.set(q.id, { expected, responses: [], resolve, reject });
    send(JSON.stringify(q));
  });
  const steps = [];
  for (const step of plan.steps) {
    if (step.clearCache) await ask({ id: `clear/${step.name}`, action: 'clear_cache' }, 1);
    if (!step.queries.length) continue;
    // A step's background query is searched while the step's own queries are timed: they are sent once it has made its
    // first report (or has ended), and it is stopped when they have their results.
    let background = null;
    if (step.background) {
      const started = new Promise((resolve) => reporting.set(step.background.id, resolve));
      background = ask(step.background, 1);
      await Promise.race([started, background]);
    }
    const t0 = performance.now();
    const all = await Promise.all(step.queries.map((q) => ask(q, q.analyzeTurns?.length ?? 1)));
    const ms = performance.now() - t0;
    let backgroundVisits;
    if (background) {
      send(JSON.stringify({ id: `stop/${step.background.id}`, action: 'terminate', terminateId: step.background.id }));
      backgroundVisits = (await background)[0].rootInfo?.visits ?? 0;
      reporting.delete(step.background.id);
    }
    const responses = all.flat();
    steps.push({
      name: step.name,
      ...(step.warmUp ? { warmUp: true } : {}),
      startMs: +t0.toFixed(1),
      ...(background ? { backgroundVisits } : {}),
      ms: +ms.toFixed(1),
      responses: responses.length,
      visits: responses.reduce((s, r) => s + r.rootInfo.visits, 0),
      bestMoves: responses.map((r) => r.moveInfos.find((m) => m.order === 0)?.move ?? null),
      ...(keepReplies && !step.warmUp
        ? {
            replies: responses.map((r) => ({
              id: r.id,
              moveInfos: r.moveInfos.map((m) => ({ move: m.move, order: m.order, visits: m.visits, playSelectionValue: m.playSelectionValue, utility: m.utility, ...(m.isSymmetryOf !== undefined ? { isSymmetryOf: m.isSymmetryOf } : {}) })),
              ...(r.policy ? { policy: r.policy } : {}),
              ...(r.humanPolicy ? { humanPolicy: r.humanPolicy } : {}),
            })),
          }
        : {}),
    });
  }
  return { steps, warnings };
}

/** A plan's results summed over its timed steps (not the warm-up). */
export function summarisePlan(steps) {
  const timed = steps.filter((s) => !s.warmUp);
  const ms = timed.reduce((t, s) => t + s.ms, 0);
  const visits = timed.reduce((t, s) => t + s.visits, 0);
  const sorted = timed.map((s) => s.ms).sort((a, b) => a - b);
  return {
    steps: timed.length,
    totalMs: +ms.toFixed(1),
    meanMs: timed.length ? +(ms / timed.length).toFixed(1) : 0,
    medianMs: sorted.length ? sorted[sorted.length >> 1] : 0,
    visits,
    visitsPerSecond: ms ? +((visits * 1000) / ms).toFixed(1) : 0,
  };
}
