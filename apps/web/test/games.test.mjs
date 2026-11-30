// What Files shows for a game (games.ts): the columns, `RU[]` beside its rule set, and the board preview, read from the
// SGF kit's sample files and from small hand-written records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAME_COLUMNS, formatSeconds, readGamePreview, readGameSummary, rulesText, timeText } from '../dist/js/files/games.js';

const sample = (name) => new Uint8Array(readFileSync(new URL(`../../../packages/sgf/test/fixtures/${name}`, import.meta.url)));
const text = (sgf) => new TextEncoder().encode(sgf);
const columns = (bytes) => GAME_COLUMNS.map((c) => c.text(readGameSummary(bytes).info));

test('the columns are the SGF’s own fields, ranks beside the players', () => {
  assert.deepEqual(GAME_COLUMNS.map((c) => c.label), ['Black', 'White', 'Result', 'Date', 'Time', 'Rules', 'Komi', 'Handicap', 'Event', 'Place']);
  assert.deepEqual(columns(sample('ogs-japanese-60000006.sgf')), ['14daniel (2k)', 'Imptoazt (1d)', 'W+T', '2023-12-22', '6m + 5x10 byo-yomi', 'Japanese', '6.5', '', '', 'OGS: https://online-go.com/game/60000006']);
  assert.deepEqual(columns(sample('kgs.sgf')), ['azlan (1d)', 'stakeout (9d)', 'W+Resign', '2018-06-26', '0s + 3x20 byo-yomi', 'Japanese', '0.5', '2', '', 'The KGS Go Server at http://www.gokgs.com/']);
  // A file in another character set (Fox writes GB2312) is read in it.
  assert.deepEqual(columns(sample('fox-1.sgf')).slice(0, 2), ['whatiskale (15级)', '注号用名 (15级)']);
  assert.deepEqual(columns(text('(;GM[1])')), ['', '', '', '', '', '', '', '', '', '']);
});

test('times read as players say them', () => {
  assert.deepEqual([0, 45, 300, 5400, 3661].map(formatSeconds), ['0s', '45s', '5m', '1h 30m', '1h 1m 1s']);
  assert.equal(timeText(readGameSummary(text('(;TM[1800]OT[3x30 byo-yomi])')).info), '30m + 3x30 byo-yomi');
  assert.equal(timeText(readGameSummary(text('(;OT[5x10 byo-yomi])')).info), '5x10 byo-yomi');
});

test('RU[] is shown beside the rule set it maps to, or flagged as unknown', () => {
  const rules = (sgf) => rulesText(readGameSummary(text(sgf)).info);
  assert.deepEqual(rules('(;RU[Japanese])'), { text: 'RU[Japanese]: Japanese', known: true });
  // Chinese depends on where the file comes from: OGS plays it with superko.
  assert.deepEqual(rulesText(readGameSummary(sample('ogs-chinese-60000028.sgf')).info), { text: 'RU[Chinese]: Chinese, with superko as OGS plays it', known: true });
  assert.deepEqual(rules('(;RU[Chinese])'), { text: 'RU[Chinese]: Chinese', known: true });
  assert.deepEqual(rules('(;GM[1])'), { text: 'Not given: The file gives no rules, so Japanese is assumed', known: true });
  assert.deepEqual(rules('(;RU[Moon rules])'), { text: 'RU[Moon rules]: unknown to StoneMind', known: false });
  // KataGo's compact form for a rule set no named one has.
  assert.deepEqual(rules('(;RU[koSIMPLEscoreAREAtaxSEKIsui1])'), { text: 'RU[koSIMPLEscoreAREAtaxSEKIsui1]: KataGo\'s rules string, a rule set of its own', known: true });
});

test('the board preview is the main line’s last position', () => {
  const ogs = readGamePreview(sample('ogs-aga-60000005.sgf'));
  assert.deepEqual([ogs.games, ogs.moves, ogs.board.width, ogs.board.height, ogs.lastMove, ogs.assumedRules, ogs.warnings], [1, 150, 19, 19, { x: 14, y: 7 }, false, []]);
  // A game that ends with a pass has no last stone to mark.
  assert.equal(readGamePreview(sample('ogs-chinese-60000028.sgf')).lastMove, undefined);
  // A collection: the first game is shown, along each node's first child.
  const ff4 = readGamePreview(sample('ff4_ex.sgf'));
  assert.deepEqual([ff4.games, ff4.moves], [2, 13]);
  // Setup stones, a variation, and a rectangular board.
  const small = readGamePreview(text('(;GM[1]SZ[5:3]AB[aa]AW[ee](;B[bb];W[cc])(;B[dd]))'));
  assert.deepEqual([small.board.width, small.board.height, small.moves, small.lastMove], [5, 3, 2, { x: 2, y: 2 }]);
  assert.equal(small.board.toString(), 'X....\n.X...\n..O..');
  // Unknown rules: the line is played under Japanese rules, and the preview says so.
  assert.equal(readGamePreview(text('(;RU[Moon rules];B[aa])')).assumedRules, true);
  assert.throws(() => readGamePreview(text('no game here')));
});
