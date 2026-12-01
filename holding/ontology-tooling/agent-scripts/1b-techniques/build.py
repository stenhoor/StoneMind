import json
SL="https://senseis.xmp.net/?"
def web(i,t,p): return {"id":i,"kind":"web","title":"Sensei's Library: "+t,"url":SL+p}
sources=[
 web("src-sl-japanese-go-terms","Japanese Go Terms","JapaneseGoTerms"),
 web("src-sl-chinese-go-terms","Chinese Go Terms","ChineseGoTerms"),
 web("src-sl-killing-techniques","Killing techniques","KillingTechniques"),
 web("src-sl-living-techniques","Living techniques","LivingTechniques"),
 web("src-sl-approach-in-tsumego","How to approach a life and death problem","ApproachInTsumego"),
 web("src-sl-overview-of-life-and-death","An overview of life and death","AnOverviewOfLifeAndDeath"),
 web("src-sl-eyespace","Eyespace","EyeSpace"),
 web("src-sl-peep-to-reduce-eyespace","Peep to reduce eyespace","PeepToReduceEyespace"),
 web("src-sl-there-is-death-in-the-hane","There is Death in the Hane","ThereIsDeathInTheHane"),
 web("src-sl-hane-cut-placement","Hane, Cut, Placement","HaneCutPlacement"),
 web("src-sl-hane","Hane","Hane"),
 web("src-sl-eye-stealing-tesuji","Eye-Stealing Tesuji","EyeStealingTesuji"),
 web("src-sl-placement","Placement","Placement"),
 web("src-sl-vital-point","Vital point","VitalPoint"),
 web("src-sl-eye-shape","Eye Shape","EyeShape"),
 web("src-sl-false-eye","False Eye","FalseEye"),
 web("src-sl-shut-in","Shut in","SealIn"),
 web("src-sl-preventing-escape-on-the-first-line","Preventing escape on the first line","PreventingEscapeOnTheFirstLine"),
 web("src-sl-sealing-in-by-cutting-across","Sealing in by cutting across","SealingInByCuttingAcross"),
 web("src-sl-check-escape-routes-first","Check escape routes first","CheckEscapeRoutesFirst"),
 web("src-sl-only-enclosed-groups-can-be-killed","Only enclosed groups can be killed","OnlyEnclosedGroupsCanBeKilled"),
 web("src-sl-one-two-point","Strange things happen at the one-two point","12PointPlacement"),
 web("src-sl-special-properties-of-the-corner","Special Properties of the Corner","SpecialPropertiesOfTheCorner"),
 web("src-sl-descent-tesuji","Descent tesuji","DescentTesuji"),
 web("src-sl-descent-example-3","Descent Example 3","DescentExample3"),
 web("src-sl-ugly-descent","Ugly descent","UglySagari"),
 web("src-sl-descent","Descent","Descent"),
 web("src-sl-sagari","Sagari","Sagari"),
 web("src-sl-seki","Seki","Seki"),
 web("src-sl-all-about-life-and-death","All About Life and Death","AllAboutLifeAndDeath"),
 web("src-sl-life-and-death-the-book","Life And Death - the book","LifeAndDeathTheBook"),
 web("src-sl-miai","Miai","Miai"),
 web("src-sl-watari","Watari","Watari"),
 web("src-sl-descent-example-1","Descent example 1","DescentExample1"),
 web("src-sl-six-die-but-eight-live","Six die but eight live","SixDieButEightLive"),
 web("src-sl-play-kikashi-before-living","Play Kikashi Before Defending","PlayKikashiBeforeLiving"),
 web("src-sl-tempo","Tempo","Tempo"),
 {"id":"src-davies-life-and-death-ch10","kind":"book","title":"Davies, Life and Death (Elementary Go Series, vol. 4)","locator":"chapter 10, 'False Eyes and Placement Techniques' (per the Sensei's Library table of contents)"},
 {"id":"src-davies-life-and-death-ch17","kind":"book","title":"Davies, Life and Death (Elementary Go Series, vol. 4)","locator":"chapter 17, 'The One-Two Points, Etc.' (per the Sensei's Library table of contents)"},
 {"id":"src-davies-life-and-death-ch28","kind":"book","title":"Davies, Life and Death (Elementary Go Series, vol. 4)","locator":"chapter 28, 'Seki in the Corner' (per the Sensei's Library table of contents)"},
 {"id":"src-davies-life-and-death-ch32","kind":"book","title":"Davies, Life and Death (Elementary Go Series, vol. 4)","locator":"chapter 32, 'Live or Link Up' (per the Sensei's Library table of contents)"},
 {"id":"src-davies-life-and-death-ch36","kind":"book","title":"Davies, Life and Death (Elementary Go Series, vol. 4)","locator":"chapter 36, 'Building Eye Shape' (per the Sensei's Library table of contents)"},
 {"id":"src-segoe-tesuji-dictionary-descent","kind":"book","title":"Segoe and Go Seigen, Tesuji Dictionary","locator":"1971 edition, vol. 2, p. 256 (a killing descent), as named by Sensei's Library (Descent Example 3)"},
 {"id":"src-cho-all-about-life-and-death","kind":"book","title":"Cho Chikun, All About Life and Death (Ishi Press, 1993)","locator":"Part Seven, Third Line Shapes on the Side, Pattern 12, as reproduced on Sensei's Library"},
]
TJ,TC="src-sl-japanese-go-terms","src-sl-chinese-go-terms"
nodes=[]
def N(**k): nodes.append(k)

