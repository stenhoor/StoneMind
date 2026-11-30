// Romanization helpers for the Go terms dictionary: Hepburn (Japanese),
// Revised Romanization (Korean), and comparison helpers for Pinyin and
// McCune–Reischauer forms.

function lookup<T>(table: Readonly<Record<string, T>>, key: string, context: string): T {
  const value = table[key];
  if (value === undefined) throw new Error(`${context}: no table entry for "${key}"`);
  return value;
}

// ---------------------------------------------------------------------------
// Hepburn

const MONOGRAPHS: Readonly<Record<string, string>> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", ゐ: "i", ゑ: "e", を: "o",
  ゔ: "vu",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o",
  ゃ: "ya", ゅ: "yu", ょ: "yo", ゎ: "wa", ゕ: "ka", ゖ: "ke",
};

const BARE_VOWELS = new Set(["あ", "い", "う", "え", "お"]);

const DIGRAPHS: Readonly<Record<string, string>> = (() => {
  const table: Record<string, string> = {};
  for (const base of "きぎしじちぢにひびぴみり") {
    const stem = lookup(MONOGRAPHS, base, "hepburn").slice(0, -1);
    for (const [small, vowel] of [["ゃ", "a"], ["ゅ", "u"], ["ょ", "o"]] as const) {
      table[base + small] = /(sh|ch|j)$/.test(stem) ? stem + vowel : `${stem}y${vowel}`;
    }
  }
  Object.assign(table, {
    ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo", ふゅ: "fyu",
    てぃ: "ti", でぃ: "di", てゅ: "tyu", でゅ: "dyu", とぅ: "tu", どぅ: "du",
    うぃ: "wi", うぇ: "we", うぉ: "wo",
    しぇ: "she", じぇ: "je", ちぇ: "che", いぇ: "ye",
    つぁ: "tsa", つぃ: "tsi", つぇ: "tse", つぉ: "tso",
    ゔぁ: "va", ゔぃ: "vi", ゔぇ: "ve", ゔぉ: "vo", ゔゅ: "vyu",
    くぁ: "kwa", くぃ: "kwi", くぇ: "kwe", くぉ: "kwo", ぐぁ: "gwa",
    すぃ: "si", ずぃ: "zi",
  });
  return table;
})();

const VOWEL_MERGES: Readonly<Record<string, string>> = { aa: "ā", uu: "ū", ee: "ē", oo: "ō", ou: "ō" };
const PROLONGED: Readonly<Record<string, string>> = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };
const MACRONS = new Set(["ā", "ī", "ū", "ē", "ō"]);

type KanaToken =
  | { readonly kind: "syllable"; readonly romaji: string; readonly bareVowel: boolean }
  | { readonly kind: "sokuon" | "n" | "long" };

function toHiragana(char: string): string {
  const code = char.codePointAt(0) ?? 0;
  return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : char;
}

function hepburnWord(word: string, input: string): string {
  const original = Array.from(word);
  const chars = original.map(toHiragana);
  const tokens: KanaToken[] = [];
  for (let i = 0; i < chars.length; ) {
    const char = chars[i] ?? "";
    if (char === "っ") tokens.push({ kind: "sokuon" });
    else if (char === "ん") tokens.push({ kind: "n" });
    else if (char === "ー") tokens.push({ kind: "long" });
    else {
      const digraph = DIGRAPHS[char + (chars[i + 1] ?? "")];
      if (digraph !== undefined) {
        tokens.push({ kind: "syllable", romaji: digraph, bareVowel: false });
        i += 2;
        continue;
      }
      const mono = MONOGRAPHS[char];
      if (mono === undefined) {
        throw new Error(`hepburn: unsupported character "${original[i] ?? char}" in "${input}"`);
      }
      tokens.push({ kind: "syllable", romaji: mono, bareVowel: BARE_VOWELS.has(char) });
    }
    i += 1;
  }

  let out = "";
  tokens.forEach((token, i) => {
    const next = tokens[i + 1];
    switch (token.kind) {
      case "sokuon": {
        if (next?.kind !== "syllable" || !/^[bcdfghjkmprstvwz]/.test(next.romaji)) {
          throw new Error(`hepburn: sokuon must precede a consonant in "${input}"`);
        }
        out += next.romaji.startsWith("ch") ? "t" : next.romaji.charAt(0);
        break;
      }
      case "n": {
        out += "n";
        if (next?.kind === "n" || (next?.kind === "syllable" && /^[aeiouy]/.test(next.romaji))) out += "'";
        break;
      }
      case "long": {
        const last = out.slice(-1);
        if (MACRONS.has(last)) break;
        const long = PROLONGED[last];
        if (long === undefined) throw new Error(`hepburn: "ー" must follow a vowel in "${input}"`);
        out = out.slice(0, -1) + long;
        break;
      }
      case "syllable": {
        const merged = token.bareVowel ? VOWEL_MERGES[out.slice(-1) + token.romaji] : undefined;
        out = merged === undefined ? out + token.romaji : out.slice(0, -1) + merged;
        break;
      }
    }
  });
  return out;
}

