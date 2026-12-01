import json
SL="https://senseis.xmp.net/?"
def web(id,title,page): return {"id":id,"kind":"web","title":"Sensei's Library: "+title,"url":SL+page}
sources=[
 web("src-sl-japanese-go-terms","Japanese Go Terms","JapaneseGoTerms"),
 web("src-sl-chinese-go-terms","Chinese Go Terms","ChineseGoTerms"),
 web("src-sl-korean-go-terms","Korean Go Terms","KoreanGoTerms"),
 web("src-sl-tesuji","Tesuji","Tesuji"),
 web("src-sl-capturing-techniques","Capturing techniques","CapturingTechniques"),
 web("src-sl-aspects-of-sacrifice","Aspects of Sacrifice","AspectsOfSacrifice"),
 web("src-sl-give-me-liberties","Give me liberties","GiveMeLiberties"),
 web("src-sl-shortage-of-liberties","Shortage of Liberties","ShortageOfLiberties"),
 web("src-sl-ladder","Ladder","Ladder"),
 web("src-sl-ladder-breaker","Ladder Breaker","LadderBreaker"),
 web("src-sl-loose-ladder","Loose ladder","LooseLadder"),
 web("src-sl-loose-ladder-discussion","Loose Ladder / Discussion","LooseLadder%2FDiscussion"),
 web("src-sl-net","Net","Net"),
 web("src-sl-net-versus-ladder","Net versus ladder","NetVersusLadder"),
 web("src-sl-double-atari","Double Atari","DoubleAtari"),
 web("src-sl-snapback","Snapback","Snapback"),
 web("src-sl-oiotoshi","Oiotoshi (connect and die)","Oiotoshi"),
 web("src-sl-throw-in","Throw-in","ThrowIn"),
 web("src-sl-squeeze","Squeeze tesuji","Squeeze"),
 web("src-sl-under-the-stones","Under the Stones","UnderTheStones"),
 web("src-sl-cranes-nest","Crane's Nest Tesuji","CranesNest"),
 web("src-sl-golden-chicken","Golden Chicken Standing on One Leg","GoldenChickenStandingOnOneLeg"),
 web("src-sl-double-shortage-of-liberties","Double shortage of liberties","DoubleShortageOfLiberties"),
 web("src-sl-oshitsubushi","Oshi-Tsubushi","Oshitsubushi"),
 web("src-sl-driving-tesuji","Driving Tesuji","DrivingTesuji"),
 web("src-sl-hane-at-head-of-two","Hane at the Head of Two Stones","HaneAtTheHeadOfTwoStones"),
 web("src-sl-belly-attachment","Belly attachment","BellyAttachment"),
 web("src-sl-nose-tesuji","Nose Tesuji","NoseTesuji"),
 web("src-sl-sending-two-returning-one","Sending two, returning one","SendingTwoReturningOne"),
 web("src-sl-capture-two-recapture-one","Capture two, recapture one","CaptureTwoRecaptureOne"),
 {"id":"src-davies-tesuji","kind":"book","title":"Davies, Tesuji (Elementary Go Series)","locator":"1977 printing; named by Sensei's Library (Snapback, Driving Tesuji)"},
 {"id":"src-gokyo-shumyo","kind":"book","title":"Gokyo Shumyo","locator":"section 5 (oiotoshi problems; crane's nest variations in problems 25-32), as named by Sensei's Library"},
 {"id":"src-segoe-tesuji-dictionary","kind":"book","title":"Segoe and Go Seigen, Tesuji Dictionary","locator":"Oiotoshi problem 1; Clamp problem 11, as named by Sensei's Library"},
 {"id":"src-eio-modern-joseki-fuseki-2","kind":"book","title":"Sakata Eio, Modern Joseki and Fuseki, Vol. 2 (trans. R. Bozulich)","locator":"p. 340 (definition of shicho-atari), as quoted by Sensei's Library"},
 {"id":"src-fairbairn-invitation-to-go","kind":"book","title":"Fairbairn, Invitation to Go","locator":"p. 31, as quoted by Sensei's Library"},
 {"id":"src-weird-and-wonderful-1","kind":"book","title":"Weird and Wonderful, Volume 1: Extraordinary Moves by Professional Go Players","locator":"chapter 'Golden Rooster Standing on One Leg', as named by Sensei's Library"},
]
JA="src-sl-japanese-go-terms"; ZH="src-sl-chinese-go-terms"; KO="src-sl-korean-go-terms"
def ja(w,r,pref=None,src=None,sense=None):
    d={"written":w,"reading":r}
    if pref: d["preferred"]=True
    if sense: d["sense"]=sense
    if src: d["termSource"]=src
    return d
