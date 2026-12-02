// Review (Milestone 5, step 2): a recorded game from Files, opened for analysis and editing in a workspace of its own,
// with two panels: the goban (`board`) and the game panel (`panel`), which the workspace tiles. Its game is a game
// session (`@stonemind/session`), which the workspace's other panels will share.
//
// - **Opening a game:** "Open in Review" in Files, or Review on the Apps bar, whose panel lists Files' games to choose
//   from. The file's first game is opened (record.ts).
// - **The goban** shows the position at the node shown, with its move marked. A click (or Enter on the board's cursor)
//   plays a move there: the record's own next move if it is that one, otherwise a new variation.
// - **Moving through the game:** the game panel's buttons, and the player's keys (Settings; Shift and the arrows, Home
//   and End as standard), anywhere in the workspace.
// - **The game panel:** the game information, the move shown with its variations and the captures, its comment, and
//   Save, which writes the game back to its file (the owner's decision, 2026-12-01: on Save, with the edits kept
//   between visits until then).
// - **Between visits:** `snapshot` gives the file's path and the session, edits and node shown included; a `change`
//   event follows every change worth saving.
import { type FileEntry, NotFoundError, OpfsFileStore, nameOf } from '@stonemind/files';
import { Board, type Point } from '@stonemind/goban';
import { type Candidate, GobanView, type Mark, type PickDetail, type PlayDetail } from '@stonemind/goban/view';
import { GameSession, type SavedSession } from '@stonemind/session';
import { decodeSgf, parseSgf } from '@stonemind/sgf';
import { type KeyAction, type Keymap, actionOf, keyOf, keyText } from '../frame/keys.js';
import { type EngineHostClient, hostClient } from '../engines/client.js';
import { type RunningEngine, engineName, runningEngines } from '../engines/running.js';
import { loadCatalog, walk } from '../files/catalog.js';
import type { TerritoryView } from '../panels/territory.js';
import { evaluateKind } from '../files/kinds.js';
import { readGameSummary } from '../files/games.js';
import { refusedText } from '../play/words.js';
import { infoRows, nodeText, reviewName, savedText } from './record.js';

export interface ReviewOptions {
  /** Opens the Files app, for importing games. */
  readonly openFiles: () => void;
  /** The player's keys now. */
  readonly keys: () => Keymap;
}

/** A Review workspace as JSON data, saved between visits. */
export interface SavedReview {
  /** The file the game came from, and is saved to. */
  readonly path: string;
  readonly session: SavedSession;
  /** The engine the player chose to analyse with, if they chose one. */
  readonly engine?: string;
}

/** A game in Files, as the list to choose from shows it. */
interface Listed {
  readonly path: string;
  readonly players: string;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Before a game is chosen. */
const EMPTY_BOARD = Board.empty(19, 19);

/** The game panel's parts that stay while a game is open, so focus stays on a button pressed again and again. */
interface Parts {
  readonly title: HTMLElement;
  readonly info: HTMLElement;
  readonly rules: HTMLElement;
  readonly move: HTMLElement;
  readonly variations: HTMLElement;
  readonly captures: HTMLElement;
  readonly comment: HTMLElement;
  readonly steps: ReadonlyMap<KeyAction, HTMLButtonElement>;
  readonly save: HTMLButtonElement;
  readonly status: HTMLElement;
  readonly error: HTMLElement;
}

/** The navigation buttons: their action, symbol and name. */
const STEPS: readonly [KeyAction, string, string][] = [
  ['game.start', '⏮', 'Start of the game'],
  ['game.back', '◀', 'Back one move'],
  ['game.forward', '▶', 'Forward one move'],
  ['game.end', '⏭', 'End of the line'],
  ['game.previousVariation', '▲', 'Previous variation'],
  ['game.nextVariation', '▼', 'Next variation'],
];

export class ReviewSession extends EventTarget {
  /** The goban panel. */
  readonly board = el('div', { className: 'review-board' });
  /** The game panel: the games to choose from, or the game. */
  readonly panel = el('div', { className: 'review' });
  #options: ReviewOptions;
  #view = new GobanView(document, { label: 'Go board' });
  /** A point a panel marks on the board (a note's chip), or null. */
  #marked: Point | null = null;
  /** The moves the analysis panel suggests, drawn on the board; null with none. */
  #candidates: readonly Candidate[] | null = null;
  /** What the territory panel draws on the board: ownership, and a finished game's dead stones; null with none. */
  #territory: TerritoryView | null = null;
  #client: EngineHostClient | null = null;
  /** The engine the player chose on the Layouts bar; null until they choose one. */
  #engine: string | null = null;
  /** The running engines' ids, to tell when they change. */
  #running = '';
  #path: string | null = null;
  #session: GameSession | null = null;
  #store: OpfsFileStore | null = null;
  #games: Listed[] | null = null;
  /** Why the last move tried wasn't played. */
  #refused = '';
  /** That the game was saved, until it is changed again. */
  #saved = '';
  #error = '';
  #saving = false;
  #disposed = false;
  #unwatch: (() => void) | null = null;
  #parts: Parts | null = null;