/**
 * Romanizes a hiragana/katakana reading in modified Hepburn with macrons, lowercase.
 * Space, full-width space and "・" separate words (output as one space); "-" is kept.
 * Long-vowel and ん rules never apply across a separator.
 * @throws Error on any character that is not kana, "ー", or a separator.
 */
export function hepburn(kana: string): string {
  const parts: string[] = [];
  let word = "";
  for (const char of kana) {
    if (char === " " || char === "\u3000" || char === "・" || char === "-") {
      if (word !== "") parts.push(hepburnWord(word, kana));
      word = "";
      parts.push(char === "-" ? "-" : " ");
    } else {
      word += char;
    }
  }
  if (word !== "") parts.push(hepburnWord(word, kana));
  return parts.join("").replace(/ {2,}/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Revised Romanization

const INITIAL_JAMO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] as const;
const INITIAL_ROMAN: Readonly<Record<string, string>> = {
  ㄱ: "g", ㄲ: "kk", ㄴ: "n", ㄷ: "d", ㄸ: "tt", ㄹ: "r", ㅁ: "m", ㅂ: "b", ㅃ: "pp", ㅅ: "s",
  ㅆ: "ss", ㅇ: "", ㅈ: "j", ㅉ: "jj", ㅊ: "ch", ㅋ: "k", ㅌ: "t", ㅍ: "p", ㅎ: "h",
};
const VOWEL_ROMAN = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"] as const;
const FINAL_JAMO = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] as const;

const NEUTRAL: Readonly<Record<string, string>> = {
  "": "", ㄱ: "k", ㄲ: "k", ㅋ: "k", ㄳ: "k", ㄺ: "k",
  ㄴ: "n", ㄵ: "n", ㄶ: "n",
  ㄷ: "t", ㅅ: "t", ㅆ: "t", ㅈ: "t", ㅊ: "t", ㅌ: "t", ㅎ: "t",
  ㄹ: "l", ㄼ: "l", ㄽ: "l", ㄾ: "l", ㅀ: "l",
  ㅁ: "m", ㄻ: "m",
  ㅂ: "p", ㅍ: "p", ㅄ: "p", ㄿ: "p",
  ㅇ: "ng",
};

/** Final before a silent ㅇ initial: [consonant that stays as final, romanized consonant that moves]. */
const LIAISON: Readonly<Record<string, readonly [string, string]>> = {
  ㄱ: ["", "g"], ㄲ: ["", "kk"], ㄴ: ["", "n"], ㄷ: ["", "d"], ㄹ: ["", "r"], ㅁ: ["", "m"],
  ㅂ: ["", "b"], ㅅ: ["", "s"], ㅆ: ["", "ss"], ㅈ: ["", "j"], ㅊ: ["", "ch"], ㅋ: ["", "k"],
  ㅌ: ["", "t"], ㅍ: ["", "p"], ㅎ: ["", ""], ㅇ: ["ㅇ", ""],
  ㄳ: ["ㄱ", "s"], ㄵ: ["ㄴ", "j"], ㄶ: ["", "n"], ㄺ: ["ㄹ", "g"], ㄻ: ["ㄹ", "m"], ㄼ: ["ㄹ", "b"],
  ㄽ: ["ㄹ", "s"], ㄾ: ["ㄹ", "t"], ㄿ: ["ㄹ", "p"], ㅀ: ["", "r"], ㅄ: ["ㅂ", "s"],
};

const H_FINAL_REST: Readonly<Record<string, string>> = { ㅎ: "", ㄶ: "n", ㅀ: "l" };
const ASPIRATED: Readonly<Record<string, string>> = { ㄱ: "k", ㄷ: "t", ㅈ: "ch" };
const NASALISED: Readonly<Record<string, string>> = { k: "ng", t: "n", p: "m" };

interface HangulSyllable {
  readonly initial: string;
  readonly vowel: string;
  readonly final: string;
}

function decomposeHangul(char: string, input: string): HangulSyllable {
  const code = (char.codePointAt(0) ?? 0) - 0xac00;
  if (code < 0 || code > 0xd7a3 - 0xac00) {
    throw new Error(`revisedRomanization: unsupported character "${char}" in "${input}"`);
  }
  return {
    initial: INITIAL_JAMO[Math.floor(code / 588)] ?? "",
    vowel: VOWEL_ROMAN[Math.floor((code % 588) / 28)] ?? "",
    final: FINAL_JAMO[code % 28] ?? "",
  };
}

