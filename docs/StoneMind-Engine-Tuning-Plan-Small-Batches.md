# StoneMind Engine Tuning Plan: small batches

**Status:** step 1 is done, at 40 W (2026-12-04): `docs/spikes/results/2026-12-small-batch-baseline.md`. It corrects
two things below: the app's networks use fp32 storage, and Play doesn't search with one thread in the app. Since
then the app's networks store in fp16 (#221) and GEMM v3's shape follows the call's batch size (#222, step 3), and
the uses were measured again at the normal power limit (2026-12-04, `docs/spikes/results/2026-12-normal-power.md`).
The time before a query's first call was cut in #224 and #225 (`2026-12-replay-superko.md`), and Play at 16 threads
and at 1 was measured for speed and for the moves played (`2026-12-play-threads.md`); the engine now runs a short
search on fewer threads, as KataGo's analysis engine does (`minPlayoutsPerThread`, same report). The later steps wait
for the owner's choice. Each item is marked **Decided** (by
the owner, with the date) or **Proposed** (by this plan).

**Decided (2026-12-03):** tuning the browser engine for small batches comes after Milestone 7, as a plan of its own,
measured before and after each change with the GPU at its normal power limit.

# Purpose

The browser engine is furthest behind native KataGo when it evaluates few positions at a time, and the app's newest
uses do exactly that:
- **Play against a rank** makes network calls of one position, or few. Step 1 counted them: in the app, with the
  engine's 16 search threads, 5.2 calls a move, half of them of 1 or 2 positions; with one search thread, as KataGo's
  human example has, 21.2 calls of one position.
- **A rank's moves in the analysis panel** is one position, with no search.
- **The ontology's rank likelihoods** send 29 queries of one position each.

This plan finds where that time goes and removes what can be removed, without changing any result.

# What is known

Every figure is quoted from a report in `docs/spikes/results/`. None was measured at the GPU's normal power limit with
today's code; that is this plan's first step.

**How far behind, by batch** (`2026-12-human-speed.md`, 2026-12-03, GPU capped at 40 W, the human network, with the
flag; evaluations a second):

| Batch | Browser | Native fp16 | Browser as a share of native | Browser, ms a call |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 46.9 | 287.3 | 16.3% | 21.3 |
| 2 | 88.9 | 401.8 | 22.1% | 22.5 |
| 4 | 129.9 | 445.2 | 29.2% | 30.8 |
| 8 | 166.7 | 418.7 | 39.8% | 48.0 |
| 16 | 177.2 | 466.4 | 38.0% | 90.3 |
| 64 | 228.5 | 351.5 | 65.0% | 280.1 |

A call of one position and a call of two take almost the same time. Without the flag the browser's figures are 1% to
9% lower (42.7 at batch 1, 212.4 at batch 64).

**In the app's uses** (the same report, and `2026-12-root-symmetries-speed.md`, both at 40 W):
- Play's human 5k settings: 374–376 ms a move in the browser, 111.6 ms native, 3.35–3.37 times.
- The ontology's 29 profiles of a position: 396–454 ms beside b18, 107.1 ms native, 3.7–4.2 times.

