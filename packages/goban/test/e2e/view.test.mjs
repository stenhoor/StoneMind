// The goban's drawing and input in real browsers (step 4 of docs/StoneMind-App-Build-Plan-M2.md).
//
//   npm run e2e -w @stonemind/goban                                  # Chromium
//   BROWSERS=chromium,firefox,webkit npm run e2e -w @stonemind/goban # as CI runs it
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
  url = `http://localhost:${server.address().port}/packages/goban/test/browser/index.html`;
});
after(() => server?.close());

// A token's colour as the browser computes it, for comparing with computed fills and strokes.
const tokenColour = (page, name) =>
  page.evaluate((n) => {
    const probe = document.createElement('div');
    probe.style.color = `var(--${n})`;
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, name);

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

    const open = async (size = { width: 800, height: 800 }) => {
      await page?.close();
      page = await browser.newPage({ viewport: size });
      errors = [];
      page.on('pageerror', (e) => errors.push(e));
      await page.goto(url);
      await page.waitForSelector('body[data-ready="true"]');
    };
    const count = (selector) => page.locator(`#tile ${selector}`).count();
    // Mounts a view and draws a board from rows of `.`, `X` and `O`.
    const draw = (rows, state = {}, options = {}) =>
      page.evaluate(
        ({ rows, state, options }) => {
          const board = goban.Board.fromJSON({ width: rows[0].length, height: rows.length, stones: rows.join('\n'), captures: { B: 0, W: 0 } });
          const view = window.view && window.keep ? window.view : goban.mount(options);
          view.update({ board, ...state });
        },
        { rows, state, options },
      );
    const empty = (n) => Array(n).fill('.'.repeat(n));
    const centre = (p) => page.evaluate((p) => view.clientPoint(p), p);

    test('a 19×19 board on the brand\'s tokens: lines, star points, coordinates and stones', async () => {
      await open();
      const rows = empty(19);
      rows[15] = '...X...........O...';
      await draw(rows);
      assert.equal(await count('.sm-goban-line'), 38);
      assert.equal(await count('.sm-goban-line.is-edge'), 4);
      assert.equal(await count('.sm-goban-star'), 9);
      const labels = await page.locator('#tile .sm-goban-coordinate').allTextContents();
      assert.equal(labels.slice(0, 19).join(''), 'ABCDEFGHJKLMNOPQRST');
      assert.equal(labels.at(-1), '1');
      assert.equal(await count('.sm-goban-stone.is-black'), 1);
      assert.equal(await count('.sm-goban-stone.is-white'), 1);
      const style = (sel, prop) => page.locator(`#tile ${sel}`).first().evaluate((e, p) => getComputedStyle(e)[p], prop);
      assert.equal(await style('.sm-goban-stone.is-black', 'fill'), await tokenColour(page, 'stone-black'));
      assert.equal(await style('.sm-goban-stone.is-white', 'fill'), await tokenColour(page, 'stone-white'));
      assert.equal(await style('.sm-goban-board', 'backgroundColor'), await tokenColour(page, 'board'));
      assert.equal(await style('.sm-goban-line', 'stroke'), await tokenColour(page, 'board-line'));
      assert.equal(await style('.sm-goban-coordinate', 'fill'), await tokenColour(page, 'text'));
      // Another theme takes its own tokens.
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'night'));
      assert.equal(await style('.sm-goban-stone.is-white', 'fill'), await tokenColour(page, 'stone-white'));
      assert.equal(await style('.sm-goban-board', 'backgroundColor'), await tokenColour(page, 'board'));
      assert.deepEqual(errors, []);
    });

    test('it sizes itself to its tile, keeping its shape, and stays centred', async () => {
      await open();
      const box = () => page.locator('#tile .sm-goban-board').boundingBox();
      const tile = (w, h) => page.evaluate(([w, h]) => Object.assign(document.getElementById('tile').style, { width: `${w}px`, height: `${h}px` }), [w, h]);
      await draw(empty(19));
      await tile(400, 700);
      let b = await box();
      assert.deepEqual([Math.round(b.width), Math.round(b.height), Math.round(b.x), Math.round(b.y)], [400, 400, 0, 150]);
      await tile(700, 400);
      b = await box();
      assert.deepEqual([Math.round(b.width), Math.round(b.height), Math.round(b.x), Math.round(b.y)], [400, 400, 150, 0]);
      // A wide board in a square tile fills its width.
      await tile(600, 600);
      await draw(Array(9).fill('.'.repeat(19)));
      b = await box();
      assert.equal(Math.round(b.width), 600);
      assert.ok(b.height < 400 && Math.abs(b.y + b.height / 2 - 300) < 1);
    });

    test('a click on an empty point plays there, as the player to move; a stone shows under the pointer', async () => {
      await open();
      const rows = empty(19);
      rows[3] = '...X...............';
      await draw(rows, { toPlay: 'W' });
      const d4 = await centre({ x: 3, y: 15 });
      await page.mouse.move(d4.x, d4.y);
      assert.equal(await count('.sm-goban-stone.is-ghost.is-white'), 1);
      await page.mouse.click(d4.x, d4.y);
      // Near a point's edge still finds it.
      const q16 = await centre({ x: 15, y: 3 });
      const step = (await centre({ x: 16, y: 3 })).x - q16.x;
      await page.mouse.click(q16.x + step * 0.4, q16.y - step * 0.4);
      // An occupied point, and a board without a player to move, do nothing.
      const d16 = await centre({ x: 3, y: 3 });
      await page.mouse.click(d16.x, d16.y);
      await draw(rows);
      await page.mouse.click(d4.x, d4.y);
      assert.equal(await count('.sm-goban-stone.is-ghost'), 0);
      assert.deepEqual(await page.evaluate(() => window.plays), [
        { point: { x: 3, y: 15 }, color: 'W' },
        { point: { x: 15, y: 3 }, color: 'W' },
      ]);
    });

    test('a board that takes no moves is an image: no focus, ghost stone or plays, even with a player to move', async () => {
      await open();
      const board = page.locator('#tile svg');
      await draw(empty(9), { toPlay: 'B' });
      assert.deepEqual([await board.getAttribute('role'), await board.getAttribute('tabindex')], ['application', '0']);
      await draw(empty(9), { toPlay: 'B' }, { interactive: false, label: 'Preview' });
      assert.deepEqual([await board.getAttribute('role'), await board.getAttribute('tabindex'), await board.getAttribute('aria-roledescription')], ['img', null, null]);
      assert.equal(await page.getByRole('img', { name: 'Preview' }).count(), 1);
      const e5 = await centre({ x: 4, y: 4 });
      await page.mouse.move(e5.x, e5.y);
      await page.mouse.click(e5.x, e5.y);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      assert.equal(await count('.sm-goban-stone.is-ghost'), 0);
      assert.deepEqual(await page.evaluate(() => window.plays), []);
      assert.deepEqual(errors, []);
    });

    test('the keyboard: Tab to the board, arrows move a cursor, Enter plays; the point is announced', async () => {
      await open();
      await draw(empty(9), { toPlay: 'B' });
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('sm-goban-board')), true);
      // The first arrow puts the cursor on the centre; the next ones move it, and it stops at the edge.
      await page.keyboard.press('ArrowUp');
      assert.equal(await page.locator('#tile .sm-goban-status').textContent(), 'E5, empty');
      for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await page.keyboard.press(key);
      assert.equal(await page.locator('#tile .sm-goban-status').textContent(), 'A4, empty');
      assert.equal(await page.locator('#tile .sm-goban-cursor').evaluate((e) => getComputedStyle(e).display), 'inline');
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press(' ');
      assert.deepEqual(await page.evaluate(() => window.plays), [
        { point: { x: 0, y: 5 }, color: 'B' },
        { point: { x: 1, y: 5 }, color: 'B' },
      ]);
      // Without a player to move, the board leaves the tab order.
      await draw(empty(9));
      assert.equal(await page.locator('#tile .sm-goban-board').getAttribute('tabindex'), '-1');
      assert.equal(await page.locator('#tile .sm-goban-board').getAttribute('aria-disabled'), 'true');
    });

    test('stones are picked, by click and by keyboard, when the board asks for them; empty points and plays are not', async () => {
      await open();
      await draw(['X.O..', '.....', '.....', '.....', '.....'], { pickStones: true });
      const board = page.locator('#tile .sm-goban-board');
      assert.equal(await board.getAttribute('tabindex'), '0', 'picking takes the keyboard, with no player to move');
      for (const p of [{ x: 0, y: 0 }, { x: 1, y: 0 }]) {
        const c = await centre(p);
        await page.mouse.move(c.x, c.y);
        await page.mouse.click(c.x, c.y);
      }
      assert.equal(await count('.sm-goban-stone.is-ghost'), 0, 'no ghost stone while picking');
      // The keyboard: from the centre (C3) up two and right one is D5, empty; left again is the white stone on C5.
      await board.focus();
      for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'Enter', 'ArrowLeft', 'Enter']) await page.keyboard.press(key);
      assert.equal(await page.locator('#tile .sm-goban-status').textContent(), 'C5, white stone');
      assert.deepEqual(await page.evaluate(() => window.picks), [{ point: { x: 0, y: 0 } }, { point: { x: 2, y: 0 } }]);
      // Even with a player to move, picking sends no plays; a board that takes no moves sends no picks.
      await draw(['X.O..', '.....', '.....', '.....', '.....'], { pickStones: true, toPlay: 'B' });
      const empty = await centre({ x: 3, y: 3 });
      await page.mouse.click(empty.x, empty.y);
      await draw(['X.O..', '.....', '.....', '.....', '.....'], { pickStones: true }, { interactive: false });
      const black = await centre({ x: 0, y: 0 });
      await page.mouse.click(black.x, black.y);
      assert.deepEqual(await page.evaluate(() => [window.plays.length, window.picks.length]), [0, 2]);
      assert.deepEqual(errors, []);
    });

    test('overlays: the last move, marks, candidate moves and ownership, each in colours that show', async () => {
      await open();
      const rows = ['X.O..', '.....', '.....', '.....', '.....'];
      const ownership = Array(25).fill(0);
      ownership[24] = 1;
      ownership[23] = -0.5;
      ownership[0] = -1; // Under a stone: not drawn.
      await draw(rows, {
        lastMove: { x: 0, y: 0 },
        marks: [
          { point: { x: 2, y: 0 }, kind: 'triangle' },
          { point: { x: 1, y: 1 }, kind: 'circle' },
          { point: { x: 2, y: 1 }, kind: 'square' },
          { point: { x: 3, y: 1 }, kind: 'cross' },
          { point: { x: 4, y: 1 }, kind: 'label', text: 'A' },
        ],
        candidates: [{ point: { x: 2, y: 2 }, text: '56' }, { point: { x: 3, y: 3 } }],
        ownership,
      });
      const stroke = (sel) => page.locator(`#tile ${sel}`).first().evaluate((e) => getComputedStyle(e).stroke);
      // On the black stone, the last move's halo is white and its ring is the accent.
      assert.equal(await stroke('.sm-goban-last.on-black .sm-goban-halo'), await tokenColour(page, 'stone-white'));
      assert.equal(await stroke('.sm-goban-last .sm-goban-accent'), await tokenColour(page, 'accent'));
      assert.equal(await stroke('.sm-goban-mark.on-white'), await tokenColour(page, 'stone-black'));
      assert.equal(await stroke('.sm-goban-mark.on-empty'), await tokenColour(page, 'text'));
      assert.equal(await count('.sm-goban-mark'), 5);
      assert.equal(await page.locator('#tile .sm-goban-mark.is-label text').textContent(), 'A');
      assert.equal(await count('.sm-goban-mark.is-label .sm-goban-clear'), 1);
      assert.equal(await count('.sm-goban-candidate'), 2);
      assert.equal(await page.locator('#tile .sm-goban-candidate text').textContent(), '56');
      const fill = (sel) => page.locator(`#tile ${sel}`).first().evaluate((e) => getComputedStyle(e).fill);
      assert.equal(await fill('.sm-goban-candidate circle'), await tokenColour(page, 'accent'));
      assert.equal(await fill('.sm-goban-candidate text'), await tokenColour(page, 'on-primary'));
      assert.equal(await count('.sm-goban-owner'), 2);
      assert.equal(await count('.sm-goban-owner.is-black'), 1);
      // A dot instead of a ring, and none.
      await draw(rows, { lastMove: { x: 0, y: 0 } }, { lastMove: 'dot' });
      assert.equal(await count('.sm-goban-accent.is-dot'), 1);
      await draw(rows, { lastMove: { x: 0, y: 0 } }, { lastMove: 'none' });
      assert.equal(await count('.sm-goban-last'), 0);
      const thrown = await page.evaluate(() => {
        try {
          view.update({ board: goban.Board.empty(5), ownership: [1, 2, 3] });
        } catch (e) {
          return e.message;
        }
      });
      assert.match(thrown, /3 values for 25 points/);
      assert.deepEqual(errors, []);
    });

    test('a cropped problem view: real edges drawn, lines run past the crop, only its points drawn and played', async () => {
      await open();
      const rows = empty(19);
      rows[2] = '..X...........X....';
      rows[16] = '..O...........O....';
      await draw(rows, { toPlay: 'B' }, { region: { left: 10, top: 10, right: 18, bottom: 18 } });
      assert.equal(await count('.sm-goban-line'), 18);
      assert.equal(await count('.sm-goban-line.is-edge'), 2);
      assert.equal(await count('.sm-goban-stone'), 1);
      assert.equal(await count('.sm-goban-star'), 1);
      assert.equal(await page.evaluate(() => view.clientPoint({ x: 2, y: 2 })), undefined);
      const labels = await page.locator('#tile .sm-goban-coordinate').allTextContents();
      assert.equal(labels.slice(0, 9).join(''), 'LMNOPQRST');
      const r3 = await centre({ x: 16, y: 16 });
      await page.mouse.click(r3.x, r3.y);
      assert.deepEqual(await page.evaluate(() => window.plays), [{ point: { x: 16, y: 16 }, color: 'B' }]);
      // Changing the options draws the whole board again.
      await page.evaluate(() => view.configure({}));
      assert.equal(await count('.sm-goban-line'), 38);
      assert.equal(await count('.sm-goban-stone:not(.is-ghost)'), 4);
    });

    test('a 52×52 board and a 1×1 board draw', async () => {
      await open();
      await draw(empty(52));
      assert.equal(await count('.sm-goban-line'), 104);
      const labels = await page.locator('#tile .sm-goban-coordinate').allTextContents();
      assert.equal(labels[51], 'BB');
      await draw(['X']);
      assert.equal(await count('.sm-goban-line'), 2);
      assert.equal(await count('.sm-goban-stone'), 1);
      assert.deepEqual(errors, []);
    });
  });
}
