// The game session on its built module, with the SGF kit's sample files: navigation, positions (each checked against
// the history kit's readSgfLine along the same path), edits and their events, JSON, and a new tree for the session.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { readSgfLine } from '@stonemind/history';
import { namedRuleSet } from '@stonemind/rules';
import { decodeSgf, parseSgf, writeSgf } from '@stonemind/sgf';
import { GameSession } from '../dist/index.js';

const samples = join(dirname(createRequire(import.meta.url).resolve('@stonemind/sgf')), '..', 'test', 'fixtures');
const sample = (file) => parseSgf(decodeSgf(readFileSync(join(samples, file))).text).trees[0];
const tree = (sgf) => parseSgf(sgf).trees[0];
const japanese = namedRuleSet('japanese').rules;

/** The events a session fires while `act` runs, in order. */
function events(session, act) {
  const seen = [];
  const names = ['current', 'tree', 'edited', 'hold'];
  const on = (e) => seen.push(e.type);
  for (const n of names) session.addEventListener(n, on);
  const result = act();
  for (const n of names) session.removeEventListener(n, on);
  return { seen, result };
}

test('positions: every node of samples with variations and setup matches readSgfLine along its path', () => {
  for (const file of ['ff4_ex.sgf', 'ogs-chinese-60000028.sgf', 'kgs.sgf']) {
    const root = sample(file);
    const s = new GameSession(root);
    const { index } = s;
    // In a shuffled order, so nodes are read from different nodes already read.
    const ids = [...Array(index.size).keys()].sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101));
    for (const id of ids) {
      const path = index.path(id).map((n) => index.node(n));
      const line = readSgfLine(path, s.rules);
      const h = s.history(id);
      assert.equal(h.board.toString(), line.histories.at(-1).board.toString(), `${file} node ${id}`);
      assert.equal(h.moveNumber, line.histories.at(-1).moveNumber);
      assert.equal(h.toPlay, line.histories.at(-1).toPlay);
      assert.deepEqual(s.warnings(id), line.warnings, `${file} node ${id}`);
    }
  }
});

test('rules: the root’s RU, or Japanese, said to be assumed, when it isn’t known; the size from SZ', () => {
  const chinese = new GameSession(sample('ogs-chinese-60000028.sgf'));
  assert.equal(chinese.assumedRules, false);
  assert.equal(chinese.rules.scoring, 'area');
  const unknown = new GameSession(tree('(;SZ[9]RU[moon];B[cc])'));
  assert.equal(unknown.assumedRules, true);
  assert.deepEqual(unknown.rules, japanese);
  assert.deepEqual(unknown.size, { width: 9, height: 9 });
  assert.deepEqual(new GameSession(tree('(;SZ[7:5])')).size, { width: 7, height: 5 });
});

test('navigation: forward, back, start, end, variations, any node; `current` only when the node shown changes', () => {
  const s = new GameSession(sample('ff4_ex.sgf'));
  const { index } = s;
  assert.equal(s.current, index.root);
  assert.equal(s.back(), false);
  const line = index.line();
  for (const id of line.slice(1)) {
    assert.deepEqual(events(s, () => s.forward()), { seen: ['current'], result: true });
    assert.equal(s.current, id);
  }
  assert.equal(s.forward(), false);
  assert.equal(s.back(), true);
  assert.equal(s.current, line.at(-2));
  assert.equal(s.toStart(), true);
  assert.deepEqual(events(s, () => s.toStart()), { seen: [], result: false });
  // The root's first child has variations: the next, the one after, and back.
  s.forward();
  const first = s.current;
  const siblings = index.variations(first);
  assert.ok(siblings.length > 2);
  assert.equal(s.variation(-1), false);
  assert.equal(s.variation(), true);
  assert.equal(s.current, siblings[1]);
  assert.equal(s.variation(-1), true);
  assert.equal(s.current, first);
  // The end of the line through a variation.
  s.go(siblings[1]);
  s.toEnd();
  assert.equal(s.current, index.lineEnd(siblings[1]));
  assert.throws(() => s.go(index.size), RangeError);
});