def zh(hs,ht,py,pref=None,src=None):
    d={"hans":hs,"hant":ht,"pinyin":py}
    if pref: d["preferred"]=True
    if src: d["termSource"]=src
    return d
def ko(w,mr=None,pref=None,src=None):
    d={"written":w}
    if mr: d["mr"]=mr
    if pref: d["preferred"]=True
    if src: d["termSource"]=src
    return d
def en(p,alt=None):
    d={"preferred":p}
    if alt: d["alt"]=alt
    return d
R=lambda t,to,**k: dict({"type":t,"to":to},**k)

nodes=[]
def node(id,assessment,definition,sources,relations,terms,band=None,det=None,detnote=None,rules=None,cm=None,unc=None):
    n={"id":id,"kind":"Technique","assessment":assessment,"definition":definition}
    if band: n["band"]=band
    if det: n["detectability"]=det
    if detnote: n["detectionNote"]=detnote
    if rules: n["rulesNote"]=rules
    if cm: n["commonMisunderstandings"]=cm
    n["sources"]=sources; n["relations"]=relations; n["terms"]=terms
    if unc: n["uncertain"]=unc
    nodes.append(n)

node("capturing-tesuji","direct",
 "The family of tesuji whose aim is to capture particular stones, usually a chain with few liberties, rather than to kill a whole group. The ladder, net, snapback and connect-and-die belong to it.",
 ["src-sl-capturing-techniques","src-sl-tesuji"],
 [R("IS_A","tesuji"),R("PART_OF","capturing")],
 {"en":en("Capturing tesuji",["Capturing technique"])},
 det="medium",detnote="Detected through its member techniques; the family itself is not recognised directly.",
 unc=["No Japanese, Chinese or Korean name for the family was found on the three term pages; Sensei's Library uses the English index titles 'Capturing techniques' and the 'Capturing' section of its Tesuji page."])

node("sacrifice-tesuji","direct",
 "The family of tesuji in which a player gives up one or more stones on purpose, so that the capture leaves the opponent worse off: short of liberties, with a false eye, in poor shape, or sealed in.",
 ["src-sl-aspects-of-sacrifice","src-sl-tesuji"],
 [R("IS_A","tesuji"),R("PART_OF","capturing"),R("USES","sacrifice")],
 {"en":en("Sacrifice tesuji")},
 det="medium",detnote="Detected through its member techniques, which show up as stones given up and the gain that follows.",
 unc=["No Japanese, Chinese or Korean name for the family was found. Sensei's Library groups these under 'Aspects of Sacrifice: How to Sacrifice' (squeeze, throw-in, crane's nest, under the stones), not under a named tesuji family.",
      "PART_OF capturing is narrower than the sources: the same page lists sacrifice for influence, sabaki and ko, which lie outside capturing."])

node("liberty-tesuji","direct",
 "The family of tesuji that work through liberties: gaining liberties for one's own stones, taking them from the opponent's, or exploiting a shortage of liberties so that a needed move becomes self-atari.",
 ["src-sl-give-me-liberties","src-sl-tesuji","src-sl-shortage-of-liberties"],
 [R("IS_A","tesuji"),R("PART_OF","capturing")],
 {"en":en("Liberty tesuji")},
 det="medium",detnote="Detected through its member techniques; liberty counts before and after a move are exact.",
 unc=["Sensei's Library's nearest grouping is 'Shortage of Liberties Tesuji' on its Tesuji page (snapback, belly attachment and others) and the 'Give me liberties' path; neither names a family covering liberty gain as well. No CJK term for the family was found.",
      "Liberty tesuji also matter in capturing races; PART_OF capturing follows the task, and capturing-race may fit equally well."])

