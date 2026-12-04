# Small-batch tuning, step 1: the baseline

Date: 2026-12-04 (UTC). Machine: the owner's Linux laptop (NVIDIA GeForce RTX 3080 Laptop GPU, driver 620.73.04).
Browser: the separate test Edge (158.0.4370.45) with a throwaway profile, a fresh browser per run, with and without
`--enable-unsafe-webgpu` (the flag). Code: `main` at 5fbe3f2 with this step's measurement code; the engine itself is
unchanged. Native: KataGo v1.18.2 (CUDA, fp16), `~/katago/analysis_example.cfg`. Networks:
`kata1-b18c384nbt-s9996604416-d4316597426` (b18) and `b18c384nbt-humanv0` (the human network). Every figure is quoted
from, or computed from, the reports in this directory with the prefix `2026-12-small-batch-baseline-`.

## The GPU was capped at 40 W

**Every run, browser and native, ran with the GPU's power limit at 40 W** ("Current Power Limit 40.00 W", default
90 W), recorded before each run. The plan asks for the normal limit; the owner said on 2026-12-04 to take the baseline
at 40 W and look for opportunities. **The ratios to native compare like with like. The absolute times, and the order of
the opportunities, should be measured again at the normal limit before anything is built on them.**

Under the cap the GPU's state differs from run to run, and that moves the results:
- One-position passes took 9.6–9.7 ms in the one-thread Play runs (the GPU in P3, its clock 1065–1275 MHz) and
  18.4–21.0 ms in the 16-thread Play runs (P3, 300–375 MHz).
- The network benchmark came out much faster today than on 2026-12-03 with the same engine code (below).

## Corrections to what was written before

1. **The app runs its networks with fp32 storage.** `GpuNetwork`'s `precision` defaults to `'f32'`, and the app's engine
   host builds its networks with no options but the batch size (`apps/web/src/engines/host-worker.ts`). The reports of
   2026-11-29 and 2026-12-03 call fp16 storage "the engine's default variant". That is the check page's benchmark
   variant, not the engine's default. So in the app:
   - the fp16 kernels are not used;
   - **matrix hardware is never used, with or without the flag** (it needs fp16 storage). The app-style runs report
     `matrix: false` with the flag on. That is why "the flag makes almost no difference" in the app's uses.
2. **Play against a rank does not search with one thread in the app.** The plan says it does. The engine starts with
   KataGo's `analysis_example.cfg` defaults (2 analysis threads of 16 search threads), and Play's query doesn't change
   them. KataGo's own human example (`gtp_human5k_example.cfg`) has `numSearchThreads = 1`, and the plans `play` and
   `play-1` of 2026-12-03 measured that. Both are measured below.

## The app's uses, as the app runs them (fp32)

ms a step, the mean of the plan's timed steps; two rounds (A, B) each. The plans are in `test/gpu/analysis-bench.js`;
the page's `runAnalysisBench` and `scripts/native-analysis-bench.mjs` send the same queries.

| Use | Browser, no flag | Browser, flag | Native | Browser ÷ native |
| --- | ---: | ---: | ---: | ---: |
| Play, the app's 16 search threads (`play-app`), a move | 235.4, 236.5 | 231.3, 229.5 | 110.2, 111.2 | 2.1 |
| Play, one search thread (`play-app-1`), a move | 322.6, 317.4 | 321.4, 321.6 | 78.6, 79.2 | 4.0–4.1 |
| 2026-12-03's `play` plan (one thread, settings in the config), a move | 369.9, 368.8 | 372.8, 376.0 | 90.4, 91.2 | 4.0–4.2 |
| The ontology's 29 profiles of a position (`ontology`) | 481.0, 473.1 | 454.2, 470.8 | 104.1, 104.5 | 4.3–4.6 |
| The analysis panel's rank query, alone (`rank-moves`) | 35.3, 34.3 | 34.7, 32.3 | 8.8, 8.8 | 3.7–4.0 |
| The same while the panel's live search runs (`rank-moves-live`) | 153.9, 153.2 | 155.0, 150.0 | 49.1, 49.9 | 3.0–3.1 |

