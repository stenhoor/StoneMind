// A problem being solved (Milestone 6, step 3), on problems written for these tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSgf, readProblems } from '@stonemind/sgf';
import { NO_ANSWER, ProblemSession, problemRegion } from '../dist/index.js';

const read = (text) => readProblems(parseSgf(text).trees)[0];
const pt = (s) => ({ x: s.charCodeAt(0) - 97, y: s.charCodeAt(1) - 97 });
const names = (t) => t.moves.map((m) => `${m.colour}${m.at === 'pass' ? '' : String.fromCharCode(97 + m.at.x, 97 + m.at.y)}`).join(' ');

// Black to live: D4 (dd) is right, with two replies, each answered right; E4 (ed) is too slow; D5 (de) ends with Black's
// own move, and is wrong.
const PROBLEM = `(;GM[1]FF[4]SZ[19]AB[aa][ba]AW[ca][cb]C[Black to live]
(;B[dd](;W[ee];B[ff]C[Correct. Lives.])(;W[ff];B[ee]C[Correct]))
(;B[ed];W[dd]C[Too slow.])
(;B[de];W[dd];B[ee]C[A ko, worse.]))`;

test('the tries start from the problem: its stones, who plays, its goal; and the region it is cropped to', () => {
  const s = new ProblemSession(read(PROBLEM));
  const { tries } = s;
  assert.equal(tries.comment(tries.index.root), 'Black to live');
  assert.equal(tries.history().toPlay, 'B');
  assert.equal(tries.history().board.at(pt('aa')), 'B');
  assert.equal(tries.history().board.at(pt('cb')), 'W');
  assert.deepEqual(s.state(), { status: 'solving', offFile: false });
  assert.equal(s.judged, true);
  // Stones and moves from A19 to F14 (0–5), two points more, taken to the edge at the top and left.
  assert.deepEqual(s.region, { left: 0, top: 0, right: 7, bottom: 7 });
});

test('a right answer: the file replies, and the end of the line is solved, with its comment, and logged', () => {
  const s = new ProblemSession(read(PROBLEM));
  let logged = 0;
  s.addEventListener('log', () => logged++);
  const first = s.play(pt('dd'));
  assert.deepEqual(first, { ok: true, state: { status: 'solving', offFile: false } });
  assert.deepEqual(s.tries.move(), { color: 'W', move: pt('ee') });
  const second = s.play(pt('ff'));
  assert.deepEqual(second, { ok: true, state: { status: 'solved', comment: 'Correct. Lives.', offFile: false } });
  assert.equal(logged, 1);
  assert.deepEqual(s.log.map((t) => [names(t), t.outcome, t.hint]), [['Bdd Wee Bff', 'solved', false]]);
  // A line that has ended takes no more moves.
  assert.deepEqual(s.play(pt('pp')), { ok: false, reason: 'ended' });
  assert.equal(s.log.length, 1);
});

test('wrong answers: the refutation and why, a line ending on the player\'s own move, and a move the file has no answer for', () => {
  const s = new ProblemSession(read(PROBLEM));
  assert.deepEqual(s.play(pt('ed')).state, { status: 'failed', comment: 'Too slow.', offFile: false });
  assert.deepEqual(s.tries.move(), { color: 'W', move: pt('dd') });
  s.tryAgain();
  assert.equal(s.tries.current, s.tries.index.root);
  assert.equal(s.play(pt('de')).state.status, 'solving');
  assert.deepEqual(s.play(pt('ee')).state, { status: 'failed', comment: 'A ko, worse.', offFile: false });
  s.tryAgain();
  assert.deepEqual(s.play(pt('aa')), { ok: false, reason: 'occupied' });
  assert.deepEqual(s.play(pt('qq')).state, { status: 'failed', comment: NO_ANSWER, offFile: true });
  assert.deepEqual(s.log.map((t) => [names(t), t.outcome]), [['Bed Wdd', 'failed'], ['Bde Wdd Bee', 'failed'], ['Bqq', 'failed']]);
  // Each try is a line in the tries' game tree.
  assert.equal(s.tries.index.children(s.tries.index.root).length, 3);
});

