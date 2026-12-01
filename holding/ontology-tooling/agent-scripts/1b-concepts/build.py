import json
SL="https://senseis.xmp.net/?"
def web(id,title,page): return {"id":id,"kind":"web","title":"Sensei's Library: "+title,"url":SL+page}
sources=[
 web("src-sl-japanese-go-terms","Japanese Go Terms","JapaneseGoTerms"),
 web("src-sl-chinese-go-terms","Chinese Go Terms","ChineseGoTerms"),
 web("src-sl-korean-go-terms","Korean Go Terms","KoreanGoTerms"),
 web("src-sl-life-and-death","Life and Death","LifeAndDeath"),
 web("src-sl-eye","Eye","Eye"),
 web("src-sl-false-eye","False Eye","FalseEye"),
 web("src-sl-half-eye","Half-eye","HalfEye"),
 web("src-sl-eyespace","Eyespace","EyeSpace"),
 web("src-sl-two-eyes","Two Eyes","TwoEyes"),
 web("src-sl-seki","Seki","Seki"),
 web("src-sl-nakade","Nakade","Nakade"),
 web("src-sl-killing-techniques","Killing techniques","KillingTechniques"),
 web("src-sl-living-techniques","Living techniques","LivingTechniques"),
 web("src-sl-killing-versus-capturing","Killing Versus Capturing","KillingVersusCapturing"),
 web("src-sl-alive","Alive","Life"),
 web("src-sl-unconditional-life","Unconditional life","UnconditionalLife"),
 web("src-sl-bensons-definition","Benson's Definition of Unconditional Life","BensonsDefinitionOfUnconditionalLife"),
 web("src-sl-pass-alive","Pass-alive","PassAlive"),
 web("src-sl-unsettled","Unsettled","Unsettled"),
 web("src-sl-dead","Dead","Dead"),
 web("src-sl-status","Status","Status"),
 web("src-sl-vital-point","Vital point","VitalPoint"),
 web("src-sl-eye-stealing-tesuji","Eye-Stealing Tesuji","EyeStealingTesuji"),
 web("src-sl-recognizing-an-eye","Recognizing an Eye","RecognizingAnEye"),
 web("src-sl-eyes-collection","Eyes Collection","EyesCollection"),
 web("src-sl-eye-shape","Eye Shape","EyeShape"),
 web("src-sl-special-properties-of-the-corner","Special Properties of the Corner","SpecialPropertiesOfTheCorner"),
 web("src-sl-big-eyes-small-in-corner","Big eyes can be small in the corner","BigEyesCanBeSmallInTheCorner"),
 web("src-sl-one-two-point","Strange things happen at the one-two point","StrangeThingsHappenAtTheOneTwoPoint"),
 web("src-sl-bent-four-in-the-corner","Bent four in the corner","BentFourInTheCorner"),
 web("src-sl-bent-four-in-the-corner-is-dead","Bent four in the corner is dead","BentFourInTheCornerIsDead"),
 web("src-sl-corner-shapes","Corner shapes","CornerShapes"),
 web("src-sl-false-seki","False Seki","FalseSeki"),
 web("src-sl-all-about-sekis","All you ever wanted to know about sekis","AllYouEverWantedToKnowAboutSekis"),
 web("src-sl-seki-area-territory-scoring","Seki in area and territory scoring","SekiInAreaAndTerritoryScoring"),
 web("src-sl-tesuji","Tesuji","Tesuji"),
 {"id":"src-davies-life-and-death","kind":"book","title":"Davies, Life and Death (Elementary Go Series, vol. 4)","locator":"named by Sensei's Library (Status page) as the origin of the alive / unsettled / dead classification"},
]

def ja(w,r,pref=False,**k):
  d={"written":w,"reading":r}
  if pref: d["preferred"]=True
  d.update(k); return d
