import { GLOSSARY_TOPICS } from "@stonemind/domain";
import type { GlossaryEntry, GlossaryTopic, OntologyDocument, Term, TermLanguage } from "@stonemind/domain";

/** One name of a glossary entry, in one language. */
export interface GlossaryName {
  lang: TermLanguage;
  written: string;
  /** The first romanization of the term (Hepburn, Pinyin or Revised Romanization), when it has one. */
  romanization?: string;
}

/** A glossary entry as the app and the site show it. */
export interface GlossaryItem {
  id: string;
  topic: GlossaryTopic;
  /** The name shown: the entry's first term in the language asked for, else its first English term. */
  name: GlossaryName;
  /** The entry's other terms, in every language, in the order the entry lists them. */
  otherNames: GlossaryName[];
  /** The definition in the language asked for, else English. */
  definition: string;
  note?: string;
}

export interface GlossarySection {
  topic: GlossaryTopic;
  items: GlossaryItem[];
}

const nameOf = (t: Term): GlossaryName => {
  const r = t.romanizations?.[0]?.text;
  return { lang: t.lang, written: t.written, ...(r === undefined ? {} : { romanization: r }) };
};

/**
 * The general-vocabulary glossary, grouped by topic in the order of `GLOSSARY_TOPICS` and sorted by the name shown.
 * Deprecated entries are left out, and so are topics with no entry.
 */
export function buildGlossary(doc: OntologyDocument, lang: TermLanguage = "en"): GlossarySection[] {
  const termById = new Map(doc.terms.map((t) => [t.id, t]));
  const sections: GlossarySection[] = [];
  for (const topic of GLOSSARY_TOPICS) {
    const items: GlossaryItem[] = [];
    for (const g of doc.glossary as readonly GlossaryEntry[]) {
      if (g.topic !== topic || g.status === "deprecated") continue;
      const terms = g.terms.map((id) => termById.get(id)).filter((t): t is Term => t !== undefined && t.status !== "deprecated");
      const shown = terms.find((t) => t.lang === lang) ?? terms.find((t) => t.lang === "en");
      if (!shown) continue;
      items.push({
        id: g.id,
        topic,
        name: nameOf(shown),
        otherNames: terms.filter((t) => t !== shown).map(nameOf),
        definition: g.definition[lang] ?? g.definition["en"] ?? "",
        ...(g.note === undefined ? {} : { note: g.note }),
      });
    }
    items.sort((a, b) => a.name.written.localeCompare(b.name.written, lang));
    if (items.length > 0) sections.push({ topic, items });
  }
  return sections;
}

/** Finds glossary entries by any written form or romanization of their terms, ignoring case. */
export function findGlossaryEntries(doc: OntologyDocument, query: string): GlossaryEntry[] {
  const q = query.trim().toLowerCase();
  if (q === "") return [];
  const termById = new Map(doc.terms.map((t) => [t.id, t]));
  return doc.glossary.filter((g) =>
    g.terms.some((id) => {
      const t = termById.get(id);
      if (!t) return false;
      return t.written.toLowerCase() === q || (t.romanizations ?? []).some((r) => r.text.toLowerCase() === q || r.ascii.toLowerCase() === q);
    }),
  );
}
