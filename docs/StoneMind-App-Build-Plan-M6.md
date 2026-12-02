# StoneMind App Build Plan: Milestone 6 (Problems)

**Status:** a draft for the owner, with the owner's answers to its questions (2026-12-02). Each item is marked
**Decided** (by the owner, with the date), **Proposed** (by this plan, approved with it) or **Open** (a question for the
owner).

# Purpose

Milestone 5 built the panels and Review. The design's order of work (`docs/StoneMind-App-Interface-Design.md`, "Order
of work", step 9) ends with the three uses of the goban: Review and Play are built; **Problems** is the third. The
Milestone 5 plan left it for a plan of its own, because the design leaves one question open (Open question 5): where
problems come from, and how each source marks right and wrong answers.

# What is already decided

From the Interface Design (decided 2026-11-27):
- **Problems is one of the three goban types,** with a workspace of its own. Its source is a problem set.
- **The goban's own controls come with the type:** in Problems, the problem panel. The game tree, notes and the other
  optional panels can be added, as in Review and Play.
- **The starting preset** (Problems, default): the goban cropped to the problem; the problem panel above, the game tree
  and notes as tabs below.

From the owner's panel decision (2026-12-01): flexibility, not one way. Each panel can have its own tile or share one as
tabs, as the player chooses, and nothing the app does on its own covers the board.

The Interface Design **proposes** (not yet decided):
- The board is cropped to the problem's corner or side.
- The player clicks a point to play. A right move is confirmed with its reason; a wrong move is answered with the
  refutation and why it fails.
- Try again, Hint, Solution and Next problem; a log of the player's tries; progress through the collection.
- The conventions for right and wrong differ between sources, so they are researched from real files before the SGF
  kit reads them.

# What exists to build on

- **Files** tells a problem from a game (`sgfKind` in the SGF kit, OPEN-QUESTIONS §20 and §27): setup stones and no
  players or result make a problem. The player can change a file's kind.
- **The SGF kit** reads whole files, including files that hold several game trees (`parseSgf(text).trees`).
- **The goban kit's view** already draws a region of the board (its `region` option).
- **The game session** (`@stonemind/session`) holds a tree and the node shown, plays moves, and fires events, and the
  game tree and notes panels work on any session.
- **The workspace kit** has goban types, presets per type and profile, and the optional panels.

# What is known about the conventions so far

