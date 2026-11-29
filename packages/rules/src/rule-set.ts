/**
 * A Go rule set, as data. Every field is a choice real rule sets differ on. The model is KataGo's, as its GTP extensions
 * document it (`kata-get-rules`, KataGo 1.18), which covers the common rule sets; the names here are StoneMind's own.
 * The field descriptions follow KataGo's. KataGo's code also has a fourth ko rule, "SPIGHT", which its documentation
 * doesn't list; it is left out. Komi is not part of a rule set: a game
 * records its own (SGF `KM[]`), and each named rule set only suggests one.
 *
 * Plain data, so a rule set is JSON-serialisable and can be stored with a game or a player's settings.
 */

/** Which repeated positions are illegal. */
export type KoRule =
  /** Only the immediate recapture of a single-stone ko. */
  | 'simple'
  /** No move may repeat a whole-board position, whoever is to play (positional superko). */
  | 'positional'
  /** No move may repeat a whole-board position with the same player to move (situational superko). */
  | 'situational';

/** How the score is counted. */
export type ScoringRule =
  /** Stones on the board plus surrounded empty points (Chinese-style). */
  | 'area'
  /** Surrounded empty points plus captures (Japanese-style). */
  | 'territory';

/** Which groups pay a tax of points. */
export type TaxRule =
  /** No tax. */
  | 'none'
  /** Territory in seki is taxed: it counts for no one. */
  | 'seki'
  /** Every group pays a tax of up to 2 points for its eyes. */
  | 'all';

/** Extra points White gets in a handicap game, for N handicap stones. */
export type WhiteHandicapBonus = '0' | 'N' | 'N-1';

export interface RuleSet {
  ko: KoRule;
  scoring: ScoringRule;
  tax: TaxRule;
  /** Whether a move that captures its own group of two or more stones is legal. In KataGo's model, single-stone suicide
   * never is. */
  multiStoneSuicide: boolean;
  /** Whether button Go is used: the first player to pass takes a button worth half a point. */
  button: boolean;
  whiteHandicapBonus: WhiteHandicapBonus;
  /** When false, a player should capture all dead stones before passing. */
  friendlyPass: boolean;
}

export const KO_RULES: readonly KoRule[] = ['simple', 'positional', 'situational'];
export const SCORING_RULES: readonly ScoringRule[] = ['area', 'territory'];
export const TAX_RULES: readonly TaxRule[] = ['none', 'seki', 'all'];
export const WHITE_HANDICAP_BONUSES: readonly WhiteHandicapBonus[] = ['0', 'N', 'N-1'];

/** Whether two rule sets are the same in every field. */
export function sameRuleSet(a: RuleSet, b: RuleSet): boolean {
  return (
    a.ko === b.ko &&
    a.scoring === b.scoring &&
    a.tax === b.tax &&
    a.multiStoneSuicide === b.multiStoneSuicide &&
    a.button === b.button &&
    a.whiteHandicapBonus === b.whiteHandicapBonus &&
    a.friendlyPass === b.friendlyPass
  );
}

/** Whether a value is a complete, valid rule set (for data read from storage or a file). */
export function isRuleSet(value: unknown): value is RuleSet {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    KO_RULES.includes(v['ko'] as KoRule) &&
    SCORING_RULES.includes(v['scoring'] as ScoringRule) &&
    TAX_RULES.includes(v['tax'] as TaxRule) &&
    typeof v['multiStoneSuicide'] === 'boolean' &&
    typeof v['button'] === 'boolean' &&
    WHITE_HANDICAP_BONUSES.includes(v['whiteHandicapBonus'] as WhiteHandicapBonus) &&
    typeof v['friendlyPass'] === 'boolean'
  );
}
