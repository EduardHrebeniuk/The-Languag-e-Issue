import pickle,re,collections,json
pairs,audio=pickle.load(open('pairs.pkl','rb'))
rank={};form2lem={}
for i,l in enumerate(open('/tmp/raw/ngsl/NGSL_12_stats.csv',encoding='utf-8-sig')):
    if i: w=l.split(',')[0].strip().lower(); rank.setdefault(w,i)
for l in open('/tmp/raw/ngsl/NGSL_12_lemmatized_for_teaching.csv',encoding='utf-8-sig'):
    if l.startswith('##') or not l.strip(): continue
    fs=[x.strip().lower() for x in l.strip().split(',') if x.strip()]
    for f in fs: form2lem.setdefault(f,fs[0])
sup=set()
for l in open('/tmp/raw/ngsl/SUP_lemmatized.csv',encoding='utf-8-sig'):
    if l.startswith('##') or not l.strip(): continue
    fs=[x.strip().lower() for x in l.strip().split(',') if x.strip()]
    for f in fs: form2lem.setdefault(f,fs[0]); sup.add(fs[0])
spoken=set()
for i,l in enumerate(open('/tmp/raw/ngsl/NGSL-Spoken_12_stats.csv',encoding='utf-8-sig')):
    if i: spoken.add(l.split(',')[0].strip().lower())
names={'tom','mary','john','alice','ken','jack','bill','jane','mike','emily','layla','sami','dan','linda','john','paris','london','boston','japan','america','english','french','japanese','tokyo','australia','ukraine','kyiv','kiev','ukrainian'}
contr={"n't":'not',"'m":'be',"'re":'be',"'s":None,"'ve":'have',"'ll":'will',"'d":None}
def toks(s):
    s=s.replace('’',"'")
    out=[]
    for t in re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?",s):
        tl=t.lower()
        if tl in ("can't","cannot"): out+=['can','not'];continue
        if tl=="won't": out+=['will','not'];continue
        m=re.match(r"^([a-z]+?)(n't|'m|'re|'s|'ve|'ll|'d)$",tl)
        if m:
            out.append(m.group(1)); 
            if contr[m.group(2)]: out.append(contr[m.group(2)])
            continue
        out.append(tl)
    return out
def lem(t):
    if t in names: return ('NAME',0)
    l=form2lem.get(t)
    if l is None: return (t,None)
    if l in sup: return (l,0)
    return (l,rank.get(l,9999))
seen=set();S=[]
for e,es,eo,u,us,uo in pairs:
    if e in seen: continue
    seen.add(e)
    tk=toks(es)
    if not 2<=len(tk)<=10: continue
    ls=[lem(t) for t in tk]
    if any(r is None for _,r in ls): continue
    S.append(dict(eid=e,en=es,eo=eo,uid=u,uk=us,uo=uo,lem=[l for l,_ in ls],mx=max(r for _,r in ls),n=len(tk)))
print('simple candidate sentences (all words NGSL, 2-10 tokens):',len(S))
for lim in (300,500,1000,1500,2809):
    print(' all words within top',lim,':',sum(1 for s in S if s['mx']<=lim))
pickle.dump((S,rank,spoken,form2lem),open('S.pkl','wb'))
