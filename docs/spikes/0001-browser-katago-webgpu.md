# Spike 0001: KataGo in the browser on TypeScript + WebGPU

Status: **Closed, successful** (owner, 2026-11-29). The browser engine, `@stonemind/engine-webgpu`, is now part of the core system. The report (phase 7) is at the end of this doc. Phases 1–3 merged (https://github.com/stenhoor/StoneMind/pull/5, https://github.com/stenhoor/StoneMind/pull/8, https://github.com/stenhoor/StoneMind/pull/12); later work followed the performance plan and the parity plan (`0001-katago-parity-plan.md`), whose steps are all merged.

Date: 2026-11-25

Owner decisions: recorded from an interview on 2026-11-25. They are marked ✅ below.

---

# Question

Can a browser-only KataGo engine, written in TypeScript with hand-written WebGPU (WGSL) kernels, run faster than the existing browser approaches (WASM, onnxruntime-web, TensorFlow.js)? Can it reach a level of analysis speed that makes coaching practical, with no install?

A local native KataGo must stay a first-class option. Nothing in this spike may block it.

---

# What already exists

I read the source of every project below, not just its README. All numbers are the projects' own, each from a single machine, so they are indicative and can't be compared row to row.

| Project | Licence | Search | Network inference | Reported speed |
|---|---|---|---|---|
| [Kaya](https://github.com/kaya-go/kaya) | AGPL-3.0 | Simplified TS PUCT (win rate only, Q=0 for unvisited moves); features miss ladders and pass-alive | onnxruntime-web: WebGPU EP, WASM fallback; ONNX from the PyTorch checkpoint | b18: ~10 evals/s on WebGPU, ~8 on 8-thread WASM (Radeon 8060S) |
| [yagoo](https://github.com/yet-another-ai/yagoo) | Apache-2.0 | Simplified Rust→WASM PUCT (no LCB, no subtree bias) | onnxruntime-web WebGPU; batch ≤ 4; JSON per eval | No throughput numbers; fp16 fails its accuracy check |
| [katago-web](https://github.com/JuneKim0712/katago-web) | MIT | Upstream C++ search via WASM + JSPI (can't be built from the repo), or a TS port without LCB | onnxruntime-web WebGPU, or TF.js with two custom WGSL kernels | b10c384: ORT WebGPU **3× slower** than TF.js WebGPU (Intel Arc 140V) |
| [web-katrain](https://github.com/Sir-Teo/web-katrain) | MIT | A careful 4.7k-line TS port of KataGo's search, single-threaded | Eager TF.js ops, fp32, nothing fused, several readbacks per batch; parses `.bin.gz` directly | No throughput numbers; its public site runs single-threaded WASM only |
| [katago-webgpu](https://github.com/saigo-online/katago-webgpu) | MIT | Upstream C++ search in WASM (Asyncify) | C++ → WGSL via Dawn; Winograd F(2,3) with a naive matmul | Native Dawn numbers only; ~250 visits/s in one browser log line |
| [katago-rs](https://github.com/Sagebati/katago-rs) | MIT | Faithful Rust port of KataGo search, async on one thread | burn/cubecl emits WGSL; Winograd F(4×4,3×3), fused BN+act, f16 | b18 f16: **972 evals/s at batch 64**, ahead of native OpenCL (465–597) on the same RX 6800 XT; 474–672 visits/s |
| [katahex-web](https://github.com/Phlogistique/katahex-web) (Hex) | AGPL-3.0 | KataHex C++ in WASM, several leaf evals per thread | **TypeScript + raw WGSL**: Winograd F(4×4,3×3), per-shape GEMM, f16 | b18: **224 evals/s at batch 64 vs native OpenCL 128**; ORT ~50 and TF.js ~26 (Iris Xe); Firefox at half Chrome's speed |

## What decides speed

1. **Hand-written kernels beat generic runtimes by 4–10×.** The two projects with their own WGSL beat native OpenCL at large batch sizes. onnxruntime-web and TF.js lose to dispatch overhead, ops they don't support, and unfused layers.
2. **The kernel recipe is known.** KataGo's OpenCL backend and both fast projects use:
   - Winograd F(4×4,3×3) for 3×3 convolutions.
   - A tiled GEMM generated for each shape.
   - Batch norm and activation fused into the transforms.
   - fp16 storage and maths where the adapter has `shader-f16`.
   - A pre-built plan per batch size, with one submit and one readback.
3. **Batch size is what unlocks the GPU.** The gains appear at batches of 32–64. The search must keep that many leaves in flight. katahex-web had to add several evals per thread to do so.
4. **After that, the search is the bottleneck.** katago-rs's single-threaded search reaches 0.73× native on small nets. A TypeScript search must be lean and fully asynchronous.

## Upstream KataGo (1.18.2)

- **Model format.** The `.bin.gz` format is a gzipped token stream with `@BIN@` float32 blocks, versions 8–17.
- **Transformers.** Version 17 adds transformer nets, which upstream calls the best for their cost. Examples are tf2-b10c384 (~9.6 GFLOP per eval) and tf3-b11c768.
- **Costs per 19×19 eval:** b18c384nbt is about 19 GFLOP and b28c512nbt about 52 GFLOP. This is my arithmetic from `docs/NetworkArchitectures.md`.
- **Input features** (`nninputs.cpp`) need full rules, ladder search, Benson pass-alive detection and 8 symmetries.
- **fp16.** KataGo's fp16 handling for convnets rescales Mish activations by 8 (`scale8`). A naive fp16 cast fails, as it did in yagoo.
- **Local engine.** The Analysis Engine speaks newline-delimited JSON over stdin/stdout. It streams partial results (`reportDuringSearchEvery`) and accepts `terminate`. KataGo has no network server, so a browser needs a small local bridge.
- **Code licence.** KataGo's code is MIT ("Copyright 2025 David J Wu ('lightvector') and/or other authors"), and porting it needs the copyright and permission notice. Libraries under `cpp/external` (CLBlast, cutlass and others) and `cpp/core/sha2.cpp` carry their own licences: anything derived from CLBlast is Apache-2.0.
- **Network licences.** These are covered in [Network licences](#network-licences) below; the text was supplied by the owner from katagotraining.org.

---

# Decisions

- ✅ **Architecture: pure TypeScript + WGSL.** The search is in TypeScript and the network runs in hand-written WGSL. There is no WebAssembly, which follows the smaltworks standard: no WebAssembly in an engine, and TypeScript writes the GPU code. No COOP/COEP headers are needed.
- ✅ **smaltkit/gpu: looked at first.**
  - What it has: one shared device, a pipeline cache, buffer-limit helpers and a naive fp32 matmul.
  - What it lacks: its shared device requests no optional features (`shader-f16`, `subgroups`, `timestamp-query`), and it isn't on npm yet.
  - **Decision:** the spike writes its own device setup with the same API shape. It then proposes a smaltkit change so callers can request features. Using smaltkit as a pinned dependency needs the owner's yes.
- ✅ **Code reuse: learn, don't copy.** MIT projects and KataGo's own kernels are references. StoneMind's code is written fresh, crediting designs it borrows. No AGPL code (Kaya, katahex-web) is read for anything beyond ideas.
- ✅ **Networks:** b18c384nbt first, then the transformer tf2-b10c384 in the same spike.
- ✅ **Pass mark** on the owner's Linux + NVIDIA machine:
  1. Beat onnxruntime-web (WebGPU and WASM) and TF.js on the same machine and browser.
  2. Live analysis at **≥ 200 visits/s** with b18.
  3. A full 19×19 game review, **~250 moves × 100 visits, in under 5 minutes**.

  Matching native KataGo is not a goal, but native is measured as a reference.
- ✅ **Native baseline:** KataGo with CUDA or TensorRT on the owner's Linux machine. It provides speed numbers, accuracy goldens (`kata-raw-nn`, analysis JSON) and the ONNX export for the onnxruntime-web baseline (`katago dumponnx`).
- ✅ **Weights:** the player supplies the `.bin.gz`, or the page downloads it directly from katagotraining.org if CORS allows. Hosting the kata1 and g170 networks ourselves is allowed (see [Network licences](#network-licences)), so the bench page may offer a hosted b18 too.
- ✅ **Local KataGo:** one engine contract (the Analysis Engine JSON) shared by both engines, plus a tiny local bridge. The spike tests the bridge from an https page against the native engine.
- ✅ **Home:** new independent sub-projects in StoneMind, in their own PRs, marked experimental. The benchmark page is published on GitHub Pages so it can be run on any machine with only a browser (a Mac included).
- ✅ **Test rigs:** Linux + NVIDIA (primary), Windows + NVIDIA (reboot), and a Mac through the browser only, when available.

---

# Plan

## Sub-projects

| Package | What | Depends on |
|---|---|---|
| `@stonemind/engine` | The engine contract: Analysis Engine JSON types and an `AnalysisEngine` interface (query → async stream of responses; terminate). Both engines implement it. | domain |
| `@stonemind/engine-webgpu` | The browser engine: model loader, rules and features, WGSL network, TypeScript search. Experimental. | engine |
| `@stonemind/katago-bridge` | A local bridge: spawns `katago analysis` and relays JSON lines over a WebSocket on 127.0.0.1, with an Origin check and a session token. Node built-ins only. | engine (types) |
| `apps/engine-bench` | The benchmark page, published to GitHub Pages. It runs every engine on the same positions and records results as JSON. | engine, engine-webgpu |

New packages follow the smaltworks standards from the start: `node --test`, plain ES2022 modules that load without a bundler, and Node ≥ 22.18.

## Phases

1. **Contract and bridge.**
   - The `AnalysisEngine` interface and message types.
   - The bridge.
   - An https test page that drives the owner's native KataGo through the bridge, which proves the local path early.
   - Exit: a query from the GitHub Pages page reaches local KataGo and streams results back, with the browser's local-network permission behaviour documented for Chrome and Firefox.
2. **Model and reference forward pass.**
   - A `.bin.gz` parser (v8–17) using the platform `DecompressionStream`.
   - A plain fp32 TypeScript forward pass, slow but simple, as the correctness reference.
   - Exit: outputs match native `kata-raw-nn` within 1e-4 on golden positions.
3. **Rules and input features.**
   - Board, captures, ko and superko.
   - Ladders, Benson pass-alive areas, the V7 global features and the 8 symmetries.
   - Exit: NN outputs on 100+ positions, ladders and seki included, match native within tolerance.
4. **WebGPU network (b18).**
   - Device setup requesting `shader-f16`, `subgroups` and `timestamp-query` when present.
   - Winograd F(4×4,3×3), generated tiled GEMMs, fused BN+Mish, global pooling and heads.
   - Plans pre-built per batch size, with one submit and one readback.
   - fp32 first, then fp16 with scale8-style handling.
   - Exit: evals/s vs batch on the bench page beats onnxruntime-web WebGPU, using the ONNX from `katago dumponnx`, at every batch size. fp16 must stay within KataGo's own fp16 error bounds.
5. **Search.**
   - An asynchronous TypeScript search that keeps up to 64 leaves in flight with virtual loss.
   - Essentials first: log-cpuct PUCT, FPU, the NN cache, random symmetries, score utility and the analysis outputs.
   - Then each refinement, measured: LCB, subtree value bias, uncertainty weighting, optimistic policy, graph search.
   - Exit: ≥ 200 visits/s live with b18, a full review in under 5 minutes, and top-move agreement with native on a test set.
6. **Transformer (tf2-b10c384).**
   - RMSNorm, RoPE, attention and SwiGLU kernels.
   - Exit: correct outputs, with evals/s reported against b18.
7. **Report.**
   - Results from each rig, the pass/fail of each criterion, and what to keep.
   - A recommendation for StoneMind's engine.

## Measurement

- **The same positions, net and browser** for every engine. Warm-up runs are excluded, and each run reports the median of several.
- **What is recorded:** GPU timestamp queries where available, plus wall-clock evals/s per batch size and visits/s for search.
- **Baselines, run in the same page:**
  - onnxruntime-web with the WebGPU EP and the WASM EP.
  - TF.js with WebGPU, if its loading costs little.
  - Native KataGo through the bridge, as the reference.
- **Results** are saved as JSON in the repo, with GPU, driver, browser and OS recorded.

## Approved outside code

- ✅ **Benchmark-only (2026-11-25):** onnxruntime-web (MIT) and TF.js (Apache-2.0), loaded only by `apps/engine-bench` and never by the product, to measure the alternatives fairly.
- ✅ **GPU check in CI (2026-11-25):** Playwright 1.65.0 (Apache-2.0; with playwright-core, about 19 MB unpacked), a devDependency of `@stonemind/engine-webgpu` only, to run the WebGPU network's correctness check in headless Chromium on every pull request. It never ships in the product.
- ✅ **Bridge pairing (2026-11-25):** starting the bridge prints a link to the bench page with a pairing token in the URL fragment (new each time the bridge starts, valid until it stops). The fragment is never sent to a server.

## Network licences

The owner supplied the licence text from katagotraining.org on 2026-11-25.

| Networks | Licence | Hosting by StoneMind |
|---|---|---|
| Official **kata1** networks and checkpoints, and the "KataGo"-labelled extra networks (such as the Human SL network) | KataGo Neural Network License: MIT-style, "Copyright 2026 David J Wu ("lightvector")" | Allowed. The copyright and permission notice ships with every copy. Both spike networks (b18c384nbt, tf2-b10c384) are kata1. |
| **g170** networks (imported from earlier runs) | CC0, effectively public domain | Allowed. |
| **zhizi** networks (for example kata1-zhizi-b28c512nbt-muonfd2) | MIT-style, "Copyright (c) 2026 hzyhhzy & zhizigo.com" | Allowed, with their notice rather than KataGo's. |
| Extra networks from named outside contributors, not labelled "KataGo" | Released to be downloaded and used freely, but with no explicit terms | **Not hosted.** A player may load one themselves. |

When StoneMind hosts a network, it stores the matching licence text beside the file and names the licence in the network picker.

## Risks

- **Browser and driver differences.** Firefox ran at half Chrome's speed in one study, and Intel/Mesa has a WGSL loop-variable bug.
- **fp16 accuracy.** It needs scale8-style handling, and transformers can't use scale8.
- **Rules and features are large to port**, though feature goldens against native limit the risk.
- **Local-network access is changing.** Chrome is replacing Private Network Access with a Local Network Access permission prompt. Phase 1 tests this first.
- **Single-threaded search.** The search can't run on several cores; batching leaves asynchronously is the mitigation.

---

# Report (phase 7)

Date: 2026-11-29. **The owner closed the spike as successful**, and the browser engine becomes part of StoneMind's core
system. It runs in the app's engine host (`apps/web`), beside native KataGo through the bridge.

Every figure below is quoted from the results docs in `results/`, the parity plan, or the package READMEs.

## Exit criteria, phase by phase

**Phase 1, contract and bridge: partly met.** The criterion: a query from the GitHub Pages page reaches local KataGo
and streams results back, with the local-network permission behaviour documented for Chrome and Firefox.
- A query reached native KataGo through the bridge and streamed back in Edge and in Firefox, and Stop worked
  (`results/2026-11-native-baseline.md`).
- The page was served from localhost (`--page http://localhost:8080/engine-bench/`), not from GitHub Pages.
- Chrome isn't installed on the test machine, so Edge stood in for it. Chrome itself was not tested.
- No permission prompt was seen in either browser, but the checks could see only the page, not the browser's own UI.
  So the permission behaviour is not documented.

**Phase 2, model and reference forward pass: met within KataGo's printing precision, not at 1e-4.** The criterion:
outputs match native `kata-raw-nn` within 1e-4 on golden positions.
- Win/loss, policy and ownership are within 1e-4: the largest differences are 1.3e-6, 2.0e-6 and 5.8e-6
  (`results/2026-11-b18-goldens-backends.md`).
- Lead and score differ by up to 4.9e-4. KataGo prints them to 3 decimals, so that is within its printing precision.
  The goldens test's tolerances are 2e-4 for win/loss, policy and ownership, and 2e-3 for lead and score.
- "Native" here is KataGo's CPU (Eigen) build. Its CUDA build disagrees with it on b18 by more than those tolerances.

**Phase 3, rules and input features: met for the inputs, not for 100+ output positions.** The criterion: NN outputs on
100+ positions, ladders and seki included, match native within tolerance.
- The network's outputs are checked against native on 14 positions under all 8 symmetries. One is a ladder
  (`ladder-19`); none is marked as a seki.
- The network's inputs are checked exactly against KataGo's own `fillRowV7` at every state of 402 random games and the
  picked games (engine-webgpu README). The parity plan's reasoning: inputs equal to KataGo's give the outputs the
  network goldens already check.

**Phase 4, WebGPU network (b18): met, on one machine.** The criterion: faster than onnxruntime-web WebGPU at every
batch size, and fp16 within KataGo's own fp16 error bounds.
- 2.02 to 2.92 times onnxruntime-web's evaluations per second at batches 1 to 64; comparing fp32 with fp32, 1.76 to
  2.55 times (`results/2026-11-b18-ort-baseline.md`).
- fp16: every variant passes KataGo's fp16 error bounds (`fp16LimitsPass: true`).
- Measured in Edge on the RTX 3080 Laptop GPU only. TF.js was not measured.

**Phase 5, search: met.** The criterion: at least 200 visits/s live with b18, a full review in under 5 minutes, and
top-move agreement with native on a test set.
- Live: 695.2–811.7 visits/s with `--enable-unsafe-webgpu`, 467–723.7 without (`results/2026-11-tf3-webgpu.md`).
- Review: the 250-move review takes 21.8 to 30.4 s in the main mode (same doc), far under 5 minutes.
- Agreement with native's best moves, main mode: 194–198 of 250 turns. Native's two runs agree with each other on 200.
  The criterion sets no threshold.

**Phase 6, transformer: met, on tf3-b11c768 in place of tf2-b10c384.** The plan made that change on 2026-11-28
because tf3 was already on the machine.
- Outputs match native on all 14 positions; fp16 is within KataGo's bounds, with and without the browser switch
  (parity plan steps 15a and 15b).
- Speed against b18 is reported in `results/2026-11-tf3-webgpu.md`: at batch 16 with the switch, the browser reaches
  22.9% of native's fp16 evaluation rate on tf3, and 61.3% on b18.

## Speed against native, latest (b18, `results/2026-11-tf3-webgpu.md`)

- **Review, main mode** (batch 16, two turns at once): 1.28 and 1.38 times native's time with
  `--enable-unsafe-webgpu`, 1.70 and 1.78 times without. Delta from the prior review check
  (`results/2026-11-b18-part-a-review.md`): −8.1% with the switch, −3.9% without.
- **tf3:** 4.33 and 4.34 times native with the switch, 5.81 and 5.82 times without.

## Machines

- **The owner's laptop, Edge 158, RTX 3080 Laptop GPU:** everything above.
- **The same laptop, Edge on its Intel GPU:** network speed only (`results/2026-11-b18-webgpu.md`).
- **Firefox on the laptop (NVIDIA):** the bridge, network speed, and the network against the reference. No search or
  review results.
- **The owner's iPad Pro, Safari:** from the GitHub Pages GPU check, 128.1 visits/s live at batch 32 and a 250-move
  review in 3.89 minutes. One variant (the implicit GEMM) lost the device. No native comparison: KataGo's command line
  can't run on iPadOS (`results/2026-11-b18-webgpu-ipad.md`).
- **CI (SwiftShader):** correctness only.
- **No results found for:** Chrome itself, Windows, a Mac, or a phone.

## Known differences from native KataGo

The parity plan's steps are all merged; none is recorded as stopped by its stop rule. What remains different is recorded in
`docs/OPEN-QUESTIONS.md` §12–19 and the engine-webgpu README: settings the search doesn't support are refused by name;
the button in a history started in the encore (a case KataGo's analysis engine never reaches); reports written between batches,
where KataGo's reporting thread writes them on time; no size limit on the evaluation cache; transformer variants other than tf3's refused by name; and wide root noise matches native's
visit spread statistically, not move for move, because the two engines' random numbers differ.

## What to keep, and the recommendation

All of it: `@stonemind/engine-webgpu` (the loader, the reference network, the rules engine, the WebGPU network and the
search), `@stonemind/engine`, `@stonemind/katago-bridge`, and `apps/engine-bench` with its GPU check page. StoneMind's
browser engine is this one, with native KataGo through the bridge as the first-class option for players who want full
speed.
