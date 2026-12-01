import json
SL="https://senseis.xmp.net/?"
def src(i,t,p): return {"id":i,"kind":"web","title":"Sensei's Library: "+t,"url":SL+p}
sources=[
 src("src-sl-japanese-go-terms","Japanese Go Terms","JapaneseGoTerms"),
 src("src-sl-chinese-go-terms","Chinese Go Terms","ChineseGoTerms"),
 src("src-sl-korean-go-terms","Korean Go Terms","KoreanGoTerms"),
 src("src-sl-killable-eyeshapes","Killable eye shapes","KillableEyeshapes"),
 src("src-sl-eye-shape","Eye shape","EyeShape"),
 src("src-sl-nakade","Nakade","Nakade"),
 src("src-sl-straight-three","Three in a row (Straight three)","StraightThree"),
 src("src-sl-bent-three","Bent Three","BentThree"),
 src("src-sl-squared-four","Squared four","SquareFour"),
 src("src-sl-pyramid-four","Pyramid Four","PyramidFour"),
 src("src-sl-farmers-hat","Farmer's Hat","FarmersHat"),
 src("src-sl-bulky-five","Bulky five","BulkyFive"),
 src("src-sl-crossed-five","Crossed five","CrossedFive"),
 src("src-sl-rabbitty-six","Rabbitty Six","RabbitySix"),
 src("src-sl-rectangular-six","Rectangular six","RectangularSix"),
 src("src-sl-rectangular-six-in-the-corner","Rectangular six in the corner","RectangularSixInTheCorner"),
 {"id":"src-davies-life-and-death","kind":"book","title":"Davies, Life and Death (Elementary Go Series)","locator":"source of the names 'four-space pyramid' and 'rabbity six', as stated by Sensei's Library (Pyramid Four footnote; Rabbitty Six page)"},
]
DET="Extract the empty region enclosed by one side's stones and compare it with the shape under rotation and reflection; the status also needs the surroundings checked (outside liberties, cutting points, position on the board, stones already inside)."
def rel(corner=False):
    r=[{"type":"EXERCISES","to":"nakade","weight":0.8},{"type":"EXERCISES","to":"eye-space","weight":0.8},{"type":"EXERCISES","to":"life-and-death","weight":0.4}]
    if corner: r.append({"type":"EXERCISES","to":"corner-special-properties","weight":0.5})
    return r
def zh(h,p,t=None): return {"hans":h,"hant":t or h,"pinyin":p}
def ja(w,r): return {"written":w,"reading":r}
def pref(lst):
    if lst: lst[0]["preferred"]=True
    return lst
base=["src-sl-killable-eyeshapes","src-sl-eye-shape","src-sl-nakade"]
nodes=[]
def node(i,band,defn,pts,libs,srcs,en,jal,zhl,unc,corner=False,mis=None):
    n={"id":i,"kind":"Pattern","definition":defn,"band":band,"detectability":"high","detectionNote":DET}
    if mis: n["commonMisunderstandings"]=mis
    n["attributes"]={"points":pts,"liberties":libs}
    n["sources"]=srcs
    n["relations"]=rel(corner)
    t={"en":en}
    if jal: t["ja"]=pref(jal)
    if zhl: t["zh"]=pref(zhl)
    n["terms"]=t; n["uncertain"]=unc
    nodes.append(n)
TERMS=["src-sl-japanese-go-terms","src-sl-chinese-go-terms","src-sl-korean-go-terms"]
node("straight-three","25k-20k",
 "An eye space of three empty points in a straight line, enclosed by one side's stones. The middle point is the vital point: if the defender plays there first the group has two eyes and lives, and if the attacker plays there first only one eye remains and the group dies. Sensei's Library shows the same vital point on the side and in the corner.",
 3,3,base[:1]+["src-sl-straight-three"]+base[1:]+TERMS,
 {"preferred":"Straight three","alt":["Three in a row"]},[],[zh("直三","zhí sān")],
 ["No Japanese term for this shape is on the Japanese Go Terms page (only the general Sanmoku nakade under Nakade); none added.","No Korean term found for any eye shape on the Korean Go Terms page."])
