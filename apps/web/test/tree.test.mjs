// The game tree panel's looks (src/panels/tree.ts), on the built module: each node's number, colour, comment dot and
// name, read from the nodes themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '@stonemind/session';
import { parseSgf } from '@stonemind/sgf';

// The panel's module defines <sm-game-tree>, which needs the DOM; its looks don't. A stand-in for what it touches.
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get: () => undefined, define: () => {} };
const { treeLooks } = await import('../dist/js/panels/tree.js');

test('each node: its move’s number counting moves on its path, its colour, a dot for a comment, and its name', () => {
  const session = new GameSession(parseSgf('(;SZ[9]C[Start note];B[cc](;W[gg]C[Look];B[]AB[aa];W[ee])(;W[dd]))').trees[0]);
  const looks = treeLooks(session);
  assert.deepEqual(looks.map((l) => [l.label, l.tone, l.dot]), [
    ['', 'plain', true],
    ['1', 'dark', false],
    ['2', 'light', true],
    ['3', 'dark', false],
    ['4', 'light', false],
    ['2', 'light', false],
  ]);
  assert.deepEqual(looks.map((l) => l.name), [
    'The start, with a comment',
    'Move 1, Black C7',
    'Move 2, White G3, with a comment',
    'Move 3, Black passes',
    'Move 4, White E5',
    'Move 2, White D6',
  ]);
  // A node with setup alone plays no move.
  const setup = treeLooks(new GameSession(parseSgf('(;SZ[9];B[cc];AW[dd])').trees[0]));
  assert.deepEqual(setup[2], { label: '', tone: 'plain', dot: false, name: 'After move 1, no move' });
});
