// One engine's tab in the Engines app: a full-width column of sections, each expandable and collapsible, in the order
// a player works through them:
// 1. Definition: the engine's name, the weights and the KataGo settings it is started with; start and stop; its state.
// 2. Performance: the current numbers (as `katago benchmark` counts them) and graphs of them over time.
// 3. Console: send KataGo Analysis Engine queries directly.
// 4. Log: every line sent and received, timed; also the benchmark's output.
// 5. Benchmark: KataGo's own benchmark (benchmark.ts), its results written to the log.
import type { EngineHostClient } from './client.js';
import { DEFAULT_POSITIONS, DEFAULT_THREADS, DEFAULT_VISITS, type BenchmarkHost, type BenchmarkResult, formatResult, parseThreads, runBenchmark } from './benchmark.js';
import { LineChart, type Point, formatValue } from './chart.js';
import { KATAGO_DEFAULTS, type EngineStats, type EngineStatus } from './protocol.js';

export interface EngineDefinition {
  readonly id: string;
  readonly name: string;
  readonly weightsPath: string;
  /** KataGo's settings as the player wrote them: `key = value` lines. */
  readonly settings: string;
}

/** What a workspace needs from the Engines app around it. */
export interface WorkspaceContext {
  readonly client: EngineHostClient;
  /** The weights files in Files, with their sizes as text. */
  weights(): readonly { readonly path: string; readonly label: string }[];
  changed(definition: EngineDefinition): void;
  remove(id: string): void;
  canRemove(): boolean;
}

const MAX_LOG = 2000;
/** How much history the graphs keep, and over how long each rate is measured. */
const HISTORY_MS = 10 * 60_000;
const RATE_WINDOW = 3;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { dataset?: Record<string, string> } = {}, ...children: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children.filter((c): c is Node | string => c !== null));
  return node;
}

function button(text: string, onClick: () => void, props: Partial<HTMLButtonElement> & { dataset?: Record<string, string> } = {}): HTMLButtonElement {
  const b = el('button', { type: 'button', className: 'sm-btn', ...props }, text);
  b.addEventListener('click', onClick);
  return b;
}

/** KataGo's config as text, one `key = value` per line. */
export function configText(config: Readonly<Record<string, string>>): string {
  return Object.entries(config).map(([k, v]) => `${k} = ${v}`).join('\n');
}

/** Reads `key = value` lines; `#` starts a comment. Throws on a line that is neither. */
export function parseConfigText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const m = /^([A-Za-z0-9_.]+)\s*=\s*(.*)$/.exec(line);
    if (!m) throw new Error(`Line ${i + 1} of the settings is not "key = value": ${raw.trim()}`);
    out[m[1] as string] = (m[2] as string).trim();
  });
  return out;
}

export const DEFAULT_SETTINGS = configText(KATAGO_DEFAULTS);

/** Example queries for the console. Each gets a fresh id when it is inserted. */
export const PRESETS: readonly { readonly label: string; readonly query: Record<string, unknown> }[] = [
  { label: 'query_version', query: { action: 'query_version' } },
  { label: 'query_models', query: { action: 'query_models' } },
  { label: 'Empty board, 500 visits', query: { moves: [], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, maxVisits: 500 } },
  { label: 'Empty board, 5,000 visits', query: { moves: [], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, maxVisits: 5000 } },
  { label: 'Opening, every turn, 100 visits', query: { moves: [['B', 'Q16'], ['W', 'D4'], ['B', 'Q3'], ['W', 'D16']], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, analyzeTurns: [0, 1, 2, 3, 4], maxVisits: 100 } },
];

interface Sample {
  /** Wall-clock time the stats arrived. */
  readonly t: number;
  readonly stats: EngineStats;
}

/** Rates between each sample and the one RATE_WINDOW before it, within one run of the engine. */
export function rates(samples: readonly Sample[], pick: (a: EngineStats, b: EngineStats, seconds: number) => number | null): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < samples.length; i++) {
    let j = Math.max(0, i - RATE_WINDOW);
    // Only within the same run: a restarted engine starts its counts again.
    for (let k = i; k > j; k--) if ((samples[k]?.stats.at ?? 0) < (samples[k - 1]?.stats.at ?? 0)) j = k;
    const a = samples[j] as Sample;
    const b = samples[i] as Sample;
    const seconds = (b.stats.at - a.stats.at) / 1000;
    if (seconds <= 0) continue;
    const v = pick(a.stats, b.stats, seconds);
    if (v !== null) out.push({ t: b.t, v });
  }
  return out;
}

