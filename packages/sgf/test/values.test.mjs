// Values by type: FF[4]'s text rules (with the FF[4] example's own line-break cases), compose values, numbers, points,
// moves, point lists and board sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  boardSize, decodeMove, decodeNumber, decodePoint, decodeReal, decodeSimpleText, decodeText, encodeComposePart,
  encodePoint, encodeText, expandPoints, parseSgf, propertyValue, propertyValues, splitCompose,
} from '../dist/index.js';

const ff4 = parseSgf(readFileSync(new URL('./fixtures/ff4_ex.sgf', import.meta.url), 'latin1')).trees;
const S19 = { width: 19, height: 19 };

test('Text: soft line breaks removed, hard ones kept, escapes resolved (the FF[4] example\'s "Style & text type" node)', () => {
  const c = decodeText(propertyValue(ff4[0].children[3], 'C'));
  // ">ok<" shouldn't be split, whichever line break the soft break used: the text names it once, then five cases.
  assert.equal(c.match(/>ok</g).length, 6);
  assert.doesNotMatch(c, />o\s/);
  assert.match(c, /like this one >ok<\. Hard line breaks/);
  assert.match(c, /linebreak 1 "\\n": >ok</);
  assert.ok(c.includes('Hard line breaks are all other linebreaks.\nSoft'));
});

test('Text: every kind of line break, white space, and escapes', () => {
  assert.equal(decodeText('a\r\nb\n\rc\nd\re'), 'a\nb\nc\nd\ne');
  assert.equal(decodeText('a\\\r\nb\\\nc\\\rd\\\n\re'), 'abcde');
  assert.equal(decodeText('tab\there\vand\fhere'), 'tab here and here');
  assert.equal(decodeText('\\]\\\\\\:\\x'), ']\\:x');
  assert.equal(decodeText('escaped\\\ttab'), 'escaped tab');
});

test('SimpleText: every line break is a space; soft ones are removed', () => {
  assert.equal(decodeSimpleText('B. Lack\n5d'), 'B. Lack 5d');
  assert.equal(decodeSimpleText('no\\\nbreak'), 'nobreak');
  assert.equal(decodeSimpleText('W. Hite'), 'W. Hite');
});

test('encoding and decoding text round trips', () => {
  for (const s of ['plain', 'a]b', 'back\\slash', 'both\\]', 'line\nbreak', '']) assert.equal(decodeText(encodeText(s)), s);
  assert.equal(encodeText('a]b\\c:d'), 'a\\]b\\\\c:d');
  assert.equal(encodeComposePart('a]b\\c:d'), 'a\\]b\\\\c\\:d');
});

test('Compose: split at the first ":" that isn\'t escaped', () => {
  assert.deepEqual(splitCompose('dc:1'), ['dc', '1']);
  assert.deepEqual(splitCompose('CGoban:3'), ['CGoban', '3']);
  assert.deepEqual(splitCompose('aa:time\\: 10:00'), ['aa', 'time\\: 10:00']);
  assert.deepEqual(splitCompose('a\\:b:c'), ['a\\:b', 'c']);
  assert.equal(splitCompose('no colon'), undefined);
  assert.equal(splitCompose('escaped\\: only'), undefined);
  // The FF[4] example's labels.
  const labels = propertyValues(ff4[0].children[2].children[0].children[0], 'LB').map(splitCompose);
  assert.deepEqual(labels[0], ['dc', '1']);
  assert.deepEqual(labels.at(-1), ['ms', '12345678']);
});

test('Number and Real', () => {
  assert.equal(decodeNumber('2'), 2);
  assert.equal(decodeNumber(' -3 '), -3);
  assert.equal(decodeNumber('2.0'), undefined);
  assert.equal(decodeNumber(''), undefined);
  assert.equal(decodeReal('0.500000'), 0.5);
  assert.equal(decodeReal('-59.5'), -59.5);
  assert.equal(decodeReal('7'), 7);
  assert.equal(decodeReal('.5'), 0.5);
  assert.equal(decodeReal('6.5 points'), undefined);
  assert.equal(decodeReal('1e3'), undefined);
});

test('points and moves', () => {
  assert.deepEqual(decodePoint('aa', S19), { x: 0, y: 0 });
  assert.deepEqual(decodePoint('pd', S19), { x: 15, y: 3 });
  assert.deepEqual(decodePoint('ss', S19), { x: 18, y: 18 });
  assert.equal(decodePoint('tt', S19), undefined);
  assert.equal(decodePoint('a', S19), undefined);
  assert.deepEqual(decodePoint('Az', { width: 52, height: 52 }), { x: 26, y: 25 });
  assert.deepEqual(decodePoint('ZZ', { width: 52, height: 52 }), { x: 51, y: 51 });
  assert.equal(decodeMove('', S19), 'pass');
  assert.equal(decodeMove('tt', S19), 'pass');
  assert.deepEqual(decodeMove('tt', { width: 21, height: 21 }), { x: 19, y: 19 });
  assert.equal(decodeMove('tt', { width: 9, height: 9 }), 'pass');
  assert.equal(decodeMove('jj', { width: 9, height: 9 }), undefined);
  for (const p of [{ x: 0, y: 0 }, { x: 18, y: 3 }, { x: 26, y: 51 }]) assert.deepEqual(decodePoint(encodePoint(p), { width: 52, height: 52 }), p);
});

test('point lists: compressed rectangles expanded (the FF[4] example\'s setup)', () => {
  const setup = ff4[0].children[1];
  const aw = expandPoints(propertyValues(setup, 'AW'), S19);
  // jd je jf jg, kn:lq (2 columns × 4 rows), pn:pq (1 × 4).
  assert.equal(aw.length, 4 + 8 + 4);
  assert.deepEqual(aw.slice(4, 6), [{ x: 10, y: 13 }, { x: 11, y: 13 }]);
  // Corners may be given either way round.
  assert.deepEqual(expandPoints(['bb:aa'], S19), [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]);
  assert.equal(expandPoints(['aa', 'zz'], S19), undefined);
  assert.equal(expandPoints(['aa:zz'], S19), undefined);
  assert.deepEqual(expandPoints([], S19), []);
});

test('board size', () => {
  assert.deepEqual(boardSize(undefined), S19);
  assert.deepEqual(boardSize('9'), { width: 9, height: 9 });
  assert.deepEqual(boardSize('19:13'), { width: 19, height: 13 });
  assert.equal(boardSize('53'), undefined);
  assert.equal(boardSize('0'), undefined);
  assert.equal(boardSize('big'), undefined);
});
