// A tab's side of the engine host (build plan, Milestone 1, step 5): connects to the host worker, follows its status,
// starts and stops the engine, and gives the tab an `AnalysisEngine` for it, the same contract as native KataGo
// through the bridge.
//
// The host runs as a shared worker, so every tab of the app in this browser uses the one engine. Where a shared worker
// can't run WebGPU but this page can, the host runs as a dedicated worker for this tab only, and says so in its status.
import { type AnalysisEngine, type EngineDescriptor, JsonLineSession, type LineTransport } from '@stonemind/engine';
import type { EngineStats, EngineStatus, FromHost, HostStatus, StartRequest, ToHost } from './protocol.js';

export type HostMode = 'auto' | 'shared' | 'dedicated';

interface Channel {
  post(message: ToHost): void;
  onMessage(receiver: (message: FromHost) => void): void;
  /** The worker failed: its script didn't load, or it threw while starting. */
  onError(receiver: (message: string) => void): void;
  close(): void;
}

const errorText = (e: Event): string => (e instanceof ErrorEvent && e.message ? e.message : 'its script didn’t load');

const WORKER_URL = new URL('./host-worker.js', import.meta.url);
const NAME = 'stonemind-engines';

function sharedChannel(): Channel {
  const worker = new SharedWorker(WORKER_URL, { type: 'module', name: NAME });
  const port = worker.port;
  port.start();
  return {
    post: (m) => port.postMessage(m),
    onMessage: (r) => port.addEventListener('message', (e) => r(e.data as FromHost)),
    onError: (r) => worker.addEventListener('error', (e) => r(errorText(e))),
    close: () => port.close(),
  };
}

function dedicatedChannel(): Channel {
  const worker = new Worker(WORKER_URL, { type: 'module', name: NAME });
  return {
    post: (m) => worker.postMessage(m),
    onMessage: (r) => worker.addEventListener('message', (e) => r(e.data as FromHost)),
    onError: (r) => worker.addEventListener('error', (e) => r(errorText(e))),
    close: () => worker.terminate(),
  };
}

async function pageHasWebGpu(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return Boolean(await gpu?.requestAdapter());
  } catch {
    return false;
  }
}

let pageClient: Promise<EngineHostClient> | undefined;

/**
 * This page's one connection to the engine host (`auto`), shared by its apps (Engines and Play), so the host sees the
 * page as one tab. A failed connection is tried again on the next call.
 */
export function hostClient(): Promise<EngineHostClient> {
  if (!pageClient) {
    pageClient = EngineHostClient.connect('auto');
    pageClient.catch(() => {
      pageClient = undefined;
    });
  }
  return pageClient;
}

export class EngineHostClient extends EventTarget {
  #channel: Channel;
  #status: HostStatus | null = null;
  #tab: string | undefined;

  /** The host's id for this tab (`t1`, `t2`, …), as each engine's stats name the tabs that sent it work. */
  get tab(): string | undefined {
    return this.#tab;
  }
  #lines = new Map<string, Set<(line: string) => void>>();
  #closers = new Map<string, Set<(reason: string) => void>>();
  #sessions = new Map<string, JsonLineSession>();
  #stats = new Map<string, EngineStats>();
  #statsAnswers = new Map<string, Set<(stats: EngineStats | null) => void>>();

  private constructor(channel: Channel) {
    super();
    this.#channel = channel;
    this.#listen(channel);
  }

  /**
   * Connects to the engine host. `auto` uses the shared host, unless it has no WebGPU while this page has: then a host
   * for this tab alone, which can.
   */
  static async connect(mode: HostMode = 'auto'): Promise<EngineHostClient> {
    const canShare = typeof SharedWorker === 'function';
    if (mode === 'dedicated' || (mode === 'auto' && !canShare)) return EngineHostClient.#open(dedicatedChannel());
    const client = await EngineHostClient.#open(sharedChannel());
    if (mode === 'auto' && !client.status.webgpu && (await pageHasWebGpu())) {
      client.#disconnect();
      return EngineHostClient.#open(dedicatedChannel());
    }
    return client;
  }

