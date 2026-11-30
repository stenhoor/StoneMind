// The colours the drawing (styles/goban.css) puts on each other, from the brand's tokens, in every theme. Text needs
// 4.5:1 and marks 3:1 (WCAG 2). The accent isn't paired with the board or the stones: it falls under 3:1 against one
// of them in every theme, so every accent mark carries a halo, and the halo is what's checked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const tokens = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@stonemind/brand/tokens.json'), 'utf8'));
const themes = tokens.color.themes.map((t) => t.id);
const value = (name, theme) => tokens.color.tokens.find((t) => t.name === name).value[theme];

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [what, foreground, background, minimum]; the board's ink is --text.
const PAIRS = [
  ['coordinates and labels on the board', 'text', 'board', 4.5],
  ['labels on a black stone', 'stone-white', 'stone-black', 4.5],
  ['labels on a white stone', 'stone-black', 'stone-white', 4.5],
  ['a candidate move\'s text', 'on-primary', 'accent', 4.5],
  ['stone outlines and halos on the board', 'text', 'board', 3],
  ['lines and star points', 'board-line', 'board', 3],
  ['the keyboard cursor on the board', 'focus', 'board', 3],
];

for (const theme of themes) {
  test(`${theme}: the drawing's colours are readable`, () => {
    for (const [what, fg, bg, min] of PAIRS) {
      const r = ratio(value(fg, theme), value(bg, theme));
      assert.ok(r >= min, `${what}: ${fg} on ${bg} is ${r.toFixed(2)}:1, under ${min}:1`);
    }
  });
}

test('the stylesheet takes every colour from a token', () => {
  const css = readFileSync(new URL('../styles/goban.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) ?? [], []);
  const used = new Set([...css.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]));
  const own = new Set(['goban-ink', 'goban-aspect', 'mark', 'font-sans']);
  for (const name of used) if (!own.has(name)) assert.ok(tokens.color.tokens.some((t) => t.name === name), `--${name} isn't a colour token`);
});
