import json

JA = "src-sl-japanese-go-terms"
ZH = "src-sl-chinese-go-terms"
KO = "src-sl-korean-go-terms"
SL = "https://senseis.xmp.net/?"


def src(id_, title, page):
    return {"id": id_, "kind": "web", "title": "Sensei's Library: " + title, "url": SL + page}


sources = [
    src("src-sl-move", "Move", "Move"),
    src("src-sl-middle-game", "Middle Game", "MiddleGame"),
    src("src-sl-game-record", "Game Record", "GameRecord"),
    src("src-sl-review", "Review", "Review"),
    src("src-sl-variation", "Variation", "Variation"),
    src("src-sl-exchange", "Exchange", "Exchange"),
    src("src-sl-mistake", "Mistake", "Mistake"),
    src("src-sl-blunder", "Blunder", "Blunder"),
    src("src-sl-myoshu", "Excellent Move (Myoshu)", "Myoshu"),
    src("src-sl-trick-play", "Trick Play", "TrickPlay"),
    src("src-sl-hamete", "Hamete", "Hamete"),
]


def ja(written, reading, source=JA, note=None):
    d = {"written": written, "reading": reading}
    if note:
        d["usageNote"] = note
    d["termSource"] = source
    return d


def zh(hans, pinyin, hant=None, source=ZH, note=None):
    d = {"hans": hans}
    if hant and hant != hans:
        d["hant"] = hant
    d["pinyin"] = pinyin
    if note:
        d["usageNote"] = note
    d["termSource"] = source
    return d


def ko(written, mr=None, source=KO, note=None):
    d = {"written": written}
    if mr:
        d["mr"] = mr
    if note:
        d["usageNote"] = note
    d["termSource"] = source
    return d


def en(preferred, alt=None):
    d = {"preferred": preferred}
    if alt:
        d["alt"] = alt
    return d


def entry(id_, definition, terms, sources, note=None, uncertain=None):
    e = {"id": id_, "topic": "play", "definition": definition}
    if note:
        e["note"] = note
    e["terms"] = terms
    e["sources"] = sources
    e["uncertain"] = uncertain or []
    return e


JUDGED = ("A verdict on a move in its own position (design rule D32): the same move can be right in another position.")

