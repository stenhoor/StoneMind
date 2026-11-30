// The Play app in real browsers, with Playwright (build plan, Milestone 3, step 2). The games are against the stand-in
// engine (src/engines/fake.ts), which plays the first free point from the top left and passes after a pass, so they
// run in every browser. A game against the real browser engine is in engines.test.mjs, which starts it already.
//
//   npm run e2e -w @stonemind/web                      # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/web   # as CI runs it
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as playwright from 'playwright';
import { serve } from '../../scripts/server.mjs';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);

let server;
let url;
before(async () => ({ server, url } = await serve()));
after(() => server?.close());

for (const name of BROWSERS) {
  describe(name, () => {
    // A persistent profile, as a player's is (WebKit has no OPFS in an ephemeral one), closed and removed after each test.
    const opened = [];
    afterEach(() => Promise.all(opened.splice(0).map(async ({ context, profile }) => {
      await context.close().catch(() => {});
      rmSync(profile, { recursive: true, force: true });
    })));

    /** The app in a new profile, with a file in storage for an engine to load, and the page's engine host connection. */
    const open = async () => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const args = name === 'chromium' ? ['--enable-unsafe-webgpu'] : [];
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-play-'));
      const context = await playwright[name].launchPersistentContext(profile, { args, viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context, profile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      return { page, errors };
    };
    /** Writes a file to the top of storage and starts an engine on the page's own host connection. */
    const startEngine = (page, request, bytes = 'stand-in') =>
      page.evaluate(async ([request, b64]) => {
        const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const w = await (await (await navigator.storage.getDirectory()).getFileHandle(request.weightsPath.slice(1), { create: true })).createWritable();
        await w.write(data);
        await w.close();
        const { hostClient } = await import('./js/engines/client.js');
        return (await hostClient()).start(request);
      }, [request, Buffer.from(bytes).toString('base64')]);
    const FAKE = { engineId: 'browser', kind: 'fake', weightsPath: '/n.bin.gz' };

    const openPlay = (page) => page.locator('#bar-apps').getByRole('button', { name: 'Play' }).click();
    const status = (page) => page.locator('.play-status');
    const stones = (page, colour) => page.locator(`.play .sm-goban-stone.is-${colour}:not(.is-ghost)`).count();
    const newGame = async (page, { size = '9×9', rules = 'Chinese', colour = 'Black', strength = '1 visit a move' } = {}) => {
      await page.getByRole('radio', { name: size }).check();
      await page.getByLabel('Rules').selectOption({ label: rules });
      await page.getByRole('radio', { name: colour }).check();
      await page.getByLabel('Strength').selectOption({ label: strength });
      await page.getByRole('button', { name: 'Start game' }).click();
    };

    test('with no engine running, Play says so and offers Engines', async () => {
      const { page, errors } = await open();
      await openPlay(page);
      await page.getByText('No engine is running. Start one in Engines, then come back.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Start game' }).isDisabled(), true);
      // An engine started elsewhere shows up in the form.
      await startEngine(page, FAKE);
      await page.getByLabel('Engine').waitFor();
      assert.equal(await page.getByLabel('Engine').locator('option:checked').textContent(), 'Browser engine');
      assert.equal(await page.getByRole('button', { name: 'Start game' }).isDisabled(), false);
      await page.getByRole('button', { name: 'Close Play' }).click();
      await openPlay(page);
      await page.getByLabel('Rules').selectOption({ label: 'AGA' });
      assert.equal(await page.getByLabel('Komi').inputValue(), '7.5');
      await page.getByLabel('Handicap').selectOption({ label: '4 stones' });
      assert.equal(await page.getByLabel('Komi').inputValue(), '0.5', 'a handicap game starts at half a point');
      assert.deepEqual(errors, []);
    });

    test('a game: moves, the engine’s replies, two passes, the dead stones marked and counted, and the record saved to Files', async () => {
      const { page, errors } = await open();
      await startEngine(page, FAKE);
      await openPlay(page);
      await newGame(page);
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      // The keyboard: the first arrow puts the cursor on the centre (E5), Enter plays there.
      const board = page.locator('.play .sm-goban-board');
      await board.focus();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      // The stand-in answers at A9; the last move is marked.
      await page.locator('.play .sm-goban-stone.is-white[data-x="0"][data-y="0"]').waitFor();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 1]);
      assert.equal(await page.locator('.play .sm-goban-last[data-x="0"][data-y="0"]').count(), 1);
      assert.match(await page.locator('.play-side').textContent(), /Black: You.*White: Browser engine/);
      // Pass; the stand-in passes back, and the game is over and counted, nothing dead.
      await page.getByRole('button', { name: 'Pass' }).click();
      await page.locator('.play-result').waitFor();
      assert.match(await status(page).textContent(), /^Game over\. Browser engine passed\.$/);
      assert.equal(await page.locator('.play-result').textContent(), 'White wins by 7.5 points (W+7.5)');
      assert.match(await page.locator('.play-count').textContent(), /Black: 1 point \(1 stone and 0 territory\)/);
      // Marking the white stone dead gives Black the board.
      await page.locator('.play .sm-goban-stone.is-white[data-x="0"][data-y="0"]').click();
      await page.locator('.play-result', { hasText: 'Black wins by 73.5 points (B+73.5)' }).waitFor();
      assert.equal(await page.locator('.play .sm-goban-mark.is-cross').count(), 1);
      // Saved, Files shows it as a game with its players and result.
      await page.getByRole('button', { name: 'Save to Files' }).click();
      const saved = await page.locator('.play-end [role="status"]', { hasText: 'Saved as' }).textContent();
      const file = /Saved as (.+\.sgf), at the top of Files\./.exec(saved)[1];
      assert.match(file, /^Play \d{4}-\d\d-\d\d \d\d\.\d\d\.sgf$/);
      const text = await page.evaluate(async (f) => (await (await (await navigator.storage.getDirectory()).getFileHandle(f)).getFile()).text(), file);
      assert.match(text, /SZ\[9\]RU\[chinese\]KM\[7\.5\]PB\[Player\]PW\[Browser engine \(1 visit a move\)\]DT\[\d{4}-\d\d-\d\d\]RE\[B\+73\.5\]/);
      assert.match(text, /;B\[ee\]\n;W\[aa\]\n;B\[\]\n;W\[\]\)/);
      await page.getByRole('button', { name: 'Close Play' }).click();
      await page.locator('#bar-apps').getByRole('button', { name: 'Files' }).click();
      const row = page.locator('.files-table tbody tr', { hasText: file });
      await row.waitFor();
      assert.match(await row.textContent(), /Game.*Player.*Browser engine \(1 visit a move\).*B\+73\.5/);
      // Back in Play, the game is still there; New game goes back to the form.
      await page.getByRole('button', { name: 'Close Files' }).click();
      await openPlay(page);
      assert.equal(await page.locator('.play-result').count(), 1);
      await page.getByRole('button', { name: 'New game' }).click();
      await page.getByRole('button', { name: 'Start game' }).waitFor();
      assert.deepEqual(errors, []);
    });

    test('playing White, the engine moves first; resigning asks first, then ends the game', async () => {
      const { page, errors } = await open();
      await startEngine(page, FAKE);
      await openPlay(page);
      await newGame(page, { colour: 'White', size: '13×13', rules: 'Japanese' });
      await page.locator('.play .sm-goban-stone.is-black[data-x="0"][data-y="0"]').waitFor();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      await page.getByRole('button', { name: 'Resign' }).click();
      await page.getByText('Resign this game?').waitFor();
      await page.getByRole('button', { name: 'Keep playing' }).click();
      assert.equal(await page.locator('.play-result').count(), 0);
      await page.getByRole('button', { name: 'Resign' }).click();
      await page.getByRole('button', { name: 'Resign' }).click();
      assert.equal(await status(page).textContent(), 'Game over. You resigned.');
      assert.equal(await page.locator('.play-result').textContent(), 'Black wins by resignation (B+R)');
      assert.deepEqual(errors, []);
    });
  });
}
