import { readFileSync, writeFileSync } from "node:fs";
import { hepburn, stripDiacritics } from "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/romanization.ts";
const norm = (s: string) => stripDiacritics(s).toLowerCase().replace(/[^a-z]/g, "").replace(/ou/g, "o").replace(/uu/g, "u");
let dropped: string[] = [];
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(readFileSync(f, "utf8"));
  for (const n of d.nodes ?? []) {
    const ja = new Set<string>((n.terms?.ja ?? []).map((t: any) => norm(hepburn(t.reading))));
    const alt = n.terms?.en?.alt;
    if (!alt) continue;
    n.terms.en.alt = alt.filter((a: any) => {
      const w = typeof a === "object" ? a.written : a;
      const hit = ja.has(norm(w));
      if (hit) dropped.push(`${n.id}: ${w}`);
      return !hit;
    });
  }
  writeFileSync(f.replace(/\.json$/, ".clean.json"), JSON.stringify(d, null, 2));
}
console.log("dropped romanized English alternates:", dropped.length, dropped.join(" | "));
