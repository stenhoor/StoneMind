import json,datetime
B='/tmp/opencode/phase1/'
p='/home/stenhoor/develop/StoneMind-OpenCode/packages/ontology/src/ontology.json'
d=json.load(open(p))
V=d['ontologyVersion']
nodes={n['id']:n for n in d['nodes'] if n['status']!='deprecated'}
srcs={s['id'] for s in d['sources']}
DEMOTE={('101weiqi-knowledge-point','盘龙眼'):'identification of the shape is not certain',
        ('101weiqi-knowledge-point','相思断'):'meaning confirmed only from outside glossaries, not from the site'}
schemes=[]
t=json.load(open(B+'tags-tsumego-hero.json')); schemes.append(t)
w=json.load(open(B+'tags-101weiqi.json')); schemes+=w['schemes']
g=json.load(open(B+'tags-goproblems-ogs.json')); schemes+=[s for s in g['schemes'] if s['matches']]
acc=t['accessed']
total=0;touched=set();report=[]
for s in schemes:
    sc=s['scheme']; src=s['source']; assert src['id']=='src-'+sc
    if src['id'] not in srcs:
        d['sources'].append({"id":src['id'],"kind":src['kind'],"title":src['title'],"url":src['url'],"locator":"tag names only, read "+acc})
        srcs.add(src['id'])
    for m in s['matches']:
        if (sc,m['ref']) in DEMOTE:
            report.append(f"demoted {sc} {m['ref']}: {DEMOTE[(sc,m['ref'])]}"); continue
        if m['node']=='corner-development': m=dict(m,node='fuseki',kind='narrow',note='occupying, enclosing and approaching corners: one part of the opening (the node corner-development was folded into fuseki)')
        n=nodes[m['node']]  # KeyError if the id does not exist
        e={"scheme":sc,"ref":m['ref'].strip(),"kind":m['kind']}
        if m.get('note') and m['kind']!='exact': e['note']=m['note']
        L=n.setdefault('externalMatches',[])
        if any(x['scheme']==sc and x['ref']==e['ref'] for x in L): continue
        L.append(e); touched.add(m['node']); total+=1
d['changes'].append({"op":"edit","ids":sorted(touched),"version":V,"at":datetime.date.today().isoformat(),
  "note":"Problem-tag mappings: tag names of Tsumego Hero, 101weiqi and OGS recorded as externalMatches (names only; no site text)."})
open(p,'w').write(json.dumps(d,indent=2,ensure_ascii=False)+"\n")
print("matches added",total,"on",len(touched),"nodes"); print("\n".join(report))
