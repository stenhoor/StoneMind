#!/usr/bin/env node
// Captures test/fixtures/katago-rank-likelihoods.json: native KataGo's own likelihoods for a few moves of a game, at a
// few ranks, for the gated test of the rank likelihood source on the browser engine (Milestone 7, step 10).
//
//   node packages/evidence-engine/scripts/capture-rank-likelihoods.mjs --katago <katago> --config <analysis_example.cfg> \
//     --model <main .bin.gz> --human-model <b18c384nbt-humanv0.bin.gz>
//
// KataGo runs its analysis engine with the human network beside a main one (which one doesn't matter: the likelihoods
// are the human network's), with the network always seeing the position the same way up (`nnRandomize=false`), as the
// test's engine does. Use KataGo's Eigen build, as the engine's own goldens do: its CUDA build's numbers differ from the
// fourth decimal place (0.187423 against Eigen's 0.187701 for the first move at rank_20k), more than the test allows. The queries are the source's own (`rankQuery`); the likelihoods are read here, apart from it.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { rankQuery } from '../dist/index.js';

const { values } = parseArgs({ options: { katago: { type: 'string' }, config: { type: 'string' }, model: { type: 'string' }, 'human-model': { type: 'string' } } });
for (const k of ['katago', 'config', 'model', 'human-model']) {
  if (!values[k]) {
    console.error(`Missing --${k}. See the top of this file.`);
    process.exit(2);
  }
}

// The start of the engine's agreement game, on 19×19; three of its moves, at four ranks.
const source = JSON.parse(readFileSync(new URL('../../engine-webgpu/test/goldens/agreement-game.json', import.meta.url), 'utf8'));
const game = { rules: 'japanese', komi: 6.5, boardXSize: 19, boardYSize: 19, moves: source.moves.slice(0, 30) };
const turns = [0, 12, 29];
const profiles = ['rank_20k', 'rank_5k', 'rank_1d', 'rank_9d'];

const logDir = mkdtempSync(join(tmpdir(), 'katago-logs-'));
const overrides = `logDir=${logDir},nnRandomize=false,numAnalysisThreads=1,numSearchThreadsPerAnalysisThread=1`;
const proc = spawn(values.katago, ['analysis', '-config', values.config, '-model', values.model, '-human-model', values['human-model'], '-override-config', overrides], { stdio: ['pipe', 'pipe', 'ignore'] });
const replies = [];
const wanted = profiles.length * turns.length;
const done = new Promise((resolve, reject) => {
  createInterface({ input: proc.stdout }).on('line', (line) => {
    const r = JSON.parse(line);
    if (r.error) reject(new Error(`${r.id}: ${r.error}`));
    if (r.isDuringSearch === false) replies.push(r);
    if (replies.length === wanted) resolve();
  });
  proc.on('exit', (code) => reject(new Error(`katago exited (code ${code}) before answering`)));
});
for (const profile of profiles) proc.stdin.write(`${JSON.stringify(rankQuery(game, profile, turns, profile))}\n`);
await done;
proc.stdin.end();

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
const likelihoods = turns.map((t) => {
  const at = game.moves[t][1];
  const index = (19 - Number(at.slice(1))) * 19 + LETTERS.indexOf(at[0]);
  return profiles.map((profile) => replies.find((r) => r.id === profile && r.turnNumber === t).humanPolicy[index]);
});
const about = spawnSync(values.katago, ['version'], { encoding: 'utf8' }).stdout.split('\n');
const version = `${about[0]} (${about.find((l) => /backend/i.test(l)) ?? 'backend not named'})`;
const out = {
  source: `Native ${version}, its analysis engine with b18c384nbt-humanv0 beside a main network, nnRandomize=false: the human policy's value for the move played, for each turn and profile. Captured ${new Date().toISOString().slice(0, 10)} by scripts/capture-rank-likelihoods.mjs.`,
  game,
  turns,
  profiles,
  likelihoods,
};
const path = new URL('../test/fixtures/katago-rank-likelihoods.json', import.meta.url);
writeFileSync(path, `${JSON.stringify(out, null, 1)}\n`);
console.log(`wrote ${path.pathname}`);
