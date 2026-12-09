import json,re,os,shutil,sys
sys.path.insert(0,'/tmp/work')
from emoji_curated import M
R='/home/user/the-languag-e-issue/'
om={e['annotation'].lower():e for e in json.load(open('/tmp/raw/openmoji/package/data/openmoji.json')) if not e['skintone']}
cards=json.load(open('cards1000.json')); sents=json.load(open('sentences1500.json'))
def icon(w): 
    a=M.get(w); return om[a.lower()]['hexcode'] if a else None
def auth(s): # "tatoeba.org #1 (CK) & #2 (deniko)" -> compact
    m=re.findall(r'#(\d+) \(([^)]*)\)',s); return [[int(i),u] for i,u in m]
cards.sort(key=lambda x:(not x['spoken'],x['ngslRank']))
W=[]
for x in cards:
    d=dict(w=x['word'],t=x['translation'],s=x['sentence'],st=x['sentenceTranslation'],a=auth(x['sentenceAuthor']))
    if x['otherMeanings']: d['o']=x['otherMeanings']
    if x['definition']: d['d']=x['definition']; d['ds']=x['definitionSource']
    if icon(x['word']): d['i']=icon(x['word'])
    W.append(d)
rank={x['word']:x['ngslRank'] for x in cards}
S=[]
for x in sents:
    ws=[t for t in re.findall(r"[a-z]+",x['sentence'].lower()) if t in M]
    d=dict(s=x['sentence'],st=x['translation'],a=auth(x['author']))
    if x['tags']: d['g']=x['tags']
    if ws: d['i']=icon(max(ws,key=lambda t:rank.get(t,0)))
    S.append(d)
os.makedirs(R+'public/data/decks',exist_ok=True); os.makedirs(R+'public/data/openmoji',exist_ok=True)
json.dump(W,open(R+'public/data/decks/words.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(S,open(R+'public/data/decks/sentences.json','w'),ensure_ascii=False,separators=(',',':'))
used={d['i'] for d in W+S if 'i' in d}
for h in used: shutil.copy(f'/tmp/raw/openmoji/package/color/svg/{h}.svg',R+f'public/data/openmoji/{h}.svg')
print(len(W),len(S),'icons',len(used),'words with icon',sum('i' in d for d in W),'sentences with icon',sum('i' in d for d in S))
