import pickle,json,collections
S,rank,spoken,form2lem=pickle.load(open('S.pkl','rb'))
cards=json.load(open('cards1000.json'))
usedEn={c['sentence'] for c in cards}
INT={'game':'games','play':'games','win':'games','team':'games','player':'games','music':'music','song':'music','sing':'music','guitar':'music','band':'music','movie':'anime-series','film':'anime-series','watch':'anime-series','story':'anime-series','computer':'it','internet':'it'}
seen=set();out=[]
for s in sorted(S,key=lambda s:(s['mx'],s['n'])):
    if s['en'] in usedEn or not 3<=s['n']<=8: continue
    k=s['en'].lower().rstrip('.!?')
    if k in seen: continue
    seen.add(k)
    tags=sorted({INT[l] for l in s['lem'] if l in INT})
    out.append(dict(sentence=s['en'],translation=s['uk'],maxRank=s['mx'],tags=tags,author=f"tatoeba.org #{s['eid']} ({s['eo']}) & #{s['uid']} ({s['uo']})"))
# take 1500 spread over difficulty: first 1500 by maxRank would be too easy-skewed; sample evenly by rank band
bands=collections.defaultdict(list)
for x in out: bands[min(x['maxRank']//100,15)].append(x)
pick=[]
per=1500//len(bands)
for b in sorted(bands):
    t=[x for x in bands[b] if x['tags']]; u=[x for x in bands[b] if not x['tags']]
    t.sort(key=lambda x:len(x['sentence'])); u.sort(key=lambda x:(abs(len(x['sentence'].split())-6)))
    nt=min(len(t),per*3//10); pick+=t[:nt]+u[:per-nt]
pick=pick[:1500]
print(len(out),'candidates; picked',len(pick),'with interest tags',sum(1 for x in pick if x['tags']))
json.dump(pick,open('sentences1500.json','w'),ensure_ascii=False,indent=1)
for x in pick[::150]: print(x['maxRank'],x['tags'],x['sentence'],'|',x['translation'])