**Delta from prior** (2026-12-03, also at 40 W): the `play` plan was 374–376 ms in the browser, today 369–376 (no
change); native was 111.6 ms, today 90.4–91.2 (−19%). The ontology was 396–454 ms, today 454–481; native 107.1, today
104.1–104.5. The other plans are new.

### Where the time goes

From each network call's trace (`GpuNetwork.startTrace`; round A, no flag). Tracing costs nothing measurable: the
one-thread Play plan took 319.6 ms a move without it.

**Play, one search thread** (322.6 ms a move):
- 21.2 network calls a move, every one of one position: 19.2 on b18 and 2 on the human network (the two root
  symmetries, one call each).
- The GPU's passes: 206 ms (64%). A one-position pass is 9.6 ms.
- b18's calls wait beyond their pass: about 89 ms (28%). A b18 call takes 14.3 ms on the page's clock for a 9.6 ms
  pass.
- Between calls the page takes 1.3 ms (median). The CPU profile shows the page idle for most of the run.
- Native does the same work in 78.6 ms: 3.7 ms for each evaluation, search included.

**Play, the app's 16 search threads** (235.4 ms a move):
- 5.2 calls a move carrying 32.2 evaluations: 30.2 on b18 (against 19.2 with one thread, for the same 40 visits) and 2
  on the human network in one call. Of b18's 1047 calls, 269 held 1 position, 264 held 2, and 315 held 16.
- The GPU's passes: 197 ms (84%).
- Native also does more evaluations this way, and is slower than with one thread (110 against 79 ms).
- **The search differs from the one-thread search:** the move ranked first was the same in 199 of 250 turns between
  the browser's two runs. (Between the browser and native, both with one thread, 230 of 250; the networks see each
  position in a random symmetry, so some difference is chance.) Play draws its move from the human policy, so this may
  matter little to the moves played; that wasn't measured.

**The ontology's 29 profiles** (481 ms a position):
- 2 evaluations on b18 and 29 on the human network for each position, **each human evaluation a call of its own**, two
  in flight at a time, because the engine has two analysis threads. Each call takes 31.7 ms for a 15.5 ms pass.
- The GPU's passes are 6.6 of the plan's 6.7 seconds.

**The rank query alone** (35.3 ms):
- Two one-position passes, b18's then the human network's, one after the other: 9.8 and 9.6 ms.
- 4 to 12 ms pass between the query arriving and its first call (six queries looked at in
  `…-raw-rank-moves.json`, not kept in the repository). The CPU profile's largest items in that time are the replay of
  the game's moves (`_refreshSuperKo`, 2.6 ms a query) and building boards.

**The rank query during a live search** (153.9 ms): its two one-position calls wait behind the live search's
16-position calls, whose passes take 92 ms here.

## What fp16 storage would give the same uses

The same plans with the networks built with `precision: 'f16'` (ms a step; the app's fp32 beside it). With the flag,
fp16 turns matrix hardware on (`matrix: true`).

| Use | fp32, no flag | fp16, no flag | fp32, flag | fp16, flag | fp16 with flag ÷ native |
| --- | ---: | ---: | ---: | ---: | ---: |
| Play, 16 search threads | 235.4, 236.5 | 182.5, 174.9 | 231.3, 229.5 | 126.1, 134.5 | 1.1–1.2 |
| Play, one search thread | 322.6, 317.4 | 307.7, 326.9 | 321.4, 321.6 | 217.5, 213.7 | 2.7–2.8 |
| The ontology's 29 profiles | 481.0 | 399.1 | 454.2 | 206.9 | 2.0 |
| The rank query alone | 35.3 | 33.8 | 34.7 | 18.8 | 2.1 |

- **Without the flag:** fp16 is 22–26% faster where calls are large (16-thread Play), 17% on the ontology, and no
  different at one position.
- **With the flag:** 32–34% faster on one-thread Play, 41–45% on 16-thread Play, 46% on the rank query, 54% on the
  ontology. A one-position pass falls from 9.6 to 5.1–5.3 ms.
- **fp16 changes the networks' outputs**, within the limits KataGo itself sets for fp16 (the GPU check page tests
  them). Native KataGo's CUDA build uses fp16 by default, and every native figure here is fp16.

## The network alone

The check page's benchmark, on the fp16 variant (not the app's fp32): the median of 15 calls after a warm-up call.
Native: `benchmarknn`, 200 iterations, one thread, fp16.

