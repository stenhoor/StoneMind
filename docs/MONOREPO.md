# StoneMind Monorepo and Sub-Project Interdependencies

Version: 0.1

Status: Living document. Update it in the same change that adds, removes, or rewires a sub-project.

---

# Principles

StoneMind is a monorepo of independent sub-projects.

- **Each sub-project is an independent effort.** It has its own `package.json`, version,
  README, build, typecheck, and tests, and can be built, tested, and released on its own.
- **Dependencies are explicit.** A sub-project may only use another sub-project through a
  declared `dependencies` entry and that sub-project's public entry point (`exports`).
  No relative imports across sub-project folders (`../../other-package/src/...`).
- **Dependencies point inward.** Contracts and data (`domain`, `storage`, `provider-sdk`)
  sit at the centre; engines, providers, and apps depend on them, never the reverse.
- **No cycles.** The dependency graph between sub-projects must stay acyclic.
- **One product, one brand.** StoneMind is a single product. Sub-projects are independent engineering efforts, not
  products: none has a brand, mark or colour of its own, and package names never appear in the product's interface.
  Every sub-project with a user-facing surface takes its brand from `@stonemind/brand`.
- **Every interdependency is documented** here and in both sub-projects' READMEs
  ("Depends on" / "Used by").

---

# Layout

```text
StoneMind/
├── docs/                    Specifications (charter, architecture, data model, ...)
├── packages/                Libraries: contracts, data, engines, providers
│   ├── brand/               @stonemind/brand
│   ├── domain/              @stonemind/domain
│   ├── rules/               @stonemind/rules: the rules kit
│   ├── sgf/                 @stonemind/sgf: the SGF kit
│   ├── problems-gogameguru/ @stonemind/problems-gogameguru: the starter set of problems (CC BY-NC-SA 4.0)
│   ├── tree/                @stonemind/tree: the tree kit
│   ├── workspace/           @stonemind/workspace: the workspace kit (layouts, presets, profiles)
│   ├── goban/               @stonemind/goban: the goban kit (the board)
│   ├── history/             @stonemind/history: the history kit
│   ├── session/             @stonemind/session: the game session (a workspace's game)
│   ├── storage/             @stonemind/storage
│   ├── files/               @stonemind/files: the file kit (OPFS)
│   ├── ontology/            @stonemind/ontology
│   ├── provider-sdk/        @stonemind/provider-sdk
│   ├── engine/              @stonemind/engine
│   ├── engine-webgpu/       @stonemind/engine-webgpu
│   └── katago-bridge/       @stonemind/katago-bridge
├── apps/                    Deployable applications
│   ├── engine-bench/        @stonemind/engine-bench (GitHub Pages)
│   └── web/                 @stonemind/web: the app (stonemind.app); runs locally for now. Planned: site → stonemind.org
├── tsconfig.base.json       Shared compiler settings (each sub-project extends it)
└── package.json             npm workspaces root; orchestration scripts only
```

The root `package.json` lists workspaces in dependency order, so `npm run build`
from the root builds dependencies before dependents.

---

# Current Sub-Projects

