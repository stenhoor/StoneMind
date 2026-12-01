import json,datetime,sys
p='/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/ontology.json'
d=json.load(open(p))
V='0.4.0'
D='src-ontology-design'
nodes={n['id'] for n in d['nodes'] if n['status']!='deprecated'}
dims={x['id'] for x in d['styleDimensions']}
srcs={s['id'] for s in d['sources']}
have={e['id'] for e in d['edges']}
# (type, from, dim, pole, strength, note, extra sources)
L=[]
def E(t,f,dim,pole,s,note,*extra): L.append((t,f,dim,pole,s,note,extra))

# --- territory-influence (left Territory, right Influence)
E('EXPRESSES','thickness','territory-influence','right',0.4,"Strong outward-facing stones are the asset an influence-minded player builds.",'src-sl-thickness')
E('EXPRESSES','wall','territory-influence','right',0.4,"A wall projects influence over the area it faces.")
E('ENABLES','reduction','territory-influence','left',0.4,"A territorial player has to limit the other side's frameworks without overplaying.")
E('ENABLES','attack','territory-influence','right',0.5,"Influence pays off mainly through attack, so an influence style needs the skill to use it.",'src-sl-thickness')
E('ENABLES','direction-of-play','territory-influence','right',0.5,"Building a framework depends on choosing where the stones work together.")
# --- calm-fighting (left Calm, right Fighting)
E('EXPRESSES','leaning-attack','calm-fighting','right',0.5,"Contact plays that start a fight to attack another group.")
E('EXPRESSES','splitting-attack','calm-fighting','right',0.5,"Attacking two weak groups at once is a choice of fighting.")
E('EXPRESSES','defense','calm-fighting','left',0.4,"Choosing to secure weak points is a calm choice.")
E('EXPRESSES','honte','calm-fighting','left',0.4,"The proper, solid move keeps the game quiet.")
E('ENABLES','fighting','calm-fighting','right',0.6,"A fighting style needs general skill in conflict between groups.")
E('ENABLES','tesuji','calm-fighting','right',0.5,"Local tactics decide fights.")
E('ENABLES','weak-group','calm-fighting','right',0.4,"Fights are won by finding and handling weak groups.")
E('ENABLES','defense','calm-fighting','left',0.5,"A calm style keeps its groups safe without needing fights.")
E('ENABLES','good-shape','calm-fighting','left',0.4,"Efficient, sound shape lets a player keep the game quiet.")
# --- volatility (left Low, right High)
E('ENABLES','reading','volatility','right',0.5,"Open, double-edged positions need deep reading.")
E('ENABLES','ko-threat-counting','volatility','right',0.5,"Appetite for ko needs a count of the threats.")
E('ENABLES','yose','volatility','left',0.4,"Simplifying a won position needs accurate endgame play.")
E('ENABLES','endgame-value','volatility','left',0.4,"Knowing what each endgame play is worth lets a player close out a lead.")
# --- solidity-speed (left Solidity, right Speed)
E('EXPRESSES','thick-play','solidity-speed','left',0.5,"Making stones strong before moving on is the solid choice.")
E('EXPRESSES','light-play','solidity-speed','right',0.4,"Fast moves are often light.",'src-sl-fast')
E('ENABLES','sabaki','solidity-speed','right',0.5,"Fast play leaves weak points, so it needs skill in handling attacks.")
E('ENABLES','efficiency','solidity-speed','right',0.4,"A fast move does several things at once.",'src-sl-fast')
E('ENABLES','connectivity','solidity-speed','left',0.4,"Solid play depends on knowing how stones stay connected.")
E('ENABLES','good-shape','solidity-speed','left',0.4,"Solid play depends on sound shape.")
# --- local-tenuki (left Answer locally, right Tenuki)
E('ENABLES','positional-judgment','local-tenuki','right',0.6,"Playing elsewhere needs a judgement that elsewhere is bigger.")
E('ENABLES','big-point-vs-urgent','local-tenuki','right',0.6,"Tenuki is a choice between a big point and an urgent one.")
E('ENABLES','direction-of-play','local-tenuki','right',0.5,"Knowing where to play next across the board.")
E('ENABLES','counting','local-tenuki','right',0.4,"Sizing the local reply against moves elsewhere.")
# --- orthodox-novel (left Orthodox, right Novel)
E('EXPRESSES','joseki','orthodox-novel','left',0.6,"Playing the standard sequences is the orthodox choice.")
E('EXPRESSES','early-three-three','orthodox-novel','right',0.4,"Once judged premature, it became standard only after strong AI began playing it.",'src-shin-2023')
E('ENABLES','positional-judgment','orthodox-novel','right',0.5,"Leaving the standard lines needs a whole-board judgement.")
E('ENABLES','reading','orthodox-novel','right',0.4,"Unfamiliar positions have to be read out.")
E('ENABLES','joseki','orthodox-novel','left',0.4,"Orthodox play depends on knowing the standard lines and their purpose.")
# --- save-trade (left Save stones, right Trade/sacrifice)
E('EXPRESSES','throw-in','save-trade','right',0.4,"A throw-in gives a stone up on purpose.")
E('EXPRESSES','sabaki','save-trade','right',0.4,"Sabaki gives up the stones that are not needed.",'src-sl-sabaki')
E('EXPRESSES','running','save-trade','left',0.4,"Running saves the group instead of trading it.")
E('ENABLES','positional-judgment','save-trade','right',0.6,"A trade is right only if the whole board is judged correctly.")
E('ENABLES','counting','save-trade','right',0.5,"A trade needs an accurate count of both sides.")
E('ENABLES','reading','save-trade','right',0.4,"The sequence after a sacrifice must be read.")
E('ENABLES','sabaki','save-trade','right',0.5,"Giving up stones well is the skill of sabaki.",'src-sl-sabaki')

added=[];skipped=[]
for t,f,dim,pole,s,note,extra in L:
    assert f in nodes,f
    assert dim in dims,dim
    for x in extra: assert x in srcs,x
    eid=f"{t}|{f}|{dim}"
    if eid in have: skipped.append(eid); continue
    d['edges'].append({"id":eid,"type":t,"from":f,"to":dim,"status":"active","pole":pole,"strength":s,"note":note,"sources":[D,*extra],"since":V})
    have.add(eid); added.append(f)
d['ontologyVersion']=V
today=datetime.date.today().isoformat()
d['changes'].append({"op":"edit","ids":sorted(set(added)),"version":V,"at":today,"note":"Style links (EXPRESSES, ENABLES) added for these nodes; design judgments with provisional strengths."})
open(p,'w').write(json.dumps(d,indent=2,ensure_ascii=False)+"\n")
print("added",len(added),"edges; skipped existing",skipped)
