// Game info as the files hold it, results in FF[4]'s forms, character sets, and whether a file is a game or a problem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeSgf, gameInfo, parseResult, parseRootNode, parseSgf, sgfKind } from '../dist/index.js';

const bytes = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const root = (name) => parseSgf(decodeSgf(bytes(name)).text).trees[0];
// gameInfo without its `rules` and `unreadable` (checked separately), for comparing with the file's values.
const values = (info) => {
  const { rules, unreadable, ...rest } = info;
  return rest;
};

test('game info, as each sample file holds it', () => {
  const cases = {
    'kgs.sgf': {
      PB: 'azlan', BR: '1d', PW: 'stakeout', WR: '9d', RE: { text: 'W+Resign', outcome: 'W', by: 'resign' }, DT: '2018-06-26',
      TM: 0, OT: '3x20 byo-yomi', RU: 'Japanese', KM: 0.5, HA: 2, PC: 'The KGS Go Server at http://www.gokgs.com/',
    },
    'igs.sgf': {
      PB: 'player2', BR: '12k', PW: 'player1', WR: '11k+', RE: { text: 'W+34.5', outcome: 'W', by: 'score', margin: 34.5 },
      DT: '2020-04-10', TM: 60, KM: 0.5, HA: 2, EV: 'Internet Go Server game: player1 vs player2', PC: 'IGS:  igs.joyjoy.net 6969',
    },
    'fox-1.sgf': {
      PB: 'whatiskale', BR: '15级', PW: '注号用名', WR: '15级', RE: { text: 'B+R', outcome: 'B', by: 'resign' },
      DT: '2020-07-25', TM: 1200, RU: 'Japanese', KM: 0, HA: 0,
    },
    'ogs-chinese-60000028.sgf': {
      PB: 'ljliu7', BR: '7k', PW: 'Deutzia', WR: '4k', RE: { text: 'B+9.5', outcome: 'B', by: 'score', margin: 9.5 },
      DT: '2023-12-22', TM: 120, OT: '30 fischer', RU: 'Chinese', KM: 7.5, PC: 'OGS: https://online-go.com/game/60000028',
    },
    'ogs-japanese-60000006.sgf': {
      PB: '14daniel', BR: '2k', PW: 'Imptoazt', WR: '1d', RE: { text: 'W+T', outcome: 'W', by: 'time' }, DT: '2023-12-22',
      TM: 360, OT: '5x10 byo-yomi', RU: 'Japanese', KM: 6.5, PC: 'OGS: https://online-go.com/game/60000006',
    },
  };
  for (const [name, expected] of Object.entries(cases)) {
    const info = gameInfo(root(name));
    assert.deepEqual(values(info), expected, name);
    assert.deepEqual(info.unreadable, [], name);
  }
});

test('RU[] is mapped by the rules kit, with the file\'s source', () => {
  assert.equal(gameInfo(root('ogs-chinese-60000028.sgf')).rules.id, 'chinese-ogs');
  assert.equal(gameInfo(root('ogs-aga-60000005.sgf')).rules.id, 'aga');
  assert.equal(gameInfo(root('kgs.sgf')).rules.id, 'japanese');
  // KGS is known by its AP[CGoban:3], even with no PC[].
  assert.equal(gameInfo(parseRootNode('(;GM[1]AP[CGoban:3]RU[Chinese])').node).rules.id, 'chinese-ogs');
  assert.equal(gameInfo(parseRootNode('(;GM[1]RU[Chinese])').node).rules.id, 'chinese');
  const igs = gameInfo(root('igs.sgf'));
  assert.equal(igs.RU, undefined);
  assert.equal(igs.rules.id, 'japanese');
  assert.match(igs.rules.why, /no rules/);
});

test('game info in a merged collection is read from the node that holds it (the FF[4] example\'s second tree)', () => {
  const two = parseSgf(decodeSgf(bytes('ff4_ex.sgf')).text).trees[1];
  assert.equal(gameInfo(two).PW, undefined);
  const games = [two.children[0].children[0], two.children[0].children[1]].map(gameInfo);
  assert.deepEqual(games.map((g) => [g.PW, g.WR, g.RE.text, g.EV, g.PC]), [
    ['W. Hite', '6d', 'W+3.5', 'Go Congress', 'London'],
    ['T. Suji', '7d', 'W+Resign', 'Go Congress', 'London'],
  ]);
  const tari = gameInfo(two.children[0].children[2].children[0].children[1]);
  assert.equal(tari.KM, -59.5);
  assert.deepEqual(tari.RE, { text: 'B+R', outcome: 'B', by: 'resign' });
});

