// The engine console, the first part of the Engines app (build plan, Milestone 1, step 6): start the browser engine
// with a weights file from Files and KataGo's settings, then send it KataGo's Analysis Engine protocol directly, one
// JSON line per query, and read every reply, timed, for running benchmarks by hand.
import { OpfsFileStore } from '@stonemind/files';
import { loadCatalog, walk } from '../files/catalog.js';
import { formatBytes } from '../files/weights.js';
import { DEFAULT_POSITIONS, DEFAULT_THREADS, DEFAULT_VISITS, type BenchmarkHost, type BenchmarkResult, formatResult, parseThreads, runBenchmark } from './benchmark.js';
import { EngineHostClient } from './client.js';
import { KATAGO_DEFAULTS, type EngineStats, type EngineStatus } from './protocol.js';

export const ENGINE_ID = 'browser';
const MAX_LOG = 2000;
const MONITOR_WINDOW_MS = 5000;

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

/** Example queries for the console. Each gets a fresh id when it is inserted. */
export const PRESETS: readonly { readonly label: string; readonly query: Record<string, unknown> }[] = [
  { label: 'query_version', query: { action: 'query_version' } },
  { label: 'query_models', query: { action: 'query_models' } },
  { label: 'Empty board, 500 visits', query: { moves: [], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, maxVisits: 500 } },
  { label: 'Empty board, 5,000 visits', query: { moves: [], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, maxVisits: 5000 } },
  { label: 'Opening, every turn, 100 visits', query: { moves: [['B', 'Q16'], ['W', 'D4'], ['B', 'Q3'], ['W', 'D16']], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, analyzeTurns: [0, 1, 2, 3, 4], maxVisits: 100 } },
];

interface Sent {
  at: number;
  turns: number;
}

export class EngineConsole {
  readonly element = el('div', { className: 'console' });
  #client: EngineHostClient | null = null;
  #error = '';
  #weights: string[] = [];
  #sent = new Map<string, Sent>();
  /** Ids of the queries this console sent: only their replies (and lines with no id) are logged, not other users'. */
  #mine = new Set<string>();
  #next = 0;
  #log: HTMLOListElement = el('ol', { className: 'console-log' });
  #entries: string[] = [];
  #showDuring = false;
  #during = 0;
  #statusBox = el('div', { className: 'console-status' });
  #monitorBox = el('div', { className: 'console-monitor' });
  #samples: EngineStats[] = [];
  #benchThreads = el('input', { type: 'text', className: 'console-input', id: 'bench-threads', value: DEFAULT_THREADS.join(', ') });
  #benchVisits = el('input', { type: 'number', className: 'console-input', id: 'bench-visits', min: '1', value: String(DEFAULT_VISITS) });
  #benchPositions = el('input', { type: 'number', className: 'console-input', id: 'bench-positions', min: '1', max: '100', value: String(DEFAULT_POSITIONS) });
  #benchStatus = el('p', { className: 'console-bench-status' });
  #benchResults = el('ol', { className: 'console-bench-results' });
  #benchLines: string[] = [];
  #benchAbort: AbortController | null = null;
  #weightsSelect = el('select', { className: 'console-input', id: 'console-weights' });
  #config = el('textarea', { className: 'console-input console-config', id: 'console-config', rows: 9, spellcheck: false, value: configText(KATAGO_DEFAULTS) });
  #input = el('textarea', { className: 'console-input console-command', id: 'console-command', rows: 4, spellcheck: false, placeholder: '{"id":"q1","moves":[],"rules":"chinese","komi":7.5,"boardXSize":19,"boardYSize":19,"maxVisits":500}' });

  constructor() {
    this.#render();
    void this.#open();
  }