N(id="reduce-eye-space",kind="Technique",assessment="direct",
 definition="Making an opponent group's eye space smaller from outside, usually with a hane, a descent or a peep along the edge of the space, so that what is left is too small or the wrong shape for two eyes. In a killing sequence it normally follows sealing the group in and comes before any play inside the space.",
 band="20k-10k",detectability="medium",
 detectionNote="Estimate the defender's enclosed eye space before and after a move played on or outside its boundary; a move that shrinks it and changes the group's status (by local search) is an instance.",
 sources=["src-sl-eyespace","src-sl-killing-techniques","src-sl-approach-in-tsumego","src-sl-overview-of-life-and-death","src-sl-there-is-death-in-the-hane","src-sl-peep-to-reduce-eyespace"],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"IS_A","to":"eye-tesuji"},{"type":"SERVES","to":"shrink-eye-space"},{"type":"SERVES","to":"kill"},
  {"type":"USES","to":"hane"},{"type":"USES","to":"descent"},{"type":"USES","to":"peep"},{"type":"REQUIRES","to":"eye-space"}],
 terms={"en":{"preferred":"Reducing eye space","alt":["Eye space reduction",{"written":"Undercut","sense":"reducing eye space or territory from underneath along the edge"}]}},
 uncertain=["Sensei's Library treats eye-space reduction as a killing step and lists it under Killing techniques, not as a tesuji; IS_A eye-tesuji follows the task and is a modelling choice.",
  "The task mentioned a 'slide'; none of the fetched pages names a slide for this, so the definition names the hane, descent and peep that they do show.",
  "No Japanese, Chinese or Korean term for eye-space reduction as a technique was found on the three term pages (ハネ殺し is used on death-in-the-hane instead)."])

