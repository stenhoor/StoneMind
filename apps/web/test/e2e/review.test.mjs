// Review in real browsers, with Playwright (build plan, Milestone 5, step 2): a game from Files opened in a Review
// workspace, moved through by the player's keys and the game panel's buttons, a move added as a variation, saved to its
// file, and restored after a reload; the games to choose from on the Apps bar; closing with changes not saved; a key
// changed in Settings. No engine is needed.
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

// A 9×9 game: Black C7, White G3, then Black C3 (with a comment) or, as a variation, Black G7.
const GAME = '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[Lee]PW[Cho]KM[6.5];B[cc];W[gg](;B[cg]C[A comment])(;B[gc]))';
const PROBLEM = '(;GM[1]SZ[9]AB[ab][bb]AW[ac][bc]C[Black to live];B[aa])';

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

    /** The app in a new profile, with these files at the top of its storage. */
    const open = async (files) => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-review-'));
      const context = await playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      const page = await context.newPage();
      const errors = [];
      // Playwright counts every error WebKit logs from a script as a page error, even one the script catches. WebKit
      // logs "Cannot load blob … due to access control checks" when a stored file is read while it is being written;
      // the app catches that and works the file out on its next look (Files' `refresh`, Review's list of games), so it
      // isn't one of the page's errors. Playwright splits the text at its first colon, so the whole of it is the
      // stack's first line.
      page.on('pageerror', (e) => {
        if (!(name === 'webkit' && /^Cannot load blob:\S+ due to access control checks\.$/.test(e.stack?.split('\n')[0] ?? ''))) errors.push(e);
      });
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
    const readFile = (page, file) => page.evaluate(async (f) => (await (await (await navigator.storage.getDirectory()).getFileHandle(f)).getFile()).text(), file);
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
        assert.ok(Date.now() < end, 'the workspace is saved with the change');
        await page.waitForTimeout(50);
      }
    };
    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      return page.locator('#bar-apps');
    };
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    const panel = (page) => shown(page).locator('.review');
    const moveText = (page) => panel(page).locator('.review-move');
    const moveIs = (page, text) => panel(page).locator('.review-move', { hasText: new RegExp(`^${text}$`) }).waitFor();
    const board = (page) => shown(page).locator('.sm-goban-board');
    const stone = (page, colour, x, y) => shown(page).locator(`.sm-goban-stone.is-${colour}[data-x="${x}"][data-y="${y}"]:not(.is-ghost)`);

    test('from Files: moved through by keys and buttons, a move added as a variation, saved, and restored after a reload', async () => {
      const { page, errors } = await open({ 'final.sgf': GAME });
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      await files.getByRole('button', { name: 'File final.sgf', exact: true }).click();
      await files.getByRole('button', { name: 'Open in Review' }).click();
      await panel(page).getByRole('heading', { name: 'Lee vs Cho' }).waitFor();
      assert.equal(await page.locator('.sheet').count(), 0, 'Files closes');
      await moveIs(page, 'The start');

      // The player's keys, with the board focused: Shift and the arrows, Home and End.
      await board(page).focus();
      await page.keyboard.press('Shift+ArrowRight');
      await moveIs(page, 'Move 1: Black C7');
      await stone(page, 'black', 2, 2).waitFor();
      await page.keyboard.press('Shift+ArrowRight');
      await page.keyboard.press('Shift+ArrowRight');
      await moveIs(page, 'Move 3: Black C3');
      assert.equal(await panel(page).locator('.review-comment').textContent(), 'A comment');
      assert.equal(await panel(page).locator('.review-node .review-note').first().textContent(), 'Variation 1 of 2');
      await page.keyboard.press('Shift+ArrowDown');
      await moveIs(page, 'Move 3: Black G7');
      assert.equal(await panel(page).locator('.review-comment').isHidden(), true);
      await page.keyboard.press('Home');
      await moveIs(page, 'The start');
      await page.keyboard.press('End');
      await moveIs(page, 'Move 3: Black C3');
      // The arrows alone are the board's: the first puts its cursor on the centre, and the game doesn't move.
      await page.keyboard.press('ArrowLeft');
      assert.equal(await moveText(page).textContent(), 'Move 3: Black C3');
      // The buttons, which name their keys.
      const back = panel(page).getByRole('button', { name: 'Back one move' });
      assert.equal(await back.getAttribute('aria-keyshortcuts'), 'Shift+ArrowLeft');
      await back.click();
      await moveIs(page, 'Move 2: White G3');
      assert.equal(await panel(page).getByRole('button', { name: 'Next variation' }).isDisabled(), true);

      // A move by keyboard at the cursor, still on the centre: a third way on from move 2, shown, and not yet saved.
      await board(page).focus();
      await page.keyboard.press('Enter');
      await moveIs(page, 'Move 3: Black E5');
      await panel(page).getByText('Variation 3 of 3').waitFor();
      await panel(page).getByText('Changes not saved to the file.').waitFor();

      // Saved to its file, the other moves and the comment kept.
      await panel(page).getByRole('button', { name: 'Save' }).click();
      await panel(page).getByText('Saved to final.sgf in Files.').waitFor();
      assert.equal(await panel(page).getByRole('button', { name: 'Save' }).isDisabled(), true);
      assert.equal(await readFile(page, 'final.sgf'), '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[Lee]PW[Cho]KM[6.5]\n;B[cc]\n;W[gg]\n(;B[cg]C[A comment])\n(;B[gc])\n(;B[ee]))\n');

      // After a reload: the workspace, its game and the move shown.
      await savedDesk(page, (d) => d.workspaces[0]?.data?.session?.route?.join() === '0,0,2' && d.workspaces[0].data.session.edited === false);
      await page.reload();
      await panel(page).getByRole('heading', { name: 'Lee vs Cho' }).waitFor();
      await moveIs(page, 'Move 3: Black E5');
      await panel(page).getByText('From final.sgf in Files.').waitFor();

      // The game tree (step 4): the moves, the one shown ringed; a click or a key shows a move.
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      await page.locator('#bar-apps').getByRole('button', { name: 'Game tree' }).click();
      const tree = shown(page).getByRole('listbox', { name: 'Game tree' });
      const shownInTree = () => tree.evaluate((t) => document.getElementById(t.getAttribute('aria-activedescendant'))?.getAttribute('aria-label'));
      assert.deepEqual(await tree.getByRole('option').evaluateAll((os) => os.map((o) => o.getAttribute('aria-label'))),
        ['The start', 'Move 1, Black C7', 'Move 2, White G3', 'Move 3, Black C3, with a comment', 'Move 3, Black G7', 'Move 3, Black E5']);
      assert.equal(await shownInTree(), 'Move 3, Black E5');
      await tree.getByRole('option', { name: 'Move 1, Black C7' }).click();
      await stone(page, 'white', 6, 6).waitFor({ state: 'detached' });
      assert.equal(await shownInTree(), 'Move 1, Black C7');
      await tree.focus();
      for (const [key, want] of [['ArrowRight', 'Move 2, White G3'], ['ArrowRight', 'Move 3, Black C3, with a comment'], ['ArrowDown', 'Move 3, Black G7']]) {
        await page.keyboard.press(key);
        assert.equal(await shownInTree(), want, key);
      }
      // The player's keys work from the tree too.
      await page.keyboard.press('Shift+ArrowLeft');
      await page.waitForFunction(() => document.querySelector('.desk-workspace:not([inert]) [role="option"][aria-selected="true"]')?.getAttribute('aria-label') === 'Move 2, White G3');
      // A new move joins the tree, ringed.
      await board(page).focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelectorAll('.desk-workspace:not([inert]) [role="option"]').length === 7);
      assert.equal(await shownInTree(), 'Move 3, Black F5');

      // Notes (step 5): the comment of the move shown, read as Markdown, written with the toolbar, and saved with Save.
      // Added with the board focused: a tile of its own, so the board stays in view (step 5b).
      await board(page).focus();
      await (await appsBar(page)).getByRole('button', { name: 'Notes' }).click();
      const notes = shown(page).locator('.notes-panel');
      await notes.getByText('Move 3, Black F5').waitFor();
      await notes.getByText('No notes on this move.').waitFor();
      await board(page).focus();
      // From F5, the last of move 3's four ways, back to the first, C3.
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowUp');
      await notes.getByText('Move 3, Black C3').waitFor();
      assert.equal(await notes.locator('.notes-read').textContent(), 'A comment');
      await notes.getByRole('button', { name: 'Edit' }).click();
      const text = notes.getByRole('textbox', { name: 'Notes' });
      assert.equal(await text.evaluate((t) => t === document.activeElement && t.value), 'A comment');
      await page.keyboard.press('End');
      await page.keyboard.type(' at ');
      await notes.getByRole('button', { name: 'Insert C3' }).click();
      await page.keyboard.press('Enter');
      await page.keyboard.type('Plan');
      await notes.getByRole('button', { name: 'Heading' }).click();
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      await page.keyboard.type('Then D4');
      await notes.getByRole('button', { name: 'List' }).click();
      await page.keyboard.type(' ');
      await notes.getByRole('button', { name: 'Bold' }).click();
      await page.keyboard.type('key');
      assert.equal(await text.inputValue(), 'A comment at C3\n## Plan\n- Then D4 **key**');
      await notes.getByRole('button', { name: 'Read' }).click();
      const read = notes.locator('.notes-read');
      assert.deepEqual(await read.evaluate((r) => [...r.children].map((c) => [c.localName, c.textContent])),
        [['p', 'A comment at C3'], ['h4', 'Plan'], ['ul', 'Then D4 key']]);
      assert.equal(await read.locator('li strong').textContent(), 'key');

      // A chip marks its point on the board; pressed again, or another move shown, the mark goes.
      const d4 = read.getByRole('button', { name: 'D4' });
      const mark = shown(page).locator('.sm-goban-mark.is-circle[data-x="3"][data-y="5"]');
      await d4.click();
      await mark.waitFor();
      assert.equal(await d4.getAttribute('aria-pressed'), 'true');
      await d4.click();
      await mark.waitFor({ state: 'detached' });
      assert.equal(await d4.getAttribute('aria-pressed'), 'false');
      await d4.click();
      await mark.waitFor();
      await board(page).focus();
      await page.keyboard.press('Shift+ArrowLeft');
      await notes.getByText('Move 2, White G3').waitFor();
      await mark.waitFor({ state: 'detached' });

      await shown(page).getByRole('tab', { name: 'Game', exact: true }).click();
      await panel(page).getByRole('button', { name: 'Save' }).click();
      await panel(page).getByText('Saved to final.sgf in Files.').waitFor();
      assert.match(await readFile(page, 'final.sgf'), /;B\[cg\]C\[A comment at C3\n## Plan\n- Then D4 \*\*key\*\*\]/);
      assert.deepEqual(errors, []);
    });

    test('from the Apps bar: Files’ games to choose from; changes kept across a reload and closing asks; a key changed in Settings', async () => {
      const { page, errors } = await open({ 'final.sgf': GAME, 'corner.sgf': PROBLEM });
      await (await appsBar(page)).getByRole('button', { name: 'Review' }).click();
      const games = panel(page).locator('.review-game');
      await games.first().waitFor();
      assert.deepEqual(await games.allTextContents(), ['final.sgfLee vs Cho'], 'games only, not problems');
      await games.first().click();
      await moveIs(page, 'The start');

      // Forward is J, in Settings.
      await page.getByRole('button', { name: 'StoneMind menu' }).click();
      await page.getByRole('menuitem', { name: 'Settings…' }).click();
      const settings = page.locator('.sheet[data-app="settings"]');
      await settings.getByRole('button', { name: 'Change the key for Forward one move' }).click();
      await page.keyboard.press('End');
      await settings.getByText('End is already End of the line.').waitFor();
      await page.keyboard.press('j');
      assert.equal(await settings.locator('.settings-keys-row', { hasText: 'Forward one move' }).locator('kbd').textContent(), 'J');
      await page.getByRole('button', { name: 'Close Settings' }).click();
      await panel(page).getByRole('heading').click();
      await page.keyboard.press('j');
      await moveIs(page, 'Move 1: Black C7');
      await page.keyboard.press('Shift+ArrowRight');
      assert.equal(await moveText(page).textContent(), 'Move 1: Black C7', 'its old key no longer');

      // A move, not saved: kept across a reload.
      await board(page).focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await moveIs(page, 'Move 2: White E5');
      await savedDesk(page, (d) => d.workspaces[0]?.data?.session?.edited === true && d.workspaces[0].data.session.route.join() === '0,1');
      await page.reload();
      await moveIs(page, 'Move 2: White E5');
      await panel(page).getByText('Changes not saved to the file.').waitFor();
      assert.equal(await panel(page).getByRole('button', { name: 'Back one move' }).getAttribute('aria-keyshortcuts'), 'Shift+ArrowLeft');
      assert.equal(await panel(page).getByRole('button', { name: 'Forward one move' }).getAttribute('aria-keyshortcuts'), 'J', 'the keys kept too');

      // Closing asks first.
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Workspaces' }).click();
      const bar = page.locator('#bar-workspaces');
      await bar.getByRole('button', { name: 'Close workspace 1, Lee vs Cho' }).click();
      await bar.getByText('Close 1, Lee vs Cho? Its changes not saved to the file are lost.').waitFor();
      await bar.getByRole('button', { name: 'Keep it' }).click();
      assert.equal(await page.locator('.desk-workspace').count(), 1);
      assert.deepEqual(errors, []);
    });
  });
}
