// Who owns each point when a game is counted as it stands (areaOwners), on hand-built boards. The count it gives is
// checked against native KataGo's in the history kit's counting goldens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, areaOwners } from '../dist/index.js';

const from = (...rows) => Board.fromJSON({ width: rows[0].length, height: rows.length, stones: rows.join('\n'), captures: { B: 0, W: 0 } });
const rules = { multiStoneSuicide: false };
// The owners as rows of text: X for Black, O for White, '.' for no one.
const owners = (board, r = rules) => {
  const o = areaOwners(board, r).map((c) => (c === 'B' ? 'X' : c === 'W' ? 'O' : '.'));
  return Array.from({ length: board.height }, (_, y) => o.slice(y * board.width, (y + 1) * board.width).join(''));
};

test('an empty board is no one\'s', () => {
  assert.deepEqual(owners(Board.empty(3)), ['...', '...', '...']);
});

test('points one colour alone surrounds are its own; points touching both are no one\'s', () => {
  const board = from('.X.O.', '.X.O.', '.X.O.', '.X.O.', '.X.O.');
  assert.deepEqual(owners(board), ['XX.OO', 'XX.OO', 'XX.OO', 'XX.OO', 'XX.OO']);
});

test('a stone inside a pass-alive group\'s eye is the group\'s; a stone in open territory still counts for itself', () => {
  // Black has three eyes, so is pass-alive. White's stone in one of them is dead whatever is played.
  const board = from('XO.X.', 'XXXXX', '.....', 'OOOOO', '.....');
  assert.deepEqual(owners(board), ['XXXXX', 'XXXXX', '.....', 'OOOOO', 'OOOOO']);
  // With one eye, Black isn't pass-alive: White's stone counts for White, and the points around it are no one's.
  const one = from('XO...', 'XXXXX', '.....', 'OOOOO', '.....');
  assert.deepEqual(owners(one), ['XO...', 'XXXXX', '.....', 'OOOOO', 'OOOOO']);
  // A black stone in White's open area counts for Black, and spoils White's territory, until a player marks it dead.
  const invaded = from('.X.O.', '.X.O.', '.X.OX', '.X.O.', '.X.O.');
  assert.deepEqual(owners(invaded), ['XX.O.', 'XX.O.', 'XX.OX', 'XX.O.', 'XX.O.']);
});