entries = [
    entry(
        "move",
        "One player's action on their turn, normally placing a stone on an empty point. The word also names the turn itself, as in \"it is your move\".",
        {
            "en": en("Move", ["Play"]),
            "ja": [ja("手", "て"), ja("着手", "ちゃくしゅ")],
            "zh": [zh("手", "shǒu"), zh("着", "zhāo", "著"),
                   zh("落子", "luò zǐ", note="The act of putting a stone on the board.")],
            "ko": [ko("착수", "ch'aksu")],
        },
        ["src-sl-move", JA, ZH, KO],
        note="Whether a pass counts as a move depends on the rule set: Ing, AGA and New Zealand rules treat a pass as a move, Chinese, Japanese and Korean rules do not. Rules texts sometimes keep \"play\" for a stone placed on the board and \"move\" for a play or a pass, but the usage is not consistent.",
        uncertain=["The Move page gives Chinese 着 with no traditional form; 著 comes from the Chinese term page entry 着 (著) zhāo."],
    ),
    entry(
        "turn-to-play",
        "The right to make the next move. It passes from one player to the other after every move.",
        {"en": en("Turn to play", ["Turn"]), "ja": [ja("手番", "てばん")]},
        ["src-sl-move", JA],
        uncertain=["No Chinese or Korean term on the term pages (黑先 is marked not specific to Go; Korean 흑선/백선 are puzzle phrases \"Black/White to play\")."],
    ),
    entry(
        "reply",
        "A move made in answer to the opponent's last move.",
        {"en": en("Reply", ["Response"]), "ja": [ja("応手", "おうしゅ")]},
        [JA],
        uncertain=["Only a Japanese term is attested; the English alt \"Response\" is plain English, not taken from a term page."],
    ),
    entry(
        "middle-game",
        "The phase of a game between the opening and the endgame, when fighting, attack and defence dominate. It usually starts once both players contest the same area and ends when the important groups are safe and territory becomes the main concern again.",
        {
            "en": en("Middle game", ["Middlegame"]),
            "ja": [ja("中盤", "ちゅうばん")],
            "zh": [zh("中盘", "zhōng pán", "中盤")],
            "ko": [ko("중반", "chungban")],
        },
        ["src-sl-middle-game", JA, ZH, KO],
        note="The boundaries of the phase are not sharp, and the opening and endgame on either side are nodes (fuseki, endgame).",
    ),
    entry(
        "end-of-game",
        "The moment a game finishes and play stops. It is a point in time, not a phase, so it is not the same as the endgame that comes before it.",
        {
            "en": en("End of the game"),
            "ja": [ja("終局", "しゅうきょく")],
            "zh": [zh("终局", "zhōng jú", "終局")],
            "ko": [ko("종국", "chongguk", note="The Korean list stresses that this is the end of the game, not the endgame.")],
        },
        [JA, ZH, KO],
        note="False friend: English \"endgame\" (yose) is a phase of play; 終局 / 终局 / 종국 is the finish itself.",
        uncertain=["How a game is judged to be over differs between rule sets; this entry does not describe that and cites no rules page."],
    ),
    entry(
        "game-record",
        "A record of all the moves of a game in order, traditionally written as move numbers on a printed board grid and today often kept as a file. It differs from a diagram in a book, which shows only part of a game.",
        {
            "en": en("Game record", ["Kifu"]),
            "ja": [ja("棋譜", "きふ")],
            "zh": [zh("棋谱", "qí pǔ", "棋譜"), zh("谱", "pǔ", "譜")],
            "ko": [ko("기보", source="src-sl-game-record")],
        },
        ["src-sl-game-record", JA, ZH],
        note="The Japanese word kifu is also used in English. In the classical sense it can also mean a Go manual.",
        uncertain=["The Game Record page gives McCune-Reischauer for 기보 as \"ki-po\", which looks wrong (expected kibo); mr left out.",
                   "SGF is not listed on any term page, so it has no entry."],
    ),
    entry(
        "game-review",
        "Going back over a finished game, alone, with the opponent or with a stronger player, to find the mistakes and the better moves that were missed.",
        {
            "en": en("Game review", ["Review", "Analysis"]),
            "ja": [ja("検討", "けんとう", source="src-sl-review", note="Review in general."),
                   ja("手直し", "てなおし", note="A review given by a stronger player.")],
            "zh": [zh("复盘", "fù pán", "復盤")],
        },
        ["src-sl-review", JA, ZH],
        note="Japanese has a separate word, 感想戦 (kansōsen), for the review the two players hold together straight after the game.",
        uncertain=["感想戦 is left to the etiquette slice, which fetched the Kansousen page; it is mentioned only in the note here.",
                   "No Korean term on the Review page or the Korean term page."],
    ),
    entry(
        "replaying-a-game",
        "Setting a finished game out again on the board, move by move, from its record or from memory. Players do it to study their own games and those of strong players.",
        {"en": en("Replaying a game"), "ja": [ja("復碁", "ふくご")]},
        ["src-sl-review", JA],
        uncertain=["Chinese 复盘 may cover replaying as well, but the term page glosses it only as game review, so it is not added here."],
    ),
    entry(
        "actual-game",
        "The moves that were really played in a game, as opposed to the variations shown in a commentary or review.",
        {
            "en": en("Actual game"),
            "ja": [ja("本譜", "ほんぷ", note="The game record itself, as opposed to side variations.")],
            "zh": [zh("实战", "shí zhàn", "實戰", note="Literally \"actual combat\".")],
        },
        ["src-sl-variation", JA, ZH],
        uncertain=["The English name is a plain description; no English term page gives it as a fixed term. 本譜 (the record) and 实战 (the game situation) are close but not identical."],
    ),
    entry(
        "variation",
        "A possible sequence of moves from a given position, usually one that differs from the moves played in the game or from the main line of a problem.",
        {
            "en": en("Variation"),
            "ja": [ja("変化", "へんか")],
            "zh": [zh("变化", "biàn huà", "變化", source="src-sl-variation", note="Also the everyday word for \"change\".")],
            "ko": [ko("변화", note="Listed among words for reading Korean Go books.")],
        },
        ["src-sl-variation", JA, ZH, KO],
        uncertain=["The Chinese term page marks 变化 as not specific to Go; it is kept because the Variation page gives it as the Chinese term. The traditional form 變化 comes from the Chinese term page; the Variation page gives only 变化."],
    ),
    entry(
        "forced-sequence",
        "A run of moves in which each player has only one reasonable reply at every step, so the sequence follows a single path.",
        {"en": en("Forced sequence"), "ja": [ja("一本道", "いっぽんみち", note="Literally \"a straight path\".")]},
        [JA],
        uncertain=["Chinese 单行道 (one-way street) is marked not specific to Go, so it is left out."],
    ),
    entry(
        "exchange",
        "A move and the opponent's answer, considered together as a pair, such as a forcing move and its reply. Whether an exchange helps depends on the rest of the board: it can gain something, or it can use up aji and ko threats for nothing.",
        {"en": en("Exchange")},
        ["src-sl-exchange"],
        note="Exchange also means a large trade of territory or groups; that sense is the node furikawari. The Exchange page notes that some players treat both senses as ordinary English rather than Go terms. An exchange that the first player can always make is a kikashi (node).",
        uncertain=["No Chinese, Japanese or Korean term: Chinese 交换 and 转换 are marked not specific to Go, and Japanese 打ち交わす is a verb."],
    ),
    entry(
        "mistake",
        "A move that leaves the player worse off than another available move would have. It is judged in its own position: the same move can be right elsewhere.",
        {
            "en": en("Mistake", ["Bad move"]),
            "ja": [ja("悪手", "あくしゅ"), ja("失着", "しっちゃく")],
            "zh": [zh("恶手", "è shǒu", "惡手")],
            "ko": [ko("실수", "silssu")],
        },
        ["src-sl-mistake", JA, ZH, KO],
        note="The Mistake page lists many named kinds of mistakes (heavy play, overplay, slack play and others); several are nodes in their own right.",
        uncertain=["Chinese 错误 is marked not specific to Go and is left out. Traditional 惡手 is inferred from the Mistake page's remark that 悪 is a variant of 惡 or 恶; the term page gives no traditional form for 恶手."],
    ),
    entry(
        "blunder",
        "A mistake far below the player's normal level, usually missing something simple. Players of every strength make them.",
        {"en": en("Blunder"), "ja": [ja("ポカ", "ぽか")]},
        ["src-sl-blunder", JA],
        note=JUDGED,
    ),
    entry(
        "oversight",
        "A move or reply that a player failed to see while reading ahead, which changes the result.",
        {
            "en": en("Oversight"),
            "ja": [ja("見損じ", "みそんじ"), ja("読み抜け", "よみぬけ")],
            "zh": [zh("漏着", "lòu zhāo", "漏著")],
        },
        [JA, ZH],
    ),
    entry(
        "good-move",
        "A move that serves its position well, often a skilful one that is better than the obvious choice. Like a mistake, it is judged in its own position.",
        {"en": en("Good move"), "ja": [ja("好手", "こうしゅ"), ja("好着", "こうちゃく")]},
        [JA, "src-sl-myoshu"],
        note="好手 is read こうしゅ, the same as 巧手 (clever move).",
        uncertain=["No Chinese or Korean term on the term pages (好点 is a good point, 좋음 is the adjective \"good\")."],
    ),
    entry(
        "excellent-move",
        "An outstanding move, unexpected by most players, that achieves more than seemed possible, often with several aims at once. A tesuji is a skilful local technique; this word is praise reserved for the exceptional move.",
        {
            "en": en("Excellent move", ["Brilliant move", "Myoshu"]),
            "ja": [ja("妙手", "みょうしゅ"), ja("妙着", "みょうちゃく")],
            "zh": [zh("妙手", "miào shǒu")],
            "ko": [ko("묘수", source="src-sl-myoshu")],
        },
        ["src-sl-myoshu", JA, ZH],
        note="The Japanese term page says a myoshu must be objectively good, unlike a kishu (devilish move). " + JUDGED,
        uncertain=["The Chinese term page also gives 妙着 with the traditional form (冷著), which looks like a copying error, so 妙着 is left out."],
    ),
    entry(
        "devilish-move",
        "A startling, severe move that surprises the opponent even more than an excellent move does. It is not always objectively correct.",
        {
            "en": en("Devilish move", ["Ghost move"]),
            "ja": [ja("鬼手", "きしゅ")],
            "zh": [zh("鬼手", "guǐ shǒu"), zh("怪着", "guài zhāo", "怪著")],
        },
        [JA, ZH, "src-sl-myoshu"],
        uncertain=["English names vary: the Myoshu page says \"devilish move\", the Chinese term page \"ghost move\"."],
    ),
    entry(
        "clever-move",
        "A neat, skilful move that solves a local problem well.",
        {
            "en": en("Clever move"),
            "ja": [ja("巧手", "こうしゅ")],
            "zh": [zh("巧手", "qiǎo shǒu"), zh("巧着", "qiǎo zhāo", "巧著")],
        },
        [JA, ZH],
        note="Close to tesuji (a node): tesuji names a technique, while this word praises one move. 巧手 is read こうしゅ, like 好手 (good move).",
    ),
    entry(
        "losing-move",
        "The move later judged to have cost the game, usually the last decisive mistake.",
        {
            "en": en("Losing move"),
            "ja": [ja("敗着", "はいちゃく")],
            "zh": [zh("败着", "bài zhāo", "敗著")],
        },
        [JA, ZH, "src-sl-move"],
        note="A verdict usually given after the game, in review.",
    ),
    entry(
        "winning-move",
        "The move judged to have decided the game in its player's favour.",
        {
            "en": en("Winning move"),
            "ja": [ja("勝着", "しょうちゃく")],
            "zh": [zh("胜着", "shèng zhāo", "勝著")],
        },
        [JA, ZH],
        note="A verdict usually given after the game, in review.",
    ),
    entry(
        "questionable-move",
        "A move of doubtful value: probably not the best, though not clearly a mistake.",
        {
            "en": en("Questionable move", ["Dubious move"]),
            "ja": [ja("疑問手", "ぎもんしゅ")],
            "zh": [zh("疑问手", "yí wèn shǒu", "疑問手")],
        },
        [JA, ZH],
        note=JUDGED,
    ),
    entry(
        "crude-move",
        "An unrefined move that takes the obvious, heavy-handed course and spoils the position's potential where a subtler move was available.",
        {
            "en": en("Crude move", ["Vulgar move"]),
            "ja": [ja("俗手", "ぞくしゅ")],
            "zh": [zh("俗手", "sú shǒu")],
            "ko": [ko("속수", "soksu", note="The Korean list glosses it differently: a move that turns the opponent's earlier bad move into a benefit, or a self-harming move with no follow-up.")],
        },
        [JA, ZH, KO, "src-sl-mistake"],
        note=JUDGED + " Japanese 俗筋 (zokusuji) is the related word for a crude line of play.",
        uncertain=["The Korean term page's gloss for 속수 does not match the Japanese and Chinese sense well; kept with a usage note, could be dropped."],
    ),
    entry(
        "hasty-move",
        "A move played by reflex, without enough thought, often an automatic answer to the opponent's last move.",
        {
            "en": en("Hasty move", ["Automatic play"]),
            "ja": [ja("手拍子", "てびょうし")],
            "zh": [zh("随手", "suí shǒu", "隨手"), zh("随手棋", "suí shǒu qí", "隨手棋")],
        },
        [JA, ZH, "src-sl-mistake"],
    ),
    entry(
        "slack-move",
        "A move that is too slow or not urgent enough for the position, letting the opponent take something more important.",
        {
            "en": en("Slack move", ["Slow move", "Non-urgent play"]),
            "ja": [ja("緩手", "かんしゅ"), ja("緩着", "かんちゃく")],
            "zh": [zh("缓手", "huǎn shǒu", "緩手")],
        },
        [JA, ZH, "src-sl-mistake"],
        note=JUDGED + " A calm move is correct when nothing is urgent.",
        uncertain=["Japanese glosses the term as \"non-urgent play\", Chinese as \"slow\"; treated as one idea."],
    ),
    entry(
        "useless-move",
        "A move that achieves nothing, or repeats work already done, so the player has in effect lost a move.",
        {
            "en": en("Useless move", ["Redundant move"]),
            "ja": [ja("冗着", "じょうちゃく", note="Glossed as a slow or redundant move.")],
            "zh": [zh("废着", "fèi zhāo", "廢著")],
        },
        [JA, ZH, "src-sl-move"],
        note=JUDGED,
    ),
    entry(
        "new-move",
        "A move not played before in a known position, typically a new idea in a joseki or opening.",
        {"en": en("New move"), "ja": [ja("新手", "しんて")], "zh": [zh("新手", "xīn shǒu")]},
        [JA, ZH],
    ),
    entry(
        "only-move",
        "The single move that holds the position; every other move loses something serious.",
        {
            "en": en("Only move"),
            "ja": [ja("この一手", "このいって")],
            "zh": [zh("只此一手", "zhǐ cǐ yī shǒu")],
        },
        [JA, ZH, "src-sl-move"],
    ),
    entry(
        "all-or-nothing-move",
        "A risky move played by the player who is behind, staking the game on it because quiet play would lose anyway.",
        {
            "en": en("All-or-nothing move", ["Shobute"]),
            "ja": [ja("勝負手", "しょうぶて")],
            "zh": [zh("胜负手", "shèng fù shǒu", "勝負手")],
            "ko": [ko("승부수", "sŭngbusu")],
        },
        [JA, ZH, KO],
        note="A practical choice that depends on the score, not a claim that the move is correct.",
    ),
    entry(
        "trick-play",
        "A move that invites a natural-looking reply which turns out badly, but that leaves its player worse off if the opponent answers correctly. Trick plays often look unnatural, for example filling one's own liberties or leaving cutting points.",
        {
            "en": en("Trick play", ["Trick move"]),
            "ja": [ja("だまし手", "だまして", source="src-sl-trick-play")],
            "zh": [zh("骗着", "piàn zhāo", "騙著"), zh("欺着", "qī zhāo", "欺著")],
            "ko": [ko("꼼수", source="src-sl-trick-play")],
        },
        ["src-sl-trick-play", "src-sl-hamete", ZH],
        note="Hamete is a narrower kind of trick play (see that entry). " + JUDGED,
        uncertain=["The Trick Play page also lists ハメ手 as Japanese; it is placed under hamete instead, following the Hamete page's distinction."],
    ),
    entry(
        "hamete",
        "A prepared trap, usually a known incorrect variation of a joseki, whose natural-looking answer loses badly and whose refutation takes real skill. Easy tricks that only fool weak players are trick plays, not hamete.",
        {
            "en": en("Hamete", ["Joseki trap"]),
            "ja": [ja("ハメ手", "はめて")],
            "ko": [ko("함정수", "hamjŏngsu", note="Glossed as a joseki trap or trick play."),
                   ko("속임수", "sogimsu", note="Glossed as a joseki trap or trick play.")],
        },
        ["src-sl-hamete", "src-sl-trick-play", JA, KO],
        note="Sources disagree whether hamete applies only to joseki and whether it must be an incorrect move. Learning hamete is recommended as a way to understand joseki.",
        uncertain=["No Chinese term: the Hamete page says 骗着 is the general word for a trick play, not specific to hamete."],
    ),
    entry(
        "close-game",
        "A game whose margin is narrow, so that the last endgame moves and the count decide it.",
        {
            "en": en("Close game"),
            "ja": [ja("細碁", "さいご")],
            "zh": [zh("细棋", "xì qí", "細棋")],
        },
        [JA, ZH],
        note="Japanese also describes such a position as 細かい (komakai, \"fine\").",
    ),
]

