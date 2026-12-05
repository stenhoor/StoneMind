#!/usr/bin/env node
// Time native KataGo's analysis engine on a plan of the GPU check page's analysis benchmark (test/gpu/analysis-bench.js,
// Milestone 7, step 6): the same queries, sent the same way, so the two engines' times compare.
//
//   node packages/engine-webgpu/scripts/native-analysis-bench.mjs --katago <katago> --config <analysis cfg> \
//     --model <model .bin.gz> [--human-model <human .bin.gz>] --plan <ontology|ontology-wide|play|search> \
//     [--profile <humanSLProfile>] [--out <file>]
//
// KataGo runs with the given config, overridden by the plan's settings (the browser engine gets the same settings).
// With the human network alone, give it as --model, as KataGo's -model.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { analysisPlan, runAnalysisPlan, summarisePlan } from '../test/gpu/analysis-bench.js';

const { values } = parseArgs({
  options: {
    katago: { type: 'string' },
    config: { type: 'string' },
    model: { type: 'string' },
    'human-model': { type: 'string' },
    plan: { type: 'string' },
    profile: { type: 'string' },
    out: { type: 'string' },
    'keep-replies': { type: 'boolean' },
  },
});
if (!values.katago || !values.config || !values.model || !values.plan) {
  console.error('Usage: native-analysis-bench.mjs --katago <katago> --config <cfg> --model <model> [--human-model <model>] --plan <name> [--profile <p>] [--out <file>] [--keep-replies]');
  process.exit(2);
}
const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const plan = analysisPlan(values.plan, { positions: json('../test/goldens/positions.json').positions, game: json('../test/goldens/agreement-game.json'), profile: values.profile ?? null });

const logDir = mkdtempSync(join(tmpdir(), 'katago-logs-'));
const overrides = [`logDir=${logDir}`, ...Object.entries(plan.config).map(([k, v]) => `${k}=${v}`)].join(',');
const args = ['analysis', '-config', values.config, '-model', values.model, ...(values['human-model'] ? ['-human-model', values['human-model']] : []), '-override-config', overrides];
const proc = spawn(values.katago, args, { stdio: ['pipe', 'pipe', 'pipe'] });
let stderr = '';
proc.stderr.on('data', (d) => (stderr += d));
proc.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(stderr);
    console.error(`KataGo exited with code ${code}`);
    process.exit(1);
  }
});
const lines = createInterface({ input: proc.stdout });

const { steps, warnings } = await runAnalysisPlan(plan, { send: (l) => proc.stdin.write(l + '\n'), onLine: (r) => lines.on('line', r), keepReplies: values['keep-replies'] === true });
proc.stdin.end();

const version = spawnSync(values.katago, ['version'], { encoding: 'utf8' }).stdout.split('\n')[0];
const out = {
  kind: 'native-analysis',
  katagoVersion: version,
  plan: values.plan,
  profile: values.profile ?? null,
  config: values.config,
  overrides: plan.config,
  model: values.model,
  humanModel: values['human-model'] ?? null,
  date: new Date().toISOString(),
  warnings,
  summary: summarisePlan(steps),
  steps,
};
const text = JSON.stringify(out, null, 2) + '\n';
if (values.out) writeFileSync(values.out, text);
console.log(JSON.stringify({ plan: out.plan, profile: out.profile, humanModel: out.humanModel, summary: out.summary, warnings }));
