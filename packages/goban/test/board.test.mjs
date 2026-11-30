// The board on hand-built positions: sizes, captures, the ko point, suicide, setup, and its JSON form.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, MAX_SIZE } from '../dist/index.js';
import { NAMED_RULE_SETS } from '@stonemind/rules';

const NO = { multiStoneSuicide: false };
const YES = { multiStoneSuicide: true };
// A board from rows of `.`, `X` and `O`, top first.
const from = (...rows) => Board.fromJSON({ width: rows[0].length, height: rows.length, stones: rows.join('\n'), captures: { B: 0, W: 0 } });
const at = (x, y) => ({ x, y });
const ok = (r) => {
  assert.ok(r.ok, r.reason);
  return r;
};

test('sizes: 1 to 52 a side, square or not', () => {
  assert.equal(Board.empty(19).toString(), Array(19).fill('.'.repeat(19)).join('\n'));
  const r = Board.empty(7, 3);
  assert.deepEqual([r.width, r.height], [7, 3]);
  assert.equal(Board.empty(MAX_SIZE).width, 52);
  for (const n of [0, 53, 1.5, NaN]) assert.throws(() => Board.empty(n), RangeError);
  assert.throws(() => Board.empty(5, 0), RangeError);
});

test('a 1×1 board: every move is a single stone\'s suicide', () => {
  const b = Board.empty(1);
  assert.equal(b.legality('B', at(0, 0), NO), 'suicide');
  assert.equal(b.legality('B', at(0, 0), YES), 'suicide');
  assert.equal(b.playTolerant('B', at(0, 0)).reason, 'suicide');
  assert.ok(b.play('B', 'pass', NO).ok);
});

test('off the board and occupied points are refused', () => {
  const b = from('X..', '...', '...');
  for (const p of [at(-1, 0), at(3, 0), at(0, 3), at(0.5, 1)]) assert.equal(b.legality('W', p, NO), 'off-board');
  assert.equal(b.legality('W', at(0, 0), NO), 'occupied');
  assert.equal(b.playTolerant('W', at(0, 0)).reason, 'occupied');
  assert.equal(b.at(at(9, 9)), undefined);
});

test('a capture removes the group and counts it; the board played on is unchanged', () => {
  const b = from(
    '.XO..',
    'XO...',
    '.XO..',
    '.....',
  );
  const r = ok(b.play('B', at(2, 1), NO));
  assert.deepEqual(r.captured, [at(1, 1)]);
  assert.deepEqual(r.board.captures, { B: 0, W: 1 });
  assert.equal(r.board.at(at(1, 1)), undefined);
  assert.equal(b.at(at(1, 1)), 'W');
  assert.deepEqual(b.captures, { B: 0, W: 0 });
});

test('the ko point: a single stone takes a single stone and has that point as its one liberty', () => {
  const b = from(
    '.XO.',
    'XO.O',
    '.XO.',
    '....',
  );
  const take = ok(b.play('B', at(2, 1), NO));
  assert.deepEqual(take.captured, [at(1, 1)]);
  assert.deepEqual(take.board.ko, at(1, 1));
  assert.equal(take.board.legality('W', at(1, 1), NO), 'ko');
  // The ko point binds either colour, as KataGo's does; tolerant play ignores it.
  assert.equal(take.board.legality('B', at(1, 1), NO), 'ko');
  const back = ok(take.board.playTolerant('W', at(1, 1)));
  assert.deepEqual(back.captured, [at(2, 1)]);
  assert.deepEqual(back.board.ko, at(2, 1));
  // A move elsewhere, or a pass, clears it.
  assert.equal(ok(take.board.play('W', at(3, 3), NO)).board.ko, undefined);
  assert.equal(ok(take.board.play('W', 'pass', NO)).board.ko, undefined);
  assert.deepEqual(take.board.toJSON().ko, at(1, 1));
});

test('no ko point when the taking stone keeps two liberties, or two stones are taken', () => {
  // Black takes one stone; its stone then has two liberties.
  const two = ok(from(
    '.XO..',
    'XO...',
    '.XO..',
    '.....',
  ).play('B', at(2, 1), NO));
  assert.equal(two.board.ko, undefined);
  // Black takes two stones with one, which is then left with one liberty.
  const pair = ok(from(
    '.XXO.',
    'XOO.O',
    '.XXO.',
    '.....',
  ).play('B', at(3, 1), NO));
  assert.deepEqual(pair.captured, [at(1, 1), at(2, 1)]);
  assert.deepEqual(pair.board.group(at(3, 1)).liberties, [at(2, 1)]);
  assert.equal(pair.board.ko, undefined);
  // A stone that takes one and joins its own group.
  const joined = ok(from(
    'XO..',
    '.O..',
    '....',
  ).play('W', at(0, 1), NO));
  assert.deepEqual(joined.captured, [at(0, 0)]);
  assert.equal(joined.board.ko, undefined);
});