N(id="eye-stealing-placement",kind="Technique",assessment="direct",
 definition="A play on the point where the opponent would make an eye, so that no proper eye can form there and at best a false eye remains; the same point would have made the eye if the defender had played it. It often also leaves the defender in clumsy shape, and it is most useful once the group can no longer run or widen its space.",
 band="12k-5k",detectability="medium",
 detectionNote="A move on an empty point the defender needs for an eye, after which local search finds one fewer possible eye; separating it from nakade and from falsifying an eye needs an eye-space segmentation.",
 commonMisunderstandings=["Playing inside first: the placement can let a group that is not yet sealed in run out or enlarge its space, so sealing in and reducing usually come before it."],
 sources=["src-sl-eye-stealing-tesuji","src-sl-killing-techniques","src-sl-placement","src-sl-approach-in-tsumego","src-sl-vital-point","src-sl-eye-shape",TJ,TC],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"IS_A","to":"eye-tesuji"},{"type":"USES","to":"placement"},{"type":"REQUIRES","to":"vital-point"},{"type":"SERVES","to":"kill"},
  {"type":"OVERLAPS_WITH","to":"falsify-eye","note":"Both leave the defender without a real eye at one place. Eye-stealing takes the point where the eye itself would form; falsifying an eye takes a diagonal point of an eye that already exists or is almost complete, so the eye is still there but cannot be kept."},
  {"type":"OVERLAPS_WITH","to":"nakade","note":"Both play at a vital point of the defender's space. Nakade is played inside one large enclosed eye so that it cannot be split into two eyes; eye-stealing prevents one particular eye from forming, often at the edge of the space or in an unfinished shape."},
  {"type":"CONTRASTS_WITH","to":"make-eye-shape"}],
 terms={"en":{"preferred":"Eye-stealing tesuji"},
  "ja":[{"written":"眼欠き","reading":"めかき","preferred":True}],
  "zh":[{"hans":"点方","hant":"點方","pinyin":"diǎn fāng","preferred":True}]},
 uncertain=["Sensei's Library's Eye-Stealing Tesuji page includes variants that make an eye false from a diagonal point, so its scope overlaps falsify-eye; the split between the two nodes is a modelling choice.",
  "The task's wording ('often a placement at a vital point or a descent', 'while staying safe') is not stated on any fetched page; the definition follows the Sensei's Library basic position, and USES placement follows the task and the Killing techniques page.",
  "The Japanese term page gives both 眼欠き and the verb phrase 目を欠く (the latter is what the Eye-Stealing Tesuji page shows); only the noun was kept.",
  "No Korean term found (the Eye-Stealing Tesuji page shows Korean as '-')."])

N(id="falsify-eye",kind="Technique",assessment="direct",
 definition="Turning what looks like an eye into a false eye by taking one of its diagonal points, sometimes with a throw-in, so that the defender's stones around the eye can later be put in atari and the eye cannot be kept. It removes eyes in life and death and also shortens a group's liberties in capturing problems.",
 band="20k-10k",detectability="high",
 detectionNote="Classify the eye next to the move as real or false before and after it; a move on a diagonal point that turns a real or potential eye false is an instance.",
 sources=["src-sl-false-eye","src-sl-eye-stealing-tesuji","src-sl-killing-techniques","src-davies-life-and-death-ch10",TC],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"IS_A","to":"eye-tesuji"},{"type":"REQUIRES","to":"false-eye"},{"type":"USES","to":"throw-in"},{"type":"SERVES","to":"kill"},{"type":"APPLIED_IN","to":"capturing"}],
 terms={"en":{"preferred":"Falsifying an eye"},
  "zh":[{"hans":"卡眼","hant":"卡眼","pinyin":"kǎ yǎn","preferred":True}]},
 uncertain=["The Chinese term page gives the pinyin of 卡眼 as kǎ yǎn, while the False Eye page gives qiǎ yǎn; the term page form was used.",
  "Japanese 打ち欠き (uchikaki, a throw-in that makes an eye false) already names throw-in in the ontology; it was not repeated here, though it would fit as a second sense.",
  "APPLIED_IN capturing rests on the False Eye page's remark that forced false eyes are common in capturing problems and squeezes.",
  "Davies' chapter is cited from its title only ('False Eyes and Placement Techniques'); the book itself was not read.",
  "No Japanese or Korean term for the technique (as opposed to the false eye itself) was found."])

