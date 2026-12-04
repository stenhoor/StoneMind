// A game against a player of a chosen rank (src/play/rank.ts; Milestone 7, step 8), with no page, on the built modules.
// The draw is tested against native KataGo's own: test/fixtures/katago-rank.json holds its analysis engine's reply for
// three positions and how often its GTP played each move from them (scripts/capture-rank-fixture.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board } from '@stonemind/goban';
import { History } from '@stonemind/history';
import { namedRuleSet } from '@stonemind/rules';
import { Game, engineTurn } from '../dist/js/play/game.js';
import { EngineReplyError, GAME_SETTINGS, locationOf, moveOf } from '../dist/js/play/engine.js';
import {
  RANKS, RANK_DRAW, RANK_RESIGN, RANK_SETTINGS, RANK_VISITS, drawIndex, drawTemperature, playSelectionValues, profileText, rankChoice,
  rankProfile, rankText, readRankProfile, symmetryDuplicates, temperedValues,
} from '../dist/js/play/rank.js';
import { shouldResign } from '../dist/js/play/resign.js';
import { gameRecord } from '../dist/js/play/record.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/katago-rank.json', import.meta.url), 'utf8'));

/** A fixture position as a history. */
function historyOf(p) {
  let h = History.start(Board.empty(p.size, p.size), namedRuleSet(p.rules).rules, 'B');
  for (const [, at] of p.moves) {
    const played = h.play(moveOf(at, p.size, p.size));
    assert.ok(played.ok, `${p.name}: ${at}`);
    h = played.history;
  }
  return h;
}

/** Each move's chance in Play's draw for a fixture position, by name. */
function chances(p) {
  const h = historyOf(p);
  const { moves, values } = playSelectionValues(p.reply, h);
  const tempered = temperedValues(values, drawTemperature(h.moveNumber, p.size, p.size), RANK_DRAW.onlyBelowProb);
  const total = tempered.reduce((a, b) => a + b, 0);
  return new Map(moves.map((m, i) => [locationOf(m, p.size).toUpperCase(), tempered[i] / total]));
}

test('the ranks and their profiles: 20 kyu to 9 dan, in two families, in words', () => {
  assert.equal(RANKS.length, 29);
  assert.equal(RANKS[0], '20k');
  assert.equal(RANKS.at(-1), '9d');
  assert.equal(rankProfile('rank', '5k'), 'rank_5k');
  assert.equal(rankProfile('preaz', '3d'), 'preaz_3d');
  assert.deepEqual(readRankProfile('preaz_3d'), { family: 'preaz', rank: '3d' });
  for (const bad of ['rank_10d', 'rank_21k', 'proyear_1990', 'rank_5k_3d', '', undefined, 5]) assert.equal(readRankProfile(bad), undefined, String(bad));
  assert.equal(rankText('5k'), '5 kyu');
  assert.equal(rankText('1d'), '1 dan');
  assert.equal(profileText('rank_5k'), 'a 5 kyu player');
  assert.equal(profileText('preaz_3d'), 'a 3 dan player (2016 openings)');
});

