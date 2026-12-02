# @stonemind/sgf

The SGF kit: reading and writing SGF (FF[4]) game trees without losing anything, the values in them, and a file's game
info. It doesn't play moves: the goban and history kits do (`docs/StoneMind-App-Build-Plan-M2.md`, Step 2).

## What it has

- **`parseSgf(text)`** reads every game tree in a file as plain JSON data: nodes with their properties in file order,
  and each node's children (one continues the line; more are variations).
  - **Values are kept as the file writes them,** escapes in place, so nothing is lost. Unknown properties are kept,
    as FF[4] asks.
  - **Long games:** the reader doesn't recurse, so they're fine even when written as deeply nested variations, as OGS
    writes every game.
  - **Errors:** grammar errors are an `SgfError` with the line and column.
  - **Tolerances:** it accepts what real files do that FF[4] doesn't allow only where a sample file needs it, with a
    warning each time:
    - lowercase letters in a property's name, read as FF[3] reads them (IGS's `CoPyright[]` is `CP`; `igs.sgf`);
    - a property given twice in one node, with both kept (Fox's two `AP[]`; `fox-1.sgf`, `fox-2.sgf`).
- **`parseRootNode(text)`** reads only the first root node, so it works on the first part of a large file.
- **`writeSgf(trees)`** writes them back. Only the layout changes: one node per line, and a game tree opens only where
  variations start. It refuses a value that isn't escaped.
- **`decodeSgf(bytes)`** gives the text in the character set `CA[]` names.
  - Without `CA[]`, FF[4]'s default is ISO-8859-1, but Fox writes UTF-8 without one (`fox-1.sgf`). So a file without
    `CA[]` is read as UTF-8 when its bytes are UTF-8, with a warning, and as ISO-8859-1 otherwise.
- **Values by type** (`values.ts`):
  - Text and SimpleText, with FF[4]'s escapes and soft and hard line breaks;
  - Compose (`LB[dc:1]`);
  - Number and Real;
  - points, moves and passes (`B[]`, and FF[3]'s `tt` up to 19×19);
  - point lists with compressed rectangles (`AB[do:gq]`);
  - board size;
  - encoders for new values.
- **`gameInfo(node)`** gives PB, BR, PW, WR, RE, DT, TM, OT, RU, KM, HA, EV and PC as plain values:
  - text decoded and trimmed, an empty value left out;
  - RE read in FF[4]'s forms;
  - `RU[]` mapped by the rules kit, with the file's source;
  - values that aren't of their type listed as `unreadable`.
  Pass the root node, or in a merged collection the node that holds a game's info.
- **`sgfKind(root)`:** game or problem, by the Files app's rule (OPEN-QUESTIONS 20 and 58), read from the root node:
  players or a result make a game; otherwise setup stones make a problem; otherwise a root each of whose children sets
  up stones is a set of problems (the classical collections). That last case needs the root's children, so a root
  read alone (`parseRootNode`) can't show it. Files uses it.
- **`readProblems(trees)`** reads every problem in a file (Milestone 6, step 2; OPEN-QUESTIONS 58), as plain JSON:
  - **where each is:** a game tree whose root sets up stones is one problem; a root each of whose children sets up
    stones (`isProblemSet`) holds one in each child;
  - **its position:** the board size and the stones set up, from its node and the nodes above it;
  - **who plays:** `PL`, else the colour of the first move in its answers, else the comment ("Black to live");
  - **its goal:** its comment;
  - **how the file marks its answers,** worked out from the comments (`docs/reports/problem-sources.md`): the word
    `RIGHT` (goproblems.com, taken out of the comments with `NOTTHIS` and `FORCE`), a comment starting "Correct"
    (GoGameGuru), no answers at all, or moves with neither mark, which can't be read; with a sentence saying which;
  - **the answer tree,** mirroring the SGF nodes below the problem's: each node's move and comment, whether it's on a
    line to a right answer (`right`, `wrong`, or `unknown` when the answers can't be read), and whether it solves the
    problem. Any line not reaching a right answer is wrong, whoever moves last.

## How it's checked

`npm run check`: typecheck, build, then `node --test` on `dist/` (45 tests, about 1.6 s with the build).

- **The sample files** (`test/fixtures/`; their sources are in its README): the FF[4] specification's example, and
  public files from OGS, KGS, Fox and IGS.
  - Each one is read, written back and read again, and gives the same trees.
  - Game info is checked as the files hold it.
  - Each tolerance is tested with the file that needed it.
- **Problems** (`problem.test.mjs`): problems written for the tests, one in each convention, a set in one file, and a
  20,000-move answer line. No source's file is copied.
- **The tests can fail:** six deliberate breaks of the built kit were each caught (names, the writer's values, soft line
  breaks, character sets, komi, the grammar), and seven of the problem reader (`RIGHT` not read, "Incorrect" read as
  right, a right line's earlier moves not marked right, markers left in comments, sets not found, the first move
  ignored, every stone black).
- **Speed:** on a 5 MB collection of the samples (2596 game trees), reading takes about 230 ms and writing about 115 ms.
  Most of the reading time is garbage collection from building the nodes. A single game's file takes well under a
  millisecond.

## Depends on

`@stonemind/rules` (mapping `RU[]`). No outside packages.

## Used by

`apps/web`: Files tells a game from a problem with `parseRootNode` and `sgfKind`, and reads its information; Problems
reads a set's problems with `readProblems`; a game
against an engine is written with `writeSgf`. `@stonemind/goban`'s golden capture
script reads the sample files with it (a dev dependency). `@stonemind/history` reads a record's line with it
(`readSgfLine`). `@stonemind/session` holds its game tree, edits its values and saves it as SGF text.
`@stonemind/problems-gogameguru`'s test reads every problem of the starter set with it (a dev dependency).
