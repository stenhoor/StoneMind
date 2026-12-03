// The territory panel in real browsers, with Playwright (build plan, Milestone 5, step 7), against the stand-in engine
// (src/engines/fake.ts), whose ownership gives each stone to its own colour and no empty point to anyone, at an even
// game: the estimate of the node shown; a finished game counted by its rules, with a stone the player chooses marked
// dead and the count following; and, in Play, the territory waiting until the game ends.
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
import { Witness } from './witness.mjs';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);

// A 9×9 game under Chinese rules: Black C7, White G3, then both pass.
const GAME = '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[Lee]PW[Cho]KM[6.5]RU[Chinese];B[cc];W[gg];B[];W[])';
const FAKE = { engineId: 'browser', kind: 'fake', weightsPath: '/n.bin.gz' };

let server;
let url;
before(async () => ({ server, url } = await serve()));
after(() => server?.close());

for (const name of BROWSERS) {
  describe(name, () => {
    const opened = [];
    // What a failing test's browsers saw, printed before they close (witness.mjs).
    const witness = new Witness();
    afterEach((t) => witness.report(t));
    afterEach(() => Promise.all(opened.splice(0).map(async ({ context, profile }) => {
      await context.close().catch(() => {});
      rmSync(profile, { recursive: true, force: true });
    })));

    /** The app in a new profile, with these files at the top of its storage. */
    const open = async (files) => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-territory-'));
      const context = await playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.evaluate(async (all) => {
        const root = await navigator.storage.getDirectory();
        for (const [file, text] of Object.entries(all)) {
          const w = await (await root.getFileHandle(file, { create: true })).createWritable();
          await w.write(text);
          await w.close();
        }
      }, files);
      return { page, errors };
    };
    /** Starts the stand-in engine on the page's own host connection. */
    const startEngine = (page) =>
      page.evaluate(async (request) => {
        const { hostClient } = await import('./js/engines/client.js');
        return (await hostClient()).start(request);
      }, FAKE);
    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      return page.locator('#bar-apps');
    };
    const openApp = async (page, app) => (await appsBar(page)).getByRole('button', { name: app, exact: true }).click();
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    const territory = (page) => shown(page).locator('.territory-panel');
    const moveIs = (page, text) => shown(page).locator('.review-move', { hasText: new RegExp(`^${text}$`) }).waitFor();
    const crosses = (page) => shown(page).locator('.review-board .sm-goban-mark.is-cross');
    const owners = (page, colour) => shown(page).locator(`.review-board .sm-goban-owner.is-${colour}`).count();

    test('Review: the estimate of the node shown; a finished game counted, a stone chosen marked dead, the count following; closing clears the board', async () => {
      const { page, errors } = await open({ 'game.sgf': GAME, 'n.bin.gz': 'stand-in' });
      await startEngine(page);
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      await files.getByRole('button', { name: 'File game.sgf', exact: true }).click();
      await files.getByRole('button', { name: 'Open in Review' }).click();
      await moveIs(page, 'The start');

      // The start: an estimate, no count.
      await openApp(page, 'Territory');
      await territory(page).getByText('Estimate: Even.').waitFor();
      assert.equal(await territory(page).locator('.territory-count').textContent(), '');

      // The end, after two passes: counted by the rules, the stand-in seeing nothing dead.
      await shown(page).locator('.sm-goban-board').focus();
      await page.keyboard.press('End');
      await moveIs(page, 'Move 4: White passes');
      const result = territory(page).locator('.territory-result');
      await result.filter({ hasText: 'White wins by 6.5 points' }).waitFor();
      assert.deepEqual(await territory(page).locator('.territory-lines li').allTextContents(), [
        'Black: 1 point (1 stone and 0 territory)', 'White: 1 point (1 stone and 0 territory)', 'Komi: 6.5 to White',
      ]);
      await territory(page).getByText('No stones are marked dead. Choose a stone on the board to change its group.').waitFor();
      assert.equal(await crosses(page).count(), 0);
      assert.deepEqual([await owners(page, 'black'), await owners(page, 'white')], [0, 0], 'no point surrounded by one colour');

      // Choosing Black's stone marks it dead, rather than playing: the board is White's.
      await shown(page).locator('.review-board .sm-goban-stone.is-black[data-x="2"][data-y="2"]').click();
      await result.filter({ hasText: 'White wins by 87.5 points' }).waitFor();
      assert.equal(await crosses(page).count(), 1);
      assert.deepEqual([await owners(page, 'black'), await owners(page, 'white')], [0, 79], 'the board shows the count: every empty point White’s');
      await territory(page).getByText('1 stone is marked dead. Choose a stone on the board to change its group.').waitFor();
      await moveIs(page, 'Move 4: White passes');
      // Chosen again, it is alive again. Its cross covers it; the goban reads the point from where the click is.
      await shown(page).locator('.review-board .sm-goban-stone.is-black[data-x="2"][data-y="2"]').click({ force: true });
      await result.filter({ hasText: 'White wins by 6.5 points' }).waitFor();

      // Another move shown: the estimate only.
      await shown(page).locator('.sm-goban-board').focus();
      await page.keyboard.press('Shift+ArrowLeft');
      await moveIs(page, 'Move 3: Black passes');
      await territory(page).getByText('Estimate: Even.').waitFor();
      await result.waitFor({ state: 'detached' });

      // Back at the end and closed: the crosses go, and the board plays again.
      await page.keyboard.press('End');
      await shown(page).locator('.review-board .sm-goban-stone.is-black[data-x="2"][data-y="2"]').click();
      await crosses(page).first().waitFor();
      await shown(page).getByRole('tab', { name: 'Territory' }).click();
      await shown(page).getByRole('button', { name: 'Close Territory' }).click();
      await crosses(page).first().waitFor({ state: 'detached' });
      assert.deepEqual(errors, []);
    });

    test('Play: the territory waits until the game ends', async () => {
      const { page, errors } = await open({ 'n.bin.gz': 'stand-in' });
      await startEngine(page);
      await openApp(page, 'Play');
      await page.getByRole('button', { name: 'Start game' }).click();
      await openApp(page, 'Territory');
      await territory(page).getByText('Analysis waits until the game ends.').waitFor();
      assert.deepEqual(errors, []);
    });
  });
}
