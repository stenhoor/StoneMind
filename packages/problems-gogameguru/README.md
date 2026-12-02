# @stonemind/problems-gogameguru

StoneMind's starter set of Go problems: **Go Game Guru's Weekly Go Problems**, by David Ormerod and An Younggil
(8 dan pro), 420 problems in three levels, easy, intermediate and hard, 140 each. Each comes with right and wrong lines
and explanations. Milestone 6, step 6 (the owner's decisions, 2026-12-02).

## Licence

**This package is not under StoneMind's MIT licence.** The problems are under their own licence,
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-nc-sa/4.0/)
(CC BY-NC-SA 4.0), in [LICENSE](LICENSE): they may be shared and adapted with credit, not for commercial purposes, and
adapted copies keep the same licence. StoneMind may ship them only while it isn't used commercially.

- **Source:** [github.com/gogameguru/go-problems](https://github.com/gogameguru/go-problems), commit
  `eee12b2e39d59dbe81a8b9eaa7d4f103978d9224` (2015-06-17), downloaded 2026-12-02. The `.sgf` files of
  `weekly-go-problems/easy`, `intermediate` and `hard` are here under `problems/`, with the repository's `LICENSE`.
  Left out: its EPS diagrams, its template, its scripts, and the two problems in `other/`.
- **Changes StoneMind made,** so that every problem reads:
  - `problems/intermediate/ggg-intermediate-50.sgf`: a stray `)` after the game tree, on the last line, removed.
  - `problems/intermediate/ggg-intermediate-138.sgf`: `PW[White]PB[Black]`, an SGF editor's default player names,
    removed from the root, so the file reads as a problem, not a game.
  Every other file is as downloaded.

## What it has

- `problems/<level>/ggg-<level>-<n>.sgf`: the problems, one a file. Each sets up its stones in the root, whose comment
  says who plays; a right line ends in a node whose comment starts with "Correct"
  ([docs/reports/problem-sources.md](../../docs/reports/problem-sources.md)).
- `npm run build` writes `dist/set.json`: every problem file's text by its path under `problems/`, in level order and
  then by number, with the set's credit, source, licence and the changes above. The app serves it as one file.

## How it's checked

`npm run check`: a node test reads every problem with the SGF kit's `readProblems`. Each is one problem, which the
Files app's rule (`sgfKind`) calls a problem, with Black to play, its answers marked by "Correct" comments, and at least
one right line. The bundle holds every file unchanged, with the credit and licence.

## Depends on

- Dev only: `@stonemind/sgf`, for the test.

## Used by

`apps/web`: its build copies `dist/set.json` into the site as `starter/gogameguru.json`, with the licence beside it, and
the player copies the set into Files from Problems or Files.
