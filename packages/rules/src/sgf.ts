/**
 * SGF `RU[]` values mapped to rule sets. The table is built from what was found, not guessed (decided by the owner on
 * 2026-11-29; `docs/OPEN-QUESTIONS.md` 25 and 26):
 *
 * - **FF[4]'s names** for Go: `AGA`, `GOE`, `Japanese` and `NZ` (red-bean.com/sgf/properties.html, RU).
 * - **The sample files** (`test/fixtures/sgf/`): Fox, KGS and OGS write `RU[Japanese]`; the IGS sample has no `RU[]`.
 * - **Every value KataGo reads**, as its `Rules::parseRulesHelper` reads it (KataGo 1.18, `cpp/game/rules.cpp`): its
 *   names and their spellings, case-insensitive and trimmed, its JSON object form, and its compact form (such as
 *   `koPOSITIONALscoreAREAtaxNONEsui1`), case-sensitive. KataGo writes these into the SGF files it saves.
 *
 * Two values depend on the owner's decisions rather than on KataGo:
 * - **`Chinese`** means positional superko when the file comes from KGS or OGS, which both use it for their Chinese
 *   rules (gokgs.com/help/rulesets.html; lightvector.github.io/KataGo/rules.html), and simple ko otherwise.
 * - **No `RU[]`** (or an empty one) is read as Japanese, the FF[3] specification's default. FF[4] gives none.
 *
 * Anything else is reported as unknown, never assumed.
 */
import { NAMED_RULE_SETS, namedRuleSet, type RuleSetId } from './named.js';
import { sameRuleSet, type KoRule, type RuleSet, type ScoringRule, type TaxRule, type WhiteHandicapBonus } from './rule-set.js';

/** The game-info properties the mapping reads. Pass each as the file holds it; `AP` may appear more than once. */
export interface SgfRulesInput {
  RU?: string | undefined;
  AP?: readonly string[] | undefined;
  PC?: string | undefined;
}

export type SgfRulesResult =
  | {
      status: 'named';
      id: RuleSetId;
      rules: RuleSet;
      /** A komi the `RU[]` value itself gave (KataGo's JSON and compact forms can). A game's `KM[]` is separate. */
      komi?: number;
      /** Why the value maps to this rule set, for the player. */
      why: string;
    }
  | { status: 'custom'; rules: RuleSet; komi?: number; why: string }
  | { status: 'unknown'; value: string; why: string };

/** Where an SGF file comes from, as far as its `AP[]` and `PC[]` say. */
export type SgfSource = 'kgs' | 'ogs' | undefined;

/**
 * The server a file comes from: KGS when its application is CGoban 3 (KGS's client, as in the KGS sample) or its place
 * names KGS; OGS when its place names OGS or online-go.com (as in the OGS sample).
 */
export function sgfSource(input: SgfRulesInput): SgfSource {
  const pc = (input.PC ?? '').toLowerCase();
  if ((input.AP ?? []).some((ap) => /^cgoban:3/i.test(ap.trim())) || /\bkgs\b|gokgs\.com/.test(pc)) return 'kgs';
  if (/^ogs\b|online-go\.com/.test(pc)) return 'ogs';
  return undefined;
}

// KataGo's names, as `parseRulesHelper` compares them after lowercasing and trimming.
const KATAGO_NAMES: ReadonlyArray<readonly [readonly string[], RuleSetId | 'chinese-by-source']> = [
  [['japanese'], 'japanese'],
  [['korean'], 'korean'],
  [['chinese'], 'chinese-by-source'],
  [['chineseogs', 'chinese_ogs', 'chinese-ogs', 'chinesekgs', 'chinese_kgs', 'chinese-kgs'], 'chinese-ogs'],
  [
    ['ancientarea', 'ancient-area', 'ancient_area', 'ancient area', 'stonescoring', 'stone-scoring', 'stone_scoring', 'stone scoring'],
    'stone-scoring',
  ],
  [['ancientterritory', 'ancient-territory', 'ancient_territory', 'ancient territory'], 'ancient-territory'],
  [['agabutton', 'aga-button', 'aga_button', 'aga button'], 'aga-button'],
  [['aga'], 'aga'],
  [['bga'], 'bga'],
  [['french'], 'french'],
  [['nz', 'newzealand', 'new zealand', 'new-zealand', 'new_zealand'], 'new-zealand'],
  [['tromp-taylor', 'tromp_taylor', 'tromp taylor', 'tromptaylor'], 'tromp-taylor'],
  [['goe', 'ing'], 'ing'],
];
const byName = new Map<string, RuleSetId | 'chinese-by-source'>(
  KATAGO_NAMES.flatMap(([names, id]) => names.map((n) => [n, id] as const)),
);

const SOURCE_LABEL = { kgs: 'KGS', ogs: 'OGS' } as const;

function named(id: RuleSetId, why: string, komi?: number): SgfRulesResult {
  const n = namedRuleSet(id)!;
  return komi === undefined ? { status: 'named', id, rules: n.rules, why } : { status: 'named', id, rules: n.rules, komi, why };
}

/** A parsed KataGo JSON or compact form, reported as the named set it equals, or as a custom rule set. */
function parsed(rules: RuleSet, komi: number | undefined, form: string): SgfRulesResult {
  const match = NAMED_RULE_SETS.find((n) => sameRuleSet(n.rules, rules));
  if (match) return named(match.id, `KataGo's ${form} for ${match.label} rules`, komi);
  const why = `KataGo's ${form}`;
  return komi === undefined ? { status: 'custom', rules, why } : { status: 'custom', rules, komi, why };
}