**Where a one-position call went** (2026-11-26, before the human network; the power limit wasn't recorded):
- `2026-11-b18-call-timing.md`: a call of one position took 15.2 ms on the page's clock, of which the GPU's pass was
  10.8 ms. Almost all of a call's time is the wait for its outputs; packing, writing, encoding and unpacking were 0.1 ms
  or less each.
- `2026-11-b18-small-batch.md` (GEMM v3): the one-position pass took 7.6 ms. Timed apart, its dispatches came to 9.4 ms:
  Winograd GEMMs 4.6, 1×1 convolutions 2.4, Winograd input transforms 1.2, matvec 0.5, output transforms 0.5, batch norm
  0.2. Narrower GEMM tiles cut the one-position pass to 5.9–6.2 ms but made 16-position passes 1.5–3.3 ms slower, so
  they weren't adopted; no shape chosen by the call's size was tried.
- `2026-11-b18-dispatch.md`: a dispatch's fixed cost is about 0.0014 ms, 0.5 ms for the pass's 338 dispatches.
- `2026-11-b18-pass-gap.md`: a pass timed while the GPU comes out of idle is much slower (44.4 ms against 25.4 ms at
  batch 16). Whether the engine's own small calls leave the GPU idle long enough for that wasn't measured.

**What already differs by call size:** with the flag, the matrix GEMM has three shapes, for calls of 1, up to 8, and
more (`MATRIX_GEMM_BY_BATCH`). Without the flag, which is how players run it, GEMM v3 has one shape for every size.

# How every step is measured

**Proposed:**
- **The GPU's power limit is recorded in every report** (`nvidia-smi -q`, "Current Power Limit"), with its state and
  clocks sampled through each run. A run at any limit but the normal one isn't used.
- **The machine and browser of spike 0001's runs:** the owner's laptop, the separate test Edge with a throwaway
  profile, a fresh browser for each run, with and without `--enable-unsafe-webgpu`. Runs strictly one after another.
- **Native in the same session:** KataGo 1.18.2 (CUDA) on the same work.
- **Before and after, alternated:** each change is measured against the code before it, at least two runs of each in
  alternation, so that drift between runs isn't taken for a change.
- **Every result is given with its change from the measurement before it and its ratio to native.**
- **No result changes:** the goldens, the GPU check and the parity tests pass after every step, and a call's outputs
  are the same whatever its size, as the GPU check already tests.
- **One pull request for each step,** with its report in `docs/spikes/results/`.

# Steps

## Step 1: the baseline, at the normal power limit

**Proposed:** no change to the engine. Measured, with and without the flag, and native:
- evaluations a second and ms a call at batches 1, 2, 4, 8 and 16, for b18 and the human network;
- for calls of 1, 2, 4 and 8 positions: the call's parts (`lastCallTiming`), the GPU's pass, and each kind of kernel's
  share of the pass (the page's profile);
- Play's plan as Play now runs it (the 5k settings, 2 root symmetries), with the sizes of its network calls counted;
- the ontology's plan, with the number of evaluations each network makes for a position;
- the analysis panel's rank query (one position, one visit), alone and while a live search runs;
- whether the GPU's clocks fall between the calls of Play's search.

Its report says, for a one-position call at the normal limit, how much is the GPU's pass and how much is waiting, and
ranks what follows. **The steps after this one are candidates; which are built, and in what order, the owner decides
from step 1's report.**

## Step 2 (candidate): the wait around a small call

The time between the GPU finishing a pass and the page having its outputs, and any slowness from the GPU idling between
calls. What can be done depends on what step 1 finds; this step starts by reading how Chromium's WebGPU (Dawn) delivers
a mapped buffer, before any change.

## Step 3 (candidate): GEMM shapes by call size, without the flag

GEMM v3 shapes chosen by the call's size, as the matrix path already has: the shapes measured at 1, 2, 4 and 8
positions, and the default kept from wherever it is fastest. Larger calls are untouched.

## Step 4 (candidate): the other kernels at one position

The 1×1 convolutions and the Winograd transforms, if step 1 shows they still take the share they did (about 4 of
9.4 ms).

## Step 5 (candidate): evaluations the uses don't need

If step 1 finds the same position evaluated more than once by the same network within one use (for example the main
network for each of the ontology's 29 queries of a position), evaluate it once. KataGo's protocol and the results stay
as they are.

## Step 6: the report

What changed in each use against step 1 and against native, and what is left. The owner decides whether to go on.

# Not in this plan

**Proposed:**
- Large batches, the review's speed, and the tf3 network.
- Anything that needs a browser flag to work.
- Other machines and browsers. They are measured once at the end, if the owner wants, not tuned for.
- Changes to what the app asks for (fewer visits, fewer profiles).

# Questions for the owner

1. **The power limit.** The GPU's limit is 40 W today, on AC with the battery full; the default is 90 W. The plan needs
   it at its normal value before step 1. What sets it to 40 W isn't established.
2. **Which use matters most**, if they pull in different directions: Play against a rank, the rank's moves in the
   analysis panel, or the ontology's likelihoods. **Proposed:** Play.
3. **With or without the flag first.** **Proposed:** without, since that is how players run the engine.
