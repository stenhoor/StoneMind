# Milestone 7, step 6: the human network's speed, against native

Date: 2026-12-03 (UTC). Machine: the owner's Linux laptop (NVIDIA GeForce RTX 3080 Laptop GPU, driver 620.73.04).
Browser: the separate test Edge (158.0.4370.45) with a throwaway profile, a fresh browser per run, with and without
`--enable-unsafe-webgpu` (the flag). Code: `main` at 910b348 (Milestone 7, step 5) with this step's benchmark code.
Native: KataGo v1.18.2 (CUDA), `~/katago/analysis_example.cfg`. Networks: `b18c384nbt-humanv0` (the human network) and
`kata1-b18c384nbt-s9996604416-d4316597426` (b18). Every figure below is quoted from, or computed from, the reports in
this directory with the prefix `2026-12-human-speed-`.

## The GPU was capped at 40 W

**Every run here, browser and native, ran with the GPU's power limit at 40 W** (`nvidia-smi`: "Current Power Limit
40.00 W", default 90 W, maximum 130 W), on AC power with the battery full. Under load the GPU stayed in P5 (memory clock
810 MHz) or P3 (memory clock 5501 MHz), with the throttle reasons software power cap and software thermal slowdown, at
about 45 °C. I found this when b18's evaluations per second came out at about a third of the 2026-11-29 report's. The
engine built at that report's commit (cd4bef0) gave the same figure as today's code (180.2 against 180.4 at batch 16,
without the flag), so the code isn't the cause. The power limit wasn't recorded on 2026-11-29. The owner chose to
measure at 40 W. So **today's ratios to native compare like with like, but the deltas from earlier reports don't.**

## Outcome

- **Per evaluation, the human network costs the same as b18**, in the browser (−1.3% at batch 16 with the flag) and
  native (+0.3%).
- **Evaluations per second at batch 16, with the flag:** the browser gets 38.0% of native's fp16 rate for the human
  network (177.2 against 466.4), and 38.6% for b18.
- **The ontology's use** (29 `rank_` profiles of a position at `maxVisits: 1`, sent together): the browser takes 396–454
  ms a position beside b18, native 107.1 ms: **3.7–4.2 times native**. With the human network alone: 367–372 ms against
  101.5 ms, 3.6–3.7 times.
- **Play's use** (KataGo's human 5k settings, 40 visits a move): the browser takes 323–330 ms a move, native 82.1 ms:
  **3.9–4.0 times native**.
- **What the human network adds to a search** (a profile set, the human network beside b18), on the review of 250 turns
  at 100 visits: native **+22.9%** (51327.6 against 41753.8 ms, the means of three runs); the browser +9.6% on the
  means of six runs (145327.2 against 132575.4 ms), but the browser's review times split into two groups by the GPU's
  state (below). On the runs where the GPU stayed in P3, +2.6% (129280.7 against 126037.8 ms). The live search (2000
  visits) changes by −1.0% in the browser and −3.0% native.
- **The flag makes almost no difference at 40 W** in any measurement here.
- **Delta from prior:** the human network hasn't been measured before. For b18, the 2026-11-29 report
  (`2026-11-tf3-webgpu`) had 772.9 evaluations per second at batch 16 with the flag and native 1260.2; today 179.6
  (−76.8%) and 464.9 (−63.1%). These aren't comparable, because of the cap.

## Evaluations per second

The GPU check page's benchmark ("Check and benchmark") on the engine's default variant: fp16 storage, Winograd fused,
GEMM v3, and matrix hardware with the flag (`matrix: 'auto'`); without the flag, `matrix: 'off'`. The median of 5 runs
per batch, after one warm-up call. The human network's input has the rank_5k profile. Native: `benchmarknn`, 200
iterations, one thread; it fills the human network's metadata input with KataGo's dummy warm-up profile
(`SGFMetadata::makeDummyWarmupProfile`, `neuralnet/nneval.cpp`), so the rank encoder is included.

| Batch | human, no flag | human, flag | human, native fp16 | human, native fp32 | b18, no flag | b18, flag | b18, native fp16 | b18, native fp32 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 42.7 | 46.9 | 287.3 | 83.6 | 45.2 | 48.1 | 291.3 | 84.1 |
| 2 | 83.0 | 88.9 | 401.8 | 124.5 | 87.7 | 93.0 | 397.3 | 123.2 |
| 4 | 132.5 | 129.9 | 445.2 | 153.5 | 136.5 | 136.1 | 437.3 | 153.4 |
| 8 | 164.3 | 166.7 | 418.7 | 154.9 | 171.7 | 169.9 | 420.0 | 155.5 |
| 16 | 175.8 | 177.2 | 466.4 | 130.1 | 177.8 | 179.6 | 464.9 | 130.8 |
| 32 | 183.6 | 186.8 | 352.8 | 132.4 | 179.1 | 187.5 | 354.8 | 132.9 |
| 64 | 212.4 | 228.5 | 351.5 | 133.5 | 211.2 | 218.7 | 353.6 | 134.2 |

The browser with the flag, as a share of native fp16, for the human network: 16.3% at batch 1, 38.0% at 16, 65.0% at
64. Native's fp16 rate is lower at batches 32 and 64 than at 16 under the cap.

## The analysis benchmarks

