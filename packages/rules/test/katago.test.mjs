// The named rule sets against native KataGo: the goldens hold what KataGo 1.18.2 reports (`kata-get-rules`) after
// `kata-set-rules` with each set's shorthand and with the kit's JSON form (scripts/capture-katago-goldens.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NAMED_RULE_SETS, fromKataGoJson, kataSetRulesCommand, namedRuleSet, sameRuleSet, toKataGoJson, toKataGoRules,
} from '../dist/index.js';

const goldens = JSON.parse(readFileSync(new URL('./goldens/katago-rules.json', import.meta.url), 'utf8'));

test('the goldens cover every named rule set', () => {
  assert.deepEqual(goldens.sets.map((s) => s.id), NAMED_RULE_SETS.map((n) => n.id));
});

for (const golden of goldens.sets) {
  test(`${golden.id}: KataGo's rules for its shorthand are the kit's`, () => {
    const named = namedRuleSet(golden.id);
    assert.equal(golden.katago, named.katago);
    const fromKataGo = fromKataGoJson(golden.byName);
    assert.ok(fromKataGo, 'KataGo reported a rule set the kit models');
    assert.ok(sameRuleSet(fromKataGo, named.rules), JSON.stringify({ katago: golden.byName, kit: toKataGoJson(named.rules) }));
  });
  test(`${golden.id}: the kit's JSON form is KataGo's own, and KataGo reads it as the same rules`, () => {
    assert.deepEqual(toKataGoJson(namedRuleSet(golden.id).rules), golden.byName);
    assert.deepEqual(golden.byJson, golden.byName);
  });
}

test('toKataGoRules sends the shorthand only when the rules are the named set exactly', () => {
  const japanese = namedRuleSet('japanese');
  assert.equal(toKataGoRules(japanese.rules, 'japanese'), 'japanese');
  assert.deepEqual(toKataGoRules({ ...japanese.rules, tax: 'none' }, 'japanese'), toKataGoJson({ ...japanese.rules, tax: 'none' }));
  assert.deepEqual(toKataGoRules(japanese.rules), toKataGoJson(japanese.rules));
});

test('kataSetRulesCommand', () => {
  const aga = namedRuleSet('aga');
  assert.equal(kataSetRulesCommand(aga.rules, 'aga'), 'kata-set-rules aga');
  assert.equal(kataSetRulesCommand(aga.rules), `kata-set-rules ${JSON.stringify(toKataGoJson(aga.rules))}`);
});

test("fromKataGoJson refuses what the kit doesn't model", () => {
  const json = toKataGoJson(namedRuleSet('chinese').rules);
  assert.equal(fromKataGoJson({ ...json, ko: 'SPIGHT' }), undefined);
  assert.equal(fromKataGoJson({ ...json, tax: undefined }), undefined);
  assert.equal(fromKataGoJson('chinese'), undefined);
});
