// Reading and writing: every sample file read, written back and read again gives the same trees; the FF[4] example's
// structure; the tolerances each sample needs; and errors, with where they are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SgfError, decodeSgf, parseRootNode, parseSgf, propertyValue, propertyValues, writeSgf } from '../dist/index.js';

const dir = new URL('./fixtures/', import.meta.url);
const FILES = readdirSync(dir).filter((f) => f.endsWith('.sgf')).sort();
const read = (name) => decodeSgf(readFileSync(new URL(name, dir))).text;

// The nodes of a tree's main line (each node's first child).
function mainLine(root) {
  const out = [];
  for (let n = root; n; n = n.children[0]) out.push(n);
  return out;
}

test('the sample files are all here', () => {
  assert.deepEqual(FILES, [
    'ff4_ex.sgf', 'fox-1.sgf', 'fox-2.sgf', 'igs.sgf', 'kgs.sgf', 'ogs-aga-60000005.sgf', 'ogs-chinese-60000028.sgf',
    'ogs-japanese-60000006.sgf', 'ogs-korean-60000077.sgf', 'ogs.sgf',
  ]);
});

for (const name of FILES) {
  test(`${name}: read, written back and read again, gives the same trees; writing again gives the same text`, () => {
    const first = parseSgf(read(name));
    const written = writeSgf(first.trees);
    const again = parseSgf(written);
    assert.deepEqual(again.trees, first.trees);
    assert.equal(writeSgf(again.trees), written);
    // The written file is plain FF[4]: none of the tolerances is needed to read it back.
    assert.deepEqual(again.warnings.filter((w) => !/given twice/.test(w.message)), []);
  });
}

test('ff4_ex.sgf: two game trees, the first with five variations from its root', () => {
  const { trees, warnings } = parseSgf(read('ff4_ex.sgf'));
  assert.deepEqual(warnings, []);
  assert.equal(trees.length, 2);
  const [one, two] = trees;
  assert.equal(propertyValue(one, 'GN'), 'Gametree 1: properties');
  assert.deepEqual(one.children.map((c) => propertyValue(c, 'N')), [
    'Moves, comments, annotations', 'Setup', 'Markup', 'Style & text type', 'Time limits, captures & move numbers',
  ]);
  // Variation A ends with passes: W[] (FF[4]) and B[tt] (FF[3]); values are held as written.
  const a = mainLine(one.children[0]);
  assert.equal(a.length, 13);
  assert.deepEqual(propertyValues(a[11], 'W'), ['']);
  assert.deepEqual(propertyValues(a[12], 'B'), ['tt']);
  // Variation B: compressed point lists, held as written.
  assert.deepEqual(propertyValues(one.children[1], 'AW'), ['jd', 'je', 'jf', 'jg', 'kn:lq', 'pn:pq']);
  // An escaped "]" stays escaped in the held value.
  assert.match(propertyValue(one.children[1].children[0], 'C'), /FF\[3\\\] way/);
  // Variation D: a node with a line and five variations below.
  const d = one.children[3];
  assert.equal(d.children.length, 6);
  assert.equal(d.children[0].children.length, 4);
  // The second tree: game info inside its variations.
  assert.equal(mainLine(two).length, 3);
  assert.equal(two.children[0].children.length, 3);
});

test('a deep tree, as OGS writes every game (each move a nested variation), reads and writes without recursion', () => {
  const moves = 20000;
  const nested = '(;GM[1]' + '(;B[aa]'.repeat(moves) + ')'.repeat(moves) + ')';
  const { trees } = parseSgf(nested);
  assert.equal(mainLine(trees[0]).length, moves + 1);
  const written = writeSgf(trees);
  assert.equal(written, '(;GM[1]' + '\n;B[aa]'.repeat(moves) + ')\n');
  assert.equal(mainLine(parseSgf(written).trees[0]).length, moves + 1);
});

test('tolerance: igs.sgf names CoPyright[], read as CP (FF[3] ignores lowercase letters), with a warning', () => {
  const { trees, warnings } = parseSgf(read('igs.sgf'));
  assert.match(propertyValue(trees[0], 'CP'), /Copyright \(c\) PANDANET Inc\. 2020/);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /"CoPyright" read as CP/);
  assert.equal(warnings[0].line, 4);
  assert.equal(warnings[0].column, 1);
  assert.match(writeSgf(trees), /CP\[/);
  assert.doesNotMatch(writeSgf(trees), /CoPyright/);
});