node("ladder","direct",
 "A capturing technique in which the attacker keeps putting the chased chain in atari, and each escape gains only one liberty, so the chain never has more than two. It succeeds if the chain runs into the edge or the attacker's stones, and fails if stones in its path give the defender more liberties.",
 ["src-sl-ladder","src-sl-net-versus-ladder","src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"],
 [R("IS_A","capturing-tesuji"),R("REQUIRES","liberties"),R("SERVES","capture"),
  R("CONTRASTS_WITH","net")],
 {"en":en("Ladder",["Shicho"]),
  "ja":[ja("シチョウ","しちょう",True)],
  "zh":[zh("征子","征子","zhēng zǐ",True),zh("征","征","zhēng"),zh("扭羊头","扭羊頭","niǔ yáng tóu")],
  "ko":[ko("축","Ch'uk",True)]},
 band="25k-15k",det="high",
 detnote="Whether a ladder works can be read out by a short forced search of ataris and escapes; KataGo also gives ladder status to its network as an input.",
 cm=["Thinking a ladder must follow the zigzag staircase: the term covers any sequence of ataris in which the defender never gets more than two liberties, including ladders that bend or run straight."],
 unc=["Sensei's Library notes the general problem is PSPACE-complete; real ladders on 19x19 are short to read, but unusual bending ladders may defeat a simple detector."])