From the sources' own pages, read for this plan. Step 1 checks each one against real files.
- **goproblems.com** marks a right answer with the word `RIGHT` in the comment of the line's last node; any line that
  doesn't end in `RIGHT` is wrong. The goal ("Black to kill") is in the root comment. It also has `NOTTHIS` (a move not
  allowed) and `FORCE` (only the lines in the file may be played). Right lines end with the solver's move, wrong ones
  with the opponent's. ([Problem Construction Basics](https://goproblems.com/article/constructionbasics),
  [instructions](https://goproblems.com/instructions.php3))
- **The SGF standard** has move annotations a source may use instead: `TE` (good move, tesuji), `BM` (bad move), `DO`
  and `IT`. Whether any problem source uses them for right and wrong is for step 1 to find.
- **OGS puzzles:** their format isn't documented; the site's forum says so. Step 1 looks at what a puzzle's export
  holds.

# Steps

One pull request per step.

## Step 1: Research the sources (docs only)

**Builds**, **Proposed:** a report, `docs/reports/problem-sources.md`, from real problem files of each source: how it
marks right and wrong, where the goal and the player to move are, whether a file holds one problem or many, and what a
problem's comments say. Sources: goproblems.com, OGS puzzles, Tsumego Hero, and the classical collections passed
around as SGF (for example Gokyo Shumyo and Igo Hatsuyoron). The report says what each source's licence lets a player
do. **Decided (2026-12-02):** StoneMind ships a starter set, so the report also finds sets whose licence lets StoneMind
ship them, and proposes one, with its licence and size, for the owner to approve (step 6).

**No files are copied into the repository.** The tests' problems are written by us, one for each convention found.

**Built (2026-12-02):** the report, `docs/reports/problem-sources.md`. Three conventions found: `RIGHT` in a comment,
a comment starting "Correct", and no answers at all. **Decided (2026-12-02):** a problem with no answers says so and
lets the player play freely; the starter set is GoGameGuru's Weekly Go Problems, under CC BY-NC-SA 4.0 (step 6).

## Step 2: Reading a problem (SGF kit, no DOM)

**Builds**, **Proposed:** `readProblem(root)` in the SGF kit: the player to move (`PL`, else the first move's colour);
the goal, from the root comment; and the answer tree, each node marked right, wrong or unknown by the conventions step
1 found. The convention is worked out from the file, and the player can't be misled: a file whose answers can't be
read says so. `sgfKind`'s rule is refined if step 1 shows problems it misses.

**Tests:** `node --test` on problems we write in each convention: right and wrong lines, the goal, the player to move,
and files whose answers can't be read.

**Built (2026-12-02):** `readProblems(trees)` and `isProblemSet(root)` in the SGF kit, as above, reading every problem
in a file, not one root; `sgfKind` and Files take a root whose children each set up stones as a set of problems.
Decisions in OPEN-QUESTIONS 58. 7 node tests in the SGF kit, 1 in the app.

## Step 3: A problem being solved (no DOM)

**Builds**, **Proposed:** a problem session, on the game session: the player plays; a move in the answer tree is
answered with the opponent's reply from the file; the end of a right line is solved, and of a wrong line is failed, each
with the comment that says why. **Decided (2026-12-02):** a move the file has no answer for is wrong, and the panel
says the file has no answer for it; checking such a move with the engine is a later choice. Try again
goes back to the start, Hint shows the area of a right first move, and Solution plays out a right line. Each try is
logged. The region to crop to is worked out from the stones and every move in the answer tree, with a margin, and
always reaches the board's edge where the problem's stones are near it.

**Tests:** `node --test`: right, wrong and unknown moves, the replies, solved and failed, Try again, Hint, Solution, the
log, and the region for corner, side and whole-board problems.

**Built (2026-12-02):** `ProblemSession` and `problemRegion` in the session kit, as above. The player's tries are a
game session of their own, so the goban and panels show them unchanged. Decisions in OPEN-QUESTIONS 59. 9 node tests.

## Step 4: The Problems workspace

**Builds**, **Proposed:** Problems on the Apps bar, and Open in Problems from Files, for a problem file or a folder.
- The workspace's goban is cropped to the problem; the problem panel says the goal and who is to play, answers each
  move, and has Try again, Hint, Solution and Next problem.
- **Decided (2026-12-02):** a problem set is either a folder of problem files or one file holding many problems.
- The starting preset is the design's: goban, problem panel above, game tree and notes as tabs below. The game tree
  shows the player's tries, not the answers, until the problem is solved or Solution is chosen.

**Tests:** browser tests in all three browsers: a problem set opened from Files, a right answer, a wrong one with the
refutation, Try again, Hint, Solution, Next problem, and the workspace back after a reload.

**Built (2026-12-02):** Problems in `apps/web/src/problems/`, on the Apps bar and from Files' "Open in Problems" for a
problem file or a folder; the problem panel, the cropped goban, and the starting presets. Decisions in OPEN-QUESTIONS
60. 1 browser test, 4 node tests.

## Step 5: Progress through a set

**Builds**, **Proposed:** which problems of a set are solved, failed or not tried, and the player's tries. **Decided
(2026-12-02):** kept in a JSON file in OPFS's settings folder, as the workspaces are, until the materials kit exists.
The problem panel and Files show it. Next problem goes to the next one not yet solved.

**Tests:** node tests of the saved progress, and a browser test of progress kept across a reload.

**Built (2026-12-02):** `apps/web/src/problems/progress.ts`, as above, with each problem's tries in
`/settings/problems-progress.json`; the problem panel shows a problem's status and the set's count, and Files' details
a problem file's. Decisions in OPEN-QUESTIONS 61. 5 node tests; the Problems browser test checks progress too.

## Step 6: The starter set

**Builds**, **Proposed:** the set the owner approves from step 1's report, with its licence, shipped with the app and
offered in Problems and in Files. It is added only after the owner approves it (the rule for outside code and content).
How it is stored (copied into the player's Files on first use, or read from the app's own files) is decided with it.

**Tests:** a browser test opening the starter set in Problems, and a node test that every problem in it reads with
step 2's reader, with its answers marked.

**Built (2026-12-02):** `packages/problems-gogameguru` (Go Game Guru's 420 problems, CC BY-NC-SA 4.0, with two files
fixed so they read) and `apps/web/src/problems/starter.ts`: the set is copied into Files when the player asks, from
Problems' chooser or Files' File menu. Decisions in OPEN-QUESTIONS 63. 3 node tests in the package, 5 in the app, and a
browser test.

# Not in this milestone

**Proposed:**
- **Making problems:** an editor for marking right and wrong in Review.
- **Problems from a game:** turning a mistake found in Review's analysis into a problem.
- **Ranking problems by difficulty,** and a player's strength from them.
- **Fetching problems from a website** inside the app: players import files they have into Files, besides the starter
  set.

# Milestone 6 is done when

In Chromium, Firefox and WebKit:
1. A problem set in Files opens in a Problems workspace, the board cropped to the problem.
2. A right answer is confirmed, and a wrong one answered with its refutation, for each convention step 1 found.
3. Try again, Hint, Solution and Next problem work, and the tries are logged.
4. Progress through a set is kept between visits.
5. The starter set opens in Problems.

# The owner's answers (2026-12-02)

1. **Sources: Decided,** StoneMind ships a starter set, as well as the problems players import (steps 1 and 6).
2. **A move the file has no answer for: Decided,** wrong, and the panel says the file has no answer for it (step 3).
3. **What a problem set is: Decided,** both a folder of problem files and one file of many problems (step 4).
4. **Where progress is kept: Decided,** a JSON file in OPFS's settings folder (step 5).
5. **Downloading the starter set: Decided,** GoGameGuru's repository, downloaded and added, pinned to its commit
   (step 6).
6. **How the starter set reaches the player: Decided,** copied into Files when the player asks, from Problems and
   Files (step 6).
7. **How much of it: Decided,** all 420 problems, in three levels (step 6).
8. **Where it lives: Decided,** a package of its own, under its own licence (step 6).
