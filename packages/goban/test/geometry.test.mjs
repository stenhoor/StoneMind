// Where the board's parts go when drawn: names, star points, lines, coordinates, the cropped view, and finding a point.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COORDINATE_BAND, MARGIN, columnName, geometry, pointAt, pointName, rowName, starPoints } from '../dist/index.js';

const at = (x, y) => ({ x, y });

test('column names skip I, then run on in pairs; rows count from 1 at the bottom', () => {
  assert.equal(Array.from({ length: 19 }, (_, x) => columnName(x)).join(''), 'ABCDEFGHJKLMNOPQRST');
  assert.equal(columnName(24), 'Z');
  assert.equal(columnName(25), 'AA');
  assert.equal(columnName(33), 'AJ');
  assert.equal(columnName(51), 'BB');
  assert.equal(rowName(0, 19), '19');
  assert.equal(rowName(18, 19), '1');
  assert.equal(pointName(at(3, 15), 19), 'D4');
  assert.equal(pointName(at(8, 0), 9), 'J9');
});

test('star points: 9 on 19×19, 5 on 13×13 and 9×9, none below 9', () => {
  const name = (w, h) => starPoints(w, h).map((p) => pointName(p, h)).join(' ');
  assert.equal(name(19, 19), 'D16 K16 Q16 D10 K10 Q10 D4 K4 Q4');
  assert.equal(name(13, 13), 'D10 K10 G7 D4 K4');
  assert.equal(name(9, 9), 'C7 G7 E5 C3 G3');
  assert.equal(starPoints(7, 7).length, 0);
  assert.equal(starPoints(19, 5).length, 0);
  // A rectangle: each side by its own length; the centre only where both are odd.
  assert.equal(name(19, 9), 'D7 K7 Q7 K5 D3 K3 Q3');
  assert.equal(name(10, 10), 'C8 H8 C3 H3');
});

test('the whole board: a line per row and column, edges marked, coordinates outside the margin', () => {
  const g = geometry(19, 19);
  assert.equal(g.lines.length, 38);
  assert.equal(g.lines.filter((l) => l.edge).length, 4);
  for (const l of g.lines) assert.ok([l.x1, l.y1, l.x2, l.y2].every((v) => v >= 0 && v <= 18));
  assert.deepEqual(g.viewBox, { x: -MARGIN - COORDINATE_BAND, y: -MARGIN - COORDINATE_BAND, width: 18 + 2 * MARGIN + COORDINATE_BAND, height: 18 + 2 * MARGIN + COORDINATE_BAND });
  assert.equal(g.columns.map((c) => c.text).join(''), 'ABCDEFGHJKLMNOPQRST');
  assert.deepEqual(g.rows.map((r) => r.text), Array.from({ length: 19 }, (_, i) => String(19 - i)));
  // Coordinates sit beyond half a stone from the outermost points.
  for (const c of g.columns) assert.ok(c.y < -0.5);
  for (const r of g.rows) assert.ok(r.x < -0.5);
  const plain = geometry(9, 9, { coordinates: false });
  assert.equal(plain.columns.length + plain.rows.length, 0);
  assert.deepEqual(plain.viewBox, { x: -MARGIN, y: -MARGIN, width: 8 + 2 * MARGIN, height: 8 + 2 * MARGIN });
});

test('a cropped view: real edges drawn, lines run on past the other sides', () => {
  // The lower right corner of a 19×19 board, from K10.
  const g = geometry(19, 19, { region: { left: 9, top: 9, right: 18, bottom: 18 } });
  const rows = g.lines.filter((l) => l.y1 === l.y2);
  const columns = g.lines.filter((l) => l.x1 === l.x2);
  assert.equal(rows.length, 10);
  assert.equal(columns.length, 10);
  // Each row runs from past the crop's left side to the right edge; each column from past the top to the bottom edge.
  for (const l of rows) assert.deepEqual([l.x1, l.x2], [9 - MARGIN, 18]);
  for (const l of columns) assert.deepEqual([l.y1, l.y2], [9 - MARGIN, 18]);
  assert.deepEqual(g.lines.filter((l) => l.edge).map((l) => [l.x1, l.y1, l.x2, l.y2]), [[9 - MARGIN, 18, 18, 18], [18, 9 - MARGIN, 18, 18]]);
  assert.equal(g.columns.map((c) => c.text).join(''), 'KLMNOPQRST');
  assert.equal(g.rows.at(-1).text, '1');
  assert.deepEqual(g.stars.map((p) => pointName(p, 19)), ['K10', 'Q10', 'K4', 'Q4']);
  assert.throws(() => geometry(19, 19, { region: { left: 9, top: 9, right: 19, bottom: 18 } }), RangeError);
  assert.throws(() => geometry(9, 9, { region: { left: 5, top: 0, right: 4, bottom: 8 } }), RangeError);
});

test('finding the point under a place: within half a line, inside the region', () => {
  const g = geometry(19, 19, { region: { left: 0, top: 0, right: 8, bottom: 8 } });
  assert.deepEqual(pointAt(g, 3.4, 2.6), at(3, 3));
  assert.deepEqual(pointAt(g, -0.4, 0), at(0, 0));
  assert.equal(pointAt(g, -0.6, 0), undefined);
  assert.equal(pointAt(g, 9, 0), undefined);
  assert.equal(pointAt(g, 8.6, 0), undefined);
});
