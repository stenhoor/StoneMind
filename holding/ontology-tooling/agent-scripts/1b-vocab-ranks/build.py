import json

SL = "https://senseis.xmp.net/?"
src_pages = {
    "src-sl-rank": ("Rank", "Rank"),
    "src-sl-kyu": ("Kyu", "Kyu"),
    "src-sl-dan": ("Dan", "Dan"),
    "src-sl-double-digit-kyu": ("Double digit kyu", "DoubleDigitKyu"),
    "src-sl-single-digit-kyu": ("Single digit kyu", "SingleDigitKyu"),
    "src-sl-amateur": ("Amateur", "Amateur"),
    "src-sl-professional": ("Professional", "Professional"),
    "src-sl-insei": ("Insei", "Insei"),
    "src-sl-rating": ("Rating", "Rating"),
    "src-sl-rating-systems": ("Rating Systems", "RatingSystems"),
    "src-sl-elo-rating": ("Elo Rating", "EloRating"),
    "src-sl-handicap": ("Handicap", "Handicap"),
    "src-sl-byo-yomi": ("Byo-Yomi", "ByoYomi"),
    "src-sl-absolute-timing": ("Absolute Timing", "AbsoluteTiming"),
    "src-sl-canadian-timing": ("Canadian Timing", "CanadianTiming"),
    "src-sl-fischer-timing": ("Fischer Timing", "FischerTiming"),
    "src-sl-overtime": ("Overtime", "Overtime"),
    "src-sl-japanese-overtime": ("Japanese Overtime", "JapaneseOvertime"),
    "src-sl-time-systems": ("Time Systems", "TimeSystems"),
    "src-sl-loss-on-time": ("Loss on time", "LossOnTime"),
    "src-sl-hayago": ("hayago", "Hayago"),
    "src-sl-tournaments": ("Tournaments", "Tournaments"),
    "src-sl-title-match": ("Title Match", "TitleMatch"),
    "src-sl-league": ("League", "League"),
    "src-sl-round-robin": ("Round Robin", "RoundRobin"),
    "src-sl-single-knockout": ("Single Knockout Tournament Format", "SingleKnockoutTournamentFormat"),
    "src-sl-mcmahon-pairing": ("McMahon Pairing", "McMahonPairing"),
    "src-sl-teaching-game": ("Teaching Game", "TeachingGame"),
    "src-sl-club": ("Club", "Club"),
}
sources = [{"id": k, "kind": "web", "title": "Sensei's Library: " + t, "url": SL + p} for k, (t, p) in src_pages.items()]

JA = "src-sl-japanese-go-terms"
ZH = "src-sl-chinese-go-terms"
KO = "src-sl-korean-go-terms"


def ja(w, r, src=JA, note=None):
    d = {"written": w, "reading": r}
    if note:
        d["usageNote"] = note
    d["termSource"] = src
    return d


def zh(hans, pinyin, hant=None, src=ZH, note=None):
    d = {"hans": hans}
    if hant:
        d["hant"] = hant
    d["pinyin"] = pinyin
    if note:
        d["usageNote"] = note
    d["termSource"] = src
    return d


def ko(w, mr=None, src=KO, note=None):
    d = {"written": w}
    if mr:
        d["mr"] = mr
    if note:
        d["usageNote"] = note
    d["termSource"] = src
    return d


def E(id, topic, definition, en, sources, ja_=None, zh_=None, ko_=None, note=None, uncertain=None):
    terms = {"en": en}
    if ja_:
        terms["ja"] = ja_
    if zh_:
        terms["zh"] = zh_
    if ko_:
        terms["ko"] = ko_
    e = {"id": id, "topic": topic, "definition": definition}
    if note:
        e["note"] = note
    e["terms"] = terms
    e["sources"] = sources
    e["uncertain"] = uncertain or []
    return e


