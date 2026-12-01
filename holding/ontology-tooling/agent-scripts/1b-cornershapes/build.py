import json
SL = "https://senseis.xmp.net/?"
def sl(id, title, page): return {"id": id, "kind": "web", "title": f"Sensei's Library: {title}", "url": SL + page}
def davies(ch, title):
    return {"id": f"src-davies-life-and-death-ch{ch}", "kind": "book", "title": "Davies, Life and Death (Elementary Go Series)",
            "locator": f"chapter {ch.replace('-', ' and ')} ('{title}'), per the Sensei's Library table of contents (Life And Death - the book)"}
sources = [
    sl("src-sl-japanese-go-terms", "Japanese Go Terms", "JapaneseGoTerms"),
    sl("src-sl-chinese-go-terms", "Chinese Go Terms", "ChineseGoTerms"),
    sl("src-sl-bent-four-in-the-corner", "Bent four in the corner", "BentFourInTheCorner"),
    sl("src-sl-bent-four-in-the-corner-is-dead", "Bent four in the corner is dead", "BentFourInTheCornerIsDead"),
    {"id": "src-katago-rules", "kind": "web", "title": "KataGo's Supported Go Rules (Version 3)", "url": "https://lightvector.github.io/KataGo/rules.html"},
    sl("src-sl-six-die-but-eight-live", "Six die but eight live", "SixDieEightLive"),
    sl("src-sl-four-die-but-six-live", "Four die but six live", "FourDieButSixLive"),
    sl("src-sl-notcher", "Notcher", "Notchers"),
    sl("src-sl-common-corner-shapes", "Common Corner Shapes", "CommonCornerShapes"),
    sl("src-sl-l-group", "L-group", "LGroup"),
    sl("src-sl-l1-group", "L+1 group", "L1Group"),
    sl("src-sl-l2-group", "L+2 group", "L2Group"),
    sl("src-sl-long-l-group", "Long L group", "LongLGroup"),
    sl("src-sl-j-group", "J group", "JGroup"),
    sl("src-sl-j1-group", "J+1 group", "J1Group"),
    sl("src-sl-tripod-group", "Tripod Group", "TripodGroup"),
    sl("src-sl-tripod-group-with-extra-leg", "Tripod Group with Extra Leg", "TripodGroupWithExtraLeg"),
    sl("src-sl-carpenters-square", "Carpenter's Square", "CarpentersSquare"),
    sl("src-sl-weak-carpenters-square", "Weak Carpenter's Square", "WeakCarpentersSquare"),
    sl("src-sl-comb-formation", "Comb Formation", "CombFormation"),
    sl("src-sl-comb-formation-is-alive", "The comb formation is alive", "TheCombFormationIsAlive"),
    sl("src-sl-door-group", "Door group", "DoorGroup"),
    sl("src-sl-two-headed-dragon", "Two-Headed Dragon", "TwoHeadedDragon"),
    sl("src-sl-life-and-death-the-book", "Life And Death - the book", "LifeAndDeathTheBook"),
    davies("2", "Six Die, Eight Live"),
    davies("11", "The Door Group is Dead"),
    davies("16", "Bent Four in the Corner"),
    davies("20-23", "The L-Group; The First L+1 Group; The Second L+1 Group; The L+2 Group"),
    davies("24", "The Tripod Group"),
    davies("25", "The J Groups"),
    davies("27", "The Long L Group"),
    davies("29-30", "The Carpenter's Square; The Weak Carpenter's Square"),
]
for s in sources:
    if s["id"] == "src-davies-life-and-death-ch20-23":
        s["locator"] = "chapters 20 to 23 ('The L-Group', 'The First L+1 Group', 'The Second L+1 Group', 'The L+2 Group'), per the Sensei's Library table of contents (Life And Death - the book)"
    if s["id"] == "src-davies-life-and-death-ch29-30":
        s["locator"] = "chapters 29 and 30 ('The Carpenter's Square', 'The Weak Carpenter's Square'), per the Sensei's Library table of contents (Life And Death - the book) and the Carpenter's Square page"

def ex(to, w): return {"type": "EXERCISES", "to": to, "weight": w}
STD = [ex("corner-special-properties", 0.7), ex("eye-space", 0.5), ex("life-and-death", 0.4)]
SIDE = [ex("eye-space", 0.5), ex("life-and-death", 0.4)]
DET = "Match the group's stones and enclosed area against the canonical form under rotation and reflection; the status then needs the surroundings checked (outside liberties, hane or descents at the edge, stones already inside, and any way to escape or connect out)."