test('Play draws the moves native KataGo’s GTP draws, as often: an empty board, a symmetric reply, the middle of a game', () => {
  assert.equal(fixture.positions.length, 3);
  for (const p of fixture.positions) {
    const ours = chances(p);
    const draws = Object.values(p.counts).reduce((a, b) => a + b, 0);
    assert.equal(draws, fixture.draws);
    // KataGo played no move Play gives no chance.
    for (const [move, n] of Object.entries(p.counts)) assert.ok(ours.get(move) > 0, `${p.name}: KataGo played ${move} ${n} times, which Play never would`);
    // Pearson's chi-squared between KataGo's counts and Play's chances; moves Play expects under 5 times are counted together.
    let statistic = 0;
    let cells = 0;
    let restExpected = 0;
    let restSeen = 0;
    for (const [move, chance] of ours) {
      const expected = chance * draws;
      const seen = p.counts[move] ?? 0;
      if (expected < 5) {
        restExpected += expected;
        restSeen += seen;
        continue;
      }
      statistic += (seen - expected) ** 2 / expected;
      cells += 1;
    }
    if (restExpected >= 5) {
      statistic += (restSeen - restExpected) ** 2 / restExpected;
      cells += 1;
    } else assert.ok(restSeen <= 12, `${p.name}: ${restSeen} draws of moves expected ${restExpected.toFixed(2)} times in all`);
    const freedom = cells - 1;
    assert.ok(freedom >= 2, `${p.name}: ${cells} moves to compare`);
    // Far in the tail (4 standard deviations above the mean) would mean the chances differ.
    const limit = freedom + 4 * Math.sqrt(2 * freedom);
    assert.ok(statistic < limit, `${p.name}: chi-squared ${statistic.toFixed(2)} with ${freedom} degrees of freedom (limit ${limit.toFixed(2)})`);
    // The move KataGo played most is the one Play gives the best chance.
    const most = Object.entries(p.counts).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const best = [...ours].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    assert.equal(best, most, p.name);
  }
});

test('where the position is symmetric, one of each set of mirror-image points is kept: Black’s from the right, White’s from the left', () => {
  const empty = Board.empty(19, 19);
  const black = symmetryDuplicates(empty, 'B', false);
  // An eighth of the board with its edges: 10 + 9 + ... + 1.
  assert.equal(black.filter((d) => !d).length, 55);
  const kept = (dup, size, name) => !dup[moveOf(name, size, size).y * size + moveOf(name, size, size).x];
  assert.ok(kept(black, 19, 'Q16') && kept(black, 19, 'K10') && kept(black, 19, 'T19'));
  assert.ok(!kept(black, 19, 'D4') && !kept(black, 19, 'D16') && !kept(black, 19, 'Q4'));
  const white = symmetryDuplicates(empty, 'W', false);
  assert.equal(white.filter((d) => !d).length, 55);
  assert.ok(kept(white, 19, 'D4') && kept(white, 19, 'A1') && !kept(white, 19, 'Q16'));
  // A stone off every axis leaves no symmetry; one on the diagonal leaves that one.
  assert.equal(symmetryDuplicates(empty.setup({ AB: [{ x: 2, y: 3 }] }).board, 'W', false).filter(Boolean).length, 0);
  const diagonal = symmetryDuplicates(empty.setup({ AB: [{ x: 3, y: 3 }] }).board, 'W', false);
  assert.equal(diagonal.filter((d) => !d).length, (19 * 19 - 19) / 2 + 19);
  // A point banned by ko: no symmetry counts.
  assert.equal(symmetryDuplicates(empty, 'B', true).filter(Boolean).length, 0);
  // A board that isn't square has no transposes.
  assert.equal(symmetryDuplicates(Board.empty(5, 3), 'B', false).filter((d) => !d).length, 6);
  // Native KataGo's own reply lists the mirror images it didn't search: each is a point Play leaves out, and its
  // searched moves are points Play keeps.
  for (const p of fixture.positions) {
    const h = historyOf(p);
    const dup = symmetryDuplicates(h.board, h.toPlay, false);
    for (const info of p.reply.moveInfos) {
      if (info.move === 'pass') continue;
      assert.equal(kept(dup, p.size, info.move), info.isSymmetryOf === undefined, `${p.name}: ${info.move}`);
    }
  }
});

test('the temperature falls from 0.85 towards 0.70, halfway every 80 turns on 19×19 and sooner on a small board', () => {
  assert.equal(drawTemperature(0, 19, 19), 0.85);
  assert.ok(Math.abs(drawTemperature(80, 19, 19) - 0.775) < 1e-12);
  assert.ok(Math.abs(drawTemperature(160, 19, 19) - 0.7375) < 1e-12);
  assert.ok(Math.abs(drawTemperature(80, 9, 9) - (0.7 + 0.15 * 0.5 ** (19 / 9))) < 1e-12);
  assert.ok(drawTemperature(10000, 19, 19) - 0.7 < 1e-12);
});

