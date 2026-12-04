// Play (Milestone 3, step 2; in a workspace from Milestone 4, step 3): a game against an engine from Engines, on the
// goban kit's board. The game's rules are the play logic's (game.ts); this is the session of one Play workspace, with
// its two panels: the goban (`board`) and the game panel (`panel`), which the workspace tiles.
//
// - **A new game:** board size, rule set, komi, colour, handicap, and an engine running in Engines: as KataGo, with its
//   strength, or as a player of a chosen rank (an engine with a human network beside its own; `rank.ts`).
// - **The game:** the board with the last move marked; captures; whose turn it is, or that the engine is thinking;
//   Pass and Resign. The engine's move appears when its search ends.
// - **The end:** after two passes, the engine suggests the dead stones; the player changes them by picking stones, and
//   the count and result follow. After a resignation, the result.
// - **Save to Files:** the record, at the top of Files' storage, where Files shows it as a game.
// - **Between visits:** `snapshot` gives the session as JSON (its game and new-game choices) and the constructor takes
//   it back; a `change` event follows every change worth saving.
// - **Its game session** (`gameSession`, the session kit's), for the workspace's panels: each move is added to it as
//   the game goes on (`followGame`), and nothing the panels add is taken away. It is saved between visits with the
//   game, and Save to Files writes it. It holds analysis back while the game goes on (`ANALYSIS_DURING_GAME`). The
//   panels are given it only while there is a game (docs/OPEN-QUESTIONS.md, 53).
import { OpfsFileStore } from '@stonemind/files';
import { Board, type Color, type Move, type Point } from '@stonemind/goban';
import { type Candidate, GobanView, type Mark, type PickDetail, type PlayDetail } from '@stonemind/goban/view';
import { NAMED_RULE_SETS, type RuleSetId } from '@stonemind/rules';
import { GameSession, type SavedSession } from '@stonemind/session';
import { writeSgf, type SgfNode } from '@stonemind/sgf';
import { type EngineHostClient, hostClient } from '../engines/client.js';
import { type RunningEngine, runningEngines } from '../engines/running.js';
import { Game, STRENGTHS, engineTurn, suggestDead, type GameSetup, type SavedGame } from './game.js';
import { maxHandicap } from './handicap.js';
import { RANKS, RANK_VISITS, type RankFamily, profileText, rankProfile, rankText, readRankProfile } from './rank.js';
import type { TerritoryView } from '../panels/territory.js';
import { followGame, gameTree, type RecordInfo } from './record.js';
import { BOARD_SIZES, countLines, defaultKomi, freeName, isoDate, recordName, refusedText, resultText, strengthText } from './words.js';

type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'dataset'>> & { dataset?: Record<string, string> };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
}

/** Hides a decoration from assistive technology. */
function hidden<T extends HTMLElement>(node: T): T {
  node.setAttribute('aria-hidden', 'true');
  return node;
}

const COLOUR = { B: 'Black', W: 'White' } as const;
const other = (c: Color): Color => (c === 'B' ? 'W' : 'B');

/** The settings the new-game form holds. */
interface Choices {
  size: number;
  rules: RuleSetId;
  komi: number;
  player: Color;
  handicap: number;
  engine: string;
  visits: number;
  /** The engine plays as KataGo, or as a player of a rank. */
  opponent: 'katago' | 'rank';
  /** The rank, such as "5k", and its family of openings, for a game against a rank. */
  rank: string;
  family: RankFamily;
}

/** A running engine the player can play. */
interface Opponent {
  readonly id: string;
  readonly name: string;
}

/** How the engine plays a game, in words: its strength, or the rank it plays as. */
function playsText(setup: Pick<GameSetup, 'visits' | 'profile'>): string {
  return setup.profile ? `as ${profileText(setup.profile)}` : strengthText(setup.visits);
}

export interface PlayOptions {
  /** Opens the Engines app, for when no engine is running. */
  readonly openEngines: () => void;
}

/** A Play session as JSON data, saved between visits. */
export interface SavedPlay {
  readonly choices: Choices;
  readonly game: SavedGame | null;
  readonly opponent: Opponent | null;
  /** When the game started, as an ISO date and time. */
  readonly started: string;
  readonly dead: readonly Point[];
  readonly saved: string | null;
  /** The game's session, with what the panels added. */
  readonly session?: SavedSession;
  /** Whether the panels added to the session since the game was last saved to Files. */
  readonly notes?: boolean;
}

