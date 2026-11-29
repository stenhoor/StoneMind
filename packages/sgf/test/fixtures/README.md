# Sample SGF files

From the FF[4] specification's examples: `ff4_ex.sgf`, downloaded unchanged on 2026-11-29 from
https://www.red-bean.com/sgf/examples/ff4_ex.sgf (by Arno Hollosi, 1997), with the owner's approval. The examples
page states no licence. It shows moves and passes, setup with compressed point lists, markup, soft and hard line
breaks, time and move numbers, and a second game tree with its game info inside variations.

The others are the rules kit's samples (`packages/rules/test/fixtures/sgf/`), copied unchanged; their sources follow.

From pysgf, copied unchanged (https://github.com/sanderland/pysgf, `tests/data/`, commit f175e75), with the owner's
approval on 2026-11-29, as public samples of what each source writes:

| File here | pysgf's name | Source |
|---|---|---|
| `ogs.sgf` | `ogs.sgf` | OGS (its `PC[]`; the game number and players look edited for a test) |
| `kgs.sgf` | `kgs.sgf` | KGS (`AP[CGoban:3]`, its `PC[]`) |
| `fox-1.sgf` | `fox sgf works.sgf` | Fox (`AP[foxwq]`) |
| `fox-2.sgf` | `fox sgf error.sgf` | Fox (`AP[foxwq]`) |
| `igs.sgf` | `panda1.sgf` | IGS Pandanet (its `US[]` and `PC[]`); it carries PANDANET's own reproduction notice |

From OGS, downloaded unchanged on 2026-11-29 from `https://online-go.com/api/v1/games/<id>/sgf`, with the owner's
approval, one finished public 19×19 game per OGS rule set (OGS's own game records, which name the two players; I found
no licence stated for them):

| File here | OGS game | OGS rules | `RU[]` |
|---|---|---|---|
| `ogs-aga-60000005.sgf` | 60000005 | aga | `AGA` |
| `ogs-chinese-60000028.sgf` | 60000028 | chinese | `Chinese` |
| `ogs-japanese-60000006.sgf` | 60000006 | japanese | `Japanese` |
| `ogs-korean-60000077.sgf` | 60000077 | korean | `Korean` |

No New Zealand or Ing game was among the 200 OGS game records read (60000003 to 60000202).

pysgf's licence:

```
MIT License

Copyright (c) 2020 Sander Land

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
