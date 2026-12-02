// The territory panel's queries and results (src/panels/territory-query.ts), on the built module, with scripted
// results: which nodes are a finished game, the query, the estimate, the dead stones and the count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '@stonemind/session';
import { parseSgf } from '@stonemind/sgf';
import { countGame, countOwnership, estimate, finished, leadWords, suggestedDead, territoryQuery, toggleDead } from '../dist/js/panels/territory-query.js';

const session = (sgf) => new GameSession(parseSgf(sgf).trees[0]);
const end = (s) => s.index.lineEnd(s.index.root);

test('a finished game: the end of a line after two passes, or of the main line of a game won on points', () => {
  const passed = session('(;SZ[9]KM[6.5]RU[Chinese];B[cc];W[gg];B[];W[])');
  assert.equal(finished(passed, end(passed)), true);
  assert.equal(finished(passed, passed.index.line(passed.index.root)[3]), false, 'one pass');
  const won = session('(;SZ[9]RE[B+3.5];B[cc];W[gg](;B[cg])(;B[gc]))');
  assert.equal(finished(won, end(won)), true);
  const variation = won.index.children(won.index.line(won.index.root)[2])[1];
  assert.equal(finished(won, variation), false, 'a variation’s end, without passes');
  assert.equal(finished(won, won.index.root), false, 'a node with moves after it');
  assert.equal(finished(session('(;SZ[9]RE[W+R];B[cc];W[gg])'), 2), false, 'won by resignation');
});

test('the query: ownership at 100 visits, from White’s side, from before a finished game’s passes; komi from the file', () => {
  const s = session('(;SZ[9]KM[6.5]RU[Chinese];B[cc];W[gg];B[];W[])');
  const q = territoryQuery(s, 't1', end(s));
  assert.deepEqual(q.moves, [['B', 'C7'], ['W', 'G3']]);
  assert.equal(q.includeOwnership, true);
  assert.equal(q.maxVisits, 100);
  assert.equal(q.komi, 6.5);
  assert.deepEqual(q.overrideSettings, { reportAnalysisWinratesAs: 'WHITE' });
  // Not finished: the node itself, its pass included.
  assert.deepEqual(territoryQuery(s, 't2', s.index.line(s.index.root)[3]).moves, [['B', 'C7'], ['W', 'G3'], ['B', 'pass']]);
});

test('the estimate from Black’s side; its words; the dead stones the ownership suggests; the count, and marking dead', () => {
  const ownership = Array(81).fill(-0.9);
  const e = estimate({ id: 't', turnNumber: 0, isDuringSearch: false, ownership, rootInfo: { winrate: 0.6, scoreLead: 4.25, visits: 100, currentPlayer: 'B' } });
  assert.equal(e.blackLead, -4.25);
  assert.equal(e.ownership[0], 0.9);
  assert.equal(estimate({ id: 't', turnNumber: 0, isDuringSearch: false, noResults: true }), null);
  assert.deepEqual([leadWords(3.46), leadWords(-1), leadWords(0.04)], ['Black leads by 3.5 points', 'White leads by 1.0 point', 'Even']);

  // Black C7 alone in White's area: dead. White G3 in it: alive.
  const s = session('(;SZ[9]KM[6.5]RU[Chinese];B[cc];W[gg];B[];W[])');
  const node = end(s);
  const board = s.history(node).board;
  const whiteOwns = Array(81).fill(-1);
  assert.deepEqual(suggestedDead(board, whiteOwns), [{ x: 2, y: 2 }]);
  assert.deepEqual(suggestedDead(board, Array(81).fill(0).map((_, i) => (i === 20 ? 1 : i === 60 ? -1 : 0))), [], 'each stone owned by its colour');

  const none = countGame(s, [], node);
  assert.equal(none.result, 'W+6.5', 'one stone each, the rest no one’s');
  const dead = toggleDead(board, [], { x: 2, y: 2 });
  assert.deepEqual(dead, [{ x: 2, y: 2 }]);
  const all = countGame(s, dead, node);
  assert.equal(all.result, 'W+87.5', 'the board White’s');
  const drawn = countOwnership(board, all);
  assert.deepEqual([drawn[20], drawn[60], drawn[0], drawn.filter((o) => o === -0.5).length], [0, 0, -0.5, 79], 'stones, dead or alive, get no square');
  assert.deepEqual(toggleDead(board, dead, { x: 2, y: 2 }), [], 'chosen again, alive again');
  assert.deepEqual(toggleDead(board, dead, { x: 4, y: 4 }), dead, 'an empty point changes nothing');
  assert.equal(countGame(session('(;SZ[9]RU[Chinese];B[cc];W[gg];B[];W[])'), [], 4).komi, 0, 'no KM: no komi');
});
