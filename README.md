<picture>
  <source media="(prefers-color-scheme: dark)" srcset="packages/brand/logos/wordmark-on-dark.svg">
  <img alt="StoneMind" src="packages/brand/logos/wordmark.svg" width="280">
</picture>

# StoneMind

**Unlock your Go.**

StoneMind is an open, adaptive, player-centric Go companion. It learns how a player
understands the game (Player Graph), how they choose to play (Style Graph), and what
they want to achieve (Goals). It then acts as coach, tutor, teacher, trainer, analyst
and practice partner.

It is local-first and browser-first. The player owns their data. It works with
any AI provider, uses resources the player already owns, prefers open formats (SGF, Markdown,
EPUB, JSON, CSV), and integrates with existing tools (KataGo, OGS, Sabaki, KaTrain) rather than replacing them.

- **stonemind.app**: the application (planned)
- **stonemind.org**: research, docs and the project website (planned)

Status: **Milestone 0, Project Foundation.** The specifications are drafts and the code is an initial scaffold.

## Documentation

| Document | Topic |
|---|---|
| [Charter](docs/StoneMind-Charter.md) | Vision, mission, principles, invariants |
| [Knowledge Base](docs/StoneMind-Knowledge-Base.md) | Why StoneMind exists; core insights |
| [Technical Architecture](docs/StoneMind-Technical-Architecture.md) | Runtime, storage, engines, V1 scope |
| [Data Model](docs/StoneMind-Data-Model-Specification.md) | Core entities |
| [Ontology Design](docs/StoneMind-Ontology-Design.md) | Go concept graph, terms dictionary, ability model (the seed it replaced is [archived](docs/StoneMind-Ontology-Seed.md)) |
| [Ontology Plan](docs/StoneMind-Ontology-Plan.md) | The approved ontology design decisions (D1–D36) and the phased plan, Phase 0 to 9 |
| [Style Model](docs/StoneMind-Style-Model.md) | Style dimensions |
| [Heuristics & Inference](docs/StoneMind-Heuristics-and-Inference-Engine.md) | Evidence → understanding |
| [Goal Management](docs/StoneMind-Goal-Management.md) | Player-defined goals |
| [Resource Graph](docs/StoneMind-Resource-Graph.md) | Linking books, games, notes to concepts |
| [Provider & Plugin SDK](docs/StoneMind-Provider-and-Plugin-SDK.md) | Integrations |
| [Research & Roadmap](docs/StoneMind-Research-and-Roadmap.md) | Research tracks, milestones |
| [Monorepo & Interdependencies](docs/MONOREPO.md) | Sub-projects and how they depend on each other |
| [Open Questions](docs/OPEN-QUESTIONS.md) | Inconsistencies and gaps found in the specs |

## Repository layout

This is an npm-workspaces monorepo. Each sub-project is independent, with its own
package.json, version, README, build and tests. All interdependencies are documented in
[docs/MONOREPO.md](docs/MONOREPO.md).

| Sub-project | Purpose |
|---|---|
| [`packages/brand`](packages/brand) | Brand: Lit Stone logos, theme tokens, glass material, HTML/CSS components |
| [`packages/domain`](packages/domain) | Data model types |
| [`packages/rules`](packages/rules) | The rules kit: Go rule sets as data, SGF `RU[]` values mapped to them, and each rule set in each engine's form |
| [`packages/sgf`](packages/sgf) | The SGF kit: reading and writing SGF (FF[4]) game trees without losing anything, the values in them, and a file's game info |
| [`packages/tree`](packages/tree) | The tree kit: navigation over any tree (parent, children, variations, main line, path) and the lane layout for drawing it |
| [`packages/goban`](packages/goban) | The goban kit: the board's logic (stones, captures, the ko point, suicide and setup, under a rule set), checked against native KataGo, and its drawing in SVG |
| [`packages/history`](packages/history) | The history kit: a game's positions along a line of play, with superko, passes, the end of the game and the button, checked against native KataGo, a record's line read from SGF, and counting at the end |
| [`packages/problems-gogameguru`](packages/problems-gogameguru) | The starter set of problems: Go Game Guru's Weekly Go Problems, under their own licence (CC BY-NC-SA 4.0) |
| [`packages/storage`](packages/storage) | Storage ports (Smaltworks/OPFS adapter planned) |
| [`packages/ontology`](packages/ontology) | Ontology seed data, style dimensions, validation |
| [`packages/provider-sdk`](packages/provider-sdk) | Provider/plugin contracts and consent-enforcing registry |
| [`packages/engine`](packages/engine) | Engine contract: KataGo's Analysis Engine protocol, shared by every engine |
| [`packages/engine-webgpu`](packages/engine-webgpu) | Browser engine: KataGo's networks and search on WebGPU (from spike 0001) |
| [`packages/katago-bridge`](packages/katago-bridge) | Local bridge to a native KataGo on the player's computer |
| [`apps/engine-bench`](apps/engine-bench) | Engine bench page (GitHub Pages) |

## Getting started

Requires Node.js 26 or newer (see `.nvmrc`).

```bash
npm install
```

```bash
npm run check    # typecheck + test every sub-project
```

```bash
npm run build    # build every sub-project in dependency order
```

To work on a single sub-project, `cd packages/<name>` and run the same scripts there.

## License

MIT. See [LICENSE](LICENSE). One part is not: `packages/problems-gogameguru`, the starter set of problems, is Go Game
Guru's Weekly Go Problems under their own licence, CC BY-NC-SA 4.0 (non-commercial); see its README.
