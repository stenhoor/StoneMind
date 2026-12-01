// The notes' Markdown (build plan, Milestone 5, step 5; design doc, "Notes"), free of the DOM: our own small reader for
// the subset the notes toolbar writes, and the toolbar's edits. No outside code (CLAUDE.md).
//
// The subset: headings (#, ## and ###), paragraphs, lists ("- " or "* ", and "1. "), bold (**text**) and italic
// (*text* or _text_). Anything else is plain text. A paragraph keeps its line breaks, since comments written by other
// Go programs are plain text whose lines mean something. Board points written in the text, such as Q11, are found by
// the board's size: a column letter (A to Z without I) and a row number on the board.
import { type Point, columnName } from '@stonemind/goban';

export type Inline =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'break' }
  | { readonly kind: 'strong'; readonly children: readonly Inline[] }
  | { readonly kind: 'em'; readonly children: readonly Inline[] }
  | { readonly kind: 'point'; readonly name: string; readonly point: Point };

export type Block =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3; readonly children: readonly Inline[] }
  | { readonly kind: 'paragraph'; readonly children: readonly Inline[] }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly (readonly Inline[])[] };

export interface BoardSize {
  readonly width: number;
  readonly height: number;
}

const COLUMNS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';

/** The point a name such as Q11 names on a board of this size, if it names one. */
export function pointNamed(name: string, size: BoardSize): Point | undefined {
  const m = /^([A-HJ-Z])(\d{1,2})$/.exec(name);
  if (!m) return undefined;
  const x = COLUMNS.indexOf(m[1]!);
  const row = Number(m[2]);
  if (x < 0 || x >= size.width || row < 1 || row > size.height) return undefined;
  return { x, y: size.height - row };
}

/** A point's name, as the notes write it. */
export function nameOf(p: Point, size: BoardSize): string {
  return columnName(p.x) + String(size.height - p.y);
}

/** Text with its board points found. */
function points(text: string, size: BoardSize): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(/(?<![A-Za-z0-9])([A-HJ-Z]\d{1,2})(?![A-Za-z0-9])/g)) {
    const point = pointNamed(m[1]!, size);
    if (!point) continue;
    if (m.index > at) out.push({ kind: 'text', text: text.slice(at, m.index) });
    out.push({ kind: 'point', name: m[1]!, point });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) });
  return out;
}

// Bold first, then italic with * or with _ (an underscore only at a word's edges, so snake_case stays as it is).
const EMPHASIS = /\*\*(?=\S)(.+?)(?<=\S)\*\*|\*(?=\S)(.+?)(?<=\S)\*|(?<![A-Za-z0-9])_(?=\S)(.+?)(?<=\S)_(?![A-Za-z0-9])/g;

/** A line's text, read for bold, italic and board points. */
export function inline(text: string, size: BoardSize): Inline[] {
  const out: Inline[] = [];
  let at = 0;
  for (const m of text.matchAll(EMPHASIS)) {
    if (m.index > at) out.push(...points(text.slice(at, m.index), size));
    if (m[1] !== undefined) out.push({ kind: 'strong', children: inline(m[1], size) });
    else out.push({ kind: 'em', children: inline(m[2] ?? m[3]!, size) });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(...points(text.slice(at), size));
  return out;
}

const HEADING = /^(#{1,3})\s+(.*)$/;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

/** Notes, read as blocks. */
export function readNotes(text: string, size: BoardSize): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: Inline[][] } | null = null;
  const endParagraph = () => {
    if (!paragraph.length) return;
    const children: Inline[] = [];
    paragraph.forEach((line, i) => {
      if (i > 0) children.push({ kind: 'break' });
      children.push(...inline(line, size));
    });
    blocks.push({ kind: 'paragraph', children });
    paragraph = [];
  };
  const endList = () => {
    if (list) blocks.push({ kind: 'list', ordered: list.ordered, items: list.items });
    list = null;
  };
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const heading = HEADING.exec(line);
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    if (!line.trim()) {
      endParagraph();
      endList();
    } else if (heading) {
      endParagraph();
      endList();
      blocks.push({ kind: 'heading', level: heading[1]!.length as 1 | 2 | 3, children: inline(heading[2]!, size) });
    } else if (bullet || numbered) {
      endParagraph();
      const ordered = !!numbered;
      if (list && list.ordered !== ordered) endList();
      list ??= { ordered, items: [] };
      list.items.push(inline((bullet ?? numbered)![1]!, size));
    } else {
      endList();
      paragraph.push(line);
    }
  }
  endParagraph();
  endList();
  return blocks;
}

// ---------------------------------------------------------------- the toolbar's edits

export type Format = 'heading' | 'bold' | 'italic' | 'list';

export interface Edit {
  readonly text: string;
  /** The selection afterwards. */
  readonly start: number;
  readonly end: number;
}

/** The start of the line `at` is on, and the end of the line `to` is on. */
function lines(text: string, at: number, to: number): [number, number] {
  const start = text.lastIndexOf('\n', at - 1) + 1;
  const n = text.indexOf('\n', to);
  return [start, n < 0 ? text.length : n];
}

/**
 * A toolbar button's edit of the text and its selection. Bold and italic wrap the selection (or put the marks either
 * side of the caret, which goes between them), or take them off if it already has them. Heading makes the caret's line
 * a heading (##), or a plain line again. List makes each selected line a list item, or plain lines again.
 */
export function format(text: string, start: number, end: number, kind: Format): Edit {
  if (kind === 'bold' || kind === 'italic') {
    const mark = kind === 'bold' ? '**' : '_';
    const before = text.slice(start - mark.length, start);
    const after = text.slice(end, end + mark.length);
    if (before === mark && after === mark) {
      return { text: text.slice(0, start - mark.length) + text.slice(start, end) + text.slice(end + mark.length), start: start - mark.length, end: end - mark.length };
    }
    return { text: text.slice(0, start) + mark + text.slice(start, end) + mark + text.slice(end), start: start + mark.length, end: end + mark.length };
  }
  const [from, to] = lines(text, start, end);
  const chosen = text.slice(from, to).split('\n');
  let changed: string[];
  if (kind === 'heading') {
    changed = chosen.map((l) => (HEADING.test(l) ? l.replace(/^#{1,3}\s+/, '') : `## ${l}`));
  } else {
    const all = chosen.every((l) => BULLET.test(l) || !l.trim());
    changed = chosen.map((l) => (!l.trim() ? l : all ? l.replace(/^\s*[-*]\s+/, '') : `- ${l.replace(/^\s*[-*]\s+/, '')}`));
  }
  const replaced = changed.join('\n');
  const grown = replaced.length - (to - from);
  return { text: text.slice(0, from) + replaced + text.slice(to), start: start === end ? end + grown : from, end: end + grown };
}

/** Inserts text at the selection (replacing it), the caret after it. */
export function insert(text: string, start: number, end: number, what: string): Edit {
  const at = start + what.length;
  return { text: text.slice(0, start) + what + text.slice(end), start: at, end: at };
}
