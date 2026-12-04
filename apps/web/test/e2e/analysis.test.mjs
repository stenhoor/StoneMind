// The analysis panel in real browsers, with Playwright (build plan, Milestone 5, step 6), against the stand-in engine
// (src/engines/fake.ts), which suggests the first free point from the top left, at an even game: the live search of the
// node shown, listed and on the board; the engine chosen on the Layouts bar; a full review drawn as a score graph that
// shows a move when used; and, in Play, the analysis waiting until the game ends.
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

// A 9×9 game: Black C7, White G3, Black C3 on the main line; Black G7 as a variation.
const GAME = '(;GM[1]FF[4]CA[UTF-8]SZ[9]PB[Lee]PW[Cho]KM[6.5];B[cc];W[gg](;B[cg])(;B[gc]))';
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
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-analysis-'));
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
    const analysis = (page) => shown(page).locator('.analysis-panel');
    const moveIs = (page, text) => shown(page).locator('.review-move', { hasText: new RegExp(`^${text}$`) }).waitFor();
    /** The candidates listed: each row's cells. */
    const rows = (page) => analysis(page).locator('.analysis-table tbody tr').evaluateAll((rs) => rs.map((r) => [...r.children].map((c) => c.textContent)));
    const onBoard = (page) => shown(page).locator('.sm-goban-candidate').evaluateAll((cs) => cs.map((c) => `${c.dataset.x},${c.dataset.y} ${c.textContent}`));

    test('Review: the node shown searched, listed and on the board; the engine on the Layouts bar; a full review’s graph shows moves; closing clears the board', async () => {
      const { page, errors } = await open({ 'game.sgf': GAME, 'n.bin.gz': 'stand-in' });
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      await files.getByRole('button', { name: 'File game.sgf', exact: true }).click();
      await files.getByRole('button', { name: 'Open in Review' }).click();
      await moveIs(page, 'The start');

      // No engine running: the panel says so, and the Layouts bar has none to choose.
      await openApp(page, 'Analysis');
      await analysis(page).getByText('No engine is running. Start one in Engines, then choose it on the Layouts bar.').waitFor();
      assert.equal(await analysis(page).getByRole('button', { name: 'Review the game' }).isDisabled(), true);
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts', exact: true }).click();
      const engine = page.locator('#bar-layouts').getByLabel('Engine');
      assert.equal(await engine.isDisabled(), true);
      assert.equal(await engine.locator('option:checked').textContent(), 'No engine running');

      // One starts: it is the workspace's engine, and the node shown is searched.
      await startEngine(page);
      await analysis(page).getByText('Searched: 10,000 visits.').waitFor();
      assert.equal(await engine.isDisabled(), false);
      assert.equal(await engine.locator('option:checked').textContent(), 'Browser engine');
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts', exact: true }).click();
      assert.equal(await analysis(page).locator('caption').textContent(), 'Candidates for Black, from Black’s side');
      assert.deepEqual(await rows(page), [['A9', '50.0%', '0.0', '10,000']]);
      assert.deepEqual(await onBoard(page), ['0,0 50']);

      // Another node shown: searched in its turn.
      await shown(page).locator('.sm-goban-board').focus();
      await page.keyboard.press('Shift+ArrowRight');
      await moveIs(page, 'Move 1: Black C7');
      await analysis(page).locator('caption', { hasText: 'Candidates for White, from White’s side' }).waitFor();
      assert.deepEqual(await rows(page), [['A9', '50.0%', '0.0', '10,000']]);

      // The full review: the main line's four positions, as a graph; its keys and a click show moves.
      await analysis(page).getByRole('button', { name: 'Review the game' }).click();
      await analysis(page).getByText('Reviewed 4 positions.').waitFor();
      const graph = analysis(page).getByRole('slider', { name: 'Score lead for Black, after each move' });
      assert.equal(await graph.getAttribute('aria-valuetext'), 'Move 1: Black 0.0');
      await graph.focus();
      await page.keyboard.press('End');
      await moveIs(page, 'Move 3: Black C3');
      await page.keyboard.press('ArrowLeft');
      await moveIs(page, 'Move 2: White G3');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role')), 'slider', 'the graph keeps the focus');
      // Left of the first move's place (the divider between tiles is at the very edge). The position is taken when
      // clicking, after any scrolling.
      const box = await graph.boundingBox();
      await graph.click({ position: { x: 12, y: box.height / 2 } });
      await moveIs(page, 'The start');
      assert.equal(await analysis(page).getByRole('button', { name: 'Review again' }).count(), 1);
      // Its numbers as a table.
      assert.deepEqual(await analysis(page).locator('.chart-table td').allTextContents(), ['0', '0.0', '1', '0.0', '2', '0.0', '3', '0.0']);

      // Closed: its moves leave the board.
      await shown(page).getByRole('tab', { name: 'Analysis' }).click();
      await shown(page).getByRole('button', { name: 'Close Analysis' }).click();
      await shown(page).locator('.sm-goban-candidate').first().waitFor({ state: 'detached' });
      assert.deepEqual(errors, []);
    });

    test('a rank’s moves: offered only with a human network; listed beside the candidates for the rank chosen; the choice is kept', async () => {
      const { page, errors } = await open({ 'game.sgf': GAME, 'n.bin.gz': 'stand-in', 'h.bin.gz': 'stand-in human' });
      await (await appsBar(page)).getByRole('button', { name: 'Files' }).click();
      const files = page.locator('.sheet[data-app="files"]');
      await files.getByRole('button', { name: 'File game.sgf', exact: true }).click();
      await files.getByRole('button', { name: 'Open in Review' }).click();
      await moveIs(page, 'The start');
      await openApp(page, 'Analysis');
      const rank = analysis(page).getByLabel('A rank’s moves');
      const rankRows = () => analysis(page).locator('.analysis-rank-table tbody tr').evaluateAll((rs) => rs.map((r) => [...r.children].map((c) => c.textContent)));
      // An engine with no human network: no rank to choose.
      await startEngine(page);
      await analysis(page).getByText('Searched: 10,000 visits.').waitFor();
      assert.equal(await rank.isVisible(), false);
      // Started again with one: the rank is offered, with none chosen, and nothing more is listed.
      await page.evaluate(async (request) => {
        const { hostClient } = await import('./js/engines/client.js');
        return (await hostClient()).start(request);
      }, { ...FAKE, humanWeightsPath: '/h.bin.gz' });
      await rank.waitFor();
      assert.equal(await rank.inputValue(), '');
      assert.equal(await analysis(page).getByLabel('Its openings').isVisible(), false);
      assert.equal(await analysis(page).locator('.analysis-rank-table').isVisible(), false);
      // A rank chosen: the stand-in's human policy plays the last free point, J1; its own candidate is still A9.
      await rank.selectOption({ label: '5 kyu' });
      await analysis(page).locator('.analysis-rank-table caption', { hasText: 'Moves a 5 kyu player would likely play as Black' }).waitFor();
      assert.deepEqual(await rankRows(), [['J1', '100.0%']]);
      assert.deepEqual(await rows(page), [['A9', '50.0%', '0.0', '10,000']]);
      assert.deepEqual(await analysis(page).locator('.analysis-rank-table thead th').allTextContents(), ['Move', 'Likelihood']);
      // The other family of openings, and another node: asked again.
      await analysis(page).getByLabel('Its openings').selectOption({ label: 'Of 2016, before AlphaZero' });
      await analysis(page).locator('.analysis-rank-table caption', { hasText: 'Moves a 5 kyu player (2016 openings) would likely play as Black' }).waitFor();
      await shown(page).locator('.sm-goban-board').focus();
      await page.keyboard.press('Shift+ArrowRight');
      await analysis(page).locator('.analysis-rank-table caption', { hasText: 'Moves a 5 kyu player (2016 openings) would likely play as White' }).waitFor();
      assert.deepEqual(await rankRows(), [['J1', '100.0%']]);
      // The choice is kept in this browser: a panel opened afresh starts with it.
      assert.equal(await page.evaluate(() => localStorage.getItem('stonemind.analysisRank')), 'preaz_5k');
      await shown(page).getByRole('tab', { name: 'Analysis' }).click();
      await shown(page).getByRole('button', { name: 'Close Analysis' }).click();
      await analysis(page).waitFor({ state: 'detached' });
      await openApp(page, 'Analysis');
      await analysis(page).locator('.analysis-rank-table caption', { hasText: '5 kyu player (2016 openings)' }).waitFor();
      assert.equal(await analysis(page).getByLabel('A rank’s moves').inputValue(), '5k');
      assert.equal(await analysis(page).getByLabel('Its openings').inputValue(), 'preaz');
      // None again: the list goes, and the candidates stay.
      await analysis(page).getByLabel('A rank’s moves').selectOption({ label: 'None' });
      await analysis(page).locator('.analysis-rank-table').waitFor({ state: 'hidden' });
      await analysis(page).locator('.analysis-table tbody tr').first().waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem('stonemind.analysisRank')), null);
      assert.deepEqual(errors, []);
    });

    test('Play: the analysis waits until the game ends; the engine is the game’s, named on the Layouts bar', async () => {
      const { page, errors } = await open({ 'n.bin.gz': 'stand-in' });
      await startEngine(page);
      await openApp(page, 'Play');
      await page.getByRole('button', { name: 'Start game' }).click();
      await openApp(page, 'Analysis');
      await analysis(page).getByText('Analysis waits until the game ends.').waitFor();
      assert.equal(await analysis(page).locator('.analysis-full').isHidden(), true);
      assert.equal(await shown(page).locator('.sm-goban-candidate').count(), 0);
      await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts', exact: true }).click();
      assert.equal(await page.locator('#bar-layouts .layouts-engine select').count(), 0);
      await page.locator('#bar-layouts .layouts-engine', { hasText: 'Browser engine' }).waitFor();
      assert.deepEqual(errors, []);
    });
  });
}