/** Romanized [final of this syllable, initial of the next] across one syllable boundary. */
function junction(final: string, initial: string): [string, string] {
  const ctx = "revisedRomanization";
  if (final === "") return ["", lookup(INITIAL_ROMAN, initial, ctx)];
  if (initial === "ㅇ") {
    const [rest, moved] = lookup(LIAISON, final, ctx);
    return [lookup(NEUTRAL, rest, ctx), moved];
  }
  const hRest = H_FINAL_REST[final];
  const aspirated = ASPIRATED[initial];
  if (hRest !== undefined && aspirated !== undefined) return [hRest, aspirated];
  const neutral = lookup(NEUTRAL, final, ctx);
  if (initial === "ㄴ" || initial === "ㅁ") {
    if (neutral === "l") return ["l", initial === "ㄴ" ? "l" : "m"];
    return [NASALISED[neutral] ?? neutral, lookup(INITIAL_ROMAN, initial, ctx)];
  }
  if (initial === "ㄹ") {
    if (neutral === "n" || neutral === "l") return ["l", "l"];
    return [NASALISED[neutral] ?? neutral, "n"];
  }
  return [neutral, lookup(INITIAL_ROMAN, initial, ctx)];
}

function revisedWord(word: string, input: string): string {
  const syllables = Array.from(word, (char) => decomposeHangul(char, input));
  let out = "";
  let initial = lookup(INITIAL_ROMAN, syllables[0]?.initial ?? "ㅇ", "revisedRomanization");
  syllables.forEach((syllable, i) => {
    out += initial + syllable.vowel;
    const next = syllables[i + 1];
    if (next === undefined) {
      out += lookup(NEUTRAL, syllable.final, "revisedRomanization");
    } else {
      const [final, nextInitial] = junction(syllable.final, next.initial);
      out += final;
      initial = nextInitial;
    }
  });
  return out;
}

/**
 * Romanizes Hangul in Revised Romanization (2000) by transcription, lowercase.
 * Applies neutralisation, liaison, nasal/lateral assimilation and ㅎ aspiration
 * within a word; tensification is not written. Spaces and hyphens are kept and
 * block the sound rules. Not handled: palatalisation (같이 → gachi comes out
 * "gati"), ㄴ-insertion, and the noun rule exceptions callers must review by hand.
 * After k/t/p finals, an initial ㅎ is kept as "h" (국화 → "gukhwa"), per the
 * official rule for nouns.
 * @throws Error on any character that is not a precomposed Hangul syllable, space or hyphen.
 */
export function revisedRomanization(hangul: string): string {
  return hangul
    .split(/([ -])/)
    .map((part) => (part === " " || part === "-" || part === "" ? part : revisedWord(part, hangul)))
    .join("");
}

// ---------------------------------------------------------------------------
// Comparison helpers

/**
 * Removes combining diacritics (macrons, Pinyin tone marks, umlaut, breves, carons)
 * via NFD decomposition, so "shichō" → "shicho", "lǜ" → "lu", "ŏ" → "o". Apostrophes are kept.
 */
export function stripDiacritics(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
}

const SEPARATORS = /[\s\-'’‘ʼʻ·・]/g;

/**
 * Comparison form of a romanization: diacritics stripped, lowercased, and spaces,
 * hyphens, apostrophes and middle dots removed ("Yōsu-miru" → "yosumiru", "hon'i" → "honi").
 */
export function normalizeRomanization(text: string): string {
  return stripDiacritics(text).toLowerCase().replace(SEPARATORS, "");
}

const PINYIN_WORD = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜ]+(?:'[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜ]+)*$/;

/**
 * Cheap shape check for Pinyin: every space-separated word is Latin letters a–z plus
 * tone-marked vowels and ü, optionally joined by apostrophes. Not a syllable dictionary.
 */
export function isPinyinSyllables(text: string): boolean {
  const words = text.normalize("NFC").trim().toLowerCase().split(/\s+/);
  return words.every((word) => PINYIN_WORD.test(word));
}

/**
 * True when `text` with diacritics stripped matches the plain-ASCII form `ascii`,
 * ignoring case, spaces, hyphens, apostrophes and middle dots. `ascii` must contain
 * no non-ASCII letters.
 */
export function romanizationConsistent(text: string, ascii: string): boolean {
  const plain = ascii.toLowerCase().replace(SEPARATORS, "");
  if (/[^\x20-\x7e]/.test(plain)) return false;
  return normalizeRomanization(text) === plain;
}
