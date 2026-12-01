// A game against an engine (src/play/), with no page, on the built modules: the engine is scripted, answering each query
// as KataGo's analysis engine does. Handicap placements are native KataGo's (test/fixtures/katago-handicap.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board } from '@stonemind/goban';
import { History, readSgfLine } from '@stonemind/history';
import { NAMED_RULE_SETS, namedRuleSet } from '@stonemind/rules';
import { gameInfo, parseSgf, writeSgf } from '@stonemind/sgf';
import { Game, STRENGTHS, engineTurn, suggestDead } from '../dist/js/play/game.js';
import { EngineReplyError, GAME_SETTINGS, deadFromOwnership, engineChoice, locationOf, moveOf } from '../dist/js/play/engine.js';
import { handicapPoints, maxHandicap } from '../dist/js/play/handicap.js';
import { initialBlackAdvantage, shouldResign } from '../dist/js/play/resign.js';
import { followGame, gameRecord, gameTree } from '../dist/js/play/record.js';
import { GameSession } from '@stonemind/session';

const golden = JSON.parse(readFileSync(new URL('./fixtures/katago-handicap.json', import.meta.url), 'utf8')).placements;

/** A move by name on a board of this height, such as "C3", or "pass". */
const at = (name, size = 5) => moveOf(name, size, size);

/**
 * An engine that answers from a script: for each query, `answer(query)` gives the move (by name, or none for a reply
 * with no searched move), White's win rate and lead, and optionally ownership and policy.
 */
function scriptedEngine(answer) {
  const queries = [];
  return {
    queries,
    descriptor: { id: 'scripted', kind: 'browser', displayName: 'Scripted' },
    async *analyze(query) {
      queries.push(query);
      const a = answer(query);
      const turnNumber = query.moves.length;
      yield { id: query.id, turnNumber, isDuringSearch: true, moveInfos: [], rootInfo: { winrate: 0.5, scoreLead: 0, visits: 1, currentPlayer: 'B' } };
      yield {
        id: query.id,
        turnNumber,
        isDuringSearch: false,
        moveInfos: a.move ? [
          { move: 'pass', order: 1, visits: 1, winrate: 0.5, scoreLead: 0, prior: 0.1, pv: [] },
          { move: a.move, order: 0, visits: query.maxVisits, winrate: a.winrate ?? 0.5, scoreLead: a.lead ?? 0, prior: 0.5, pv: [a.move] },
        ] : [],
        rootInfo: { winrate: a.winrate ?? 0.5, scoreLead: a.lead ?? 0, visits: query.maxVisits, currentPlayer: query.initialPlayer },
        ...(a.ownership ? { ownership: a.ownership } : {}),
        ...(a.policy ? { policy: a.policy } : {}),
      };
    },
    async action() {
      throw new Error('not scripted');
    },
    async close() {},
  };
}

/** Plays the player's moves, the engine answering each from its script, until the moves run out. */
async function playOut(game, playerMoves, engine) {
  let id = 0;
  for (const name of playerMoves) {
    while (game.turn === 'engine') game = (await engineTurn(game, engine, `q${id++}`)).game;
    const played = game.play(at(name, game.setup.width));
    assert.ok(played.ok, `${name}: ${played.reason}`);
    game = played.game;
  }
  while (game.turn === 'engine') game = (await engineTurn(game, engine, `q${id++}`)).game;
  return game;
}

const SMALL = { width: 5, height: 5, rules: 'chinese', komi: 7.5, handicap: 0, player: 'B', visits: 10 };

test('the handicap stones are where native KataGo places them, on every board size it takes them', () => {
  for (const [size, byStones] of Object.entries(golden)) {
    for (const [stones, expected] of Object.entries(byStones)) {
      const s = Number(size);
      if (expected.error) {
        assert.throws(() => handicapPoints(s, s, Number(stones)), RangeError, `${size}×${size}, ${stones} stones`);
        assert.ok(Number(stones) > maxHandicap(s, s));
      } else {
        const names = handicapPoints(s, s, Number(stones)).map((p) => locationOf(p, s)).sort();
        assert.deepEqual(names, expected, `${size}×${size}, ${stones} stones`);
      }
    }
  }
  assert.throws(() => handicapPoints(19, 19, 1), RangeError);
  assert.throws(() => handicapPoints(19, 19, 10), RangeError);
});

