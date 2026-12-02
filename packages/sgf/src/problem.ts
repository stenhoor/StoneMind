/**
 * Problems as their files hold them (Milestone 6, step 2; the conventions are from `docs/reports/problem-sources.md`).
 *
 * Where problems are in a file:
 * - a game tree whose root sets up stones (`AB`, `AW`) is one problem, its answers the root's children;
 * - a game tree whose root sets up none, but each of whose children does, is a set of problems, one in each child
 *   (the classical collections passed around as SGF);
 * - a file may hold several game trees, each read so.
 *
 * How a file marks its answers, worked out for each problem from its answers' comments:
 * - **`RIGHT`** (goproblems.com): a node whose comment has the word `RIGHT` is where a right answer is reached. The
 *   word is for the reader, not the player, and is taken out of the comment, with goproblems.com's other markers
 *   (`NOTTHIS`, `FORCE`). A `NOTTHIS` line is wrong anyway, since it isn't marked right, and a move the file has no
 *   answer for is wrong (`FORCE` is the rule for every problem).
 * - **"Correct"** (GoGameGuru): a node whose comment starts with "Correct" is where a right answer is reached.
 * - **No answers:** the problem has no moves (the classical collections).
 * - **Unreadable:** it has moves, but neither mark, so which are right can't be told; every move is marked unknown.
 * Any line that doesn't reach a right answer is wrong, whichever player's move it ends with.
 */
import { hasProperty, propertyValue, propertyValues, type SgfNode } from './tree.js';
import { boardSize, decodeMove, decodeText, expandPoints, type BoardSize, type Point } from './values.js';

export type ProblemAnswers = 'right-word' | 'correct-comment' | 'none' | 'unreadable';

export interface ProblemNode {
  /** The move, if the node has one that can be read. */
  readonly move?: { readonly colour: 'B' | 'W'; readonly at: Point | 'pass' };
  /** The node's comment, with the file's markers taken out; absent if empty. */
  readonly comment?: string;
  /**
   * `right`: a right answer is reached here, or after it on some line. `wrong`: no line through it reaches one.
   * `unknown`: the file's answers can't be read.
   */
  readonly mark: 'right' | 'wrong' | 'unknown';
  /** Whether a right answer is reached here: the problem is solved. */
  readonly solves: boolean;
  /** The nodes after it, in the file's order (so a node's place here is its place among the SGF node's children). */
  readonly next: readonly ProblemNode[];
}

export interface SgfProblem {
  /** Which game tree of the file it's in. */
  readonly tree: number;
  /** Where its position is, as the child taken at each step from the tree's root: `[]` for the root itself. */
  readonly route: readonly number[];
  readonly size: BoardSize;
  /** The stones on the board when the problem starts: the setup of its node and of every node above it. */
  readonly black: readonly Point[];
  readonly white: readonly Point[];
  /** Who plays first, and how that was found; absent if the file doesn't say. */
  readonly toPlay?: 'B' | 'W';
  readonly toPlayFrom?: 'PL' | 'first move' | 'comment';
  /** The problem's comment (such as "Black to live"), with the file's markers taken out; absent if empty. */
  readonly goal?: string;
  readonly answers: ProblemAnswers;
  /** What `answers` means, in a sentence a player can read. */
  readonly why: string;
  /** The answers: the nodes after the problem's. */
  readonly next: readonly ProblemNode[];
}

const RIGHT = /\bRIGHT\b/;
const MARKERS = /\b(RIGHT|NOTTHIS|FORCE)\b/g;
const CORRECT = /^\s*correct\b/i;
const TO_PLAY = /\b(black|white)\s+to\s+(?:play|move|live|kill|win|capture|connect|escape|save)\b/i;

const WHY: Readonly<Record<ProblemAnswers, string>> = {
  'right-word': 'Right answers are marked RIGHT in the file.',
  'correct-comment': 'Right answers are marked "Correct" in the file.',
  none: 'The file gives no answers to this problem.',
  unreadable: 'The file gives moves for this problem, but doesn\'t mark which are right, so its answers can\'t be read.',
};

const sets = (node: SgfNode) => hasProperty(node, 'AB') || hasProperty(node, 'AW');

function comment(node: SgfNode): string | undefined {
  const held = propertyValue(node, 'C');
  return held === undefined ? undefined : decodeText(held);
}

/** Every comment below these nodes. */
function* comments(nodes: readonly SgfNode[]): Generator<string> {
  const stack = [...nodes];
  for (let node = stack.pop(); node; node = stack.pop()) {
    const c = comment(node);
    if (c !== undefined) yield c;
    stack.push(...node.children);
  }
}

function hasMoves(nodes: readonly SgfNode[]): boolean {
  const stack = [...nodes];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (hasProperty(node, 'B') || hasProperty(node, 'W')) return true;
    stack.push(...node.children);
  }
  return false;
}

