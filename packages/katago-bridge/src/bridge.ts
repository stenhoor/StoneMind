import { spawn, type ChildProcess } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';
import { BRIDGE_PROTOCOL } from '@stonemind/engine';
import { acceptWebSocket, type WebSocketConnection } from './websocket.js';

/** Pages allowed to connect unless the bridge is told otherwise. */
export const DEFAULT_ALLOWED_ORIGINS: readonly string[] = [
  'https://stenhoor.github.io',
  'https://stonemind.app',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

/** The page the pairing link opens unless told otherwise. */
export const DEFAULT_PAGE_URL = 'https://stenhoor.github.io/StoneMind/engine-bench/';

export interface BridgeOptions {
  /** The engine command, e.g. the path to `katago`. */
  command: string;
  /** Its arguments, e.g. ["analysis", "-model", "...", "-config", "..."]. */
  args: readonly string[];
  /** Port on 127.0.0.1; 0 picks a free one. */
  port?: number;
  allowedOrigins?: readonly string[];
  pageUrl?: string;
  /** The pairing token. Generated when omitted; tests may fix it. */
  token?: string;
  /** Where the bridge reports what it does. Never receives the token. */
  log?: (message: string) => void;
}

export interface RunningBridge {
  port: number;
  /** The link to open: the page, with the bridge URL and token in its fragment. */
  pairingLink: string;
  token: string;
  close(): Promise<void>;
}

const encoder = new TextEncoder();

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function sameSecret(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function refuse(socket: Socket, status: string): void {
  socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

/** What KataGo's analysis engine writes to stderr once it can take queries (cpp/command/analysis.cpp, 1.18.2). */
const READY_LINE = 'Started, ready to begin handling requests';
/** How long a restart may take before the bridge gives up: loading a large network can take a while. */
const RESTART_TIMEOUT_MS = 5 * 60_000;
/** The largest thread count a page may restart KataGo with (the Engines benchmark's own limit). */
const MAX_THREADS = 1024;

/** The id prefix that marks which page connection a query belongs to. */
const ID_PATTERN = /^c(\d+)\|([\s\S]*)$/;

interface Client {
  ws: WebSocketConnection;
  /** Open analysis query ids (the page's own ids) → finals still expected. */
  open: Map<string, number>;
  /** When each open query was sent (ms since the epoch), for the log. */
  started: Map<string, number>;
}

/**
 * Start the local bridge: a native KataGo analysis engine, reachable from allowed pages over a WebSocket on
 * 127.0.0.1 after pairing with the token.
 *
 * Several pages may share the engine: each page's query ids are prefixed on the way in and restored on the way out,
 * so pages never see or stop each other's queries.
 */
export async function startBridge(options: BridgeOptions): Promise<RunningBridge> {
  const log = options.log ?? (() => {});
  const allowedOrigins = new Set(options.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS);
  const token = options.token ?? newToken();
  const clients = new Map<number, Client>();
  let nextClient = 0;
  let port = 0;

  // ------------------------------------------------------------------ engine
  // KataGo, as started with the bridge's arguments, or restarted for a benchmark with a thread count (bridge_restart).
  let engine!: ChildProcess;
  let engineAlive = false;
  /** Set while a restart is under way: the old engine's exit doesn't close the pages, and queries wait. */
  let restarting = false;
  let engineExited: Promise<void> = Promise.resolve();
  /** Called with each line KataGo writes to stderr, while a restart waits for KataGo to say it's ready. */
  let onStderr: ((line: string) => void) | null = null;
  const toEngine = (message: Record<string, unknown>) => {
    if (engineAlive) engine.stdin?.write(JSON.stringify(message) + '\n');
  };

  const routeFromEngine = (line: string) => {
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(line) as Record<string, unknown>;
    } catch {
      log(`engine wrote a non-JSON line: ${line.slice(0, 200)}`);
      return;
    }
    const match = typeof message.id === 'string' ? ID_PATTERN.exec(message.id) : null;
    if (!match) {
      // A general error, or a line for no page: every page should know.
      for (const c of clients.values()) c.ws.send(line);
      return;
    }
    const client = clients.get(Number(match[1]));
    if (!client) return; // the page has gone
    message.id = match[2];
    for (const field of ['terminateId', 'targetId']) {
      const value = message[field];
      const inner = typeof value === 'string' ? ID_PATTERN.exec(value) : null;
      if (inner) message[field] = inner[2];
    }
    const id = match[2]!;
    const cid = match[1];
    const took = () => `${((Date.now() - (client.started.get(id) ?? Date.now())) / 1000).toFixed(1)} s`;
    if (typeof message.turnNumber === 'number' && message.isDuringSearch === false && client.open.has(id)) {
      const left = client.open.get(id)! - 1;
      const visits = (message.rootInfo as { visits?: unknown } | undefined)?.visits;
      log(`connection ${cid}: query ${id} turn ${message.turnNumber} finished${message.noResults ? ' with no results' : typeof visits === 'number' ? `, ${visits} visits` : ''}, ${took()}`);
      if (left <= 0) {
        client.open.delete(id);
        client.started.delete(id);
      } else client.open.set(id, left);
    } else if (typeof message.error === 'string' && client.open.has(id)) {
      // KataGo refused the query: it won't run, so it is no longer open.
      log(`connection ${cid}: query ${id} refused by KataGo: ${message.error}`);
      client.open.delete(id);
      client.started.delete(id);
    }
    client.ws.send(JSON.stringify(message));
  };

  const launch = (args: readonly string[]) => {
    const child = spawn(options.command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    engine = child;
    engineAlive = true;
    const decoder = new TextDecoder();
    let pending = '';
    child.stdout?.on('data', (chunk) => {
      pending += decoder.decode(chunk, { stream: true });
      let nl: number;
      while ((nl = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, nl).trim();
        pending = pending.slice(nl + 1);
        if (line) routeFromEngine(line);
      }
    });
    // Whole lines only: a chunk can end in the middle of one, so the rest waits for the next chunk.
    const errDecoder = new TextDecoder();
    let errPending = '';
    child.stderr?.on('data', (chunk) => {
      errPending += errDecoder.decode(chunk, { stream: true });
      let nl: number;
      while ((nl = errPending.indexOf('\n')) >= 0) {
        const line = errPending.slice(0, nl).trim();
        errPending = errPending.slice(nl + 1);
        if (!line) continue;
        log(`katago: ${line}`);
        onStderr?.(line);
      }
    });
    child.stdin?.on('error', () => {});
    engineExited = new Promise<void>((resolve) => {
      const ended = (why: string, reason: string) => {
        if (child !== engine) return resolve();
        engineAlive = false;
        log(why);
        if (!restarting) for (const c of clients.values()) c.ws.close(1011, reason);
        resolve();
      };
      child.on('exit', (code, signal) => ended(`engine exited (${signal ?? `code ${code}`})`, 'the engine stopped'));
      child.on('error', (error) => ended(`could not start the engine: ${error.message}`, 'the engine could not start'));
    });
  };

  /** Stops KataGo: its stdin is closed, and it is killed if it hasn't exited 3 seconds later. */
  const stopEngine = async () => {
    if (!engineAlive) return;
    const exited = engineExited;
    engine.stdin?.end();
    const timer = setTimeout(() => engine.kill('SIGTERM'), 3000);
    await exited;
    clearTimeout(timer);
  };

  /**
   * Restarts KataGo, with a thread count as `katago benchmark` builds its engine for one (one analysis thread, this many
   * search threads, a batch as large as the threads), or with the bridge's own arguments when `threads` is undefined.
   * Resolves once KataGo says it is ready; rejects if it exits first or isn't ready in time.
   */
  const restartEngine = async (threads: number | undefined) => {
    // KataGo applies -override-config before reading the config, and an empty value removes a key, so this works
    // whichever of numSearchThreads or numSearchThreadsPerAnalysisThread the config uses. `katago benchmark` doesn't cap
    // the threads of a short search (its minPlayoutsPerThread is 0, where the analysis engine's default is 8).
    const args = threads === undefined
      ? options.args
      : [...options.args, '-override-config', `numAnalysisThreads=1,numSearchThreadsPerAnalysisThread=,numSearchThreads=${threads},nnMaxBatchSize=${threads},minPlayoutsPerThread=0`];
    await stopEngine();
    const ready = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`KataGo did not say it was ready within ${RESTART_TIMEOUT_MS / 1000} seconds`)), RESTART_TIMEOUT_MS);
      onStderr = (line) => {
        if (line.includes(READY_LINE)) {
          clearTimeout(timer);
          resolve();
        }
      };
      launch(args);
      void engineExited.then(() => {
        clearTimeout(timer);
        reject(new Error('KataGo exited while starting; its messages are in the bridge\'s log'));
      });
    });
    try {
      await ready;
    } finally {
      onStderr = null;
    }
  };

  launch(options.args);

  // ------------------------------------------------------------- page side
  const fromPage = (cid: number, client: Client, text: string) => {
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(text) as Record<string, unknown>;
    } catch {
      client.ws.send(JSON.stringify({ error: 'the bridge expects one JSON object per message' }));
      return;
    }
    if (typeof message !== 'object' || message === null || Array.isArray(message) || typeof message.id !== 'string') {
      client.ws.send(JSON.stringify({ error: 'every query needs a string "id"' }));
      return;
    }
    const id = message.id;
    const prefixed = (value: string) => `c${cid}|${value}`;
    const action = message.action;
    if (restarting) {
      client.ws.send(JSON.stringify({ error: 'KataGo is restarting for a benchmark; try again when it has finished', id }));
      return;
    }

    if (action === undefined) {
      if (client.open.has(id)) {
        client.ws.send(JSON.stringify({ error: 'a query with this id is still open', field: 'id', id }));
        return;
      }
      const turns = Array.isArray(message.analyzeTurns) ? message.analyzeTurns.length : 1;
      client.open.set(id, Math.max(1, turns));
      client.started.set(id, Date.now());
      log(`connection ${cid}: query ${id} started, ${turns} turn${turns === 1 ? '' : 's'}, maxVisits ${typeof message.maxVisits === 'number' ? message.maxVisits : 'from the config'}`);
      toEngine({ ...message, id: prefixed(id) });
      return;
    }
    switch (action) {
      case 'query_version':
      case 'clear_cache':
      case 'query_models':
        toEngine({ ...message, id: prefixed(id) });
        return;
      case 'terminate':
      case 'set_focus': {
        const field = action === 'terminate' ? 'terminateId' : 'targetId';
        if (typeof message[field] !== 'string') {
          client.ws.send(JSON.stringify({ error: `"${field}" must be a string`, field, id }));
          return;
        }
        toEngine({ ...message, id: prefixed(id), [field]: prefixed(message[field] as string) });
        return;
      }
      case 'terminate_all':
        // Only this page's queries: other pages share the engine.
        for (const openId of client.open.keys()) {
          const t: Record<string, unknown> = { id: prefixed(`${id}/${openId}`), action: 'terminate', terminateId: prefixed(openId) };
          if (message.turnNumbers !== undefined) t.turnNumbers = message.turnNumbers;
          toEngine(t);
        }
        client.ws.send(JSON.stringify(message));
        return;
      case 'bridge_restart': {
        // The bridge's own action, for the benchmark: restarts KataGo with a thread count, or as it was started.
        const threads = message.threads;
        if (threads !== undefined && !(Number.isInteger(threads) && (threads as number) >= 1 && (threads as number) <= MAX_THREADS)) {
          client.ws.send(JSON.stringify({ error: `"threads" must be a whole number from 1 to ${MAX_THREADS}`, field: 'threads', id }));
          return;
        }
        void restart(cid, client, id, threads as number | undefined);
        return;
      }
      default:
        client.ws.send(JSON.stringify({ error: `the bridge does not pass on the action "${String(action)}"`, field: 'action', id }));
    }
  };

  const restart = async (cid: number, client: Client, id: string, threads: number | undefined) => {
    restarting = true;
    log(`connection ${cid} restarts KataGo ${threads === undefined ? 'with its own settings' : `with ${threads} search threads and a batch of ${threads}`}`);
    // Every page's open queries end: KataGo is stopped under them.
    for (const c of clients.values()) {
      for (const openId of c.open.keys()) c.ws.send(JSON.stringify({ error: 'KataGo was restarted for a benchmark, which stopped this query', id: openId }));
      c.open.clear();
      c.started.clear();
    }
    try {
      await restartEngine(threads);
      log('KataGo is ready');
      client.ws.send(JSON.stringify({ id, action: 'bridge_restart', ...(threads !== undefined ? { threads } : {}), ready: true }));
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      log(`the restart failed: ${why}`);
      // Back to the bridge's own settings before answering, so the pages have an engine again when they hear.
      let back = '';
      if (threads !== undefined) {
        try {
          await restartEngine(undefined);
          back = '; KataGo is running again with the bridge’s own settings';
        } catch (again) {
          log(`KataGo could not start again with its own settings: ${again instanceof Error ? again.message : String(again)}`);
        }
      }
      client.ws.send(JSON.stringify({ error: `KataGo could not restart: ${why}${back}`, id }));
    } finally {
      restarting = false;
      if (!engineAlive) for (const c of clients.values()) c.ws.close(1011, 'the engine stopped');
    }
  };

  const server = createServer((_req, res) => {
    res.writeHead(426, { 'Content-Type': 'text/plain' });
    res.end('This is the StoneMind KataGo bridge. Connect with a WebSocket from an allowed page.\n');
  });

  server.on('upgrade', (req: IncomingMessage, socket: Socket, head: Uint8Array) => {
    const origin = String(req.headers.origin ?? '');
    const host = String(req.headers.host ?? '');
    const offered = String(req.headers['sec-websocket-protocol'] ?? '')
      .split(',')
      .map((p) => p.trim());
    const offeredToken = offered.find((p) => p.startsWith('token.'))?.slice('token.'.length) ?? '';

    // Defends against DNS rebinding: the page must have addressed the loopback interface by name or number.
    if (![`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`].includes(host)) {
      log(`refused a connection for host "${host}"`);
      return refuse(socket, '403 Forbidden');
    }
    if (!allowedOrigins.has(origin)) {
      log(`refused a connection from origin "${origin || '(none)'}"`);
      return refuse(socket, '403 Forbidden');
    }
    if (!offered.includes(BRIDGE_PROTOCOL) || !sameSecret(offeredToken, token)) {
      log(`refused a connection from ${origin}: wrong or missing pairing token`);
      return refuse(socket, '401 Unauthorized');
    }
    if (String(req.headers.upgrade ?? '').toLowerCase() !== 'websocket' || !req.headers['sec-websocket-key']) {
      return refuse(socket, '400 Bad Request');
    }
    if (!engineAlive) return refuse(socket, '503 Service Unavailable');

    const cid = ++nextClient;
    const client: Client = { ws: acceptWebSocket(req, socket, head, BRIDGE_PROTOCOL), open: new Map(), started: new Map() };
    clients.set(cid, client);
    log(`page connected from ${origin} (connection ${cid})`);
    client.ws.onMessage((text) => fromPage(cid, client, text));
    client.ws.onClose(() => {
      clients.delete(cid);
      for (const openId of client.open.keys()) {
        toEngine({ id: `c${cid}|close/${openId}`, action: 'terminate', terminateId: `c${cid}|${openId}` });
      }
      log(`page disconnected (connection ${cid})`);
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  port = typeof address === 'object' && address ? address.port : 0;

  const pageUrl = options.pageUrl ?? DEFAULT_PAGE_URL;
  const pairingLink = `${pageUrl}#bridge=${encodeURIComponent(`ws://127.0.0.1:${port}`)}&token=${token}`;
  log(`listening on ws://127.0.0.1:${port} for ${[...allowedOrigins].join(', ')}`);

  return {
    port,
    pairingLink,
    token,
    async close() {
      for (const c of clients.values()) c.ws.close(1001, 'the bridge is stopping');
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await stopEngine();
    },
  };
}