N(id="seal-in",kind="Technique",assessment="pooled",
 definition="Closing off a group's routes to the centre and to friendly stones, so that it has to live where it is or die. In life and death it is normally the first step of a kill, since only an enclosed group can be killed; in the opening, sealing a group in low also builds outside influence.",
 band="20k-10k",detectability="medium",
 detectionNote="A move that removes the group's last open route to the centre or to a friendly group, found by an escape search before and after the move; whether it was aimed at killing is not visible in the record.",
 commonMisunderstandings=["Attacking the eyes of a group that can still run or connect out: destroying eye shape too early can push it into the attacker's area or throw away points."],
 sources=["src-sl-shut-in","src-sl-approach-in-tsumego","src-sl-killing-techniques","src-sl-preventing-escape-on-the-first-line","src-sl-sealing-in-by-cutting-across","src-sl-check-escape-routes-first","src-sl-only-enclosed-groups-can-be-killed",TJ,TC],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"PART_OF","to":"fighting"},{"type":"SERVES","to":"kill"}],
 terms={"en":{"preferred":"Seal in","alt":["Shut in"]},
  "ja":[{"written":"封鎖","reading":"ふうさ","preferred":True}],
  "zh":[{"hans":"封锁","hant":"封鎖","pinyin":"fēng suǒ","preferred":True}]},
 uncertain=["Sensei's Library files 'Shut in' under General Opening Principles and Mistake as well as Killing techniques; it is a strategic idea (influence, avoiding being sealed in) as much as a killing step.",
  "The Chinese term page marks 封锁 and 封 as not specific to Go; 封锁 was kept because the term page glosses it as 'seal in', but the Shut in page itself gives only 封 (fēng).",
  "Japanese 抑え込み (osaekomi, a block to shut in a group) and 二段オサエ were left out: they name particular moves, not the technique.",
  "No Korean term found."])

N(id="death-in-the-hane",kind="Technique",assessment="direct",
 definition="A killing method in which a hane, usually on the first line, cuts into the edge of a group's eye space so that what remains is a dead shape. The hane stone is often left to be captured, because taking it gives only a false eye, and a further hane or a placement follows.",
 band="20k-12k",detectability="medium",
 detectionNote="A first- or second-line hane against the edge of an enclosed group after which local search shows the group dead; the follow-up placement or second hane confirms the pattern.",
 sources=["src-sl-there-is-death-in-the-hane","src-sl-hane-cut-placement","src-sl-approach-in-tsumego","src-sl-hane","src-sl-descent-example-3",TJ],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"USES","to":"hane"},{"type":"SERVES","to":"kill"},{"type":"SERVES","to":"shrink-eye-space"},
  {"type":"OVERLAPS_WITH","to":"reduce-eye-space","note":"Death in the hane is one form of eye-space reduction: a hane from outside that leaves a dead shape. Reducing eye space is the general aim and can also be done by a descent or a peep."},
  {"type":"OVERLAPS_WITH","to":"eye-stealing-placement","note":"The proverb 'hane, cut, placement' puts them in sequence: the hane works on the edge of the space from outside, and the eye-stealing play or placement then takes the point where an eye would form. Capturing the hane stone often leaves only a false eye."},
  {"type":"OVERLAPS_WITH","to":"descent-to-kill","note":"Both are edge moves that kill. The hane reaches around the defender's stones; the descent extends the attacker's own stones to the edge. Sensei's Library shows a position where only the descent kills and the hane does not."}],
 terms={"en":{"preferred":"Death in the hane","alt":["There is death in the hane"]},
  "ja":[{"written":"ハネ殺し","reading":"はねごろし","preferred":True},{"written":"死はハネにあり","reading":"し は はね に あり"}]},
 uncertain=["The English preferred name is a shortening of the proverb; no other English name for the technique was found. The owner may prefer a descriptive name.",
  "The proverb 死はハネにあり is kept only as a non-preferred term; the preferred Japanese is ハネ殺し, glossed on the term page as a killing sequence starting with a hane.",
  "The node could equally be IS_A reduce-eye-space (Sensei's Library says the hane's main purpose is to reduce eye space); OVERLAPS_WITH was used as the task asked.",
  "No Chinese or Korean term found (the proverb page shows both as '-')."])