nodes = []

nodes.append({
  "id": "bent-four-in-corner", "kind": "Pattern",
  "definition": "A corner eye space of four points bent at a right angle with the bend on the 1-1 point; the name is also used for any surrounded group whose eye space the attacker can reduce to that shape whenever they choose. As a position the shape is unsettled: the defender lives by taking the vital point, while an attacker who moves first gets a ko if the defender has no more than one outside liberty, and the defender lives by oshitsubushi with two or more. A group that can be reduced to it is usually dead, because the attacker can wait, fill the outside liberties, remove the defender's ko threats and only then start the ko, unless the defender has unremovable ko threats.",
  "band": "12k-5k", "detectability": "high",
  "detectionNote": "The shape is fixed and easy to match in the corner under reflection; whether a larger eye space reduces to it, and what that means, needs the outside liberties, unremovable ko threats and the rule set checked.",
  "rulesNote": "Japanese rules treat a group that can be reduced to bent four in the corner as dead and remove it without the ko being played: the 1949 rules said so outright, and the current rules reach the same result because in the end-of-game confirmation only a pass allows a ko to be retaken, which assumes the defender has no unremovable ko threats. Sensei's Library notes that this does not apply when the surrounding group is not itself alive with two eyes. Under Chinese rules and other rule sets that settle life and death by actual play (area scoring or pass stones), the ko must be played; removing ko threats first costs nothing, so the group is still usually dead, but unremovable ko threats and the superko rule can change the result. KataGo settles every position by play; under its nearly-Japanese rules bent four in the corner dies regardless of ko threats elsewhere on the board.",
  "commonMisunderstandings": [
    "Reading the saying 'bent four in the corner is dead' as being about a group whose eye space already has the bent-four shape. Sensei's Library says it refers to groups that can be reduced to the shape; some bent fours that sit in the corner are not this pattern at all, because two points are miai for life."
  ],
  "attributes": {"region": "corner", "eyeSpacePoints": 4},
  "sources": ["src-sl-bent-four-in-the-corner", "src-sl-bent-four-in-the-corner-is-dead", "src-katago-rules", "src-davies-life-and-death-ch16", "src-sl-chinese-go-terms"],
  "relations": [ex("corner-special-properties", 0.8), ex("ko", 0.6), ex("eye-space", 0.5), ex("life-and-death", 0.4)],
  "terms": {
    "en": {"preferred": "Bent four in the corner"},
    "ja": [{"written": "隅の曲り四目", "reading": "すみ の まがり よんもく", "preferred": True, "termSource": "src-sl-bent-four-in-the-corner"}],
    "zh": [{"hans": "盘角曲四", "hant": "盤角曲四", "pinyin": "pán jiǎo qū sì", "preferred": True}],
    "ko": [{"written": "귀곡사", "preferred": True, "termSource": "src-sl-bent-four-in-the-corner"}]
  },
  "uncertain": [
    "The Japanese and Korean names come from the header of the Sensei's Library shape page, not from the term pages. The Japanese Go Terms page lists マガリ四目 and 曲四 only for the bent four shape in general, so they are not added here.",
    "The shape page gives the pinyin as 'pán jiǎo qǔ sì' (third tone on qu); the Chinese Go Terms page gives 'pán jiǎo qū sì'. The term page form is used.",
    "The brief names AGA rules; the fetched pages do not name AGA for this ruling (one comment says the problem does not arise on a server using AGA rules), so the rules note names only Chinese rules and play-out rule sets in general.",
    "Weight 0.4 to life-and-death added for consistency with the other corner shapes; the task listed only the three other EXERCISES links for this node."
  ]
})

