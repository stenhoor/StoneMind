// The history against native KataGo's: 111 games captured from KataGo's GTP (test/goldens/, made by
// scripts/capture-katago-goldens.mjs), replayed here. At every position, whose turn it is, the empty points that player
// may not play (the ko point, suicide, superko), and whether the game has ended must be KataGo's.
//
// KataGo's GTP `play` is tolerant, so a sample's move the rules forbid, or a move out of turn, is still played there.
// Here, `play` must refuse it, then `playTolerant` plays it, as KataGo's GTP does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board } from '@stonemind/goban';
import { History } from '../dist/index.js';

const goldens = JSON.parse(readFileSync(new URL('./goldens/katago-history.json', import.meta.url), 'utf8'));

// KataGo's compact rules, as a rule set.
function ruleSet(compact) {
  const m = /^ko(\w+?)scoreAREAtaxNONEsui([01])button([01])$/.exec(compact);
  return { ko: m[1].toLowerCase(), scoring: 'area', tax: 'none', multiStoneSuicide: m[2] === '1', button: m[3] === '1', whiteHandicapBonus: '0', friendlyPass: false };
}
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

const reasons = {};
function record(h) {
  const illegal = [];
  for (let y = 0; y < h.board.height; y++) {
    for (let x = 0; x < h.board.width; x++) {
      if (h.board.at({ x, y })) continue;
      const why = h.legality({ x, y });
      if (why) {
        illegal.push(sgf({ x, y }));
        reasons[why] = (reasons[why] ?? 0) + 1;
      }
    }
  }
  const end = h.end === undefined ? '-' : h.end === 'no-result' ? 'void' : 'end';
  if (h.end) reasons[`end:${h.end}`] = (reasons[`end:${h.end}`] ?? 0) + 1;
  return `${fnv(h.board.toString())} ${h.toPlay} ${illegal.join('') || '-'} ${end}`;
}

let positions = 0;
let refused = 0;
test.after(() => {
  // Measured when the goldens were captured; a change means the goldens or the replay changed.
  assert.equal(positions, 14314);
  assert.deepEqual({ ...reasons, refused }, EXPECTED);
});
// Illegal points by reason, the games' ends by kind, and moves refused then played tolerantly.
const EXPECTED = { suicide: 13065, ko: 102, superko: 54, 'end:passes': 107, 'end:repeated-pass': 2, 'end:no-result': 3, refused: 9 };

for (const game of goldens.games) {
  test(`${game.name}, ${game.rules}`, () => {
    const rules = ruleSet(game.rules);
    let board = Board.empty(game.width, game.height);
    if (game.setup) board = board.setup({ AB: points(game.setup.AB), AW: points(game.setup.AW) }).board;
    let h = History.start(board, rules);
    for (let i = 0; i <= game.moves.length; i++) {
      assert.equal(record(h), game.positions[i], `position ${i}`);
      positions++;
      if (i === game.moves.length) break;
      const text = game.moves[i];
      const color = text[0];
      const move = text.length === 1 ? 'pass' : points(text.slice(1))[0];
      let played = h.play(move, color);
      if (!played.ok) {
        const [, next, illegal] = game.positions[i].split(' ');
        // Refused for a reason KataGo agrees with: out of turn, or a point it listed as illegal.
        assert.ok(played.reason === 'turn' ? color !== next : illegal.includes(text.slice(1)), `move ${i + 1}, ${text}: ${played.reason}`);
        refused++;
        played = h.playTolerant(move, color);
        assert.ok(played.ok, `move ${i + 1}, ${text}, tolerantly`);
      }
      h = played.history;
    }
  });
}
