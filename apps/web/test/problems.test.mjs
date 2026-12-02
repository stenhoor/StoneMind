// What the problem panel says (src/problems/words.ts), on the built module (Milestone 6, step 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byPath, placeText, setName, stateText, toPlayText, tryText } from '../dist/js/problems/words.js';

test('the set\'s name, who plays, and where the problem is', () => {
  assert.equal(setName('/Tsumego/corner.sgf'), 'corner');
  assert.equal(setName('/Tsumego'), 'Tsumego');
  assert.equal(setName('/'), 'Files');
  assert.equal(toPlayText({ toPlay: 'W' }), 'White to play.');
  assert.equal(toPlayText({}), 'The file doesn’t say who plays first: Black does.');
  assert.equal(placeText(2, 12, '/Tsumego/b.sgf'), 'Problem 3 of 12 · b.sgf');
  assert.equal(placeText(0, 1, null), 'Problem 1 of 1');
});

test('a state says nothing of right or wrong while a line goes on', () => {
  assert.equal(stateText({ status: 'solving', offFile: false }), 'Your move.');
  assert.equal(stateText({ status: 'solved', offFile: false }), 'Solved.');
  assert.equal(stateText({ status: 'failed', offFile: false }), 'Wrong.');
  assert.equal(stateText({ status: 'failed', offFile: true }), 'Wrong: the file has no answer for this move.');
  assert.equal(stateText({ status: 'free', offFile: false }), 'Play as you like: nothing is judged.');
});

test('a try in the log: its outcome, a hint, and its moves by name', () => {
  const moves = [{ colour: 'B', at: { x: 3, y: 3 } }, { colour: 'W', at: 'pass' }];
  assert.equal(tryText({ moves, outcome: 'failed', hint: true }, 19), 'Wrong, with a hint: Black D16, White passes');
  assert.equal(tryText({ moves: moves.slice(0, 1), outcome: 'shown', hint: false }, 9), 'Solution shown: Black D6');
});

test('a set\'s files in order of number, not of letters', () => {
  const paths = ['/s/ggg-easy-100.sgf', '/s/ggg-easy-11.sgf', '/s/ggg-easy-02.sgf', '/s/ggg-easy-9.sgf', '/a/1.sgf'];
  assert.deepEqual(paths.sort(byPath), ['/a/1.sgf', '/s/ggg-easy-02.sgf', '/s/ggg-easy-9.sgf', '/s/ggg-easy-11.sgf', '/s/ggg-easy-100.sgf']);
});