nodes.append({
  "id": "second-line-group", "kind": "Pattern",
  "definition": "A group with no eyes yet that consists of a solid row of connected stones on the second line, firmly enclosed on the side. Sensei's Library states the rule of thumb 'six die, eight live': six stones in a row die even if their owner moves first, seven live or die according to who moves first, and eight live even if the opponent moves first. The number of outside liberties does not matter while the row is firmly enclosed, but a nearby friendly stone that lets the row threaten to escape along the edge can change the result.",
  "band": "20k-12k", "detectability": "high",
  "detectionNote": "Find a connected row of one colour on the second line with the opponent holding the third line above it, and count its stones; the status also needs the ends checked for escape threats.",
  "attributes": {"region": "side", "line": 2, "deadLength": 6, "unsettledLength": 7, "aliveLength": 8},
  "sources": ["src-sl-six-die-but-eight-live", "src-davies-life-and-death-ch2", "src-sl-four-die-but-six-live", "src-sl-japanese-go-terms"],
  "relations": SIDE,
  "terms": {
    "en": {"preferred": "Second-line group", "alt": ["Six die, eight live", "Six die but eight live"]},
    "ja": [
      {"written": "六死八活", "reading": "ろくし はっかつ", "preferred": True, "usageNote": "Names the rule of thumb for second-line groups ('six die, eight live') rather than the group itself."},
      {"written": "六死八生", "reading": "ろくし はっしょう", "usageNote": "Variant of 六死八活."}
    ]
  },
  "uncertain": [
    "The only source fetched counts stones in the row (Sensei's Library); the brief says other sources count points or state who moves first differently. I found no source that counts differently, so the definition follows Sensei's Library only.",
    "The English preferred name 'Second-line group' is not used as a title on the pages fetched, which name the topic by the proverb ('Six die but eight live'; Davies chapter 2 'Six Die, Eight Live').",
    "The Japanese terms name the proverb or rule, not a shape (the Japanese Go Terms page glosses them as 'a life-and-death rule on the second line'). Kept because the task named them and they are the usual tags; drop them if proverbs should not name nodes.",
    "No Chinese or Korean term found (the shape page lists none, and the term pages have no entry).",
    "This is a side shape: the EXERCISES link to corner-special-properties suggested in the task is left out. Sensei's Library treats the corner separately: in the corner on the second line, four die and six live (Four die but six live page)."
  ]
})

nodes.append({
  "id": "third-line-group", "kind": "Pattern",
  "definition": "A group with no eyes yet that consists of a solid row of connected stones on the third line, enclosed on the side. Sensei's Library states the rule of thumb 'four die, six live': four stones in a row die, five live or die according to who moves first, and six live; the same counts are given for a row on the second line in the corner. The results assume nothing else nearby helps either side: with a double hane on one side already in sente, four stones can fight a ko.",
  "band": "15k-10k", "detectability": "high",
  "detectionNote": "Find a connected row of one colour on the third line (or on the second line in a corner) enclosed by the opponent, and count its stones; the status also needs the ends and any hane at the edge checked.",
  "attributes": {"region": "side", "line": 3, "deadLength": 4, "unsettledLength": 5, "aliveLength": 6},
  "sources": ["src-sl-four-die-but-six-live", "src-sl-japanese-go-terms", "src-sl-notcher"],
  "relations": SIDE,
  "terms": {
    "en": {"preferred": "Third-line group", "alt": ["Four die, six live", "Four die but six live"]},
    "ja": [
      {"written": "四死六活", "reading": "よんし ろっかつ", "preferred": True, "usageNote": "Names the rule of thumb ('four die, six live'), which the Japanese Go Terms page applies both to the third line and to the second line in the corner."},
      {"written": "四死六生", "reading": "よんし ろくしょう", "usageNote": "Variant of 四死六活."}
    ]
  },
  "uncertain": [
    "Sensei's Library contributors disagree about six stones on the third line: the page calls the row alive, but the analysis shown leaves White a sequence that ends in seki (Segoe's sequences and a 'sente seki' line). The definition says 'live' as the page's headline does.",
    "Five stones: the page says the owner needs to move first and then lives unconditionally, pointing to the comb formation; the result with the opponent moving first is implied (dead) rather than shown.",
    "The English preferred name 'Third-line group' is not a page title; the topic is named by the proverb.",
    "The Japanese terms name the rule, not a shape; kept as in second-line-group, with the same doubt.",
    "No Chinese or Korean term found.",
    "Davies' Life and Death files third-line side groups under 'notchers' (third-line stones flanked by second-line stones, per Sensei's Library), not under 'four die, six live'; I did not fetch the notcher sub-pages, so no Davies chapter is cited here.",
    "Side shape: the EXERCISES link to corner-special-properties is left out, although the same counts apply on the second line in the corner."
  ]
})

