// <sm-tiles> in real browsers (step 2 of docs/StoneMind-App-Build-Plan-M4.md).
//
//   npm run e2e -w @stonemind/workspace                                  # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/workspace # as CI runs it
//
// STONEMIND_CHROMIUM points at another Chromium. The page (test/browser/index.html) is served from the repository's
// root, so it can load the brand's stylesheets.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as playwright from 'playwright';

const BROWSERS = (process.env.BROWSERS ?? 'chromium').split(',').map((s) => s.trim()).filter(Boolean);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json' };

let server;
let url;
before(async () => {
  server = createServer(async (req, res) => {
    const file = join(ROOT, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    let body;
    try {
      body = await readFile(file);
    } catch {
      return res.writeHead(404).end();
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://localhost:${server.address().port}/packages/workspace/test/browser/index.html`;
});
after(() => server?.close());

const LABELS = { goban: 'Goban', analysis: 'Analysis', tree: 'Game tree', notes: 'Notes', coach: 'Coach' };

for (const name of BROWSERS) {
  describe(name, () => {
    let browser;
    let page;
    let errors;
    before(async () => {
      const executablePath = name === 'chromium' ? process.env.STONEMIND_CHROMIUM : undefined;
      browser = await playwright[name].launch(executablePath ? { executablePath } : {});
    });
    after(() => browser?.close());

    /** The page, with the design's Review layout mounted: goban left; analysis above game tree and notes. */
    const open = async (closable = []) => {
      await page?.close();
      page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
      errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.waitForSelector('body[data-ready="true"]');
      await page.evaluate(({ labels, closable }) => {
        const { split, tile, openWorkspace } = kit;
        const layout = split('s1', 'right', 0.62, tile('t1', ['goban']), split('s2', 'below', 0.5, tile('t2', ['analysis']), split('s3', 'right', 0.5, tile('t3', ['tree']), tile('t4', ['notes']))));
        kit.mount(openWorkspace('w1', 'Game', { id: 'review', name: 'Review', type: 'review', layout }), labels, closable);
      }, { labels: LABELS, closable });
    };
    /** Each tile's box, relative to the element, as drawn; and as the model places it. */
    const drawn = () =>
      page.evaluate(() => {
        const host = tiles.getBoundingClientRect();
        return Object.fromEntries([...tiles.querySelectorAll('.sm-tile:not([hidden])')].map((t) => {
          const r = t.getBoundingClientRect();
          return [t.dataset.tile, { x: r.left - host.left, y: r.top - host.top, width: r.width, height: r.height }];
        }));
      });
    const modelled = () =>
      page.evaluate(() => {
        const box = { x: 0, y: 0, width: tiles.clientWidth, height: tiles.clientHeight };
        const at = kit.rects(tiles.workspace.layout, box, kit.TILE_GAP);
        return Object.fromEntries(kit.tiles(tiles.workspace.layout).map((t) => [t.id, at.get(t.id)]));
      });
    const near = (a, b, what) => {
      assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), what);
      for (const [id, r] of Object.entries(a)) for (const k of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(r[k] - b[id][k]) <= 1, `${what}: ${id}.${k} drawn ${r[k]}, modelled ${b[id][k]}`);
    };
    const ratio = (split) => page.evaluate((id) => kit.find(tiles.workspace.layout, id).ratio, split);
    const changes = () => page.evaluate(() => changes.map((c) => c.cause));

    test('tiles are placed as the model places them, at each profile’s width, with tabs, panels and dividers', async () => {
      await open();
      near(await drawn(), await modelled(), '1000×600');
      // The box at a phone's, a tablet's and a wide desktop's size: placed again when the size changes.
      for (const [width, height] of [[390, 700], [900, 600], [1400, 800]]) {
        await page.evaluate(([w, h]) => Object.assign(document.getElementById('box').style, { width: `${w}px`, height: `${h}px` }), [width, height]);
        await page.waitForFunction((w) => Math.abs(tiles.querySelector('[data-tile="t1"]').getBoundingClientRect().width - (w - 8) * 0.62) < 1, width);
        near(await drawn(), await modelled(), `${width}×${height}`);
      }
      // Each tile: a tablist with its tab selected, and its panel showing in a tabpanel labelled by the tab.
      assert.equal(await page.getByRole('tab', { name: 'Game tree' }).getAttribute('aria-selected'), 'true');
      assert.equal(await page.getByRole('tabpanel', { name: 'Game tree' }).locator('h2').textContent(), 'Game tree');
      assert.equal(await page.getByRole('tablist').count(), 4);
      // A divider for each split, as a window splitter.
      const s1 = page.getByRole('separator', { name: 'Resize Goban and Analysis, Game tree, Notes' });
      assert.equal(await s1.getAttribute('aria-orientation'), 'vertical');
      assert.equal(await s1.getAttribute('aria-valuenow'), '62');
      assert.equal(await page.getByRole('separator', { name: 'Resize Analysis and Game tree, Notes' }).getAttribute('aria-orientation'), 'horizontal');
      assert.deepEqual(await changes(), []);
      assert.deepEqual(errors, []);
    });

    test('splits move by pointer and by keyboard, and no tile is made smaller than the minimum', async () => {
      await open();
      const s1 = page.locator('[data-split="s1"]');
      const box = await page.locator('#box').boundingBox();
      const grip = await s1.boundingBox();
      // Drag the goban's split to 300px from the left: the goban gets what's left of the gap's middle.
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 300, box.y + 300, { steps: 5 });
      await page.mouse.up();
      assert.ok(Math.abs((await ratio('s1')) - (300 - 4) / 992) < 0.002, `ratio ${await ratio('s1')}`);
      assert.deepEqual(await changes(), ['ratio'], 'one change, when the drag ends');
      near(await drawn(), await modelled(), 'after the drag');
      // Dragged far right, the game tree and notes side by side keep their minimum widths: 160 + 8 + 160.
      await page.mouse.move(box.x + 300, box.y + 300);
      await page.mouse.down();
      await page.mouse.move(box.x + 990, box.y + 300, { steps: 5 });
      await page.mouse.up();
      const right = await page.locator('[data-tile="s3"], [data-tile="t3"]').first().boundingBox();
      assert.ok(Math.abs(right.width - 160) < 1, `the game tree is ${right.width}px wide`);
      // A press on the divider that doesn't move it changes nothing.
      const before = await ratio('s1');
      const g = await s1.boundingBox();
      await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
      assert.equal(await ratio('s1'), before);
      assert.deepEqual(await changes(), ['ratio', 'ratio']);
      // The keyboard: down and up by a step, Home and End to the fitted ends (each tile at least 120px high).
      const s2 = page.getByRole('separator', { name: /^Resize Analysis/ });
      await s2.focus();
      await page.keyboard.press('ArrowDown');
      assert.ok(Math.abs((await ratio('s2')) - 0.52) < 1e-9);
      assert.equal(await s2.getAttribute('aria-valuenow'), '52');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      assert.ok(Math.abs((await ratio('s2')) - 0.48) < 1e-9);
      await page.keyboard.press('Home');
      assert.ok(Math.abs((await ratio('s2')) - 120 / 592) < 1e-9);
      await page.keyboard.press('End');
      assert.ok(Math.abs((await ratio('s2')) - (1 - 120 / 592)) < 1e-9);
      // ArrowLeft does nothing to a split between parts above and below.
      await page.keyboard.press('ArrowLeft');
      assert.deepEqual((await changes()).length, 2 + 5);
      assert.deepEqual(errors, []);
    });

    test('tabs show by click and by keyboard, with one tab of each tile in the Tab order; the tile used takes the focus', async () => {
      await open();
      await page.evaluate(() => (tiles.workspace = kit.withLayout(tiles.workspace, kit.addTab(tiles.workspace.layout, 't4', 'coach'))));
      // Registered after the workspace that names it: its tab and panel follow.
      await page.evaluate(() => {
        const el = document.createElement('p');
        el.textContent = 'The coach';
        tiles.setPanel('coach', el, 'Coach');
      });
      const coach = page.getByRole('tab', { name: 'Coach' });
      assert.equal(await coach.getAttribute('aria-selected'), 'true');
      assert.equal(await page.getByRole('tabpanel', { name: 'Coach' }).textContent(), 'The coach');
      assert.equal(await page.locator('[data-tile="t4"] [role="tabpanel"]:not([hidden])').count(), 1);
      // Click: Notes shows, Coach hides. The press takes the tile's focus, which draws it again: the nodes under the
      // pointer must be the same ones when the press ends, or WebKit sends no click.
      await page.evaluate(() => (window.notesText = tiles.querySelector('[data-panel="notes"]').firstChild));
      await page.getByRole('tab', { name: 'Notes' }).click();
      assert.equal(await page.evaluate(() => tiles.querySelector('[data-panel="notes"]').firstChild === window.notesText), true, 'the tab’s text node is kept');
      assert.equal(await page.getByRole('tab', { name: 'Notes' }).getAttribute('aria-selected'), 'true');
      assert.equal(await page.getByRole('tabpanel', { name: 'Coach' }).isVisible(), false);
      assert.deepEqual(await changes(), ['focus', 'tab'], 'the tile was focused by the click, then the tab shown');
      assert.equal(await page.evaluate(() => tiles.workspace.focus), 't4');
      assert.equal(await page.locator('[data-tile="t4"]').getAttribute('class'), 'sm-tile sm-glass is-focused');
      // Keyboard: arrows wrap, Home and End; the focus follows the tab shown; only the shown tab is in the Tab order.
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Coach');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Notes');
      await page.keyboard.press('End');
      assert.equal(await coach.getAttribute('aria-selected'), 'true');
      await page.keyboard.press('Home');
      assert.equal(await page.getByRole('tab', { name: 'Notes' }).getAttribute('tabindex'), '0');
      assert.equal(await coach.getAttribute('tabindex'), '-1');
      // Into another tile by keyboard: it takes the focus.
      await page.getByRole('textbox', { name: 'Analysis text' }).focus();
      assert.equal(await page.evaluate(() => tiles.workspace.focus), 't2');
      assert.deepEqual(errors, []);
    });

    test('maximise and restore; a panel keeps its own element and state when the layout changes', async () => {
      await open();
      await page.getByRole('textbox', { name: 'Goban text' }).fill('kept');
      await page.getByRole('button', { name: 'Maximise Game tree' }).click();
      const box = await page.locator('#box').boundingBox();
      const t3 = await page.locator('[data-tile="t3"]').boundingBox();
      assert.deepEqual([t3.width, t3.height], [box.width, box.height]);
      assert.equal(await page.locator('.sm-tile:not([hidden])').count(), 1);
      assert.equal(await page.locator('.sm-tiles-divider:not([hidden])').count(), 0);
      const toggle = page.getByRole('button', { name: 'Restore the layout' });
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Restore the layout', 'the focus stays on the button');
      await toggle.click();
      near(await drawn(), await modelled(), 'restored');
      assert.equal(await page.locator('.sm-tiles-divider:not([hidden])').count(), 3);
      assert.deepEqual((await changes()).filter((c) => c !== 'focus'), ['maximise', 'restore']);
      // The goban moved to a tab of the analysis tile: the same element, with its text.
      await page.evaluate(() => {
        window.gobanElement = tiles.querySelector('[data-name="goban"]');
        tiles.workspace = kit.withLayout(tiles.workspace, kit.moveTab(tiles.workspace.layout, 'goban', 't2'));
      });
      assert.equal(await page.locator('[data-tile="t1"]').count(), 0, 'the empty tile is gone');
      assert.equal(await page.locator('.sm-tiles-divider').count(), 2);
      assert.equal(await page.evaluate(() => tiles.querySelector('[data-tile="t2"] [data-name="goban"]') === window.gobanElement), true);
      assert.equal(await page.getByRole('textbox', { name: 'Goban text' }).inputValue(), 'kept');
      near(await drawn(), await modelled(), 'after the move');
      assert.deepEqual(errors, []);
    });

    test('a closable panel closes by its tile’s button or Delete on its tab; the others have neither', async () => {
      await open(['analysis', 'tree', 'notes']);
      // Notes and the game tree as tabs of one tile, so closing one leaves the tile.
      await page.evaluate(() => (tiles.workspace = kit.withLayout(tiles.workspace, kit.moveTab(tiles.workspace.layout, 'notes', 't3'))));
      assert.equal(await page.locator('[data-tile="t1"] .sm-tile-close').isHidden(), true, 'the goban can’t be closed');
      await page.getByRole('tab', { name: 'Goban' }).focus();
      await page.keyboard.press('Delete');
      assert.equal(await page.getByRole('tab', { name: 'Goban' }).count(), 1);

      // The tile's button closes the panel it shows; a tile left empty goes.
      await page.getByRole('button', { name: 'Close Analysis' }).click();
      assert.equal(await page.locator('[data-tile="t2"]').count(), 0);
      assert.equal(await page.locator('.sm-tiles-divider').count(), 1, 'the goban beside the game tree and notes');
      near(await drawn(), await modelled(), 'after closing');
      const closed = await page.evaluate(() => changes.filter((c) => c.cause === 'close').map((c) => c.panel));
      assert.deepEqual(closed, ['analysis']);

      // Delete on a tab closes it; its tile shows the next tab, which takes the focus.
      await page.getByRole('tab', { name: 'Game tree' }).click();
      await page.keyboard.press('Delete');
      assert.equal(await page.getByRole('tab', { name: 'Game tree' }).count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Notes');
      assert.equal(await page.getByRole('tab', { name: 'Notes' }).getAttribute('aria-selected'), 'true');
      assert.deepEqual(await page.evaluate(() => kit.panels(tiles.workspace.layout)), ['goban', 'notes']);
      assert.deepEqual(errors, []);
    });

    test('panels arranged by the player: a tab dragged to join a tile or to a tile of its own; the Move menu by keyboard, with an app’s action', async () => {
      await open();
      const arranged = () => page.evaluate(() => kit.tiles(tiles.workspace.layout).map((t) => t.panels.join('+')));
      const centre = async (locator) => {
        const b = await locator.boundingBox();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      };
      /** Drags a tab to a point, checking where the tiles say it would go before letting go. */
      const drag = async (tab, to, mark) => {
        const from = await centre(page.getByRole('tab', { name: tab }));
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(from.x + 10, from.y + 10, { steps: 2 });
        await page.mouse.move(to.x, to.y, { steps: 5 });
        assert.deepEqual(await page.evaluate(() => [...tiles.querySelectorAll('[data-drop]')].map((t) => `${t.dataset.tile}:${t.dataset.drop}`)), [mark]);
        await page.mouse.up();
        assert.equal(await page.locator('[data-drop]').count(), 0);
      };
      // Notes keeps what was typed in it, wherever it goes.
      await page.getByRole('textbox', { name: 'Notes text' }).fill('kept');

      // Onto Analysis's tabs: they share its tile, and Notes's tile goes.
      const analysisHeader = await page.locator('[data-tile="t2"] .sm-tile-header').boundingBox();
      await drag('Notes', { x: analysisHeader.x + analysisHeader.width - 160, y: analysisHeader.y + analysisHeader.height / 2 }, 't2:join');
      assert.deepEqual(await arranged(), ['goban', 'analysis+notes', 'tree']);
      // Onto the goban's panel, near its bottom edge: a tile of its own below the goban.
      const board = await page.locator('[data-tile="t1"] .sm-tile-body').boundingBox();
      await drag('Notes', { x: board.x + board.width / 2, y: board.y + board.height - 30 }, 't1:below');
      assert.deepEqual(await arranged(), ['goban', 'notes', 'analysis', 'tree']);
      assert.equal(await page.getByRole('textbox', { name: 'Notes text' }).inputValue(), 'kept');
      near(await drawn(), await modelled(), 'after dragging');

      // By keyboard: Shift+F10 on a tab opens its Move menu, on the first move; End and Enter join Analysis.
      await page.getByRole('tab', { name: 'Game tree' }).focus();
      await page.keyboard.press('Shift+F10');
      const menu = page.getByRole('menu', { name: 'Move Game tree' });
      assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), ['Join Goban', 'Join Notes', 'Join Analysis']);
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Join Goban');
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      assert.deepEqual(await arranged(), ['goban', 'notes', 'analysis+tree']);
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Game tree', 'the moved tab has the focus');
      // The tile's Move button: a tile of its own for one of two panels; Escape closes the menu, back on the button.
      const move = page.getByRole('button', { name: 'Move Game tree' });
      await move.click();
      assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), ['Own tile, to the right', 'Own tile, below', 'Join Goban', 'Join Notes']);
      assert.equal(await move.getAttribute('aria-expanded'), 'true');
      await page.keyboard.press('Escape');
      assert.equal(await menu.count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Move Game tree');
      await move.click();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      assert.deepEqual(await arranged(), ['goban', 'notes', 'analysis', 'tree']);
      assert.ok((await changes()).filter((c) => c === 'move').length === 4);
      near(await drawn(), await modelled(), 'after the menu');
      // An action the app registers for a panel comes after the moves; choosing it closes the menu and runs it.
      await page.evaluate(() => {
        const el = tiles.querySelector('.test-panel[data-name="tree"]');
        tiles.setPanel('tree', el, 'Game tree', { actions: [{ label: 'Open elsewhere', run: () => (window.ran = (window.ran ?? 0) + 1) }] });
      });
      await move.click();
      assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), ['Join Goban', 'Join Notes', 'Join Analysis', 'Open elsewhere']);
      await page.keyboard.press('End');
      await page.keyboard.press('Enter');
      assert.equal(await menu.count(), 0);
      assert.equal(await page.evaluate(() => window.ran), 1);
      assert.deepEqual(await arranged(), ['goban', 'notes', 'analysis', 'tree']);
      assert.deepEqual(errors, []);
    });
  });
}