entries = [
    # ---------------- ranks ----------------
    E("rank", "ranks",
      "A player's level of playing strength on the shared kyu and dan ladder, given by a club, a national association, a Go server or a rating program. "
      "Kyu numbers fall as a player improves, down to 1 kyu; the next step is 1 dan, and dan numbers then rise.",
      {"preferred": "Rank", "alt": ["Ranking", "Grade"]},
      ["src-sl-rank", "src-sl-kyu", "src-sl-dan"],
      ja_=[ja("段級位", "だんきゅうい", note="Dan and kyu ranks taken together.")],
      note="A rank is a coarse step; a rating is a finer number that may be used to set it. Rank scales differ between countries and servers, so the same rank name can mean different strengths.",
      uncertain=["No single-word Chinese or Korean term for 'rank' in general was found on the cited pages."]),
    E("kyu", "ranks",
      "A student grade below the dan ranks. Newcomers start at around 30 kyu (sometimes 20 kyu) and count down towards 1 kyu as they get stronger.",
      {"preferred": "Kyu", "alt": ["Kyu rank", {"written": "Gup", "sense": "Korean loan form"}]},
      ["src-sl-kyu", "src-sl-rank"],
      ja_=[ja("級", "きゅう")],
      zh_=[zh("级", "jí", hant="級")],
      ko_=[ko("급", mr="kŭp")],
      note="The numbers run in the opposite direction to dan numbers: a 5 kyu is weaker than a 2 kyu.",
      uncertain=["The Rank page spells the Korean loan 'gup' while the Korean terms page gives Revised Romanization 'geup'; the alt keeps the English-literature form."]),
    E("dan", "ranks",
      "A master grade above 1 kyu, used for stronger amateurs and for professionals. Dan numbers rise as strength grows; amateur and professional dan scales are separate.",
      {"preferred": "Dan", "alt": ["Dan rank"]},
      ["src-sl-dan", "src-sl-rank"],
      ja_=[ja("段", "だん")],
      zh_=[zh("段", "duàn")],
      ko_=[ko("단", mr="tan", src="src-sl-dan", note="From the Dan page; the Korean terms page has no entry for dan.")],
      note="The kyu and dan grades follow the same pattern as belts in Japanese martial arts."),
    E("shodan", "ranks",
      "The first dan rank, the step after 1 kyu. For amateurs it is the traditional mark of a solid, expert-level player.",
      {"preferred": "Shodan", "alt": ["1 dan", "First dan"]},
      ["src-sl-dan", "src-sl-kyu"],
      ja_=[ja("初段", "しょだん"), ja("一段", "いちだん", src="src-sl-dan", note="Possible but rarely used; Japanese prefers 初段.")],
      zh_=[zh("初段", "chū duàn"), zh("一段", "yī duàn", src="src-sl-dan")],
      uncertain=["No Korean term for shodan found on the cited pages."]),
    E("amateur-dan", "ranks",
      "A dan rank held by a non-professional, usually from 1 dan to 7 dan. Each amateur dan step counts as about one handicap stone.",
      {"preferred": "Amateur dan", "alt": ["1d", "Amateur dan rank"]},
      ["src-sl-dan", "src-sl-rank"],
      note="Amateur dan ranks may come from a club, a rating system, a teacher or an association diploma. Standards differ between countries and servers, sometimes by two stones or more, and server ratings may show 8 dan or higher.",
      uncertain=["No Japanese, Chinese or Korean term for 'amateur dan' as a phrase was found on the cited pages."]),
    E("professional-dan", "ranks",
      "A rank awarded by a professional Go association, running from 1 dan (entry level) to 9 dan. The steps are much finer than amateur ones: roughly a third or a quarter of a handicap stone each.",
      {"preferred": "Professional dan", "alt": ["1p", "Pro dan"]},
      ["src-sl-dan", "src-sl-professional"],
      note="Professionals are not demoted, so a professional dan reflects past results more than current strength. Rules for promotion differ by country.",
      uncertain=["No Japanese, Chinese or Korean term for 'professional dan' as a phrase was found on the cited pages."]),
    E("nine-dan", "ranks",
      "The highest professional rank. Amateur scales usually stop well below it.",
      {"preferred": "9 dan", "alt": ["9p", "Nine dan"]},
      ["src-sl-dan", "src-sl-professional"],
      ja_=[ja("九段", "くだん", src="src-sl-dan")],
      zh_=[zh("九段", "jiǔ duàn", src="src-sl-dan")],
      note="Before modern ranks, Meijin was treated as the equivalent of 9 dan professional and only one player held it at a time. 10 dan (十段, Jūdan) is a title, not a rank.",
      uncertain=["The Dan page prints the pinyin as 'jǐuduàn'; the standard tone placement 'jiǔ duàn' is used here."]),
    E("high-dan", "ranks",
      "The upper dan ranks. For professionals this means 5 dan or above; for amateurs it usually means 4 dan or above.",
      {"preferred": "High dan"},
      ["src-sl-dan", JA],
      ja_=[ja("高段", "こうだん")],
      uncertain=["Definition rests mainly on the Japanese terms page gloss; the boundary for amateurs is described there as 'usually'."]),
    E("low-dan", "ranks",
      "The lower dan ranks. For professionals this means 4 dan or below; for amateurs it usually means 3 dan or below.",
      {"preferred": "Low dan"},
      ["src-sl-dan", JA],
      ja_=[ja("低段", "ていだん")],
      uncertain=["Definition rests mainly on the Japanese terms page gloss."]),
    E("double-digit-kyu", "ranks",
      "A player ranked 10 kyu or weaker. Often abbreviated DDK.",
      {"preferred": "Double-digit kyu", "alt": ["DDK"]},
      ["src-sl-double-digit-kyu"],
      note="Players at 20 kyu or weaker are often called beginners instead; OGS calls them TPK (twenty-plus kyu)."),
    E("single-digit-kyu", "ranks",
      "A player ranked from 9 kyu to 1 kyu. Often abbreviated SDK.",
      {"preferred": "Single-digit kyu", "alt": ["SDK"]},
      ["src-sl-single-digit-kyu"],
      note="'High' and 'low' single-digit kyu are ambiguous: most players mean strength (1 kyu is high), but some mean the number (9 kyu is high)."),
    E("beginner", "ranks",
      "A player who has recently learned the game, usually ranked around 20 kyu or weaker. New players are placed at roughly 30 to 20 kyu.",
      {"preferred": "Beginner"},
      ["src-sl-double-digit-kyu", "src-sl-rank", "src-sl-kyu"],
      ko_=[ko("초급", note="'Beginner's level', as a level label in Korean Go books.")],
      uncertain=["The Chinese terms page lists 初级 for beginner level but marks it as not specific to Go, so it is left out.",
                 "Korean 초급 comes from the page's 'Korean for Reading' list, not its main term list."]),
    E("rank-diploma", "ranks",
      "An official certificate of a dan rank, issued by a Go association, often on a professional's recommendation.",
      {"preferred": "Rank diploma", "alt": ["Dan diploma", "Rank certificate"]},
      ["src-sl-dan", "src-sl-professional"],
      ja_=[ja("免状", "めんじょう")],
      zh_=[zh("证书", "zhèng shū", hant="證書", note="General word for a certificate; the Chinese terms page also lists it in the sense of a dan diploma.")],
      note="In Japan diploma fees went partly to the recommending professional, which the Professional page names as a cause of amateur rank inflation.",
      uncertain=["The Chinese terms page lists 证书 twice: once glossed as a dan certificate (unmarked) and once as 'certificate' marked not specific to Go."]),
    E("dan-promotion", "ranks",
      "Moving up to a higher dan rank. Professionals are promoted under their association's rules, for example by winning games or titles.",
      {"preferred": "Dan promotion", "alt": ["Promotion"]},
      ["src-sl-dan", JA],
      ja_=[ja("昇段", "しょうだん")],
      note="Do not confuse 昇段 (shōdan, promotion) with 初段 (shodan, first dan); they sound alike in romaji."),
    E("rating", "ranks",
      "A number calculated from a player's past results that measures playing strength more finely than a rank. Many rank systems are set from a rating.",
      {"preferred": "Rating"},
      ["src-sl-rating", "src-sl-rating-systems", "src-sl-dan"],
      ja_=[ja("レーティング", "れーてぃんぐ", src="src-sl-rating")],
      zh_=[zh("等级", "děng jí", hant="等級", src="src-sl-rating")],
      note="Systems in use for Go include Elo-based ones (the European GoR, Go servers), Glicko and Whole History Rating; each maps its numbers to ranks in its own way.",
      uncertain=["The Rating page prints the pinyin with a breve ('dĕng'); the third-tone mark 'děng' is used here. The traditional form 等級 is not printed on the page."]),
    E("elo-rating", "ranks",
      "A rating system, first made for chess, in which the expected result of a game depends only on the difference between two players' ratings. Go federations and servers use modified versions and convert the numbers to kyu and dan ranks.",
      {"preferred": "Elo rating", "alt": ["Elo"]},
      ["src-sl-elo-rating", "src-sl-rating"],
      note="Written 'Elo' (a person's name), not 'ELO'. The European GoR version aims at 100 points per handicap stone; Go servers often account for the traditional handicap not being linear."),
    E("stones-stronger", "ranks",
      "Strength gap expressed as handicap stones: one amateur rank step counts as one stone, so a player 'four stones stronger' gives four handicap stones for an even contest.",
      {"preferred": "Stones stronger", "alt": ["Stone difference", "Rank difference"]},
      ["src-sl-dan", "src-sl-handicap"],
      note="The one-stone-per-rank rule holds for amateur ranks on 19x19. Professional dan steps are much smaller, and some rating systems treat a two-stone handicap as worth less than two ranks.",
      uncertain=["Handling of the handicap practice itself is left to the handicap entries; this entry covers only the rank-gap idea."]),
    E("stronger-player", "ranks",
      "In a game between unequal players, the one of higher rank, who usually takes White and gives the handicap.",
      {"preferred": "Stronger player", "alt": ["Uwate"]},
      ["src-sl-handicap", JA],
      ja_=[ja("上手", "うわて", note="Read uwate in this sense; read jōzu, the same characters name an old rank equal to 7 dan.")],
      uncertain=["Definition rests mainly on the Japanese terms page gloss 'stronger player in handicap game'."]),
    E("weaker-player", "ranks",
      "In a game between unequal players, the one of lower rank, who usually takes Black and receives the handicap.",
      {"preferred": "Weaker player", "alt": ["Shitate"]},
      ["src-sl-handicap", JA],
      ja_=[ja("下手", "したて")],
      uncertain=["Definition rests mainly on the Japanese terms page gloss 'weaker player in a handicap game'."]),
    E("professional", "ranks",
      "A Go player who holds a professional diploma from one of the professional Go associations, such as those of Japan, Korea, China, Taiwan, North America or Europe. In Go the word means this status, not earning a living from the game.",
      {"preferred": "Professional", "alt": ["Pro"]},
      ["src-sl-professional", "src-sl-amateur"],
      ja_=[ja("棋士", "きし", note="Go player, especially a professional; the usual word since 1924."), ja("プロ", "ぷろ", src="src-sl-professional")],
      ko_=[ko("바둑기사", src="src-sl-professional"), ko("프로", src="src-sl-professional"),
           ko("기사", mr="kisa", note="Glossed 'Go player' on the Korean terms page.")],
      note="Some amateurs earn their income from teaching or writing about Go and are still amateurs; some former professionals have returned to amateur status.",
      uncertain=["The Professional page gives Chinese 职业 and 专业, but the Chinese terms page marks both as not specific to Go, so they are left out.",
                 "Japanese 専門家 (also on the Professional page) is a general word for 'expert' and is left out."]),
    E("amateur", "ranks",
      "A Go player who does not belong to a professional Go association, whatever their strength or income from the game.",
      {"preferred": "Amateur", "alt": ["Ama", "Am"]},
      ["src-sl-amateur", "src-sl-professional"],
      ja_=[ja("アマ", "あま", src="src-sl-amateur"), ja("素人", "しろうと", src="src-sl-amateur")],
      note="The top amateurs can be as strong as professionals; many failed or former insei play in amateur events, though some Japanese amateur tournaments exclude them.",
      uncertain=["The Amateur page gives Chinese 业余, but the Chinese terms page marks it as not specific to Go, so it is left out. The Amateur page gives no Korean term."]),
    E("insei", "ranks",
      "A student training at a Go association, such as the Nihon Ki-in or Kansai Ki-in, to become a professional. Insei play in their own graded league and may not enter amateur tournaments.",
      {"preferred": "Insei", "alt": ["Pro trainee"]},
      ["src-sl-insei", "src-sl-amateur"],
      ja_=[ja("院生", "いんせい")],
      zh_=[zh("院生", "yuàn shēng")],
      ko_=[ko("연구생", mr="yŏnkusaeng", src="src-sl-insei")],
      note="In everyday Japanese 院生 means a graduate student. In Japan, male insei lose the status at 18 and female insei at 20.",
      uncertain=["The Insei page marks its Revised Romanization of 연구생 with a question mark."]),
    # ---------------- timing ----------------
    E("time-system", "timing",
      "The rule that limits how much thinking time each player has, measured with a clock that runs only on the turn of the player to move. When a player's time runs out under the rule, that player loses.",
      {"preferred": "Time system", "alt": ["Time control", "Time limit"]},
      ["src-sl-time-systems", "src-sl-loss-on-time"],
      note="Common systems for Go are absolute time, main time plus Japanese or Canadian byo-yomi, and Fischer time. Systems are often combined, for example main time followed by overtime."),
    E("main-time", "timing",
      "The basic block of thinking time each player has before any overtime starts.",
      {"preferred": "Main time", "alt": ["Basic time"]},
      ["src-sl-overtime", "src-sl-time-systems", "src-sl-canadian-timing"]),
    E("overtime", "timing",
      "Extra time given after a player's main time is used up, usually in repeating periods, so the player can go on instead of losing at once. The word also names a time system that includes such periods.",
      {"preferred": "Overtime"},
      ["src-sl-overtime", "src-sl-time-systems"],
      note="Usage varies: the British Go Association does not count Japanese byo-yomi as overtime, and under pure Japanese timing a player can be in byo-yomi without being in overtime."),
    E("byo-yomi", "timing",
      "The stage of a game when a player's remaining time is counted out in seconds, often aloud by a timekeeper. In English it also names overtime systems that give a player repeated short periods, as in Japanese or Canadian byo-yomi.",
      {"preferred": "Byo-yomi", "alt": ["Byoyomi", "Second counting"]},
      ["src-sl-byo-yomi", "src-sl-time-systems"],
      ja_=[ja("秒読み", "びょうよみ", note="In Japanese, only the second-counting phase, not a whole time system.")],
      zh_=[zh("读秒", "dú miǎo", hant="讀秒")],
      ko_=[ko("초읽기", mr="ch'oilkki")],
      note="False friend: phrases such as 'Canadian byo-yomi' are English-only usage; in Japanese 秒読み means the counting itself."),
    E("japanese-byo-yomi", "timing",
      "An overtime system with a number of equal periods (for example five periods of 30 seconds). A move made within a period uses none of them; each full period a move takes is lost, and when the last period runs out the player loses.",
      {"preferred": "Japanese byo-yomi", "alt": ["Japanese overtime", "Japanese timing"]},
      ["src-sl-byo-yomi", "src-sl-japanese-overtime", "src-sl-time-systems"],
      note="The names are used loosely: 'Japanese overtime' can mean these periods alone or main time followed by them, and Sensei's Library calls 'Japanese byoyomi' ambiguous.",
      uncertain=["The Sensei's Library page 'Japanese Timing' could not be fetched (HTTP 403); the definition rests on the Byo-Yomi and Japanese Overtime pages."]),
    E("canadian-byo-yomi", "timing",
      "An overtime system in which a player must make a set number of moves (for example 25) within a set period (for example 5 minutes). If they do, a fresh period starts and unused time is lost; if not, they lose on time.",
      {"preferred": "Canadian byo-yomi", "alt": ["Canadian overtime", "Canadian timing"]},
      ["src-sl-canadian-timing", "src-sl-time-systems"],
      note="Common in amateur tournaments and on Go servers, usually after a main time."),
    E("absolute-time", "timing",
      "A time system with one fixed amount of time per player for the whole game and no overtime. When it runs out, the player loses.",
      {"preferred": "Absolute time", "alt": ["Sudden death", "Absolute timing"]},
      ["src-sl-absolute-timing", "src-sl-time-systems"],
      note="It needs only a simple clock and caps the game's length, but it can tempt a losing player to play on to run the opponent out of time."),
    E("fischer-time", "timing",
      "A time system in which each player starts with a main time and a fixed extra amount (for example 30 seconds) is added with every move. Unused time builds up, and there are no periods.",
      {"preferred": "Fischer time", "alt": ["Fischer timing", "Increment"]},
      ["src-sl-fischer-timing", "src-sl-time-systems"],
      note="Named after Bobby Fischer. Sources differ on whether the increment is added before or after each move. The European Go Federation has allowed it in rated tournaments since 2010."),
    E("loss-on-time", "timing",
      "Losing a game because the time allowed by the time system runs out before the player completes a move.",
      {"preferred": "Loss on time", "alt": ["Losing on time", "Time loss"]},
      ["src-sl-loss-on-time", "src-sl-time-systems"],
      zh_=[zh("超时负", "chāo shí fù", hant="超時負"), zh("超时", "chāo shí", hant="超時", note="Short form; literally 'over time'.")],
      note="Without a timekeeper, a move counts as complete when the player presses the clock.",
      uncertain=["The Chinese terms page prints the traditional form only for 超时 (超時); 超時負 is the matching traditional form.",
                 "No Japanese or Korean term found; Korean 반칙 (illegal play) covers exceeding time only among other fouls."]),
    E("timekeeper", "timing",
      "An official who watches the time in an important game and counts out the seconds when a player is in byo-yomi.",
      {"preferred": "Timekeeper"},
      ["src-sl-byo-yomi", JA],
      ja_=[ja("秒読み係", "びょうよみがかり")],
      note="In Japanese professional games the timekeeper counts the seconds used upwards, where Western clocks count down."),
    E("quick-game", "timing",
      "A game played with short thinking times, typically in byo-yomi or overtime. In Japan the word has been used for televised games.",
      {"preferred": "Quick game", "alt": ["Hayago", "Fast game"]},
      ["src-sl-hayago"],
      ja_=[ja("早碁", "はやご")],
      note="What counts as quick has changed: the first 'hayago' tournament (1954) gave four hours each, against about ten hours in other events then. 'Blitz' means a still faster game."),
    # ---------------- competition ----------------
    E("tournament", "competition",
      "A Go competition, lasting one day or more, between more than two players. Professional and amateur tournaments are usually separate, though some admit both.",
      {"preferred": "Tournament", "alt": ["Competition"]},
      ["src-sl-tournaments", "src-sl-amateur"],
      ja_=[ja("棋戦", "きせん")],
      uncertain=["The Tournaments page gives Chinese 比赛, but the Chinese terms page marks it as not specific to Go, so it is left out."]),
    E("title-match", "competition",
      "The deciding game or series of games of a professional title, usually between the current holder and a challenger.",
      {"preferred": "Title match"},
      ["src-sl-title-match", "src-sl-league"],
      note="Professional titles such as Meijin, Honinbo and Kisei are names of tournaments; the winner holds the title until the next match."),
    E("multi-game-match", "competition",
      "A match decided over a fixed series of games between the same two players, such as a best-of-three or a ten-game match.",
      {"preferred": "Multi-game match", "alt": ["Bango"]},
      ["src-sl-title-match", JA],
      ja_=[ja("番碁", "ばんご")],
      note="Japanese counts the games with the suffix 番 (-ban): 十番碁 (jūbango) is a ten-game match. The Japanese word also has an older sense of a betting game.",
      uncertain=["Definition rests mainly on the Japanese terms page gloss."]),
    E("league", "competition",
      "A group of players or teams in which each plays the others, used in professional Go to pick the challenger for a title. Teams can also play in leagues.",
      {"preferred": "League"},
      ["src-sl-league", "src-sl-round-robin"],
      ja_=[ja("リーグ", "りーぐ")],
      note="Most leagues are round robins, but some use Swiss-style pairing. In a round robin a player must do well with both colours."),
    E("round-robin", "competition",
      "A tournament format in which every player plays every other player, usually once. In a double round robin each pair plays twice, once with each colour.",
      {"preferred": "Round robin", "alt": ["All-play-all"]},
      ["src-sl-round-robin"],
      ja_=[ja("総当たり", "そうあたり", src="src-sl-round-robin")],
      zh_=[zh("循环赛", "xún huán sài", hant="循環賽", src="src-sl-round-robin")],
      note="The number of games grows fast with the field, so round robins suit small groups such as title leagues.",
      uncertain=["The Round Robin page prints the Chinese characters without pinyin; the pinyin is supplied from the same characters elsewhere on the Chinese terms page (循环 xún huán, 比赛 bǐ sài)."]),
    E("knockout-tournament", "competition",
      "A tournament format in which the loser of each game leaves and the winners go on to the next round, until one player remains.",
      {"preferred": "Knockout tournament", "alt": ["Single elimination", "Single knockout"]},
      ["src-sl-single-knockout"],
      note="It finds a winner but does not rank the other players well, and the strongest player is less likely to win than in other formats."),
    E("mcmahon-pairing", "competition",
      "A pairing method for tournaments in which players start with a score based on their strength, then in each round meet players with the same score. Wins add a point.",
      {"preferred": "McMahon pairing", "alt": ["McMahon system"]},
      ["src-sl-mcmahon-pairing"],
      note="It is a variant of Swiss pairing that avoids very uneven early pairings, and is the usual system for amateur tournaments in Europe and America."),
    E("preliminary-tournament", "competition",
      "An earlier stage of a tournament whose winners go on to the main stage.",
      {"preferred": "Preliminary tournament", "alt": ["Preliminaries", "Qualifier"]},
      ["src-sl-amateur", JA],
      ja_=[ja("予選", "よせん")],
      note="Some professional tournaments let amateurs qualify through preliminary stages."),
    E("final-stage", "competition",
      "The main stage of a tournament, for the players who came through the preliminaries or were seeded.",
      {"preferred": "Final stage", "alt": ["Main tournament"]},
      [JA],
      ja_=[ja("本戦", "ほんせん"), ja("本選", "ほんせん", note="Used for the professional selection tournament.")],
      uncertain=["Definition rests mainly on the Japanese terms page gloss 'final stage of tournament'.",
                 "The kana reading ほんせん for 本選 is assumed from the romaji given for 本戦."]),
    E("teaching-game", "competition",
      "A game in which a stronger player, often a teacher, plays to instruct a weaker one, for example by setting up instructive positions, giving hints or allowing take-backs. It may be played with full, reduced or no handicap.",
      {"preferred": "Teaching game", "alt": ["Shidō-go"]},
      ["src-sl-teaching-game"],
      ja_=[ja("指導碁", "しどうご", src="src-sl-teaching-game"), ja("稽古碁", "けいこご", src="src-sl-teaching-game", note="Older word.")],
      zh_=[zh("指导棋", "zhǐ dǎo qí", hant="指導棋")],
      ko_=[ko("지도국", src="src-sl-teaching-game")],
      note="Professionals often earn part of their income from teaching games.",
      uncertain=["Topic 'competition' is a loose fit; a teaching game is a game format rather than a contest."]),
    E("simultaneous-game", "competition",
      "An event in which one player, usually a teacher or professional, plays several opponents at once on separate boards.",
      {"preferred": "Simultaneous game", "alt": ["Simul", "Simultaneous Go"]},
      ["src-sl-teaching-game", JA],
      ja_=[ja("多面打ち", "ためんうち")],
      note="Club teaching games with a professional are often played this way, three or four boards at a time.",
      uncertain=["The Sensei's Library pages on simultaneous play could not be fetched (HTTP 403 or missing); the definition rests on the Japanese terms page gloss and the Teaching Game page."]),
    E("go-club", "competition",
      "A place or group where Go players meet to play, in person or on a Go server.",
      {"preferred": "Go club", "alt": ["Club"]},
      ["src-sl-club"],
      ja_=[ja("碁会所", "ごかいしょ", note="A Go club with its own permanent premises, often run as a business.")],
      uncertain=["The Club page gives Chinese 俱乐部, but the Chinese terms page marks it as not specific to Go, so it is left out."]),
]