`test/gpu/analysis-bench.js` holds plans of KataGo analysis queries; the page's `runAnalysisBench` sends a plan to the
browser engine as the app runs it (`KataGoAnalysisLines`, the network at the engine's defaults, a batch as large as the
search threads), and `scripts/native-analysis-bench.mjs` sends the same queries to native KataGo's analysis engine with
the same settings. A step's queries are sent together; its time runs to the last final response. Each plan starts with
a warm-up query, not counted. Round A ran every plan; rounds B and C ran the two search plans again, in alternating
order.

**Ontology** (each of the 14 golden positions; ms per position, mean and median):

| Plan | Browser, flag | Browser, no flag | Native | Ratio to native (flag, no flag) |
| --- | ---: | ---: | ---: | ---: |
| ontology: beside b18, `analysis_example.cfg` (2 analysis threads) | 453.9, 408.1 | 396.3, 391.5 | 107.1, 107.0 | 4.24, 3.70 |
| ontology alone: the human network as the only network | 366.6, 368.1 | 371.7, 366.2 | 101.5, 101.1 | 3.61, 3.66 |
| ontology-wide: beside b18, 29 analysis threads of one search thread | 1321.0, 405.4 | 1271.8, 477.6 | 169.6, 168.0 | 7.79, 7.50 |

- **More analysis threads don't help**, on either engine: native's 29 threads take 169.6 ms against 107.1 ms with 2.
  In the browser the mean is about three times the median: with the flag, 5 of the 14 positions took 1.96–3.59 s, the
  others 0.34–0.60 s (`…-ontology-wide-flag-A.json`). I haven't established why.

**Play** (the agreement game's 250 turns, one after another; KataGo's `gtp_human5k_example.cfg` search settings with
the preaz_5k profile, 40 visits a move, one search thread): browser 329.9 ms a move with the flag (median 322.1), 323.3
without (316.3); native 82.1 (80.8). 121.2 and 123.7 visits a second in the browser, 487.3 native. The example's
`rootNumSymmetriesToSample = 2` is left out on both: the browser engine refuses it ("not supported by this engine").
Native runs with its default, 1.

**Search** (the search benchmark's work as queries: `fight-19` at 2000 visits three times, then the 250-turn review at
100 visits a turn, on `analysis_example.cfg`, the cache cleared before each):

| | Review ms, b18 | Review ms, with the human network | Live visits/s, b18 | Live visits/s, with |
| --- | ---: | ---: | ---: | ---: |
| Browser, flag (A, B, C) | 140271.7, 126312.1, 126411.6 | 127471.2, 157475.2, 159500.3 | 146.7, 142.2, 143.6 | 144.6, 147.9, 137.9 |
| Browser, no flag (A, B, C) | 125131.6, 151029.3, 126295.9 | 147241.9, 149184.4, 131090.2 | 140.0, 141.1, 142.1 | 125.0, 146.8, 145.3 |
| Native (A, B, C) | 41236.4, 41822.9, 42202.2 | 50514.5, 52719.7, 50748.5 | 461.8, 440.1, 451.3 | 445.8, 429.8, 437.0 |

"With the human network": the rank_5k profile on every query and the human network beside b18 (`-human-model`).
Without it, no human network at all. The browser's review is 3.18 times native's for b18 and 2.83 times with the human
network, on the means.

**The browser's review times fall in two groups.** Six runs took 125.1–131.1 s, six 140.3–159.5 s. The GPU clock
samples (every 250 ms) of the slow runs have 233–322 samples in P5 (memory clock 810 MHz); the fast runs have 22–32.
The difference is the GPU's state during the run, by this correlation; I haven't established what moves the GPU between
the two states. Four of the six b18 reviews were fast, two of the six with the human network.

## How the runs went

- **Order:** strictly one after another. Part 1 (03:47–04:04): the four page benchmarks, then native's 28
  `benchmarknn` runs. The analysis benchmarks (04:35–05:28): round A in the browser with the flag, then without, then
  native; rounds B and C the same with the two search plans.
- **GPU:** in every browser run, pmon showed the test Edge's GPU process on GPU 0 (by the pid of its
  `--type=gpu-process`), and the page's adapter was NVIDIA.
- **Redone runs:** a first sequence of the analysis benchmarks (04:13–04:33) isn't used: its warm-up query had no
  profile, which the human network alone needs, so the ontology-alone runs failed, and its search runs were single.
  A second start at 04:35 failed at once on a quoting error in my run script. In the sequence used here, the browser's
  round-A search without the human network and without the flag lost its window at 04:48 (the owner closed it); it was
  run again at 05:25, after the sequence.

## Not measured here

- The speed with the GPU's normal power limit.
- The page's own search benchmark (`runSearchBench`, the review through `reviewGame`) today; the review here goes
  through the analysis engine.
- Tuning: which changes, and when, the owner decides from these results (the plan's step 6).

## Files

- `2026-12-human-speed-bench-{human,b18}-{noflag,flag}.json`: the page's benchmark reports.
- `2026-12-human-speed-native-benchmarknn.jsonl`: native's 28 `benchmarknn` lines.
- `2026-12-human-speed-analysis-<plan>-{flag,noflag}-<round>.json`: the page's analysis benchmark reports.
- `2026-12-human-speed-native-analysis-<plan>-<round>.json`: native's.
