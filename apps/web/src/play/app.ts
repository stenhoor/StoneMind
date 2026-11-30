// The Play app (Milestone 3, step 2): a game against an engine from Engines, on the goban kit's board, until the
// workspace kit gives Play a workspace of its own. The game's rules are the play logic's (game.ts); this is the page.
//
// - **A new game:** board size, rule set, komi, colour, handicap, and an engine running in Engines with its strength.
// - **The game:** the board with the last move marked; captures; whose turn it is, or that the engine is thinking;
//   Pass and Resign. The engine's move appears when its search ends.
// - **The end:** after two passes, the engine suggests the dead stones; the player changes them by picking stones, and
//   the count and result follow. After a resignation, the result.
// - **Save to Files:** the record, at the top of Files' storage, where Files shows it as a game.
import { OpfsFileStore } from '@stonemind/files';
import { type Color, type Move, type Point } from '@stonemind/goban';
import { GobanView, type Mark, type PickDetail, type PlayDetail } from '@stonemind/goban/view';
import { NAMED_RULE_SETS, type RuleSetId } from '@stonemind/rules';
import { loadDefinitions } from '../engines/app.js';
import { type EngineHostClient, hostClient } from '../engines/client.js';
import { Game, STRENGTHS, engineTurn, suggestDead, type GameSetup } from './game.js';
import { maxHandicap } from './handicap.js';
import { gameRecord } from './record.js';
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
}

/** A running engine the player can play. */
interface Opponent {
  readonly id: string;
  readonly name: string;
}

export interface PlayOptions {
  /** Opens the Engines app, for when no engine is running. */
  readonly openEngines: () => void;
}

export class PlayApp {
  readonly element = el('div', { className: 'play' });
  #options: PlayOptions;
  #client: EngineHostClient | null = null;
  #connectError: string | null = null;
  #choices: Choices = { size: 19, rules: 'japanese', komi: 6.5, player: 'B', handicap: 0, engine: '', visits: 100 };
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

  constructor(options: PlayOptions) {
    this.#options = options;
    this.#view.element.addEventListener('goban-play', (e) => this.#play((e as CustomEvent<PlayDetail>).detail.point));
    this.#view.element.addEventListener('goban-pick', (e) => this.#pick((e as CustomEvent<PickDetail>).detail.point));
    this.#render();
    void this.#connect();
  }

