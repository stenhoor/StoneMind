// The typefaces are kept here, so no page waits on another site to show its text (BRAND.md, Type).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..', '..');
const fonts = join(root, 'fonts');

test('fonts.css names only files kept beside it, and every file kept is named', () => {
  const css = readFileSync(join(fonts, 'fonts.css'), 'utf8');
  const named = new Set([...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]));
  assert.ok(named.size > 0);
  for (const file of named) {
    assert.match(file, /^[a-z-]+\.woff2$/, `${file} is a file beside fonts.css`);
    assert.ok(existsSync(join(fonts, file)), `${file} is kept`);
  }
  const kept = readdirSync(fonts).filter((f) => f.endsWith('.woff2'));
  assert.deepEqual(kept.sort(), [...named].sort());
  for (const family of ['Inter', 'Manrope']) {
    assert.match(css, new RegExp(`font-family: '${family}'`));
    assert.match(readFileSync(join(fonts, `OFL-${family}.txt`), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/);
  }
});

test('no page links a font, stylesheet or script from another site', () => {
  const pages = [
    ...['apps/web/src/index.html', 'apps/web/src/tab/index.html', 'apps/web/src/capabilities/index.html', 'apps/engine-bench/home/index.html', 'apps/engine-bench/src/index.html'],
    ...readdirSync(join(root, 'components')).map((c) => `packages/brand/components/${c}/preview.html`),
  ];
  for (const page of pages) {
    const html = readFileSync(join(repo, page), 'utf8');
    const outside = [...html.matchAll(/<(?:link|script)\b[^>]*\b(?:href|src)="(https?:\/\/[^"]+|\/\/[^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(outside, [], page);
    assert.match(html, /fonts\/fonts\.css/, `${page} links the fonts`);
  }
});