  /** A new Review, or one saved by `snapshot` (one that can't be read leaves the list of games, saying why). */
  constructor(options: ReviewOptions, saved?: unknown) {
    super();
    this.#options = options;
    this.board.append(this.#view.element);
    this.#view.element.addEventListener('goban-play', (e) => this.#play((e as CustomEvent<PlayDetail>).detail.point));
    this.#view.element.addEventListener('goban-pick', (e) => this.#territory?.pick?.((e as CustomEvent<PickDetail>).detail.point));
    void this.#connect();
    if (isObject(saved)) {
      if (typeof saved['engine'] === 'string') this.#engine = saved['engine'];
      try {
        if (typeof saved['path'] !== 'string') throw new RangeError('it names no file');
        this.#attach(saved['path'], GameSession.restore(saved['session']));
      } catch (e) {
        this.#error = `The game reviewed last time couldn’t be read: ${e instanceof Error ? e.message : String(e)}`;
      }
    }
    if (!this.#session) {
      this.#draw();
      void this.#listGames();
    }
  }

  /** The game's session, once a game is open. */
  get gameSession(): GameSession | null {
    return this.#session;
  }

  /** Marks a point on the board for a panel (a note's chip), or clears it with null. */
  markPoint(point: Point | null): void {
    if (point?.x === this.#marked?.x && point?.y === this.#marked?.y) return;
    this.#marked = point;
    if (this.#session) this.#draw();
  }

  /** The workspace's name: the game's players, or Review before a game. */
  get name(): string {
    return this.#session && this.#path ? reviewName(this.#session.root, this.#path) : 'Review';
  }

  /** Draws the moves the analysis panel suggests on the board, or clears them with null. */
  showCandidates(candidates: readonly Candidate[] | null): void {
    if (candidates === null && this.#candidates === null) return;
    this.#candidates = candidates;
    if (this.#session) this.#draw();
  }

  /**
   * Draws what the territory panel shows on the board, or clears it with null. While it marks a finished game's dead
   * stones, choosing a stone marks or unmarks its group, rather than playing.
   */
  showTerritory(view: TerritoryView | null): void {
    if (view === null && this.#territory === null) return;
    this.#territory = view;
    if (this.#session) this.#draw();
  }

  /** The engine the analysis panel uses: the one the player chose, or else the first one running; null with none. */
  get engineId(): string | null {
    return this.#engine ?? this.engines()[0]?.id ?? null;
  }

  get engineText(): string | null {
    const id = this.engineId;
    return id ? engineName(id) : 'No engine running';
  }

  /** The engines running now, to choose from. */
  engines(): RunningEngine[] {
    return runningEngines(this.#client);
  }

  /** The player's choice of engine, kept with the workspace. */
  chooseEngine(id: string): void {
    if (id === this.#engine) return;
    this.#engine = id;
    this.dispatchEvent(new Event('change'));
  }

  async #connect(): Promise<void> {
    try {
      this.#client = await hostClient();
    } catch {
      return;
    }
    if (this.#disposed) return;
    this.#client.addEventListener('status', this.#statusChanged);
    this.#statusChanged();
  }

  /** The engines running have changed: the Layouts bar and the analysis panel follow. */
  #statusChanged = (): void => {
    const running = this.engines().map((e) => e.id).join(' ');
    if (running === this.#running) return;
    this.#running = running;
    this.dispatchEvent(new Event('change'));
  };

  /** Why closing the workspace asks first, if it does: edits not saved to the file. */
  get closeWarning(): string | null {
    return this.#session?.edited ? 'Its changes not saved to the file are lost.' : null;
  }

  snapshot(): SavedReview | null {
    return this.#session && this.#path ? { path: this.#path, session: this.#session.toJSON(), ...(this.#engine ? { engine: this.#engine } : {}) } : null;
  }

  dispose(): void {
    this.#disposed = true;
    this.#unwatch?.();
    this.#client?.removeEventListener('status', this.#statusChanged);
  }

  /** Opens a game from Files: its file's first game tree. */
  async open(path: string): Promise<void> {
    try {
      const store = await this.#openStore();
      const bytes = new Uint8Array(await (await store.read(path)).arrayBuffer());
      const root = parseSgf(decodeSgf(bytes).text).trees[0];
      if (!root) throw new Error('the file holds no game');
      this.#error = '';
      this.#attach(path, new GameSession(root));
      this.board.querySelector<SVGElement>('svg')?.focus();
    } catch (e) {
      this.#error = `${nameOf(path)} couldn’t be opened: ${e instanceof Error ? e.message : String(e)}`;
      this.#draw();
    }
  }

  /** The player's keys have changed: the buttons name them. */
  keysChanged(): void {
    if (this.#session) this.#draw();
  }

  /**
   * Does what the player's key for an action does, if this key is one. True if it was (the caller then keeps the key
   * from doing anything else).
   */
  key(e: KeyboardEvent): boolean {
    const key = keyOf(e);
    const action = key && actionOf(this.#options.keys(), key);
    if (!action || !this.#session) return false;
    this.#do(action);
    return true;
  }

  // ------------------------------------------------------------------ the game

  #attach(path: string, session: GameSession): void {
    this.#path = path;
    this.#session = session;
    this.#unwatch?.();
    this.#unwatch = null;
    for (const type of ['current', 'tree', 'edited']) {
      session.addEventListener(type, () => {
        if (type !== 'edited') this.#refused = '';
        if (type === 'tree') this.#saved = '';
        this.#draw();
        this.dispatchEvent(new Event('change'));
      });
    }
    this.#parts = null;
    this.#draw();
    this.dispatchEvent(new Event('change'));
  }

  #do(action: KeyAction): void {
    const s = this.#session;
    if (!s) return;
    const moved = {
      'game.back': () => s.back(),
      'game.forward': () => s.forward(),
      'game.previousVariation': () => s.variation(-1),
      'game.nextVariation': () => s.variation(1),
      'game.start': () => s.toStart(),
      'game.end': () => s.toEnd(),
    }[action]();
    if (!moved) this.#draw();
  }

  #play(point: Point): void {
    const s = this.#session;
    if (!s) return;
    const played = s.play(point);
    if (!played.ok) {
      this.#refused = refusedText(played.reason);
      this.#draw();
    }
  }

  async #save(): Promise<void> {
    const s = this.#session;
    const path = this.#path;
    if (!s || !path || this.#saving) return;
    this.#saving = true;
    this.#draw();
    try {
      const store = await this.#openStore();
      let original: string | null = null;
      try {
        original = decodeSgf(new Uint8Array(await (await store.read(path)).arrayBuffer())).text;
      } catch (e) {
        if (!(e instanceof NotFoundError)) throw e;
      }
      await store.write(path, savedText(original, s.root));
      this.#error = '';
      this.#saved = `Saved to ${nameOf(path)} in Files.`;
      s.markSaved();
    } catch (e) {
      this.#error = `The game couldn’t be saved: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      this.#saving = false;
      this.#draw();
    }
  }

  async #openStore(): Promise<OpfsFileStore> {
    this.#store ??= await OpfsFileStore.open();
    return this.#store;
  }

  // ------------------------------------------------------------------ the games to choose from

  /** Files' games, listed for choosing, and listed again when Files' storage changes. */
  async #listGames(): Promise<void> {
    try {
      const store = await this.#openStore();
      if (!this.#unwatch) {
        const changed = () => {
          if (!this.#session && !this.#disposed) void this.#listGames();
        };
        store.addEventListener('change', changed);
        this.#unwatch = () => store.removeEventListener('change', changed);
      }
      const catalog = await loadCatalog(store);
      const files = (await walk(store)).filter((e: FileEntry) => e.kind === 'file' && !e.path.startsWith('/.stonemind'));
      const games: Listed[] = [];
      for (const f of files) {
        // A file Files hasn't seen yet is worked out as Files would; its catalog is Files' to write.
        const kind = catalog.files[f.path]?.kind ?? (/\.sgf$/i.test(f.name) ? await store.read(f.path).then((b) => evaluateKind(f.name, b)).then((r) => ('kind' in r ? r.kind : undefined)).catch(() => undefined) : undefined);
        if (kind !== 'game') continue;
        let players = '';
        try {
          const { info } = readGameSummary(new Uint8Array(await (await store.read(f.path)).arrayBuffer()));
          if (info.PB || info.PW) players = `${info.PB || 'Black'} vs ${info.PW || 'White'}`;
        } catch {
          // The list still offers it; opening it says what is wrong.
        }
        games.push({ path: f.path, players });
      }
      games.sort((a, b) => a.path.localeCompare(b.path));
      if (this.#disposed || this.#session) return;
      this.#games = games;
    } catch (e) {
      this.#error = `Files’ games couldn’t be listed: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (!this.#session) this.#draw();
  }

  // ------------------------------------------------------------------ drawing

  #draw(): void {
    if (this.#disposed) return;
    const s = this.#session;
    if (!s) {
      this.#view.configure({ label: 'Go board, 19 by 19' });
      this.#view.update({ board: EMPTY_BOARD });
      this.panel.replaceChildren(this.#chooser());
      return;
    }
    const history = s.history();
    const played = s.move();
    const t = this.#territory;
    const marks: Mark[] = [...(t?.dead ?? []).map((point) => ({ point, kind: 'cross' as const })), ...(this.#marked ? [{ point: this.#marked, kind: 'circle' as const }] : [])];
    this.#view.configure({ label: `Go board, ${s.size.width} by ${s.size.height}` });
    this.#view.update({
      board: history.board,
      ...(played && played.move !== 'pass' ? { lastMove: played.move } : {}),
      ...(marks.length ? { marks } : {}),
      ...(this.#candidates ? { candidates: this.#candidates } : {}),
      ...(t?.ownership ? { ownership: t.ownership } : {}),
      ...(t?.pick ? { pickStones: true } : { toPlay: history.toPlay }),
    });
    const p = (this.#parts ??= this.#build());
    p.title.textContent = this.name;
    p.info.replaceChildren(...infoRows(s.root).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
    p.rules.textContent = s.assumedRules ? 'The file’s rules aren’t known, so its moves are played under Japanese rules.' : '';
    p.rules.hidden = !s.assumedRules;
    const text = nodeText(s);
    p.move.textContent = text.move;
    p.variations.textContent = text.variations;
    p.variations.hidden = !text.variations;
    p.captures.textContent = text.captures;
    const comment = s.comment();
    p.comment.textContent = comment;
    p.comment.hidden = !comment;
    const { index, current } = s;
    const can: Record<KeyAction, boolean> = {
      'game.start': current !== index.root,
      'game.back': current !== index.root,
      'game.forward': index.children(current).length > 0,
      'game.end': index.children(current).length > 0,
      'game.previousVariation': index.previousVariation(current) !== undefined,
      'game.nextVariation': index.nextVariation(current) !== undefined,
    };
    const keys = this.#options.keys();
    for (const [action, b] of p.steps) {
      const name = STEPS.find((x) => x[0] === action)![2];
      const key = keys[action];
      b.disabled = !can[action];
      b.setAttribute('aria-label', name);
      b.title = key ? `${name} (${keyText(key)})` : name;
      if (key) b.setAttribute('aria-keyshortcuts', key);
      else b.removeAttribute('aria-keyshortcuts');
    }
    p.save.disabled = !s.edited || this.#saving;
    p.status.textContent = this.#saving ? 'Saving…' : s.edited ? 'Changes not saved to the file.' : this.#saved || `From ${nameOf(this.#path!)} in Files.`;
    p.error.textContent = this.#error || this.#refused;
    p.error.hidden = !p.error.textContent;
  }

  /** The game panel, built once a game is open; `#draw` fills it in. */
  #build(): Parts {
    const steps = new Map<KeyAction, HTMLButtonElement>();
    const group = el('div', { className: 'review-steps' });
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Move through the game');
    for (const [action, icon] of STEPS) {
      const b = el('button', { type: 'button', className: 'sm-btn sm-icon-btn review-step', textContent: icon });
      b.dataset['action'] = action;
      b.addEventListener('click', () => this.#do(action));
      steps.set(action, b);
      group.append(b);
    }
    const save = el('button', { type: 'button', className: 'sm-btn sm-btn--primary', textContent: 'Save' });
    save.addEventListener('click', () => void this.#save());
    const parts = {
      title: el('h3', { className: 'review-title' }),
      info: el('dl', { className: 'review-info' }),
      rules: el('p', { className: 'review-note' }),
      move: el('p', { className: 'review-move' }),
      variations: el('p', { className: 'review-note' }),
      captures: el('p', { className: 'review-note' }),
      comment: el('p', { className: 'review-comment' }),
      steps,
      save,
      status: el('p', { className: 'review-note', role: 'status' }),
      error: el('p', { className: 'review-error', role: 'alert' }),
    };
    const node = el('div', { className: 'review-node' }, parts.move, parts.variations, parts.captures);
    node.setAttribute('aria-live', 'polite');
    this.panel.replaceChildren(
      el('div', { className: 'review-side' },
        parts.title, parts.info, parts.rules, node, group, parts.comment, parts.error,
        el('div', { className: 'review-actions' }, save, parts.status)),
    );
    return parts;
  }

  /** Before a game: Files' games to choose from. */
  #chooser(): HTMLElement {
    const box = el('div', { className: 'review-side review-choose' }, el('h3', { className: 'review-title' }, 'Review a game'));
    if (this.#error) box.append(el('p', { className: 'review-error', role: 'alert' }, this.#error));
    const files = el('button', { type: 'button', className: 'sm-btn', textContent: 'Open Files' });
    files.addEventListener('click', () => this.#options.openFiles());
    if (!this.#games) {
      box.append(el('p', { className: 'review-note', role: 'status' }, 'Looking for games in Files…'));
      return box;
    }
    if (!this.#games.length) {
      box.append(el('p', { className: 'review-note' }, 'Files has no games yet. Import an SGF game in Files, then choose it here.'), files);
      return box;
    }
    const list = el('ul', { className: 'review-games' });
    for (const g of this.#games) {
      const b = el('button', { type: 'button', className: 'review-game' }, el('span', { className: 'review-game-name' }, nameOf(g.path)), el('span', { className: 'review-note' }, g.players));
      b.addEventListener('click', () => void this.open(g.path));
      list.append(el('li', {}, b));
    }
    box.append(el('p', { className: 'review-note' }, 'Choose a game from Files to review.'), list, files);
    return box;
  }
}