test('a single stone\'s suicide is always illegal; a group\'s follows the rules', () => {
  const b = from(
    '.O..',
    'O...',
    '....',
    '....',
  );
  assert.equal(b.legality('B', at(0, 0), NO), 'suicide');
  assert.equal(b.legality('B', at(0, 0), YES), 'suicide');
  const g = from(
    'X.O.',
    'OO..',
    '....',
    '....',
  );
  assert.equal(g.legality('B', at(1, 0), NO), 'suicide');
  const r = ok(g.play('B', at(1, 0), YES));
  assert.deepEqual(r.suicided, [at(0, 0), at(1, 0)]);
  assert.deepEqual(r.captured, []);
  assert.deepEqual(r.board.captures, { B: 2, W: 0 });
  assert.equal(r.board.toString().split('\n')[0], '..O.');
  // Tolerant play allows a group's suicide whatever the rules.
  assert.deepEqual(ok(g.playTolerant('B', at(1, 0))).suicided.length, 2);
  // Filling its own last liberty while taking stones isn't suicide.
  const take = from(
    'XO.O',
    'OO..',
    '....',
    '....',
  );
  assert.equal(take.legality('W', at(2, 0), NO), undefined);
});

test('the rules kit\'s named rule sets: a group\'s suicide as each allows', () => {
  const g = from('X.O.', 'OO..', '....', '....');
  const allowed = NAMED_RULE_SETS.filter((n) => g.legality('B', at(1, 0), n.rules) === undefined).map((n) => n.id);
  assert.deepEqual(allowed, NAMED_RULE_SETS.filter((n) => n.rules.multiStoneSuicide).map((n) => n.id));
  assert.ok(allowed.length > 0 && allowed.length < NAMED_RULE_SETS.length);
});

test('setup: AE, then AB and AW, then groups without a liberty removed all at once', () => {
  const b = Board.empty(3).setup({ AB: [at(0, 0), at(1, 1)], AW: [at(2, 2), at(1, 1)] }).board;
  assert.equal(b.toString(), 'X..\n.O.\n..O');
  const cleared = b.setup({ AE: [at(0, 0)] }).board;
  assert.equal(cleared.at(at(0, 0)), undefined);
  // Two touching groups with no liberties: both go.
  const both = Board.empty(2).setup({ AB: [at(0, 0), at(0, 1)], AW: [at(1, 0), at(1, 1)] });
  assert.equal(both.board.toString(), '..\n..');
  assert.deepEqual(both.removed, [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]);
  // Setup clears the ko point, and its removals don't count as captures.
  const ko = ok(from('.XO.', 'XO.O', '.XO.', '....').play('B', at(2, 1), NO)).board;
  const after = ko.setup({ AB: [at(3, 3)] }).board;
  assert.equal(after.ko, undefined);
  assert.deepEqual(after.captures, ko.captures);
  assert.throws(() => b.setup({ AB: [at(3, 0)] }), RangeError);
});

test('a group: its stones and liberties', () => {
  const b = from(
    'XX.',
    'X.O',
    '...',
  );
  assert.deepEqual(b.group(at(1, 0)), { stones: [at(0, 0), at(1, 0), at(0, 1)], liberties: [at(2, 0), at(1, 1), at(0, 2)] });
  assert.equal(b.group(at(1, 1)), undefined);
});

test('the stones\' hash: equal stones, equal hash, whatever the ko point and captures', () => {
  const ko = ok(from('.XO.', 'XO.O', '.XO.', '....').play('B', at(2, 1), NO)).board;
  const same = from('.XO.', 'X.XO', '.XO.', '....');
  assert.equal(ko.hash, same.hash);
  assert.ok(ko.sameStones(same));
  assert.ok(!ko.equals(same));
  assert.equal(ko.withoutKo().ko, undefined);
  assert.ok(ko.withoutKo().sameStones(ko));
  assert.equal(same.withoutKo(), same);
  assert.notEqual(Board.empty(9).hash, Board.empty(9).setup({ AB: [at(4, 4)] }).board.hash);
  // Same stones on boards of different shapes differ.
  assert.ok(!Board.empty(2, 3).sameStones(Board.empty(3, 2)));
  assert.notEqual(Board.empty(2, 3).hash, Board.empty(3, 2).hash);
});

test('JSON: a board round-trips, and bad data is refused', () => {
  const b = ok(from('.XO.', 'XO.O', '.XO.', '....').play('B', at(2, 1), NO)).board;
  const json = JSON.parse(JSON.stringify(b));
  assert.deepEqual(json, { width: 4, height: 4, stones: '.XO.\nX.XO\n.XO.\n....', captures: { B: 0, W: 1 }, ko: at(1, 1) });
  assert.ok(Board.fromJSON(json).equals(b));
  assert.ok(!Board.fromJSON({ ...json, ko: undefined }).equals(b));
  assert.throws(() => Board.fromJSON({ ...json, stones: '....' }), /size/);
  assert.throws(() => Board.fromJSON({ ...json, stones: json.stones.replace('X', 'B') }), /isn't a stone/);
  assert.throws(() => Board.fromJSON({ ...json, ko: at(4, 0) }), RangeError);
});

test('speed: 40 games of 300 random tries on 19×19', () => {
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const start = performance.now();
  let moves = 0;
  for (let game = 0; game < 40; game++) {
    let b = Board.empty(19);
    let color = 'B';
    for (let i = 0; i < 300; i++) {
      const r = b.play(color, at(Math.floor(rand() * 19), Math.floor(rand() * 19)), NO);
      if (!r.ok) continue;
      b = r.board;
      color = color === 'B' ? 'W' : 'B';
      moves++;
    }
  }
  const perMove = (performance.now() - start) / moves;
  console.log(`# ${moves} moves, ${(perMove * 1000).toFixed(1)} µs a move`);
  // A loose bound, far above what's measured, so only a gross slowdown fails.
  assert.ok(perMove < 0.5, `${perMove} ms a move`);
});
