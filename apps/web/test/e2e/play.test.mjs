// Play in its workspaces, in real browsers, with Playwright (build plan, Milestone 3, step 2, and Milestone 4, step 3).
// The games are against the stand-in engine (src/engines/fake.ts), which plays the first free point from the top left
// and passes after a pass, so they run in every browser. A game against the real browser engine is in
// engines.test.mjs, which starts it already.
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

    /** The app in a new profile, with a file in storage for an engine to load, and the page's engine host connection. */
    const open = async () => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      const args = name === 'chromium' ? ['--enable-unsafe-webgpu'] : [];
      const profile = mkdtempSync(join(tmpdir(), 'stonemind-play-'));
      const context = await playwright[name].launchPersistentContext(profile, { args, viewport: { width: 1280, height: 900 }, ...(executablePath ? { executablePath } : {}) });
      opened.push({ context: await witness.watch(context), profile });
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

    /** Shows the Apps bar (opening a workspace hides it). */
    const appsBar = async (page) => {
      if (await page.locator('#bar-apps').isHidden()) await page.getByRole('button', { name: 'Apps', exact: true }).click();
    };
    const openPlay = async (page) => {
      await appsBar(page);
      await page.locator('#bar-apps').getByRole('button', { name: 'Play' }).click();
    };
    const workspacesBar = async (page) => {
      if (await page.locator('#bar-workspaces').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Workspaces' }).click();
      return page.locator('#bar-workspaces');
    };
    const layoutsBar = async (page) => {
      if (await page.locator('#bar-layouts').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Layouts' }).click();
      return page.locator('#bar-layouts');
    };
    /** The workspace shown: the page that takes input. */
    const shown = (page) => page.locator('.desk-workspace:not([inert])');
    const cards = async (page) => (await workspacesBar(page)).locator('.ws-card-show').evaluateAll((cs) => cs.map((c) => `${c.getAttribute('aria-current') ? '*' : ''}${c.textContent}`));
    const divider = (page) => shown(page).getByRole('separator');
    /** A move by keyboard on the shown board: the first arrow puts the cursor on the centre, then Enter plays. */
    const playKeys = async (page, keys) => {
      await shown(page).locator('.sm-goban-board').focus();
      for (const k of keys) await page.keyboard.press(k);
      await page.keyboard.press('Enter');
    };
    const status = (page) => shown(page).locator('.play-status');
    const stones = (page, colour) => shown(page).locator(`.play-board .sm-goban-stone.is-${colour}:not(.is-ghost)`).count();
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
      const board = page.locator('.play-board .sm-goban-board');
      await board.focus();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      // The stand-in answers at A9; the last move is marked.
      await page.locator('.play-board .sm-goban-stone.is-white[data-x="0"][data-y="0"]').waitFor();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 1]);
      assert.equal(await page.locator('.play-board .sm-goban-last[data-x="0"][data-y="0"]').count(), 1);
      assert.match(await page.locator('.play-side').textContent(), /Black: You.*White: Browser engine/);
      // Pass; the stand-in passes back, and the game is over and counted, nothing dead.
      await page.getByRole('button', { name: 'Pass' }).click();
      await page.locator('.play-result').waitFor();
      assert.match(await status(page).textContent(), /^Game over\. Browser engine passed\.$/);
      assert.equal(await page.locator('.play-result').textContent(), 'White wins by 7.5 points (W+7.5)');
      assert.match(await page.locator('.play-count').textContent(), /Black: 1 point \(1 stone and 0 territory\)/);
      // Marking the white stone dead gives Black the board.
      await page.locator('.play-board .sm-goban-stone.is-white[data-x="0"][data-y="0"]').click();
      await page.locator('.play-result', { hasText: 'Black wins by 73.5 points (B+73.5)' }).waitFor();
      assert.equal(await page.locator('.play-board .sm-goban-mark.is-cross').count(), 1);
      // Saved, Files shows it as a game with its players and result.
      await page.getByRole('button', { name: 'Save to Files' }).click();
      const saved = await page.locator('.play-end [role="status"]', { hasText: 'Saved as' }).textContent();
      const file = /Saved as (.+\.sgf), at the top of Files\./.exec(saved)[1];
      assert.match(file, /^Play \d{4}-\d\d-\d\d \d\d\.\d\d\.sgf$/);
      const text = await page.evaluate(async (f) => (await (await (await navigator.storage.getDirectory()).getFileHandle(f)).getFile()).text(), file);
      assert.match(text, /SZ\[9\]RU\[chinese\]KM\[7\.5\]PB\[Player\]PW\[Browser engine \(1 visit a move\)\]DT\[\d{4}-\d\d-\d\d\]RE\[B\+73\.5\]/);
      assert.match(text, /;B\[ee\]\n;W\[aa\]\n;B\[\]\n;W\[\]\)/);
      // Files opens over the workspace, and closes back to it.
      await appsBar(page);
      await page.locator('#bar-apps').getByRole('button', { name: 'Files' }).click();
      const row = page.locator('.files-table tbody tr', { hasText: file });
      await row.waitFor();
      assert.match(await row.textContent(), /Game.*Player.*Browser engine \(1 visit a move\).*B\+73\.5/);
      assert.equal(await page.locator('.desk-strip').evaluate((s) => s.inert), true, 'the workspace takes no input under an app');
      await page.getByRole('button', { name: 'Close Files' }).click();
      assert.equal(await page.locator('.play-result').count(), 1);
      assert.equal(await page.locator('.desk-strip').evaluate((s) => s.inert), false);
      await page.getByRole('button', { name: 'New game' }).click();
      await page.getByRole('button', { name: 'Start game' }).waitFor();
      assert.deepEqual(errors, []);
    });

    test('playing White, the engine moves first; resigning asks first, then ends the game', async () => {
      const { page, errors } = await open();
      await startEngine(page, FAKE);
      await openPlay(page);
      await newGame(page, { colour: 'White', size: '13×13', rules: 'Japanese' });
      await page.locator('.play-board .sm-goban-stone.is-black[data-x="0"][data-y="0"]').waitFor();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      await page.getByRole('button', { name: 'Resign' }).click();
      await page.getByText('Resign this game?').waitFor();
      await page.getByRole('button', { name: 'Keep playing' }).click();
      assert.equal(await page.locator('.play-result').count(), 0);
      await page.getByRole('button', { name: 'Resign' }).click();
      await page.getByRole('button', { name: 'Resign' }).click();
      assert.equal(await status(page).textContent(), 'Game over. You resigned.');
      assert.equal(await page.locator('.play-result').textContent(), 'Black wins by resignation (B+R)');

      // A note written in the Notes panel (step 5) goes into the game's session, on the move shown, and is saved with the
      // workspace; after a reload, New game asks first; Save to Files writes it, and then New game doesn't ask.
      if (await page.locator('#bar-apps').isHidden()) await page.locator('sm-menu-bar').getByRole('button', { name: 'Apps', exact: true }).click();
      await page.locator('#bar-apps').getByRole('button', { name: 'Notes' }).click();
      const notes = page.locator('.notes-panel');
      await notes.getByText('Move 1, Black A13').waitFor();
      await notes.getByRole('button', { name: 'Edit' }).click();
      await page.keyboard.type('A note');
      await notes.getByRole('button', { name: 'Read' }).click();
      assert.equal(await notes.locator('.notes-read').textContent(), 'A note');
      const deskFile = () => page.evaluate(async () => {
        try {
          const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('settings');
          return JSON.parse(await (await (await dir.getFileHandle('workspaces.json')).getFile()).text());
        } catch {
          return null;
        }
      });
      for (const end = Date.now() + 5000; ;) {
        const data = (await deskFile())?.workspaces[0]?.data;
        if (data?.notes === true && data.session.sgf.includes('B[aa]C[A note]')) break;
        assert.ok(Date.now() < end, 'the workspace is saved with its note');
        await page.waitForTimeout(50);
      }
      await page.reload();
      await page.locator('.play-result').waitFor({ state: 'attached' });
      await page.getByRole('tab', { name: 'Game', exact: true }).click();
      await page.getByRole('button', { name: 'New game' }).click();
      await page.getByText('Save this game’s notes and variations to Files before starting a new game?').waitFor();
      await page.getByRole('button', { name: 'Cancel' }).click();
      assert.equal(await page.locator('.play-result').count(), 1);
      await page.getByRole('button', { name: 'New game' }).click();
      await page.getByRole('button', { name: 'Save to Files' }).click();
      const saved = await page.locator('.play-end [role="status"]', { hasText: 'Saved as' }).textContent();
      const file = /Saved as (.+\.sgf), at the top of Files\./.exec(saved)[1];
      const text = await page.evaluate(async (f) => (await (await (await navigator.storage.getDirectory()).getFileHandle(f)).getFile()).text(), file);
      assert.match(text, /;B\[aa\]C\[A note\]/);
      await page.getByRole('button', { name: 'New game' }).click();
      await page.getByRole('button', { name: 'Start game' }).waitFor();
      assert.deepEqual(errors, []);
    });

    test('a game against a player of a rank: it needs a human network; the engine plays the rank’s move; the record names the rank', async () => {
      const { page, errors } = await open();
      await startEngine(page, FAKE);
      await openPlay(page);
      // The engine plays as KataGo unless a rank is chosen; a rank needs a human network beside the engine's own.
      assert.equal(await page.getByRole('radio', { name: 'KataGo' }).isChecked(), true);
      await page.getByRole('radio', { name: 'A player of a rank' }).check();
      await page.getByText('Browser engine has no human network beside its own. Choose one for it in Engines and start it again, then come back.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Start game' }).isDisabled(), true);
      assert.equal(await page.getByLabel('Strength').count(), 0, 'a rank has no strength to choose');
      // Started again with a human network, the game can start.
      await page.evaluate(async () => {
        const w = await (await (await navigator.storage.getDirectory()).getFileHandle('h.bin.gz', { create: true })).createWritable();
        await w.write('stand-in human');
        await w.close();
      });
      await startEngine(page, { ...FAKE, humanWeightsPath: '/h.bin.gz' });
      await page.locator('.play-no-human').waitFor({ state: 'detached' });
      assert.equal(await page.getByRole('button', { name: 'Start game' }).isDisabled(), false);
      assert.equal(await shown(page).locator('.play-setup [data-key="rank"]').inputValue(), '5k');
      assert.equal(await page.getByRole('radio', { name: 'Modern' }).isChecked(), true, 'modern openings unless the player chooses 2016’s');
      await shown(page).locator('.play-setup [data-key="rank"]').selectOption({ label: '3 dan' });
      await page.getByRole('radio', { name: 'Of 2016, before AlphaZero' }).check();
      await page.getByRole('radio', { name: '9×9' }).check();
      await page.getByLabel('Rules').selectOption({ label: 'Chinese' });
      await page.getByRole('button', { name: 'Start game' }).click();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      assert.deepEqual(await cards(page), ['*1You vs a 3 dan player (2016 openings)']);
      assert.match(await page.locator('.play-side').textContent(), /komi 7\.5 · as a 3 dan player \(2016 openings\)/);
      // F7, a point on no axis of the board (a symmetric position keeps only one of each set of mirror-image points).
      // The stand-in's search ranks A9 first, but its human policy plays J1, and the rank's move is the one played.
      await playKeys(page, ['ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp']);
      await page.locator('.play-board .sm-goban-stone.is-white[data-x="8"][data-y="8"]').waitFor();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 1]);
      assert.equal(await page.locator('.play-board .sm-goban-stone.is-white[data-x="0"][data-y="0"]').count(), 0);
      // Passing is left to the search: after a pass the stand-in passes, whatever its human policy says.
      await page.getByRole('button', { name: 'Pass' }).click();
      await page.locator('.play-result').waitFor();
      assert.match(await status(page).textContent(), /^Game over\. Browser engine passed\.$/);
      // The record names the rank, in the engine's name and as its rank.
      await page.getByRole('button', { name: 'Save to Files' }).click();
      const saved = await page.locator('.play-end [role="status"]', { hasText: 'Saved as' }).textContent();
      const file = /Saved as (.+\.sgf), at the top of Files\./.exec(saved)[1];
      const text = await page.evaluate(async (f) => (await (await (await navigator.storage.getDirectory()).getFileHandle(f)).getFile()).text(), file);
      assert.match(text, /PB\[Player\]PW\[Browser engine as a 3 dan player \(2016 openings\)\]WR\[3d\]DT\[/);
      assert.match(text, /;B\[fc\]\n;W\[ii\]\n;B\[\]\n;W\[\]\)/);
      // A new game remembers the rank.
      await page.getByRole('button', { name: 'New game' }).click();
      await page.getByRole('button', { name: 'Start game' }).waitFor();
      assert.equal(await page.getByRole('radio', { name: 'A player of a rank' }).isChecked(), true);
      assert.equal(await shown(page).locator('.play-setup [data-key="rank"]').inputValue(), '3d');
      assert.equal(await page.getByRole('radio', { name: 'Of 2016, before AlphaZero' }).isChecked(), true);
      assert.deepEqual(errors, []);
    });

    test('two Play workspaces, each with its own game, splits and layout; shown by card and by key; closed, asking first', async () => {
      const { page, errors } = await open();
      await startEngine(page, FAKE);
      // The Play preset: the goban, with the game panel beside it.
      await openPlay(page);
      assert.deepEqual(await shown(page).getByRole('tab').allTextContents(), ['Goban', 'Game']);
      assert.equal(await divider(page).getAttribute('aria-valuenow'), '66');
      await newGame(page);
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      await playKeys(page, ['ArrowUp']);
      await shown(page).locator('.sm-goban-stone.is-white[data-x="0"][data-y="0"]').waitFor();
      // A second, playing White on 13×13: the engine moves first there.
      await openPlay(page);
      await newGame(page, { size: '13×13', colour: 'White' });
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 0]);
      assert.deepEqual(await cards(page), ['1You vs Browser engine', '*2You vs Browser engine']);
      // Its split moved by keyboard; the first's stays.
      await divider(page).focus();
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
      assert.equal(await divider(page).getAttribute('aria-valuenow'), '56');
      // Shown by card: the first game, as it was.
      await (await workspacesBar(page)).getByRole('button', { name: 'Workspace 1: You vs Browser engine' }).click();
      assert.deepEqual(await cards(page), ['*1You vs Browser engine', '2You vs Browser engine']);
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 1]);
      assert.equal(await divider(page).getAttribute('aria-valuenow'), '66');
      // Shown by key; a key typed in a field is the field's.
      await page.keyboard.press('2');
      assert.deepEqual(await cards(page), ['1You vs Browser engine', '*2You vs Browser engine']);
      assert.equal(await divider(page).getAttribute('aria-valuenow'), '56');
      await page.keyboard.press('9');
      assert.deepEqual(await cards(page), ['1You vs Browser engine', '*2You vs Browser engine'], 'no ninth workspace');
      // The Layouts bar: the presets, Reset splits, and the workspace's engine.
      const layouts = await layoutsBar(page);
      assert.match(await layouts.textContent(), /Engine Browser engine, 1 visit a move/);
      assert.equal(await layouts.getByRole('button', { name: 'Play', exact: true }).getAttribute('aria-pressed'), 'true');
      await layouts.getByRole('button', { name: 'Reset splits' }).click();
      assert.equal(await divider(page).getAttribute('aria-valuenow'), '66');
      await layouts.getByRole('button', { name: 'Game below' }).click();
      assert.equal(await divider(page).getAttribute('aria-orientation'), 'horizontal');
      assert.equal(await shown(page).locator('.play-status').textContent(), 'Your move.', 'the panels are kept, not rebuilt');
      // Engines lists the workspaces playing its engine, in this tab.
      await appsBar(page);
      await page.locator('#bar-apps').getByRole('button', { name: 'Engines' }).click();
      await page.locator('.eng-tabwork-list', { hasText: '2 · You vs Browser engine' }).waitFor();
      assert.match(await page.locator('.sheet').textContent(), /Workspaces in this tab using it1 · You vs Browser engine2 · You vs Browser engine/);
      await page.getByRole('button', { name: 'Close Engines' }).click();
      // Closing a game in progress asks first.
      const bar = await workspacesBar(page);
      await bar.getByRole('button', { name: 'Close workspace 1, You vs Browser engine' }).click();
      await bar.getByText('Close 1, You vs Browser engine? Its game in progress is lost.').waitFor();
      await bar.getByRole('button', { name: 'Keep it' }).click();
      assert.equal((await cards(page)).length, 2);
      await bar.getByRole('button', { name: 'Close workspace 1, You vs Browser engine' }).click();
      await bar.getByRole('button', { name: 'Close', exact: true }).click();
      assert.deepEqual(await cards(page), ['*1You vs Browser engine']);
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 0], 'the 13×13 game is left');
      // A workspace with no game closes at once; with none left, the Apps bar shows again.
      await shown(page).getByRole('button', { name: 'Resign' }).click();
      await shown(page).getByRole('button', { name: 'Resign' }).click();
      await bar.getByRole('button', { name: /^Close workspace 1/ }).click();
      await page.locator('#bar-apps').waitFor();
      assert.equal(await page.locator('.desk-workspace').count(), 0);
      assert.equal(await page.locator('.desk-empty').isVisible(), true);
      assert.deepEqual(errors, []);
    });

    test('the workspaces, their splits and a game in progress come back after a reload', async () => {
      const { page, errors } = await open();
      await startEngine(page, FAKE);
      await openPlay(page);
      await newGame(page);
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      await playKeys(page, ['ArrowUp']);
      await shown(page).locator('.sm-goban-stone.is-white[data-x="0"][data-y="0"]').waitFor();
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      await openPlay(page);
      await divider(page).focus();
      await page.keyboard.press('End');
      const end = await divider(page).getAttribute('aria-valuenow');
      await page.keyboard.press('1');
      // Saved as they change: wait for the file to say what the page shows. (Polled here: waitForFunction takes an async
      // predicate's promise as true, without waiting for it.)
      const saved = () => page.evaluate(async () => {
        try {
          const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('settings');
          const desk = JSON.parse(await (await (await dir.getFileHandle('workspaces.json')).getFile()).text());
          return desk.current === 'w1' && desk.workspaces.length === 2 && desk.workspaces[0].data.game.moves.length === 2;
        } catch {
          return false;
        }
      });
      for (const end = Date.now() + 5000; !(await saved()); ) {
        assert.ok(Date.now() < end, 'the workspaces are saved within 5 s');
        await page.waitForTimeout(50);
      }
      await page.reload();
      await page.locator('.desk-workspace').nth(1).waitFor({ state: 'attached' });
      assert.deepEqual(await cards(page), ['*1You vs Browser engine', '2New game']);
      assert.equal(await page.locator('#bar-apps').isHidden(), true, 'the workspace shows, not the Apps bar');
      assert.deepEqual([await stones(page, 'black'), await stones(page, 'white')], [1, 1]);
      assert.equal(await shown(page).locator('.sm-goban-last[data-x="0"][data-y="0"]').count(), 1);
      await page.keyboard.press('2');
      assert.equal(await divider(page).getAttribute('aria-valuenow'), end);
      // The game goes on, once its engine runs (a reload may have stopped it).
      await page.keyboard.press('1');
      const running = await page.evaluate(async () => {
        const { hostClient } = await import('./js/engines/client.js');
        const c = await hostClient();
        await new Promise((r) => setTimeout(r, 0));
        return c.status.engines.some((e) => e.id === 'browser' && e.state === 'running');
      });
      if (!running) await startEngine(page, FAKE);
      await status(page).filter({ hasText: 'Your move.' }).waitFor();
      await playKeys(page, ['ArrowUp', 'ArrowLeft', 'ArrowLeft']);
      await page.waitForFunction(() => document.querySelectorAll('.desk-workspace:not([inert]) .sm-goban-stone.is-white:not(.is-ghost)').length === 2);
      assert.deepEqual(errors, []);
    });
  });
}
