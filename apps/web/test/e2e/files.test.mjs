// The Files app in real browsers, with Playwright (build plan, Milestone 1, step 4).
//
//   npm run e2e -w @stonemind/web                      # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/web   # as CI runs it
import { after, afterEach, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import * as playwright from 'playwright';
import { serve } from '../../scripts/server.mjs';
import { Witness } from './witness.mjs';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);

// Small stand-ins for each kind of file.
const NET = 'kata1-b18c384nbt-s9996604416-d4316597426';
const dir = mkdtempSync(join(tmpdir(), 'stonemind-files-'));
const file = (name, data) => {
  writeFileSync(join(dir, name), data);
  return join(dir, name);
};
const weights = file(`${NET}.bin.gz`, gzipSync(Buffer.concat([Buffer.from(`${NET}\n15\n`), Buffer.alloc(300_000, 7)])));
const game = file('final.sgf', '(;GM[1]SZ[19]PB[Lee]PW[Cho]RE[B+R];B[pd];W[dp])');
const big = file('long.sgf', `(;GM[1]SZ[19]PB[A]PW[B]C[${'x'.repeat(5000)}])`);
const problem = file('corner.sgf', '(;GM[1]SZ[19]AB[pd][qc]AW[qd][rd]C[Black to live];B[rc])');
// The SGF kit's sample files, for the game columns and the inspector, and a game whose rules StoneMind doesn't know.
const samples = (name) => join(new URL('../../../../packages/sgf/test/fixtures/', import.meta.url).pathname, name);
const ogs = samples('ogs-japanese-60000006.sgf');
const kgs = samples('kgs.sgf');
const fox = samples('fox-1.sgf');
const moon = file('moon.sgf', '(;GM[1]SZ[9]PB[Ann]PW[Bo]RU[Moon rules]KM[abc];B[ee];W[cc])');
const config = file('gtp.cfg', '# KataGo\nlogDir = gtp_logs\nmaxVisits = 500\nnumSearchThreads = 6\n');
const notes = file('notes.txt', 'hello');
// The tiny stand-in for KataGo's human network (test/fixtures/make-tiny-human.mjs).
const tinyHuman = new URL('../fixtures/tiny-humanv0.txt.gz', import.meta.url).pathname;

let server;
let url;
before(async () => ({ server, url } = await serve()));
after(() => {
  server?.close();
  rmSync(dir, { recursive: true, force: true });
});

