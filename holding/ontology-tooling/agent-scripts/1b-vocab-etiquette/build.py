import json
SL="https://senseis.xmp.net/?"
S=[]
def src(i,title,page):
    S.append({"id":i,"kind":"web","title":"Sensei's Library: "+title,"url":SL+page})
src("src-sl-etiquette","Go etiquette","Etiquette")
src("src-sl-go-proverbs","Go Proverbs","GoProverbs")
src("src-sl-japanese-go-proverbs","Japanese Go proverbs","JapaneseGoProverbs")
src("src-sl-chinese-go-proverbs","Chinese Go proverbs","ChineseGoProverbs")
src("src-sl-onegaishimasu","Onegai shimasu","Onegaishimasu")
src("src-sl-useful-phrases","Useful phrases in other languages","Greeting")
src("src-sl-thanking-your-opponent","Thanking your opponent after the game","ThankingYourOpponentAfterTheGame")
src("src-sl-kibitz","Kibitz","Kibbitzing")
src("src-sl-sandbagging","Sandbagging","Sandbagging")
src("src-sl-escaping","Escaping","Escaping")
src("src-sl-counting-etiquette","Counting Etiquette","CountingEtiquette")
src("src-sl-bad-habits","Bad Habits","BadHabits")
src("src-sl-good-habits","Good Habits","GoodHabits")
src("src-sl-order-of-handicap-placement","Order of placement of handicap stones","OrderOfPlacementOfHandicapStones")
src("src-sl-first-move-upper-right","Playing the first move in the upper right corner","PlayingTheFirstMoveInTheUpperRightCorner")
src("src-sl-stone-from-bowl","Don't take a stone from the bowl until your move is decided","DontTakeAStoneFromTheBowlUntilYourMoveIsDecided")
src("src-sl-putting-away-stones","Putting away the stones","PuttingAwayTheStones")
src("src-sl-suggesting-resign","Suggesting your opponent resign","SuggestingYourOpponentResign")
src("src-sl-respected-player-seat","Let the most respected player sit in the better place","LetTheMostRespectedPlayerSitInTheBetterPlace")
src("src-sl-etiquette-and-rules","Etiquette and Rules","EtiquetteAndRules")
src("src-sl-review","Review","AnalyseTheGame")
src("src-sl-calling-out-atari","Calling Out Atari","CallingOutAtari")
src("src-sl-rattling-stones","Rattling The Go Stones","RattlingTheGoStones")

JT,CT,KT="src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"
JP,CP="src-sl-japanese-go-proverbs","src-sl-chinese-go-proverbs"
def ja(w,r,src=JP,note=None):
    d={"written":w,"reading":r}
    if note: d["usageNote"]=note
    d["termSource"]=src; return d
def zh(hs,ht,py,src=CP,note=None):
    d={"hans":hs}
    if ht and ht!=hs: d["hant"]=ht
    d["pinyin"]=py
    if note: d["usageNote"]=note
    d["termSource"]=src; return d
E_=[]
def ent(i,topic,defn,en,alt=None,ja_=None,zh_=None,ko_=None,sources=(),note=None,unc=()):
    t={"en":{"preferred":en}}
    if alt: t["en"]["alt"]=alt
    if ja_: t["ja"]=ja_
    if zh_: t["zh"]=zh_
    if ko_: t["ko"]=ko_
    e={"id":i,"topic":topic,"definition":defn}
    if note: e["note"]=note
    e["terms"]=t; e["sources"]=list(sources); e["uncertain"]=list(unc)
    E_.append(e)

HANT_NOTE="Traditional form converted by us from the simplified text on the source page, which gives simplified only."
RULE="A rule of thumb with exceptions: whether it applies is judged in the position (D32)."

# ---------- etiquette ----------
ent("go-etiquette","etiquette",
 "The customs of courtesy that surround a game of Go, over the board and online: how players greet and thank each other, handle the stones and equipment, behave while the opponent thinks, and finish and count the game. Most of it is custom rather than rule.",
 "Go etiquette",["Etiquette"],sources=["src-sl-etiquette","src-sl-etiquette-and-rules"],
 note="Sensei's Library also records the view that etiquette must not be used to override the rules, and that a player cannot demand that the opponent follow a tradition.",
 unc=["No Japanese, Chinese or Korean word for Go etiquette appears on the three term pages."])