test('the temperature dampens only moves under 1% of the whole, as KataGo’s chooseIndexWithTemperature does', () => {
  // Shares 0.6, 0.395 and 0.005: the first two stay in proportion; the last falls from 0.005/0.6 of the best.
  const values = [60, 39.5, 0.5, 0];
  const out = temperedValues(values, 0.5, 0.01);
  assert.equal(out[0], 1);
  assert.ok(Math.abs(out[1] - 39.5 / 60) < 1e-12);
  // The threshold is 1% of the whole (1 of 100), as a share of the best: 1/60. The move is at 0.5/60: half the
  // threshold, squared by the temperature of 0.5 to a quarter of it.
  assert.ok(Math.abs(out[2] - (1 / 60) * 0.25) < 1e-12);
  assert.equal(out[3], 0);
  // A temperature of 1 changes nothing.
  temperedValues(values, 1, 0.01).forEach((v, i) => assert.ok(Math.abs(v - values[i] / 60) < 1e-12));
  // Almost none, with every move under the threshold: only the best stays.
  assert.deepEqual(temperedValues([1, 3, 2], 0, 1), [0, 1, 0]);
  assert.throws(() => temperedValues([0, 0], 0.5, 0.01), RangeError);
});

test('a move is drawn in proportion: the first whose running total passes the chance', () => {
  const chancesOf = [1, 0, 3];
  assert.equal(drawIndex(chancesOf, () => 0), 0);
  assert.equal(drawIndex(chancesOf, () => 0.2499), 0);
  assert.equal(drawIndex(chancesOf, () => 0.25), 2);
  assert.equal(drawIndex(chancesOf, () => 0.9999999), 2);
  assert.equal(drawIndex([0, 2, 0], () => 0.5), 1);
  assert.throws(() => drawIndex([0, 0], () => 0.5), RangeError);
  // Over many draws, each index comes up as often as its chance.
  let state = 12345;
  const random = () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state / 2 ** 32;
  };
  const counts = [0, 0, 0];
  for (let i = 0; i < 20000; i++) counts[drawIndex(chancesOf, random)] += 1;
  assert.equal(counts[1], 0);
  assert.ok(Math.abs(counts[0] / 20000 - 0.25) < 0.02, String(counts));
});

/** A reply for a 5×5 position: the searched moves with their values, and a human policy by move name. */
function reply({ searched, human, toPlay = 'W', size = 5, policy }) {
  const humanPolicy = new Array(size * size + 1).fill(0);
  for (const [name, p] of Object.entries(human)) {
    const m = moveOf(name, size, size);
    humanPolicy[m === 'pass' ? size * size : m.y * size + m.x] = p;
  }
  return {
    id: 'r', turnNumber: 0, isDuringSearch: false,
    moveInfos: searched.map(([move, playSelectionValue, utility], order) => ({ move, order, visits: 1, winrate: 0.5, scoreLead: 0, prior: 0, pv: [move], playSelectionValue, utility })),
    rootInfo: { winrate: 0.25, scoreLead: -3, visits: 40, currentPlayer: toPlay },
    humanPolicy,
    ...(policy ? { policy } : {}),
  };
}

/** White to play on 5×5 after Black's B1, a point on no axis, so nothing is symmetric. */
function whiteToPlay() {
  return History.start(Board.empty(5, 5), namedRuleSet('chinese').rules, 'B').play(moveOf('B1', 5, 5)).history;
}