def zh(hs,ht,py,pref=False,**k):
  d={"hans":hs,"hant":ht,"pinyin":py}
  if pref: d["preferred"]=True
  d.update(k); return d
def ko(w,pref=False,**k):
  d={"written":w}
  if pref: d["preferred"]=True
  d.update(k); return d

nodes=[
{
 "id":"group-status","kind":"Concept","assessment":"direct",
 "definition":"The life-and-death verdict on a group: alive (it survives even when the opponent moves first), dead (it cannot live even when its owner moves first) or unsettled (the result depends on who plays first locally). Results may also hinge on a ko or end in seki. The strictest kind of life, unconditional or pass-alive life, can be proved from the board alone with Benson's algorithm.",
 "band":"25k-15k","detectability":"medium",
 "detectionNote":"Unconditional life is exact by Benson's algorithm; other alive, dead and unsettled verdicts need a local search with each side moving first, or an engine ownership estimate.",
 "rulesNote":"Rule sets settle disputed status differently at the end of the game (by agreement, by hypothetical play, or by playing on), and Benson's test as usually stated assumes suicide is illegal; under rules allowing suicide it needs a stricter condition.",
 "sources":["src-sl-status","src-sl-alive","src-sl-dead","src-sl-unsettled","src-sl-unconditional-life","src-sl-bensons-definition","src-sl-pass-alive","src-davies-life-and-death"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"two-eyes"},
  {"type":"OVERLAPS_WITH","to":"weak-group","note":"Both describe how safe a group is. Group status is the life-and-death verdict (alive, dead, unsettled) read out locally; a weak group is a fighting term for a group in open play that lacks secure eyes or a base, before any such verdict can be read. Sensei's Library uses 'unsettled' in both senses."}
 ],
 "terms":{"en":{"preferred":"Group status","alt":["Status"]}},
 "uncertain":[
  "No Japanese, Chinese or Korean term for 'status' itself was found. The term pages give words for the states (生き / 死に, 活棋 / 死棋, 살아있는 / 죽은 on the Alive and Dead pages, and 無条件生き / 净活 for unconditional life); these name single states or the goal live, so none was attached here.",
  "'Unconditional life' is ambiguous on Sensei's Library: in tsumego it means alive without ko (seki allowed); in research it means pass-alive, the sense Benson's algorithm proves. The definition names the second sense explicitly.",
  "REQUIRES two-eyes is my judgement (status is defined through two eyes or seki); the task did not ask for it."
 ]
},
{
 "id":"eye","kind":"Concept","assessment":"direct",
 "definition":"An empty point, or a small enclosed empty area, surrounded by one player's stones so that the opponent cannot play there unless the move captures the surrounding stones. It works as a liberty that cannot be taken away, which is why eyes are what let a group live.",
 "band":"30k-20k","detectability":"high",
 "detectionNote":"A single-point eye is found from the board: an empty point whose neighbours are one colour and whose wall is, or can be made, one chain (checked through the diagonal points); larger eyes are enclosed empty regions.",
 "sources":["src-sl-eye","src-sl-recognizing-an-eye","src-sl-two-eyes","src-sl-eyes-collection"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"liberties"},
  {"type":"OVERLAPS_WITH","to":"eye-space","note":"An eye is one space the opponent can no longer use; eye space is the whole area a group has for making eyes, which may still hold one eye, two, or none depending on its shape and on who plays first. Sensei's Library notes that larger surrounded spaces are also loosely called eyes."}
 ],
 "terms":{
  "en":{"preferred":"Eye","alt":["Real eye"]},
  "ja":[ja("眼","め",True)],
  "zh":[zh("眼","眼","yǎn",True,usageNote="Marked on the Chinese terms page as a word not specific to Go; it is the usual Go word for an eye.")],
  "ko":[ko("눈",True,termSource="src-sl-eye")]
 },
 "uncertain":[
  "Sensei's Library says there is no agreed formal definition of an eye: 'surrounded empty space' is too vague, and 'irremovable liberty' also covers shared liberties in seki, which are not usually called eyes. The definition follows the common understanding.",
  "Korean 눈 comes from the Eye page, not the Korean term page; the page gives the romanisation 'nun', so no McCune-Reischauer form is supplied.",
  "The Eye page also gives Japanese 目 (me); only 眼 is listed, as on the Japanese terms page, to avoid two terms with one reading.",
  "Chinese 眼 is marked with an asterisk (not specific to Go) on the Chinese terms page; kept because it is clearly the usual Go term."
 ]
},
{
 "id":"false-eye","kind":"Concept","assessment":"direct",
 "definition":"A point that looks like an eye but is not one, because the stones around it are not, and cannot be made, a single connected chain: the opponent holds enough of the diagonal points that part of the wall can be put in atari. The owner must in the end fill the point to save those stones or let them be captured, so it does not count towards the two eyes a group needs.",
 "band":"25k-15k","detectability":"high",
 "detectionNote":"The diagonal test: an apparently surrounded point is false if the opponent holds two of the four diagonal points in the centre, or one of the diagonal points at the edge or in the corner, and the wall stones can be captured.",
 "sources":["src-sl-false-eye","src-sl-recognizing-an-eye","src-sl-eye-stealing-tesuji","src-sl-two-eyes"],
 "commonMisunderstandings":["Counting a false eye as an eye: a group whose apparent second eye is false is dead or unsettled, even though it seems to have the space for two eyes."],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"eye"},
  {"type":"APPLIED_IN","to":"capturing"},
  {"type":"OVERLAPS_WITH","to":"half-eye","note":"A false eye has already failed as an eye because the opponent holds enough diagonal points; a half-eye is still open and becomes real or false depending on who plays there first. A half-eye that the opponent spoils often ends as a false eye."}
 ],
 "terms":{
  "en":{"preferred":"False eye"},
  "ja":[ja("欠け眼","かけめ",True),ja("カケ眼","かけめ")],
  "zh":[zh("假眼","假眼","jiǎ yǎn",True)],
  "ko":[ko("옥집",True,termSource="src-sl-false-eye")]
 },
 "uncertain":[
  "The diagonal test is a beginner's rule of thumb: Recognizing an Eye says it works in most cases but is not foolproof, and False Eye Life and seki show groups that live with false eyes.",
  "The False Eye page writes the Japanese as 欠け眼 / 欠け目; the Japanese terms page gives 欠け眼 and カケ眼, which are used. Both share the reading かけめ, so the merge may give the second a numbered id.",
  "The False Eye page calls false eyes 'fundamentally bad shape'; that judgement is not written into the definition (rule D32).",
  "Korean 옥집 comes from the False Eye page, not the Korean term page; the page gives the romanisation 'okjib', so no McCune-Reischauer form is supplied.",
  "APPLIED_IN capturing rests on the False Eye page, which says forcing false eyes is a common way to cut liberties in squeezes and capturing problems.",
  "The Chinese 卡眼 (qiǎ yǎn on the False Eye page, kǎ yǎn on the term page) means 'to falsify an eye', the technique falsify-eye in another slice, so it is not listed here."
 ]
},
{
 "id":"half-eye","kind":"Concept","assessment":"direct",
 "definition":"An unfinished eye that becomes a real eye if its owner plays there first and is destroyed if the opponent plays there first. Because the two outcomes are miai, two half-eyes are worth one eye, and one eye plus a half-eye leaves a group unsettled.",
 "band":"15k-8k","detectability":"medium",
 "detectionNote":"Needs a short local search with each side moving first at the point; a half-eye is a point where the number of eyes differs by one between the two results.",
 "sources":["src-sl-half-eye","src-sl-eyes-collection","src-sl-japanese-go-terms"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"eye"}
 ],
 "terms":{
  "en":{"preferred":"Half-eye","alt":["Half eye"]},
  "ja":[ja("半眼","はんがん",True)]
 },
 "uncertain":[
  "No Chinese or Korean term found: the Half-eye page gives '-' for both, and the Chinese and Korean term pages have none.",
  "The Japanese terms page glosses hangan as 'an eye one can make in gote', which is narrower than the Half-eye page's 'who plays first' sense.",
  "The Half-eye page also lets 'half-eye' cover a three-quarter eye and treats both as fractional eyes; the definition covers only the basic half-eye.",
  "The Half-eye page marks the topic 'Beginner'; the 15k-8k band from the task may be late for meeting the idea, though combining half-eyes in reading is harder."
 ]
},
{
 "id":"eye-space","kind":"Concept","assessment":"direct",
 "definition":"The area a group encloses, or nearly encloses, in which it can try to make eyes. Its size and shape decide whether two eyes can be made, so an attacker tries to shrink it from outside (often with a hane) or spoil it from inside, and the defender tries to widen it.",
 "band":"25k-15k","detectability":"high",
 "detectionNote":"Region extraction: the empty (and opponent-occupied) points enclosed by a group's stones are found from the board; for groups that are only nearly enclosed the boundary is a judgement, so detection is less exact there.",
 "sources":["src-sl-eyespace","src-sl-eye-shape","src-sl-eye","src-sl-living-techniques","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"}
 ],
 "terms":{
  "en":{"preferred":"Eye space","alt":["Eyespace"]},
  "ja":[ja("懐","ふところ",True),ja("フトコロ","ふところ")],
  "zh":[zh("眼位","眼位","yǎn wèi",True)],
  "ko":[ko("궁도",True,termSource="src-sl-eyespace")]
 },
 "uncertain":[
  "The task suggested Japanese gankei (眼形); the Japanese terms page glosses it 'eye shape, eye potential' and the Eye Shape page gives it for eye shape, which Sensei's Library keeps apart from eye space, so it was left out.",
  "The Eyespace page notes Japanese futokoro is less general than English 'eyespace': it means a space surrounded, or nearly so, by the group's own stones.",
  "Chinese 眼形 (yǎn xíng) is glossed 'eye shape; eye space' on the Chinese terms page; only 眼位 ('eye potential; eye space') was listed.",
  "Korean 궁도 comes from the Eyespace page, not the Korean term page; no romanisation is given there, so no McCune-Reischauer form is supplied.",
  "The Chinese terms page gives 眼位 with no separate traditional form; hant is set equal to hans.",
  "Sensei's Library separates eye space (the area) from eye shape (the shape of its points) and eye potential (early-game room for eyes, from the base); this node covers the area only."
 ]
},
{
 "id":"two-eyes","kind":"Concept","assessment":"direct",
 "definition":"The usual condition for life: a group with two separate eyes cannot be captured, since the opponent can fill only one point per move and a stone in either eye would have no liberties. Two adjacent empty points that form a single eye do not count as two; a group that lives without two eyes does so in seki.",
 "band":"30k-20k","detectability":"high",
 "detectionNote":"Exact from the board once the eyes are formed: two separate enclosed points or regions each vital to the group, as in Benson's test; before they are formed it needs reading.",
 "sources":["src-sl-two-eyes","src-sl-recognizing-an-eye","src-sl-bensons-definition","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"eye"}
 ],
 "terms":{
  "en":{"preferred":"Two eyes"},
  "ja":[ja("二眼","にがん",True)],
  "zh":[zh("两眼","两眼","liǎngyǎn",True)]
 },
 "uncertain":[
  "No Korean term found: the Two Eyes page gives '-', and the Korean term page has none.",
  "The Chinese terms page gives 两眼 with no traditional form; hant is set equal to hans (the traditional character would be 兩, which the page does not give).",
  "The Two Eyes page qualifies the rule: a group counts as alive if it can make two eyes in answer to any threat, not only once they are complete."
 ]
},
{
 "id":"seki","kind":"Concept","assessment":"direct",
 "definition":"Mutual life: groups of both colours share liberties that neither side can fill without putting its own stones in atari, so both stay on the board to the end of the game. Seki can arise with or without eyes and often ends a capturing race that neither side can win by moving first.",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"At the end of the game a seki shows as shared liberties that either player would lose stones by filling; during play, whether a position will become seki needs reading.",
 "rulesNote":"How points inside a seki are scored depends on the rule set: under territory scoring the empty points (and, in Japanese rules, eyes) of groups in seki count nothing, while area scoring counts the stones and eyes. Under the Japanese 1989 rules stones touching dame are formally in seki.",
 "attributes":{"kinds":["no eyes","one eye each","eyes on one side only","with false eyes","partly filled eye space","double-ko seki","hanezeki (strings in atari)"]},
 "sources":["src-sl-seki","src-sl-all-about-sekis","src-sl-seki-area-territory-scoring","src-sl-two-eyes","src-sl-false-seki","src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"PART_OF","to":"capturing-race"},
  {"type":"OVERLAPS_WITH","to":"two-eyes","note":"Both are ways a group survives. Two eyes give independent life that does not depend on any neighbour and usually makes points; seki leaves shared liberties, depends on the opposing group staying alive too, and usually makes no points."}
 ],
 "terms":{
  "en":{"preferred":"Seki","alt":["Mutual life"]},
  "ja":[ja("セキ","せき",True)],
  "zh":[zh("双活","雙活","shuāng huó",True),zh("共活","共活","gòng huó")],
  "ko":[ko("빅",True,mr="Pik")]
 },
 "uncertain":[
  "The kinds follow the section headings of the Seki page. A false seki is not listed: the False Seki page says it only looks like a seki because one side's stones are dead, and contributors there dispute whether the term is useful. Time seki (a clock effect) is also left out.",
  "These terms already denote the goal make-seki (with a sense note); seki should be their preferred node from now on.",
  "The link make-seki OVERLAPS_WITH seki is stored from make-seki (sorts first) and is in `deferred`.",
  "The Seki page marks the topic 'Beginner'; the 15k-8k band from the task reflects reading seki in play rather than first meeting it."
 ]
},
{
 "id":"nakade","kind":"Concept","assessment":"direct",
 "definition":"A play on the vital point inside an opponent's enclosed eye space that stops it from being split into two eyes; the word also names stones already inside an eye space that do this. Only certain eye shapes can be killed this way (straight and bent three, pyramid four, bulky and crossed five, rabbity six and a few more), and in a capturing race the size of such a shape fixes how many moves are needed to capture it.",
 "band":"25k-15k","detectability":"high",
 "detectionNote":"Match the enclosed eye space against the known killable shapes and check whether the move is on the shape's central point; outside liberties and cutting points can change the result, so a short search confirms it.",
 "sources":["src-sl-nakade","src-sl-vital-point","src-sl-eye-shape","src-sl-killing-techniques","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"eye-space"},
  {"type":"SERVES","to":"kill"},
  {"type":"USES","to":"placement"},
  {"type":"APPLIED_IN","to":"capturing-race"},
  {"type":"OVERLAPS_WITH","to":"vital-point","note":"Sensei's Library says the life-and-death vital point has traditionally been called nakade. Nakade is narrower: it is the play inside an enclosed eye space that keeps it to one eye, and the shapes this works on. Vital point is the key point of any local shape, for either side, including points outside the eye space (such as an edge hane) and points for living."}
 ],
 "terms":{
  "en":{"preferred":"Nakade"},
  "ja":[ja("中手","なかで",True,literalMeaning="inside move"),ja("ナカデ","なかで")],
  "zh":[zh("点眼","點眼","diǎn yǎn",True)]
 },
 "uncertain":[
  "The Nakade page says a 30-kyu player needs these basics; the 25k-15k band from the task may be late for the simplest shapes, though shapes such as rabbity six or the corner cases come later.",
  "Korean 치중 is given on the Nakade page with '(Please correct the hangul)', so it was left out; the Korean term page lists 치중수 with disputed meanings. 치중 also already denotes the move form placement.",
  "USES placement rests on the Nakade page noting that the old character for nakade was sometimes read oki (placement); a nakade is geometrically a placement inside the eye space.",
  "Sensei's Library files nakade under 'Killing techniques'; the defender playing the same point to live is mentioned on the page but is not usually called nakade, so only SERVES kill is given.",
  "中手 and ナカデ share the reading なかで, so the merge may give the second a numbered id."
 ]
},
{
 "id":"corner-special-properties","kind":"Concept","assessment":"knowledge-only",
 "definition":"The ways in which life and death and fights in the corner differ from the side or the centre. Corner points have fewer liberties, so an eye can be made with fewer stones, a big eye is worth fewer liberties in a race, the 1-2 points are often vital, and some shapes (bent four, rectangular six) have a different status in the corner.",
 "band":"15k-5k",
 "rulesNote":"Bent four in the corner is dead as a rule under Japanese rules, which assume the defender has no unremovable ko threats; under other rule sets it may have to be played out as a ko.",
 "sources":["src-sl-special-properties-of-the-corner","src-sl-one-two-point","src-sl-big-eyes-small-in-corner","src-sl-bent-four-in-the-corner","src-sl-bent-four-in-the-corner-is-dead","src-sl-corner-shapes"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"APPLIED_IN","to":"capturing-race"}
 ],
 "terms":{"en":{"preferred":"Special properties of the corner"}},
 "uncertain":[
  "No Japanese, Chinese or Korean term found for this idea. The proverb 'strange things happen at the one-two point' (Japanese ni-no-ichi for the 1-2 point) is related but is a proverb, not a name, so it was not added as a term.",
  "The task's 'more eye space for fewer stones' is rendered as 'an eye can be made with fewer stones', which is what the 1-2 point page shows (occupying both 1-2 points makes an eye if the 2-2 point is safe).",
  "APPLIED_IN capturing-race is my addition, from 'Big eyes can be small in the corner', which is about liberty counts in races.",
  "The Special Properties page marks the topic 'Advanced'; the 15k-5k band from the task may be low for the rule-dependent cases."
 ]
},
{
 "id":"killing","kind":"Concept","assessment":"direct",
 "definition":"The skill of making an opponent's group dead: reading which moves leave it unable to make two eyes or a seki, for example by shrinking its eye space from outside, taking the vital point inside, or making its eyes false. Killing works on eyes rather than liberties, so a killed group usually stays on the board until it is worth removing.",
 "band":"25k-15k","detectability":"medium",
 "detectionNote":"A move counts as killing when an engine or local search shows the target group going from unsettled or alive to dead; in problems the 'to kill' tag gives it directly.",
 "commonMisunderstandings":["Playing to capture when killing is enough: ataris and other liberty-taking moves can shorten the attacker's own liberties and give the defender something to capture, while a move that takes away eye space would have killed more safely."],
 "sources":["src-sl-killing-techniques","src-sl-killing-versus-capturing","src-sl-dead","src-sl-life-and-death"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"REQUIRES","to":"reading"},
  {"type":"SERVES","to":"kill"},
  {"type":"CONTRASTS_WITH","to":"living"}
 ],
 "terms":{"en":{"preferred":"Killing","alt":["Killing techniques"]}},
 "uncertain":[
  "No term was attached: Japanese 殺し (koroshi) and Chinese 杀 / 杀棋 already denote the goal kill, and the term pages give no separate word for the skill. They could be added here with a sense if the owner wants the node named in those languages.",
  "The Killing Versus Capturing page notes that in capturing races killing moves are necessarily capturing moves; the distinction is sharpest elsewhere.",
  "The link capturing OVERLAPS_WITH killing is stored from capturing (sorts first) and is in `deferred`."
 ]
},
{
 "id":"living","kind":"Concept","assessment":"direct",
 "definition":"The skill of making one's own threatened group safe: reading how to widen its eye space, take the vital point, and make eyes the opponent cannot spoil, or else to connect out, run to the centre or settle for seki. Much of it consists of foreseeing and blocking the opponent's killing techniques.",
 "band":"25k-15k","detectability":"medium",
 "detectionNote":"A move counts as living when an engine or local search shows the player's group going from unsettled or dead-if-ignored to alive; in problems the 'to live' tag gives it directly.",
 "sources":["src-sl-living-techniques","src-sl-alive","src-sl-life-and-death","src-sl-two-eyes"],
 "relations":[
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"SERVES","to":"live"},
  {"type":"REQUIRES","to":"reading"}
 ],
 "terms":{"en":{"preferred":"Living","alt":["Living techniques"]}},
 "uncertain":[
  "No term was attached: Japanese 生き (iki) and Chinese 做活 / 求活 already denote the goal live, and the term pages give no separate word for the skill.",
  "The Living Techniques page includes escaping and connecting, which overlap the goals escape and connect; these are mentioned in the definition but not linked, since live already OVERLAPS_WITH escape.",
  "REQUIRES reading is added to mirror killing; the task did not ask for it."
 ]
},
{
 "id":"eye-tesuji","kind":"Technique","assessment":"direct",
 "definition":"The family of tesuji that make or destroy eyes: plays that steal an eye or make it false, take the vital point of an eye shape, or secure an eye the opponent could otherwise spoil. It groups the eye-related techniques of life and death under tesuji.",
 "detectability":"medium",
 "detectionNote":"Detected through its member techniques; the family itself is not recognised directly.",
 "sources":["src-sl-tesuji","src-sl-eye-stealing-tesuji","src-sl-killing-techniques","src-sl-living-techniques","src-ontology-design"],
 "relations":[
  {"type":"IS_A","to":"tesuji"},
  {"type":"PART_OF","to":"life-and-death"},
  {"type":"SERVES","to":"kill"},
  {"type":"SERVES","to":"live"}
 ],
 "terms":{"en":{"preferred":"Eye tesuji"}},
 "uncertain":[
  "No source names this family. Sensei's Library's Tesuji page files the eye-stealing tesuji under 'Attacking' and 'making eyes or eye-space' under 'Defending', and the Living Techniques page speaks of 'eye creating tesujis'. The name and grouping come from the ontology design document.",
  "No Japanese, Chinese or Korean term for the family. 目を欠く / 眼欠き (me wo kaku, steal an eye) and 点方 (diǎn fāng, eye-stealing tesuji) name a member technique, not the family."
 ]
},
]

deferred=[
 {"from":"make-seki","type":"OVERLAPS_WITH","to":"seki","note":"Stored from make-seki (sorts first), an existing goal. Make-seki is the aim of a sequence; seki is the resulting position and the concept of mutual life, which can also arise without either side aiming for it."},
 {"from":"capturing","type":"OVERLAPS_WITH","to":"killing","note":"Stored from capturing (sorts first), an existing domain. Sensei's Library separates killing from capturing: capturing removes stones by taking their liberties, killing makes a group unable to live by taking its eye space, often without capturing anything. In capturing races the two coincide."},
 {"from":"capturing-race","type":"RESULTS_IN","to":"seki","note":"The design document's own example (capturing-race RESULTS_IN seki); the Seki page shows hanezeki and other seki arising from races that neither side can start."},
]

frag={"slice":"1b-concepts","sources":sources,"nodes":nodes,"existing":[],"deferred":deferred}
json.dump(frag,open("/tmp/opencode/phase1/1b-concepts.json","w"),ensure_ascii=False,indent=2)