ent("onegaishimasu","etiquette",
 "The polite Japanese phrase that players exchange before the first move, roughly a request for a good game; the opponent answers with the same phrase. Players outside Japan often use it too.",
 "Onegaishimasu",["Onegai shimasu","Yoroshiku onegaishimasu"],
 ja_=[ja("お願いします","おねがいします","src-sl-onegaishimasu"),
      ja("宜しくお願いします","よろしく おねがいします","src-sl-onegaishimasu",note="A more formal variant with the same meaning.")],
 zh_=[zh("请多多指教","請多多指教","qǐng duō duō zhǐ jiào","src-sl-onegaishimasu",note="A Chinese phrase used in a similar way; literally a request to be taught. The traditional form is from the Cantonese entry of Sensei's Library's 'Useful phrases in other languages'.")],
 ko_=[{"written":"한수 잘 부탁드립니다","usageNote":"A Korean phrase used in a similar way: a polite request for a good game.","termSource":"src-sl-onegaishimasu"}],
 sources=["src-sl-onegaishimasu","src-sl-useful-phrases"],
 note="Outside Go it is an everyday Japanese request formula; only its use at the start of a game is Go etiquette.",
 unc=["The Chinese and Korean phrases are everyday courtesy formulas that the page gives as equivalents, not Go terms proper.",
      "The page writes the pinyin as 'zhǐjiāo'; we give 'zhǐ jiào', the usual tone for 教 in 指教. Check by hand."])
ent("thanking-the-opponent","etiquette",
 "Thanking the opponent when the game ends, whoever won. It is expected both face to face and online, where short forms such as 'thx' are common.",
 "Thanking the opponent",["Thanks for the game"],
 sources=["src-sl-thanking-your-opponent","src-sl-useful-phrases"],
 note="The Japanese phrase usually said is 'arigatou gozaimashita'; Sensei's Library gives it only in romaji, so no Japanese term is recorded.",
 unc=["No Japanese script, Chinese or Korean Go term for the after-game thanks appears in a source we read; the phrases given are everyday words."])
ent("matta","etiquette",
 "Taking back a move after it has been played, usually after the opponent has already answered. In serious games it is not allowed, and asking for it is seen as a bad habit.",
 "Matta",["Taking back a move","Takeback"],
 ja_=[ja("待った","まった",JT)],
 sources=[JT,"src-sl-bad-habits"],
 note="Online servers may offer an undo request; whether one is granted is up to the opponent and the game settings.",
 unc=["Chinese 悔棋 (huǐ qí, take back) is on the Chinese term page but marked as not specific to Go, so it is left out.",
      "Korean 반칙 covers illegal play in general (including taking back a move), so it is not given as the term.",
      "The note on online undo is general knowledge, not from a page we read; drop it if unwanted."])
ent("kansousen","etiquette",
 "The review that the two players hold together straight after a game, going back over the moves to compare what each saw and where the game turned.",
 "Post-game review",["Kansousen","Game review"],
 ja_=[ja("感想戦","かんそうせん",JT),ja("検討","けんとう","src-sl-review",note="Review or analysis in general, not only with the opponent.")],
 zh_=[zh("复盘","復盤","fù pán",CT,note="Game review in general.")],
 sources=[JT,"src-sl-review"],
 note="The retired node review-discipline (study habits) is a different idea: this entry is the custom of reviewing with the opponent.",
 unc=["Korean term not found: the Review page gives none."])
ent("kibitzing","etiquette",
 "Commenting on a game that others are playing. Doing it within the players' hearing in a serious game is very rude; online servers usually keep spectators' chat hidden from the players until the game ends.",
 "Kibitzing",["Kibitz","Kibitzer"],sources=["src-sl-kibitz"],
 unc=["No Japanese, Chinese or Korean term found on the three term pages."])
ent("sandbagging","etiquette",
 "Deliberately holding one's rank below one's real strength, for example by losing rated games on purpose or using several accounts, so as to win more often against weaker opponents.",
 "Sandbagging",["Sandbagger"],sources=["src-sl-sandbagging","src-sl-bad-habits"],
 unc=["No Japanese, Chinese or Korean term found."])
