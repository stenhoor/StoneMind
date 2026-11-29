// Captures the rules kit's KataGo goldens from a native KataGo, through its GTP: for each named rule set, the rules
// KataGo reports (`kata-get-rules`) after `kata-set-rules` with the set's shorthand, and again with the kit's JSON form;
// and for each RU[] value below, the rules KataGo reads it as, or its refusal.
// Run on a machine with KataGo after building the kit:
//
//   node packages/rules/scripts/capture-katago-goldens.mjs --katago <katago> --model <model.bin.gz> --config <gtp.cfg>
//
// It writes packages/rules/test/goldens/katago-rules.json. The model only has to load; any network will do.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { NAMED_RULE_SETS, toKataGoJson } from '../dist/index.js';

const { values } = parseArgs({
  options: {
    katago: { type: 'string' },
    model: { type: 'string' },
    config: { type: 'string' },
    out: { type: 'string', default: new URL('../test/goldens/katago-rules.json', import.meta.url).pathname },
  },
});
for (const k of ['katago', 'model', 'config']) if (!values[k]) throw new Error(`--${k} is required`);

const child = spawn(values.katago, ['gtp', '-model', values.model, '-config', values.config], { stdio: ['pipe', 'pipe', 'pipe'] });
// KataGo writes its warnings for an SGF's rules to stderr.
let stderr = '';
child.stderr.setEncoding('utf8');
child.stderr.on('data', (chunk) => (stderr += chunk));
let buffer = '';
const waiting = [];
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  buffer += chunk;
  // A GTP response ends with a blank line.
  let end;
  while ((end = buffer.indexOf('\n\n')) >= 0) {
    const response = buffer.slice(0, end).trim();
    buffer = buffer.slice(end + 2);
    waiting.shift()?.(response);
  }
});
const send = (command) =>
  new Promise((resolve, reject) => {
    waiting.push((response) => (response.startsWith('=') ? resolve(response.slice(1).trim()) : reject(new Error(`${command}: ${response}`))));
    child.stdin.write(`${command}\n`);
  });

const version = await send('version');
const sets = [];
for (const n of NAMED_RULE_SETS) {
  await send(`kata-set-rules ${n.katago}`);
  const byName = JSON.parse(await send('kata-get-rules'));
  await send(`kata-set-rules ${JSON.stringify(toKataGoJson(n.rules))}`);
  const byJson = JSON.parse(await send('kata-get-rules'));
  sets.push({ id: n.id, katago: n.katago, byName, byJson });
}
// RU[] values, read by KataGo's own SGF reading (`loadsgf` of a one-node file with only GM, FF, SZ and RU, so no KM):
// each spelling KataGo's parseRulesHelper names, the FF[4] names as files write them, case and space variants, KataGo's
// compact and JSON forms, and values KataGo can't parse. Each records KataGo's rules and komi, or that it couldn't parse
// the value (its stderr warning; it then keeps the rules it had).
const RU_CASES = [
  'japanese', 'korean', 'chinese',
  'chineseogs', 'chinese_ogs', 'chinese-ogs', 'chinesekgs', 'chinese_kgs', 'chinese-kgs',
  'ancientarea', 'ancient-area', 'ancient_area', 'ancient area', 'stonescoring', 'stone-scoring', 'stone_scoring', 'stone scoring',
  'ancientterritory', 'ancient-territory', 'ancient_territory', 'ancient territory',
  'agabutton', 'aga-button', 'aga_button', 'aga button', 'aga', 'bga', 'french',
  'nz', 'newzealand', 'new zealand', 'new-zealand', 'new_zealand',
  'tromp-taylor', 'tromp_taylor', 'tromp taylor', 'tromptaylor', 'goe', 'ing',
  'Japanese', 'JAPANESE', 'AGA', 'GOE', 'NZ', 'Chinese', 'Korean', 'TrompTaylor', 'Chinese-OGS', 'StoneScoring', 'NewZealand',
  'koPOSITIONALscoreAREAtaxNONEsui1', 'koSIMPLEscoreTERRITORYtaxSEKIsui0', 'koSITUATIONALscoreAREAtaxNONEsui0button1whbN-1fpok1komi7',
  'scoreTERRITORY', 'koSIMPLEscoringAREAtaxALLsui0fpok1', 'koSPIGHTscoreAREAtaxNONEsui1', 'kopositionalscorearea',
  '{"ko":"SIMPLE","scoring":"TERRITORY"}', '{"ko":"SITUATIONAL","suicide":false,"whiteHandicapBonus":"N-1","friendlyPassOk":true}',
  '{"komi":6.5}', '{"ko":"simple"}', '{"rules":"japanese"}',
  'Old Chinese', 'Ing Goe', 'Chinese, pair go', 'unknown',
];
const dir = mkdtempSync(join(tmpdir(), 'rules-goldens-'));
const ru = [];
for (const [i, value] of RU_CASES.entries()) {
  const file = join(dir, `${i}.sgf`);
  writeFileSync(file, `(;GM[1]FF[4]SZ[19]RU[${value.replace(/[\\\]]/g, (c) => `\\${c}`)}])`);
  await send('kata-set-rules tromp-taylor');
  stderr = '';
  await send(`loadsgf ${file}`);
  const rules = JSON.parse(await send('kata-get-rules'));
  const komi = Number(await send('get_komi'));
  const warning = /could not parse rules[^\n]*/i.exec(stderr)?.[0];
  ru.push(warning ? { value, unparsed: warning } : { value, katago: rules, komi });
}
rmSync(dir, { recursive: true });
await send('quit');
child.stdin.end();

writeFileSync(
  values.out,
  `${JSON.stringify({ capturedWith: `KataGo ${version}, GTP: kata-set-rules then kata-get-rules; loadsgf, kata-get-rules and get_komi`, sets, ru }, null, 2)}\n`,
);
console.log(`Wrote ${sets.length} rule sets and ${ru.length} RU[] values to ${values.out}`);
