// TEMPORARY (#212): finds where the large-file worker write hangs in CI's WebKit, which doesn't run locally. The 48 MB
// worker write and read-back of opfs.test.mjs, 30 times, each in a fresh browser, recording every step and every
// message between the page and the writer worker. A round that hasn't finished in 30 s (a limit on this diagnosis,
// not part of any fix) is reported with its record, and the next round goes on. Removed once the cause is fixed.
//
//   BROWSERS=webkit npm run e2e -w @stonemind/files        CI
//   STRESS_ANY=1 STRESS_ROUNDS=3 BROWSERS=chromium ...     to check this file itself, in another browser
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as playwright from 'playwright';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter((b) => b === 'webkit' || (b && process.env.STRESS_ANY));
const ROUNDS = Number(process.env.STRESS_ROUNDS ?? 30);
const ROUND_LIMIT_MS = 30_000;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.map': 'application/json' };

let server;
let url;
before(async () => {
  server = createServer(async (req, res) => {
    const file = join(ROOT, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    let body;
    try {
      body = await readFile(file);
    } catch {
      return res.writeHead(404).end();
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://localhost:${server.address().port}/test/browser/index.html`;
});
after(() => server?.close());

/** The 48 MB worker write and read-back, as in opfs.test.mjs, with every step recorded in globalThis.largeFileTrace. */
async function largeWrite() {
  const trace = (globalThis.largeFileTrace = []);
  const at = () => `${(performance.now() / 1000).toFixed(2)}s`;
  const note = (text) => trace.push(`${at()} ${text}`);
  const show = (d) => Object.entries(d ?? {}).map(([k, v]) => `${k}=${v instanceof ArrayBuffer ? `${v.byteLength} bytes` : Array.isArray(v) ? v.join('/') : v}`).join(' ');
  const RealWorker = Worker;
  globalThis.Worker = class extends RealWorker {
    constructor(u, options) {
      super(u, options);
      note('worker made');
      this.addEventListener('message', (e) => note(`worker answered ${show(e.data)}`));
      this.addEventListener('error', (e) => note(`worker error ${e.message ?? ''}`));
      this.addEventListener('messageerror', () => note('worker message error'));
    }
    postMessage(message, transfer) {
      note(`page sent ${show(message)}`);
      return super.postMessage(message, transfer);
    }
    terminate() {
      note('worker ended by the page');
      return super.terminate();
    }
  };
  const s = await files.OpfsFileStore.open({ writeMethod: 'worker' });
  note('store open');
  const SIZE = 48 * 1024 * 1024;
  const piece = 3 * 1024 * 1024 + 7;
  let made = 0;
  const stream = new ReadableStream({
    pull(c) {
      if (made >= SIZE) return c.close();
      const n = Math.min(piece, SIZE - made);
      const b = new Uint8Array(n);
      for (let i = 0; i < n; i++) b[i] = (made + i) % 251;
      made += n;
      c.enqueue(b);
    },
  });
  try {
    await s.write('/weights/big.bin', stream, { onProgress: () => {} });
  } finally {
    globalThis.Worker = RealWorker;
  }
  note('written');
  const blob = await s.read('/weights/big.bin');
  note(`read, ${blob.size} bytes`);
  const sample = new Uint8Array(await blob.slice(40 * 1024 * 1024, 40 * 1024 * 1024 + 8192).arrayBuffer());
  note(`sampled ${sample[0]}`);
  return blob.size;
}

for (const name of BROWSERS) {
  test(`${name}: the 48 MB worker write, ${ROUNDS} times in fresh browsers, never hangs`, { timeout: ROUNDS * (ROUND_LIMIT_MS + 20_000) }, async () => {
    const hung = [];
    const times = [];
    for (let round = 1; round <= ROUNDS; round++) {
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-stress-'));
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const context = await playwright[name].launchPersistentContext(profile, executablePath ? { executablePath } : {});
      try {
        const page = await context.newPage();
        const crashed = [];
        page.on('crash', () => crashed.push('page crashed'));
        page.on('pageerror', (e) => crashed.push(`page error ${e.message}`));
        await page.goto(url);
        await page.waitForSelector('body[data-ready="true"]');
        const t0 = Date.now();
        let timer;
        const limit = new Promise((resolve) => (timer = setTimeout(() => resolve('HUNG'), ROUND_LIMIT_MS)));
        const outcome = await Promise.race([page.evaluate(largeWrite).then((size) => `done, ${size} bytes`, (e) => `failed: ${e.message}`), limit]);
        clearTimeout(timer);
        times.push(Date.now() - t0);
        if (outcome !== `done, ${48 * 1024 * 1024} bytes`) {
          let traceLimit;
          const trace = await Promise.race([
            page.evaluate(() => globalThis.largeFileTrace ?? []),
            new Promise((resolve) => (traceLimit = setTimeout(() => resolve(['(the page did not answer for its record)']), 5000))),
          ]).catch((e) => [`(couldn't read the record: ${e.message})`]);
          clearTimeout(traceLimit);
          hung.push(`round ${round}: ${outcome}${crashed.length ? `; ${crashed.join('; ')}` : ''}\n    last steps, last first:\n    ${trace.slice(-25).reverse().join('\n    ')}`);
        }
      } finally {
        await context.close().catch(() => {});
        rmSync(profile, { recursive: true, force: true });
      }
    }
    process.stderr.write(`\n----- ${name}: ${ROUNDS} rounds, ${hung.length} not finished; times ${times.map((t) => (t / 1000).toFixed(1)).join(' ')} s -----\n${hung.join('\n')}\n-----\n`);
    assert.deepEqual(hung, []);
  });
}