test('the move a node played, and its comment', () => {
  const s = new GameSession(tree('(;SZ[9]AB[aa]C[Setup \\] here];B[cc]C[First];W[];AW[ee])'));
  assert.equal(s.move(0), undefined);
  assert.equal(s.comment(0), 'Setup ] here');
  assert.deepEqual(s.move(1), { color: 'B', move: { x: 2, y: 2 } });
  assert.equal(s.comment(1), 'First');
  assert.deepEqual(s.move(2), { color: 'W', move: 'pass' });
  assert.equal(s.comment(2), '');
  assert.equal(s.move(3), undefined);
});

test('playing: the child with the move is shown; a new move adds a variation; the rules refuse an illegal one', () => {
  const s = new GameSession(tree('(;SZ[9];B[cc](;W[dd])(;W[ee]))'));
  s.forward();
  // White's move at ee is already there: shown, nothing added.
  assert.deepEqual(events(s, () => s.play({ x: 4, y: 4 })), { seen: ['current'], result: { ok: true, added: false } });
  assert.equal(s.current, 3);
  assert.equal(s.edited, false);
  s.back();
  // A new move: the third variation, shown, and the tree edited.
  assert.deepEqual(events(s, () => s.play({ x: 5, y: 5 })), { seen: ['tree', 'current', 'edited'], result: { ok: true, added: true } });
  assert.equal(s.edited, true);
  assert.deepEqual(s.index.route(s.current), [0, 2]);
  assert.deepEqual(s.move(), { color: 'W', move: { x: 5, y: 5 } });
  assert.equal(s.history().board.at({ x: 5, y: 5 }), 'W');
  // A move on a stone is refused, with nothing changed; a pass is a move.
  assert.deepEqual(events(s, () => s.play({ x: 2, y: 2 })), { seen: [], result: { ok: false, reason: 'occupied' } });
  assert.deepEqual(s.play('pass'), { ok: true, added: true });
  assert.deepEqual(s.move(), { color: 'B', move: 'pass' });
  // Playing at the end of a line continues it, not a variation.
  assert.equal(s.index.variations(s.current).length, 1);
  assert.equal(writeSgf([s.root]), '(;SZ[9]\n;B[cc]\n(;W[dd])\n(;W[ee])\n(;W[ff]\n;B[]))\n');
});

test('playing at another node: the node shown stays; `first` puts the new node first; childWith finds a move', () => {
  const s = new GameSession(tree('(;SZ[9];B[cc](;W[dd]))'));
  s.forward();
  const at = s.current;
  s.back();
  assert.deepEqual(events(s, () => s.play({ x: 5, y: 5 }, { at, first: true })), { seen: ['tree', 'edited'], result: { ok: true, added: true } });
  assert.equal(s.current, 0);
  assert.equal(writeSgf([s.root]), '(;SZ[9]\n;B[cc]\n(;W[ff])\n(;W[dd]))\n');
  assert.equal(s.childWith('W', { x: 5, y: 5 }, at), s.index.children(at)[0]);
  assert.equal(s.childWith('W', { x: 3, y: 3 }, at), s.index.children(at)[1]);
  assert.equal(s.childWith('B', { x: 3, y: 3 }, at), undefined);
  // A move already there, played elsewhere: nothing changes.
  assert.deepEqual(events(s, () => s.play({ x: 3, y: 3 }, { at })), { seen: [], result: { ok: true, added: false } });
});

