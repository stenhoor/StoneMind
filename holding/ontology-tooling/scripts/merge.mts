// Folds Phase 1 research fragments into packages/ontology/src/ontology.json.
//   node merge.mts <slice-name> <fragment.json>...
// Writes ontology.json, /tmp/opencode/phase1/review-<slice>.md and appends to /tmp/opencode/phase1/deferred.json.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { hepburn, revisedRomanization, stripDiacritics } from "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/romanization.ts";

const ONTOLOGY = "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/ontology.json";
const VERSION = "0.3.0";
const TODAY = new Date().toISOString().slice(0, 10);
const [slice, ...files] = process.argv.slice(2);
if (!slice || files.length === 0) throw new Error("usage: merge.mts <slice> <fragment.json>...");

const doc: any = JSON.parse(readFileSync(ONTOLOGY, "utf8"));
const problems: string[] = [];
const warn = (m: string) => problems.push(m);

const sourceById = new Map<string, any>(doc.sources.map((s: any) => [s.id, s]));
const nodeById = new Map<string, any>(doc.nodes.map((n: any) => [n.id, n]));
const termById = new Map<string, any>(doc.terms.map((t: any) => [t.id, t]));
const edgeIds = new Set<string>(doc.edges.map((e: any) => e.id));
const SYMMETRIC = new Set(["CONTRASTS_WITH", "OVERLAPS_WITH"]);
const TERM_SOURCE: Record<string, string> = { ja: "src-sl-japanese-go-terms", "zh-Hans": "src-sl-chinese-go-terms", "zh-Hant": "src-sl-chinese-go-terms", ko: "src-sl-korean-go-terms" };

const kebab = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const newNodeIds: string[] = [];
const editedIds = new Set<string>();
const review: string[] = [];
const deferredOut: any[] = existsSync("/tmp/opencode/phase1/deferred.json") ? JSON.parse(readFileSync("/tmp/opencode/phase1/deferred.json", "utf8")) : [];

function addSource(s: any) {
  const have = sourceById.get(s.id);
  if (have) {
    if ((have.url ?? "") !== (s.url ?? "") && s.url) warn(`source ${s.id} exists with a different url: ${have.url} vs ${s.url}`);
    return;
  }
  const rec: any = { id: s.id, kind: s.kind, title: s.title };
  if (s.url) rec.url = s.url;
  if (s.locator) rec.locator = s.locator;
  doc.sources.push(rec);
  sourceById.set(s.id, rec);
}

/** Adds (or reuses) a term record and a DENOTES edge from it to `nodeId`. */
function denote(nodeId: string, term: any, preferred: boolean, sense?: string) {
  let existing = termById.get(term.id);
  if (existing && (existing.written !== term.written || existing.lang !== term.lang)) {
    let n = 2;
    while (termById.get(`${term.id}-${n}`) && termById.get(`${term.id}-${n}`).written !== term.written) n++;
    term.id = `${term.id}-${n}`;
    existing = termById.get(term.id);
  }
  if (!existing) {
    doc.terms.push(term);
    termById.set(term.id, term);
  }
  const id = `DENOTES|${term.id}|${nodeId}`;
  if (edgeIds.has(id)) return;
  const edge: any = { id, type: "DENOTES", from: term.id, to: nodeId, status: "active", preferred };
  if (sense) edge.sense = sense;
  edge.sources = [(existing ?? term).sources[0]];
  edge.since = VERSION;
  doc.edges.push(edge);
  edgeIds.add(id);
}

