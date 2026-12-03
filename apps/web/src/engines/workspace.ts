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
import { type BridgePairing, KATAGO_DEFAULTS, type EngineStats, type EngineStatus, type TabWork, humanLine } from './protocol.js';

export type DefinitionKind = 'webgpu' | 'bridge';

export interface EngineDefinition {
  readonly id: string;
  readonly name: string;
  /** The browser engine (WebGPU), or native KataGo on this computer through the local bridge. */
  readonly kind: DefinitionKind;
  /** The browser engine's weights, and KataGo's settings as the player wrote them (`key = value`). */
  readonly weightsPath: string;
  /** A human network the browser engine runs beside its weights (KataGo's `-human-model`), or '' for none. */
  readonly humanWeightsPath: string;
  readonly settings: string;
  /** Where the bridge listens. Its token is not kept: it changes each time the bridge starts. */
  readonly bridgeUrl: string;
}

/** Reads the bridge's pairing link (`…#bridge=ws%3A%2F%2F127.0.0.1%3A6565&token=…`), or null if it isn't one. */
export function parsePairingLink(link: string): BridgePairing | null {
  const hash = link.includes('#') ? link.slice(link.indexOf('#') + 1) : link;
  const params = new URLSearchParams(hash);
  const url = params.get('bridge');
  const token = params.get('token');
  // As @stonemind/engine's parsePairingFragment: loopback only, and a token of the bridge's form.
  if (!url || !token || !/^wss?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\/?$/.test(url)) return null;
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  return { url, token };
}

/** What a workspace needs from the Engines app around it. */
export interface WorkspaceContext {
  readonly client: EngineHostClient;
  /** The weights files in Files, with their sizes as text, and whether each is a human network. */
  weights(): readonly { readonly path: string; readonly label: string; readonly human: boolean }[];
  changed(definition: EngineDefinition): void;
  remove(id: string): void;
  canRemove(): boolean;
  /** Shows a native KataGo engine (adding one if there is none): the browser engine's alternative. */
  useBridge(): void;
  /** This tab's workspaces that play the engine, as "1 · You vs Browser engine". */
  workspacesUsing(engineId: string): readonly string[];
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
export function parseConfigText(text: string, what = 'the settings'): Record<string, string> {
  const out: Record<string, string> = {};
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const m = /^([A-Za-z0-9_.]+)\s*=\s*(.*)$/.exec(line);
    if (!m) throw new Error(`Line ${i + 1} of ${what} is not "key = value": ${raw.trim()}`);
    out[m[1] as string] = (m[2] as string).trim();
  });
  return out;
}

export const DEFAULT_SETTINGS = configText(KATAGO_DEFAULTS);

/**
 * The browser engine's settings in plain words (build plan, step 6), each with its KataGo key: the keys of KataGo's
 * `analysis_example.cfg` that the engine starts with. The words follow that file's comments (KataGo 1.18.2); the ranges
 * are those KataGo checks.
 */
export interface SettingField {
  readonly key: string;
  readonly label: string;
  readonly type: 'number' | 'choice' | 'switch';
  readonly min?: number;
  readonly max?: number;
  readonly choices?: readonly (readonly [value: string, label: string])[];
  readonly note?: string;
}

export const SETTING_FIELDS: readonly SettingField[] = [
  { key: 'maxVisits', label: 'Visits per search, when a query doesn’t set its own', type: 'number', min: 1 },
  { key: 'numAnalysisThreads', label: 'Positions searched at once', type: 'number', min: 1, max: 16384 },
  { key: 'numSearchThreadsPerAnalysisThread', label: 'Search threads for each position', type: 'number', min: 1, max: 4096 },
  { key: 'nnMaxBatchSize', label: 'Most positions sent to the GPU at once', type: 'number', min: 1, max: 65536, note: 'Here the batch is also no larger than the search threads.' },
  { key: 'reportAnalysisWinratesAs', label: 'Report win rates for', type: 'choice', choices: [['BLACK', 'Black'], ['WHITE', 'White'], ['SIDETOMOVE', 'The player to move']] },
  { key: 'nnRandomize', label: 'Turn the board a random way for each evaluation', type: 'switch' },
  { key: 'nnCacheSizePowerOfTwo', label: 'Evaluations to keep (2 to the power of this)', type: 'number', min: 0, note: 'No effect in the browser engine: its cache has no size limit.' },
  { key: 'nnMutexPoolSizePowerOfTwo', label: 'Locks for the kept evaluations (2 to the power of this)', type: 'number', min: 0, note: 'No effect in the browser engine.' },
];

