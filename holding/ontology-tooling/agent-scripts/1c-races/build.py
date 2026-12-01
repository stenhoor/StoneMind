import json
SL="https://senseis.xmp.net/?"
def web(i,t,p): return {"id":i,"kind":"web","title":"Sensei's Library: "+t,"url":SL+p}
sources=[
 web("src-sl-japanese-go-terms","Japanese Go Terms","JapaneseGoTerms"),
 web("src-sl-chinese-go-terms","Chinese Go Terms","ChineseGoTerms"),
 web("src-sl-korean-go-terms","Korean Go Terms","KoreanGoTerms"),
 web("src-sl-capturing-race","Capturing race","CapturingRace"),
 web("src-sl-liberty","Liberty","Liberty"),
 web("src-sl-give-me-liberties","Give me liberties","GiveMeLiberties"),
 web("src-sl-how-to-count-liberties","How to count liberties","HowToCountLiberties"),
 web("src-sl-counting-liberties","Counting Liberties","CountingLiberties"),
 web("src-sl-capturing-race-formula","Capturing race formula","CapturingRaceFormula"),
 web("src-sl-outside-liberties","Outside Liberties","OutsideLiberties"),
 web("src-sl-inside-liberties","Inside liberties","InsideLiberties"),
 web("src-sl-exclusive-liberties","Exclusive liberties","ExclusiveLiberties"),
 web("src-sl-internal-liberties","Internal liberties","InternalLiberties"),
 web("src-sl-eye-liberties","Eye liberties","EyeLiberties"),
 web("src-sl-small-eye-liberties","Small eye liberties","SmallEyeLiberties"),
 web("src-sl-big-eye-liberties","Big Eye Liberties","BigEyeLiberties"),
 web("src-sl-big-eye","Big Eye","BigEye"),
 web("src-sl-killable-eyeshapes","Killable eye shapes","KillableEyeshapes"),
 web("src-sl-approach-move","Approach Move","ApproachMove"),
 web("src-sl-approach-liberty","Approach liberty","ApproachLiberty"),
 web("src-sl-fighting-liberty","Fighting Liberty","FightingLiberty"),
 web("src-sl-eye-vs-no-eye","Eye versus No Eye Capturing Race","EyeVersusNoEye"),
 web("src-sl-me-ari-me-nashi","me-ari-me-nashi","MeAriMeNashi"),
 web("src-sl-eyes-win-semeais","Eyes win semeais","EyesWinSemeais"),
 web("src-sl-eyes-that-lose-liberties","Eyes that lose liberties","EyesThatLoseLiberties"),
 web("src-sl-eye-vs-eye","Eye versus Eye Capturing Race","EyeVersusEyeCapturingRace"),
 web("src-sl-big-eye-wins-semeai","Big Eye Wins Semeai","BigEyeWinsSemeai"),
 web("src-sl-no-eye-vs-no-eye","No Eye versus No Eye Capturing Race","NoEyeVersusNoEyeCapturingRace"),
 web("src-sl-underdog","Underdog","Underdog"),
 web("src-sl-fill-outside-liberties-first","Fill outside liberties first","FillOutsideLibertiesFirst"),
 web("src-sl-diagonal-to-first-line","Diagonal to the first line","DiagonalToTheFirstLine"),
 web("src-sl-dont-take-away-own-liberties","Don't take away your own liberties","DontTakeAwayYourOwnLiberties"),
 web("src-sl-stretch-to-gain-a-liberty","Stretch to gain a liberty","StretchToGainALiberty"),
 web("src-sl-cut-to-gain-a-liberty","Cut to gain a liberty","CutToGainALiberty"),
 web("src-sl-nose-point","Nose point","NosePoint"),
 web("src-sl-descent","Descent","Descent"),
 web("src-sl-throw-in","Throw-in","ThrowIn"),
 web("src-sl-squeeze-tesuji","Squeeze tesuji","SqueezeTesuji"),
 web("src-sl-two-stone-corner-squeeze","Two Stone Corner Squeeze","TwoStoneCornerSqueeze"),
 web("src-sl-belly-attachment","Belly attachment","BellyAttachment"),
 web("src-sl-counting-liberties-book","Counting Liberties and Winning Capturing Races","CountingLibertiesAndWinningCapturingRaces"),
 web("src-sl-capturing-races-1","Capturing Races 1","CapturingRaces1"),
 {"id":"src-hunter-counting-liberties","kind":"book","title":"Hunter, Counting Liberties and Winning Capturing Races (Slate and Shell, 2003)","locator":"chapter 1, the six types of capturing race, per the Sensei's Library book page"},
]
JA="src-sl-japanese-go-terms"; ZH="src-sl-chinese-go-terms"; KO="src-sl-korean-go-terms"