test('moves have KataGo’s names, both ways: GTP names, wide boards’ two letters, explicit coordinates and pass', () => {
  for (const size of [5, 19, 30]) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) assert.deepEqual(moveOf(locationOf({ x, y }, size), size, size), { x, y });
  }
  assert.deepEqual(moveOf('Q16', 19, 19), { x: 15, y: 3 });
  assert.deepEqual(moveOf('AA1', 30, 30), { x: 25, y: 29 });
  assert.deepEqual(moveOf('(3,4)', 19, 19), { x: 3, y: 4 });
  assert.equal(moveOf('pass', 19, 19), 'pass');
  assert.equal(locationOf('pass', 19), 'pass');
  for (const bad of ['T20', 'I5', 'Z1', '(19,0)', 'resign', '']) assert.equal(moveOf(bad, 19, 19), undefined, bad);
});

test('a position is a query: the handicap stones with White to move, the moves since, the rules by KataGo’s name, komi and strength', async () => {
  const setup = { width: 9, height: 9, rules: 'japanese', komi: 0.5, handicap: 2, player: 'W', visits: 100 };
  let game = Game.start(setup);
  assert.equal(game.turn, 'player');
  game = game.play(at('E5', 9)).game;
  const query = game.engineQuery('q1');
  assert.deepEqual(query, {
    id: 'q1',
    moves: [['W', 'E5']],
    initialStones: [['B', 'G7'], ['B', 'C3']],
    initialPlayer: 'W',
    rules: 'japanese',
    komi: 0.5,
    boardXSize: 9,
    boardYSize: 9,
    maxVisits: 100,
    overrideSettings: { reportAnalysisWinratesAs: 'WHITE', wideRootNoise: 0 },
    includePolicy: true,
  });
  assert.deepEqual(GAME_SETTINGS, query.overrideSettings);
  // Each named rule set goes by KataGo's own name for it.
  for (const n of NAMED_RULE_SETS) assert.equal(Game.start({ ...SMALL, rules: n.id }).play(at('C3')).game.engineQuery('r').rules, n.katago);
  assert.deepEqual(STRENGTHS, [1, 10, 100, 1000]);
});

test('settings a game can’t be played with are refused', () => {
  for (const bad of [{ rules: 'moon' }, { komi: 6.3 }, { komi: 401 }, { visits: 0 }, { visits: 1.5 }, { width: 1 }, { width: 53 }, { player: 'X' }, { handicap: 2 }, { handicap: 1 }]) {
    assert.throws(() => Game.start({ ...SMALL, ...bad }), RangeError, JSON.stringify(bad));
  }
});