nodes.append({
  "id": "l-group", "kind": "Pattern",
  "definition": "A corner group whose stones, together with the two edges, enclose an inside area of two by three points in an L-shaped outline. The basic L group is dead even if its owner moves first, and Sensei's Library states that no combination of hane at the edge or outside liberties saves it; in a capturing race it can reach a large number of liberties, and the 1-2 point nearer the attacking chain is the key point for both sides. Extra stones change the status, so the variants are studied separately (see attributes).",
  "band": "12k-1d", "detectability": "high",
  "detectionNote": DET,
  "attributes": {
    "region": "corner",
    "insideArea": "2x3",
    "variants": [
      "L+1 group, leg on the long side: lives or dies according to who moves first",
      "L+1 group, leg on the short side: lives or dies according to who moves first",
      "L+2 group (a leg on both sides): alive as it stands; with an attacker's descent on the edge the attacker can make a two-stage ko or seki",
      "Long L group (inside area two by four points): with no outside liberties the attacker can make a ten-thousand-year ko; with an outside liberty it lives (the attacker can at most make seki)"
    ]
  },
  "sources": ["src-sl-l-group", "src-sl-common-corner-shapes", "src-sl-l1-group", "src-sl-l2-group", "src-sl-long-l-group", "src-davies-life-and-death-ch20-23", "src-davies-life-and-death-ch27", "src-sl-japanese-go-terms", "src-sl-chinese-go-terms"],
  "relations": STD,
  "terms": {
    "en": {"preferred": "L group", "alt": ["L-group"]},
    "ja": [{"written": "カギ形", "reading": "かぎがた", "preferred": True}],
    "zh": [{"hans": "带钩", "hant": "帶鈎", "pinyin": "dài gōu", "usageNote": "Names the long L group, a variant, not the basic L group. 紧带钩 and 宽带钩 are the long L without and with outside liberties."}]
  },
  "uncertain": [
    "Long L with an outside liberty: Common Corner Shapes says the attacker 'can make seki', while the Long L group page calls it unconditionally alive with a gote seki as one line. The variant text says both.",
    "The L group page writes the Japanese name カギ型; the Japanese Go Terms page writes カギ形. The term page form is used.",
    "The Chinese term is for the long L only (the L group page lists no Chinese name); it is added as a non-preferred term with a usage note, so the merge will report Chinese terms with none preferred. Drop it if variant names should not attach to the parent. The Japanese name for the long L (隅の八目形) appears only on its own page and is not added.",
    "No Korean term found.",
    "Sensei's Library rates the L group page 'Advanced'; the 12k-1d band from the task is kept.",
    "The L+1 group with hane on both sides and no outside liberties can be turned into a ten-thousand-year ko or other kos (L+1 page); not put in the variant list, which keeps the plain forms."
  ]
})

nodes.append({
  "id": "j-group", "kind": "Pattern",
  "definition": "A corner group named for the J-like outline of its stones, studied alongside the L group. The basic J group has the same status as the L+1 group: it lives or dies according to who moves first, and the attacker's kill uses a hane, a placement on the vital point, a descent and a throw-in. Small changes alter the result: with an extra hane it lives, with an extra push it dies, and the straight J group (with a descent to the edge in place of the hanging connection) becomes ko if the attacker moves first.",
  "band": "8k-1d", "detectability": "high",
  "detectionNote": DET,
  "attributes": {
    "region": "corner",
    "variants": [
      "J group with an extra hane: alive",
      "J group with a push: dead, with no ko",
      "Straight J group: ko if the attacker moves first; with an outside liberty one of the attacker's kos no longer works",
      "Straight J group with an extra hane: ko if the attacker moves first and there is no outside liberty; alive with an outside liberty",
      "J+1 group: alive as it stands; with an attacker's descent on the edge it needs an extra defensive move, or it can be reduced to bent four in the corner"
    ]
  },
  "sources": ["src-sl-j-group", "src-sl-j1-group", "src-sl-common-corner-shapes", "src-davies-life-and-death-ch25", "src-sl-chinese-go-terms"],
  "relations": STD + [
    {"type": "OVERLAPS_WITH", "to": "l-group", "note": "Both are open corner groups studied as one family (Sensei's Library lists each as a related shape of the other; Davies gives them consecutive chapters). The L group encloses a two-by-three area and is dead as it stands; the J group extends one arm along the edge and has the status of the L+1 group, unsettled."}
  ],
  "terms": {
    "en": {"preferred": "J group"},
    "zh": [{"hans": "大猪嘴", "hant": "大豬嘴", "pinyin": "dà zhū zuǐ", "preferred": True, "usageNote": "Sensei's Library says this name covers only the basic J group, not the straight J group."}]
  },
  "uncertain": [
    "Sensei's Library says the Chinese name 大猪嘴 ('big pig's snout') covers the basic J group only; the brief says the Chinese names for the J, L and tripod groups are loose.",
    "The J group page says there is no Japanese name; no Korean term found.",
    "Without the attacker's stone that blocks escape along the edge, the defender of the basic J group has an extra resource that leads to ko (J group page); the definition assumes the standard blocked position.",
    "The J+1 page shows the corner with colours reversed, and Common Corner Shapes says it is alive 'unless White also has a descent'; the variant text summarises both."
  ]
})

