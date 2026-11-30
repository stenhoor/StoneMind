// Captures the goban kit's goldens from a native KataGo, through its GTP: games played on KataGo's board, and at every
// position the stones (`showboard`), the stones each colour has lost, whose turn it is, and every empty point where that
// player may not play. Legality comes from `kata-raw-nn`, whose policy is NAN on each point KataGo's own rules check
// refuses (`BoardHistory::isLegal`: occupied, the ko point, suicide under the rules, superko).
//
// The rules are KataGo's compact forms with simple ko, so no superko applies (that's the history kit's), once with
// multi-stone suicide illegal and once legal. The games:
// - random games on boards from 2×2 to 19×19 (KataGo's GTP takes 2 to 19 a side), square and rectangular, each move chosen from KataGo's legal points;
// - the sample games' main lines (the SGF kit's samples, read with the SGF kit), with their handicap stones.
// GTP `play` is tolerant (it ignores ko and allows suicide), so the random games only play moves KataGo calls legal.
//
// Run on a machine with KataGo after `npm run build -w @stonemind/goban -w @stonemind/sgf`:
//
//   node packages/goban/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
//
// The model only has to load; any network will do. The config must not set avoidMYTDaggerHack (it bans extra points).
// It writes packages/goban/test/goldens/katago-board.json.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { decodeSgf, parseSgf, propertyValue, propertyValues, boardSize, decodeMove, expandPoints } from '@stonemind/sgf';

const { values } = parseArgs({
  options: {
    katago: { type: 'string' },
    model: { type: 'string' },
    config: { type: 'string' },
    samples: { type: 'string', default: new URL('../../sgf/test/fixtures/', import.meta.url).pathname },
    out: { type: 'string', default: new URL('../test/goldens/katago-board.json', import.meta.url).pathname },
  },
});
for (const k of ['katago', 'model', 'config']) if (!values[k]) throw new Error(`--${k} is required`);

const RULES = { noSuicide: 'koSIMPLEscoreAREAtaxNONEsui0', suicide: 'koSIMPLEscoreAREAtaxNONEsui1' };

const child = spawn(values.katago, ['gtp', '-model', values.model, '-config', values.config], { stdio: ['pipe', 'pipe', 'ignore'] });
let buffer = '';
const waiting = [];
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\n\n')) >= 0) {
    const response = buffer.slice(0, end).trim();
    buffer = buffer.slice(end + 2);
    waiting.shift()?.(response);
  }
});
const send = (command) =>
  new Promise((resolve, reject) => {
    waiting.push((r) => (r.startsWith('=') ? resolve(r.slice(1).trim()) : reject(new Error(`${command}: ${r}`))));
    child.stdin.write(`${command}\n`);
  });

// GTP's column letters skip I; rows count from the bottom.
const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
const gtp = (p, height) => (p === 'pass' ? 'pass' : `${LETTERS[p.x]}${height - p.y}`);
const sgfPoint = (p) => String.fromCharCode(97 + p.x) + String.fromCharCode(97 + p.y);

// FNV-1a, 32 bits, of the board's stones as the kit writes them (rows top first, joined by "\n").
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The position as KataGo has it: stones, captures, whose turn, and the empty points that player may not play. */
async function position(width, height) {
  const board = await send('showboard');
  const lines = board.split('\n');
  const rows = [];
  for (const line of lines) {
    if (!/^\s*\d+ /.test(line)) continue;
    let row = '';
    for (let x = 0; x < width; x++) row += line[3 + 2 * x];
    rows.push(row);
  }
  if (rows.length !== height || rows.some((r) => !/^[.XO]+$/.test(r))) throw new Error(`Couldn't read the board:\n${board}`);
  const stones = rows.join('\n');
  const next = /Next player: (Black|White)/.exec(board)[1][0];
  const capB = Number(/B stones captured: (\d+)/.exec(board)[1]);
  const capW = Number(/W stones captured: (\d+)/.exec(board)[1]);
  const raw = await send('kata-raw-nn 0');
  const policy = raw.split('\n');
  const start = policy.indexOf('policy') + 1;
  const illegal = [];
  const legal = [];
  for (let y = 0; y < height; y++) {
    const cells = policy[start + y].trim().split(/\s+/);
    if (cells.length !== width) throw new Error(`Couldn't read the policy:\n${raw}`);
    for (let x = 0; x < width; x++) {
      const empty = rows[y][x] === '.';
      if (cells[x] === 'NAN') {
        if (empty) illegal.push({ x, y });
      } else {
        if (!empty) throw new Error(`KataGo calls occupied (${x}, ${y}) legal`);
        legal.push({ x, y });
      }
    }
  }
  return { stones, next, capB, capW, illegal, legal };
}

