import json
SL="https://senseis.xmp.net/?"
def src(i,t,p): return {"id":i,"kind":"web","title":"Sensei's Library: "+t,"url":SL+p}
sources=[
 src("src-sl-ko","Ko","Ko"),
 src("src-sl-ko-fight","Ko fight","KoFight"),
 src("src-sl-ko-threat","Ko Threat","KoThreat"),
 src("src-sl-ko-types","Ko Types","KoTypes"),
 src("src-sl-ko-pages-taxonomy","Ko Pages - Taxonomy","KoPagesTaxonomy"),
 src("src-sl-direct-ko","Direct ko","DirectKo"),
 src("src-sl-approach-ko","Approach Ko","ApproachKo"),
 src("src-sl-approach-move","Approach Move","ApproachMove"),
 src("src-sl-multi-stage-ko","Multi-stage ko","MultiStageKo"),
 src("src-sl-ten-thousand-year-ko","Ten Thousand Year Ko","TenThousandYearKo"),
 src("src-sl-hyperactive","Hyperactive position","HyperActive"),
 src("src-sl-komaster","Ko master","Komaster"),
 src("src-sl-double-ko","Double Ko","DoubleKo"),
 src("src-sl-double-ko-seki","Double ko seki","DoubleKoSeki"),
 src("src-sl-triple-ko","Triple Ko","TripleKo"),
 src("src-sl-superko","Superko","Superko"),
 src("src-sl-cycle","Cycle","Cycle"),
 src("src-sl-sending-two-returning-one","Sending two, returning one","SendingTwoReturningOne"),
 src("src-sl-hanami-ko","Hanami Ko","PicnicKo"),
 src("src-sl-game-deciding-ko","Game-deciding Ko","AllDominatingKo"),
 src("src-sl-local-ko-threat","Local Ko Threat","LocalKoThreat"),
 src("src-sl-loss-making-threats","Loss-Making Threats","LosingKoThreat"),
 src("src-sl-muko","Muko","FalseKoThreat"),
 src("src-sl-finding-ko-threats","Finding ko threats","FindingKoThreats"),
 src("src-sl-ko-threat-playing-order","Ko Threat - Playing Order","KoThreatPlayingOrder"),
 src("src-sl-remove-double-threats","Remove double threats before you first capture the ko","RemoveDoubleThreatsBeforeYouFirstCaptureTheKo"),
 src("src-sl-japanese-go-terms","Japanese Go Terms","JapaneseGoTerms"),
 src("src-sl-chinese-go-terms","Chinese Go Terms","ChineseGoTerms"),
 src("src-sl-korean-go-terms","Korean Go Terms","KoreanGoTerms"),
]
TERMS=["src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"]
def ja(w,r,p=False,**k): d={"written":w,"reading":r,"preferred":p}; d.update(k); return d
def zh(s,t,py,p=False,**k): d={"hans":s,"hant":t,"pinyin":py,"preferred":p}; d.update(k); return d
def ko(w,p=False,**k): d={"written":w,"preferred":p}; d.update(k); return d
AX="koTypesAxis"
nodes=[]
nodes.append({
 "id":"ko-fight","kind":"Concept","assessment":"direct",
 "definition":"The contest over a ko in which each side, when barred from retaking, plays a ko threat elsewhere and retakes once the threat is answered, until one side ends the ko by ignoring a threat and the other takes compensation by carrying the threat out. Whether to fight, answer a threat or resolve the ko depends on the size of the ko compared with the threats and with the largest moves elsewhere.",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"Ko captures alternating with answered moves elsewhere are visible in the move history; the end of the fight is the move that fills or captures to resolve the ko.",
 "commonMisunderstandings":["Treating a ko as something that must be won at any price: when two moves elsewhere gain more than the ko is worth, letting the opponent win it can be the better result."],
 "sources":["src-sl-ko-fight","src-sl-ko","src-sl-komaster","src-ontology-design"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"},{"type":"SERVES","to":"win-ko"},
   {"type":"EXPRESSES","to":"volatility","pole":"right","strength":0.5}],
 "terms":{"en":{"preferred":"Ko fight"},
   "ja":[ja("コウ争い","こうあらそい",True)],
   "zh":[zh("劫争","劫争","jié zhēng",True)]},
 "uncertain":[
   "No Korean term found: the Ko fight page gives none and the Korean term page has none.",
   "The Chinese term page and the Ko fight page give only the form 劫争, so hant is set to 劫争; the usual traditional form may be 劫爭, which no fetched source gives.",
   "The EXPRESSES volatility link (strength 0.5) follows the example in the ontology design document, not a Go source."]})
