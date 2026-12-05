# Small-batch tuning: the replay of a query's moves

Date: 2026-12-05 (UTC). Machine, browser and networks as in `2026-12-small-batch-baseline.md`. Code: `main` at
10c0b36, and the branch `engine/replay-superko-hash`. **The browser runs were at the GPU's 40 W power limit** (read
after the runs; it had returned to 40 W since `2026-12-normal-power.md`). The Node timings don't use the GPU.

## What was found

Every query replays its game's moves before its first network call, as KataGo's analysis engine does. In the rank
query's timeline (one run, every call listed) the time from the query arriving to its first call grew with the turn
number: about 1 ms at turns 0 to 25, 4 to 5 ms around turn 60, 7 to 9 ms around turn 180, and 11 to 17 ms from turn
200. Both of its network calls are submitted together (0.2 to 0.3 ms apart) and the GPU runs one after the other, so
that time is all of the query that isn't the two passes and the wait for them.

The replay alone, timed in Node on the plan's game (`analysisHistories`, the median of 400):

| Turn | Before, ms | After, ms |
| ---: | ---: | ---: |
| 50 | 0.38 | 0.39 |
| 100 | 1.31 | 0.81 |
| 150 | 2.58 | 1.24 |
| 200 | 4.09 | 1.69 |
| 245 | 6.45 | 2.63 |

70% of it was in `GameHistory._refreshSuperKo`, which runs after every move: for each empty point where a stone has
been, it built the position after a move there as a 361-character key and looked it up among the keys of the game's
earlier positions, building a set of all of them each time.

## What changed

The history now keeps a 32-bit hash of each position beside its key (the xor of a fixed number for each stone). The
superko check works out a candidate move's hash from the current position's, and builds and looks up the key only
when that hash is one of the history's. **No result changes:** a move is banned exactly when its position's key is
in the history, as before; the hash only rules moves out early. The brute-force test of bans over random games
passes, and a test was added for a captured chain that touches the point on two sides.

## In the browser (40 W)

The rank query alone, no flag, the engine's defaults; runs alternated:

| | Mean, ms a query | Before the first call, mean | Before the first call, turns 200–245 |
| --- | ---: | ---: | ---: |
| Before | 43.4, 43.4 | 6.4, 6.8 | 12.4, 13.2 |
| After | 40.4, 41.4 | 4.5, 4.6 | 7.7, 8.3 |

- The query is 2.5 ms faster on average (−5.8% here, where the two passes take 16 ms each under the cap; the passes
  took 5 ms each at the normal limit, where the same 2.5 ms would be a larger share. That wasn't measured.)
- The moves the query ranks first were the same at all 50 turns.
- **One-thread Play, one run each: 388.3 ms a move before, 415.2 after.** Its time before the first call fell from
  24.7 to 17.9 ms over the last ten moves, and its mean did not improve in this pair; at 40 W its runs differ by
  more than that from one to the next, so this pair shows no gain and no loss. Its chosen moves differed at 21 of
  250 turns; two runs of the same code differed at 26 (`2026-12-normal-power-final-play-app-1-noflag-{A,B}.json`).

## What is left before the first call

4.5 ms on average and 8 ms late in the game, against 2.6 ms for the replay in Node at turn 245. What the rest is
(the worker running the same code slower, building the network's inputs, or something else) wasn't looked at. In the
replay itself, what remains is a copy of the board for each move, the position's key for each move, and the superko
check's pass over the empty points.

The raw timelines aren't kept in the repository (they list every call).