  async #connect(): Promise<void> {
    try {
      this.#client = await hostClient();
      this.#client.addEventListener('status', () => {
        if (!this.#game) this.#render();
      });
    } catch (e) {
      this.#connectError = e instanceof Error ? e.message : String(e);
    }
    this.#render();
  }

  /** The engines running now, by their names in Engines. */
  #opponents(): Opponent[] {
    const names = new Map(loadDefinitions().map((d) => [d.id, d.name]));
    let status;
    try {
      status = this.#client?.status;
    } catch {
      return [];
    }
    return (status?.engines ?? []).filter((e) => e.state === 'running').map((e) => ({ id: e.id, name: names.get(e.id) ?? e.id }));
  }

  // ------------------------------------------------------------------ actions

  #start(): void {
    const c = this.#choices;
    const opponent = this.#opponents().find((o) => o.id === c.engine);
    if (!opponent || !this.#client) return;
    const setup: GameSetup = { width: c.size, height: c.size, rules: c.rules, komi: c.komi, handicap: c.handicap, player: c.player, visits: c.visits };
    try {
      this.#game = Game.start(setup);
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
      this.#render();
      return;
    }
    this.#opponent = opponent;
    this.#started = new Date();
    this.#message = '';
    this.#error = null;
    this.#confirmResign = false;
    this.#dead = [];
    this.#saved = null;
    this.#render();
    this.element.querySelector<HTMLElement>('.sm-goban-board')?.focus();
    void this.#engineMove();
  }

  /** Lets the engine move, if it is its turn. */
  async #engineMove(): Promise<void> {
    const game = this.#game;
    if (!game || game.turn !== 'engine' || !this.#client || !this.#opponent) return;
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
    if (!game || !this.#client || !this.#opponent) return;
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
    const engineName = `${opponent.name} (${strengthText(game.setup.visits)})`;
    const names = { [game.setup.player]: 'Player', [game.engine]: engineName } as Record<Color, string>;
    const text = gameRecord(game, { black: names.B, white: names.W, date: isoDate(this.#started), dead: this.#dead });
    try {
      const store = await OpfsFileStore.open();
      const taken = new Set((await store.list('/')).map((e) => e.name));
      const path = `/${freeName(recordName(this.#started), (n) => taken.has(n))}`;
      await store.write(path, text);
      this.#saved = path;
      this.#error = null;
    } catch (e) {
      this.#error = `The game couldn’t be saved: ${e instanceof Error ? e.message : String(e)}`;
    }
    this.#render();
  }

  #newGame(): void {
    this.#thinking?.abort();
    this.#thinking = null;
    this.#game = null;
    this.#opponent = null;
    this.#message = '';
    this.#error = null;
    this.#render();
    this.element.querySelector<HTMLElement>('select, input')?.focus();
  }

  // ------------------------------------------------------------------ drawing

  #render(): void {
    this.element.replaceChildren(this.#game ? this.#playing(this.#game) : this.#setup());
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
      const key = focused instanceof HTMLElement && this.element.contains(focused) ? focused.dataset['key'] : undefined;
      this.#render();
      if (key) this.element.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus();
    };

    const size = radios('Board', 'play-size', BOARD_SIZES.map((n) => [String(n), `${n}×${n}`] as const), String(c.size), (v) => {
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
    const colour = radios('You play', 'play-colour', [['B', 'Black'], ['W', 'White']], c.player, (v) => {
      c.player = v as Color;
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
    });

    const opponents = this.#opponents();
    if (!opponents.some((o) => o.id === c.engine)) c.engine = opponents[0]?.id ?? '';
    let engine: HTMLElement;
    if (opponents.length) {
      engine = field('Engine', select(opponents.map((o) => [o.id, o.name] as const), c.engine, (v) => (c.engine = v)));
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
    const start = el('button', { type: 'submit', className: 'sm-btn sm-btn--primary', textContent: 'Start game', disabled: !opponents.length });
    form.append(
      size,
      field('Rules', rules),
      field('Komi', komi, 'Points White receives.'),
      colour,
      field('Handicap', handicap, c.handicap ? 'Black’s stones go on the standard points; White moves first.' : ''),
      engine,
      field('Strength', strength),
      ...(this.#error ? [el('p', { className: 'play-error', role: 'alert' }, this.#error)] : []),
      el('div', { className: 'play-actions' }, start),
    );
    return form;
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
      ...(marking && !this.#suggesting ? { pickStones: true, marks: deadMarks } : {}),
      // Territory, as half-size ownership squares, so the stones stay the clearest thing on the board.
      ...(count ? { ownership: count.owner.map((o, i) => (board.at({ x: i % board.width, y: Math.floor(i / board.width) }) ? 0 : o === 'B' ? 0.5 : o === 'W' ? -0.5 : 0)) } : {}),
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
    else if (game.turn === 'player') status = `${this.#message} Your move.`.trim();
    else status = this.#message || `${opponent.name} to move.`;

    const side = el('div', { className: 'play-side' },
      el('ul', { className: 'play-players' }, player('B'), player('W')),
      el('p', { className: 'play-status', role: 'status' }, status),
      el('p', { className: 'play-note' }, `Move ${game.history.moveNumber} · ${NAMED_RULE_SETS.find((r) => r.id === game.setup.rules)?.label} rules · komi ${game.setup.komi} · ${strengthText(game.setup.visits)}`));
    if (this.#error) {
      const retry = el('button', { type: 'button', className: 'sm-btn', textContent: 'Ask again' });
      retry.addEventListener('click', () => void this.#afterMove());
      side.append(el('div', { className: 'play-problem' }, el('p', { className: 'play-error', role: 'alert' }, this.#error), ...(game.turn === 'engine' || game.counted ? [retry] : [])));
    }

    if (!over) side.append(this.#controls(game, yourTurn));
    else side.append(this.#end(game, count));
    return el('div', { className: 'play-game' }, el('div', { className: 'play-board' }, this.#view.element), side);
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
    const again = el('button', { type: 'button', className: 'sm-btn', textContent: 'New game' });
    again.addEventListener('click', () => this.#newGame());
    box.append(el('div', { className: 'play-actions' }, save, again));
    if (this.#saved) box.append(el('p', { className: 'play-note', role: 'status' }, `Saved as ${this.#saved.slice(1)}, at the top of Files.`));
    return box;
  }
}
