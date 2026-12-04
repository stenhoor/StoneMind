// The analysis panel's queries and results (src/panels/analysis-query.ts), on the built module, with scripted
// results: the live search of the node shown, the full review of the main line, and what they show.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '@stonemind/session';
import { parseSgf } from '@stonemind/sgf';
import {
  BOARD_CANDIDATES, LIVE_VISITS, REVIEW_VISITS, candidates, leadText, likelihoodText, liveQuery, rankMoves, rankMovesQuery, reviewPlan, scorePoints,
  visitsText, winrateText,
} from '../dist/js/panels/analysis-query.js';

const session = (sgf) => new GameSession(parseSgf(sgf).trees[0]);

test('the live search: the node shown, from the side to move, reporting as it searches; komi from the file or KataGo’s', () => {
  const s = session('(;SZ[9]KM[6.5]RU[Japanese];B[cc];W[gg](;B[cg])(;B[gc]))');
  s.go(s.index.children(s.index.children(s.index.children(s.index.root)[0])[0])[1]);
  const q = liveQuery(s, 'a1');
  assert.equal(q.id, 'a1');
  assert.deepEqual(q.moves, [['B', 'C7'], ['W', 'G3'], ['B', 'G7']]);
  assert.equal(q.komi, 6.5);
  assert.equal(q.boardXSize, 9);
  assert.equal(q.maxVisits, LIVE_VISITS);
  assert.equal(q.reportDuringSearchEvery, 0.5);
  assert.deepEqual(q.overrideSettings, { reportAnalysisWinratesAs: 'SIDETOMOVE' });
  assert.equal(q.analyzeTurns, undefined, 'the last turn');
  // No KM: no komi in the query, so KataGo uses its default for the rules.
  assert.equal('komi' in liveQuery(session('(;SZ[9];B[cc])'), 'a2'), false);
});

test('a rank’s moves: a query of their own names the rank, with the policy, the moves before, and no search; the human policy’s moves, likeliest first', () => {
  const s = session('(;SZ[3]KM[6.5];B[aa])');
  s.go(s.index.children(s.index.root)[0]);
  const q = rankMovesQuery(s, 'r1', 'preaz_3d');
  assert.equal(q.id, 'r1');
  assert.deepEqual(q.moves, [['B', 'A3']]);
  assert.equal(q.komi, 6.5);
  assert.equal(q.maxVisits, 1);
  assert.equal(q.includePolicy, true);
  assert.deepEqual(q.overrideSettings, { humanSLProfile: 'preaz_3d', ignorePreRootHistory: false });
  assert.equal(q.reportDuringSearchEvery, undefined);
  // The live search is the same with a rank chosen as without: it names no rank and asks for no policy.
  const live = liveQuery(s, 'a2');
  assert.deepEqual(live.overrideSettings, { reportAnalysisWinratesAs: 'SIDETOMOVE' });
  assert.equal('includePolicy' in live, false);
  // A 3×3 policy, row by row from the top, the pass last; -1 where a stone is.
  const humanPolicy = [-1, 0.05, 0, 0.6, 0.2, 0, 0, 0.0001, 0, 0.1499];
  assert.deepEqual(rankMoves({ humanPolicy }, 3, 3), [
    { move: 'A2', point: { x: 0, y: 1 }, likelihood: 0.6 },
    { move: 'B2', point: { x: 1, y: 1 }, likelihood: 0.2 },
    { move: 'pass', likelihood: 0.1499 },
    { move: 'B3', point: { x: 1, y: 0 }, likelihood: 0.05 },
    { move: 'B1', point: { x: 1, y: 2 }, likelihood: 0.0001 },
  ]);
  // No human policy (an engine without a human network), or one for another board: no moves.
  assert.deepEqual(rankMoves({}, 3, 3), []);
  assert.deepEqual(rankMoves({ humanPolicy: [1, 0] }, 3, 3), []);
  assert.equal(likelihoodText(0.6), '60.0%');
  assert.equal(likelihoodText(0.0004), '<0.1%');
  assert.equal(likelihoodText(0.0005), '0.1%');
});

test('the full review: every turn of the main line in one query, from Black’s side, each turn’s node', () => {
  // A node with only a comment on the line takes no turn of its own; the variation is left out.
  const s = session('(;SZ[9]KM[7];B[cc];W[gg];C[thinking];B[cg](;W[gc])(;W[ee]))');
  const { query, nodes } = reviewPlan(s, 'r1');
  assert.deepEqual(query.moves, [['B', 'C7'], ['W', 'G3'], ['B', 'C3'], ['W', 'G7']]);
  assert.deepEqual(query.analyzeTurns, [0, 1, 2, 3, 4]);
  assert.equal(query.maxVisits, REVIEW_VISITS);
  assert.deepEqual(query.overrideSettings, { reportAnalysisWinratesAs: 'BLACK' });
  assert.equal(query.reportDuringSearchEvery, undefined);
  const line = s.index.line(s.index.root);
  assert.deepEqual(nodes, [line[0], line[1], line[2], line[4], line[5]]);
  // A game with no moves: the start alone.
  assert.deepEqual(reviewPlan(session('(;SZ[9])'), 'r2').query.analyzeTurns, [0]);
});

test('results: candidates in KataGo’s order with their points, a pass without one; the texts; the score graph', () => {
  const response = {
    id: 'a1', turnNumber: 3, isDuringSearch: true,
    moveInfos: [
      { move: 'pass', visits: 3, winrate: 0.1, scoreLead: -9, prior: 0, order: 2, pv: [] },
      { move: 'D5', visits: 40, winrate: 0.62, scoreLead: 2.25, prior: 0, order: 0, pv: ['D5'] },
      { move: 'J9', visits: 12, winrate: 0.55, scoreLead: 0.04, prior: 0, order: 1, pv: ['J9'] },
    ],
  };
  assert.deepEqual(candidates(response, 9, 9), [
    { move: 'D5', point: { x: 3, y: 4 }, winrate: 0.62, scoreLead: 2.25, visits: 40 },
    { move: 'J9', point: { x: 8, y: 0 }, winrate: 0.55, scoreLead: 0.04, visits: 12 },
    { move: 'pass', winrate: 0.1, scoreLead: -9, visits: 3 },
  ]);
  assert.deepEqual(candidates({ id: 'x', turnNumber: 0, isDuringSearch: false, noResults: true }, 9, 9), []);
  assert.equal(BOARD_CANDIDATES, 5);
  assert.deepEqual([winrateText(0.5423), winrateText(1), leadText(3.46), leadText(-1.24), leadText(0.04), leadText(-0.04), visitsText(12345)],
    ['54.2%', '100.0%', '+3.5', '−1.2', '0.0', '0.0', '12,345']);
  const root = (lead) => ({ winrate: 0.5, scoreLead: lead, visits: 100, currentPlayer: 'B' });
  const finals = new Map([[2, { rootInfo: root(-1.5) }], [0, { rootInfo: root(0.5) }], [1, { noResults: true }]]);
  assert.deepEqual(scorePoints(finals), [{ turn: 0, lead: 0.5 }, { turn: 2, lead: -1.5 }]);
});
