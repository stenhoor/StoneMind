# Small-batch tuning: measured again at the normal power limit, and a narrower GEMM shape for one and two positions

Date: 2026-12-04 (UTC), after a reboot. Machine, browser, native KataGo and networks as in
`2026-12-small-batch-baseline.md`. Every figure is from the reports in this directory with the prefix
`2026-12-normal-power-`.

**The power limit.** The earlier reports of this plan were all at a 40 W limit. Here the limit read 90.00 W (the
default) at 31 of the readings taken through the runs and 110.00 W at the other 6. Nothing in these runs sets it; what
raises it isn't established. Under load the GPU ran in P0 at 1815 MHz for most samples (at 40 W: P3 or P5, 210 to
1800 MHz).

## What changed in the code

`GEMM_V3_BY_BATCH`: a call of one or two positions now uses `{rm: 4, rn: 4, tk: 16, wx: 8}` (a 64 × 32 tile) in place
of `{rm: 4, rn: 4, tk: 16}` (64 × 64). The ranges are as they were: the default shape from three positions up, and the
matrix kernels untouched with the flag. **No result changes:** GEMM v3's shapes give the same outputs, and the GPU
check compares a call of one position with a batched call exactly.

## Where main stood at the normal limit, before this change

Main at 7e80832 (fp16 where the GPU has it, #221; GEMM v3's shape by batch, #222). ms a step, the mean of each plan's
timed steps, two rounds; native KataGo in the same session.

| Use | Flag | Browser | Native | ÷ native | ÷ native at 40 W |
| --- | --- | ---: | ---: | ---: | ---: |
| Play, 16 search threads (the app), a move | no | 101.3, 111.3 | 62.4, 58.3 | 1.76 | 1.55 |
| Play, one search thread, a move | no | 209.0, 217.3 | 65.9, 62.3 | 3.33 | 3.14 |
| The analysis panel's rank query | no | 22.2, 22.7 | 8.2, 7.8 | 2.81 | 2.81 |
| The rank query while a live search runs | no | 49.4, 65.0 | 20.2, 19.7 | 2.87 | |
| The ontology's 29 profiles of a position | no | 192.6, 197.2 | 96.0, 90.7 | 2.09 | 2.73 |
| Play, 16 search threads (the app), a move | yes | 80.1, 94.7 | | 1.45 | 1.19 |
| Play, one search thread, a move | yes | 183.6, 179.2 | | 2.83 | 2.66 |
| The analysis panel's rank query | yes | 18.3, 18.4 | | 2.29 | 2.09 |
| The rank query while a live search runs | yes | 42.9, 43.8 | | 2.17 | |
| The ontology's 29 profiles of a position | yes | 148.5, 154.5 | | 1.62 | 1.82 |

- **The power limit wasn't hiding a smaller gap.** Both sides are faster than at 40 W, and the ratios are about what
  they were: Play is a little further behind, the ontology closer, the rank query the same.
- The 40 W column is from `2026-12-gemm-v3-by-batch.md` (the same code).

**#222's change, measured again here** (no flag; the default shape named for every size, against the shape by batch):
one-thread Play 269.1, 272.8 → 209.0, 217.3 (−21.3%); Play at 16 threads 121.2, 115.0 → 101.3, 111.3 (−10.0%); the
rank query 26.7, 25.8 → 22.2, 22.7 (−14.5%).

## The narrower shape

The GEMM benchmark's sum for one b18 network, ms, without the flag (`…-gemm-shapes-noflag.json`):

| Batch | 4.8.16 (default) | 4.4.16 (#222's choice) | 4.4.16, 8 threads along N (now) | 4.4.16, 8 along M and N |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 4.39 | 3.09 | 2.52 | 2.83 |
| 2 | 4.50 | 4.47 | 3.29 | 3.60 |
| 4 | 4.98 | 5.00 | 5.23 | 6.38 |
| 8 | 8.54 | 8.78 | 9.05 | 10.31 |
| 16 | 15.70 | 15.84 | 15.99 | 18.89 |

At 40 W the two narrow shapes were level (6.3 and 6.2 ms at one position, 9.2 and 9.3 at two), which is why #222
took the plain one.

**In the app's uses, each shape named for every size** (no flag, runs alternated, `…-narrow-*.json`): one-thread Play
217.1, 215.8 → 209.9, 210.3 (−2.9%); the rank query 21.8, 23.0 → 20.3, 19.6 (−10.9%); the ontology 194.3, 193.9 →
184.6, 183.6 (−5.2%). The GPU's pass for a one-position call fell by 0.2 to 0.4 ms.

**On the app's own path, after the change** (no flag, the engine's defaults, `…-final-*.json`; native ran again):

| Use | Before | After | Change | Native | After ÷ native |
| --- | ---: | ---: | ---: | ---: | ---: |
| Play, 16 search threads (the app), a move | 101.3, 111.3 | 109.5, 111.9 | +4.1% | 58.5 | 1.89 |
| Play, one search thread, a move | 209.0, 217.3 | 218.2, 211.2 | +0.7% | 63.8 | 3.37 |
| The analysis panel's rank query | 22.2, 22.7 | 20.6, 20.7 | −8.0% | 7.5 | 2.75 |
| The rank query while a live search runs | 49.4, 65.0 | 48.1, 47.3 | −16.6% | 18.1 | 2.64 |
| The ontology's 29 profiles of a position | 192.6, 197.2 | 182.6, 186.3 | −5.4% | 90.7 | 2.03 |

- **The rank query and the ontology are faster. Play is not**, within the spread between runs: one-thread Play's
  one-position pass fell from 5.05 to 4.72–4.78 ms, but its mean a move didn't follow in these two rounds, though it
  did in the named-shape pairs above. Play at 16 threads spends most of its time in larger calls, which are unchanged.
- The live rank query's "before" rounds were far apart (49.4 and 65.0), so its change is not a firm figure.
- With the flag nothing was measured again: those multiplies run on the matrix kernels, which this doesn't touch.

## The network alone

Evaluations a second, and the share of native KataGo's (`benchmarknn`, fp16, one server thread) in the same session:

| Network | Flag | 1 | 2 | 4 | 8 | 16 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| b18 | no | 92.6 (24%) | 183.5 (24%) | 283.7 (30%) | 444.4 (43%) | 546.1 (40%) |
| b18 | yes | 89.3 (23%) | 200.0 (26%) | 333.3 (35%) | 544.2 (53%) | 675.1 (50%) |
| human | no | 80.6 (21%) | 168.1 (22%) | 275.9 (29%) | 416.7 (41%) | 542.4 (40%) |
| human | yes | 137.0 (35%) | 281.7 (36%) | 459.8 (48%) | 529.8 (52%) | 672.3 (50%) |
| native b18 | | 393.6 | 780.7 | 951.1 | 1032.2 | 1359.3 |
| native human | | 389.9 | 776.3 | 951.8 | 1023.3 | 1341.3 |

These were measured before the narrower shape went in. The benchmark's call at one position took 7.3 to 12.4 ms
across these four runs while the GPU's pass took 3.5 to 5.8 ms; why its calls vary that much isn't established.

## Where a one-position call's time goes now

One-thread Play on the app's path, no flag (`…-final-play-app-1-noflag-A.json`, 4,808 calls of one position): the
call takes 9.3 ms, of which the GPU's pass is 4.8 ms and 4.5 ms is outside it. Native KataGo evaluates one position in
2.5 ms. So about half of what is left at one position is the pass and half is the wait for its result; the baseline
found 2.4 ms of that wait in a call that does no work (Chromium's GPU process polling for finished work), measured at
40 W and not measured again here.

## Not done

- The protocol check page hasn't been run at fp16.
- The call that does no work (`latency-probe.js`) wasn't run at the normal limit.
- Nothing here was measured with WebKit or Firefox, or on another machine.
