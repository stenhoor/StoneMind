# Small-batch tuning: GEMM v3's shape by the call's batch size

Date: 2026-12-04 (UTC). Machine, browser, native KataGo and networks as in `2026-12-small-batch-baseline.md`. Code: the
branch `engine/gemm-v3-by-batch`, on `main` at fc3155c (the app's networks at fp16). **Every run was at the GPU's 40 W
power limit** (read before each run): the ratios to native compare like with like, and the absolute times need
measuring again at the normal limit. Every figure is from the reports in this directory with the prefix
`2026-12-gemm-v3-by-batch-`.

## What changed

Without the flag, the network's matrix multiplies run on GEMM v3, which had one shape for every call. A call of one or
two positions now uses a tile half as wide (`GEMM_V3_BY_BATCH`: `{rm: 4, rn: 4, tk: 16}` up to two positions, the
default `{rm: 4, rn: 8, tk: 16}` above). A caller that names a shape (`gemmV3Config`) gets it for every size, as
before. With the flag, the multiplies that run on matrix hardware are untouched.

**No result changes:** GEMM v3's shapes give the same outputs. The GPU check compares a call of one position with a
batched call exactly, and passes for every variant (`batchOfOneMatchesBatched` true in all 17).

## Choosing the shapes

The GEMM benchmark's sum for one b18 network, ms, without the flag (`…-gemm-shapes-noflag.json`; the shape is
rm.rn.tk, then threads along M and N where they aren't 16):

| Batch | 4.8.16 (default) | 4.4.16 | 4.4.16, N 8 | 4.4.16, M 8, N 8 | 4.4.16, M 8 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 8.5 | 6.3 | 6.2 | 6.2 | 7.3 |
| 2 | 12.3 | 9.2 | 9.3 | 10.6 | 8.9 |
| 4 | 12.9 | 14.2 | 19.5 | 24.6 | 22.9 |
| 8 | 26.8 | 29.4 | 31.0 | 37.0 | 32.1 |

- 4.4.16 is within 0.1 ms of the best at one position and 0.4 ms at two, and it is the narrow shape that loses least
  from four positions up, so it is the one used for one and two.
- The benchmark keeps the GPU busy, and under the cap its clock fell to 210–360 MHz. Its row for 16 positions isn't
  used here (the default took 67.6 ms and 4.4.16 58.8, against the default's 16.7 and 16.0 on 2026-11-26 without the
  cap). The app's 16-position calls are measured below instead.
- On 2026-11-26 (`2026-11-b18-small-batch.md`) 4.4.16 took 3.1 ms against the default's 5.0 at one position, and
  5.0 against 5.2 at four.

## The app's uses, before and after

ms a step, the mean of each plan's timed steps. "Before" is the same code with the default shape named for every
size; "after" is the default. Before and after alternated run by run; native ran in the same session.

| Use | Flag | Before | After | Change | Native | Before ÷ native | After ÷ native |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Play, one search thread, a move | no | 305.8, 314.5 | 250.0, 252.8 | −18.9% | 80.1, 80.1 | 3.87 | 3.14 |
| Play, 16 search threads (the app), a move | no | 183.3, 175.6 | 168.0, 175.8 | −4.2% | 110.3, 112.0 | 1.61 | 1.55 |
| The analysis panel's rank query | no | 28.9, 29.5 | 24.2, 26.4 | −13.4% | 9.0, 9.0 | 3.24 | 2.81 |
| The ontology's 29 profiles of a position | no | 476.9, 400.6 | 291.3, 283.9 | −34.5% | 105.1, 105.4 | 4.17 | 2.73 |
| Play, one search thread, a move | yes | 212.8 | 213.4 | +0.3% | | 2.66 | 2.66 |
| Play, 16 search threads (the app), a move | yes | 130.6 | 132.7 | +1.6% | | 1.17 | 1.19 |
| The analysis panel's rank query | yes | 19.9, 19.0, 20.0, 19.5 | 19.1, 18.6, 18.9, 18.8 | −3.8% | | 2.18 | 2.09 |
| The ontology's 29 profiles of a position | yes | 192.0 | 192.0 | 0.0% | | 1.82 | 1.82 |

- **Without the flag**, a one-position pass on b18 falls from 8.9–9.3 to 6.5–6.7 ms in one-thread Play.
- **Play at the app's 16 threads** gains little: its time is mostly in 16-position calls, which are unchanged.
- **With the flag**, nothing changes beyond the spread between runs. The rank query's first pair with the flag read
  18.8 before and 24.0 after; four more pairs (in the table) didn't repeat it, and I left that pair out of the row. It
  is in the data (`…-analysis-rank-moves-flag-{before,after}-A.json`).

## The ontology's 29 profiles sent at once

Looked at before this change (`…-ontology-wide-*.json`, the plan `ontology-wide`: 29 analysis threads of one search
thread, so a position's 29 queries are searched together):

| Network storage | Flag | Mean, ms a position | The steps' times |
| --- | --- | ---: | --- |
| fp16 (the app now) | no | 259.8, 254.3 | 226–302 |
| fp16 (the app now) | yes | 189.0, 189.3 | 174–247 |
| fp32 | no | 380.0 | 324–609 |
| fp32 | yes | 1279.2 | five steps of 1.8–3.5 s, the others 320–408 |

- **The slow positions of 2026-12-03 are an fp32 matter.** In the slow steps, b18's two calls (15 and 14 positions)
  each took 1.4–1.7 s on the GPU's own clock, against about 0.1 s. Why isn't established. At fp16 no step was slow in
  four runs.
- **Sent at once, the main network evaluates the same position 29 times** (calls of 15 and 14), because none of the 29
  searches has the result when the others ask. With two analysis threads it evaluates it twice.
- So at fp16 without the flag, 29 at once took about 255 ms against 430 ms two at a time (before this change; after
  it, two at a time takes 284–291 ms). Nothing was changed for this: how many queries run at once is the engine's
  `numAnalysisThreads`, the player's setting, and the ontology's source isn't wired into the app yet.

## The runs

2026-12-04, one after another, the power limit read at 40.00 W before each.
- `…-gemm-shapes-noflag.json`: the GEMM benchmark's narrow shapes at batches 1 to 16.
- `…-analysis-<plan>-{noflag,flag}-{before,after}-{A,B}.json`, and rounds C to F of the rank query with the flag;
  `…-native-analysis-<plan>-{A,B}.json`.
- `…-ontology-wide-*.json`: the 29-at-once runs, every call listed.