export class EngineWorkspace {
  readonly element: HTMLElement;
  #ctx: WorkspaceContext;
  #def: EngineDefinition;
  #error = '';
  #sent = new Map<string, { at: number; turns: number }>();
  #mine = new Set<string>();
  #next = 0;
  #entries: string[] = [];
  #showDuring = false;
  #during = 0;
  #samples: Sample[] = [];
  #benchAbort: AbortController | null = null;

  #name = el('input', { type: 'text', className: 'eng-input', id: '', value: '' });
  #weights = el('select', { className: 'eng-input' });
  #settings = el('textarea', { className: 'eng-input eng-mono', rows: 8, spellcheck: false });
  #state = el('div', { className: 'eng-state' });
  #tiles = el('dl', { className: 'eng-tiles' });
  #stages = el('p', { className: 'eng-muted' });
  #charts = { evals: new LineChart('nnEvals/s'), visits: new LineChart('Visits/s'), batch: new LineChart('Average batch size') };
  #command = el('textarea', { className: 'eng-input eng-mono', rows: 4, spellcheck: false, placeholder: '{"id":"q1","moves":[],"rules":"chinese","komi":7.5,"boardXSize":19,"boardYSize":19,"maxVisits":500}' });
  #log = el('ol', { className: 'eng-log' });
  #counts = el('span', { className: 'eng-muted' });
  #benchThreads = el('input', { type: 'text', className: 'eng-input', value: DEFAULT_THREADS.join(', ') });
  #benchVisits = el('input', { type: 'number', className: 'eng-input', min: '1', value: String(DEFAULT_VISITS) });
  #benchPositions = el('input', { type: 'number', className: 'eng-input', min: '1', max: '100', value: String(DEFAULT_POSITIONS) });
  #benchStatus = el('p', { className: 'eng-bench-status' });
  #remove: HTMLButtonElement | null = null;

  constructor(ctx: WorkspaceContext, def: EngineDefinition) {
    this.#ctx = ctx;
    this.#def = def;
    this.element = el('div', { className: 'eng-workspace' });
    this.#build();
    ctx.client.onLine(def.id, (line) => this.#received(line));
    this.refreshWeights();
    this.renderStatus();
  }

  get definition(): EngineDefinition {
    return this.#def;
  }

  get status(): EngineStatus | undefined {
    return this.#ctx.client.engineStatus(this.#def.id);
  }

  // ---------------------------------------------------------- the definition

  #save(): void {
    this.#def = { ...this.#def, name: this.#name.value.trim() || 'Engine', weightsPath: this.#weights.value, settings: this.#settings.value };
    this.#ctx.changed(this.#def);
  }

  refreshWeights(): void {
    const files = this.#ctx.weights();
    this.#weights.replaceChildren(...(files.length ? files.map((f) => el('option', { value: f.path }, f.label)) : [el('option', { value: '' }, 'No weights in Files yet')]));
    const want = this.status?.weightsPath ?? this.#def.weightsPath;
    if (files.some((f) => f.path === want)) this.#weights.value = want;
  }