node("bent-three","25k-20k",
 "An eye space of three empty points forming an L, enclosed by one side's stones. The point at the bend, which touches the other two, is the vital point; the shape is unsettled, so the defender lives with two eyes by playing there first and the attacker kills by playing there first.",
 3,3,base[:1]+["src-sl-bent-three"]+base[1:]+TERMS,
 {"preferred":"Bent three"},[ja("曲三","きょくさん")],[zh("曲三","qū sān"),zh("弯三","wān sān","彎三")],
 ["Sensei's Library does not discuss bent three in the corner; it is assumed to behave the same there, so no corner relation was added.","No Korean term found."])
node("square-four","25k-20k",
 "An eye space of four empty points forming a two-by-two square, enclosed by one side's stones. A group whose only eye space is this shape is dead whichever side moves next, because a defending move inside leaves a bent three for the attacker to take at its vital point; Sensei's Library states this holds in the corner as well.",
 4,5,base[:1]+["src-sl-squared-four"]+base[1:]+TERMS,
 {"preferred":"Square four","alt":["Squared four","Bulky four"]},[ja("角四","かくし"),ja("集四","しゅうし")],[zh("方四","fāng sì")],
 ["Sensei's Library's page title is 'Squared four'; 'Square four' is the id given in the task and the Chinese page's gloss. Owner may prefer 'Squared four' as preferred.",
  "The Nakade page files square four under dead eye shapes, which need no nakade to kill; the EXERCISES nakade weight of 0.8 may be too high for this shape.",
  "A Sensei's Library page comment says that in the corner the shape counts three liberties in a capturing race instead of five; the life-and-death status is unchanged, so no corner relation was added.",
  "The Japanese page lists both Kakushi 角四 and Shuushi 集四 for this shape; 角四 was made preferred arbitrarily. Bakayon バカ四 (marked a joking name) was left out.",
  "Page comments propose 'coffin' and 'tombstone'; not added as they are not established names.","No Korean term found."])
node("pyramid-four","20k-15k",
 "An eye space of four empty points in a T shape: three in a row and a fourth beside the middle one, enclosed by one side's stones. The middle point of the row, which touches the other three, is the vital point; the shape is unsettled, so the side that plays there first decides whether the group lives with two eyes or dies with one.",
 4,5,base[:1]+["src-sl-pyramid-four","src-sl-farmers-hat"]+base[1:]+TERMS+["src-davies-life-and-death"],
 {"preferred":"Pyramid four","alt":["Farmer's hat","Four-space pyramid","T-four"]},[],[zh("丁四","dīng sì")],
 ["'Farmer's hat' also names a stone shape made of two empty triangles (Sensei's Library: Farmer's Hat); readers may confuse the two senses. There is no node for the stone shape, so no OVERLAPS_WITH was added.",
  "Japanese Jingasa 陣笠 is glossed 'Farmer's Hat' on the Japanese page, but it is not clear whether it names the eye shape or the stone shape; left out.",
  "Davies is cited only because Sensei's Library attributes the name 'four-space pyramid' to his Life and Death; the book was not read.","No Korean term found."])
node("bulky-five","20k-12k",
 "An eye space of five empty points made of a two-by-two square with one more point attached to one side, enclosed by one side's stones. The vital point is the square's point next to the extra point; the shape is unsettled, so the defender lives by playing there first and the attacker kills by playing there first. Sensei's Library notes the defender has other living moves in the open, but these can fail when the shape sits in the corner.",
 5,8,base[:1]+["src-sl-bulky-five","src-sl-crossed-five"]+base[1:]+TERMS,
 {"preferred":"Bulky five"},[],[zh("刀把五","dāo bǎ wǔ"),zh("刀板五","dāo bǎn wǔ"),zh("刀柄五","dāo bǐng wǔ"),zh("刀五","dāo wǔ")],
 ["The status at the vital point does not change in the corner, but the alternative living moves (making a bent four or twisted four) can fail there; no corner relation added. Owner may want one.",
  "Page comments mention 'knife five' and 'hatchet five' as English names; not added as they appear only in comments.",
  "No Japanese term specific to this shape found (Gomoku nakade covers both five-point shapes and the page says it is not equivalent); no Korean term found."])
