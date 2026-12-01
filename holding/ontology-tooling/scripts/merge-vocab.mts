// Folds Phase 1b glossary fragments into packages/ontology/src/ontology.json.
//   node merge-vocab.mts <slice-name> <fragment.json>...
// Writes ontology.json and /tmp/opencode/phase1/review-<slice>.md.
import { readFileSync, writeFileSync } from "node:fs";
import { hepburn, revisedRomanization, stripDiacritics } from "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/romanization.ts";

const ONTOLOGY = "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/ontology.json";
const VERSION = "0.5.0";
const TODAY = new Date().toISOString().slice(0, 10);
const TOPICS = ["rules", "scoring", "equipment", "board", "play", "timing", "ranks", "competition", "etiquette", "proverbs"];
const [slice, ...files] = process.argv.slice(2);
if (!slice || files.length === 0) throw new Error("usage: merge-vocab.mts <slice> <fragment.json>...");

const doc: any = JSON.parse(readFileSync(ONTOLOGY, "utf8"));
const problems: string[] = [];
const warn = (m: string) => problems.push(m);
const review: string[] = [];

const sourceById = new Map<string, any>(doc.sources.map((s: any) => [s.id, s]));
const termById = new Map<string, any>(doc.terms.map((t: any) => [t.id, t]));
const allIds = new Set<string>([...doc.nodes, ...doc.terms, ...doc.sources, ...doc.glossary, ...doc.styleDimensions, ...doc.archetypes, ...doc.contextFactors].map((r: any) => r.id));
const denotedBy = new Map<string, string[]>();
for (const e of doc.edges) if (e.type === "DENOTES") denotedBy.set(e.from, [...(denotedBy.get(e.from) ?? []), e.to]);
const listedBy = new Map<string, string>();
for (const g of doc.glossary) for (const t of g.terms) listedBy.set(t, g.id);

const TERM_SOURCE: Record<string, string> = { ja: "src-sl-japanese-go-terms", "zh-Hans": "src-sl-chinese-go-terms", "zh-Hant": "src-sl-chinese-go-terms", ko: "src-sl-korean-go-terms" };
const kebab = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const norm = (s: string) => stripDiacritics(s).toLowerCase().replace(/[^a-z]/g, "").replace(/ou/g, "o").replace(/uu/g, "u");

function addSource(s: any) {
  const have = sourceById.get(s.id);
  if (have) {
    if (s.url && (have.url ?? "") !== s.url) warn(`source ${s.id} exists with a different url: ${have.url} vs ${s.url}`);
    return;
  }
  const rec: any = { id: s.id, kind: s.kind, title: s.title };
  if (s.url) rec.url = s.url;
  if (s.locator) rec.locator = s.locator;
  doc.sources.push(rec);
  sourceById.set(s.id, rec);
  allIds.add(s.id);
}

/** Reuses a term with the same id, language and written form; otherwise adds it (renaming the id if another word has it). */
function useTerm(term: any, entryId: string): string {
  let existing = termById.get(term.id);
  if (existing && (existing.written !== term.written || existing.lang !== term.lang)) {
    let n = 2;
    while (termById.get(`${term.id}-${n}`) && termById.get(`${term.id}-${n}`).written !== term.written) n++;
    term.id = `${term.id}-${n}`;
    existing = termById.get(term.id);
  }
  if (!existing) { doc.terms.push(term); termById.set(term.id, term); allIds.add(term.id); }
  else if (denotedBy.has(term.id)) review.push(`- NOTE: ${entryId}: reuses ${term.lang} term "${term.written}", which also names node ${denotedBy.get(term.id)!.join(", ")}`);
  return (existing ?? term).id;
}

