# Review: Phase 1 slice 1c

## Fragment 1c-races

### liberty-counting (Concept, direct)
- Definition: Working out how many moves each side needs to capture the other in a capturing race, and comparing the two counts to see who wins, whether the side to move decides it, or whether the race ends in seki. A group's count is made up of its outside liberties, its eye liberties and whichever shared liberties count for it in that type of race, plus any approach moves the opponent must play first.
- Band: 20k-12k; detectability: high (Liberty counts and the race result are exact from the board and a local search; a move that fills the wrong liberty or plays a lost race shows up as a count error.)
- Sources: https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?HowToCountLiberties; https://senseis.xmp.net/?Liberty; https://senseis.xmp.net/?CountingLiberties; https://senseis.xmp.net/?CapturingRaceFormula; https://senseis.xmp.net/?EyeVersusEyeCapturingRace; https://senseis.xmp.net/?ApproachLiberty; https://senseis.xmp.net/?FightingLiberty; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF capturing-race; REQUIRES liberties
- Terms: en Liberty counting / Counting liberties; zh 比气/比氣 (bǐ qì)
- UNSURE: Sensei's Library uses 'liberty' in two senses, an empty adjacent point and a move needed to capture (Liberty; How to count liberties). The definition uses the second, which is the one Hunter adopts after introducing approach moves (book page).
- UNSURE: Jasiek further separates physical, approach and fighting liberties (Approach liberty; Fighting liberty); this node does not split them.
- UNSURE: No Japanese or Korean term for counting liberties was found on the term pages; the Underdog discussion mentions te and tekazu used by Japanese professionals, but that is not a term-page source.
### outside-liberties (Concept, direct)
- Definition: The liberties of a group in a capturing race that the opposing group in the race does not touch, so filling one takes a liberty from that group alone. Points that also touch other surrounding stones still count as outside liberties, since only the two racing groups decide what is inside, and approach moves the opponent needs are counted with them.
- Band: 20k-12k; detectability: high (Once the two racing chains are identified, their liberties not adjacent to the other chain are found exactly from the board.)
- Sources: https://senseis.xmp.net/?OutsideLiberties; https://senseis.xmp.net/?FillOutsideLibertiesFirst; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?ApproachMove; https://senseis.xmp.net/?ExclusiveLiberties; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF liberty-counting; CONTRASTS_WITH shared-liberties
- Terms: en Outside liberties / External liberties; ja 外ダメ (そとだめ); zh 外气/外氣 (wài qì)
- UNSURE: The Sensei's Library definition is loosely worded, and a reader on Fill outside liberties first was confused by it; the replies there say only the two racing groups count, which the definition follows.
- UNSURE: Sensei's Library's 'exclusive liberties' are outside liberties plus eye liberties plus non-shared internal ones (Exclusive liberties); this node is the outside part only.
- UNSURE: The Outside Liberties page gives no Korean term ('-'), and none was found on the Korean Go Terms page.
### shared-liberties (Concept, direct)
- Definition: Empty points that touch both groups in a capturing race, so a move there takes a liberty from each. Who they count for depends on the type of race: they go to the side with an eye, or with the bigger eye, when only one side has that advantage, and when the eyes are equal (or both sides have none) enough of them make seki possible.
- Band: 15k-8k; detectability: high (Liberties adjacent to both racing chains are found exactly from the board; whom they count for follows from the eye status of the two groups.)
- Sources: https://senseis.xmp.net/?InsideLiberties; https://senseis.xmp.net/?Underdog; https://senseis.xmp.net/?CapturingRaceFormula; https://senseis.xmp.net/?EyeVersusNoEye; https://senseis.xmp.net/?CountingLibertiesAndWinningCapturingRaces; https://senseis.xmp.net/?FillOutsideLibertiesFirst; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF liberty-counting
- Terms: en Shared liberties / Inside liberties / Mutual liberties; ja 共通ダメ (きょうつうだめ); ja 内ダメ (うちだめ); zh 公气/公氣 (gōng qì); zh 共气 (gòngqì)
- UNSURE: Words differ by source. The Sensei's Library page 'Inside liberties' (aliases Shared and Mutual liberties) counts as inside any point between the two groups, including some that touch only one of them; this node is the narrower 'touching both' sense used on Fill outside liberties first and Exclusive liberties.
- UNSURE: Hunter uses 'inside liberty' and deliberately avoids 'shared' and 'mutual' as misleading (book page; Underdog). One writer on Underdog takes 'inside liberties' to include eye liberties, and 'Internal liberties' is described as possibly equivalent to eye or exclusive liberties. 'Inside liberties' is kept as an alt here, but it is ambiguous.
- UNSURE: The Japanese Go Terms page lists 内ダメ as 'inside liberties' and 共通ダメ as 'shared dame, same as inside liberties'; 共通ダメ is chosen as preferred because it names sharing directly.
- UNSURE: 共气 is given on the Chinese Go Terms page without a traditional form and with pinyin written as one word (gòngqì); the traditional form repeats the simplified one.
- UNSURE: No Korean term found.
### eye-liberties (Concept, direct)
- Definition: The liberties a group in a capturing race has inside its own eye. The opponent can fill them only from inside the eye, so they usually come near the end of the race. An eye of one to three points gives as many eye liberties as it has empty points, less any opposing stones already inside; a bigger eye gives more (see big eye liberties).
- Band: 15k-8k; detectability: high (The eye's empty points and the opposing stones inside it are exact from the board; for eyes of four or more points use the big-eye count.)
- Sources: https://senseis.xmp.net/?EyeLiberties; https://senseis.xmp.net/?SmallEyeLiberties; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?EyeVersusNoEye; https://senseis.xmp.net/?InternalLiberties; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF liberty-counting; REQUIRES eye; OVERLAPS_WITH shared-liberties ("Both are liberties on the inside of the race, and some writers call both 'inside' or 'internal' liberties. Eye liberties are enclosed by one group alone and count only for that group; shared liberties touch both groups, and whom they count for depends on the eyes.")
- Terms: en Eye liberties; zh 眼气/眼氣 (yǎn qì); zh 内气/內氣 (nèi qì)
- UNSURE: The Eye liberties page gives Japanese 呼吸点 (kokyuten), but the Liberty page gives the same word for a liberty in general, so it is left out as not specific to eye liberties.
- UNSURE: 内气 is included as a non-preferred term; its gloss ('liberties surrounded exclusively by one player's stones') matches eye liberties closely but is not identical.
- UNSURE: No Korean term found.
### big-eye-liberties (Concept, direct)
- Definition: How many liberties a big eye (four or more points) is worth in a capturing race. It is more than the number of empty points, because the stones the attacker plays inside get captured and the attacker must then fill the smaller eye left behind. Sensei's Library gives 5 for four points, 8 for five, 12 for six and 17 for seven, counted before any opposing stone is inside; stones already inside lower the count, and an eye in the corner can be worth less.
- Band: 10k-3k; detectability: high (The size and shape of the eye and the opposing stones inside it are exact from the board, and a local search gives the moves to capture.)
- Sources: https://senseis.xmp.net/?BigEyeLiberties; https://senseis.xmp.net/?EyeLiberties; https://senseis.xmp.net/?KillableEyeshapes; https://senseis.xmp.net/?BigEye; https://senseis.xmp.net/?HowToCountLiberties; https://senseis.xmp.net/?EyeVersusEyeCapturingRace
- Links: PART_OF liberty-counting; REQUIRES eye-space; REQUIRES eye-liberties; OVERLAPS_WITH nakade ("Both concern a dead eye shape filled from inside, and Sensei's Library uses 'nakade liberties' as another name for eye liberties. Nakade is the killing play that makes the shape dead; big eye liberties counts how many moves the capture then takes in a race.")
- Terms: en Big eye liberties
- UNSURE: Sources count two different things. 'Total internal liberties' on Killable eye shapes and the 5/8/12/17 table count from an empty eye; 'remaining internal moves to capture' there, and the comments on Big Eye Liberties, count after the stones needed to kill are already inside (for example 7 for a bulky five with one stone inside, 11 for a six-point eye). Which the player needs depends on the position.
- UNSURE: Both pages give a formula by eye size, L(n) = n(n-3)/2 + 3 (Eye liberties) or (n^2-3n+6)/2 (Big Eye Liberties), which agree; the per-shape table on Killable eye shapes gives the same totals for every shape of a size, but a different number of stones needed inside, so the effective count depends on the shape.
- UNSURE: Killable eye shapes excludes side and corner positions and shapes with cutting points; Big Eye warns that big eyes can be small in the corner.
- UNSURE: No Japanese, Chinese or Korean term found; Chinese 大眼 is glossed as an eye of two or more spaces, not the liberty count.
### approach-move (Concept, direct)
- Definition: An extra move a player must make in a capturing race before a liberty of the opposing group can be filled, because filling that liberty at once would put the player's own stones in atari (usually because they are short of liberties). Each approach move needed counts as an extra outside liberty of the opposing group, so a group can have more liberties than the empty points around it.
- Band: 8k-1d; detectability: high (For each liberty of the opposing chain, check whether filling it is self-atari for the filler; the extra moves needed to make it safe are found by a local search.)
- Sources: https://senseis.xmp.net/?ApproachMove; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?NoEyeVersusNoEyeCapturingRace; https://senseis.xmp.net/?EyeVersusNoEye; https://senseis.xmp.net/?ApproachLiberty; https://senseis.xmp.net/?CountingLibertiesAndWinningCapturingRaces; https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF capturing-race; REQUIRES liberty-counting; OVERLAPS_WITH shortage-of-liberties ("A shortage of liberties in the attacker's own stones is the usual reason an approach move is needed. Shortage of liberties is the weakness; the approach move is the extra move it costs in the race.")
- Terms: en Approach move; ja ダメ詰め (だめづめ)
- UNSURE: The Approach Move page also uses the term broadly for any move that takes a liberty from an opposing chain; this node is the narrower capturing-race sense the page then describes.
- UNSURE: The Approach Move page header gives Chinese 挂, Japanese 詰める and Korean 걸치다; these are left out: 挂 is the usual word for a corner approach (kakari), and the other two are verbs.
- UNSURE: Eye versus No Eye states a refinement: with no shared liberties each side can avoid one approach move by filling that liberty last, unless the opponent has an eye. Not put in the definition.
- UNSURE: Jasiek's 'approach liberty' (the minimum excess attacker moves to remove a string) is a related but different, more exact measure (Approach liberty page).
### eye-vs-no-eye (Concept, direct)
- Definition: A capturing race in which one group has an eye and the other has none. The shared liberties then count only for the group with the eye, so that group counts its outside, eye and shared liberties against the other group's outside liberties alone; with equal counts the side to move wins, and seki is not possible. The group with the eye usually wins, but it loses if the eyeless group has enough outside liberties.
- Band: 15k-8k; detectability: high (The eye status of both racing groups and the three liberty counts are exact from the board in simple cases; a local search confirms the result.)
- Sources: https://senseis.xmp.net/?EyeVersusNoEye; https://senseis.xmp.net/?MeAriMeNashi; https://senseis.xmp.net/?EyesWinSemeais; https://senseis.xmp.net/?Underdog; https://senseis.xmp.net/?CapturingRaceFormula; https://senseis.xmp.net/?EyesThatLoseLiberties; https://senseis.xmp.net/?CountingLibertiesAndWinningCapturingRaces; Hunter, Counting Liberties and Winning Capturing Races (Slate and Shell, 2003); https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF capturing-race; REQUIRES liberty-counting; REQUIRES eye
- Terms: en Eye versus no eye / One eye versus no eye; ja 眼アリ眼ナシ (めありめなし); zh 有眼杀无眼/有眼殺無眼 (yǒu yǎn shā wú yǎn); zh 有眼杀瞎/有眼殺瞎 (yǒu yǎn shā xiā); ko 유가무가
- UNSURE: The me-ari-me-nashi page gives the pinyin of 有眼杀无眼 as 'yōu yǎn shā wú yǎn'; the Chinese Go Terms page gives 'yǒu', which is used here.
- UNSURE: Hunter calls this Type 3 and uses 'one eye versus no eyes' (book page; Underdog); 'Eyes win semeais' is a proverb and not listed as a name.
- UNSURE: The McCune-Reischauer form 'Yugamuga' is taken from the Korean Go Terms page, where it is the second form given.
### big-eye-vs-small-eye (Concept, direct)
- Definition: A capturing race in which both groups have an eye but one eye is bigger: a big eye (four or more points) against a small one, or two big eyes of different sizes. The group with the bigger eye counts the shared liberties as its own, as in an eye against no eye race, on top of the extra liberties its big eye holds; with equal counts the side to move wins, and in general seki is not possible.
- Band: 10k-3k; detectability: high (Eye sizes, shapes and liberty counts of both groups are exact from the board; a local search confirms the result.)
- Sources: https://senseis.xmp.net/?EyeVersusEyeCapturingRace; https://senseis.xmp.net/?BigEyeWinsSemeai; https://senseis.xmp.net/?CapturingRaceFormula; https://senseis.xmp.net/?BigEye; https://senseis.xmp.net/?CountingLibertiesAndWinningCapturingRaces; Hunter, Counting Liberties and Winning Capturing Races (Slate and Shell, 2003); https://senseis.xmp.net/?JapaneseGoTerms
- Links: PART_OF capturing-race; REQUIRES big-eye-liberties; REQUIRES eye-vs-no-eye; OVERLAPS_WITH eye-vs-no-eye ("The same principle, that the favoured side counts the shared liberties, applies to both. In eye versus no eye the advantage is having an eye at all; here both sides have one and the advantage is the bigger eye.")
- Terms: en Big eye versus small eye; ja 大ナカ小ナカ (おおなかこなか); ja 大中小中 (おおなかこなか)
- UNSURE: 'Bigger' means more points in the eye, not more eye liberties left: Eye versus Eye notes that a nearly filled bigger eye still wins the shared liberties.
- UNSURE: Eye versus Eye says seki is 'in general' not possible; the definition keeps that hedge.
- UNSURE: Chinese 大眼杀小眼 is not on the Chinese Go Terms page or any page fetched, so it is left out; no Korean term found.
- UNSURE: Hunter calls this Type 5 and gives the Japanese as 'O Naka Ko Naka' (book page), matching the term page.
### no-eye-race (Concept, direct)
- Definition: A capturing race in which neither group has an eye advantage: neither has an eye, or both have eyes of the same kind (two small eyes, or two big eyes of the same size). The side with more exclusive liberties is favoured, and seki becomes possible when there are enough shared liberties, at least two for eyeless groups and at least one for groups with eyes; with fewer, one group is captured, and equal counts are decided by who moves first.
- Band: 15k-5k; detectability: high (Eye status, exclusive and shared liberty counts are exact from the board; whether the result is capture or seki is confirmed by a local search.)
- Sources: https://senseis.xmp.net/?NoEyeVersusNoEyeCapturingRace; https://senseis.xmp.net/?EyeVersusEyeCapturingRace; https://senseis.xmp.net/?CapturingRaceFormula; https://senseis.xmp.net/?Underdog; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?CountingLibertiesAndWinningCapturingRaces; Hunter, Counting Liberties and Winning Capturing Races (Slate and Shell, 2003); https://senseis.xmp.net/?CapturingRaces1
- Links: PART_OF capturing-race; RESULTS_IN seki; REQUIRES shared-liberties
- Terms: en No eye versus no eye
- UNSURE: The node covers both no eye against no eye (Hunter's Types 1 and 2) and equal eyes (Types 4 and 6, on Sensei's Library's Eye versus Eye page); the id and English name describe only the first. The owner may prefer to rename it or split off an equal-eyes node.
- UNSURE: The No Eye versus No Eye page gives a threshold formula for seki that a reader there could not follow, and Jasiek's Capturing Races 1 is said to show shortcomings of the simple formula (Capturing race formula; Capturing Races 1 page). The definition states only the seki conditions from Capturing race formula.
- UNSURE: No Japanese, Chinese or Korean term for this type of race was found.
### fill-order (Concept, pooled)
- Definition: The order in which to fill liberties in a capturing race. The usual rule is outside liberties first and shared liberties as late as possible, because filling a shared liberty also removes one of one's own; against a group with an eye the shared liberties must be filled before its last eye liberty. There are exceptions, such as a move on a shared liberty that creates an extra approach move for the opponent.
- Band: 15k-8k; detectability: medium (Classify each filling move in a race as outside, shared or eye liberty and compare with the result of a local search; this needs the race to be recognised first.)
- Sources: https://senseis.xmp.net/?FillOutsideLibertiesFirst; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?DiagonalToTheFirstLine; https://senseis.xmp.net/?EyeVersusNoEye; https://senseis.xmp.net/?DontTakeAwayYourOwnLiberties; https://senseis.xmp.net/?StretchToGainALiberty; https://senseis.xmp.net/?BigEyeWinsSemeai
- Links: PART_OF capturing-race; REQUIRES liberty-counting
- Terms: en Order of filling liberties
- UNSURE: Sources give the order as a proverb ('fill outside liberties first') and as asides; no source sets out a full fill order, so the definition combines Capturing race, Fill outside liberties first and Eye versus No Eye.
- UNSURE: Related ordering points in the sources are not in the definition: play liberty-gaining stretches before filling the opponent's liberties (Stretch to gain a liberty), and in big-eye races capturing the opponent's stones too early can allow seki (Big Eye Wins Semeai).
- UNSURE: Fill order could also be modelled IS_A move-order; no source links them explicitly, so only PART_OF capturing-race is given.
- UNSURE: No Japanese, Chinese or Korean term found; the proverb is not used as the English name.
### increase-liberties (Technique, direct)
- Definition: Moves that add liberties to one's own group in a capturing race or when short of liberties, such as a stretch toward open points, a descent, or a cut that the opponent must answer before filling a liberty. Sensei's Library advises playing such moves before filling the opponent's liberties, since the opponent may take the point first and remove a liberty instead.
- Band: 10k-1d; detectability: medium (Compare the group's liberty count (in moves to capture) before and after the move and its answer; a net gain in a race is an instance.)
- Sources: https://senseis.xmp.net/?StretchToGainALiberty; https://senseis.xmp.net/?CutToGainALiberty; https://senseis.xmp.net/?NosePoint; https://senseis.xmp.net/?Descent; https://senseis.xmp.net/?DontTakeAwayYourOwnLiberties; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?GiveMeLiberties; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A liberty-tesuji; SERVES gain-liberties; APPLIED_IN capturing-race; USES descent; USES cutting-move; CONTRASTS_WITH reduce-liberties
- Terms: en Increase liberties; zh 长气/長氣 (cháng qì); zh 延气/延氣 (yán qì); zh 宽气/寬氣 (kuān qì); zh 伸气/伸氣 (shēn qì); zh 松气/鬆氣 (sōng qì)
- UNSURE: The task mentions two hanes as a way to gain liberties; no fetched page shows it, so it is left out.
- UNSURE: The English 'Increase liberties' already names the goal gain-liberties (non-preferred); here it is preferred for the technique.
- UNSURE: All five Chinese terms are glossed only 'increase liberties' on the Chinese Go Terms page, so they name both the goal and the technique; 伸气 and 松气 are also added to gain-liberties under existing.
- UNSURE: No Japanese or Korean term found; ノビ (a stretch that adds two liberties) and キリ一本 (Cut to gain a liberty) name single move forms, not the technique.
### reduce-liberties (Technique, direct)
- Definition: Filling an opposing group's liberties so that it loses them faster than it can gain new ones, for example with a throw-in that leaves the stones short of liberties, a squeeze that wrings them into a clumsy shape, an attachment that takes a liberty while making two follow-ups miai, or a play on the group's nose point that stops it extending.
- Band: 10k-1d; detectability: medium (Compare the opposing group's liberty count (in moves to capture) before and after the sequence; a reduction greater than the moves spent is an instance.)
- Sources: https://senseis.xmp.net/?ThrowIn; https://senseis.xmp.net/?SqueezeTesuji; https://senseis.xmp.net/?BellyAttachment; https://senseis.xmp.net/?NosePoint; https://senseis.xmp.net/?TwoStoneCornerSqueeze; https://senseis.xmp.net/?CapturingRace; https://senseis.xmp.net/?GiveMeLiberties; https://senseis.xmp.net/?ChineseGoTerms
- Links: IS_A liberty-tesuji; SERVES capture; APPLIED_IN capturing-race; USES throw-in; USES squeeze; USES attachment; OVERLAPS_WITH shortage-of-liberties ("Reducing liberties often works by creating a shortage of liberties, as the throw-in does. Shortage of liberties is the state of the stones; reduce liberties is the technique of taking liberties away efficiently.")
- Terms: en Reduce liberties; zh 紧气/緊氣 (jǐn qì); zh 收气/收氣 (shōu qì)
- UNSURE: The task mentions a placement; no fetched page shows a placement used to reduce liberties, so the attachment from Belly attachment is given instead.
- UNSURE: 杀气 is glossed 'to attack / reduce liberties (?)' on the Chinese Go Terms page; the page marks it uncertain, so it is left out.
- UNSURE: No Japanese or Korean term found; 身攻め (Mizeme) on the Japanese Go Terms page is reducing one's own liberties, the opposite.
### gain-liberties (existing: terms added)
- UNSURE: Both are glossed 'increase liberties' on the Chinese Go Terms page, like the existing 长气, 延气 and 宽气.

## Fragment 1c-ko

### ko-fight (Concept, direct)
- Definition: The contest over a ko in which each side, when barred from retaking, plays a ko threat elsewhere and retakes once the threat is answered, until one side ends the ko by ignoring a threat and the other takes compensation by carrying the threat out. Whether to fight, answer a threat or resolve the ko depends on the size of the ko compared with the threats and with the largest moves elsewhere.
- Band: 15k-8k; detectability: high (Ko captures alternating with answered moves elsewhere are visible in the move history; the end of the fight is the move that fills or captures to resolve the ko.)
- Sources: https://senseis.xmp.net/?KoFight; https://senseis.xmp.net/?Ko; https://senseis.xmp.net/?Komaster; StoneMind Ontology Design Specification; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko; SERVES win-ko; EXPRESSES volatility right
- Terms: en Ko fight; ja コウ争い (こうあらそい); zh 劫争 (jié zhēng)
- UNSURE: No Korean term found: the Ko fight page gives none and the Korean term page has none.
- UNSURE: The Chinese term page and the Ko fight page give only the form 劫争, so hant is set to 劫争; the usual traditional form may be 劫爭, which no fetched source gives.
- UNSURE: The EXPRESSES volatility link (strength 0.5) follows the example in the ontology design document, not a Go source.
### ko-threat (Concept, direct)
- Definition: A move played elsewhere, after the opponent has taken a ko, that threatens a follow-up large enough that the opponent should answer it; once it is answered the ko may be retaken. Its purpose is to lift the ban on retaking, so it need not gain anything locally. The term also covers such moves kept in reserve before any ko arises, and a player's whole stock of them (ko material).
- Band: 15k-8k; detectability: high (The pattern of a ko capture, a move elsewhere, an answer and a recapture is visible in the move history; whether the move was a real threat, and its size, needs engine evaluation.)
- Sources: https://senseis.xmp.net/?KoThreat; https://senseis.xmp.net/?Ko; https://senseis.xmp.net/?LocalKoThreat; https://senseis.xmp.net/?LosingKoThreat; https://senseis.xmp.net/?FalseKoThreat; https://senseis.xmp.net/?KoThreatPlayingOrder; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF ko-fight; OVERLAPS_WITH sente ("Both are moves the opponent is expected to answer. Sente describes any move that keeps the initiative; a ko threat is played to lift a ko ban and is judged by whether it lets the player retake the ko, and Sensei's Library warns against playing threats merely because they are sente.")
- Terms: en Ko threat / Ko material; ja コウダテ (こうだて); ja コウ材 (こうざい); zh 劫材 (jié cái); ko 팻감
- UNSURE: The 'kinds' attribute mixes two axes the sources use: kinds by location or effect (local, loss-making, false, double) and by function in the fight (primary, secondary, tertiary, from the Ko Threat - Playing Order page).
- UNSURE: The term pages also give コウ立て for kōdate; it is left out because it shares the reading こうだて with コウダテ.
- UNSURE: Japanese コウ (kō) alone can also mean a ko threat (Japanese term page); not added, as it is the ko term itself.
### ko-threat-counting (Concept, pooled)
- Definition: Comparing, before starting or accepting a ko, how many usable ko threats each side has and how large they are, taking account of local threats and of threats that would hand the opponent new ones. The side with more and larger threats can fight kos with confidence; the other may do better to avoid the ko, remove the opponent's threats first, or resolve it early.
- Band: 5k-1d; detectability: low (Not visible in a move record; it can only be inferred by comparing a player's decisions to start, accept or resolve a ko with an engine's view of the threats available to each side.)
- Sources: https://senseis.xmp.net/?FindingKoThreats; https://senseis.xmp.net/?KoThreat; https://senseis.xmp.net/?Komaster; https://senseis.xmp.net/?KoThreatPlayingOrder; https://senseis.xmp.net/?RemoveDoubleThreatsBeforeYouFirstCaptureTheKo
- Links: PART_OF ko; PART_OF positional-judgment; REQUIRES ko-threat
- Terms: en Counting ko threats
- UNSURE: No source treats this as a named skill with its own page (CountingKoThreats and KoThreatCounting do not exist on Sensei's Library); Finding ko threats lists 'count ko threats' as a step before a ko fight, and the definition draws on the pages that discuss comparing threats.
- UNSURE: The sources file it under ko preparation; none files it under positional judgment, so the PART_OF positional-judgment parent is the task's design choice.
- UNSURE: No Japanese, Chinese or Korean term found. Japanese コウ自慢 (having many ko threats) names the favourable state, not the act of counting, so it was not used.
- UNSURE: The 5k-1d band is the task's judgement; no source gives a level (Finding ko threats is on the beginner path).
### direct-ko (Concept, direct)
- Definition: A ko that either side can end with one move once it chooses to ignore the opponent's ko threat, with no approach moves needed. It is the ordinary ko; the name is used mainly to set it apart from approach, multi-stage and double kos, or for the point at which an approach ko becomes a plain ko.
- Band: 15k-8k; detectability: high (A board check: a ko shape exists and each side can resolve it in a single move (connecting or capturing) without first filling liberties.)
- Sources: https://senseis.xmp.net/?DirectKo; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko
- Terms: en Direct ko / Real ko; ja 本コウ (ほんこう); ja 一手コウ (いってこう); zh 紧气劫/緊氣劫 (jǐn qì jié); zh 紧劫/緊劫 (jǐn jié); zh 一手劫 (yī shǒu jié)
- UNSURE: No Korean term found (the Direct ko page gives none).
- UNSURE: Japanese ジカコウ (jika-kou) is listed as colloquial and was left out.
### approach-ko (Concept, direct)
- Definition: A ko in which one side must first play one or more approach moves, filling liberties, before the ko becomes direct for that side, so that side has to ignore at least two ko threats to win while the other side can end the ko at once. Each extra approach move owed makes the ko harder to win, and the value of the position depends on which side has the stronger ko threats.
- Band: 5k-1d; detectability: medium (Recognising the ko is easy; telling how many approach moves each side owes needs the liberties of the stones at stake counted, which a liberty count on the board can do.)
- Sources: https://senseis.xmp.net/?ApproachKo; https://senseis.xmp.net/?ApproachMove; https://senseis.xmp.net/?DirectKo; https://senseis.xmp.net/?HyperActive; https://senseis.xmp.net/?MultiStageKo; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko; REQUIRES direct-ko; OVERLAPS_WITH ten-thousand-year-ko ("Both involve a kind of approach move before a direct ko exists. In an approach ko the approaching side is the one that wants to win the ko; in a ten thousand year ko the side that converts it to a direct ko hands the opponent the first capture, so neither side wants to start it."); OVERLAPS_WITH two-stage-ko ("Both need more than one ignored ko threat to win. In an approach ko all the fighting stays at one ko mouth and the underdog can at best make it direct; in a two-stage ko winning one ko opens a new ko mouth, so the underdog can become the favourite.")
- Terms: en Approach ko / Indirect ko; ja ヨセコウ (よせこう); zh 缓气劫/緩氣劫 (huǎn qì jié); zh 宽气劫/寬氣劫 (kuān qì jié); zh 松气劫/鬆氣劫 (sōng qì jié); ko 늘어진 패
- UNSURE: Sensei's Library distinguishes one-move, two-move and three-move approach kos by the number of approach moves (recorded in 'variants'), and quotes the saying that a three-move approach ko is no ko; the exact English names are not agreed.
- UNSURE: The Chinese term page lists 赖皮劫 as 'many move approach ko' and 三手劫 as 'two-move approach ko', but the Multi-stage ko page gives 三手劫 as three-stage ko; neither was added.
- UNSURE: The Korean term 늘어진 패 comes from the Approach Ko page, not the Korean term page; the McCune-Reischauer form is not given.
- UNSURE: The 5k-1d band is the task's judgement; Sensei's Library puts the Approach Ko page on its beginner path.
### two-stage-ko (Concept, pooled)
- Definition: A ko in which winning the first ko creates a second ko mouth next to it, which must also be won, so the fight moves from one ko to the other and the side that was behind can become the favourite. Between them the two sides need four successive moves to win; it is the commonest case of the multi-stage ko.
- Band: -; detectability: medium (Detectable from the board as a ko whose capture leaves a new ko shape adjacent to it; judging who is ahead needs counting the moves each side needs.)
- Sources: https://senseis.xmp.net/?MultiStageKo; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko
- Terms: en Two-stage ko / Two-step ko; ja 二段コウ (にだんこう); zh 两手劫/兩手劫 (liǎng shǒu jié); zh 套劫 (tào jié); ko 이단패
- UNSURE: 套劫 is given as 'multi stage ko' on both the Chinese term page and the Multi-stage ko page, so it is broader than this node; it is kept with a usage note.
- UNSURE: The Multi-stage ko page gives the Japanese as 二段劫 and the Japanese term page as 二段コウ; the term page form is used. It also says 'two step ko' is an older English name that Sensei's Library deprecates.
- UNSURE: The Korean term 이단패 comes from the Multi-stage ko page, not the Korean term page.
- UNSURE: No band: the sources mark the page intermediate but give no level.
### ten-thousand-year-ko (Concept, pooled)
- Definition: A ko position that either side can turn into a direct ko, but the side that does so lets the opponent take the ko first, so neither is eager to start it; one or both sides can instead settle it as seki. It may stay unplayed to the end of the game, but it is also fought earlier, usually to the advantage of the side with fewer stones at stake, and its value depends on the ko threat situation.
- Band: -; detectability: medium (The shapes that produce it (for example from the long L group or rectangular eight in the corner) can be matched on the board; whether it really is one depends on outside liberties and needs reading.)
- Rules note: Sensei's Library says that under the Japanese rules a ten thousand year ko left unplayed at the end of the game counts as seki (citing life and death example 12 of the Japanese rules).
- Sources: https://senseis.xmp.net/?TenThousandYearKo; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?HyperActive; https://senseis.xmp.net/?ApproachKo; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko
- Terms: en Ten thousand year ko / Thousand year ko; ja 万年コウ (まんねんこう); zh 万年劫/萬年劫 (wàn nián jié); ko 만년패
- UNSURE: The Korean term 만년패 comes from the Ten Thousand Year Ko page, not the Korean term page; its romanisation there (mannyon pae) is not clearly McCune-Reischauer, so no mr is given.
- UNSURE: The Japanese term page also gives 万年劫 with the same reading; left out to avoid a duplicate reading.
- UNSURE: No band: the page is marked intermediate but gives no level.
- UNSURE: The link seki OVERLAPS_WITH ten-thousand-year-ko is stored from seki (sorts first) and is in `deferred`.
### double-ko (Concept, direct)
- Definition: A position in which two kos together decide the status of a group, so that a capture in one ko can always be answered by a capture in the other. Depending on the shape the group can live, live in seki, or die in double ko, and an unsettled double ko gives one or both sides an unlimited supply of ko threats for kos elsewhere.
- Band: -; detectability: high (Two ko shapes touching the same group can be matched on the board; which status results (life, seki or death) needs reading.)
- Rules note: Sensei's Library notes that the Ing rules may let the disadvantaged side use a double ko as a ko threat only twice. Where a double ko seki meets another ko the result can be a triple ko, whose handling depends on the rule set (see superko-cycles).
- Sources: https://senseis.xmp.net/?DoubleKo; https://senseis.xmp.net/?DoubleKoSeki; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko; OVERLAPS_WITH seki ("A double ko seki is both: seki is the general state of mutual life, while double ko is the two-ko shape that can produce it, and can equally give life or death."); OVERLAPS_WITH superko-cycles ("A double ko on its own is not a long cycle, but a double ko seki combined with one more ko gives a triple ko, which is one of the long cycles.")
- Terms: en Double ko; ja 両コウ (りょうこう); zh 双劫/雙劫 (shuāng jié); zh 连环劫/連環劫 (lián huán jié); ko 양패
- UNSURE: The task described double ko as possibly giving 'eternal' life; the sources do not: they give life (including seki) or death in double ko. Eternal life is a separate cycle on Sensei's Library.
- UNSURE: Sensei's Library's Ko Types page files double ko under the shape axis, not the nature of the fight.
- UNSURE: The Korean term 양패 comes from the Double Ko page, not the Korean term page.
- UNSURE: The Chinese term page and Double Ko page also give 循环劫 and 摇橹劫 for double ko; not added. Which Chinese term is most usual is not stated.
- UNSURE: No band: the page is marked intermediate but gives no level.
### superko-cycles (Concept, knowledge-only)
- Definition: Repeating sequences longer than the basic two-move ko, such as triple ko (three kos in play at once), quadruple ko, eternal life and round-robin ko, in which the whole-board position recurs and play could go on forever if neither side gives way. They are rare in games, and how they end is set by the rule set rather than by the basic ko rule.
- Rules note: The basic ko rule does not stop long cycles. Under Japanese and Korean rules a repeated position such as a triple ko makes the game no result, which usually means a replay (Sensei's Library notes that some rulings treat it as a draw). Superko rules forbid repeating an earlier position instead: positional superko (Chinese rules in theory, Tromp-Taylor), situational superko (AGA, New Zealand), and natural situational superko (BGA 2009); in practice the Chinese rules forbid repetition by basic ko or by sending two, returning one. The Ing rules use their own ko rule.
- Sources: https://senseis.xmp.net/?TripleKo; https://senseis.xmp.net/?Superko; https://senseis.xmp.net/?Cycle; https://senseis.xmp.net/?Ko; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?SendingTwoReturningOne; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms; https://senseis.xmp.net/?KoreanGoTerms
- Links: PART_OF ko
- Terms: en Long cycle / Triple ko / Quadruple ko; ja 三コウ (さんこう); zh 三劫 (sān jié); zh 三劫循环/三劫循環 (sān jié xún huán); ko 삼패
- UNSURE: No single term in any language names 'triple ko and longer cycles'; the English preferred term 'Long cycle' comes from the Cycle page, and the Japanese, Chinese and Korean preferred terms name triple ko only, which is narrower than the node.
- UNSURE: The node id says 'superko', but superko is the name of the rules that forbid these cycles, not of the cycles themselves.
- UNSURE: The Cycle page counts sending two, returning one (a three-move cycle) as a long cycle, so the existing technique could arguably sit under this node.
- UNSURE: The Korean term 삼패 comes from the Triple Ko page, not the Korean term page.
- UNSURE: The Japanese term page also gives 三劫 with the same reading; left out.
- UNSURE: The task said to store the overlap with sending-two-returning-one from superko-cycles, but sending-two-returning-one sorts first, so it is stored from there and is in `deferred`.
### picnic-ko (Concept, pooled)
- Definition: A one-sided ko in which one side loses little if it loses the ko, often half a point, while the other side stands to suffer heavy damage. The favoured side gains either by winning the ko or, more often, from the follow-up of ko threats the opponent has to leave unanswered in order to keep fighting.
- Band: -; detectability: medium (Needs an engine to compare what each side loses if it loses the ko; a large difference between the two marks the ko as one-sided.)
- Sources: https://senseis.xmp.net/?PicnicKo; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?KoPagesTaxonomy; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko
- Terms: en Picnic ko / Flower-viewing ko; ja 花見コウ (はなみこう); zh 花见劫/花見劫 (huā jiàn jié); zh 无忧劫/無憂劫 (wú yōu jié); zh 看花劫 (kàn huā jié); ko 꽃놀이패
- UNSURE: The Chinese term page gives the pinyin of 无忧劫 as 'wú yōu jiě', apparently a typo; the Hanami Ko page gives 'wú yōu jié', which is used, citing that page. Its traditional form 無憂劫 comes from the Chinese term page.
- UNSURE: The Hanami Ko page calls 无忧劫 the modern term and 看花劫 the ancient one, while the Chinese term page also lists 花见劫; which is most usual today is not stated.
- UNSURE: Sensei's Library's main name is the Japanese 'hanami ko'; 'picnic ko' is given as a rendering, so it is used as the English preferred term.
- UNSURE: Ko Types files hanami ko under positional context, not the nature of the fight.
- UNSURE: The Korean term 꽃놀이패 comes from the Hanami Ko page, not the Korean term page.
- UNSURE: No band: the page is marked intermediate but gives no level.
### decisive-ko (Concept, pooled)
- Definition: A ko so large that its result decides the game, so a side for whom losing it means losing the game must ignore every ko threat. It can be one-sided, where losing it loses the game but winning it does not secure the win, or two-sided, where whoever wins it wins.
- Band: -; detectability: low (Requires an engine's win-rate estimate: a ko whose result swings the game outcome either way, with ko threats elsewhere ignored.)
- Sources: https://senseis.xmp.net/?AllDominatingKo; https://senseis.xmp.net/?KoTypes; https://senseis.xmp.net/?KoPagesTaxonomy; https://senseis.xmp.net/?JapaneseGoTerms; https://senseis.xmp.net/?ChineseGoTerms
- Links: PART_OF ko
- Terms: en Game-deciding ko / All-dominating ko; ja 天下コウ (てんかこう); ja 一発コウ (いっぱつこう); zh 天下劫 (tiān xià jié); zh 生死劫 (shēng sǐ jié); zh 天下大劫 (tiān xià dà jié)
- UNSURE: Sensei's Library's page is titled 'Game-deciding Ko'; 'all-dominating ko' is the gloss the Chinese term page uses, so it is kept as an English alternative.
- UNSURE: 生死劫 literally reads 'life-and-death ko' and may be used more widely than a game-deciding ko; the sources give only the game-deciding sense.
- UNSURE: The Japanese term page also lists 天下きかず (tenka-kikazu); left out as it is a phrase ('no threat under the sun') rather than a name for the ko.
- UNSURE: No Korean term found.
- UNSURE: Ko Types files the game-deciding ko under positional context, not the nature of the fight.
- UNSURE: No band: the page is marked intermediate but gives no level.
- Deferred link now applied: OVERLAPS_WITH approach-ko -> approach-move
- Deferred link now applied: OVERLAPS_WITH sending-two-returning-one -> superko-cycles
- Deferred link now applied: OVERLAPS_WITH approach-ko -> approach-move
- Deferred link now applied: OVERLAPS_WITH seki -> ten-thousand-year-ko