  async #open(): Promise<void> {
    try {
      const [client, store] = await Promise.all([EngineHostClient.connect('auto'), OpfsFileStore.open()]);
      this.#client = client;
      client.addEventListener('status', () => this.#renderStatus());
      client.addEventListener('stats', (e) => {
        const d = (e as CustomEvent<{ engineId: string; stats: EngineStats }>).detail;
        if (d.engineId !== ENGINE_ID) return;
        // A restarted engine starts its counts again.
        const last = this.#samples.at(-1);
        if (last && d.stats.at < last.at) this.#samples = [];
        this.#samples.push(d.stats);
        while (this.#samples.length > 2 && d.stats.at - (this.#samples[1]?.at ?? 0) > MONITOR_WINDOW_MS) this.#samples.shift();
        this.#renderMonitor();
      });
      client.onLine(ENGINE_ID, (line) => this.#received(line));
      const catalog = await loadCatalog(store);
      const files = (await walk(store)).filter((e) => e.kind === 'file');
      this.#weights = files.filter((e) => catalog.files[e.path]?.kind === 'weights' || (!catalog.files[e.path] && /\.(bin|txt)\.gz$/i.test(e.name))).map((e) => e.path).sort();
      this.#weightsSelect.replaceChildren(...(this.#weights.length
        ? this.#weights.map((p) => {
            const f = files.find((e) => e.path === p);
            return el('option', { value: p }, `${p}${f?.size ? ` (${formatBytes(f.size)})` : ''}`);
          })
        : [el('option', { value: '' }, 'No weights in Files yet')]));
      const running = client.engineStatus(ENGINE_ID)?.weightsPath;
      if (running && this.#weights.includes(running)) this.#weightsSelect.value = running;
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
    }
    this.#renderStatus();
  }

  // ---------------------------------------------------------- actions

  async start(): Promise<void> {
    const client = this.#client;
    if (!client) return;
    let config: Record<string, string>;
    try {
      config = parseConfigText(this.#config.value);
    } catch (e) {
      this.#error = e instanceof Error ? e.message : String(e);
      return this.#renderStatus();
    }
    const weightsPath = this.#weightsSelect.value;
    if (!weightsPath) {
      this.#error = 'Import a KataGo network in Files first, then choose it here.';
      return this.#renderStatus();
    }
    this.#error = '';
    this.#note(`starting with ${weightsPath}`);
    const s = await client.start({ engineId: ENGINE_ID, kind: 'webgpu', weightsPath, config });
    this.#note(s.state === 'running' ? `running: ${s.model?.name ?? ''}` : `did not start: ${s.error ?? ''}`);
  }

  /** Runs KataGo's benchmark (benchmark.ts) on the chosen weights, restarting the engine for each thread count. */
  async benchmark(): Promise<void> {
    const client = this.#client;
    if (!client || this.#benchAbort) return;
    let threads: number[];
    try {
      threads = parseThreads(this.#benchThreads.value);
    } catch (e) {
      this.#benchStatus.textContent = e instanceof Error ? e.message : String(e);
      return;
    }
    const weightsPath = this.#weightsSelect.value;
    if (!weightsPath) {
      this.#benchStatus.textContent = 'Import a KataGo network in Files first, then choose it under Weights.';
      return;
    }
    const visits = Math.max(1, Math.round(Number(this.#benchVisits.value) || DEFAULT_VISITS));
    const positions = Math.min(100, Math.max(1, Math.round(Number(this.#benchPositions.value) || DEFAULT_POSITIONS)));
    this.#benchAbort = new AbortController();
    this.#benchLines = [];
    this.#benchResults.replaceChildren();
    this.#setBusy(true);
    this.#benchStatus.textContent = `Running: ${threads.length} thread count${threads.length === 1 ? '' : 's'}, ${positions} positions, ${visits} visits each.`;
    this.#note(`benchmark: threads ${threads.join(', ')}, ${visits} visits, ${positions} positions, ${weightsPath}`);
    const host: BenchmarkHost = {
      start: (r) => client.start(r),
      requestStats: (id) => client.requestStats(id),
      engine: (id) => client.engine(id) as unknown as ReturnType<BenchmarkHost['engine']>,
    };
    try {
      const results = await runBenchmark(host, {
        engineId: ENGINE_ID,
        weightsPath,
        threads,
        visits,
        positions,
        signal: this.#benchAbort.signal,
        createRand: async (seed) => (await import('@stonemind/engine-webgpu')).KataGoRand.create(seed),
        onProgress: (r, done) => this.#benchProgress(r, done),
      });
      const best = results.reduce<BenchmarkResult | null>((a, r) => (!a || r.visits / r.seconds > a.visits / a.seconds ? r : a), null);
      this.#benchStatus.textContent = this.#benchAbort.signal.aborted
        ? 'Cancelled.'
        : best ? `Done. Fastest here: ${best.numThreads} threads, ${(best.visits / best.seconds).toFixed(2)} visits/s. The engine is left running with those last settings.` : 'Done.';
    } catch (e) {
      this.#benchStatus.textContent = `The benchmark stopped: ${e instanceof Error ? e.message : String(e)}`;
    } finally {
      this.#benchAbort = null;
      this.#setBusy(false);
    }
  }

  cancelBenchmark(): void {
    this.#benchAbort?.abort();
  }

  /** The benchmark's results as KataGo prints them, with what they were measured on. */
  benchmarkText(): string {
    const s = this.#client?.engineStatus(ENGINE_ID);
    const gpu = s?.adapter ? [s.adapter.vendor, s.adapter.architecture, s.adapter.description].filter(Boolean).join(' ') : 'unnamed GPU';
    return [`StoneMind browser engine (KataGo ${s?.model ? `model ${s.model.name}` : ''}) on ${gpu}, ${navigator.userAgent}`, ...this.#benchLines].join('\n') + '\n';
  }

  #benchProgress(r: BenchmarkResult, done: boolean): void {
    const line = formatResult(r, done);
    const last = this.#benchResults.lastElementChild;
    if (last && last.getAttribute('data-done') === 'false') last.remove();
    const item = el('li', {}, line);
    item.setAttribute('data-done', String(done));
    this.#benchResults.append(item);
    if (done) {
      this.#benchLines.push(line);
      this.#note(line);
    }
  }

  #setBusy(busy: boolean): void {
    for (const b of this.element.querySelectorAll<HTMLButtonElement | HTMLInputElement>('[data-bench-locks]')) b.disabled = busy;
    const cancel = this.element.querySelector<HTMLButtonElement>('[data-bench-cancel]');
    if (cancel) cancel.disabled = !busy;
  }

  stop(): void {
    this.#client?.stop(ENGINE_ID);
    this.#note('stopped');
  }

  /** Sends what is in the command box: one JSON query per line. A query without an id gets one. */
  send(): void {
    const client = this.#client;
    if (!client) return;
    const lines = this.#input.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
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
      client.sendLine(ENGINE_ID, line);
    }
  }

  insertPreset(index: number): void {
    const p = PRESETS[index];
    if (!p) return;
    const line = JSON.stringify({ id: `c${++this.#next}`, ...p.query });
    this.#input.value = this.#input.value.trim() ? `${this.#input.value.trimEnd()}\n${line}` : line;
    this.#input.focus();
  }

  clear(): void {
    this.#entries = [];
    this.#during = 0;
    this.#log.replaceChildren();
    this.#renderCounts();
  }

  /** The log as JSON lines: what was sent and received, in order. */
  logText(): string {
    return this.#entries.join('\n') + (this.#entries.length ? '\n' : '');
  }

  #received(line: string): void {
    let note = '';
    let during = false;
    try {
      const r = JSON.parse(line) as { id?: string; isDuringSearch?: boolean; rootInfo?: { visits?: number }; turnNumber?: number };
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
    if (dir !== 'note') this.#entries.push(line);
    const time = new Date().toLocaleTimeString(undefined, { hour12: false });
    // A long reply (a final result runs to many kilobytes) shows its start, with the timing first; the whole line opens
    // below it.
    const LONG = 160;
    const body: Node = line.length > LONG
      ? el('details', { className: 'console-details' }, el('summary', { className: 'console-line' }, `${line.slice(0, LONG)}…`), el('code', { className: 'console-line console-full' }, line))
      : el('code', { className: 'console-line' }, line);
    const item = el('li', { className: `console-${dir}` },
      el('span', { className: 'console-time' }, time),
      el('span', { className: 'console-dir' }, dir === 'out' ? '→' : dir === 'in' ? '←' : '•'),
      el('div', { className: 'console-body' }, note ? el('span', { className: 'console-timing' }, note) : null, body));
    this.#log.append(item);
    while (this.#log.childElementCount > MAX_LOG) this.#log.firstElementChild?.remove();
    const pane = this.#log.parentElement;
    if (pane) pane.scrollTop = pane.scrollHeight;
    this.#renderCounts();
  }

  // ---------------------------------------------------------- rendering

  #counts = el('span', { className: 'console-counts' });

  #renderCounts(): void {
    this.#counts.textContent = `${this.#entries.length} lines${this.#during ? ` · ${this.#during} reports during search${this.#showDuring ? '' : ' (hidden)'}` : ''}`;
  }

  #renderMonitor(): void {
    const latest = this.#samples.at(-1);
    const running = this.#client?.engineStatus(ENGINE_ID)?.state === 'running';
    if (!latest || !running) {
      this.#monitorBox.replaceChildren(el('p', { className: 'console-muted' }, 'The monitor shows once the engine runs.'));
      return;
    }
    // Rates over the last few seconds; with one sample, since the engine started.
    const first = this.#samples.length > 1 ? (this.#samples[0] as EngineStats) : { ...latest, at: 0, nnEvals: 0, nnBatches: 0, nnBusyMs: 0, visits: 0, finals: 0 };
    const dt = Math.max(1, latest.at - first.at);
    const per = (a: number, b: number) => ((a - b) / dt) * 1000;
    const evals = latest.nnEvals - first.nnEvals;
    const batches = latest.nnBatches - first.nnBatches;
    const rows: [string, string][] = [
      ['Visits/s', per(latest.visits, first.visits).toFixed(1)],
      ['nnEvals/s', per(latest.nnEvals, first.nnEvals).toFixed(1)],
      ['nnBatches/s', per(latest.nnBatches, first.nnBatches).toFixed(1)],
      ['Avg batch size', `${batches ? (evals / batches).toFixed(2) : '—'} of ${latest.maxBatch}`],
      ['Network busy', `${Math.min(100, ((latest.nnBusyMs - first.nnBusyMs) / dt) * 100).toFixed(0)}%`],
      ['Queries', `${latest.open} open · ${latest.finals} results so far`],
    ];
    const call = latest.lastCall;
    if (call) {
      rows.push(['Last network call', `batch ${call.batch} · ${call.totalMs.toFixed(1)} ms`]);
      rows.push(['  by stage (ms)', `pack ${call.packMs.toFixed(1)} · write ${call.writeMs.toFixed(1)} · encode ${call.encodeMs.toFixed(1)} · submit ${call.submitMs.toFixed(1)} · GPU wait ${call.waitMs.toFixed(1)} · read ${call.readMs.toFixed(1)} · unpack ${call.unpackMs.toFixed(1)}`]);
    }
    const dl = el('dl', { className: 'console-stats' });
    for (const [k, v] of rows) dl.append(el('dt', {}, k), el('dd', {}, v));
    this.#monitorBox.replaceChildren(dl, el('p', { className: 'console-muted' }, `Over the last ${Math.round(dt / 1000)} s, as katago benchmark counts. Visits count when a search finishes. Includes every tab's work.`));
  }

  #renderStatus(): void {
    const s: EngineStatus | undefined = this.#client?.engineStatus(ENGINE_ID);
    const host = this.#client ? this.#client.status : null;
    const parts: (string | Node)[] = [];
    if (this.#error) {
      const error = el('p', { className: 'console-error' }, `✗ ${this.#error}`);
      error.setAttribute('role', 'alert');
      parts.push(error);
    }
    if (!host) parts.push(el('p', {}, 'Connecting to the engine host…'));
    else {
      const state = s ? { stopped: 'Stopped', starting: 'Starting…', running: 'Running', failed: 'Did not start' }[s.state] : 'Not started';
      const gpu = s?.adapter ? [s.adapter.vendor, s.adapter.architecture, s.adapter.description].filter(Boolean).join(' · ') : '';
      parts.push(
        el('p', { className: 'console-state' }, el('strong', {}, state), s?.model ? ` · ${s.model.name} (model version ${s.model.version})` : ''),
        el('p', {}, `GPU: ${gpu || (s?.state === 'running' ? 'the browser does not name it' : '—')} · ${host.shared ? `shared by ${host.tabs} tab${host.tabs === 1 ? '' : 's'}` : 'this tab only'}${host.webgpu ? '' : ' · no WebGPU in the engine host'}`),
      );
      if (s?.state === 'failed' && s.error) parts.push(el('p', { className: 'console-error' }, s.error));
    }
    this.#statusBox.replaceChildren(...parts);
    this.#renderMonitor();
    const running = s?.state === 'running';
    for (const b of this.element.querySelectorAll<HTMLButtonElement>('[data-needs-engine]')) b.disabled = !running;
  }

  #benchmarkSection(): HTMLElement {
    const run = button('Run benchmark', () => void this.benchmark(), { className: 'sm-btn sm-btn--primary' });
    run.dataset['benchLocks'] = '';
    const cancel = button('Cancel', () => this.cancelBenchmark(), { disabled: true });
    cancel.dataset['benchCancel'] = '';
    const copy = button('Copy results', () => void navigator.clipboard?.writeText(this.benchmarkText()));
    for (const input of [this.#benchThreads, this.#benchVisits, this.#benchPositions]) input.dataset['benchLocks'] = '';
    const results = el('div', { className: 'console-bench-pane' }, this.#benchResults);
    results.setAttribute('role', 'log');
    results.setAttribute('aria-label', 'Benchmark results');
    return el('section', { className: 'console-bench' },
      el('h3', { className: 'console-title' }, 'Benchmark'),
      el('p', { className: 'console-muted' }, 'KataGo’s own benchmark (katago benchmark): the same positions from KataGo’s built-in game, searched once per number of threads, so the numbers compare with native KataGo on this machine.'),
      el('label', { htmlFor: 'bench-threads', className: 'sm-label' }, 'Search threads to test'),
      this.#benchThreads,
      el('div', { className: 'console-row console-bench-numbers' },
        el('label', { className: 'console-field' }, el('span', { className: 'sm-label' }, 'Visits'), this.#benchVisits),
        el('label', { className: 'console-field' }, el('span', { className: 'sm-label' }, 'Positions'), this.#benchPositions)),
      el('div', { className: 'console-row' }, run, cancel, copy),
      this.#benchStatus,
      results);
  }

  #render(): void {
    const presets = el('select', { className: 'console-input', id: 'console-presets' }, el('option', { value: '' }, 'Insert an example…'), ...PRESETS.map((p, i) => el('option', { value: String(i) }, p.label)));
    presets.setAttribute('aria-label', 'Insert an example query');
    presets.addEventListener('change', () => {
      if (presets.value) this.insertPreset(Number(presets.value));
      presets.value = '';
    });
    this.#input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.send();
      }
    });
    const during = el('input', { type: 'checkbox', id: 'console-during' });
    during.addEventListener('change', () => {
      this.#showDuring = during.checked;
      this.#renderCounts();
    });
    const sendButton = button('Send', () => this.send(), { className: 'sm-btn sm-btn--primary' });
    sendButton.dataset['needsEngine'] = '';
    const engine = el('section', { className: 'console-engine' },
      el('h3', { className: 'console-title' }, 'Engine'),
      el('label', { htmlFor: 'console-weights', className: 'sm-label' }, 'Weights'),
      this.#weightsSelect,
      el('label', { htmlFor: 'console-config', className: 'sm-label' }, 'KataGo settings (key = value)'),
      this.#config,
      el('div', { className: 'console-row' }, button('Start', () => void this.start(), { className: 'sm-btn sm-btn--primary' }), button('Stop', () => this.stop())),
      this.#statusBox,
      el('h3', { className: 'console-title' }, 'Monitor'),
      this.#monitorBox,
      this.#benchmarkSection());
    const log = el('div', { className: 'console-log-pane' }, this.#log);
    log.setAttribute('role', 'log');
    log.setAttribute('aria-label', 'Engine log');
    const copy = button('Copy log', () => void navigator.clipboard?.writeText(this.logText()));
    const download = button('Download log', () => {
      const url = URL.createObjectURL(new Blob([this.logText()], { type: 'application/x-ndjson' }));
      const a = el('a', { href: url, download: `engine-log-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });
    const consoleSection = el('section', { className: 'console-main' },
      el('h3', { className: 'console-title' }, 'Console'),
      el('label', { htmlFor: 'console-command', className: 'sm-label' }, 'Queries: one JSON line each (KataGo’s Analysis Engine protocol). Ctrl+Enter sends.'),
      this.#input,
      el('div', { className: 'console-row' }, sendButton, presets, el('label', { className: 'console-check' }, during, 'Show reports during search')),
      el('div', { className: 'console-row' }, this.#counts, el('span', { className: 'console-spacer' }), copy, download, button('Clear', () => this.clear())),
      log);
    this.element.replaceChildren(engine, consoleSection);
    this.#renderCounts();
  }
}
