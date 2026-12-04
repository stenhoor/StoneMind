#!/usr/bin/env node
// Capture goldens for KataGo's human network (b18c384nbt-humanv0) from native KataGo 1.18.2 (Milestone 7, step 1):
//
// 1. meta: the 192 metadata inputs for each profile, from KataGo's own SGFMetadata::getProfile and fillMetadataRow,
//    built from its source (scripts/native/meta-dump.cpp). Written to test/goldens/human-meta.json.
// 2. raw: the human network's raw outputs (GTP's kata-raw-human-nn <s> 0) on test/goldens/positions.json: all eight
//    symmetries for rank_5k, symmetry 0 for the other profiles, policy optimism 0. Written to test/goldens/b18c384nbt-humanv0.json.
// 3. search: analysis queries with the human network beside a main network and as the only network, each humanSL*
//    setting changed in turn, and the errors native gives. Written to test/goldens/search-human.json.
//
// The main network beside the human one is the b6 test network (test/fixtures), which keeps native's searches and the
// port's reference searches quick: what these goldens check is the human network's part, not the main network's.
// Native runs as for the search goldens (scripts/capture-search-goldens.mjs): one search thread, symmetry 0, the
// features the port doesn't have switched off. The six humanSL*ExploreProb* settings pick the human policy at random
// for a share of visits (search/searchexplorehelpers.cpp), so the exact goldens set them only to 0 or 1, where the
// choice is certain; values in between need a statistical check, as wide root noise has (capture-noise-goldens.mjs).
//
// Use a KataGo built with the CPU (Eigen) backend, as for the other goldens (fp32, the reference pass follows it).
//
//   node packages/engine-webgpu/scripts/capture-human-goldens.mjs --katago-src <KataGo source, 1.18.2> \
//     --katago <katago, Eigen> --gtp-config <gtp_example.cfg> --analysis-config <analysis_example.cfg> \
//     --human-model <b18c384nbt-humanv0.bin.gz> [--parts meta,raw,search] [--cxx g++]
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const goldens = join(here, '..', 'test', 'goldens');
const MAIN_MODEL = join(here, '..', 'test', 'fixtures', 'g170-b6c96-s175395328-d26788732.bin.gz');
const { values } = parseArgs({
  options: {
    'katago-src': { type: 'string' },
    katago: { type: 'string' },
    'gtp-config': { type: 'string' },
    'analysis-config': { type: 'string' },
    'human-model': { type: 'string' },
    parts: { type: 'string', default: 'meta,raw,search' },
    cxx: { type: 'string', default: 'g++' },
  },
});
const parts = new Set(values.parts.split(','));
const need = (flag) => {
  if (!values[flag]) {
    console.error(`needs --${flag} (see the comment at the top of this file)`);
    process.exit(2);
  }
  return values[flag];
};
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const date = new Date().toISOString();

/** Profiles of each family, the two-rank form, the edges of each range, and names KataGo refuses or leaves unset. */
const META_PROFILES = [
  ...['20k', '15k', '10k', '5k', '1k', '1d', '5d', '9d'].flatMap((r) => [`rank_${r}`, `preaz_${r}`]),
  'rank_3k_1d', 'preaz_9d_20k', 'rank_1d_1d',
  'proyear_1800', 'proyear_1950', 'proyear_2020', 'proyear_2021', 'proyear_2023',
  'proyear_ 1950 ', 'proyear_+1950', 'proyear_1950x', 'proyear_99999999999',
  'proyear_1799', 'proyear_2024', 'proyear_x', 'rank_10d', 'rank_21k', 'rank_5k_', 'rank_1d_2d_3d', 'RANK_5k', 'rank_ 5k', 'bogus',
  '', '_', '""',
];