ent("escaping","etiquette",
 "Leaving an online game that one is losing, by disconnecting or closing it, instead of resigning. It is rude to the opponent, and servers usually score such a game as a loss after a waiting time.",
 "Escaping",["Escaper"],sources=["src-sl-escaping","src-sl-bad-habits"],
 note="How long a server waits and how it scores the game differ from server to server.",
 unc=["No Japanese, Chinese or Korean term found."])
ent("rattling-the-stones","etiquette",
 "Stirring or clicking the stones in the bowl, or fiddling with a stone in the hand, while thinking. Many players find the noise and movement distracting, so it counts as a bad habit at the board.",
 "Rattling the stones",sources=["src-sl-rattling-stones","src-sl-bad-habits"],
 note="The sound of a stone set down firmly on the board is a different matter: many players like it.",
 unc=["No Japanese, Chinese or Korean term found."])
ent("stone-from-the-bowl","etiquette",
 "The custom of taking a stone from the bowl only once the move is decided. Holding a stone while thinking invites hasty moves, fidgeting and dropped stones, and a hand hovering over the board blocks the opponent's view; online, the same advice applies to resting a hand on the mouse.",
 "Take a stone only when the move is decided",["Hovering over the board"],
 sources=["src-sl-stone-from-bowl","src-sl-bad-habits"],
 note="Sensei's Library notes that not everyone regards holding a stone as a bad habit.",
 unc=["English name is ours; no Japanese, Chinese or Korean term found."])
ent("first-move-upper-right","etiquette",
 "The custom that Black plays the first move in the corner at Black's upper right, which is the corner nearest White's right hand. It is a courtesy, not a rule, and professionals occasionally break it on purpose.",
 "First move in the upper right corner",
 sources=["src-sl-first-move-upper-right","src-sl-etiquette-and-rules"],
 note="Sensei's Library records disagreement on its origin and on whether a player may be asked to follow it.",
 unc=["No Japanese, Chinese or Korean term found."])
ent("handicap-placement-order","etiquette",
 "The formal order in which Black sets down handicap stones: corners before sides before the centre, so that White's first move against a few stones is easy to reach. It is a courtesy that is seldom followed today.",
 "Order of placing handicap stones",
 sources=["src-sl-order-of-handicap-placement","src-sl-first-move-upper-right"],
 note="Where the stones go (fixed points or free placement) is a matter of the rule set; only the order of setting them down is etiquette.",
 unc=["No Japanese, Chinese or Korean term found."])
ent("seat-of-honour","etiquette",
 "The custom of offering the better seat at the board to the more respected or stronger player; in the Japanese tradition this is the seat with its back to the alcove (tokonoma).",
 "Seat of honour",["The better place"],sources=["src-sl-respected-player-seat","src-sl-first-move-upper-right"],
 note="It is a courtesy, not a requirement.",
 unc=["No Japanese, Chinese or Korean term found; the page gives 'tokonoma' only in romaji."])
ent("putting-away-the-stones","etiquette",
 "Clearing the board after the game. A common custom is that each player puts only their own colour back into their bowl, sliding the opponent's stones aside rather than picking them up.",
 "Putting away the stones",sources=["src-sl-putting-away-stones"],
 note="Practice varies: Sensei's Library reports clubs where stones are swept off in mixed colours.",
 unc=["No Japanese, Chinese or Korean term found."])
ent("counting-etiquette","etiquette",
 "The courtesies of the counting phase. Players first agree which stones are dead; with territory scoring each removes the opponent's dead stones from their own territory and only then fills and rearranges territory, while with area scoring dead stones go back to their owner's bowl. Online, mark dead stones carefully and give the opponent time to check.",
 "Counting etiquette",sources=["src-sl-counting-etiquette","src-sl-bad-habits"],
 note="The procedure differs between territory scoring (Japanese-style rules) and area scoring (Chinese-style rules).",
 unc=["No Japanese, Chinese or Korean term found."])
ent("calling-out-atari","etiquette",
 "Saying 'atari' aloud when putting the opponent's stones in atari. It can help raw beginners, but experienced players seldom do it and many find it noisy or condescending.",
 "Calling out atari",sources=["src-sl-calling-out-atari","src-sl-bad-habits"],
 note="Some older books presented it as a tradition; Sensei's Library treats it as a habit to drop.",
 unc=["The Chinese word players say (打吃, dǎ chī) is the word for atari itself, a node, so it is not recorded here."])