node("ladder-breaker","direct",
 "A stone in the path of a ladder that changes its outcome, most often one that lets the chased stones escape. Because a ladder's result depends on distant stones, a move that also works as a ladder breaker can serve two purposes, and the presence or absence of one can decide which local sequences are playable.",
 ["src-sl-ladder-breaker","src-sl-net-versus-ladder","src-eio-modern-joseki-fuseki-2","src-fairbairn-invitation-to-go","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("REQUIRES","ladder"),R("SUPPORTS","direction-of-play")],
 {"en":en("Ladder breaker",["Shicho-atari"]),
  "ja":[ja("シチョウアタリ","しちょうあたり",True)],
  "zh":[zh("引征","引征","yǐn zhēng",True)],
  "ko":[ko("축머리",None,True,"src-sl-ladder-breaker")]},
 band="15k-8k",det="high",
 detnote="Compare the ladder's outcome with and without the stone; a move that flips the outcome is a ladder breaker.",
 cm=["Assuming 'ladder breaker' always means a stone of the chased side: the literature also uses it for a stone that makes a ladder work, and some writers prefer 'ladder maker' for that case."],
 unc=["Sources disagree on scope: Sakata's Modern Joseki and Fuseki (as quoted) limits it to a stone that spoils the ladder; Fairbairn's Invitation to Go and other contributors allow stones of either colour.",
      "Korean 축머리 comes from the Ladder Breaker page, not the Korean term page; the page gives the romanisation 'chuk mŏri', so no McCune-Reischauer form is supplied.",
      "The Chinese term page gives 引征 with no separate traditional form; hant is set equal to hans."])

node("loose-ladder","direct",
 "A capturing sequence like a ladder, but the chased chain is held to at most three liberties and brought back to two after each attacking move, instead of being kept in atari. The attacker's own stones need enough liberties throughout, and a successful loose ladder usually ends in an ordinary ladder or capture.",
 ["src-sl-loose-ladder","src-sl-loose-ladder-discussion","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("REQUIRES","ladder"),
  R("OVERLAPS_WITH","net",note="Both capture without a run of ataris. A loose ladder removes one liberty of the chased chain with each attacking move and keeps chasing; a net is placed so that the chain cannot increase its liberties whichever way it runs, and then waits."),
  R("RESULTS_IN","ladder")],
 {"en":en("Loose ladder",["Yurumi shicho"]),
  "ja":[ja("ユルミシチョウ","ゆるみしちょう",True),ja("ダメ空きシチョウ","だめあきしちょう")],
  "zh":[zh("缓征","緩徵","huǎn zhēng",True),zh("缓征子","緩徵子","huǎn zhēng zǐ"),zh("缓气征吃","缓气征吃","huǎnqì zhēngchī")],
  "ko":[ko("빈축",None,True,"src-sl-loose-ladder")]},
 band="8k-1d",det="medium",
 detnote="Recognisable as a forced chase in which the chased chain alternates between three and two liberties; telling it from a net needs the whole sequence.",
 unc=["The boundary with net is disputed on the Loose Ladder discussion page: one contributor calls a loose ladder a specific kind of net, another defines a net as preventing any liberty gain, and a third says the two differ because a loose ladder removes a liberty with every move.",
      "Korean 빈축 comes from the Loose Ladder page, not the Korean term page.",
      "The Chinese term page gives 缓气征吃 with no traditional form; hant is set equal to hans."])

node("net","direct",
 "A capturing technique that surrounds stones loosely, leaving gaps the defender cannot use because the attacker can block whichever one the defender tries. It does not depend on a chain of ataris, so distant stones cannot rescue the captured stones as they can in a ladder.",
 ["src-sl-net","src-sl-net-versus-ladder","src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"],
 [R("IS_A","capturing-tesuji"),R("REQUIRES","reading"),R("SERVES","capture")],
 {"en":en("Net",["Geta"]),
  "ja":[ja("下駄","げた",True)],
  "zh":[zh("枷","枷","jiā",True),zh("枷吃","枷吃","jiā chī")],
  "ko":[ko("장문","Changmun",True)]},
 band="20k-12k",det="medium",
 detnote="A net shows when a move leaves the target with two or more liberties yet every escape is read to fail; it needs local reading rather than a pattern match.",
 unc=["The Japanese term page also lists 掛け (kake, 'press' or 'net') and アシダ (ashida, a net around more than one stone); they were left out because one has two senses and the other is a narrower variant.",
      "Sensei's Library's Net versus ladder page says a net is usually preferred to a ladder but gives exceptions; that preference is positional and is not written into the definition."])

node("double-atari","direct",
 "A move that puts two separate chains in atari at once, so the opponent can save at most one of them. It is the simplest form of double threat.",
 ["src-sl-double-atari","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("IS_A","double-threat"),R("SERVES","capture")],
 {"en":en("Double atari",["Ryoatari"]),
  "ja":[ja("両アタリ","りょうあたり",True)],
  "zh":[zh("双吃","雙吃","shuāng chī",True),zh("双打吃","雙打吃","shuāng dǎ chī"),zh("双打","雙打","shuāng dǎ"),zh("双叫吃","雙叫吃","shuāng jiào chī")]},
 band="25k-20k",det="high",
 detnote="Exact from the board: a move after which two different opposing chains have one liberty each.",
 unc=["No Korean term found: the Double Atari page gives only a romanisation, 'dansol', without Hangul, and the Korean term page has no entry."])

node("snapback","direct",
 "A capturing technique in which a player offers a stone that the opponent can capture, but the capture leaves the capturing stones with one liberty, so they are taken back at once. It is often set up with a throw-in.",
 ["src-sl-snapback","src-sl-shortage-of-liberties","src-davies-tesuji","src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"],
 [R("IS_A","capturing-tesuji"),R("USES","throw-in"),R("SERVES","capture"),
  R("APPLIED_IN","life-and-death"),R("APPLIED_IN","capturing-race")],
 {"en":en("Snapback",["Snap-back","Utte-gaeshi"]),
  "ja":[ja("打って返し","うってがえし",True)],
  "zh":[zh("倒扑","倒撲","dào pū",True)],
  "ko":[ko("환격","Hwangyŏk",True)]},
 band="20k-12k",det="high",
 detnote="Recognisable once it happens: a capture of one stone followed at once by a recapture, on the same point, of the capturing chain.",
 unc=["The Snapback page writes the Japanese as 打手返し; the Japanese term page has 打って返し, which is used here.",
      "The hyphenated 'snap-back' is attributed by Sensei's Library to Davies' Tesuji; the book was not consulted directly.",
      "Not every snapback is set up by a throw-in; the Snapback page shows another way, so USES throw-in describes the common case."])

node("connect-and-die","direct",
 "A capturing technique in which stones are put in atari so that connecting them to their friends only makes a larger chain that is still in atari, and the whole chain is lost. Throw-ins are often used to set it up.",
 ["src-sl-oiotoshi","src-sl-shortage-of-liberties","src-gokyo-shumyo","src-segoe-tesuji-dictionary","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("REQUIRES","shortage-of-liberties"),R("SERVES","capture"),
  R("OVERLAPS_WITH","cranes-nest",note="The crane's nest is described as a classic special case of connect-and-die: it names one opening shape and key move, while connect-and-die names the general mechanism of connecting into atari.")],
 {"en":en("Connect and die",["Oiotoshi","Serial atari"]),
  "ja":[ja("追い落とし","おいおとし",True),ja("トントン","とんとん"),ja("バタバタ","ばたばた")],
  "zh":[zh("接不归","接不歸","jiē bù guī",True)],
  "ko":[ko("촉촉수",None,True,"src-sl-oiotoshi")]},
 band="15k-8k",det="high",
 detnote="Exact from the board: a chain in atari whose only extending or connecting move leaves the merged chain still in atari.",
 unc=["Korean 촉촉수 comes from the Oiotoshi page, not the Korean term page."])

node("throw-in","direct",
 "A stone sacrificed inside the opponent's position, at a point the opponent needs to fill or connect, so that capturing it leaves a false eye, fewer liberties, or a shape open to a snapback, connect-and-die or squeeze. Unlike a plain self-atari, the stone is given up on purpose for that follow-up; unlike nakade, it is not played inside a real eye.",
 ["src-sl-throw-in","src-sl-aspects-of-sacrifice","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","sacrifice-tesuji"),R("SERVES","capture"),
  R("APPLIED_IN","life-and-death"),R("APPLIED_IN","capturing-race"),R("APPLIED_IN","connection-and-cutting")],
 {"en":en("Throw-in",["Hourikomi"]),
  "ja":[ja("放り込み","ほうりこみ",True),ja("打ち欠き","うちかき",sense="a throw-in that makes an eye false")],
  "zh":[zh("扑","撲","pū",True)],
  "ko":[ko("먹여 치기",None,True,"src-sl-throw-in")]},
 band="15k-8k",det="high",
 detnote="A self-atari stone inside the opponent's shape that is captured and followed by a gain; the follow-up separates it from a losing self-atari.",
 cm=["Confusing a throw-in with nakade: nakade is played inside a real eye, while a throw-in makes or keeps an eye false or removes liberties."],
 unc=["Korean 먹여 치기 comes from the Throw-in page, not the Korean term page.",
      "The term page also lists the verb 食わせる (kuwaseru, 'feed') for playing a throw-in; it was left out as a verb form.",
      "The Chinese term page warns of the false friend 扑 (throw-in) and 倒扑 (snapback); keep them apart in search."])

node("squeeze","direct",
 "A sequence that combines sacrifices with forcing moves, usually ataris, so that the opponent fills their own liberties and gathers into an inefficient clump. It can capture stones, seal a group in, or gain outside shape with sente.",
 ["src-sl-squeeze","src-sl-aspects-of-sacrifice","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("IS_A","sacrifice-tesuji"),R("USES","throw-in"),R("USES","sacrifice"),
  R("SERVES","capture"),R("APPLIED_IN","capturing-race")],
 {"en":en("Squeeze",["Squeeze tesuji","Shibori"]),
  "ja":[ja("絞り","しぼり",True)],
  "zh":[zh("滚打","滾打","gǔn dǎ",True),zh("滚包","滾包","gǔn bāo"),zh("滚打包收","滾打包收","gǔn dǎ bāo shōu")],
  "ko":[ko("조여 붙이다",None,True,"src-sl-squeeze")]},
 band="10k-1d",det="medium",
 detnote="Seen as a run of sacrifices and ataris after which the opponent's chain is a solid clump with few liberties; judging whether it was intended needs the outcome.",
 unc=["The task notes that Japanese shibori and the Chinese compound 滚打包收 may differ in width. The fetched pages give 滚打, 滚包 and 滚打包收 all as 'squeeze' and do not discuss a difference, so the difference is not confirmed here.",
      "The Squeeze page shows squeezes used for shape and territory as well as capture, so IS_A capturing-tesuji covers only part of its uses.",
      "Korean 조여 붙이다 comes from the Squeeze page and is a verb phrase, not a noun; it may not be the usual Korean name.",
      "The term page also lists named variants (two-stone edge squeeze 石塔シボリ, and 西洋絞り 'Western squeeze', an ineffective squeeze); they were not added to this node."])

node("under-the-stones","direct",
 "A tesuji in which a player lets some of their own stones be captured on purpose, then plays in the space the capture leaves, to cut, capture or make an eye. Plays such as nakade and the throw-in, which also land in captured space, are counted separately.",
 ["src-sl-under-the-stones","src-sl-aspects-of-sacrifice","src-sl-tesuji","src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"],
 [R("IS_A","capturing-tesuji"),R("USES","sacrifice"),R("APPLIED_IN","life-and-death"),
  R("SERVES","live"),R("SERVES","kill")],
 {"en":en("Under the stones",["Ishi no shita"]),
  "ja":[ja("石の下","いしのした",True),ja("跡切り","あとぎり",sense="a cut played under the stones")],
  "zh":[zh("倒脱靴","倒脫靴","dào tuō xuē",True),zh("脱骨","脫骨","tuō gǔ")],
  "ko":[ko("후절수","Hujŏlssu",True)]},
 band="5k-1d",det="high",
 detnote="Visible in the move history after the fact: a capture of the player's stones followed by a play on one of the emptied points that gains.",
 unc=["Sensei's Library's Tesuji page files under the stones under 'Defending', not 'Capturing'; IS_A capturing-tesuji follows the task. Its own page shows it used to live and lists it on the killing-techniques path.",
      "Band given as 5k-1d because the brief's '5k-dan' is not a band format; adjust if needed."])

node("cranes-nest","direct",
 "A classic tesuji for capturing three (sometimes four) stones that are trying to escape and connect, with the key move on the point of symmetry between them. Whichever way the defender connects, the stones fall into connect-and-die.",
 ["src-sl-cranes-nest","src-sl-net","src-sl-shortage-of-liberties","src-sl-aspects-of-sacrifice","src-gokyo-shumyo","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("USES","throw-in"),R("SERVES","capture"),
  R("OVERLAPS_WITH","net",note="Both stop stones from escaping without a run of ataris. A net encloses one or two stones with blocking points; the crane's nest handles a larger group a plain net cannot hold and finishes with connect-and-die.")],
 {"en":en("Crane's nest",["Crane's nest tesuji","Tsuru no sugomori"]),
  "ja":[ja("鶴の巣ごもり","つるのすごもり",True)],
  "zh":[zh("乌龟不出头","烏龜不出頭","wū guī bù chū tóu",True)],
  "ko":[ko("호리병",None,True,"src-sl-cranes-nest")]},
 band="12k-5k",det="medium",
 detnote="A known local pattern of three escaping stones and the symmetric key move; matching needs the surrounding stones to confirm the capture works.",
 unc=["The Crane's Nest page writes the Japanese as 鶴の巣籠り; the term page has 鶴の巣ごもり, which is used here.",
      "Korean 호리병 comes from the Crane's Nest page, which marks it '(uncommon?)'.",
      "USES throw-in follows the task; the Crane's Nest page itself does not name a throw-in, though it lists the technique under 'Aspects of Sacrifice'."])

node("golden-chicken","direct",
 "An edge tesuji, named in Chinese, in which a descent splits the opponent's stones in two so that approaching either side to capture would be self-atari. It is a special case of double shortage of liberties and can decide capturing races and life-and-death fights at the edge.",
 ["src-sl-golden-chicken","src-sl-double-shortage-of-liberties","src-weird-and-wonderful-1","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("REQUIRES","shortage-of-liberties"),R("USES","descent"),
  R("APPLIED_IN","life-and-death"),R("APPLIED_IN","capturing-race"),R("SERVES","capture")],
 {"en":en("Golden chicken standing on one leg",["Golden rooster standing on one leg","Golden chicken"]),
  "zh":[zh("金鸡独立","金雞獨立","jīn jī dú lì",True)]},
 band="12k-5k",det="high",
 detnote="Exact from the board: after a descent at the edge, both of the opponent's approach points are self-atari.",
 unc=["No Japanese or Korean term found for this specific shape. The Double shortage of liberties page gives 両オス手なし (ja) and 양자충 (ko) for the general concept and also lists 金鸡独立 there, while the Golden Chicken page calls the shape a specific case; the general terms were not attached here.",
      "The Chinese term page glosses 金鸡独立 as 'double shortage of liberties', which is wider than this node."])

node("oshitsubushi","direct",
 "A life-and-death tesuji in which a player plays atari so that the opponent cannot connect the stones they need to spoil an eye, because connecting would be suicide or self-atari. The player later captures those stones and keeps the eye.",
 ["src-sl-oshitsubushi","src-sl-shortage-of-liberties","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("APPLIED_IN","life-and-death"),R("REQUIRES","shortage-of-liberties"),R("SERVES","live")],
 {"en":en("Oshitsubushi",["Oshi-tsubushi","Squashing push"]),
  "ja":[ja("押し潰し","おしつぶし",True)],
  "zh":[zh("胀牯牛","脹牯牛","zhàng gǔ niú",True),zh("胀死牛","脹死牛","zhàng sǐ niú")]},
 band="10k-3k",det="high",
 detnote="Exact from the board: after the atari, the opponent's connecting point is suicide or self-atari.",
 rules="Where self-capture (suicide) is legal, the opponent may connect and remove their own stones; the Oshi-tsubushi page notes this can then act as a ko threat, so the outcome depends on the rule set.",
 unc=["The Korean entry on the Oshi-tsubushi page is '-', and the Korean term page has none.",
      "There is no agreed English term; Robert Jasiek uses 'internal liberty shortage', and 'crush' or 'squash' are also seen.",
      "IS_A capturing-tesuji follows the task; the technique's purpose is to live, and the stones captured are a means."])

node("driving-tesuji","pooled",
 "A tesuji in which ataris drive the opponent's stone into their own stones, so that it connects in a way that damages their shape or liberties and leaves the driver with forcing moves. A typical form is atari, extend and bump; choshi is a broader term for such sequences.",
 ["src-sl-driving-tesuji","src-sl-tesuji","src-davies-tesuji"],
 [R("IS_A","capturing-tesuji"),R("USES","sacrifice")],
 {"en":en("Driving tesuji")},
 band="20k-10k",det="medium",
 detnote="A run of ataris in one direction that ends with the chased stones bumping their own; telling it from a plain chase needs the gain that follows.",
 unc=["The task glosses it as chasing stones towards one's own strength or the edge. The Driving Tesuji page shows something narrower: ataris that push the opponent into their own stones to damage shape and gain sente; the definition follows the page.",
      "Sensei's Library files it under 'Cutting techniques' and, on the Tesuji page, under 'Attacking', not 'Capturing'; IS_A capturing-tesuji may be the wrong parent.",
      "No Japanese, Chinese or Korean term found; the page gives none.",
      "The page says the band of play is 'Advanced'; the 20k-10k band from the task may be low."])

node("hane-at-head-of-two","direct",
 "A hane at the end of two of the opponent's stones in a row, facing the centre, which blocks their path and pushes them down. A proverb stresses that the move is often very large; whether it is right depends on the position, including the cutting points it leaves.",
 ["src-sl-hane-at-head-of-two","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("APPLIED_IN","fighting"),R("USES","hane")],
 {"en":en("Hane at the head of two stones",["Hane at the head"]),
  "ja":[ja("二子の頭は見ずハネよ","にもくのあたまはみずはねよ",None,"src-sl-hane-at-head-of-two")],
  "zh":[zh("二子头必扳","二子頭必扳","èr zǐtou bì bān",True)]},
 band="20k-12k",det="high",
 detnote="High as a pattern (a hane at the end of two stones in a line); lower as an intent, since the reason for the move is often influence rather than capture.",
 unc=["Sensei's Library treats this as a shape and fighting proverb about influence and pushing the opponent down, not a capturing tesuji; IS_A capturing-tesuji follows the task and may be the wrong parent (fighting or shape may fit better).",
      "Both CJK forms are proverbs ('hane at the head of two stones without looking'; 'two stones' head, must hane'), not neutral names. The Japanese is from the Hane at the Head page, not the term page, and is not marked preferred; the term page's 頭ハネ (atama-hane, 'hane at the higher side') is a different, wider term.",
      "The Korean entry on the page is '-'; none found."])

node("belly-attachment","pooled",
 "An attachment against the side, or 'belly', of two enemy stones in a row, which takes one of their liberties and makes two follow-up points miai. It can be used to capture, live, connect, seal in or break through.",
 ["src-sl-belly-attachment","src-sl-tesuji","src-segoe-tesuji-dictionary","src-sl-japanese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("USES","attachment"),R("REQUIRES","shortage-of-liberties"),
  R("OVERLAPS_WITH","nose-tesuji",note="Both are attachments that take a liberty and make two points miai. The belly attachment is played against the side of two stones in a row; the nose tesuji is played at the end of a stone or line.")],
 {"en":en("Belly attachment",["Hara-zuke"]),
  "ja":[ja("腹ヅケ","はらづけ",True)],
  "ko":[ko("배붙임",None,True,"src-sl-belly-attachment")]},
 band="5k-1d",det="medium",
 detnote="The geometry is exact; whether it was played for its miai effect needs reading of the follow-ups.",
 unc=["Some sources call the same move a clamp (hasami-tsuke): Sakata's Go no Tsume to Yose and the Segoe/Go Seigen Tesuji Dictionary (Clamp problem 11), as quoted by Sensei's Library.",
      "The Chinese entry on the page is '-'; none found.",
      "Korean 배붙임 comes from the Belly attachment page, not the Korean term page."])

node("nose-tesuji","pooled",
 "An attachment at the end, or 'nose', of a stone or short line of stones, which takes one of its liberties and makes two follow-up points miai. With supporting stones nearby it can capture, and it can also act as an inducing or sealing move.",
 ["src-sl-nose-tesuji","src-sl-tesuji","src-sl-japanese-go-terms","src-sl-chinese-go-terms"],
 [R("IS_A","capturing-tesuji"),R("IS_A","double-threat"),R("USES","attachment")],
 {"en":en("Nose tesuji",["Nose attachment","Hanazuke"]),
  "ja":[ja("鼻ヅケ","はなづけ",True)],
  "zh":[zh("鼻顶","鼻頂","bí dǐng",True)]},
 band="5k-1d",det="medium",
 detnote="The geometry is exact; whether it worked as a double threat needs reading of the two follow-up points.",
 cm=["Calling it a 'head attachment': Sensei's Library contributors discourage this because it fits Japanese usage poorly; 'nose attachment' is preferred."],
 unc=["The Korean entry on the page is '-'; none found.",
      "Sensei's Library files it under 'Miai Tesuji', which supports IS_A double-threat; IS_A capturing-tesuji is less direct, as its examples include sealing in and rescuing stones.",
      "Band given as 5k-1d because the brief's '5k-dan' is not a band format."])

node("sending-two-returning-one","direct",
 "A repeating sequence in which a player puts two stones in self-atari, lets them be captured, then recaptures one stone, which returns the board to an earlier position. It is a special case of 'capture two, recapture one', and what happens if it is repeated depends on the rule set.",
 ["src-sl-sending-two-returning-one","src-sl-capture-two-recapture-one"],
 [R("IS_A","capturing-tesuji"),R("USES","sacrifice"),R("APPLIED_IN","ko")],
 {"en":en("Sending two, returning one",["Send two, return one"])},
 band="1d-5d",det="high",
 detnote="Recognisable as a cycle: the same whole-board position recurs after two stones are captured and one recaptured.",
 rules="Under area scoring the cycle costs nothing, so a rule restricting repetition (such as superko) is needed to end the game; under Japanese-style territory scoring each cycle gives the opponent a prisoner, and the no-result rules then apply. Outcomes differ between rule sets.",
 unc=["The pages treat it as a rules and repetition matter, not a tactic for capturing; IS_A capturing-tesuji follows the task and is doubtful.",
      "APPLIED_IN ko follows the task; the Capture two, recapture one page states that the related sequence is not a ko. The ko domain is used here because it covers repetition and superko.",
      "No Japanese, Chinese or Korean term found. The Chinese 打二还一 ('capture two, recapture one') names the wider sequence, not this one, so it was not used.",
      "The brief gives the band as 'dan'; 1d-5d is a guess at that format."])

doc={"slice":"1a-capturing","sources":sources,"nodes":nodes,"existing":[],"deferred":[]}
json.dump(doc,open("/tmp/opencode/phase1/1a-capturing.json","w"),ensure_ascii=False,indent=2)
print(len(nodes))