nodes.append({
 "id":"ko-threat","kind":"Concept","assessment":"direct",
 "definition":"A move played elsewhere, after the opponent has taken a ko, that threatens a follow-up large enough that the opponent should answer it; once it is answered the ko may be retaken. Its purpose is to lift the ban on retaking, so it need not gain anything locally. The term also covers such moves kept in reserve before any ko arises, and a player's whole stock of them (ko material).",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"The pattern of a ko capture, a move elsewhere, an answer and a recapture is visible in the move history; whether the move was a real threat, and its size, needs engine evaluation.",
 "commonMisunderstandings":[
   "Playing out moves that are only useful as ko threats when no ko is being fought, which throws them away before they are needed.",
   "Playing loss-making ko threats as if the ko were all that mattered, until the points lost outweigh the value of winning the ko."],
 "attributes":{"kinds":["local (internal)","non-local","loss-making","false (muko)","double (mutual)","primary","secondary","tertiary"]},
 "sources":["src-sl-ko-threat","src-sl-ko","src-sl-local-ko-threat","src-sl-loss-making-threats","src-sl-muko","src-sl-ko-threat-playing-order"]+TERMS,
 "relations":[{"type":"PART_OF","to":"ko-fight"},
   {"type":"OVERLAPS_WITH","to":"sente","note":"Both are moves the opponent is expected to answer. Sente describes any move that keeps the initiative; a ko threat is played to lift a ko ban and is judged by whether it lets the player retake the ko, and Sensei's Library warns against playing threats merely because they are sente."}],
 "terms":{"en":{"preferred":"Ko threat","alt":["Ko material"]},
   "ja":[ja("コウダテ","こうだて",True),ja("コウ材","こうざい")],
   "zh":[zh("劫材","劫材","jié cái",True)],
   "ko":[ko("팻감",True,mr="Paetkam")]},
 "uncertain":[
   "The 'kinds' attribute mixes two axes the sources use: kinds by location or effect (local, loss-making, false, double) and by function in the fight (primary, secondary, tertiary, from the Ko Threat - Playing Order page).",
   "The term pages also give コウ立て for kōdate; it is left out because it shares the reading こうだて with コウダテ.",
   "Japanese コウ (kō) alone can also mean a ko threat (Japanese term page); not added, as it is the ko term itself."]})
nodes.append({
 "id":"ko-threat-counting","kind":"Concept","assessment":"pooled",
 "definition":"Comparing, before starting or accepting a ko, how many usable ko threats each side has and how large they are, taking account of local threats and of threats that would hand the opponent new ones. The side with more and larger threats can fight kos with confidence; the other may do better to avoid the ko, remove the opponent's threats first, or resolve it early.",
 "band":"5k-1d","detectability":"low",
 "detectionNote":"Not visible in a move record; it can only be inferred by comparing a player's decisions to start, accept or resolve a ko with an engine's view of the threats available to each side.",
 "sources":["src-sl-finding-ko-threats","src-sl-ko-threat","src-sl-komaster","src-sl-ko-threat-playing-order","src-sl-remove-double-threats"],
 "relations":[{"type":"PART_OF","to":"ko"},{"type":"PART_OF","to":"positional-judgment"},{"type":"REQUIRES","to":"ko-threat"}],
 "terms":{"en":{"preferred":"Counting ko threats"}},
 "uncertain":[
   "No source treats this as a named skill with its own page (CountingKoThreats and KoThreatCounting do not exist on Sensei's Library); Finding ko threats lists 'count ko threats' as a step before a ko fight, and the definition draws on the pages that discuss comparing threats.",
   "The sources file it under ko preparation; none files it under positional judgment, so the PART_OF positional-judgment parent is the task's design choice.",
   "No Japanese, Chinese or Korean term found. Japanese コウ自慢 (having many ko threats) names the favourable state, not the act of counting, so it was not used.",
   "The 5k-1d band is the task's judgement; no source gives a level (Finding ko threats is on the beginner path)."]})