test('the human policy replaces the search’s values over every legal move, and the pass keeps the search’s share', () => {
  const h = whiteToPlay();
  // The search gave C3 30 and the pass 10; the human policy likes D4 (not searched), then C3, and would pass half the time.
  const r = reply({ searched: [['C3', 30, 0.1], ['pass', 10, -0.2]], human: { D4: 0.3, C3: 0.1, B1: -1, pass: 0.5 } });
  const { moves, values } = playSelectionValues(r, h);
  const value = (name) => values[moves.findIndex((m) => locationOf(m, 5) === name)];
  // Every legal move is there: 24 free points and the pass. The stone's point isn't.
  assert.equal(moves.length, 25);
  assert.equal(value('B1'), undefined);
  // The pass keeps its 10 of 40; the other 30 go by the human policy, 3 to 1.
  assert.ok(Math.abs(value('pass') - 10) < 1e-9);
  assert.ok(Math.abs(value('D4') - 22.5) < 1e-6);
  assert.ok(Math.abs(value('C3') - 7.5) < 1e-6);
  assert.equal(value('A1'), 0);
  assert.ok(Math.abs(values.reduce((a, b) => a + b, 0) - 40) < 1e-9);

  // A utility difference counts by the lambda: with a lambda of 0.1, C3's 0.3 above the rest's average shifts it up.
  const shifted = playSelectionValues(r, h, { ...RANK_DRAW, piklLambda: 0.1 });
  const c3 = shifted.values[shifted.moves.findIndex((m) => locationOf(m, 5) === 'C3')];
  // White's utilities: C3 0.1, the pass -0.2; D4 takes their average, -0.05. C3's weight is 0.1, D4's 0.3 × e^(-1.5).
  const d4Weight = 0.3 * Math.exp(-1.5);
  assert.ok(Math.abs(c3 - (30 * 0.1) / (0.1 + d4Weight)) < 1e-6);
  // With half the human policy, half of each value stays.
  const half = playSelectionValues(r, h, { ...RANK_DRAW, humanProp: 0.5 });
  assert.ok(Math.abs(half.values[half.moves.findIndex((m) => locationOf(m, 5) === 'C3')] - (15 + 3.75)) < 1e-6);
  // For Black to play, the reply's utilities (White's) count the other way round.
  const blackReply = reply({ searched: [['C3', 30, 0.1], ['D4', 10, -0.2]], human: { C3: 0.5, D4: 0.5 }, toPlay: 'B' });
  const forBlack = playSelectionValues(blackReply, History.start(Board.empty(5, 5), namedRuleSet('chinese').rules, 'B').play(moveOf('B1', 5, 5)).history.play(moveOf('A1', 5, 5)).history, { ...RANK_DRAW, piklLambda: 0.1 });
  assert.ok(forBlack.values[1] > forBlack.values[0], 'D4 is better for Black');
});

test('a reply’s mirror-image moves aren’t searched moves, and a human policy with no chance leaves the search’s values', () => {
  const h = whiteToPlay();
  const r = reply({ searched: [['C3', 30, 0], ['D4', 10, 0]], human: { C3: 0.5, D4: 0.5 } });
  r.moveInfos.push({ ...r.moveInfos[0], move: 'A1', isSymmetryOf: 'C3' });
  const { moves, values } = playSelectionValues(r, h);
  assert.equal(moves.filter((m) => locationOf(m, 5) === 'A1').length, 1);
  assert.equal(values[moves.findIndex((m) => locationOf(m, 5) === 'A1')], 0);
  const none = playSelectionValues(reply({ searched: [['C3', 30, 0], ['D4', 10, 0]], human: {} }), h);
  assert.deepEqual(none.values.filter((v) => v > 0), [30, 10]);
});

test('with nothing searched (1 visit), the values start from the policy over the legal moves', () => {
  const h = whiteToPlay();
  const policy = new Array(26).fill(0.01);
  policy[21] = -1; // B1, taken
  policy[25] = 0.2; // pass
  const r = reply({ searched: [], human: { D4: 1 }, policy });
  const { moves, values } = playSelectionValues(r, h);
  assert.equal(moves.length, 25);
  const total = 0.24 + 0.2;
  assert.ok(Math.abs(values[moves.findIndex((m) => m === 'pass')] - 0.2) < 1e-12);
  assert.ok(Math.abs(values[moves.findIndex((m) => locationOf(m, 5) === 'D4')] - 0.24) < 1e-9);
  assert.ok(Math.abs(values.reduce((a, b) => a + b, 0) - total) < 1e-9);
  assert.throws(() => playSelectionValues(reply({ searched: [], human: { D4: 1 } }), h), EngineReplyError);
});

