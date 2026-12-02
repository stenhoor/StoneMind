// Problems (Milestone 6, step 4): a set of problems from Files, solved in a workspace of its own, with two panels: the
// goban (`board`), cropped to the problem, and the problem panel (`panel`), which the workspace tiles. The problem being
// solved is the session kit's `ProblemSession`; its tries are a game session the workspace's other panels share.
//
// - **A set** is a problem file (one problem, or many) or a folder: every problem file in it and its folders, by path
//   (the owner's decision, 2026-12-02). "Open in Problems" in Files opens one; Problems on the Apps bar lists Files'
//   problem files and their folders to choose from.
// - **The goban** shows the tries at the node shown, cropped to the problem's region. A click (or Enter on the board's
//   cursor) plays there; the file's reply follows.
// - **The problem panel:** where the problem is in its set, who plays, the goal, how the file marks its answers when it
//   can't judge them, what happened to the try with the file's comment, Try again, Hint, Solution, Previous and Next
//   problem, and the log of tries.
// - **Progress** (step 5; progress.ts): each problem's tries are kept in the settings folder, so a problem shows its log
//   and status in any set and on any visit, and Next problem goes to the next one not yet solved.
// - **Between visits:** `snapshot` gives the set's path, the problem shown, and its tries and log; a `change` event
//   follows every change worth saving.
import { type FileEntry, OpfsFileStore, nameOf, parentOf } from '@stonemind/files';
import { Board, type Point, type Region } from '@stonemind/goban';
import { type Candidate, GobanView, type Mark, type PickDetail, type PlayDetail } from '@stonemind/goban/view';
import { type GameSession, ProblemSession } from '@stonemind/session';
import { type SgfProblem, decodeSgf, parseSgf, readProblems } from '@stonemind/sgf';
import { loadCatalog, walk } from '../files/catalog.js';
import { coalesced } from '../files/coalesce.js';
import { evaluateKind } from '../files/kinds.js';
import type { TerritoryView } from '../panels/territory.js';
import { refusedText } from '../play/words.js';
import { type Progress, type ProblemStatus, emptyProgress, loadProgress, nextUnsolved, problemKey, statusOf, updateProgress, withCounts, withTries } from './progress.js';
import { STARTER_COUNT, STARTER_CREDIT, STARTER_FOLDER, STARTER_LICENCE_URL, addStarterSet, hasStarterSet } from './starter.js';
import { byPath, placeText, setName, stateText, statusText, toPlayText, tryText } from './words.js';

/** A Problems workspace as JSON data, saved between visits. */
export interface SavedProblems {
  /** The set: a problem file, or a folder. */
  readonly path: string;
  /** The problem shown, by its place in the set. */
  readonly at: number;
  /** Its tries and log. */
  readonly problem: unknown;
}

export interface ProblemsOptions {
  /** Opens the Files app, for importing problems. */
  readonly openFiles: () => void;
}

/** A problem of the set, with the file it's from. */
interface Item {
  readonly path: string;
  readonly problem: SgfProblem;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const EMPTY_BOARD = Board.empty(19, 19);


/** The panel's parts that stay while a set is open, so focus stays on a button pressed again and again. */
interface Parts {
  readonly title: HTMLElement;
  readonly place: HTMLElement;
  readonly progress: HTMLElement;
  readonly toPlay: HTMLElement;
  readonly goal: HTMLElement;
  readonly answers: HTMLElement;
  readonly state: HTMLElement;
  readonly comment: HTMLElement;
  readonly hint: HTMLElement;
  readonly error: HTMLElement;
  readonly again: HTMLButtonElement;
  readonly hintButton: HTMLButtonElement;
  readonly solution: HTMLButtonElement;
  readonly previous: HTMLButtonElement;
  readonly next: HTMLButtonElement;
  readonly log: HTMLOListElement;
  readonly logNote: HTMLElement;
}

export class ProblemsSession extends EventTarget {
  readonly board = el('div', { className: 'problems-board' });
  readonly panel = el('div', { className: 'problems' });
  #options: ProblemsOptions;
  #view = new GobanView(document, { label: 'Go board' });
  #store: OpfsFileStore | null = null;
  #path: string | null = null;
  #items: Item[] = [];
  #at = 0;
  #problem: ProblemSession | null = null;
  /** Every problem's tries, as last read or written. */
  #progress: Progress = emptyProgress();
  /** The area a hint shows, until the try ends or another starts. */
  #hint: Region | null = null;
  #marked: Point | null = null;
  #candidates: readonly Candidate[] | null = null;
  #territory: TerritoryView | null = null;
  /** Problem files and folders in Files, to choose from; null while they are looked for. */
  #choices: { files: string[]; folders: string[]; starter: boolean } | null = null;
  /** The starter set being added: how many of its files are done. */
  #adding: { done: number; count: number } | null = null;
  #loading = false;
  #refused = '';
  #error = '';
  #disposed = false;
  #unwatch: (() => void) | null = null;
  #parts: Parts | null = null;