/** Splits saved settings text into the keys the form shows and the rest, kept as written. */
export function splitSettings(text: string): { known: Record<string, string>; other: string } {
  const keys = new Set(SETTING_FIELDS.map((f) => f.key));
  const known: Record<string, string> = {};
  const other: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z0-9_.]+)\s*=\s*(.*?)\s*$/.exec(raw.replace(/#.*$/, ''));
    if (m && keys.has(m[1] as string)) known[m[1] as string] = m[2] as string;
    else if (raw.trim()) other.push(raw);
  }
  return { known, other: other.join('\n') };
}

/** The settings text to save: the form's keys, then the other settings as written. */
export function joinSettings(known: Readonly<Record<string, string>>, other: string): string {
  const lines = SETTING_FIELDS.filter((f) => known[f.key] !== undefined && known[f.key] !== '').map((f) => `${f.key} = ${known[f.key]}`);
  return [...lines, ...(other.trim() ? [other.trimEnd()] : [])].join('\n');
}

/** The settings as KataGo's config. Throws a plain message for a number out of range or an "other" line that isn't key = value. */
export function settingsConfig(known: Readonly<Record<string, string>>, other: string): Record<string, string> {
  const config: Record<string, string> = {};
  for (const f of SETTING_FIELDS) {
    const v = known[f.key];
    if (v === undefined || v === '') continue;
    if (f.type === 'number') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < (f.min ?? -Infinity) || n > (f.max ?? Infinity)) {
        throw new Error(`“${f.label}” must be a whole number${f.max !== undefined ? ` from ${f.min} to ${f.max}` : f.min !== undefined ? ` of at least ${f.min}` : ''}.`);
      }
    }
    config[f.key] = v;
  }
  return { ...config, ...parseConfigText(other, 'the other settings') };
}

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
    // Kept even when there is no value (no batches while idle), so every chart has the same samples and a gap shows.
    out.push({ t: b.t, v: pick(a.stats, b.stats, seconds) });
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
  #kind = el('select', { className: 'eng-input' }, el('option', { value: 'webgpu' }, 'Browser engine (WebGPU, in this browser)'), el('option', { value: 'bridge' }, 'KataGo on this computer (through the bridge)'));
  #pairingInput = el('input', { type: 'text', className: 'eng-input', placeholder: 'http://localhost:8080/#bridge=ws%3A%2F%2F127.0.0.1%3A6565&token=…', spellcheck: false });
  /** The bridge's pairing, kept for this visit only. */
  #pairing: BridgePairing | null = null;
  #webgpuFields = el('div', { className: 'eng-kind-fields' });
  #bridgeFields = el('div', { className: 'eng-kind-fields' });
  #weights = el('select', { className: 'eng-input' });
  #humanWeights = el('select', { className: 'eng-input' });
  #weightsNote = el('p', { className: 'eng-muted' });
  /** The form's controls, by KataGo key. */
  #settingControls = new Map<string, HTMLInputElement | HTMLSelectElement>();
  #otherSettings = el('textarea', { className: 'eng-input eng-mono', rows: 3, spellcheck: false, placeholder: 'e.g. wideRootNoise = 0.04' });
  #state = el('div', { className: 'eng-state' });
  #tiles = el('dl', { className: 'eng-tiles' });
  #stages = el('p', { className: 'eng-muted' });
  #tabWork = el('div', { className: 'eng-tabwork' });
  #charts = { evals: new LineChart('nnEvals/s'), visits: new LineChart('Visits/s'), batch: new LineChart('Average batch size', 'no network calls now') };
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
    const pairing = parsePairingLink(this.#pairingInput.value.trim());
    if (pairing) this.#pairing = pairing;
    this.#def = {
      ...this.#def,
      name: this.#name.value.trim() || 'Engine',
      kind: this.#kind.value as DefinitionKind,
      weightsPath: this.#weights.value,
      humanWeightsPath: this.#humanWeights.value,
      settings: joinSettings(this.#settingValues(), this.#otherSettings.value),
      bridgeUrl: pairing?.url ?? this.#def.bridgeUrl,
    };
    this.#ctx.changed(this.#def);
    this.#showKind();
  }

  /** Gives this engine the bridge's pairing (from the link it printed), as if pasted. */
  setPairing(pairing: BridgePairing, link: string): void {
    this.#pairing = pairing;
    this.#pairingInput.value = link;
    this.#kind.value = 'bridge';
    this.#save();
  }

  #showKind(): void {
    const bridge = this.#kind.value === 'bridge';
    this.#webgpuFields.hidden = bridge;
    this.#bridgeFields.hidden = !bridge;
    for (const n of this.element.querySelectorAll<HTMLElement>('.eng-bridge-only')) n.hidden = !bridge;
  }

  refreshWeights(): void {
    const files = this.#ctx.weights();
    const label = (f: { label: string; human: boolean }) => (f.human ? `${f.label} · human network` : f.label);
    this.#weights.replaceChildren(...(files.length ? files.map((f) => el('option', { value: f.path }, label(f))) : [el('option', { value: '' }, 'No weights in Files yet')]));
    const want = this.status?.weightsPath ?? this.#def.weightsPath;
    if (files.some((f) => f.path === want)) this.#weights.value = want;
    // The human network beside the weights: only human networks, and none.
    const humans = files.filter((f) => f.human);
    this.#humanWeights.replaceChildren(el('option', { value: '' }, humans.length ? 'None' : 'None (no human network in Files)'), ...humans.map((f) => el('option', { value: f.path }, f.label)));
    const wantHuman = this.status?.humanWeightsPath ?? this.#def.humanWeightsPath;
    this.#humanWeights.value = humans.some((f) => f.path === wantHuman) ? wantHuman : '';
    this.#showWeightsNote();
  }

  /** Says what the chosen networks do: a human network as the weights runs alone; one beside them adds a rank's moves. */
  #showWeightsNote(): void {
    const main = this.#ctx.weights().find((f) => f.path === this.#weights.value);
    this.#weightsNote.textContent = main?.human
      ? 'These weights are a human network: it runs alone, and every query must name a rank (humanSLProfile).'
      : this.#humanWeights.value
        ? 'The human network runs beside the weights: a query that names a rank (humanSLProfile) also gets the moves a player of that rank would likely play.'
        : 'A human network (KataGo’s b18c384nbt-humanv0, imported in Files) can run beside the weights, to give the moves a player of a chosen rank would likely play.';
  }

  async start(): Promise<void> {
    this.#save();
    if (this.#def.kind === 'bridge') {
      const pairing = this.#pairing ?? parsePairingLink(this.#pairingInput.value.trim());
      if (!pairing) {
        this.#error = 'Paste the pairing link the bridge printed (it starts with the page address and contains #bridge= and token=).';
        return this.renderStatus();
      }
      this.#error = '';
      this.#note(`connecting to the bridge at ${pairing.url}`);
      const s = await this.#ctx.client.start({ engineId: this.#def.id, kind: 'bridge', weightsPath: '', bridge: pairing });
      this.#note(s.state === 'running' ? `connected: ${s.model?.name ?? 'native KataGo'}` : `did not connect: ${s.error ?? ''}`);
      return;
    }
    let config: Record<string, string>;
    try {
      config = settingsConfig(this.#settingValues(), this.#otherSettings.value);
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
    const human = this.#humanWeights.value;
    this.#note(`starting with ${this.#weights.value}${human ? ` and the human network ${human}` : ''}`);
    const s = await this.#ctx.client.start({ engineId: this.#def.id, kind: 'webgpu', weightsPath: this.#weights.value, ...(human ? { humanWeightsPath: human } : {}), config });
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
    const bridge = this.#def.kind === 'bridge';
    if (bridge && this.status?.state !== 'running') {
      this.#benchStatus.textContent = 'Start the engine first: the benchmark runs on native KataGo through the bridge.';
      return;
    }
    if (!bridge && !this.#weights.value) {
      this.#benchStatus.textContent = 'Import a KataGo network in Files first, then choose it in the definition.';
      return;
    }
    this.#save();
    const client = this.#ctx.client;
    const visits = Math.max(1, Math.round(Number(this.#benchVisits.value) || DEFAULT_VISITS));
    const positions = Math.min(100, Math.max(1, Math.round(Number(this.#benchPositions.value) || DEFAULT_POSITIONS)));
    this.#benchAbort = new AbortController();
    this.#setBusy(true);
    this.#note(`benchmark: threads ${threads.join(', ')}, ${visits} visits, ${positions} positions, ${bridge ? `native KataGo (${this.status?.model?.name ?? 'its network'}) through the bridge` : this.#weights.value}`);
    const host: BenchmarkHost = {
      start: (r) => client.start(r),
      requestStats: (id) => client.requestStats(id),
      engine: (id) => client.engine(id) as unknown as ReturnType<BenchmarkHost['engine']>,
    };
    try {
      const results = await runBenchmark(host, {
        engineId: this.#def.id,
        kind: bridge ? 'bridge' : 'webgpu',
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
      const gpu = bridge ? 'native KataGo' : s?.adapter ? [s.adapter.vendor, s.adapter.architecture, s.adapter.description].filter(Boolean).join(' ') : 'an unnamed GPU';
      const after = bridge ? 'KataGo is running again with the bridge’s own settings' : 'the engine is left running with those last settings';
      const summary = this.#benchAbort.signal.aborted ? `benchmark cancelled${bridge ? `; ${after}` : ''}` : best ? `benchmark done on ${gpu}: fastest at ${best.numThreads} threads, ${(best.visits / best.seconds).toFixed(2)} visits/s; ${after}` : 'benchmark done';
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

  /** Which tabs have sent this engine work, and how much: this tab first. */
  #renderTabWork(running: boolean, work: readonly TabWork[] | undefined): void {
    const mine = this.#ctx.client.tab;
    const rows = [...(work ?? [])].sort((a, b) => Number(b.tab === mine) - Number(a.tab === mine) || Number(a.tab.slice(1)) - Number(b.tab.slice(1)));
    const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
    const list = el('ul', { className: 'eng-tabwork-list' }, ...rows.map((w) => el('li', {},
      el('strong', {}, w.tab === mine ? 'This tab' : `Tab ${w.tab.slice(1)}`),
      ` · ${plural(w.queries, 'query', 'queries')} sent · ${w.open} open · ${plural(w.finals, 'result', 'results')} · ${plural(w.visits, 'visit', 'visits')}`)));
    // Which workspace uses which (OPEN-QUESTIONS 24): the engine host knows tabs, so this tab's own workspaces are listed.
    const using = this.#ctx.workspacesUsing(this.definition.id);
    this.#tabWork.replaceChildren(
      el('h4', { className: 'eng-subheading' }, 'Tabs sending work'),
      !running ? el('p', { className: 'eng-muted' }, 'Shown while the engine runs.') : rows.length ? list : el('p', { className: 'eng-muted' }, 'No tab has sent this engine work yet.'),
      el('h4', { className: 'eng-subheading' }, 'Workspaces in this tab using it'),
      using.length ? el('ul', { className: 'eng-tabwork-list' }, ...using.map((w) => el('li', {}, w))) : el('p', { className: 'eng-muted' }, 'None.'));
  }

  #renderPerformance(): void {
    const latest = this.#samples.at(-1)?.stats;
    const running = this.status?.state === 'running';
    this.#renderTabWork(running, latest?.tabs);
    const evals = rates(this.#samples, (a, b, s) => (b.nnEvals - a.nnEvals) / s);
    const visits = rates(this.#samples, (a, b, s) => (b.visits - a.visits) / s);
    const batch = rates(this.#samples, (a, b) => (b.nnBatches > a.nnBatches ? (b.nnEvals - a.nnEvals) / (b.nnBatches - a.nnBatches) : null));
    const busy = rates(this.#samples, (a, b, s) => Math.min(100, ((b.nnBusyMs - a.nnBusyMs) / (s * 1000)) * 100));
    const batches = rates(this.#samples, (a, b, s) => (b.nnBatches - a.nnBatches) / s);
    // One time span for all three, so they line up: the whole history, to the latest sample.
    const span = this.#samples.length ? { t0: (this.#samples[0] as Sample).t, t1: (this.#samples.at(-1) as Sample).t } : undefined;
    this.#charts.evals.update(evals, span);
    this.#charts.visits.update(visits, span);
    this.#charts.batch.update(batch, span);
    const now = (p: Point[]) => {
      const v = p.at(-1)?.v;
      return v === null || v === undefined ? '—' : formatValue(v);
    };
    const tiles: [string, string][] = [
      ['nnEvals/s', now(evals)],
      ['Visits/s', now(visits)],
      ['nnBatches/s', now(batches)],
      ['Avg batch size', `${now(batch)}${latest ? ` of ${latest.maxBatch}` : ''}`],
      ['Network busy', busy.at(-1)?.v != null ? `${(busy.at(-1)?.v as number).toFixed(0)}%` : '—'],
      ['Queries', latest ? `${latest.open} open · ${latest.finals} result${latest.finals === 1 ? '' : 's'}` : '—'],
    ];
    // Native KataGo through the bridge reports no network counters; only what passes through the host is counted.
    const bridge = this.status?.kind === 'bridge';
    const networkOnly = new Set(['nnEvals/s', 'nnBatches/s', 'Avg batch size', 'Network busy']);
    this.#tiles.replaceChildren(...tiles.map(([k, v]) => el('div', { className: 'eng-tile' }, el('dt', {}, k), el('dd', {}, running && !(bridge && networkOnly.has(k)) ? v : '—'))));
    const call = latest?.lastCall;
    this.#stages.textContent = bridge && running
      ? 'Native KataGo doesn’t report its network counters through the bridge: visits/s counts its finished searches, and KataGo’s own katago benchmark gives the rest.'
      : running && call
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
    const sharing = host.shared ? `shared by ${host.tabs} tab${host.tabs === 1 ? '' : 's'}` : 'this tab only';
    const where = s?.kind === 'bridge'
      ? `Native KataGo through the bridge at ${s.bridgeUrl ?? ''}, with the settings the bridge was started with · ${sharing}`
      : `GPU: ${gpu || (s?.state === 'running' ? 'the browser does not name it' : '—')} · ${sharing}${host.webgpu ? '' : ' · no WebGPU in the engine host'}`;
    parts.push(
      el('p', { className: 'eng-state-line' }, el('strong', {}, state), s?.model ? ` · ${s.model.name} (model version ${s.model.version})${s.model.human ? ', a human network, alone' : ''}` : ''),
      ...(s?.state === 'running' ? [el('p', { className: 'eng-muted eng-human-line' }, humanLine(s))] : []),
      el('p', { className: 'eng-muted' }, where),
    );
    if (s?.state === 'failed' && s.error) parts.push(el('p', { className: 'eng-error' }, s.error));
    // Where the browser engine can't run here, say so plainly and offer native KataGo through the bridge (build plan,
    // step 6): when the engine host has no WebGPU, or when the browser engine failed to start.
    if (this.#def.kind === 'webgpu' && (!host.webgpu || s?.state === 'failed')) {
      const why = !host.webgpu
        ? 'This browser doesn’t give the engine WebGPU, which the browser engine needs.'
        : 'The browser engine didn’t start in this browser (the reason is above).';
      const offer = el('div', { className: 'eng-offer' },
        el('p', {}, `${why} KataGo on this computer can do the analysis instead: StoneMind connects to it through the bridge, a small program you run beside KataGo.`),
        button('Use KataGo on this computer', () => this.#ctx.useBridge()));
      offer.setAttribute('role', 'status');
      parts.push(offer);
    }
    this.#state.replaceChildren(...parts);
    const running = s?.state === 'running';
    for (const b of this.element.querySelectorAll<HTMLButtonElement>('[data-needs-engine]')) b.disabled = !running;
    // The last engine definition can't be removed; checked each time, as engines are added and removed.
    if (this.#remove) this.#remove.disabled = !this.#ctx.canRemove();
    this.#renderPerformance();
  }

  // ---------------------------------------------------------- layout

  #section(title: string, key: string, ...content: Node[]): HTMLDetailsElement {
    const summary = el('summary', { className: 'eng-summary' }, el('h3', { className: 'eng-heading' }, title));
    const d = el('details', { className: 'eng-section', open: true, dataset: { section: key } }, summary, el('div', { className: 'eng-section-body' }, ...content));
    // Opening or closing a section keeps its title bar where it was on screen, so the next click lands on what the
    // player sees; otherwise the scrolling panel moves the sections under the pointer (or clamps at the bottom).
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      const before = summary.getBoundingClientRect().top;
      d.open = !d.open;
      this.#keepInPlace(summary, before);
      this.#repaint();
    });
    return d;
  }

  /** The blank space below the sections that lets a title bar stay put when there is nothing left to scroll. */
  #spacer = el('div', { className: 'eng-spacer-end', ariaHidden: 'true' });
  #trimming = false;

  #keepInPlace(node: HTMLElement, top: number): void {
    const panel = this.element.parentElement;
    if (!panel) return;
    const shift = node.getBoundingClientRect().top - top;
    if (!shift) return;
    const want = panel.scrollTop + shift;
    const room = panel.scrollHeight - panel.clientHeight;
    if (want > room) this.#spacer.style.height = `${this.#spacer.offsetHeight + want - room}px`;
    panel.scrollTop = want;
    if (!this.#trimming) {
      this.#trimming = true;
      panel.addEventListener('scroll', () => this.#trimSpacer(), { passive: true });
    }
  }

  /**
   * Edge (on Linux, seen 2026-11-28) didn't redraw the scrolling panel after a section opened or closed: the title bars
   * showed where they had been while clicks went where they are now, until the player scrolled. Scrolling a pixel and
   * back on the next frames makes it redraw, as the player's scroll did.
   */
  #repaint(): void {
    const panel = this.element.parentElement;
    if (!panel) return;
    requestAnimationFrame(() => {
      const at = panel.scrollTop;
      const by = at > 0 ? -1 : 1;
      panel.scrollTop = at + by;
      const nudged = panel.scrollTop;
      // Undoes only its own pixel: if the player (or anything else) scrolled meanwhile, that scroll stands.
      requestAnimationFrame(() => {
        if (panel.scrollTop === nudged) panel.scrollTop = at;
      });
    });
  }

  /** Takes back the blank space once it is scrolled out of view below, which moves nothing the player can see. */
  #trimSpacer(): void {
    const panel = this.element.parentElement;
    const h = this.#spacer.offsetHeight;
    if (!panel || !h) return;
    const hidden = this.#spacer.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom;
    if (hidden > 0) this.#spacer.style.height = `${Math.max(0, h - hidden)}px`;
  }

  /** A setting's control: its plain words, the control, and KataGo's key underneath. */
  #settingField(f: SettingField): HTMLElement {
    let control: HTMLInputElement | HTMLSelectElement;
    if (f.type === 'choice') control = el('select', { className: 'eng-input' }, ...(f.choices ?? []).map(([value, label]) => el('option', { value }, label)));
    else if (f.type === 'switch') control = el('input', { type: 'checkbox', className: 'eng-check' });
    else control = el('input', { type: 'number', className: 'eng-input', step: '1', ...(f.min !== undefined ? { min: String(f.min) } : {}), ...(f.max !== undefined ? { max: String(f.max) } : {}) });
    this.#settingControls.set(f.key, control);
    control.addEventListener('change', () => this.#save());
    const label = el('label', { className: 'eng-field eng-setting' });
    label.append(el('span', { className: 'eng-setting-label' }, f.label), control);
    label.append(el('code', { className: 'eng-key' }, f.key));
    if (f.note) label.append(el('span', { className: 'eng-muted eng-setting-note' }, f.note));
    return label;
  }

  /** The form's values, by KataGo key (a switch as true or false). */
  #settingValues(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, c] of this.#settingControls) out[key] = c instanceof HTMLInputElement && c.type === 'checkbox' ? String(c.checked) : c.value.trim();
    return out;
  }

  #showSettings(text: string): void {
    const { known, other } = splitSettings(text);
    for (const [key, c] of this.#settingControls) {
      const v = known[key] ?? '';
      if (c instanceof HTMLInputElement && c.type === 'checkbox') c.checked = v === '' ? KATAGO_DEFAULTS[key] === 'true' : v.toLowerCase() === 'true';
      else c.value = v;
    }
    this.#otherSettings.value = other;
  }

  #field(label: string, control: HTMLElement): HTMLLabelElement {
    return el('label', { className: 'eng-field' }, el('span', { className: 'sm-label' }, label), control);
  }

  #build(): void {
    this.#name.value = this.#def.name;
    this.#kind.value = this.#def.kind;
    for (const c of [this.#name, this.#kind, this.#weights, this.#humanWeights, this.#otherSettings, this.#pairingInput]) c.addEventListener('change', () => this.#save());
    for (const c of [this.#weights, this.#humanWeights]) c.addEventListener('change', () => this.#showWeightsNote());
    this.#webgpuFields.append(
      this.#field('Weights', this.#weights),
      this.#field('Human network beside them', this.#humanWeights),
      this.#weightsNote,
      el('p', { className: 'eng-muted' }, 'The browser engine runs on the GPU the browser gives it, which the page can’t choose: Chrome’s documentation says it always uses the GPU the browser already uses, and Edge does the same. The state below names that GPU. To use a particular GPU, run native KataGo through the bridge: its config chooses the device.'),
      el('h4', { className: 'eng-subheading' }, 'KataGo settings'),
      el('div', { className: 'eng-settings' }, ...SETTING_FIELDS.map((f) => this.#settingField(f))),
      this.#field('Other KataGo settings (key = value)', this.#otherSettings));
    this.#showSettings(this.#def.settings);
    this.#bridgeFields.append(
      this.#field('Pairing link (printed by the bridge)', this.#pairingInput),
      el('p', { className: 'eng-muted' }, 'Start the bridge on this computer with your KataGo, network and analysis config: node packages/katago-bridge/dist/cli.js --katago <katago> --model <network> --config <analysis.cfg> --page http://localhost:8080/ — then paste the link it prints, or open it. KataGo’s settings are the ones in that config. The link’s token changes each time the bridge starts, so it isn’t saved.'));
    const remove = button('Remove this engine', () => this.#ctx.remove(this.#def.id));
    this.#remove = remove;
    const definition = this.#section('Definition', 'definition',
      el('div', { className: 'eng-row' }, this.#field('Name', this.#name), this.#field('Engine', this.#kind)),
      this.#webgpuFields,
      this.#bridgeFields,
      el('div', { className: 'eng-row' }, button('Start', () => void this.start(), { className: 'sm-btn sm-btn--primary' }), button('Stop', () => this.stop()), el('span', { className: 'eng-spacer' }), remove),
      this.#state);

    const charts = el('div', { className: 'eng-charts' }, this.#charts.evals.element, this.#charts.visits.element, this.#charts.batch.element);
    const performance = this.#section('Performance', 'performance',
      this.#tiles,
      this.#stages,
      this.#tabWork,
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
      el('p', { className: 'eng-muted eng-bridge-only' }, 'For native KataGo, the bridge restarts KataGo for each thread count, with one analysis thread and a batch as large as the threads, as katago benchmark does, and restarts it with its own settings at the end. Each restart stops any search running from another page on that bridge. KataGo doesn’t report its network counts through the bridge, so only visits/s is measured. Start the engine first.'),
      this.#benchStatus);

    this.element.replaceChildren(definition, performance, consoleSection, log, benchmark, this.#spacer);
    this.#renderCounts();
    this.#showKind();
  }
}