function addTerms(nodeId: string, terms: any, uncertain: string[]) {
  const have = (lang: string) => doc.edges.some((e: any) => e.type === "DENOTES" && e.to === nodeId && e.preferred === true && termById.get(e.from)?.lang === lang);
  if (terms.en) {
    const id = `term-en-${nodeId}`;
    if (terms.en.preferred) denote(nodeId, { id, lang: "en", written: terms.en.preferred, sources: ["src-ontology-design"], since: VERSION }, !have("en"));
    for (const alt of terms.en.alt ?? []) {
      const sense = typeof alt === "object" ? alt.sense : undefined;
      const written = typeof alt === "object" ? alt.written : alt;
      denote(nodeId, { id: `term-en-${kebab(written)}`, lang: "en", written, sources: ["src-ontology-design"], since: VERSION }, false, sense);
    }
  }
  for (const t of terms.ja ?? []) {
    if (!t.reading) { warn(`${nodeId}: ja term ${t.written} has no reading`); continue; }
    let h: string;
    try { h = hepburn(t.reading); } catch (e: any) { warn(`${nodeId}: ja ${t.written}: ${e.message}`); continue; }
    const pref = t.preferred === true && !have("ja");
    denote(nodeId, {
      id: `term-ja-${kebab(stripDiacritics(h))}`, lang: "ja", written: t.written, reading: t.reading,
      romanizations: [{ scheme: "hepburn", text: h, ascii: stripDiacritics(h) }],
      ...(t.literalMeaning ? { literalMeaning: t.literalMeaning } : {}), ...(t.usageNote ? { usageNote: t.usageNote } : {}),
      sources: [t.termSource ?? TERM_SOURCE.ja], since: VERSION,
    }, pref, t.sense);
  }
  for (const t of terms.zh ?? []) {
    const py: string = t.pinyin;
    const base = kebab(stripDiacritics(py));
    for (const [lang, written, tag] of [["zh-Hans", t.hans, "hans"], ["zh-Hant", t.hant ?? t.hans, "hant"]] as const) {
      const pref = t.preferred === true && !have(lang);
      denote(nodeId, {
        id: `term-zh-${tag}-${base}`, lang, written, romanizations: [{ scheme: "pinyin", text: py, ascii: stripDiacritics(py) }],
        ...(t.usageNote ? { usageNote: t.usageNote } : {}), sources: [t.termSource ?? TERM_SOURCE[lang]], since: VERSION,
      }, pref, t.sense);
    }
  }
  for (const t of terms.ko ?? []) {
    let rr: string;
    try { rr = revisedRomanization(t.written); } catch (e: any) { warn(`${nodeId}: ko ${t.written}: ${e.message}`); continue; }
    const roms: any[] = [{ scheme: "revised-romanization", text: rr, ascii: rr }];
    if (t.mr) roms.push({ scheme: "mccune-reischauer", text: t.mr, ascii: stripDiacritics(t.mr).toLowerCase().replace(/['’]/g, ""), reviewed: true });
    const pref = t.preferred === true && !have("ko");
    denote(nodeId, {
      id: `term-ko-${kebab(rr)}`, lang: "ko", written: t.written, romanizations: roms,
      ...(t.usageNote ? { usageNote: t.usageNote } : {}), sources: [t.termSource ?? TERM_SOURCE.ko], since: VERSION,
    }, pref, t.sense);
  }
  for (const lang of ["ja", "zh", "ko"]) {
    const list = terms[lang] ?? [];
    if (list.length > 0 && !list.some((t: any) => t.preferred === true) && !have(lang === "zh" ? "zh-Hans" : lang)) warn(`${nodeId}: ${lang} terms given but none marked preferred`);
  }
}

function addEdge(from: string, rel: any, nodeSources: string[]) {
  let { type, to } = rel;
  if (SYMMETRIC.has(type) && from > to) { [from, to] = [to, from]; }
  const id = `${type}|${from}|${to}`;
  if (edgeIds.has(id)) return;
  const e: any = { id, type, from, to, status: "active" };
  for (const k of ["weight", "strength", "pole", "note"]) if (rel[k] !== undefined) e[k] = rel[k];
  e.sources = [nodeSources[0]];
  e.since = VERSION;
  doc.edges.push(e);
  edgeIds.add(id);
}

for (const file of files) {
  const frag = JSON.parse(readFileSync(file, "utf8"));
  review.push(`\n## Fragment ${frag.slice}\n`);
  for (const s of frag.sources ?? []) addSource(s);

  for (const n of frag.nodes ?? []) {
    if (nodeById.has(n.id)) { warn(`node ${n.id} already exists`); continue; }
    const rec: any = { id: n.id, kind: n.kind, status: "active" };
    if (n.polarity === "error") rec.polarity = "error";
    if (n.assessment) rec.assessment = n.assessment;
    rec.definition = { en: n.definition };
    for (const k of ["band", "detectability", "detectionNote", "rulesNote", "commonMisunderstandings", "attributes"]) if (n[k] !== undefined) rec[k] = n[k];
    rec.sources = n.sources; rec.since = VERSION;
    for (const s of n.sources ?? []) if (!sourceById.has(s)) warn(`node ${n.id} cites unknown source ${s}`);
    doc.nodes.push(rec); nodeById.set(rec.id, rec); newNodeIds.push(rec.id);
  }
  for (const n of frag.nodes ?? []) {
    if (!nodeById.has(n.id)) continue;
    for (const rel of n.relations ?? []) addEdge(n.id, rel, n.sources);
    addTerms(n.id, n.terms ?? {}, n.uncertain ?? []);
    review.push(`### ${n.id} (${n.kind}${n.assessment ? ", " + n.assessment : ""})`);
    review.push(`- Definition: ${n.definition}`);
    if (n.band || n.detectability) review.push(`- Band: ${n.band ?? "-"}; detectability: ${n.detectability ?? "-"}${n.detectionNote ? " (" + n.detectionNote + ")" : ""}`);
    if (n.rulesNote) review.push(`- Rules note: ${n.rulesNote}`);
    review.push(`- Sources: ${(n.sources ?? []).map((s: string) => sourceById.get(s)?.url ?? sourceById.get(s)?.title ?? s).join("; ")}`);
    const rels = (n.relations ?? []).map((r: any) => `${r.type} ${r.to}${r.pole ? " " + r.pole : ""}${r.note ? ' ("' + r.note + '")' : ""}`);
    if (rels.length) review.push(`- Links: ${rels.join("; ")}`);
    const t = n.terms ?? {};
    const parts = [t.en ? `en ${[t.en.preferred, ...(t.en.alt ?? []).map((a: any) => (typeof a === "object" ? `${a.written} (${a.sense})` : a))].join(" / ")}` : "",
      ...(t.ja ?? []).map((x: any) => `ja ${x.written} (${x.reading})`), ...(t.zh ?? []).map((x: any) => `zh ${x.hans}${x.hant && x.hant !== x.hans ? "/" + x.hant : ""} (${x.pinyin})`),
      ...(t.ko ?? []).map((x: any) => `ko ${x.written}`)].filter(Boolean);
    review.push(`- Terms: ${parts.join("; ")}`);
    for (const u of n.uncertain ?? []) review.push(`- UNSURE: ${u}`);
  }
  for (const ex of frag.existing ?? []) {
    if (!nodeById.has(ex.id)) { warn(`existing node ${ex.id} not found`); continue; }
    addTerms(ex.id, ex.terms ?? {}, ex.uncertain ?? []);
    for (const s of ex.sources ?? []) { if (!sourceById.has(s)) warn(`existing ${ex.id} cites unknown source ${s}`); else if (!nodeById.get(ex.id).sources.includes(s)) nodeById.get(ex.id).sources.push(s); }
    editedIds.add(ex.id);
    review.push(`### ${ex.id} (existing: terms added)`);
    if (ex.proposedDefinition) review.push(`- PROPOSED DEFINITION (not applied): ${ex.proposedDefinition}${ex.proposedReason ? " Reason: " + ex.proposedReason : ""}`);
    for (const u of ex.uncertain ?? []) review.push(`- UNSURE: ${u}`);
  }
  for (const d of frag.deferred ?? []) deferredOut.push({ ...d, slice: frag.slice });
}

// Apply links deferred by earlier slices whose two ends now both exist.
const stillDeferred: any[] = [];
let applied = 0;
for (const d of deferredOut) {
  if (nodeById.has(d.from) && nodeById.has(d.to)) {
    const rel: any = { type: d.type, to: d.to };
    if (d.type === "OVERLAPS_WITH" && d.note) rel.note = d.note;
    const before = doc.edges.length;
    addEdge(d.from, rel, nodeById.get(d.from).sources);
    if (doc.edges.length > before) applied++;
    review.push(`- Deferred link now applied: ${d.type} ${d.from} -> ${d.to}`);
  } else stillDeferred.push(d);
}
deferredOut.length = 0;
deferredOut.push(...stillDeferred);
if (applied) console.log(`applied ${applied} deferred link(s)`);

doc.ontologyVersion = VERSION;
if (newNodeIds.length) doc.changes.push({ op: "add", ids: newNodeIds, version: VERSION, at: TODAY, note: `Phase 1, slice ${slice}.` });
const edited = [...editedIds].filter((id) => !newNodeIds.includes(id));
if (edited.length) doc.changes.push({ op: "edit", ids: edited, version: VERSION, at: TODAY, note: `Phase 1, slice ${slice}: terms added.` });

writeFileSync(ONTOLOGY, JSON.stringify(doc, null, 2) + "\n");
writeFileSync(`/tmp/opencode/phase1/review-${slice}.md`, `# Review: Phase 1 slice ${slice}\n${review.join("\n")}\n`);
writeFileSync("/tmp/opencode/phase1/deferred.json", JSON.stringify(deferredOut, null, 2));
console.log(`new nodes ${newNodeIds.length}, edited existing ${edited.length}, deferred ${deferredOut.length}`);
if (problems.length) { console.log("PROBLEMS:"); for (const p of problems) console.log(" -", p); }
