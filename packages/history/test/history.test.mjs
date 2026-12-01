// The history on hand-built lines: turns, lines and parents, the button, starting afresh, moves after the end, reading
// an SGF line, and speed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Board } from '@stonemind/goban';
import { decodeSgf, parseSgf } from '@stonemind/sgf';
import { History, readSgfLine, readSgfNode, sgfStart } from '../dist/index.js';

const rules = (ko, more = {}) => ({ ko, scoring: 'area', tax: 'none', multiStoneSuicide: false, button: false, whiteHandicapBonus: '0', friendlyPass: false, ...more });
const at = (x, y) => ({ x, y });
const ok = (r) => {
  assert.ok(r.ok, r.reason);
  return r.history;
};

test('turns alternate; a move out of turn is refused; each history keeps its line', () => {
  const start = History.start(Board.empty(9), rules('simple'));
  assert.equal(start.toPlay, 'B');
  assert.equal(start.legality(at(4, 4), 'W'), 'turn');
  assert.equal(start.play('pass', 'W').reason, 'turn');
  const one = ok(start.play(at(4, 4)));
  const two = ok(one.play(at(2, 2)));
  assert.deepEqual([two.toPlay, two.moveNumber, two.played], ['B', 2, { color: 'W', move: at(2, 2) }]);
  assert.deepEqual(two.line(), [start, one, two]);
  // Two lines from one history share it, and neither changes it.
  const other = ok(one.play(at(6, 6)));
  assert.equal(other.parent, one);
  assert.equal(one.board.at(at(2, 2)), undefined);
  assert.equal(start.board.at(at(4, 4)), undefined);
  // The ko point comes from the board.
  assert.equal(start.legality(at(9, 9)), 'off-board');
});

test('two passes in a row end the game; a move in between resets the count', () => {
  let h = History.start(Board.empty(5), rules('positional'));
  h = ok(h.play('pass'));
  assert.deepEqual([h.passes, h.end], [1, undefined]);
  h = ok(h.play(at(2, 2)));
  assert.equal(h.passes, 0);
  h = ok(ok(h.play('pass')).play('pass'));
  assert.deepEqual([h.passes, h.end], [2, 'passes']);
  // A move after the end carries the game on, as in KataGo.
  h = ok(h.play(at(1, 1)));
  assert.deepEqual([h.passes, h.end], [0, undefined]);
  // Territory scoring ends at two passes too.
  const t = ok(ok(History.start(Board.empty(5), rules('simple', { scoring: 'territory' })).play('pass')).play('pass'));
  assert.equal(t.end, 'passes');
});

test('the button: the first pass takes it and doesn\'t count towards the end', () => {
  let h = History.start(Board.empty(5), rules('situational', { button: true }));
  h = ok(h.play(at(2, 2)));
  h = ok(h.play('pass'));
  assert.deepEqual([h.button, h.passes, h.end], ['W', 0, undefined]);
  h = ok(ok(h.play('pass')).play('pass'));
  assert.deepEqual([h.button, h.passes, h.end], ['W', 2, 'passes']);
});

test('setup, a change of turn, and a move out of turn start the history afresh', () => {
  let h = History.start(Board.empty(5), rules('simple', { button: true }));
  h = ok(h.play('pass'));
  assert.equal(h.button, 'B');
  // Setup: the stones placed, the turn given, the button back in play; the line goes on through it.
  const placed = h.setup({ AB: [at(0, 0)], AW: [at(1, 0), at(0, 1)] }, 'B');
  assert.deepEqual(placed.removed, [at(0, 0)]);
  const s = placed.history;
  assert.deepEqual([s.toPlay, s.button, s.passes, s.played, s.parent, s.moveNumber], ['B', undefined, 0, undefined, h, 1]);
  // A move out of turn: refused by play, played tolerantly with the history started afresh.
  const a = ok(s.play(at(2, 2)));
  assert.equal(a.play(at(3, 3), 'B').reason, 'turn');
  const b = ok(a.playTolerant(at(3, 3), 'B'));
  assert.deepEqual([b.toPlay, b.parent, b.moveNumber, b.button], ['W', a, 3, undefined]);
  // Tolerant play allows what the rules forbid on the board, but not an occupied point.
  assert.equal(b.playTolerant(at(3, 3)).reason, 'occupied');
  // After the button and a pass, a pass out of turn starts afresh: it takes the button again, and doesn't end the game.
  const k = ok(ok(History.start(Board.empty(5), rules('positional', { button: true })).play('pass')).play('pass'));
  assert.deepEqual([k.toPlay, k.button, k.passes], ['B', 'B', 1]);
  const w = ok(k.playTolerant('pass', 'W'));
  assert.deepEqual([w.toPlay, w.button, w.passes, w.end], ['B', 'W', 0, undefined]);
});