nodes.append({
  "id": "tripod-group", "kind": "Pattern",
  "definition": "A small corner group of three stones standing like a tripod, which Sensei's Library describes as one of the smallest corner shapes that is alive as it stands, smaller than the L group but less tightly surrounded. It lives only if the owner answers each of three standard attacks correctly (a block, a push down and a placement on the 1-3 point); some answers to the placement still live but only through a double ko. Opponent stones nearby can make it unsettled.",
  "band": "5k-1d", "detectability": "high",
  "detectionNote": DET,
  "attributes": {
    "region": "corner",
    "variants": [
      "Tripod group with an extra leg (after an exchange of a leg for the opponent's block): unsettled; ko if the attacker moves first, because the exchange cost the owner a liberty",
      "Tripod group with certain opponent stones close by: unsettled"
    ]
  },
  "sources": ["src-sl-tripod-group", "src-sl-tripod-group-with-extra-leg", "src-sl-common-corner-shapes", "src-davies-life-and-death-ch24", "src-sl-chinese-go-terms"],
  "relations": STD,
  "terms": {
    "en": {"preferred": "Tripod group"},
    "zh": [{"hans": "小猪嘴", "hant": "小豬嘴", "pinyin": "xiǎo zhū zuǐ", "usageNote": "Sensei's Library gives this name ('little pig's snout') for the tripod group with an extra leg, not for the plain tripod group."}]
  },
  "uncertain": [
    "The Chinese name is attached to the extra-leg variant on both Sensei's Library pages (the Chinese Go Terms page: 'tripod group with extra leg'); it is added as a non-preferred term with a usage note, so the merge will report Chinese terms with none preferred. Drop it if variant names should not attach to the parent.",
    "No Japanese or Korean term found (the extra-leg page lists none; the tripod page has no name header).",
    "The double-ko line may give the attacker an endless supply of ko threats depending on the rule set (Tripod Group page); not put in a rules note because the page does not say which rules.",
    "Sensei's Library rates the tripod page 'Beginner'; the 5k-1d band from the task is kept, since the three attacks and the extra-leg ko are intermediate material."
  ]
})