test('a comment: set and removed, escaped as SGF holds it; the node shown stays; positions already read are kept', () => {
  const s = new GameSession(sample('kgs.sgf'));
  s.toEnd();
  const end = s.current;
  const before = s.history();
  assert.deepEqual(events(s, () => s.setComment('Q11 is the vital point]\\')), { seen: ['tree', 'edited'], result: true });
  assert.equal(s.current, end);
  assert.equal(s.comment(), 'Q11 is the vital point]\\');
  assert.equal(s.history(), before, 'the same position, not read again');
  assert.match(writeSgf([s.root]), /C\[Q11 is the vital point\\\]\\\\\]/);
  assert.deepEqual(events(s, () => s.setComment('Q11 is the vital point]\\')), { seen: [], result: false });
  assert.equal(s.setComment(''), true);
  assert.equal(s.comment(), '');
  assert.equal(s.node.properties.some((p) => p.id === 'C'), false);
});

test('a property a position depends on: every position is read again', () => {
  const s = new GameSession(tree('(;SZ[9];B[cc];W[dd])'));
  s.toEnd();
  assert.equal(s.history().board.at({ x: 0, y: 0 }), undefined);
  assert.equal(s.setProperty(0, 'AB', ['aa']), true);
  assert.equal(s.history().board.at({ x: 0, y: 0 }), 'B');
  assert.equal(s.setProperty(0, 'RU', ['chinese']), true);
  assert.equal(s.rules.scoring, 'area');
});

test('deleting a variation: the node shown goes to its parent if it was inside; the root stays', () => {
  const s = new GameSession(tree('(;SZ[9];B[cc](;W[dd];B[ee])(;W[ff]))'));
  s.go(3);
  assert.deepEqual(events(s, () => s.deleteVariation(2)), { seen: ['tree', 'current', 'edited'], result: true });
  assert.deepEqual(s.index.route(s.current), [0]);
  assert.equal(writeSgf([s.root]), '(;SZ[9]\n;B[cc]\n;W[ff])\n');
  // Outside the node shown: it stays.
  s.toEnd();
  assert.deepEqual(events(s, () => s.deleteVariation(s.current)).seen, ['tree', 'current']);
  s.forward();
  assert.equal(s.deleteVariation(0), false);
});

test('making a line the main line: each node on its path first among its siblings; the same node shown', () => {
  const s = new GameSession(tree('(;SZ[9](;B[aa])(;B[cc](;W[dd])(;W[ee];B[ff])))'));
  s.go(5);
  assert.equal(s.comment(), '');
  assert.deepEqual(s.index.route(s.current), [1, 1, 0]);
  const shown = s.history().board.toString();
  assert.deepEqual(events(s, () => s.makeMainLine(s.current)), { seen: ['tree', 'edited'], result: true });
  assert.deepEqual(s.index.route(s.current), [0, 0, 0]);
  assert.equal(s.index.onMainLine(s.current), true);
  assert.equal(s.history().board.toString(), shown);
  assert.equal(writeSgf([s.root]), '(;SZ[9]\n(;B[cc]\n(;W[ee]\n;B[ff])\n(;W[dd]))\n(;B[aa]))\n');
  assert.equal(s.makeMainLine(s.current), false);
});

test('JSON: the tree, the node shown and unsaved edits read back; what can’t be read says why', () => {
  const s = new GameSession(sample('ff4_ex.sgf'));
  s.forward();
  s.variation();
  s.toEnd();
  s.setComment('Mine');
  const saved = JSON.parse(JSON.stringify(s));
  assert.equal(saved.edited, true);
  const back = GameSession.restore(saved);
  assert.equal(writeSgf([back.root]), writeSgf([s.root]));
  assert.deepEqual(back.index.route(back.current), s.index.route(s.current));
  assert.equal(back.comment(), 'Mine');
  assert.equal(back.edited, true);
  back.markSaved();
  assert.equal(back.edited, false);
  assert.throws(() => GameSession.restore(null), /an object/);
  assert.throws(() => GameSession.restore({ sgf: 1, route: [] }), /SGF text/);
  assert.throws(() => GameSession.restore({ sgf: '(;)', route: [-1] }), /route/);
  assert.throws(() => GameSession.restore({ sgf: 'no game', route: [] }), /can’t be read: An SGF file starts with/);
  // A route the tree doesn't have: the root.
  assert.equal(GameSession.restore({ sgf: '(;SZ[9];B[cc])', route: [3], edited: false }).current, 0);
});

