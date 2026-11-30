// Counting against native KataGo's: 72 random games played to their end under area scoring, captured with KataGo's own
// count (test/goldens/katago-counts.json, made by scripts/capture-katago-counts.mjs). With no stones marked dead, the
// kit's count must be KataGo's. The games vary komi, the ko rule, the button, the handicap bonus and the start.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board } from '@stonemind/goban';
import { History, count } from '../dist/index.js';

const goldens = JSON.parse(readFileSync(new URL('./goldens/katago-counts.json', import.meta.url), 'utf8'));
function ruleSet(compact) {
  const m = /^ko(\w+?)scoreAREAtaxNONEsui([01])button([01])whb(0|N|N-1)fpok0$/.exec(compact);
  return { ko: m[1].toLowerCase(), scoring: 'area', tax: 'none', multiStoneSuicide: m[2] === '1', button: m[3] === '1', whiteHandicapBonus: m[4], friendlyPass: false };
}
const points = (text) => Array.from({ length: text.length / 2 }, (_, i) => ({ x: text.charCodeAt(2 * i) - 97, y: text.charCodeAt(2 * i + 1) - 97 }));
// KataGo's final_score as White minus Black.
const score = (s) => (s === '0' ? 0 : (s[0] === 'W' ? 1 : -1) * Number(s.slice(2)));

const seen = { button: 0, handicapBonus: 0, handicapFromMoves: 0, handicapFromSetup: 0, deadUnmarked: 0, neutralPoints: 0, multiStoneSuicide: 0, ends: {} };
test.after(() => {
  // What the goldens exercise, measured when they were captured.
  assert.deepEqual(seen, {
    button: 36,
    handicapBonus: 25,
    handicapFromMoves: 18,
    handicapFromSetup: 19,
    deadUnmarked: 20,
    neutralPoints: 57,
    multiStoneSuicide: 36,
    ends: { passes: 72 },
  });
});

for (const game of goldens.games) {
  test(`${game.name}, ${game.rules}, komi ${game.komi}, ${game.start} start`, () => {
    const rules = ruleSet(game.rules);
    let h = History.start(Board.empty(game.width, game.height).setup({ AB: points(game.setup) }).board, rules);
    for (const text of game.moves) {
      const move = text.length === 1 ? 'pass' : points(text.slice(1))[0];
      let r = h.play(move, text[0]);
      // Handicap moves: Black moving again is out of turn, played as KataGo's GTP plays it.
      if (!r.ok && r.reason === 'turn') r = h.playTolerant(move, text[0]);
      assert.ok(r.ok, `${text}: ${r.reason}`);
      h = r.history;
    }
    assert.ok(h.end, 'the game ended');
    seen.ends[h.end] = (seen.ends[h.end] ?? 0) + 1;
    const c = count(h, { komi: game.komi });
    if (c.button) seen.button++;
    if (c.handicapBonus) seen.handicapBonus++;
    if (game.start === 'moves' && c.handicapStones) seen.handicapFromMoves++;
    if (game.start === 'setup' && c.handicapStones) seen.handicapFromSetup++;
    // Stones dead whatever is played, inside the other colour's pass-alive territory: KataGo takes them off unmarked.
    if (c.dead.B + c.dead.W) seen.deadUnmarked++;
    if (c.owner.some((o) => o === undefined)) seen.neutralPoints++;
    if (rules.multiStoneSuicide) seen.multiStoneSuicide++;
    assert.equal(c.score, score(game.score), `${c.result}, KataGo ${game.score}`);
  });
}
