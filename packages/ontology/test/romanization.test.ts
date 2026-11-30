import { describe, expect, it } from "vitest";
import {
  hepburn,
  isPinyinSyllables,
  normalizeRomanization,
  revisedRomanization,
  romanizationConsistent,
  stripDiacritics,
} from "../src/romanization.js";

describe("hepburn", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["せんて", "sente"],
    ["ごて", "gote"],
    ["てすじ", "tesuji"],
    ["じょうせき", "jōseki"],
    ["ふせき", "fuseki"],
    ["しちょう", "shichō"],
    ["うちこみ", "uchikomi"],
    ["かけめ", "kakeme"],
    ["こう", "kō"],
    ["よせ", "yose"],
    ["ようすみる", "yōsumiru"],
    ["ほんて", "honte"],
    ["なかで", "nakade"],
    ["みあい", "miai"],
    ["きかし", "kikashi"],
    ["あじ", "aji"],
    ["あつみ", "atsumi"],
    ["すていし", "suteishi"],
    ["さんさん", "sansan"],
    ["てんげん", "tengen"],
    ["ほし", "hoshi"],
    ["もく", "moku"],
    ["てぬき", "tenuki"],
    ["きりちがい", "kirichigai"],
    ["いしのした", "ishinoshita"],
    ["いし の した", "ishi no shita"],
    ["いし・の・した", "ishi no shita"],
    ["いし-の-した", "ishi-no-shita"],
    ["うってがえし", "uttegaeshi"],
    ["だめづまり", "damezumari"],
    ["いちごうマス", "ichigōmasu"],
    ["ほんい", "hon'i"],
    ["きんえん", "kin'en"],
    ["さんぽ", "sanpo"],
    ["がっこう", "gakkō"],
    ["ひっち", "hitchi"],
    ["ちゃ", "cha"],
    ["いい", "ii"],
    ["えい", "ei"],
    ["お う", "o u"],
    ["コウ", "kō"],
    ["シチョウ", "shichō"],
    ["コーヒー", "kōhī"],
    ["ファイト", "faito"],
    ["ヴァイオリン", "vaiorin"],
    ["ティー", "tī"],
    ["ラーメン", "rāmen"],
  ];
  it.each(cases)("%s → %s", (kana, expected) => {
    expect(hepburn(kana)).toBe(expected);
  });

  it("rejects non-kana input", () => {
    expect(() => hepburn("先手")).toThrow(/先/);
    expect(() => hepburn("abc")).toThrow();
    expect(() => hepburn("ーあ")).toThrow();
  });
});

describe("revisedRomanization", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["바둑", "baduk"],
    ["축", "chuk"],
    ["패", "pae"],
    ["집", "jip"],
    ["수", "su"],
    ["호구", "hogu"],
    ["단수", "dansu"],
    ["사활", "sahwal"],
    ["환격", "hwangyeok"],
    ["장문", "jangmun"],
    ["먹이", "meogi"],
    ["집은", "jibeun"],
    ["국물", "gungmul"],
    ["낱말", "nanmal"],
    ["신라", "silla"],
    ["칼날", "kallal"],
    ["종로", "jongno"],
    ["심리", "simni"],
    ["좋아", "joa"],
    ["좋고", "joko"],
    ["놓다", "nota"],
    ["낳지", "nachi"],
    ["닭이", "dalgi"],
    ["앉아", "anja"],
    ["독립", "dongnip"],
    ["협력", "hyeomnyeok"],
    ["십만", "simman"],
    ["곡", "gok"],
    ["한국", "hanguk"],
    ["대국", "daeguk"],
    ["계가", "gyega"],
    ["정석", "jeongseok"],
    ["포석", "poseok"],
    ["맞보기", "matbogi"],
    ["학교", "hakgyo"],
    ["국밥", "gukbap"],
    ["국화", "gukhwa"],
    ["패 싸움", "pae ssaum"],
    ["패-싸움", "pae-ssaum"],
  ];
  it.each(cases)("%s → %s", (hangul, expected) => {
    expect(revisedRomanization(hangul)).toBe(expected);
  });

  it("rejects non-Hangul input", () => {
    expect(() => revisedRomanization("碁")).toThrow(/碁/);
    expect(() => revisedRomanization("abc")).toThrow();
  });
});

describe("comparison helpers", () => {
  it("strips diacritics", () => {
    expect(stripDiacritics("shichō")).toBe("shicho");
    expect(stripDiacritics("zhēngzi")).toBe("zhengzi");
    expect(stripDiacritics("lǜ")).toBe("lu");
    expect(stripDiacritics("nǚ")).toBe("nu");
    expect(stripDiacritics("ŏŭ")).toBe("ou");
    expect(stripDiacritics("hon'i")).toBe("hon'i");
  });

  it("normalizes romanizations for comparison", () => {
    expect(normalizeRomanization("Yōsu-miru")).toBe("yosumiru");
    expect(normalizeRomanization("hon'i")).toBe("honi");
    expect(normalizeRomanization("ishi no shita")).toBe("ishinoshita");
  });

  it("checks Pinyin shape", () => {
    expect(isPinyinSyllables("zhēngzi")).toBe(true);
    expect(isPinyinSyllables("zhēng zi")).toBe(true);
    expect(isPinyinSyllables("xī'ān")).toBe(true);
    expect(isPinyinSyllables("shicho!")).toBe(false);
    expect(isPinyinSyllables("征子")).toBe(false);
    expect(isPinyinSyllables("")).toBe(false);
  });

  it("checks consistency against an ASCII form", () => {
    expect(romanizationConsistent("shichō", "shicho")).toBe(true);
    expect(romanizationConsistent("zhēngzi", "zhengzi")).toBe(true);
    expect(romanizationConsistent("Yōsu-miru", "yosumiru")).toBe(true);
    expect(romanizationConsistent("shichō", "shichoo")).toBe(false);
    expect(romanizationConsistent("shichō", "shichō")).toBe(false);
  });
});