// 1. The metadata inputs.
if (parts.has('meta')) {
  const cpp = join(need('katago-src'), 'cpp');
  const version = /getKataGoVersion\(\) \{\s*return string\("([^"]+)"\)/.exec(readFileSync(join(cpp, 'main.cpp'), 'utf8'))?.[1];
  if (version !== '1.18.2') throw new Error(`the source tree is KataGo ${version}; the port follows 1.18.2`);
  const exe = join(mkdtempSync(join(tmpdir(), 'meta-dump-')), 'meta-dump');
  const sources = [
    join(here, 'native/meta-dump.cpp'),
    ...['neuralnet/sgfmetadata.cpp', 'core/datetime.cpp', 'core/global.cpp', 'core/hash.cpp', 'core/rand.cpp', 'core/md5.cpp', 'core/sha2.cpp',
      'core/rand_helpers.cpp', 'core/test.cpp', 'core/bsearch.cpp', 'core/timer.cpp', 'game/board.cpp'].map((f) => join(cpp, f)),
  ];
  const build = spawnSync(values.cxx, ['-std=c++17', '-O2', `-I${cpp}`, '-o', exe, ...sources], { encoding: 'utf8' });
  if (build.status !== 0) throw new Error(`building meta-dump failed:\n${build.stderr}`);
  const run = spawnSync(exe, [], { input: META_PROFILES.join('\n') + '\n', encoding: 'utf8', maxBuffer: 1 << 26 });
  if (run.status !== 0) throw new Error(`meta-dump failed:\n${run.stderr}`);
  const profiles = run.stdout.trim().split('\n').map((l) => JSON.parse(l));
  if (profiles.length !== META_PROFILES.length) throw new Error(`meta-dump answered ${profiles.length} of ${META_PROFILES.length} profiles`);
  const out = {
    capturedWith: { katagoVersion: version, source: 'neuralnet/sgfmetadata.cpp: SGFMetadata::getProfile and fillMetadataRow', date },
    note: 'For each profile name: the error getProfile throws, or whether the profile is set and, if it is, the 192 inputs for each player to move and board area (each float32 as its exact double).',
    profiles,
  };
  // One profile per line.
  const file = join(goldens, 'human-meta.json');
  const { profiles: ps, ...head } = out;
  writeFileSync(file, JSON.stringify(head, null, 1).replace(/\n}$/, ',\n "profiles": [\n') + ps.map((p) => JSON.stringify(p)).join(',\n') + '\n ]\n}\n');
  console.error(`wrote ${file}`);
}

const katago = parts.has('raw') || parts.has('search') ? need('katago') : '';
const humanModel = parts.has('raw') || parts.has('search') ? need('human-model') : '';
const katagoVersion = katago ? spawnSync(katago, ['version'], { encoding: 'utf8' }).stdout.split('\n')[0] : '';

/** A GTP session: send a command, get its reply. Replies start with "=" or "?" and end with a blank line. */
function gtpSession(args) {
  const child = spawn(katago, args, { stdio: ['pipe', 'pipe', 'pipe'] });
  let buffer = '';
  let stderr = '';
  const waiting = [];
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (c) => (stderr += c));
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const reply = buffer.slice(0, end).replace(/\r/g, '');
      buffer = buffer.slice(end + 2);
      if (!reply.trim()) continue;
      const next = waiting.shift();
      if (!next || !/^[=?]/.test(reply)) throw new Error(`unexpected GTP output (the reply framing is out of step): ${reply.slice(0, 200)}`);
      next(reply);
    }
  });
  child.on('exit', (code) => {
    if (waiting.length) {
      console.error(stderr);
      throw new Error(`katago exited (code ${code}) with commands unanswered`);
    }
  });
  return (command) =>
    new Promise((resolve, reject) => {
      waiting.push((reply) => (reply.startsWith('=') ? resolve(reply.slice(1).trim()) : reject(new Error(`"${command}" failed: ${reply}`))));
      child.stdin.write(command + '\n');
    });
}

/** Parse kata-raw-human-nn's "key value…" text, as capture-goldens.mjs parses kata-raw-nn's. */
function parseRawNN(text, size) {
  const tokens = text.split(/\s+/).filter(Boolean);
  const results = [];
  let current = null;
  const takeNumbers = (n, i) => tokens.slice(i, i + n).map((t) => (t === 'NAN' ? null : Number(t)));
  for (let i = 0; i < tokens.length; ) {
    const key = tokens[i++];
    if (key === 'symmetry') {
      current = { symmetry: Number(tokens[i++]) };
      results.push(current);
    } else if (key === 'policy' || key === 'whiteOwnership') {
      current[key] = takeNumbers(size * size, i);
      i += size * size;
    } else {
      current[key] = Number(tokens[i++]);
    }
  }
  return results;
}

