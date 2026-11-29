# Spike 0001: the transformer network tf3-b11c768 on WebGPU, against b18 and native (parity plan, step 15c)

Date: 2026-11-29 (UTC). Machine: the owner's Linux laptop (NVIDIA GeForce RTX 3080 Laptop GPU, driver 620.73.04).
Browser: the separate test Edge (version 158) with a throwaway profile, run with and without `--enable-unsafe-webgpu`
(the flag), the browser engine at its defaults. Code: the transformer kernels of step 15b (#146, branch
`spike-0001/transformer-gpu`, commit cd4bef0). Native: KataGo v1.18.2, CUDA, the same build for both networks. Every
figure below is quoted from, or computed from, the reports in this directory with the prefix `2026-11-tf3-webgpu-`.

## What this is

Step 15 of the parity plan (`docs/spikes/0001-katago-parity-plan.md`) adds transformer networks. Steps 15a and 15b
matched the network's outputs with native's. This step measures its speed, against b18 (the convolutional network
measured until now) and against native, on the same work as the b18 reports:
- **evaluations per second** by batch size: the GPU check page's benchmark, and native's `benchmarknn`;
- **a search:** the page's search benchmark. That's a live search of 2000 visits, then the 250 turns of
  `test/goldens/agreement-game.json` at 100 visits a turn, in four modes. Native runs the same work with
  `scripts/native-search-bench.mjs`.

This is the first speed measurement of tf3, so it has no prior; the b18 figures, measured today alongside, do.

## Outcome

- **Review time, main mode** (batch 16, two turns at once), with the flag:
  - tf3: 159478.5 and 159560.7 ms, **4.33 and 4.34 times native's tf3** (mean 36798.4 ms);
  - b18: 21833.2 and 23556.2 ms, **1.28 and 1.38 times native's b18** (mean 17100.1 ms).

  Without the flag, tf3 is 5.81–5.82 times native, and b18 1.70–1.78.
- **tf3 against b18:** in the browser, tf3's review takes 7.03 times b18's (main mode, with the flag, on the means). In
  native it takes 2.15 times. So the gap to native is much wider for tf3 than for b18.
- **Evaluations per second:** with the flag, the browser's tf3 tops out at 116.3 (batch 32). Native's fp16 tf3 reaches
  523.6 (batch 64).
- **Agreement with native's best moves** (tf3, main mode): 215 to 218 of 250 with the flag, 210 without. Native's two
  runs agree with each other on 221.
- **Delta from prior** (b18, the last report `2026-11-b18-part-a-review`, main mode with the flag): mean 22694.7 ms
  against 24699.3 ms, −2004.6 ms, −8.1%. Without the flag: 29697.5 against 30918.7 ms, −1221.2 ms, −3.9%. The engine's
  code changed between the two reports (13 commits to its `src`: parity steps 11a to 15b, among them the search's output
  fields, position hashes, the analysis engine, territory scoring and the transformer paths, plus a GPU hint, since
  removed). Native's b18 mean also moved, 2.3% lower than then (17100.1 against 17494.9 ms). I
  haven't separated how much of the browser's change comes from the code and how much from run-to-run variation.

## Review time in each mode

The review's wall time in ms (`totalMs`), each from a fresh browser. The runs alternated with and without the flag:
tf3 first, then b18. The ratio is to today's native mean for the same network.

**tf3** (native mean 36798.4 ms):

| Mode | With the flag | Ratio | Without | Ratio |
| --- | ---: | ---: | ---: | ---: |
| batch 64, one at a time | 197821.3, 198555.7 | 5.38, 5.40 | 260840.5, 260966.3 | 7.09, 7.09 |
| batch 16, one at a time | 147023.0, 148264.5 | 4.00, 4.03 | 193869.9, 193747.0 | 5.27, 5.27 |
| batch 16, two at once | 159478.5, 159560.7 | 4.33, 4.34 | 214152.2, 213799.9 | 5.82, 5.81 |
| batch 16, four at once | 184879.7, 185083.5 | 5.02, 5.03 | 245745.7, 245472.3 | 6.68, 6.67 |

**b18** (native mean 17100.1 ms):