ids = [e["id"] for e in entries]
assert len(ids) == len(set(ids))
onto = json.load(open('/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/ontology.json'))
taken = {n['id'] for n in onto['nodes']} | {t['id'] for t in onto['terms']} | {s['id'] for s in onto['sources']}
clash = [i for i in ids if i in taken]
assert not clash, clash
srcurls = {s['id']: s.get('url') for s in onto['sources']}
for s in sources:
    assert s['id'] not in srcurls, s['id']
used = {x for e in entries for x in e['sources']} | {t['termSource'] for e in entries for l in ('ja', 'zh', 'ko') for t in e['terms'].get(l, [])}
known = {s['id'] for s in sources} | {JA, ZH, KO}
assert used <= known, used - known
sources = [s for s in sources if s['id'] in used]

out = {
    "slice": "1b-vocab-ranks",
    "sources": sources,
    "entries": entries,
    "skipped": [
        {"word": "timing (as a strategic idea)", "node": "timing"},
    ],
    "uncertain": [
        "Sensei's Library returned HTTP 403 for later requests (JapaneseTiming, ProfessionalRank, GlickoRating, Strength, Blitz, SimultaneousGo, Title); these pages were not read or cited.",
        "Japanese kana readings are converted from the romaji on the Japanese terms page, which prints no kana.",
        "Chinese terms marked with * (not specific to Go) on the Chinese terms page were left out even when a word's own page lists them (业余, 职业, 专业, 比赛, 俱乐部, 初级, 棋钟).",
        "Left out as not attested or outside this slice: game clock (object; ja 対局時計, zh 棋钟/钟 marked not Go-specific), Glicko (page not fetched), Go associations (only proper names such as Nihon Ki-in, Hanguk Kiwon; no general word like 棋院 on the term pages), Swiss pairing (only mentioned in passing), handicap itself (other slice).",
        "Possible extra entries from the term pages not written up: 争碁 / zh 争棋 (official challenge match; glossed only, no page read), 入段 (nyūdan, becoming shodan or a pro), 十番碁 (ten-game match; zh 十番棋), 時間つなぎ (sente move to gain thinking time), 指運 (luck in time scrambles), 長考 (zh cháng kǎo, long think), インストラクター/指導員 (instructor).",
    ],
}
json.dump(out, open('/tmp/opencode/phase1/1b-vocab-ranks.json', 'w'), ensure_ascii=False, indent=1)
print(len(entries), "entries", len(sources), "sources")