test('a new tree: the node shown follows its route, or the end of its line if it was there', () => {
  const s = new GameSession(tree('(;SZ[9];B[cc];W[dd])'));
  s.toEnd();
  assert.deepEqual(events(s, () => s.replace(tree('(;SZ[9];B[cc];W[dd];B[ee])'))).seen, ['tree', 'current']);
  assert.deepEqual(s.index.route(s.current), [0, 0, 0]);
  assert.equal(s.history().board.at({ x: 4, y: 4 }), 'B');
  s.back();
  s.back();
  s.replace(tree('(;SZ[9];B[cc];W[dd];B[ee];W[ff])'));
  assert.deepEqual(s.index.route(s.current), [0]);
  // A shorter tree: as far as the route goes.
  s.toEnd();
  s.back();
  s.replace(tree('(;SZ[9];B[cc])'));
  assert.deepEqual(s.index.route(s.current), [0]);
  assert.equal(s.edited, false);
});

test('a copy kept in step: `adopt` takes the tree, the node shown and unsaved edits, with the events of an edit', () => {
  const a = new GameSession(tree('(;SZ[9];B[cc];W[dd])'));
  const b = new GameSession(tree('(;SZ[9])'));
  // A new tree, shown at its end, with unsaved edits.
  a.toEnd();
  a.setComment('Mine');
  assert.deepEqual(events(b, () => b.adopt(a.toJSON())).seen, ['tree', 'current', 'edited']);
  assert.equal(writeSgf([b.root]), writeSgf([a.root]));
  assert.deepEqual(b.index.route(b.current), [0, 0]);
  assert.equal(b.comment(), 'Mine');
  assert.equal(b.history().board.at({ x: 3, y: 3 }), 'W');
  // The same tree at another node: only `current`, and the positions already read stay.
  const read = b.history(b.index.root);
  a.back();
  assert.deepEqual(events(b, () => b.adopt(a.toJSON())).seen, ['current']);
  assert.deepEqual(b.index.route(b.current), [0]);
  assert.equal(b.history(b.index.root), read);
  // Nothing changed: no events. Saved: only `edited`.
  assert.deepEqual(events(b, () => b.adopt(a.toJSON())).seen, []);
  a.markSaved();
  assert.deepEqual(events(b, () => b.adopt(a.toJSON())).seen, ['edited']);
  // What can't be read changes nothing.
  assert.throws(() => b.adopt({ sgf: 'no game', route: [] }), /can’t be read/);
  assert.deepEqual(b.index.route(b.current), [0]);
  assert.equal(b.comment(b.index.lineEnd(b.current)), 'Mine');
});

test('holding analysis back: `hold` only when it changes', () => {
  const s = new GameSession(tree('(;SZ[9])'));
  assert.equal(s.holdAnalysis, false);
  assert.deepEqual(events(s, () => (s.holdAnalysis = true)).seen, ['hold']);
  assert.deepEqual(events(s, () => (s.holdAnalysis = true)).seen, []);
});

test('speed: a 300-move game read move by move, and a comment on every move', () => {
  let sgf = '(;SZ[19]';
  for (let n = 0; n < 300; n++) sgf += `;${n % 2 ? 'W' : 'B'}[${String.fromCharCode(97 + (n * 7) % 19)}${String.fromCharCode(97 + Math.floor(((n * 7) % 361) / 19))}]`;
  const s = new GameSession(tree(`${sgf})`));
  const t = performance.now();
  while (s.forward()) s.history();
  while (s.back()) s.setComment(`Move ${s.history().moveNumber}`);
  const ms = performance.now() - t;
  assert.equal(s.comment(1), 'Move 1');
  assert.ok(ms < 1000, `${ms.toFixed(0)} ms`);
});
