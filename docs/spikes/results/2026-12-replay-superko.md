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

## Second change (2026-12-05): the rest of the time before the first call

Code: `main` at 2ec3084 (the change above merged), and the branch `engine/replay-lazy-superko`. Browser runs at the
40 W limit again.

**Where the time was.** A probe in the built files (not kept) timed the stages of the rank query before its first
network call, on main: reading the query and replaying its moves 1.0 ms (1.5 ms over turns 200–245), **starting the
search 2.8 ms (4.9 ms over turns 200–245)**, the evaluator's timer 0.2 ms. In a CPU profile, 70% of starting the
search was `Search.#rootGraphKey`: the search replays the game's moves a second time to make the root's graph-search
key, as KataGo's `getGraphHashFromScratch` does, and made a key of the position at every move.

**What changed.**
- **The superko bans are worked out when they're read**, not after every move. Nothing outside a move changes what
  they depend on, so they are the same bans; a replay reads them once, at its end.
- **The root's graph key is made from the last move it depends on.** A move's key depends on the key before it only
  where the move could be part of a repetition; the keys before the last move that couldn't are never used. The moves
  are still all replayed.

**No result changes.** The package's tests pass, among them the 103 search goldens with move histories that compare
visit counts with native KataGo's, and the brute-force superko test; a test was added that bans read once after many
moves equal the bans read after each.

The replay alone in Node (the median of 400), ms: turn 100 0.81 → 0.41; turn 200 1.69 → 0.84; turn 245 2.63 → 1.01
(6.45 before the first change).

The rank query in the browser (no flag, the engine's defaults, runs alternated):

| | Mean, ms a query | Before the first call, mean | Before the first call, turns 200–245 |
| --- | ---: | ---: | ---: |
| Before (main) | 41.3, 41.1 | 5.0, 4.7 | 8.2, 9.3 |
| After | 39.1, 38.8 | 2.7, 2.7 | 4.4, 4.4 |

- 2.25 ms less a query (−5.5% here; at the normal limit the query took 20.6 ms, so the same 2.25 ms would be about
  a tenth. That wasn't measured).
- With the first change, the time before the first call is 2.7 ms where it was 6.6, and 4.4 ms late in the game
  where it was 12.8.
- The moves ranked first were the same at all 50 turns in both pairs.
- One-thread Play, one run each: 429.0 → 424.4 ms a move, inside its spread; its time before the first call fell
  from 10.9 to 7.3 ms a move.

What remains before the first call wasn't broken down again.