Evaluations a second (and ms a call):

| Batch | b18, no flag | b18, flag | b18, native | human, no flag | human, flag | human, native |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 64.9 (15.4) | 138.9 (7.2) | 293.5 (3.4) | 66.2 (15.1) | 92.6 (10.8) | 284.4 (3.5) |
| 2 | 124.2 (16.1) | 217.4 (9.2) | 402.8 (5.0) | 122.7 (16.3) | 163.9 (12.2) | 396.2 (5.0) |
| 4 | 215.1 (18.6) | 268.5 (14.9) | 455.3 (8.8) | 209.4 (19.1) | 253.2 (15.8) | 448.2 (8.9) |
| 8 | 208.3 (38.4) | 227.9 (35.1) | 424.9 (18.8) | 219.8 (36.4) | 250.0 (32.0) | 420.4 (19.0) |
| 16 | 210.8 (75.9) | 304.8 (52.5) | 465.3 (34.4) | 218.6 (73.2) | 308.9 (51.8) | 460.8 (34.7) |

- **As a share of native at batch 1:** b18 22.1% without the flag and 47.3% with it; the human network 23.3% and 32.6%.
- **Delta from prior** (2026-12-03, the same engine code, also 40 W; the human network): batch 1 without the flag was
  42.7, today 66.2 (+55%); with the flag 46.9, today 92.6 (+97%); batch 16 with the flag 177.2, today 308.9 (+74%).
  Native: 287.3, today 284.4 (−1%). The engine didn't change, so the difference is in the runs. Its cause isn't
  established; the GPU's state under the cap is my guess, and a run at the normal limit would show whether it stays.

**A call's parts** (b18, no flag, batch 1; medians): packing 0.1 ms, writing 0, encoding 0.4, submitting 0, **waiting
14.2**, reading 0.5, unpacking 0.1; 15.4 in all. The GPU's pass is 10.2 ms of the wait.

**The pass by kind of kernel** (b18, each dispatch timed in a pass of its own, ms; the pass itself beside it):

| Batch | Flag | Pass | Winograd GEMMs | 1×1 convolutions | Winograd in | Winograd out | Batch norm | Matvec |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | no | 10.2 | 5.4 | 2.5 | 1.0 | 1.1 | 0.9 | 0.8 |
| 2 | no | 10.9 | 6.2 | 2.8 | 2.0 | 1.2 | 0.6 | 1.0 |
| 4 | no | 14.8 | 8.3 | 3.7 | 2.4 | 1.8 | 0.8 | 1.0 |
| 8 | no | 34.1 | 18.5 | 6.9 | 4.6 | 2.8 | 1.4 | 1.0 |
| 1 | yes | 4.8 | 1.9 | 1.2 | 1.3 | 1.0 | 0.5 | 0.7 |
| 2 | yes | 5.6 | 2.2 | 1.4 | 1.3 | 1.1 | 0.5 | 0.7 |
| 4 | yes | 8.2 | 5.6 | 2.5 | 2.4 | 1.5 | 0.8 | 1.0 |
| 8 | yes | 22.9 | 9.6 | 4.4 | 3.9 | 2.5 | 1.3 | 1.1 |

Without the flag the browser's timestamps have a resolution of 0.066 ms, so the small figures are coarse. Without the
flag the two GEMM kinds are two thirds of a one-position pass; with it, under half.

## The wait around a call

`test/gpu/latency-probe.js` makes calls shaped like the network's (writes, one pass, a copy, submit, `mapAsync`) with
shaders that do almost nothing, each awaited before the next (medians of 200; the same with and without the flag):

| The call | Wall, ms | The pass on the GPU, ms |
| --- | ---: | ---: |
| No pass at all: a copy, submit, map | 2.4–2.5 | 0 |
| One dispatch of almost no work | 2.4–2.5 | 0 |
| 338 dispatches of almost no work, with the input writes | 4.0–4.4 | 0.5 |
| 338 dispatches of 11.8 ms of work, with the input writes | 14.0–14.3 | 11.8 |

