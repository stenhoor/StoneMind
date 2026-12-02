# Problem sources: how they mark right and wrong (Milestone 6, step 1)

What real problem files from each source hold: where the problem and the player to move are, how right and wrong
answers are marked, whether a file holds one problem or many, and what each licence lets StoneMind do. It answers the
Interface Design's Open question 5 for the sources studied, and proposes a starter set (step 6) for the owner to
approve.

Researched 2026-12-02 by reading files in public repositories, the sources' own pages and code, and the SGF standard.
The GoGameGuru and classical files were read with StoneMind's own SGF reader (`parseSgf`), and the counts below are its
counts of the files as they were that day. No problem files were copied into the repository.

# What was read

| Source | What was read | Problems |
|---|---|---|
| GoGameGuru, Weekly Go Problems | The [gogameguru/go-problems](https://github.com/gogameguru/go-problems) repository: its licence, its readme, the list of all 423 files, and every 20th file: 21 problems and the template | 420, in easy, intermediate and hard; 2 others and a template |
| Classical collections as SGF | Gokyo Shumyo, Igo Hatsuyoron and Xuanxuan Qijing, and the Cho Chikun and Lee Changho collections, as copied into [benjaminmantle/baduk-study-material](https://github.com/benjaminmantle/baduk-study-material) from tasuki2sgf; each whole file | 520, 183 and 347; Cho Chikun's elementary part 900 |
| goproblems.com | Its guide to making problems, [Problem Construction Basics](https://goproblems.com/article/constructionbasics), as web search results quote it: fetched directly, the page gives only its title. No problem file was read | Not counted |
| OGS puzzles | The code of OGS's board library, [online-go/goban](https://github.com/online-go/goban) (Apache-2.0), `src/engine/MoveTree.ts`. No puzzle was read | Not counted |
| Ten Thousand Tsumego | The [sanderland/tsumego](https://github.com/sanderland/tsumego) repository: its licence, readme, and one problem | Over 10,000 (its readme) |
| Tsumego Hero | Its [about page](https://tsumego.com/sites/about) | Not counted |

# What each source does

## GoGameGuru, Weekly Go Problems

- **One problem a file.** The problem's stones are set up in the root (`AB`, `AW`). The root comment says who plays:
  "Black to play." in 20 of the 21 problems read; one (`ggg-easy-109`) doesn't say, and its answers start with Black.
  No file read has `PL`.
- **Right:** a right line ends in a node whose comment starts with "Correct" ("Correct", "Correct. Black has enough
  liberties…"). All 96 right lines in the 21 problems end so, each with the solver's move, and no "Correct" node has
  a move after it. A problem has between 1 and 18 right lines.
- **Wrong:** not marked. Of the 337 other lines, 313 end with the opponent's reply and 24 with the solver's own move,
  some with a comment that explains why the line fails.
- **Other:** comments explain the lines, and labels (`LB`) mark points they name. None of the files read uses `RIGHT`,
  `TE` or `BM`, or a comment starting with "Wrong".
- **Licence:** Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (the repository's `LICENSE` file). It may be
  shared and adapted with credit, not for commercial purposes, and adapted copies keep the same licence.

## Classical collections as SGF

- **One file, many problems:** each problem is a child of the root node, not a game tree of its own. Each has its
  stones, `PL`, and a comment such as "problem 1-1, white to play". The root's comment introduces the collection.
- **No answers:** none of these files has a single move. Cho Chikun's file says why: its problems "come without
  solutions", so that the player reads them out.
- **Read as games today:** the SGF kit's `sgfKind` looks for setup stones in the root only, and these roots have none,
  so Files calls each of these files a game.
- **Licence:** the classical collections are centuries old (Xuanxuan Qijing about 1347, Igo Hatsuyoron about 1710,
  Gokyo Shumyo 1812 or 1822; the files and the repository's notes differ by a few years), and the repository that holds them describes their positions as public
  domain. These SGF compilations state no licence of their own. The Cho Chikun and Lee Changho collections are modern
  books, still in copyright.

## goproblems.com

From its guide; no file was read.
- A right line is marked by the word `RIGHT` in the comment of its last node. Any line not ending in `RIGHT` is wrong.
- The goal ("Black to kill") goes in the root comment.
- `NOTTHIS` marks a move the player may not play; `FORCE` keeps the player to the lines in the file.
- Right lines end with the player's move, wrong ones with the opponent's.
- **Licence:** not found.

## OGS puzzles

From its board library's code; no puzzle was read.
- A puzzle's move tree is JSON, each node with `correct_answer` or `wrong_answer` and its `text`.
- The library's SGF writer (`toSGF`, lines 799 to 836) writes each node's text, but not those marks: an SGF written by it doesn't say
  which lines are right. Whether OGS's site exports puzzles another way wasn't checked.
- **Licence:** OGS's terms for puzzles weren't checked; puzzles are written by its users.

## Ten Thousand Tsumego

- Problems are JSON, not SGF: the stones (`AB`, `AW`), the size, a comment ("Black to play: Elementary"), and `SOL`, the
  right first move with "Correct.". The problem read gives only the first move.
- **Licence:** its MIT licence is for its code. The problems come from books such as Cho Chikun's, still in copyright.

## Tsumego Hero

The site keeps its problems in SGF, its about page says, and lists their makers. It doesn't say whether players can
download them, or under what terms. Not studied further.

## The SGF standard

`TE` (tesuji) and `BM` (bad move) could mark right and wrong. None of the files read uses them.

# What the plan's steps need from this

1. **Three ways a file marks answers,** which step 2's reader works out from the file:
   - **`RIGHT` in a comment** (goproblems.com): a line is right if its last node's comment has `RIGHT`.
   - **A comment starting "Correct"** (GoGameGuru; Ten Thousand Tsumego's word too): a line is right if its last
     node's comment starts with "Correct".
   - **No answers** (the classical collections; a problem whose file has no moves).
   In each, a line not marked right is wrong, whichever player's move it ends with. A file that has moves but neither
   mark says so: its answers can't be read.
2. **Who plays:** `PL` if the problem has it; otherwise the colour of the first move in its answers; otherwise the
   comment ("Black to play", "white to play").
3. **One file of many problems:** the classical files put each problem in a child of the root. The SGF standard also
   lets a file hold several game trees, which the SGF kit already reads; no file read does that. Step 2 refines
   `sgfKind`: a root whose children each set up stones is a problem set.
4. **Problems with no answers:** the owner decided (2026-12-02) that a move the file has no answer for is wrong. In a
   file with no answers, every move would then be wrong. **Open question 1** below.

# A starter set (step 6)

**Decided (2026-12-02):** StoneMind ships a starter set. Of the sources read, three could be shipped:

1. **GoGameGuru's Weekly Go Problems** (420 problems, graded easy to hard, with full right and wrong lines and
   explanations by a professional, An Younggil 8 dan). Its licence lets StoneMind ship it, with credit, under its own
   licence (CC BY-NC-SA 4.0), only while StoneMind isn't used commercially. The rest of StoneMind stays MIT; the set
   is a separate part with its own licence. Its 423 SGF files come to about 497 KB.
2. **The classical collections' positions** (public domain), with answers StoneMind's makers write and check with
   the engine, under our own licence. Much more work, since none of these files has answers.
3. **A small set we write ourselves,** under our own licence: free of any licence question, but few problems.

**Proposed:** GoGameGuru's set, if StoneMind won't be sold or used commercially (Open question 2). Otherwise, a small
set of our own, growing over time.

# Questions for the owner

1. **Problems with no answers (the classical collections): Open.** Every move would be wrong under the rule decided
   for moves the file has no answer for. **Proposed:** say plainly that the file has no answers, let the player play
   freely and use Review's tools, with Next problem and progress as for any problem; checking moves with the engine is
   a later choice.
2. **The starter set: Open.** GoGameGuru's 420 problems, under CC BY-NC-SA 4.0, which StoneMind may ship only while it
   isn't used commercially? Or a set of our own? The Charter doesn't say whether StoneMind will be sold.
