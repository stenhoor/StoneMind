// The notes' Markdown (src/panels/markdown.ts), on the built module: the subset read as blocks, board points found by
// the board's size, and the toolbar's edits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { format, inline, insert, nameOf, pointNamed, readNotes } from '../dist/js/panels/markdown.js';

const S19 = { width: 19, height: 19 };
const S9 = { width: 9, height: 9 };
const text = (s) => ({ kind: 'text', text: s });

test('board points: a column letter without I and a row on the board, by its size', () => {
  assert.deepEqual(pointNamed('Q16', S19), { x: 15, y: 3 });
  assert.deepEqual(pointNamed('A1', S19), { x: 0, y: 18 });
  assert.deepEqual(pointNamed('T19', S19), { x: 18, y: 0 });
  assert.deepEqual(pointNamed('J9', S9), { x: 8, y: 0 });
  for (const no of ['I5', 'Q20', 'A0', 'K9', 'q16', 'Q016']) assert.equal(pointNamed(no, no === 'K9' ? S9 : S19), undefined, no);
  assert.equal(nameOf({ x: 15, y: 3 }, S19), 'Q16');
  for (let x = 0; x < 19; x++) for (let y = 0; y < 19; y++) assert.deepEqual(pointNamed(nameOf({ x, y }, S19), S19), { x, y });
});

test('a line: bold, italic and points, with words such as A1C or Q16x left as text', () => {
  assert.deepEqual(inline('Black **Q16** then *C3*, or _D4_; not A1C, Q16x, snake_case or 2*3*4', S19), [
    text('Black '),
    { kind: 'strong', children: [{ kind: 'point', name: 'Q16', point: { x: 15, y: 3 } }] },
    text(' then '),
    { kind: 'em', children: [{ kind: 'point', name: 'C3', point: { x: 2, y: 16 } }] },
    text(', or '),
    { kind: 'em', children: [{ kind: 'point', name: 'D4', point: { x: 3, y: 15 } }] },
    text('; not A1C, Q16x, snake_case or 2'),
    { kind: 'em', children: [text('3')] },
    text('4'),
  ]);
  assert.deepEqual(inline('Q16 is off a 9 board', S9), [text('Q16 is off a 9 board')]);
});

test('blocks: headings, paragraphs keeping their lines, and lists of each kind', () => {
  const blocks = readNotes('# Opening\nBlack plays\nslowly.\n\n- one\n* two\n1. first\n2) second\n### Small\n#### Four\nplain\r\n', S19);
  assert.deepEqual(blocks.map((b) => b.kind), ['heading', 'paragraph', 'list', 'list', 'heading', 'paragraph']);
  assert.deepEqual(blocks[0], { kind: 'heading', level: 1, children: [text('Opening')] });
  assert.deepEqual(blocks[1], { kind: 'paragraph', children: [text('Black plays'), { kind: 'break' }, text('slowly.')] });
  assert.deepEqual(blocks[2], { kind: 'list', ordered: false, items: [[text('one')], [text('two')]] });
  assert.deepEqual(blocks[3], { kind: 'list', ordered: true, items: [[text('first')], [text('second')]] });
  assert.deepEqual(blocks[4], { kind: 'heading', level: 3, children: [text('Small')] });
  // Four hashes aren't in the subset: plain text.
  assert.deepEqual(blocks[5], { kind: 'paragraph', children: [text('#### Four'), { kind: 'break' }, text('plain')] });
  assert.deepEqual(readNotes('', S19), []);
  assert.deepEqual(readNotes('\n \n', S19), []);
});

test('the toolbar: bold and italic wrap or unwrap, heading and list toggle lines, insert replaces the selection', () => {
  // Bold around a selection, and off again.
  let e = format('a big move', 2, 5, 'bold');
  assert.deepEqual(e, { text: 'a **big** move', start: 4, end: 7 });
  assert.deepEqual(format(e.text, e.start, e.end, 'bold'), { text: 'a big move', start: 2, end: 5 });
  // Italic at the caret: the marks either side of it.
  assert.deepEqual(format('ab', 1, 1, 'italic'), { text: 'a__b', start: 2, end: 2 });
  // Heading on the caret's line, and off.
  e = format('one\ntwo', 5, 5, 'heading');
  assert.deepEqual(e, { text: 'one\n## two', start: 8, end: 8 });
  assert.deepEqual(format(e.text, e.start, e.end, 'heading').text, 'one\ntwo');
  // List over the selected lines (a blank line left as it is), and off when they all are.
  e = format('a\n\nb\nc', 0, 4, 'list');
  assert.deepEqual(e, { text: '- a\n\n- b\nc', start: 0, end: 8 });
  assert.equal(format(e.text, 0, 8, 'list').text, 'a\n\nb\nc');
  assert.equal(format('- a\nb', 0, 5, 'list').text, '- a\n- b');
  assert.deepEqual(insert('play here', 5, 9, 'Q16'), { text: 'play Q16', start: 8, end: 8 });
});