def zh(h,t,p,pref=False,**k):
  d={"hans":h,"hant":t,"pinyin":p}
  if pref: d["preferred"]=True
  d.update(k); return d

nodes=[]
nodes.append({
 "id":"liberty-counting","kind":"Concept","assessment":"direct",
 "definition":"Working out how many moves each side needs to capture the other in a capturing race, and comparing the two counts to see who wins, whether the side to move decides it, or whether the race ends in seki. A group's count is made up of its outside liberties, its eye liberties and whichever shared liberties count for it in that type of race, plus any approach moves the opponent must play first.",
 "band":"20k-12k","detectability":"high",
 "detectionNote":"Liberty counts and the race result are exact from the board and a local search; a move that fills the wrong liberty or plays a lost race shows up as a count error.",
 "commonMisunderstandings":["Counting the empty points next to each group and comparing them. In a race a liberty means a move needed to capture, which can be more (approach moves, big eyes) or fewer (shared liberties that count for the other side) than the empty points."],
 "sources":["src-sl-capturing-race","src-sl-how-to-count-liberties","src-sl-liberty","src-sl-counting-liberties","src-sl-capturing-race-formula","src-sl-eye-vs-eye","src-sl-approach-liberty","src-sl-fighting-liberty",ZH],
 "relations":[{"type":"PART_OF","to":"capturing-race"},{"type":"REQUIRES","to":"liberties"}],
 "terms":{"en":{"preferred":"Liberty counting","alt":["Counting liberties"]},
   "zh":[zh("比气","比氣","bǐ qì",True)]},
 "uncertain":[
  "Sensei's Library uses 'liberty' in two senses, an empty adjacent point and a move needed to capture (Liberty; How to count liberties). The definition uses the second, which is the one Hunter adopts after introducing approach moves (book page).",
  "Jasiek further separates physical, approach and fighting liberties (Approach liberty; Fighting liberty); this node does not split them.",
  "No Japanese or Korean term for counting liberties was found on the term pages; the Underdog discussion mentions te and tekazu used by Japanese professionals, but that is not a term-page source."]
})
nodes.append({
 "id":"outside-liberties","kind":"Concept","assessment":"direct",
 "definition":"The liberties of a group in a capturing race that the opposing group in the race does not touch, so filling one takes a liberty from that group alone. Points that also touch other surrounding stones still count as outside liberties, since only the two racing groups decide what is inside, and approach moves the opponent needs are counted with them.",
 "band":"20k-12k","detectability":"high",
 "detectionNote":"Once the two racing chains are identified, their liberties not adjacent to the other chain are found exactly from the board.",
 "sources":["src-sl-outside-liberties","src-sl-fill-outside-liberties-first","src-sl-capturing-race","src-sl-approach-move","src-sl-exclusive-liberties",JA,ZH],
 "relations":[{"type":"PART_OF","to":"liberty-counting"},
   {"type":"CONTRASTS_WITH","to":"shared-liberties"}],
 "terms":{"en":{"preferred":"Outside liberties","alt":["External liberties"]},
   "ja":[{"written":"外ダメ","reading":"そとだめ","preferred":True}],
   "zh":[zh("外气","外氣","wài qì",True)]},
 "uncertain":[
  "The Sensei's Library definition is loosely worded, and a reader on Fill outside liberties first was confused by it; the replies there say only the two racing groups count, which the definition follows.",
  "Sensei's Library's 'exclusive liberties' are outside liberties plus eye liberties plus non-shared internal ones (Exclusive liberties); this node is the outside part only.",
  "The Outside Liberties page gives no Korean term ('-'), and none was found on the Korean Go Terms page."]
})
nodes.append({
 "id":"shared-liberties","kind":"Concept","assessment":"direct",
 "definition":"Empty points that touch both groups in a capturing race, so a move there takes a liberty from each. Who they count for depends on the type of race: they go to the side with an eye, or with the bigger eye, when only one side has that advantage, and when the eyes are equal (or both sides have none) enough of them make seki possible.",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"Liberties adjacent to both racing chains are found exactly from the board; whom they count for follows from the eye status of the two groups.",
 "commonMisunderstandings":["Counting the shared liberties for both groups. Richard Hunter reports this as a frequent error, even among dan players: in most races they count for one side only (Underdog)."],
 "sources":["src-sl-inside-liberties","src-sl-underdog","src-sl-capturing-race-formula","src-sl-eye-vs-no-eye","src-sl-counting-liberties-book","src-sl-fill-outside-liberties-first",JA,ZH],
 "relations":[{"type":"PART_OF","to":"liberty-counting"}],
 "terms":{"en":{"preferred":"Shared liberties","alt":["Inside liberties","Mutual liberties"]},
   "ja":[{"written":"共通ダメ","reading":"きょうつうだめ","preferred":True},
         {"written":"内ダメ","reading":"うちだめ"}],
   "zh":[zh("公气","公氣","gōng qì",True),zh("共气","共气","gòngqì")]},
 "uncertain":[
  "Words differ by source. The Sensei's Library page 'Inside liberties' (aliases Shared and Mutual liberties) counts as inside any point between the two groups, including some that touch only one of them; this node is the narrower 'touching both' sense used on Fill outside liberties first and Exclusive liberties.",
  "Hunter uses 'inside liberty' and deliberately avoids 'shared' and 'mutual' as misleading (book page; Underdog). One writer on Underdog takes 'inside liberties' to include eye liberties, and 'Internal liberties' is described as possibly equivalent to eye or exclusive liberties. 'Inside liberties' is kept as an alt here, but it is ambiguous.",
  "The Japanese Go Terms page lists 内ダメ as 'inside liberties' and 共通ダメ as 'shared dame, same as inside liberties'; 共通ダメ is chosen as preferred because it names sharing directly.",
  "共气 is given on the Chinese Go Terms page without a traditional form and with pinyin written as one word (gòngqì); the traditional form repeats the simplified one.",
  "No Korean term found."]
})
nodes.append({
 "id":"eye-liberties","kind":"Concept","assessment":"direct",
 "definition":"The liberties a group in a capturing race has inside its own eye. The opponent can fill them only from inside the eye, so they usually come near the end of the race. An eye of one to three points gives as many eye liberties as it has empty points, less any opposing stones already inside; a bigger eye gives more (see big eye liberties).",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"The eye's empty points and the opposing stones inside it are exact from the board; for eyes of four or more points use the big-eye count.",
 "sources":["src-sl-eye-liberties","src-sl-small-eye-liberties","src-sl-capturing-race","src-sl-eye-vs-no-eye","src-sl-internal-liberties",ZH],
 "relations":[{"type":"PART_OF","to":"liberty-counting"},{"type":"REQUIRES","to":"eye"},
   {"type":"OVERLAPS_WITH","to":"shared-liberties","note":"Both are liberties on the inside of the race, and some writers call both 'inside' or 'internal' liberties. Eye liberties are enclosed by one group alone and count only for that group; shared liberties touch both groups, and whom they count for depends on the eyes."}],
 "terms":{"en":{"preferred":"Eye liberties"},
   "zh":[zh("眼气","眼氣","yǎn qì",True),
         zh("内气","內氣","nèi qì",usageNote="Glossed on the Chinese Go Terms page as liberties surrounded only by one player's stones, which may be wider than the liberties of an eye.")]},
 "uncertain":[
  "The Eye liberties page gives Japanese 呼吸点 (kokyuten), but the Liberty page gives the same word for a liberty in general, so it is left out as not specific to eye liberties.",
  "内气 is included as a non-preferred term; its gloss ('liberties surrounded exclusively by one player's stones') matches eye liberties closely but is not identical.",
  "No Korean term found."]
})
nodes.append({
 "id":"big-eye-liberties","kind":"Concept","assessment":"direct",
 "definition":"How many liberties a big eye (four or more points) is worth in a capturing race. It is more than the number of empty points, because the stones the attacker plays inside get captured and the attacker must then fill the smaller eye left behind. Sensei's Library gives 5 for four points, 8 for five, 12 for six and 17 for seven, counted before any opposing stone is inside; stones already inside lower the count, and an eye in the corner can be worth less.",
 "band":"10k-3k","detectability":"high",
 "detectionNote":"The size and shape of the eye and the opposing stones inside it are exact from the board, and a local search gives the moves to capture.",
 "attributes":{"fourPoints":5,"fivePoints":8,"sixPoints":12,"sevenPoints":17},
 "sources":["src-sl-big-eye-liberties","src-sl-eye-liberties","src-sl-killable-eyeshapes","src-sl-big-eye","src-sl-how-to-count-liberties","src-sl-eye-vs-eye"],
 "relations":[{"type":"PART_OF","to":"liberty-counting"},{"type":"REQUIRES","to":"eye-space"},{"type":"REQUIRES","to":"eye-liberties"},
   {"type":"OVERLAPS_WITH","to":"nakade","note":"Both concern a dead eye shape filled from inside, and Sensei's Library uses 'nakade liberties' as another name for eye liberties. Nakade is the killing play that makes the shape dead; big eye liberties counts how many moves the capture then takes in a race."}],
 "terms":{"en":{"preferred":"Big eye liberties"}},
 "uncertain":[
  "Sources count two different things. 'Total internal liberties' on Killable eye shapes and the 5/8/12/17 table count from an empty eye; 'remaining internal moves to capture' there, and the comments on Big Eye Liberties, count after the stones needed to kill are already inside (for example 7 for a bulky five with one stone inside, 11 for a six-point eye). Which the player needs depends on the position.",
  "Both pages give a formula by eye size, L(n) = n(n-3)/2 + 3 (Eye liberties) or (n^2-3n+6)/2 (Big Eye Liberties), which agree; the per-shape table on Killable eye shapes gives the same totals for every shape of a size, but a different number of stones needed inside, so the effective count depends on the shape.",
  "Killable eye shapes excludes side and corner positions and shapes with cutting points; Big Eye warns that big eyes can be small in the corner.",
  "No Japanese, Chinese or Korean term found; Chinese 大眼 is glossed as an eye of two or more spaces, not the liberty count."]
})
nodes.append({
 "id":"approach-move","kind":"Concept","assessment":"direct",
 "definition":"An extra move a player must make in a capturing race before a liberty of the opposing group can be filled, because filling that liberty at once would put the player's own stones in atari (usually because they are short of liberties). Each approach move needed counts as an extra outside liberty of the opposing group, so a group can have more liberties than the empty points around it.",
 "band":"8k-1d","detectability":"high",
 "detectionNote":"For each liberty of the opposing chain, check whether filling it is self-atari for the filler; the extra moves needed to make it safe are found by a local search.",
 "sources":["src-sl-approach-move","src-sl-capturing-race","src-sl-no-eye-vs-no-eye","src-sl-eye-vs-no-eye","src-sl-approach-liberty","src-sl-counting-liberties-book",JA],
 "relations":[{"type":"PART_OF","to":"capturing-race"},{"type":"REQUIRES","to":"liberty-counting"},
   {"type":"OVERLAPS_WITH","to":"shortage-of-liberties","note":"A shortage of liberties in the attacker's own stones is the usual reason an approach move is needed. Shortage of liberties is the weakness; the approach move is the extra move it costs in the race."}],
 "terms":{"en":{"preferred":"Approach move"},
   "ja":[{"written":"ダメ詰め","reading":"だめづめ","preferred":True,"sense":"approach move in a capturing race (sense 1 on the Japanese Go Terms page; sense 2 is filling neutral points before the end of the game)"}]},
 "uncertain":[
  "The Approach Move page also uses the term broadly for any move that takes a liberty from an opposing chain; this node is the narrower capturing-race sense the page then describes.",
  "The Approach Move page header gives Chinese 挂, Japanese 詰める and Korean 걸치다; these are left out: 挂 is the usual word for a corner approach (kakari), and the other two are verbs.",
  "Eye versus No Eye states a refinement: with no shared liberties each side can avoid one approach move by filling that liberty last, unless the opponent has an eye. Not put in the definition.",
  "Jasiek's 'approach liberty' (the minimum excess attacker moves to remove a string) is a related but different, more exact measure (Approach liberty page)."]
})
nodes.append({
 "id":"eye-vs-no-eye","kind":"Concept","assessment":"direct",
 "definition":"A capturing race in which one group has an eye and the other has none. The shared liberties then count only for the group with the eye, so that group counts its outside, eye and shared liberties against the other group's outside liberties alone; with equal counts the side to move wins, and seki is not possible. The group with the eye usually wins, but it loses if the eyeless group has enough outside liberties.",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"The eye status of both racing groups and the three liberty counts are exact from the board in simple cases; a local search confirms the result.",
 "commonMisunderstandings":["Believing the group with the eye always wins. It can lose to a group with enough outside liberties, and making an eye can itself cost a liberty (Underdog; Eyes win semeais, which calls the usual English proverb deceptive; Eyes that lose liberties)."],
 "sources":["src-sl-eye-vs-no-eye","src-sl-me-ari-me-nashi","src-sl-eyes-win-semeais","src-sl-underdog","src-sl-capturing-race-formula","src-sl-eyes-that-lose-liberties","src-sl-counting-liberties-book","src-hunter-counting-liberties",JA,ZH,KO],
 "relations":[{"type":"PART_OF","to":"capturing-race"},{"type":"REQUIRES","to":"liberty-counting"},{"type":"REQUIRES","to":"eye"}],
 "terms":{"en":{"preferred":"Eye versus no eye","alt":["One eye versus no eye"]},
   "ja":[{"written":"眼アリ眼ナシ","reading":"めありめなし","preferred":True}],
   "zh":[zh("有眼杀无眼","有眼殺無眼","yǒu yǎn shā wú yǎn",True),zh("有眼杀瞎","有眼殺瞎","yǒu yǎn shā xiā")],
   "ko":[{"written":"유가무가","mr":"Yugamuga","preferred":True}]},
 "uncertain":[
  "The me-ari-me-nashi page gives the pinyin of 有眼杀无眼 as 'yōu yǎn shā wú yǎn'; the Chinese Go Terms page gives 'yǒu', which is used here.",
  "Hunter calls this Type 3 and uses 'one eye versus no eyes' (book page; Underdog); 'Eyes win semeais' is a proverb and not listed as a name.",
  "The McCune-Reischauer form 'Yugamuga' is taken from the Korean Go Terms page, where it is the second form given."]
})
nodes.append({
 "id":"big-eye-vs-small-eye","kind":"Concept","assessment":"direct",
 "definition":"A capturing race in which both groups have an eye but one eye is bigger: a big eye (four or more points) against a small one, or two big eyes of different sizes. The group with the bigger eye counts the shared liberties as its own, as in an eye against no eye race, on top of the extra liberties its big eye holds; with equal counts the side to move wins, and in general seki is not possible.",
 "band":"10k-3k","detectability":"high",
 "detectionNote":"Eye sizes, shapes and liberty counts of both groups are exact from the board; a local search confirms the result.",
 "sources":["src-sl-eye-vs-eye","src-sl-big-eye-wins-semeai","src-sl-capturing-race-formula","src-sl-big-eye","src-sl-counting-liberties-book","src-hunter-counting-liberties",JA],
 "relations":[{"type":"PART_OF","to":"capturing-race"},{"type":"REQUIRES","to":"big-eye-liberties"},{"type":"REQUIRES","to":"eye-vs-no-eye"},
   {"type":"OVERLAPS_WITH","to":"eye-vs-no-eye","note":"The same principle, that the favoured side counts the shared liberties, applies to both. In eye versus no eye the advantage is having an eye at all; here both sides have one and the advantage is the bigger eye."}],
 "terms":{"en":{"preferred":"Big eye versus small eye"},
   "ja":[{"written":"大ナカ小ナカ","reading":"おおなかこなか","preferred":True},{"written":"大中小中","reading":"おおなかこなか"}]},
 "uncertain":[
  "'Bigger' means more points in the eye, not more eye liberties left: Eye versus Eye notes that a nearly filled bigger eye still wins the shared liberties.",
  "Eye versus Eye says seki is 'in general' not possible; the definition keeps that hedge.",
  "Chinese 大眼杀小眼 is not on the Chinese Go Terms page or any page fetched, so it is left out; no Korean term found.",
  "Hunter calls this Type 5 and gives the Japanese as 'O Naka Ko Naka' (book page), matching the term page."]
})
nodes.append({
 "id":"no-eye-race","kind":"Concept","assessment":"direct",
 "definition":"A capturing race in which neither group has an eye advantage: neither has an eye, or both have eyes of the same kind (two small eyes, or two big eyes of the same size). The side with more exclusive liberties is favoured, and seki becomes possible when there are enough shared liberties, at least two for eyeless groups and at least one for groups with eyes; with fewer, one group is captured, and equal counts are decided by who moves first.",
 "band":"15k-5k","detectability":"high",
 "detectionNote":"Eye status, exclusive and shared liberty counts are exact from the board; whether the result is capture or seki is confirmed by a local search.",
 "sources":["src-sl-no-eye-vs-no-eye","src-sl-eye-vs-eye","src-sl-capturing-race-formula","src-sl-underdog","src-sl-capturing-race","src-sl-counting-liberties-book","src-hunter-counting-liberties","src-sl-capturing-races-1"],
 "relations":[{"type":"PART_OF","to":"capturing-race"},{"type":"RESULTS_IN","to":"seki"},{"type":"REQUIRES","to":"shared-liberties"}],
 "terms":{"en":{"preferred":"No eye versus no eye"}},
 "uncertain":[
  "The node covers both no eye against no eye (Hunter's Types 1 and 2) and equal eyes (Types 4 and 6, on Sensei's Library's Eye versus Eye page); the id and English name describe only the first. The owner may prefer to rename it or split off an equal-eyes node.",
  "The No Eye versus No Eye page gives a threshold formula for seki that a reader there could not follow, and Jasiek's Capturing Races 1 is said to show shortcomings of the simple formula (Capturing race formula; Capturing Races 1 page). The definition states only the seki conditions from Capturing race formula.",
  "No Japanese, Chinese or Korean term for this type of race was found."]
})
nodes.append({
 "id":"fill-order","kind":"Concept","assessment":"pooled",
 "definition":"The order in which to fill liberties in a capturing race. The usual rule is outside liberties first and shared liberties as late as possible, because filling a shared liberty also removes one of one's own; against a group with an eye the shared liberties must be filled before its last eye liberty. There are exceptions, such as a move on a shared liberty that creates an extra approach move for the opponent.",
 "band":"15k-8k","detectability":"medium",
 "detectionNote":"Classify each filling move in a race as outside, shared or eye liberty and compare with the result of a local search; this needs the race to be recognised first.",
 "commonMisunderstandings":["Filling a shared liberty early, which takes a liberty from one's own group as well and can turn a seki or a win into a loss (Fill outside liberties first)."],
 "sources":["src-sl-fill-outside-liberties-first","src-sl-capturing-race","src-sl-diagonal-to-first-line","src-sl-eye-vs-no-eye","src-sl-dont-take-away-own-liberties","src-sl-stretch-to-gain-a-liberty","src-sl-big-eye-wins-semeai"],
 "relations":[{"type":"PART_OF","to":"capturing-race"},{"type":"REQUIRES","to":"liberty-counting"}],
 "terms":{"en":{"preferred":"Order of filling liberties"}},
 "uncertain":[
  "Sources give the order as a proverb ('fill outside liberties first') and as asides; no source sets out a full fill order, so the definition combines Capturing race, Fill outside liberties first and Eye versus No Eye.",
  "Related ordering points in the sources are not in the definition: play liberty-gaining stretches before filling the opponent's liberties (Stretch to gain a liberty), and in big-eye races capturing the opponent's stones too early can allow seki (Big Eye Wins Semeai).",
  "Fill order could also be modelled IS_A move-order; no source links them explicitly, so only PART_OF capturing-race is given.",
  "No Japanese, Chinese or Korean term found; the proverb is not used as the English name."]
})
nodes.append({
 "id":"increase-liberties","kind":"Technique","assessment":"direct",
 "definition":"Moves that add liberties to one's own group in a capturing race or when short of liberties, such as a stretch toward open points, a descent, or a cut that the opponent must answer before filling a liberty. Sensei's Library advises playing such moves before filling the opponent's liberties, since the opponent may take the point first and remove a liberty instead.",
 "band":"10k-1d","detectability":"medium",
 "detectionNote":"Compare the group's liberty count (in moves to capture) before and after the move and its answer; a net gain in a race is an instance.",
 "sources":["src-sl-stretch-to-gain-a-liberty","src-sl-cut-to-gain-a-liberty","src-sl-nose-point","src-sl-descent","src-sl-dont-take-away-own-liberties","src-sl-capturing-race","src-sl-give-me-liberties",ZH],
 "relations":[{"type":"IS_A","to":"liberty-tesuji"},{"type":"SERVES","to":"gain-liberties"},{"type":"APPLIED_IN","to":"capturing-race"},
   {"type":"USES","to":"descent"},{"type":"USES","to":"cutting-move"},
   {"type":"CONTRASTS_WITH","to":"reduce-liberties"}],
 "terms":{"en":{"preferred":"Increase liberties"},
   "zh":[zh("长气","長氣","cháng qì",True,sense="the technique of gaining liberties"),
         zh("延气","延氣","yán qì",sense="the technique of gaining liberties"),
         zh("宽气","寬氣","kuān qì",sense="the technique of gaining liberties"),
         zh("伸气","伸氣","shēn qì"),
         zh("松气","鬆氣","sōng qì")]},
 "uncertain":[
  "The task mentions two hanes as a way to gain liberties; no fetched page shows it, so it is left out.",
  "The English 'Increase liberties' already names the goal gain-liberties (non-preferred); here it is preferred for the technique.",
  "All five Chinese terms are glossed only 'increase liberties' on the Chinese Go Terms page, so they name both the goal and the technique; 伸气 and 松气 are also added to gain-liberties under existing.",
  "No Japanese or Korean term found; ノビ (a stretch that adds two liberties) and キリ一本 (Cut to gain a liberty) name single move forms, not the technique."]
})
nodes.append({
 "id":"reduce-liberties","kind":"Technique","assessment":"direct",
 "definition":"Filling an opposing group's liberties so that it loses them faster than it can gain new ones, for example with a throw-in that leaves the stones short of liberties, a squeeze that wrings them into a clumsy shape, an attachment that takes a liberty while making two follow-ups miai, or a play on the group's nose point that stops it extending.",
 "band":"10k-1d","detectability":"medium",
 "detectionNote":"Compare the opposing group's liberty count (in moves to capture) before and after the sequence; a reduction greater than the moves spent is an instance.",
 "sources":["src-sl-throw-in","src-sl-squeeze-tesuji","src-sl-belly-attachment","src-sl-nose-point","src-sl-two-stone-corner-squeeze","src-sl-capturing-race","src-sl-give-me-liberties",ZH],
 "relations":[{"type":"IS_A","to":"liberty-tesuji"},{"type":"SERVES","to":"capture"},{"type":"APPLIED_IN","to":"capturing-race"},
   {"type":"USES","to":"throw-in"},{"type":"USES","to":"squeeze"},{"type":"USES","to":"attachment"},
   {"type":"OVERLAPS_WITH","to":"shortage-of-liberties","note":"Reducing liberties often works by creating a shortage of liberties, as the throw-in does. Shortage of liberties is the state of the stones; reduce liberties is the technique of taking liberties away efficiently."}],
 "terms":{"en":{"preferred":"Reduce liberties"},
   "zh":[zh("紧气","緊氣","jǐn qì",True),zh("收气","收氣","shōu qì")]},
 "uncertain":[
  "The task mentions a placement; no fetched page shows a placement used to reduce liberties, so the attachment from Belly attachment is given instead.",
  "杀气 is glossed 'to attack / reduce liberties (?)' on the Chinese Go Terms page; the page marks it uncertain, so it is left out.",
  "No Japanese or Korean term found; 身攻め (Mizeme) on the Japanese Go Terms page is reducing one's own liberties, the opposite."]
})

existing=[{"id":"gain-liberties","terms":{"zh":[zh("伸气","伸氣","shēn qì"),zh("松气","鬆氣","sōng qì")]},"sources":[ZH],"uncertain":["Both are glossed 'increase liberties' on the Chinese Go Terms page, like the existing 长气, 延气 and 宽气."]}]
deferred=[{"from":"approach-ko","type":"OVERLAPS_WITH","to":"approach-move","note":"Sensei's Library (Approach Move) calls a ko that needs one or more approach moves to win an approach ko. The approach move is the extra move itself, in a race or a ko; an approach ko is the kind of ko that needs it. Source: src-sl-approach-move."}]
out={"slice":"1c-races","sources":sources,"nodes":nodes,"existing":existing,"deferred":deferred}
json.dump(out,open('/tmp/opencode/phase1/1c-races.json','w'),ensure_ascii=False,indent=2)
used=set(s for n in nodes for s in n["sources"])|{ZH}
print("unused sources:",[s["id"] for s in sources if s["id"] not in used])
