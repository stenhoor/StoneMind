// What the problem panel says (Milestone 6, step 4), free of the DOM: the workspace's name for its set, who plays, what
// a state means, and a try in the log.
import { nameOf } from '@stonemind/files';
import { pointName } from '@stonemind/goban';
import type { ProblemState, ProblemTry } from '@stonemind/session';
import type { SgfProblem } from '@stonemind/sgf';
import type { ProblemStatus } from './progress.js';

/** The workspace's name: the set's file without `.sgf`, or its folder's name. */
export function setName(path: string): string {
  if (path === '/') return 'Files';
  return nameOf(path).replace(/\.sgf$/i, '') || 'Problems';
}

/** Who plays first, as the panel says it. */
export function toPlayText(problem: SgfProblem): string {
  if (problem.toPlay === 'B') return 'Black to play.';
  if (problem.toPlay === 'W') return 'White to play.';
  return 'The file doesn’t say who plays first: Black does.';
}

/**
 * The headline for a state: what happened to the try shown. While a line goes on, it says nothing of right or wrong: a
 * wrong line may run on before it fails.
 */
export function stateText(state: ProblemState): string {
  switch (state.status) {
    case 'solved':
      return 'Solved.';
    case 'failed':
      return state.offFile ? 'Wrong: the file has no answer for this move.' : 'Wrong.';
    case 'free':
      return 'Play as you like: nothing is judged.';
    case 'solving':
      return 'Your move.';
  }
}

/** A try in the log: its outcome, its moves by name, and whether a hint was taken. */
export function tryText(t: ProblemTry, height: number): string {
  const outcome = t.outcome === 'solved' ? 'Solved' : t.outcome === 'failed' ? 'Wrong' : 'Solution shown';
  const who = (c: 'B' | 'W') => (c === 'B' ? 'Black' : 'White');
  const moves = t.moves.map((m) => (m.at === 'pass' ? `${who(m.colour)} passes` : `${who(m.colour)} ${pointName(m.at, height)}`)).join(', ');
  return `${outcome}${t.hint ? ', with a hint' : ''}: ${moves}`;
}

/** Where the problem shown is in its set: "Problem 3 of 12", with its file when the set is a folder. */
export function placeText(at: number, count: number, file: string | null): string {
  return `Problem ${at + 1} of ${count}${file ? ` · ${nameOf(file)}` : ''}`;
}

/** A problem's status, in words. */
export function statusText(status: ProblemStatus): string {
  return status === 'solved' ? 'Solved' : status === 'tried' ? 'Not solved yet' : 'Not tried';
}

/** Paths in order, numbers by value: ggg-easy-9 before ggg-easy-10, and ggg-easy-99 before ggg-easy-100. */
export function byPath(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true });
}
