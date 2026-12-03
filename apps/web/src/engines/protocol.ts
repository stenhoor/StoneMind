// The messages between the engine host (a shared worker, engines/host-worker.ts) and the app's tabs, and the query-id
// rewriting that lets every tab use one engine (build plan, Milestone 1, step 5). Free of the DOM and of workers, so it
// is tested under node.
//
// The engine speaks KataGo's Analysis Engine protocol: JSON lines, each query and reply carrying an `id`. Two tabs may
// both send a query "q1", so the host gives each tab a prefix and rewrites ids on the way in (`id`, and `terminateId`
// in a terminate action) and back on the way out, sending each reply only to the tab whose query it answers.

/**
 * The engines the host can run: the browser engine (WebGPU), native KataGo on this computer through the local bridge
 * (`@stonemind/katago-bridge`), and a stand-in for tests.
 */
export type EngineKind = 'webgpu' | 'bridge' | 'fake';

/** The GPU hint for the browser engine (WebGPU's `powerPreference`; `default` gives none). */

/** Where the local bridge listens and its pairing token, from the link the bridge printed. */
export interface BridgePairing {
  readonly url: string;
  readonly token: string;
}

export type EngineState = 'stopped' | 'starting' | 'running' | 'failed';

export interface EngineStatus {
  readonly id: string;
  readonly kind: EngineKind;
  readonly state: EngineState;
  /** Why it failed, in plain words. */
  readonly error?: string;
  /** The weights file it runs, as a path in this browser's storage. */
  readonly weightsPath?: string;
  /**
   * The model's name and version, from the file; `human` when it is a human network, which then runs alone and needs a
   * rank profile in every query.
   */
  readonly model?: EngineModel;
  /** A human network beside the main one (KataGo's `-human-model`): the browser engine's, or native KataGo's. */
  readonly humanModel?: EngineModel;
  /** The browser engine's human network, as a path in this browser's storage. */
  readonly humanWeightsPath?: string;
  /** The GPU it runs on, as the browser names it (Firefox names none). */
  readonly adapter?: { readonly vendor?: string; readonly architecture?: string; readonly description?: string };
  /** KataGo's config it runs with (the browser engine; native KataGo uses the config the bridge was started with). */
  readonly config?: Readonly<Record<string, string>>;
  /** Where the bridge it talks to listens. */
  readonly bridgeUrl?: string;
  /** The token of the start request this status answers, so the tab that asked can tell it apart. */
  readonly token?: string;
}

export interface EngineModel {
  readonly name: string;
  readonly version: number;
  readonly human?: boolean;
}

/** One network call's wall-clock times by stage, in ms (the browser engine's `GpuNetwork.lastCallTiming`). */
export interface CallStages {
  readonly batch: number;
  readonly packMs: number;
  readonly writeMs: number;
  readonly encodeMs: number;
  readonly submitMs: number;
  readonly waitMs: number;
  readonly readMs: number;
  readonly unpackMs: number;
  readonly totalMs: number;
}

/**
 * How much an engine has done since it started, counted as `katago benchmark` counts (KataGo's `numRowsProcessed`
 * and `numBatchesProcessed`), for the Engines monitor and benchmark. Rates come from two of these a moment apart.
 */
export interface EngineStats {
  /** ms since the engine started. */
  readonly at: number;
  /** Positions the network evaluated (rows), and the calls (batches) they came in. */
  readonly nnEvals: number;
  readonly nnBatches: number;
  /** ms during which at least one network call was running. */
  readonly nnBusyMs: number;
  /** The largest batch the network takes. */
  readonly maxBatch: number;
  /** Visits in the final results it sent, and how many final results (one per analysed turn). */
  readonly visits: number;
  readonly finals: number;
  /** Queries (with this tab's or any tab's ids) open now. */
  readonly open: number;
  /** The work each tab has sent this engine since it started (build plan, step 6: "which tabs send work"). */
  readonly tabs: readonly TabWork[];
  readonly lastCall?: CallStages;
}

/** One tab's work on an engine: by the host's id for the tab (`t1`, `t2`, …). */
export interface TabWork {
  readonly tab: string;
  /** Queries it sent, those still open, the final results it got, and their visits. */
  readonly queries: number;
  readonly open: number;
  readonly finals: number;
  readonly visits: number;
}

export interface HostStatus {
  /** Whether the host is a shared worker (every tab uses it) or a dedicated one (this tab only). */
  readonly shared: boolean;
  /** Whether WebGPU gave the host an adapter. */
  readonly webgpu: boolean;
  /** How many tabs are connected. */
  readonly tabs: number;
  readonly engines: readonly EngineStatus[];
}

