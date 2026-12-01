import { hepburn, revisedRomanization } from "/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/romanization.ts";
for (const r of ["すみ の まがり よんもく","かぎがた","いちごうます","くしがた","くしろく","かけめ いき","ろくし はっかつ","ろくし はっしょう","よんし ろっかつ","よんし ろくしょう"]) console.log(r, hepburn(r));
for (const k of ["귀곡사","됫박형","빗형","옥집활"]) console.log(k, revisedRomanization(k));