for (const name of BROWSERS) {
  describe(name, () => {
    // Each test gets a fresh, persistent profile, as a player's is. Playwright's default contexts are ephemeral, and
    // WebKit (like Safari in a private window) has no OPFS in an ephemeral one (microsoft/playwright#18235).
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
    const newContext = (options = {}) => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      // A short window: the list must still reach every row (it once clipped them below about 560px, and CI's fonts,
      // taller than the fallback ones, showed it first).
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-web-'));
      return playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 560 }, ...options, ...(executablePath ? { executablePath } : {}) }).then(async (context) => {
        opened.push({ context: await witness.watch(context), profile });
        return context;
      });
    };

    const openFiles = async (context, before) => {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      if (before) await page.evaluate(before);
      // The Apps bar shows at startup.
      await page.locator('#bar-apps').getByRole('button', { name: 'Files' }).click();
      await page.getByRole('toolbar', { name: 'Files' }).waitFor();
      return { page, errors };
    };
    const sheet = (page) => page.locator('.sheet[data-app="files"]');
    const importFiles = async (page, paths) => {
      const chooser = page.waitForEvent('filechooser');
      await sheet(page).getByRole('button', { name: 'Import…' }).click();
      await (await chooser).setFiles(paths);
    };
    const row = (page, label) => sheet(page).getByRole('button', { name: label, exact: true });
    const filters = (page) => sheet(page).getByRole('group', { name: 'Filters' });
    const filter = (page, plural) => filters(page).getByRole('button', { name: new RegExp(`^${plural}, \\d+ here$`) });
    const count = async (page, plural) => Number((await filter(page, plural).getAttribute('aria-label')).split(', ')[1].split(' ')[0]);
    const names = (page) => sheet(page).locator('tbody .files-name').allTextContents();
    const status = (page) => sheet(page).getByRole('status').first();
    const trail = (page) => sheet(page).getByRole('navigation', { name: 'Breadcrumb' });
    const here = (page) => trail(page).locator('[aria-current="location"]');

    test('folders hold files and always show; filters narrow the files, any number at once', async () => {
      const context = await newContext();
      // An earlier version made empty folders named after the kinds; they are removed. One with a file in it stays.
      const { page, errors } = await openFiles(context, async () => {
        const root = await navigator.storage.getDirectory();
        for (const d of ['games', 'problems', 'weights', 'configs']) await root.getDirectoryHandle(d, { create: true });
        const w = await (await (await root.getDirectoryHandle('games')).getFileHandle('kept.sgf', { create: true })).createWritable();
        await w.write('(;GM[1]PB[a]PW[b])');
        await w.close();
      });
      // The breadcrumb trail starts at This browser; there is no folder list in the sidebar.
      assert.equal(await trail(page).locator('[aria-current="location"]').textContent(), 'This browser');
      assert.equal(await sheet(page).getByRole('navigation', { name: 'Folders' }).count(), 0);
      await row(page, 'Folder games').waitFor();
      for (const gone of ['problems', 'weights', 'configs']) assert.equal(await row(page, `Folder ${gone}`).count(), 0, gone);

      // A folder of the player's own, then files of every kind beside it.
      await sheet(page).getByRole('button', { name: 'New folder…' }).click();
      await page.getByRole('dialog').getByLabel('Name').fill('test');
      await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
      await row(page, 'Folder test').waitFor();
      await importFiles(page, [game, problem, weights, config]);
      await status(page).getByText(/Imported gtp\.cfg/).waitFor();
      assert.deepEqual(await names(page), ['📁︎ games', '📁︎ test', 'corner.sgf', 'final.sgf', 'gtp.cfg', `${NET}.bin.gz`]);

      // Weights on: only the network among the files; the folders still show.
      await filter(page, 'Weights').click();
      assert.equal(await filter(page, 'Weights').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(await names(page), ['📁︎ games', '📁︎ test', `${NET}.bin.gz`]);
      // Games and Problems on too: three kinds at once.
      await filter(page, 'Games').click();
      await filter(page, 'Problems').click();
      assert.deepEqual(await names(page), ['📁︎ games', '📁︎ test', 'corner.sgf', 'final.sgf', `${NET}.bin.gz`]);
      // Weights off again.
      await filter(page, 'Weights').click();
      assert.deepEqual(await names(page), ['📁︎ games', '📁︎ test', 'corner.sgf', 'final.sgf']);
      // The filters stay on in another folder: games holds a game, so it shows.
      await row(page, 'Folder games').dblclick();
      await row(page, 'File kept.sgf').waitFor();
      assert.equal(await count(page, 'Games'), 1);
      // Show all files turns every filter off.
      await filters(page).getByRole('button', { name: 'Show all files' }).click();
      for (const k of ['Games', 'Problems', 'Weights', 'Configs']) assert.equal(await filter(page, k).getAttribute('aria-pressed'), 'false');
      assert.equal(await page.locator('.sm-menubar-app').textContent(), 'Files');
      assert.equal(await page.locator('.desk-empty').isVisible(), false);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('each file’s kind comes from its name and content, not from the filters; unknown files are refused', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      // Weights is the only filter on when a game, a problem, a network, a config and a text file are imported.
      await filter(page, 'Weights').click();
      await importFiles(page, [game, problem, weights, config, notes]);
      // The refusal shows at once; the imported files are listed once they are written.
      await status(page).getByText(/Not imported: notes\.txt is not a kind of file Files takes/).waitFor();
      await status(page).getByText(/Imported gtp\.cfg/).waitFor();
      const text = await status(page).textContent();
      assert.match(text, /Imported final\.sgf as a game into This browser\. It names the Black player \(PB\)/);
      assert.match(text, /Imported corner\.sgf as a problem into This browser\. It sets up stones/);
      assert.match(text, /Imported gtp\.cfg as a KataGo config/);
      for (const k of ['Games', 'Problems', 'Weights', 'Configs']) assert.equal(await count(page, k), 1, k);
      assert.deepEqual(await names(page), [`${NET}.bin.gz`]);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('a network shows its size, training and model version, and its checksum on request', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      await importFiles(page, [weights]);
      await row(page, `File ${NET}.bin.gz`).click();
      const details = sheet(page).getByRole('complementary', { name: 'Details' });
      await details.getByText('b18c384nbt: 18 blocks, 384 channels, nested bottleneck').waitFor();
      await page.waitForFunction(() => /Model version15/.test(document.querySelector('.files-inspector')?.textContent ?? ''));
      const text = (await details.textContent()).replace(/ | /g, ' ');
      assert.match(text, /KindKataGo network/);
      assert.match(text, /Training samples \(s\)9.996.604.416/);
      assert.match(text, /Training data rows \(d\)4.316.597.426/);
      assert.match(await sheet(page).locator('tbody').textContent(), /b18c384nbt/);
      await details.getByRole('button', { name: 'Compute' }).click();
      await details.getByText(createHash('sha256').update(readFileSync(weights)).digest('hex')).waitFor();
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('KataGo’s human network is recognised from its first bytes, and the details say so', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      await importFiles(page, [tinyHuman]);
      await row(page, 'File tiny-humanv0.txt.gz').click();
      const details = sheet(page).getByRole('complementary', { name: 'Details' });
      await details.getByText('Yes: it plays like a player of a chosen rank. In Engines, run it beside a main network, or alone.').waitFor();
      assert.match((await details.textContent()).replace(/ | /g, ' '), /KindKataGo network.*Model version15/s);
      // An ordinary network's details don't have the row.
      await importFiles(page, [weights]);
      await row(page, `File ${NET}.bin.gz`).click();
      await page.waitForFunction(() => /Model version15/.test(document.querySelector('.files-inspector')?.textContent ?? ''));
      assert.equal(await details.getByText('Human network').count(), 0);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('the player can change a game to a problem, and the choice lasts', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      await importFiles(page, [game]);
      await row(page, 'File final.sgf').click();
      await sheet(page).getByRole('group', { name: 'Kind' }).getByRole('button', { name: 'Problem' }).click();
      await page.waitForFunction(() => document.querySelector('[aria-label^="Problems, "]')?.getAttribute('aria-label') === 'Problems, 1 here');
      assert.equal(await count(page, 'Games'), 0);
      await filter(page, 'Problems').click();
      await row(page, 'File final.sgf').click();
      await sheet(page).getByText('Chosen by you.').waitFor();
      await page.reload();
      await page.locator('#bar-apps').getByRole('button', { name: 'Files' }).click();
      await filter(page, 'Problems').waitFor();
      assert.equal(await count(page, 'Problems'), 1);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('folders: new folder, import into it, move into it, rename, download and a confirmed delete', async () => {
      const context = await newContext({ acceptDownloads: true });
      const { page, errors } = await openFiles(context);
      await sheet(page).getByRole('button', { name: 'New folder…' }).click();
      await page.getByRole('dialog').getByLabel('Name').fill('Club');
      await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
      await row(page, 'Folder Club').waitFor();
      await row(page, 'Folder Club').dblclick();
      await importFiles(page, [problem]);
      await row(page, 'File corner.sgf').waitFor();
      assert.match(await sheet(page).locator('tbody').textContent(), /Problem/);

      // A file in This browser moved into Club.
      await trail(page).getByRole('button', { name: 'This browser' }).click();
      await importFiles(page, [game]);
      await row(page, 'File final.sgf').click();
      await sheet(page).getByRole('button', { name: 'Move to…' }).click();
      await page.getByRole('dialog').getByLabel('To folder').selectOption('/Club');
      await page.getByRole('dialog').getByRole('button', { name: 'Move' }).click();
      await row(page, 'File final.sgf').waitFor({ state: 'detached' });
      // Still a game, now in Club.
      await row(page, 'Folder Club').dblclick();
      await row(page, 'File final.sgf').waitFor();
      assert.equal(await count(page, 'Games'), 1);

      await row(page, 'File final.sgf').click();
      await sheet(page).getByRole('button', { name: 'Rename…' }).click();
      await page.getByRole('dialog').getByLabel('New name').fill('first.sgf');
      await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click();
      await row(page, 'File first.sgf').waitFor();
      assert.equal(await count(page, 'Games'), 1);

      const download = page.waitForEvent('download');
      await sheet(page).getByRole('button', { name: 'Download' }).click();
      const saved = await download;
      assert.equal(saved.suggestedFilename(), 'first.sgf');
      assert.equal(readFileSync(await saved.path(), 'utf8'), readFileSync(game, 'utf8'));

      await sheet(page).getByRole('button', { name: 'Delete…' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      await row(page, 'File first.sgf').waitFor();
      await sheet(page).getByRole('button', { name: 'Delete…' }).click();
      assert.match(await page.getByRole('dialog').textContent(), /Delete first\.sgf\?/);
      await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
      await row(page, 'File first.sgf').waitFor({ state: 'detached' });
      assert.equal(await count(page, 'Games'), 0);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('columns sort, and the keyboard alone makes, opens and leaves a folder', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      await importFiles(page, [big, game]);
      await row(page, 'File final.sgf').waitFor();
      await row(page, 'File long.sgf').waitFor();
      const names = () => sheet(page).locator('tbody .files-name').allTextContents();
      assert.deepEqual(await names(), ['final.sgf', 'long.sgf']);
      await sheet(page).getByRole('button', { name: 'Size' }).click();
      assert.equal(await sheet(page).locator('th', { hasText: 'Size' }).getAttribute('aria-sort'), 'descending');
      assert.deepEqual(await names(), ['long.sgf', 'final.sgf']);
      await sheet(page).getByRole('button', { name: /^Size/ }).click();
      assert.equal(await sheet(page).locator('th', { hasText: 'Size' }).getAttribute('aria-sort'), 'ascending');
      assert.deepEqual(await names(), ['final.sgf', 'long.sgf']);

      await sheet(page).getByRole('button', { name: 'New folder…' }).focus();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog').getByLabel('Name').waitFor();
      await page.keyboard.type('Tsumego');
      await page.keyboard.press('Enter');
      await row(page, 'Folder Tsumego').waitFor();
      // Escape in a dialog closes the dialog, not Files.
      await sheet(page).getByRole('button', { name: 'New folder…' }).focus();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      assert.equal(await sheet(page).count(), 1);
      await row(page, 'Folder Tsumego').focus();
      await page.keyboard.press('Enter');
      await here(page).getByText('Tsumego').waitFor();
      assert.match(await sheet(page).textContent(), /This folder is empty/);
      await trail(page).getByRole('button', { name: 'This browser' }).focus();
      await page.keyboard.press('Enter');
      await row(page, 'File long.sgf').waitFor();
      // Escape outside a dialog closes Files, and the Apps bar shows again.
      await row(page, 'File long.sgf').focus();
      await page.keyboard.press('Escape');
      await sheet(page).waitFor({ state: 'detached' });
      assert.equal(await page.$eval('#bar-apps', (b) => b.hidden), false);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('the breadcrumb trail leads back up any number of folders, and Up goes one folder up', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      assert.ok(await trail(page).getByRole('button', { name: 'Up one folder' }).isDisabled(), 'no folder above This browser');
      for (const name of ['Club', '2026', 'Spring']) {
        await sheet(page).getByRole('button', { name: 'New folder…' }).click();
        await page.getByRole('dialog').getByLabel('Name').fill(name);
        await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
        await row(page, `Folder ${name}`).dblclick();
        await here(page).getByText(name).waitFor();
      }
      // This browser › Club › 2026 › Spring: the three above are links, the open one is not.
      assert.deepEqual(await trail(page).locator('li').allTextContents(), ['This browser', 'Club', '2026', 'Spring']);
      assert.deepEqual(await trail(page).locator('li button').allTextContents(), ['This browser', 'Club', '2026']);
      await trail(page).getByRole('button', { name: 'Club' }).click();
      await here(page).getByText('Club').waitFor();
      await row(page, 'Folder 2026').waitFor();
      await trail(page).getByRole('button', { name: 'Up one folder' }).click();
      await here(page).getByText('This browser').waitFor();
      await row(page, 'Folder Club').waitFor();
      // Go › Up one folder does the same from the menu bar.
      await row(page, 'Folder Club').dblclick();
      await here(page).getByText('Club').waitFor();
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Go', exact: true }).click();
      await page.getByRole('menu').getByRole('menuitem', { name: 'Up one folder' }).click();
      await here(page).getByText('This browser').waitFor();
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('a file imported in one tab appears in the other', async () => {
      const context = await newContext();
      const a = await openFiles(context);
      const b = await openFiles(context);
      await importFiles(a.page, [game]);
      await row(b.page, 'File final.sgf').waitFor();
      await b.page.waitForFunction(() => document.querySelector('[aria-label^="Games, "]')?.getAttribute('aria-label') === 'Games, 1 here');
      // A dialog open in one tab stays open, and still works, when a file arrives from the other.
      await sheet(b.page).getByRole('button', { name: 'New folder…' }).click();
      await b.page.getByRole('dialog').getByLabel('Name').waitFor();
      await importFiles(a.page, [big]);
      await row(b.page, 'File long.sgf').waitFor();
      assert.equal(await b.page.getByRole('dialog').count(), 1, 'the dialog is still open');
      await b.page.getByRole('dialog').getByLabel('Name').fill('Kept');
      await b.page.keyboard.press('Enter');
      await row(b.page, 'Folder Kept').waitFor();
      // A refresh that changes nothing in the open folder's rows keeps them and the toolbar's buttons, so a press on one
      // isn't lost (WebKit and Firefox send no click when the pressed element leaves the page): a file arrives in another
      // folder, announced as another tab announces it, and the sidebar is redrawn.
      await row(b.page, 'File long.sgf').click();
      await b.page.evaluate(async () => {
        window.keptRow = document.querySelector('[aria-label="File final.sgf"]');
        window.keptImport = document.querySelector('[data-key="import"]');
        window.oldSide = document.querySelector('.files-side');
        const kept = await (await navigator.storage.getDirectory()).getDirectoryHandle('Kept');
        const w = await (await kept.getFileHandle('later.sgf', { create: true })).createWritable();
        await w.write('(;GM[1]SZ[9];B[cc])');
        await w.close();
        new BroadcastChannel('stonemind-files').postMessage({ paths: ['/Kept/later.sgf'] });
      });
      await b.page.waitForFunction(() => document.querySelector('.files-side') !== window.oldSide);
      assert.equal(await b.page.evaluate(() => document.querySelector('[aria-label="File final.sgf"]') === window.keptRow), true, 'the same row');
      assert.equal(await b.page.locator('tr[aria-selected="true"]').getAttribute('data-path'), '/long.sgf', 'still selected');
      // Opening a folder redraws the trail and the rows, not the buttons.
      await row(b.page, 'Folder Kept').dblclick();
      await row(b.page, 'File later.sgf').waitFor();
      assert.equal(await b.page.evaluate(() => document.querySelector('[data-key="import"]') === window.keptImport), true, 'the same Import button');
      assert.equal(await sheet(b.page).getByRole('button', { name: 'Move to…' }).isDisabled(), true, 'nothing selected here');
      assert.deepEqual([...a.errors, ...b.errors], []);
      await context.close();
    });

    test('games show the SGF’s own columns; the inspector shows the game, RU[] beside its rule set, and the board', async () => {
      const context = await newContext({ viewport: { width: 1600, height: 900 } });
      const { page, errors } = await openFiles(context);
      await importFiles(page, [ogs, kgs, fox, moon, weights]);
      await status(page).getByText(/Imported moon\.sgf/).waitFor();
      const headers = () => sheet(page).locator('thead th').allTextContents();
      const cells = (name) => sheet(page).locator(`tbody tr[data-path="/${name}"] td`).allTextContents();
      const game = ['Black', 'White', 'Result', 'Date', 'Time', 'Rules', 'Komi', 'Handicap', 'Event', 'Place'];
      assert.deepEqual((await headers()).map((h) => h.replace(/ [↑↓]$/, '')), ['Name', 'Kind', 'Network', ...game, 'Size', 'Modified']);
      await page.waitForFunction(() => document.querySelector('tbody tr[data-path="/kgs.sgf"]')?.textContent.includes('stakeout'));
      assert.deepEqual((await cells('kgs.sgf')).slice(2, 13), ['', 'azlan (1d)', 'stakeout (9d)', 'W+Resign', '2018-06-26', '0s + 3x20 byo-yomi', 'Japanese', '0.5', '2', '', 'The KGS Go Server at http://www.gokgs.com/']);
      // Fox writes GB2312, and its players' names are read in it.
      assert.deepEqual((await cells('fox-1.sgf')).slice(3, 5), ['whatiskale (15级)', '注号用名 (15级)']);
      // A game column sorts; files without a value stay last.
      await sheet(page).getByRole('button', { name: /^Handicap/ }).click();
      assert.deepEqual(await names(page), ['fox-1.sgf', 'kgs.sgf', `${NET}.bin.gz`, 'moon.sgf', 'ogs-japanese-60000006.sgf']);
      await sheet(page).getByRole('button', { name: /^Black/ }).click();
      assert.deepEqual(await names(page), ['ogs-japanese-60000006.sgf', 'moon.sgf', 'kgs.sgf', 'fox-1.sgf', `${NET}.bin.gz`]);
      // Networks alone: no game columns.
      await filter(page, 'Weights').click();
      assert.equal((await headers()).includes('Black'), false);
      await filter(page, 'Weights').click();

      // The inspector: the game's information, RU[] beside its rule set, and the main line's last position.
      const inspector = sheet(page).getByRole('complementary', { name: 'Details' });
      const detail = (label) => inspector.locator('dt', { hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]').textContent();
      await row(page, 'File ogs-japanese-60000006.sgf').click();
      const preview = inspector.getByRole('img', { name: 'Board preview: the position after 174 moves, 19 by 19' });
      await preview.waitFor();
      assert.equal(await detail('Rules'), 'RU[Japanese]: Japanese');
      assert.equal(await detail('Black'), '14daniel (2k)');
      assert.equal(await detail('Time'), '6m + 5x10 byo-yomi');
      assert.equal(await detail('Moves'), '174 on a 19×19 board');
      const stones = await preview.locator('.sm-goban-stone:not(.is-ghost)').count();
      assert.ok(stones > 50 && stones <= 174, `${stones} stones`);
      assert.equal(await preview.locator('.sm-goban-coordinate').count(), 0);
      // The game played through: back a move, to the start, and to the end again.
      const steps = inspector.getByRole('group', { name: 'Play through the game' });
      const caption = inspector.locator('.files-preview-caption');
      assert.equal(await caption.textContent(), 'Move 174 of 174 · Captured by Black: 0, by White: 3');
      assert.equal(await steps.getByRole('button', { name: 'Forward one move' }).isDisabled(), true);
      await steps.getByRole('button', { name: 'Back one move' }).click();
      await inspector.getByRole('img', { name: 'Board preview: the position after 173 moves, 19 by 19' }).waitFor();
      assert.match(await caption.textContent(), /^Move 173 of 174 · /);
      await steps.getByRole('button', { name: 'First position' }).click();
      await inspector.getByRole('img', { name: 'Board preview: the position after 0 moves, 19 by 19' }).waitFor();
      assert.equal(await inspector.locator('.sm-goban-stone:not(.is-ghost)').count(), 0);
      assert.equal(await caption.textContent(), 'Move 0 of 174 · Captured by Black: 0, by White: 0');
      await steps.getByRole('button', { name: 'Forward one move' }).click();
      assert.equal(await inspector.locator('.sm-goban-stone:not(.is-ghost)').count(), 1);
      await steps.getByRole('button', { name: 'Last position' }).click();
      await preview.waitFor();
      // Unknown rules are flagged; the line is played under Japanese rules, and the preview says so.
      await row(page, 'File moon.sgf').click();
      await inspector.getByRole('img', { name: /^Board preview: the position after 2 moves, 9 by 9, played under Japanese rules/ }).waitFor();
      assert.equal(await detail('Rules'), '✗ RU[Moon rules]: unknown to StoneMind');
      assert.equal(await inspector.locator('.files-flag').count(), 1);
      assert.equal(await detail('Not readable'), 'KM');
      assert.equal(await inspector.getByRole('img').locator('.sm-goban-stone:not(.is-ghost)').count(), 2);
      assert.deepEqual(errors, []);
      await context.close();
    });

    test('the sidebar shows this browser’s storage, and the menu bar has File, View (filters) and Go menus', async () => {
      const context = await newContext();
      const { page, errors } = await openFiles(context);
      await sheet(page).getByRole('meter', { name: 'Storage used' }).waitFor();
      assert.match(await sheet(page).locator('.files-storage').textContent(), /used of|not known/);
      await sheet(page).getByRole('button', { name: 'Import…' }).focus();
      await page.locator('sm-menu-bar').getByRole('button', { name: 'File', exact: true }).click();
      for (const item of ['Import…', 'New folder…', 'Move to…', 'Download', 'Rename…', 'Delete…']) await page.getByRole('menu').getByRole('menuitem', { name: item }).waitFor();
      await page.keyboard.press('Escape');
      await page.locator('sm-menu-bar').getByRole('button', { name: 'View', exact: true }).click();
      for (const item of ['Show Games', 'Show Problems', 'Show Weights', 'Show Configs']) await page.getByRole('menu').getByRole('menuitemradio', { name: item }).waitFor();
      // A filter turned on from the menu is on in the sidebar.
      await page.getByRole('menu').getByRole('menuitemradio', { name: 'Show Configs' }).click();
      assert.equal(await filter(page, 'Configs').getAttribute('aria-pressed'), 'true');
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Go', exact: true }).click();
      await page.getByRole('menu').getByRole('menuitem', { name: 'This browser' }).waitFor();
      assert.deepEqual(errors, []);
      await context.close();
    });
  });
}
