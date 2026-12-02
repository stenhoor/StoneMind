// Bundles the set into one JSON file, dist/set.json, for the app to fetch in one request: the set's credit and
// licence, and each problem file's text by its path under problems/ ("easy/ggg-easy-01.sgf"). Node built-ins only.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..');
export const LEVELS = ['easy', 'intermediate', 'hard'];

/** The set's problem files, by path under problems/, in level order and then by number. */
export function problemFiles() {
  const files = [];
  for (const level of LEVELS) {
    const names = readdirSync(join(pkg, 'problems', level)).filter((n) => n.endsWith('.sgf'));
    names.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    for (const name of names) files.push(`${level}/${name}`);
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const set = {
    name: 'Weekly Go Problems',
    credit: 'Go Game Guru’s Weekly Go Problems, by David Ormerod and An Younggil (8 dan pro)',
    source: 'https://github.com/gogameguru/go-problems',
    licence: 'CC BY-NC-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    changes: 'Two files changed by StoneMind: ggg-intermediate-50 (a stray closing parenthesis removed) and ggg-intermediate-138 (the placeholder player names PW[White] and PB[Black] removed).',
    files: Object.fromEntries(problemFiles().map((path) => [path, readFileSync(join(pkg, 'problems', path), 'utf8')])),
  };
  mkdirSync(join(pkg, 'dist'), { recursive: true });
  writeFileSync(join(pkg, 'dist', 'set.json'), `${JSON.stringify(set)}\n`);
  console.log(`bundled ${Object.keys(set.files).length} problems in dist/set.json`);
}
