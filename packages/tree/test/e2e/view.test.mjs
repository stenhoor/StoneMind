// <sm-game-tree> in real browsers (step 4 of docs/StoneMind-App-Build-Plan-M5.md): drawn where the model puts it,
// chosen by click and key, following only when it may not choose, the current node scrolled into view, and the time
// it takes on a 300-move game with variations.
//
//   npm run e2e -w @stonemind/tree                                  # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/tree # as CI runs it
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
  url = `http://localhost:${server.address().port}/packages/tree/test/browser/index.html`;
});
after(() => server?.close());

// start - m1 - m2* - m3, with a two-move variation at m2 (v1, v2) and one at m1 (w1), pushed below it.
const SMALL = { name: 'start', children: [{ name: 'm1', children: [{ name: 'm2*', children: [{ name: 'm3', children: [] }] }, { name: 'v1', children: [{ name: 'v2', children: [] }] }] }, { name: 'w1', children: [] }] };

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

    const open = async (root, options) => {
      await page?.close();
      page = await browser.newPage({ viewport: { width: 900, height: 600 } });
      errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.waitForSelector('body[data-ready="true"]');
      return page.evaluate(([r, o]) => kit.mount(r, o), [root, options]);
    };
    const options = () => page.getByRole('option');
    const selected = () => page.evaluate(() => document.getElementById(view.getAttribute('aria-activedescendant'))?.getAttribute('aria-label'));

    test('drawn where the model puts it: a listbox of the nodes, labelled, the current one ringed', async () => {
      const size = await open(SMALL, { current: 2 });
      assert.equal(await options().count(), size);
      assert.equal(await page.getByRole('listbox', { name: 'Game tree' }).count(), 1);
      // Each node's centre as drawn, against the model's.
      const drawn = await page.evaluate(() => {
        const box = view.querySelector('svg').getBoundingClientRect();
        return [...view.querySelectorAll('[data-id]')].map((g) => {
          const r = g.querySelector('.sm-game-tree-disc').getBoundingClientRect();
          return { id: Number(g.dataset.id), x: Math.round(r.left + r.width / 2 - box.left), y: Math.round(r.top + r.height / 2 - box.top) };
        });
      });
      const model = await page.evaluate(() => kit.treeDrawing(index, kit.laneLayout(index)).at);
      for (const d of drawn) assert.deepEqual([d.x, d.y], [model[d.id].x, model[d.id].y], `node ${d.id}`);
      assert.equal(await selected(), 'Node m2*');
      assert.equal(await page.locator('[aria-selected="true"]').count(), 1);
      // Labels, tones and the dot.
      assert.equal(await page.locator('[data-id="2"] .sm-game-tree-label').textContent(), '2');
      assert.equal(await page.locator('[data-id="2"].is-light .sm-game-tree-dot').count(), 1);
      assert.equal(await page.locator('.sm-game-tree-dot').count(), 1);
      assert.equal(await page.locator('[data-id="0"] rect').count(), 1, 'the start, a square');
      const ring = await page.locator('.sm-game-tree-ring').boundingBox();
      const node = await page.locator('[data-id="2"] .sm-game-tree-disc').boundingBox();
      assert.ok(Math.abs(ring.x + ring.width / 2 - (node.x + node.width / 2)) < 1 && Math.abs(ring.y + ring.height / 2 - (node.y + node.height / 2)) < 1, 'the ring on it');
      assert.deepEqual(errors, []);
    });

    test('chosen by click and by key; keys with a modifier are left to the page; following only, nothing is chosen', async () => {
      await open(SMALL);
      await page.locator('[aria-label="Node v1"]').click();
      assert.equal(await selected(), 'Node v1');
      await page.locator('sm-game-tree').focus();
      const steps = [['ArrowUp', 'Node m2*'], ['ArrowRight', 'Node m3'], ['ArrowLeft', 'Node m2*'], ['ArrowDown', 'Node v1'], ['End', 'Node v2'], ['Home', 'Node start'], ['ArrowRight', 'Node m1'], ['ArrowDown', 'Node w1'], ['ArrowDown', 'Node w1']];
      for (const [k, want] of steps) {
        await page.keyboard.press(k);
        assert.equal(await selected(), want, k);
      }
      // Shift and an arrow are the page's (the player's keys): the tree leaves them.
      const left = await page.evaluate(() => {
        const e = new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true, bubbles: true, cancelable: true });
        view.dispatchEvent(e);
        return !e.defaultPrevented;
      });
      assert.equal(left, true);
      assert.equal(await selected(), 'Node w1');
      assert.deepEqual(await page.evaluate(() => chosen.length), 9, 'the last Down went nowhere, and asked for nothing');

      await open(SMALL, { choosable: false });
      assert.equal(await page.locator('sm-game-tree').getAttribute('aria-readonly'), 'true');
      await page.locator('[aria-label="Node v1"]').click();
      await page.locator('sm-game-tree').focus();
      await page.keyboard.press('ArrowRight');
      assert.deepEqual(await page.evaluate(() => chosen), []);
      assert.equal(await selected(), 'Node start');
      assert.deepEqual(errors, []);
    });

    test('the current node is scrolled into view; a 300-move game with variations draws and moves quickly', async () => {
      await open({ name: 'start', children: [] });
      const times = await page.evaluate(() => {
        const out = {};
        for (const [label, variations] of [['one', 1], ['three', 3]]) {
          const root = kit.game(300, variations, 10);
          const t0 = performance.now();
          const n = kit.mount(root);
          // Reading a size makes the browser lay the drawing out, so the time includes that.
          void view.querySelector('svg').getBoundingClientRect();
          const t1 = performance.now();
          // Then the last move of the main line, and back to the start: each a change of the current node, laid out.
          view.current = index.lineEnd(index.root);
          void view.querySelector('.sm-game-tree-ring').getBoundingClientRect();
          const t2 = performance.now();
          view.current = index.root;
          void view.querySelector('.sm-game-tree-ring').getBoundingClientRect();
          const t3 = performance.now();
          out[label] = { nodes: n, show: Math.round(t1 - t0), move: Math.round(Math.max(t2 - t1, t3 - t2) * 10) / 10 };
        }
        return out;
      });
      console.log(`${name}: ${JSON.stringify(times)}`);
      assert.equal(times.one.nodes, 3301);
      assert.equal(times.three.nodes, 9301);
      // Generous bounds: they catch a drawing gone slow by an order, not a slow machine.
      assert.ok(times.one.show < 2000 && times.three.show < 5000, JSON.stringify(times));
      assert.ok(times.one.move < 50 && times.three.move < 100, JSON.stringify(times));

      // Scrolled into view: the main line's end, far to the right, and a deep variation's end, far below.
      await page.evaluate(() => (view.current = index.lineEnd(index.root)));
      const shows = (id) => page.evaluate((i) => {
        const v = view.getBoundingClientRect();
        const r = view.querySelector(`[data-id="${i}"]`).getBoundingClientRect();
        return r.left >= v.left && r.right <= v.right && r.top >= v.top && r.bottom <= v.bottom;
      }, id);
      assert.equal(await shows(await page.evaluate(() => index.lineEnd(index.root))), true);
      const deep = await page.evaluate(() => index.lineEnd(index.children(index.children(index.root)[0])[3]));
      await page.evaluate((i) => (view.current = i), deep);
      assert.equal(await shows(deep), true);
      assert.ok(await page.evaluate(() => view.scrollTop > 0));
      assert.deepEqual(errors, []);
    });
  });
}