| Sub-project | Kind | Deployed as | Depends on | Used by |
|---|---|---|---|---|
| `@stonemind/brand` | Brand (CSS, JSON, SVG) | npm package; files copied unchanged by apps | none | engine-bench, web; goban (dev only: its tests); planned: site |
| `@stonemind/domain` | Library (types, and the constant lists the ontology's checks use) | npm package | none | ontology, provider-sdk |
| `@stonemind/rules` | Library (the rules kit: data + mappings) | npm package; loaded in pages without a bundler | none | sgf, goban, history, web |
| `@stonemind/sgf` | Library (the SGF kit: reading and writing SGF, game info, problems and their answers) | npm package; loaded in pages through an import map (it imports `@stonemind/rules`) | rules | web (Files: game or problem; Problems: reading a set's problems); history (reading a record's line); session (the game tree); goban (dev only: its golden capture script); problems-gogameguru (dev only: its test) |
| `@stonemind/problems-gogameguru` | Content (Go Game Guru's Weekly Go Problems, 420 SGF files, under their own licence, CC BY-NC-SA 4.0, not MIT) | npm package; its bundle, `dist/set.json`, copied by the app | none (dev: sgf, its test) | web (the starter set) |
| `@stonemind/storage` | Library (ports) | npm package | none | files; planned: Smaltworks adapter, engines |
| `@stonemind/files` | Library (the file kit) | npm package; loaded in pages without a bundler | storage (types only); dev only: playwright 1.65.0 | web |
| `@stonemind/tree` | Library (the tree kit: navigation, the lane layout, and `<sm-game-tree>`, which draws it; no Go knowledge) | npm package, with `tree.css`; loaded in pages without a bundler | none (dev: brand, playwright) | session (navigating the game tree); web (the game tree panel) |
| `@stonemind/workspace` | Library (the workspace kit: layouts as trees of splits and tabbed tiles, layout presets for each device profile, a workspace's layout state, and `<sm-tiles>`, which draws them; no Go knowledge) | npm package, with `workspace.css`; loaded in pages without a bundler | none (dev: brand, playwright) | web (its workspaces) |
| `@stonemind/goban` | Library (the goban kit: the board's logic, checked against native KataGo, and its drawing in SVG) | npm package; loaded in pages without a bundler (`.` the logic, `./view` the drawing, `./goban.css` its styles) | rules (types only); dev only: sgf (golden capture script), brand (contrast tests, browser test page), playwright 1.65.0 (browser tests) | history, web (Files' board preview) |
| `@stonemind/history` | Library (the history kit: positions along a line, superko, passes, the end and the button, reading a record's line, and counting; checked against native KataGo) | npm package; loaded in pages without a bundler | goban, rules, sgf | session (positions, a node at a time), web (Files' board preview, Play) |
| `@stonemind/session` | Library (the game session: an SGF game tree and the node shown, positions, navigation, edits and events, shared by a workspace's goban and panels; and a problem being solved, on one; no DOM) | npm package; loaded in pages without a bundler | sgf, tree, history, rules, goban (types only) | web (Play's and Review's games, Problems' problem being solved, their panels, and a panel's copy in a tab of its own) |
| `@stonemind/ontology` | Library (the Go Ontology: data, validation, queries, romanization checks, SKOS/JSON-LD export) | npm package; `ontology.json` is also a standalone data artifact (the `@stonemind/ontology/ontology.json` export) | domain | none yet (planned: evidence-engine's later phases, player-graph, style-engine, tactics, web) |
| `@stonemind/provider-sdk` | Library (contracts + registry) | npm package for third-party plugin authors | domain | none yet (future providers, engines, web app) |
| `@stonemind/engine` | Library (contract + bridge client) | npm package; loaded in pages through an import map | none | katago-bridge, engine-webgpu, engine-bench, web, evidence-engine |
| `@stonemind/engine-webgpu` | Library (the browser engine) | npm package; loaded in pages without a bundler | engine (the `AnalysisEngine` contract; only the `./session` entry point loads it when run) | engine-bench (its site build publishes the GPU check page), web (its engine host worker); evidence-engine (dev only: its gated test) |
| `@stonemind/katago-bridge` | Local tool (Node CLI) | Run from a checkout on the player's computer | engine | players running native KataGo; web (dev: browser tests) |
| `@stonemind/evidence-engine` | Library (the evidence engine; so far the rank likelihood source: how likely a player of each rank is to play each move of a game, from an engine with KataGo's human network) | npm package | engine; dev only: engine-webgpu (its gated test against native KataGo) | none yet (planned: player-graph, web) |
| `@stonemind/web` | App (static pages) | Runs locally (`npm run serve -w @stonemind/web`); an unlisted preview on GitHub Pages, at https://stonemind.org/app/ (the Pages site's custom domain; temporary until stonemind.app works), for checking it on devices (HTTPS); planned at **stonemind.app** | brand, files, sgf, rules, goban, history, tree, session, workspace, engine, engine-webgpu, problems-gogameguru; dev only: katago-bridge (browser tests), playwright 1.65.0 (Apache-2.0, approved 2026-11-27, browser tests) | none |
| `@stonemind/engine-bench` | App (static page) | GitHub Pages at https://stonemind.org/ (a placeholder home page), /engine-bench/, /gpu-check/ and /ort-bench/ | engine, brand, engine-webgpu; outside: onnxruntime-web 1.31.1 (MIT, benchmark-only, approved 2026-11-25), copied into /ort-bench/ only | none |

```text
          @stonemind/domain          @stonemind/storage          @stonemind/brand (no dependencies)
            ▲           ▲
            │           │
 @stonemind/ontology   @stonemind/provider-sdk
```

## Interface contracts between sub-projects

| From → To | What is relied on | Breaking-change impact |
|---|---|---|
| ontology → domain | Types: `OntologyDocument`, `OntologyNode`, `OntologyEdge`, `Term`, `Romanization`, `Source`, `GlossaryEntry`, `OntologyChange`, `StyleDimension`, `Archetype`, `StyleContextFactor`. Run-time lists: `ONTOLOGY_NODE_KINDS`, `ESTIMATED_NODE_KINDS`, `EDGE_TYPES`, `TERM_LANGUAGES`, `ROMANIZATION_SCHEMES`, `EXTERNAL_MATCH_KINDS`, `GLOSSARY_TOPICS` | Renaming a node kind, edge type, language or scheme invalidates `ontology.json` and its validator; the ontology's tests catch it. Changes here need a domain version bump and a pinned-dependency update in the ontology (and in provider-sdk) |
| apps → brand (planned) | `tokens.css` custom properties, `components.css` classes (`sm-*`), logo file names | Renaming a token or class breaks every app; change brand first, then each app, in the same release |
| web → katago-bridge (dev) | `startBridge` and `test/fake-katago.mjs`, for the browser tests of the native engine kind; at run time only the WebSocket protocol, through `BRIDGE_PROTOCOL` and `bridgeTokenProtocol` from engine, and the bridge's `bridge_restart` action, which the benchmark uses | The native engine's browser tests fail; a bridge from before `bridge_restart` refuses the action, and the benchmark stops with that error |
| katago-bridge → KataGo | The analysis engine's `-override-config` (applied before the config is read; an empty value removes a key) and its stderr line "Started, ready to begin handling requests" (KataGo 1.18.2, `cpp/command/analysis.cpp`) | If KataGo changes the line, a restart waits 5 minutes and fails; the bridge then starts KataGo with its own arguments |
| katago-bridge → engine | `BRIDGE_PROTOCOL` (the WebSocket subprotocol) and the pairing link format read by `parsePairingFragment` | Changing either breaks pairing between a bridge and a page of a different version |
| files → storage | The `FileStore` port and its types (`FileEntry`, `FileData`, `FileWriteOptions`) | Typecheck catches breaks; the file kit's browser tests exercise the port |
| web → engine | `JsonLineSession`, `LineTransport` and the `AnalysisEngine` types, for each tab's side of the engine host and a game's queries (`src/play/`); `BRIDGE_PROTOCOL` and `bridgeTokenProtocol`, loaded by the host worker from `vendor/engine/` for native KataGo; the package's `dist/`, copied to `vendor/engine/` and named in the page's import map | Typecheck catches API breaks; the engine host's browser tests run queries through it |
| web → engine-webgpu | `KataGoAnalysisLines`, `GpuNetwork`, `loadModel`, `requestEngineDevice` and `loadPositionHashes` from the main entry point (which imports nothing outside the package), loaded by the engine host worker from `vendor/engine-webgpu/`; the build rewrites the worker's bare import, and fails if it no longer finds it; the test network from `npm run fixtures` | Typecheck catches API breaks; a browser test runs the real engine with the test network in Chromium |
| web → files | `OpfsFileStore` (Play saves its records with it too), `importFiles`, `pickFiles`, `filesFromDrop`, `downloadBlob`, `storageInfo`, `requestPersistence` and the path helpers; the layout of the package's `dist/` (all its `.js` files, the sync writer among them), copied to `vendor/files/` and named in the page's import map | Typecheck catches API breaks; the Files app's browser tests run on the copied modules |
| web → problems-gogameguru | `dist/set.json` (the set's credit, source, licence, changes, and each problem's text by its path, `<level>/<name>.sgf`) and `LICENSE`, copied by the app's build to `starter/` | Moving them breaks the build; a change to the JSON's shape makes adding the set fail, which the starter set's browser test catches |
| web → brand | `tokens/tokens.css`, `styles/components.css` and `logos/`, copied unchanged by the app's build; the theme key `stonemind.theme` | Moving those files breaks the build; the browser tests load the page |
| web → workspace | The model (`openWorkspace`, `usePreset`, `resetSplits`, `parseWorkspace`, `readPresets`, `presetsPath`, `profileFor`, the layout builders and edits, `savePreset`, `setDefault`, `deletePreset`, `writeExport` and `readExport`) and `<sm-tiles>` with its `tiles-change` event, closable panels, and a panel's actions in its Move menu (Open in a new tab); the package's `dist/` copied to `vendor/workspace/` with `styles/workspace.css`, and named in the page's import map; the presets files' and a workspace's JSON, which the app saves | Typecheck catches API breaks; Play's, Review's, the panels' and the Layouts app's browser tests run the workspaces and the editor in all three browsers; a JSON change the kit no longer reads leaves saved workspaces out, reported |
| web → session | `GameSession` (its tree, navigation, edits, events, `holdAnalysis`, `replace`, its JSON, and `adopt`, which keeps a panel's copy in a tab of its own in step); the package's `dist/` copied to `vendor/session/` with the tree kit's to `vendor/tree/` (and its `tree.css`), named in the page's import map with the tree kit's view; the game tree panel draws the session's tree with `<sm-game-tree>` | Typecheck catches API breaks; Play's node test follows a game with a session; Review's browser tests move through a game, add a variation and save it, in all three browsers; the panel-tab tests keep a copy in step, in node and in all three browsers |
| session → history | `sgfStart` and `readSgfNode`, which read a record a node at a time | Typecheck catches breaks; the session's tests check every node against `readSgfLine` |
| evidence-engine → engine | The `AnalysisEngine` contract and the protocol's `AnalysisQuery`, `AnalysisResponse` (`humanPolicy`, with `includePolicy` and `humanSLProfile` in `overrideSettings`), `Move`, `Location` and `Player` | Typecheck catches breaks; its tests run the source on a scripted engine |
| evidence-engine → engine-webgpu (dev) | `KataGoAnalysisLines` with a human network, `loadModel`, `forward` and `loadPositionHashes`, and the b6 test network from `npm run fixtures`, for the gated test of the source on the browser engine | The gated test fails; it runs only with `STONEMIND_HUMAN_MODEL` set |
| engine-bench → engine | `connectBridge`, `parsePairingFragment`, the `AnalysisEngine` API and protocol types | Typecheck catches breaks; the site test checks the import map |
| engine-webgpu → engine | `LineTransport`, `EngineDescriptor` and `JsonLineSession`, which `createAnalysisEngine` (`@stonemind/engine-webgpu/session`) puts the browser engine behind | Typecheck catches breaks; `test/engine.test.mjs` runs the engine through `JsonLineSession`. The main entry point imports engine for types only, so pages loading it need no import map |
| engine-bench → engine-webgpu | The layout of the package's `dist/`, `test/gpu/` and `test/goldens/`, which the site build copies to `gpu-check/`; and, for the protocol check page, `loadModel`, `requestEngineDevice`, `GpuNetwork` and `createAnalysisEngine` (`./session`), loaded from `vendor/engine-webgpu/` through its import map | Moving those files breaks the site build; typecheck catches API breaks; the site test checks each page's imports and data |
| provider-sdk → domain | `Game`, `GameAnalysis`, `Observation`, `EvidenceRecord`, `Resource`, `ResourceRelationship` | Third-party providers must be updated; bump provider-sdk major version |

---

# Planned Sub-Projects

From docs/StoneMind-Technical-Architecture.md (V1 scope) and the roadmap milestones.
Expected dependencies are listed so they can be checked when each is created.

| Planned sub-project | Path | Purpose | Expected dependencies | Milestone |
|---|---|---|---|---|
| `@stonemind/site` | `apps/site` | Project website, deployed to **stonemind.org**: research, specifications, docs, community | brand (may render content from `docs/`) | M0–M1 |
| `@stonemind/storage-smaltworks` | `packages/storage-smaltworks` | Smaltworks + OPFS implementation of storage ports | storage, Smaltworks | M1 |
| `@stonemind/provider-katago` | `packages/provider-katago` | KataGo analysis provider: puts an `AnalysisEngine` (browser or local) behind the provider SDK, with its data disclosure | provider-sdk, engine, domain, sgf | M1 |
| `@stonemind/evidence-engine`, the rest | `packages/evidence-engine` (current: its rank likelihood source, above) | Observations → indicators → hypotheses pipeline; turns tsumego attempts and game moves into evidence on ontology nodes (the ontology plan's Phases 3 and 5; issue #176) | domain, ontology, sgf; later tactics | M1–M2 |
| `@stonemind/tactics` | `packages/tactics` | Rule-based board detectors (liberties, ko events, ladders, snapbacks, throw-ins, eye shapes, capturing-race liberty counts) that tag positions with ontology concepts | goban (the board's logic), rules, ontology (concept ids) | M2 |
| `@stonemind/player-graph` | `packages/player-graph` | Player Understanding Graph engine | domain, ontology, storage | M2 |
| `@stonemind/recommendation-engine` | `packages/recommendation-engine` | Goal-aware recommendations | domain, ontology, player-graph | M3 |
| `@stonemind/style-engine` | `packages/style-engine` | Style Graph inference | domain, ontology | M4 |
| AI providers (`provider-ollama`, `provider-anthropic`, ...) | `packages/provider-*` | Bring Your Own AI | provider-sdk | as needed |

---

# Deployment Targets

| Domain | Serves | Sub-project |
|---|---|---|
| `stonemind.app` | The application. It gets its own origin because OPFS storage is scoped per origin: player data lives under `stonemind.app` and is never shared with the website. | `apps/web` |
| `stonemind.org` | The main website: research, specifications, documentation, community. | `apps/site` |

Keep the app on its own origin. Moving it to a different domain or subdomain later would
leave existing players' OPFS data behind at the old origin, so that change would need a
migration and export path first.

---

# Working Rules

## Holding area

`holding/` is for work that has been brought into the repository but not yet reviewed. It is not a sub-project: it is not in
the root `workspaces` list, nothing may depend on it, and CI ignores it. `holding/ontology-tooling/` holds the scripts, briefs
and intermediate files used to build the ontology content (see its README). Reviewed parts move to a proper package; the rest is
deleted.

## Adding a sub-project

1. Create `packages/<name>/` (library) or `apps/<name>/` (deployable).
2. Copy the standard files from an existing package: `package.json`, `tsconfig.json`,
   `tsconfig.build.json`, `vitest.config.ts`, `README.md`.
3. Declare internal dependencies in `dependencies` (exact workspace version).
4. Add the folder to the root `workspaces` array **after** everything it depends on.
5. Update the tables above and the "Used by" section of each dependency's README.

## Development vs. published resolution

Each package's `exports` has a `stonemind-source` condition pointing at `src/index.ts`.
Typecheck (`tsconfig.base.json` `customConditions`) and tests (`vitest.config.ts`
`resolve.conditions`) use it, so changes in a dependency are visible immediately without
rebuilding. A package whose tests import run-time values from another workspace (not only types) must also set
`ssr.resolve.conditions` in its `vitest.config.ts`, as `packages/ontology` does: vite applies `resolve.conditions` to
the client environment only (`docs/OPEN-QUESTIONS.md` §40). `tsconfig.build.json` clears the condition, so builds and published consumers use
the dependency's compiled `dist/`. That is why build order matters.

## CI

CI runs only the checks a change needs (`scripts/ci-affected.mjs`):
- **Affected sub-projects:** the ones whose files changed, plus every sub-project that depends on one of them,
  directly or not. Dependencies are read from each package's `package.json`, so declaring them there (step 3 above)
  is what keeps CI correct. A change of Markdown alone in a sub-project (a README's "Used by", say) runs only that
  sub-project's checks, not its dependents': no test or build reads another sub-project's Markdown. (Its own tests
  may: the brand kit's read `BRAND.md`.)
- **The GPU check** runs only when a file changed that no other check tests: the WebGPU network and the code it uses
  (`src/gpu`, `src/model`, `src/reference`), the check's page and script, its test network and goldens, or the
  package's build settings (the list is `GPU_ONLY` in `scripts/ci-affected.mjs`). The node tests compare the rest of
  the engine with native KataGo, and a node test checks that every name the page imports is still exported.
- **Browser tests** (an `e2e` script) run in Chromium, Firefox and WebKit for each affected sub-project that has one,
  when it, or something it depends on, changed in a file other than Markdown.
- **Shared files** (the root `package.json`, `tsconfig.base.json`, `.nvmrc`) run everything.
- **`package-lock.json`:** a change only to our own workspaces' entries (one workspace adding another as a dependency)
  counts as a change to those workspaces; any other change, such as an outside package's version, runs everything.
- **CI's own files** (`.github/`, `scripts/ci-affected.mjs`) run everything only when nothing else changed; alongside
  a workspace change they are tested by that change's run.
- **Time limits:** each browser test file has 5 minutes (`--test-timeout` in the `e2e` scripts: `node --test` applies
  it to each file, not to each test inside one), the browser-test step 15 minutes, and the job 30, so a hang fails the
  run. Playwright's own waits fail after 30 s.
- **Before pushing,** run what CI will run for the change in all three browsers
  (`BROWSERS=chromium,firefox,webkit npm run e2e -w <package>`).
  Playwright's browsers download from `cdn.playwright.dev`.
- **Files only under `docs/`, or Markdown at the root,** run nothing.

## Versioning

Each sub-project is versioned independently (semver). A breaking change to a contract
listed under "Interface contracts" requires a major bump of the providing package and an
update to every dependent in the same change.
