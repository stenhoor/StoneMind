// Counting on hand-built positions: area and territory scoring, marked dead stones, komi, the button and the handicap.
// The area count is checked against native KataGo's in count-katago.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '@stonemind/goban';
import { History, count, handicapStones } from '../dist/index.js';

const rules = (more = {}) => ({ ko: 'simple', scoring: 'area', tax: 'none', multiStoneSuicide: false, button: false, whiteHandicapBonus: '0', friendlyPass: false, ...more });
const from = (captures, ...rows) => Board.fromJSON({ width: rows[0].length, height: rows.length, stones: rows.join('\n'), captures });
const at = (x, y) => ({ x, y });
const ok = (r) => {
  assert.ok(r.ok, r.reason);
  return r.history;
};
// Black's three eyes make it pass-alive, so White's stone in one of them comes off without being marked.
const EYES = ['XO.X.', 'XXXXX', '.....', 'OOOOO', '.....'];
// A black stone in White's area, alive until marked dead.
const INVADED = ['.X.O.', '.X.O.', '.X.OX', '.X.O.', '.X.O.'];

test('area scoring: stones and surrounded points; dead stones in pass-alive territory come off unmarked', () => {
  const c = count(History.start(from({ B: 0, W: 0 }, ...EYES), rules()), { komi: 7.5 });
  assert.deepEqual([c.stones, c.territory, c.dead, c.points], [{ B: 7, W: 5 }, { B: 3, W: 5 }, { B: 0, W: 1 }, { B: 10, W: 10 }]);
  assert.deepEqual([c.score, c.result, c.scoring, c.button, c.handicapBonus, c.taxNotApplied], [7.5, 'W+7.5', 'area', 0, 0, false]);
  assert.equal(c.owner.filter((o) => o === undefined).length, 5);
});

test('territory scoring: surrounded points plus prisoners, captured and dead', () => {
  // White has captured two black stones during the game.
  const c = count(History.start(from({ B: 2, W: 0 }, ...EYES), rules({ scoring: 'territory' })), { komi: 6.5 });
  assert.deepEqual([c.territory, c.prisoners, c.points], [{ B: 3, W: 5 }, { B: 1, W: 2 }, { B: 4, W: 7 }]);
  assert.deepEqual([c.score, c.result], [9.5, 'W+9.5']);
});

test('marked dead stones come off; their points join the region round them', () => {
  const h = History.start(from({ B: 0, W: 0 }, ...INVADED), rules());
  const alive = count(h, { komi: 0.5 });
  assert.deepEqual([alive.points, alive.result], [{ B: 11, W: 5 }, 'B+5.5']);
  const dead = count(h, { komi: 0.5, dead: [at(4, 2), at(4, 2)] });
  assert.deepEqual([dead.points, dead.dead, dead.result], [{ B: 10, W: 10 }, { B: 1, W: 0 }, 'W+0.5']);
  assert.equal(count(h, { komi: 0, dead: [at(4, 2)] }).result, 'Draw');
  const territory = count(History.start(h.board, rules({ scoring: 'territory' })), { komi: 0.5, dead: [at(4, 2)] });
  assert.deepEqual([territory.points, territory.prisoners, territory.result], [{ B: 5, W: 6 }, { B: 0, W: 1 }, 'W+1.5']);
  assert.throws(() => count(h, { komi: 0, dead: [at(0, 0)] }), RangeError);
});

test('the button: half a point to whoever took it, or to the player to move', () => {
  const r = rules({ button: true });
  const start = History.start(Board.empty(5), r);
  assert.equal(count(start, { komi: 0 }).button, -0.5);
  const one = ok(start.play(at(2, 2)));
  assert.equal(count(one, { komi: 0 }).button, 0.5);
  // White takes the button; Black and White pass to end the game.
  const end = ok(ok(ok(one.play('pass')).play('pass')).play('pass'));
  assert.deepEqual([end.button, end.end, count(end, { komi: 0 }).button], ['W', 'passes', 0.5]);
  assert.equal(count(start, { komi: 0 }).taxNotApplied, false);
  assert.equal(count(History.start(Board.empty(5), rules({ tax: 'seki' })), { komi: 0 }).taxNotApplied, true);
});

test('the handicap: stones set up, or Black\'s moves in a row, counted from where the line started afresh', () => {
  const three = Board.empty(9).setup({ AB: [at(2, 2), at(6, 6), at(2, 6)] }).board;
  // Set up with White to move, as in a handicap game.
  const setup = ok(History.start(three, rules(), 'W').play(at(4, 4)));
  assert.equal(handicapStones(setup), 3);
  const bonus = (whiteHandicapBonus) => count(History.start(three, rules({ whiteHandicapBonus }), 'W'), { komi: 0.5 }).handicapBonus;
  assert.deepEqual([bonus('0'), bonus('N'), bonus('N-1')], [0, 3, 2]);
  // Free placement: Black plays three moves, with a white pass between two of them, then White plays.
  let h = History.start(Board.empty(9), rules());
  h = ok(h.play(at(2, 2)));
  h = ok(h.playTolerant(at(6, 6), 'B'));
  h = ok(h.play('pass'));
  h = ok(h.play(at(2, 6)));
  h = ok(h.play(at(4, 4)));
  h = ok(h.play(at(6, 2)));
  assert.equal(handicapStones(h), 3);
  // One black stone, or a white stone at the start, is no handicap.
  assert.equal(handicapStones(ok(ok(History.start(Board.empty(9), rules()).play(at(2, 2))).play(at(4, 4)))), 0);
  const mixed = Board.empty(9).setup({ AB: [at(2, 2), at(6, 6)], AW: [at(4, 4)] }).board;
  assert.equal(handicapStones(History.start(mixed, rules())), 0);
  // Setup during the game starts afresh, so the handicap is counted from there.
  const later = ok(setup.play(at(0, 0))).setup({ AB: [at(8, 8)] }).history;
  assert.equal(handicapStones(later), 0);
});
