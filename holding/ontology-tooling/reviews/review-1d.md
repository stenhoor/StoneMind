# Review: Phase 1 slice 1d

## Fragment 1d-shape-concepts

### shape-point (Concept, direct)
- Definition: The point that completes good shape for one side and often spoils it for the other, so both players would like to occupy it. The name is mostly used for taking the opponent's shape point, often with a forcing move; taking one's own is usually called making good shape. Taking it is right only where it gains more than the other moves available in that position.
- Band: 15k-8k; detectability: medium (Points that complete or deny a known shape can be found by board rules; whether taking one was the right move needs an engine comparison with the alternatives.)
- Sources: https://senseis.xmp.net/?ShapePoint; https://senseis.xmp.net/?GoodShape; https://senseis.xmp.net/?Shape; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; IS_A vital-point; REQUIRES good-shape
- Terms: en Shape point
- UNSURE: IS_A vital-point: the Shape point page says 'vital point' is the more common term and also covers the life-and-death sense (nakade), which supports shape point as the shape sense of vital point; the page does not state the kind-of relation outright.
- UNSURE: No Japanese, Chinese or Korean term for 'shape point' on the Shape point page or the three term pages. 急所 (kyūsho) and 要点 (yào diǎn) are listed as 'vital point' and already name vital-point, so they are not repeated here.
- UNSURE: Sensei's Library files the page under the Shape Collection path, consistent with PART_OF shape.
- UNSURE: Band 15k-8k is the task's figure; the page gives no difficulty level.
### honte (Concept, pooled)
- Definition: The proper move: a solid play that removes weaknesses, keeps a follow-up threat and leaves the area needing no further move for a long time. It can look slow when played, and its value often shows only later; in another position a faster move is the proper one. Its opposite is usote, a move that looks adequate but has a flaw the opponent can punish.
- Band: 10k-1d; detectability: low (No board rule finds it; it would need an engine to show that a solid move was the best one where faster moves were available.)
- Sources: https://senseis.xmp.net/?Honte; https://senseis.xmp.net/?Usote; https://senseis.xmp.net/?Fast; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; EXPRESSES solidity-speed left; OVERLAPS_WITH thick-play ("Honte is a judgement that a move was the proper one in its position; thick play is the quality of making stones strong with no weak points. A honte usually makes the position thick, but a thick move is not honte where a faster move was proper.")
- Terms: en Honte / Proper move; ja 本手 (ほんて); zh 本手 (běn shǒu); zh 正着/正著 (zhèng zhāo); ko 정수
- UNSURE: Sensei's Library files Honte under the Good Play path, not under Shape; PART_OF shape follows the ontology design.
- UNSURE: The Honte page also names zokushu as an opposite; zokushu is not a node and is not mentioned in the definition.
- UNSURE: The EXPRESSES solidity-speed (left, 0.7) link is the design's judgement; the Fast page supports the association of honte with unhurried, solid play.
- UNSURE: Korean 정수 (正手) comes only from the Honte page; the Korean term page does not list it, and the page gives no McCune-Reischauer form.
- UNSURE: 正着 (zhèng zhāo) is glossed 'proper move' on the Chinese term page; it may be a general word for a correct move rather than a synonym of 本手.
- UNSURE: The Honte page names Kageyama's 'Lessons in the Fundamentals of Go' as translating honte as 'the proper move'; the book is not cited because no locator was available.
### light-play (Concept, pooled)
- Definition: Playing stones so that parts of them can be given up, or left alone for a while, without much loss, which makes them hard to attack: wherever the opponent presses, one part is let go and the rest gains strength. Lightness is a deliberate choice, judged in its position by whether what is given up costs less than the shape or tempo it keeps.
- Band: 10k-1d; detectability: medium (Abandoning stones without a loss in score, measured by an engine, is visible; telling a planned light treatment from a lost group needs the moves around it.)
- Sources: https://senseis.xmp.net/?Light; https://senseis.xmp.net/?ThinVsLight; https://senseis.xmp.net/?Sabaki; https://senseis.xmp.net/?Heavy; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; USES sacrifice; EXPRESSES save-trade right; OVERLAPS_WITH sabaki ("Sabaki is the whole treatment of a group under attack, which may end in life, a ko, a trade or an escape; lightness is the quality of the stones, being cheap to give up, that makes such a treatment possible. Light play also occurs where no group is under attack."); CONTRASTS_WITH thin ("Light is a chosen quality (stones that can be given up); thin is a defect (weak points in stones that cannot be given up).")
- Terms: en Light play / Lightness; ja 軽い (かるい); ja 軽手 (けいしゅ); zh 轻/輕 (qīng); ko 가벼움
- UNSURE: Chinese 轻 (qīng) is marked on the Chinese term page as not specific to Go; it is kept because the Light page gives it as the Go term. The Light page's 轻棋 is left out: its pinyin 'qīng qī' looks wrong and the term page does not list it.
- UNSURE: Korean 가벼움 ('lightness') appears only on the Light page; it is an everyday word and the Korean term page does not list it.
- UNSURE: Sensei's Library files Light under Aspects of Sacrifice and Good Play, not under Shape; PART_OF shape follows the design. The USES sacrifice link follows that path.
- UNSURE: 軽手 (keishu, 'light move') is a second Japanese term from the term page; it names a move rather than the quality.
### heavy (Concept, pooled)
- Definition: A failure of light play: stones that have become too important to give up but need so much defence that saving them costs a lot, so the opponent attacks them for profit and the player is dragged along. It is judged in its position, where a lighter move, or giving up some stones earlier, was available and better.
- Band: 10k-1d; detectability: low (Needs a judgement that a group was weak, too valuable to abandon and costly to defend, against an engine line that treated the stones lightly; no board rule finds it.)
- Sources: https://senseis.xmp.net/?Heavy; https://senseis.xmp.net/?HeavyExamples; https://senseis.xmp.net/?HeavyVersusOverconcentrated; https://senseis.xmp.net/?ThinVsLight; https://senseis.xmp.net/?Thick; https://senseis.xmp.net/?Light; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; FAILURE_OF light-play; CONTRASTS_WITH light-play; OVERLAPS_WITH overconcentration ("Overconcentration is strong stones whose functions overlap, a waste of efficiency; heaviness is a weak group too important to abandon that keeps demanding defence. Both come from playing too solidly, but overconcentrated stones are safe and heavy ones are not.")
- Terms: en Heavy / Heaviness; ja 重い (おもい); zh 笨重 (bèn zhòng)
- UNSURE: Chinese 笨重 (bèn zhòng) is marked on the Chinese term page as not specific to Go; it is kept because the Heavy page gives it as the Go term. The term page gives no separate traditional form, so hant repeats hans.
- UNSURE: No Korean term: the Heavy page shows '-' and the Korean term page has none.
- UNSURE: Sensei's Library files Heavy under the Mistake path, not under Shape; PART_OF shape follows the design.
- UNSURE: The Heavy page defines heaviness for a group; the node also covers single heavy moves (Heavy Examples quotes 'the osae is really heavy').
### thick-play (Concept, pooled)
- Definition: Playing so that one's stones become strong, well connected and free of weak points, needing no further defence and able to exert power on the area around them. It is judged in its position: a thick move is right where the strength it adds is worth more than a faster move would gain.
- Band: 10k-1d; detectability: low (Removing cutting points and adding eye potential can be measured on the board, but whether the move was thick rather than slow or heavy needs an engine comparison.)
- Sources: https://senseis.xmp.net/?Thick; https://senseis.xmp.net/?Thickness%2FAtsui; https://senseis.xmp.net/?Thickness; https://senseis.xmp.net/?Solid; https://senseis.xmp.net/?Slow; https://senseis.xmp.net/?Fast; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; CONTRASTS_WITH thin; OVERLAPS_WITH thickness ("`thickness` (atsumi) is the whole-board asset of strong stones, used for attack and influence; `thick-play` (atsui) is the quality of a move or shape that makes stones strong and leaves no weak points. Thick play creates thickness, but the move is judged locally and the asset across the board.")
- Terms: en Thick play / Thick; ja 厚い (あつい); zh 厚 (hòu); zh 厚实/厚實 (hòu shí)
- UNSURE: The Japanese term page gives atsui a second sense (a small advantage in the endgame), and Thickness/Atsui lists a third (a safe lead in territory); only the shape sense is meant here.
- UNSURE: Chinese 厚 and 厚实 are marked on the Chinese term page as not specific to Go; they are kept because the Thick page gives them as the Go terms. The Thickness page also gives 厚 for thickness, so the term may need a sense note if it is later added there.
- UNSURE: No Korean term: the Thick page shows '-'; Thickness/Atsui gives 세력 (seryeok), but that names influence/thickness, not the move quality.
- UNSURE: Sensei's Library files Thick under the Good Play path, not under Shape; PART_OF shape follows the design.
- UNSURE: No EXPRESSES link was added; the Fast page associates thick moves with slow ones, which might suggest a solidity-speed link the owner may want.
### thin (Concept, pooled)
- Definition: A failure of thick play: stones left with more weak points, such as cutting points, than they can defend, even before any part has become a weak group. It is judged in its position, where a thicker move was available and the defects cost more than the speed gained. Unlike light stones, thin stones cannot be given up cheaply when the opponent cuts.
- Band: 10k-1d; detectability: low (Cutting points and weak links can be counted on the board, but whether leaving them was a mistake needs an engine comparison with a thicker move.)
- Sources: https://senseis.xmp.net/?Thin; https://senseis.xmp.net/?ThinVsLight; https://senseis.xmp.net/?Thick; https://senseis.xmp.net/?Overconcentration; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; FAILURE_OF thick-play
- Terms: en Thin / Thinness; ja 薄い (うすい); ja 薄み (うすみ); zh 薄 (báo)
- UNSURE: Chinese 薄 (báo) is marked on the Chinese term page as not specific to Go; it is kept because the Thin page gives it as the Go term.
- UNSURE: No Korean term: the Thin page shows '-' and the Korean term page has none.
- UNSURE: Sensei's Library files Thin under the Mistake path, not under Shape; PART_OF shape follows the design.
- UNSURE: The Fast page says fast moves may be thin, so a thin move can be a reasonable trade for speed; the definition makes thin an error only where the defects cost more than the speed gained, which is the project's framing (D32), not a source's.
### connection-shape (Concept, direct)
- Definition: Choosing how to connect or link one's stones in the position: a solid connection, a hanging connection (tiger's mouth), a bamboo joint, a diagonal move or a looser link. The forms differ in the weaknesses, forcing moves and room for development they leave, so the right choice depends on the stones nearby; the named shapes are the forms, and this is the skill of choosing among them.
- Band: 25k-10k; detectability: medium (Connecting moves are found by board rules (a move that removes or covers a cutting point); whether the chosen form was right needs an engine comparison with the other ways to connect.)
- Sources: https://senseis.xmp.net/?ShapesAndConnections; https://senseis.xmp.net/?Connection; https://senseis.xmp.net/?ConnectingTechniques; https://senseis.xmp.net/?HangingConnection; https://senseis.xmp.net/?SolidConnection; https://senseis.xmp.net/?BambooJoint; https://senseis.xmp.net/?TigersMouth; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF shape; REQUIRES connectivity; APPLIED_IN connection-and-cutting; SERVES connect
- Terms: en Connection shape
- UNSURE: No page treats the choice of connection as a named skill. The node rests on Shapes and Connections (which says keeping stones connected as solidly as needed with as few stones as possible must be learned), the Connection page and the Hanging and Solid connection pages, which compare the two forms in their positions.
- UNSURE: 'Connection shape' is a StoneMind name, not an established English Go term.
- UNSURE: No Japanese, Chinese or Korean term names this skill. ツギ/継ぎ (tsugi), 连接 (lián jiē) and 연결 (yeongyeol) name the act of connecting and already denote the goal or concept nodes, so they are not repeated here.
- UNSURE: Sensei's Library files the connection pages under Connecting techniques (tactics) as well as Shape; the APPLIED_IN connection-and-cutting link reflects that.

