// The analysis panel (build plan, Milestone 5, step 6): the workspace's engine on the workspace's game.
//
// - **The live search** of the node shown: its candidates listed (win rate and score lead for the side to move, and
//   visits) and the best of them on the goban. It starts again when another node is shown or the position changes, and
//   stops while the panel can't be seen (closed, behind another tab, or its workspace hidden).
// - **A rank's moves** (Milestone 7, step 9): where the engine runs a human network beside its own, the player
//   chooses a rank, and the moves a player of that rank would likely play are listed with their likelihood, beside the
//   engine's candidates. They come from a query of their own, so the live search is the same with a rank chosen as
//   without. The choice is kept in this browser.
// - **In Play** it waits until the game ends (the session holds analysis back: `holdAnalysis`, decided 2026-12-01).
// - **A full review** analyses the main line in one query, and draws Black's score lead after each move as a graph.
//   Clicking the graph, or the arrow keys on it, shows that move (in Review; Play's board follows the game only). The
//   results are kept with the session for the visit.
import type { AnalysisEngine, AnalysisResponse } from '@stonemind/engine';
import type { Candidate } from '@stonemind/goban/view';
import type { GameSession } from '@stonemind/session';
import {
  BOARD_CANDIDATES,
  type CandidateRow,
  type RankMoveRow,
  type ScorePoint,
  candidates,
  leadText,
  likelihoodText,
  liveQuery,
  rankMoves,
  rankMovesQuery,
  reviewPlan,
  scorePoints,
  visitsText,
  winrateText,
} from './analysis-query.js';
import { loadAnalysisRank, saveAnalysisRank } from '../frame/settings.js';
import { RANKS, type RankFamily, profileText, rankProfile, rankText, readRankProfile } from '../play/rank.js';
import { EnginePanel, type EnginePanelOptions, type EngineSource } from './engine-panel.js';

/** Where the panel finds the game, the engine, and the goban it shows candidates on. */
export interface AnalysisSource extends EngineSource {
  showCandidates?(candidates: readonly Candidate[] | null): void;
}

export interface AnalysisPanelOptions extends EnginePanelOptions {
  /** Whether the score graph shows moves when used: in Review; in Play the board follows the game only. */
  readonly choosable: boolean;
}

/** How many candidates the list shows. */
const LISTED = 10;

/** A full review's results, kept with the session for the visit. */
interface Review {
  /** The main line's moves it was asked for, to know when they have changed. */
  readonly key: string;
  readonly nodes: readonly number[];
  readonly finals: Map<number, AnalysisResponse>;
  done: boolean;
  error: string | null;
  abort: AbortController | null;
}
const reviews = new WeakMap<GameSession, Review>();

let queries = 0;
let panels = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag: string, attrs: Record<string, string | number> = {}, className = ''): SVGElement {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (className) e.setAttribute('class', className);
  return e;
}

export class AnalysisPanel extends EnginePanel<AnalysisSource> {
  #options: AnalysisPanelOptions;
  /** The live search running, and the position it searches (its moves and stones). */
  #live: { abort: AbortController; key: string } | null = null;
  #status: HTMLElement;
  #table: HTMLTableElement;
  #caption: HTMLElement;
  #body: HTMLTableSectionElement;
  #reviewButton: HTMLButtonElement;
  #reviewStatus: HTMLElement;
  #graph: HTMLElement;
  /** What the full review last drew, so it is drawn again only when that changes. */
  #drawn = '';
  /** The rank whose moves are shown: its controls, and the list. */
  #rankBox: HTMLElement;
  #rank: HTMLSelectElement;
  #family: HTMLSelectElement;
  #familyField: HTMLElement;
  #rankTable: HTMLTableElement;
  #rankCaption: HTMLElement;
  #rankBody: HTMLTableSectionElement;

