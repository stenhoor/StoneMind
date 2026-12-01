// The drawing's stylesheet (styles/workspace.css) takes every colour, and every size it doesn't set itself, from the
// brand's tokens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tokens = readFileSync(require.resolve('@stonemind/brand/tokens.css'), 'utf8');
const defined = new Set([...tokens.matchAll(/^\s*--([\w-]+):/gm)].map((m) => m[1]));

test('the stylesheet takes every colour from a token, and every variable it uses is the brand’s', () => {
  const css = readFileSync(new URL('../styles/workspace.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\b(?:white|black)\b/gi) ?? [], []);
  const used = [...new Set([...css.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]))];
  assert.ok(used.length > 5);
  for (const name of used) assert.ok(defined.has(name), `--${name} isn't one of the brand's tokens`);
});