  async start(): Promise<void> {
    let config: Record<string, string>;
    try {
      config = parseConfigText(this.#settings.value);
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
      return this.renderStatus();
    }
    if (!this.#weights.value) {
      this.#error = 'Import a KataGo network in Files first, then choose it here.';
      return this.renderStatus();
    }
    this.#error = '';
    this.#save();
    this.#note(`starting with ${this.#weights.value}`);
    const s = await this.#ctx.client.start({ engineId: this.#def.id, kind: 'webgpu', weightsPath: this.#weights.value, config });
    this.#note(s.state === 'running' ? `running: ${s.model?.name ?? ''}` : `did not start: ${s.error ?? ''}`);
  }

  stop(): void {
    this.#ctx.client.stop(this.#def.id);
    this.#note('stopped');
  }

  // ---------------------------------------------------------- console and log

  /** Sends what is in the command box: one JSON query per line. A query without an id gets one. */
  send(): void {
    const lines = this.#command.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const raw of lines) {
      let line = raw;
      try {
        const q = JSON.parse(raw) as Record<string, unknown>;
        if (q && typeof q === 'object' && !Array.isArray(q)) {
          if (typeof q['id'] !== 'string') q['id'] = `c${++this.#next}`;
          const id = q['id'] as string;
          this.#mine.add(id);
          if (!q['action']) this.#sent.set(id, { at: performance.now(), turns: Array.isArray(q['analyzeTurns']) ? q['analyzeTurns'].length : 1 });
          line = JSON.stringify(q);
        }
      } catch {
        // Sent as typed: the engine answers what it can't read with an error.
      }
      this.#append('out', line);
      this.#ctx.client.sendLine(this.#def.id, line);
    }
  }

  insertPreset(index: number): void {
    const p = PRESETS[index];
    if (!p) return;
    const line = JSON.stringify({ id: `c${++this.#next}`, ...p.query });
    this.#command.value = this.#command.value.trim() ? `${this.#command.value.trimEnd()}\n${line}` : line;
    this.#command.focus();
  }

  clearLog(): void {
    this.#entries = [];
    this.#during = 0;
    this.#log.replaceChildren();
    this.#renderCounts();
  }

  /** The log as text: queries and replies as JSON lines, notes and benchmark results as `#` lines. */
  logText(): string {
    return this.#entries.join('\n') + (this.#entries.length ? '\n' : '');
  }

  #received(line: string): void {
    let note = '';
    let during = false;
    try {
      const r = JSON.parse(line) as { id?: string; isDuringSearch?: boolean; rootInfo?: { visits?: number } };
      // Replies to queries sent from elsewhere in this tab (the benchmark, an analysis panel) are theirs to show.
      if (r.id !== undefined && !this.#mine.has(r.id)) return;
      during = r.isDuringSearch === true;
      const sent = r.id !== undefined ? this.#sent.get(r.id) : undefined;
      if (sent && r.isDuringSearch === false) {
        const ms = performance.now() - sent.at;
        const visits = r.rootInfo?.visits;
        note = `${Math.round(ms)} ms${visits !== undefined ? ` · ${visits} visits · ${Math.round((visits / ms) * 1000)} visits/s` : ''}`;
        if (--sent.turns <= 0) this.#sent.delete(r.id as string);
      }
    } catch {
      // Not JSON: logged as it came.
    }
    if (during) {
      this.#during++;
      if (!this.#showDuring) return this.#renderCounts();
    }
    this.#append('in', line, note);
  }

  #note(text: string): void {
    this.#append('note', text);
  }