let sessions = 0;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Whether the analysis and territory panels work while a game against the engine goes on. Not in this first version:
 * they wait until the game ends (the owner's decision, 2026-12-01). An optional setting may later set this.
 */
export const ANALYSIS_DURING_GAME = false;

/** Before a game: an empty board of the size chosen. */
const emptyTree = (size: number): SgfNode => ({ properties: [{ id: 'SZ', values: [String(size)] }], children: [] });

export class PlaySession extends EventTarget {
  /** The goban panel. */
  readonly board = el('div', { className: 'play-board' });
  /** The game panel: the new-game form, or the players, status and controls. */
  readonly panel = el('div', { className: 'play' });
  #options: PlayOptions;
  #client: EngineHostClient | null = null;
  #connectError: string | null = null;
  #choices: Choices = { size: 19, rules: 'japanese', komi: 6.5, player: 'B', handicap: 0, engine: '', visits: 100, opponent: 'katago', rank: '5k', family: 'rank' };
  #game: Game | null = null;
  #opponent: Opponent | null = null;
  #started = new Date();
  #thinking: AbortController | null = null;
  #queries = 0;
  #message = '';
  #error: string | null = null;
  #confirmResign = false;
  #dead: Point[] = [];
  #suggesting = false;
  #saved: string | null = null;
  #view = new GobanView(document, { label: 'Go board' });
  /** The engine wasn't running when it was its turn: it moves when it is running again. */
  #waiting = false;
  #disposed = false;
  /** Names this session's radio groups apart from another Play workspace's. */
  #uid = `play-${++sessions}`;
  #lastChange = '';
  /** The game session to start the next game in afresh: a new game's, not one that goes on. */
  #fresh = true;
  /** The session is being brought up to date with the game: its events are this session's own doing. */
  #following = false;
  /** The panels added to the session (notes, variations) since the game was last saved to Files. */
  #notes = false;
  /** New game was pressed with notes not saved: it asks first. */
  #confirmNew = false;
  /** The game as a game session: each move is added to it. */
  readonly #gameSession: GameSession;
  /** A point a panel marks on the board (a note's chip), or null. */
  #marked: Point | null = null;
  /** The moves the analysis panel suggests, drawn on the board; null with none. */
  #candidates: readonly Candidate[] | null = null;
  /** The territory panel's ownership of the position, Black positive; null with none. */
  #ownership: readonly number[] | null = null;

  /**
   * The game session, for the workspace's panels; null before a game has started or after New game, since starting a
   * game replaces what it holds, and what the panels added would be lost.
   */
  get gameSession(): GameSession | null {
    return this.#game ? this.#gameSession : null;
  }

  /** Marks a point on the board for a panel (a note's chip), or clears it with null. */
  markPoint(point: Point | null): void {
    if (point?.x === this.#marked?.x && point?.y === this.#marked?.y) return;
    this.#marked = point;
    if (this.#game) this.#draw();
  }

  /**
   * Draws the territory panel's ownership on the board, or clears it with null. While Play marks a finished game's dead
   * stones, its own count is drawn instead, and the panel's dead stones are never used: Play counts in its game panel.
   */
  showTerritory(view: TerritoryView | null): void {
    const ownership = view?.ownership ?? null;
    if (ownership === this.#ownership) return;
    this.#ownership = ownership;
    if (this.#game) this.#draw();
  }

  /** Draws the moves the analysis panel suggests on the board, or clears them with null. */
  showCandidates(candidates: readonly Candidate[] | null): void {
    if (candidates === null && this.#candidates === null) return;
    this.#candidates = candidates;
    if (this.#game) this.#draw();
  }

  /** A new session, or one saved by `snapshot` (a saved game that can't be read leaves the new-game form, saying why). */
  constructor(options: PlayOptions, saved?: unknown) {
    super();
    this.#options = options;
    this.board.append(this.#view.element);
    this.#view.element.addEventListener('goban-play', (e) => this.#play((e as CustomEvent<PlayDetail>).detail.point));
    this.#view.element.addEventListener('goban-pick', (e) => this.#pick((e as CustomEvent<PickDetail>).detail.point));
    const restored = saved !== undefined && saved !== null ? this.#restore(saved) : undefined;
    this.#fresh = !restored;
    this.#gameSession = restored ?? new GameSession(emptyTree(this.#choices.size));
    // What the panels change is saved with the workspace.
    for (const type of ['tree', 'current', 'edited']) {
      this.#gameSession.addEventListener(type, () => {
        if (this.#following) return;
        if (type === 'tree' && this.#game) this.#notes = true;
        this.#announce();
      });
    }
    this.#render();
    void this.#connect();
  }

  /** Reads a saved session back; gives the game's session, if the game and its session could be read. */
  #restore(saved: unknown): GameSession | undefined {
    if (!isObject(saved)) return undefined;
    const c = saved['choices'];
    if (isObject(c)) {
      const n = (k: string, ok: (v: number) => boolean) => (typeof c[k] === 'number' && ok(c[k] as number) ? (c[k] as number) : undefined);
      const size = n('size', (v) => BOARD_SIZES.includes(v));
      const komi = n('komi', (v) => Number.isInteger(v * 2) && Math.abs(v) <= 400);
      const handicap = n('handicap', (v) => Number.isInteger(v) && v >= 0);
      const visits = n('visits', (v) => STRENGTHS.includes(v));
      this.#choices = {
        size: size ?? this.#choices.size,
        rules: NAMED_RULE_SETS.some((r) => r.id === c['rules']) ? (c['rules'] as RuleSetId) : this.#choices.rules,
        komi: komi ?? this.#choices.komi,
        player: c['player'] === 'W' ? 'W' : 'B',
        handicap: handicap !== undefined && handicap <= maxHandicap(size ?? 19, size ?? 19) ? handicap : 0,
        engine: typeof c['engine'] === 'string' ? c['engine'] : '',
        visits: visits ?? this.#choices.visits,
        opponent: c['opponent'] === 'rank' ? 'rank' : 'katago',
        rank: typeof c['rank'] === 'string' && RANKS.includes(c['rank']) ? c['rank'] : this.#choices.rank,
        family: c['family'] === 'preaz' ? 'preaz' : 'rank',
      };
    }
    const o = saved['opponent'];
    if (saved['game'] === null || saved['game'] === undefined) return undefined;
    try {
      if (!isObject(o) || typeof o['id'] !== 'string' || typeof o['name'] !== 'string') throw new RangeError('it has no engine');
      this.#game = Game.restore(saved['game']);
      this.#opponent = { id: o['id'], name: o['name'] };
      const started = new Date(String(saved['started']));
      this.#started = Number.isNaN(started.getTime()) ? new Date() : started;
      const dead = Array.isArray(saved['dead']) ? saved['dead'] : [];
      this.#dead = dead.filter((p): p is Point => isObject(p) && Number.isInteger(p['x']) && Number.isInteger(p['y']));
      this.#saved = typeof saved['saved'] === 'string' ? saved['saved'] : null;
      this.#notes = saved['notes'] === true;
    } catch (e) {
      this.#game = null;
      this.#opponent = null;
      this.#error = `The saved game couldn’t be read: ${e instanceof Error ? e.message : String(e)}`;
      return undefined;
    }
    // A game saved before it had a session gets one from its record, as a new game does.
    if (saved['session'] === undefined) return undefined;
    try {
      return GameSession.restore(saved['session']);
    } catch (e) {
      this.#error = `The game’s notes and variations couldn’t be read: ${e instanceof Error ? e.message : String(e)}`;
      return undefined;
    }
  }

  /** The session as JSON data, to save between visits. */
  snapshot(): SavedPlay {
    return {
      choices: this.#choices,
      game: this.#game?.toJSON() ?? null,
      opponent: this.#opponent,
      started: this.#started.toISOString(),
      dead: this.#dead,
      saved: this.#saved,
      ...(this.#game ? { session: this.#gameSession.toJSON(), notes: this.#notes } : {}),
    };
  }

  /** Why closing the workspace asks first: a game in progress is lost. */
  get closeWarning(): string | null {
    return this.inProgress ? 'Its game in progress is lost.' : null;
  }

  /** The workspace's name: the game's players, or a new game. */
  get name(): string {
    if (!this.#game || !this.#opponent) return 'New game';
    const profile = this.#game.setup.profile;
    return `You vs ${profile ? profileText(profile) : this.#opponent.name}`;
  }

  /** The engine the workspace plays, or will play: its id. */
  get engineId(): string | null {
    return this.#opponent?.id ?? (this.#choices.engine || null);
  }

  /** The engine and its strength in words, for the Layouts bar. */
  get engineText(): string {
    const id = this.engineId;
    if (!id) return 'No engine chosen yet';
    const name = this.#opponent?.name ?? this.#opponents().find((o) => o.id === id)?.name ?? id;
    const c = this.#choices;
    return `${name}, ${playsText(this.#game?.setup ?? { visits: c.visits, ...(c.opponent === 'rank' ? { profile: rankProfile(c.family, c.rank) } : {}) })}`;
  }

  /** Whether a game is going on, which closing the workspace would lose. */
  get inProgress(): boolean {
    return !!this.#game && !this.#game.over;
  }

  /** Stops the engine's search; the session is done with. */
  dispose(): void {
    this.#disposed = true;
    this.#thinking?.abort();
    this.#thinking = null;
  }

  async #connect(): Promise<void> {
    try {
      this.#client = await hostClient();
      this.#client.addEventListener('status', () => {
        if (this.#disposed) return;
        // An engine the game waits for is running again: it takes its turn.
        if (this.#waiting && this.#opponent && this.#opponents().some((o) => o.id === this.#opponent!.id)) {
          this.#waiting = false;
          this.#error = null;
          void this.#afterMove();
        } else if (!this.#game || this.#waiting) this.#render();
      });
    } catch (e) {
      this.#connectError = e instanceof Error ? e.message : String(e);
    }
    this.#render();
    // A restored game whose engine was to move, or count, goes on.
    if (this.#game && (this.#game.turn === 'engine' || (this.#game.counted && !this.#dead.length && !this.#saved))) void this.#afterMove();
  }

  /** The engines running now, by their names in Engines. */
  #opponents(): RunningEngine[] {
    return runningEngines(this.#client);
  }

  // ------------------------------------------------------------------ actions

  #start(): void {
    const c = this.#choices;
    const opponent = this.#opponents().find((o) => o.id === c.engine);
    if (!opponent || !this.#client) return;
    const ranked = c.opponent === 'rank';
    if (ranked && !opponent.human) return;
    const setup: GameSetup = {
      width: c.size, height: c.size, rules: c.rules, komi: c.komi, handicap: c.handicap, player: c.player,
      visits: ranked ? RANK_VISITS : c.visits,
      ...(ranked ? { profile: rankProfile(c.family, c.rank) } : {}),
    };
    try {
      this.#game = Game.start(setup);
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
      this.#render();
      return;
    }
    this.#opponent = { id: opponent.id, name: opponent.name };
    this.#started = new Date();
    this.#message = '';
    this.#error = null;
    this.#confirmResign = false;
    this.#dead = [];
    this.#saved = null;
    this.#fresh = true;
    this.#notes = false;
    this.#render();
    this.board.querySelector<HTMLElement>('.sm-goban-board')?.focus();
    void this.#engineMove();
  }

  /** Lets the engine move, if it is its turn. */
  async #engineMove(): Promise<void> {
    const game = this.#game;
    if (!game || game.turn !== 'engine' || !this.#client || !this.#opponent || this.#thinking || this.#disposed) return;
    if (!this.#running()) return;
    const abort = new AbortController();
    this.#thinking = abort;
    this.#error = null;
    this.#render();
    try {
      const engine = this.#client.engine(this.#opponent.id);
      const turn = await engineTurn(game, engine, `play-${++this.#queries}`, abort.signal);
      if (this.#game !== game) return;
      this.#game = turn.game;
      const name = this.#opponent.name;
      this.#message = turn.move === 'resign' ? `${name} resigned.` : turn.move === 'pass' ? `${name} passed.` : '';
    } catch (e) {
      if (abort.signal.aborted || this.#game !== game) return;
      this.#error = `${this.#opponent.name} couldn’t move: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      if (this.#thinking === abort) this.#thinking = null;
    }
    this.#render();
    await this.#afterMove();
  }

  /** The player's move or pass. */
  #play(move: Move): void {
    const game = this.#game;
    if (!game || this.#thinking) return;
    const played = game.play(move);
    if (!played.ok) {
      this.#message = refusedText(played.reason);
      this.#render();
      return;
    }
    this.#game = played.game;
    this.#message = move === 'pass' ? 'You passed.' : '';
    this.#confirmResign = false;
    this.#render();
    void this.#afterMove();
  }

  async #afterMove(): Promise<void> {
    const game = this.#game;
    if (!game) return;
    if (game.counted) await this.#suggest();
    else void this.#engineMove();
  }

  #resign(): void {
    if (!this.#game || this.#game.over) return;
    this.#thinking?.abort();
    this.#thinking = null;
    this.#game = this.#game.resign();
    this.#message = 'You resigned.';
    this.#confirmResign = false;
    this.#render();
  }

  /** Asks the engine which stones are dead; the player can change them. */
  async #suggest(): Promise<void> {
    const game = this.#game;
    if (!game || !this.#client || !this.#opponent || this.#disposed) return;
    if (!this.#running()) return;
    this.#suggesting = true;
    this.#render();
    try {
      this.#dead = await suggestDead(game, this.#client.engine(this.#opponent.id), `play-${++this.#queries}`);
    } catch (e) {
      if (this.#game !== game) return;
      this.#dead = [];
      this.#error = `${this.#opponent.name} couldn’t suggest dead stones (${e instanceof Error ? e.message : String(e)}). Mark them yourself.`;
    } finally {
      this.#suggesting = false;
    }
    if (this.#game === game) this.#render();
  }

  /** Whether the game's engine is running; if not, the game waits for it, saying so. */
  #running(): boolean {
    const opponent = this.#opponent!;
    if (this.#opponents().some((o) => o.id === opponent.id)) return true;
    this.#waiting = true;
    this.#error = `${opponent.name} isn’t running. Start it in Engines, and the game goes on.`;
    this.#render();
    return false;
  }

  /** Marks a stone's whole chain dead, or alive again. */
  #pick(point: Point): void {
    const game = this.#game;
    if (!game?.counted || this.#suggesting) return;
    const chain = game.history.board.group(point)?.stones ?? [];
    const key = (p: Point) => `${p.x},${p.y}`;
    const marked = new Set(this.#dead.map(key));
    this.#dead = marked.has(key(point)) ? this.#dead.filter((p) => !chain.some((c) => key(c) === key(p))) : [...this.#dead, ...chain];
    this.#saved = null;
    this.#render();
  }

  async #save(): Promise<void> {
    const game = this.#game;
    const opponent = this.#opponent;
    if (!game || !opponent) return;
    // The game's session: the record, with what the panels added.
    this.#follow();
    const text = writeSgf([this.#gameSession.root]);
    try {
      const store = await OpfsFileStore.open();
      const taken = new Set((await store.list('/')).map((e) => e.name));
      const path = `/${freeName(recordName(this.#started), (n) => taken.has(n))}`;
      await store.write(path, text);
      this.#gameSession.markSaved();
      this.#notes = false;
      this.#confirmNew = false;
      this.#saved = path;
      this.#error = null;
    } catch (e) {
      this.#error = `The game couldn’t be saved: ${e instanceof Error ? e.message : String(e)}`;
    }
    this.#render();
  }

  /** The record's players, date and dead stones. */
  #recordInfo(game: Game, opponentName: string): RecordInfo {
    const { profile } = game.setup;
    const engineName = profile ? `${opponentName} as ${profileText(profile)}` : `${opponentName} (${strengthText(game.setup.visits)})`;
    const names = { [game.setup.player]: 'Player', [game.engine]: engineName } as Record<Color, string>;
    // Against a rank, the record gives the engine's rank as SGF does too (`BR`, `WR`).
    const rank = readRankProfile(game.setup.profile)?.rank;
    return {
      black: names.B, white: names.W, date: isoDate(this.#started), dead: this.#dead,
      ...(rank ? (game.engine === 'B' ? { blackRank: rank } : { whiteRank: rank }) : {}),
    };
  }

  #newGame(): void {
    this.#confirmNew = false;
    this.#thinking?.abort();
    this.#thinking = null;
    this.#game = null;
    this.#opponent = null;
    this.#waiting = false;
    this.#message = '';
    this.#error = null;
    this.#render();
    this.panel.querySelector<HTMLElement>('select, input')?.focus();
  }

  // ------------------------------------------------------------------ drawing

  #render(): void {
    this.#draw();
    this.#announce();
  }

  /**
   * Fires `change` if anything the workspace saves or shows elsewhere has changed (its name, engine, whether a game is
   * going on). A redraw for the engine host's status alone isn't a change.
   */
  #announce(): void {
    this.#follow();
    const key = JSON.stringify([this.snapshot(), this.name, this.engineText, this.inProgress]);
    if (key !== this.#lastChange) {
      this.#lastChange = key;
      this.dispatchEvent(new Event('change'));
    }
  }

  /**
   * The game session follows the game: a new game starts it afresh; a game going on adds its moves and result to it,
   * taking nothing away. Analysis is held while the game goes on.
   */
  #follow(): void {
    const game = this.#game;
    this.#following = true;
    try {
      if (game) {
        const info = this.#recordInfo(game, this.#opponent?.name ?? 'Engine');
        if (this.#fresh) {
          this.#gameSession.replace(gameTree(game, info));
          this.#fresh = false;
        } else followGame(this.#gameSession, game, info);
      }
      this.#gameSession.holdAnalysis = this.inProgress && !ANALYSIS_DURING_GAME;
    } finally {
      this.#following = false;
    }
  }

  #draw(): void {
    if (this.#game) this.panel.replaceChildren(this.#playing(this.#game));
    else {
      // Before a game, the board shows the size chosen, empty, and takes no moves.
      const size = this.#choices.size;
      this.#view.configure({ label: `Go board, ${size} by ${size}` });
      this.#view.update({ board: Board.empty(size, size) });
      this.panel.replaceChildren(this.#setup());
    }
  }

  #setup(): HTMLElement {
    const c = this.#choices;
    const form = el('form', { className: 'play-setup' });
    form.setAttribute('aria-label', 'New game');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#start();
    });
    const field = (label: string, control: HTMLElement, note?: string) =>
      el('label', { className: 'play-field' }, el('span', { className: 'sm-label' }, label), control, ...(note ? [el('span', { className: 'play-note' }, note)] : []));
    const select = (options: readonly (readonly [string, string])[], value: string, change: (v: string) => void) => {
      const s = el('select', { className: 'play-input' });
      for (const [v, text] of options) s.append(el('option', { value: v, textContent: text, selected: v === value }));
      s.addEventListener('change', () => change(s.value));
      return s;
    };
    const radios = (legend: string, name: string, options: readonly (readonly [string, string])[], value: string, change: (v: string) => void) => {
      const set = el('fieldset', { className: 'play-choices' }, el('legend', { className: 'sm-label' }, legend));
      for (const [v, text] of options) {
        const input = el('input', { type: 'radio', name, value: v, checked: v === value, dataset: { key: `${name}-${v}` } });
        input.addEventListener('change', () => change(v));
        set.append(el('label', { className: 'play-choice' }, input, text));
      }
      return set;
    };
    const resetKomi = () => (c.komi = defaultKomi(c.rules, c.handicap));
    const redraw = () => {
      const focused = document.activeElement;
      const key = focused instanceof HTMLElement && this.panel.contains(focused) ? focused.dataset['key'] : undefined;
      this.#render();
      if (key) this.panel.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus();
    };

    const size = radios('Board', `${this.#uid}-size`, BOARD_SIZES.map((n) => [String(n), `${n}×${n}`] as const), String(c.size), (v) => {
      c.size = Number(v);
      if (c.handicap > maxHandicap(c.size, c.size)) {
        c.handicap = 0;
        resetKomi();
      }
      redraw();
    });
    const rules = select(NAMED_RULE_SETS.map((r) => [r.id, r.label] as const), c.rules, (v) => {
      c.rules = v as RuleSetId;
      resetKomi();
      redraw();
    });
    rules.dataset['key'] = 'rules';
    const komi = el('input', { className: 'play-input', type: 'number', step: '0.5', min: '-400', max: '400', value: String(c.komi), required: true });
    komi.dataset['key'] = 'komi';
    komi.addEventListener('input', () => {
      const v = Number(komi.value);
      if (Number.isFinite(v)) c.komi = v;
    });
    const colour = radios('You play', `${this.#uid}-colour`, [['B', 'Black'], ['W', 'White']], c.player, (v) => {
      c.player = v as Color;
      this.#announce();
    });
    const most = maxHandicap(c.size, c.size);
    const handicaps: [string, string][] = [['0', 'None']];
    for (let h = 2; h <= most; h++) handicaps.push([String(h), `${h} stones`]);
    const handicap = select(handicaps, String(c.handicap), (v) => {
      c.handicap = Number(v);
      resetKomi();
      redraw();
    });
    handicap.dataset['key'] = 'handicap';
    const strength = select(STRENGTHS.map((v) => [String(v), strengthText(v)] as const), String(c.visits), (v) => {
      c.visits = Number(v);
      this.#announce();
    });
    // The engine as KataGo at a strength, or as a player of a rank with its family of openings.
    const plays = radios('It plays as', `${this.#uid}-opponent`, [['katago', 'KataGo'], ['rank', 'A player of a rank']], c.opponent, (v) => {
      c.opponent = v as Choices['opponent'];
      redraw();
    });
    const rank = select(RANKS.map((r) => [r, rankText(r)] as const), c.rank, (v) => {
      c.rank = v;
      this.#announce();
    });
    rank.dataset['key'] = 'rank';
    const family = radios('Its openings', `${this.#uid}-family`, [['rank', 'Modern'], ['preaz', 'Of 2016, before AlphaZero']], c.family, (v) => {
      c.family = v as RankFamily;
      this.#announce();
    });

    const opponents = this.#opponents();
    if (!opponents.some((o) => o.id === c.engine)) c.engine = opponents[0]?.id ?? '';
    let engine: HTMLElement;
    if (opponents.length) {
      engine = field('Engine', select(opponents.map((o) => [o.id, o.name] as const), c.engine, (v) => {
        c.engine = v;
        this.#announce();
      }));
    } else {
      const open = el('button', { type: 'button', className: 'sm-btn', textContent: 'Open Engines' });
      open.addEventListener('click', () => this.#options.openEngines());
      const why = this.#connectError
        ? `The engine host couldn’t be reached: ${this.#connectError}`
        : this.#client
          ? 'No engine is running. Start one in Engines, then come back.'
          : 'Connecting to the engine host…';
      engine = el('div', { className: 'play-field play-no-engine' }, el('span', { className: 'sm-label' }, 'Engine'), el('p', { className: 'play-note', role: 'status' }, why), open);
    }
    // A rank's moves come from a human network beside the engine's own: without one, the game can't start.
    const chosen = opponents.find((o) => o.id === c.engine);
    const ranked = c.opponent === 'rank';
    const noHuman = ranked && !!chosen && !chosen.human;
    const how: HTMLElement[] = [plays];
    if (!ranked) how.push(field('Strength', strength));
    else {
      how.push(field('Rank', rank, `It searches ${strengthText(RANK_VISITS)}, and plays a move a player of this rank would likely play.`), family);
      if (noHuman) {
        const open = el('button', { type: 'button', className: 'sm-btn', textContent: 'Open Engines' });
        open.addEventListener('click', () => this.#options.openEngines());
        how.push(el('div', { className: 'play-field play-no-human' },
          el('p', { className: 'play-note', role: 'status' }, `${chosen.name} has no human network beside its own. Choose one for it in Engines and start it again, then come back.`),
          open));
      }
    }
    const start = el('button', { type: 'submit', className: 'sm-btn sm-btn--primary', textContent: 'Start game', disabled: !opponents.length || noHuman });
    form.append(
      size,
      field('Rules', rules),
      field('Komi', komi, 'Points White receives.'),
      colour,
      field('Handicap', handicap, c.handicap ? 'Black’s stones go on the standard points; White moves first.' : ''),
      engine,
      ...how,
      ...(this.#error ? [el('p', { className: 'play-error', role: 'alert' }, this.#error)] : []),
      el('div', { className: 'play-actions' }, start),
    );
    return form;
  }

  #markedMarks(): Mark[] {
    return this.#marked ? [{ point: this.#marked, kind: 'circle' }] : [];
  }

  #playing(game: Game): HTMLElement {
    const opponent = this.#opponent!;
    const over = game.over;
    const { board } = game.history;
    const played = game.history.played;
    const marking = game.counted;
    const deadMarks: Mark[] = this.#dead.map((point) => ({ point, kind: 'cross' }));
    const count = marking && !this.#suggesting ? game.count(this.#dead) : undefined;
    const yourTurn = game.turn === 'player' && !this.#thinking;
    this.#view.configure({ label: `Go board, ${board.width} by ${board.height}` });
    this.#view.update({
      board,
      ...(played && played.move !== 'pass' ? { lastMove: played.move } : {}),
      ...(yourTurn ? { toPlay: game.setup.player } : {}),
      ...(marking && !this.#suggesting ? { pickStones: true } : {}),
      ...(marking && !this.#suggesting ? { marks: [...deadMarks, ...this.#markedMarks()] } : this.#marked ? { marks: this.#markedMarks() } : {}),
      ...(this.#candidates && !marking ? { candidates: this.#candidates } : {}),
      // Territory, as half-size ownership squares, so the stones stay the clearest thing on the board.
      ...(count ? { ownership: count.owner.map((o, i) => (board.at({ x: i % board.width, y: Math.floor(i / board.width) }) ? 0 : o === 'B' ? 0.5 : o === 'W' ? -0.5 : 0)) } : {}),
      ...(!marking && this.#ownership ? { ownership: this.#ownership } : {}),
    });

    const name = (c: Color) => (c === game.setup.player ? 'You' : opponent.name);
    const player = (c: Color) =>
      el('li', { className: `play-player${game.history.toPlay === c && !over ? ' is-to-play' : ''}` },
        hidden(el('span', { className: `play-stone is-${c === 'B' ? 'black' : 'white'}` })),
        el('span', { className: 'play-player-text' },
          el('span', { className: 'play-player-name' }, `${COLOUR[c]}: ${name(c)}`),
          el('span', { className: 'play-captures' }, `Captured ${board.captures[other(c)]}`)));

    let status: string;
    if (over) status = `Game over. ${this.#message}`.trim();
    else if (this.#thinking) status = `${this.#message} ${opponent.name} is thinking…`.trim();
    else if (this.#waiting) status = `Waiting for ${opponent.name}.`;
    else if (game.turn === 'player') status = `${this.#message} Your move.`.trim();
    else status = this.#message || `${opponent.name} to move.`;

    const side = el('div', { className: 'play-side' },
      el('ul', { className: 'play-players' }, player('B'), player('W')),
      el('p', { className: 'play-status', role: 'status' }, status),
      el('p', { className: 'play-note' }, `Move ${game.history.moveNumber} · ${NAMED_RULE_SETS.find((r) => r.id === game.setup.rules)?.label} rules · komi ${game.setup.komi} · ${playsText(game.setup)}`));
    if (this.#error) {
      const retry = el('button', { type: 'button', className: 'sm-btn', textContent: 'Ask again' });
      retry.addEventListener('click', () => void this.#afterMove());
      const open = el('button', { type: 'button', className: 'sm-btn', textContent: 'Open Engines' });
      open.addEventListener('click', () => this.#options.openEngines());
      const action = this.#waiting ? [open] : game.turn === 'engine' || game.counted ? [retry] : [];
      side.append(el('div', { className: 'play-problem' }, el('p', { className: 'play-error', role: 'alert' }, this.#error), ...action));
    }

    if (!over) side.append(this.#controls(game, yourTurn));
    else side.append(this.#end(game, count));
    return side;
  }

  #controls(game: Game, yourTurn: boolean): HTMLElement {
    const box = el('div', { className: 'play-actions' });
    if (this.#confirmResign) {
      const yes = el('button', { type: 'button', className: 'sm-btn sm-btn--primary', textContent: 'Resign' });
      yes.addEventListener('click', () => this.#resign());
      const no = el('button', { type: 'button', className: 'sm-btn', textContent: 'Keep playing' });
      no.addEventListener('click', () => {
        this.#confirmResign = false;
        this.#render();
      });
      box.append(el('p', { className: 'play-confirm' }, 'Resign this game?'), yes, no);
      queueMicrotask(() => no.focus());
      return box;
    }
    const pass = el('button', { type: 'button', className: 'sm-btn', textContent: 'Pass', disabled: !yourTurn });
    pass.addEventListener('click', () => this.#play('pass'));
    const resign = el('button', { type: 'button', className: 'sm-btn', textContent: 'Resign', disabled: !!game.over });
    resign.addEventListener('click', () => {
      this.#confirmResign = true;
      this.#render();
    });
    box.append(pass, resign);
    return box;
  }

  #end(game: Game, count: ReturnType<Game['count']> | undefined): HTMLElement {
    const box = el('div', { className: 'play-end' });
    if (game.counted) {
      if (this.#suggesting) box.append(el('p', { className: 'play-note', role: 'status' }, `${this.#opponent!.name} is finding the dead stones…`));
      else if (count) {
        box.append(
          el('p', { className: 'play-note' }, 'Dead stones are crossed. Pick a stone to mark its group dead or alive again; the count follows.'),
          el('ul', { className: 'play-count' }, ...countLines(count).map((l) => el('li', {}, l))),
        );
      }
    }
    const result = count ? count.result : game.result();
    if (result) box.append(el('p', { className: 'play-result' }, `${resultText(result)} (${result})`));
    const save = el('button', { type: 'button', className: 'sm-btn sm-btn--primary', textContent: 'Save to Files', disabled: this.#suggesting });
    save.addEventListener('click', () => void this.#save());
    if (this.#confirmNew) {
      // The notes and variations the panels added go with the game unless it is saved first (the owner's decision,
      // 2026-12-01: ask before discarding them).
      const drop = el('button', { type: 'button', className: 'sm-btn', textContent: 'Don’t save' });
      drop.addEventListener('click', () => this.#newGame());
      const keep = el('button', { type: 'button', className: 'sm-btn', textContent: 'Cancel' });
      keep.addEventListener('click', () => {
        this.#confirmNew = false;
        this.#render();
      });
      box.append(
        el('p', { className: 'play-confirm' }, 'Save this game’s notes and variations to Files before starting a new game?'),
        el('div', { className: 'play-actions' }, save, drop, keep),
      );
      queueMicrotask(() => keep.focus());
    } else {
      const again = el('button', { type: 'button', className: 'sm-btn', textContent: 'New game' });
      again.addEventListener('click', () => {
        if (!this.#notes) return this.#newGame();
        this.#confirmNew = true;
        this.#render();
      });
      box.append(el('div', { className: 'play-actions' }, save, again));
    }
    if (this.#saved) box.append(el('p', { className: 'play-note', role: 'status' }, `Saved as ${this.#saved.slice(1)}, at the top of Files.`));
    return box;
  }
}
