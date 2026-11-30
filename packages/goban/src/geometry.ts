/**
 * Where the board's parts go when drawn, without drawing anything: the view box, the lines, the star points and the
 * coordinates, for the whole board or a cropped part of it (a problem's corner or side).
 *
 * Units are the distance between two lines, and point (x, y) sits at (x, y), so a point needs no conversion. Around the
 * outermost points is a margin of half a stone and a little more. Coordinates, when shown, sit outside that margin, along
 * the top and the left, so stones never touch them.
 */
import type { Point } from './board.js';

/** A rectangle of points, edges included. */
export interface Region {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Line {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  /** Whether this line is the board's real edge. */
  readonly edge: boolean;
}

export interface Label {
  readonly x: number;
  readonly y: number;
  readonly text: string;
}

export interface Geometry {
  readonly width: number;
  readonly height: number;
  readonly region: Region;
  readonly viewBox: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly lines: readonly Line[];
  readonly stars: readonly Point[];
  readonly columns: readonly Label[];
  readonly rows: readonly Label[];
}

/** Half a stone, and a little more, around the outermost points. */
export const MARGIN = 0.6;
/** The band the coordinates sit in, outside the margin. */
export const COORDINATE_BAND = 0.75;

/**
 * A column's name: A to Z without I (as GTP and most Go programs name them), then AA, AB and so on, also without I,
 * for boards wider than 25.
 */
export function columnName(x: number): string {
  const letters = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
  if (x < letters.length) return letters[x]!;
  const n = x - letters.length;
  return letters[Math.floor(n / letters.length)]! + letters[n % letters.length]!;
}

/** A row's name: its number, counted from 1 at the bottom. */
export function rowName(y: number, height: number): string {
  return String(height - y);
}

/** A point's name, such as D4 (column, then row from the bottom). */
export function pointName(p: Point, height: number): string {
  return columnName(p.x) + rowName(p.y, height);
}

// The star points along one side of the board: the line they sit on, from each edge, and the middle where it's used.
function starLines(n: number): { edge: number | undefined; middle: number | undefined } {
  const edge = n >= 13 ? 3 : n >= 9 ? 2 : undefined;
  const middle = n % 2 === 1 && n >= 9 ? (n - 1) / 2 : undefined;
  return { edge, middle };
}

/**
 * The star points: on the 4th line from each corner on boards 13 and wider (the 3rd from 9 to 12), the centre where
 * both sides are odd, and the middle of each side on odd sides 15 and longer (as on 19×19). None below 9.
 */
export function starPoints(width: number, height: number): Point[] {
  const across = starLines(width);
  const down = starLines(height);
  if (across.edge === undefined || down.edge === undefined) return [];
  const xs = [across.edge, width - 1 - across.edge];
  const ys = [down.edge, height - 1 - down.edge];
  const points: Point[] = [];
  const add = (x: number, y: number) => {
    if (!points.some((p) => p.x === x && p.y === y)) points.push({ x, y });
  };
  for (const y of ys) for (const x of xs) add(x, y);
  if (across.middle !== undefined && down.middle !== undefined) add(across.middle, down.middle);
  if (across.middle !== undefined && width >= 15) for (const y of ys) add(across.middle, y);
  if (down.middle !== undefined && height >= 15) for (const x of xs) add(x, down.middle);
  return points.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The whole board, or the given part of it, laid out for drawing. */
export function geometry(width: number, height: number, options: { region?: Region; coordinates?: boolean } = {}): Geometry {
  const region = options.region ?? { left: 0, top: 0, right: width - 1, bottom: height - 1 };
  const { left, top, right, bottom } = region;
  for (const n of [left, top, right, bottom]) if (!Number.isInteger(n)) throw new RangeError('A region is whole points');
  if (left < 0 || top < 0 || right >= width || bottom >= height || left > right || top > bottom) {
    throw new RangeError(`The region (${left}, ${top}) to (${right}, ${bottom}) isn't on a ${width}×${height} board`);
  }
  const band = options.coordinates === false ? 0 : COORDINATE_BAND;
  const x0 = left - MARGIN;
  const y0 = top - MARGIN;
  const viewBox = { x: x0 - band, y: y0 - band, width: right - left + 2 * MARGIN + band, height: bottom - top + 2 * MARGIN + band };
  // Lines stop at the board's real edges and run on to the margin's edge where the crop cuts the board.
  const xStart = left === 0 ? left : x0;
  const xEnd = right === width - 1 ? right : right + MARGIN;
  const yStart = top === 0 ? top : y0;
  const yEnd = bottom === height - 1 ? bottom : bottom + MARGIN;
  const lines: Line[] = [];
  for (let y = top; y <= bottom; y++) lines.push({ x1: xStart, y1: y, x2: xEnd, y2: y, edge: y === 0 || y === height - 1 });
  for (let x = left; x <= right; x++) lines.push({ x1: x, y1: yStart, x2: x, y2: yEnd, edge: x === 0 || x === width - 1 });
  const inside = (p: Point) => p.x >= left && p.x <= right && p.y >= top && p.y <= bottom;
  const columns: Label[] = [];
  const rows: Label[] = [];
  if (band > 0) {
    for (let x = left; x <= right; x++) columns.push({ x, y: y0 - band / 2, text: columnName(x) });
    for (let y = top; y <= bottom; y++) rows.push({ x: x0 - band / 2, y, text: rowName(y, height) });
  }
  return { width, height, region, viewBox, lines, stars: starPoints(width, height).filter(inside), columns, rows };
}

/** The point nearest a place in the view's units, if it's within half a line of one in the region. */
export function pointAt(g: Geometry, x: number, y: number): Point | undefined {
  // `+ 0` turns Math.round's -0 (from -0.4) into 0.
  const p = { x: Math.round(x) + 0, y: Math.round(y) + 0 };
  const { left, top, right, bottom } = g.region;
  if (p.x < left || p.x > right || p.y < top || p.y > bottom) return undefined;
  if (Math.abs(x - p.x) > 0.5 || Math.abs(y - p.y) > 0.5) return undefined;
  return p;
}