const record = (p) => `${fnv(p.stones)} ${p.capB} ${p.capW} ${p.next} ${p.illegal.map(sgfPoint).join('')}`;

async function start(width, height, rules, setup) {
  await send(width === height ? `boardsize ${width}` : `rectangular_boardsize ${width} ${height}`);
  await send('clear_board');
  await send(`kata-set-rules ${RULES[rules]}`);
  if (setup && (setup.AB.length || setup.AW.length)) {
    const stones = [...setup.AB.map((p) => `B ${gtp(p, height)}`), ...setup.AW.map((p) => `W ${gtp(p, height)}`)];
    await send(`set_position ${stones.join(' ')}`);
  }
}

// A deterministic random number generator (mulberry32).
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const games = [];

// Random games: each move chosen from KataGo's legal points, with an occasional pass; two passes in a row end a game.
const RANDOM = [
  [2, 2, 2], [3, 3, 3], [4, 4, 4], [5, 5, 5], [5, 5, 6], [6, 6, 7], [7, 7, 8], [7, 7, 9], [9, 9, 10], [9, 9, 11],
  [13, 13, 12], [19, 19, 13], [7, 4, 14], [4, 9, 15], [11, 6, 16], [19, 9, 17],
];
for (const rules of Object.keys(RULES)) {
  for (const [width, height, seed] of RANDOM) {
    const rand = random(seed * 1000 + (rules === 'suicide' ? 1 : 0));
    await start(width, height, rules);
    const moves = [];
    let p = await position(width, height);
    const positions = [record(p)];
    let passes = 0;
    while (passes < 2 && moves.length < 2 * width * height + 10) {
      const move = p.legal.length === 0 || rand() < 0.03 ? 'pass' : p.legal[Math.floor(rand() * p.legal.length)];
      await send(`play ${p.next} ${gtp(move, height)}`);
      moves.push(`${p.next}${move === 'pass' ? '' : sgfPoint(move)}`);
      passes = move === 'pass' ? passes + 1 : 0;
      p = await position(width, height);
      positions.push(record(p));
    }
    games.push({ name: `random ${width}x${height} seed ${seed}`, width, height, rules, moves, positions });
  }
}

// The sample games' main lines, with their handicap stones; a game stops at any later setup.
for (const file of readdirSync(values.samples).filter((f) => f.endsWith('.sgf')).sort()) {
  const trees = parseSgf(decodeSgf(readFileSync(new URL(file, `file://${values.samples}`))).text).trees;
  const root = trees[0];
  const size = boardSize(propertyValue(root, 'SZ'));
  const lines = [];
  // ff4_ex.sgf's first tree is variations from its root; take its last one (moves ending in a suicide).
  let node = file === 'ff4_ex.sgf' ? root.children.at(-1) : root;
  const setup = {
    AB: expandPoints(propertyValues(root, 'AB'), size) ?? [],
    AW: expandPoints(propertyValues(root, 'AW'), size) ?? [],
  };
  for (; node; node = node.children[0]) {
    if (node !== root && ['AB', 'AW', 'AE'].some((id) => propertyValues(node, id).length)) break;
    for (const color of ['B', 'W']) {
      const held = propertyValue(node, color);
      if (held !== undefined) lines.push({ color, move: decodeMove(held, size) });
    }
  }
  for (const rules of Object.keys(RULES)) {
    await start(size.width, size.height, rules, setup);
    let p = await position(size.width, size.height);
    const positions = [record(p)];
    const moves = [];
    for (const { color, move } of lines) {
      await send(`play ${color} ${gtp(move, size.height)}`);
      moves.push(`${color}${move === 'pass' ? '' : sgfPoint(move)}`);
      p = await position(size.width, size.height);
      positions.push(record(p));
    }
    games.push({ name: file, width: size.width, height: size.height, rules, setup: { AB: setup.AB.map(sgfPoint).join(''), AW: setup.AW.map(sgfPoint).join('') }, moves, positions });
  }
}

const version = await send('version');
await send('quit');
child.stdin.end();

// One game per line.
const body = games.map((g) => `    ${JSON.stringify(g)}`).join(',\n');
writeFileSync(
  values.out,
  `{\n  "capturedWith": ${JSON.stringify(`KataGo ${version}, GTP: showboard and kata-raw-nn at each position`)},\n` +
    `  "rules": ${JSON.stringify(RULES)},\n` +
    `  "format": "positions[i] is the position after moves[i-1]: FNV-1a (32 bits, hex) of the stones, black and white stones captured, whose turn, the empty points that player may not play (SGF points, run together)",\n` +
    `  "games": [\n${body}\n  ]\n}\n`,
);
console.log(`Wrote ${games.length} games, ${games.reduce((n, g) => n + g.positions.length, 0)} positions, to ${values.out}`);
