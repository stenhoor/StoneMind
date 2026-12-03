// The optional panels in real browsers, with Playwright (build plan, Milestone 5, step 3): added to the workspace shown
// from the Apps bar, in Play and in Review; closed by their tile's button or Delete on their tab; kept after a reload;
// and named by a preset made in the Layouts app. What each panel shows is tested in its own file. No engine is needed.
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
const PANELS = ['Game tree', 'Analysis', 'Notes', 'Territory'];

let server;
let url;
before(async () => ({ server, url } = await serve()));
after(() => server?.close());

for (const name of BROWSERS) {
  describe(name, () => {
    // A persistent profile, as a player's is (WebKit has no OPFS in an ephemeral one), closed and removed after each test.
    const opened = [];
    // What a failing test's browsers saw, printed before they close (witness.mjs).
    const witness = new Witness();
    afterEach((t) => witness.report(t));
    afterEach(() => Promise.all(opened.splice(0).map(async ({ context, profile }) => {
      await context.close().catch(() => {});
      rmSync(profile, { recursive: true, force: true });
    })));

    const open = async () => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-panels-'));
      const context = await playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      return { page, errors };
    };
    /** The saved workspaces, polled until `ok` says they have what the page shows (saves follow changes). */
    const savedDesk = async (page, ok) => {
      for (const end = Date.now() + 5000; ;) {
        const desk = await page.evaluate(async () => {
          try {
            const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('settings');
            return JSON.parse(await (await (await dir.getFileHandle('workspaces.json')).getFile()).text());
          } catch {
            return null;
          }
        });
        if (desk && ok(desk)) return desk;
        assert.ok(Date.now() < end, 'the workspaces are saved with the change');
        await page.waitForTimeout(50);
      }
    };
    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      return page.locator('#bar-apps');
    };
    const openApp = async (page, app) => (await appsBar(page)).getByRole('button', { name: app, exact: true }).click();
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    /** The shown workspace's tabs, tile by tile. */
    const tabs = (page) => shown(page).locator('.sm-tile').evaluateAll((ts) => ts.map((t) => [...t.querySelectorAll('[role="tab"]')].map((b) => b.textContent)));
    const panelsOf = (desk) => desk.workspaces.map((w) => JSON.stringify(w.workspace.layout).match(/"panels":\[[^\]]*\]/g).join(' '));

    test('added from the Apps bar to Play and Review, closed by button or Delete, kept after a reload; a preset that names one', async () => {
      const { page, errors } = await open();

      // With no workspace, the panels' tiles say why they can't be used.
      const bar = await appsBar(page);
      const tree = bar.getByRole('button', { name: 'Game tree' });
      assert.equal(await tree.getAttribute('aria-disabled'), 'true');
      assert.equal(await page.evaluate(() => document.getElementById(document.querySelector('[data-panel="tree"]').getAttribute('aria-describedby')).textContent),
        'Panels join the workspace shown, and none is open: open Play, Review or Problems first.');
      await tree.click({ force: true });
      assert.equal(await page.locator('.desk-workspace').count(), 0);

      // Play: each gets a tile of its own, below the one used last (never the goban's), and takes the focus (step 5b).
      await openApp(page, 'Play');
      // The Apps bar's panel tiles are enabled once the workspace opens: waited for, as the bar updates after it.
      await (await appsBar(page)).locator('[data-panel="notes"]:not([aria-disabled])').waitFor();
      await page.locator('#apps-panels-note').waitFor({ state: 'hidden' });
      for (const p of PANELS) {
        await openApp(page, p);
        assert.equal(await page.locator('#bar-apps').isHidden(), true, 'the workspace takes the screen');
        await shown(page).getByRole('tab', { name: p, selected: true }).waitFor();
        assert.equal(await page.evaluate(() => document.activeElement.textContent), p);
      }
      assert.deepEqual(await tabs(page), [['Goban'], ['Game'], ...PANELS.map((p) => [p])]);
      await shown(page).getByText('Start a game: its territory is shown when it ends.').waitFor();
      // In Play the game tree follows the game only (step 4).
      await shown(page).getByRole('tab', { name: 'Game tree' }).click();
      await shown(page).getByText('It follows the game. To move through it, save it to Files and open it in Review.').waitFor();
      // Before a game there is no tree to show; when there is, it is read-only.
      const playTree = shown(page).locator('sm-game-tree');
      assert.equal(await playTree.isHidden(), true);
      assert.equal(await playTree.getAttribute('aria-readonly'), 'true');
      // Notes (step 5) wait for a game: starting one replaces what the session holds.
      await shown(page).getByRole('tab', { name: 'Notes' }).click();
      await shown(page).getByText('Start a game to write notes on its moves.').waitFor();
      // One already there is shown again.
      await shown(page).getByRole('tab', { name: 'Game', exact: true }).click();
      await openApp(page, 'Game tree');
      await shown(page).getByRole('tab', { name: 'Game tree', selected: true }).waitFor();
      assert.deepEqual(await tabs(page), [['Goban'], ['Game'], ...PANELS.map((p) => [p])]);

      // Closed by the tile's button and by Delete; the goban and the game panel can't be.
      await shown(page).getByRole('tab', { name: 'Territory' }).click();
      await shown(page).getByRole('button', { name: 'Close Territory' }).click();
      await shown(page).getByRole('tab', { name: 'Analysis' }).click();
      await page.keyboard.press('Delete');
      assert.deepEqual(await tabs(page), [['Goban'], ['Game'], ['Game tree'], ['Notes']]);
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role')), 'tab', 'a tab keeps the focus');
      for (const kept of ['Goban', 'Game']) {
        await shown(page).getByRole('tab', { name: kept, exact: true }).click();
        assert.equal(await shown(page).getByRole('button', { name: `Close ${kept}`, exact: true }).count(), 0);
        await page.keyboard.press('Delete');
      }
      assert.deepEqual(await tabs(page), [['Goban'], ['Game'], ['Game tree'], ['Notes']]);

      // Review, from the Apps bar, takes them too; with the board focused, the panel still goes beside it.
      await openApp(page, 'Review');
      await shown(page).locator('.review').waitFor({ state: 'attached' });
      await shown(page).locator('.sm-goban-board').focus();
      await openApp(page, 'Notes');
      await shown(page).getByRole('tab', { name: 'Notes', selected: true }).waitFor();
      assert.deepEqual(await tabs(page), [['Goban'], ['Game'], ['Notes']]);
      assert.equal(await shown(page).locator('.sm-goban-board').isVisible(), true, 'the board stays in view');

      // After a reload, each workspace has the panels it had.
      await savedDesk(page, (d) => d.workspaces.length === 2 && panelsOf(d)[0].includes('"notes"') && panelsOf(d)[1].includes('"notes"'));
      await page.reload();
      await shown(page).locator('.review').waitFor({ state: 'attached' });
      assert.deepEqual((await tabs(page)).flat().sort(), ['Game', 'Goban', 'Notes']);
      await page.keyboard.press('1');
      assert.deepEqual(await tabs(page), [['Goban'], ['Game'], ['Game tree'], ['Notes']]);

      // Save as preset, on the Layouts bar: the arrangement becomes a preset, which the workspace follows.
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts', exact: true }).click();
      const layoutsBar = page.locator('#bar-layouts');
      await layoutsBar.getByRole('button', { name: 'Save as preset' }).click();
      await layoutsBar.getByText('Saved as “Preset 1”. The Layouts app can rename it.').waitFor();
      assert.equal(await layoutsBar.getByRole('button', { name: 'Preset 1' }).getAttribute('aria-pressed'), 'true');
      const saved = await page.evaluate(async () => {
        const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('settings');
        const set = JSON.parse(await (await (await dir.getFileHandle('layouts-desktop.json')).getFile()).text());
        return set.presets.find((p) => p.name === 'Preset 1');
      });
      assert.deepEqual(saved && JSON.stringify(saved.layout).match(/"panels":\[[^\]]*\]/g), ['"panels":["goban"]', '"panels":["game"]', '"panels":["tree"]', '"panels":["notes"]']);
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts', exact: true }).click();

      // A preset that names a panel: Review's, with Notes as a tab of the game panel's tile (the player may group them);
      // a new workspace has it.
      await openApp(page, 'Layouts');
      const app = page.locator('.layouts-app');
      await app.getByRole('button', { name: 'Review', exact: true }).click();
      await app.locator('.lay-preset', { hasText: 'Review (default)' }).waitFor();
      await app.locator('.lay-diagram').getByRole('tab', { name: 'Game', exact: true }).click();
      await app.getByText('Tile Game', { exact: true }).waitFor();
      await app.locator('[data-key="tab-panel"]').selectOption('notes');
      await app.getByRole('button', { name: 'Add as a tab' }).click();
      assert.deepEqual(await app.locator('.lay-diagram').getByRole('tab').allTextContents(), ['Goban', 'Game', 'Notes']);
      await openApp(page, 'Review');
      await shown(page).locator('.review').waitFor({ state: 'attached' });
      assert.deepEqual(await tabs(page), [['Goban'], ['Game', 'Notes']]);
      assert.deepEqual(errors, []);
    });
  });
}
