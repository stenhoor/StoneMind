/**
 * Named rule sets. The definitions follow KataGo's (`Rules::parseRulesHelper` in `cpp/game/rules.cpp`, KataGo 1.18,
 * read as a reference), and each one's `katago` name is a shorthand KataGo accepts for it, so an engine is sent exactly
 * that rule set. Where KataGo gives two names the same rule set (Japanese and Korean; AGA, BGA and French), each keeps its
 * own entry here, because a player and a game record name them apart.
 */
import type { RuleSet } from './rule-set.js';

export type RuleSetId =
  | 'japanese'
  | 'korean'
  | 'chinese'
  | 'chinese-ogs'
  | 'stone-scoring'
  | 'ancient-territory'
  | 'aga'
  | 'aga-button'
  | 'bga'
  | 'french'
  | 'new-zealand'
  | 'tromp-taylor'
  | 'ing';

export interface NamedRuleSet {
  id: RuleSetId;
  /** The name shown to a player. */
  label: string;
  rules: RuleSet;
  /** The komi this rule set usually goes with. A game's own komi (SGF `KM[]`) takes precedence. */
  komi: number;
  /** The shorthand KataGo accepts for this rule set, in its analysis queries and in `kata-set-rules`. */
  katago: string;
}

const territorySeki: RuleSet = {
  ko: 'simple', scoring: 'territory', tax: 'seki', multiStoneSuicide: false, button: false, whiteHandicapBonus: '0',
  friendlyPass: false,
};
const agaLike: RuleSet = {
  ko: 'situational', scoring: 'area', tax: 'none', multiStoneSuicide: false, button: false, whiteHandicapBonus: 'N-1',
  friendlyPass: true,
};

const list: readonly NamedRuleSet[] = [
  { id: 'japanese', label: 'Japanese', rules: territorySeki, komi: 6.5, katago: 'japanese' },
  { id: 'korean', label: 'Korean', rules: territorySeki, komi: 6.5, katago: 'korean' },
  {
    id: 'chinese', label: 'Chinese', komi: 7.5, katago: 'chinese',
    rules: { ko: 'simple', scoring: 'area', tax: 'none', multiStoneSuicide: false, button: false, whiteHandicapBonus: 'N', friendlyPass: true },
  },
  {
    // KataGo's name for Chinese rules with positional superko, as OGS and KGS apply them ("chinese-ogs", "chinese-kgs").
    id: 'chinese-ogs', label: 'Chinese (superko, as OGS and KGS)', komi: 7.5, katago: 'chinese-ogs',
    rules: { ko: 'positional', scoring: 'area', tax: 'none', multiStoneSuicide: false, button: false, whiteHandicapBonus: 'N', friendlyPass: true },
  },
  {
    id: 'stone-scoring', label: 'Stone scoring', komi: 7.5, katago: 'stone-scoring',
    rules: { ko: 'simple', scoring: 'area', tax: 'all', multiStoneSuicide: false, button: false, whiteHandicapBonus: '0', friendlyPass: true },
  },
  {
    id: 'ancient-territory', label: 'Ancient territory', komi: 6.5, katago: 'ancient-territory',
    rules: { ko: 'simple', scoring: 'territory', tax: 'all', multiStoneSuicide: false, button: false, whiteHandicapBonus: '0', friendlyPass: false },
  },
  { id: 'aga', label: 'AGA', rules: agaLike, komi: 7.5, katago: 'aga' },
  {
    id: 'aga-button', label: 'AGA with a button', komi: 7, katago: 'aga-button',
    rules: { ...agaLike, button: true },
  },
  { id: 'bga', label: 'BGA', rules: agaLike, komi: 7.5, katago: 'bga' },
  { id: 'french', label: 'French', rules: agaLike, komi: 7.5, katago: 'french' },
  {
    id: 'new-zealand', label: 'New Zealand', komi: 7, katago: 'new-zealand',
    rules: { ko: 'situational', scoring: 'area', tax: 'none', multiStoneSuicide: true, button: false, whiteHandicapBonus: '0', friendlyPass: true },
  },
  {
    id: 'tromp-taylor', label: 'Tromp-Taylor', komi: 7.5, katago: 'tromp-taylor',
    rules: { ko: 'positional', scoring: 'area', tax: 'none', multiStoneSuicide: true, button: false, whiteHandicapBonus: '0', friendlyPass: false },
  },
  {
    // KataGo accepts "ing" and "goe" for it.
    id: 'ing', label: 'Ing', komi: 7.5, katago: 'ing',
    rules: { ko: 'positional', scoring: 'area', tax: 'none', multiStoneSuicide: true, button: false, whiteHandicapBonus: '0', friendlyPass: true },
  },
];

/** Every named rule set, in a stable order. Each entry and its rule set are frozen. */
export const NAMED_RULE_SETS: readonly NamedRuleSet[] = Object.freeze(
  list.map((n) => Object.freeze({ ...n, rules: Object.freeze({ ...n.rules }) })),
);

const byId = new Map<string, NamedRuleSet>(NAMED_RULE_SETS.map((n) => [n.id, n]));

/** The named rule set with this id, or undefined. */
export function namedRuleSet(id: string): NamedRuleSet | undefined {
  return byId.get(id);
}