## Fragment 1d-shape-patterns

### empty-triangle (Pattern)
- Definition: Three stones of one colour that fill three points of a 2x2 square in an L, with the fourth point empty; if the opponent holds that fourth point the shape is a full triangle and not this pattern. Compared with three stones in a row it works less efficiently and has fewer liberties, so it can leave the stones open to pressure on their liberties. Sensei's Library also collects many positions where making an empty triangle was the right move, for example when it is the vital point or late in the game, so whether it was right depends on the position.
- Band: -; detectability: high (Scan every 2x2 window for three stones of one colour and an empty fourth point; a fourth point held by the opponent (full triangle) does not match.)
- Sources: https://senseis.xmp.net/?EmptyTriangle; https://senseis.xmp.net/?GoodEmptyTriangle; https://senseis.xmp.net/?BadShape; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES good-shape; EXERCISES efficiency; EXERCISES shortage-of-liberties
- Terms: en Empty triangle; ja 空き三角 (あき さんかく); ja アキ三角 (あき さんかく); zh 空三角 (kōng sān jiǎo); ko 빈삼각
- UNSURE: Sensei's Library files the page under the path 'Mistake' and says most people call it bad; the definition keeps it neutral per D32 and points to the Good Empty Triangle page.
- UNSURE: The Good Empty Triangle page links good empty triangles to the Japanese term guzumi; guzumi is not added here.
### tigers-mouth (Pattern)
- Definition: Three stones of one colour on three of the four points next to an empty point, made by two diagonal steps in different directions, so that an opponent stone played on the empty point would be in atari at once. Its most common use is the hanging connection, which guards a cutting point indirectly and reaches further than a solid connection, at the cost of leaving a point the opponent can peep at. Whether it was the right way to connect or block depends on the position.
- Band: -; detectability: high (Find an empty point with exactly three same-colour stones among its four neighbours, the two outer ones on a line one point apart; the edge of the board can stand in for a missing stone in edge variants.)
- Sources: https://senseis.xmp.net/?TigersMouth; https://senseis.xmp.net/?HangingConnection; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: EXERCISES connection-shape; EXERCISES good-shape; EXERCISES cutting-points
- Terms: en Tiger's mouth / Tiger shape; ja 猫の顔 (ねこ の かお); zh 虎口 (hǔ kǒu); zh 虎 (hǔ); ko 호구
- UNSURE: No single Japanese term for the shape was found. 猫の顔 (neko no kao) is glossed on the Japanese terms page as a tiger's mouth not touching the opponent's stones, so it may be narrower than this node. カケツギ (kaketsugi) names the hanging connection and ワリコミ the push-through; both were left out as move names.
- UNSURE: The Tiger's mouth page also calls pushing through into the opponent's shape a tiger's mouth; that sense is not covered here.
- UNSURE: EXERCISES cutting-points rests on the Hanging connection page, which calls the hanging connection an application of the tiger's mouth that defends a cutting point.
- UNSURE: Korean 호구 comes from the Tiger's mouth page; the Korean terms page has no entry, so no McCune-Reischauer form is given.
- UNSURE: The Chinese 虎接 (hǔ jiē) on the Hanging connection page names the connecting move, not the shape, and is not added.
### bamboo-joint (Pattern)
- Definition: Two pairs of stones of one colour, each pair side by side, set parallel with one line between them so that two empty points separate the pairs; if the opponent plays on one empty point, the owner connects on the other, so the shape is very hard to cut directly. An isolated bamboo joint has ten liberties and pushing into it costs the owner liberties, so it can still be attacked through shortage of liberties. Its value depends on the stones around it.
- Band: -; detectability: high (Match two parallel same-colour pairs with both points between them empty, under rotation and reflection; whether it is a real connection needs the liberty count checked.)
- Sources: https://senseis.xmp.net/?BambooJoint; https://senseis.xmp.net/?TheBambooJointMayBeShortOfLiberties; https://senseis.xmp.net/?DynamicNatureOfShape; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES connection-shape; EXERCISES good-shape; EXERCISES shortage-of-liberties
- Terms: en Bamboo joint; ja タケフ (たけふ); ja 二丁ツギ (にちょう つぎ); zh 双/雙 (shuāng); ko 쌍립
- UNSURE: The Japanese terms page also lists 節 (fushi), 'bamboo joint' by its outside look, for a wall with a pair of cutting points; that is a different shape and is not added.
- UNSURE: The Bamboo joint page gives a colloquial Chinese name ('benches') whose characters did not come through cleanly in the fetched copy; it is not added.
- UNSURE: The Bamboo joint page has a heading asking why the shape is good; the definition keeps to what it does and notes that its value depends on context, as the page itself says.
### ponnuki (Pattern)
- Definition: The diamond of four stones of one colour around an empty point, left after those stones capture a single opponent stone on that point. Because the captured stone was part of the exchange, it is an economical way to get four solid stones with eye potential that project influence in every direction; Sensei's Library cites the proverb 'a ponnuki is worth thirty points' and adds that its real worth depends on the position. A diamond made without a capture is usually not called a ponnuki.
- Band: -; detectability: high (Match four same-colour stones on the four neighbours of an empty point, and confirm from the move record that a single opponent stone was captured there.)
- Sources: https://senseis.xmp.net/?Ponnuki; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: EXERCISES thickness; EXERCISES good-shape; EXERCISES efficiency; EXERCISES capture
- Terms: en Ponnuki; ja ポン抜き (ぽんぬき); zh 开花/開花 (kāi huā); ko 빵따냄; ko 빵때림
- UNSURE: EXERCISES points at the existing Concept thickness, which matches the page's 'solid thickness'; the slice node thick-play may be the better target and the owner may move it.
- UNSURE: The Korean terms are from the Ponnuki page only (the Korean terms page has none); which of the two is the usual one is not stated, so the first listed is marked preferred. The page's romanisation 'pang-tarim' is in no standard scheme and is not given.
- UNSURE: The page says some players do not count a diamond with an extra fifth stone as a true ponnuki, and some keep the name for cases where the shape is powerful; the definition does not settle this.
### dumpling (Pattern)
- Definition: A solid clump of stones of one colour that fills at least a 2x2 square, with no eye and few liberties for the number of stones; four stones in a square is the smallest. Filling the empty point of an empty triangle makes one, and squeeze sequences can force the defender's stones into this form. Whether the moves that formed it were mistakes depends on the position, for example on what the alternatives were.
- Band: -; detectability: high (Find same-colour chains that contain a fully occupied 2x2 square, and compare the chain's liberties with its size.)
- Sources: https://senseis.xmp.net/?Dango; https://senseis.xmp.net/?BadShape; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES efficiency; EXERCISES shortage-of-liberties; EXERCISES good-shape
- Terms: en Dumpling / Dumpling shape; ja 団子 (だんご); ja ダンゴ (だんご); ko 포도송이
- UNSURE: Chinese 愚形 carries a verdict in itself (the Dango page translates it as 'foolish shape'), and the Bad Shape page gives it as a general Chinese term for bad shape; it may belong on bad-shape rather than here. The same characters are the Japanese term gukei already on bad-shape.
- UNSURE: The Dango page gives Korean 응형, which differs from the Korean terms page's 포도송이 ('a bunch of grapes'); 응형 was left out as doubtful.
- UNSURE: Sensei's Library files the page under 'Mistake' and calls the dango very inefficient; the definition keeps that as a description of liberties and size, not as a verdict on the pattern.
- UNSURE: Detection by a fully occupied 2x2 square is a working rule from the page's 'smallest dango'; larger clumps with few liberties but no full square (such as the six-stone triangle the page mentions) may also be called dango.
### table-shape (Pattern)
- Definition: Four stones of one colour arranged like a bamboo joint with one stone moved one point further out: two stones side by side, a one-point jump from one of them, and a fourth stone a one-point jump sideways from that stone. It appears in close fights where it keeps the stones linked and gives some eye potential, like the mouth shape it resembles; it is less firmly connected than a bamboo joint but covers more ground, and opponent stones nearby can wedge into it. Whether it was right depends on the position.
- Band: -; detectability: high (Match the four-stone template under rotation and reflection with the three interior points empty; nearby opponent stones decide whether a wedge works.)
- Sources: https://senseis.xmp.net/?TableShape
- Links: EXERCISES connection-shape; EXERCISES good-shape; EXERCISES make-eye-shape
- Terms: en Table shape
- UNSURE: The page shows the shape only as a diagram; the geometric description was read from that diagram and from the page's remark that moving one stone one point makes a bamboo joint.
- UNSURE: The page says the term was coined by Charles Matthews in Shape Up! and that no Chinese, Japanese or Korean name is known, so the gap in those languages is expected. The book was not read and is not cited.
- UNSURE: The page calls it good shape and shows a weakness when opponent stones are near (a wedge leading to a squeeze); the definition keeps it neutral.
### bad-shape (existing: terms added)
- UNSURE: The Chinese term page glosses 愚形 as 'dumpling shape, bad shape'; moved here from the neutral dumpling pattern because the term itself carries a verdict.

## Fragment 1d-fighting

### leaning-attack (Technique, pooled)
- Definition: Playing contact moves against an opponent's stones that must be answered, so that both sides grow stronger locally while the balance of strength shifts against a different, weaker enemy group nearby. The real target is that other group, which the leaning side then attacks.
- Band: 5k-1d; detectability: medium (Contact moves next to a stable enemy group, followed soon after by moves that lower the engine's ownership of a different enemy group close by.)
- Sources: https://senseis.xmp.net/?Leaning; https://senseis.xmp.net/?LeaningAttack; https://senseis.xmp.net/?AttackAndDefense; Ishida Akira and James Davies, Attack and Defense (Elementary Go Series, vol. 5); https://senseis.xmp.net/?AttackAndDefenseTheBook; https://senseis.xmp.net/?JapaneseGoTerms
- Links: IS_A attack; PART_OF fighting; USES attachment
- Terms: en Leaning attack / Leaning / Leaning move; ja モタレ (もたれ)
- UNSURE: Sensei's Library (Leaning) files leaning under Tactics and the Motare page under middle-game strategy; the Attack and Defense page lists it as a type of fight. IS_A attack fits all three but the pages do not say it in those words.
- UNSURE: The Ishida and Davies book is cited from its table of contents on Sensei's Library ('Indirect or Leaning Attacks'); the book itself was not read.
- UNSURE: No Chinese or Korean term found: the Leaning page and the term pages give none.
### splitting-attack (Technique, pooled)
- Definition: Playing between two weak enemy groups so that the same moves press on both, keeping them apart; the defender usually cannot settle one without the other suffering. It matters when the opponent has two unsettled groups close together, and often ends with one of them lost or the opponent losing control of the position.
- Band: 5k-1d; detectability: medium (A move between two enemy groups that both have low or unsettled ownership, after which the engine's ownership of both falls.)
- Sources: https://senseis.xmp.net/?SplittingAttack; https://senseis.xmp.net/?AttackAndDefense; https://senseis.xmp.net/?JapaneseGoTerms
- Links: IS_A attack; PART_OF fighting; REQUIRES weak-group
- Terms: en Splitting attack; ja 絡み (からみ); ja カラミ (からみ)
- UNSURE: Chinese left out: the Splitting Attack page gives 缠绕攻击 (chan2 rao4 gong1 ji1, 'twisting attack'), but the Chinese Go Terms page lists only 缠绕 chánrǎo, glossed 'harassment technique', and the two disagree on the tone of 绕.
- UNSURE: The Japanese Go Terms page also lists 三方ガラミ (sanpougarami), a splitting attack on three weak groups; not added, as it names a special case.
- UNSURE: Ishida and Davies has a section 'Divide and Conquer' that is probably this idea, but the fetched table of contents does not name it as a splitting attack, so the book is not cited here.
- UNSURE: No Korean term found.
### running (Technique, pooled)
- Definition: Moving a weak group out towards open space, the centre or friendly stones before it can be surrounded, so that it gains liberties and room to make eyes later. Running moves need to be hard to cut, and when both sides are running, staying ahead of the opponent's group matters.
- Band: 15k-5k; detectability: medium (Moves that extend a group with low or unsettled ownership towards the centre or towards its own strong groups, raising its liberties and the engine's ownership of it.)
- Sources: https://senseis.xmp.net/?Running; https://senseis.xmp.net/?OnTheRun; https://senseis.xmp.net/?WeakGroup; https://senseis.xmp.net/?Defence
- Links: IS_A defense; PART_OF fighting; SERVES escape; USES one-space-jump
- Terms: en Running / Running to freedom
- UNSURE: The Running page uses the word in two senses: a fast, loose 'running move' as opposed to a slow 'walking move' (part of haengma), and running to freedom. This node is the second sense.
- UNSURE: No Japanese, Chinese or Korean term for running as a technique: the Japanese page has only compounds with 逃げ (nigekosu, nige-kou, nige-nige), and the Chinese page lists 逃遁 táodùn as a general word for fleeing (marked not specific to Go).
- UNSURE: The existing goal 'escape' has a similar definition; running is the method, escape the aim.
### base-making (Technique, pooled)
- Definition: Securing a base for a group: enough space on the side or in the corner to give it eye potential, so that it is stable without spending the moves needed to make it fully alive. Bases are made mostly in the opening and early middle game, often with an extension along the third line, and many joseki are about making one's own base or denying the opponent's.
- Band: 10k-1d; detectability: medium (Extensions or other moves that raise the engine's ownership of a group's edge area and of the group itself, without making it unconditionally alive.)
- Sources: https://senseis.xmp.net/?Base; https://senseis.xmp.net/?WeakGroup; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: IS_A defense; PART_OF fighting; SERVES live; USES extension
- Terms: en Making a base / Base; ja 根拠 (こんきょ); zh 根据地/根據地 (gēn jù dì); ko 근거
- UNSURE: I decided this node covers the base as well as the act of making it, because there is no separate 'base' node; the Japanese 根拠 (konkyo, 'base of a group'), Chinese 根据地 and Korean 근거 name the base itself. The owner may prefer a separate base node.
- UNSURE: 根据地 is marked on the Chinese Go Terms page as not specific to Go, but the Base page gives it as the Chinese for a group's base; the shorter 根据 (also 'base*') and 根 gēn ('root', Base page only) were left out.
- UNSURE: The Base page rates the topic 'Beginner', which suggests the idea is met earlier than 10k; the band 10k-1d is kept for handling it well in play.
- UNSURE: SL pages Konkyo and MakingABase do not exist (404); Base is the page used.
- UNSURE: The Weak Group page says a group deprived of a base must run to the centre, which links this node and running.
### shinogi (Concept, pooled)
- Definition: Skilful defence under pressure: bringing a group through an attack, typically by making life in the opponent's sphere of influence, while giving away as little as possible elsewhere, and in a wider sense parrying an attack, such as answering a move that carries two threats. Players who let the opponent build a large area and then live inside it, a whole-game plan called amashi, depend on it.
- Band: 5k-1d; detectability: low (Hard to detect: a group with low ownership inside the opponent's area that ends with settled ownership, without large losses to the player's other groups.)
- Sources: https://senseis.xmp.net/?Shinogi; https://senseis.xmp.net/?Amashi; https://senseis.xmp.net/?Sabaki; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF fighting; SERVES live; ENABLES territory-influence left; OVERLAPS_WITH sabaki ("Sabaki is a way of handling weak stones lightly and flexibly, which may end in life, a ko, a trade through sacrifice or an escape; shinogi is the successful pulling through of a group under attack, usually by living, and Sensei's Library (Sabaki) lists it as one of the forms sabaki can take."); OVERLAPS_WITH invasion ("An invasion is the act of starting a new group inside the opponent's area; shinogi is the skill of keeping a group under attack alive, which an invasion often then needs, but it also applies to groups that were never invasions (Sensei's Library, Shinogi).")
- Terms: en Shinogi; ja 凌ぎ (しのぎ); ja シノギ (しのぎ); zh 治孤 (zhì gū)
- UNSURE: The Shinogi page itself disagrees on scope: one contributor uses it for living inside a big framework, another (Charles Matthews) for saving a large group while limiting damage elsewhere, and Cho Chikun (quoted there) for parrying an attack in general. The definition covers all three.
- UNSURE: The Japanese Go Terms page glosses it narrowly as 'making life within your opponent's sphere of influence'.
- UNSURE: 治孤 is glossed on the Chinese Go Terms page as 'managing isolated weak group', which is broader than shinogi and close to sabaki; the Shinogi page gives it as the Chinese for shinogi.
- UNSURE: Sources describe shinogi as a kind of defence; an IS_A defense parent may fit as well as PART_OF fighting.
- UNSURE: Band 5k-1d is a judgement: the Shinogi page rates it 'Advanced'.
- UNSURE: No Korean term found.
### overplay (Concept, direct)
- Definition: A move that tries to gain more than the position justifies, so that it succeeds only if the opponent answers timidly or wrongly and loses against correct replies. It is a mistake judged in its position, not a style: preferring fights is a style and can be sound, while an overplay is a move whose loss against the best reply is real.
- Band: 10k-1d; detectability: high (The engine shows the loss: the move scores worse than the engine's choice in that position, and the engine's best reply is the refutation; the move is an ambitious one such as an attack, a cut, a deep invasion or a loose framework.)
- Sources: https://senseis.xmp.net/?Overplay; https://senseis.xmp.net/?Amashi; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF fighting; FAILURE_OF attack
- Terms: en Overplay; ja 打ちすぎ (うちすぎ); zh 过分/過分 (guò fèn); zh 无理/無理 (wú lǐ); ko 과수; ko 무리수
- UNSURE: Sensei's Library (Overplay) uses the word for any move that tries to gain too much in any phase, including loose frameworks in the opening, invasions that give away too much influence, and trick plays; FAILURE_OF attack covers only the fighting case.
- UNSURE: The Overplay page notes that overplays in handicap games by White, and while learning, are a deliberate practical choice; the node still records them as losses in the position.
- UNSURE: The Japanese term is written 打ちすぎ on the term pages, not 打ち過ぎ.
- UNSURE: Which of the two Korean terms is the more usual is not stated; 과수 was made preferred only because it is listed first. The Korean page also lists bare 무리 as 'overplay' in its reading section; not added.
- UNSURE: 无理手 (wu2 li3 shou3) appears on the Overplay page but not on the Chinese Go Terms page; not added.
### furikawari (Concept, pooled)
- Definition: A trade in which each side gives up one potential area to take another: territory for territory, territory for influence, or influence for influence, usually by sacrificing stones. It often arises when one player ignores a forcing move or a ko threat, and the skill is judging whether the trade keeps the balance of the whole board.
- Band: 5k-1d; detectability: low (Large swings of engine ownership in two separate regions within a few moves, in opposite directions for the two players.)
- Sources: https://senseis.xmp.net/?Furikawari; https://senseis.xmp.net/?Sacrifice; https://senseis.xmp.net/?Sabaki; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF fighting; PART_OF whole-board-strategy; USES sacrifice; EXPRESSES save-trade right; OVERLAPS_WITH sabaki ("Sabaki is the light handling of weak stones under attack, and one of its outcomes is giving some stones up for compensation elsewhere; furikawari is the trade itself, which can come from any side's initiative, including ignored kikashi and ko threats, not only from a group under attack.")
- Terms: en Furikawari / Trade; ja 振り替わり (ふりかわり); ja フリカワリ (ふりかわり); zh 转换/轉換 (zhuǎn huàn)
- UNSURE: 转换 is marked on the Chinese Go Terms page as 'exchange*', not specific to Go; the Furikawari page gives it (with 交换) as the Chinese for furikawari, so it was added. 交换 jiāo huàn was left out because in Go it also names an exchange of moves.
- UNSURE: The Furikawari page says the usual English renderings are 'exchange' and 'trade'; only 'Trade' was added, since 'Exchange' also means a pair of forcing move and answer.
- UNSURE: A ko furikawari (ignoring a ko threat to win the ko) is included in the definition; the Japanese page lists コウ替り (kougawari) for the gain in compensation, not added here.
- UNSURE: Band 5k-1d is a judgement: the Furikawari page rates it 'Advanced'.
- UNSURE: No Korean term found.
### defense (existing: terms added)
- UNSURE: 守り (mamori) is glossed on the Japanese Go Terms page as 'prophylactic defence', narrower than this node; the Defence page gives it as the Japanese for defence.
- UNSURE: 防守 is marked on the Chinese Go Terms page as 'defend*', not specific to Go; the Defence page gives it, with 防 and 守, as the Chinese for defence. 防 and 守 alone were left out.
### weak-group (existing: terms added)
- UNSURE: 곤마 is glossed 'baseless group of stones' on the Korean Go Terms page; the Weak Group page gives it as the Korean for weak group. The Korean page also has 미생마 ('a group not yet alive'), not added.
### strong-group (existing: terms added)
- UNSURE: No Japanese or Korean term for strong group found on the term pages.
### sacrifice (existing: terms added)
- UNSURE: 사석작전 is glossed 'Sacrifice Stone Plan/Play' on the Korean Go Terms page: it names a plan of sacrifice rather than the sacrificed stone, which fits this node's sense of giving up stones on purpose.
### sabaki (existing: terms added)
- UNSURE: 타개 (tagae) is from the Sabaki page, not the Korean Go Terms page, which has no entry for sabaki; that page gives no McCune-Reischauer form.
### fighting (existing: terms added)
- UNSURE: 攻防 (kōbō) and 攻守 both mean 'attack and defence'; the Attack and Defence pages call attack and defence 'the general topic of fighting', which is why they are given for this domain.
- UNSURE: 攻守 is marked on the Chinese Go Terms page as not specific to Go.
- UNSURE: No Korean term found.
- Deferred link now applied: RESULTS_IN squeeze -> dumpling