| Mode | With the flag | Ratio | Without | Ratio |
| --- | ---: | ---: | ---: | ---: |
| batch 64, one at a time | 30520.0, 31493.6 | 1.78, 1.84 | 40191.5, 41041.8 | 2.35, 2.40 |
| batch 16, one at a time | 27205.6, 28454.7 | 1.59, 1.66 | 37016.5, 38786.2 | 2.16, 2.27 |
| batch 16, two at once | 21833.2, 23556.2 | 1.28, 1.38 | 29010.8, 30384.2 | 1.70, 1.78 |
| batch 16, four at once | 22191.3, 23088.0 | 1.30, 1.35 | 28808.0, 29835.3 | 1.68, 1.74 |

**Concurrency works the other way for tf3.** For b18, two or four turns at once is the fastest mode. For tf3, one turn
at a time is: two at once takes 8.0% longer with the flag, and four at once 25.3% longer. The GPU profile below shows
tf3's calls are almost all GPU time.

**Live search** (fight-19, 2000 visits), visits per second:
- tf3 with the flag: 100 and 97.7 at batch 16, 126.1 and 123.4 at 32, 123.1 and 122 at 64. Without: 68.9–94.
  Native: 499.9–524.6.
- b18 with the flag: 695.2–811.7. Without: 467–723.7. Native: 1131.3–1271.9.

## Evaluations per second

The page's benchmark ("Check and benchmark") on the engine's default variant: fp16 storage, Winograd fused, GEMM v3,
and matrix hardware where the flag allows it (`matrix: 'auto'`). Without the flag, the same with `matrix: 'off'`. The
median of 5 runs per batch, after one warm-up call. Native: `benchmarknn`, 200 iterations, one thread.

| Batch | tf3, no flag | tf3, flag | tf3, native FP16 | tf3, native FP32 | b18, no flag | b18, flag | b18, native FP16 | b18, native FP32 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 32.8 | 50.3 | 301.4 | 73.0 | 69.4 | 153.8 | 352.1 | 210.9 |
| 2 | 51.2 | 85.5 | 391.9 | 88.0 | 153.8 | 253.2 | 741.5 | 371.6 |
| 4 | 69.6 | 99.8 | 463.6 | 107.5 | 336.1 | 408.2 | 921.3 | 443.6 |
| 8 | 84.1 | 98.4 | 476.7 | 116.4 | 509.6 | 583.9 | 973.5 | 517.8 |
| 16 | 86.3 | 110.7 | 484.0 | 121.2 | 531.6 | 772.9 | 1260.2 | 532.1 |
| 32 | 86.4 | 116.3 | 512.8 | 122.3 | 691.1 | 891.4 | 1139.6 | 549.1 |
| 64 | 88.4 | 113.5 | 523.6 | 124.8 | 761.0 | 965.3 | 1197.8 | 567.7 |

At batch 16 with the flag:
- **tf3:** the browser gets 22.9% of native's fp16 rate.
- **b18:** it gets 61.3%.

**Delta from prior, native b18** (`2026-11-b18-native-benchmarknn`, 2026-11-25): fp16 at batch 16, 1260.2 against
1291.2 (−2.4%); fp32 at batch 16, 532.1 against 525.7 (+1.2%). That report used `gtp.cfg` as the config; today's runs
used `analysis_example.cfg`, with the same overrides. I haven't checked how the two configs' network settings differ.

**Delta from prior, browser b18:** I haven't found an earlier report of this variant's evaluations per second by
batch, so there's none to give.

## Where tf3's GPU time goes

The page's per-dispatch profile (GPU timestamps), from the benchmark runs. tf3's plan has 494 dispatches. The matrix
multiplies run as `conv1x1` dispatches: 258 of them, of which 231 are the 33 attention layers' Q, K, V and output
projections and the 33 feed-forward layers' three matrices; the rest are the network's other 1×1 convolutions.

