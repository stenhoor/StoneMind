// Problems in real browsers, with Playwright (build plan, Milestone 6, steps 4 to 6): a folder of problems opened from
// Files, the board cropped to the problem, a wrong answer answered with the file's refutation, Try again, Hint, a right
// answer, the tries in the game tree, Solution, Next problem, a file with no answers, the workspace back after a reload,
// progress through the set kept and shown in Files, and a set chosen from Problems' own list; and the starter set added
// from Problems (step 6). The problems are written for the test, besides the starter set.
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

// Black to live: D16 is right, answered at E15 or F14; E16 is too slow.
const ONE = `(;GM[1]FF[4]SZ[19]AB[aa][ba]AW[ca][cb]C[Black to live]
(;B[dd](;W[ee];B[ff]C[Correct. Lives.])(;W[ff];B[ee]C[Correct]))
(;B[ed];W[dd]C[Too slow.]))`;
// Two problems in one file, with no answers, as the classical collections are.
const TWO = '(;GM[1]FF[4]SZ[19]C[Two of our own](;C[problem 1, white to play]PL[W]AB[pp][qp]AW[qq])(;C[problem 2, black to play]PL[B]AB[cc]AW[dc]))';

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

    /** The app in a new profile, with these files (path → text) in its storage. */
    const open = async (files) => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-problems-'));
      const context = await playwright[name].launchPersistentContext(profile, { viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.evaluate(async (all) => {
        for (const [path, text] of Object.entries(all)) {
          const parts = path.split('/');
          let dir = await navigator.storage.getDirectory();
          for (const d of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(d, { create: true });
          const w = await (await dir.getFileHandle(parts.at(-1), { create: true })).createWritable();
          await w.write(text);
          await w.close();
        }
      }, files);
      return { page, errors };
    };
    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      return page.locator('#bar-apps');
    };
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    const panel = (page) => shown(page).locator('.problems');
    const state = (page, text) => panel(page).locator('.problems-state', { hasText: new RegExp(`^${text}$`) }).waitFor();
    /** Clicks a point of the board shown, given as SGF letters ("dd" is D16). */
    const play = async (page, sgf) => {
      const svg = shown(page).locator('svg.sm-goban-board');
      const [x, y] = await svg.evaluate((s, [px, py]) => {
        const p = s.createSVGPoint();
        p.x = px;
        p.y = py;
        const m = p.matrixTransform(s.getScreenCTM());
        return [m.x, m.y];
      }, [sgf.charCodeAt(0) - 97, sgf.charCodeAt(1) - 97]);
      await page.mouse.click(x, y);
    };
    const tries = (page) => panel(page).locator('.problems-log li').allTextContents();

    test('a folder of problems from Files: wrong and right answers, Try again, Hint, Solution, Next problem, back after a reload, and progress kept', async () => {
      const { page, errors } = await open({ 'set/one.sgf': ONE, 'set/two.sgf': TWO });
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      // Files works out each file's kind; the folder then opens in Problems.
      await files.getByRole('button', { name: 'Folder set', exact: true }).dblclick();
      await files.getByRole('button', { name: 'File two.sgf', exact: true }).click();
      await files.locator('.files-kind-note', { hasText: 'It holds 2 problems' }).waitFor();
      await files.getByRole('button', { name: 'File one.sgf', exact: true }).waitFor();
      await files.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: 'This browser' }).click();
      await files.getByRole('button', { name: 'Folder set', exact: true }).click();
      await files.getByRole('button', { name: 'Open in Problems' }).click();

      // The first problem, the board cropped to it: A to H, 19 to 12.
      await panel(page).getByText('Problem 1 of 3 · one.sgf').waitFor();
      await panel(page).getByText('Black to play.').waitFor();
      await panel(page).locator('.review-comment', { hasText: /^Black to live$/ }).waitFor();
      assert.equal(await shown(page).getByRole('tab', { name: 'Problem', selected: true }).count(), 1);
      const columns = await shown(page).locator('svg.sm-goban-board').evaluate((s) => s.viewBox.baseVal.width);
      assert.ok(columns < 10, `cropped: ${columns} points wide`);
      await state(page, 'Your move.');

      // Wrong: E16, answered at D16, with the file's reason; the try has ended.
      await play(page, 'ed');
      await state(page, 'Wrong.');
      await panel(page).getByText('Too slow.').waitFor();
      assert.deepEqual(await tries(page), ['Wrong: Black E16, White D16']);
      await play(page, 'gg');
      await panel(page).getByText('This try has ended: press Try again, or go back a move.').waitFor();

      // Try again, with a hint, then right: D16, answered at E15, then F14.
      await panel(page).getByRole('button', { name: 'Try again' }).click();
      await state(page, 'Your move.');
      await panel(page).getByRole('button', { name: 'Hint' }).click();
      await panel(page).getByText('Hint: a right first move is in the marked area.').waitFor();
      await play(page, 'dd');
      await state(page, 'Your move.');
      await play(page, 'ff');
      await state(page, 'Solved.');
      await panel(page).getByText('Correct. Lives.').waitFor();
      assert.deepEqual(await tries(page), ['Wrong: Black E16, White D16', 'Solved, with a hint: Black D16, White E15, Black F14']);
      // The game tree shows the tries, both lines.
      const tree = shown(page).getByRole('listbox', { name: 'Game tree' });
      await tree.locator('[role="option"][aria-selected="true"][aria-label="Move 3, Black F14"]').waitFor();
      await tree.getByRole('option', { name: 'Move 1, Black E16' }).waitFor();

      // Solution, from the start.
      await panel(page).getByRole('button', { name: 'Try again' }).click();
      await panel(page).getByRole('button', { name: 'Solution' }).click();
      await state(page, 'Solved.');
      assert.equal((await tries(page)).at(-1), 'Solution shown: Black D16, White E15, Black F14');
      await panel(page).getByText('Problem 1 of 3 · one.sgf · Solved').waitFor();
      await panel(page).getByText('1 of 3 solved in this set.').waitFor();

      // The next problem: the first of two in one file, with no answers, played freely.
      await panel(page).getByRole('button', { name: 'Next problem' }).click();
      await panel(page).getByText('Problem 2 of 3 · two.sgf · Not tried').waitFor();
      await panel(page).getByText('White to play.').waitFor();
      await panel(page).getByText('The file gives no answers to this problem.').waitFor();
      assert.equal(await panel(page).getByRole('button', { name: 'Solution' }).isDisabled(), true);
      await play(page, 'pq');
      await state(page, 'Play as you like: nothing is judged.');
      await panel(page).getByText('No tries yet.').waitFor();

      // Back after a reload: the problem shown, and its move.
      await page.waitForTimeout(400);
      await page.reload();
      await panel(page).getByText('Problem 2 of 3 · two.sgf').waitFor();
      await shown(page).getByRole('listbox', { name: 'Game tree' }).getByRole('option', { name: 'Move 1, White Q3' }).waitFor();

      // Progress kept: the first problem is solved, with its tries; Next problem skips it, going round.
      await panel(page).getByRole('button', { name: 'Previous problem' }).click();
      await panel(page).getByText('Problem 1 of 3 · one.sgf · Solved').waitFor();
      assert.equal((await tries(page)).length, 3);
      await panel(page).getByRole('button', { name: 'Next problem' }).click();
      await panel(page).getByText('Problem 2 of 3').waitFor();
      await panel(page).getByRole('button', { name: 'Next problem' }).click();
      await panel(page).getByText('Problem 3 of 3').waitFor();
      await panel(page).getByRole('button', { name: 'Next problem' }).click();
      await panel(page).getByText('Problem 2 of 3').waitFor();

      // Files shows a problem file's progress.
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const sheet = page.locator('.sheet[data-app="files"]');
      await sheet.getByRole('button', { name: 'Folder set', exact: true }).dblclick();
      await sheet.getByRole('button', { name: 'File one.sgf', exact: true }).click();
      await sheet.locator('.files-details dd', { hasText: /^1 of 1 solved$/ }).waitFor();
      await sheet.getByRole('button', { name: 'File two.sgf', exact: true }).click();
      await sheet.locator('.files-details dd', { hasText: /^0 of 2 solved$/ }).waitFor();

      // Problems from the Apps bar lists Files' problems: one file chosen.
      await (await appsBar(page)).getByRole('button', { name: 'Problems' }).click();
      await panel(page).getByText('Choose a problem file, or a folder to solve every problem in it.').waitFor();
      await panel(page).getByRole('button', { name: /^two\.sgf/ }).click();
      await panel(page).getByText('Problem 1 of 2').waitFor();
      assert.deepEqual(errors, []);
    });

    test('the starter set: added to Files from Problems, opened from easy to hard, and not added twice', async () => {
      const { page, errors } = await open({});
      await (await appsBar(page)).getByRole('button', { name: 'Problems' }).click();
      await panel(page).getByText('Files has no problems yet.', { exact: false }).waitFor();
      await panel(page).getByText(/David Ormerod and An Younggil/).waitFor();
      await panel(page).getByRole('button', { name: 'Add its 420 problems to Files' }).click();
      // The whole set opens, easy first, in order of number.
      await panel(page).getByText('Problem 1 of 420 · ggg-easy-01.sgf · Not tried').waitFor({ timeout: 60_000 });
      await panel(page).locator('.problems-to-play', { hasText: 'Black to play.' }).waitFor();
      await state(page, 'Your move.');
      await panel(page).getByRole('button', { name: 'Next problem' }).click();
      await panel(page).getByText('Problem 2 of 420 · ggg-easy-02.sgf').waitFor();

      // Files has it, with its README; adding it again from Files writes nothing.
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      await files.getByRole('button', { name: 'Folder GoGameGuru problems', exact: true }).dblclick();
      await files.getByRole('button', { name: 'File README.txt', exact: true }).waitFor();
      for (const level of ['1 Easy', '2 Intermediate', '3 Hard']) await files.getByRole('button', { name: `Folder ${level}`, exact: true }).waitFor();
      await page.locator('sm-menu-bar').getByRole('button', { name: 'File', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Add the starter problems', exact: true }).click();
      await files.getByText('The starter problems are already in Files, in GoGameGuru problems.').waitFor();
      const count = await page.evaluate(async () => {
        let n = 0;
        const walk = async (dir) => {
          for await (const [, h] of dir.entries()) if (h.kind === 'directory') await walk(h); else n++;
        };
        await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('GoGameGuru problems'));
        return n;
      });
      assert.equal(count, 421);

      // Problems lists the set's folder, which holds only folders, and each level's.
      await (await appsBar(page)).getByRole('button', { name: 'Problems' }).click();
      await panel(page).getByRole('button', { name: /^GoGameGuru problems\s*420 problem files$/ }).waitFor();
      await panel(page).getByRole('button', { name: /^3 Hard\s*140 problem files$/ }).waitFor();
      assert.equal(await panel(page).getByRole('button', { name: /^Add its 420 problems/ }).count(), 0);
      assert.deepEqual(errors, []);
    });
  });
}