nodes.append({
 "id":"direct-ko","kind":"Concept","assessment":"direct",
 "definition":"A ko that either side can end with one move once it chooses to ignore the opponent's ko threat, with no approach moves needed. It is the ordinary ko; the name is used mainly to set it apart from approach, multi-stage and double kos, or for the point at which an approach ko becomes a plain ko.",
 "band":"15k-8k","detectability":"high",
 "detectionNote":"A board check: a ko shape exists and each side can resolve it in a single move (connecting or capturing) without first filling liberties.",
 "attributes":{AX:"nature of ko fight"},
 "sources":["src-sl-direct-ko","src-sl-ko-types"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"}],
 "terms":{"en":{"preferred":"Direct ko","alt":["Real ko"]},
   "ja":[ja("本コウ","ほんこう",True),ja("一手コウ","いってこう")],
   "zh":[zh("紧气劫","緊氣劫","jǐn qì jié",True),zh("紧劫","緊劫","jǐn jié"),zh("一手劫","一手劫","yī shǒu jié")]},
 "uncertain":["No Korean term found (the Direct ko page gives none).",
   "Japanese ジカコウ (jika-kou) is listed as colloquial and was left out."]})
nodes.append({
 "id":"approach-ko","kind":"Concept","assessment":"direct",
 "definition":"A ko in which one side must first play one or more approach moves, filling liberties, before the ko becomes direct for that side, so that side has to ignore at least two ko threats to win while the other side can end the ko at once. Each extra approach move owed makes the ko harder to win, and the value of the position depends on which side has the stronger ko threats.",
 "band":"5k-1d","detectability":"medium",
 "detectionNote":"Recognising the ko is easy; telling how many approach moves each side owes needs the liberties of the stones at stake counted, which a liberty count on the board can do.",
 "attributes":{AX:"nature of ko fight","variants":["one-move approach ko","two-move approach ko","three-move approach ko"],"hyperactive":True},
 "sources":["src-sl-approach-ko","src-sl-approach-move","src-sl-direct-ko","src-sl-hyperactive","src-sl-multi-stage-ko","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 "relations":[{"type":"PART_OF","to":"ko"},{"type":"REQUIRES","to":"direct-ko"},
   {"type":"OVERLAPS_WITH","to":"ten-thousand-year-ko","note":"Both involve a kind of approach move before a direct ko exists. In an approach ko the approaching side is the one that wants to win the ko; in a ten thousand year ko the side that converts it to a direct ko hands the opponent the first capture, so neither side wants to start it."},
   {"type":"OVERLAPS_WITH","to":"two-stage-ko","note":"Both need more than one ignored ko threat to win. In an approach ko all the fighting stays at one ko mouth and the underdog can at best make it direct; in a two-stage ko winning one ko opens a new ko mouth, so the underdog can become the favourite."}],
 "terms":{"en":{"preferred":"Approach ko","alt":["Indirect ko"]},
   "ja":[ja("ヨセコウ","よせこう",True)],
   "zh":[zh("缓气劫","緩氣劫","huǎn qì jié",True),zh("宽气劫","寬氣劫","kuān qì jié"),zh("松气劫","鬆氣劫","sōng qì jié")],
   "ko":[ko("늘어진 패",True,termSource="src-sl-approach-ko")]},
 "uncertain":[
   "Sensei's Library distinguishes one-move, two-move and three-move approach kos by the number of approach moves (recorded in 'variants'), and quotes the saying that a three-move approach ko is no ko; the exact English names are not agreed.",
   "The Chinese term page lists 赖皮劫 as 'many move approach ko' and 三手劫 as 'two-move approach ko', but the Multi-stage ko page gives 三手劫 as three-stage ko; neither was added.",
   "The Korean term 늘어진 패 comes from the Approach Ko page, not the Korean term page; the McCune-Reischauer form is not given.",
   "The 5k-1d band is the task's judgement; Sensei's Library puts the Approach Ko page on its beginner path."]})
nodes.append({
 "id":"two-stage-ko","kind":"Concept","assessment":"pooled",
 "definition":"A ko in which winning the first ko creates a second ko mouth next to it, which must also be won, so the fight moves from one ko to the other and the side that was behind can become the favourite. Between them the two sides need four successive moves to win; it is the commonest case of the multi-stage ko.",
 "detectability":"medium",
 "detectionNote":"Detectable from the board as a ko whose capture leaves a new ko shape adjacent to it; judging who is ahead needs counting the moves each side needs.",
 "attributes":{AX:"nature of ko fight","stages":2},
 "sources":["src-sl-multi-stage-ko","src-sl-ko-types"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"}],
 "terms":{"en":{"preferred":"Two-stage ko","alt":["Two-step ko"]},
   "ja":[ja("二段コウ","にだんこう",True)],
   "zh":[zh("两手劫","兩手劫","liǎng shǒu jié",True),zh("套劫","套劫","tào jié",usageNote="Multi-stage ko in general, of which the two-stage ko is the usual case.")],
   "ko":[ko("이단패",True,termSource="src-sl-multi-stage-ko")]},
 "uncertain":[
   "套劫 is given as 'multi stage ko' on both the Chinese term page and the Multi-stage ko page, so it is broader than this node; it is kept with a usage note.",
   "The Multi-stage ko page gives the Japanese as 二段劫 and the Japanese term page as 二段コウ; the term page form is used. It also says 'two step ko' is an older English name that Sensei's Library deprecates.",
   "The Korean term 이단패 comes from the Multi-stage ko page, not the Korean term page.",
   "No band: the sources mark the page intermediate but give no level."]})
nodes.append({
 "id":"ten-thousand-year-ko","kind":"Concept","assessment":"pooled",
 "definition":"A ko position that either side can turn into a direct ko, but the side that does so lets the opponent take the ko first, so neither is eager to start it; one or both sides can instead settle it as seki. It may stay unplayed to the end of the game, but it is also fought earlier, usually to the advantage of the side with fewer stones at stake, and its value depends on the ko threat situation.",
 "detectability":"medium",
 "detectionNote":"The shapes that produce it (for example from the long L group or rectangular eight in the corner) can be matched on the board; whether it really is one depends on outside liberties and needs reading.",
 "rulesNote":"Sensei's Library says that under the Japanese rules a ten thousand year ko left unplayed at the end of the game counts as seki (citing life and death example 12 of the Japanese rules).",
 "attributes":{AX:"nature of ko fight","hyperactive":True},
 "sources":["src-sl-ten-thousand-year-ko","src-sl-ko-types","src-sl-hyperactive","src-sl-approach-ko"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"}],
 "terms":{"en":{"preferred":"Ten thousand year ko","alt":["Thousand year ko"]},
   "ja":[ja("万年コウ","まんねんこう",True)],
   "zh":[zh("万年劫","萬年劫","wàn nián jié",True)],
   "ko":[ko("만년패",True,termSource="src-sl-ten-thousand-year-ko")]},
 "uncertain":[
   "The Korean term 만년패 comes from the Ten Thousand Year Ko page, not the Korean term page; its romanisation there (mannyon pae) is not clearly McCune-Reischauer, so no mr is given.",
   "The Japanese term page also gives 万年劫 with the same reading; left out to avoid a duplicate reading.",
   "No band: the page is marked intermediate but gives no level.",
   "The link seki OVERLAPS_WITH ten-thousand-year-ko is stored from seki (sorts first) and is in `deferred`."]})
nodes.append({
 "id":"double-ko","kind":"Concept","assessment":"direct",
 "definition":"A position in which two kos together decide the status of a group, so that a capture in one ko can always be answered by a capture in the other. Depending on the shape the group can live, live in seki, or die in double ko, and an unsettled double ko gives one or both sides an unlimited supply of ko threats for kos elsewhere.",
 "detectability":"high",
 "detectionNote":"Two ko shapes touching the same group can be matched on the board; which status results (life, seki or death) needs reading.",
 "rulesNote":"Sensei's Library notes that the Ing rules may let the disadvantaged side use a double ko as a ko threat only twice. Where a double ko seki meets another ko the result can be a triple ko, whose handling depends on the rule set (see superko-cycles).",
 "attributes":{AX:"shape","outcomes":["life","seki","death"]},
 "sources":["src-sl-double-ko","src-sl-double-ko-seki","src-sl-ko-types"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"},
   {"type":"OVERLAPS_WITH","to":"seki","note":"A double ko seki is both: seki is the general state of mutual life, while double ko is the two-ko shape that can produce it, and can equally give life or death."},
   {"type":"OVERLAPS_WITH","to":"superko-cycles","note":"A double ko on its own is not a long cycle, but a double ko seki combined with one more ko gives a triple ko, which is one of the long cycles."}],
 "terms":{"en":{"preferred":"Double ko"},
   "ja":[ja("両コウ","りょうこう",True)],
   "zh":[zh("双劫","雙劫","shuāng jié",True),zh("连环劫","連環劫","lián huán jié")],
   "ko":[ko("양패",True,termSource="src-sl-double-ko")]},
 "uncertain":[
   "The task described double ko as possibly giving 'eternal' life; the sources do not: they give life (including seki) or death in double ko. Eternal life is a separate cycle on Sensei's Library.",
   "Sensei's Library's Ko Types page files double ko under the shape axis, not the nature of the fight.",
   "The Korean term 양패 comes from the Double Ko page, not the Korean term page.",
   "The Chinese term page and Double Ko page also give 循环劫 and 摇橹劫 for double ko; not added. Which Chinese term is most usual is not stated.",
   "No band: the page is marked intermediate but gives no level."]})
nodes.append({
 "id":"superko-cycles","kind":"Concept","assessment":"knowledge-only",
 "definition":"Repeating sequences longer than the basic two-move ko, such as triple ko (three kos in play at once), quadruple ko, eternal life and round-robin ko, in which the whole-board position recurs and play could go on forever if neither side gives way. They are rare in games, and how they end is set by the rule set rather than by the basic ko rule.",
 "rulesNote":"The basic ko rule does not stop long cycles. Under Japanese and Korean rules a repeated position such as a triple ko makes the game no result, which usually means a replay (Sensei's Library notes that some rulings treat it as a draw). Superko rules forbid repeating an earlier position instead: positional superko (Chinese rules in theory, Tromp-Taylor), situational superko (AGA, New Zealand), and natural situational superko (BGA 2009); in practice the Chinese rules forbid repetition by basic ko or by sending two, returning one. The Ing rules use their own ko rule.",
 "attributes":{AX:"cycle","examples":["triple ko","quadruple ko","eternal life","eternal ko","round-robin ko"]},
 "sources":["src-sl-triple-ko","src-sl-superko","src-sl-cycle","src-sl-ko","src-sl-ko-types","src-sl-sending-two-returning-one"]+TERMS,
 "relations":[{"type":"PART_OF","to":"ko"}],
 "terms":{"en":{"preferred":"Long cycle","alt":["Triple ko","Quadruple ko"]},
   "ja":[ja("三コウ","さんこう",True)],
   "zh":[zh("三劫","三劫","sān jié",True),zh("三劫循环","三劫循環","sān jié xún huán")],
   "ko":[ko("삼패",True,termSource="src-sl-triple-ko")]},
 "uncertain":[
   "No single term in any language names 'triple ko and longer cycles'; the English preferred term 'Long cycle' comes from the Cycle page, and the Japanese, Chinese and Korean preferred terms name triple ko only, which is narrower than the node.",
   "The node id says 'superko', but superko is the name of the rules that forbid these cycles, not of the cycles themselves.",
   "The Cycle page counts sending two, returning one (a three-move cycle) as a long cycle, so the existing technique could arguably sit under this node.",
   "The Korean term 삼패 comes from the Triple Ko page, not the Korean term page.",
   "The Japanese term page also gives 三劫 with the same reading; left out.",
   "The task said to store the overlap with sending-two-returning-one from superko-cycles, but sending-two-returning-one sorts first, so it is stored from there and is in `deferred`."]})
nodes.append({
 "id":"picnic-ko","kind":"Concept","assessment":"pooled",
 "definition":"A one-sided ko in which one side loses little if it loses the ko, often half a point, while the other side stands to suffer heavy damage. The favoured side gains either by winning the ko or, more often, from the follow-up of ko threats the opponent has to leave unanswered in order to keep fighting.",
 "detectability":"medium",
 "detectionNote":"Needs an engine to compare what each side loses if it loses the ko; a large difference between the two marks the ko as one-sided.",
 "attributes":{AX:"positional context"},
 "sources":["src-sl-hanami-ko","src-sl-ko-types","src-sl-ko-pages-taxonomy"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"}],
 "terms":{"en":{"preferred":"Picnic ko","alt":["Flower-viewing ko"]},
   "ja":[ja("花見コウ","はなみこう",True)],
   "zh":[zh("花见劫","花見劫","huā jiàn jié",True),zh("无忧劫","無憂劫","wú yōu jié",termSource="src-sl-hanami-ko"),zh("看花劫","看花劫","kàn huā jié")],
   "ko":[ko("꽃놀이패",True,termSource="src-sl-hanami-ko")]},
 "uncertain":[
   "The Chinese term page gives the pinyin of 无忧劫 as 'wú yōu jiě', apparently a typo; the Hanami Ko page gives 'wú yōu jié', which is used, citing that page. Its traditional form 無憂劫 comes from the Chinese term page.",
   "The Hanami Ko page calls 无忧劫 the modern term and 看花劫 the ancient one, while the Chinese term page also lists 花见劫; which is most usual today is not stated.",
   "Sensei's Library's main name is the Japanese 'hanami ko'; 'picnic ko' is given as a rendering, so it is used as the English preferred term.",
   "Ko Types files hanami ko under positional context, not the nature of the fight.",
   "The Korean term 꽃놀이패 comes from the Hanami Ko page, not the Korean term page.",
   "No band: the page is marked intermediate but gives no level."]})
nodes.append({
 "id":"decisive-ko","kind":"Concept","assessment":"pooled",
 "definition":"A ko so large that its result decides the game, so a side for whom losing it means losing the game must ignore every ko threat. It can be one-sided, where losing it loses the game but winning it does not secure the win, or two-sided, where whoever wins it wins.",
 "detectability":"low",
 "detectionNote":"Requires an engine's win-rate estimate: a ko whose result swings the game outcome either way, with ko threats elsewhere ignored.",
 "attributes":{AX:"positional context","forms":["one-sided","two-sided"]},
 "sources":["src-sl-game-deciding-ko","src-sl-ko-types","src-sl-ko-pages-taxonomy"]+TERMS[:2],
 "relations":[{"type":"PART_OF","to":"ko"}],
 "terms":{"en":{"preferred":"Game-deciding ko","alt":["All-dominating ko"]},
   "ja":[ja("天下コウ","てんかこう",True),ja("一発コウ","いっぱつこう",usageNote="Colloquial.")],
   "zh":[zh("天下劫","天下劫","tiān xià jié",True),zh("生死劫","生死劫","shēng sǐ jié"),zh("天下大劫","天下大劫","tiān xià dà jié")]},
 "uncertain":[
   "Sensei's Library's page is titled 'Game-deciding Ko'; 'all-dominating ko' is the gloss the Chinese term page uses, so it is kept as an English alternative.",
   "生死劫 literally reads 'life-and-death ko' and may be used more widely than a game-deciding ko; the sources give only the game-deciding sense.",
   "The Japanese term page also lists 天下きかず (tenka-kikazu); left out as it is a phrase ('no threat under the sun') rather than a name for the ko.",
   "No Korean term found.",
   "Ko Types files the game-deciding ko under positional context, not the nature of the fight.",
   "No band: the page is marked intermediate but gives no level."]})
doc={"slice":"1c-ko","sources":sources,"nodes":[],"existing":[],"deferred":[
  {"from":"sending-two-returning-one","type":"OVERLAPS_WITH","to":"superko-cycles","note":"Sending two, returning one is one specific three-move cycle made by a self-atari of two stones, filed as a technique; this node covers long cycles in general, mostly made of several kos, and the rules treat the two differently (Chinese superko in practice names sending two, returning one explicitly)."},
  {"from":"approach-ko","type":"OVERLAPS_WITH","to":"approach-move","note":"An approach move is any move that reduces the liberties of opposing stones, used mostly in capturing races; an approach ko is the kind of ko in which one side must play such moves before the ko becomes direct."},
  {"from":"seki","type":"OVERLAPS_WITH","to":"ten-thousand-year-ko","note":"A ten thousand year ko is a ko position that either side can avoid by settling it as seki, and under Japanese rules it counts as seki if left unplayed; seki is the settled state of mutual life, while the ten thousand year ko can still be turned into a direct ko and fought."}]}
for n in nodes:
  n2={"id":n["id"],"kind":n["kind"]}
  for k in ["assessment","definition","band","detectability","detectionNote","rulesNote","commonMisunderstandings","attributes","sources","relations","terms","uncertain"]:
    if k in n: n2[k]=n[k]
  doc["nodes"].append(n2)
# checks
ids={s["id"] for s in sources}|{"src-ontology-design"}
for n in doc["nodes"]:
  for s in n["sources"]: assert s in ids,(n["id"],s)
  for l in ("ja","zh","ko"):
    for t in n["terms"].get(l,[]):
      if "termSource" in t: assert t["termSource"] in n["sources"],(n["id"],t)
  assert any(r["type"] in("PART_OF","IS_A") for r in n["relations"])
  for r in n["relations"]:
    if r["type"]=="OVERLAPS_WITH": assert n["id"]<r["to"],(n["id"],r["to"])
json.dump(doc,open("/tmp/opencode/phase1/1c-ko.json","w"),ensure_ascii=False,indent=2)
print(len(doc["nodes"]), sum(1+len(n["terms"]["en"].get("alt",[]))+sum(len(n["terms"].get(l,[])) for l in("ja","zh","ko")) for n in doc["nodes"]))