export interface StartRequest {
  readonly engineId: string;
  readonly kind: EngineKind;
  /** The weights file, as a path in this browser's storage (the Files app's store); the browser engine only. */
  readonly weightsPath: string;
  /** A human network to run beside it (KataGo's `-human-model`), as a path in this browser's storage; the browser engine only. */
  readonly humanWeightsPath?: string;
  /** The bridge to connect to; native KataGo only. */
  readonly bridge?: BridgePairing;
  /** KataGo config keys to set over the defaults (KATAGO_DEFAULTS). */
  readonly config?: Readonly<Record<string, string>>;
  /** Echoed in the engine's status, so the asking tab knows which start it answers. */
  readonly token?: string;
}

/** Tab → host. */
export type ToHost =
  | { readonly type: 'hello' }
  | { readonly type: 'start'; readonly request: StartRequest }
  | { readonly type: 'stop'; readonly engineId: string }
  | { readonly type: 'line'; readonly engineId: string; readonly line: string }
  | { readonly type: 'stats'; readonly engineId: string }
  | { readonly type: 'bye' };

/** Host → tab. */
export type FromHost =
  | { readonly type: 'status'; readonly status: HostStatus; /** The host's id for the tab it is sent to. */ readonly tab?: string }
  | { readonly type: 'line'; readonly engineId: string; readonly line: string }
  | { readonly type: 'closed'; readonly engineId: string; readonly reason: string }
  | { readonly type: 'stats'; readonly engineId: string; readonly stats: EngineStats }
  /** The answer to a tab's `stats` request: null when that engine isn't running, so the tab never waits for one. */
  | { readonly type: 'stats-answer'; readonly engineId: string; readonly stats: EngineStats | null };

/**
 * KataGo's own defaults for the analysis engine, from its `analysis_example.cfg` (cpp/configs): the settings an engine
 * starts with unless the player changes them. `logDir` and the native cache sizes are accepted by the browser engine
 * and mean nothing there.
 */
export const KATAGO_DEFAULTS: Readonly<Record<string, string>> = {
  reportAnalysisWinratesAs: 'BLACK',
  maxVisits: '500',
  numAnalysisThreads: '2',
  numSearchThreadsPerAnalysisThread: '16',
  nnMaxBatchSize: '64',
  nnCacheSizePowerOfTwo: '23',
  nnMutexPoolSizePowerOfTwo: '17',
  nnRandomize: 'true',
};

const SEPARATOR = '\u001f';

/** A tab's query, as the engine sees it: ids prefixed with the tab's prefix. Lines that aren't JSON objects pass as they are. */
export function toEngine(prefix: string, line: string): { line: string; refused?: string } {
  let message: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(line);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { line };
    message = parsed as Record<string, unknown>;
  } catch {
    return { line };
  }
  // terminate_all would stop every tab's queries; a tab stops its own with terminate.
  if (message['action'] === 'terminate_all') {
    const id = typeof message['id'] === 'string' ? message['id'] : undefined;
    return {
      line,
      refused: JSON.stringify({ ...(id !== undefined ? { id } : {}), error: 'terminate_all would stop every tab’s queries on the shared engine: terminate each query instead' }),
    };
  }
  const out = { ...message };
  if (typeof out['id'] === 'string') out['id'] = prefix + SEPARATOR + out['id'];
  if (typeof out['terminateId'] === 'string') out['terminateId'] = prefix + SEPARATOR + out['terminateId'];
  return { line: JSON.stringify(out) };
}

/**
 * Whom an engine's reply is for: the tab whose prefix its id carries, with the id (and a terminate reply's
 * `terminateId`) given back as the tab sent it; or every tab, for a line with no id (a general error).
 */
export function fromEngine(line: string): { prefix: string | null; line: string } {
  let message: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(line);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { prefix: null, line };
    message = parsed as Record<string, unknown>;
  } catch {
    return { prefix: null, line };
  }
  const id = message['id'];
  if (typeof id !== 'string' || !id.includes(SEPARATOR)) return { prefix: null, line };
  const at = id.indexOf(SEPARATOR);
  const prefix = id.slice(0, at);
  const out: Record<string, unknown> = { ...message, id: id.slice(at + 1) };
  const t = out['terminateId'];
  if (typeof t === 'string' && t.startsWith(prefix + SEPARATOR)) out['terminateId'] = t.slice(prefix.length + 1);
  return { prefix, line: JSON.stringify(out) };
}

/** What a running engine's state says about the human network: beside the main one, alone, or none. */
export function humanLine(s: EngineStatus): string {
  if (s.humanModel) return `Human network beside it: ${s.humanModel.name} (model version ${s.humanModel.version}).`;
  if (s.model?.human) return 'Its network is a human network: every query must name a rank (humanSLProfile).';
  return s.kind === 'bridge'
    ? 'No human network: the bridge started KataGo without --human-model.'
    : 'No human network beside it.';
}

/** The config an engine starts with: KataGo's defaults, then the player's keys over them. */
export function engineConfig(overrides: Readonly<Record<string, string>> = {}): Record<string, string> {
  return { ...KATAGO_DEFAULTS, ...overrides };
}