// KataGo's defaults for its JSON and compact forms: Tromp-Taylor, with the tax and komi following the scoring.
const tromp = (): RuleSet => ({ ...namedRuleSet('tromp-taylor')!.rules });
const KO: Record<string, KoRule> = { SIMPLE: 'simple', POSITIONAL: 'positional', SITUATIONAL: 'situational' };
const SCORING: Record<string, ScoringRule> = { AREA: 'area', TERRITORY: 'territory' };
const TAX: Record<string, TaxRule> = { NONE: 'none', SEKI: 'seki', ALL: 'all' };
const WHB: Record<string, WhiteHandicapBonus> = { '0': '0', N: 'N', 'N-1': 'N-1' };

function komiOk(k: number): boolean {
  return Number.isFinite(k) && k >= -400 && k <= 400 && k * 2 === Math.round(k * 2);
}

/** KataGo's JSON object form. Returns undefined where KataGo would refuse it, or uses what the kit doesn't model. */
function fromJsonForm(text: string): { rules: RuleSet; komi: number | undefined } | undefined {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return undefined;
  const rules = tromp();
  let komi: number | undefined;
  let taxGiven = false;
  for (const [key, value] of Object.entries(input)) {
    if (key === 'ko' && typeof value === 'string' && KO[value]) rules.ko = KO[value];
    else if ((key === 'score' || key === 'scoring') && typeof value === 'string' && SCORING[value]) rules.scoring = SCORING[value];
    else if (key === 'tax' && typeof value === 'string' && TAX[value]) {
      rules.tax = TAX[value];
      taxGiven = true;
    }
    else if (key === 'suicide' && typeof value === 'boolean') rules.multiStoneSuicide = value;
    else if (key === 'hasButton' && typeof value === 'boolean') rules.button = value;
    else if (key === 'whiteHandicapBonus' && typeof value === 'string' && WHB[value]) rules.whiteHandicapBonus = WHB[value];
    else if (key === 'friendlyPassOk' && typeof value === 'boolean') rules.friendlyPass = value;
    else if (key === 'komi' && typeof value === 'number' && komiOk(value)) komi = value;
    else return undefined;
  }
  if (!taxGiven) rules.tax = rules.scoring === 'territory' ? 'seki' : 'none';
  return { rules, komi };
}

/** KataGo's compact form, such as `koPOSITIONALscoreAREAtaxNONEsui1komi7.5`. Case-sensitive, as in KataGo. */
function fromCompactForm(text: string): { rules: RuleSet; komi: number | undefined } | undefined {
  const rules = tromp();
  let komi: number | undefined;
  let taxGiven = false;
  let s = text.trim();
  if (s.length === 0) return undefined;
  const take = (prefix: string): boolean => {
    if (!s.startsWith(prefix)) return false;
    s = s.slice(prefix.length).trim();
    return true;
  };
  const choose = <T>(options: Record<string, T>): T | undefined => {
    // Longest first, so "N-1" is tried before "N".
    for (const key of Object.keys(options).sort((a, b) => b.length - a.length)) if (take(key)) return options[key];
    return undefined;
  };
  while (s.length > 0) {
    if (take('komi')) {
      const m = /^[^A-Za-z\s]*/.exec(s)![0];
      const k = Number(m);
      if (m === '' || !Number.isFinite(k) || Math.abs(k) > 1e5) return undefined;
      komi = k;
      s = s.slice(m.length).trim();
    } else if (take('ko')) {
      const v = choose(KO);
      if (!v) return undefined;
      rules.ko = v;
    } else if (take('scoring') || take('score')) {
      const v = choose(SCORING);
      if (!v) return undefined;
      rules.scoring = v;
    } else if (take('tax')) {
      const v = choose(TAX);
      if (!v) return undefined;
      rules.tax = v;
      taxGiven = true;
    } else if (take('sui')) {
      const v = choose({ '1': true, '0': false });
      if (v === undefined) return undefined;
      rules.multiStoneSuicide = v;
    } else if (take('button')) {
      const v = choose({ '1': true, '0': false });
      if (v === undefined) return undefined;
      rules.button = v;
    } else if (take('whb')) {
      const v = choose(WHB);
      if (!v) return undefined;
      rules.whiteHandicapBonus = v;
    } else if (take('fpok')) {
      const v = choose({ '1': true, '0': false });
      if (v === undefined) return undefined;
      rules.friendlyPass = v;
    } else return undefined;
  }
  if (!taxGiven) rules.tax = rules.scoring === 'territory' ? 'seki' : 'none';
  return { rules, komi };
}

/** The rule set an SGF file's `RU[]` names, with the reason, or that the value is unknown. */
export function rulesFromSgf(input: SgfRulesInput): SgfRulesResult {
  const value = input.RU;
  if (value === undefined || value.trim() === '') return named('japanese', 'The file gives no rules, so Japanese is assumed');
  const key = value.trim().toLowerCase();
  const id = byName.get(key);
  if (id === 'chinese-by-source') {
    const source = sgfSource(input);
    return source
      ? named('chinese-ogs', `Chinese, with superko as ${SOURCE_LABEL[source]} plays it`)
      : named('chinese', 'Chinese');
  }
  if (id) return named(id, namedRuleSet(id)!.label);
  if (value.trim().startsWith('{')) {
    const r = fromJsonForm(value.trim());
    if (r) return parsed(r.rules, r.komi, 'rules object');
  } else {
    const r = fromCompactForm(value);
    if (r) return parsed(r.rules, r.komi, 'rules string');
  }
  return { status: 'unknown', value, why: `Unknown rules: ${value}` };
}