test('the state follows the node shown: back in the tries, and on again', () => {
  const s = new ProblemSession(read(PROBLEM));
  s.play(pt('ed'));
  s.tries.back();
  assert.equal(s.state().status, 'solving');
  s.tries.back();
  assert.deepEqual(s.play(pt('dd')).state.status, 'solving');
  assert.equal(s.play(pt('ff')).state.status, 'solved');
});

test('Hint: the area around a right first move, noted in the try', () => {
  const s = new ProblemSession(read(PROBLEM));
  assert.deepEqual(s.hint(), { left: 2, top: 2, right: 4, bottom: 4 });
  s.play(pt('ed'));
  s.tryAgain();
  s.play(pt('dd'));
  s.play(pt('ff'));
  // A new try made by going back, not by Try again, has no hint either.
  s.hint();
  s.tries.toStart();
  s.play(pt('ed'));
  s.tries.toStart();
  s.play(pt('de'));
  s.play(pt('ee'));
  assert.deepEqual(s.log.map((t) => t.hint), [true, false, true, false]);
});

test('Solution: a right line played out, from the node shown if it is on one, or else from the start; logged as shown', () => {
  const s = new ProblemSession(read(PROBLEM));
  assert.equal(s.solution(), true);
  assert.equal(s.state().status, 'solved');
  assert.deepEqual(s.log.map((t) => [names(t), t.outcome]), [['Bdd Wee Bff', 'shown']]);
  // From a wrong line, it starts again.
  s.tryAgain();
  s.play(pt('ed'));
  s.solution();
  assert.equal(names(s.log.at(-1)), 'Bdd Wee Bff');
  // From a right line, it plays on: after D4 and the reply E5, the move after it.
  s.tryAgain();
  s.tries.go(s.tries.childWith('B', pt('dd')));
  s.tries.play(pt('ff'));
  assert.equal(s.solution(), true);
  assert.equal(names(s.log.at(-1)), 'Bdd Wff Bee');
});

test('a file with no answers, or answers that can\'t be read: played freely, nothing judged or logged', () => {
  for (const text of ['(;SZ[9]AB[aa]AW[ba]C[Black to live])', '(;SZ[9]AB[aa]AW[ba];B[cc];W[dd])']) {
    const s = new ProblemSession(read(text));
    assert.equal(s.judged, false);
    assert.deepEqual(s.play(pt('ee')), { ok: true, state: { status: 'free', offFile: false } });
    assert.equal(s.hint(), undefined);
    assert.equal(s.solution(), false);
    assert.deepEqual(s.log, []);
  }
});

test('kept between visits: the tries, the node shown and the log; a bad save is refused', () => {
  const s = new ProblemSession(read(PROBLEM));
  s.play(pt('ed'));
  s.tryAgain();
  s.play(pt('dd'));
  const saved = JSON.parse(JSON.stringify(s));
  const back = ProblemSession.restore(read(PROBLEM), saved);
  assert.deepEqual(back.tries.move(), { color: 'W', move: pt('ee') });
  assert.deepEqual(back.log, s.log);
  assert.equal(back.play(pt('ff')).state.status, 'solved');
  assert.throws(() => ProblemSession.restore(read(PROBLEM), { ...saved, log: [{ outcome: 'won' }] }), RangeError);
});

test('the region: a side, the whole board, and no stones at all', () => {
  const region = (text) => problemRegion(read(text));
  // A side problem: the bottom edge, from G to M.
  assert.deepEqual(region('(;SZ[19]AB[js][ks]AW[ir][lr];B[jr])'), { left: 6, top: 15, right: 13, bottom: 18 });
  // Near the top left, not on its edge: taken to it.
  assert.deepEqual(region('(;SZ[19]AB[dd][ed]AW[de])'), { left: 0, top: 0, right: 6, bottom: 6 });
  // Stones near opposite corners: the whole board.
  assert.deepEqual(region('(;SZ[19]AB[cc]AW[qq])'), { left: 0, top: 0, right: 18, bottom: 18 });
  assert.deepEqual(problemRegion({ ...read('(;SZ[9]AB[aa])'), black: [] }), { left: 0, top: 0, right: 8, bottom: 8 });
});