nodes.append({
  "id": "carpenters-square", "kind": "Pattern",
  "definition": "A corner group of five stones shaped like a carpenter's square: a stone on the 4-4 point with an arm running from it toward each edge as far as the second line. Sensei's Library ranks it among the hardest basic positions; if the attacker moves first the usual result is a ko, which can be set up in many ways, and with one or more outside liberties only the placement on the 2-2 point still gives a ko. If the owner moves first, almost any move lives.",
  "band": "3k-1d", "detectability": "high",
  "detectionNote": DET,
  "attributes": {
    "region": "corner",
    "variants": [
      "Weak carpenter's square (without the stone on the 4-4 point): the attacker kills outright at the 2-2 vital point; the owner moving first lives",
      "Carpenter's square with one hane: still ko, set up differently",
      "Carpenter's square with one hane and one outside liberty: only a very indirect ko"
    ]
  },
  "sources": ["src-sl-carpenters-square", "src-sl-weak-carpenters-square", "src-sl-common-corner-shapes", "src-davies-life-and-death-ch29-30", "src-sl-japanese-go-terms", "src-sl-chinese-go-terms"],
  "relations": STD + [ex("ko", 0.5)],
  "terms": {
    "en": {"preferred": "Carpenter's square"},
    "ja": [{"written": "一合マス", "reading": "いちごうます", "preferred": True, "literalMeaning": "a box that measures one gō (about 180 ml)"}],
    "zh": [
      {"hans": "斗方", "hant": "鬥方", "pinyin": "dǒu fāng", "preferred": True},
      {"hans": "金柜角", "hant": "金櫃角", "pinyin": "jīn guì jiǎo"},
      {"hans": "曲尺", "hant": "曲尺", "pinyin": "qū chǐ"}
    ],
    "ko": [{"written": "됫박형", "preferred": True, "termSource": "src-sl-carpenters-square"}]
  },
  "uncertain": [
    "The preferred Chinese term follows the order on the Carpenter's Square page (斗方 first); the page does not say which of the three names is most used.",
    "The Korean name comes from the header of the Carpenter's Square page, not the Korean Go Terms page.",
    "Weak carpenter's square: its own page says the owner moving first lives with almost any move, while Common Corner Shapes says the owner lives by taking the vital point. The variant text says only that the owner lives.",
    "The geometry in the definition (4-4 point, arms to the second line) is read from the Sensei's Library diagram, not stated in its text; the weak version's missing stone is identified as the 4-4 point from the Weak Carpenter's Square page ('when the 4-4 point is occupied by White').",
    "A Sensei's Library review warns that Davies' carpenter's square chapter contains a number of mistakes; it is cited as a place to read about the shape, not as authority for any line."
  ]
})

nodes.append({
  "id": "comb-formation", "kind": "Pattern",
  "definition": "A side group whose eye space has the outline of a rectangular six but whose enclosing wall has cutting points. Sensei's Library calls it always alive, because two points are miai, though the attacker can block both ends on the first line in sente, which makes those blocks ko threats. The broken comb in the corner, with only one cutting point, lives if its owner moves first and becomes ko if the attacker does.",
  "band": "10k-3k", "detectability": "high",
  "detectionNote": "Match the enclosed area against the rectangular-six outline under rotation and reflection and check the wall for the comb's cutting points; the status needs the outside blocks and liberties checked.",
  "attributes": {"region": "side", "eyeSpacePoints": 6, "variants": ["Broken comb formation in the corner (weak rectangular six in the corner): alive if the owner moves first, ko if the attacker moves first"]},
  "sources": ["src-sl-comb-formation", "src-sl-comb-formation-is-alive", "src-sl-four-die-but-six-live", "src-sl-japanese-go-terms", "src-sl-chinese-go-terms"],
  "relations": SIDE + [
    {"type": "OVERLAPS_WITH", "to": "rectangular-six", "note": "The comb's eye space has the outline of a rectangular six; the comb is named for the cutting points in its wall, which give the attacker forcing moves from outside, while the rectangular six names the eye space alone."},
    {"type": "OVERLAPS_WITH", "to": "third-line-group", "note": "A five-stone row on the third line whose owner moves first can reach the comb formation (Sensei's Library); the third-line group names the bare row and its counting rule, the comb names the finished side shape."}
  ],
  "terms": {
    "en": {"preferred": "Comb formation"},
    "ja": [
      {"written": "クシ型", "reading": "くしがた", "preferred": True},
      {"written": "クシ六", "reading": "くしろく"}
    ],
    "zh": [
      {"hans": "梳形", "hant": "梳形", "pinyin": "shū xíng", "preferred": True},
      {"hans": "梳形板六", "hant": "梳形板六", "pinyin": "shū xíng bǎn liù"}
    ],
    "ko": [{"written": "빗형", "preferred": True, "termSource": "src-sl-comb-formation"}]
  },
  "uncertain": [
    "Sensei's Library describes the comb on the side; the EXERCISES link to corner-special-properties suggested in the task is left out (only the broken comb variant is a corner shape).",
    "The Korean name comes from the header of the Comb Formation page, not the Korean Go Terms page. The Chinese Go Terms page gives no traditional forms for 梳形 and 梳形板六, so they are repeated.",
    "Band 10k-3k from the task kept; Sensei's Library gives no difficulty rating for this page."
  ]
})

