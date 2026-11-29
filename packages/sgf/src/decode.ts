/**
 * An SGF file's bytes as text, in the character set its `CA[]` names (FF[4]: RFC 1345 names; any label the platform's
 * `TextDecoder` knows is taken).
 *
 * Without `CA[]`, FF[4]'s default is ISO-8859-1, but Fox writes UTF-8 without one (`fox-1.sgf` and `fox-2.sgf`, with
 * Chinese ranks such as `BR[15级]`). So a file without `CA[]` is read as UTF-8 when its bytes are valid UTF-8, with a
 * warning when it has any character outside ASCII, and as ISO-8859-1 otherwise.
 */
import { parseRootNode } from './parse.js';
import { propertyValue } from './tree.js';
import { decodeSimpleText } from './values.js';

export interface DecodedSgf {
  readonly text: string;
  /** The character set it was read in: the `CA[]` label, 'UTF-8' or 'ISO-8859-1'. */
  readonly charset: string;
  readonly warnings: string[];
}

/** The `CA[]` value in a file's root node, read with its bytes taken one to one as characters. */
function declaredCharset(bytes: Uint8Array): string | undefined {
  // ISO-8859-1 maps each byte to one character, so SGF's own characters (all ASCII) read as themselves.
  const head = new TextDecoder('iso-8859-1').decode(bytes.subarray(0, 64 * 1024));
  try {
    const held = propertyValue(parseRootNode(head).node, 'CA');
    const label = held === undefined ? '' : decodeSimpleText(held).trim();
    return label === '' ? undefined : label;
  } catch {
    return undefined;
  }
}

/** Decodes an SGF file's bytes (a UTF-8 byte order mark is dropped). */
export function decodeSgf(bytes: Uint8Array): DecodedSgf {
  const warnings: string[] = [];
  const declared = declaredCharset(bytes);
  if (declared !== undefined) {
    try {
      return { text: new TextDecoder(declared).decode(bytes), charset: declared, warnings };
    } catch {
      warnings.push(`CA[${declared}] isn't a character set this platform can read, so the file was read as if it named none`);
    }
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (declared === undefined && /[^\u0000-\u007f]/.test(text)) {
      warnings.push('The file names no character set (CA[]); it was read as UTF-8, which its bytes are, not FF[4]\'s default ISO-8859-1');
    }
    return { text, charset: 'UTF-8', warnings };
  } catch {
    return { text: new TextDecoder('iso-8859-1').decode(bytes), charset: 'ISO-8859-1', warnings };
  }
}
