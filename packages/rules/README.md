# @stonemind/rules

The rules kit: Go rule sets as data, SGF `RU[]` values mapped to them, and each rule set in each engine's form. It
defines the rules; the goban kit will enforce them (`docs/StoneMind-App-Interface-Design.md`, "Rules kit"). It isn't tied
to any engine: the browser engine and native KataGo both get their rules from it through the engine protocol.

Milestone 2, step 1 (`docs/StoneMind-App-Build-Plan-M2.md`).

## What it has

- **`RuleSet`**: the ko rule (simple, positional or situational superko), scoring (area or territory), tax (none, seki
  or all), multi-stone suicide, the button, the white handicap bonus (0, N or N−1) and friendly passes. Plain JSON data.
  The model is KataGo's, as its GTP extensions document it. Komi isn't part of a rule set: a game records its own.
  KataGo's code has a fourth ko rule, "SPIGHT", which its documentation doesn't list; it is left out.
- **`NAMED_RULE_SETS`**: Japanese, Korean, Chinese, Chinese with superko (as OGS and KGS play it), stone scoring,
  ancient territory, AGA, AGA with a button, BGA, French, New Zealand, Tromp-Taylor and Ing. Each has a label, the komi
  it usually goes with, and the shorthand KataGo accepts for it. Rule sets KataGo treats as the same (Japanese and
  Korean; AGA, BGA and French) keep their own entries, as players and files name them apart.
- **`rulesFromSgf({ RU, AP, PC })`**: an SGF file's `RU[]` as a named rule set, a custom one, or unknown, with the
  reason, for Files' inspector. The values it maps:
  - **FF[4]'s names** for Go: `AGA`, `GOE`, `Japanese` and `NZ`.
  - **Every value KataGo reads**, as KataGo's own SGF reading reads it: its names and their spellings (case-insensitive),
    its JSON object form and its compact form (such as `koPOSITIONALscoreAREAtaxNONEsui1`). KataGo writes these.
  - **`Chinese`**, by the file's source (owner, 2026-11-29): positional superko when the file is from KGS
    (`AP[CGoban:3]`, or a `PC[]` naming KGS) or OGS (a `PC[]` naming OGS), simple ko otherwise. KGS's rules page and
    KataGo's rules page say those servers use superko for Chinese rules.
  - **No `RU[]`**, or an empty one: read as Japanese, the FF[3] specification's default (owner, 2026-11-29).
  - **Anything else** is unknown, never assumed.
- **`toKataGoRules(rules, id?)`** (a KataGo analysis query's `rules` field), **`toKataGoJson`**, **`fromKataGoJson`**
  and **`kataSetRulesCommand`** (GTP's `kata-set-rules`).

## What files write, as found

From the sample files in `test/fixtures/sgf/` (their sources are in its README):
- **OGS:** `AGA`, `Chinese`, `Japanese` and `Korean`, one game each. No New Zealand or Ing game was found.
- **KGS:** `Japanese`.
- **Fox:** `Japanese`, with `KM[0]`.
- **IGS (Pandanet):** no `RU[]`.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/` (105 tests, about 1 s).
- **Against native KataGo** (`test/goldens/katago-rules.json`, from `scripts/capture-katago-goldens.mjs` on the owner's
  machine, KataGo 1.18.2):
  - every named rule set, by its shorthand and by the kit's JSON form, through GTP `kata-set-rules` and `kata-get-rules`;
  - 66 `RU[]` values through KataGo's own SGF reading (`loadsgf`), including KataGo's default komi for each.
- **The sample files:** each one's `RU[]`, source and mapped rule set.
- **The tests can fail:** four deliberate breaks of the built kit were each caught (a named set's ko rule, the tax
  default of KataGo's forms, case-insensitive names, and the JSON form's friendly-pass field).

To capture the goldens again, after `npm run build -w @stonemind/rules`:

```bash
node packages/rules/scripts/capture-katago-goldens.mjs --katago <katago> --model <any model> --config <a GTP config>
```

## Depends on

Nothing. No outside packages.

## Used by

`@stonemind/sgf` (its game info maps `RU[]`); `@stonemind/goban` (the type of the rules its board takes); `@stonemind/history`
(the ko rule, the button and suicide); `@stonemind/session` (Japanese, for rules it doesn't know); `apps/web`: Files' inspector (`namedRuleSet`), and a game against an engine (its named rule sets, and `toKataGoRules` for
its queries); it also serves the kit to the page for the SGF kit.
