// Captures the counting goldens from a native KataGo, through its GTP: random games played to their end under area
// scoring, then KataGo's count (`final_score`). For a finished game under area scoring with friendly passes off,
// KataGo's GTP gives its own count: every stone on the board alive, each region surrounded by one colour that colour's,
// plus komi, the button and White's handicap bonus. That's the history kit's count with no stones marked dead.
//
// The games vary komi, the ko rule, the button, the handicap bonus (0, N, N-1), and the start: an empty board, black
// handicap stones set up (then White moves first, or Black again), or Black playing several moves in a row first (with
// a white pass between, now and then).
//
// Run on a machine with KataGo after `npm run build -w @stonemind/history`:
//
//   node packages/history/scripts/capture-katago-counts.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
//
// It writes packages/history/test/goldens/katago-counts.json.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    katago: { type: 'string' },
    model: { type: 'string' },
    config: { type: 'string' },
    out: { type: 'string', default: new URL('../test/goldens/katago-counts.json', import.meta.url).pathname },
  },
});
for (const k of ['katago', 'model', 'config']) if (!values[k]) throw new Error(`--${k} is required`);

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

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
const gtp = (p, height) => (p === 'pass' ? 'pass' : `${LETTERS[p.x]}${height - p.y}`);
const sgfPoint = (p) => String.fromCharCode(97 + p.x) + String.fromCharCode(97 + p.y);

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Whose turn, the legal points, and whether the game has ended.
async function state(width, height) {
  const board = await send('showboard');
  const rows = board.split('\n').filter((l) => /^\s*\d+ /.test(l)).map((l) => Array.from({ length: width }, (_, x) => l[3 + 2 * x]).join(''));
  const next = /Next player: (Black|White)/.exec(board)[1][0];
  const raw = (await send('kata-raw-nn 0')).split('\n');
  const start = raw.indexOf('policy') + 1;
  const legal = [];
  for (let y = 0; y < height; y++) {
    const cells = raw[start + y].trim().split(/\s+/);
    for (let x = 0; x < width; x++) if (cells[x] !== 'NAN' && rows[y][x] === '.') legal.push({ x, y });
  }
  const ended = /RE\[/.test(await send('printsgf'));
  return { next, legal, ended, rows };
}

const KO = ['SIMPLE', 'POSITIONAL', 'SITUATIONAL'];
const WHB = ['0', 'N', 'N-1'];
const KOMI = [7.5, 6.5, 0, 0.5, 7, -2.5];
const BOARDS = [[5, 5], [6, 6], [7, 7], [9, 9], [6, 4], [9, 5]];
const games = [];
for (let seed = 1; seed <= 72; seed++) {
  const rand = random(seed * 7919);
  const [width, height] = BOARDS[seed % BOARDS.length];
  const ko = KO[seed % 3];
  const whb = WHB[Math.floor(seed / 3) % 3];
  const button = Math.floor(seed / 9) % 2 === 1;
  const komi = KOMI[seed % KOMI.length];
  const startKind = ['empty', 'setup', 'moves'][Math.floor(seed / 18) % 3];
  const rules = `ko${ko}scoreAREAtaxNONEsui${seed % 2}button${button ? 1 : 0}whb${whb}fpok0`;
  await send(width === height ? `boardsize ${width}` : `rectangular_boardsize ${width} ${height}`);
  await send('clear_board');
  await send(`kata-set-rules ${rules}`);
  await send(`komi ${komi}`);
  const AB = [];
  const moves = [];
  const play = async (color, move) => {
    await send(`play ${color} ${gtp(move, height)}`);
    moves.push(`${color}${move === 'pass' ? '' : sgfPoint(move)}`);
  };
  const handicap = 2 + (seed % 3);
  const pick = (taken) => {
    for (;;) {
      const p = { x: Math.floor(rand() * width), y: Math.floor(rand() * height) };
      if (!taken.some((q) => q.x === p.x && q.y === p.y)) return p;
    }
  };
  if (startKind === 'setup') {
    for (let i = 0; i < handicap; i++) AB.push(pick(AB));
    await send(`set_position ${AB.map((p) => `B ${gtp(p, height)}`).join(' ')}`);
    // In half of them White moves first, as in a handicap game; in the others Black moves again first.
    if (seed % 2 === 1) await play('W', pick(AB));
  } else if (startKind === 'moves') {
    const placed = [];
    for (let i = 0; i < handicap; i++) {
      const p = pick(placed);
      placed.push(p);
      await play('B', p);
      // Now and then a white pass between Black's handicap moves.
      if (i < handicap - 1 && rand() < 0.3) await play('W', 'pass');
    }
  }
  let s = await state(width, height);
  let passes = 0;
  while (!s.ended) {
    // Pass more often as the game goes on, and always once the cap is reached.
    const late = moves.length > 3 * width * height;
    const move = late || s.legal.length === 0 || rand() < 0.05 + moves.length / (8 * width * height) ? 'pass' : s.legal[Math.floor(rand() * s.legal.length)];
    await play(s.next, move);
    passes = move === 'pass' ? passes + 1 : 0;
    s = await state(width, height);
  }
  const score = await send('final_score');
  games.push({ name: `count ${width}x${height} seed ${seed}`, width, height, rules, komi, start: startKind, setup: AB.map(sgfPoint).join(''), moves, score });
}

const version = await send('version');
await send('quit');
child.stdin.end();
writeFileSync(
  values.out,
  `{\n  "capturedWith": ${JSON.stringify(`KataGo ${version}, GTP: play to the end, then final_score`)},\n` +
    `  "format": "Each game: the rules (KataGo's compact form), komi, black handicap stones set up (SGF points run together), the moves, and KataGo's final_score",\n` +
    `  "games": [\n${games.map((g) => `    ${JSON.stringify(g)}`).join(',\n')}\n  ]\n}\n`,
);
console.log(`Wrote ${games.length} games to ${values.out}`);
