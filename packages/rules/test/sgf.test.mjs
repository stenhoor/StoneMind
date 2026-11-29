// SGF RU[] values: against native KataGo's own SGF reading (the goldens' `ru`, captured with `loadsgf`), the sample
// files, and the two owner decisions (Chinese by source; no RU[] read as Japanese).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromKataGoJson, namedRuleSet, rulesFromSgf, sameRuleSet, sgfSource } from '../dist/index.js';

const goldens = JSON.parse(readFileSync(new URL('./goldens/katago-rules.json', import.meta.url), 'utf8'));

// KataGo parses SPIGHT, then gives the network the nearest rules it supports; the kit doesn't model SPIGHT.
const NOT_MODELLED = new Set(['koSPIGHTscoreAREAtaxNONEsui1']);

for (const golden of goldens.ru) {
  test(`RU[${golden.value}] as KataGo reads it`, () => {
    const result = rulesFromSgf({ RU: golden.value });
    if (golden.unparsed || NOT_MODELLED.has(golden.value)) {
      assert.equal(result.status, 'unknown');
      assert.equal(result.value, golden.value);
      return;
    }
    assert.notEqual(result.status, 'unknown', result.why);
    const katago = fromKataGoJson(golden.katago);
    assert.ok(sameRuleSet(result.rules, katago), JSON.stringify({ kit: result.rules, katago: golden.katago }));
    if (result.komi !== undefined) assert.equal(result.komi, golden.komi, 'the komi RU[] gives');
    else if (result.status === 'named') assert.equal(namedRuleSet(result.id).komi, golden.komi, 'the named set\'s komi');
  });
}

test('RU[Chinese] by source: superko from KGS or OGS, simple ko otherwise', () => {
  const kgs = rulesFromSgf({ RU: 'Chinese', AP: ['CGoban:3'] });
  assert.equal(kgs.status, 'named');
  assert.equal(kgs.id, 'chinese-ogs');
  assert.match(kgs.why, /KGS/);
  assert.equal(rulesFromSgf({ RU: 'chinese', PC: 'The KGS Go Server at http://www.gokgs.com/' }).id, 'chinese-ogs');
  const ogs = rulesFromSgf({ RU: 'Chinese', PC: 'OGS: https://online-go.com/game/1' });
  assert.equal(ogs.id, 'chinese-ogs');
  assert.match(ogs.why, /OGS/);
  assert.equal(rulesFromSgf({ RU: 'Chinese', AP: ['foxwq'] }).id, 'chinese');
  assert.equal(rulesFromSgf({ RU: 'Chinese' }).id, 'chinese');
  // Only "Chinese" depends on the source.
  assert.equal(rulesFromSgf({ RU: 'Japanese', AP: ['CGoban:3'] }).id, 'japanese');
});

test('no RU[], or an empty one, is read as Japanese', () => {
  for (const RU of [undefined, '', '  ']) {
    const r = rulesFromSgf({ RU });
    assert.equal(r.status, 'named');
    assert.equal(r.id, 'japanese');
    assert.match(r.why, /no rules/);
  }
});

test('unknown values say so, with the value', () => {
  const r = rulesFromSgf({ RU: 'Old Chinese' });
  assert.deepEqual(r, { status: 'unknown', value: 'Old Chinese', why: 'Unknown rules: Old Chinese' });
});

test('a KataGo form equal to a named set is reported as that set', () => {
  const r = rulesFromSgf({ RU: 'koSITUATIONALscoreAREAtaxNONEsui0button1whbN-1fpok1komi7' });
  assert.equal(r.status, 'named');
  assert.equal(r.id, 'aga-button');
  assert.equal(r.komi, 7);
  assert.equal(rulesFromSgf({ RU: 'scoreTERRITORY' }).status, 'custom');
});

// The sample files' root properties, read with a small reader that is enough for these files' game info (the SGF kit
// will read them properly).
function rootProperties(text) {
  const root = text.slice(text.indexOf(';') + 1).split(/\s*;/)[0];
  const props = {};
  let last;
  for (const m of root.matchAll(/([A-Za-z]+)?\s*\[((?:\\.|[^\]\\])*)\]/g)) {
    const ident = m[1] ?? last;
    last = ident;
    (props[ident] ??= []).push(m[2].replace(/\\(.)/g, '$1'));
  }
  return props;
}
const fixture = (name) => rootProperties(readFileSync(new URL(`./fixtures/sgf/${name}`, import.meta.url), 'utf8'));

test('the sample files', () => {
  const cases = [
    ['ogs.sgf', 'Japanese', 'ogs', 'japanese'],
    ['kgs.sgf', 'Japanese', 'kgs', 'japanese'],
    ['fox-1.sgf', 'Japanese', undefined, 'japanese'],
    ['fox-2.sgf', 'Japanese', undefined, 'japanese'],
    ['igs.sgf', undefined, undefined, 'japanese'],
    ['ogs-aga-60000005.sgf', 'AGA', 'ogs', 'aga'],
    ['ogs-chinese-60000028.sgf', 'Chinese', 'ogs', 'chinese-ogs'],
    ['ogs-japanese-60000006.sgf', 'Japanese', 'ogs', 'japanese'],
    ['ogs-korean-60000077.sgf', 'Korean', 'ogs', 'korean'],
  ];
  for (const [name, ru, source, id] of cases) {
    const p = fixture(name);
    const input = { RU: p.RU?.[0], AP: p.AP, PC: p.PC?.[0] };
    assert.equal(input.RU, ru, `${name}: RU[]`);
    assert.equal(sgfSource(input), source, `${name}: source`);
    const r = rulesFromSgf(input);
    assert.equal(r.status, 'named', name);
    assert.equal(r.id, id, name);
  }
  // Fox gives AP[] twice.
  assert.deepEqual(fixture('fox-1.sgf').AP, ['GNU Go:3.8', 'foxwq']);
});
