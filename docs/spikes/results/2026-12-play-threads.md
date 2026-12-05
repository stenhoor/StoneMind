# Small-batch tuning: Play at 16 search threads and at 1, speed and the moves played

Date: 2026-12-05 (UTC). Machine, browser, native KataGo and networks as in `2026-12-small-batch-baseline.md`. Code:
`main` at ed22ce8. No flag; the engine's defaults (fp16). The GPU's power limit, sampled four times a second through
the timed runs, read 40.00 W in every sample, and the draw under load averaged 38 W. Figures are from the reports in
this directory with the prefix `2026-12-play-threads-`.

The plans are `play-app` (Play's query as the app sends it, the engine at its own settings: 2 analysis threads of 16
search threads) and `play-app-1` (the same query with one search thread, as KataGo's `gtp_human5k_example.cfg` has):
each of the 250 positions of the fixed game, 40 visits, the 5k profile.

## Speed

ms a move, four runs of each:

| | Browser | Native | Browser ÷ native |
| --- | ---: | ---: | ---: |
| 16 search threads (the app) | 183.3, 173.0, 177.8, 173.5 | 118.8, 119.1, 118.8, 118.5 | 1.49 |
| 1 search thread | 252.1, 241.1, 237.4, 240.8 | 84.8, 85.5, 82.1, 84.3 | 2.88 |

In the browser 16 threads are 27% faster than 1 (176.9 against 242.9 ms). Native is the other way round: 1 thread is
29% faster than 16.

## The moves Play plays

At a rank, Play doesn't play the move the search ranks first. It draws its move as KataGo's GTP does with the
example's settings (`apps/web/src/play/rank.ts`): from the human network's policy for the position, shifted by the
searched moves' utilities with `humanSLChosenMovePiklLambda` 100000000 (a factor of essentially 1), the pass keeping
the share the search gave it, and a temperature on the unlikely moves. So the search reaches the drawn move only
through the pass's share.

Two more runs of each setting, in the browser and native, kept every reply. From each reply the chance of every move
was worked out with the app's own functions (`playSelectionValues`, `drawTemperature`, `temperedValues`), and two
runs were compared, position by position, by the total variation distance between those chances (0: the same
chances; 1: no move in common). `…-draw-summary.json` has every pair.

| Pairs of runs | Mean distance over the 250 positions | Positions where the likeliest move differs |
| --- | ---: | ---: |
| The same setting, two runs (4 pairs) | 0.029–0.032, mean 0.030 | 7–10 |
| The same engine, 16 threads against 1 (8 pairs) | 0.028–0.032, mean 0.030 | 5–11 |
| Browser against native, the same threads (8 pairs) | 0.028–0.031, mean 0.030 | 4–10 |

- **The thread setting makes no difference to the moves Play draws that these runs can show.** Two runs differ by
  the same amount whether they share a setting or not. (The difference between any two runs is the root's two random
  symmetries of the human network's evaluation; that is my reading of the code, not something these runs separate.)
- The pass's chance was 0 at every position of every run, so the one path by which the search reaches the draw
  wasn't exercised by this game.
- Not measured: Play's decision to resign, which reads the search's win rate and lead; other ranks than 5k; other
  games.

## What the search itself does at each setting

The search's own first move (what the earlier reports compared) over the four timed runs of each setting, positions
of 250 where two runs differ:

| | Mean | Range |
| --- | ---: | ---: |
| Browser 16, two runs | 23.0 | 17–29 |
| Browser 1, two runs | 24.8 | 21–27 |
| Native 16, two runs | 25.8 | 20–30 |
| Native 1, two runs | 22.2 | 16–29 |
| Browser 1 against native 1 | 22.2 | 15–33 |
| Native 16 against native 1 | 28.0 | 20–35 |
| **Browser 16 against native 16** | **36.8** | 30–44 |
| Browser 16 against browser 1 | 43.7 | 39–47 |

**The browser's 16-thread search is wider than native's 16-thread search.** Moves searched a position, and the most
visited move's visits, means over the 250 positions (two runs each, the same in both):

| | Moves searched | Visits of the most visited |
| --- | ---: | ---: |
| Browser, 16 threads | 14.8 | 13.8 |
| Native, 16 threads | 5.2–5.3 | 24.6–24.8 |
| Browser, 1 thread | 3.9–4.0 | 26.9–27.1 |
| Native, 1 thread | 3.9–4.0 | 26.9–27.0 |

With one thread the two engines search alike. With 16, native's 40 visits stay close to what one thread does, and
the browser's spread over about three times as many moves. It doesn't change the moves Play draws (above), and it does
change what a short search reports at the engine's default threads (the moves listed, their visits, and so the
values). The cause, and the change that removes it, are in the next section.

## The cause: KataGo runs a short search on fewer threads

KataGo's analysis engine doesn't run a 40-visit search on 16 threads. `runWholeSearch` caps the threads at
`floor(playouts to make / minPlayoutsPerThread)`, at least 1 (`cpp/search/search.cpp` 574–581, the cap passed to
`performTaskWithThreads` at 679; `searchmultithreadhelpers.cpp` 79). `minPlayoutsPerThread` defaults to 8 for the
analysis engine and GTP, 0 elsewhere (`cpp/program/setup.cpp` 524; 503 at the v1.18.2 tag). Neither
`analysis_example.cfg` nor the bench's overrides set it, and each query starts from an empty tree, so a 40-visit query
runs on `floor(40 / 8) = 5` threads. With one thread the cap changes nothing, which is why the two engines agreed
there. The browser engine refused the key as not ported and gathered all 16 leaves a round.

The engine now ports it (`SearchParams.minPlayoutsPerThread`, 8 by default and read from the config as KataGo reads
it). `Search.run` works out the cap before the root's evaluation, the search's first playout, as KataGo counts the
root's visits before the search starts, and gathers at most that many leaves a round. Measurement tools that are
labelled by batch size keep the batch named (`minPlayoutsPerThread` 0): the GPU check's live, review and
visits-by-batch timings, `scripts/search-cpu-bench.mjs`, and the Engines benchmark, in the browser and through the
bridge, as `katago benchmark` doesn't cap its threads (`SETUP_FOR_BENCHMARK`).

`play-app` again with the change, the same day and machine (the limit read 40.00 W in every sample of every run
below). Two runs kept their replies (`…-capped-width-summary.json` has every position's figures):

| | Moves searched | Visits of the most visited | Visits of all searched moves |
| --- | ---: | ---: | ---: |
| Browser, 16 threads, capped | 5.35, 5.38 | 21.9, 22.0 | 39 |
| Browser, 16 threads, before | 14.8 | 13.8 | 39 |
| Native, 16 threads | 5.24, 5.29 | 24.6, 24.8 | 42.7 |

The search's first move, positions of 250 where two runs differ, over the timed runs of the day in this directory
(capped: `…-capped-browser-play-app-A` to `D`; uncapped: `…-capped-browser-play-app-uncapped-A`, `B` and the four
timed browser runs above; native: the four above and `…-capped-native-play-app-A` to `D`):

| | Mean | Range |
| --- | ---: | ---: |
| Browser 16 capped, two runs (6 pairs) | 25.0 | 21–29 |
| Browser 16 uncapped, two runs (15 pairs) | 23.9 | 17–29 |
| Native 16, two runs (28 pairs) | 25.1 | 18–32 |
| **Browser 16 capped against native 16** (32 pairs) | **26.0** | 20–31 |
| Browser 16 uncapped against native 16 (48 pairs) | 36.3 | 30–44 |

The moves Play draws are as before: mean distance 0.030 for two runs of one setting, 16 threads against 1, and browser
against native (`…-capped-draw-summary.json`), and the pass's chance 0 throughout.

### Speed of Play at a rank

In one session, runs with the cap and without it taken in turn (`play-app-uncapped`: `minPlayoutsPerThread` 0 in each
query's settings, as the engine searched before), and native in the same session (`…-capped-*-play-app*.json`).
ms a move:

| | Runs | Mean | Browser ÷ native |
| --- | --- | ---: | ---: |
| Browser, capped | 149.9, 145.2 | 147.6 | 1.31 |
| Browser, uncapped (before) | 180.5, 174.7 | 177.6 | 1.58 |
| Native | 112.5, 112.7 | 112.6 | |

The cap takes 30.0 ms (17%) off a move. A run makes 1,571–1,579 network calls of at most 5 positions, against
1,044–1,054 of up to 16, and 5,591–5,635 evaluations against 7,508–7,543. In the uncapped runs the GPU's own time for
calls of the same size was longer than in the capped runs: median 10.7–11.1 ms against 7.1 for one position,
24.4–25.1 against 12.5–14.7 for five. Why isn't established. The four timed runs at the top of this report (176.9 ms)
were uncapped, and their one-position calls took 11.3–11.9 ms.

### Play against KataGo at a strength

Against KataGo, Play plays the search's first move at 1, 10, 100 or 1,000 visits (`STRENGTHS` in apps/web). At 16
threads the cap gathers 1 leaf a round at 10 visits (up to 9 before) and 12 at 100 (16 before); 1 visit is the root's
evaluation alone, and 1,000 allows 125 threads, more than 16. The plans `play-katago-10` and `play-katago-100` send the
query as the app does (`GAME_SETTINGS`, the policy asked for); their `-uncapped` forms add `minPlayoutsPerThread` 0.

Positions of 250 where the first move differs:

| | 10 visits | 100 visits |
| --- | ---: | ---: |
| Native, two runs | 40 | 40 |
| Browser capped, two runs | 43.3 (35–50, 6 pairs) | 47 |
| Browser uncapped, two runs | 52.2 (45–59, 6 pairs) | 36 |
| **Browser capped against native** | **42.3** (34–48, 8 pairs) | **45.5** (44–47, 4 pairs) |
| Browser uncapped against native | 83.8 (81–92, 8 pairs) | 51.3 (40–63, 4 pairs) |

At 10 visits the uncapped browser played another move than native at a third of the positions; with the cap it
differs from native about as much as two native runs differ.

ms a move:

| | 10 visits | 100 visits |
| --- | --- | --- |
| Browser capped | 119.2, 76.5, 135.1, 82.7 | 256.8, 261.8 |
| Browser uncapped | 62.2, 79.1, 68.6, 68.8 | 297.6, 288.0 |
| Native | 23.2, 23.0 | 131.7, 131.7 |

At 100 visits the cap takes 33.5 ms (11%) off a move: 259.3 against 292.8, 1.97 times native against 2.22.

At 10 visits the cap adds time. Each move's nine leaves after the root go one at a time, nine calls of one position
(1,452–1,477 calls a run, against 500). The runs fell into two groups by the GPU's own time for the same calls: capped
runs A and C took a median 15.2 and 14.4 ms for a one-position pass, B and D 6.0; uncapped B 15.8, and A, C and D
9.8–10.4. The memory clock read under 1,000 MHz in 124 of 147 and 162 of 162 samples of capped runs A and C, and in
33 of 104 and 45 of 111 of B and D. Within the quicker group the cap makes a move 13.1 ms slower (79.6 against 66.5
ms), 3.4 times native against 2.9; over all four runs of each, 103.4 against 69.7.

### What stays different, and what wasn't measured

Native's root ends a 40-visit search with 42.7 visits on its searched moves on average, the browser's with 39 (40 with
the root's own). A native thread checks the playout count before it starts a playout, and playouts already under way
when the count reaches 40 still finish and count (`search.cpp` 607, 619–621, 656–659); the browser never gathers more
than the visits left. It isn't what made the browser wider (native's extra visits come at the end), and it is left as
it is.

Not run again with the change: the dead-stone query of 100 visits (12 leaves a round instead of 16, as Play against
KataGo at 100), and the bench's `search` plan, whose review of the game at 100 visits a turn is now capped in the
browser as it always was native. The rank query and the ontology's profiles are 1 visit; the analysis panel's live
search (10,000 visits) and the GPU check's timings are not capped.

## The bench

`runAnalysisPlan` takes `keepReplies` (`runAnalysisBench({ keepReplies })`, `native-analysis-bench.mjs
--keep-replies`): each timed step keeps what Play's draw reads of every reply. The runs with replies are 4.7 to
5.2 MB each and aren't in the repository.
