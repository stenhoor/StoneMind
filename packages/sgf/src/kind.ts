/**
 * Whether an SGF file is a game or a problem, from its root node (OPEN-QUESTIONS 20): players (PB, PW) or a result (RE)
 * make it a game; otherwise setup stones (AB, AW) make it a problem; anything else is a game. The rule is the Files app's,
 * now read from the parsed root node rather than searched for in the text, so a comment that mentions "PB[" no longer
 * counts.
 */
import { hasProperty, type SgfNode } from './tree.js';

export function sgfKind(root: SgfNode): { kind: 'game' | 'problem'; why: string } {
  const named = ([['PB', 'Black player'], ['PW', 'White player'], ['RE', 'result']] as const).filter(([p]) => hasProperty(root, p));
  if (named.length) return { kind: 'game', why: `It names the ${named.map(([p, what]) => `${what} (${p})`).join(', ')}.` };
  const setup = ['AB', 'AW'].filter((p) => hasProperty(root, p));
  if (setup.length) return { kind: 'problem', why: `It sets up stones (${setup.join(', ')}) and names no players or result.` };
  return { kind: 'game', why: 'It names no players, and sets up no stones.' };
}