  /** A new Problems workspace, or one saved by `snapshot`. */
  constructor(options: ProblemsOptions, saved?: unknown) {
    super();
    this.#options = options;
    this.board.append(this.#view.element);
    this.#view.element.addEventListener('goban-play', (e) => this.#play((e as CustomEvent<PlayDetail>).detail.point));
    this.#view.element.addEventListener('goban-pick', (e) => this.#territory?.pick?.((e as CustomEvent<PickDetail>).detail.point));
    if (isObject(saved) && typeof saved['path'] === 'string') {
      const at = typeof saved['at'] === 'number' && Number.isInteger(saved['at']) ? saved['at'] : 0;
      void this.open(saved['path'], at, saved['problem']);
    } else {
      this.#draw();
      void this.#listChoices();
    }
  }

  /** The tries of the problem shown, for the panels; null before a set is open. */
  get gameSession(): GameSession | null {
    return this.#problem?.tries ?? null;
  }

  /** The problem being solved, once a set is open. */
  get problemSession(): ProblemSession | null {
    return this.#problem;
  }

  get name(): string {
    return this.#path ? setName(this.#path) : 'Problems';
  }

  readonly engineId = null;
  readonly engineText = null;
  readonly closeWarning = null;

  snapshot(): SavedProblems | null {
    return this.#path && this.#problem ? { path: this.#path, at: this.#at, problem: this.#problem.toJSON() } : null;
  }

  dispose(): void {
    this.#disposed = true;
    this.#unwatch?.();
  }

  markPoint(point: Point | null): void {
    if (point?.x === this.#marked?.x && point?.y === this.#marked?.y) return;
    this.#marked = point;
    if (this.#problem) this.#draw();
  }

  showCandidates(candidates: readonly Candidate[] | null): void {
    if (candidates === null && this.#candidates === null) return;
    this.#candidates = candidates;
    if (this.#problem) this.#draw();
  }

  showTerritory(view: TerritoryView | null): void {
    if (view === null && this.#territory === null) return;
    this.#territory = view;
    if (this.#problem) this.#draw();
  }

  async #openStore(): Promise<OpfsFileStore> {
    this.#store ??= await OpfsFileStore.open();
    return this.#store;
  }

  /** Whether a file in Files is a problem file: by Files' catalog, or worked out as Files would. */
  async #isProblem(store: OpfsFileStore, kinds: Record<string, { kind: string }>, f: FileEntry): Promise<boolean> {
    if (f.kind !== 'file' || f.path.startsWith('/.stonemind')) return false;
    const known = kinds[f.path]?.kind;
    if (known) return known === 'problem';
    if (!/\.sgf$/i.test(f.name)) return false;
    const r = await store.read(f.path).then((b) => evaluateKind(f.name, b)).catch(() => undefined);
    return !!r && 'kind' in r && r.kind === 'problem';
  }

  /**
   * Opens a set from Files: a problem file, or a folder of them, at a problem by its place (the first by default), with
   * its tries if they were saved.
   */
  async open(path: string, at = 0, saved?: unknown): Promise<void> {
    const was = this.#path;
    this.#loading = true;
    this.#path = path;
    this.#draw();
    try {
      const store = await this.#openStore();
      const stat = await store.stat(path);
      if (!stat) throw new Error('it isn’t in Files any more');
      let files = [path];
      if (stat.kind === 'directory') {
        const catalog = await loadCatalog(store);
        const inside = (await walk(store)).filter((f) => path === '/' || f.path.startsWith(`${path}/`));
        files = [];
        for (const f of inside) if (await this.#isProblem(store, catalog.files, f)) files.push(f.path);
        files.sort(byPath);
      }
      const items: Item[] = [];
      const counts: Record<string, number> = {};
      for (const file of files) {
        const text = decodeSgf(new Uint8Array(await (await store.read(file)).arrayBuffer())).text;
        const read = readProblems(parseSgf(text).trees);
        counts[file] = read.length;
        for (const problem of read) items.push({ path: file, problem });
      }
      if (!items.length) throw new Error(stat.kind === 'directory' ? 'no problems are in it' : 'no problem could be read from it: it sets up no stones');
      this.#progress = await this.#saveProgress((p) => withCounts(p, counts), await loadProgress(store).catch(() => emptyProgress()));
      if (this.#disposed) return;
      this.#items = items;
      this.#error = '';
      this.#show(Math.min(Math.max(0, at), items.length - 1), saved);
    } catch (e) {
      this.#error = `${nameOf(path) || 'Files'} couldn’t be opened in Problems: ${e instanceof Error ? e.message : String(e)}`;
      this.#path = this.#problem ? was : null;
      if (!this.#problem) void this.#listChoices();
    } finally {
      this.#loading = false;
      this.#draw();
      this.dispatchEvent(new Event('change'));
    }
  }

  /** A problem's key in the progress file. */
  #key(at: number): string {
    const { path, problem } = this.#items[at]!;
    return problemKey(path, problem.tree, problem.route);
  }

  #status(at: number): ProblemStatus {
    return statusOf(this.#progress, this.#key(at));
  }

  /**
   * Changes the progress file, and gives what it holds after; if it can't be written (storage unavailable), the change
   * is kept for this visit.
   */
  async #saveProgress(change: (p: Progress) => Progress, now: Progress = this.#progress): Promise<Progress> {
    try {
      return await updateProgress(await this.#openStore(), change);
    } catch (e) {
      console.warn('Problems’ progress couldn’t be saved', e);
      return change(now);
    }
  }

  /**
   * Shows a problem of the set: with its saved tries if given (and readable), else afresh, with the log of its tries on
   * earlier visits.
   */
  #show(at: number, saved?: unknown): void {
    const item = this.#items[at]!;
    const fresh = new ProblemSession(item.problem);
    const log = this.#progress.problems[this.#key(at)]?.tries ?? [];
    let session: ProblemSession;
    try {
      session = ProblemSession.restore(item.problem, saved ?? { tries: fresh.tries.toJSON(), log });
    } catch {
      session = fresh;
    }
    this.#at = at;
    this.#problem = session;
    this.#hint = null;
    this.#refused = '';
    this.#parts = null;
    session.tries.addEventListener('current', () => this.#changed());
    session.tries.addEventListener('tree', () => this.#changed());
    session.addEventListener('log', () => {
      const key = this.#key(at);
      const tries = session.log;
      this.#changed();
      void this.#saveProgress((p) => withTries(p, key, tries)).then((p) => {
        this.#progress = p;
        if (!this.#disposed) this.#draw();
      });
    });
    this.#view.configure({ label: `Go board, ${item.problem.size.width} by ${item.problem.size.height}, cropped to the problem`, region: session.region });
    this.#draw();
    this.dispatchEvent(new Event('change'));
  }

  #changed(): void {
    this.#draw();
    this.dispatchEvent(new Event('change'));
  }

  #play(point: Point): void {
    const p = this.#problem;
    if (!p) return;
    const played = p.play(point);
    if (!played.ok) {
      this.#refused = played.reason === 'ended' ? 'This try has ended: press Try again, or go back a move.' : refusedText(played.reason);
      this.#draw();
      return;
    }
    this.#refused = '';
    if (played.state.status === 'solved' || played.state.status === 'failed') this.#hint = null;
    this.#draw();
  }

  #tryAgain(): void {
    this.#hint = null;
    this.#refused = '';
    this.#problem?.tryAgain();
    this.#draw();
    this.board.querySelector<SVGElement>('svg')?.focus();
  }

  #takeHint(): void {
    this.#hint = this.#problem?.hint() ?? null;
    this.#draw();
  }

  #showSolution(): void {
    this.#hint = null;
    this.#refused = '';
    this.#problem?.solution();
    this.#draw();
  }

  /** The problem Next problem goes to: the next one not yet solved, or with every other solved, the next in order. */
  #nextAt(): number | undefined {
    const statuses = this.#items.map((_, i) => this.#status(i));
    const next = nextUnsolved(statuses, this.#at) ?? this.#at + 1;
    return next < this.#items.length && next !== this.#at ? next : undefined;
  }

  #step(by: 1 | -1): void {
    const at = by === 1 ? this.#nextAt() : this.#at - 1;
    if (at === undefined || at < 0 || at >= this.#items.length) return;
    this.#show(at);
  }

  // ------------------------------------------------------------------ the sets to choose from

  /**
   * Files' problem files, and the folders that hold them, listed for choosing; listed again when Files changes,
   * coalesced, so adding many files lists them a few times, not once each.
   */
  readonly #listChoices = coalesced(() => this.#listNow());

  async #listNow(): Promise<void> {
    try {
      const store = await this.#openStore();
      if (!this.#unwatch) {
        const changed = () => {
          if (!this.#problem && !this.#disposed) void this.#listChoices();
        };
        store.addEventListener('change', changed);
        this.#unwatch = () => store.removeEventListener('change', changed);
      }
      const catalog = await loadCatalog(store);
      const files: string[] = [];
      for (const f of await walk(store)) if (await this.#isProblem(store, catalog.files, f)) files.push(f.path);
      files.sort(byPath);
      const folders = [...new Set(files.flatMap((f) => {
        const up: string[] = [];
        for (let d = parentOf(f); d !== '/'; d = parentOf(d)) up.push(d);
        return up;
      }))].sort(byPath);
      const starter = await hasStarterSet(store);
      if (this.#disposed || this.#problem) return;
      this.#choices = { files, folders, starter };
    } catch (e) {
      this.#error = `Files’ problems couldn’t be listed: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (!this.#problem) this.#draw();
  }

  // ------------------------------------------------------------------ drawing

  #draw(): void {
    if (this.#disposed) return;
    const p = this.#problem;
    if (!p) {
      this.#view.configure({ label: 'Go board, 19 by 19' });
      this.#view.update({ board: EMPTY_BOARD });
      this.panel.replaceChildren(this.#chooser());
      return;
    }
    const { tries, problem } = p;
    const history = tries.history();
    const played = tries.move();
    const state = p.state();
    const t = this.#territory;
    const marks: Mark[] = [...(t?.dead ?? []).map((point) => ({ point, kind: 'cross' as const })), ...(this.#marked ? [{ point: this.#marked, kind: 'circle' as const }] : [])];
    if (this.#hint) {
      const { left, top, right, bottom } = this.#hint;
      for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) if (!history.board.at({ x, y })) marks.push({ point: { x, y }, kind: 'square' });
    }
    this.#view.update({
      board: history.board,
      ...(played && played.move !== 'pass' ? { lastMove: played.move } : {}),
      ...(marks.length ? { marks } : {}),
      ...(this.#candidates ? { candidates: this.#candidates } : {}),
      ...(t?.ownership ? { ownership: t.ownership } : {}),
      ...(t?.pick ? { pickStones: true } : { toPlay: history.toPlay }),
    });
    const parts = (this.#parts ??= this.#build());
    const item = this.#items[this.#at]!;
    const folder = this.#items.some((i) => i.path !== item.path);
    parts.title.textContent = this.name;
    parts.place.textContent = `${placeText(this.#at, this.#items.length, folder ? item.path : null)} · ${statusText(this.#status(this.#at))}`;
    const solved = this.#items.filter((_, i) => this.#status(i) === 'solved').length;
    parts.progress.textContent = `${solved} of ${this.#items.length} solved in this set.`;
    parts.toPlay.textContent = toPlayText(problem);
    parts.goal.textContent = problem.goal ?? '';
    parts.goal.hidden = problem.goal === undefined;
    parts.answers.textContent = p.judged ? '' : problem.why;
    parts.answers.hidden = p.judged;
    parts.state.textContent = stateText(state);
    parts.state.dataset['status'] = state.status;
    // The file's comment where the try is (the player's own notes are the notes panel's).
    const comment = state.comment;
    parts.comment.textContent = comment ?? '';
    parts.comment.hidden = comment === undefined;
    parts.hint.textContent = this.#hint ? 'Hint: a right first move is in the marked area.' : '';
    parts.hint.hidden = !this.#hint;
    parts.error.textContent = this.#error || this.#refused;
    parts.error.hidden = !parts.error.textContent;
    parts.again.disabled = tries.current === tries.index.root;
    parts.hintButton.disabled = !p.judged || !!this.#hint || tries.current !== tries.index.root;
    parts.solution.disabled = !p.judged || state.status === 'solved';
    parts.previous.disabled = this.#at === 0;
    parts.next.disabled = this.#nextAt() === undefined;
    parts.log.replaceChildren(...p.log.map((entry) => el('li', {}, tryText(entry, problem.size.height))));
    parts.log.hidden = !p.log.length;
    parts.logNote.hidden = p.log.length > 0;
  }

  /** The problem panel, built once a problem is shown; `#draw` fills it in. */
  #build(): Parts {
    const button = (text: string, run: () => void, primary = false) => {
      const b = el('button', { type: 'button', className: `sm-btn${primary ? ' sm-btn--primary' : ''}`, textContent: text });
      b.addEventListener('click', run);
      return b;
    };
    const parts: Parts = {
      title: el('h3', { className: 'review-title' }),
      place: el('p', { className: 'review-note' }),
      progress: el('p', { className: 'review-note' }),
      toPlay: el('p', { className: 'problems-to-play' }),
      goal: el('p', { className: 'review-comment' }),
      answers: el('p', { className: 'review-note' }),
      state: el('p', { className: 'problems-state' }),
      comment: el('p', { className: 'review-comment' }),
      hint: el('p', { className: 'review-note' }),
      error: el('p', { className: 'review-error', role: 'alert' }),
      again: button('Try again', () => this.#tryAgain(), true),
      hintButton: button('Hint', () => this.#takeHint()),
      solution: button('Solution', () => this.#showSolution()),
      previous: button('Previous problem', () => this.#step(-1)),
      next: button('Next problem', () => this.#step(1)),
      log: el('ol', { className: 'problems-log' }),
      logNote: el('p', { className: 'review-note' }, 'No tries yet.'),
    };
    const outcome = el('div', { className: 'review-node' }, parts.state, parts.comment, parts.hint);
    outcome.setAttribute('aria-live', 'polite');
    const actions = el('div', { className: 'review-actions' }, parts.again, parts.hintButton, parts.solution);
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', 'This problem');
    const moves = el('div', { className: 'review-actions' }, parts.previous, parts.next);
    moves.setAttribute('role', 'group');
    moves.setAttribute('aria-label', 'Problems in the set');
    const logHeading = el('h4', { className: 'problems-log-title' }, 'Tries');
    this.panel.replaceChildren(
      el('div', { className: 'review-side' },
        parts.title, parts.place, parts.progress, parts.toPlay, parts.goal, parts.answers, outcome, parts.error, actions, moves,
        el('section', { className: 'problems-tries' }, logHeading, parts.log, parts.logNote)),
    );
    return parts;
  }

  /** Before a set: Files' problem files and their folders to choose from. */
  #chooser(): HTMLElement {
    const box = el('div', { className: 'review-side review-choose' }, el('h3', { className: 'review-title' }, 'Solve problems'));
    if (this.#error) box.append(el('p', { className: 'review-error', role: 'alert' }, this.#error));
    if (this.#loading) {
      box.append(el('p', { className: 'review-note', role: 'status' }, `Opening ${this.#path ? nameOf(this.#path) || 'Files' : 'the set'}…`));
      return box;
    }
    const files = el('button', { type: 'button', className: 'sm-btn', textContent: 'Open Files' });
    files.addEventListener('click', () => this.#options.openFiles());
    if (!this.#choices) {
      box.append(el('p', { className: 'review-note', role: 'status' }, 'Looking for problems in Files…'));
      return box;
    }
    if (!this.#choices.files.length) {
      box.append(el('p', { className: 'review-note' }, 'Files has no problems yet. Import SGF problems in Files, then choose them here, or add the starter set.'), files, this.#starter());
      return box;
    }
    const list = (paths: string[], what: (path: string) => string) => {
      const ul = el('ul', { className: 'review-games' });
      for (const path of paths) {
        const b = el('button', { type: 'button', className: 'review-game' }, el('span', { className: 'review-game-name' }, nameOf(path)), el('span', { className: 'review-note' }, what(path)));
        b.addEventListener('click', () => void this.open(path));
        ul.append(el('li', {}, b));
      }
      return ul;
    };
    const { files: problemFiles, folders } = this.#choices;
    box.append(el('p', { className: 'review-note' }, 'Choose a problem file, or a folder to solve every problem in it.'));
    if (folders.length) {
      const count = (folder: string) => problemFiles.filter((f) => f.startsWith(`${folder}/`)).length;
      box.append(el('h4', { className: 'problems-log-title' }, 'Folders'), list(folders, (d) => `${count(d)} problem file${count(d) === 1 ? '' : 's'}`));
    }
    box.append(el('h4', { className: 'problems-log-title' }, 'Files'), list(problemFiles, (f) => (parentOf(f) === '/' ? '' : `In ${nameOf(parentOf(f))}`)), files);
    if (!this.#choices.starter || this.#adding) box.append(this.#starter());
    return box;
  }

  /** The starter set (step 6): its credit and licence, and the button that adds it to Files, or how far adding has got. */
  #starter(): HTMLElement {
    const section = el('section', { className: 'problems-starter' }, el('h4', { className: 'problems-log-title' }, 'Starter set'));
    const licence = el('a', { href: STARTER_LICENCE_URL, target: '_blank', rel: 'noopener', textContent: 'the licence' });
    section.append(el('p', { className: 'review-note' }, STARTER_CREDIT, ' See ', licence, '.'));
    if (this.#adding) {
      section.append(el('p', { className: 'review-note', role: 'status' }, `Adding to Files: ${this.#adding.done} of ${this.#adding.count} files…`));
      return section;
    }
    const add = el('button', { type: 'button', className: 'sm-btn sm-btn--primary', textContent: `Add its ${STARTER_COUNT} problems to Files` });
    add.addEventListener('click', () => void this.#addStarter());
    section.append(add);
    return section;
  }

  /** Copies the starter set into Files, then opens it, from easy to hard. */
  async #addStarter(): Promise<void> {
    if (this.#adding) return;
    this.#adding = { done: 0, count: STARTER_COUNT + 1 };
    this.#error = '';
    this.#draw();
    try {
      await addStarterSet(await this.#openStore(), undefined, (done, count) => {
        this.#adding = { done, count };
        if (done % 20 === 0 || done === count) this.#draw();
      });
      this.#adding = null;
      await this.open(STARTER_FOLDER);
    } catch (e) {
      this.#adding = null;
      this.#error = `The starter set couldn’t be added: ${e instanceof Error ? e.message : String(e)}`;
      this.#draw();
    }
  }
}