| Batch | Flag | GPU pass ms | conv1x1 | attention | rmsNorm | swiglu | rope |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | no | 26.9 | 18.4 (63%) | 8.1 (28%) | 1.0 (3%) | 0.3 | 0.7 (2%) |
| 1 | yes | 17.1 | 8.1 (42%) | 8.2 (43%) | 1.2 (6%) | 0.3 | 0.5 (3%) |
| 16 | no | 182.4 | 101.5 (54%) | 63.5 (34%) | 15.1 (8%) | 3.9 (2%) | 2.2 (1%) |
| 16 | yes | 138.0 | 56.5 (40%) | 61.3 (44%) | 14.6 (10%) | 3.9 (3%) | 2.2 (2%) |
| 64 | no | 746.6 | 384.0 (38%) | 538.2 (53%) | 65.8 (6%) | 16.8 (2%) | 7.9 (1%) |
| 64 | yes | 545.8 | 222.4 (40%) | 238.3 (43%) | 61.8 (11%) | 15.0 (3%) | 7.4 (1%) |

Percentages are of the sum of the dispatches' times. Without the flag, the timestamps come in ticks of 65.5 µs
(`timerTickNs` 65536), against 1.0 µs with it, so the per-dispatch figures without the flag are coarse. At batch 64
without the flag the sum (1018.6 ms) is larger than the pass's time (746.6 ms), and attention's share (538.2 ms) is
more than twice the 238.3 ms with the flag, though the attention kernel is the same in both. I haven't established
why; the coarse ticks are one difference I know of.

- **With the flag, 256 of the 258 matrix multiplies run on matrix hardware** (`matrixUse`). They still take 40% of the
  time.
- **Attention takes 43–44%** with the flag. It is the tiled kernel ported from KataGo's OpenCL backend, which runs in
  fp32 arithmetic (it reads fp16 storage into fp32), without matrix hardware.
- **Native's CUDA backend uses different kernels for tf3**, by its log: "using combined QKV projection for attention",
  "using CUTLASS fused FFN kernel", "using tensor-core mma flash attention kernel", and "using fused residual add and
  pre-norm for transformer blocks". The browser engine has none of these.

## Agreement with native

A turn agrees when both engines report the same best move for it. Native's search isn't deterministic (16 threads), so its
two runs' agreement with each other is the control.

- **tf3, main mode:** with the flag, 218 and 215 of 250 against the two native runs; without, 210 and 210. Native
  against itself: 221.
- **b18, main mode:** with the flag, 194 and 195; without, 198 and 198. Native against itself: 200.
- **The browser agrees with itself:** each setting's two runs chose the same move on all 250 turns, for both networks.

## Native's side

- **Review:** tf3 36726.9 and 36870.0 ms, 27488 and 27519 visits; b18 17205.4 and 16994.8 ms, 27548 and 27537 visits.
  As in earlier reports, native goes past 100 visits a turn, about 110, against the browser's 25000 in all.
- **Config:** `~/katago/analysis_example.cfg` as it is for the search; `benchmarknn` with the overrides above.

## How the runs went

- **Order:** strictly one after another. GPU correctness check (15b), then the four benchmark runs (tf3 then b18, each
  without and with the flag), then the eight search runs, then native's `benchmarknn` and search runs, tf3 then b18.
- **GPU:** pmon showed each test Edge's GPU process on GPU 0 in every browser run.
- **Another process on the GPU:** an Edge GPU process with another profile, not the test Edge's, was on GPU 0
  throughout. pmon recorded no SM use for it in any sample of any run.
- **One slip:** during the benchmark runs, I started `katago benchmarknn` once by mistake, to read its usage. It exited
  at argument parsing, because no model was given, before loading a network.

## Not measured here

- Speed work on the transformer kernels. The plan doesn't include it ("Further speed work: Phase 5 closed it").
- tf3 in other browsers.

## Files

- `2026-11-tf3-webgpu-bench-{tf3,b18}-{noflag,flag}.json`: the page's benchmark reports.
- `2026-11-tf3-webgpu-search-{tf3,b18}-{flag,noflag}-{1,2}.json`: the page's search benchmark reports.
- `2026-11-tf3-webgpu-native-search-{tf3,b18}-{1,2}.json`: native's search runs.
- `2026-11-tf3-webgpu-native-benchmarknn.json`: native's 28 `benchmarknn` lines.
