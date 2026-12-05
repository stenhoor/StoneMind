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
the browser's spread over about three times as many moves. Why isn't established: how native's threads share a
40-visit search hasn't been read in KataGo's source yet. It doesn't change the moves Play draws (above), and it does
change what a short search reports at the engine's default threads (the moves listed, their visits, and so the
values).

## The bench

`runAnalysisPlan` takes `keepReplies` (`runAnalysisBench({ keepReplies })`, `native-analysis-bench.mjs
--keep-replies`): each timed step keeps what Play's draw reads of every reply. The runs with replies are 4.7 to
5.2 MB each and aren't in the repository.
