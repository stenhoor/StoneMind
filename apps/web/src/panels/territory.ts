// The territory panel (build plan, Milestone 5, step 7): who owns the board, by the workspace's engine.
//
// - **The estimate** of the node shown: the engine's ownership on the goban, and its estimated score. It follows the
//   node shown, and stops while the panel can't be seen.
// - **A finished game** (the end of a line after two passes, or of the main line of a game won on points) is counted
//   by the rule set, with the history kit, as Play counts a game: the stones the engine thinks dead are marked with
//   crosses, the board shows the count's owners rather than the estimate, and in Review the player changes the dead
//   stones by choosing stones on the goban.
// - **In Play** it waits until the game ends, as the analysis does. Play counts a finished game in its own game panel,
//   with the dead stones the player marks there, so the panel gives the estimate only, and draws it only while Play
//   isn't marking.
import type { AnalysisResponse } from '@stonemind/engine';
import type { Point } from '@stonemind/goban';
import type { Count } from '@stonemind/history';
import { gameInfo } from '@stonemind/sgf';
import { countLines, resultText } from '../play/words.js';
import { EnginePanel, type EnginePanelOptions, type EngineSource } from './engine-panel.js';
import { type Estimate, countGame, countOwnership, estimate, finished, leadWords, suggestedDead, territoryQuery, toggleDead } from './territory-query.js';

/** What the panel draws on the goban. */
export interface TerritoryView {
  /** Who owns each point, row by row from the top: 1 Black, -1 White. */
  readonly ownership?: readonly number[];
  /** Stones counted as dead, marked with crosses. */
  readonly dead?: readonly Point[];
  /** Called when the player chooses a stone, to mark or unmark its chain as dead; while given, stones are chosen. */
  readonly pick?: (point: Point) => void;
}

/** Where the panel finds the game, the engine, and the goban it draws on. */
export interface TerritorySource extends EngineSource {
  showTerritory?(view: TerritoryView | null): void;
}

export interface TerritoryPanelOptions extends EnginePanelOptions {
  /** Whether the panel counts a finished game (Review); Play counts it in its game panel. */
  readonly counts: boolean;
}

let queries = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

export class TerritoryPanel extends EnginePanel<TerritorySource> {
  #options: TerritoryPanelOptions;
  /** The search running, and the position it searches. */
  #search: { abort: AbortController; key: string } | null = null;
  /** The last estimate, and the node it is for. */
  #estimate: { node: number; value: Estimate } | null = null;
  /** The dead stones of the finished game shown, and the node they are for. */
  #dead: { node: number; points: Point[] } | null = null;
  #status: HTMLElement;
  #lead: HTMLElement;
  #count: HTMLElement;

  constructor(source: TerritorySource, options: TerritoryPanelOptions) {
    super(el('div', 'territory-panel'), source, options);
    this.#options = options;
    this.#status = el('p', 'sm-secondary territory-status');
    this.#status.setAttribute('role', 'status');
    this.#lead = el('p', 'territory-lead');
    this.#count = el('section', 'territory-count');
    this.#count.setAttribute('aria-label', 'Count');
    this.element.append(this.#status, this.#lead, this.#count);
    this.start();
  }

  protected override sessionChanged(): void {
    this.#estimate = null;
    this.#dead = null;
  }

  protected update(): void {
    const s = this.session;
    const blocked = this.blocked();
    if (!s || blocked || !this.visible) {
      this.#stop();
      this.#status.textContent = blocked ?? '';
      this.#lead.textContent = '';
      this.#count.replaceChildren();
      this.source.showTerritory?.(null);
      return;
    }
    const node = s.current;
    if (this.#dead && this.#dead.node !== node) this.#dead = null;
    const query = territoryQuery(s, `territory-${++queries}`);
    const key = JSON.stringify([this.source.engineId, query.moves, query.initialStones, query.initialPlayer, query.rules, query.komi, query.boardXSize]);
    if (this.#search?.key === key || (this.#estimate?.node === node && !this.#search)) {
      queries--;
      this.#draw();
      return;
    }
    this.#stop();
    const engine = this.engine();
    if (!engine) return;
    const abort = new AbortController();
    this.#search = { abort, key };
    this.#estimate = null;
    this.#draw();
    void (async () => {
      let last: AnalysisResponse | null = null;
      try {
        for await (const r of engine.analyze(query, { signal: abort.signal })) if (!r.isDuringSearch && !r.noResults) last = r;
        if (this.#search?.abort !== abort) return;
        this.#search = null;
        const value = last && estimate(last);
        if (value) this.#estimate = { node, value };
        else this.#status.textContent = 'The engine gave no ownership.';
        this.#draw();
      } catch (e) {
        if (this.#search?.abort !== abort) return;
        this.#search = null;
        this.#status.textContent = `The engine couldn’t estimate this: ${e instanceof Error ? e.message : String(e)}`;
        this.source.showTerritory?.(null);
      }
    })();
  }

  #stop(): void {
    this.#search?.abort.abort();
    this.#search = null;
  }

  /** The estimate, the count of a finished game, and the board, as things stand. */
  #draw(): void {
    const s = this.session;
    if (!s) return;
    const node = s.current;
    const value = this.#estimate?.node === node ? this.#estimate.value : null;
    if (!value) {
      this.#status.textContent = this.#search ? 'Estimating…' : this.#status.textContent;
      this.#lead.textContent = '';
      this.#count.replaceChildren();
      this.source.showTerritory?.(null);
      return;
    }
    this.#status.textContent = '';
    this.#lead.textContent = `Estimate: ${leadWords(value.blackLead)}.`;
    const counted = this.#options.counts && finished(s, node);
    if (!counted) {
      this.#count.replaceChildren();
      this.source.showTerritory?.({ ownership: value.ownership });
      return;
    }
    const board = s.history(node).board;
    this.#dead ??= { node, points: suggestedDead(board, value.ownership) };
    const dead = this.#dead.points;
    const c = countGame(s, dead, node);
    this.#showCount(c, dead.length);
    // The board shows the count, so it agrees with the numbers.
    this.source.showTerritory?.({
      ownership: countOwnership(board, c),
      dead,
      pick: (point) => {
        if (this.#dead?.node !== node || this.session?.current !== node) return;
        this.#dead = { node, points: toggleDead(board, this.#dead.points, point) };
        this.#draw();
      },
    });
  }

  #showCount(c: Count, dead: number): void {
    const s = this.session!;
    const head = el('h3', 'territory-count-head', 'Count');
    const result = el('p', 'territory-result', resultText(c.result));
    const lines = el('ul', 'territory-lines');
    for (const line of countLines(c)) lines.append(el('li', '', line));
    const notes: string[] = [];
    notes.push(`${dead ? `${dead} ${dead === 1 ? 'stone is' : 'stones are'} marked dead` : 'No stones are marked dead'}. Choose a stone on the board to change its group.`);
    const info = gameInfo(s.root);
    if (info.KM === undefined) notes.push('The file gives no komi, so none is counted.');
    if (info.RE) notes.push(`The record says: ${resultText(info.RE.text)}.`);
    this.#count.replaceChildren(head, result, lines, ...notes.map((n) => el('p', 'sm-secondary territory-note', n)));
  }
}
