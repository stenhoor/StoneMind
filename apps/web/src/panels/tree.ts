// The game tree panel (build plan, Milestone 5, step 4): the tree kit's <sm-game-tree> on the workspace's game session.
// Each move shows its number on a stone of its colour, a dot marks a move with a comment, and the move shown has the
// shu ring. In Review a click or a key shows that move; in Play the tree follows the game only, since Play's board
// shows the game in progress (docs/OPEN-QUESTIONS.md, 52).
import { pointName } from '@stonemind/goban';
import type { GameSession } from '@stonemind/session';
import type { SgfNode } from '@stonemind/sgf';
import type { SmGameTree, TreeChooseDetail, TreeNodeLook } from '@stonemind/tree/view';
// Loading the view defines <sm-game-tree>.
import '@stonemind/tree/view';

/** Where the panel finds the game: a workspace's session, which says `change` when its game may have changed. */
export interface TreeSource extends EventTarget {
  readonly gameSession: GameSession | null;
}

export interface TreePanelOptions {
  /** Whether a click or key shows a move (Review), or the tree follows the game only (Play). */
  readonly choosable: boolean;
}

/** A node's move, read from its own B or W property: its colour and SGF point, '' for a pass. */
function moveOf(node: SgfNode): { color: 'B' | 'W'; at: string } | undefined {
  for (const p of node.properties) if (p.id === 'B' || p.id === 'W') return { color: p.id, at: p.values[0] ?? '' };
  return undefined;
}

const hasComment = (node: SgfNode) => node.properties.some((p) => p.id === 'C' && (p.values[0] ?? '').trim() !== '');

/**
 * What each node of a session's tree shows: its move's number (counting the moves on its path), its colour, a dot for a
 * comment, and its name ("Move 12, Black Q16, with a comment"). Read from the nodes themselves, without reading the
 * positions, so a long game draws quickly.
 */
export function treeLooks(session: GameSession): TreeNodeLook[] {
  const { index } = session;
  const height = session.size.height;
  const width = session.size.width;
  const numbers: number[] = [];
  const looks: TreeNodeLook[] = [];
  for (let id = 0; id < index.size; id++) {
    const node = index.node(id);
    const parent = index.parent(id);
    const move = moveOf(node);
    const number = (parent === undefined ? 0 : numbers[parent]!) + (move ? 1 : 0);
    numbers.push(number);
    const dot = hasComment(node);
    if (id === index.root) {
      looks.push({ label: '', tone: 'plain', dot, name: `The start${dot ? ', with a comment' : ''}` });
      continue;
    }
    let what = 'no move';
    if (move) {
      const x = move.at.charCodeAt(0) - 97;
      const y = move.at.charCodeAt(1) - 97;
      const pass = move.at.length < 2 || x >= width || y >= height;
      what = `${move.color === 'B' ? 'Black' : 'White'} ${pass ? 'passes' : pointName({ x, y }, height)}`;
    }
    looks.push({
      label: move ? String(number) : '',
      tone: move ? (move.color === 'B' ? 'dark' : 'light') : 'plain',
      dot,
      name: `${move ? `Move ${number}` : 'After move ' + number}, ${what}${dot ? ', with a comment' : ''}`,
    });
  }
  return looks;
}

export class TreePanel {
  readonly element: HTMLElement;
  #source: TreeSource;
  #tree: SmGameTree;
  #note: HTMLElement;
  /** The session drawn; undefined until the first bind, so that one always sets the panel up. */
  #session: GameSession | null | undefined = undefined;
  #unwatch: (() => void) | null = null;

  constructor(source: TreeSource, options: TreePanelOptions) {
    this.#source = source;
    this.#tree = document.createElement('sm-game-tree');
    this.#tree.choosable = options.choosable;
    this.#tree.addEventListener('tree-choose', (e) => this.#session?.go((e as CustomEvent<TreeChooseDetail>).detail.id));
    this.#note = document.createElement('p');
    this.#note.className = 'sm-secondary tree-note';
    this.#note.textContent = options.choosable
      ? 'Open a game to see its moves.'
      : 'It follows the game. To move through it, save it to Files and open it in Review.';
    this.element = document.createElement('div');
    this.element.className = 'tree-panel';
    this.element.append(this.#note, this.#tree);
    source.addEventListener('change', this.#bind);
    this.#bind();
  }

  /** Follows the source's game session: a new one is drawn and watched. */
  #bind = (): void => {
    const session = this.#source.gameSession;
    if (session === this.#session) return;
    this.#unwatch?.();
    this.#unwatch = null;
    this.#session = session;
    // In Review, the note stands in for a game not yet open; in Play, it says why the tree only follows.
    this.#note.hidden = this.#tree.choosable && session !== null;
    this.#tree.hidden = session === null;
    if (!session) return;
    const draw = () => {
      const looks = treeLooks(session);
      this.#tree.current = session.current;
      this.#tree.show(session.index, (id) => looks[id]!);
    };
    const current = () => {
      this.#tree.current = session.current;
    };
    session.addEventListener('tree', draw);
    session.addEventListener('current', current);
    this.#unwatch = () => {
      session.removeEventListener('tree', draw);
      session.removeEventListener('current', current);
    };
    draw();
  };

  dispose(): void {
    this.#unwatch?.();
    this.#source.removeEventListener('change', this.#bind);
  }
}
