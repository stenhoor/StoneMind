#!/usr/bin/env node
// Captures test/fixtures/katago-rank.json: what native KataGo's GTP plays as a player of a rank, beside its analysis
// engine's reply for the same position, so Play's draw (src/play/rank.ts), which is rebuilt from such a reply, is tested
// against the moves KataGo itself draws (Milestone 7, step 8).
//
//   node apps/web/scripts/capture-rank-fixture.mjs --katago <katago> --gtp-config <KataGo>/cpp/configs/gtp_human5k_example.cfg \
//     --analysis-config <analysis_example.cfg> --model <main .bin.gz> --human-model <b18c384nbt-humanv0.bin.gz> [--draws 4000]
//
// For each position below:
// - **the reply:** the analysis engine's final reply to the query Play sends (`Game.engineQuery`'s settings);
// - **the draws:** GTP, with KataGo's human example config and the position's rank, asked for its move `--draws` times
//   (`genmove`, then `undo`), and how often it played each move.
//
// Both run with one search thread and without chance in the search, so both search the same tree and only the draw
// differs from one `genmove` to the next: the network always sees the position the same way up (`nnRandomize=false`),
// and the root is evaluated once (`rootNumSymmetriesToSample=1`; Play sends the example's 2, whose draw of symmetries
// is chance). GTP's wait before a move is off (`delayMoveScale=0`).
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { GAME_SETTINGS } from '../dist/js/play/engine.js';
import { RANK_SETTINGS, RANK_VISITS } from '../dist/js/play/rank.js';

const { values } = parseArgs({
  options: {
    katago: { type: 'string' },
    'gtp-config': { type: 'string' },
    'analysis-config': { type: 'string' },
    model: { type: 'string' },
    'human-model': { type: 'string' },
    draws: { type: 'string', default: '4000' },
  },
});
for (const k of ['katago', 'gtp-config', 'analysis-config', 'model', 'human-model']) {
  if (!values[k]) {
    console.error(`Missing --${k}. See the top of this file.`);
    process.exit(2);
  }
}
const draws = Number(values.draws);

const game = JSON.parse(readFileSync(new URL('../../../packages/engine-webgpu/test/goldens/agreement-game.json', import.meta.url), 'utf8'));
const POSITIONS = [
  // The empty board: every symmetry holds, and Black keeps one of each set of mirror-image points.
  { name: 'empty-19', profile: 'rank_5k', size: 19, rules: 'japanese', komi: 6.5, moves: [] },
  // White to answer the centre point: every symmetry holds, and White keeps the other of each set.
  { name: 'tengen-9', profile: 'preaz_1d', size: 9, rules: 'chinese', komi: 7.5, moves: [['B', 'E5']] },
  // The middle of a game, where the temperature has fallen part of the way.
  { name: 'middle-19', profile: 'rank_12k', size: 19, rules: 'japanese', komi: 6.5, moves: game.moves.slice(0, 80) },
];

