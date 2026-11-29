/**
 * Reads SGF text into game trees (FF[4], red-bean.com/sgf/sgf4.html):
 *
 *   Collection = GameTree { GameTree }      GameTree = "(" Sequence { GameTree } ")"
 *   Sequence   = Node { Node }              Node     = ";" { Property }
 *   Property   = PropIdent PropValue { PropValue }      PropValue = "[" CValueType "]"
 *
 * White space may appear between any of these. Values are kept as written (see `tree.ts`). Unknown properties are kept,
 * as FF[4] asks.
 *
 * It accepts what real files do that FF[4] doesn't allow only where a sample file needs it, with a warning each time.
 * Each tolerance names the file that needed it (`test/fixtures/`):
 * - **Lowercase letters in a property's name** (`igs.sgf`, IGS's `CoPyright[]`): FF[3] made only the uppercase letters
 *   significant (red-bean.com/sgf/ff1_3/ff3.html), so `CoPyright` is read as `CP`.
 * - **A property given twice in one node** (`fox-1.sgf` and `fox-2.sgf`, Fox's two `AP[]`): FF[4] allows one, but both
 *   are kept, in order.
 *
 * Anything else that breaks the grammar is an `SgfError` with its line and column. The reader is iterative, so long
 * games written as deeply nested variations (as OGS writes every game) don't overflow the stack.
 */
import type { SgfNode, SgfProperty } from './tree.js';

export interface SgfWarning {
  readonly message: string;
  /** Where in the text, counted in UTF-16 code units from 0; line and column count from 1. */
  readonly offset: number;
  readonly line: number;
  readonly column: number;
}

export interface SgfParseResult {
  readonly trees: SgfNode[];
  readonly warnings: SgfWarning[];
}

export class SgfError extends Error {
  readonly offset: number;
  readonly line: number;
  readonly column: number;
  constructor(reason: string, text: string, offset: number) {
    const { line, column } = locate(text, offset);
    super(`${reason} (line ${line}, column ${column})`);
    this.name = 'SgfError';
    this.offset = offset;
    this.line = line;
    this.column = column;
  }
}

/** Where `offset` is, counting lines on from `from` (a place already located), or from the start. */
function locate(text: string, offset: number, from: Located = { offset: 0, line: 1, start: 0 }): Located & { column: number } {
  let { line, start } = from;
  for (let i = from.offset; i < offset && i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 10 || (c === 13 && text.charCodeAt(i + 1) !== 10)) {
      line++;
      start = i + 1;
    }
  }
  return { offset, line, start, column: offset - start + 1 };
}
interface Located {
  readonly offset: number;
  readonly line: number;
  /** Where that line starts. */
  readonly start: number;
}

// Space, tab, line feed, vertical tab, form feed, carriage return.
const isSpace = (c: number): boolean => c === 32 || (c >= 9 && c <= 13);
const IDENT = /[A-Za-z]+/y;
// A value's text: anything but "\" and "]", or "\" and the character it escapes.
const VALUE = /(?:[^\\\]]+|\\[\s\S])*/y;

interface Tree {
  /** The last node of this game tree's sequence so far. */
  last: SgfNode | undefined;
  /** The node this game tree's sequence continues from (a variation's parent), if any. */
  readonly parent: SgfNode | undefined;
  /** Whether a variation has started, after which the sequence can't continue. */
  variations: boolean;
}

// The reader builds nodes in place, so their arrays are mutable here; callers see the readonly types.
type Building = { properties: SgfProperty[]; children: SgfNode[] };

class Reader {
  private i = 0;
  readonly warnings: SgfWarning[] = [];
  // The last place a warning was located; warnings come in text order, so each counts lines on from the last.
  private located: Located | undefined;

  constructor(private readonly text: string) {
    if (text.charCodeAt(0) === 0xfeff) this.i = 1;
  }

  private fail(reason: string, at = this.i): never {
    throw new SgfError(reason, this.text, at);
  }

  private warn(message: string, at: number): void {
    const here = locate(this.text, at, this.located);
    this.located = here;
    this.warnings.push({ message, offset: at, line: here.line, column: here.column });
  }

