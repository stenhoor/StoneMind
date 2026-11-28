// The engine host as a worker (build plan, Milestone 1, step 5). Started by engines/client.ts as a shared worker, so
// every tab of the app in this browser talks to the one engine; or, where a shared worker can't run WebGPU, as a
// dedicated worker for one tab. The logic is engines/host.ts; this file wires it to the worker and to the engines.
//
// The browser engine's code is loaded only when an engine starts, so the host answers tabs at once. Workers don't take
// a page's import map, so the app's build rewrites the `@stonemind/engine-webgpu` import below to the copy in vendor/
// (scripts/assemble.mjs).
import { fakeEngine } from './fake.js';
import { type EngineFactory, EngineHost, type NetCounters, type TabPort } from './host.js';
import type { CallStages, FromHost, ToHost } from './protocol.js';

interface Net {
  readonly maxBatch: number;
  readonly maxInFlight?: number;
  readonly lastCallTiming?: CallStages | null;
  evaluate(inputs: readonly unknown[]): Promise<unknown[]>;
}

/**
 * The network as the engine sees it, counting what `katago benchmark` reports: rows evaluated, batches, and the time
 * during which at least one call was running (calls can overlap, so busy time is counted once).
 */
function counting(net: Net): { net: Net; counters: () => NetCounters } {
  let nnEvals = 0;
  let nnBatches = 0;
  let busyMs = 0;
  let inFlight = 0;
  let since = 0;
  let lastCall: CallStages | undefined;
  // A plain object forwarding the three members the engine uses (NetEvaluator): GpuNetwork keeps its state in private
  // fields, which a getter reached through another object can't read.
  const counted: Net = {
    get maxBatch() {
      return net.maxBatch;
    },
    ...(net.maxInFlight !== undefined ? { maxInFlight: net.maxInFlight } : {}),
    evaluate: async (inputs: readonly unknown[]) => {
      if (inFlight++ === 0) since = performance.now();
      try {
        return await net.evaluate(inputs);
      } finally {
        if (--inFlight === 0) busyMs += performance.now() - since;
        nnBatches += 1;
        nnEvals += inputs.length;
        const t = net.lastCallTiming;
        if (t) lastCall = { batch: t.batch, packMs: t.packMs, writeMs: t.writeMs, encodeMs: t.encodeMs, submitMs: t.submitMs, waitMs: t.waitMs, readMs: t.readMs, unpackMs: t.unpackMs, totalMs: t.totalMs };
      }
    },
  };
  return {
    net: counted,
    counters: () => ({
      nnEvals,
      nnBatches,
      nnBusyMs: busyMs + (inFlight ? performance.now() - since : 0),
      maxBatch: net.maxBatch,
      ...(lastCall ? { lastCall } : {}),
    }),
  };
}

interface PortLike {
  postMessage(message: unknown): void;
  onmessage: ((event: MessageEvent) => void) | null;
  start?(): void;
}

const scope = self as unknown as { onconnect: ((event: MessageEvent) => void) | null; navigator: Navigator & { gpu?: { requestAdapter(): Promise<unknown> } } } & PortLike;
const isShared = typeof (globalThis as { SharedWorkerGlobalScope?: unknown }).SharedWorkerGlobalScope === 'function' && 'onconnect' in scope;

/** Reads a file from this browser's storage (OPFS), by the Files app's path. */
async function readWeights(path: string): Promise<File> {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop();
  if (!name) throw new Error('No weights file was chosen.');
  try {
    let dir = await navigator.storage.getDirectory();
    for (const part of parts) dir = await dir.getDirectoryHandle(part);
    return await (await dir.getFileHandle(name)).getFile();
  } catch {
    throw new Error(`There is no weights file at ${path} in this browser’s storage.`);
  }
}

const webgpu: EngineFactory = async (request, config) => {
  const file = await readWeights(request.weightsPath);
  const { GpuNetwork, KataGoAnalysisLines, loadModel, loadPositionHashes, requestEngineDevice } = await import('@stonemind/engine-webgpu');
  const model = await loadModel(new Uint8Array(await file.arrayBuffer()));
  await loadPositionHashes();
  const device = await requestEngineDevice();
  // As the protocol check page does: a batch as large as the search threads, at most KataGo's nnMaxBatchSize.
  const threads = Number(config['numAnalysisThreads'] ?? 1) * Number(config['numSearchThreadsPerAnalysisThread'] ?? config['numSearchThreads'] ?? 1);
  const maxBatch = Math.max(1, Math.min(Number(config['nnMaxBatchSize'] ?? 64), threads));
  const gpu = await GpuNetwork.create(device, model, { maxBatch });
  const { net, counters } = counting(gpu);
  const info = device.adapterInfo;
  return {
    counters,
    lines: new KataGoAnalysisLines({ model, modelName: file.name, net: net as unknown as typeof gpu, config }),
    info: {
      model: { name: model.name, version: model.modelVersion },
      adapter: {
        ...(info.vendor ? { vendor: info.vendor } : {}),
        ...(info.architecture ? { architecture: info.architecture } : {}),
        ...(info.description ? { description: info.description } : {}),
      },
    },
  };
};

const fake: EngineFactory = async (request) => {
  await readWeights(request.weightsPath);
  // The fake counts one batch of one row per final result it sends, so the monitor's plumbing can be tested.
  const lines = fakeEngine();
  let rows = 0;
  const onLine = lines.onLine.bind(lines);
  lines.onLine = (r) => onLine((line) => {
    if (line.includes('"isDuringSearch":false')) rows += 1;
    r(line);
  });
  return { lines, counters: () => ({ nnEvals: rows, nnBatches: rows, nnBusyMs: rows, maxBatch: 1 }), info: { model: { name: 'fake', version: 0 } } };
};

async function hasWebGpu(): Promise<boolean> {
  try {
    return Boolean(await scope.navigator.gpu?.requestAdapter());
  } catch {
    return false;
  }
}

const host = hasWebGpu().then((gpu) => {
  const h = new EngineHost(isShared, gpu, { webgpu, fake });
  // Each running engine's stats go to the tabs once a second, when they changed.
  setInterval(() => h.publishStats(), 1000);
  return h;
});

function attach(port: PortLike): void {
  const queued: ToHost[] = [];
  let receive: ((m: ToHost) => void) | null = null;
  port.onmessage = (e) => (receive ? receive(e.data as ToHost) : queued.push(e.data as ToHost));
  port.start?.();
  void host.then((h) => {
    const tab: TabPort = { post: (m: FromHost) => port.postMessage(m) };
    const connection = h.connect(tab);
    receive = connection.receive;
    for (const m of queued.splice(0)) receive(m);
  });
}

if (isShared) scope.onconnect = (e) => attach(e.ports[0] as unknown as PortLike);
else attach(scope);