const logDir = mkdtempSync(join(tmpdir(), 'katago-logs-'));
const fixed = { nnRandomize: 'false', logDir };
const overrideArg = (o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join(',');
const models = ['-model', values.model, '-human-model', values['human-model']];

/** A KataGo process answering lines: `ask(line, done)` sends a line and gives the output lines up to the one `done` accepts. */
function start(args) {
  const proc = spawn(values.katago, args, { stdio: ['pipe', 'pipe', 'ignore'] });
  const lines = createInterface({ input: proc.stdout });
  const waiting = [];
  let got = [];
  lines.on('line', (line) => {
    got.push(line);
    const w = waiting[0];
    if (w && w.done(line)) {
      waiting.shift();
      w.resolve(got);
      got = [];
    }
  });
  proc.on('exit', (code) => {
    for (const w of waiting) w.reject(new Error(`katago exited (code ${code}) with a question unanswered`));
  });
  return {
    ask: (line, done) => new Promise((resolve, reject) => {
      waiting.push({ done, resolve, reject });
      proc.stdin.write(`${line}\n`);
    }),
    close: () => proc.stdin.end(),
  };
}

const out = { source: '', draws, positions: [] };
for (const p of POSITIONS) {
  const toPlay = p.moves.length % 2 ? 'W' : 'B';

  // The analysis engine's reply to Play's query.
  const analysis = start(['analysis', '-config', values['analysis-config'], ...models, '-override-config', overrideArg({ ...fixed, numAnalysisThreads: '1', numSearchThreadsPerAnalysisThread: '1' })]);
  const query = {
    id: p.name,
    moves: p.moves,
    initialStones: [],
    initialPlayer: 'B',
    rules: p.rules,
    komi: p.komi,
    boardXSize: p.size,
    boardYSize: p.size,
    maxVisits: RANK_VISITS,
    includePolicy: true,
    overrideSettings: { ...GAME_SETTINGS, ...RANK_SETTINGS, humanSLProfile: p.profile, rootNumSymmetriesToSample: 1 },
  };
  const reply = JSON.parse((await analysis.ask(JSON.stringify(query), (l) => l.includes('"isDuringSearch":false') || l.includes('"error"'))).at(-1));
  analysis.close();
  if (reply.error) throw new Error(`${p.name}: ${reply.error}`);

  // GTP's own draws.
  const gtp = start(['gtp', '-config', values['gtp-config'], ...models, '-override-config', overrideArg({
    ...fixed, numSearchThreads: '1', rootNumSymmetriesToSample: '1', humanSLProfile: p.profile, rules: p.rules, delayMoveScale: '0', delayMoveMax: '0',
    logAllGTPCommunication: 'false', logSearchInfo: 'false',
  })]);
  // A GTP answer ends with an empty line.
  const command = async (line) => {
    const answer = (await gtp.ask(line, (l) => l === '')).filter((l) => l !== '').join(' ');
    if (!answer.startsWith('=')) throw new Error(`${p.name}: "${line}" answered "${answer}"`);
    return answer.slice(1).trim();
  };
  await command(`boardsize ${p.size}`);
  await command(`komi ${p.komi}`);
  await command('clear_board');
  for (const [colour, at] of p.moves) await command(`play ${colour} ${at}`);
  const counts = {};
  for (let i = 0; i < draws; i++) {
    const move = (await command(`genmove ${toPlay}`)).toUpperCase();
    counts[move] = (counts[move] ?? 0) + 1;
    await command('undo');
  }
  await command('quit').catch(() => {});
  gtp.close();

  out.positions.push({
    name: p.name,
    profile: p.profile,
    size: p.size,
    rules: p.rules,
    komi: p.komi,
    moves: p.moves,
    // The reply, without what the draw doesn't read.
    reply: {
      id: reply.id,
      turnNumber: reply.turnNumber,
      isDuringSearch: false,
      moveInfos: reply.moveInfos.map((m) => ({
        move: m.move, visits: m.visits, order: m.order, utility: m.utility, playSelectionValue: m.playSelectionValue,
        ...(m.isSymmetryOf ? { isSymmetryOf: m.isSymmetryOf } : {}),
      })),
      rootInfo: { winrate: reply.rootInfo.winrate, scoreLead: reply.rootInfo.scoreLead, visits: reply.rootInfo.visits, currentPlayer: reply.rootInfo.currentPlayer },
      humanPolicy: reply.humanPolicy,
    },
    counts: Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : 1))),
  });
  console.log(`captured ${p.name}: ${Object.keys(counts).length} different moves in ${draws} draws`);
}

const version = spawnSync(values.katago, ['version'], { encoding: 'utf8' }).stdout.split('\n')[0];
out.source = `Native ${version}: its analysis engine's reply to Play's query for a rank, and how often its GTP (gtp_human5k_example.cfg, the position's profile) played each move in ${draws} genmoves; both with nnRandomize=false, one search thread and rootNumSymmetriesToSample=1. Captured ${new Date().toISOString().slice(0, 10)} by scripts/capture-rank-fixture.mjs.`;
const path = new URL('../test/fixtures/katago-rank.json', import.meta.url);
writeFileSync(path, `${JSON.stringify(out)}\n`);
console.log(`wrote ${path.pathname}`);