// 2. The raw outputs. One GTP process per profile, the profile set in its config. kata-raw-human-nn takes no policy
// optimism (unlike kata-raw-nn); it uses rootPolicyOptimism from the config, set to 0 here.
const RAW_PROFILES = [
  { profile: 'rank_5k', symmetries: [0, 1, 2, 3, 4, 5, 6, 7] },
  ...['rank_20k', 'rank_1d', 'rank_9d', 'preaz_5k', 'rank_3k_1d', 'proyear_1950', 'proyear_2022'].map((profile) => ({ profile, symmetries: [0] })),
];
if (parts.has('raw')) {
  const positions = JSON.parse(readFileSync(join(goldens, 'positions.json'), 'utf8')).positions;
  const override = 'useFP16=false, rootPolicyOptimism=0';
  const results = [];
  for (const { profile, symmetries } of RAW_PROFILES) {
    const gtp = gtpSession(['gtp', '-config', need('gtp-config'), '-model', MAIN_MODEL, '-human-model', humanModel, '-override-config', `${override}, humanSLProfile=${profile}`]);
    const byPosition = [];
    for (const p of positions) {
      await gtp(`boardsize ${p.boardSize}`);
      await gtp('clear_board');
      await gtp(`kata-set-rules ${p.rules}`);
      await gtp(`komi ${p.komi}`);
      for (const [color, loc] of p.moves) await gtp(`play ${color} ${loc}`);
      const evaluations = [];
      for (const s of symmetries) {
        const parsed = parseRawNN(await gtp(`kata-raw-human-nn ${s}`), p.boardSize);
        if (parsed.length !== 1 || parsed[0].symmetry !== s) throw new Error(`${profile} ${p.id}: expected one evaluation for symmetry ${s}`);
        evaluations.push(parsed[0]);
      }
      byPosition.push({ id: p.id, evaluations });
    }
    await gtp('quit').catch(() => {});
    results.push({ profile, positions: byPosition });
    console.error(`captured raw ${profile}`);
  }
  const out = {
    capturedWith: { katagoVersion, override, modelFile: basename(humanModel), modelSha256: sha256(humanModel), date, backend: 'EIGEN (CPU)' },
    note: 'kata-raw-human-nn <symmetry> with rootPolicyOptimism=0, for each profile (set as humanSLProfile in the config): the human network\'s raw evaluation, policy optimism 0, fp32. Values from White’s perspective; policy null marks an illegal move; rows run from the top (A19 on 19x19).',
    profiles: results,
  };
  const file = join(goldens, 'b18c384nbt-humanv0.json');
  writeFileSync(file, JSON.stringify(out) + '\n');
  console.error(`wrote ${file}`);
}

// 3. The searches.
/** As the search goldens (capture-search-goldens.mjs). */
const OVERRIDES = [
  'numAnalysisThreads=1',
  'numSearchThreadsPerAnalysisThread=1',
  'nnRandomize=false',
  'wideRootNoise=0',
  'rootNumSymmetriesToSample=1',
  'useFP16=false',
  'reportAnalysisWinratesAs=SIDETOMOVE',
];
const OPENING_9 = [['B', 'E5'], ['W', 'C3']];
const OPENING_19 = [['B', 'Q16'], ['W', 'D4'], ['B', 'Q4']];
const LATE_9 = JSON.parse(readFileSync(join(goldens, 'search-late-9.json'), 'utf8')).moves;
const at = (profile, more = {}) => ({ overrideSettings: { humanSLProfile: profile, ...more } });
/**
 * Each query names its networks: `beside` (the b6 main network and the human one, as -human-model), `alone` (the
 * human network as the only one, as -model) or `main` (the b6 network only, no human network).
 */