nodes.append({
  "id": "door-group", "kind": "Pattern",
  "definition": "A side group whose stones form a frame like a door: two short walls standing out from the edge, joined by a wall across the top, enclosing a small area against the edge. As it stands the door group is dead: the owner's strongest try is answered by a move that reduces the eye shape, after which two points are miai to leave one eye. With one extra leg it is unsettled, and with a leg at each end it is alive; a hane already at the edge helps the owner, and a missing wall stone helps the attacker.",
  "band": "12k-5k", "detectability": "high",
  "detectionNote": DET,
  "attributes": {"region": "side", "variants": ["Door group with one leg: unsettled", "Door group with two legs: alive", "Door group with a hane on one side: the owner can live by turning on the side of the hane"]},
  "sources": ["src-sl-door-group", "src-davies-life-and-death-ch11"],
  "relations": SIDE,
  "terms": {"en": {"preferred": "Door group"}},
  "uncertain": [
    "No Japanese, Chinese or Korean term found on the term pages or the Door group page.",
    "The geometry in the definition is read from the Sensei's Library diagram (walls on the second to fourth lines, joined on the fourth line), not stated in its text.",
    "This is a side shape: the EXERCISES link to corner-special-properties suggested in the task is left out.",
    "Sensei's Library rates the page 'Beginner' and Davies places it in his early chapters; the 12k-5k band from the task is kept."
  ]
})

nodes.append({
  "id": "two-headed-dragon", "kind": "Pattern",
  "definition": "A group that lives with two eyes that each look false, because the group forms a ring around a living group of the opponent and each eye is joined to the rest of the ring in both directions, so the opponent cannot play into either eye first. A group can also live with one ordinary eye and one eye of this kind. Sensei's Library calls these positions extremely rare in play, though they occur.",
  "detectability": "medium",
  "detectionNote": "There is no fixed shape: detect a chain that encircles a living opponent group and has two eyes that fail a local false-eye test but whose bordering stones are connected both ways round the ring.",
  "attributes": {"region": "any"},
  "sources": ["src-sl-two-headed-dragon", "src-sl-japanese-go-terms", "src-sl-chinese-go-terms"],
  "relations": [ex("false-eye", 0.6), ex("two-eyes", 0.5), ex("life-and-death", 0.4)],
  "terms": {
    "en": {"preferred": "Two-headed dragon", "alt": ["Dragon eats its own tail"]},
    "ja": [{"written": "欠け眼生き", "reading": "かけめ いき", "preferred": True, "literalMeaning": "false-eye life"}],
    "zh": [
      {"hans": "假眼活", "hant": "假眼活", "pinyin": "jiǎ yǎn huó", "preferred": True},
      {"hans": "两头蛇", "hant": "兩頭蛇", "pinyin": "liǎng tóu shé", "usageNote": "Literally 'two-headed snake'."}
    ],
    "ko": [{"written": "옥집활", "preferred": True, "termSource": "src-sl-two-headed-dragon"}]
  },
  "uncertain": [
    "Not a corner shape: the task's EXERCISES links to corner-special-properties and eye-space are replaced by false-eye (0.6) and two-eyes (0.5), which is what the shape turns on.",
    "No source fetched relates the two-headed dragon to seki, so no seki link is given; the Sensei's Library page links to 'Seki with false eyes' only in its navigation path.",
    "The preferred Chinese term follows the order on the Two-Headed Dragon page (假眼活 first). A third name there, 盘龙眼, is given with numbered pinyin and no traditional form and is not on the Chinese Go Terms page, so it is left out.",
    "The Korean name comes from the header of the Two-Headed Dragon page, not the Korean Go Terms page."
  ]
})

for n in nodes:
    if any(x.startswith("src-davies") for x in n["sources"]): n["sources"].append("src-sl-life-and-death-the-book")
# clean placeholder hack
for n in nodes:
    n["relations"] = [r for r in n["relations"] if r.get("note") != "placeholder"]

doc = {"slice": "1b-cornershapes", "sources": sources, "nodes": nodes, "existing": [], "deferred": []}
json.dump(doc, open("/tmp/opencode/phase1/1b-cornershapes.json", "w"), ensure_ascii=False, indent=2)
print(len(nodes), sum(len(n["terms"].get(k, [])) for n in nodes for k in ("ja","zh","ko")), sum(1+len(n["terms"]["en"].get("alt",[])) for n in nodes))
