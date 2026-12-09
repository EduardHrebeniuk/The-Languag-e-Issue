import re,json
t=open('/tmp/raw/voa/wb.txt',encoding='utf-8').read()
pages=t.split('\f')
entries=[]
pat=re.compile(r"^([a-z][a-z'\- ]*?)\s+[–-]\s+((?:n|v|adj|adv|prep|conj|pro|ad|interj)\.(?:\s*,?\s*(?:n|v|adj|adv)\.)*)\s*(.*)$")
for pi,p in enumerate(pages[9:88]):
    lines=p.split('\n')
    # find split column: most common start index of second column
    cols=[[],[]]
    for l in lines:
        m=re.search(r'\S(\s{3,})(\S)',l)
        if m and m.start(2)>25:
            cols[0].append(l[:m.start(2)].strip()); cols[1].append(l[m.start(2):].strip())
        else:
            s=l.strip()
            if not s: cols[0].append('');cols[1].append('');continue
            (cols[1] if len(l)-len(l.lstrip())>25 else cols[0]).append(s)
    for col in cols:
        cur=None
        for s in col:
            m=pat.match(s)
            if m:
                if cur: entries.append(cur)
                cur=[m.group(1).strip(),m.group(2),m.group(3)]
            elif cur and s:
                cur[2]+=' '+s
        if cur: entries.append(cur)
out=[]
for w,pos,d in entries:
    d=re.sub(r'\s+',' ',d).replace('­','').strip()
    ex=re.findall(r'[“"]([^”"]+)[”"]',d)
    out.append(dict(word=w,pos=pos,definition=re.sub(r'\s*\([^)]*[“"][^)]*\)','',d).strip(),examples=ex))
print(len(out)); 
for e in out[:5]+out[700:703]: print(e)
json.dump(out,open('/tmp/work/voa_wordbook.json','w'),ensure_ascii=False,indent=0)
print('with examples',sum(1 for e in out if e['examples']))