N(id="two-one-point",kind="Technique",assessment="direct",
 definition="A play on a 1-2 point in the corner (the first-line point next to the 1-1 point) that kills or wins locally by using the corner's peculiarities: the 1-1 point has only two liberties, a stone at 1-2 cannot be approached from the 1-1 side, and corner ko and bent-four shapes arise there. The same points are also efficient for the defender's own eye-making.",
 band="12k-1d",detectability="high",
 detectionNote="A move on a 1-2 point that changes the local status of a corner group or the result of a corner capturing race, read by local search.",
 sources=["src-sl-one-two-point","src-sl-killing-techniques","src-sl-special-properties-of-the-corner","src-davies-life-and-death-ch17",TJ],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"IS_A","to":"eye-tesuji"},{"type":"USES","to":"placement"},{"type":"REQUIRES","to":"vital-point"},{"type":"REQUIRES","to":"corner-special-properties"},{"type":"SERVES","to":"kill"},{"type":"APPLIED_IN","to":"capturing-race"}],
 terms={"en":{"preferred":"1-2 point placement","alt":["One-two point"]},
  "ja":[{"written":"二の一","reading":"にのいち","preferred":True}]},
 uncertain=["Sensei's Library treats the 1-2 point as a place where 'strange things happen' for both sides: eye-making, ko, throw-ins and approach moves in capturing races, not only a killing tesuji. PART_OF killing is narrower than the source.",
  "二の一 (ninoichi) is glossed on the term page as the 1-2 point itself, not a technique; it is kept as the only Japanese name found.",
  "'2-1 point' was not found on any fetched page; Sensei's Library writes '1-2 point' and 'one-two point'. The Killing techniques page links its entry as '1-2 point placement', though the move is not always a placement (throw-ins and hanes also occur).",
  "No Chinese term (一二妙手 or similar) or Korean term was found on the term pages."])

N(id="descent-to-kill",kind="Technique",assessment="direct",
 definition="A descent to the first line that kills by taking eye space or liberties the defender needs. In corner capturing races it can leave the opponent needing an extra approach move because of a shortage of liberties, and in some shapes it kills where a hane does not.",
 band="15k-5k",detectability="high",
 detectionNote="An attacking first-line descent after which local search shows the defender's group dead or the capturing race won; liberty counts before and after are exact.",
 sources=["src-sl-descent-tesuji","src-sl-descent-example-3","src-sl-killing-techniques","src-sl-ugly-descent","src-sl-descent","src-sl-sagari","src-segoe-tesuji-dictionary-descent"],
 relations=[{"type":"PART_OF","to":"killing"},{"type":"USES","to":"descent"},{"type":"USES","to":"shortage-of-liberties"},{"type":"SERVES","to":"kill"},{"type":"APPLIED_IN","to":"capturing-race"},
  {"type":"OVERLAPS_WITH","to":"reduce-eye-space","note":"A killing descent may reduce eye space, but it can also kill by taking liberties; reducing eye space is the aim, which can be reached with a hane or a peep as well."}],
 terms={"en":{"preferred":"Descent tesuji"}},
 uncertain=["Sensei's Library's Descent tesuji page shows a corner descent that gains a liberty in a capturing race, not one that removes eye space; its killing role comes from the Killing techniques index and Descent Example 3 ('there is death in the sagari'). The preferred name may need to be shared with or moved to a liberty tesuji later.",
  "Japanese オリキリ and サガリキリ, and Chinese 硬腿 (yìng tuǐ), name a first-line descent as a move, not the killing technique, so they were left out; the descent move form already carries 下がり and 立.",
  "The Segoe and Go Seigen Tesuji Dictionary is cited only as named on Descent Example 3; the book itself was not read.",
  "No Korean term found."])

N(id="enlarge-eye-space",kind="Technique",assessment="direct",
 definition="Making one's own group's eye space bigger, for example by extending along the edge or blocking the opponent's reducing move, so that the space becomes large enough for two eyes. It is the defender's answer to eye-space reduction and comes before making eye shape inside the space.",
 band="20k-10k",detectability="medium",
 detectionNote="Estimate the group's enclosed eye space before and after the defender's move; a move that widens it and improves the group's status is an instance.",
 sources=["src-sl-living-techniques","src-sl-approach-in-tsumego","src-sl-overview-of-life-and-death","src-sl-eyespace"],
 relations=[{"type":"PART_OF","to":"living"},{"type":"SERVES","to":"live"},{"type":"REQUIRES","to":"eye-space"},{"type":"CONTRASTS_WITH","to":"reduce-eye-space"},
  {"type":"OVERLAPS_WITH","to":"make-eye-shape","note":"Both help a group make two eyes. Enlarging adds points to the space at its edge; making eye shape works inside the space, playing its vital point so that it divides into two eyes."}],
 terms={"en":{"preferred":"Enlarging eye space","alt":["Expanding eye space"]}},
 uncertain=["The fetched pages state the idea in general terms ('increase your eyespace', 'expand the eye space') without diagrams of particular moves; the hane and descent named in the task are not shown, so no USES edges were added.",
  "No Japanese, Chinese or Korean term for the technique was found; Chinese 扩大 and 扩张 ('enlarge') are marked on the term page as not specific to Go."])

