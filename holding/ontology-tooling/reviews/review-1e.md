# Review: Phase 1 slice 1e

## Fragment 1e-initiative

### tenuki (Concept, direct)
- Definition: Playing elsewhere instead of answering the opponent's last move locally, leaving the local position as it is. It is a choice judged in its position: not answering is right when a play elsewhere is worth more than the local reply, and wrong when the local follow-up is the larger one.
- Band: 15k-5k; detectability: high (Measure how far the reply is from the opponent's last move and whether it changes the local position (a distant ladder breaker does not count as tenuki); whether ignoring was right needs an engine comparison of the local and distant moves.)
- Sources: https://senseis.xmp.net/?Tenuki; https://senseis.xmp.net/?Sente; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF initiative; EXPRESSES local-tenuki right
- Terms: en Tenuki; ja 手抜き (てぬき); zh 脱先/脫先 (tuō xiān); ko 손뺌
- UNSURE: The Tenuki page quotes two proverbs that favour tenuki ('if it's worth only 15 points, play tenuki'; 'when in doubt, tenuki') and itself calls both debatable, so they are not used as guidance here.
- UNSURE: The Sente page describes 'taking sente' as declining a local reply to play first elsewhere, which is the same act as tenuki; that link is proposed in `deferred` from sente.
### kikashi (Concept, pooled)
- Definition: A forcing move in sente whose exchange with the opponent's reply leaves the player with some lasting benefit, while the reply itself gains little. It is played when the benefit is needed, and the stone usually needs no follow-up and can later be given up without great loss. Whether a given move is a kikashi or a waste of potential is judged in its position, and its timing matters as much as its content.
- Band: 10k-1d; detectability: low (An engine can find a move that was answered and compare the position with and without the exchange; whether the exchange helped, and whether it was well timed, is a fine judgement that even professionals dispute.)
- Sources: https://senseis.xmp.net/?Kikashi; https://senseis.xmp.net/?KoThreat; https://senseis.xmp.net/?Timing; https://senseis.xmp.net/?Yosumiru; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF initiative; OVERLAPS_WITH yosu-miru ("A kikashi gains: the exchange leaves the player a lasting benefit. A probe asks: it is played to learn how the opponent will answer, so that the player can choose a plan, and need not gain anything by itself. One move can be both."); OVERLAPS_WITH move-order ("Kikashi is the forcing move itself and the benefit its exchange leaves; move order is the sequencing of several moves, often forcing ones, so that each gets the reply it needs."); OVERLAPS_WITH sente ("Every kikashi is sente, but a sente move is a kikashi only when the exchange does more for the player than the reply does for the opponent (Sakata, quoted on SL Kikashi). Sente is about keeping the initiative; kikashi is about the lasting effect of the exchange."); OVERLAPS_WITH ko-threat ("Both are moves the opponent is expected to answer. A kikashi is judged by the lasting benefit the exchange leaves; a ko threat is played to lift a ko ban and need not gain anything locally. Playing a kikashi before it is needed can spend a move that would have served as a ko threat.")
- Terms: en Kikashi / Forcing move; ja 利かし (きかし); ja 効かし (きかし); zh 先手利 (xiān shǒu lì)
- UNSURE: 강요 is given only on the Kikashi page (as 'gang-yo'), not on the Korean Go Terms page, and it is also the ordinary Korean word for coercion; no McCune-Reischauer form is given. The owner may prefer to leave Korean as a gap.
- UNSURE: The Chinese Go Terms page glosses 先手利 as 'forcing move' and gives no separate traditional form, so hant repeats hans.
- UNSURE: Sakata's definition (sente is a condition of kikashi) would support IS_A sente; the Kikashi page also says a kikashi is light and may not need an immediate follow-up, and mentions han-kiki (a kiki threatening only a ko), so OVERLAPS_WITH was chosen. The owner may prefer IS_A.
- UNSURE: The Kikashi page distinguishes kiki (the forcing point, with an immediate local gain) from kikashi (its timely use, with a subtler whole-board effect); this node covers kikashi only.
- UNSURE: The Kikashi page notes that strong professionals differed greatly in when they played kikashi (Sakata early, Takagawa late or never), so timing preference may also carry a style signal; no EXPRESSES edge is proposed.
### aji-keshi (Concept, pooled)
- Definition: A move that removes, without need, the latent possibilities a player holds against the opponent's position, often a forcing move played too early so that the opponent's answer repairs a defect. It is judged in its position: the same exchange can be right later, when it is needed or in the endgame, and a loss-making ko threat can be worth it when a big ko is at stake.
- Band: 5k-1d; detectability: low (Needs an engine to compare the position after the exchange with the position where the forcing move was kept, at a later point in the game where the kept possibility could have been used; the loss is often a lost ko threat or option rather than points.)
- Sources: https://senseis.xmp.net/?AjiKeshi; https://senseis.xmp.net/?Aji; https://senseis.xmp.net/?Kikashi; https://senseis.xmp.net/?KoThreat; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF initiative; FAILURE_OF kikashi; FAILURE_OF aji
- Terms: en Aji-keshi; ja 味消し (あじけし)
- UNSURE: The pages support FAILURE_OF aji as strongly as FAILURE_OF kikashi: the Aji and Aji keshi pages define aji-keshi as removing one's own aji in the opponent's position, while the Kikashi page lists aji-keshi among the downsides of misused kikashi. Both edges are given; the owner may keep only kikashi if double counting is a concern.
- UNSURE: The Aji keshi page gives Chinese 解消餘味 (jiěxiāo yúwèi) in traditional characters only; it is not on the Chinese Go Terms page and no simplified form is sourced, so Chinese is left out. Korean is marked '-' on that page.
- UNSURE: The Aji keshi page discussion records disagreement over whether such a move can be a good ko threat; the definition follows the view that a loss-making threat can be right for a large ko (Ko Threat page).
### yosu-miru (Concept, pooled)
- Definition: A probing move played to see how the opponent answers before the player commits to a plan. The opponent usually has to choose between two or three replies, such as territory on one side or the other, and the choice tells the player which line to take elsewhere.
- Band: 5k-1d; detectability: low (A probe is visible as a move the opponent answered followed by a plan that depends on the answer; that the move was played to ask is an intention and must be inferred, for example by an engine finding that the best continuation differs by reply.)
- Sources: https://senseis.xmp.net/?Yosumiru; https://senseis.xmp.net/?Timing; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF initiative
- Terms: en Probe / Probing move / Asking move; ja 様子見 (ようすみ); zh 试应手/試應手 (shì yìng shǒu); zh 问应手/問應手 (wèn yìng shǒu); ko 응수타진
- UNSURE: The Sensei's Library page named Yosumiru is titled 'Probe' and gives Japanese 様子見 (yosu-mi); the Japanese Go Terms page lists 'Yousumi/Yōsu-mi (probe)' with the same characters. Neither gives the verb form yosu-miru, so the reading is given as ようすみ.
- UNSURE: 'Asking move' is Yang Yilun's rendering of 问应手, quoted on the Probe page.
### bad-aji (Concept, pooled)
- Definition: Weaknesses left in a player's own position after a local sequence, such as cutting points, a shortage of liberties or a stone caught in a ladder that could later be broken, which the opponent can use later, often by steering a fight towards them or through a ko. Leaving some is often right, because repairing them can be too slow; it counts as an error only where a timely reinforcement or a different sequence would have been better in that position.
- Band: 5k-1d; detectability: low (Defects such as cutting points and shortages of liberties can be found on the board, but whether leaving them was a mistake needs an engine to show that the opponent could profit from them and that repairing or avoiding them was worth the move.)
- Sources: https://senseis.xmp.net/?BadAji; https://senseis.xmp.net/?Aji; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF initiative; FAILURE_OF aji
- Terms: en Bad aji; ja 味悪 (あじわる)
- UNSURE: The Bad Aji page describes bad aji as a state of a position, not a move, and says fixing it is often too slow; the error reading (judged where a better-kept option existed) is the design's and is not stated on the page.
- UNSURE: The Aji page links bad aji with bad shape and thin positions, which may make `thin` or `bad-shape` a closer parent for some evidence; not linked here.
- UNSURE: No Chinese or Korean term found on the term pages or on the Bad Aji page.
- UNSURE: The reading あじわる is inferred from the romanisation 'Ajiwaru' on the Japanese Go Terms page, which gives no kana.
### miai (Concept, pooled)
- Definition: Two options related so that when one player takes or prevents one, the other player takes the other, for example two points that each give a group its second eye, or two endgame moves of about equal size. Because the outcome is settled either way, miai points are usually left unplayed until there is a reason, and keeping them can preserve a ko threat.
- Band: 15k-5k; detectability: medium (Local search can find pairs of points where the opponent's move at one is answered at the other with about the same result; recognising strategic miai across the board is harder.)
- Sources: https://senseis.xmp.net/?Miai; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF initiative; APPLIED_IN life-and-death; APPLIED_IN endgame; OVERLAPS_WITH sabaki ("Miai is a structure of two roughly equal options, one of which is always left; sabaki is a way of handling weak stones lightly that creates such flexibility, so that its options become miai.")
- Terms: en Miai; ja 見合い (みあい); zh 见合/見合 (jiàn hé); ko 맞보기
- UNSURE: The Miai page files miai under the Endgame and Good Play paths, not Forcing and initiative; PART_OF initiative follows the design, and APPLIED_IN life-and-death and endgame follow the page's examples.
- UNSURE: The Miai page says the two options typically do not depend on which player gets which, but sometimes each player has only one of them; the definition keeps to the general case.
### initiative (existing: terms added)
- UNSURE: Sensei's Library 'Initiative' is an alias that opens the Sente page, which is cited here. The current domain definition fits that page and is left alone.
- UNSURE: Chinese 主动 (主動) zhǔdòng '(to take the) initiative' is on the Chinese Go Terms page but marked as not specific to Go, so it is left out. Japanese and Korean give initiative only as a gloss of 先手/선수, already on `sente`; no term was added.
### sente (existing: terms added)
- PROPOSED DEFINITION (not applied): Having the move, so that the player can choose where to play next. A sente move is one the opponent should answer because ignoring it would cost more than the largest play elsewhere, so its player gets the choice again; whether a move is sente can change during the game as other plays become larger or smaller. Reason: The Sente page gives several senses (a player having sente, taking sente by playing first elsewhere, a sente move, a sente position) and says a move is sente only relative to the largest play on the board. The current text covers only the move sense and says the opponent 'must' answer, which hides that relativity.
### gote (existing: terms added)
- PROPOSED DEFINITION (not applied): A move or sequence that the opponent need not answer, so that the opponent gets the free choice of the next play; also the state of having lost the initiative in this way. A gote move can still be the best move when it is worth clearly more than the sente plays available. Reason: The current text ('a move after which the opponent gets the next move') is true of every move. The Gote page defines gote as a move that need not be answered and so loses the initiative, and also uses the word for the resulting state and for positions.
- UNSURE: The Gote page gives Korean 후수 with hanja 後手; the Hangul term is already recorded, so nothing is added.
### aji (existing: terms added)
- PROPOSED DEFINITION (not applied): Latent possibilities that remain in a position because a group has a defect, such as a cutting point, a shortage of liberties or a stone that could escape if a ladder is broken, which usually cannot be used at once but may come to life later. Stones with few such defects are said to have good aji; many defects are bad aji. Reason: The Aji page warns that 'possibilities left in a position' read literally is too broad (an empty corner is not aji) and says the term is used only where existing groups have a weakness the opponent might exploit later. The current text uses that broad phrasing.
### timing (existing: terms added)
- UNSURE: The Timing page agrees with the current definition; no change proposed. It also says timing is required to play kikashi and links probing with timing.
- UNSURE: No Japanese, Chinese or Korean term for timing found on the three term pages.

## Fragment 1e-wholeboard

### big-point-vs-urgent (Concept, pooled)
- Definition: Choosing between a big point, a large move such as an empty corner, an enclosure or a side extension that either player could still take later, and an urgent point, a move that changes the stability of groups so that whoever plays there shifts the balance of the position. The proverb 'urgent points before big points' says the urgent move usually comes first, because the opponent will take it if it is left; it is a guideline, and each candidate is judged in its position.
- Band: 10k-1d; detectability: low (Telling a big point from an urgent one needs whole-board judgement of group stability; an engine can show that a stabilising move was preferred, but not reliably why.)
- Sources: https://senseis.xmp.net/?UrgentPoint; https://senseis.xmp.net/?BigPoint; https://senseis.xmp.net/?PlayUrgentMovesBeforeBigMoves; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF whole-board-strategy; APPLIED_IN fuseki; REQUIRES weak-group; OVERLAPS_WITH timing ("Timing is the general question of when any move should be played; big point versus urgent point is the specific ranking of a large move that can wait against a move that settles or unsettles groups now."); OVERLAPS_WITH vital-point ("A vital point is a specific key point of a local shape or group; an urgent point is a whole-board priority, usually an area rather than one point, in which the vital point may or may not be the best move (Sensei's Library, Urgent Point).")
- Terms: en Big point versus urgent point / Big point (the big point (large move that can wait)) / Urgent point (the urgent point (move that must be played now)); ja 大場 (おおば); ja 急場 (きゅうば); zh 大场/大場 (dà chǎng); ko 급한 곳
- UNSURE: The node names a choice between two things, so every non-English term names one side of it; each carries a sense. Making 大場 / 大场 the preferred terms rather than 急場 is my choice.
- UNSURE: zh 急所 is listed as 'urgent point' on both the Chinese term page and the Urgent Point page, but it is also the ordinary word for vital point (Japanese kyūsho); kept as non-preferred with a usage note.
- UNSURE: ko 급한 곳 ('urgent place') comes only from the Urgent Point page, not the Korean term page; no Korean term for big point exists on either page (Big Point page gives '-').
- UNSURE: Sensei's Library treats big point mainly as a fuseki concept (Big Point page) but notes it is also used for any large move later; I used APPLIED_IN fuseki, not PART_OF.
- UNSURE: REQUIRES weak-group is my reading of the Urgent Point page (urgent points affect the stability of groups); the page does not state a prerequisite.
- UNSURE: No page I read for this node names Kageyama or Kajiwara, so no book is cited.
### wall (Concept, pooled)
- Definition: A line of connected stones, often the result of a joseki such as the 3-3 invasion, that divides parts of the board and projects influence over the area it faces. Its worth depends on its defects, such as cutting points, peeps or lack of eye space, and on whether it can be used to build a framework or to attack; a wall with nothing useful to face, or one that is neglected, can itself become a weak group.
- Band: 10k-1d; detectability: low (A long connected line of stones is easy to find on the board, but whether it works as a wall, and how much it is worth, depends on its defects and on what it faces.)
- Sources: https://senseis.xmp.net/?Wall; https://senseis.xmp.net/?Thickness; https://senseis.xmp.net/?ExtensionFromAWall; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF whole-board-strategy; OVERLAPS_WITH thickness ("A wall is a shape: a line of stones dividing the board. Thickness is strength facing outward, an asset measured by how hard the stones are to attack. A wall with no defects and good eye potential is thickness; a wall with cutting points or no eyes is not, and the Japanese term page notes that kabe now often means an eyeless wall, as against atsumi with rich eye potential. Stored from thickness, which sorts first."); SUPPORTS moyo; SUPPORTS attack; SUPPORTS influence
- Terms: en Wall; ja 壁 (かべ); zh 墙/牆 (qiáng); zh 墙壁/牆壁 (qiáng bì); ko 벽
- UNSURE: zh 墙 and 墙壁 are marked on the Chinese term page as not specific to Go. I kept them because the Wall page gives exactly these two as the Chinese terms for the Go concept in its term header; the owner may prefer to drop them.
- UNSURE: ko 벽 comes only from the Wall page header; it is not on the Korean term page. No McCune-Reischauer form is given.
- UNSURE: Sensei's Library tags Wall with the keyword Shape and files it under 'All about influence'; PART_OF whole-board-strategy follows the task.
- UNSURE: The OVERLAPS_WITH to thickness is written on this node as the task asks, but 'thickness' sorts before 'wall', so the merge stores it from thickness.
- UNSURE: SUPPORTS influence, moyo and attack follow the Wall page (influence, framework, attack); the page gives no source beyond itself for these.
### play-away-from-thickness (Concept, pooled)
- Definition: The proverb that one should not play close to thick stones: not near the opponent's, where a new stone is easily attacked and does nothing to the strong group, and not near one's own, where an extra stone adds little and becomes overconcentrated. Its corollary is not to spend one's own thickness on small nearby territory but to use it for attack and influence. It is a guideline with exceptions: Sensei's Library names a large territory or the endgame as times when making territory with thickness is acceptable.
- Band: 5k-1d; detectability: low (Distance from strong stones can be measured, but whether a move near thickness was a mistake needs whole-board judgement of what the thickness was for.)
- Sources: https://senseis.xmp.net/?PlayAwayFromThickness; https://senseis.xmp.net/?DontUseThicknessToMakeTerritory; https://senseis.xmp.net/?Thickness; https://senseis.xmp.net/?DirectionOfPlay
- Links: PART_OF whole-board-strategy; REQUIRES thickness; APPLIED_IN direction-of-play; OVERLAPS_WITH overconcentration ("Overconcentration is the failure itself: too many stones for what they achieve. The proverb is a guideline that avoids one cause of it (adding stones next to one's own thickness), and it also covers staying away from the opponent's thickness, which is about the safety of the new stone rather than overconcentration.")
- Terms: en Play away from thickness / Don't use thickness to make territory
- UNSURE: No Japanese, Chinese or Korean term for this proverb on the three term pages or on the proverb's own page; the gap is left open.
- UNSURE: 'Don't use thickness to make territory' is a separate Sensei's Library page that calls itself one aspect of this proverb; I listed it as an English alternate rather than a node.
- UNSURE: APPLIED_IN direction-of-play follows the Direction of Play page, which lists this proverb among those related to direction of play.
- UNSURE: Bill Spight's note on the page gives 'Do not approach strength' as a more general form; not added as a term.
### early-three-three (Technique, direct)
- Definition: An invasion at the 3-3 point under an opponent's 4-4 stone early in the opening, aiming to live in the corner with some territory, while the defender gains outside strength or keeps the corner by another line. Sensei's Library records that before 2016 it was widely judged premature because it was thought to give the defender too much outward strength, and that after strong AI programs began playing it often it became a standard opening move at all levels, with new follow-ups replacing the old main line. Whether it is right depends on the whole board, for example on how useful the defender's resulting wall would be.
- Band: 5k-1d; detectability: high (A stone played at the 3-3 point of a corner held only by an opponent's 4-4 stone, in the opening; whether it was the right move needs an engine comparison with the alternatives.)
- Sources: https://senseis.xmp.net/?33PointInvasion; https://senseis.xmp.net/?44Point33InvasionJoseki; https://senseis.xmp.net/?Wall; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: IS_A invasion; PART_OF whole-board-strategy; APPLIED_IN fuseki; RESULTS_IN wall; EXPRESSES territory-influence left
- Terms: en Early 3-3 invasion / 3-3 point invasion; ja ダイレクト三三 (だいれくと さんさん); ja 三々 (さんさん); zh 三三 (sān sān); ko 삼삼
- UNSURE: The task's detection rule said 'a stone on the 3-3 point of an empty corner'. Both Sensei's Library pages define the invasion as a 3-3 stone under an opponent's 4-4 stone, so I changed the detection note; a 3-3 stone in a truly empty corner is an opening move, not an invasion.
- UNSURE: ja ダイレクト三三 (dairekuto sansan) is the only term on the three pages that names the invasion itself ('33 point invasion without other stones nearby, often played by AIs'), so it is preferred. 三々, 三三 and 삼삼 name the point; they are added with a sense note.
- UNSURE: Date: the 4-4 Point 3-3 Invasion Joseki page gives 'prior to 2016' and 'in 2016, the AI revolution'; the 33 Point Invasion page gives no date, only 'since the arrival of strong AI based bots'.
- UNSURE: Band 5k-1d follows the task, but the sources disagree with a narrow band: the 33 Point Invasion page is marked Beginner, and the joseki page says it is played at all levels while some teachers discourage beginners from invading at once.
- UNSURE: APPLIED_IN fuseki and RESULTS_IN wall are mine: the Wall page uses the 3-3 invasion as its example of how a wall arises, and the pages place the move in the opening.
- UNSURE: EXPRESSES territory-influence left 0.5 is the design's judgement; the joseki page says the invasion 'emphasizes territory at the expense of influence', which supports the pole.
### whole-board-strategy (existing: terms added)
- UNSURE: Added Sensei's Library Strategy and Whole Board Thinking as literature sources. The current definition fits them; left alone.
- UNSURE: zh 大局感 is glossed 'whole board thinking' on the Chinese term page, which names the way of thinking more than the domain; the Japanese 大局観 (taikyokukan) is glossed as intuitive judgement without counting and was not added. No Japanese or Korean term for 'strategy' found.
### fuseki (existing: terms added)
- UNSURE: Fuseki page agrees with the definition; all three languages already have terms. No change.
### joseki (existing: terms added)
- PROPOSED DEFINITION (not applied): Standard sequences, usually in a corner, that strong players accept as giving both sides a locally even result. Locally even does not mean right for the whole board: the choice of joseki depends on the surrounding stones, and which sequences count as joseki has changed over time, most recently through AI analysis. Reason: The Sensei's Library Joseki page stresses that a locally even result is neither optimal nor even on the whole board, that the choice must come from whole-board thinking, and that the accepted set changes (komi, professional research, AI). The current text omits this, and adding it matches design rule D32.
- UNSURE: All three languages already have terms (ko 정석 also matches the page).
### direction-of-play (existing: terms added)
- UNSURE: 方向 is the term the Direction of Play page gives for both Japanese and Chinese, but it is the everyday word for 'direction' (asterisked on the Chinese term page). Kept because the page gives it as the term; no Korean term ('-').
- UNSURE: Kajiwara's The Direction of Play is cited because the Direction of Play page names it as the book that coined the phrase; I did not read the book.
- UNSURE: The definition fits the page; left alone.
### thickness (existing: terms added)
- PROPOSED DEFINITION (not applied): Strong stones facing outward that are hard to attack and project power over the area they face; by extension, how such strength is balanced between the two players. Its value lies mainly in the fighting it makes possible, for attack and influence, rather than in the territory it can enclose nearby. Reason: The Sensei's Library Thickness page says thickness is usually thought of as strength facing outward (a living group that only makes territory is not called thick), and its second meaning is the comparison of strength across the board. The current text says 'strong, well-connected stones' without the outward direction, which would also cover an inward-facing living group. The other meanings on the page (playing style; the quality of being thick) stay with the style pole and thick-play.
- UNSURE: zh 厚 already names thick-play; the Thickness page gives 厚 as the Chinese for thickness, so it is added here with a sense. 厚势 is glossed 'influence' on both term sources and was put on influence instead.
- UNSURE: ko 세력 is glossed 'Thickness' on the Korean term page, but the Influence page gives the same word for influence; it is given on both nodes, preferred here.
- UNSURE: ja 厚さ (atsusa) and 手厚さ (te-atsusa) on the Thickness page describe a lack of defects, which is the thick-play sense; not added here.
### influence (existing: terms added)
- UNSURE: zh 厚势 is asterisked on the Chinese term page (not specific to Go) but is the first Chinese term on the Influence page; added as non-preferred beside the existing 势力.
- UNSURE: The definition matches the Influence page's impact model; left alone.
### territory (existing: terms added)
- UNSURE: Chinese: the Territory page lists 地盘, 地, 空 and 地域; the Chinese term page asterisks 地, 地盘 and 地域 as not specific to Go and lists 实地 as 'solid territory' without an asterisk. I made 实地 preferred for that reason; the owner may prefer 地盘, which the Territory page lists first.
- UNSURE: The Territory page uses 'territory' for definite, estimated and potential territory; the current definition keeps only the secured sense, which keeps it apart from moyo. Left alone.
### moyo (existing: terms added)
- UNSURE: ko 모양 already names shape; the Korean term page and the Moyo (Framework) page both give it for a moyo, so it is added here with a sense.
- UNSURE: ja 地模様 (ji-moyō, a nearly secured framework) is narrower and was not added. The definition fits the page; left alone.
### reduction (existing: terms added)
- PROPOSED DEFINITION (not applied): A high, shallow move at the edge of an opponent's framework that limits its size without trying to live inside it. It is usually less risky than an invasion, because the reducing stones can run away, but there is no sharp line between the two. Reason: The Sensei's Library Reduction page describes a reduction as high and shallow and 'often less risky' than an invasion, and says there is no hard and fast distinction between them. The current text calls the move 'safe', which overstates it.
- UNSURE: Both Chinese terms are glossed 'erasure' on the Chinese term page; 侵消 is given only in one form, so hant repeats hans.
### invasion (existing: terms added)
- UNSURE: The Invasion page names sacrifice as a third aim beside living and escaping; the current 'cause damage' is close enough. Left alone.
### positional-judgment (existing: terms added)
- UNSURE: The Positional Judgment page agrees with the definition. No Korean term on the page ('-') or the Korean term page.

## Fragment 1e-endgame

### endgame-value (Concept, direct)
- Definition: How much an endgame play is worth, found by comparing the local result when Black plays there first with the result when White does. Deiri counting, the older method, gives the whole difference (the swing); miai counting divides the swing by how many more moves the first player spent locally, giving the average gain per move. Values are quoted together with whether the play is sente or gote, because a sente and a gote play of the same swing are not equally urgent.
- Band: 10k-1d; detectability: medium (Compare engine or local-search scores of the position with each player moving first, and count the moves each side spent, to get swing and miai values.)
- Rules note: Sensei's Library (Deiri Counting) notes that under area scoring values can differ by about a point from territory scoring, because a played stone counts, and that seki and ko can add other differences depending on the rule set.
- Sources: https://senseis.xmp.net/?DeiriCounting; https://senseis.xmp.net/?MiaiCounting; https://senseis.xmp.net/?ValueOfAMove; https://senseis.xmp.net/?BasicEndgameTheory; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF endgame; REQUIRES counting; REQUIRES sente; REQUIRES gote; OVERLAPS_WITH endgame-order ("Endgame value is the size of one local play; endgame order is the whole-board choice of which play to make next. Values are the main input to the order, but the order also depends on sente, follow-ups and getting the last play at each size (tedomari)."); OVERLAPS_WITH counting ("Counting covers estimating the whole score and scoring the finished game as well as sizing moves; endgame value is only the local size of a play, computed by comparing each player moving first.")
- Terms: en Endgame value / Move value / Swing value / Miai value; ja 出入り (でいり); ja 出入り計算 (でいり けいさん); ja 見合い計算 (みあい けいさん)
- UNSURE: 出入り is glossed by the Japanese terms page as a numerical evaluation of a play in points, but Sensei's Library uses deiri for the swing convention specifically; it may be too narrow as the preferred Japanese name for the general value.
- UNSURE: 'Swing value' and 'Miai value' name the two conventions, not the general idea; they are listed as search aliases.
- UNSURE: No Chinese or Korean term for the value of a move was found on the term pages (the Deiri and Miai counting pages give none either).
- UNSURE: The Deiri Counting page says area-scoring miai values are generally one point greater, then says only one-sided sente gains the extra point; I kept the rules note general.
### reverse-sente (Concept, direct)
- Definition: A play that ends in gote but takes away a move that would have been sente for the opponent. Because it saves the opponent's sente gain, its miai value equals the full swing, so it is worth about twice a gote play of the same swing; the side that holds the sente can usually play it first, so a reverse sente is played less often than its size suggests.
- Band: 5k-1d; detectability: medium (Classify the local position by whether each side's first move keeps sente (from engine replies or local search); a gote move that removes the opponent's sente sequence is an instance.)
- Sources: https://senseis.xmp.net/?ReverseSente; https://senseis.xmp.net/?BasicEndgameTheory; https://senseis.xmp.net/?MiaiCounting; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF endgame; REQUIRES sente; REQUIRES gote; REQUIRES endgame-value
- Terms: en Reverse sente; ja 逆先手 (ぎゃく せんて); ja 逆ヨセ (ぎゃく よせ); zh 逆先手 (nì xiān shǒu); zh 逆先 (nì xiān); zh 逆官子 (nì guān zǐ)
- UNSURE: Korean: the Reverse Sente page gives only romanisations (yeokseonsu, yeokkkeunnaegi) with no Hangul, and the Korean terms page has no entry, so no Korean term is given.
- UNSURE: Sensei's Library marks the Reverse Sente page 'Beginner'; the 5k-1d band is for using it correctly in play, which the pages do not state.
### double-sente (Concept, direct)
- Definition: A play that is sente for whichever player makes it, so the first to play there gains points and keeps the initiative; in miai counting its value is unbounded, and it is normally played as soon as it appears. Whether a position is double sente depends on the rest of the board: it holds only while each side's reply is bigger than any other play available.
- Band: 5k-1d; detectability: medium (Check with the engine that each side's first move here would be answered locally given the other plays on the board; both being answered makes it double sente.)
- Sources: https://senseis.xmp.net/?DoubleSente; https://senseis.xmp.net/?DoubleSenteIsRelative; https://senseis.xmp.net/?BasicEndgameTheory; https://senseis.xmp.net/?DeiriCounting; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF endgame; REQUIRES sente; REQUIRES endgame-value
- Terms: en Double sente / Sente-sente; ja 両先手 (りょう せんて); zh 双先/雙先 (shuāngxiān)
- UNSURE: The Chinese 双先 is not on the Chinese terms page; it comes from the Sente Sente page, which gives only the simplified form. Per the brief the traditional is set to the same string, but the traditional form would normally be 雙先: the owner should check or drop it.
- UNSURE: Sensei's Library's Endgame index lists 'Sente-sente' as an outdated concept, and the Reverse Sente page says professionals have long found double sente problematic; the node is kept because the traditional four-way classification still uses it.
- UNSURE: No Korean term found.
### dame (Concept, direct)
- Definition: An empty point between the two sides that is not, and cannot become, territory for either player, so playing it gains nothing under territory scoring. Such points are normally filled last, in turn; filling one can force a protecting move inside one's own territory. In the opening the word is also used for an area of no interest to either side.
- Band: 20k-10k; detectability: high (At the end of the game, empty points not enclosed by live stones of one colour (or with ownership near zero in engine estimates) are dame.)
- Rules note: Under territory scoring filling a dame earns nothing; under area scoring the filled point counts for the player who fills it. Sensei's Library notes the Japanese rules define dame as an open point not surrounded by live stones of only one colour, and that those rules can make filling dame necessary in practice.
- Sources: https://senseis.xmp.net/?Dame; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF endgame; REQUIRES territory
- Terms: en Dame / Neutral point; ja 駄目 (だめ); ja ダメ (だめ); zh 单官/單官 (dān guān); ko 공배
- UNSURE: Japanese 駄目/ダメ also means a liberty, and in everyday Japanese 'no good'; the liberty sense is added to the existing `liberties` node with a sense note. Sensei's Library says the liberty sense is uncommon in English, so the English term is not added there.
- UNSURE: The Dame page uses 'dame' for neutral points in all phases; the definition centres on the endgame meaning, which the page calls the main one.
### monkey-jump (Technique, direct)
- Definition: A slide from one's own second-line stone to the first line with a large knight's move, running under the opponent's stones to cut into their edge territory; a smaller version uses an ordinary knight's move. Its value and whether it keeps sente depend on the position, and so does the right answer to it.
- Band: 12k-5k; detectability: high (A first-line move a large knight's move (or knight's move) from one's own second-line stone, into an area bordered by opponent stones, can be matched geometrically.)
- Sources: https://senseis.xmp.net/?MonkeyJump; https://senseis.xmp.net/?EndgameTesuji; https://senseis.xmp.net/?Endgame; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A endgame-tesuji; PART_OF endgame; OVERLAPS_WITH watari ("A monkey jump is a first-line slide whose main aim is to reduce the opponent's edge territory; it can also link two second-line stones, and then it works as a watari. Watari is any connection underneath the opponent's stones, on the first three lines.")
- Terms: en Monkey jump; ja サルスベリ (さるすべり); ja 猿滑り (さるすべり); ja 大ザル (おおざる); ja 小ザル (こざる); zh 伸腿 (shēn tuǐ); zh 大伸腿 (dà shēn tuǐ); zh 小伸腿 (xiǎo shēn tuǐ)
- UNSURE: Not linked IS_A reduce-eye-space: the sources describe it as reducing the opponent's (potential) territory, not eye space.
- UNSURE: Korean 비마 comes from the Monkey Jump page only (not on the Korean terms page) and no McCune-Reischauer form is given; I could not confirm whether it names the monkey jump specifically or any large knight's move on the edge.
- UNSURE: The Monkey Jump page also lists Chinese 大飛 ('large fly') and Japanese 大猿; 大飛 looks like the general large knight's move, so it is left out. 大猿 is covered by 大ザル from the terms page.
- UNSURE: The literalMeaning 'monkey slide' is my reading of 猿滑り; the page has an etymology sub-page I did not fetch.
- UNSURE: There is no move-form node for the large knight's move; the small knight's move version could USE `knights-move`, but the default (large) form cannot, so no USES edge is given.
- UNSURE: Values differ by convention: the 8-9 point proverb is a traditional sente value, while the Value of a Monkey Jump analysis (linked, not fetched) gives about four to six.
### hane-connect (Technique, direct)
- Definition: The endgame sequence of a hane along the edge, most often on the first line, followed by connecting behind the hane stone, which pushes the boundary into the opponent's side. It can also be played on the second line; whether it is sente or gote, and how much it gains, depends on the position.
- Band: -; detectability: high (A hane on the first or second line followed by the same player connecting at the cutting point behind it can be matched from the move sequence.)
- Sources: https://senseis.xmp.net/?Hanetsugi; https://senseis.xmp.net/?Endgame; https://senseis.xmp.net/?MiaiCounting; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF endgame; USES hane
- Terms: en Hane-connect / Hane and connect; ja ハネツギ (はねつぎ)
- UNSURE: Not linked IS_A endgame-tesuji: Sensei's Library calls the hane-connect a typical endgame move and lists it under endgame techniques, not on the Endgame tesuji page; it is an ordinary play, not a tesuji. PART_OF endgame is the only parent. The owner may still want the IS_A.
- UNSURE: The sources do not restrict the hane-connect to the first line (the Hane tsugi page shows a second-line version), so the id 'hane-connect' is narrower than the named technique; the owner may want to rename it.
- UNSURE: No Chinese or Korean term for the hane-connect was found on the term pages.
- UNSURE: No band: the Hane tsugi page is marked 'Introductory', but nothing supports a playing-strength band.
### endgame-tesuji (Technique, pooled)
- Definition: The family of skilful endgame moves that gain more locally than the obvious move, or keep sente where the obvious move ends in gote. Sensei's Library counts any skilful endgame play as a tesuji; the monkey jump is one example.
- Sources: https://senseis.xmp.net/?EndgameTesuji; https://senseis.xmp.net/?Endgame
- Links: IS_A tesuji; PART_OF endgame
- Terms: en Endgame tesuji
- UNSURE: No source names the family in Japanese, Chinese or Korean (the Japanese terms page names single endgame tesuji such as 兼ね継ぎ, not the family).
### endgame (existing: terms added)
- UNSURE: The Endgame page notes that 寄せ properly means drawing territory together and that the Japanese word for the endgame phase is 終盤 (shūban); the owner may want 終盤 as the preferred Japanese term for this domain instead of 寄せ.
- UNSURE: The Endgame page gives a Korean 'jongban' with no Hangul, and the Korean terms page has no entry for it, so no Korean term is added.
- UNSURE: The Endgame page and Ogawa/Davies agree with the current definition; no change proposed.
### endgame-order (existing: terms added)
- PROPOSED DEFINITION (not applied): Choosing which endgame play to make next across the board: as a rule the play with the largest miai value, which puts double sente first and treats sente and reverse sente as worth about twice a gote play of the same swing, while watching for exceptions where getting the last play at a given size matters more. Reason: Basic endgame theory and Miai counting give the ordering rules (double sente, sente and reverse sente, gote; play by miai value), and Tedomari gives the exception; the current text ('biggest and most urgent first') does not say how size and urgency are measured.
- UNSURE: Sensei's Library has no page named Endgame Order (404); the literature sources are the pages that discuss move order.
### yose (existing: terms added)
- PROPOSED DEFINITION (not applied): Boundary plays that enlarge one's own fairly settled territory or shrink the opponent's. They are usually smaller than opening and middle-game plays, so most are played in the endgame, but a large one can arise earlier; the word is also used loosely for the endgame itself. Reason: The Yose page defines yose as the boundary plays themselves and says they may occur at any stage, even the opening; the current definition makes yose the act of optimising plays at the end of the game, which describes endgame order more than yose.
- UNSURE: The Yose page gives Chinese 收官, which the Endgame page notes is a verb for playing the endgame; it is not added.
### counting (existing: terms added)
- UNSURE: The Counting page lists four senses (estimating the score, calculating the local count for the endgame, forms of scoring, determining the final score). The current definition covers the first two, which fit this node's place under positional judgment and endgame; no change proposed.
- UNSURE: Chinese 计算 (計算) is on the Counting page but the Chinese terms page marks it as a general word (to count, calculate, read), so it is not added.
### liberties (existing: terms added)
- UNSURE: The Japanese terms page and the Dame page give 駄目/ダメ for both a liberty and a neutral point; the compounds ダメ詰まり, 外ダメ and 内ダメ already in the ontology use the liberty sense.

## Fragment 1e-principles

### principles (existing: terms added)
- PROPOSED DEFINITION (not applied): General ideas that guide the choice of move in every area of play rather than belonging to one technique, such as efficiency, flexibility and timing. A principle is a guide, not a rule: whether it applies is judged in the position, and two principles can pull in different directions. Reason: The SL Principles path page lists efficiency and flexibility (with liberties, two eyes, connection and development) but not balance, so 'balance' is a weak lead example. The SL Go Proverbs page says general guidance must always be checked against the situation and that proverbs sometimes contradict each other; the current text does not say this.
- UNSURE: The SL Principles page is a bare path page (a list of links); it supports the grouping but gives no definition of its own.
- UNSURE: SL files liberties, two eyes and connection under 'principles'; the ontology files them under fundamentals. The owner may want to note this, not move them.
- UNSURE: PrinciplesOfGo returns 404 and is not cited. FundamentalPrinciplesOfGo is a book review page (Yang Yilun, about direction of play), not a page on principles in general; not cited.
- UNSURE: No Japanese or Korean term found. Chinese 原则 (原則) yuán zé is on the Chinese terms page but marked not specific to Go and no Go page gives it as the name of this area; left out.
### efficiency (existing: terms added)
- PROPOSED DEFINITION (not applied): How much a move, a sequence or a set of stones achieves toward its aim (life, territory, influence) for the number of moves spent. A locally efficient sequence still has to be weighed against the whole board, where another move may be more urgent. Reason: The SL Efficiency page defines efficiency relative to what the player is trying to achieve and gives life, territory and influence as aims; it also warns that a locally efficient play is not necessarily the most urgent one. The current text ('the most from each stone with the least waste') leaves out the aim and the whole-board check.
- UNSURE: The Japanese terms 能率 and 効率 and Korean 효율 come only from the CJK header of the SL Efficiency page; the Japanese and Korean term pages do not list them. 能率 is given first there, so it is marked preferred.
- UNSURE: 效率 is marked on the Chinese terms page as not specific to Go; it is kept because the SL Efficiency page gives it as the Chinese term for this Go idea.
- UNSURE: The Japanese terms page has the idiom 石が張る (ishi ga haru, stones work efficiently); left out because it is a verb phrase.
- UNSURE: Korean romanisation 'hyoyul' on the Efficiency page is not marked as McCune-Reischauer, so no mr is given.
- UNSURE: Tewari (cited) is a method for judging efficiency after the fact; it could become its own Technique node later.
### balance (existing: terms added)
- PROPOSED DEFINITION (not applied): Keeping opposing aims in proportion: across the whole board, territory against power and one's own share against the opponent's; locally, fast moves against solid ones, high against low, near against far. It is a judgement about the mix of moves over the game, not a property of a single move. Reason: The SL Balance page names two Go senses (balance of the whole position, such as balance of territory and of power, and local balance between fast/solid, high/low, near/far). The current text covers only part of the first sense and adds thickness and risk, which the page does not mention.
- UNSURE: The SL Balance page is short: a list of senses and opposing pairs with no worked examples. It sits under the 'Harmony' path, itself under 'Philosophy and Go', so SL treats balance more as a strategic attitude than as a defined technical term.
- UNSURE: The page also lists 'mental balance' (the player's state of mind); that sense is left out of the proposed definition.
- UNSURE: The local pairs (fast/solid, high/low) closely match the style dimensions solidity-speed and territory-influence; balance may be better described as the middle of those dimensions than as a separate skill.
- UNSURE: No Japanese or Korean term: the SL Balance page shows '-' for both. 平衡 is marked on the Chinese terms page as not specific to Go; kept because the SL Balance page gives it as the Chinese term.
- UNSURE: BalanceOfTerritoryAndInfluence and TerritoryAndInfluence return 404 and are not cited. The Harmony page was read but is only a list of links, so it is not cited.
### flexibility (existing: terms added)
- PROPOSED DEFINITION (not applied): Keeping options open, so that a stone or group has more than one good way to continue and can adapt to where the opponent plays. It is worth keeping while the position is unclear; once a line clearly favours you, settling the shape can be better than leaving options. It is closely tied to light play and to miai. Reason: The SL Flexibility page states the idea as a pair: keep options open while it is unclear who is favoured, and settle the shape when the position favours you; a comment there also notes that the side with the advantage may want to reduce the opponent's options. It links flexibility to lightness and miai strategy. The current text gives only the first half, and its link to aji is not made on the Flexibility, Aji or Light pages I read.
- UNSURE: The SL Flexibility page is mostly signed comments; one contributor calls flexibility 'an elusive concept'. The 'principle of flexibility' section is from one user's notes (DieterVerhofstadt/IdeasOnGoTheory).
- UNSURE: 柔軟性 comes only from the CJK header of the SL Flexibility page, not the Japanese terms page. The page also gives 応変 (ouhen); left out because it reads as 'adapting to circumstances' rather than a noun for flexibility.
- UNSURE: The SL Flexibility page also gives Chinese 灵活 (ling2 huo2); left out because it is not on the Chinese terms page and is an adjective. 弹性 is marked not specific to Go on the Chinese terms page.
- UNSURE: No Korean term: the SL Flexibility page shows '-'.
- UNSURE: The existing edge aji SUPPORTS flexibility is not stated on the Aji page I read (it defines aji as latent possibilities left in a position); the link is plausible but is the project's own inference.
- UNSURE: The SL Shape page lists flexibility as a characteristic of good shape and notes that reducing the opponent's flexibility can also be good shape; this supports the existing edge good-shape SUPPORTS flexibility.
### timing (existing: terms added)
- UNSURE: The current definition fits the SL Timing page's 'strategic timing' section (play what is required now, premature play, probing for commitment, reverse sente, kikashi). No change proposed.
- UNSURE: The SL Timing page also has a 'tactical timing' section that is about which of two ataris to play first, that is, move order. The existing OVERLAPS_WITH note with move-order says timing is not about sequencing a known set of moves; SL uses 'timing' for both. The note may need softening.
- UNSURE: The SL Timing page itself says a concise summary of timing is hard to find; it has no CJK header, and no Japanese, Chinese or Korean term for timing was found on the three term pages (the 'timing' hits there are about time controls).

## Fragment 1e-cleanup

### capturing (existing: terms added)
- UNSURE: Source added: the slice 1a research read this index page and the definition agrees with it.
### connection-and-cutting (existing: terms added)
- UNSURE: Sources added: the slice 1a research read these two index pages (Sensei's Library splits the ground into connecting and cutting techniques); the definition covers both.
- Deferred link now applied: RESULTS_IN double-threat -> miai
- Deferred link now applied: OVERLAPS_WITH kikashi -> move-order
- Deferred link now applied: OVERLAPS_WITH live-or-connect -> miai
- Deferred link now applied: OVERLAPS_WITH gain-tempo-to-live -> kikashi
- Deferred link now applied: OVERLAPS_WITH live-or-connect -> miai
- Deferred link now applied: OVERLAPS_WITH gain-tempo-to-live -> kikashi
- Deferred link now applied: OVERLAPS_WITH sente -> tenuki
