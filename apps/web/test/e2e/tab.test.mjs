// A panel in a tab of its own, in real browsers, with Playwright (build plan, Milestone 5, step 8): two pages in one
// browser context, the app's and the panel's. The node shown followed both ways; an edit in each followed in the other;
// a note in the panel's place; the panel back when its tab closes, and brought back from the note, its tab closing.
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

// A 9×9 game: Black C7, White G3, Black C3.
const GAME = '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[Lee]PW[Cho]KM[6.5];B[cc];W[gg];B[cg])';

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
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-tab-'));
      const context = await playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      const errors = [];
      context.on('page', (p) => p.on('pageerror', (e) => errors.push(e)));
      const page = await context.newPage();
      await page.goto(url);
      await page.evaluate(async (all) => {
        const root = await navigator.storage.getDirectory();
        for (const [file, text] of Object.entries(all)) {
          const w = await (await root.getFileHandle(file, { create: true })).createWritable();
          await w.write(text);
          await w.close();
        }
      }, files);
      return { context, page, errors };
    };
    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      return page.locator('#bar-apps');
    };
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    const review = (page) => shown(page).locator('.review');
    const moveIs = (page, text) => review(page).locator('.review-move', { hasText: new RegExp(`^${text}$`) }).waitFor();
    /** The move a game tree shows, by its name. */
    const treeShows = (where, move) => where.locator(`[role="option"][aria-selected="true"][aria-label="${move}"]`).waitFor();
    /** Opens a panel of the shown workspace in a new tab, from its Move menu, and gives the tab's page. */
    const openInTab = async (context, page, panel) => {
      const [tab] = await Promise.all([
        context.waitForEvent('page'),
        (async () => {
          await shown(page).getByRole('button', { name: `Move ${panel}` }).click();
          await shown(page).getByRole('menuitem', { name: 'Open in a new tab' }).click();
        })(),
      ]);
      await tab.waitForLoadState();
      return tab;
    };

    test('a panel in a tab of its own: the move shown and edits followed both ways; back when its tab closes, or brought back', async () => {
      const { context, page, errors } = await open({ 'game.sgf': GAME });
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      await files.getByRole('button', { name: 'File game.sgf', exact: true }).click();
      await files.getByRole('button', { name: 'Open in Review' }).click();
      await moveIs(page, 'The start');
      await (await appsBar(page)).getByRole('button', { name: 'Game tree' }).click();
      await shown(page).getByRole('tab', { name: 'Game tree', selected: true }).waitFor();

      // The game tree in a tab of its own: a note takes its place in the workspace.
      const treeTab = await openInTab(context, page, 'Game tree');
      await shown(page).getByText('Game tree is open in a tab of its own.').waitFor();
      assert.equal(await shown(page).locator('sm-game-tree').count(), 0);
      const tree = treeTab.getByRole('listbox', { name: 'Game tree' });
      await treeShows(tree, 'The start');
      assert.match(await treeTab.title(), /^Game tree · .+ · StoneMind$/);

      // The move shown, from the app's tab and from the panel's. Each page is brought to the front to be used, as a
      // player would: Chromium slows a tab behind another.
      await page.bringToFront();
      await review(page).getByRole('button', { name: 'Forward one move' }).click();
      await review(page).getByRole('button', { name: 'Forward one move' }).click();
      await treeShows(tree, 'Move 2, White G3');
      await treeTab.bringToFront();
      await tree.getByRole('option', { name: 'Move 1, Black C7' }).click();
      await moveIs(page, 'Move 1: Black C7');
      await page.bringToFront();

      // A move played in the app's tab (on the centre, E5) joins the panel's tree, shown.
      await shown(page).locator('.sm-goban-board').click();
      await moveIs(page, 'Move 2: White E5');
      await treeShows(tree, 'Move 2, White E5');

      // Notes in a tab of their own: a note written there is the workspace's, and the tree's.
      await (await appsBar(page)).getByRole('button', { name: 'Notes' }).click();
      const notesTab = await openInTab(context, page, 'Notes');
      await shown(page).getByText('Notes is open in a tab of its own.').waitFor();
      await notesTab.bringToFront();
      const notes = notesTab.locator('.notes-panel');
      await notes.getByText('Move 2, White E5').waitFor();
      await notes.getByRole('button', { name: 'Edit' }).click();
      await notes.getByRole('textbox', { name: 'Notes' }).fill('Good shape');
      await notes.getByRole('button', { name: 'Read' }).click();
      await page.bringToFront();
      await review(page).locator('.review-comment', { hasText: /^Good shape$/ }).waitFor();
      await review(page).getByText('Changes not saved to the file.').waitFor();
      await tree.getByRole('option', { name: 'Move 2, White E5, with a comment' }).waitFor();

      // Brought back from its note: the notes' tab closes itself, and the panel is back with the note.
      await Promise.all([notesTab.waitForEvent('close'), shown(page).getByRole('button', { name: 'Bring Notes back here' }).click()]);
      await shown(page).locator('.notes-read', { hasText: /^Good shape$/ }).waitFor();

      // The tree's tab closed: the tree is back in the workspace, on the move shown.
      await treeTab.close();
      await treeShows(shown(page).getByRole('listbox', { name: 'Game tree' }), 'Move 2, White E5, with a comment');
      assert.equal(await shown(page).getByText('is open in a tab of its own').count(), 0);
      assert.deepEqual(errors, []);
    });
  });
}
