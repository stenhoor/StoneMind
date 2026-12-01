// Review's record (src/review/record.ts), on the built module: the workspace's name, what the game panel says about the
// node shown, and the file's text when the game is saved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '@stonemind/session';
import { decodeSgf, parseSgf, writeSgf } from '@stonemind/sgf';
import { infoRows, nodeText, reviewName, savedText } from '../dist/js/review/record.js';

const tree = (sgf) => parseSgf(sgf).trees[0];

test('the name: the players, or the file’s name', () => {
  assert.equal(reviewName(tree('(;PB[Lee]PW[Cho])'), '/games/final.sgf'), 'Lee vs Cho');
  assert.equal(reviewName(tree('(;PW[Cho])'), '/final.sgf'), 'Black vs Cho');
  assert.equal(reviewName(tree('(;GM[1])'), '/games/Final Game.SGF'), 'Final Game');
});

test('the node shown: its move, its variations and what follows, the captures; the game information', () => {
  const s = new GameSession(tree('(;SZ[9]PB[Lee]PW[Cho]KM[6.5]RE[B+R];B[cc](;W[dd];B[])(;W[ee])(;W[ff]))'));
  assert.deepEqual(nodeText(s), { move: 'The start', variations: '', captures: 'Captured by Black: 0, by White: 0' });
  s.forward();
  assert.deepEqual(nodeText(s), { move: 'Move 1: Black C7', variations: '3 moves to choose from next', captures: 'Captured by Black: 0, by White: 0' });
  s.forward();
  s.variation();
  assert.deepEqual(nodeText(s).variations, 'Variation 2 of 3');
  s.variation(-1);
  s.forward();
  assert.equal(nodeText(s).move, 'Move 3: Black passes');
  assert.deepEqual(infoRows(s.root), [['Black', 'Lee'], ['White', 'Cho'], ['Result', 'B+R'], ['Komi', '6.5']]);
});

test('saving: the reviewed game in place of the file’s first, the others kept; a character set named is UTF-8 then', () => {
  const original = '(;CA[GB2312]GM[1]PB[Lee];B[aa])(;GM[1]PB[Second];B[bb])';
  const edited = tree('(;CA[GB2312]GM[1]PB[Lee];B[aa]C[Mine \\] here])');
  const text = savedText(original, edited);
  assert.equal(text, '(;CA[UTF-8]GM[1]PB[Lee]\n;B[aa]C[Mine \\] here])\n(;GM[1]PB[Second]\n;B[bb])\n');
  // Read back as Files reads it: in UTF-8, the comment whole.
  const back = parseSgf(decodeSgf(new TextEncoder().encode(text)).text).trees;
  assert.equal(back.length, 2);
  assert.equal(writeSgf([back[0]]), writeSgf([{ ...edited, properties: edited.properties.map((p) => (p.id === 'CA' ? { id: 'CA', values: ['UTF-8'] } : p)) }]));
  // A file that is gone is written afresh.
  assert.equal(savedText(null, tree('(;GM[1])')), '(;GM[1])\n');
});
