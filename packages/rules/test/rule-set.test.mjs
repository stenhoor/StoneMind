import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAMED_RULE_SETS, isRuleSet, namedRuleSet, sameRuleSet } from '../dist/index.js';

test('named rule sets have unique ids, labels and KataGo names, and valid rules', () => {
  for (const key of ['id', 'label', 'katago']) {
    assert.equal(new Set(NAMED_RULE_SETS.map((n) => n[key])).size, NAMED_RULE_SETS.length, key);
  }
  for (const n of NAMED_RULE_SETS) {
    assert.ok(isRuleSet(n.rules), n.id);
    assert.ok(Number.isFinite(n.komi) && n.komi * 2 === Math.round(n.komi * 2), `${n.id} komi is a half-integer`);
  }
});

test('named rule sets are frozen and JSON round-trip', () => {
  for (const n of NAMED_RULE_SETS) {
    assert.ok(Object.isFrozen(n) && Object.isFrozen(n.rules), n.id);
    const back = JSON.parse(JSON.stringify(n.rules));
    assert.ok(isRuleSet(back) && sameRuleSet(back, n.rules), n.id);
  }
});

test('namedRuleSet', () => {
  assert.equal(namedRuleSet('japanese').label, 'Japanese');
  assert.equal(namedRuleSet('nope'), undefined);
});

test('isRuleSet refuses incomplete or invalid values', () => {
  const ok = { ...namedRuleSet('chinese').rules };
  assert.ok(isRuleSet(ok));
  for (const [k, v] of [['ko', 'spight'], ['scoring', 'AREA'], ['tax', 'some'], ['multiStoneSuicide', 'no'], ['button', 1],
    ['whiteHandicapBonus', 'N+1'], ['friendlyPass', null]]) {
    assert.equal(isRuleSet({ ...ok, [k]: v }), false, k);
  }
  const { ko, ...missing } = ok;
  assert.equal(isRuleSet(missing), false);
  assert.equal(isRuleSet(null), false);
});
