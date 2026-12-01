import { hepburn, revisedRomanization } from "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/romanization.ts";
for (const r of ["でいり","でいり けいさん","みあい けいさん","ぎゃく せんて","ぎゃく よせ","りょう せんて","だめ","さるすべり","おおざる","こざる","はねつぎ","しゅうばん","よせ"]) console.log(r, hepburn(r));
for (const k of ["공배","비마"]) console.log(k, revisedRomanization(k));
