/**
 * Writes game trees as SGF text. Values are written as they are held (see `tree.ts`), so a file read and written back
 * keeps every property and value; only the layout changes: a line of play is one sequence, one node per line, and a
 * game tree opens only where variations start. Iterative, so deep trees don't overflow the stack.
 */
import type { SgfNode } from './tree.js';

// A whole value as held: anything but "\" and "]", or "\" and the character it escapes.
const HELD_VALUE = /^(?:[^\\\]]|\\[\s\S])*$/;
const ID = /^[A-Z]+$/;

function writeNode(node: SgfNode, out: string[]): void {
  out.push(';');
  for (const p of node.properties) {
    if (!ID.test(p.id)) throw new Error(`"${p.id}" is not an FF[4] property name (uppercase letters only)`);
    if (p.values.length === 0) throw new Error(`${p.id} has no value`);
    out.push(p.id);
    for (const v of p.values) {
      if (!HELD_VALUE.test(v)) throw new Error(`${p.id}[${v}] is not escaped: encode it first (values.ts)`);
      out.push('[', v, ']');
    }
  }
}

function writeTree(root: SgfNode, out: string[]): void {
  // Each open game tree that has variations: its children, and the next one to write.
  const open: Array<{ children: readonly SgfNode[]; next: number }> = [];
  let node: SgfNode | undefined = root;
  out.push('(');
  for (;;) {
    if (node) {
      writeNode(node, out);
      while (node.children.length === 1) {
        node = node.children[0]!;
        out.push('\n');
        writeNode(node, out);
      }
      if (node.children.length === 0) out.push(')');
      else open.push({ children: node.children, next: 0 });
      node = undefined;
    }
    const top = open.at(-1);
    if (!top) break;
    if (top.next < top.children.length) {
      node = top.children[top.next++]!;
      out.push('\n(');
    } else {
      open.pop();
      out.push(')');
    }
  }
  out.push('\n');
}

/** SGF text for a collection of game trees. */
export function writeSgf(trees: readonly SgfNode[]): string {
  const out: string[] = [];
  for (const root of trees) writeTree(root, out);
  return out.join('');
}