  private skipSpace(): void {
    while (this.i < this.text.length && isSpace(this.text.charCodeAt(this.i))) this.i++;
  }

  /** Reads a collection; with `firstNodeOnly`, stops after the first node (the text may end there or anywhere after). */
  read(firstNodeOnly: boolean): SgfNode[] {
    const { text } = this;
    const roots: SgfNode[] = [];
    const open: Tree[] = [];
    this.skipSpace();
    if (text[this.i] !== '(') this.fail('An SGF file starts with "(", after any white space');
    for (;;) {
      this.skipSpace();
      if (this.i >= text.length) break;
      const c = text.charCodeAt(this.i);
      const top = open[open.length - 1];
      if (c === 40 /* ( */) {
        if (top) {
          if (!top.last) this.fail('A game tree starts with a node (";") before any variation');
          top.variations = true;
        }
        open.push({ last: undefined, parent: top?.last, variations: false });
        this.i++;
      } else if (c === 41 /* ) */) {
        if (!top) this.fail('A ")" with no game tree open');
        if (!top.last) this.fail('An empty game tree: "(" must be followed by a node (";")');
        open.pop();
        this.i++;
      } else if (c === 59 /* ; */) {
        if (!top) this.fail('A node (";") outside a game tree');
        if (top.variations) this.fail('A node after a variation: a game tree\'s nodes come before its variations');
        const node: Building = { properties: [], children: [] };
        if (top.last) (top.last as Building).children.push(node);
        else if (top.parent) (top.parent as Building).children.push(node);
        else roots.push(node);
        top.last = node;
        this.i++;
        this.properties(node);
        if (firstNodeOnly) return roots;
      } else if (!top) {
        this.fail('Text after the last game tree');
      } else {
        this.fail(`"${text[this.i]}" where a node (";"), a variation ("(") or the end of a game tree (")") should be`);
      }
    }
    if (open.length > 0) this.fail('The text ends inside a game tree (a ")" is missing)');
    return roots;
  }

  private properties(node: Building): void {
    const { text } = this;
    for (;;) {
      this.skipSpace();
      IDENT.lastIndex = this.i;
      const ident = IDENT.exec(text)?.[0];
      if (!ident) return;
      const at = this.i;
      this.i += ident.length;
      const id = /[a-z]/.test(ident) ? ident.replace(/[a-z]+/g, '') : ident;
      if (id === '') this.fail(`"${ident}" is not a property: a property's name has uppercase letters`, at);
      if (id !== ident) this.warn(`"${ident}" read as ${id}: FF[3] ignores lowercase letters in a property's name, and FF[4] allows none`, at);
      if (node.properties.some((p) => p.id === id)) this.warn(`${id} is given twice in one node, which FF[4] doesn't allow; both are kept`, at);
      const values: string[] = [];
      for (;;) {
        this.skipSpace();
        if (text[this.i] !== '[') break;
        const start = this.i;
        VALUE.lastIndex = start + 1;
        VALUE.exec(text);
        const end = VALUE.lastIndex;
        if (text[end] !== ']') this.fail(`${id}'s value has no closing "]"`, start);
        values.push(text.slice(start + 1, end));
        this.i = end + 1;
      }
      if (values.length === 0) this.fail(`${id} has no value ("[...]")`, this.i);
      node.properties.push({ id, values });
    }
  }
}

/** Reads SGF text: every game tree in it, and a warning for each thing it accepted that FF[4] doesn't allow. */
export function parseSgf(text: string): SgfParseResult {
  const reader = new Reader(text);
  const trees = reader.read(false);
  return { trees, warnings: reader.warnings };
}

/**
 * Reads only the first game tree's root node, where a file's game info is: the rest of the text isn't read, so it may
 * be cut short (the first part of a large file).
 */
export function parseRootNode(text: string): { node: SgfNode; warnings: SgfWarning[] } {
  const reader = new Reader(text);
  const [node] = reader.read(true);
  if (!node) throw new SgfError('No game tree', text, text.length);
  return { node, warnings: reader.warnings };
}
