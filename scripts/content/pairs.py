import csv,sys,collections
R='/tmp/raw/tatoeba/'
csv.field_size_limit(10**9)
def load(fn):
    d={}
    with open(R+fn,encoding='utf-8') as f:
        for line in f:
            p=line.rstrip('\n').split('\t')
            d[p[0]]=(p[2],p[3])
    return d
eng=load('eng_sentences_detailed.tsv'); ukr=load('ukr_sentences_detailed.tsv')
native=collections.defaultdict(set)
for line in open(R+'user_languages.csv',encoding='utf-8'):
    p=line.rstrip('\n').split('\t')
    if len(p)>=3 and p[1]=='5': native[p[0]].add(p[2])
audio={}
for line in open(R+'sentences_with_audio.csv',encoding='utf-8'):
    p=line.rstrip('\n').split('\t')
    if len(p)>=4: audio.setdefault(p[1],[]).append((p[0],p[2],p[3],p[4] if len(p)>4 else ''))
pairs=[];c=collections.Counter()
for line in open(R+'ukr-eng_links.tsv'):
    u,e=line.split()
    if u not in ukr or e not in eng: c['missing']+=1;continue
    c['all']+=1
    eo=eng[e][1]; uo=ukr[u][1]
    ok=eo in native['eng'] and uo in native['ukr']
    if ok: c['native']+=1; pairs.append((e,eng[e][0],eo,u,ukr[u][0],uo))
print(c)
print('unique eng (native pairs):',len({p[0] for p in pairs}))
lic=collections.Counter(a[2] for p in pairs for a in audio.get(p[0],[]))
print('eng audio licenses in pairs:',lic.most_common(10))
print('eng sentences with any audio:',sum(1 for e in {p[0] for p in pairs} if e in audio))
import pickle;pickle.dump((pairs,audio),open('pairs.pkl','wb'))
