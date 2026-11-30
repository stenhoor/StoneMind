// Captures the history kit's goldens from a native KataGo, through its GTP: games played on KataGo's own history, and
// at every position the stones, whose turn it is, every empty point that player may not play, and whether the game has
// ended. Legality comes from `kata-raw-nn`, whose policy is NAN on each point KataGo's rules check refuses
// (`BoardHistory::isLegal`: the ko point, suicide, superko). The end comes from `printsgf`, which writes `RE[]` only
// once the game has ended, and `RE[Void]` for no result.
//
// The rule sets: area scoring (territory scoring plays on into KataGo's encore, which the kit doesn't follow), with each
// ko rule (simple, positional, situational), with and without the button. Multi-stone suicide alternates between games.
// The games:
// - random games on small boards, where positions repeat and superko bites, and a few larger ones; each move chosen
//   from KataGo's legal points, with passes now and then. A game runs on past its first end to its second.
// - three long cycles under simple ko, and three lines where positional and situational superko differ, found with
//   this kit by a random search on small boards;
// - the main lines of the SGF kit's samples, under each ko rule, read with the SGF kit, with their handicap stones.
//
// Run on a machine with KataGo after `npm run build -w @stonemind/history`:
//
//   node packages/history/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
//
// The model only has to load; any network will do. The config must not set avoidMYTDaggerHack (it bans extra points).
// It writes packages/history/test/goldens/katago-history.json.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { boardSize, decodeMove, decodeSgf, expandPoints, parseSgf, propertyValue, propertyValues } from '@stonemind/sgf';