N(id="make-eye-shape",kind="Technique",assessment="direct",
 definition="Playing the vital point of one's own eye space so that it can be divided into two eyes, or so that the eye shape cannot be spoiled. It is the defender's side of the same point the attacker would use to steal an eye, and it often has to be played with care about the group's liberties.",
 band="20k-12k",detectability="medium",
 detectionNote="A defender's move inside or at the edge of its own space after which local search shows the group alive where it was unsettled; it is not separable from enlarging the space without an eye-space model.",
 sources=["src-sl-approach-in-tsumego","src-sl-living-techniques","src-sl-all-about-life-and-death","src-sl-eye-stealing-tesuji","src-sl-one-two-point","src-sl-vital-point","src-davies-life-and-death-ch36","src-cho-all-about-life-and-death",TJ],
 relations=[{"type":"PART_OF","to":"living"},{"type":"IS_A","to":"eye-tesuji"},{"type":"REQUIRES","to":"vital-point"},{"type":"SERVES","to":"live"}],
 terms={"en":{"preferred":"Making eye shape","alt":["Building eye shape"]},
  "ja":[{"written":"眼持ち","reading":"めもち","preferred":True}]},
 uncertain=["Sensei's Library's Vital point page says the defender's best living move is not usually called 'the vital point'; the task's REQUIRES vital-point treats the eye-making point as one.",
  "眼持ち (memochi) is glossed on the term page as 'making an eye', which is close to but broader than this technique.",
  "Chinese 做眼 was not found on the term page; 做活 there means 'make life' and already names the live goal. No Korean term found.",
  "Davies' chapter 36 is cited from its title only ('Building Eye Shape')."])

N(id="live-in-seki",kind="Technique",assessment="direct",
 definition="Saving a group by forcing a seki when two eyes cannot be made: the group shares liberties with the attacker's stones that neither side can fill without being captured, so it stays on the board. It counts as life, but under territory scoring the group usually gains no points.",
 band="12k-5k",detectability="medium",
 detectionNote="Local search or engine ownership shows the group and the adjacent opponent stones both surviving with shared liberties that neither side fills; whether seki was chosen over a failed attempt at two eyes needs the alternatives.",
 rulesNote="The status is the same under all rules, but what a seki scores differs: under Japanese rules the eyes of groups in seki count no territory, while area scoring counts the stones and their eyes.",
 sources=["src-sl-living-techniques","src-sl-seki","src-sl-all-about-life-and-death","src-cho-all-about-life-and-death","src-davies-life-and-death-ch28"],
 relations=[{"type":"PART_OF","to":"living"},{"type":"REQUIRES","to":"seki"},{"type":"SERVES","to":"make-seki"},{"type":"SERVES","to":"live"}],
 terms={"en":{"preferred":"Living in seki"}},
 uncertain=["The term pages give terms only for seki itself (セキ, 双活, 共活, 빅), already on make-seki and seki; none names the technique, so it has English only.",
  "The All About Life and Death sample on Sensei's Library reaches seki only in a comment on a 'Black to live' problem; Davies' chapter 28 is cited from its title ('Seki in the Corner') only."])

