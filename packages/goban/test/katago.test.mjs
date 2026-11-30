// The board against native KataGo's: 52 games captured from KataGo's GTP (test/goldens/, made by
// scripts/capture-katago-goldens.mjs), replayed here. At every position the stones, the stones each colour has lost, and
// the empty points the player to move may not play must be KataGo's.
//
// KataGo's GTP `play` is tolerant, so a game's move the rules forbid (a sample's suicide under rules without it) is
// still played there; here it must be refused by `play`, for the same reason KataGo listed it, then played by
// `playTolerant`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board } from '../dist/index.js';

const goldens = JSON.parse(readFileSync(new URL('./goldens/katago-board.json', import.meta.url), 'utf8'));
const RULES = { noSuicide: { multiStoneSuicide: false }, suicide: { multiStoneSuicide: true } };

const points = (text) => Array.from({ length: text.length / 2 }, (_, i) => ({ x: text.charCodeAt(2 * i) - 97, y: text.charCodeAt(2 * i + 1) - 97 }));
const sgf = (p) => String.fromCharCode(97 + p.x, 97 + p.y);
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// The position as the goldens write it.
function record(board, next, rules) {
  const illegal = [];
  for (let y = 0; y < board.height; y++) {
    for (let x = 0; x < board.width; x++) {
      if (!board.at({ x, y }) && board.legality(next, { x, y }, rules)) illegal.push(sgf({ x, y }));
    }
  }
  return `${fnv(board.toString())} ${board.captures.B} ${board.captures.W} ${next} ${illegal.join('')}`;
}

// What the goldens hold, counted as they're replayed (each game's test checks the replay against KataGo).
const covered = { positions: 0, ko: 0, suicide: 0, captures: 0, groupSuicides: 0, refused: 0 };

test.after(() => {
  // Measured when the goldens were captured; a change means the goldens or the replay changed.
  assert.deepEqual(covered, { positions: 8280, ko: 55, suicide: 16839, captures: 674, groupSuicides: 127, refused: 1 });
});

for (const game of goldens.games) {
  test(`${game.name}, ${game.rules}`, () => {
    const rules = RULES[game.rules];
    let board = Board.empty(game.width, game.height);
    if (game.setup) board = board.setup({ AB: points(game.setup.AB), AW: points(game.setup.AW) }).board;
    let refused = 0;
    for (let i = 0; i <= game.moves.length; i++) {
      const expected = game.positions[i];
      const next = expected.split(' ')[3];
      assert.equal(record(board, next, rules), expected, `position ${i}`);
      covered.positions++;
      for (const p of points(expected.split(' ')[4])) covered[board.legality(next, p, rules)]++;
      if (i === game.moves.length) break;
      const text = game.moves[i];
      const color = text[0];
      const move = text.length === 1 ? 'pass' : points(text.slice(1))[0];
      let played = board.play(color, move, rules);
      if (!played.ok) {
        // Only a move KataGo also listed as illegal, for the player it was listed for.
        assert.equal(color, next, `move ${i + 1}, ${text}, out of turn and refused: ${played.reason}`);
        assert.ok(expected.split(' ')[4].match(/../g).includes(text.slice(1)), `move ${i + 1}, ${text}: ${played.reason}`);
        refused++;
        covered.refused++;
        played = board.playTolerant(color, move);
        assert.ok(played.ok, `move ${i + 1}, ${text}, tolerantly`);
      }
      if (played.captured.length) covered.captures++;
      if (played.suicided.length) covered.groupSuicides++;
      board = played.board;
    }
    // The random games only play moves KataGo called legal.
    if (game.name.startsWith('random')) assert.equal(refused, 0);
  });
}