node("crossed-five","20k-12k",
 "An eye space of five empty points in a plus shape: a centre point with one point on each of its four sides, enclosed by one side's stones. The centre is the vital point; the shape is unsettled, so the defender lives by taking the centre first and the attacker kills by taking it first.",
 5,8,base[:1]+["src-sl-crossed-five"]+base[1:]+TERMS,
 {"preferred":"Crossed five","alt":["Greek cross"]},[ja("花五","はなご")],[zh("花五","huā wǔ"),zh("梅花五","méi huā wǔ")],
 ["'Plus-shaped five' and 'flower five' were not found as English names on the fetched pages (Flower five appears only as the meaning of the CJK terms); not added.",
  "That the vital point is the centre is read from the Sensei's Library diagram (point a), not from its text.","No Korean term found."])
node("rabbity-six","15k-8k",
 "An eye space of six empty points: a crossed five with one more point diagonally next to the centre, touching two of the arms, enclosed by one side's stones. The centre, which touches four other points, is the vital point; the attacker kills by playing there first and the defender lives by playing there first. Sensei's Library says it is the only six-point eye space that can be killed this way apart from the rectangular six in the corner.",
 6,12,base[:1]+["src-sl-rabbitty-six"]+base[1:]+TERMS+["src-davies-life-and-death"],
 {"preferred":"Rabbity six","alt":["Rabbitty six","Flower six","Flowery six"]},[ja("花六","はなろく")],[zh("花六","huā liù"),zh("梅花六","méi huā liù"),zh("葡萄六","pú tao liù")],
 ["Spelling disagrees: Sensei's Library uses 'Rabbitty six'; a page comment says Davies spells it 'Rabbity six'. Other names in use per that page: flower six, flowery six (Kano), nutcracker.",
  "That the defender lives by playing the vital point first is from the general nakade description and the killable-shapes table (one stone needed to kill), not stated on the Rabbitty Six page itself.",
  "Davies is cited only because Sensei's Library attributes the name to him; the book was not read.",
  "Pinyin pú tao liù is given with a neutral tone on tao, as on the page.","No Korean term found."])
node("rectangular-six","15k-8k",
 "An eye space of six empty points in a two-by-three rectangle, enclosed by one side's stones. Away from the corner, with no cutting points, a group with this space is alive because its two vital points are miai. In the corner the status depends on outside liberties: with none the attacker kills by playing first at the vital point, with exactly one the attacker can at best make an approach ko, and with two or more the group is alive.",
 6,12,base[:1]+["src-sl-rectangular-six","src-sl-rectangular-six-in-the-corner"]+base[1:]+TERMS,
 {"preferred":"Rectangular six"},[ja("板六","いたろく")],[zh("板六","bǎn liù")],
 ["Cutting points in the surrounding wall can make the open-board shape killable (Sensei's Library: Rectangular six with cutting points); the definition mentions the no-cutting-points condition only.",
  "Chinese 盘角板六 (盤角板六) pán jiǎo bǎn liù names the rectangular six in the corner specifically; not added because there is no separate node for the corner case. Owner may want it as a second term.",
  "No Korean term found."],corner=True)
out={"slice":"1b-eyeshapes","sources":sources,"nodes":nodes,"existing":[],"deferred":[]}
json.dump(out,open("/tmp/opencode/phase1/1b-eyeshapes.json","w"),ensure_ascii=False,indent=2)
print(sum(len(n["terms"].get(k,[])) for n in nodes for k in("ja","zh")), sum(1+len(n["terms"]["en"].get("alt",[])) for n in nodes))
