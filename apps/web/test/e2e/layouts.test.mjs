// Layouts and device profiles in real browsers, with Playwright (build plan, Milestone 4, step 4): the preset editor,
// export and import, a new workspace taking the default preset, and the profile following the window's width and the
// player's widths. No engine is needed.
//
//   npm run e2e -w @stonemind/web                      # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/web   # as CI runs it
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as playwright from 'playwright';
import { serve } from '../../scripts/server.mjs';
import { Witness } from './witness.mjs';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);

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
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-layouts-'));
      const context = await playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 860 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      return { page, errors };
    };

    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.getByRole('button', { name: 'Apps', exact: true }).click();
      return page.locator('#bar-apps');
    };
    const openApp = async (page, app) => (await appsBar(page)).getByRole('button', { name: app, exact: true }).click();
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    /** The shown workspace's split as "side value", or "none" with one tile. */
    const splitOf = (page) => page.evaluate(() => {
      const d = document.querySelector('.desk-workspace:not([inert]) [role="separator"]:not([hidden])');
      return d ? `${d.getAttribute('aria-orientation')} ${d.getAttribute('aria-valuenow')}` : 'none';
    });
    const waitSplit = async (page, want) => {
      for (const end = Date.now() + 5000; (await splitOf(page)) !== want;) {
        assert.ok(Date.now() < end, `the split is ${want}, not ${await splitOf(page)}`);
        await page.waitForTimeout(50);
      }
    };
    const profileIs = (page, text) => page.waitForFunction((t) => document.querySelector('#layouts-profile')?.textContent === t, text);
    /** A file in storage, polled until `ok` says it has what the page shows (writes follow changes). */
    const savedFile = async (page, path, ok) => {
      for (const end = Date.now() + 5000; ;) {
        const data = await page.evaluate(async (p) => {
          try {
            let dir = await navigator.storage.getDirectory();
            const parts = p.split('/').filter(Boolean);
            const file = parts.pop();
            for (const part of parts) dir = await dir.getDirectoryHandle(part);
            return JSON.parse(await (await (await dir.getFileHandle(file)).getFile()).text());
          } catch {
            return null;
          }
        }, path);
        if (data && ok(data)) return data;
        assert.ok(Date.now() < end, `${path} is saved with the change`);
        await page.waitForTimeout(50);
      }
    };

    test('the preset editor: new, renamed, edited, made the default and deleted presets; export and import; a new workspace takes the default', async () => {
      const { page, errors } = await open();
      await openApp(page, 'Layouts');
      const app = page.locator('.layouts-app');
      const presets = () => app.locator('.lay-preset').allTextContents();
      const preview = app.locator('.lay-diagram');
      assert.equal(await app.getByRole('button', { name: 'Desktop' }).getAttribute('aria-pressed'), 'true', 'the profile now');
      assert.deepEqual(await presets(), ['Play (default)', 'Game below']);
      assert.deepEqual(await preview.getByRole('tab').allTextContents(), ['Goban', 'Game']);

      // A copy of Play, renamed.
      await app.getByRole('button', { name: 'New preset' }).click();
      assert.deepEqual(await presets(), ['Play (default)', 'Game below', 'Preset 1']);
      await app.getByLabel('Name').fill('Board above');
      await app.getByLabel('Name').press('Tab');
      await app.locator('.lay-preset', { hasText: 'Board above' }).waitFor();
      // The goban's tile takes the game panel as a tab: one tile.
      await preview.getByRole('tab', { name: 'Goban' }).click();
      await app.getByText('Tile Goban', { exact: true }).waitFor();
      await app.getByRole('button', { name: 'Add as a tab' }).click();
      assert.equal(await preview.getByRole('separator').count(), 0);
      assert.deepEqual(await preview.getByRole('tab').allTextContents(), ['Goban', 'Game']);
      // Then the game panel goes below it, and the split is moved by keyboard.
      await app.locator('[data-key="split-panel"]').selectOption('game');
      await app.getByRole('button', { name: 'Split below' }).click();
      const divider = preview.getByRole('separator');
      assert.equal(await divider.getAttribute('aria-orientation'), 'horizontal');
      await divider.focus();
      await page.keyboard.press('ArrowUp');
      assert.equal(await divider.getAttribute('aria-valuenow'), '48');
      await app.getByRole('button', { name: 'Make default' }).click();
      assert.deepEqual(await presets(), ['Play', 'Game below', 'Board above (default)']);
      // Deleting asks first.
      await app.locator('.lay-preset', { hasText: 'Game below' }).click();
      await app.getByRole('button', { name: 'Delete' }).click();
      await app.getByRole('button', { name: 'Keep it' }).click();
      assert.equal((await presets()).length, 3);
      await app.getByRole('button', { name: 'Delete' }).click();
      await app.locator('[data-key="delete-yes"]').click();
      assert.deepEqual(await presets(), ['Play', 'Board above (default)']);
      const playIn = (d) => d.presets.filter((p) => p.type === 'play');
      const file = await savedFile(page, '/settings/layouts-desktop.json', (d) => playIn(d).length === 2 && d.defaults.play === 'preset-1' && playIn(d)[1].layout.ratio === 0.48);
      assert.deepEqual(playIn(file).map((p) => p.name), ['Play', 'Board above']);
      assert.deepEqual(file.presets.filter((p) => p.type === 'review').map((p) => p.name), ['Review', 'Game below'], 'Review’s presets are kept');
      // Mobile: one tile, so no splits.
      await app.getByRole('button', { name: 'Mobile' }).click();
      assert.deepEqual(await presets(), ['Play (default)']);
      assert.equal(await app.getByRole('button', { name: 'Split right' }).count(), 0);
      await app.getByText('On Mobile one panel shows at a time').waitFor();

      // Export: every profile in one file.
      const [download] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'Export layouts' }).click()]);
      assert.equal(download.suggestedFilename(), 'StoneMind-layouts.json');
      const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
      assert.deepEqual(exported.profiles.map((p) => p.profile), ['mobile', 'tablet', 'desktop']);
      // Import, changed: it asks first, then replaces the presets.
      const desktop = exported.profiles.find((p) => p.profile === 'desktop');
      desktop.presets.find((p) => p.id === 'preset-1').name = 'Imported';
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), app.getByRole('button', { name: 'Import layouts…' }).click()]);
      await chooser.setFiles({ name: 'layouts.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
      await app.getByText('Replace the presets of Mobile, Tablet, Desktop with the file’s?').waitFor();
      await app.getByRole('button', { name: 'Replace them' }).click();
      await app.getByText('Imported the presets of Mobile, Tablet, Desktop.').waitFor();
      await app.getByRole('button', { name: 'Desktop' }).click();
      assert.deepEqual(await presets(), ['Play', 'Imported (default)']);
      await page.getByRole('button', { name: 'Close Layouts' }).click();

      // A new Play workspace takes the default, and the Layouts bar lists the presets.
      await openApp(page, 'Play');
      await waitSplit(page, 'horizontal 48');
      assert.deepEqual(await shown(page).getByRole('tab').allTextContents(), ['Goban', 'Game']);
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts' }).click();
      const bar = page.locator('#bar-layouts');
      assert.equal(await bar.getByRole('button', { name: 'Imported' }).getAttribute('aria-pressed'), 'true');
      await bar.getByRole('button', { name: 'Play', exact: true }).click();
      await waitSplit(page, 'vertical 66');
      assert.deepEqual(errors, []);
    });

    test('the profile follows the width and the player’s widths: each workspace keeps its layout in each profile, after a reload too', async () => {
      const { page, errors } = await open();
      await openApp(page, 'Play');
      await waitSplit(page, 'vertical 66');
      await shown(page).getByRole('separator').focus();
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
      await waitSplit(page, 'vertical 56');
      // Tablet: its preset. Mobile: one tile, its tabs. Desktop again: the split as it was left.
      await page.setViewportSize({ width: 1000, height: 860 });
      await profileIs(page, 'Tablet profile');
      await waitSplit(page, 'vertical 60');
      await page.setViewportSize({ width: 600, height: 860 });
      await profileIs(page, 'Mobile profile');
      await waitSplit(page, 'none');
      assert.deepEqual(await shown(page).getByRole('tab').allTextContents(), ['Goban', 'Game']);
      await page.setViewportSize({ width: 1280, height: 860 });
      await profileIs(page, 'Desktop profile');
      await waitSplit(page, 'vertical 56');

      // Desktop from 1400 pixels: this window is a tablet's, and the workspace takes its Tablet layout.
      await page.getByRole('button', { name: 'StoneMind menu' }).click();
      await page.getByRole('menuitem', { name: 'Settings…' }).click();
      const settings = page.locator('.sheet[data-app="settings"]');
      await settings.getByLabel('Desktop from').fill('700');
      await settings.getByLabel('Desktop from').press('Tab');
      await settings.getByText('Tablet starts at a smaller width than Desktop.').waitFor();
      await settings.getByLabel('Desktop from').fill('1400');
      await settings.getByLabel('Desktop from').press('Tab');
      await profileIs(page, 'Tablet profile');
      await settings.getByText('This window is 1280 pixels wide: Tablet profile.').waitFor();
      await page.getByRole('button', { name: 'Close Settings' }).click();
      await waitSplit(page, 'vertical 60');
      await savedFile(page, '/settings/workspaces.json', (d) => d.workspaces[0]?.profile === 'tablet' && d.workspaces[0].layouts.desktop.layout.ratio < 0.6);

      // After a reload: the widths, the profile, and both layouts.
      await page.reload();
      await profileIs(page, 'Tablet profile');
      await shown(page).waitFor();
      await waitSplit(page, 'vertical 60');
      await page.getByRole('button', { name: 'StoneMind menu' }).click();
      await page.getByRole('menuitem', { name: 'Settings…' }).click();
      assert.equal(await settings.getByLabel('Desktop from').inputValue(), '1400');
      await settings.getByRole('button', { name: 'Use the standard widths' }).click();
      await profileIs(page, 'Desktop profile');
      await page.getByRole('button', { name: 'Close Settings' }).click();
      await waitSplit(page, 'vertical 56');
      assert.deepEqual(errors, []);
    });
  });
}