  #append(dir: 'in' | 'out' | 'note', line: string, note = ''): void {
    this.#entries.push(dir === 'note' ? `# ${line}` : line);
    const time = new Date().toLocaleTimeString(undefined, { hour12: false });
    const LONG = 160;
    const body: Node = line.length > LONG
      ? el('details', { className: 'eng-details' }, el('summary', { className: 'eng-line' }, `${line.slice(0, LONG)}…`), el('code', { className: 'eng-line eng-full' }, line))
      : el('code', { className: 'eng-line' }, line);
    this.#log.append(el('li', { className: `eng-${dir}` },
      el('span', { className: 'eng-time' }, time),
      el('span', { className: 'eng-dir' }, dir === 'out' ? '→' : dir === 'in' ? '←' : '•'),
      el('div', { className: 'eng-body' }, note ? el('span', { className: 'eng-timing' }, note) : null, body)));
    while (this.#log.childElementCount > MAX_LOG) this.#log.firstElementChild?.remove();
    const pane = this.#log.parentElement;
    if (pane) pane.scrollTop = pane.scrollHeight;
    this.#renderCounts();
  }

  #renderCounts(): void {
    this.#counts.textContent = `${this.#entries.length} lines${this.#during ? ` · ${this.#during} reports during search${this.#showDuring ? '' : ' (hidden)'}` : ''}`;
  }

  // ---------------------------------------------------------- benchmark

  /** Runs KataGo's benchmark on the chosen weights, restarting the engine for each thread count. Results go to the log. */
  async benchmark(): Promise<void> {
    if (this.#benchAbort) return;
    let threads: number[];
    try {
      threads = parseThreads(this.#benchThreads.value);
    } catch (e) {
      this.#benchStatus.textContent = e instanceof Error ? e.message : String(e);
      return;
    }
    if (!this.#weights.value) {
      this.#benchStatus.textContent = 'Import a KataGo network in Files first, then choose it in the definition.';
      return;
    }
    this.#save();
    const client = this.#ctx.client;
    const visits = Math.max(1, Math.round(Number(this.#benchVisits.value) || DEFAULT_VISITS));
    const positions = Math.min(100, Math.max(1, Math.round(Number(this.#benchPositions.value) || DEFAULT_POSITIONS)));
    this.#benchAbort = new AbortController();
    this.#setBusy(true);
    this.#note(`benchmark: threads ${threads.join(', ')}, ${visits} visits, ${positions} positions, ${this.#weights.value}`);
    const host: BenchmarkHost = {
      start: (r) => client.start(r),
      requestStats: (id) => client.requestStats(id),
      engine: (id) => client.engine(id) as unknown as ReturnType<BenchmarkHost['engine']>,
    };
    try {
      const results = await runBenchmark(host, {
        engineId: this.#def.id,
        weightsPath: this.#weights.value,
        threads,
        visits,
        positions,
        signal: this.#benchAbort.signal,
        createRand: async (seed) => (await import('@stonemind/engine-webgpu')).KataGoRand.create(seed),
        onProgress: (r, done) => {
          this.#benchStatus.textContent = formatResult(r, done);
          if (done) this.#note(formatResult(r));
        },
      });
      const best = results.reduce<BenchmarkResult | null>((a, r) => (!a || r.visits / r.seconds > a.visits / a.seconds ? r : a), null);
      const s = this.status;
      const gpu = s?.adapter ? [s.adapter.vendor, s.adapter.architecture, s.adapter.description].filter(Boolean).join(' ') : 'an unnamed GPU';
      const summary = this.#benchAbort.signal.aborted ? 'benchmark cancelled' : best ? `benchmark done on ${gpu}: fastest at ${best.numThreads} threads, ${(best.visits / best.seconds).toFixed(2)} visits/s; the engine is left running with those last settings` : 'benchmark done';
      this.#note(summary);
      this.#benchStatus.textContent = `${summary[0]?.toUpperCase()}${summary.slice(1)}. The results are in the log.`;
    } catch (e) {
      const message = `benchmark stopped: ${e instanceof Error ? e.message : String(e)}`;
      this.#note(message);
      this.#benchStatus.textContent = `The ${message}`;
    } finally {
      this.#benchAbort = null;
      this.#setBusy(false);
    }
  }

  cancelBenchmark(): void {
    this.#benchAbort?.abort();
  }

  #setBusy(busy: boolean): void {
    for (const b of this.element.querySelectorAll<HTMLButtonElement | HTMLInputElement>('[data-bench-locks]')) b.disabled = busy;
    const cancel = this.element.querySelector<HTMLButtonElement>('[data-bench-cancel]');
    if (cancel) cancel.disabled = !busy;
  }

  // ---------------------------------------------------------- performance

  addStats(stats: EngineStats): void {
    const t = Date.now();
    this.#samples.push({ t, stats });
    while (this.#samples.length > 2 && t - (this.#samples[0]?.t ?? t) > HISTORY_MS) this.#samples.shift();
    this.#renderPerformance();
  }

  #renderPerformance(): void {
    const latest = this.#samples.at(-1)?.stats;
    const running = this.status?.state === 'running';
    const evals = rates(this.#samples, (a, b, s) => (b.nnEvals - a.nnEvals) / s);
    const visits = rates(this.#samples, (a, b, s) => (b.visits - a.visits) / s);
    const batch = rates(this.#samples, (a, b) => (b.nnBatches > a.nnBatches ? (b.nnEvals - a.nnEvals) / (b.nnBatches - a.nnBatches) : null));
    const busy = rates(this.#samples, (a, b, s) => Math.min(100, ((b.nnBusyMs - a.nnBusyMs) / (s * 1000)) * 100));
    const batches = rates(this.#samples, (a, b, s) => (b.nnBatches - a.nnBatches) / s);
    this.#charts.evals.update(evals);
    this.#charts.visits.update(visits);
    this.#charts.batch.update(batch);
    const now = (p: Point[]) => (p.length ? formatValue((p.at(-1) as Point).v) : '—');
    const tiles: [string, string][] = [
      ['nnEvals/s', now(evals)],
      ['Visits/s', now(visits)],
      ['nnBatches/s', now(batches)],
      ['Avg batch size', `${now(batch)}${latest ? ` of ${latest.maxBatch}` : ''}`],
      ['Network busy', busy.length ? `${(busy.at(-1) as Point).v.toFixed(0)}%` : '—'],
      ['Queries', latest ? `${latest.open} open · ${latest.finals} result${latest.finals === 1 ? '' : 's'}` : '—'],
    ];
    this.#tiles.replaceChildren(...tiles.map(([k, v]) => el('div', { className: 'eng-tile' }, el('dt', {}, k), el('dd', {}, running ? v : '—'))));
    const call = latest?.lastCall;
    this.#stages.textContent = running && call
      ? `Last network call: batch ${call.batch}, ${call.totalMs.toFixed(1)} ms — pack ${call.packMs.toFixed(1)} · write ${call.writeMs.toFixed(1)} · encode ${call.encodeMs.toFixed(1)} · submit ${call.submitMs.toFixed(1)} · GPU wait ${call.waitMs.toFixed(1)} · read ${call.readMs.toFixed(1)} · unpack ${call.unpackMs.toFixed(1)} ms.`
      : running ? 'No network call yet.' : 'The numbers show while the engine runs.';
  }

  // ---------------------------------------------------------- status

  renderStatus(): void {
    const s = this.status;
    const host = this.#ctx.client.status;
    const parts: (string | Node)[] = [];
    if (this.#error) {
      const error = el('p', { className: 'eng-error' }, `✗ ${this.#error}`);
      error.setAttribute('role', 'alert');
      parts.push(error);
    }
    const state = s ? { stopped: 'Stopped', starting: 'Starting…', running: 'Running', failed: 'Did not start' }[s.state] : 'Not started';
    const gpu = s?.adapter ? [s.adapter.vendor, s.adapter.architecture, s.adapter.description].filter(Boolean).join(' · ') : '';
    parts.push(
      el('p', { className: 'eng-state-line' }, el('strong', {}, state), s?.model ? ` · ${s.model.name} (model version ${s.model.version})` : ''),
      el('p', { className: 'eng-muted' }, `GPU: ${gpu || (s?.state === 'running' ? 'the browser does not name it' : '—')} · ${host.shared ? `shared by ${host.tabs} tab${host.tabs === 1 ? '' : 's'}` : 'this tab only'}${host.webgpu ? '' : ' · no WebGPU in the engine host'}`),
    );
    if (s?.state === 'failed' && s.error) parts.push(el('p', { className: 'eng-error' }, s.error));
    this.#state.replaceChildren(...parts);
    const running = s?.state === 'running';
    for (const b of this.element.querySelectorAll<HTMLButtonElement>('[data-needs-engine]')) b.disabled = !running;
    // The last engine definition can't be removed; checked each time, as engines are added and removed.
    if (this.#remove) this.#remove.disabled = !this.#ctx.canRemove();
    this.#renderPerformance();
  }

  // ---------------------------------------------------------- layout

  #section(title: string, key: string, ...content: Node[]): HTMLDetailsElement {
    const d = el('details', { className: 'eng-section', open: true, dataset: { section: key } }, el('summary', { className: 'eng-summary' }, el('h3', { className: 'eng-heading' }, title)), el('div', { className: 'eng-section-body' }, ...content));
    return d;
  }

  #field(label: string, control: HTMLElement): HTMLLabelElement {
    return el('label', { className: 'eng-field' }, el('span', { className: 'sm-label' }, label), control);
  }

  #build(): void {
    this.#name.value = this.#def.name;
    this.#settings.value = this.#def.settings;
    for (const c of [this.#name, this.#weights, this.#settings]) c.addEventListener('change', () => this.#save());
    const remove = button('Remove this engine', () => this.#ctx.remove(this.#def.id));
    this.#remove = remove;
    const definition = this.#section('Definition', 'definition',
      el('div', { className: 'eng-row' }, this.#field('Name', this.#name), this.#field('Weights', this.#weights)),
      this.#field('KataGo settings (key = value)', this.#settings),
      el('div', { className: 'eng-row' }, button('Start', () => void this.start(), { className: 'sm-btn sm-btn--primary' }), button('Stop', () => this.stop()), el('span', { className: 'eng-spacer' }), remove),
      this.#state);

    const charts = el('div', { className: 'eng-charts' }, this.#charts.evals.element, this.#charts.visits.element, this.#charts.batch.element);
    const performance = this.#section('Performance', 'performance',
      this.#tiles,
      this.#stages,
      charts,
      el('p', { className: 'eng-muted' }, 'Counted as katago benchmark counts: rates over the last few seconds, updated each second, kept for 10 minutes. Visits count when a search finishes. Every tab’s work on this engine is included.'));

    const presets = el('select', { className: 'eng-input eng-presets' }, el('option', { value: '' }, 'Insert an example…'), ...PRESETS.map((p, i) => el('option', { value: String(i) }, p.label)));
    presets.setAttribute('aria-label', 'Insert an example query');
    presets.addEventListener('change', () => {
      if (presets.value) this.insertPreset(Number(presets.value));
      presets.value = '';
    });
    this.#command.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.send();
      }
    });
    const sendButton = button('Send', () => this.send(), { className: 'sm-btn sm-btn--primary', dataset: { needsEngine: '' } });
    const consoleSection = this.#section('Console', 'console',
      this.#field('Queries: one JSON line each (KataGo’s Analysis Engine protocol). Ctrl+Enter sends.', this.#command),
      el('div', { className: 'eng-row' }, sendButton, presets));

    const during = el('input', { type: 'checkbox' });
    during.addEventListener('change', () => {
      this.#showDuring = during.checked;
      this.#renderCounts();
    });
    const pane = el('div', { className: 'eng-log-pane' }, this.#log);
    pane.setAttribute('role', 'log');
    pane.setAttribute('aria-label', 'Engine log');
    const download = button('Download log', () => {
      const url = URL.createObjectURL(new Blob([this.logText()], { type: 'text/plain' }));
      const a = el('a', { href: url, download: `engine-log-${new Date().toISOString().replace(/[:.]/g, '-')}.txt` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });
    const log = this.#section('Log', 'log',
      el('div', { className: 'eng-row' }, this.#counts, el('label', { className: 'eng-check' }, during, 'Show reports during search'), el('span', { className: 'eng-spacer' }),
        button('Copy log', () => void navigator.clipboard?.writeText(this.logText())), download, button('Clear', () => this.clearLog())),
      pane);

    const run = button('Run benchmark', () => void this.benchmark(), { className: 'sm-btn sm-btn--primary', dataset: { benchLocks: '' } });
    const cancel = button('Cancel', () => this.cancelBenchmark(), { disabled: true, dataset: { benchCancel: '' } });
    for (const input of [this.#benchThreads, this.#benchVisits, this.#benchPositions]) input.dataset['benchLocks'] = '';
    const benchmark = this.#section('Benchmark', 'benchmark',
      el('p', { className: 'eng-muted' }, 'KataGo’s own benchmark (katago benchmark): the same positions from KataGo’s built-in game, searched once per number of threads, so the numbers compare with native KataGo on this machine. It restarts this engine for each thread count; the results are written to the log.'),
      el('div', { className: 'eng-row' }, this.#field('Search threads to test', this.#benchThreads), this.#field('Visits', this.#benchVisits), this.#field('Positions', this.#benchPositions)),
      el('div', { className: 'eng-row' }, run, cancel),
      this.#benchStatus);

    this.element.replaceChildren(definition, performance, consoleSection, log, benchmark);
    this.#renderCounts();
  }
}
