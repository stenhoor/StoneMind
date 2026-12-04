// The engine host as a worker (build plan, Milestone 1, step 5). Started by engines/client.ts as a shared worker, so
// every tab of the app in this browser talks to the one engine; or, where a shared worker can't run WebGPU, as a
// dedicated worker for one tab. The logic is engines/host.ts; this file wires it to the worker and to the engines.
//
// The engines' code is loaded only when an engine starts, so the host answers tabs at once. Workers don't take a page's
// import map, so the app's build rewrites the `@stonemind/engine-webgpu` and `@stonemind/engine` imports below to the
// copies in vendor/ (scripts/assemble.mjs).
import { fakeEngine } from './fake.js';
import { type EngineFactory, EngineHost, type NetCounters, type TabPort } from './host.js';
import type { CallStages, FromHost, ToHost } from './protocol.js';

interface Net {
  readonly maxBatch: number;
  readonly maxInFlight?: number;
  readonly precision?: 'f32' | 'f16';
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
    ...(net.precision !== undefined ? { precision: net.precision } : {}),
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
  const humanFile = request.humanWeightsPath ? await readWeights(request.humanWeightsPath) : null;
  const { GpuNetwork, KataGoAnalysisLines, loadModel, loadPositionHashes, requestEngineDevice, requiresHumanProfile } = await import('@stonemind/engine-webgpu');
  const model = await loadModel(new Uint8Array(await file.arrayBuffer()));
  const humanModel = humanFile ? await loadModel(new Uint8Array(await humanFile.arrayBuffer())) : null;
  if (humanFile && humanModel && !requiresHumanProfile(humanModel)) {
    throw new Error(`${humanFile.name} is not a human network: it takes no rank profile. Choose one that Files lists as a human network.`);
  }
  await loadPositionHashes();
  const device = await requestEngineDevice();
  // A batch as large as the search threads, at most KataGo's nnMaxBatchSize. Everything else is the network's own
  // default: the fastest measured for the device (fp16 storage where the GPU has it, as native KataGo uses).
  const threads = Number(config['numAnalysisThreads'] ?? 1) * Number(config['numSearchThreadsPerAnalysisThread'] ?? config['numSearchThreads'] ?? 1);
  const maxBatch = Math.max(1, Math.min(Number(config['nnMaxBatchSize'] ?? 64), threads));
  const gpu = await GpuNetwork.create(device, model, { maxBatch });
  // The human network on the same GPU, beside the main one. Where the GPU can't hold both, the start fails and says so.
  let humanGpu: Awaited<ReturnType<typeof GpuNetwork.create>> | null = null;
  if (humanModel) {
    try {
      humanGpu = await GpuNetwork.create(device, humanModel, { maxBatch });
    } catch (e) {
      gpu.destroy();
      throw new Error(`This GPU can’t hold both networks (${model.name} and ${humanModel.name}): ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  // The counters are the main network's, as KataGo's benchmark counts them.
  const { net, counters } = counting(gpu);
  const info = device.adapterInfo;
  const lines = new KataGoAnalysisLines({
    model,
    modelName: file.name,
    net: net as unknown as typeof gpu,
    config,
    ...(humanModel && humanGpu && humanFile ? { human: { model: humanModel, modelName: humanFile.name, net: humanGpu } } : {}),
  });
  return {
    counters,
    lines,
    info: {
      model: { name: model.name, version: model.modelVersion, ...(requiresHumanProfile(model) ? { human: true } : {}) },
      ...(humanModel ? { humanModel: { name: humanModel.name, version: humanModel.modelVersion, human: true } } : {}),
      adapter: {
        ...(info.vendor ? { vendor: info.vendor } : {}),
        ...(info.architecture ? { architecture: info.architecture } : {}),
        ...(info.description ? { description: info.description } : {}),
      },
    },
  };
};

/**
 * Native KataGo on this computer, through the local bridge (`@stonemind/katago-bridge`): its WebSocket, with KataGo's
 * subprotocol and the pairing token, as `connectBridge` in `@stonemind/engine` opens it. The model's name comes from
 * `query_models`. KataGo's settings are the ones the bridge was started with.
 */
const bridge: EngineFactory = async (request) => {
  const pairing = request.bridge;
  if (!pairing) throw new Error('Paste the pairing link the bridge printed first.');
  const { BRIDGE_PROTOCOL, bridgeTokenProtocol } = await import('@stonemind/engine');
  const socket = await new Promise<WebSocket>((resolve, reject) => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(pairing.url, [BRIDGE_PROTOCOL, bridgeTokenProtocol(pairing.token)]);
    } catch (e) {
      reject(new Error(`Can't open the bridge connection: ${e instanceof Error ? e.message : String(e)}`));
      return;
    }
    ws.addEventListener('error', () => reject(new Error(`The bridge at ${pairing.url} refused the connection or is not running. Start it, then paste the new pairing link it prints (the token changes each time it starts).`)), { once: true });
    ws.addEventListener('open', () => (ws.protocol === BRIDGE_PROTOCOL ? resolve(ws) : (ws.close(), reject(new Error(`The bridge answered with an unexpected protocol "${ws.protocol}".`)))), { once: true });
  });
  const receivers: ((line: string) => void)[] = [];
  socket.addEventListener('message', (e) => {
    for (const r of receivers) r(String(e.data));
  });
  // The native models, from query_models (answered before the host takes over the lines): the main network, then the
  // human network when the bridge started KataGo with -human-model. A main network that takes a rank profile is a
  // human network running alone.
  type Listed = { name?: string; version?: number; usesHumanSLProfile?: boolean };
  const models = await new Promise<Listed[]>((resolve) => {
    const timer = setTimeout(() => resolve([]), 5000);
    receivers.push(function first(line) {
      try {
        const m = JSON.parse(line) as { id?: string; models?: Listed[] };
        if (m.id !== 'host-query-models') return;
        clearTimeout(timer);
        receivers.splice(receivers.indexOf(first), 1);
        resolve(m.models ?? []);
      } catch {
        // Not for us.
      }
    });
    socket.send(JSON.stringify({ id: 'host-query-models', action: 'query_models' }));
  });
  const asModel = (m: Listed | undefined) => (m?.name ? { name: m.name, version: Number(m.version ?? 0), ...(m.usesHumanSLProfile ? { human: true } : {}) } : undefined);
  const model = asModel(models[0]);
  const humanModel = asModel(models[1]);
  return {
    lines: {
      send: (line) => socket.send(line),
      onLine: (r) => void receivers.push(r),
      onClose: (r) => socket.addEventListener('close', (e) => r(e.reason || `the bridge closed the connection (code ${e.code})`)),
      close: () => socket.close(1000, 'stopped'),
    },
    ...(model ? { info: { model, ...(humanModel ? { humanModel } : {}) } } : {}),
  };
};

const fake: EngineFactory = async (request) => {
  await readWeights(request.weightsPath);
  const human = request.humanWeightsPath ? await readWeights(request.humanWeightsPath) : null;
  // The fake counts one batch of one row per final result it sends, so the monitor's plumbing can be tested.
  const lines = fakeEngine();
  let rows = 0;
  const onLine = lines.onLine.bind(lines);
  lines.onLine = (r) => onLine((line) => {
    if (line.includes('"isDuringSearch":false')) rows += 1;
    r(line);
  });
  return { lines, counters: () => ({ nnEvals: rows, nnBatches: rows, nnBusyMs: rows, maxBatch: 1 }), info: { model: { name: 'fake', version: 0 }, ...(human ? { humanModel: { name: `fake human (${human.name})`, version: 15, human: true } } : {}) } };
};

async function hasWebGpu(): Promise<boolean> {
  try {
    return Boolean(await scope.navigator.gpu?.requestAdapter());
  } catch {
    return false;
  }
}

const host = hasWebGpu().then((gpu) => {
  const h = new EngineHost(isShared, gpu, { webgpu, bridge, fake });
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