// The SGF kit's samples, through readSgfLine: the last position of each main line must be the one KataGo reached.
const samples = join(dirname(createRequire(import.meta.url).resolve('@stonemind/sgf')), '..', 'test', 'fixtures');
const goldens = JSON.parse(readFileSync(new URL('./goldens/katago-history.json', import.meta.url), 'utf8'));
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

test('reading the samples\' main lines gives the positions KataGo reached', () => {
  const files = [...new Set(goldens.games.filter((g) => g.name.endsWith('.sgf') && g.name !== 'ff4_ex.sgf').map((g) => g.name))];
  assert.equal(files.length, 9);
  for (const file of files) {
    const [root] = parseSgf(decodeSgf(readFileSync(join(samples, file))).text).trees;
    const path = [];
    for (let n = root; n; n = n.children[0]) path.push(n);
    const { histories, warnings } = readSgfLine(path, rules('simple'));
    assert.equal(histories.length, path.length);
    assert.deepEqual(warnings, [], file);
    const golden = goldens.games.find((g) => g.name === file);
    // The goldens stop at any setup after the root; compare where they stop (setup doesn't count as a move).
    const moves = golden.moves.length;
    const h = histories.find((x) => x.moveNumber === moves);
    assert.equal(`${fnv(h.board.toString())}`, golden.positions[moves].split(' ')[0], file);
  }
});

test('reading a broken line: what can\'t be read or played is left out, with a warning', () => {
  // Nodes: 0 the root; 1 B; 2 W on B's stone; 3 B off the board; 4 W passes; 5 setup, White to play; 6 W; 7 setup that
  // leaves black's corner stone without a liberty, then B.
  const [root] = parseSgf('(;SZ[5];B[cc];W[cc];B[zz];W[];PL[W]AB[aa];W[bb];AW[ab][ba]B[ca])').trees;
  const path = [];
  for (let n = root; n; n = n.children[0]) path.push(n);
  const { histories, warnings } = readSgfLine(path, rules('simple'));
  assert.deepEqual(warnings, ['node 2: W[cc] can\'t be played (occupied); left out', 'node 3: B[zz] isn\'t a move', 'node 7: setup left 1 stones without a liberty; removed']);
  assert.equal(histories.length, 8);
  assert.equal(histories[5].toPlay, 'W');
  assert.equal(histories[6].toPlay, 'B');
  assert.equal(histories[7].board.toString().split('\n')[0], '.OX..');
  assert.equal(histories[7].moveNumber, 4);
  assert.deepEqual(readSgfLine([parseSgf('(;SZ[x])').trees[0]], rules('simple')).warnings, ['SZ[x] can\'t be read; read as 19×19']);
});

test('a record a node at a time: sgfStart, then readSgfNode from each parent, as readSgfLine reads the path', () => {
  const root = parseSgf('(;SZ[5]AB[aa];W[ab];B[zz];W[bb](;B[cc])(;AW[dd]PL[W]))').trees[0];
  const start = sgfStart(root, rules('simple'));
  assert.deepEqual(start.warnings, []);
  assert.equal(start.history.board.toString(), Board.empty(5).toString());
  const r = readSgfNode(root, start.history);
  const w = readSgfNode(root.children[0], r.history);
  const bad = readSgfNode(root.children[0].children[0], w.history, 'there');
  assert.deepEqual(bad.warnings, ['there: B[zz] isn\'t a move']);
  const ww = readSgfNode(root.children[0].children[0].children[0], bad.history);
  for (const [i, end] of root.children[0].children[0].children[0].children.entries()) {
    const read = readSgfNode(end, ww.history);
    const path = [root, root.children[0], root.children[0].children[0], root.children[0].children[0].children[0], end];
    assert.equal(read.history.board.toString(), readSgfLine(path, rules('simple')).histories.at(-1).board.toString(), `variation ${i}`);
  }
  assert.deepEqual(sgfStart(parseSgf('(;SZ[x])').trees[0], rules('simple')).warnings, ['SZ[x] can\'t be read; read as 19×19']);
});

test('speed: every point\'s legality at every position of a 300-move game, under positional superko', () => {
  let seed = 11;
  const rand = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  let h = History.start(Board.empty(19), rules('positional'));
  for (let i = 0; i < 300; ) {
    const r = h.play(at(Math.floor(rand() * 19), Math.floor(rand() * 19)));
    if (r.ok) {
      h = r.history;
      i++;
    }
  }
  const start = performance.now();
  let checks = 0;
  for (const x of h.line()) {
    for (let p = 0; p < 361; p++) {
      x.legality(at(p % 19, Math.floor(p / 19)));
      checks++;
    }
  }
  const perPosition = (performance.now() - start) / 301;
  console.log(`# ${checks} checks, ${perPosition.toFixed(2)} ms a position`);
  assert.ok(perPosition < 20, `${perPosition} ms a position`);
});
