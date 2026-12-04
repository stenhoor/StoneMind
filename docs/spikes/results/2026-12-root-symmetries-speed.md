# Milestone 7, step 8, part 1: the cost of two root symmetries, against native

Date: 2026-12-03 (UTC). Machine: the owner's Linux laptop (NVIDIA GeForce RTX 3080 Laptop GPU). Browser: the separate
test Edge (158.0.4370.45) with a throwaway profile, a fresh browser per run, with and without `--enable-unsafe-webgpu`
(the flag). Code: this step's commit on `main` at 3a69095. Native: KataGo v1.18.2 (CUDA),
`~/katago/analysis_example.cfg`. Networks: `kata1-b18c384nbt-s9996604416-d4316597426` with `b18c384nbt-humanv0` beside
it. Every figure is quoted from, or computed from, the reports in this directory with the prefix
`2026-12-root-symmetries-`.

**The GPU's power limit was 40 W in every run**, as in `2026-12-human-speed.md` (step 6), so the two reports compare.
Under load the GPU was in P3 (memory clock 5501 MHz). The desktop's compositor (`kwin_wayland`) was also on the GPU.

## What was measured

Play's use, as in step 6: the settings of KataGo's `configs/gtp_human5k_example.cfg`, 40 visits a move, each of the 250
turns of the benchmark game, one search thread. Two plans of `test/gpu/analysis-bench.js`:
- `play-1`: one symmetry at the root, as both engines ran in step 6;
- `play`: `rootNumSymmetriesToSample = 2`, as KataGo's example sets it, which the browser engine now takes.

Six runs, strictly one after another (17:52–18:01 local): for each plan, the browser with the flag, the browser
without, then native. One run each. In every browser run, pmon showed the test Edge's GPU process on GPU 0, and the
page's adapter was NVIDIA.

## Outcome

Milliseconds a move, mean (median):

| Plan | Browser, flag | Browser, no flag | Native | Ratio to native (flag, no flag) |
| --- | ---: | ---: | ---: | ---: |
| `play-1`: one symmetry | 338.4 (331.4) | 335.9 (328.6) | 96.6 (94.0) | 3.50, 3.48 |
| `play`: two symmetries | 376.0 (364.8) | 374.0 (375.0) | 111.6 (108.2) | 3.37, 3.35 |
| Delta, two against one | +11.1% (+37.6 ms) | +11.3% (+38.1 ms) | +15.5% (+15.0 ms) | |

- **Two root symmetries cost the browser 11.1–11.3% a move, and native 15.5%.**
- **With KataGo's example as it is written, a move takes the browser 374–376 ms, 3.35–3.37 times native's 111.6 ms.**

## Delta from step 6's report (one symmetry, the same settings)

| | Browser, flag | Browser, no flag | Native |
| --- | ---: | ---: | ---: |
| Step 6 (`2026-12-human-speed.md`) | 329.9 | 323.3 | 82.1 |
| Today, `play-1` | 338.4 | 335.9 | 96.6 |
| Delta | +2.6% | +3.9% | +17.7% |

Native was 17.7% slower today than in step 6 with the same settings, and the browser 2.6–3.9%. **Why isn't
established.** So today's ratio to native with one symmetry (3.48–3.50) is lower than step 6's (3.9–4.0) mostly because
native's own time rose, not because the browser's fell. The comparison of two symmetries against one above is between
runs minutes apart, on the same day.

## Not measured here

- More than one run of each; the spread between runs.
- The speed with the GPU's normal power limit.
- Why native's time differs from step 6's.

## Files

- `2026-12-root-symmetries-analysis-{play-1,play}-{flag,noflag}.json`: the page's reports.
- `2026-12-root-symmetries-native-analysis-{play-1,play}.json`: native's reports.
