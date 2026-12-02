/**
 * Whether an SGF file is a game or a problem, from its root node (OPEN-QUESTIONS 20 and 58): players (PB, PW) or a
 * result (RE) make it a game; otherwise setup stones (AB, AW) make it a problem; otherwise, a root each of whose
 * children sets up stones makes it a set of problems (the classical collections, `docs/reports/problem-sources.md`);
 * anything else is a game. The rule is the Files app's, read from the parsed root node rather than searched for in the
 * text, so a comment that mentions "PB[" doesn't count. The last case needs the root's children: a root read alone
 * (`parseRootNode`) has none.
 */
import { isProblemSet } from './problem.js';
import { hasProperty, type SgfNode } from './tree.js';

export function sgfKind(root: SgfNode): { kind: 'game' | 'problem'; why: string } {
  const named = ([['PB', 'Black player'], ['PW', 'White player'], ['RE', 'result']] as const).filter(([p]) => hasProperty(root, p));
  if (named.length) return { kind: 'game', why: `It names the ${named.map(([p, what]) => `${what} (${p})`).join(', ')}.` };
  const setup = ['AB', 'AW'].filter((p) => hasProperty(root, p));
  if (setup.length) return { kind: 'problem', why: `It sets up stones (${setup.join(', ')}) and names no players or result.` };
  if (isProblemSet(root)) {
    const n = root.children.length;
    return { kind: 'problem', why: `It holds ${n} problem${n === 1 ? '' : 's'}, each setting up stones, and names no players or result.` };
  }
  return { kind: 'game', why: 'It names no players, and sets up no stones.' };
}
