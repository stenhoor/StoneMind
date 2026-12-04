# The app's networks at fp16: before and after

Date: 2026-12-04 (UTC). Machine, browser, native KataGo and networks as in `2026-12-small-batch-baseline.md`. Code: the
branch `engine/fp16-default`. **Every run was at the GPU's 40 W power limit** (read before each run), so the ratios to
native compare like with like and the absolute times need measuring again at the normal limit. Every figure is from the
reports in this directory with the prefix `2026-12-fp16-default-`.

## What changed

`GpuNetwork` now stores in fp16 by default where the device has `shader-f16`, as spike 0001 designed and as native
KataGo's GPU backends do by default. The app's engine builds its networks with the defaults, so until now it ran fp32
and never used the fp16 kernels or matrix hardware (`docs/OPEN-QUESTIONS.md`, §70).

## The app's uses, before and after

ms a step, the mean of each plan's timed steps, two rounds. "Before" is the same code with fp32 named, as the app ran;
"after" is the default. Before and after alternated run by run; native ran in the same session after each round.

| Use | Flag | Before (fp32) | After (fp16) | Change | Native | Before ÷ native | After ÷ native |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Play, 16 search threads, a move | no | 226.0, 228.8 | 182.4, 186.9 | −18.8% | 110.8, 110.1 | 2.06 | 1.67 |
| Play, 16 search threads, a move | yes | 228.7, 227.8 | 134.7, 130.2 | −42.0% | | 2.07 | 1.20 |
| Play, one search thread, a move | no | 327.3, 332.3 | 306.6, 313.9 | −5.9% | 80.6, 79.4 | 4.12 | 3.88 |
| Play, one search thread, a move | yes | 331.0, 328.9 | 213.9, 213.3 | −35.3% | | 4.12 | 2.67 |
| The analysis panel's rank query | no | 32.6, 32.6 | 32.6, 29.7 | −4.4% | 8.8, 9.1 | 3.64 | 3.48 |
| The analysis panel's rank query | yes | 32.0, 33.1 | 20.3, 19.3 | −39.2% | | 3.64 | 2.21 |
| The ontology's 29 profiles of a position | no | 466.5, 392.7 | 430.5, 426.8 | −0.2% | 104.7, 104.5 | 4.11 | 4.10 |
| The ontology's 29 profiles of a position | yes | 393.9, 395.0 | 193.7, 214.3 | −48.3% | | 3.77 | 1.95 |

- **With the flag**, the app now uses matrix hardware (`matrix: true` in every "after" report) and is 35–48% faster.
- **Without the flag**, which is how players run it, Play at the app's 16 threads is 19% faster. Where every call holds
  one position (one-thread Play, the rank query, the ontology) fp16 alone gives 0–6%: between the two rounds' spread.
  Those uses still need the plan's later steps.
- The ontology's first "before" round without the flag (466.5) is a mean raised by slow positions; its second was
  392.7.

## Results

fp16 changes the networks' outputs within the limits KataGo sets for fp16. The GPU check passes for every variant
(fp32 variants against the strict goldens, fp16 variants against KataGo's limits), and the web e2e now expects the
app's engine to report `usingFP16` exactly where the GPU has `shader-f16`.

## The runs

32 browser runs and 8 native, one after another, 2026-12-04.
- `…-analysis-<plan>-{noflag,flag}-{before,after}-{A,B}.json`: the browser's runs, with each network's calls traced.
- `…-native-analysis-<plan>-{A,B}.json`: native's.