function answersOf(nodes: readonly SgfNode[]): ProblemAnswers {
  const all = [...comments(nodes)];
  if (all.some((c) => RIGHT.test(c))) return 'right-word';
  if (all.some((c) => CORRECT.test(c))) return 'correct-comment';
  return hasMoves(nodes) ? 'unreadable' : 'none';
}

function clean(text: string | undefined, answers: ProblemAnswers): string | undefined {
  if (text === undefined) return undefined;
  const out = (answers === 'right-word' ? text.replace(MARKERS, '') : text).replace(/[ \t]+$/gm, '').trim();
  return out === '' ? undefined : out;
}

function move(node: SgfNode, size: BoardSize): ProblemNode['move'] {
  for (const colour of ['B', 'W'] as const) {
    const held = propertyValue(node, colour);
    if (held === undefined) continue;
    const at = decodeMove(held, size);
    return at === undefined ? undefined : { colour, at };
  }
  return undefined;
}

/** The answer tree below a problem, marked. Iterative, children before parents, as long lines are deep. */
function mark(nodes: readonly SgfNode[], answers: ProblemAnswers, size: BoardSize): ProblemNode[] {
  const solves = (node: SgfNode) => {
    const c = comment(node);
    if (c === undefined) return false;
    return answers === 'right-word' ? RIGHT.test(c) : answers === 'correct-comment' && CORRECT.test(c);
  };
  const built = new Map<SgfNode, ProblemNode>();
  const order: SgfNode[] = [];
  const stack = [...nodes];
  for (let node = stack.pop(); node; node = stack.pop()) {
    order.push(node);
    stack.push(...node.children);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const node = order[i]!;
    const next = node.children.map((c) => built.get(c)!);
    const solved = solves(node);
    const m = move(node, size);
    const c = clean(comment(node), answers);
    built.set(node, {
      ...(m ? { move: m } : {}),
      ...(c !== undefined ? { comment: c } : {}),
      mark: answers === 'unreadable' ? 'unknown' : solved || next.some((n) => n.mark === 'right') ? 'right' : 'wrong',
      solves: solved,
      next,
    });
  }
  return nodes.map((n) => built.get(n)!);
}

function firstMove(nodes: readonly ProblemNode[]): 'B' | 'W' | undefined {
  const stack = [...nodes].reverse();
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.move) return node.move.colour;
    stack.push(...[...node.next].reverse());
  }
  return undefined;
}

function problem(tree: number, route: number[], path: readonly SgfNode[], size: BoardSize): SgfProblem {
  const node = path[path.length - 1]!;
  const stones = new Map<string, 'B' | 'W'>();
  for (const n of path) {
    for (const [id, colour] of [['AE', undefined], ['AB', 'B'], ['AW', 'W']] as const) {
      for (const p of expandPoints(propertyValues(n, id), size) ?? []) {
        const key = `${p.x},${p.y}`;
        if (colour) stones.set(key, colour);
        else stones.delete(key);
      }
    }
  }
  const points = (colour: 'B' | 'W') =>
    [...stones].filter(([, c]) => c === colour).map(([key]) => {
      const [x, y] = key.split(',').map(Number) as [number, number];
      return { x, y };
    });
  const answers = answersOf(node.children);
  const next = mark(node.children, answers, size);
  const goal = clean(comment(node), answers);
  const pl = propertyValue(node, 'PL')?.trim().toUpperCase();
  const said = goal === undefined ? undefined : TO_PLAY.exec(goal)?.[1];
  const first = firstMove(next);
  let toPlay: SgfProblem['toPlay'];
  let toPlayFrom: SgfProblem['toPlayFrom'];
  if (pl === 'B' || pl === 'W') [toPlay, toPlayFrom] = [pl, 'PL'];
  else if (first) [toPlay, toPlayFrom] = [first, 'first move'];
  else if (said) [toPlay, toPlayFrom] = [said.toLowerCase() === 'black' ? 'B' : 'W', 'comment'];
  return {
    tree,
    route,
    size,
    black: points('B'),
    white: points('W'),
    ...(toPlay ? { toPlay, toPlayFrom: toPlayFrom! } : {}),
    ...(goal !== undefined ? { goal } : {}),
    answers,
    why: WHY[answers],
    next,
  };
}

/** Whether a root holds a set of problems in its children: it sets up no stones, and each of its children does. */
export function isProblemSet(root: SgfNode): boolean {
  return !sets(root) && root.children.length > 0 && root.children.every(sets);
}

/** The problems in a file's game trees (from `parseSgf`), in file order; none if it holds no problems. */
export function readProblems(trees: readonly SgfNode[]): SgfProblem[] {
  const out: SgfProblem[] = [];
  trees.forEach((root, tree) => {
    const size = boardSize(propertyValue(root, 'SZ')) ?? { width: 19, height: 19 };
    if (sets(root)) out.push(problem(tree, [], [root], size));
    else if (isProblemSet(root)) root.children.forEach((child, i) => out.push(problem(tree, [i], [root, child], size)));
  });
  return out;
}