function termsFor(entryId: string, t: any, uncertain: string[]): string[] {
  const ids: string[] = [];
  const out = (term: any) => { const id = useTerm(term, entryId); if (!ids.includes(id)) ids.push(id); };
  const romans = new Set<string>();
  for (const x of t.ja ?? []) { try { romans.add(norm(hepburn(x.reading))); } catch { /* reported below */ } }
  for (const x of t.zh ?? []) romans.add(norm(x.pinyin ?? ""));
  for (const x of t.ko ?? []) { try { romans.add(norm(revisedRomanization(x.written))); } catch { /* reported below */ } }
  if (t.en?.preferred) out({ id: `term-en-${kebab(t.en.preferred)}`, lang: "en", written: t.en.preferred, sources: ["src-ontology-design"], since: VERSION });
  for (const alt of t.en?.alt ?? []) {
    const written = typeof alt === "object" ? alt.written : alt;
    if (romans.has(norm(written))) { uncertain.push(`dropped English alternate "${written}": it only romanizes a foreign term`); continue; }
    out({ id: `term-en-${kebab(written)}`, lang: "en", written, sources: ["src-ontology-design"], since: VERSION });
  }
  for (const x of t.ja ?? []) {
    if (!x.reading) { warn(`${entryId}: ja ${x.written} has no reading`); continue; }
    let h: string;
    try { h = hepburn(x.reading); } catch (e: any) { warn(`${entryId}: ja ${x.written}: ${e.message}`); continue; }
    out({ id: `term-ja-${kebab(stripDiacritics(h))}`, lang: "ja", written: x.written, reading: x.reading,
      romanizations: [{ scheme: "hepburn", text: h, ascii: stripDiacritics(h) }],
      ...(x.literalMeaning ? { literalMeaning: x.literalMeaning } : {}), ...(x.usageNote ? { usageNote: x.usageNote } : {}),
      sources: [x.termSource ?? TERM_SOURCE.ja], since: VERSION });
  }
  for (const x of t.zh ?? []) {
    const base = kebab(stripDiacritics(x.pinyin));
    for (const [lang, written, tag] of [["zh-Hans", x.hans, "hans"], ["zh-Hant", x.hant ?? x.hans, "hant"]] as const) {
      out({ id: `term-zh-${tag}-${base}`, lang, written, romanizations: [{ scheme: "pinyin", text: x.pinyin, ascii: stripDiacritics(x.pinyin) }],
        ...(x.usageNote ? { usageNote: x.usageNote } : {}), sources: [x.termSource ?? TERM_SOURCE[lang]], since: VERSION });
    }
  }
  for (const x of t.ko ?? []) {
    let rr: string;
    try { rr = revisedRomanization(x.written); } catch (e: any) { warn(`${entryId}: ko ${x.written}: ${e.message}`); continue; }
    const roms: any[] = [{ scheme: "revised-romanization", text: rr, ascii: rr }];
    if (x.mr) roms.push({ scheme: "mccune-reischauer", text: x.mr, ascii: stripDiacritics(x.mr).toLowerCase().replace(/['’]/g, ""), reviewed: true });
    out({ id: `term-ko-${kebab(rr)}`, lang: "ko", written: x.written, romanizations: roms,
      ...(x.usageNote ? { usageNote: x.usageNote } : {}), sources: [x.termSource ?? TERM_SOURCE.ko], since: VERSION });
  }
  return ids;
}

const newIds: string[] = [];
for (const file of files) {
  const frag = JSON.parse(readFileSync(file, "utf8"));
  review.push(`\n## Fragment ${frag.slice}\n`);
  for (const s of frag.sources ?? []) addSource(s);
  for (const s of frag.skipped ?? []) review.push(`- skipped: ${s.word} (node ${s.node})`);
  for (const u of frag.uncertain ?? []) review.push(`- FILE UNSURE: ${u}`);
  for (const e of frag.entries ?? []) {
    if (allIds.has(e.id)) { warn(`entry ${e.id}: id is already used by another record`); continue; }
    if (!TOPICS.includes(e.topic)) { warn(`entry ${e.id}: unknown topic ${e.topic}`); continue; }
    for (const s of e.sources ?? []) if (!sourceById.has(s)) warn(`entry ${e.id} cites unknown source ${s}`);
    const uncertain: string[] = [...(e.uncertain ?? [])];
    const ids = termsFor(e.id, e.terms ?? {}, uncertain);
    for (const id of ids) {
      const other = listedBy.get(id);
      if (other) { warn(`entry ${e.id}: term ${id} is already listed by entry ${other}`); }
    }
    const kept = ids.filter((id) => !listedBy.has(id));
    for (const id of kept) listedBy.set(id, e.id);
    const rec: any = { id: e.id, topic: e.topic, definition: { en: e.definition }, terms: kept };
    if (e.note) rec.note = e.note;
    rec.sources = e.sources; rec.since = VERSION;
    doc.glossary.push(rec); allIds.add(e.id); newIds.push(e.id);
    const names = kept.map((id) => `${termById.get(id).lang} ${termById.get(id).written}`);
    review.push(`### ${e.id} (${e.topic})`, `- Definition: ${e.definition}`);
    if (e.note) review.push(`- Note: ${e.note}`);
    review.push(`- Terms: ${names.join("; ")}`, `- Sources: ${(e.sources ?? []).map((s: string) => sourceById.get(s)?.url ?? s).join("; ")}`);
    for (const u of uncertain) review.push(`- UNSURE: ${u}`);
  }
}

doc.ontologyVersion = VERSION;
if (newIds.length) doc.changes.push({ op: "add", ids: newIds, version: VERSION, at: TODAY, note: `Phase 1b, ${slice}: general vocabulary as glossary entries.` });
writeFileSync(ONTOLOGY, JSON.stringify(doc, null, 2) + "\n");
writeFileSync(`/tmp/opencode/phase1/review-${slice}.md`, `# Review: Phase 1b ${slice}\n${review.join("\n")}\n`);
console.log(`new glossary entries ${newIds.length}; terms now ${doc.terms.length}`);
if (problems.length) { console.log("PROBLEMS:"); for (const p of problems) console.log(" -", p); }
