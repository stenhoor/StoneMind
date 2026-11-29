/**
 * Property values by type (FF[4], red-bean.com/sgf/sgf4.html, "Property Value Types"): decoding a value as held (escapes
 * in place, see `tree.ts`) and encoding a new one.
 *
 * - **Text** (`C`, `GC`): "\" makes the next character literal; "\" before a line break removes it (a soft line break);
 *   other line breaks are kept (LF, CR, CRLF and LFCR are each one line break, given here as "\n"); other white space
 *   is a space.
 * - **SimpleText** (`PB`, `RE`, `RU` and most game info): the same, but every line break is a space.
 * - **Compose** (`LB[dc:1]`, `AP[CGoban:3]`, `SZ[19:13]`, a point list's `AB[do:gq]`): two values split at the first
 *   ":" that isn't escaped.
 * - **Point** (Go): two letters, column then row, `a`–`z` for 0–25 and `A`–`Z` for 26–51, from the top left. A pass is
 *   an empty move, or FF[3]'s `tt` on boards up to 19×19.
 */

const TEXT = /\\(\r\n|\n\r|\n|\r)|\\([\s\S])|(\r\n|\n\r|\n|\r)|([\t\v\f])/g;

function decode(held: string, lineBreak: string): string {
  return held.replace(TEXT, (_m, soft?: string, escaped?: string, hard?: string) => {
    if (soft !== undefined) return '';
    if (escaped !== undefined) return /[\t\v\f]/.test(escaped) ? ' ' : escaped;
    if (hard !== undefined) return lineBreak;
    return ' ';
  });
}

/** A Text value (such as a comment): line breaks kept as "\n". */
export function decodeText(held: string): string {
  return decode(held, '\n');
}

/** A SimpleText value (such as a player's name): one line. */
export function decodeSimpleText(held: string): string {
  return decode(held, ' ');
}

/** A Text or SimpleText value, ready to hold: "\" and "]" escaped. */
export function encodeText(text: string): string {
  return text.replace(/[\\\]]/g, '\\$&');
}

/** One side of a Compose value, ready to hold: "\", "]" and ":" escaped. */
export function encodeComposePart(text: string): string {
  return text.replace(/[\\\]:]/g, '\\$&');
}

/** A Compose value's two sides (each still as held), or undefined if it has no ":" that isn't escaped. */
export function splitCompose(held: string): [string, string] | undefined {
  for (let i = 0; i < held.length; i++) {
    const c = held[i];
    if (c === '\\') i++;
    else if (c === ':') return [held.slice(0, i), held.slice(i + 1)];
  }
  return undefined;
}

/** A Number value (such as `HA`), or undefined if it isn't one. Space around it is allowed. */
export function decodeNumber(held: string): number | undefined {
  return /^\s*[+-]?\d+\s*$/.test(held) ? Number(held) : undefined;
}

/** A Real value (such as `KM` or `TM`), or undefined if it isn't one. Space around it is allowed. */
export function decodeReal(held: string): number | undefined {
  return /^\s*[+-]?(\d+(\.\d*)?|\.\d+)\s*$/.test(held) ? Number(held) : undefined;
}

export interface BoardSize {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The board size `SZ[]` gives (`SZ[19]` or `SZ[19:13]`, 1 to 52 a side), 19×19 when it's absent, or undefined if invalid. */
export function boardSize(held: string | undefined): BoardSize | undefined {
  if (held === undefined) return { width: 19, height: 19 };
  const parts = splitCompose(held);
  const width = decodeNumber(parts ? parts[0] : held);
  const height = parts ? decodeNumber(parts[1]) : width;
  const ok = (n: number | undefined): n is number => n !== undefined && n >= 1 && n <= 52;
  return ok(width) && ok(height) ? { width, height } : undefined;
}

function coordinate(c: number): number {
  if (c >= 97 && c <= 122) return c - 97;
  if (c >= 65 && c <= 90) return c - 65 + 26;
  return -1;
}

/** A Go point on a board of this size, or undefined if it isn't one there. */
export function decodePoint(held: string, size: BoardSize): Point | undefined {
  if (held.length !== 2) return undefined;
  const x = coordinate(held.charCodeAt(0));
  const y = coordinate(held.charCodeAt(1));
  return x >= 0 && y >= 0 && x < size.width && y < size.height ? { x, y } : undefined;
}

/** A Go move (`B[]` or `W[]`): a point, 'pass', or undefined if it's neither on a board of this size. */
export function decodeMove(held: string, size: BoardSize): Point | 'pass' | undefined {
  if (held === '' || (held === 'tt' && size.width <= 19 && size.height <= 19)) return 'pass';
  return decodePoint(held, size);
}

/** The point to hold for a Go point. */
export function encodePoint(point: Point): string {
  const letter = (n: number) => String.fromCharCode(n < 26 ? 97 + n : 65 + n - 26);
  return letter(point.x) + letter(point.y);
}

/**
 * A list of points (`AB`, `AW`, `AE` and markup such as `TR`), with FF[4]'s compressed rectangles (`[do:gq]`, its two
 * corners) expanded, in the order given; undefined if any value isn't a point or rectangle on a board of this size.
 */
export function expandPoints(held: readonly string[], size: BoardSize): Point[] | undefined {
  const out: Point[] = [];
  for (const value of held) {
    const parts = splitCompose(value);
    if (!parts) {
      const p = decodePoint(value, size);
      if (!p) return undefined;
      out.push(p);
      continue;
    }
    const a = decodePoint(parts[0], size);
    const b = decodePoint(parts[1], size);
    if (!a || !b) return undefined;
    for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) {
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) out.push({ x, y });
    }
  }
  return out;
}