for (const name of ['fox-1.sgf', 'fox-2.sgf']) {
  test(`tolerance: ${name} gives AP[] twice in one node; both are kept, in order, with a warning`, () => {
    const { trees, warnings } = parseSgf(read(name));
    assert.deepEqual(propertyValues(trees[0], 'AP'), ['GNU Go:3.8', 'foxwq']);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0].message, /AP is given twice in one node/);
  });
}

test('the other samples need no tolerance', () => {
  for (const name of FILES.filter((f) => !['igs.sgf', 'fox-1.sgf', 'fox-2.sgf'].includes(f))) {
    assert.deepEqual(parseSgf(read(name)).warnings, [], name);
  }
});

test('white space between values, properties, nodes and trees; a byte order mark', () => {
  const { trees } = parseSgf('﻿ \n ( ; GM [1] AB [aa]\n [bb] ; B [cc] ( ;W[dd] ) ( ;W[ee] ) ) \n');
  assert.deepEqual(propertyValues(trees[0], 'AB'), ['aa', 'bb']);
  assert.equal(trees[0].children[0].children.length, 2);
});

test('several game trees in one collection', () => {
  assert.equal(parseSgf('(;GM[1])(;GM[1])\n(;GM[1])').trees.length, 3);
});

test('errors say what is wrong and where', () => {
  const cases = [
    ['', /starts with "\("/],
    ['x(;GM[1])', /starts with "\("/],
    ['(;GM[1]', /ends inside a game tree/],
    ['(;GM[1]))', /"\)" with no game tree open/],
    ['()', /empty game tree/],
    ['((;GM[1]))', /starts with a node/],
    ['(;GM[1](;B[aa]);W[bb])', /node after a variation/],
    ['(;GM[1]C[no end)', /C's value has no closing "\]"/],
    ['(;GM[1]C[ends with a backslash\\', /C's value has no closing/],
    ['(;GM[1]PB)', /PB has no value/],
    ['(;GM[1]pb[x])', /"pb" is not a property/],
    ['(;GM[1]B1[aa])', /B has no value/],
    ['(;GM[1]B[aa]1)', /"1" where a node/],
    ['(;GM[1]) junk', /Text after the last game tree/],
    [';GM[1]', /starts with "\("/],
  ];
  for (const [text, message] of cases) {
    assert.throws(() => parseSgf(text), (e) => e instanceof SgfError && message.test(e.message), text);
  }
  assert.throws(
    () => parseSgf('(;GM[1]\r\nSZ[19]\r\n  C[x'),
    (e) => e.line === 3 && e.column === 4 && e.offset === 20 && /\(line 3, column 4\)$/.test(e.message),
  );
});

test('parseRootNode reads only the root node, so the text may be cut short after it', () => {
  const text = read('kgs.sgf');
  const cut = text.slice(0, text.indexOf(';W[pp]') + 10);
  assert.throws(() => parseSgf(cut), SgfError);
  const { node } = parseRootNode(cut);
  assert.equal(propertyValue(node, 'PW'), 'stakeout');
  assert.deepEqual(node.children, []);
  assert.throws(() => parseRootNode('(;GM[1]PB[cut'), /PB's value has no closing/);
});

test('writing refuses what it can\'t write as FF[4]', () => {
  const node = (properties) => ({ properties, children: [] });
  assert.throws(() => writeSgf([node([{ id: 'C', values: ['a]b'] }])]), /not escaped/);
  assert.throws(() => writeSgf([node([{ id: 'C', values: ['a\\'] }])]), /not escaped/);
  assert.throws(() => writeSgf([node([{ id: 'Pb', values: ['x'] }])]), /not an FF\[4\] property name/);
  assert.throws(() => writeSgf([node([{ id: 'C', values: [] }])]), /has no value/);
  assert.equal(writeSgf([node([{ id: 'C', values: ['a\\]b'] }])]), '(;C[a\\]b])\n');
});
