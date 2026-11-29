/**
 * A rule set in KataGo's forms: the `rules` field of an analysis query (a shorthand name, or a JSON object) and GTP's
 * `kata-set-rules`. The JSON form is the one KataGo documents for `kata-get-rules` and `kata-set-rules`
 * (`docs/GTP_Extensions.md`, KataGo 1.18): every field is given, so KataGo's defaults for missing fields don't apply.
 */
import { namedRuleSet, type RuleSetId } from './named.js';
import { isRuleSet, sameRuleSet, type RuleSet } from './rule-set.js';

/** KataGo's JSON form of a rule set. */
export interface KataGoRulesJson {
  ko: 'SIMPLE' | 'POSITIONAL' | 'SITUATIONAL';
  scoring: 'AREA' | 'TERRITORY';
  tax: 'NONE' | 'SEKI' | 'ALL';
  suicide: boolean;
  hasButton: boolean;
  whiteHandicapBonus: '0' | 'N' | 'N-1';
  friendlyPassOk: boolean;
}

/** A rule set as KataGo's JSON object. */
export function toKataGoJson(rules: RuleSet): KataGoRulesJson {
  return {
    ko: rules.ko === 'simple' ? 'SIMPLE' : rules.ko === 'positional' ? 'POSITIONAL' : 'SITUATIONAL',
    scoring: rules.scoring === 'area' ? 'AREA' : 'TERRITORY',
    tax: rules.tax === 'none' ? 'NONE' : rules.tax === 'seki' ? 'SEKI' : 'ALL',
    suicide: rules.multiStoneSuicide,
    hasButton: rules.button,
    whiteHandicapBonus: rules.whiteHandicapBonus,
    friendlyPassOk: rules.friendlyPass,
  };
}

/**
 * A rule set from KataGo's JSON object, as `kata-get-rules` prints it. Returns undefined if a field is missing or has a
 * value this kit doesn't model (such as KataGo's undocumented "SPIGHT" ko rule).
 */
export function fromKataGoJson(json: unknown): RuleSet | undefined {
  if (typeof json !== 'object' || json === null) return undefined;
  const j = json as Record<string, unknown>;
  const ko = ({ SIMPLE: 'simple', POSITIONAL: 'positional', SITUATIONAL: 'situational' } as const)[j['ko'] as 'SIMPLE'];
  const scoring = ({ AREA: 'area', TERRITORY: 'territory' } as const)[j['scoring'] as 'AREA'];
  const tax = ({ NONE: 'none', SEKI: 'seki', ALL: 'all' } as const)[j['tax'] as 'NONE'];
  const rules = {
    ko, scoring, tax,
    multiStoneSuicide: j['suicide'], button: j['hasButton'], whiteHandicapBonus: j['whiteHandicapBonus'],
    friendlyPass: j['friendlyPassOk'],
  };
  return isRuleSet(rules) ? rules : undefined;
}

/**
 * The `rules` field of a KataGo analysis query: the named rule set's KataGo shorthand when `named` is given and its
 * rules are exactly `rules`, otherwise the JSON object.
 */
export function toKataGoRules(rules: RuleSet, named?: RuleSetId): string | KataGoRulesJson {
  const n = named === undefined ? undefined : namedRuleSet(named);
  return n !== undefined && sameRuleSet(n.rules, rules) ? n.katago : toKataGoJson(rules);
}

/** The GTP command that sets this rule set in KataGo (`kata-set-rules`). It doesn't change the board or komi. */
export function kataSetRulesCommand(rules: RuleSet, named?: RuleSetId): string {
  const r = toKataGoRules(rules, named);
  return `kata-set-rules ${typeof r === 'string' ? r : JSON.stringify(r)}`;
}
