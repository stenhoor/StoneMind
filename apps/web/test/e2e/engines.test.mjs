// The engine host in real browsers, with Playwright (build plan, Milestone 1, step 5), using the fake engine
// (src/engines/fake.ts), which speaks KataGo's protocol without a GPU. The real browser engine is checked on the
// owner's machines.
//
//   npm run e2e -w @stonemind/web                      # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/web   # as CI runs it
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as playwright from 'playwright';
import { startBridge } from '@stonemind/katago-bridge';
import { serve } from '../../scripts/server.mjs';
import { Witness } from './witness.mjs';

const FAKE_KATAGO = join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'katago-bridge', 'test', 'fake-katago.mjs');

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);

let server;
let url;
before(async () => ({ server, url } = await serve()));
after(() => server?.close());

/** A definition field's control, by its visible label (a select's label also contains its chosen option's text). */
const field = (page, label) => page.locator('label.eng-field').filter({ has: page.locator('.sm-label', { hasText: new RegExp(`^${label}$`) }) }).locator('select, input, textarea');

const START = { engineId: 'browser', kind: 'fake', weightsPath: '/n.bin.gz' };

for (const name of BROWSERS) {
  describe(name, () => {
    // A persistent profile, as a player's is: Playwright's default contexts are ephemeral, and WebKit has no OPFS in
    // one (microsoft/playwright#18235).
    // Chromium is given WebGPU as the engine's GPU check gives it (a software adapter where there is no GPU).
    // Every browser a test opens is closed afterwards, even if the test fails before its own close, so a failure can't
    // leave a browser running and hold the test file open.
    const opened = [];
    // What a failing test's browsers saw, printed before they close (witness.mjs).
    const witness = new Witness();
    afterEach((t) => witness.report(t));
    afterEach(() => Promise.all(opened.splice(0).map(async ({ context, profile }) => {
      await context.close().catch(() => {});
      rmSync(profile, { recursive: true, force: true });
    })));
    const newContext = async () => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const args = name === 'chromium' ? ['--enable-unsafe-webgpu'] : [];
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-engines-'));
      const context = await playwright[name].launchPersistentContext(profile, { args, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      return context;
    };

    /** A tab of the app connected to the engine host, with a weights file in storage for the fake engine to "load". */
    const openTab = async (context, mode = 'shared') => {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.evaluate(async (mode) => {
        const root = await navigator.storage.getDirectory();
        const w = await (await root.getFileHandle('n.bin.gz', { create: true })).createWritable();
        await w.write('stand-in');
        await w.close();
        const { EngineHostClient } = await import('./js/engines/client.js');
        window.host = await EngineHostClient.connect(mode);
      }, mode);
      return { page, errors };
    };
    const status = (page) => page.evaluate(() => window.host.status);
    const start = (page, request = START) => page.evaluate((r) => window.host.start(r), request);
    // One analysis through the tab's AnalysisEngine: the visits of each final result.
    const analyse = (page, id, maxVisits) => page.evaluate(async ([id, maxVisits]) => {
      const out = [];
      for await (const r of window.host.engine('browser').analyze({ id, moves: [], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, maxVisits })) out.push([r.id, r.rootInfo.visits]);
      return out;
    }, [id, maxVisits]);

    test('two tabs share one engine, and each gets only its own results, even with the same query id', async () => {
      const context = await newContext();
      const a = await openTab(context);
      const b = await openTab(context);
      const s = await start(a.page);
      assert.equal(s.state, 'running');
      // Each tab is told on its own, so the other tab may hear a moment later.
      await b.page.waitForFunction(() => window.host.status.engines[0]?.state === 'running', null, { timeout: 5000 });
      const seen = await status(b.page);
      assert.equal(seen.shared, true);
      assert.equal(seen.tabs, 2);
      assert.equal(seen.engines[0].state, 'running');
      assert.deepEqual(seen.engines[0].config.numSearchThreadsPerAnalysisThread, '16');
      const [ra, rb] = await Promise.all([analyse(a.page, 'q1', 7), analyse(b.page, 'q1', 9)]);
      assert.deepEqual(ra, [['q1', 7]]);
      assert.deepEqual(rb, [['q1', 9]]);
      assert.deepEqual([...a.errors, ...b.errors], []);
      await context.close();
    });

    test('the engine outlives the tab that started it', async () => {
      const context = await newContext();
      const a = await openTab(context);
      const b = await openTab(context);
      await start(a.page);
      await a.page.close();
      await b.page.waitForFunction(() => window.host.status.tabs === 1);
      assert.equal((await status(b.page)).engines[0].state, 'running');
      assert.deepEqual(await analyse(b.page, 'after', 5), [['after', 5]]);
      // A tab opened now finds it running too.
      const c = await openTab(context);
      assert.equal((await status(c.page)).engines[0].state, 'running');
      assert.deepEqual(b.errors, []);
      await context.close();
    });

    // A host worker that can't start answers nothing: the tab says so at once, not after its 20 s wait for an answer.
    // The test's own limit is shorter than that wait, so a tab that waits fails it.
    test('a host worker that fails to start is said at once, shared or dedicated', { timeout: 15_000 }, async () => {
      const context = await newContext();
      const page = await context.newPage();
      await page.goto(url);
      // Each step on its own, so a step that doesn't end is the one the failure names.
      await page.evaluate(async () => {
        window.hostClientModule = await import('./js/engines/client.js');
        const lost = new URL('/no-such-host-worker.js', location.href);
        window.realWorkers = { SharedWorker: globalThis.SharedWorker, Worker: globalThis.Worker };
        if (globalThis.SharedWorker) globalThis.SharedWorker = class extends window.realWorkers.SharedWorker { constructor(_u, o) { super(lost, o); } };
        globalThis.Worker = class extends window.realWorkers.Worker { constructor(_u, o) { super(lost, o); } };
      });
      const connect = (mode) => page.evaluate((mode) => window.hostClientModule.EngineHostClient.connect(mode).then(() => `${mode}: connected`, (e) => `${mode}: ${e.message}`), mode);
      const results = [];
      if (await page.evaluate(() => typeof window.realWorkers.SharedWorker === 'function')) results.push(await connect('shared'));
      results.push(await connect('dedicated'));
      await page.evaluate(() => Object.assign(globalThis, window.realWorkers));
      for (const r of results) assert.match(r, /^(shared|dedicated): The engine host failed to start: /);
      await context.close();
    });

    test('a start with no weights file fails and says why; stop ends the engine for every tab', async () => {
      const context = await newContext();
      const a = await openTab(context);
      const b = await openTab(context);
      const failed = await start(a.page, { ...START, weightsPath: '/missing.bin.gz' });
      assert.equal(failed.state, 'failed');
      assert.match(failed.error, /There is no weights file at \/missing\.bin\.gz in this browser’s storage/);
      await start(a.page);
      await a.page.evaluate(() => window.host.stop('browser'));
      await b.page.waitForFunction(() => window.host.status.engines[0]?.state === 'stopped');
      await context.close();
    });

    test('the real browser engine runs a KataGo network from this browser’s storage where WebGPU works, and says plainly where it doesn’t; Play plays it', async () => {
      // KataGo's own small test network (b6c96), which the engine package fetches for its tests.
      const network = readFileSync(join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'engine-webgpu', 'test', 'fixtures', 'g170-b6c96-s175395328-d26788732.bin.gz'));
      const context = await newContext();
      const { page, errors } = await openTab(context, 'auto');
      await page.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const w = await (await (await navigator.storage.getDirectory()).getFileHandle('b6c96.bin.gz', { create: true })).createWritable();
        await w.write(bytes);
        await w.close();
      }, network.toString('base64'));
      const host = await status(page);
      const s = await start(page, { engineId: 'browser', kind: 'webgpu', weightsPath: '/b6c96.bin.gz', config: { numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '4' } });
      if (host.webgpu || !host.shared) {
        if (s.state === 'running') {
          assert.deepEqual(s.model, { name: 'g170-b6c96-s175395328-d26788732', version: 8 });
          const results = await page.evaluate(async () => {
            const out = [];
            for await (const r of window.host.engine('browser').analyze({ id: 'real', moves: [['B', 'Q16']], rules: 'chinese', komi: 7.5, boardXSize: 19, boardYSize: 19, maxVisits: 16 })) out.push(r.rootInfo.visits);
            return out;
          });
          assert.deepEqual(results, [16]);
          const version = await page.evaluate(() => window.host.engine('browser').action({ action: 'query_version' }));
          assert.match(version.version, /^1\.\d+/);
          // The app's engine stores in 16-bit floats wherever the GPU can (the engine's fastest path, and native
          // KataGo's own default), and says so as KataGo does.
          const models = await page.evaluate(() => window.host.engine('browser').action({ action: 'query_models' }));
          const hasF16 = await page.evaluate(async () => (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })).features.has('shader-f16'));
          assert.equal(models.models[0].usingFP16, String(hasF16), `${name}: fp16 storage where the GPU has shader-f16 (${hasF16})`);
          // A game in Play against it (Milestone 3, step 2), here so the engine is started once: Black at E5, and the
          // engine's reply, with nothing searched at 1 visit, is the network's choice.
          await page.locator('#bar-apps').getByRole('button', { name: 'Play' }).click();
          await page.getByRole('radio', { name: '9×9' }).check();
          await page.getByLabel('Strength').selectOption({ label: '1 visit a move' });
          await page.getByRole('button', { name: 'Start game' }).click();
          await page.locator('.play-board .sm-goban-board').focus();
          await page.keyboard.press('ArrowUp');
          await page.keyboard.press('Enter');
          await page.locator('.play-board .sm-goban-stone.is-white').waitFor({ timeout: 60_000 });
          await page.locator('.play-status', { hasText: 'Your move.' }).waitFor();
          assert.equal(await page.locator('.play-error').count(), 0);
        } else assert.match(s.error, /WebGPU|adapter/i, `${name}: a failed start says why: ${s.error}`);
      } else {
        assert.equal(s.state, 'failed');
        assert.match(s.error, /WebGPU|adapter/i);
      }
      if (name === 'chromium') assert.equal(s.state, 'running', `Chromium with WebGPU runs the engine: ${s.error ?? ''}`);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('the Engines console starts the engine, sends KataGo queries as typed, and times each result', async () => {
      const network = readFileSync(join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'engine-webgpu', 'test', 'fixtures', 'g170-b6c96-s175395328-d26788732.bin.gz'));
      const context = await newContext();
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const w = await (await (await navigator.storage.getDirectory()).getFileHandle('b6c96.bin.gz', { create: true })).createWritable();
        await w.write(bytes);
        await w.close();
      }, network.toString('base64'));
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      const weights = page.getByLabel('Weights');
      await weights.locator('option[value="/b6c96.bin.gz"]').waitFor({ state: 'attached' });
      // KataGo's defaults are filled in, each setting in plain words with its KataGo key.
      const threads = page.getByLabel(/^Search threads for each position/);
      assert.equal(await threads.inputValue(), '16');
      await page.locator('.eng-setting', { has: threads }).locator('.eng-key', { hasText: 'numSearchThreadsPerAnalysisThread' }).waitFor();
      assert.equal(await page.getByLabel(/^Report win rates for/).inputValue(), 'BLACK');
      assert.ok(await page.getByLabel(/^Turn the board a random way/).isChecked());
      // A number out of range, or another setting that isn't "key = value", is refused before starting.
      await threads.fill('0');
      await page.getByRole('button', { name: 'Start' }).click();
      await page.getByText(/“Search threads for each position” must be a whole number from 1 to 4096/).waitFor();
      await threads.fill('4');
      const other = page.getByLabel('Other KataGo settings (key = value)');
      await other.fill('wideRootNoise 0.04');
      await page.getByRole('button', { name: 'Start' }).click();
      await page.getByText(/Line 1 of the other settings is not "key = value"/).waitFor();
      await other.fill('');
      await page.getByLabel(/^Positions searched at once/).fill('1');
      await page.getByRole('button', { name: 'Start' }).click();
      const state = page.locator('.eng-state-line strong');
      await page.waitForFunction(() => /Running|Did not start/.test(document.querySelector('.eng-state-line strong')?.textContent ?? ''), null, { timeout: 120_000 });
      const send = page.getByRole('button', { name: 'Send' });
      if ((await state.textContent()) === 'Running') {
        const command = page.getByLabel(/Queries: one JSON line each/);
        await command.fill('{"action":"query_version"}\n{"id":"b8","moves":[],"rules":"chinese","komi":7.5,"boardXSize":19,"boardYSize":19,"maxVisits":8}');
        await command.press('Control+Enter');
        const log = page.getByRole('log', { name: 'Engine log' });
        await log.getByText(/"version":"1\.\d+/).waitFor();
        await log.getByText(/^\d+ ms · 8 visits · \d+ visits\/s$/).waitFor({ timeout: 120_000 });
        // The log is the queries and replies as JSON lines; query_version was given an id.
        const text = await page.evaluate(() => document.querySelector('.eng-log')?.textContent ?? '');
        assert.match(text, /\{"action":"query_version","id":"c\d+"\}/);
      } else {
        // Where there is no WebGPU, it says so, and nothing can be sent.
        assert.notEqual(name, 'chromium', 'Chromium with WebGPU runs the engine');
        await page.locator('.eng-state').getByText(/WebGPU|adapter/i).first().waitFor();
        assert.ok(await send.isDisabled());
      }
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('a human network runs beside the weights: Engines offers only human networks for it, and the browser engine runs both where WebGPU works', async () => {
      const fixtures = join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'engine-webgpu', 'test', 'fixtures');
      const files = {
        'b6c96.bin.gz': readFileSync(join(fixtures, 'g170-b6c96-s175395328-d26788732.bin.gz')).toString('base64'),
        'tiny-humanv0.txt.gz': readFileSync(join(import.meta.dirname, '..', 'fixtures', 'tiny-humanv0.txt.gz')).toString('base64'),
      };
      const context = await newContext();
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.evaluate(async (files) => {
        for (const [name, b64] of Object.entries(files)) {
          const w = await (await (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })).createWritable();
          await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
          await w.close();
        }
      }, files);
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      const human = field(page, 'Human network beside them');
      await human.locator('option[value="/tiny-humanv0.txt.gz"]').waitFor({ state: 'attached' });
      assert.deepEqual(await human.locator('option').evaluateAll((os) => os.map((o) => o.value)), ['', '/tiny-humanv0.txt.gz'], 'only human networks, and none');
      assert.match(await field(page, 'Weights').locator('option[value="/tiny-humanv0.txt.gz"]').textContent(), /· human network$/);
      // The human network as the weights runs alone; beside them, it adds a rank's moves.
      await field(page, 'Weights').selectOption('/tiny-humanv0.txt.gz');
      await page.getByText('These weights are a human network: it runs alone, and every query must name a rank (humanSLProfile).').waitFor();
      await field(page, 'Weights').selectOption('/b6c96.bin.gz');
      await human.selectOption('/tiny-humanv0.txt.gz');
      await page.getByText(/^The human network runs beside the weights/).waitFor();
      await page.getByLabel(/^Search threads for each position/).fill('2');
      await page.getByLabel(/^Positions searched at once/).fill('1');
      await page.getByRole('button', { name: 'Start' }).click();
      await page.waitForFunction(() => /Running|Did not start/.test(document.querySelector('.eng-state-line strong')?.textContent ?? ''), null, { timeout: 120_000 });
      if ((await page.locator('.eng-state-line strong').textContent()) === 'Running') {
        await page.locator('.eng-human-line', { hasText: 'Human network beside it: tiny-humanv0 (model version 15).' }).waitFor();
        // A query that names a rank gets the human network's policy as well.
        const humanPolicy = await page.evaluate(async () => {
          const { EngineHostClient } = await import('./js/engines/client.js');
          const host = await EngineHostClient.connect('auto');
          for await (const r of host.engine('browser').analyze({ id: 'h', moves: [['B', 'E5']], rules: 'chinese', komi: 7, boardXSize: 9, boardYSize: 9, maxVisits: 4, includePolicy: true, overrideSettings: { humanSLProfile: 'rank_5k' } })) return r.humanPolicy?.length;
        });
        assert.equal(humanPolicy, 82);
        // Play's query for a game against a rank (KataGo's human example settings) is one the engine takes, and its
        // reply is one Play draws a move from (src/play/rank.ts).
        const played = await page.evaluate(async () => {
          const { EngineHostClient } = await import('./js/engines/client.js');
          const { Game, engineTurn } = await import('./js/play/game.js');
          const host = await EngineHostClient.connect('auto');
          const game = Game.start({ width: 9, height: 9, rules: 'chinese', komi: 7.5, handicap: 0, player: 'B', visits: 40, profile: 'rank_5k' }).play({ x: 5, y: 2 }).game;
          const turn = await engineTurn(game, host.engine('browser'), 'rank-move');
          return { move: turn.move, visits: turn.choice.visits, moves: turn.game.history.moveNumber, resigned: turn.game.resigned ?? null };
        });
        assert.equal(played.visits, 40, 'the example’s visits');
        assert.deepEqual([played.moves, played.resigned], [2, null], `the engine played ${JSON.stringify(played.move)}`);
      } else {
        assert.notEqual(name, 'chromium', 'Chromium with WebGPU runs the engine');
        await page.locator('.eng-state').getByText(/WebGPU|adapter/i).first().waitFor();
      }
      // The choice lasts.
      await page.reload();
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      await field(page, 'Human network beside them').locator('option[value="/tiny-humanv0.txt.gz"]').waitFor({ state: 'attached' });
      assert.equal(await field(page, 'Human network beside them').inputValue(), '/tiny-humanv0.txt.gz');
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('the Engines monitor counts the running engine’s work, and the console logs only its own queries', async () => {
      const context = await newContext();
      const { page, errors } = await openTab(context, 'auto');
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      await page.getByText('The numbers show while the engine runs.').waitFor();
      // Another user of the engine in this tab (window.host) starts the stand-in engine and sends its own query.
      await start(page);
      await page.locator('.eng-state-line strong', { hasText: 'Running' }).waitFor();
      assert.deepEqual(await analyse(page, 'not-the-console', 3), [['not-the-console', 3]]);
      const command = page.getByLabel(/Queries: one JSON line each/);
      await command.fill('{"id":"mine","moves":[],"rules":"chinese","komi":7.5,"boardXSize":19,"boardYSize":19,"maxVisits":4}');
      await command.press('Control+Enter');
      const log = page.getByRole('log', { name: 'Engine log' });
      await log.getByText(/^\d+ ms · 4 visits/).waitFor();
      assert.equal(await log.getByText(/not-the-console/).count(), 0, 'another user’s replies stay out of the console log');
      const performance = page.locator('[data-section="performance"]');
      await performance.locator('.eng-tiles').getByText('0 open · 2 results').waitFor({ timeout: 10_000 });
      // Which tabs sent work: this one (the console's query, 4 visits) and the other user's (3 visits), this tab first.
      const work = performance.locator('.eng-tabwork-list li');
      await work.first().getByText('This tab').waitFor({ timeout: 10_000 });
      assert.deepEqual((await work.allTextContents()).map((t) => t.replace(/^Tab \d+/, 'Tab N')), [
        'This tab · 1 query sent · 0 open · 1 result · 4 visits',
        'Tab N · 1 query sent · 0 open · 1 result · 3 visits',
      ]);
      for (const tile of ['nnEvals/s', 'Visits/s', 'nnBatches/s', 'Avg batch size', 'Network busy']) await performance.locator('.eng-tiles dt', { hasText: tile }).waitFor();
      // A graph per measure, drawn once there are two samples a second apart.
      await performance.locator('.chart-line').first().waitFor({ state: 'attached', timeout: 10_000 });
      assert.equal(await performance.locator('.chart').count(), 3);
      assert.match(await performance.locator('.chart-svg').first().getAttribute('aria-label'), /nnEvals\/s over the last \d+ seconds: \d+(\.\d+)? now · peak/);
      // Idle, there are no batches to average: the batch-size chart says so (a gap in its line), and all three charts
      // still span the same time, so they line up.
      await performance.locator('.chart-readout', { hasText: 'no network calls now' }).waitFor({ timeout: 10_000 });
      const spans = await performance.locator('.chart-svg').evaluateAll((svgs) => svgs.map((s) => [...s.querySelectorAll('.chart-axis')].map((t) => t.textContent).find((t) => / ago$/.test(t ?? ''))));
      assert.equal(spans.length, 3);
      assert.ok(spans.every((t) => t && t === spans[0]), `the same span on each chart: ${spans.join(', ')}`);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('the benchmark runs katago benchmark’s method and prints KataGo’s result line, or says why it can’t', async () => {
      const network = readFileSync(join(import.meta.dirname, '..', '..', '..', '..', 'packages', 'engine-webgpu', 'test', 'fixtures', 'g170-b6c96-s175395328-d26788732.bin.gz'));
      const context = await newContext();
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const w = await (await (await navigator.storage.getDirectory()).getFileHandle('b6c96.bin.gz', { create: true })).createWritable();
        await w.write(bytes);
        await w.close();
      }, network.toString('base64'));
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      await page.getByLabel('Weights').locator('option[value="/b6c96.bin.gz"]').waitFor({ state: 'attached' });
      // KataGo's defaults: threads 1, 2, 4, 8, 16, 32; 800 visits; 10 positions. Kept tiny here: a software GPU is slow.
      assert.equal(await page.getByLabel('Search threads to test').inputValue(), '1, 2, 4, 8, 16, 32');
      assert.equal(await page.getByLabel('Visits', { exact: true }).inputValue(), '800');
      assert.equal(await page.getByLabel('Positions', { exact: true }).inputValue(), '10');
      await page.getByLabel('Search threads to test').fill('1');
      await page.getByLabel('Visits', { exact: true }).fill('4');
      await page.getByLabel('Positions', { exact: true }).fill('1');
      await page.getByRole('button', { name: 'Run benchmark' }).click();
      const status = page.locator('.eng-bench-status');
      await status.getByText(/^Benchmark done|^The benchmark stopped/).waitFor({ timeout: 180_000 });
      // The results are written to the log, in KataGo's format.
      const log = page.getByRole('log', { name: 'Engine log' });
      if (name === 'chromium') {
        assert.match(await status.textContent(), /^Benchmark done on .*: fastest at 1 threads/);
        const lines = (await log.locator('.eng-line').allTextContents()).filter((l) => l.startsWith('numSearchThreads'));
        assert.equal(lines.length, 1);
        assert.match(lines[0], /^numSearchThreads =  1: 1 \/ 1 positions, visits\/s = [\d.]+ nnEvals\/s = [\d.]+ nnBatches\/s = [\d.]+ avgBatchSize = 1\.00 \([\d.]+ secs\)$/);
        assert.match(await page.evaluate(() => document.querySelector('.eng-log')?.textContent ?? ''), /benchmark done/);
      } else {
        assert.match(await status.textContent(), /The benchmark stopped: .*(WebGPU|adapter)/i);
        await log.getByText(/benchmark stopped/).waitFor();
      }
      assert.ok(await page.getByRole('button', { name: 'Run benchmark' }).isEnabled(), 'the controls come back');
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('Engines has a tab per engine definition, with collapsible sections; definitions last; several engines run at once', async () => {
      const context = await newContext();
      const { page, errors } = await openTab(context, 'auto');
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      const tabs = page.getByRole('tablist', { name: 'Engines' });
      await tabs.getByRole('tab', { name: 'Browser engine' }).waitFor();
      // Each section of the workspace, in order, full width, open, and collapsible.
      const sections = page.locator('.eng-section');
      assert.deepEqual(await sections.locator('.eng-heading').allTextContents(), ['Definition', 'Performance', 'Console', 'Log', 'Benchmark']);
      await page.locator('[data-section="log"] > summary').click();
      assert.equal(await page.locator('[data-section="log"]').evaluate((d) => d.open), false);
      await page.locator('[data-section="log"] > summary').click();
      assert.equal(await page.locator('[data-section="log"]').evaluate((d) => d.open), true);
      // Closing a section scrolled to the bottom keeps its title bar under the pointer (the panel would otherwise clamp
      // its scroll and move another section there), and opening it again does too.
      for (const key of ['benchmark', 'log', 'benchmark']) {
        // Scrolled as far down as still shows this title bar, as a player would be.
        await page.locator(`[data-section="${key}"] > summary`).evaluate((s) => {
          const panel = s.closest('.eng-panel');
          panel.scrollTop = panel.scrollHeight;
          if (s.getBoundingClientRect().top < panel.getBoundingClientRect().top) s.scrollIntoView({ block: 'start' });
        });
        const box = await page.locator(`[data-section="${key}"] > summary`).boundingBox();
        const at = [box.x + 20, box.y + box.height / 2];
        await page.mouse.click(...at);
        const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.eng-section')?.dataset.section, at);
        assert.equal(hit, key, `the ${key} title bar is still under the pointer`);
      }
      // A second engine: its own tab, named by the player.
      await page.getByRole('button', { name: '+ New engine' }).click();
      await tabs.getByRole('tab', { name: 'Engine 2', selected: true }).waitFor();
      await page.getByLabel('Name').fill('Second GPU');
      await page.getByLabel('Name').press('Tab');
      await tabs.getByRole('tab', { name: 'Second GPU' }).waitFor();
      // Both engines run at once (the stand-in, started by another user in this tab), each shown as running.
      await start(page);
      await start(page, { ...START, engineId: 'engine-2' });
      await tabs.getByRole('tab', { name: /Browser engine · running/ }).waitFor();
      await tabs.getByRole('tab', { name: /Second GPU · running/ }).waitFor();
      await page.locator('.eng-state-line', { hasText: 'Running' }).waitFor();
      // Definitions last across a reload.
      await page.reload();
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      await tabs.getByRole('tab', { name: 'Second GPU' }).click();
      assert.equal(await page.getByLabel('Name').inputValue(), 'Second GPU');
      // Tabs move with the arrow keys.
      await tabs.getByRole('tab', { name: 'Second GPU' }).press('ArrowLeft');
      await tabs.getByRole('tab', { name: /Browser engine/, selected: true }).waitFor();
      // Removing one leaves the other.
      await tabs.getByRole('tab', { name: 'Second GPU' }).click();
      await page.getByRole('button', { name: 'Remove this engine' }).click();
      assert.equal(await tabs.getByRole('tab').count(), 1);
      assert.ok(await page.getByRole('button', { name: 'Remove this engine' }).isDisabled(), 'the last engine stays');
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('where the browser engine can’t run, Engines says so plainly and offers KataGo on this computer', async () => {
      const context = await newContext();
      const { page, errors } = await openTab(context, 'auto');
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      await page.locator('.eng-state-line').waitFor();
      const offer = page.locator('.eng-offer');
      const use = offer.getByRole('button', { name: 'Use KataGo on this computer' });
      if ((await status(page)).webgpu) {
        // WebGPU works here: no offer until the browser engine fails to start (the stand-in bytes aren't a network).
        assert.equal(await offer.count(), 0);
        await page.getByRole('button', { name: 'Start' }).click();
        await offer.getByText(/The browser engine didn’t start in this browser/).waitFor({ timeout: 60_000 });
      } else {
        assert.notEqual(name, 'chromium', 'Chromium is given WebGPU in these tests');
        await offer.getByText(/This browser doesn’t give the engine WebGPU, which the browser engine needs/).waitFor();
      }
      await offer.getByText(/KataGo on this computer can do the analysis instead/).waitFor();
      // The offer goes to a native KataGo engine, added as a tab.
      await use.click();
      const tabs = page.getByRole('tablist', { name: 'Engines' });
      await tabs.getByRole('tab', { name: 'KataGo on this computer', selected: true }).waitFor();
      await page.getByLabel('Pairing link (printed by the bridge)').waitFor();
      // Asked again, it goes to the same one rather than adding another.
      await tabs.getByRole('tab', { name: 'Browser engine' }).click();
      await use.click();
      assert.equal(await tabs.getByRole('tab', { name: 'KataGo on this computer' }).count(), 1);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('native KataGo through the bridge: the pairing link opens Engines on it, it runs queries and the benchmark, and the token isn’t kept', async () => {
      const origin = new URL(url).origin;
      const bridgeLog = [];
      const bridge = await startBridge({ command: process.execPath, args: [FAKE_KATAGO], port: 0, allowedOrigins: [origin], pageUrl: url, log: (m) => bridgeLog.push(m) });
      try {
        const context = await newContext();
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e));
        await page.goto(bridge.pairingLink);
        const tabs = page.getByRole('tablist', { name: 'Engines' });
        await tabs.getByRole('tab', { name: 'KataGo on this computer', selected: true }).waitFor();
        assert.equal(await page.evaluate(() => location.hash), '', 'the token is taken out of the address');
        assert.equal(await field(page, 'Engine').inputValue(), 'bridge');
        await page.getByRole('button', { name: 'Start' }).click();
        await page.locator('.eng-state-line', { hasText: 'Running · fake.bin.gz (model version 14)' }).waitFor({ timeout: 10_000 });
        await page.locator('.eng-state').getByText(`Native KataGo through the bridge at ws://127.0.0.1:${bridge.port}`).waitFor();
        await page.locator('.eng-human-line', { hasText: 'No human network: the bridge started KataGo without --human-model.' }).waitFor();
        // A browser engine runs beside it (the stand-in, started by another user in this tab): both tabs say running.
        await page.evaluate(async () => {
          const w = await (await (await navigator.storage.getDirectory()).getFileHandle('n.bin.gz', { create: true })).createWritable();
          await w.write('stand-in');
          await w.close();
          const { EngineHostClient } = await import('./js/engines/client.js');
          window.host = await EngineHostClient.connect('auto');
          await window.host.start({ engineId: 'browser', kind: 'fake', weightsPath: '/n.bin.gz' });
        });
        await tabs.getByRole('tab', { name: /Browser engine · running/ }).waitFor();
        await tabs.getByRole('tab', { name: /KataGo on this computer · running/ }).waitFor();
        const command = page.getByLabel(/Queries: one JSON line each/);
        await command.fill('{"id":"n1","moves":[],"rules":"chinese","komi":7.5,"boardXSize":19,"boardYSize":19,"maxVisits":6}');
        await command.press('Control+Enter');
        await page.getByRole('log', { name: 'Engine log' }).getByText(/^\d+ ms · 6 visits/).waitFor({ timeout: 10_000 });
        // Native KataGo's network counters don't come through the bridge; the benchmark is the browser engine's.
        const performance = page.locator('[data-section="performance"]');
        await performance.getByText(/Native KataGo doesn’t report its network counters/).waitFor();
        assert.equal(await performance.locator('.eng-tile', { hasText: 'nnEvals/s' }).locator('dd').textContent(), '—');
        // The benchmark restarts native KataGo through the bridge for each thread count, then with its own settings.
        await page.getByLabel('Search threads to test').fill('1, 2');
        await page.getByLabel('Visits', { exact: true }).fill('20');
        await page.getByLabel('Positions', { exact: true }).fill('2');
        await page.getByRole('button', { name: 'Run benchmark' }).click();
        await page.locator('.eng-bench-status').getByText(/Benchmark done on native KataGo: fastest at \d threads, [\d.]+ visits\/s; KataGo is running again with the bridge’s own settings/).waitFor({ timeout: 30_000 });
        const benchLog = await page.evaluate(() => document.querySelector('.eng-log')?.textContent ?? '');
        assert.match(benchLog, /numSearchThreads = {2}1: 2 \/ 2 positions, visits\/s = [\d.]+ nnEvals\/s, nnBatches\/s and avgBatchSize not available through the bridge/);
        assert.match(benchLog, /numSearchThreads = {2}2: 2 \/ 2 positions/);
        assert.ok(bridgeLog.some((l) => l.includes('numSearchThreads=2,nnMaxBatchSize=2')), 'KataGo was restarted with 2 threads and a batch of 2');
        assert.match(bridgeLog.filter((l) => l.startsWith('katago: args ')).at(-1), /^katago: args \[\]$/, 'and with its own settings at the end');
        const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }));
        assert.ok(!kept.includes(bridge.token), 'the token is not saved');
        await page.getByRole('button', { name: 'Stop' }).click();
        // A bridge that isn't running says so.
        await bridge.close();
        await page.getByRole('button', { name: 'Start' }).click();
        await page.locator('.eng-state').getByText(/refused the connection or is not running/).waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
        await context.close();
      } finally {
        await bridge.close().catch(() => {});
      }
    });

    test('native KataGo started with a human network says so', async () => {
      const origin = new URL(url).origin;
      const bridge = await startBridge({ command: process.execPath, args: [FAKE_KATAGO, '-human-model', 'b18c384nbt-humanv0.bin.gz'], port: 0, allowedOrigins: [origin], pageUrl: url, log: () => {} });
      try {
        const context = await newContext();
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e));
        await page.goto(bridge.pairingLink);
        await page.getByRole('tablist', { name: 'Engines' }).getByRole('tab', { name: 'KataGo on this computer', selected: true }).waitFor();
        await page.getByRole('button', { name: 'Start' }).click();
        await page.locator('.eng-human-line', { hasText: 'Human network beside it: b18c384nbt-humanv0.bin.gz (model version 15).' }).waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
        await context.close();
      } finally {
        await bridge.close().catch(() => {});
      }
    });

    test('a host for one tab alone, where a shared one can’t run WebGPU, keeps its engine to itself', async () => {
      const context = await newContext();
      const a = await openTab(context, 'dedicated');
      const b = await openTab(context, 'shared');
      assert.equal((await status(a.page)).shared, false);
      await start(a.page);
      assert.deepEqual(await analyse(a.page, 'solo', 3), [['solo', 3]]);
      assert.equal((await status(b.page)).engines.length, 0);
      await context.close();
    });
  });
}