ent("suggesting-resignation","etiquette",
 "Telling the opponent that they should resign. It is widely considered rude; resigning is the player's own choice. Exceptions are when the opponent's time has run out or when teaching a beginner.",
 "Suggesting the opponent resign",sources=["src-sl-suggesting-resign","src-sl-etiquette-and-rules"],
 unc=["No Japanese, Chinese or Korean term found."])

# ---------- proverbs ----------
def prov(i,defn,en,ja_=None,zh_=None,rel=None,sources=(),unc=(),extra=None):
    n=RULE
    if rel: n+=" Related node: "+rel+"."
    if extra: n+=" "+extra
    ent(i,"proverbs",defn,en,ja_=ja_,zh_=zh_,sources=sources,note=n,unc=unc)

prov("enemys-key-point-is-mine","The point the opponent most wants to play is often the point one should take first oneself.",
 "The opponent's key point is mine",
 ja_=[ja("敵の急所はわが急所","てき の きゅうしょ は わが きゅうしょ"),ja("敵の打ちたいところに打て","てき の うちたい ところ に うて")],
 rel="vital-point",sources=[JP,"src-sl-go-proverbs"],
 unc=["The Chinese version on the Chinese proverbs page (敌之要点既我之要点) looks like it has a typo (既 for 即), so it is left out."])
prov("one-point-jump-never-bad","A one-space jump is seldom a mistake: it moves out quickly while staying hard to cut.",
 "The one-space jump is rarely bad",
 ja_=[ja("一間トビに悪手なし","いっけん とび に あくしゅ なし")],
 zh_=[zh("逢关无恶手","逢關無惡手","féng guān wú è shǒu")],
 rel="one-space-jump",sources=[JP,CP,"src-sl-go-proverbs"],unc=[HANT_NOTE])
prov("big-dragons-never-die","A large group seldom ends up dead, because it usually has room and chances to make eyes or escape; this can make an attacker overconfident and a defender careless.",
 "Large groups rarely die",
 ja_=[ja("大石死せず","たいせき しせず")],
 zh_=[zh("棋长一尺，无眼自活","棋長一尺，無眼自活","qí cháng yī chǐ wú yǎn zì huó",note="A related saying: a long enough string lives even without eyes.")],
 rel="weak-group",sources=[JP,CP,"src-sl-go-proverbs"],
 unc=[HANT_NOTE,"Korean 'dae-ma-bul-sa' appears on the Korean proverbs page in romanization only, so no Hangul is recorded."],
 extra="Large groups do die; the proverb describes a tendency.")
prov("ponnuki-thirty-points","Capturing one stone so as to leave a ponnuki, especially near the centre, is worth far more than the stone, because the shape gives strong influence.",
 "A ponnuki is worth thirty points",
 ja_=[ja("ポン抜き三十目","ぽんぬき さんじゅうもく")],
 zh_=[zh("中央开花三十目","中央開花三十目","zhōng yāng kāi huā sān shí mù",note="Names the centre explicitly.")],
 rel="ponnuki",sources=[JP,CP,"src-sl-go-proverbs"],unc=[HANT_NOTE],
 extra="The thirty points are a figure of speech, not a count.")
prov("capture-the-cutting-stones","When stones cut one's position apart, capturing those cutting stones is usually more important than capturing others.",
 "Capture the cutting stones",
 ja_=[ja("切ったほうを取れ","きった ほう を とれ")],
 rel="cutting-points",sources=[JP,"src-sl-go-proverbs"])
prov("add-a-stone-then-sacrifice","When giving up a single stone, adding a second stone before sacrificing both can win more in tempo or liberties than giving up the one.",
 "Make it two stones, then sacrifice",
 ja_=[ja("石は二子にして捨てよ","いし は にし に して すてよ")],
 rel="sacrifice",sources=[JP,"src-sl-go-proverbs"])
prov("two-hanes-gain-a-liberty","In a capturing race, playing hane twice in a row can gain a liberty.",
 "Two hanes gain a liberty",
 ja_=[ja("両バネ一手延び","りょうばね いって のび")],
 zh_=[zh("两扳长一气","兩扳長一氣","liǎng bān cháng yī qì")],
 rel="gain-liberties",sources=[JP,CP,"src-sl-go-proverbs"],unc=[HANT_NOTE])