- **A call that does nothing takes 2.4 ms.** With real work the wall time is the pass plus 2.2–2.5 ms.
- **Chromium's source gives a reason** (read on `main`, not Edge 158's branch): the GPU process finds finished work by
  polling, on a timer first set 2 ms after it handles the page's commands and then every 1 ms
  (`kHandleMoreWorkPeriodMs = 2`, `kHandleMoreWorkPeriodBusyMs = 1`, `gpu/ipc/service/command_buffer_stub.cc`), and
  the result then crosses to the page in a posted task. Waiting on `onSubmittedWorkDone` uses the same path, and
  measured no shorter. That the timer is the cause of these 2.4 ms is my inference; a browser trace (the
  `gpu.dawn` category) would confirm it.
- The network's own calls wait 4.0–4.6 ms beyond their pass, about 2 ms more than the probe's. What that is wasn't
  found.
- A timer of zero set after a call returns, as the engine's batching sets one, fires at once (0.0–0.1 ms).

## What could be done, in the order the 40 W figures suggest

Each needs measuring at the normal power limit before it is relied on. None was tried.

1. **fp16 storage in the app.** Measured above: nothing to 26% without the flag, 32–54% with it, and Play at 16
   threads comes to 1.1–1.2 times native with the flag. It changes results within KataGo's fp16 limits, as native's own
   default does, so it is the owner's decision; the plan as written rules out result changes.
2. **The ontology's 29 profiles in one network call.** They are the same position with 29 rank inputs, evaluated one a
   call. At the benchmark's 16-position rate 29 evaluations are 95–135 ms, against 400–480 ms now; that is an estimate.
   2026-12-03's `ontology-wide` plan tried this through 29 analysis threads and its mean was worse, with some
   positions taking seconds; why wasn't found, and has to be before this is built.
3. **GEMM v3 shapes by call size, without the flag** (the plan's step 3). On 2026-11-26 a narrower shape cut the
   one-position pass from 7.6 to 5.9–6.2 ms. The GEMMs are two thirds of that pass, and the pass is 64% of one-thread
   Play.
4. **The 2.4 ms around each call** (the plan's step 2). 21 calls a move in one-thread Play is about 50 ms of 322. A
   page can't change the browser's timer. What a page can do is make fewer calls, or have the next call submitted
   before the last returns; neither was tried.
5. **The page's work before a query's first call** (4–12 ms of the rank query's 35): the replay of the game's moves.
6. **The rank query's two passes one after the other:** whether the main network's evaluation can come from the live
   search's cache wasn't looked at.
7. **How many search threads Play should use** is a question about what Play is, not only speed: the app's 16 are
   faster in the browser (235 against 322 ms) and slower native, and search differently from KataGo's example.

## The runs

All on 2026-12-04, one after another: the benchmark and the plans first (37 minutes), then the fp16 runs, the probe
and the profiles. The power limit read 40.00 W before every run.
- `…-bench-{b18,human}-{noflag,flag}.json`: the network benchmark, batches 1–16, 15 calls each, the profile at 1, 2,
  4 and 8.
- `…-native-benchmarknn.jsonl`: native's 10 lines (`-override-config cudaDeviceToUse=0,numNNServerThreadsPerModel=1,cudaUseFP16=true`).
- `…-analysis-<plan>-{noflag,flag}-{A,B}.json` and `…-native-analysis-<plan>-{A,B}.json`: the six plans, traced.
- `…-analysis-<plan>-{noflag,flag}-f16-{A,B}.json`: the fp16 runs (`play-app-1` and `play-app` twice, `rank-moves`
  and `ontology` once).
- `…-analysis-play-app-1-noflag-untraced.json`: one-thread Play without tracing.
- `…-latency-{noflag,flag}.json`: the probe.
- `…-cpu-{rank-moves,play-app-1,ontology}.json`: the plans under the browser's CPU profiler (their times include the
  profiler).

## The measurement code

- `test/gpu/analysis-bench.js`: the plans `play-app`, `play-app-1`, `rank-moves` and `rank-moves-live`; a step can
  have a background query, searched while the step's own queries are timed and stopped when they have their results.
- `test/gpu/check.js`: `runAnalysisBench` takes `trace` (each network's calls by size, with their wall time, wait and
  pass) and `variant` (the networks' options); `runCheck` takes `profileBatches`.
- `test/gpu/latency-probe.js`: the probe.