test('values that aren\'t of their type are listed as unreadable, and left out', () => {
  const info = gameInfo(parseRootNode('(;GM[1]KM[six and a half]HA[2.5]TM[1h]PB[  ]PW[ W ])').node);
  assert.deepEqual(info.unreadable, ['TM', 'KM', 'HA']);
  assert.equal(info.KM, undefined);
  assert.equal(info.PB, undefined);
  assert.equal(info.PW, 'W');
});

test('RE[] in each of FF[4]\'s forms', () => {
  const cases = [
    ['B+0.5', { outcome: 'B', by: 'score', margin: 0.5 }],
    ['W+12', { outcome: 'W', by: 'score', margin: 12 }],
    ['B+R', { outcome: 'B', by: 'resign' }],
    ['W+Resign', { outcome: 'W', by: 'resign' }],
    ['B+T', { outcome: 'B', by: 'time' }],
    ['W+Time', { outcome: 'W', by: 'time' }],
    ['B+F', { outcome: 'B', by: 'forfeit' }],
    ['W+Forfeit', { outcome: 'W', by: 'forfeit' }],
    ['B+', { outcome: 'B' }],
    ['0', { outcome: 'draw' }],
    ['Draw', { outcome: 'draw' }],
    ['Void', { outcome: 'void' }],
    ['?', { outcome: 'unknown' }],
    ['Black resigns', {}],
    ['B+lots', {}],
  ];
  for (const [text, expected] of cases) assert.deepEqual(parseResult(text), { text, ...expected }, text);
});

test('character sets: CA[] honoured; without it, UTF-8 when the bytes are UTF-8 (Fox), else ISO-8859-1', () => {
  const fox = decodeSgf(bytes('fox-1.sgf'));
  assert.equal(fox.charset, 'UTF-8');
  assert.match(fox.text, /BR\[15级\]/);
  assert.equal(fox.warnings.length, 1);
  assert.match(fox.warnings[0], /names no character set/);
  const kgs = decodeSgf(bytes('kgs.sgf'));
  assert.equal(kgs.charset, 'UTF-8');
  assert.deepEqual(kgs.warnings, []);
  // ASCII without CA[]: the same in either, so no warning.
  assert.deepEqual(decodeSgf(bytes('ff4_ex.sgf')).warnings, []);
  // "é" in ISO-8859-1 is not valid UTF-8.
  const latin = decodeSgf(Uint8Array.from([...Buffer.from('(;GM[1]PB[Ren'), 0xe9, ...Buffer.from('])')]));
  assert.equal(latin.charset, 'ISO-8859-1');
  assert.match(latin.text, /PB\[René\]/);
  // A named character set other than UTF-8.
  const sjis = decodeSgf(Uint8Array.from([...Buffer.from('(;GM[1]CA[Shift_JIS]PB['), 0x93, 0xfa, 0x96, 0x7b, ...Buffer.from('])')]));
  assert.equal(sjis.charset, 'Shift_JIS');
  assert.match(sjis.text, /PB\[日本\]/);
  const unknown = decodeSgf(Buffer.from('(;GM[1]CA[no-such-set]PB[x])'));
  assert.equal(unknown.charset, 'UTF-8');
  assert.match(unknown.warnings[0], /CA\[no-such-set\] isn't a character set/);
  // A UTF-8 byte order mark is dropped.
  assert.equal(decodeSgf(Buffer.from('﻿(;GM[1])')).text, '(;GM[1])');
});

test('game or problem, from the root node (the Files app\'s rule)', () => {
  const kind = (text) => sgfKind(parseRootNode(text).node).kind;
  assert.equal(kind('(;GM[1]PB[a]PW[b])'), 'game');
  assert.equal(kind('(;GM[1]RE[W+0.5])'), 'game');
  assert.equal(kind('(;GM[1]AB[aa][bb]AW[cc])'), 'problem');
  assert.equal(kind('(;GM[1]SZ[19];B[pd];W[dp])'), 'game');
  // Properties are read, not searched for: PB in a comment, or as part of another name, doesn't count.
  assert.equal(kind('(;GM[1]XPB[x]AB[aa])'), 'problem');
  assert.equal(kind('(;GM[1]C[PB[someone\\]]AB[aa])'), 'problem');
  assert.match(sgfKind(parseRootNode('(;GM[1]PB[a]RE[B+R])').node).why, /Black player \(PB\), result \(RE\)/);
  for (const name of ['kgs.sgf', 'igs.sgf', 'fox-1.sgf', 'ogs.sgf', 'ff4_ex.sgf']) assert.equal(sgfKind(root(name)).kind, 'game', name);
});
