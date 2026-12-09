import sys,json,re
TOP=re.compile(r'"word": "([^"]+)", "lang": "English", "lang_code": "en"')
words=set()
for fn in ['/tmp/raw/ngsl/NGSL_12_stats.csv','/tmp/raw/ngsl/NGSL-Spoken_12_stats.csv']:
    for i,l in enumerate(open(fn,encoding='utf-8-sig')):
        if i: words.add(l.split(',')[0].strip().lower())
for l in open('/tmp/raw/ngsl/SUP_lemmatized.csv',encoding='utf-8-sig'):
    if not l.startswith('##'): words.add(l.split(',')[0].strip().lower())
out=open('/tmp/raw/kaikki/ngsl_uk2.jsonl','w',encoding='utf-8')
n=0
for line in sys.stdin:
    n+=1
    # quick prefilter
    m=TOP.search(line)
    if not m or m.group(1).lower() not in words: continue
    e=json.loads(line)
    if e.get('lang_code')!='en': continue
    tr=[t for t in e.get('translations',[]) if t.get('code')=='uk' or t.get('lang')=='Ukrainian']
    for s in e.get('senses',[]):
        for t in s.get('translations',[]) or []:
            if t.get('code')=='uk' or t.get('lang')=='Ukrainian': tr.append(dict(t,sense=t.get('sense') or (s.get('glosses') or [''])[0]))
    out.write(json.dumps({'word':e['word'],'pos':e.get('pos'),'tr':[{'w':t.get('word'),'sense':t.get('sense'),'tags':t.get('tags')} for t in tr],'glosses':[(s.get('glosses') or [''])[0] for s in e.get('senses',[])][:8], 'forms':[f.get('form') for f in e.get('forms',[])][:30]},ensure_ascii=False)+'\n')
print('lines',n,file=sys.stderr)