skipped = [
    {"word": "opening (joban 序盤, 布局, 序盘, 开局, 초반)", "node": "fuseki"},
    {"word": "endgame (终盘, 官子, 끝내기, shūban 終盤)", "node": "endgame"},
    {"word": "sequence (tejun 手順, 手顺)", "node": "move-order"},
    {"word": "capture / removing stones (取る, 抜き, 吃, 提, 提子)", "node": "capture"},
    {"word": "proper move / correct move (本手, 正着)", "node": "honte"},
    {"word": "tesuji (手筋)", "node": "tesuji"},
    {"word": "last move / last play (tedomari 手止まり, 收后)", "node": "endgame-order"},
    {"word": "exchange in the sense of a trade (furikawari)", "node": "furikawari"},
    {"word": "forcing move (kikashi, 先手利)", "node": "kikashi"},
    {"word": "overplay (無理, 过分, 무리)", "node": "overplay"},
    {"word": "probe (试应手, 様子見)", "node": "yosu-miru"},
]

uncertain = [
    "Pass, resign / resignation, prisoners, win by resignation (中押し, 불계승), jigo and no result are left to the rules and etiquette slices, which fetched the Pass, Resignation, Prisoners, Nakaoshi and Touryou pages; this slice has no entries for them to avoid duplicates.",
    "Teaching game (指導碁, 指导棋) and quick game (早碁, 快棋) are left to the ranks/competition slice, which fetched the TeachingGame and Hayago pages. Handicap and even game are left to the rules slice.",
    "Post-game review with the opponent (感想戦) is left to the etiquette slice (Kansousen page).",
    "Not found on any term page, so no entries: move number, first move, best move as a term, opening books, pro games, SGF, a separate word for trap (陷阱 is marked not specific to Go).",
    "Sensei's Library blocked further requests partway through (rate limit), so many entries rest only on the three term pages rather than their own pages.",
]

out = {"slice": "1b-vocab-play", "sources": sources, "entries": entries, "skipped": skipped, "uncertain": uncertain}
with open("/tmp/opencode/phase1/1b-vocab-play.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(len(entries))