N(id="live-or-connect",kind="Technique",assessment="direct",
 definition="Defending a group that has two ways to safety, making two eyes in place or connecting to friendly stones, so that the opponent cannot stop both: preventing one gives the other. The connecting route is often a link along the edge, such as a descent that threatens to connect underneath.",
 band="12k-5k",detectability="medium",
 detectionNote="Local search finds two separate defender continuations, one that lives and one that connects out, each enough on its own, and no attacking move that stops both.",
 sources=["src-sl-living-techniques","src-sl-approach-in-tsumego","src-davies-life-and-death-ch32","src-sl-life-and-death-the-book","src-sl-six-die-but-eight-live","src-sl-descent-example-1","src-sl-only-enclosed-groups-can-be-killed","src-sl-miai","src-sl-watari"],
 relations=[{"type":"PART_OF","to":"living"},{"type":"SERVES","to":"live"},{"type":"SERVES","to":"connect"},{"type":"USES","to":"double-threat"},
  {"type":"OVERLAPS_WITH","to":"watari","note":"Watari is the connecting move underneath; live or connect is the defender's double option, in which a watari is often the connecting half."}],
 terms={"en":{"preferred":"Live or connect","alt":["Live or link up"]}},
 uncertain=["Davies' chapter 32 ('Live or Link Up') is cited from its title only. The Sensei's Library support is indirect: 'connect to another group' on Living techniques, and Six die but eight live, where a threat to connect by a descent lets six stones live.",
  "USES double-threat is a modelling choice; the double option may be the defender's position rather than a single move.",
  "No Japanese, Chinese or Korean term for the technique was found."])

N(id="gain-tempo-to-live",kind="Technique",assessment="pooled",
 definition="Getting the extra move a group needs to make life by first playing a threat the opponent must answer, such as a threat to capture stones, cut or connect out, and then using the gained time to make eyes. The threat must be one that still works now; once the group has lived, the same move may no longer be answered.",
 band="10k-3k",detectability="low",
 detectionNote="Needs a forcing move that the opponent answered, followed by the eye-making move; that the threat was played to gain time for life is not visible in the record, so it is inferred.",
 sources=["src-sl-play-kikashi-before-living","src-sl-approach-in-tsumego","src-sl-six-die-but-eight-live","src-sl-tempo"],
 relations=[{"type":"PART_OF","to":"living"},{"type":"SERVES","to":"gain-tempo"},{"type":"SERVES","to":"live"},
  {"type":"OVERLAPS_WITH","to":"live-or-connect","note":"Live or connect keeps two routes to safety open so that one of them is always left; gaining tempo uses a threat that the opponent must answer to buy one extra move for making eyes."}],
 terms={"en":{"preferred":"Gaining tempo to live"}},
 uncertain=["Weakest evidence in the slice. Sensei's Library's 'Play kikashi before defending' (also called 'kikashi before living') covers forcing moves before living, mainly for later gain or shape, which overlaps with but is not the same as gaining time to live; Six die but eight live shows a threat to connect that lets a group live.",
  "Davies' Life and Death has a chapter titled 'Threat to Capture' (33), which may cover this, but its content could not be confirmed, so it is not cited.",
  "The existing gain-tempo goal is defined as keeping the initiative (for example living in sente), which differs slightly from gaining a move in order to live.",
  "No Japanese, Chinese or Korean term found; the English name is descriptive, not attested."])

for n in nodes:
    rel=n.pop("relations"); terms=n.pop("terms"); unc=n.pop("uncertain")
    n["relations"]=rel; n["terms"]=terms; n["uncertain"]=unc
out={"slice":"1b-techniques","sources":sources,"nodes":nodes,"existing":[],
 "deferred":[
  {"from":"live-or-connect","type":"OVERLAPS_WITH","to":"miai","note":"Live or connect is one use of miai in life and death: the two ways to safety are miai. Miai is the general structure of two equivalent options; live or connect is the specific defensive technique."},
  {"from":"gain-tempo-to-live","type":"OVERLAPS_WITH","to":"kikashi","note":"The threats used to gain time are usually kikashi. Kikashi is any forcing move that gains something; here the gain is specifically the move needed to make life."}]}
json.dump(out,open("/tmp/opencode/phase1/1b-techniques.json","w"),ensure_ascii=False,indent=2)
# checks
ids={s["id"] for s in sources}
for n in nodes:
    for s in n["sources"]: assert s in ids,(n["id"],s)
used={s for n in nodes for s in n["sources"]}
print("unused sources:",ids-used)
print(len(nodes),"nodes")