const { values } = parseArgs({
  options: {
    katago: { type: 'string' },
    model: { type: 'string' },
    config: { type: 'string' },
    samples: { type: 'string', default: new URL('../../sgf/test/fixtures/', import.meta.url).pathname },
    out: { type: 'string', default: new URL('../test/goldens/katago-history.json', import.meta.url).pathname },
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
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

async function position(width, height) {
  const board = await send('showboard');
  const rows = [];
  for (const line of board.split('\n')) {
    if (!/^\s*\d+ /.test(line)) continue;
    let row = '';
    for (let x = 0; x < width; x++) row += line[3 + 2 * x];
    rows.push(row);
  }
  if (rows.length !== height || rows.some((r) => !/^[.XO]+$/.test(r))) throw new Error(`Couldn't read the board:\n${board}`);
  const next = /Next player: (Black|White)/.exec(board)[1][0];
  const raw = (await send('kata-raw-nn 0')).split('\n');
  const start = raw.indexOf('policy') + 1;
  const illegal = [];
  const legal = [];
  for (let y = 0; y < height; y++) {
    const cells = raw[start + y].trim().split(/\s+/);
    if (cells.length !== width) throw new Error('Couldn\'t read the policy');
    for (let x = 0; x < width; x++) {
      const empty = rows[y][x] === '.';
      if (cells[x] === 'NAN') {
        if (empty) illegal.push({ x, y });
      } else if (!empty) throw new Error(`KataGo calls occupied (${x}, ${y}) legal`);
      else legal.push({ x, y });
    }
  }
  const re = /RE\[([^\]]*)\]/.exec(await send('printsgf'));
  const end = re ? (re[1] === 'Void' ? 'void' : 'end') : '-';
  return { stones: rows.join('\n'), next, illegal, legal, end };
}

const record = (p) => `${fnv(p.stones)} ${p.next} ${p.illegal.map(sgfPoint).join('') || '-'} ${p.end}`;

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const KO = ['SIMPLE', 'POSITIONAL', 'SITUATIONAL'];
const compact = (ko, button, suicide) => `ko${ko}scoreAREAtaxNONEsui${suicide ? 1 : 0}button${button ? 1 : 0}`;
async function start(width, height, rules, setup) {
  await send(width === height ? `boardsize ${width}` : `rectangular_boardsize ${width} ${height}`);
  await send('clear_board');
  await send(`kata-set-rules ${rules}`);
  if (setup && (setup.AB.length || setup.AW.length)) {
    await send(`set_position ${[...setup.AB.map((p) => `B ${gtp(p, height)}`), ...setup.AW.map((p) => `W ${gtp(p, height)}`)].join(' ')}`);
  }
}

const games = [];
const BOARDS = [[2, 2], [3, 3], [3, 3], [4, 4], [4, 4], [5, 5], [5, 5], [3, 4], [5, 3], [6, 6], [7, 7], [9, 9]];
let seed = 0;
for (const ko of KO) {
  for (const button of [false, true]) {
    for (const [width, height] of BOARDS) {
      seed++;
      const rand = random(seed);
      const rules = compact(ko, button, seed % 2 === 0);
      await start(width, height, rules);
      let p = await position(width, height);
      const positions = [record(p)];
      const moves = [];
      let ends = 0;
      while (ends < 2 && moves.length < 8 * width * height) {
        const move = p.legal.length === 0 || rand() < 0.07 ? 'pass' : p.legal[Math.floor(rand() * p.legal.length)];
        await send(`play ${p.next} ${gtp(move, height)}`);
        moves.push(`${p.next}${move === 'pass' ? '' : sgfPoint(move)}`);
        p = await position(width, height);
        positions.push(record(p));
        if (p.end !== '-') ends++;
      }
      games.push({ name: `random ${width}x${height} seed ${seed}`, width, height, rules, moves, positions });
    }
  }
}

// Long cycles under simple ko, which random games almost never reach: found by a random search with this kit on small
// boards. KataGo decides whether each ends with no result.
const CYCLES = [
  [2, 2, 'Bba Wab Baa Wbb Bba Waa Bba Wab Bbb Waa Bba Wbb Bba'],
  [3, 3, 'Bca Wbc Bbb Wab Bcc Wba Bac Wcb Baa Wbc Bca Wab Bcc Wba Bac Wcb Baa Wbc Bca Wab Bcc Wba'],
  [4, 2, 'Bba Wda Bab Wcb Bbb Wca Bdb Wcb Bda Wca Bdb Waa Bba Wab Bbb Waa Bda Wcb Bab Wca Bdb Wda Bdb Wcb Bda'],
];
for (const [width, height, line] of CYCLES) {
  const rules = compact('SIMPLE', false, false);
  await start(width, height, rules);
  let p = await position(width, height);
  const positions = [record(p)];
  const moves = line.split(' ');
  for (const m of moves) {
    const point = { x: m.charCodeAt(1) - 97, y: m.charCodeAt(2) - 97 };
    await send(`play ${m[0]} ${gtp(point, height)}`);
    p = await position(width, height);
    positions.push(record(p));
  }
  games.push({ name: `cycle ${width}x${height}`, width, height, rules, moves, positions });
}

// Lines after which a move is positional superko but legal under situational superko (found by a random search with
// this kit), played under both rules.
const SUPERKO = [
  [2, 2, 'Bbb W Bba Wab B Waa Bba Wbb Bba Wab Baa Wbb B Wba Baa Wab B Wbb Bba'],
  [3, 2, 'Bba Wca B Wab Bbb W Baa W Bab Wcb Baa Wbb Bab W Bba Wca Bcb W Bbb Wca Baa'],
  [3, 3, 'Bba W Bbc Wab Bcb W Bcc Wbb Baa Wca'],
];
for (const [width, height, line] of SUPERKO) {
  for (const ko of ['POSITIONAL', 'SITUATIONAL']) {
    const rules = compact(ko, false, false);
    await start(width, height, rules);
    let p = await position(width, height);
    const positions = [record(p)];
    const moves = line.split(' ');
    for (const m of moves) {
      const move = m.length === 1 ? 'pass' : { x: m.charCodeAt(1) - 97, y: m.charCodeAt(2) - 97 };
      await send(`play ${m[0]} ${gtp(move, height)}`);
      p = await position(width, height);
      positions.push(record(p));
    }
    games.push({ name: `superko ${width}x${height}`, width, height, rules, moves, positions });
  }
}

for (const file of readdirSync(values.samples).filter((f) => f.endsWith('.sgf')).sort()) {
  const root = parseSgf(decodeSgf(readFileSync(`${values.samples}/${file}`)).text).trees[0];
  const size = boardSize(propertyValue(root, 'SZ'));
  const setup = { AB: expandPoints(propertyValues(root, 'AB'), size) ?? [], AW: expandPoints(propertyValues(root, 'AW'), size) ?? [] };
  const line = [];
  let node = file === 'ff4_ex.sgf' ? root.children.at(-1) : root;
  for (; node; node = node.children[0]) {
    if (node !== root && ['AB', 'AW', 'AE', 'PL'].some((id) => propertyValues(node, id).length)) break;
    for (const color of ['B', 'W']) {
      const held = propertyValue(node, color);
      if (held !== undefined) line.push({ color, move: decodeMove(held, size) });
    }
  }
  for (const ko of KO) {
    const rules = compact(ko, false, false);
    await start(size.width, size.height, rules, setup);
    let p = await position(size.width, size.height);
    const positions = [record(p)];
    const moves = [];
    for (const { color, move } of line) {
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
writeFileSync(
  values.out,
  `{\n  "capturedWith": ${JSON.stringify(`KataGo ${version}, GTP: showboard, kata-raw-nn and printsgf at each position`)},\n` +
    `  "format": "positions[i] is the position after moves[i-1]: FNV-1a (32 bits, hex) of the stones, whose turn, the empty points that player may not play (SGF points run together, or -), and the game's state (- going on, end ended, void ended with no result)",\n` +
    `  "games": [\n${games.map((g) => `    ${JSON.stringify(g)}`).join(',\n')}\n  ]\n}\n`,
);
console.log(`Wrote ${games.length} games, ${games.reduce((n, g) => n + g.positions.length, 0)} positions, to ${values.out}`);