test('a whole game: moves checked, the engine answers, two passes end it, the dead stones are marked and counted', async () => {
  // Black builds a wall on C and puts a stone in White's side; White walls D, then passes.
  const engineMoves = ['D3', 'D2', 'D4', 'D1', 'D5', 'pass', 'pass'];
  const ownership = Array.from({ length: 25 }, (_, i) => (i % 5 >= 3 ? 1 : -1));
  const engine = scriptedEngine((q) => (q.includeOwnership ? { ownership } : { move: engineMoves[q.moves.length >> 1] }));
  let game = Game.start(SMALL);
  assert.equal(game.turn, 'player');
  assert.equal(game.engine, 'W');
  assert.deepEqual(game.play(at('C3')).game.play(at('C2')), { ok: false, reason: 'turn' });
  game = await playOut(game, ['C3', 'C2', 'C4', 'C1'], engine);
  // A move on a stone is refused.
  assert.deepEqual(game.play(at('C3')), { ok: false, reason: 'occupied' });
  game = await playOut(game, ['C5'], engine);
  game = await playOut(game, ['E3'], engine);
  // The engine passed. The game goes on: the player passes too, and that ends it.
  assert.equal(game.history.played.move, 'pass');
  assert.equal(game.turn, 'player');
  game = game.play('pass').game;
  assert.deepEqual(game.over, { reason: 'passes' });
  assert.equal(game.turn, undefined);
  assert.deepEqual(game.play(at('A1')), { ok: false, reason: 'over' });
  assert.ok(game.counted);
  // Unmarked, the black stone in White's side counts, and its neighbours are no one's.
  assert.equal(game.result(), 'B+3.5');
  // The engine's ownership suggests it is dead; marked, it's White's.
  const query = game.deadStoneQuery('dead');
  assert.equal(query.moves.length, 11, 'the position before the passes');
  assert.equal(query.includeOwnership, true);
  assert.equal(query.maxVisits, 100);
  const dead = await suggestDead(game, engine, 'dead');
  assert.deepEqual(dead, [at('E3')]);
  const c = game.count(dead);
  assert.deepEqual([c.points, c.komi, c.result], [{ B: 15, W: 10 }, 7.5, 'W+2.5']);
  assert.equal(game.result(dead), 'W+2.5');
  // Each of the engine's turns asked for its own colour's move, at its strength.
  assert.ok(engine.queries.filter((q) => !q.includeOwnership).every((q) => q.maxVisits === 10 && q.moves.length % 2 === 1));
});

test('the player resigns, and the game is over', () => {
  const game = Game.start(SMALL).resign();
  assert.deepEqual(game.over, { reason: 'resigned', by: 'B' });
  assert.equal(game.result(), 'W+R');
  assert.throws(() => game.resign());
  assert.throws(() => game.count(), /passes/);
});

test('a game saved as JSON comes back the same: moves, captures, turn, resignation and the engine’s values', async () => {
  const engine = scriptedEngine((q) => ({ move: ['D3', 'D2', 'B2'][q.moves.length >> 1] ?? 'pass', winrate: 0.1 * q.moves.length }));
  // The player's last move leaves the engine to move.
  let game = (await playOut(Game.start(SMALL), ['C3', 'C2'], engine)).play(at('A1')).game;
  const back = (g) => Game.restore(JSON.parse(JSON.stringify(g)));
  const same = (a, b) => {
    assert.deepEqual(b.toJSON(), a.toJSON());
    const stones = (g) => Array.from({ length: 25 }, (_, i) => g.history.board.at({ x: i % 5, y: Math.floor(i / 5) }) ?? '.').join('');
    assert.equal(stones(b), stones(a));
    assert.deepEqual(b.history.board.captures, a.history.board.captures);
    assert.deepEqual([b.turn, b.over, b.history.moveNumber], [a.turn, a.over, a.history.moveNumber]);
  };
  // Mid-game, with the engine to move.
  assert.equal(game.turn, 'engine');
  same(game, back(game));
  assert.equal(back(game).engineValues.length, game.engineValues.length);
  // Resigned.
  const resigned = Game.start(SMALL).play(at('C3')).game.resign();
  same(resigned, back(resigned));
  assert.equal(back(resigned).result(), 'W+R');
  // Ended by passes, then counted.
  const passed = Game.start(SMALL).play('pass').game;
  const ended = (await engineTurn(passed, scriptedEngine(() => ({ move: 'pass' })), 'p')).game;
  assert.ok(back(ended).counted);
  // A handicap game, White first.
  const handicap = { ...SMALL, width: 9, height: 9, handicap: 2, player: 'W', komi: 0.5 };
  const h = Game.start(handicap).play(at('E5', 9)).game;
  assert.deepEqual(back(h).toJSON(), h.toJSON());
  assert.equal(back(h).history.board.at(at('E5', 9)), 'W');
});