prov("no-ko-threats-in-the-opening","Early in the game no local threat is big enough to outweigh a ko, so a ko fought in the opening is usually decided by who wins it rather than by threats.",
 "No ko threats in the opening",
 zh_=[zh("初棋无劫","初棋無劫","chū qí wú jié")],
 rel="ko-threat",sources=[CP,"src-sl-go-proverbs"],
 unc=[HANT_NOTE,"The Japanese form 初碁にコウなし is on the Japanese proverbs page, but we could not confirm the reading of 初碁, so it is left out."])
prov("strike-at-the-waist-of-the-keima","Against a knight's move, a contact play that pushes into its middle (tsukekoshi) is often the sharp answer.",
 "Strike the knight's move at its waist",
 ja_=[ja("ケイマにツケコシ","けいま に つけこし")],
 rel="knights-move",sources=[JP,"src-sl-go-proverbs"])
prov("connect-against-a-peep","When the opponent peeps at a cutting point, connecting is almost always right.",
 "Anyone connects against a peep",
 ja_=[ja("ノゾキに継がぬバカはなし","のぞき に つがぬ ばか は なし")],
 rel="peep",sources=[JP,"src-sl-go-proverbs"])
prov("point-of-symmetry","When the stones of both sides form the same shape on the left and the right, the point in the middle is often the key move.",
 "Play at the centre of a symmetric position",
 ja_=[ja("左右同形中央に手あり","さゆう どうけい ちゅうおう に て あり")],
 zh_=[zh("左右同形走中央","","zuǒ yòu tóng xíng zǒu zhōng yāng")],
 rel="vital-point",sources=[JP,CP,"src-sl-go-proverbs"],
 unc=["Traditional form assumed identical to the simplified one (no character differs)."])
prov("sabaki-starts-with-contact","To settle a weak group lightly in the opponent's area, a contact play is often the first move.",
 "Sabaki starts with a contact play",
 ja_=[ja("サバキはツケから","さばき は つけ から")],
 zh_=[zh("腾挪自靠始","騰挪自靠始","téng nuó zì kào shǐ")],
 rel="sabaki",sources=[JP,CP,"src-sl-go-proverbs"],unc=[HANT_NOTE],
 extra="When attacking rather than defending, contact plays usually help the opponent.")
prov("crosscut-then-extend","After a crosscut, extending one of one's own stones is often the calm and strong answer.",
 "After a crosscut, extend",
 ja_=[ja("キリチガイ一方をノビよ","きりちがい いっぽう を のびよ")],
 zh_=[zh("扭十字长一方","扭十字長一方","niǔ shí zì cháng yī fāng")],
 rel="crosscut",sources=[JP,CP,"src-sl-go-proverbs"],unc=[HANT_NOTE])
prov("chase-with-keima-escape-with-jump","When chasing a group, a knight's move is often the right way; when running, the one-space jump is.",
 "Chase with a knight's move, run with a jump",
 ja_=[ja("追うはケイマ、逃げるは一間","おう は けいま にげる は いっけん")],
 zh_=[zh("追要飞，逃要跳","追要飛，逃要跳","zhuī yào fēi táo yào tiào")],
 rel="running",sources=[JP,CP],unc=[HANT_NOTE])
prov("dont-crawl-on-the-second-line","Pushing along the second line under the opponent's stones gains very little territory and gives the opponent a strong wall.",
 "Do not crawl on the second line",
 ja_=[ja("二線ハウべからず","にせん はう べからず")],
 rel="crawl",sources=[JP,"src-sl-go-proverbs"],
 extra="Crawling is sometimes needed to live or connect.")
prov("corner-gold-side-silver-centre-grass","Corners make territory most efficiently, sides less so, and the centre least, which is why the opening starts in the corners.",
 "Corners are gold, sides silver, the centre grass",
 zh_=[zh("金角银边草肚皮","金角銀邊草肚皮","jīn jiǎo yín biān cǎo dù pí")],
 rel="corner-development",sources=[CP],unc=[HANT_NOTE])