  constructor(source: AnalysisSource, options: AnalysisPanelOptions) {
    super(el('div', 'analysis-panel'), source, options);
    this.#options = options;
    this.#status = el('p', 'sm-secondary analysis-status');
    this.#status.setAttribute('role', 'status');
    this.#table = el('table', 'analysis-table');
    this.#caption = el('caption', 'analysis-caption');
    const head = el('thead');
    const row = el('tr');
    for (const h of ['Move', 'Win rate', 'Score lead', 'Visits']) {
      const th = el('th', '', h);
      th.scope = 'col';
      row.append(th);
    }
    head.append(row);
    this.#body = el('tbody');
    this.#table.append(this.#caption, head, this.#body);
    this.#table.hidden = true;
    // A rank's moves: the rank and its family of openings, then the list.
    const uid = `analysis-${++panels}`;
    const chosen = readRankProfile(loadAnalysisRank());
    const field = (label: string, select: HTMLSelectElement, id: string) => {
      const l = el('label', 'analysis-rank-field');
      select.id = id;
      l.htmlFor = id;
      l.append(el('span', 'sm-label', label), select);
      return l;
    };
    const option = (value: string, text: string) => {
      const o = el('option', '', text);
      o.value = value;
      return o;
    };
    this.#rank = el('select', 'analysis-rank-select');
    this.#rank.append(option('', 'None'), ...RANKS.map((r) => option(r, rankText(r))));
    this.#rank.value = chosen?.rank ?? '';
    this.#family = el('select', 'analysis-rank-select');
    this.#family.append(option('rank', 'Modern'), option('preaz', 'Of 2016, before AlphaZero'));
    this.#family.value = chosen?.family ?? 'rank';
    this.#familyField = field('Its openings', this.#family, `${uid}-family`);
    for (const s of [this.#rank, this.#family]) {
      s.addEventListener('change', () => {
        saveAnalysisRank(this.#rank.value ? rankProfile(this.#family.value as RankFamily, this.#rank.value) : '');
        this.update();
      });
    }
    this.#rankBox = el('div', 'analysis-rank');
    this.#rankBox.append(field('A rank’s moves', this.#rank, `${uid}-rank`), this.#familyField);
    this.#rankBox.hidden = true;
    this.#rankTable = el('table', 'analysis-rank-table');
    this.#rankCaption = el('caption', 'analysis-rank-caption');
    const rankHead = el('thead');
    const rankRow = el('tr');
    for (const h of ['Move', 'Likelihood']) {
      const th = el('th', '', h);
      th.scope = 'col';
      rankRow.append(th);
    }
    rankHead.append(rankRow);
    this.#rankBody = el('tbody');
    this.#rankTable.append(this.#rankCaption, rankHead, this.#rankBody);
    this.#reviewButton = el('button', 'sm-btn analysis-review', 'Review the game');
    this.#reviewButton.type = 'button';
    this.#reviewButton.addEventListener('click', () => this.#reviewClicked());
    this.#reviewStatus = el('p', 'sm-secondary analysis-review-status');
    this.#reviewStatus.setAttribute('role', 'status');
    this.#graph = el('div', 'analysis-graph');
    const review = el('section', 'analysis-full');
    review.setAttribute('aria-label', 'Full review');
    review.append(this.#reviewButton, this.#reviewStatus, this.#graph);
    this.element.append(this.#status, this.#table, this.#rankBox, review);
    this.start();
  }

  protected override sessionChanged(): void {
    this.#drawn = '';
  }

  /** Starts, restarts or stops the live search as things now stand, and draws the full review. */
  protected update(): void {
    this.#drawReview();
    const s = this.session;
    const blocked = this.blocked();
    const engineId = this.source.engineId;
    // A rank's moves are offered only where the engine runs a human network beside its own.
    const human = !blocked && !!this.engineStatus()?.humanModel;
    this.#rankBox.hidden = !s || !human;
    this.#familyField.hidden = !this.#rank.value;
    const profile = human && this.#rank.value ? rankProfile(this.#family.value as RankFamily, this.#rank.value) : undefined;
    if (!profile) this.#rankTable.remove();
    if (!s || blocked || !this.visible) {
      this.#stopLive();
      this.#status.textContent = blocked ?? '';
      this.#table.hidden = true;
      this.#rankTable.remove();
      return;
    }
    const query = liveQuery(s, `analysis-${++queries}`);
    const key = JSON.stringify([engineId, profile, query.moves, query.initialStones, query.initialPlayer, query.rules, query.komi, query.boardXSize]);
    if (this.#live?.key === key) {
      queries--;
      return;
    }
    this.#stopLive();
    const engine = this.engine();
    if (!engine) return;
    const abort = new AbortController();
    this.#live = { abort, key };
    this.#status.textContent = 'Searching…';
    this.#body.replaceChildren();
    this.#table.hidden = true;
    this.#rankBody.replaceChildren();
    this.#rankTable.remove();
    const { width, height } = s.size;
    if (profile) void this.#askRank(engine, s, profile, abort);
    void (async () => {
      let last: AnalysisResponse | null = null;
      try {
        for await (const r of engine.analyze(query, { signal: abort.signal })) {
          if (this.#live?.abort !== abort) return;
          if (r.noResults) continue;
          last = r;
          this.#show(r, width, height, r.isDuringSearch);
        }
        if (this.#live?.abort === abort && !last) this.#status.textContent = 'The engine gave no results.';
      } catch (e) {
        if (this.#live?.abort !== abort) return;
        this.#status.textContent = `The engine couldn’t analyse this: ${e instanceof Error ? e.message : String(e)}`;
      }
    })();
  }

  /** Asks for the rank's moves at the node shown, for as long as the live search of it goes on. */
  async #askRank(engine: AnalysisEngine, session: GameSession, profile: string, abort: AbortController): Promise<void> {
    const { width, height } = session.size;
    try {
      for await (const r of engine.analyze(rankMovesQuery(session, `analysis-rank-${++queries}`, profile), { signal: abort.signal })) {
        if (this.#live?.abort !== abort) return;
        if (!r.isDuringSearch && !r.noResults) this.#showRank(r, width, height, profile);
      }
    } catch {
      // The live search says why the engine can't analyse the position; the list stays away.
      if (this.#live?.abort === abort) this.#rankTable.remove();
    }
  }

  #stopLive(): void {
    if (!this.#live) return;
    this.#live.abort.abort();
    this.#live = null;
    this.source.showCandidates?.(null);
  }

  /** A live result: the list, the board's candidates, and how far the search has gone. */
  #show(r: AnalysisResponse, width: number, height: number, searching: boolean): void {
    const rows = candidates(r, width, height);
    const visits = r.rootInfo?.visits ?? rows.reduce((n, c) => n + c.visits, 0);
    const toMove = r.rootInfo?.currentPlayer === 'W' ? 'White' : 'Black';
    this.#status.textContent = `${searching ? 'Searching' : 'Searched'}: ${visitsText(visits)} visits.`;
    this.#caption.textContent = `Candidates for ${toMove}, from ${toMove}’s side`;
    this.#body.replaceChildren(...rows.slice(0, LISTED).map((c) => this.#row(c)));
    this.#table.hidden = rows.length === 0;
    this.source.showCandidates?.(
      rows
        .filter((c): c is CandidateRow & { point: NonNullable<CandidateRow['point']> } => c.point !== undefined)
        .slice(0, BOARD_CANDIDATES)
        .map((c) => ({ point: c.point, text: String(Math.round(c.winrate * 100)) })),
    );
  }

  /** A live result's human policy: the moves a player of the rank would likely play, likeliest first. */
  #showRank(r: AnalysisResponse, width: number, height: number, profile: string): void {
    const rows = rankMoves(r, width, height);
    const toMove = r.rootInfo?.currentPlayer === 'W' ? 'White' : 'Black';
    const who = profileText(profile);
    this.#rankCaption.textContent = `Moves ${who} would likely play as ${toMove}`;
    this.#rankBody.replaceChildren(...rows.slice(0, LISTED).map((m) => this.#rankRow(m)));
    // In the panel only while it lists moves.
    if (!rows.length) this.#rankTable.remove();
    else if (!this.#rankTable.isConnected) this.#rankBox.after(this.#rankTable);
  }

  #rankRow(m: RankMoveRow): HTMLTableRowElement {
    const tr = el('tr');
    const th = el('th', '', m.move);
    th.scope = 'row';
    tr.append(th, el('td', '', likelihoodText(m.likelihood)));
    return tr;
  }

  #row(c: CandidateRow): HTMLTableRowElement {
    const tr = el('tr');
    const th = el('th', '', c.move);
    th.scope = 'row';
    tr.append(th, el('td', '', winrateText(c.winrate)), el('td', '', leadText(c.scoreLead)), el('td', '', visitsText(c.visits)));
    return tr;
  }

  // ------------------------------------------------------------------ the full review

  /** The session's review, if it is for the main line as it is now. */
  #review(): Review | null {
    const s = this.session;
    if (!s) return null;
    const r = reviews.get(s);
    if (!r) return null;
    const key = JSON.stringify(reviewPlan(s, 'key').query.moves);
    return r.key === key ? r : null;
  }

  #reviewClicked(): void {
    const s = this.session;
    const running = s && reviews.get(s);
    if (running?.abort) {
      running.abort.abort();
      return;
    }
    const engine = this.engine();
    if (!s || !engine || this.blocked()) return;
    const plan = reviewPlan(s, `review-${++queries}`);
    const review: Review = { key: JSON.stringify(plan.query.moves), nodes: plan.nodes, finals: new Map(), done: false, error: null, abort: new AbortController() };
    reviews.set(s, review);
    this.#drawReview();
    void (async () => {
      try {
        for await (const r of engine.analyze(plan.query, { signal: review.abort!.signal })) {
          if (r.isDuringSearch) continue;
          review.finals.set(r.turnNumber, r);
          if (this.session === s) this.#drawReview();
        }
        review.done = true;
      } catch (e) {
        if (!review.abort?.signal.aborted) review.error = e instanceof Error ? e.message : String(e);
      } finally {
        review.abort = null;
        if (this.session === s) this.#drawReview();
      }
    })();
  }

  #drawReview(): void {
    const s = this.session;
    const blocked = this.blocked();
    this.#reviewButton.closest('section')!.hidden = !s || s.holdAnalysis;
    if (!s) return;
    const review = this.#review();
    const running = !!review?.abort;
    const drawn = JSON.stringify([s.current, s.holdAnalysis, blocked, review?.nodes.length, review?.finals.size, running, review?.done, review?.error, !!reviews.get(s)]);
    if (drawn === this.#drawn) return;
    this.#drawn = drawn;
    this.#reviewButton.textContent = running ? 'Stop the review' : review ? 'Review again' : 'Review the game';
    this.#reviewButton.disabled = !running && blocked !== null;
    const total = review?.nodes.length ?? 0;
    const got = review ? scorePoints(review.finals) : [];
    this.#reviewStatus.textContent = !review
      ? s && reviews.get(s) ? 'The main line has changed since its review.' : ''
      : review.error
        ? `The review stopped: ${review.error}`
        : running
          ? `Reviewing: ${review.finals.size} of ${total} positions.`
          : review.done
            ? `Reviewed ${total} positions.`
            : `Stopped after ${review.finals.size} of ${total} positions.`;
    if (!review || got.length < 2) {
      this.#graph.replaceChildren();
      return;
    }
    // Drawn again for the move shown: the graph keeps the focus if it had it. It is in the same place, so the panel
    // isn't scrolled to it.
    const focused = this.#graph.contains(document.activeElement);
    this.#graph.replaceChildren(this.#chart(got, review.nodes, s));
    if (focused) this.#graph.querySelector<SVGElement>('.chart-svg')?.focus({ preventScroll: true });
  }

  /**
   * The score graph: Black's score lead after each move, one line, with zero marked. The move shown has a dot; hovering
   * reads a move out; a click shows that move. As a slider, the arrow keys, Home and End show moves too. Its numbers
   * can be read as a table.
   */
  #chart(points: readonly ScorePoint[], nodes: readonly number[], s: GameSession): HTMLElement {
    const W = 320;
    const H = 140;
    const pad = { left: 34, right: 8, top: 8, bottom: 20 };
    const last = nodes.length - 1;
    const top = Math.max(1, ...points.map((p) => Math.abs(p.lead)));
    const range = Math.ceil(top / 5) * 5;
    const x = (turn: number) => pad.left + (last ? (turn / last) * (W - pad.left - pad.right) : 0);
    const y = (lead: number) => pad.top + ((range - lead) / (2 * range)) * (H - pad.top - pad.bottom);
    const figure = el('figure', 'chart analysis-chart');
    const title = el('figcaption', 'chart-title', 'Score lead for Black, after each move');
    const readout = el('p', 'chart-readout');
    const choosable = this.#options.choosable;
    const plot = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: choosable ? 'slider' : 'img' }, 'chart-svg');
    plot.setAttribute('aria-label', 'Score lead for Black, after each move');
    if (choosable) {
      plot.setAttribute('tabindex', '0');
      plot.setAttribute('aria-valuemin', '0');
      plot.setAttribute('aria-valuemax', String(last));
    }
    for (const v of [range, 0, -range]) {
      plot.append(svg('line', { x1: pad.left, x2: W - pad.right, y1: y(v), y2: y(v) }, 'chart-grid'));
      const label = svg('text', { x: pad.left - 4, y: y(v) + 4, 'text-anchor': 'end' }, 'chart-axis');
      label.textContent = leadText(v);
      plot.append(label);
    }
    const axis = svg('text', { x: W - pad.right, y: H - 4, 'text-anchor': 'end' }, 'chart-axis');
    axis.textContent = `Move ${last}`;
    plot.append(axis);
    plot.append(svg('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(p.turn)} ${y(p.lead)}`).join('') }, 'chart-line'));
    const lead = new Map(points.map((p) => [p.turn, p.lead]));
    const say = (turn: number) => {
      const l = lead.get(turn);
      return `Move ${turn}: ${l === undefined ? 'not analysed' : `Black ${leadText(l)}`}`;
    };
    // The move shown, if it is on the main line.
    const shown = nodes.indexOf(s.current);
    if (shown >= 0) {
      const l = lead.get(shown);
      if (l !== undefined) plot.append(svg('circle', { cx: x(shown), cy: y(l), r: 4 }, 'chart-dot'));
      if (choosable) {
        plot.setAttribute('aria-valuenow', String(shown));
        plot.setAttribute('aria-valuetext', say(shown));
      }
    }
    const cross = svg('line', { y1: pad.top, y2: H - pad.bottom }, 'chart-crossline');
    cross.setAttribute('visibility', 'hidden');
    plot.append(cross);
    const turnAt = (e: MouseEvent) => {
      const r = plot.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      return Math.max(0, Math.min(last, Math.round(((px - pad.left) / (W - pad.left - pad.right)) * last)));
    };
    plot.addEventListener('pointermove', (e) => {
      const t = turnAt(e);
      cross.setAttribute('x1', String(x(t)));
      cross.setAttribute('x2', String(x(t)));
      cross.setAttribute('visibility', 'visible');
      readout.textContent = say(t);
    });
    plot.addEventListener('pointerleave', () => {
      cross.setAttribute('visibility', 'hidden');
      readout.textContent = '';
    });
    const go = (turn: number) => {
      const node = nodes[Math.max(0, Math.min(last, turn))];
      if (node !== undefined) s.go(node);
    };
    if (choosable) plot.addEventListener('click', (e) => go(turnAt(e as MouseEvent)));
    if (choosable) plot.addEventListener('keydown', (e) => {
      const at = shown >= 0 ? shown : 0;
      const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: last }[(e as KeyboardEvent).key];
      if (to === undefined) return;
      e.preventDefault();
      go(to);
    });
    // The numbers, as a table.
    const data = el('details', 'chart-data');
    data.append(el('summary', '', 'The scores as a table'));
    const table = el('table', 'chart-table');
    const head = el('tr');
    for (const h of ['Move', 'Score lead for Black']) head.append(el('th', '', h));
    table.append(head, ...points.map((p) => {
      const tr = el('tr');
      tr.append(el('td', '', String(p.turn)), el('td', '', leadText(p.lead)));
      return tr;
    }));
    data.append(table);
    figure.append(title, readout, plot, data);
    return figure;
  }
}
