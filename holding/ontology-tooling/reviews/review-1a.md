# Review: Phase 1 slice 1a

## Fragment 1a-capturing

### capturing-tesuji (Technique, direct)
- Definition: The family of tesuji whose aim is to capture particular stones, usually a chain with few liberties, rather than to kill a whole group. The ladder, net, snapback and connect-and-die belong to it.
- Band: -; detectability: medium (Detected through its member techniques; the family itself is not recognised directly.)
- Sources: https://senseis.xmp.net/?CapturingTechniques; https://senseis.xmp.net/?Tesuji
- Links: IS_A tesuji; PART_OF capturing
- Terms: en Capturing tesuji / Capturing technique
- UNSURE: No Japanese, Chinese or Korean name for the family was found on the three term pages; Sensei's Library uses the English index titles 'Capturing techniques' and the 'Capturing' section of its Tesuji page.
### sacrifice-tesuji (Technique, direct)
- Definition: The family of tesuji in which a player gives up one or more stones on purpose, so that the capture leaves the opponent worse off: short of liberties, with a false eye, in poor shape, or sealed in.
- Band: -; detectability: medium (Detected through its member techniques, which show up as stones given up and the gain that follows.)
- Sources: https://senseis.xmp.net/?AspectsOfSacrifice; https://senseis.xmp.net/?Tesuji
- Links: IS_A tesuji; PART_OF capturing; USES sacrifice
- Terms: en Sacrifice tesuji
- UNSURE: No Japanese, Chinese or Korean name for the family was found. Sensei's Library groups these under 'Aspects of Sacrifice: How to Sacrifice' (squeeze, throw-in, crane's nest, under the stones), not under a named tesuji family.
- UNSURE: PART_OF capturing is narrower than the sources: the same page lists sacrifice for influence, sabaki and ko, which lie outside capturing.
### liberty-tesuji (Technique, direct)
- Definition: The family of tesuji that work through liberties: gaining liberties for one's own stones, taking them from the opponent's, or exploiting a shortage of liberties so that a needed move becomes self-atari.
- Band: -; detectability: medium (Detected through its member techniques; liberty counts before and after a move are exact.)
- Sources: https://senseis.xmp.net/?GiveMeLiberties; https://senseis.xmp.net/?Tesuji; https://senseis.xmp.net/?ShortageOfLiberties
- Links: IS_A tesuji; PART_OF capturing
- Terms: en Liberty tesuji
- UNSURE: Sensei's Library's nearest grouping is 'Shortage of Liberties Tesuji' on its Tesuji page (snapback, belly attachment and others) and the 'Give me liberties' path; neither names a family covering liberty gain as well. No CJK term for the family was found.
- UNSURE: Liberty tesuji also matter in capturing races; PART_OF capturing follows the task, and capturing-race may fit equally well.
### ladder (Technique, direct)
- Definition: A capturing technique in which the attacker keeps putting the chased chain in atari, and each escape gains only one liberty, so the chain never has more than two. It succeeds if the chain runs into the edge or the attacker's stones, and fails if stones in its path give the defender more liberties.
- Band: 25k-15k; detectability: high (Whether a ladder works can be read out by a short forced search of ataris and escapes; KataGo also gives ladder status to its network as an input.)
- Sources: https://senseis.xmp.net/?Ladder; https://senseis.xmp.net/?NetVersusLadder; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: IS_A capturing-tesuji; REQUIRES liberties; SERVES capture; CONTRASTS_WITH net
- Terms: en Ladder; ja シチョウ (しちょう); zh 征子 (zhēng zǐ); zh 征 (zhēng); zh 扭羊头/扭羊頭 (niǔ yáng tóu); ko 축
- UNSURE: Sensei's Library notes the general problem is PSPACE-complete; real ladders on 19x19 are short to read, but unusual bending ladders may defeat a simple detector.
### ladder-breaker (Technique, direct)
- Definition: A stone in the path of a ladder that changes its outcome, most often one that lets the chased stones escape. Because a ladder's result depends on distant stones, a move that also works as a ladder breaker can serve two purposes, and the presence or absence of one can decide which local sequences are playable.
- Band: 15k-8k; detectability: high (Compare the ladder's outcome with and without the stone; a move that flips the outcome is a ladder breaker.)
- Sources: https://senseis.xmp.net/?LadderBreaker; https://senseis.xmp.net/?NetVersusLadder; Sakata Eio, Modern Joseki and Fuseki, Vol. 2 (trans. R. Bozulich); Fairbairn, Invitation to Go; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; REQUIRES ladder; SUPPORTS direction-of-play
- Terms: en Ladder breaker; ja シチョウアタリ (しちょうあたり); zh 引征 (yǐn zhēng); ko 축머리
- UNSURE: Sources disagree on scope: Sakata's Modern Joseki and Fuseki (as quoted) limits it to a stone that spoils the ladder; Fairbairn's Invitation to Go and other contributors allow stones of either colour.
- UNSURE: Korean 축머리 comes from the Ladder Breaker page, not the Korean term page; the page gives the romanisation 'chuk mŏri', so no McCune-Reischauer form is supplied.
- UNSURE: The Chinese term page gives 引征 with no separate traditional form; hant is set equal to hans.
### loose-ladder (Technique, direct)
- Definition: A capturing sequence like a ladder, but the chased chain is held to at most three liberties and brought back to two after each attacking move, instead of being kept in atari. The attacker's own stones need enough liberties throughout, and a successful loose ladder usually ends in an ordinary ladder or capture.
- Band: 8k-1d; detectability: medium (Recognisable as a forced chase in which the chased chain alternates between three and two liberties; telling it from a net needs the whole sequence.)
- Sources: https://senseis.xmp.net/?LooseLadder; https://senseis.xmp.net/?LooseLadder%2FDiscussion; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; REQUIRES ladder; OVERLAPS_WITH net ("Both capture without a run of ataris. A loose ladder removes one liberty of the chased chain with each attacking move and keeps chasing; a net is placed so that the chain cannot increase its liberties whichever way it runs, and then waits."); RESULTS_IN ladder
- Terms: en Loose ladder; ja ユルミシチョウ (ゆるみしちょう); ja ダメ空きシチョウ (だめあきしちょう); zh 缓征/緩徵 (huǎn zhēng); zh 缓征子/緩徵子 (huǎn zhēng zǐ); zh 缓气征吃 (huǎnqì zhēngchī); ko 빈축
- UNSURE: The boundary with net is disputed on the Loose Ladder discussion page: one contributor calls a loose ladder a specific kind of net, another defines a net as preventing any liberty gain, and a third says the two differ because a loose ladder removes a liberty with every move.
- UNSURE: Korean 빈축 comes from the Loose Ladder page, not the Korean term page.
- UNSURE: The Chinese term page gives 缓气征吃 with no traditional form; hant is set equal to hans.
### net (Technique, direct)
- Definition: A capturing technique that surrounds stones loosely, leaving gaps the defender cannot use because the attacker can block whichever one the defender tries. It does not depend on a chain of ataris, so distant stones cannot rescue the captured stones as they can in a ladder.
- Band: 20k-12k; detectability: medium (A net shows when a move leaves the target with two or more liberties yet every escape is read to fail; it needs local reading rather than a pattern match.)
- Sources: https://senseis.xmp.net/?Net; https://senseis.xmp.net/?NetVersusLadder; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: IS_A capturing-tesuji; REQUIRES reading; SERVES capture
- Terms: en Net; ja 下駄 (げた); zh 枷 (jiā); zh 枷吃 (jiā chī); ko 장문
- UNSURE: The Japanese term page also lists 掛け (kake, 'press' or 'net') and アシダ (ashida, a net around more than one stone); they were left out because one has two senses and the other is a narrower variant.
- UNSURE: Sensei's Library's Net versus ladder page says a net is usually preferred to a ladder but gives exceptions; that preference is positional and is not written into the definition.
### double-atari (Technique, direct)
- Definition: A move that puts two separate chains in atari at once, so the opponent can save at most one of them. It is the simplest form of double threat.
- Band: 25k-20k; detectability: high (Exact from the board: a move after which two different opposing chains have one liberty each.)
- Sources: https://senseis.xmp.net/?DoubleAtari; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; IS_A double-threat; SERVES capture
- Terms: en Double atari; ja 両アタリ (りょうあたり); zh 双吃/雙吃 (shuāng chī); zh 双打吃/雙打吃 (shuāng dǎ chī); zh 双打/雙打 (shuāng dǎ); zh 双叫吃/雙叫吃 (shuāng jiào chī)
- UNSURE: No Korean term found: the Double Atari page gives only a romanisation, 'dansol', without Hangul, and the Korean term page has no entry.
### snapback (Technique, direct)
- Definition: A capturing technique in which a player offers a stone that the opponent can capture, but the capture leaves the capturing stones with one liberty, so they are taken back at once. It is often set up with a throw-in.
- Band: 20k-12k; detectability: high (Recognisable once it happens: a capture of one stone followed at once by a recapture, on the same point, of the capturing chain.)
- Sources: https://senseis.xmp.net/?Snapback; https://senseis.xmp.net/?ShortageOfLiberties; Davies, Tesuji (Elementary Go Series); https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: IS_A capturing-tesuji; USES throw-in; SERVES capture; APPLIED_IN life-and-death; APPLIED_IN capturing-race
- Terms: en Snapback / Snap-back; ja 打って返し (うってがえし); zh 倒扑/倒撲 (dào pū); ko 환격
- UNSURE: The Snapback page writes the Japanese as 打手返し; the Japanese term page has 打って返し, which is used here.
- UNSURE: The hyphenated 'snap-back' is attributed by Sensei's Library to Davies' Tesuji; the book was not consulted directly.
- UNSURE: Not every snapback is set up by a throw-in; the Snapback page shows another way, so USES throw-in describes the common case.
### connect-and-die (Technique, direct)
- Definition: A capturing technique in which stones are put in atari so that connecting them to their friends only makes a larger chain that is still in atari, and the whole chain is lost. Throw-ins are often used to set it up.
- Band: 15k-8k; detectability: high (Exact from the board: a chain in atari whose only extending or connecting move leaves the merged chain still in atari.)
- Sources: https://senseis.xmp.net/?Oiotoshi; https://senseis.xmp.net/?ShortageOfLiberties; Gokyo Shumyo; Segoe and Go Seigen, Tesuji Dictionary; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; REQUIRES shortage-of-liberties; SERVES capture; OVERLAPS_WITH cranes-nest ("The crane's nest is described as a classic special case of connect-and-die: it names one opening shape and key move, while connect-and-die names the general mechanism of connecting into atari.")
- Terms: en Connect and die / Serial atari; ja 追い落とし (おいおとし); ja トントン (とんとん); ja バタバタ (ばたばた); zh 接不归/接不歸 (jiē bù guī); ko 촉촉수
- UNSURE: Korean 촉촉수 comes from the Oiotoshi page, not the Korean term page.
### throw-in (Technique, direct)
- Definition: A stone sacrificed inside the opponent's position, at a point the opponent needs to fill or connect, so that capturing it leaves a false eye, fewer liberties, or a shape open to a snapback, connect-and-die or squeeze. Unlike a plain self-atari, the stone is given up on purpose for that follow-up; unlike nakade, it is not played inside a real eye.
- Band: 15k-8k; detectability: high (A self-atari stone inside the opponent's shape that is captured and followed by a gain; the follow-up separates it from a losing self-atari.)
- Sources: https://senseis.xmp.net/?ThrowIn; https://senseis.xmp.net/?AspectsOfSacrifice; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A sacrifice-tesuji; SERVES capture; APPLIED_IN life-and-death; APPLIED_IN capturing-race; APPLIED_IN connection-and-cutting
- Terms: en Throw-in; ja 放り込み (ほうりこみ); ja 打ち欠き (うちかき); zh 扑/撲 (pū); ko 먹여 치기
- UNSURE: Korean 먹여 치기 comes from the Throw-in page, not the Korean term page.
- UNSURE: The term page also lists the verb 食わせる (kuwaseru, 'feed') for playing a throw-in; it was left out as a verb form.
- UNSURE: The Chinese term page warns of the false friend 扑 (throw-in) and 倒扑 (snapback); keep them apart in search.
### squeeze (Technique, direct)
- Definition: A sequence that combines sacrifices with forcing moves, usually ataris, so that the opponent fills their own liberties and gathers into an inefficient clump. It can capture stones, seal a group in, or gain outside shape with sente.
- Band: 10k-1d; detectability: medium (Seen as a run of sacrifices and ataris after which the opponent's chain is a solid clump with few liberties; judging whether it was intended needs the outcome.)
- Sources: https://senseis.xmp.net/?Squeeze; https://senseis.xmp.net/?AspectsOfSacrifice; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; IS_A sacrifice-tesuji; USES throw-in; USES sacrifice; SERVES capture; APPLIED_IN capturing-race
- Terms: en Squeeze / Squeeze tesuji; ja 絞り (しぼり); zh 滚打/滾打 (gǔn dǎ); zh 滚包/滾包 (gǔn bāo); zh 滚打包收/滾打包收 (gǔn dǎ bāo shōu)
- UNSURE: The task notes that Japanese shibori and the Chinese compound 滚打包收 may differ in width. The fetched pages give 滚打, 滚包 and 滚打包收 all as 'squeeze' and do not discuss a difference, so the difference is not confirmed here.
- UNSURE: The Squeeze page shows squeezes used for shape and territory as well as capture, so IS_A capturing-tesuji covers only part of its uses.
- UNSURE: Korean 조여 붙이다 comes from the Squeeze page and is a verb phrase, not a noun; it may not be the usual Korean name.
- UNSURE: The term page also lists named variants (two-stone edge squeeze 石塔シボリ, and 西洋絞り 'Western squeeze', an ineffective squeeze); they were not added to this node.
### under-the-stones (Technique, direct)
- Definition: A tesuji in which a player lets some of their own stones be captured on purpose, then plays in the space the capture leaves, to cut, capture or make an eye. Plays such as nakade and the throw-in, which also land in captured space, are counted separately.
- Band: 5k-1d; detectability: high (Visible in the move history after the fact: a capture of the player's stones followed by a play on one of the emptied points that gains.)
- Sources: https://senseis.xmp.net/?UnderTheStones; https://senseis.xmp.net/?AspectsOfSacrifice; https://senseis.xmp.net/?Tesuji; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: IS_A capturing-tesuji; USES sacrifice; APPLIED_IN life-and-death; SERVES live; SERVES kill
- Terms: en Under the stones; ja 石の下 (いしのした); ja 跡切り (あとぎり); zh 倒脱靴/倒脫靴 (dào tuō xuē); zh 脱骨/脫骨 (tuō gǔ); ko 후절수
- UNSURE: Sensei's Library's Tesuji page files under the stones under 'Defending', not 'Capturing'; IS_A capturing-tesuji follows the task. Its own page shows it used to live and lists it on the killing-techniques path.
- UNSURE: Band given as 5k-1d because the brief's '5k-dan' is not a band format; adjust if needed.
### cranes-nest (Technique, direct)
- Definition: A classic tesuji for capturing three (sometimes four) stones that are trying to escape and connect, with the key move on the point of symmetry between them. Whichever way the defender connects, the stones fall into connect-and-die.
- Band: 12k-5k; detectability: medium (A known local pattern of three escaping stones and the symmetric key move; matching needs the surrounding stones to confirm the capture works.)
- Sources: https://senseis.xmp.net/?CranesNest; https://senseis.xmp.net/?Net; https://senseis.xmp.net/?ShortageOfLiberties; https://senseis.xmp.net/?AspectsOfSacrifice; Gokyo Shumyo; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; USES throw-in; SERVES capture; OVERLAPS_WITH net ("Both stop stones from escaping without a run of ataris. A net encloses one or two stones with blocking points; the crane's nest handles a larger group a plain net cannot hold and finishes with connect-and-die.")
- Terms: en Crane's nest / Crane's nest tesuji; ja 鶴の巣ごもり (つるのすごもり); zh 乌龟不出头/烏龜不出頭 (wū guī bù chū tóu)
- UNSURE: The Crane's Nest page writes the Japanese as 鶴の巣籠り; the term page has 鶴の巣ごもり, which is used here.
- UNSURE: Korean 호리병 comes from the Crane's Nest page, which marks it '(uncommon?)'.
- UNSURE: USES throw-in follows the task; the Crane's Nest page itself does not name a throw-in, though it lists the technique under 'Aspects of Sacrifice'.
### golden-chicken (Technique, direct)
- Definition: An edge tesuji, named in Chinese, in which a descent splits the opponent's stones in two so that approaching either side to capture would be self-atari. It is a special case of double shortage of liberties and can decide capturing races and life-and-death fights at the edge.
- Band: 12k-5k; detectability: high (Exact from the board: after a descent at the edge, both of the opponent's approach points are self-atari.)
- Sources: https://senseis.xmp.net/?GoldenChickenStandingOnOneLeg; https://senseis.xmp.net/?DoubleShortageOfLiberties; Weird and Wonderful, Volume 1: Extraordinary Moves by Professional Go Players; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; REQUIRES shortage-of-liberties; USES descent; APPLIED_IN life-and-death; APPLIED_IN capturing-race; SERVES capture
- Terms: en Golden chicken standing on one leg / Golden rooster standing on one leg / Golden chicken; zh 金鸡独立/金雞獨立 (jīn jī dú lì)
- UNSURE: No Japanese or Korean term found for this specific shape. The Double shortage of liberties page gives 両オス手なし (ja) and 양자충 (ko) for the general concept and also lists 金鸡独立 there, while the Golden Chicken page calls the shape a specific case; the general terms were not attached here.
- UNSURE: The Chinese term page glosses 金鸡独立 as 'double shortage of liberties', which is wider than this node.
### oshitsubushi (Technique, direct)
- Definition: A life-and-death tesuji in which a player plays atari so that the opponent cannot connect the stones they need to spoil an eye, because connecting would be suicide or self-atari. The player later captures those stones and keeps the eye.
- Band: 10k-3k; detectability: high (Exact from the board: after the atari, the opponent's connecting point is suicide or self-atari.)
- Rules note: Where self-capture (suicide) is legal, the opponent may connect and remove their own stones; the Oshi-tsubushi page notes this can then act as a ko threat, so the outcome depends on the rule set.
- Sources: https://senseis.xmp.net/?Oshitsubushi; https://senseis.xmp.net/?ShortageOfLiberties; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; APPLIED_IN life-and-death; REQUIRES shortage-of-liberties; SERVES live
- Terms: en Oshitsubushi / Squashing push; ja 押し潰し (おしつぶし); zh 胀牯牛/脹牯牛 (zhàng gǔ niú); zh 胀死牛/脹死牛 (zhàng sǐ niú)
- UNSURE: The Korean entry on the Oshi-tsubushi page is '-', and the Korean term page has none.
- UNSURE: There is no agreed English term; Robert Jasiek uses 'internal liberty shortage', and 'crush' or 'squash' are also seen.
- UNSURE: IS_A capturing-tesuji follows the task; the technique's purpose is to live, and the stones captured are a means.
### driving-tesuji (Technique, pooled)
- Definition: A tesuji in which ataris drive the opponent's stone into their own stones, so that it connects in a way that damages their shape or liberties and leaves the driver with forcing moves. A typical form is atari, extend and bump; choshi is a broader term for such sequences.
- Band: 20k-10k; detectability: medium (A run of ataris in one direction that ends with the chased stones bumping their own; telling it from a plain chase needs the gain that follows.)
- Sources: https://senseis.xmp.net/?DrivingTesuji; https://senseis.xmp.net/?Tesuji; Davies, Tesuji (Elementary Go Series)
- Links: IS_A capturing-tesuji; USES sacrifice
- Terms: en Driving tesuji
- UNSURE: The task glosses it as chasing stones towards one's own strength or the edge. The Driving Tesuji page shows something narrower: ataris that push the opponent into their own stones to damage shape and gain sente; the definition follows the page.
- UNSURE: Sensei's Library files it under 'Cutting techniques' and, on the Tesuji page, under 'Attacking', not 'Capturing'; IS_A capturing-tesuji may be the wrong parent.
- UNSURE: No Japanese, Chinese or Korean term found; the page gives none.
- UNSURE: The page says the band of play is 'Advanced'; the 20k-10k band from the task may be low.
### hane-at-head-of-two (Technique, direct)
- Definition: A hane at the end of two of the opponent's stones in a row, facing the centre, which blocks their path and pushes them down. A proverb stresses that the move is often very large; whether it is right depends on the position, including the cutting points it leaves.
- Band: 20k-12k; detectability: high (High as a pattern (a hane at the end of two stones in a line); lower as an intent, since the reason for the move is often influence rather than capture.)
- Sources: https://senseis.xmp.net/?HaneAtTheHeadOfTwoStones; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; APPLIED_IN fighting; USES hane
- Terms: en Hane at the head of two stones / Hane at the head; ja 二子の頭は見ずハネよ (にもくのあたまはみずはねよ); zh 二子头必扳/二子頭必扳 (èr zǐtou bì bān)
- UNSURE: Sensei's Library treats this as a shape and fighting proverb about influence and pushing the opponent down, not a capturing tesuji; IS_A capturing-tesuji follows the task and may be the wrong parent (fighting or shape may fit better).
- UNSURE: Both CJK forms are proverbs ('hane at the head of two stones without looking'; 'two stones' head, must hane'), not neutral names. The Japanese is from the Hane at the Head page, not the term page, and is not marked preferred; the term page's 頭ハネ (atama-hane, 'hane at the higher side') is a different, wider term.
- UNSURE: The Korean entry on the page is '-'; none found.
### belly-attachment (Technique, pooled)
- Definition: An attachment against the side, or 'belly', of two enemy stones in a row, which takes one of their liberties and makes two follow-up points miai. It can be used to capture, live, connect, seal in or break through.
- Band: 5k-1d; detectability: medium (The geometry is exact; whether it was played for its miai effect needs reading of the follow-ups.)
- Sources: https://senseis.xmp.net/?BellyAttachment; https://senseis.xmp.net/?Tesuji; Segoe and Go Seigen, Tesuji Dictionary; https://senseis.xmp.net/?JapaneseGoTerms
- Links: IS_A capturing-tesuji; USES attachment; REQUIRES shortage-of-liberties; OVERLAPS_WITH nose-tesuji ("Both are attachments that take a liberty and make two points miai. The belly attachment is played against the side of two stones in a row; the nose tesuji is played at the end of a stone or line.")
- Terms: en Belly attachment; ja 腹ヅケ (はらづけ); ko 배붙임
- UNSURE: Some sources call the same move a clamp (hasami-tsuke): Sakata's Go no Tsume to Yose and the Segoe/Go Seigen Tesuji Dictionary (Clamp problem 11), as quoted by Sensei's Library.
- UNSURE: The Chinese entry on the page is '-'; none found.
- UNSURE: Korean 배붙임 comes from the Belly attachment page, not the Korean term page.
### nose-tesuji (Technique, pooled)
- Definition: An attachment at the end, or 'nose', of a stone or short line of stones, which takes one of its liberties and makes two follow-up points miai. With supporting stones nearby it can capture, and it can also act as an inducing or sealing move.
- Band: 5k-1d; detectability: medium (The geometry is exact; whether it worked as a double threat needs reading of the two follow-up points.)
- Sources: https://senseis.xmp.net/?NoseTesuji; https://senseis.xmp.net/?Tesuji; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A capturing-tesuji; IS_A double-threat; USES attachment
- Terms: en Nose tesuji / Nose attachment; ja 鼻ヅケ (はなづけ); zh 鼻顶/鼻頂 (bí dǐng)
- UNSURE: The Korean entry on the page is '-'; none found.
- UNSURE: Sensei's Library files it under 'Miai Tesuji', which supports IS_A double-threat; IS_A capturing-tesuji is less direct, as its examples include sealing in and rescuing stones.
- UNSURE: Band given as 5k-1d because the brief's '5k-dan' is not a band format.
### sending-two-returning-one (Technique, direct)
- Definition: A repeating sequence in which a player puts two stones in self-atari, lets them be captured, then recaptures one stone, which returns the board to an earlier position. It is a special case of 'capture two, recapture one', and what happens if it is repeated depends on the rule set.
- Band: -; detectability: high (Recognisable as a cycle: the same whole-board position recurs after two stones are captured and one recaptured.)
- Rules note: Under area scoring the cycle costs nothing, so a rule restricting repetition (such as superko) is needed to end the game; under Japanese-style territory scoring each cycle gives the opponent a prisoner, and the no-result rules then apply. Outcomes differ between rule sets.
- Sources: https://senseis.xmp.net/?SendingTwoReturningOne; https://senseis.xmp.net/?CaptureTwoRecaptureOne
- Links: IS_A capturing-tesuji; USES sacrifice; APPLIED_IN ko
- Terms: en Sending two, returning one / Send two, return one
- UNSURE: The pages treat it as a rules and repetition matter, not a tactic for capturing; IS_A capturing-tesuji follows the task and is doubtful.
- UNSURE: APPLIED_IN ko follows the task; the Capture two, recapture one page states that the related sequence is not a ko. The ko domain is used here because it covers repetition and superko.
- UNSURE: No Japanese, Chinese or Korean term found. The Chinese 打二还一 ('capture two, recapture one') names the wider sequence, not this one, so it was not used.
- UNSURE: The brief gives the band as 'dan'; 1d-5d is a guess at that format.

## Fragment 1a-fundamentals

### shortage-of-liberties (Concept, direct)
- Definition: The state in which stones have so few liberties that a move their owner needs (to make an eye, connect, approach or escape) would be self-atari or suicide, so the move cannot be played. It is modelled here as the state; the tesuji that create or exploit it are separate nodes that require it.
- Band: 15k-8k; detectability: high (The state is found from liberty counts and a check whether the owner's needed move would be self-atari or illegal; judging that it caused a result needs a short search, so that use is medium.)
- Sources: https://senseis.xmp.net/?ShortageOfLiberties; https://senseis.xmp.net/?Tesuji
- Links: PART_OF fundamentals; APPLIED_IN capturing-race; APPLIED_IN life-and-death; APPLIED_IN capturing; APPLIED_IN connection-and-cutting; REQUIRES liberties
- Terms: en Shortage of Liberties; ja ダメ詰まり (だめづまり); ja ダメヅマリ (だめづまり); zh 气紧/氣緊 (qì jǐn); ko 자충
- UNSURE: Sources use the term both for a state and for a category of tesuji (the SL Tesuji page has a 'Shortage of Liberties Tesuji' section and also lists it under attacking tesuji); this node models only the state, as instructed.
- UNSURE: Korean 자충 is given on the SL Shortage of Liberties page, but the Korean Go Terms page glosses 자충 as a self-atari spot or a move that fills one's own liberties. The sense may be narrower or different; MR Chach'ung is taken from the Korean Go Terms page entry for the same word.
- UNSURE: APPLIED_IN capturing and connection-and-cutting are my additions, based on the page's applications (snapback, oiotoshi, ladder) and its example of being unable to cut because of short liberties.
- UNSURE: Possible OVERLAPS_WITH liberty-tesuji is not written here: it would be stored from liberty-tesuji (sorts first), which another agent writes.
### vital-point (Concept, direct)
- Definition: The key point of a local shape, which matters to both sides: whoever takes it gains most, and the other side's shape suffers. In life and death it is the point where a move kills the group or makes it live.
- Band: 20k-10k; detectability: medium (In life-and-death positions the vital point can be found by checking which move changes the group's status; for shape in open positions it needs an engine comparison of the candidate points.)
- Sources: https://senseis.xmp.net/?VitalPoint
- Links: PART_OF fundamentals; APPLIED_IN life-and-death; APPLIED_IN shape; SERVES kill; SERVES live
- Terms: en Vital Point / Key Point; ja 急所 (きゅうしょ); zh 要点/要點 (yào diǎn); ko 급소
- UNSURE: The SL page uses 'vital point' at three scales: a local shape point, a life-and-death key point (traditionally also called nakade there), and occasionally the key point of the whole board (tennouzan). The definition covers the first two only.
- UNSURE: Korean 급소 comes from the SL Vital point page header; it is not on the Korean Go Terms page, and no McCune-Reischauer form is given.
- UNSURE: Japanese 必争点 (hissōten, 'vital point both sides should fight for') is on the Japanese terms page but reads as a whole-board urgent point, so I left it out.
- UNSURE: Links to nakade, eye-space and shape-point (later slices) are deferred.
### double-threat (Concept, direct)
- Definition: A single move that sets up two separate follow-ups, so that the opponent can stop only one of them and the other succeeds. The two follow-ups are miai; double atari, a double peep and a double ladder breaker are common forms.
- Band: 20k-10k; detectability: medium (Found by checking whether a move creates two threats (captures, cuts, connections, eyes) that no single reply answers both of; this needs a short search.)
- Sources: https://senseis.xmp.net/?DoubleThreat; https://senseis.xmp.net/?Tesuji; Davies, Tesuji (Elementary Go Series, vol. 3); https://senseis.xmp.net/?TesujiTheBook
- Links: PART_OF fundamentals; APPLIED_IN capturing; APPLIED_IN life-and-death; APPLIED_IN connection-and-cutting; REQUIRES reading
- Terms: en Double Threat
- UNSURE: No Japanese, Chinese or Korean term for double threat was found on the three term pages or on the SL Double threat page.
- UNSURE: SL also describes a second kind of double threat: a point that is a threat whichever player takes it (for example a double ko threat). The definition covers only the first, main sense.
- UNSURE: SL lists double threat among 'miai tesuji', and Davies has a 'Double-Threat Tesuji' chapter; I kept it as a Concept under fundamentals rather than a tesuji, because double threats also occur in ordinary strategic play.
- UNSURE: APPLIED_IN connection-and-cutting rests on the SL example of a move threatening to connect on both sides; APPLIED_IN capturing rests on double atari being a form of it.
### move-order (Concept, pooled)
- Definition: Choosing the order in which to play a set of moves, especially forcing moves, so that each one gets the reply it needs before the opponent's options change. Playing the same moves in the wrong order can give the opponent a better answer and lose points, tempo or a whole fight.
- Band: 10k-dan; detectability: low (Needs an engine to compare the player's sequence with the same moves in other orders; a single game record rarely shows which order the player considered.)
- Sources: https://senseis.xmp.net/?MoveOrder; https://senseis.xmp.net/?Tejun
- Links: PART_OF fundamentals; REQUIRES reading; APPLIED_IN endgame; APPLIED_IN joseki; OVERLAPS_WITH timing ("Move order is about sequencing a known set of moves in one exchange; timing is about when in the game to play a move at all, including leaving it for later. The SL Tejun page notes that 'timing' is used where no well-defined sequence exists.")
- Terms: en Move Order / Order of Play; ja 手順 (てじゅん); zh 手顺/手順 (shǒu shùn); ko 수순
- UNSURE: The Chinese Go Terms page glosses 手顺 as 'sequence', not 'order of play'; the SL Order of play and Tejun pages give it for this idea. The Order of play page also lists 次序 and 顺序, which the terms page marks as general words for 'sequence', so I left them out.
- UNSURE: Korean 수순 is from the SL Order of play page (the Tejun page gives the hanja 手順 with reading susun); it is not on the Korean Go Terms page.
- UNSURE: Japanese 手順 also means simply 'a series of moves' (Japanese terms page sense 1).
- UNSURE: APPLIED_IN joseki and endgame follow the two worked examples on the Order of play page. The existing endgame-order node probably overlaps; that edge would be stored from endgame-order, so I did not write it.
### atari (Pattern)
- Definition: The state of a stone or chain that has one liberty left, so that the opponent could capture it with the next move. It is a state that a player may find their own stones in or may create against the opponent's; the player is never scored for using or avoiding atari as such, only for whether the move was right in its position.
- Band: -; detectability: high (Read directly from the board: any chain with exactly one liberty.)
- Sources: https://senseis.xmp.net/?Atari; StoneMind Ontology Design Specification
- Links: EXERCISES liberties; EXERCISES capture; EXERCISES escape; OVERLAPS_WITH shortage-of-liberties ("Atari is only the one-liberty state of a chain. Shortage of liberties is the wider condition in which too few liberties stop a needed move; it often ends in atari, but a chain in atari is not always short of liberties in that sense, and a shortage can bite while a chain still has two liberties.")
- Terms: en Atari; ja 当たり (あたり); ja アタリ (あたり); zh 打吃 (dǎ chī); zh 叫吃 (jiào chī); zh 打 (dǎ); ko 단수
- UNSURE: Choice of 当たり over アタリ as the preferred Japanese form follows the order on the Japanese terms page; Go literature often writes アタリ.
### connection-tesuji (Technique, direct)
- Definition: The family of tesuji whose aim is to link one's own groups or to cut the opponent's groups apart, such as bridging underneath, wedging and crosscutting.
- Band: -; detectability: medium (Pooled from its members; whether a move linked or separated groups follows from the board before and after a short sequence.)
- Sources: https://senseis.xmp.net/?Tesuji; https://senseis.xmp.net/?ConnectingTechniques; https://senseis.xmp.net/?CuttingTechniques; Davies, Tesuji (Elementary Go Series, vol. 3); https://senseis.xmp.net/?TesujiTheBook; StoneMind Ontology Design Specification
- Links: IS_A tesuji; PART_OF connection-and-cutting; SERVES connect; SERVES cut
- Terms: en Connection Tesuji
- UNSURE: No source names this family as a single term in any language. SL splits the ground into 'Connecting techniques' and 'Cutting techniques' pages, and Davies into two chapters ('Linking Groups Together', 'Cutting Groups Apart'). The English name is the ontology's own.
- UNSURE: Detectability 'medium' is my judgement for a family node; the task gave none.
### crosscut (Technique, direct)
- Definition: A cut played against a diagonal so that the two players' stones form a cross, each side having two stones that touch the other's diagonally. It is usually an answer to a hane and leads at once to a fight in which all four groups are short of liberties.
- Band: 15k-8k; detectability: high (The cross of four stones, two of each colour in diagonal pairs, is recognised directly from the board.)
- Sources: https://senseis.xmp.net/?Crosscut; https://senseis.xmp.net/?CuttingTechniques
- Links: IS_A connection-tesuji; SERVES cut; USES cutting-move; APPLIED_IN fighting; SUPPORTS sabaki; EXPRESSES calm-fighting right
- Terms: en Crosscut / Cross-cut; ja 切り違い (きりちがい); ja キリチガイ (きりちがい); ja 切り違え (きりちがえ); zh 扭断/扭斷 (niǔ duàn); zh 扭十字 (niǔ shí zì)
- UNSURE: SL files the crosscut under shape and basic cutting techniques, not under tesuji; it is placed under connection-tesuji because the design document does. As a shape it would arguably be a Pattern, with the tesuji being the choice to crosscut.
- UNSURE: No Korean term found (the SL Cross-Cut page leaves Korean blank).
- UNSURE: EXPRESSES calm-fighting (right, 0.5) rests on SL calling it typically the most aggressive answer to a hane.
- UNSURE: SUPPORTS sabaki rests on one sentence on the SL page.
### watari (Technique, direct)
- Definition: Connecting stones near the edge by passing underneath the opponent's stones, usually on the first or second line and sometimes the third, so that the opponent cannot block the link. It joins stones that would otherwise be cut off, and in the endgame it also reduces the opponent's territory.
- Band: 12k-5k; detectability: medium (A connecting move on the first three lines that links two own strings beneath an opponent string can be found from the board; confirming the link holds needs a short search.)
- Sources: https://senseis.xmp.net/?Watari; https://senseis.xmp.net/?ConnectingTechniques; https://senseis.xmp.net/?JapaneseGoTerms
- Links: IS_A connection-tesuji; SERVES connect; APPLIED_IN endgame
- Terms: en Watari / Bridge Under / Undercut (connecting underneath along the edge); ja 渡り (わたり); ja ワタリ (わたり); zh 渡 (dù); zh 盘渡/盤渡 (pán dù)
- UNSURE: 'Undercut' is the owner's own word and is not used on any page I fetched; its sense is recorded as instructed. The `alt` entry is an object so that it can carry the sense; the merge step may need to handle that shape.
- UNSURE: 'Bridge Under' is an SL alias of the Watari page and the gloss of 渡 on the Chinese terms page. SL also lists 'Connecting Underneath' as an alias.
- UNSURE: No Korean term found (the SL Watari page leaves Korean blank).
- UNSURE: The territory-reducing role in the endgame is my reading of why it is APPLIED_IN endgame; the SL page itself shows only connection examples (and the poor man's watari, which gains few points).
### wedge-tesuji (Technique, direct)
- Definition: Playing into the gap between two of the opponent's stones that look connected, typically a one-space jump, to create cutting points or separate them; the same move can also link one's own stones on either side.
- Band: 15k-8k; detectability: high (The wedge itself is found directly from the board (a move between two opponent stones one space apart); whether it worked as a tesuji needs a short search, so the tesuji is medium.)
- Sources: https://senseis.xmp.net/?Wedge; https://senseis.xmp.net/?CuttingTechniques; https://senseis.xmp.net/?Tesuji
- Links: IS_A connection-tesuji; SERVES cut; SERVES connect; USES wedge
- Terms: en Wedge Tesuji; ja 割込み (わりこみ); ja ワリコミ (わりこみ); zh 挖 (wā)
- UNSURE: Warikomi and 挖 name the move form (wedge) as much as the tesuji; the wedge move-form node will probably carry the same terms as its preferred ones, so these are marked with a sense here.
- UNSURE: SERVES connect is added beyond the task because the SL Wedge page says a warikomi is used to connect one's own stones as well as to cut.
- UNSURE: The Korean Go Terms page lists 갈라침 as 'Wedge', but the SL Wedge page gives no Korean term and notes that English 'wedge' also means the splitting move (wariuchi); 갈라침 likely names the splitting move, so I left it out.
- UNSURE: Detectability is split: high for the move form, medium for the tesuji; the field holds 'high' with the split stated in detectionNote.
### reading (existing: terms added)
- UNSURE: 计算 is marked on the Chinese terms page as a general word (to count, calculate), with 'reading/analysis' given as one of its senses.
- UNSURE: No Korean term for reading on the Korean terms page (its 'Korean for Reading' section is about reading problem text, not Go reading).
### fundamentals (existing: terms added)
- UNSURE: 基本功 is marked on the Chinese terms page as a general word (basic skills), not a Go-specific term. No Japanese or Korean term found.
### connectivity (existing: terms added)
- UNSURE: No term added. Japanese 連絡 renraku ('strategic connection'), Chinese 连接 lián jiē ('connect') and Korean 연결 ('connect two groups') all name the act of connecting, which fits the goal connect better than this concept.
### cutting-points (existing: terms added)
- UNSURE: Already has Japanese 断点. No Chinese or Korean term for cutting point on the term pages (Chinese 断 and 切断, Korean 끊다 and 절단 mean the act of cutting).
### capturing (existing: terms added)
- UNSURE: No term added. Chinese 吃 chī and Japanese 取り tori mean 'capture' as an act, which fits the goal capture rather than this domain.
### connection-and-cutting (existing: terms added)
- UNSURE: No term naming this domain was found on the three term pages.

## Fragment 1a-goals-moveforms

### kill (Goal, direct)
- Definition: To make an opponent's group dead: leave it unable to form two eyes or a seki, so that it can be removed whenever the killer chooses. Killing does not need the stones to be taken off the board now.
- Band: -; detectability: high (In problems the goal comes from the collection ('Black to kill'). In games it must be inferred from the group's status before and after the sequence, which needs life-and-death reading or an engine ownership estimate, so it is harder there.)
- Rules note: Whether some unusual shapes count as dead (for example moonshine life or bent four in the corner) depends on the rule set.
- Sources: https://senseis.xmp.net/?Kill; https://senseis.xmp.net/?KillingVersusCapturing
- Links: OVERLAPS_WITH shrink-eye-space ("Shrinking eye space is one way of working towards a kill; killing is the end state, a group that cannot live, which may also be reached by cutting it off or winning a capturing race.")
- Terms: en Kill; ja 殺し (ころし); ja 殺す (ころす); zh 杀/殺 (shā); zh 杀棋/殺棋 (shā qí)
- UNSURE: No Korean term for 'kill' on the Korean Go Terms page, and the Kill page lists Korean as '-'.
- UNSURE: The Chinese page marks 杀 as a word not specific to Go; 杀棋 is the Go-specific form. I chose 杀 as preferred as the shorter form also given first on the Kill page.
### live (Goal, direct)
- Definition: To make one's own group safe from capture, usually by securing two eyes, or else by reaching a seki. A group counts as alive when the opponent cannot capture it even by moving first.
- Band: -; detectability: high (In problems the goal comes from the collection ('White to live'). In games it is inferred from the group's status before and after the sequence, which needs reading or an engine ownership estimate.)
- Rules note: Some special forms of life (moonshine life, groups involving double ko) are alive or dead depending on the rule set.
- Sources: https://senseis.xmp.net/?Life
- Links: OVERLAPS_WITH make-seki ("Seki is one way of living without two eyes; 'live' also covers independent life with two eyes, while 'make seki' names the narrower aim of reaching mutual life, which the attacker may also choose to avoid losing a capturing race.")
- Terms: en Live / Make life; ja 生き (いき); zh 做活 (zuò huó); zh 求活 (qiú huó); ko 살아있는
- UNSURE: The Korean term 살아있는 is an adjective ('alive') rather than a verb or noun for the aim of living; no McCune-Reischauer form is given.
- UNSURE: The term page also lists 活き as a second spelling of iki; I gave only 生き because both share one reading.
### capture (Goal, direct)
- Definition: To remove opponent stones from the board by occupying their last liberty, or to put them in a position where that cannot be prevented, as in a ladder or net.
- Band: -; detectability: high (In problems the goal comes from the collection. In games actual captures are exact rule events; stones that are trapped but not yet removed need reading to recognise.)
- Sources: https://senseis.xmp.net/?Capture; https://senseis.xmp.net/?KillingVersusCapturing; https://senseis.xmp.net/?Liberty
- Links: OVERLAPS_WITH kill ("Capturing removes stones by taking their liberties; killing means the group cannot live, which may be achieved without any capture, and a capture of a few stones may leave the rest of the group alive.")
- Terms: en Capture; ja 抜き (ぬき); ja 取る (とる); zh 吃 (chī); zh 提 (tí)
- UNSURE: The Capture page gives 'immobilising' (ladder, geta) as a second sense of capture; I included it as 'cannot be prevented'. Whether problem collections tag ladder problems 'capture' or something else is not confirmed.
- UNSURE: No Korean term found: the Capture page lists Korean as '-'.
### escape (Goal, direct)
- Definition: To get a threatened group out of an enclosure, by running into open space or linking to friendly stones, so that it is no longer in danger of being captured or killed where it stands.
- Band: -; detectability: high (In problems the goal comes from the collection. In games it needs a judgement that the group was enclosed before and free after, which depends on reading or an engine estimate.)
- Sources: https://senseis.xmp.net/?Escape; https://senseis.xmp.net/?Life
- Links: OVERLAPS_WITH live ("Escaping saves a group by moving it out to open space or to friends; living saves it in place by making eyes or seki. A group under attack often has both as options.")
- Terms: en Escape; zh 逃 (táo); zh 逃生 (táo shēng)
- UNSURE: The Escape page is a one-line stub; the definition draws also on the Life page's tactics for living.
- UNSURE: No stand-alone Japanese term (nige 逃げ) on the Japanese page: it appears only in compounds (nige-kou, nigekosu). No Korean term found.
### connect (Goal, direct)
- Definition: To join one's own stones or groups so that the opponent cannot separate them, either into one chain or by a link the opponent cannot break.
- Band: -; detectability: high (Solid connections are exact on the board; whether a looser link holds needs reading. In problems the goal comes from the collection.)
- Sources: https://senseis.xmp.net/?Connection; https://senseis.xmp.net/?Cut
- Links: OVERLAPS_WITH escape ("Connecting joins stones to friendly stones; escaping gets a group to safety, which may be done by connecting out or by running into open space.")
- Terms: en Connect / Connection; ja 継ぎ (つぎ); ja 連絡 (れんらく); zh 连接/連接 (lián jiē); zh 连/連 (lián); zh 粘 (nián); ko 연결
- UNSURE: Connect and cut are opposite aims; no relation is stored between them, as the brief asks.
### cut (Goal, direct)
- Definition: To separate opponent stones or groups so that they cannot join, usually to attack or capture one of the parts.
- Band: -; detectability: high (Separation of adjacent stones is exact on the board; whether a cut holds needs reading, since the cutting stones may themselves be captured. In problems the goal comes from the collection.)
- Sources: https://senseis.xmp.net/?Cut; https://senseis.xmp.net/?Connection
- Terms: en Cut; ja 切り (きり); zh 切断/切斷 (qiè duàn); ko 절단
- UNSURE: 切り (kiri) and 'Cut' name both this goal and the move form cutting-move; I gave the goal the noun of the aim and the move form the sense 'the move that cuts'.
### gain-liberties (Goal, direct)
- Definition: To increase the number of liberties of one's own chain or group, for example to survive a capturing race or to get out of atari.
- Band: -; detectability: high (Liberty counts are exact from the board, so a change can be measured; in problems the goal comes from the collection.)
- Sources: https://senseis.xmp.net/?Liberty; https://senseis.xmp.net/?Stretch
- Terms: en Gain Liberties / Increase liberties; zh 长气/長氣 (cháng qì); zh 延气/延氣 (yán qì); zh 宽气/寬氣 (kuān qì)
- UNSURE: No Japanese or Korean term for the aim of gaining liberties found on the term pages.
- UNSURE: The Liberty page notes that liberties can count points or moves; a raw count of empty points may not match the number of moves a race needs (approach moves, shared liberties).
### shrink-eye-space (Goal, pooled)
- Definition: To make an opponent group's eye space smaller, from outside or inside, so that it cannot form two eyes. It is the purpose served by eye-reducing techniques.
- Band: -; detectability: medium (In problems it is usually tagged as killing rather than on its own. In games the eye space before and after a move can be estimated from the board, but its boundary is not exact.)
- Sources: https://senseis.xmp.net/?EyeSpace; https://senseis.xmp.net/?KillingVersusCapturing
- Terms: en Shrink Eye Space
- UNSURE: No Japanese, Chinese or Korean term for the aim itself found on the term pages (only eye space: futokoro, 眼位, 궁도).
### gain-tempo (Goal, pooled)
- Definition: To keep or win the initiative while reaching a local aim, for example living or connecting in sente so that the next move can be played elsewhere.
- Band: -; detectability: low (Whether the opponent had to answer is visible, but whether the answer was needed and the local aim reached needs engine evaluation; problems seldom state this goal.)
- Sources: https://senseis.xmp.net/?Sente; https://senseis.xmp.net/?Tempo
- Terms: en Gain Tempo
- UNSURE: The Tempo page says 'tempo' is not an official Go term; the English name is borrowed from chess usage, which the Sente page also mentions.
- UNSURE: No Japanese, Chinese or Korean term for this aim found; 先手 (sente) names the existing node sente, not this goal.
### make-seki (Goal, direct)
- Definition: To reach mutual life: a position where groups of both colours share liberties that neither side can fill without being captured, so both stay on the board. Either the defender (to live) or the attacker (to avoid losing a race) may aim for it.
- Band: -; detectability: high (A finished seki can be recognised from the board by its shared liberties; in problems the goal comes from the collection.)
- Rules note: Scoring of points inside a seki differs between rule sets.
- Sources: https://senseis.xmp.net/?Seki; https://senseis.xmp.net/?Life
- Terms: en Make Seki; ja セキ (せき); zh 双活/雙活 (shuāng huó); zh 共活 (gòng huó); ko 빅
- UNSURE: These terms name seki itself; if a later slice adds a seki node they should be preferred there, with this node keeping them as a second sense.
- UNSURE: That the attacker may aim for seki to avoid losing a capturing race is my reading of the Seki page, not stated there in those words.
### win-ko (Goal, direct)
- Definition: To come out of a ko fight having resolved the ko in one's own favour, by capturing or connecting it after the opponent runs out of ko threats or chooses to give way.
- Band: -; detectability: high (Ko captures and their resolution are rule events visible on the board; in problems the goal is given by the collection, which may also record whether a ko counts as success.)
- Rules note: Repetitions other than the basic ko are handled differently under different rule sets (superko).
- Sources: https://senseis.xmp.net/?Ko
- Terms: en Win Ko / Win the ko
- UNSURE: No Japanese, Chinese or Korean term for winning a ko found on the term pages; they list ko, ko fight and ko threat only.
- UNSURE: Whether a problem answer that leads to ko counts as success varies by collection; this belongs to import conventions.
### hane (MoveForm)
- Definition: A move placed diagonally from one's own stone so that it bends around an opponent stone that is in contact with that stone, reaching around its head or side. It is typically played in reply to a contact play, and on the edge or in eye-space fights.
- Band: -; detectability: high (A geometric test on the stones around the new move: diagonal to a friendly stone and adjacent to an enemy stone that touches that friendly stone.)
- Sources: https://senseis.xmp.net/?Hane
- Terms: en Hane; ja ハネ (はね); zh 扳 (bān); ko 젖히다
- UNSURE: The term page also gives the kanji 跳ね with the same reading; I gave only ハネ to avoid two terms with one romanisation.
- UNSURE: The Sensei's Library definition is informal ('reaches around'); the exact geometric test (which stones must be present) is my own wording.
### descent (MoveForm)
- Definition: A move that stretches from one's own stone straight towards the edge of the board, usually from the third or second line down one line.
- Band: -; detectability: high (Adjacent to a friendly stone and one line nearer the edge than it.)
- Sources: https://senseis.xmp.net/?Descent; https://senseis.xmp.net/?Sagari; https://senseis.xmp.net/?Stretch
- Terms: en Descent; ja 下がり (さがり); zh 立 (lì)
- UNSURE: The Sagari page notes English speakers use 'sagari' more broadly than Japanese do, and that first-line descents are often called orikiri or sagarikiri in Japanese.
- UNSURE: No Korean term found (the Sagari page leaves Korean blank).
### attachment (MoveForm)
- Definition: A move played directly next to an opponent stone, touching it, without also being next to a friendly stone. It is common in invasions, joseki and sabaki.
- Band: -; detectability: high (Adjacent to at least one enemy stone and to no friendly stone.)
- Sources: https://senseis.xmp.net/?Attachment
- Terms: en Attachment / Contact play; ja ツケ (つけ); zh 碰 (pèng); zh 靠 (kào); zh 搭 (dā); ko 붙임
- UNSURE: The Chinese page lists three words for attaching (碰, 靠, 搭) with different nuances; choosing 碰 as preferred is a judgement.
- UNSURE: The page's definition excludes contact with friendly stones; some players use 'attachment' more loosely.
### clamp (MoveForm)
- Definition: An attachment to an opponent stone on the side opposite a friendly stone that already touches it, so the enemy stone is held between two stones. It appears in all phases, including as an endgame move on the second line.
- Band: -; detectability: high (An attachment whose enemy neighbour also touches a friendly stone on the opposite side, on the same line.)
- Sources: https://senseis.xmp.net/?Clamp
- Terms: en Clamp; ja ハサミツケ (はさみつけ); zh 夹/夾 (jiā)
- UNSURE: No Korean term found.
- UNSURE: The brief describes a clamp as an attachment between two enemy stones; Sensei's Library defines it as an attachment opposite one's own stone, which I followed.
### placement (MoveForm)
- Definition: A move played inside the opponent's group or area without touching any other stone. It is typical in life and death (at the vital point of an eye space), in invasions and in the endgame.
- Band: -; detectability: high (No adjacent stones of either colour, and located inside an area bounded mostly by the opponent; the boundary test is approximate.)
- Sources: https://senseis.xmp.net/?Placement
- Terms: en Placement; ja 置き (おき); zh 点/點 (diǎn); zh 透点/透點 (tòu diǎn); ko 치중
- UNSURE: The Korean term 치중 comes from the Placement page, not the Korean Go Terms page; that page lists 치중수 with disputed meanings, which I did not use.
- UNSURE: 'Inside the opponent's area' has no exact geometric boundary, so detection is less certain than for contact forms.
### wedge (MoveForm)
- Definition: A move played between two opponent stones that are one space apart on a line, touching both. It is typical where the opponent has made a one-space jump.
- Band: -; detectability: high (Adjacent to two enemy stones that lie on opposite sides of the move on one line.)
- Sources: https://senseis.xmp.net/?Wedge
- Terms: en Wedge; ja 割込み (わりこみ); zh 挖 (wā)
- UNSURE: English 'wedge' also names the splitting move on the side (wariuchi); this node is the warikomi sense only.
- UNSURE: The brief also mentions diagonally placed stones; the Wedge page describes the one-space-jump case, so I kept to that.
- UNSURE: The Korean page glosses 갈라침 as 'Wedge' without saying which sense; I left it out because it may be the wariuchi sense.
### peep (MoveForm)
- Definition: A move next to a gap in the opponent's shape, such as a one-space jump or a diagonal link, that threatens to push through or cut there on the next move. It is a forcing move, usually played expecting the opponent to connect.
- Band: -; detectability: high (Adjacent to an empty cutting point of an enemy link, with that point also adjacent to the move; whether it forces a reply is a separate, engine-based question.)
- Sources: https://senseis.xmp.net/?Peep
- Terms: en Peep; ja 覗き (のぞき); zh 刺 (cì); zh 觑/覷 (qù); ko 들여다보다
- UNSURE: The geometric test for 'next to a cutting point' is my own wording; the page defines the peep by its threat.
### cutting-move (MoveForm)
- Definition: A move played on the point that joins two opponent stones or groups, so that they can only be reunited by capturing the cutting stone. It is typically played at the gap of a diagonal or a hanging link.
- Band: -; detectability: high (The move occupies a point adjacent to two enemy chains that would otherwise connect there; solid cuts and crosscuts can be told apart by the friendly stones around the move.)
- Sources: https://senseis.xmp.net/?Cut
- Terms: en Cutting Move / Cut (the move that cuts); ja 切り (きり); zh 断/斷 (duàn); ko 끊다
- UNSURE: The Cut page also uses 'cut' for a looser separating move it calls 'separate'; this node covers the direct cut between stones in contact.
### extension (MoveForm)
- Definition: A move along the side that extends from one's own stones with several empty points between them, mostly in the opening, often on the same line as the existing stones. In common English 'extension' means the Japanese hiraki; a stone placed directly next to one's own is a stretch (nobi), not covered here.
- Band: -; detectability: high (Same or nearby line, along the edge, at a distance of one or more empty points from the nearest friendly stone and with no enemy stone in between; a move towards the centre is a jump instead.)
- Sources: https://senseis.xmp.net/?Extension; https://senseis.xmp.net/?Stretch
- Terms: en Extension; ja 開き (ひらき); zh 拆 (chāi); zh 开拆/開拆 (kāi chāi)
- UNSURE: I chose hiraki over nobi because the Extension page defines an extension along the side with space between stones, and the Stretch page names nobi 'solid extension' and notes the confusion. A nobi node may be wanted later.
- UNSURE: No Korean term for hiraki found (the Korean page gives none; the Stretch page gives 뻗음 for nobi only).
### one-space-jump (MoveForm)
- Definition: A move placed two points away from one's own stone on the same line, with one empty point between them, heading towards the centre. Common in running fights.
- Band: -; detectability: high (One empty point between the move and a friendly stone on a line, with the move further from the nearest edge; moves along the side are extensions.)
- Sources: https://senseis.xmp.net/?OnePointJump
- Terms: en One-Space Jump / One-point jump; ja 一間トビ (いっけん とび); zh 一间跳/一間跳 (yī jiān tiào); zh 单关/單關 (dān guān); zh 关/關 (guān); ko 한칸
- UNSURE: The Korean 한칸 comes from the One-point jump page header; it means 'one space' and may be a shortened form.
- UNSURE: The Chinese page lists three terms; choosing 一间跳 as preferred is a judgement.
### knights-move (MoveForm)
- Definition: A move placed one line over and two points along from one's own stone, the shape of a chess knight's move. It is used to move out, to attack by limiting running room, in corner enclosures and in slides along the edge.
- Band: -; detectability: high (Offset (1, 2) from a friendly stone with no stones on the two points between them.)
- Sources: https://senseis.xmp.net/?KnightsMove
- Terms: en Knight's Move / Small knight's move; ja ケイマ (けいま); zh 小飞/小飛 (xiǎo fēi); zh 飞/飛 (fēi); ko 날일자
- UNSURE: Whether the two in-between points must be empty is my own test; the page describes the relation only.
### crawl (MoveForm)
- Definition: A move that extends a line of one's own stones along a low line, usually the second, beneath opponent stones; a crawl is usually a series of such moves.
- Band: -; detectability: high (A stretch along the edge on the second line (or the third, by the Japanese gloss) under adjacent enemy stones on the line above.)
- Sources: https://senseis.xmp.net/?Crawl
- Terms: en Crawl; ja 這い (はい); zh 爬 (pá)
- UNSURE: Sources differ on the line: the Crawl page defines crawling as repeated plays on the second line, while the Japanese term page glosses hai as a crawl on the third line or lower in contact from beneath.
- UNSURE: No Korean term: the Crawl page lists Korean as '-'.
- UNSURE: The Crawl page calls crawling usually loss-making; that is a positional judgement and is left out of this neutral definition.
### self-atari (MoveForm)
- Definition: A move that leaves one's own chain with a single liberty when it was not in atari before, or places a lone stone where it has only one liberty. It can be a blunder or a deliberate sacrifice, such as a throw-in or filling a big eye in a capturing race, so it is judged only in its position.
- Band: -; detectability: high (Exact: count the liberties of the chain containing the new stone after the move, and before it for the stones it joined.)
- Sources: https://senseis.xmp.net/?SelfAtari
- Terms: en Self-Atari / Auto-atari; zh 撞气/撞氣 (zhuàng qì); ko 자충수; ko 자충
- UNSURE: Both Korean and Chinese terms describe filling one's own liberties, which is broader than putting oneself in atari.
- UNSURE: No Japanese term: the Auto-atari page lists Japanese as '-'; the term page notes some authors use 自殺 (jisatsu, suicide) for self-atari, which I did not add because its main sense is suicide.
- UNSURE: The page discusses whether a move that joins stones already in atari counts; I followed the stricter reading (the chain was not in atari before).