test('saved data that isn’t a game, or a move the rules refuse, is refused, saying what is wrong', () => {
  const good = Game.start(SMALL).play(at('C3')).game.toJSON();
  assert.throws(() => Game.restore(null), RangeError);
  assert.throws(() => Game.restore({ ...good, setup: null }), /setup/);
  assert.throws(() => Game.restore({ ...good, moves: 'C3' }), /moves/);
  assert.throws(() => Game.restore({ ...good, moves: [{ x: 2, y: 2 }, { x: 2, y: 2 }] }), /Move 2 is refused/);
  assert.throws(() => Game.restore({ ...good, moves: [{ x: 'a' }] }), /Move 1 isn't a point/);
  assert.throws(() => Game.restore({ ...good, resigned: 'X' }), /resigned/);
  assert.throws(() => Game.restore({ ...good, engineValues: [NaN] }), /values/);
  assert.throws(() => Game.restore({ ...good, setup: { ...SMALL, rules: 'moon' } }), RangeError, 'the setup is checked as a new game’s');
});

test('the engine resigns below KataGo’s threshold on 3 of its turns in a row, and not before', async () => {
  // White's win rates on the engine's turns: under 5% is a win/loss value under -0.90.
  const rates = [0.04, 0.04, 0.06, 0.04, 0.04, 0.04];
  let turn = 0;
  const engine = scriptedEngine((q) => ({ move: ['A1', 'A2', 'A3', 'A4', 'A5', 'B1'][turn], winrate: rates[turn++], lead: -30 }));
  let game = Game.start({ ...SMALL, player: 'B' });
  const moves = [];
  for (const name of ['E1', 'E2', 'E3', 'E4', 'E5', 'D1']) {
    game = game.play(at(name)).game;
    const t = await engineTurn(game, engine, `q${turn}`);
    moves.push(t.move === 'resign' ? 'resign' : locationOf(t.move, 5));
    game = t.game;
    if (t.move === 'resign') break;
  }
  // The third turn's 6% breaks the run: it resigns on the sixth, the third in a row under 5%.
  assert.deepEqual(moves, ['A1', 'A2', 'A3', 'A4', 'A5', 'resign']);
  assert.deepEqual(game.over, { reason: 'resigned', by: 'W' });
  assert.equal(game.result(), 'B+R');
  assert.equal(game.engineValues.length, 6);
  assert.ok(Math.abs(game.engineValues[0] - -0.92) < 1e-12);
});

test('resigning follows KataGo’s rule for each colour, and in a handicap game White plays on first', () => {
  const even = History.start(Board.empty(19, 19), namedRuleSet('japanese').rules);
  const low = [-0.95, -0.95, -0.95];
  const high = [0.95, 0.95, 0.95];
  const resign = (o) => shouldResign({ history: even, komi: 6.5, engine: 'W', whiteWinLoss: low, whiteLead: -20, ...o });
  assert.equal(resign({}), true);
  assert.equal(resign({ whiteWinLoss: low.slice(1) }), false, 'fewer than 3 turns');
  assert.equal(resign({ whiteWinLoss: [-0.95, -0.85, -0.95] }), false, 'one turn above the threshold');
  assert.equal(resign({ engine: 'B', whiteWinLoss: high, whiteLead: 20 }), true, 'Black resigns when White is winning');
  assert.equal(resign({ engine: 'B' }), false, 'Black doesn’t resign when White is losing');
  // A 4-stone handicap at komi 0.5: Black starts 14 points a stone after the first ahead (15 under area scoring), plus
  // 7 for the first move, less komi and White's bonus (4 under Chinese rules).
  const h4 = (rules) =>
    History.start(Board.empty(19, 19).setup({ AB: handicapPoints(19, 19, 4) }).board, namedRuleSet(rules).rules, 'W');
  assert.equal(initialBlackAdvantage(h4('japanese'), 0.5), 48.5);
  assert.equal(initialBlackAdvantage(h4('chinese'), 0.5), 47.5);
  assert.equal(initialBlackAdvantage(even, 6.5), 0.5);
  // White plays at least 1 + 361/5 = 73 moves first, however far behind.
  let h = h4('japanese');
  const handicapGame = (history, lead) => shouldResign({ history, komi: 0.5, engine: 'W', whiteWinLoss: low, whiteLead: lead });
  assert.equal(handicapGame(h, -300), false);
  // Then it resigns only when further behind than the handicap it should have caught up by now, plus 5 points and 15%:
  // at move 76, 48.5 × (143.6 - 3) / 143.6 + 5 + 7.275 = 59.76 points.
  for (const row of [0, 18, 2, 16]) for (let x = 0; x < 19 && h.moveNumber < 76; x++) h = h.play({ x, y: row }).history;
  assert.equal(h.moveNumber, 76);
  assert.equal(handicapGame(h, -59.7), false);
  assert.equal(handicapGame(h, -59.8), true);
});

test('with nothing searched (1 visit), the engine plays the policy’s best legal move, as KataGo’s GTP does', () => {
  const history = History.start(Board.empty(5, 5), namedRuleSet('chinese').rules).play(at('C3')).history;
  const policy = Array(26).fill(0.01);
  policy[12] = 0.9; // C3, taken: the kits refuse it.
  policy[7] = 0.5; // C4
  policy[0] = -1; // illegal, as KataGo marks it
  const reply = (p) => ({ id: 'p', turnNumber: 1, isDuringSearch: false, moveInfos: [], rootInfo: { winrate: 0.3, scoreLead: -2, visits: 1, currentPlayer: 'W' }, policy: p });
  assert.deepEqual(engineChoice(reply(policy), history), { move: at('C4'), whiteWinLoss: -0.4, whiteLead: -2, visits: 1 });
  const passing = [...policy];
  passing[25] = 0.95;
  assert.equal(engineChoice(reply(passing), history).move, 'pass');
  assert.throws(() => engineChoice({ ...reply(policy), policy: undefined }, history), EngineReplyError);
  assert.throws(() => engineChoice({ ...reply(policy), rootInfo: undefined }, history), EngineReplyError);
});

test('an engine move the kits find illegal is an error, not skipped', () => {
  const history = History.start(Board.empty(5, 5), namedRuleSet('chinese').rules).play(at('C3')).history;
  const reply = (move) => ({
    id: 'x', turnNumber: 1, isDuringSearch: false,
    moveInfos: [{ move, order: 0, visits: 5, winrate: 0.5, scoreLead: 0, prior: 1, pv: [] }],
    rootInfo: { winrate: 0.5, scoreLead: 0, visits: 5, currentPlayer: 'W' },
  });
  assert.throws(() => engineChoice(reply('C3'), history), /occupied/);
  assert.throws(() => engineChoice(reply('T19'), history), /isn't a move on this board/);
  assert.deepEqual(engineChoice(reply('B2'), history).move, at('B2'));
});

test('dead stones from ownership, as KataGo decides them: a chain’s average 0.2 or less, or its worst point -0.6 or less', () => {
  const board = Board.empty(6, 1).setup({ AB: [{ x: 0, y: 0 }, { x: 1, y: 0 }], AW: [{ x: 3, y: 0 }, { x: 4, y: 0 }, { x: 5, y: 0 }] }).board;
  const dead = (ownership) => deadFromOwnership(board, ownership).map((p) => p.x).sort();
  // From White's side. Black's chain averages 0.25 for Black: alive. White's averages 0.45, but one point is -0.65.
  assert.deepEqual(dead([-0.3, -0.2, 0, -0.65, 1, 1]), [3, 4, 5]);
  // Black's averages exactly 0.2: dead.
  assert.deepEqual(dead([-0.2, -0.2, 0, 0.5, 0.5, 0.5]), [0, 1]);
  assert.deepEqual(dead([-0.9, -0.9, 0, 0.9, 0.9, 0.9]), []);
  assert.throws(() => deadFromOwnership(board, [0, 0]), RangeError);
});

test('the record: the SGF kit reads it back as the same game, players, rules, komi, handicap, date and result', async () => {
  // A handicap game: the player is White, so moves first; the engine (Black) passes when it runs out of moves.
  const setup = { width: 9, height: 9, rules: 'aga', komi: 0.5, handicap: 3, player: 'W', visits: 1 };
  const engineMoves = ['C5', 'E7', 'pass'];
  const policyFor = (name) => {
    const p = Array(82).fill(0);
    const m = at(name, 9);
    p[m === 'pass' ? 81 : m.y * 9 + m.x] = 1;
    return p;
  };
  const engine = scriptedEngine((q) => ({ policy: policyFor(engineMoves[q.moves.length >> 1]) }));
  let game = await playOut(Game.start(setup), ['E5', 'D4', 'F3'], engine);
  game = game.play('pass').game;
  assert.deepEqual(game.over, { reason: 'passes' });
  const text = gameRecord(game, { black: 'KataGo (b6c96)', white: 'A [player]', date: '2026-11-30' });
  const { trees, warnings } = parseSgf(text);
  assert.deepEqual(warnings, []);
  const root = trees[0];
  const info = gameInfo(root);
  assert.deepEqual(
    { PB: info.PB, PW: info.PW, DT: info.DT, KM: info.KM, HA: info.HA, RU: info.RU, rules: info.rules.status === 'named' && info.rules.id, RE: info.RE?.text },
    { PB: 'KataGo (b6c96)', PW: 'A [player]', DT: '2026-11-30', KM: 0.5, HA: 3, RU: 'aga', rules: 'aga', RE: game.result() },
  );
  // The main line, replayed by the history kit, is the game.
  const path = [root];
  while (path.at(-1).children.length) path.push(path.at(-1).children[0]);
  const line = readSgfLine(path, info.rules.rules);
  assert.deepEqual(line.warnings, []);
  const read = line.histories.at(-1);
  assert.ok(read.board.sameStones(game.history.board));
  const moves = (h) => h.line().flatMap((x) => (x.played ? [[x.played.color, x.played.move]] : []));
  assert.deepEqual(moves(read), moves(game.history));
  assert.deepEqual(read.end, 'passes');
  // Every named rule set's RU reads back as itself.
  for (const n of NAMED_RULE_SETS) {
    const { trees: t } = parseSgf(gameRecord(Game.start({ ...SMALL, rules: n.id }), { black: 'B', white: 'W', date: '2026-11-30' }));
    const r = gameInfo(t[0]).rules;
    assert.equal(r.status === 'named' && r.id, n.id, n.id);
  }
  // A game still going has no result; a resignation is written as one.
  assert.doesNotMatch(gameRecord(Game.start(SMALL), { black: 'B', white: 'W', date: '2026-11-30' }), /RE\[/);
  assert.match(gameRecord(Game.start(SMALL).resign(), { black: 'B', white: 'W', date: '2026-11-30' }), /RE\[W\+R\]/);
});

test('the game as a game session: each move added, and nothing the panels added taken away', async () => {
  const info = { black: 'B', white: 'W', date: '2026-12-01' };
  const engine = scriptedEngine((q) => ({ move: ['D6', 'F4', 'E5', 'pass'][q.moves.length >> 1] }));
  let game = Game.start({ ...SMALL, width: 9, height: 9, handicap: 2 });
  const session = new GameSession(gameTree(game, info));
  assert.equal(session.history().board.toString(), game.history.board.toString(), 'the handicap stones');
  game = await playOut(game, ['D4'], engine);
  followGame(session, game, info);
  assert.equal(session.history().moveNumber, 3, 'the node shown follows the game');
  // A panel comments on White's first move, and tries a variation there.
  session.setComment('A slow move', 1);
  session.play({ x: 1, y: 1 }, { at: 1 });
  for (const name of ['F6', 'pass']) {
    game = await playOut(game, [name], engine);
    followGame(session, game, info);
    assert.ok(session.history().board.sameStones(game.history.board), name);
    assert.equal(session.history().moveNumber, game.history.moveNumber);
  }
  assert.ok(game.over, 'two passes');
  assert.equal(session.current, session.index.line().at(-1), 'the node shown is still the game’s last move');
  assert.equal(session.comment(1), 'A slow move', 'the comment stays');
  assert.equal(session.index.children(1).length, 2, 'the variation stays');
  // The game is the main line, its result in the root.
  const main = session.index.line().slice(1).map((id) => session.move(id));
  const moves = game.history.line().flatMap((h) => (h.played ? [h.played] : []));
  assert.deepEqual(main, moves);
  assert.equal(gameInfo(session.root).RE?.text, game.result());
  // Followed again, nothing changes; read back from JSON, it goes on the same.
  const before = writeSgf([session.root]);
  followGame(session, game, info);
  assert.equal(writeSgf([session.root]), before);
  const back = GameSession.restore(JSON.parse(JSON.stringify(session)));
  followGame(back, game, info);
  assert.equal(writeSgf([back.root]), before);
});

test('an aborted engine turn throws, and the game is unchanged', async () => {
  const engine = scriptedEngine(() => ({ move: 'A1' }));
  const game = Game.start(SMALL).play(at('C3')).game;
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(engineTurn(game, engine, 'a', abort.signal), { name: 'AbortError' });
  assert.equal(game.turn, 'engine');
});

test('the Play app’s words: defaults, strengths, results, refused moves, the count and the record’s name', async () => {
  const words = await import('../dist/js/play/words.js');
  assert.deepEqual(words.BOARD_SIZES, [9, 13, 19]);
  assert.equal(words.defaultKomi('japanese', 0), 6.5);
  assert.equal(words.defaultKomi('chinese', 0), 7.5);
  assert.equal(words.defaultKomi('aga-button', 0), 7);
  assert.equal(words.defaultKomi('chinese', 4), 0.5);
  assert.deepEqual(STRENGTHS.map(words.strengthText), ['1 visit a move', '10 visits a move', '100 visits a move', '1,000 visits a move']);
  assert.equal(words.resultText('B+3.5'), 'Black wins by 3.5 points');
  assert.equal(words.resultText('W+1'), 'White wins by 1 point');
  assert.equal(words.resultText('W+R'), 'White wins by resignation');
  assert.equal(words.resultText('Draw'), 'A draw');
  assert.match(words.resultText('Void'), /^No result/);
  for (const r of ['occupied', 'ko', 'superko', 'suicide', 'off-board', 'turn', 'over']) assert.ok(words.refusedText(r).endsWith('.'), r);
  // The count of the whole game in the earlier test: area, then territory scoring, with the button and a bonus.
  const area = { scoring: 'area', points: { B: 15, W: 10 }, stones: { B: 5, W: 5 }, territory: { B: 10, W: 5 }, prisoners: { B: 0, W: 1 }, komi: 7.5, handicapBonus: 0, button: 0, taxNotApplied: false };
  assert.deepEqual(words.countLines(area), ['Black: 15 points (5 stones and 10 territory)', 'White: 10 points (5 stones and 5 territory)', 'Komi: 7.5 to White']);
  const territory = { ...area, scoring: 'territory', points: { B: 1, W: 6 }, territory: { B: 1, W: 5 }, prisoners: { B: 0, W: 1 }, handicapBonus: 2, button: -0.5, taxNotApplied: true };
  assert.deepEqual(words.countLines(territory), [
    'Black: 1 point (1 territory and 0 prisoners)',
    'White: 6 points (5 territory and 1 prisoner)',
    'Komi: 7.5 to White',
    'Handicap bonus: 2 to White',
    'Button: half a point to Black',
    'These rules count seki differently, which this count doesn’t do yet.',
  ]);
  const when = new Date(2026, 10, 30, 9, 5);
  assert.equal(words.isoDate(when), '2026-11-30');
  assert.equal(words.recordName(when), 'Play 2026-11-30 09.05.sgf');
  const taken = new Set(['a.sgf', 'a (2).sgf']);
  assert.equal(words.freeName('a.sgf', (n) => taken.has(n)), 'a (3).sgf');
  assert.equal(words.freeName('b.sgf', (n) => taken.has(n)), 'b.sgf');
});
