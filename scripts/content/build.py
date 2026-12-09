import pickle,json,re,collections,os,sys
sys.path.insert(0,'/tmp/work')
from overrides import TR
S,rank,spoken,form2lem=pickle.load(open('S.pkl','rb'))
FUNC=set("the be and of to a in have it you he for they not that we on with this i do as at she but from by will or so all if one would about can which there who what some other out no than now then also into only any where such how even may here many these those their them his her its our your my me him us an would could should must might shall".split())
words=[w for w,r in sorted(rank.items(),key=lambda x:x[1]) if w not in FUNC][:1000]
# kaikki
K=collections.defaultdict(lambda:{'tr':[], 'glosses':[]})
for l in open('/tmp/raw/kaikki/ngsl_uk2.jsonl',encoding='utf-8'):
    e=json.loads(l)
    if e['word']!=e['word'].lower() and e['word'].lower() in rank: continue  # skip capitalized proper nouns
    k=K[e['word'].lower()]
    for t in e['tr']:
        t['w']=re.sub('[\u0300\u0301]','',t['w'] or '')
        if t['w'] and t['w'] not in [x['w'] for x in k['tr']]: k['tr'].append(dict(t,pos=e['pos']))
# NGSL definitions
import openpyxl
defs={}
for r in list(openpyxl.load_workbook('/tmp/raw/ngsl/NGSL_12_with_English_definitions.xlsx').active.iter_rows(values_only=True))[1:]:
    if r[0]: defs[str(r[0]).strip().lower()]=r[1]
voa={e['word']:e for e in json.load(open('voa_wordbook.json'))}
by=collections.defaultdict(list)
for s in S:
    for l in set(s['lem']): by[l].append(s)
UKW=re.compile(r"[А-Яа-яЇїІіЄєҐґ'’ʼ]+")
def stem(w):
    w=w.lower().replace('’',"'")
    w=re.sub(r'(ся|сь)$','',w)
    v=re.sub(r'(ти|ть)$','',w)
    if v!=w and len(v)>=3: return v if len(v)<6 else v[:max(4,len(v)-2)]
    if len(w)>=6: return w[:max(4,len(w)-3)]
    return w[:max(3,len(w)-1)]
NOUNP=set('a an the my your his her our their this that some no any every'.split())
VERBP=set("to i you we they he she will can not don't didn't doesn't won't can't used would could should must let's please".split())
def guess_pos(w,en):
    toks=re.findall(r"[A-Za-z']+",en.lower())
    for i,t in enumerate(toks):
        if form2lem.get(t)==w or t==w:
            if t.endswith('ed') or t.endswith('ing'): return 'verb'
            p=toks[i-1] if i else ''
            if p in NOUNP: return 'noun'
            if p in VERBP: return 'verb'
            if i==0: return 'verb'
    return None
def match(trs,uk,pos=None):
    toks=[t.lower() for t in UKW.findall(uk)]
    hits=[]
    for t in trs:
        parts=[p for p in UKW.findall(t['w']) if len(p)>2]
        if not parts: continue
        st=stem(parts[0])
        best=max((len(os.path.commonprefix([parts[0].lower(),x]))/len(parts[0]) for x in toks if x.startswith(st)),default=0)
        if best: hits.append((best, 1 if pos and t.get('pos')==pos else 0, -len(hits), t['w']))
    return [h[3] for h in sorted(hits,key=lambda h:(-h[1],-h[0],-h[2]))]
used=set();cards=[];stat=collections.Counter()
for w in words:
    r=rank[w];lim=max(r,150)
    def ok(s,extra=0,mx=9): return s['mx']<=lim+extra and s['eid'] not in used and 3<=s['n']<=mx
    c=[s for s in by.get(w,[]) if ok(s)] or [s for s in by.get(w,[]) if ok(s,300,10)]
    trs=K[w]['tr'] if w in K else []
    if not c: stat['no_sentence']+=1; continue
    lit=re.compile(r"\b"+re.escape(w[:max(3,len(w)-1)]),re.I)
    def key(s):
        m=match(trs,s['uk'])
        return (0 if m else 1, 0 if lit.search(s['en']) else 1, abs(s['n']-6), s['mx'], s['en'].startswith('Tom'))
    c.sort(key=key)
    if w in TR and TR[w][1]:
        alt=[s for s in c if TR[w][1] in s['uk'].lower()]
        if alt: c=alt
    best=c[0]; used.add(best['eid'])
    m=match(trs,best['uk'],guess_pos(w,best['en']))
    main = m[0] if m else (trs[0]['w'] if trs else None)
    others=[t['w'] for t in trs if t['w']!=main][:3]
    if w in TR: main,others,m=TR[w][0],(TR[w][2] if TR[w][2] is not None else [o for o in ([main]+others) if o!=TR[w][0]][:3]),['manual']
    stat['matched' if m else ('unverified' if trs else 'no_translation')]+=1
    cards.append(dict(word=w,ngslRank=r,spoken=w in spoken,translation=main,translationVerified=bool(m),translationReviewed=(w in TR),otherMeanings=others,
        definition=defs.get(w) or (voa.get(w) or {}).get('definition'),definitionSource='NGSL' if defs.get(w) else ('VOA' if w in voa else None),
        sentence=best['en'],sentenceTranslation=best['uk'],
        sentenceAuthor=f"tatoeba.org #{best['eid']} ({best['eo']}) & #{best['uid']} ({best['uo']})"))
print(stat, 'cards',len(cards))
json.dump(cards,open('cards1000.json','w'),ensure_ascii=False,indent=1)