prov("learning-joseki-loses-strength","Memorising joseki without understanding them can make a player weaker, because the sequences are then played where they do not fit.",
 "Learning joseki can make you weaker",
 ja_=[ja("定石を覚えて二子弱くなり","じょうせき を おぼえて にし よわく なり")],
 rel="joseki",sources=[JP,"src-sl-go-proverbs"],
 extra="A related saying on the same page: learn joseki, then forget them.")
prov("onlookers-see-further","A spectator often judges a game better than the players, because they are free of the players' pressure.",
 "The onlooker sees further",
 ja_=[ja("岡目八目","おかめ はちもく")],
 sources=[JP],
 extra="It is also used outside Go as a general Japanese saying.")
prov("lose-stones-not-sente","Giving up a few stones is often better than giving up the initiative.",
 "Better lose stones than sente",
 zh_=[zh("宁输数子，勿失一先","寧輸數子，勿失一先","nìng shū shù zǐ wù shī yī xiān",note="From the classical Qijing Shisanpian.")],
 rel="sente",sources=[CP],unc=[HANT_NOTE])

skipped=[
 {"word":"死はハネにあり (there is death in the hane)","node":"death-in-the-hane"},
 {"word":"ハネ、キリ、オキ (hane, cut, placement)","node":"death-in-the-hane"},
 {"word":"六死八活 (six die, eight live)","node":"second-line-group"},
 {"word":"四死六活 (four die, six live)","node":"third-line-group"},
 {"word":"二目の頭は見ずハネよ / 二子头必扳 (hane at the head of two stones)","node":"hane-at-head-of-two"},
 {"word":"厚みに寄るな, 厚みを囲うな (play away from thickness; don't use thickness for territory)","node":"play-away-from-thickness"},
 {"word":"大場より急場 (urgent points before big points)","node":"big-point-vs-urgent"},
 {"word":"眼あり眼なしは唐の攻め合い (eyes win capturing races)","node":"eye-vs-no-eye"},
 {"word":"カギ型は死 (the L group is dead)","node":"l-group"},
 {"word":"一合マスはコウと知れ (the carpenter's square is ko)","node":"carpenters-square"},
 {"word":"二の一に手あり / 二一路上多妙着 (the 1-2 point)","node":"two-one-point"},
 {"word":"マガリ四目は死 / 角盘曲四，局终乃亡 (bent four in the corner)","node":"bent-four-in-corner"},
 {"word":"クシ型は生き (the comb formation lives)","node":"comb-formation"},
 {"word":"中の板六は生き、隅の板六は死に (rectangular six)","node":"rectangular-six"},
 {"word":"三手ヨセコウはコウにあらず (three-move approach ko)","node":"approach-ko"},
 {"word":"空き三角作るべからず (the empty triangle is bad)","node":"empty-triangle"},
 {"word":"dame-zumari (ダメ詰まり)","node":"shortage-of-liberties"},
]
out={"slice":"1b-vocab-etiquette","sources":S,"entries":E_,"skipped":skipped,
 "uncertain":[
  "Sensei's Library blocked our access for about six hours partway through (too many requests across agents), so these pages could not be read and nothing from them is cited: Matta, Kansousen, Deishi (do not exist), Makemashita, Mairimashita, Touryou, Nakaoshi, HowToResign, TakingBackAMove, HurryingYourOpponentDuringTheGame, WastingTimeInALostGame and other bad-habit pages, and any page on how to hold a stone.",
  "Japanese kana readings of the proverbs are ours (the source gives kanji/kana only); 二子 is read にし in Go. Check by hand.",
  "Pinyin for proverbs is ours: the Chinese proverbs page gives no pinyin. Traditional forms of proverbs are converted by us where marked.",
  "Resignation (投了, 中押し) and nigiri are etiquette-adjacent but likely covered by the rules/play slices, so they are not entered here.",
  "Several entries rest partly on opinion-heavy discussion pages (Putting away the stones, Calling out atari, Rattling the stones); the definitions keep to the customs those pages agree on."]}
ids=[e["id"] for e in E_]; assert len(ids)==len(set(ids))
json.dump(out,open("/tmp/opencode/phase1/1b-vocab-etiquette.json","w"),ensure_ascii=False,indent=1)
print(len(E_))