  static async #open(channel: Channel): Promise<EngineHostClient> {
    const client = new EngineHostClient(channel);
    const first = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The engine host did not answer.')), 20_000);
      client.addEventListener('status', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      // A host that failed to start answers nothing: said at once, with why, instead of after the wait.
      channel.onError((why) => {
        clearTimeout(timer);
        reject(new Error(`The engine host failed to start: ${why}.`));
      });
    });
    channel.post({ type: 'hello' });
    await first;
    addEventListener('pagehide', () => client.#disconnect(), { once: true });
    return client;
  }

  #listen(channel: Channel): void {
    channel.onMessage((m) => {
      if (m.type === 'status') {
        this.#status = m.status;
        if (m.tab) this.#tab = m.tab;
        this.dispatchEvent(new CustomEvent('status', { detail: m.status }));
      } else if (m.type === 'line') {
        for (const r of this.#lines.get(m.engineId) ?? []) r(m.line);
      } else if (m.type === 'stats') {
        this.#stats.set(m.engineId, m.stats);
        this.dispatchEvent(new CustomEvent('stats', { detail: { engineId: m.engineId, stats: m.stats } }));
      } else if (m.type === 'stats-answer') {
        if (m.stats) this.#stats.set(m.engineId, m.stats);
        for (const settle of [...(this.#statsAnswers.get(m.engineId) ?? [])]) settle(m.stats);
      } else if (m.type === 'closed') {
        for (const r of this.#closers.get(m.engineId) ?? []) r(m.reason);
        this.#sessions.delete(m.engineId);
      }
    });
  }

  #disconnect(): void {
    this.#channel.post({ type: 'bye' });
    this.#channel.close();
  }

  /** The host's latest status. */
  get status(): HostStatus {
    if (!this.#status) throw new Error('not connected');
    return this.#status;
  }

  engineStatus(engineId: string): EngineStatus | undefined {
    return this.#status?.engines.find((e) => e.id === engineId);
  }

  /** Starts an engine (or restarts it with new settings). Resolves with its status once it is running or has failed. */
  start(request: StartRequest): Promise<EngineStatus> {
    const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    return new Promise((resolve) => {
      const onStatus = () => {
        const s = this.engineStatus(request.engineId);
        if (s?.token === token && (s.state === 'running' || s.state === 'failed')) {
          this.removeEventListener('status', onStatus);
          resolve(s);
        }
      };
      this.addEventListener('status', onStatus);
      this.#channel.post({ type: 'start', request: { ...request, token } });
    });
  }

  /**
   * Sends one raw line of KataGo's protocol to an engine (the console uses this). Its replies come to `onLine`
   * listeners, with ids as this tab sent them.
   */
  sendLine(engineId: string, line: string): void {
    this.#channel.post({ type: 'line', engineId, line });
  }

  /** Listens to every line an engine sends this tab (its replies, and general errors). Returns a function to stop. */
  onLine(engineId: string, receiver: (line: string) => void): () => void {
    let lines = this.#lines.get(engineId);
    if (!lines) this.#lines.set(engineId, (lines = new Set()));
    lines.add(receiver);
    return () => void lines.delete(receiver);
  }

  /** The latest stats the host sent for an engine (it sends them each second while they change). */
  latestStats(engineId: string): EngineStats | undefined {
    return this.#stats.get(engineId);
  }

  /** Asks the host for an engine's stats now. Resolves undefined if it isn't running. */
  requestStats(engineId: string): Promise<EngineStats | undefined> {
    return new Promise((resolve) => {
      // The host always answers (null when the engine isn't running). The limit is for a host that has gone, so the
      // caller isn't held for ever; it isn't reached otherwise.
      const timer = setTimeout(() => settle(null), 2000);
      const settle = (stats: EngineStats | null) => {
        clearTimeout(timer);
        this.#statsAnswers.get(engineId)?.delete(settle);
        resolve(stats ?? undefined);
      };
      let waiting = this.#statsAnswers.get(engineId);
      if (!waiting) this.#statsAnswers.set(engineId, (waiting = new Set()));
      waiting.add(settle);
      this.#channel.post({ type: 'stats', engineId });
    });
  }

  /** Stops an engine. Every tab's queries to it end. */
  stop(engineId: string): void {
    this.#channel.post({ type: 'stop', engineId });
  }

  /**
   * The engine as an `AnalysisEngine` for this tab: KataGo's protocol over the host. Queries from other tabs never
   * reach this tab's results.
   */
  engine(engineId: string, descriptor: EngineDescriptor = { id: engineId, kind: 'browser', displayName: 'StoneMind browser engine' }): AnalysisEngine {
    const existing = this.#sessions.get(engineId);
    if (existing) return existing;
    const lines = new Set<(line: string) => void>();
    const closers = new Set<(reason: string) => void>();
    // The session's own listeners sit beside any console's, in the set for this engine.
    let all = this.#lines.get(engineId);
    if (!all) this.#lines.set(engineId, (all = new Set()));
    const relay = (line: string) => { for (const r of lines) r(line); };
    all.add(relay);
    this.#closers.set(engineId, closers);
    const transport: LineTransport = {
      send: (line) => this.#channel.post({ type: 'line', engineId, line }),
      onLine: (r) => void lines.add(r),
      onClose: (r) => void closers.add(r),
      close: () => {
        all?.delete(relay);
        lines.clear();
        closers.clear();
        this.#sessions.delete(engineId);
      },
    };
    const session = new JsonLineSession(descriptor, transport);
    this.#sessions.set(engineId, session);
    return session;
  }
}