test('replies the draw can’t be made from are errors that say why', () => {
  const h = whiteToPlay();
  const good = reply({ searched: [['C3', 30, 0]], human: { C3: 1 } });
  assert.throws(() => playSelectionValues({ ...good, humanPolicy: undefined }, h), /no human policy: its engine needs a human network/);
  assert.throws(() => playSelectionValues({ ...good, humanPolicy: [1, 2] }, h), /2 moves, not 26/);
  assert.throws(() => playSelectionValues({ ...good, moveInfos: [{ ...good.moveInfos[0], move: 'Z9' }] }, h), /isn't a move on this board/);
  assert.throws(() => playSelectionValues({ ...good, moveInfos: [{ ...good.moveInfos[0], utility: undefined }] }, h), /lacks C3's play-selection value or utility/);
  assert.throws(() => rankChoice({ ...good, rootInfo: undefined }, h), /no result/);
  // A move the rules refuse: the engine and the kits disagree.
  assert.throws(() => rankChoice(reply({ searched: [['B1', 30, 0]], human: {} }), h), /which the rules don't allow here \(occupied\)/);
});

/** An engine that answers a rank query as the stand-in does: its own move searched, the human policy all on one point. */
function rankedEngine(humanMove, extra = {}) {
  const queries = [];
  return {
    queries,
    descriptor: { id: 'scripted', kind: 'browser', displayName: 'Scripted' },
    async *analyze(query) {
      queries.push(query);
      const size = query.boardXSize;
      const toPlay = query.moves.length ? (query.moves.at(-1)[0] === 'B' ? 'W' : 'B') : query.initialPlayer;
      yield { ...reply({ searched: [['A1', 40, 0]], human: { [humanMove(query)]: 1 }, toPlay, size }), id: query.id, ...extra };
    },
    async action() {
      throw new Error('not scripted');
    },
    async close() {},
  };
}

test('a game against a rank: the query names the rank with KataGo’s example settings, and the engine plays the rank’s move', async () => {
  const setup = { width: 5, height: 5, rules: 'chinese', komi: 7.5, handicap: 0, player: 'B', visits: RANK_VISITS, profile: 'preaz_3d' };
  let game = Game.start(setup).play(moveOf('B1', 5, 5)).game;
  const query = game.engineQuery('q1');
  assert.equal(query.maxVisits, 40);
  assert.equal(query.includePolicy, true);
  assert.deepEqual(query.overrideSettings, { ...GAME_SETTINGS, ...RANK_SETTINGS, humanSLProfile: 'preaz_3d' });
  // KataGo's example, gtp_human5k_example.cfg: the search's settings are sent; the draw's are Play's own.
  assert.equal(query.overrideSettings.rootNumSymmetriesToSample, 2);
  assert.equal(query.overrideSettings.humanSLCpuctPermanent, 0.2);
  assert.equal(query.overrideSettings.ignorePreRootHistory, false);
  for (const k of Object.keys(query.overrideSettings)) assert.ok(!/^humanSLChosenMove|^chosenMoveTemperature/.test(k), k);

  const engine = rankedEngine(() => 'D4');
  const turn = await engineTurn(game, engine, 'q1', undefined, () => 0.5);
  assert.deepEqual(turn.move, moveOf('D4', 5, 5), 'the rank’s move, not the one the search ranks first');
  assert.equal(turn.choice.visits, 40);
  assert.equal(turn.choice.whiteWinLoss, -0.5);
  game = turn.game;
  assert.equal(game.turn, 'player');
  // Without a rank, the same reply gives the move searched.
  const plain = Game.start({ ...setup, profile: undefined }).play(moveOf('B1', 5, 5)).game;
  assert.deepEqual((await engineTurn(plain, engine, 'q2')).move, moveOf('A1', 5, 5));
  assert.equal(engine.queries[1].overrideSettings.humanSLProfile, undefined);
  // An engine with no human network says so.
  await assert.rejects(engineTurn(Game.start(setup).play(moveOf('B1', 5, 5)).game, rankedEngine(() => 'D4', { humanPolicy: undefined }), 'q3'), /no human policy/);

  // The game comes back from JSON with its rank.
  const again = Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.equal(again.setup.profile, 'preaz_3d');
  assert.equal(again.engineQuery === undefined, false);
  assert.throws(() => Game.start({ ...setup, profile: 'rank_10d' }), /isn't a rank the engine can play as/);
  assert.throws(() => Game.restore({ ...game.toJSON(), setup: { ...setup, profile: 'proyear_1990' } }), RangeError);
});

test('against a rank the engine resigns as KataGo’s human example does: far behind for 20 turns, never early or in a close game', () => {
  assert.deepEqual({ ...RANK_RESIGN }, { threshold: -0.99, turns: 20, minScoreDifference: 40, minMovesPerBoardArea: 0.4 });
  const rules = namedRuleSet('chinese').rules;
  // A 9×9 history of a given length: stones down the board, so nothing is captured.
  const historyAt = (moves) => {
    let h = History.start(Board.empty(9, 9), rules, 'B');
    for (let i = 0; i < moves; i++) h = h.play({ x: i % 9, y: Math.floor(i / 9) }).history;
    return h;
  };
  const losing = new Array(20).fill(-0.995);
  const base = { komi: 7.5, engine: 'W', whiteWinLoss: losing, whiteLead: -45, settings: RANK_RESIGN };
  // 0.4 moves for each of the 81 points: 32 moves before it may resign.
  assert.equal(shouldResign({ ...base, history: historyAt(31) }), false);
  assert.equal(shouldResign({ ...base, history: historyAt(32) }), true);
  assert.equal(shouldResign({ ...base, history: historyAt(40), whiteWinLoss: losing.slice(1) }), false, '19 turns');
  assert.equal(shouldResign({ ...base, history: historyAt(40), whiteWinLoss: [...losing.slice(1), -0.98] }), false, 'above the threshold once');
  assert.equal(shouldResign({ ...base, history: historyAt(40), whiteLead: -39 }), false, 'a close game');
  assert.equal(shouldResign({ ...base, history: historyAt(40), whiteLead: -41 }), true);
  // Black, behind when White leads.
  const forBlack = { ...base, engine: 'B', whiteWinLoss: new Array(20).fill(0.995), history: historyAt(41) };
  assert.equal(shouldResign({ ...forBlack, whiteLead: 39 }), false);
  assert.equal(shouldResign({ ...forBlack, whiteLead: 41 }), true);
  // KataGo's GTP example, as before: 3 turns, no other bar.
  assert.equal(shouldResign({ history: historyAt(6), komi: 7.5, engine: 'W', whiteWinLoss: [-0.95, -0.95, -0.95], whiteLead: -2 }), true);
});

test('the record names the engine’s rank: in its name, and as SGF’s rank property', () => {
  const setup = { width: 9, height: 9, rules: 'japanese', komi: 6.5, handicap: 0, player: 'W', visits: RANK_VISITS, profile: 'rank_5k' };
  const game = Game.start(setup);
  const text = gameRecord(game, { black: 'Browser engine as a 5 kyu player', white: 'Player', date: '2026-12-04', blackRank: '5k' });
  assert.match(text, /PB\[Browser engine as a 5 kyu player\]BR\[5k\]PW\[Player\]DT/);
  assert.doesNotMatch(text, /WR\[/);
  assert.match(gameRecord(game, { black: 'a', white: 'b', date: '2026-12-04', whiteRank: '3d' }), /PW\[b\]WR\[3d\]/);
});
