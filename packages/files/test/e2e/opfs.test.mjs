// The file kit in real browsers (build plan, Milestone 1, step 3).
//
//   npm run e2e -w @stonemind/files                                  # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/files # as CI runs it
//
// STONEMIND_CHROMIUM points at another Chromium. Both write methods are tested where the browser has them:
// 'writable' (createWritable from the page) and 'worker' (createSyncAccessHandle in a dedicated worker).
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as playwright from 'playwright';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);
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

for (const name of BROWSERS) {
  describe(name, () => {
    let context;
    let profile;
    // Each profile is deleted once its browser closes, so test runs don't fill the disk.
    const closeProfile = async () => {
      await context?.close().catch(() => {});
      if (profile) rmSync(profile, { recursive: true, force: true });
    };
    after(closeProfile);

    const open = async () => {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.waitForSelector('body[data-ready="true"]');
      return { page, errors };
    };

    // Each test gets a fresh profile, so OPFS starts empty. The profile is persistent, as a player's is: Playwright's
    // default contexts are ephemeral, and WebKit (like Safari in a private window) has no OPFS in an ephemeral one
    // (microsoft/playwright#18235).
    const fresh = async () => {
      await closeProfile();
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      profile = mkdtempSync(join(tmpdir(), 'stonemind-opfs-'));
      context = await playwright[name].launchPersistentContext(profile, { acceptDownloads: true, ...(executablePath ? { executablePath } : {}) });
    };

    for (const method of ['writable', 'worker']) {
      describe(`writing with ${method}`, () => {
        let supported = true;
        before(async () => {
          await fresh();
          const { page } = await open();
          supported = await page.evaluate((m) => (m === 'worker' ? typeof Worker !== 'undefined' : 'createWritable' in FileSystemFileHandle.prototype), method);
          await page.close();
        });

        test('write, read, list, stat, move and remove', async (t) => {
          if (!supported) return t.skip(`${name} has no ${method} write`);
          const { page, errors } = await open();
          const result = await page.evaluate(async (m) => {
            const s = await files.OpfsFileStore.open({ writeMethod: m });
            await s.write('/games/a.sgf', '(;GM[1]SZ[19])');
            await s.write('/games/b.sgf', new Uint8Array([40, 59, 41]));
            await s.mkdir('/weights');
            const list = (await s.list('/')).map((e) => `${e.kind}:${e.name}`);
            const games = (await s.list('/games')).map((e) => `${e.name}:${e.size}`);
            const text = await (await s.read('/games/a.sgf')).text();
            await s.move('/games/a.sgf', '/archive/2026/a.sgf');
            const moved = [await s.stat('/games/a.sgf'), (await s.stat('/archive/2026/a.sgf'))?.size];
            await s.move('/archive', '/old');
            const movedDir = (await s.list('/old/2026')).map((e) => e.name);
            await s.remove('/old', { recursive: true });
            let refused = '';
            try { await s.remove('/games'); } catch (e) { refused = e.name; }
            const errs = [];
            for (const bad of [() => s.read('/nope.sgf'), () => s.move('/games/b.sgf', '/games/b.sgf/x'), () => s.write('/', 'x')]) {
              try { await bad(); } catch (e) { errs.push(e.name); }
            }
            return { list, games, text, moved, movedDir, after: (await s.list('/')).map((e) => e.name), refused, errs, method: s.writeMethod };
          }, method);
          assert.equal(result.method, method);
          assert.deepEqual(result.list, ['directory:games', 'directory:weights']);
          assert.deepEqual(result.games, ['a.sgf:14', 'b.sgf:3']);
          assert.equal(result.text, '(;GM[1]SZ[19])');
          assert.deepEqual(result.moved, [null, 14]);
          assert.deepEqual(result.movedDir, ['a.sgf']);
          assert.deepEqual(result.after, ['games', 'weights']);
          assert.ok(result.refused, 'removing a folder that is not empty without recursive is refused');
          assert.deepEqual(result.errs, ['NotFoundError', 'PathError', 'PathError']);
          assert.deepEqual(errors, []);
          await page.close();
        });

        test('a folder listed while files are written shows only finished files, and never fails', async (t) => {
          if (!supported) return t.skip(`${name} has no ${method} write`);
          // A fresh profile afterwards: in CI's WebKit, the 48 MB worker write that followed this test once hung in the same
          // profile, so nothing this test leaves behind reaches another one. (It writes in a folder of its own.)
          t.after(fresh);
          const { page, errors } = await open();
          const result = await page.evaluate(async (m) => {
            const s = await files.OpfsFileStore.open({ writeMethod: m });
            await s.write('/listing/done.sgf', '(;GM[1])');
            // A write held open after its first chunk: Chromium's swap file for it is in the folder meanwhile.
            let release;
            const held = new Promise((r) => (release = r));
            let first;
            const started = new Promise((r) => (first = r));
            const stream = new ReadableStream({
              async pull(c) {
                if (!first.done) {
                  first.done = true;
                  c.enqueue(new Uint8Array(1024));
                  first();
                  return;
                }
                await held;
                c.close();
              },
            });
            const writing = s.write('/listing/open.sgf', stream);
            await started;
            await new Promise((r) => setTimeout(r, 50));
            const during = (await s.list('/listing')).map((e) => e.name);
            release();
            await writing;
            // Many small writes while the folder is listed over and over: a file that vanishes between being listed and
            // being read (a swap file, say) is left out, not an error.
            const failures = [];
            let listing = true;
            const lists = (async () => {
              while (listing) await s.list('/listing').catch((e) => failures.push(e.name));
            })();
            for (let i = 0; i < 40; i++) await s.write(`/listing/many-${i}.sgf`, '(;GM[1])');
            listing = false;
            await lists;
            const after = (await s.list('/listing')).map((e) => e.name);
            return { during, failures, swap: after.filter((n) => !n.endsWith('.sgf')), count: after.length };
          }, method);
          assert.ok(result.during.every((n) => n === 'done.sgf' || n === 'open.sgf'), result.during.join(', '));
          assert.deepEqual(result.failures, []);
          assert.deepEqual(result.swap, []);
          assert.equal(result.count, 42);
          assert.deepEqual(errors, []);
          await page.close();
        });

        // It hung now and then in WebKit with the worker, until the file's five minutes ran out. Normally under 3 s, it has a
        // minute; if it fails, the record of its steps and of every message to and from the writer worker is printed.
        //
        // What is known (WebKit's source, 2026-12-03): a sync access handle starts with 1 MB of capacity, doubled each time
        // a write passes it (FileSystemStorageHandle.cpp), and for each grant the worker blocks, with no time limit, until
        // the page's main thread and the storage process answer (WorkerFileSystemStorageConnection.cpp,
        // requestNewCapacityForSyncAccessHandle). In this write that is at chunks 2, 3, 5, 9, 17 and 33 (written= 1, 2,
        // 4, 8, 16 or 32 MB in the answer before). So if a grant stalls, the record ends with one of those chunks sent
        // and not answered; if it ends anywhere else, the cause is something else. The same write alone, 30 times in
        // fresh WebKit browsers in CI, never hung (#212), so what stalls it comes from around it.
        let largePage = null;
        afterEach(async (t) => {
          const page = largePage;
          largePage = null;
          if (!page || t.passed) return;
          const trace = await page.evaluate(() => globalThis.largeFileTrace ?? []).catch((e) => [`(couldn't read the page: ${e.message})`]);
          process.stderr.write(`\n----- ${name}, ${method}: the large file's steps, last first -----\n${trace.slice(-40).reverse().join('\n')}\n-----\n`);
        });
        test('a large file streams in, with progress, and reads back the same', { timeout: 60_000 }, async (t) => {
          if (!supported) return t.skip(`${name} has no ${method} write`);
          // Taken out of WebKit for now (the owner's decision, 2026-12-03; issue #213): it hangs there now and then, and
          // the app writes with createWritable in this WebKit, not the worker. If CI's failures go on without it, it
          // wasn't their cause.
          if (name === 'webkit' && method === 'worker') return t.skip('the large worker write hangs now and then in WebKit: issue #213');
          const { page } = await open();
          largePage = page;
          const result = await page.evaluate(async (m) => {
            const trace = (globalThis.largeFileTrace = []);
            const at = () => `${(performance.now() / 1000).toFixed(2)}s`;
            const note = (text) => trace.push(`${at()} ${text}`);
            const describe = (d) => Object.entries(d ?? {}).map(([k, v]) => `${k}=${v instanceof ArrayBuffer ? `${v.byteLength} bytes` : Array.isArray(v) ? v.join('/') : v}`).join(' ');
            const RealWorker = Worker;
            globalThis.Worker = class extends RealWorker {
              constructor(url, options) {
                super(url, options);
                note('worker made');
                this.addEventListener('message', (e) => note(`worker answered ${describe(e.data)}`));
                this.addEventListener('error', (e) => note(`worker error ${e.message ?? ''}`));
                this.addEventListener('messageerror', () => note('worker message error'));
              }
              postMessage(message, transfer) {
                note(`page sent ${describe(message)}`);
                return super.postMessage(message, transfer);
              }
              terminate() {
                note('worker ended by the page');
                return super.terminate();
              }
            };
            const s = await files.OpfsFileStore.open({ writeMethod: m });
            const SIZE = 48 * 1024 * 1024;
            const piece = 3 * 1024 * 1024 + 7; // not a multiple of the store's 1 MB chunks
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
            const progress = [];
            try {
              await s.write('/weights/big.bin', stream, { onProgress: (w) => progress.push(w) });
            } finally {
              globalThis.Worker = RealWorker;
            }
            note('written');
            const blob = await s.read('/weights/big.bin');
            note(`read, ${blob.size} bytes`);
            const sample = new Uint8Array(await blob.slice(40 * 1024 * 1024, 40 * 1024 * 1024 + 8192).arrayBuffer());
            note('sampled');
            return { size: blob.size, last: progress.at(-1), steps: progress.length, rising: progress.every((v, i) => i === 0 || v > progress[i - 1]), sample: [sample[0], sample[4096]] };
          }, method);
          assert.equal(result.size, 48 * 1024 * 1024);
          assert.equal(result.last, result.size);
          assert.ok(result.steps >= 48, `progress reported ${result.steps} times`);
          assert.ok(result.rising);
          assert.deepEqual(result.sample, [(40 * 1024 * 1024) % 251, (40 * 1024 * 1024 + 4096) % 251]);
          await page.close();
        });

        test('an aborted write leaves no new file behind', async (t) => {
          if (!supported) return t.skip(`${name} has no ${method} write`);
          const { page } = await open();
          const result = await page.evaluate(async (m) => {
            const s = await files.OpfsFileStore.open({ writeMethod: m });
            const ac = new AbortController();
            const stream = new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(1024 * 1024)); } });
            let error = '';
            try {
              await s.write('/weights/cut.bin', stream, { signal: ac.signal, onProgress: (w) => { if (w >= 4 * 1024 * 1024) ac.abort(); } });
            } catch (e) { error = e.name; }
            return { error, stat: await s.stat('/weights/cut.bin') };
          }, method);
          assert.equal(result.error, 'AbortError');
          assert.equal(result.stat, null);
          await page.close();
        });

        // A writer worker that can't load answers nothing: the write must end with its error, not wait for a reply.
        // (It once waited for ever, asking the failed worker to clean up.) The test's own limit is short, so a wait
        // shows as this test failing, not as the file's five minutes running out.
        if (method === 'worker') {
          test('a writer worker that fails ends the write with an error, and nothing waits for it', { timeout: 30_000 }, async (t) => {
            if (!supported) return t.skip(`${name} has no ${method} write`);
            const { page } = await open();
            const result = await page.evaluate(async () => {
              const s = await files.OpfsFileStore.open({ writeMethod: 'worker' });
              const RealWorker = Worker;
              globalThis.Worker = class extends RealWorker {
                constructor(_url, options) {
                  super(new URL('/no-such-writer.js', location.href), options);
                }
              };
              let error = '';
              try {
                await s.write('/weights/lost.bin', new Blob([new Uint8Array(1024)]).stream());
              } catch (e) {
                error = e.message;
              } finally {
                globalThis.Worker = RealWorker;
              }
              return { error, stat: await s.stat('/weights/lost.bin') };
            });
            assert.notEqual(result.error, '');
            assert.equal(result.stat, null);
            await page.close();
          });
        }
      });
    }

    test('two tabs writing the same file never interleave', async () => {
      await fresh();
      const a = await open();
      const b = await open();
      const write = (page, byte) => page.evaluate(async (v) => {
        const s = await files.OpfsFileStore.open();
        const chunk = new Uint8Array(1024 * 1024).fill(v);
        let n = 0;
        const stream = new ReadableStream({ async pull(c) { if (n++ === 16) return c.close(); await new Promise((r) => setTimeout(r, 5)); c.enqueue(chunk.slice()); } });
        await s.write('/shared.bin', stream);
      }, byte);
      await Promise.all([write(a.page, 1), write(b.page, 2)]);
      const bytes = await a.page.evaluate(async () => {
        const s = await files.OpfsFileStore.open();
        const blob = await s.read('/shared.bin');
        const all = new Uint8Array(await blob.arrayBuffer());
        return { size: blob.size, values: [...new Set(all)] };
      });
      assert.equal(bytes.size, 16 * 1024 * 1024);
      assert.equal(bytes.values.length, 1, `the file mixes both writes: ${bytes.values}`);
      await a.page.close();
      await b.page.close();
    });

    test('a change in one tab is announced in the other', async () => {
      await fresh();
      const a = await open();
      const b = await open();
      const heard = b.page.evaluate(async () => {
        const s = await files.OpfsFileStore.open();
        return new Promise((resolve) => s.addEventListener('change', (e) => resolve(e.detail), { once: true }));
      });
      await b.page.waitForTimeout(100);
      await a.page.evaluate(async () => (await files.OpfsFileStore.open()).write('/notes/x.md', '# x'));
      assert.deepEqual(await heard, { paths: ['/notes/x.md'], remote: true });
      await a.page.close();
      await b.page.close();
    });

    test('download saves the file the browser holds', async () => {
      await fresh();
      const { page } = await open();
      await page.evaluate(async () => (await files.OpfsFileStore.open()).write('/games/c.sgf', '(;GM[1])'));
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.evaluate(async () => files.downloadBlob(await (await files.OpfsFileStore.open()).read('/games/c.sgf'), 'c.sgf')),
      ]);
      assert.equal(download.suggestedFilename(), 'c.sgf');
      const path = await download.path();
      assert.equal(await readFile(path, 'utf8'), '(;GM[1])');
      await page.close();
    });

    test('storage info reports usage, quota and persistence', async () => {
      await fresh();
      const { page } = await open();
      const info = await page.evaluate(() => files.storageInfo());
      assert.equal(typeof info.persisted, 'boolean');
      assert.equal(typeof info.quota, 'number');
      await page.close();
    });
  });
}