const SEARCHES = [
  // The batch use: one evaluation, several profiles, on 19x19 and 9x9.
  ...['rank_20k', 'rank_5k', 'rank_1d', 'rank_9d', 'preaz_5k', 'proyear_1950'].map((p) => ({ id: `visit-1-19-${p}`, nets: 'beside', moves: OPENING_19, size: 19, maxVisits: 1, extra: at(p) })),
  { id: 'visit-1-9-rank_5k', nets: 'beside', moves: OPENING_9, size: 9, maxVisits: 1, extra: at('rank_5k') },
  { id: 'visit-1-19-rank_3k_1d-white', nets: 'beside', moves: OPENING_19, size: 19, maxVisits: 1, extra: at('rank_3k_1d') },
  // A search with a profile and every humanSL* setting at its default: only the root uses the human network.
  { id: 'search-9-rank_5k', nets: 'beside', moves: OPENING_9, size: 9, maxVisits: 60, extra: at('rank_5k') },
  { id: 'search-9-late-rank_1d', nets: 'beside', moves: LATE_9.slice(0, 48), size: 9, maxVisits: 60, extra: at('rank_1d') },
  // Each setting in turn. The exploration probabilities at 1, where the choice is certain; the exploration constants with
  // one of them; the move choice's three.
  ...[
    ['root-weightless', { humanSLRootExploreProbWeightless: 1 }],
    ['root-weightful', { humanSLRootExploreProbWeightful: 1 }],
    ['pla-weightless', { humanSLPlaExploreProbWeightless: 1 }],
    ['pla-weightful', { humanSLPlaExploreProbWeightful: 1 }],
    ['opp-weightless', { humanSLOppExploreProbWeightless: 1 }],
    ['opp-weightful', { humanSLOppExploreProbWeightful: 1 }],
    ['all-weightful', { humanSLRootExploreProbWeightful: 1, humanSLPlaExploreProbWeightful: 1, humanSLOppExploreProbWeightful: 1 }],
    ['cpuct-exploration', { humanSLRootExploreProbWeightful: 1, humanSLCpuctExploration: 0.5 }],
    ['cpuct-permanent', { humanSLRootExploreProbWeightful: 1, humanSLCpuctPermanent: 0.2 }],
    ['cpuct-both-pla', { humanSLPlaExploreProbWeightful: 1, humanSLCpuctExploration: 0.5, humanSLCpuctPermanent: 2 }],
    ['chosen-prop', { humanSLChosenMoveProp: 1 }],
    ['chosen-prop-half', { humanSLChosenMoveProp: 0.5 }],
    ['chosen-ignore-pass', { humanSLChosenMoveProp: 1, humanSLChosenMoveIgnorePass: true }],
    ['chosen-pikl', { humanSLChosenMoveProp: 1, humanSLChosenMovePiklLambda: 0.06 }],
  ].flatMap(([name, settings]) => [
    { id: `setting-9-${name}`, nets: 'beside', moves: OPENING_9, size: 9, maxVisits: 60, extra: at('rank_5k', settings) },
    { id: `setting-9-late-${name}`, nets: 'beside', moves: LATE_9.slice(0, 48), size: 9, maxVisits: 60, extra: at('rank_1d', settings) },
  ]),
  // KataGo's own example of playing like a 5k (configs/gtp_human5k_example.cfg), less its move choice temperatures,
  // which the analysis engine doesn't use.
  { id: 'example-5k-19', nets: 'beside', moves: OPENING_19, size: 19, maxVisits: 40, extra: at('preaz_5k', { humanSLChosenMoveProp: 1, humanSLChosenMoveIgnorePass: true, humanSLChosenMovePiklLambda: 100000000, humanSLCpuctExploration: 0.5, humanSLCpuctPermanent: 0.2 }) },
  // The root evaluated in all 8 symmetries and averaged (rootNumSymmetriesToSample, which KataGo's human 5k example sets
  // to 2): by both networks beside each other, and by the human network alone. With all 8 the result has no chance in it.
  { id: 'root-symmetries-9-rank_5k', nets: 'beside', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_5k', { humanSLChosenMoveProp: 1, rootNumSymmetriesToSample: 8 }) },
  { id: 'alone-root-symmetries-9-rank_5k', nets: 'alone', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_5k', { rootNumSymmetriesToSample: 8 }) },
  // The human network alone: its own policy and values drive the search.
  { id: 'alone-visit-1-19-rank_5k', nets: 'alone', moves: OPENING_19, size: 19, maxVisits: 1, extra: at('rank_5k') },
  { id: 'alone-search-9-rank_5k', nets: 'alone', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_5k') },
  { id: 'alone-search-9-rank_20k', nets: 'alone', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_20k') },
  // What native does with a profile and no human network, with a human setting and no second network, with no
  // profile, and with a profile it doesn't know.
  { id: 'main-profile-9', nets: 'main', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_5k') },
  { id: 'main-setting-9', nets: 'main', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_5k', { humanSLChosenMoveProp: 1 }) },
  { id: 'alone-setting-9', nets: 'alone', moves: OPENING_9, size: 9, maxVisits: 30, extra: at('rank_5k', { humanSLChosenMoveProp: 1 }) },
  { id: 'beside-no-profile-9', nets: 'beside', moves: OPENING_9, size: 9, maxVisits: 30, extra: {} },
  { id: 'alone-no-profile-9', nets: 'alone', moves: OPENING_9, size: 9, maxVisits: 1, extra: {} },
  { id: 'beside-bad-profile-9', nets: 'beside', moves: OPENING_9, size: 9, maxVisits: 1, extra: at('rank_10d') },
];
// The optional outputs, less each move's ownership maps: they come from the main network, which the search goldens check.
const INCLUDE = { includeOwnership: true, includeOwnershipStdev: true, includePolicy: true, includePVVisits: true, includeNoResultValue: true };

if (parts.has('search')) {
  const logDir = mkdtempSync(join(tmpdir(), 'katago-logs-'));
  const models = {
    beside: ['-model', MAIN_MODEL, '-human-model', humanModel],
    alone: ['-model', humanModel],
    main: ['-model', MAIN_MODEL],
  };
  const results = [];
  // One KataGo process per query, as for the search goldens: the evaluation cache ignores move history.
  for (const q of SEARCHES) {
    const query = { id: q.id, moves: q.moves, rules: 'tromp-taylor', komi: 7.5, boardXSize: q.size, boardYSize: q.size, maxVisits: q.maxVisits, analysisPVLen: 6, ...INCLUDE, ...q.extra };
    const run = spawnSync(katago, ['analysis', '-config', need('analysis-config'), ...models[q.nets], '-override-config', [`logDir=${logDir}`, ...OVERRIDES].join(',')], { input: JSON.stringify(query) + '\n', encoding: 'utf8', maxBuffer: 1 << 28 });
    if (run.status !== 0) {
      // Native stopped: keep its message, the line after "FATAL ERROR:" (which native writes to its output, not its error
      // output), or else the last line of its error output.
      const lines = [...run.stdout.split('\n'), ...run.stderr.trim().split('\n')].map((l) => l.trim());
      const fatal = lines.indexOf('FATAL ERROR:');
      const message = (fatal >= 0 ? lines[fatal + 1] : lines.at(-1)).replaceAll(humanModel, basename(humanModel)).replaceAll(MAIN_MODEL, basename(MAIN_MODEL));
      results.push({ ...q, rules: 'tromp-taylor', komi: 7.5, fatalError: message });
      console.error(`captured ${q.id} (native stopped: ${message})`);
      continue;
    }
    const lines = run.stdout.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const warnings = lines.filter((l) => 'warning' in l).map(({ id, ...w }) => w);
    const r = lines.find((l) => !('warning' in l));
    if (!r) throw new Error(`${q.id}: no response`);
    const { id, turnNumber, isDuringSearch, ...response } = r;
    // Native's messages name the models by path: keep only the file names, so no local path is committed.
    if (response.error) response.error = response.error.replaceAll(humanModel, basename(humanModel)).replaceAll(MAIN_MODEL, basename(MAIN_MODEL));
    results.push({ ...q, rules: 'tromp-taylor', komi: 7.5, ...(warnings.length ? { warnings } : {}), response });
    console.error(`captured ${q.id}${r.error ? ` (error: ${r.error})` : ''}`);
  }
  const out = {
    capturedWith: {
      katagoVersion,
      overrides: OVERRIDES,
      mainModelFile: basename(MAIN_MODEL),
      mainModelSha256: sha256(MAIN_MODEL),
      humanModelFile: basename(humanModel),
      humanModelSha256: sha256(humanModel),
      date,
    },
    note: 'KataGo analysis engine, one search thread, symmetry 0, the features listed in overrides switched off, every optional output included; values for the side to move. nets: beside = -model <main> -human-model <human>; alone = -model <human>; main = -model <main>. Each query holds native\'s response as it is, less id, turnNumber and isDuringSearch (model paths in messages cut to file names), or fatalError when native stopped.',
    queries: results,
  };
  const file = join(goldens, 'search-human.json');
  const { queries: qs, ...head } = out;
  writeFileSync(file, JSON.stringify(head, null, 1).replace(/\n}$/, ',\n "queries": [\n') + qs.map((q) => JSON.stringify(q)).join(',\n') + '\n ]\n}\n');
  console.error(`wrote ${file}`);
}
