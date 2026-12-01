# Review: Phase 1 slice 1b

## Fragment 1b-concepts

### group-status (Concept, direct)
- Definition: The life-and-death verdict on a group: alive (it survives even when the opponent moves first), dead (it cannot live even when its owner moves first) or unsettled (the result depends on who plays first locally). Results may also hinge on a ko or end in seki. The strictest kind of life, unconditional or pass-alive life, can be proved from the board alone with Benson's algorithm.
- Band: 25k-15k; detectability: medium (Unconditional life is exact by Benson's algorithm; other alive, dead and unsettled verdicts need a local search with each side moving first, or an engine ownership estimate.)
- Rules note: Rule sets settle disputed status differently at the end of the game (by agreement, by hypothetical play, or by playing on), and Benson's test as usually stated assumes suicide is illegal; under rules allowing suicide it needs a stricter condition.
- Sources: https://senseis.xmp.net/?Status; https://senseis.xmp.net/?Life; https://senseis.xmp.net/?Dead; https://senseis.xmp.net/?Unsettled; https://senseis.xmp.net/?UnconditionalLife; https://senseis.xmp.net/?BensonsDefinitionOfUnconditionalLife; https://senseis.xmp.net/?PassAlive; Davies, Life and Death (Elementary Go Series, vol. 4)
- Links: PART_OF life-and-death; REQUIRES two-eyes; OVERLAPS_WITH weak-group ("Both describe how safe a group is. Group status is the life-and-death verdict (alive, dead, unsettled) read out locally; a weak group is a fighting term for a group in open play that lacks secure eyes or a base, before any such verdict can be read. Sensei's Library uses 'unsettled' in both senses.")
- Terms: en Group status / Status
- UNSURE: No Japanese, Chinese or Korean term for 'status' itself was found. The term pages give words for the states (生き / 死に, 活棋 / 死棋, 살아있는 / 죽은 on the Alive and Dead pages, and 無条件生き / 净活 for unconditional life); these name single states or the goal live, so none was attached here.
- UNSURE: 'Unconditional life' is ambiguous on Sensei's Library: in tsumego it means alive without ko (seki allowed); in research it means pass-alive, the sense Benson's algorithm proves. The definition names the second sense explicitly.
- UNSURE: REQUIRES two-eyes is my judgement (status is defined through two eyes or seki); the task did not ask for it.
### eye (Concept, direct)
- Definition: An empty point, or a small enclosed empty area, surrounded by one player's stones so that the opponent cannot play there unless the move captures the surrounding stones. It works as a liberty that cannot be taken away, which is why eyes are what let a group live.
- Band: 30k-20k; detectability: high (A single-point eye is found from the board: an empty point whose neighbours are one colour and whose wall is, or can be made, one chain (checked through the diagonal points); larger eyes are enclosed empty regions.)
- Sources: https://senseis.xmp.net/?Eye; https://senseis.xmp.net/?RecognizingAnEye; https://senseis.xmp.net/?TwoEyes; https://senseis.xmp.net/?EyesCollection
- Links: PART_OF life-and-death; REQUIRES liberties; OVERLAPS_WITH eye-space ("An eye is one space the opponent can no longer use; eye space is the whole area a group has for making eyes, which may still hold one eye, two, or none depending on its shape and on who plays first. Sensei's Library notes that larger surrounded spaces are also loosely called eyes.")
- Terms: en Eye / Real eye; ja 眼 (め); zh 眼 (yǎn); ko 눈
- UNSURE: Sensei's Library says there is no agreed formal definition of an eye: 'surrounded empty space' is too vague, and 'irremovable liberty' also covers shared liberties in seki, which are not usually called eyes. The definition follows the common understanding.
- UNSURE: Korean 눈 comes from the Eye page, not the Korean term page; the page gives the romanisation 'nun', so no McCune-Reischauer form is supplied.
- UNSURE: The Eye page also gives Japanese 目 (me); only 眼 is listed, as on the Japanese terms page, to avoid two terms with one reading.
- UNSURE: Chinese 眼 is marked with an asterisk (not specific to Go) on the Chinese terms page; kept because it is clearly the usual Go term.
### false-eye (Concept, direct)
- Definition: A point that looks like an eye but is not one, because the stones around it are not, and cannot be made, a single connected chain: the opponent holds enough of the diagonal points that part of the wall can be put in atari. The owner must in the end fill the point to save those stones or let them be captured, so it does not count towards the two eyes a group needs.
- Band: 25k-15k; detectability: high (The diagonal test: an apparently surrounded point is false if the opponent holds two of the four diagonal points in the centre, or one of the diagonal points at the edge or in the corner, and the wall stones can be captured.)
- Sources: https://senseis.xmp.net/?FalseEye; https://senseis.xmp.net/?RecognizingAnEye; https://senseis.xmp.net/?EyeStealingTesuji; https://senseis.xmp.net/?TwoEyes
- Links: PART_OF life-and-death; REQUIRES eye; APPLIED_IN capturing; OVERLAPS_WITH half-eye ("A false eye has already failed as an eye because the opponent holds enough diagonal points; a half-eye is still open and becomes real or false depending on who plays there first. A half-eye that the opponent spoils often ends as a false eye.")
- Terms: en False eye; ja 欠け眼 (かけめ); ja カケ眼 (かけめ); zh 假眼 (jiǎ yǎn); ko 옥집
- UNSURE: The diagonal test is a beginner's rule of thumb: Recognizing an Eye says it works in most cases but is not foolproof, and False Eye Life and seki show groups that live with false eyes.
- UNSURE: The False Eye page writes the Japanese as 欠け眼 / 欠け目; the Japanese terms page gives 欠け眼 and カケ眼, which are used. Both share the reading かけめ, so the merge may give the second a numbered id.
- UNSURE: The False Eye page calls false eyes 'fundamentally bad shape'; that judgement is not written into the definition (rule D32).
- UNSURE: Korean 옥집 comes from the False Eye page, not the Korean term page; the page gives the romanisation 'okjib', so no McCune-Reischauer form is supplied.
- UNSURE: APPLIED_IN capturing rests on the False Eye page, which says forcing false eyes is a common way to cut liberties in squeezes and capturing problems.
- UNSURE: The Chinese 卡眼 (qiǎ yǎn on the False Eye page, kǎ yǎn on the term page) means 'to falsify an eye', the technique falsify-eye in another slice, so it is not listed here.
### half-eye (Concept, direct)
- Definition: An unfinished eye that becomes a real eye if its owner plays there first and is destroyed if the opponent plays there first. Because the two outcomes are miai, two half-eyes are worth one eye, and one eye plus a half-eye leaves a group unsettled.
- Band: 15k-8k; detectability: medium (Needs a short local search with each side moving first at the point; a half-eye is a point where the number of eyes differs by one between the two results.)
- Sources: https://senseis.xmp.net/?HalfEye; https://senseis.xmp.net/?EyesCollection; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF life-and-death; REQUIRES eye
- Terms: en Half-eye / Half eye; ja 半眼 (はんがん)
- UNSURE: No Chinese or Korean term found: the Half-eye page gives '-' for both, and the Chinese and Korean term pages have none.
- UNSURE: The Japanese terms page glosses hangan as 'an eye one can make in gote', which is narrower than the Half-eye page's 'who plays first' sense.
- UNSURE: The Half-eye page also lets 'half-eye' cover a three-quarter eye and treats both as fractional eyes; the definition covers only the basic half-eye.
- UNSURE: The Half-eye page marks the topic 'Beginner'; the 15k-8k band from the task may be late for meeting the idea, though combining half-eyes in reading is harder.
### eye-space (Concept, direct)
- Definition: The area a group encloses, or nearly encloses, in which it can try to make eyes. Its size and shape decide whether two eyes can be made, so an attacker tries to shrink it from outside (often with a hane) or spoil it from inside, and the defender tries to widen it.
- Band: 25k-15k; detectability: high (Region extraction: the empty (and opponent-occupied) points enclosed by a group's stones are found from the board; for groups that are only nearly enclosed the boundary is a judgement, so detection is less exact there.)
- Sources: https://senseis.xmp.net/?EyeSpace; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Eye; https://senseis.xmp.net/?LivingTechniques; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF life-and-death
- Terms: en Eye space / Eyespace; ja 懐 (ふところ); ja フトコロ (ふところ); zh 眼位 (yǎn wèi); ko 궁도
- UNSURE: The task suggested Japanese gankei (眼形); the Japanese terms page glosses it 'eye shape, eye potential' and the Eye Shape page gives it for eye shape, which Sensei's Library keeps apart from eye space, so it was left out.
- UNSURE: The Eyespace page notes Japanese futokoro is less general than English 'eyespace': it means a space surrounded, or nearly so, by the group's own stones.
- UNSURE: Chinese 眼形 (yǎn xíng) is glossed 'eye shape; eye space' on the Chinese terms page; only 眼位 ('eye potential; eye space') was listed.
- UNSURE: Korean 궁도 comes from the Eyespace page, not the Korean term page; no romanisation is given there, so no McCune-Reischauer form is supplied.
- UNSURE: The Chinese terms page gives 眼位 with no separate traditional form; hant is set equal to hans.
- UNSURE: Sensei's Library separates eye space (the area) from eye shape (the shape of its points) and eye potential (early-game room for eyes, from the base); this node covers the area only.
### two-eyes (Concept, direct)
- Definition: The usual condition for life: a group with two separate eyes cannot be captured, since the opponent can fill only one point per move and a stone in either eye would have no liberties. Two adjacent empty points that form a single eye do not count as two; a group that lives without two eyes does so in seki.
- Band: 30k-20k; detectability: high (Exact from the board once the eyes are formed: two separate enclosed points or regions each vital to the group, as in Benson's test; before they are formed it needs reading.)
- Sources: https://senseis.xmp.net/?TwoEyes; https://senseis.xmp.net/?RecognizingAnEye; https://senseis.xmp.net/?BensonsDefinitionOfUnconditionalLife; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF life-and-death; REQUIRES eye
- Terms: en Two eyes; ja 二眼 (にがん); zh 两眼 (liǎngyǎn)
- UNSURE: No Korean term found: the Two Eyes page gives '-', and the Korean term page has none.
- UNSURE: The Chinese terms page gives 两眼 with no traditional form; hant is set equal to hans (the traditional character would be 兩, which the page does not give).
- UNSURE: The Two Eyes page qualifies the rule: a group counts as alive if it can make two eyes in answer to any threat, not only once they are complete.
### seki (Concept, direct)
- Definition: Mutual life: groups of both colours share liberties that neither side can fill without putting its own stones in atari, so both stay on the board to the end of the game. Seki can arise with or without eyes and often ends a capturing race that neither side can win by moving first.
- Band: 15k-8k; detectability: high (At the end of the game a seki shows as shared liberties that either player would lose stones by filling; during play, whether a position will become seki needs reading.)
- Rules note: How points inside a seki are scored depends on the rule set: under territory scoring the empty points (and, in Japanese rules, eyes) of groups in seki count nothing, while area scoring counts the stones and eyes. Under the Japanese 1989 rules stones touching dame are formally in seki.
- Sources: https://senseis.xmp.net/?Seki; https://senseis.xmp.net/?AllYouEverWantedToKnowAboutSekis; https://senseis.xmp.net/?SekiInAreaAndTerritoryScoring; https://senseis.xmp.net/?TwoEyes; https://senseis.xmp.net/?FalseSeki; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF life-and-death; PART_OF capturing-race; OVERLAPS_WITH two-eyes ("Both are ways a group survives. Two eyes give independent life that does not depend on any neighbour and usually makes points; seki leaves shared liberties, depends on the opposing group staying alive too, and usually makes no points.")
- Terms: en Seki / Mutual life; ja セキ (せき); zh 双活/雙活 (shuāng huó); zh 共活 (gòng huó); ko 빅
- UNSURE: The kinds follow the section headings of the Seki page. A false seki is not listed: the False Seki page says it only looks like a seki because one side's stones are dead, and contributors there dispute whether the term is useful. Time seki (a clock effect) is also left out.
- UNSURE: These terms already denote the goal make-seki (with a sense note); seki should be their preferred node from now on.
- UNSURE: The link make-seki OVERLAPS_WITH seki is stored from make-seki (sorts first) and is in `deferred`.
- UNSURE: The Seki page marks the topic 'Beginner'; the 15k-8k band from the task reflects reading seki in play rather than first meeting it.
### nakade (Concept, direct)
- Definition: A play on the vital point inside an opponent's enclosed eye space that stops it from being split into two eyes; the word also names stones already inside an eye space that do this. Only certain eye shapes can be killed this way (straight and bent three, pyramid four, bulky and crossed five, rabbity six and a few more), and in a capturing race the size of such a shape fixes how many moves are needed to capture it.
- Band: 25k-15k; detectability: high (Match the enclosed eye space against the known killable shapes and check whether the move is on the shape's central point; outside liberties and cutting points can change the result, so a short search confirms it.)
- Sources: https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?VitalPoint; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF life-and-death; REQUIRES eye-space; SERVES kill; USES placement; APPLIED_IN capturing-race; OVERLAPS_WITH vital-point ("Sensei's Library says the life-and-death vital point has traditionally been called nakade. Nakade is narrower: it is the play inside an enclosed eye space that keeps it to one eye, and the shapes this works on. Vital point is the key point of any local shape, for either side, including points outside the eye space (such as an edge hane) and points for living.")
- Terms: en Nakade; ja 中手 (なかで); ja ナカデ (なかで); zh 点眼/點眼 (diǎn yǎn)
- UNSURE: The Nakade page says a 30-kyu player needs these basics; the 25k-15k band from the task may be late for the simplest shapes, though shapes such as rabbity six or the corner cases come later.
- UNSURE: Korean 치중 is given on the Nakade page with '(Please correct the hangul)', so it was left out; the Korean term page lists 치중수 with disputed meanings. 치중 also already denotes the move form placement.
- UNSURE: USES placement rests on the Nakade page noting that the old character for nakade was sometimes read oki (placement); a nakade is geometrically a placement inside the eye space.
- UNSURE: Sensei's Library files nakade under 'Killing techniques'; the defender playing the same point to live is mentioned on the page but is not usually called nakade, so only SERVES kill is given.
- UNSURE: 中手 and ナカデ share the reading なかで, so the merge may give the second a numbered id.
### corner-special-properties (Concept, knowledge-only)
- Definition: The ways in which life and death and fights in the corner differ from the side or the centre. Corner points have fewer liberties, so an eye can be made with fewer stones, a big eye is worth fewer liberties in a race, the 1-2 points are often vital, and some shapes (bent four, rectangular six) have a different status in the corner.
- Band: 15k-5k; detectability: -
- Rules note: Bent four in the corner is dead as a rule under Japanese rules, which assume the defender has no unremovable ko threats; under other rule sets it may have to be played out as a ko.
- Sources: https://senseis.xmp.net/?SpecialPropertiesOfTheCorner; https://senseis.xmp.net/?StrangeThingsHappenAtTheOneTwoPoint; https://senseis.xmp.net/?BigEyesCanBeSmallInTheCorner; https://senseis.xmp.net/?BentFourInTheCorner; https://senseis.xmp.net/?BentFourInTheCornerIsDead; https://senseis.xmp.net/?CornerShapes
- Links: PART_OF life-and-death; APPLIED_IN capturing-race
- Terms: en Special properties of the corner
- UNSURE: No Japanese, Chinese or Korean term found for this idea. The proverb 'strange things happen at the one-two point' (Japanese ni-no-ichi for the 1-2 point) is related but is a proverb, not a name, so it was not added as a term.
- UNSURE: The task's 'more eye space for fewer stones' is rendered as 'an eye can be made with fewer stones', which is what the 1-2 point page shows (occupying both 1-2 points makes an eye if the 2-2 point is safe).
- UNSURE: APPLIED_IN capturing-race is my addition, from 'Big eyes can be small in the corner', which is about liberty counts in races.
- UNSURE: The Special Properties page marks the topic 'Advanced'; the 15k-5k band from the task may be low for the rule-dependent cases.
### killing (Concept, direct)
- Definition: The skill of making an opponent's group dead: reading which moves leave it unable to make two eyes or a seki, for example by shrinking its eye space from outside, taking the vital point inside, or making its eyes false. Killing works on eyes rather than liberties, so a killed group usually stays on the board until it is worth removing.
- Band: 25k-15k; detectability: medium (A move counts as killing when an engine or local search shows the target group going from unsettled or alive to dead; in problems the 'to kill' tag gives it directly.)
- Sources: https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?KillingVersusCapturing; https://senseis.xmp.net/?Dead; https://senseis.xmp.net/?LifeAndDeath
- Links: PART_OF life-and-death; REQUIRES reading; SERVES kill; CONTRASTS_WITH living
- Terms: en Killing / Killing techniques
- UNSURE: No term was attached: Japanese 殺し (koroshi) and Chinese 杀 / 杀棋 already denote the goal kill, and the term pages give no separate word for the skill. They could be added here with a sense if the owner wants the node named in those languages.
- UNSURE: The Killing Versus Capturing page notes that in capturing races killing moves are necessarily capturing moves; the distinction is sharpest elsewhere.
- UNSURE: The link capturing OVERLAPS_WITH killing is stored from capturing (sorts first) and is in `deferred`.
### living (Concept, direct)
- Definition: The skill of making one's own threatened group safe: reading how to widen its eye space, take the vital point, and make eyes the opponent cannot spoil, or else to connect out, run to the centre or settle for seki. Much of it consists of foreseeing and blocking the opponent's killing techniques.
- Band: 25k-15k; detectability: medium (A move counts as living when an engine or local search shows the player's group going from unsettled or dead-if-ignored to alive; in problems the 'to live' tag gives it directly.)
- Sources: https://senseis.xmp.net/?LivingTechniques; https://senseis.xmp.net/?Life; https://senseis.xmp.net/?LifeAndDeath; https://senseis.xmp.net/?TwoEyes
- Links: PART_OF life-and-death; SERVES live; REQUIRES reading
- Terms: en Living / Living techniques
- UNSURE: No term was attached: Japanese 生き (iki) and Chinese 做活 / 求活 already denote the goal live, and the term pages give no separate word for the skill.
- UNSURE: The Living Techniques page includes escaping and connecting, which overlap the goals escape and connect; these are mentioned in the definition but not linked, since live already OVERLAPS_WITH escape.
- UNSURE: REQUIRES reading is added to mirror killing; the task did not ask for it.
### eye-tesuji (Technique, direct)
- Definition: The family of tesuji that make or destroy eyes: plays that steal an eye or make it false, take the vital point of an eye shape, or secure an eye the opponent could otherwise spoil. It groups the eye-related techniques of life and death under tesuji.
- Band: -; detectability: medium (Detected through its member techniques; the family itself is not recognised directly.)
- Sources: https://senseis.xmp.net/?Tesuji; https://senseis.xmp.net/?EyeStealingTesuji; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?LivingTechniques; StoneMind Ontology Design Specification
- Links: IS_A tesuji; PART_OF life-and-death; SERVES kill; SERVES live
- Terms: en Eye tesuji
- UNSURE: No source names this family. Sensei's Library's Tesuji page files the eye-stealing tesuji under 'Attacking' and 'making eyes or eye-space' under 'Defending', and the Living Techniques page speaks of 'eye creating tesujis'. The name and grouping come from the ontology design document.
- UNSURE: No Japanese, Chinese or Korean term for the family. 目を欠く / 眼欠き (me wo kaku, steal an eye) and 点方 (diǎn fāng, eye-stealing tesuji) name a member technique, not the family.

## Fragment 1b-techniques

### reduce-eye-space (Technique, direct)
- Definition: Making an opponent group's eye space smaller from outside, usually with a hane, a descent or a peep along the edge of the space, so that what is left is too small or the wrong shape for two eyes. In a killing sequence it normally follows sealing the group in and comes before any play inside the space.
- Band: 20k-10k; detectability: medium (Estimate the defender's enclosed eye space before and after a move played on or outside its boundary; a move that shrinks it and changes the group's status (by local search) is an instance.)
- Sources: https://senseis.xmp.net/?EyeSpace; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?AnOverviewOfLifeAndDeath; https://senseis.xmp.net/?ThereIsDeathInTheHane; https://senseis.xmp.net/?PeepToReduceEyespace
- Links: PART_OF killing; IS_A eye-tesuji; SERVES shrink-eye-space; SERVES kill; USES hane; USES descent; USES peep; REQUIRES eye-space
- Terms: en Reducing eye space / Eye space reduction / Undercut (reducing eye space or territory from underneath along the edge)
- UNSURE: Sensei's Library treats eye-space reduction as a killing step and lists it under Killing techniques, not as a tesuji; IS_A eye-tesuji follows the task and is a modelling choice.
- UNSURE: The task mentioned a 'slide'; none of the fetched pages names a slide for this, so the definition names the hane, descent and peep that they do show.
- UNSURE: No Japanese, Chinese or Korean term for eye-space reduction as a technique was found on the three term pages (ハネ殺し is used on death-in-the-hane instead).
### eye-stealing-placement (Technique, direct)
- Definition: A play on the point where the opponent would make an eye, so that no proper eye can form there and at best a false eye remains; the same point would have made the eye if the defender had played it. It often also leaves the defender in clumsy shape, and it is most useful once the group can no longer run or widen its space.
- Band: 12k-5k; detectability: medium (A move on an empty point the defender needs for an eye, after which local search finds one fewer possible eye; separating it from nakade and from falsifying an eye needs an eye-space segmentation.)
- Sources: https://senseis.xmp.net/?EyeStealingTesuji; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?Placement; https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?VitalPoint; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF killing; IS_A eye-tesuji; USES placement; REQUIRES vital-point; SERVES kill; OVERLAPS_WITH falsify-eye ("Both leave the defender without a real eye at one place. Eye-stealing takes the point where the eye itself would form; falsifying an eye takes a diagonal point of an eye that already exists or is almost complete, so the eye is still there but cannot be kept."); OVERLAPS_WITH nakade ("Both play at a vital point of the defender's space. Nakade is played inside one large enclosed eye so that it cannot be split into two eyes; eye-stealing prevents one particular eye from forming, often at the edge of the space or in an unfinished shape."); CONTRASTS_WITH make-eye-shape
- Terms: en Eye-stealing tesuji; ja 眼欠き (めかき); zh 点方/點方 (diǎn fāng)
- UNSURE: Sensei's Library's Eye-Stealing Tesuji page includes variants that make an eye false from a diagonal point, so its scope overlaps falsify-eye; the split between the two nodes is a modelling choice.
- UNSURE: The task's wording ('often a placement at a vital point or a descent', 'while staying safe') is not stated on any fetched page; the definition follows the Sensei's Library basic position, and USES placement follows the task and the Killing techniques page.
- UNSURE: The Japanese term page gives both 眼欠き and the verb phrase 目を欠く (the latter is what the Eye-Stealing Tesuji page shows); only the noun was kept.
- UNSURE: No Korean term found (the Eye-Stealing Tesuji page shows Korean as '-').
### falsify-eye (Technique, direct)
- Definition: Turning what looks like an eye into a false eye by taking one of its diagonal points, sometimes with a throw-in, so that the defender's stones around the eye can later be put in atari and the eye cannot be kept. It removes eyes in life and death and also shortens a group's liberties in capturing problems.
- Band: 20k-10k; detectability: high (Classify the eye next to the move as real or false before and after it; a move on a diagonal point that turns a real or potential eye false is an instance.)
- Sources: https://senseis.xmp.net/?FalseEye; https://senseis.xmp.net/?EyeStealingTesuji; https://senseis.xmp.net/?KillingTechniques; Davies, Life and Death (Elementary Go Series, vol. 4); https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF killing; IS_A eye-tesuji; REQUIRES false-eye; USES throw-in; SERVES kill; APPLIED_IN capturing
- Terms: en Falsifying an eye; zh 卡眼 (kǎ yǎn)
- UNSURE: The Chinese term page gives the pinyin of 卡眼 as kǎ yǎn, while the False Eye page gives qiǎ yǎn; the term page form was used.
- UNSURE: Japanese 打ち欠き (uchikaki, a throw-in that makes an eye false) already names throw-in in the ontology; it was not repeated here, though it would fit as a second sense.
- UNSURE: APPLIED_IN capturing rests on the False Eye page's remark that forced false eyes are common in capturing problems and squeezes.
- UNSURE: Davies' chapter is cited from its title only ('False Eyes and Placement Techniques'); the book itself was not read.
- UNSURE: No Japanese or Korean term for the technique (as opposed to the false eye itself) was found.
### seal-in (Technique, pooled)
- Definition: Closing off a group's routes to the centre and to friendly stones, so that it has to live where it is or die. In life and death it is normally the first step of a kill, since only an enclosed group can be killed; in the opening, sealing a group in low also builds outside influence.
- Band: 20k-10k; detectability: medium (A move that removes the group's last open route to the centre or to a friendly group, found by an escape search before and after the move; whether it was aimed at killing is not visible in the record.)
- Sources: https://senseis.xmp.net/?SealIn; https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?PreventingEscapeOnTheFirstLine; https://senseis.xmp.net/?SealingInByCuttingAcross; https://senseis.xmp.net/?CheckEscapeRoutesFirst; https://senseis.xmp.net/?OnlyEnclosedGroupsCanBeKilled; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF killing; PART_OF fighting; SERVES kill
- Terms: en Seal in / Shut in; ja 封鎖 (ふうさ); zh 封锁/封鎖 (fēng suǒ)
- UNSURE: Sensei's Library files 'Shut in' under General Opening Principles and Mistake as well as Killing techniques; it is a strategic idea (influence, avoiding being sealed in) as much as a killing step.
- UNSURE: The Chinese term page marks 封锁 and 封 as not specific to Go; 封锁 was kept because the term page glosses it as 'seal in', but the Shut in page itself gives only 封 (fēng).
- UNSURE: Japanese 抑え込み (osaekomi, a block to shut in a group) and 二段オサエ were left out: they name particular moves, not the technique.
- UNSURE: No Korean term found.
### death-in-the-hane (Technique, direct)
- Definition: A killing method in which a hane, usually on the first line, cuts into the edge of a group's eye space so that what remains is a dead shape. The hane stone is often left to be captured, because taking it gives only a false eye, and a further hane or a placement follows.
- Band: 20k-12k; detectability: medium (A first- or second-line hane against the edge of an enclosed group after which local search shows the group dead; the follow-up placement or second hane confirms the pattern.)
- Sources: https://senseis.xmp.net/?ThereIsDeathInTheHane; https://senseis.xmp.net/?HaneCutPlacement; https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?Hane; https://senseis.xmp.net/?DescentExample3; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF killing; USES hane; SERVES kill; SERVES shrink-eye-space; OVERLAPS_WITH reduce-eye-space ("Death in the hane is one form of eye-space reduction: a hane from outside that leaves a dead shape. Reducing eye space is the general aim and can also be done by a descent or a peep."); OVERLAPS_WITH eye-stealing-placement ("The proverb 'hane, cut, placement' puts them in sequence: the hane works on the edge of the space from outside, and the eye-stealing play or placement then takes the point where an eye would form. Capturing the hane stone often leaves only a false eye."); OVERLAPS_WITH descent-to-kill ("Both are edge moves that kill. The hane reaches around the defender's stones; the descent extends the attacker's own stones to the edge. Sensei's Library shows a position where only the descent kills and the hane does not.")
- Terms: en Death in the hane / There is death in the hane; ja ハネ殺し (はねごろし); ja 死はハネにあり (し は はね に あり)
- UNSURE: The English preferred name is a shortening of the proverb; no other English name for the technique was found. The owner may prefer a descriptive name.
- UNSURE: The proverb 死はハネにあり is kept only as a non-preferred term; the preferred Japanese is ハネ殺し, glossed on the term page as a killing sequence starting with a hane.
- UNSURE: The node could equally be IS_A reduce-eye-space (Sensei's Library says the hane's main purpose is to reduce eye space); OVERLAPS_WITH was used as the task asked.
- UNSURE: No Chinese or Korean term found (the proverb page shows both as '-').
### two-one-point (Technique, direct)
- Definition: A play on a 1-2 point in the corner (the first-line point next to the 1-1 point) that kills or wins locally by using the corner's peculiarities: the 1-1 point has only two liberties, a stone at 1-2 cannot be approached from the 1-1 side, and corner ko and bent-four shapes arise there. The same points are also efficient for the defender's own eye-making.
- Band: 12k-1d; detectability: high (A move on a 1-2 point that changes the local status of a corner group or the result of a corner capturing race, read by local search.)
- Sources: https://senseis.xmp.net/?12PointPlacement; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?SpecialPropertiesOfTheCorner; Davies, Life and Death (Elementary Go Series, vol. 4); https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF killing; IS_A eye-tesuji; USES placement; REQUIRES vital-point; REQUIRES corner-special-properties; SERVES kill; APPLIED_IN capturing-race
- Terms: en 1-2 point placement / One-two point; ja 二の一 (にのいち)
- UNSURE: Sensei's Library treats the 1-2 point as a place where 'strange things happen' for both sides: eye-making, ko, throw-ins and approach moves in capturing races, not only a killing tesuji. PART_OF killing is narrower than the source.
- UNSURE: 二の一 (ninoichi) is glossed on the term page as the 1-2 point itself, not a technique; it is kept as the only Japanese name found.
- UNSURE: '2-1 point' was not found on any fetched page; Sensei's Library writes '1-2 point' and 'one-two point'. The Killing techniques page links its entry as '1-2 point placement', though the move is not always a placement (throw-ins and hanes also occur).
- UNSURE: No Chinese term (一二妙手 or similar) or Korean term was found on the term pages.
### descent-to-kill (Technique, direct)
- Definition: A descent to the first line that kills by taking eye space or liberties the defender needs. In corner capturing races it can leave the opponent needing an extra approach move because of a shortage of liberties, and in some shapes it kills where a hane does not.
- Band: 15k-5k; detectability: high (An attacking first-line descent after which local search shows the defender's group dead or the capturing race won; liberty counts before and after are exact.)
- Sources: https://senseis.xmp.net/?DescentTesuji; https://senseis.xmp.net/?DescentExample3; https://senseis.xmp.net/?KillingTechniques; https://senseis.xmp.net/?UglySagari; https://senseis.xmp.net/?Descent; https://senseis.xmp.net/?Sagari; Segoe and Go Seigen, Tesuji Dictionary
- Links: PART_OF killing; USES descent; USES shortage-of-liberties; SERVES kill; APPLIED_IN capturing-race; OVERLAPS_WITH reduce-eye-space ("A killing descent may reduce eye space, but it can also kill by taking liberties; reducing eye space is the aim, which can be reached with a hane or a peep as well.")
- Terms: en Descent tesuji
- UNSURE: Sensei's Library's Descent tesuji page shows a corner descent that gains a liberty in a capturing race, not one that removes eye space; its killing role comes from the Killing techniques index and Descent Example 3 ('there is death in the sagari'). The preferred name may need to be shared with or moved to a liberty tesuji later.
- UNSURE: Japanese オリキリ and サガリキリ, and Chinese 硬腿 (yìng tuǐ), name a first-line descent as a move, not the killing technique, so they were left out; the descent move form already carries 下がり and 立.
- UNSURE: The Segoe and Go Seigen Tesuji Dictionary is cited only as named on Descent Example 3; the book itself was not read.
- UNSURE: No Korean term found.
### enlarge-eye-space (Technique, direct)
- Definition: Making one's own group's eye space bigger, for example by extending along the edge or blocking the opponent's reducing move, so that the space becomes large enough for two eyes. It is the defender's answer to eye-space reduction and comes before making eye shape inside the space.
- Band: 20k-10k; detectability: medium (Estimate the group's enclosed eye space before and after the defender's move; a move that widens it and improves the group's status is an instance.)
- Sources: https://senseis.xmp.net/?LivingTechniques; https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?AnOverviewOfLifeAndDeath; https://senseis.xmp.net/?EyeSpace
- Links: PART_OF living; SERVES live; REQUIRES eye-space; CONTRASTS_WITH reduce-eye-space; OVERLAPS_WITH make-eye-shape ("Both help a group make two eyes. Enlarging adds points to the space at its edge; making eye shape works inside the space, playing its vital point so that it divides into two eyes.")
- Terms: en Enlarging eye space / Expanding eye space
- UNSURE: The fetched pages state the idea in general terms ('increase your eyespace', 'expand the eye space') without diagrams of particular moves; the hane and descent named in the task are not shown, so no USES edges were added.
- UNSURE: No Japanese, Chinese or Korean term for the technique was found; Chinese 扩大 and 扩张 ('enlarge') are marked on the term page as not specific to Go.
### make-eye-shape (Technique, direct)
- Definition: Playing the vital point of one's own eye space so that it can be divided into two eyes, or so that the eye shape cannot be spoiled. It is the defender's side of the same point the attacker would use to steal an eye, and it often has to be played with care about the group's liberties.
- Band: 20k-12k; detectability: medium (A defender's move inside or at the edge of its own space after which local search shows the group alive where it was unsettled; it is not separable from enlarging the space without an eye-space model.)
- Sources: https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?LivingTechniques; https://senseis.xmp.net/?AllAboutLifeAndDeath; https://senseis.xmp.net/?EyeStealingTesuji; https://senseis.xmp.net/?12PointPlacement; https://senseis.xmp.net/?VitalPoint; Davies, Life and Death (Elementary Go Series, vol. 4); Cho Chikun, All About Life and Death (Ishi Press, 1993); https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF living; IS_A eye-tesuji; REQUIRES vital-point; SERVES live
- Terms: en Making eye shape / Building eye shape; ja 眼持ち (めもち)
- UNSURE: Sensei's Library's Vital point page says the defender's best living move is not usually called 'the vital point'; the task's REQUIRES vital-point treats the eye-making point as one.
- UNSURE: 眼持ち (memochi) is glossed on the term page as 'making an eye', which is close to but broader than this technique.
- UNSURE: Chinese 做眼 was not found on the term page; 做活 there means 'make life' and already names the live goal. No Korean term found.
- UNSURE: Davies' chapter 36 is cited from its title only ('Building Eye Shape').
### live-in-seki (Technique, direct)
- Definition: Saving a group by forcing a seki when two eyes cannot be made: the group shares liberties with the attacker's stones that neither side can fill without being captured, so it stays on the board. It counts as life, but under territory scoring the group usually gains no points.
- Band: 12k-5k; detectability: medium (Local search or engine ownership shows the group and the adjacent opponent stones both surviving with shared liberties that neither side fills; whether seki was chosen over a failed attempt at two eyes needs the alternatives.)
- Rules note: The status is the same under all rules, but what a seki scores differs: under Japanese rules the eyes of groups in seki count no territory, while area scoring counts the stones and their eyes.
- Sources: https://senseis.xmp.net/?LivingTechniques; https://senseis.xmp.net/?Seki; https://senseis.xmp.net/?AllAboutLifeAndDeath; Cho Chikun, All About Life and Death (Ishi Press, 1993); Davies, Life and Death (Elementary Go Series, vol. 4)
- Links: PART_OF living; REQUIRES seki; SERVES make-seki; SERVES live
- Terms: en Living in seki
- UNSURE: The term pages give terms only for seki itself (セキ, 双活, 共活, 빅), already on make-seki and seki; none names the technique, so it has English only.
- UNSURE: The All About Life and Death sample on Sensei's Library reaches seki only in a comment on a 'Black to live' problem; Davies' chapter 28 is cited from its title ('Seki in the Corner') only.
### live-or-connect (Technique, direct)
- Definition: Defending a group that has two ways to safety, making two eyes in place or connecting to friendly stones, so that the opponent cannot stop both: preventing one gives the other. The connecting route is often a link along the edge, such as a descent that threatens to connect underneath.
- Band: 12k-5k; detectability: medium (Local search finds two separate defender continuations, one that lives and one that connects out, each enough on its own, and no attacking move that stops both.)
- Sources: https://senseis.xmp.net/?LivingTechniques; https://senseis.xmp.net/?ApproachInTsumego; Davies, Life and Death (Elementary Go Series, vol. 4); https://senseis.xmp.net/?LifeAndDeathTheBook; https://senseis.xmp.net/?SixDieButEightLive; https://senseis.xmp.net/?DescentExample1; https://senseis.xmp.net/?OnlyEnclosedGroupsCanBeKilled; https://senseis.xmp.net/?Miai; https://senseis.xmp.net/?Watari
- Links: PART_OF living; SERVES live; SERVES connect; USES double-threat; OVERLAPS_WITH watari ("Watari is the connecting move underneath; live or connect is the defender's double option, in which a watari is often the connecting half.")
- Terms: en Live or connect / Live or link up
- UNSURE: Davies' chapter 32 ('Live or Link Up') is cited from its title only. The Sensei's Library support is indirect: 'connect to another group' on Living techniques, and Six die but eight live, where a threat to connect by a descent lets six stones live.
- UNSURE: USES double-threat is a modelling choice; the double option may be the defender's position rather than a single move.
- UNSURE: No Japanese, Chinese or Korean term for the technique was found.
### gain-tempo-to-live (Technique, pooled)
- Definition: Getting the extra move a group needs to make life by first playing a threat the opponent must answer, such as a threat to capture stones, cut or connect out, and then using the gained time to make eyes. The threat must be one that still works now; once the group has lived, the same move may no longer be answered.
- Band: 10k-3k; detectability: low (Needs a forcing move that the opponent answered, followed by the eye-making move; that the threat was played to gain time for life is not visible in the record, so it is inferred.)
- Sources: https://senseis.xmp.net/?PlayKikashiBeforeLiving; https://senseis.xmp.net/?ApproachInTsumego; https://senseis.xmp.net/?SixDieButEightLive; https://senseis.xmp.net/?Tempo
- Links: PART_OF living; SERVES gain-tempo; SERVES live; OVERLAPS_WITH live-or-connect ("Live or connect keeps two routes to safety open so that one of them is always left; gaining tempo uses a threat that the opponent must answer to buy one extra move for making eyes.")
- Terms: en Gaining tempo to live
- UNSURE: Weakest evidence in the slice. Sensei's Library's 'Play kikashi before defending' (also called 'kikashi before living') covers forcing moves before living, mainly for later gain or shape, which overlaps with but is not the same as gaining time to live; Six die but eight live shows a threat to connect that lets a group live.
- UNSURE: Davies' Life and Death has a chapter titled 'Threat to Capture' (33), which may cover this, but its content could not be confirmed, so it is not cited.
- UNSURE: The existing gain-tempo goal is defined as keeping the initiative (for example living in sente), which differs slightly from gaining a move in order to live.
- UNSURE: No Japanese, Chinese or Korean term found; the English name is descriptive, not attested.

## Fragment 1b-eyeshapes

### straight-three (Pattern)
- Definition: An eye space of three empty points in a straight line, enclosed by one side's stones. The middle point is the vital point: if the defender plays there first the group has two eyes and lives, and if the attacker plays there first only one eye remains and the group dies. Sensei's Library shows the same vital point on the side and in the corner.
- Band: 25k-20k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?StraightThree; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Straight three / Three in a row; zh 直三 (zhí sān)
- UNSURE: No Japanese term for this shape is on the Japanese Go Terms page (only the general Sanmoku nakade under Nakade); none added.
- UNSURE: No Korean term found for any eye shape on the Korean Go Terms page.
### bent-three (Pattern)
- Definition: An eye space of three empty points forming an L, enclosed by one side's stones. The point at the bend, which touches the other two, is the vital point; the shape is unsettled, so the defender lives with two eyes by playing there first and the attacker kills by playing there first.
- Band: 25k-20k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?BentThree; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Bent three; ja 曲三 (きょくさん); zh 曲三 (qū sān); zh 弯三/彎三 (wān sān)
- UNSURE: Sensei's Library does not discuss bent three in the corner; it is assumed to behave the same there, so no corner relation was added.
- UNSURE: No Korean term found.
### square-four (Pattern)
- Definition: An eye space of four empty points forming a two-by-two square, enclosed by one side's stones. A group whose only eye space is this shape is dead whichever side moves next, because a defending move inside leaves a bent three for the attacker to take at its vital point; Sensei's Library states this holds in the corner as well.
- Band: 25k-20k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?SquareFour; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Square four / Squared four / Bulky four; ja 角四 (かくし); ja 集四 (しゅうし); zh 方四 (fāng sì)
- UNSURE: Sensei's Library's page title is 'Squared four'; 'Square four' is the id given in the task and the Chinese page's gloss. Owner may prefer 'Squared four' as preferred.
- UNSURE: The Nakade page files square four under dead eye shapes, which need no nakade to kill; the EXERCISES nakade weight of 0.8 may be too high for this shape.
- UNSURE: A Sensei's Library page comment says that in the corner the shape counts three liberties in a capturing race instead of five; the life-and-death status is unchanged, so no corner relation was added.
- UNSURE: The Japanese page lists both Kakushi 角四 and Shuushi 集四 for this shape; 角四 was made preferred arbitrarily. Bakayon バカ四 (marked a joking name) was left out.
- UNSURE: Page comments propose 'coffin' and 'tombstone'; not added as they are not established names.
- UNSURE: No Korean term found.
### pyramid-four (Pattern)
- Definition: An eye space of four empty points in a T shape: three in a row and a fourth beside the middle one, enclosed by one side's stones. The middle point of the row, which touches the other three, is the vital point; the shape is unsettled, so the side that plays there first decides whether the group lives with two eyes or dies with one.
- Band: 20k-15k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?PyramidFour; https://senseis.xmp.net/?FarmersHat; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms; Davies, Life and Death (Elementary Go Series, vol. 4)
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Pyramid four / Farmer's hat / Four-space pyramid / T-four; zh 丁四 (dīng sì)
- UNSURE: 'Farmer's hat' also names a stone shape made of two empty triangles (Sensei's Library: Farmer's Hat); readers may confuse the two senses. There is no node for the stone shape, so no OVERLAPS_WITH was added.
- UNSURE: Japanese Jingasa 陣笠 is glossed 'Farmer's Hat' on the Japanese page, but it is not clear whether it names the eye shape or the stone shape; left out.
- UNSURE: Davies is cited only because Sensei's Library attributes the name 'four-space pyramid' to his Life and Death; the book was not read.
- UNSURE: No Korean term found.
### bulky-five (Pattern)
- Definition: An eye space of five empty points made of a two-by-two square with one more point attached to one side, enclosed by one side's stones. The vital point is the square's point next to the extra point; the shape is unsettled, so the defender lives by playing there first and the attacker kills by playing there first. Sensei's Library notes the defender has other living moves in the open, but these can fail when the shape sits in the corner.
- Band: 20k-12k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?BulkyFive; https://senseis.xmp.net/?CrossedFive; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Bulky five; zh 刀把五 (dāo bǎ wǔ); zh 刀板五 (dāo bǎn wǔ); zh 刀柄五 (dāo bǐng wǔ); zh 刀五 (dāo wǔ)
- UNSURE: The status at the vital point does not change in the corner, but the alternative living moves (making a bent four or twisted four) can fail there; no corner relation added. Owner may want one.
- UNSURE: Page comments mention 'knife five' and 'hatchet five' as English names; not added as they appear only in comments.
- UNSURE: No Japanese term specific to this shape found (Gomoku nakade covers both five-point shapes and the page says it is not equivalent); no Korean term found.
### crossed-five (Pattern)
- Definition: An eye space of five empty points in a plus shape: a centre point with one point on each of its four sides, enclosed by one side's stones. The centre is the vital point; the shape is unsettled, so the defender lives by taking the centre first and the attacker kills by taking it first.
- Band: 20k-12k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?CrossedFive; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Crossed five / Greek cross; ja 花五 (はなご); zh 花五 (huā wǔ); zh 梅花五 (méi huā wǔ)
- UNSURE: 'Plus-shaped five' and 'flower five' were not found as English names on the fetched pages (Flower five appears only as the meaning of the CJK terms); not added.
- UNSURE: That the vital point is the centre is read from the Sensei's Library diagram (point a), not from its text.
- UNSURE: No Korean term found.
### rabbity-six (Pattern)
- Definition: An eye space of six empty points: a crossed five with one more point diagonally next to the centre, touching two of the arms, enclosed by one side's stones. The centre, which touches four other points, is the vital point; the attacker kills by playing there first and the defender lives by playing there first. Sensei's Library says it is the only six-point eye space that can be killed this way apart from the rectangular six in the corner.
- Band: 15k-8k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?RabbitySix; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms; Davies, Life and Death (Elementary Go Series, vol. 4)
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Rabbity six / Rabbitty six / Flower six / Flowery six; ja 花六 (はなろく); zh 花六 (huā liù); zh 梅花六 (méi huā liù); zh 葡萄六 (pú tao liù)
- UNSURE: Spelling disagrees: Sensei's Library uses 'Rabbitty six'; a page comment says Davies spells it 'Rabbity six'. Other names in use per that page: flower six, flowery six (Kano), nutcracker.
- UNSURE: That the defender lives by playing the vital point first is from the general nakade description and the killable-shapes table (one stone needed to kill), not stated on the Rabbitty Six page itself.
- UNSURE: Davies is cited only because Sensei's Library attributes the name to him; the book was not read.
- UNSURE: Pinyin pú tao liù is given with a neutral tone on tao, as on the page.
- UNSURE: No Korean term found.
### rectangular-six (Pattern)
- Definition: An eye space of six empty points in a two-by-three rectangle, enclosed by one side's stones. Away from the corner, with no cutting points, a group with this space is alive because its two vital points are miai. In the corner the status depends on outside liberties: with none the attacker kills by playing first at the vital point, with exactly one the attacker can at best make an approach ko, and with two or more the group is alive.
- Band: 15k-8k; detectability: high (Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside).)
- Sources: https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?RectangularSix; https://senseis.xmp.net/?RectangularSixInTheCorner; https://senseis.xmp.net/?EyeShape; https://senseis.xmp.net/?Nakade; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: EXERCISES nakade; EXERCISES eye-space; EXERCISES life-and-death; EXERCISES corner-special-properties
- Terms: en Rectangular six; ja 板六 (いたろく); zh 板六 (bǎn liù)
- UNSURE: Cutting points in the surrounding wall can make the open-board shape killable (Sensei's Library: Rectangular six with cutting points); the definition mentions the no-cutting-points condition only.
- UNSURE: Chinese 盘角板六 (盤角板六) pán jiǎo bǎn liù names the rectangular six in the corner specifically; not added because there is no separate node for the corner case. Owner may want it as a second term.
- UNSURE: No Korean term found.

## Fragment 1b-cornershapes

### bent-four-in-corner (Pattern)
- Definition: A corner eye space of four points bent at a right angle with the bend on the 1-1 point; the name is also used for any surrounded group whose eye space the attacker can reduce to that shape whenever they choose. As a position the shape is unsettled: the defender lives by taking the vital point, while an attacker who moves first gets a ko if the defender has no more than one outside liberty, and the defender lives by oshitsubushi with two or more. A group that can be reduced to it is usually dead, because the attacker can wait, fill the outside liberties, remove the defender's ko threats and only then start the ko, unless the defender has unremovable ko threats.
- Band: 12k-5k; detectability: high (The shape is fixed and easy to match in the corner under reflection; whether a larger eye space reduces to it, and what that means, needs the outside liberties, unremovable ko threats and the rule set checked.)
- Rules note: Japanese rules treat a group that can be reduced to bent four in the corner as dead and remove it without the ko being played: the 1949 rules said so outright, and the current rules reach the same result because in the end-of-game confirmation only a pass allows a ko to be retaken, which assumes the defender has no unremovable ko threats. Sensei's Library notes that this does not apply when the surrounding group is not itself alive with two eyes. Under Chinese rules and other rule sets that settle life and death by actual play (area scoring or pass stones), the ko must be played; removing ko threats first costs nothing, so the group is still usually dead, but unremovable ko threats and the superko rule can change the result. KataGo settles every position by play; under its nearly-Japanese rules bent four in the corner dies regardless of ko threats elsewhere on the board.
- Sources: https://senseis.xmp.net/?BentFourInTheCorner; https://senseis.xmp.net/?BentFourInTheCornerIsDead; https://lightvector.github.io/KataGo/rules.html; Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES corner-special-properties; EXERCISES ko; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Bent four in the corner; ja 隅の曲り四目 (すみ の まがり よんもく); zh 盘角曲四/盤角曲四 (pán jiǎo qū sì); ko 귀곡사
- UNSURE: The Japanese and Korean names come from the header of the Sensei's Library shape page, not from the term pages. The Japanese Go Terms page lists マガリ四目 and 曲四 only for the bent four shape in general, so they are not added here.
- UNSURE: The shape page gives the pinyin as 'pán jiǎo qǔ sì' (third tone on qu); the Chinese Go Terms page gives 'pán jiǎo qū sì'. The term page form is used.
- UNSURE: The brief names AGA rules; the fetched pages do not name AGA for this ruling (one comment says the problem does not arise on a server using AGA rules), so the rules note names only Chinese rules and play-out rule sets in general.
- UNSURE: Weight 0.4 to life-and-death added for consistency with the other corner shapes; the task listed only the three other EXERCISES links for this node.
### second-line-group (Pattern)
- Definition: A group with no eyes yet that consists of a solid row of connected stones on the second line, firmly enclosed on the side. Sensei's Library states the rule of thumb 'six die, eight live': six stones in a row die even if their owner moves first, seven live or die according to who moves first, and eight live even if the opponent moves first. The number of outside liberties does not matter while the row is firmly enclosed, but a nearby friendly stone that lets the row threaten to escape along the edge can change the result.
- Band: 20k-12k; detectability: high (Find a connected row of one colour on the second line with the opponent holding the third line above it, and count its stones; the status also needs the ends checked for escape threats.)
- Sources: https://senseis.xmp.net/?SixDieEightLive; Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?FourDieButSixLive; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Second-line group / Six die, eight live / Six die but eight live; ja 六死八活 (ろくし はっかつ); ja 六死八生 (ろくし はっしょう)
- UNSURE: The only source fetched counts stones in the row (Sensei's Library); the brief says other sources count points or state who moves first differently. I found no source that counts differently, so the definition follows Sensei's Library only.
- UNSURE: The English preferred name 'Second-line group' is not used as a title on the pages fetched, which name the topic by the proverb ('Six die but eight live'; Davies chapter 2 'Six Die, Eight Live').
- UNSURE: The Japanese terms name the proverb or rule, not a shape (the Japanese Go Terms page glosses them as 'a life-and-death rule on the second line'). Kept because the task named them and they are the usual tags; drop them if proverbs should not name nodes.
- UNSURE: No Chinese or Korean term found (the shape page lists none, and the term pages have no entry).
- UNSURE: This is a side shape: the EXERCISES link to corner-special-properties suggested in the task is left out. Sensei's Library treats the corner separately: in the corner on the second line, four die and six live (Four die but six live page).
### third-line-group (Pattern)
- Definition: A group with no eyes yet that consists of a solid row of connected stones on the third line, enclosed on the side. Sensei's Library states the rule of thumb 'four die, six live': four stones in a row die, five live or die according to who moves first, and six live; the same counts are given for a row on the second line in the corner. The results assume nothing else nearby helps either side: with a double hane on one side already in sente, four stones can fight a ko.
- Band: 15k-10k; detectability: high (Find a connected row of one colour on the third line (or on the second line in a corner) enclosed by the opponent, and count its stones; the status also needs the ends and any hane at the edge checked.)
- Sources: https://senseis.xmp.net/?FourDieButSixLive; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?Notchers
- Links: EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Third-line group / Four die, six live / Four die but six live; ja 四死六活 (よんし ろっかつ); ja 四死六生 (よんし ろくしょう)
- UNSURE: Sensei's Library contributors disagree about six stones on the third line: the page calls the row alive, but the analysis shown leaves White a sequence that ends in seki (Segoe's sequences and a 'sente seki' line). The definition says 'live' as the page's headline does.
- UNSURE: Five stones: the page says the owner needs to move first and then lives unconditionally, pointing to the comb formation; the result with the opponent moving first is implied (dead) rather than shown.
- UNSURE: The English preferred name 'Third-line group' is not a page title; the topic is named by the proverb.
- UNSURE: The Japanese terms name the rule, not a shape; kept as in second-line-group, with the same doubt.
- UNSURE: No Chinese or Korean term found.
- UNSURE: Davies' Life and Death files third-line side groups under 'notchers' (third-line stones flanked by second-line stones, per Sensei's Library), not under 'four die, six live'; I did not fetch the notcher sub-pages, so no Davies chapter is cited here.
- UNSURE: Side shape: the EXERCISES link to corner-special-properties is left out, although the same counts apply on the second line in the corner.
### l-group (Pattern)
- Definition: A corner group whose stones, together with the two edges, enclose an inside area of two by three points in an L-shaped outline. The basic L group is dead even if its owner moves first, and Sensei's Library states that no combination of hane at the edge or outside liberties saves it; in a capturing race it can reach a large number of liberties, and the 1-2 point nearer the attacking chain is the key point for both sides. Extra stones change the status, so the variants are studied separately (see attributes).
- Band: 12k-1d; detectability: high (Match the group's stones and enclosed area against the canonical form under rotation and reflection; the status then needs the surroundings checked (outside liberties, hane or descents at the edge, stones already inside, and any way to escape or connect out).)
- Sources: https://senseis.xmp.net/?LGroup; https://senseis.xmp.net/?CommonCornerShapes; https://senseis.xmp.net/?L1Group; https://senseis.xmp.net/?L2Group; https://senseis.xmp.net/?LongLGroup; Davies, Life and Death (Elementary Go Series); Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES corner-special-properties; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en L group / L-group; ja カギ形 (かぎがた); zh 带钩/帶鈎 (dài gōu)
- UNSURE: Long L with an outside liberty: Common Corner Shapes says the attacker 'can make seki', while the Long L group page calls it unconditionally alive with a gote seki as one line. The variant text says both.
- UNSURE: The L group page writes the Japanese name カギ型; the Japanese Go Terms page writes カギ形. The term page form is used.
- UNSURE: The Chinese term is for the long L only (the L group page lists no Chinese name); it is added as a non-preferred term with a usage note, so the merge will report Chinese terms with none preferred. Drop it if variant names should not attach to the parent. The Japanese name for the long L (隅の八目形) appears only on its own page and is not added.
- UNSURE: No Korean term found.
- UNSURE: Sensei's Library rates the L group page 'Advanced'; the 12k-1d band from the task is kept.
- UNSURE: The L+1 group with hane on both sides and no outside liberties can be turned into a ten-thousand-year ko or other kos (L+1 page); not put in the variant list, which keeps the plain forms.
### j-group (Pattern)
- Definition: A corner group named for the J-like outline of its stones, studied alongside the L group. The basic J group has the same status as the L+1 group: it lives or dies according to who moves first, and the attacker's kill uses a hane, a placement on the vital point, a descent and a throw-in. Small changes alter the result: with an extra hane it lives, with an extra push it dies, and the straight J group (with a descent to the edge in place of the hanging connection) becomes ko if the attacker moves first.
- Band: 8k-1d; detectability: high (Match the group's stones and enclosed area against the canonical form under rotation and reflection; the status then needs the surroundings checked (outside liberties, hane or descents at the edge, stones already inside, and any way to escape or connect out).)
- Sources: https://senseis.xmp.net/?JGroup; https://senseis.xmp.net/?J1Group; https://senseis.xmp.net/?CommonCornerShapes; Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES corner-special-properties; EXERCISES eye-space; EXERCISES life-and-death; OVERLAPS_WITH l-group ("Both are open corner groups studied as one family (Sensei's Library lists each as a related shape of the other; Davies gives them consecutive chapters). The L group encloses a two-by-three area and is dead as it stands; the J group extends one arm along the edge and has the status of the L+1 group, unsettled.")
- Terms: en J group; zh 大猪嘴/大豬嘴 (dà zhū zuǐ)
- UNSURE: Sensei's Library says the Chinese name 大猪嘴 ('big pig's snout') covers the basic J group only; the brief says the Chinese names for the J, L and tripod groups are loose.
- UNSURE: The J group page says there is no Japanese name; no Korean term found.
- UNSURE: Without the attacker's stone that blocks escape along the edge, the defender of the basic J group has an extra resource that leads to ko (J group page); the definition assumes the standard blocked position.
- UNSURE: The J+1 page shows the corner with colours reversed, and Common Corner Shapes says it is alive 'unless White also has a descent'; the variant text summarises both.
### tripod-group (Pattern)
- Definition: A small corner group of three stones standing like a tripod, which Sensei's Library describes as one of the smallest corner shapes that is alive as it stands, smaller than the L group but less tightly surrounded. It lives only if the owner answers each of three standard attacks correctly (a block, a push down and a placement on the 1-3 point); some answers to the placement still live but only through a double ko. Opponent stones nearby can make it unsettled.
- Band: 5k-1d; detectability: high (Match the group's stones and enclosed area against the canonical form under rotation and reflection; the status then needs the surroundings checked (outside liberties, hane or descents at the edge, stones already inside, and any way to escape or connect out).)
- Sources: https://senseis.xmp.net/?TripodGroup; https://senseis.xmp.net/?TripodGroupWithExtraLeg; https://senseis.xmp.net/?CommonCornerShapes; Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES corner-special-properties; EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Tripod group; zh 小猪嘴/小豬嘴 (xiǎo zhū zuǐ)
- UNSURE: The Chinese name is attached to the extra-leg variant on both Sensei's Library pages (the Chinese Go Terms page: 'tripod group with extra leg'); it is added as a non-preferred term with a usage note, so the merge will report Chinese terms with none preferred. Drop it if variant names should not attach to the parent.
- UNSURE: No Japanese or Korean term found (the extra-leg page lists none; the tripod page has no name header).
- UNSURE: The double-ko line may give the attacker an endless supply of ko threats depending on the rule set (Tripod Group page); not put in a rules note because the page does not say which rules.
- UNSURE: Sensei's Library rates the tripod page 'Beginner'; the 5k-1d band from the task is kept, since the three attacks and the extra-leg ko are intermediate material.
### carpenters-square (Pattern)
- Definition: A corner group of five stones shaped like a carpenter's square: a stone on the 4-4 point with an arm running from it toward each edge as far as the second line. Sensei's Library ranks it among the hardest basic positions; if the attacker moves first the usual result is a ko, which can be set up in many ways, and with one or more outside liberties only the placement on the 2-2 point still gives a ko. If the owner moves first, almost any move lives.
- Band: 3k-1d; detectability: high (Match the group's stones and enclosed area against the canonical form under rotation and reflection; the status then needs the surroundings checked (outside liberties, hane or descents at the edge, stones already inside, and any way to escape or connect out).)
- Sources: https://senseis.xmp.net/?CarpentersSquare; https://senseis.xmp.net/?WeakCarpentersSquare; https://senseis.xmp.net/?CommonCornerShapes; Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES corner-special-properties; EXERCISES eye-space; EXERCISES life-and-death; EXERCISES ko
- Terms: en Carpenter's square; ja 一合マス (いちごうます); zh 斗方/鬥方 (dǒu fāng); zh 金柜角/金櫃角 (jīn guì jiǎo); zh 曲尺 (qū chǐ); ko 됫박형
- UNSURE: The preferred Chinese term follows the order on the Carpenter's Square page (斗方 first); the page does not say which of the three names is most used.
- UNSURE: The Korean name comes from the header of the Carpenter's Square page, not the Korean Go Terms page.
- UNSURE: Weak carpenter's square: its own page says the owner moving first lives with almost any move, while Common Corner Shapes says the owner lives by taking the vital point. The variant text says only that the owner lives.
- UNSURE: The geometry in the definition (4-4 point, arms to the second line) is read from the Sensei's Library diagram, not stated in its text; the weak version's missing stone is identified as the 4-4 point from the Weak Carpenter's Square page ('when the 4-4 point is occupied by White').
- UNSURE: A Sensei's Library review warns that Davies' carpenter's square chapter contains a number of mistakes; it is cited as a place to read about the shape, not as authority for any line.
### comb-formation (Pattern)
- Definition: A side group whose eye space has the outline of a rectangular six but whose enclosing wall has cutting points. Sensei's Library calls it always alive, because two points are miai, though the attacker can block both ends on the first line in sente, which makes those blocks ko threats. The broken comb in the corner, with only one cutting point, lives if its owner moves first and becomes ko if the attacker does.
- Band: 10k-3k; detectability: high (Match the enclosed area against the rectangular-six outline under rotation and reflection and check the wall for the comb's cutting points; the status needs the outside blocks and liberties checked.)
- Sources: https://senseis.xmp.net/?CombFormation; https://senseis.xmp.net/?TheCombFormationIsAlive; https://senseis.xmp.net/?FourDieButSixLive; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: EXERCISES eye-space; EXERCISES life-and-death; OVERLAPS_WITH rectangular-six ("The comb's eye space has the outline of a rectangular six; the comb is named for the cutting points in its wall, which give the attacker forcing moves from outside, while the rectangular six names the eye space alone."); OVERLAPS_WITH third-line-group ("A five-stone row on the third line whose owner moves first can reach the comb formation (Sensei's Library); the third-line group names the bare row and its counting rule, the comb names the finished side shape.")
- Terms: en Comb formation; ja クシ型 (くしがた); ja クシ六 (くしろく); zh 梳形 (shū xíng); zh 梳形板六 (shū xíng bǎn liù); ko 빗형
- UNSURE: Sensei's Library describes the comb on the side; the EXERCISES link to corner-special-properties suggested in the task is left out (only the broken comb variant is a corner shape).
- UNSURE: The Korean name comes from the header of the Comb Formation page, not the Korean Go Terms page. The Chinese Go Terms page gives no traditional forms for 梳形 and 梳形板六, so they are repeated.
- UNSURE: Band 10k-3k from the task kept; Sensei's Library gives no difficulty rating for this page.
### door-group (Pattern)
- Definition: A side group whose stones form a frame like a door: two short walls standing out from the edge, joined by a wall across the top, enclosing a small area against the edge. As it stands the door group is dead: the owner's strongest try is answered by a move that reduces the eye shape, after which two points are miai to leave one eye. With one extra leg it is unsettled, and with a leg at each end it is alive; a hane already at the edge helps the owner, and a missing wall stone helps the attacker.
- Band: 12k-5k; detectability: high (Match the group's stones and enclosed area against the canonical form under rotation and reflection; the status then needs the surroundings checked (outside liberties, hane or descents at the edge, stones already inside, and any way to escape or connect out).)
- Sources: https://senseis.xmp.net/?DoorGroup; Davies, Life and Death (Elementary Go Series); https://senseis.xmp.net/?LifeAndDeathTheBook
- Links: EXERCISES eye-space; EXERCISES life-and-death
- Terms: en Door group
- UNSURE: No Japanese, Chinese or Korean term found on the term pages or the Door group page.
- UNSURE: The geometry in the definition is read from the Sensei's Library diagram (walls on the second to fourth lines, joined on the fourth line), not stated in its text.
- UNSURE: This is a side shape: the EXERCISES link to corner-special-properties suggested in the task is left out.
- UNSURE: Sensei's Library rates the page 'Beginner' and Davies places it in his early chapters; the 12k-5k band from the task is kept.
### two-headed-dragon (Pattern)
- Definition: A group that lives with two eyes that each look false, because the group forms a ring around a living group of the opponent and each eye is joined to the rest of the ring in both directions, so the opponent cannot play into either eye first. A group can also live with one ordinary eye and one eye of this kind. Sensei's Library calls these positions extremely rare in play, though they occur.
- Band: -; detectability: medium (There is no fixed shape: detect a chain that encircles a living opponent group and has two eyes that fail a local false-eye test but whose bordering stones are connected both ways round the ring.)
- Sources: https://senseis.xmp.net/?TwoHeadedDragon; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: EXERCISES false-eye; EXERCISES two-eyes; EXERCISES life-and-death
- Terms: en Two-headed dragon / Dragon eats its own tail; ja 欠け眼生き (かけめ いき); zh 假眼活 (jiǎ yǎn huó); zh 两头蛇/兩頭蛇 (liǎng tóu shé); ko 옥집활
- UNSURE: Not a corner shape: the task's EXERCISES links to corner-special-properties and eye-space are replaced by false-eye (0.6) and two-eyes (0.5), which is what the shape turns on.
- UNSURE: No source fetched relates the two-headed dragon to seki, so no seki link is given; the Sensei's Library page links to 'Seki with false eyes' only in its navigation path.
- UNSURE: The preferred Chinese term follows the order on the Two-Headed Dragon page (假眼活 first). A third name there, 盘龙眼, is given with numbered pinyin and no traditional form and is not on the Chinese Go Terms page, so it is left out.
- UNSURE: The Korean name comes from the header of the Two-Headed Dragon page, not the Korean Go Terms page.
- Deferred link now applied: APPLIED_IN vital-point -> eye-space
- Deferred link now applied: OVERLAPS_WITH nakade -> vital-point
- Deferred link now applied: OVERLAPS_WITH make-seki -> seki
- Deferred link now applied: OVERLAPS_WITH capturing -> killing
- Deferred link now applied: RESULTS_IN capturing-race -> seki
