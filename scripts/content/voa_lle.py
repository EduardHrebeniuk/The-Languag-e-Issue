"""Уроки VOA Let's Learn English (рівень 1): сторінки → /tmp/dl/voa/lle.json.

Сторінки качаємо зі списку https://learningenglish.voanews.com/p/5644.html у /tmp/dl/voa/pages/<md5>.html,
map.txt — рядки «<md5> /a/<адреса уроку>». Запуск: python3 -I voa_lle.py map.txt lle.json
"""
import re,html,sys,json
STOP={'Quiz','Share','Learning Strategy','Writing','New Words','Words in This Story','Speaking','Pronunciation','Test Your Understanding','Download the VOA Learning English Word Book','Activity','Grammar'}
out=[]
for line in open(sys.argv[1]):
    n,u=line.split()
    s=open(f'/tmp/dl/voa/pages/{n}.html').read()
    s=re.sub(r'<(script|style).*?</\1>','',s,flags=re.S)
    title=html.unescape(re.search(r'<title>([^<]*)',s).group(1)).split(' - VOA')[0].strip()
    i=s.find('class="wsw"'); t=s[i:]
    t=re.sub(r'<(p|br|h\d|div|li)[^>]*>','\n',t); t=re.sub(r'<[^>]+>','',t); t=html.unescape(t)
    L=[l.strip().replace('​','') for l in t.split('\n')]; L=[l for l in L if l]
    try: c=L.index('Conversation')
    except ValueError: c=0
    try: p=c+L[c:].index('Pop-out player')+1
    except ValueError: p=None
    body=[]
    if p:
        for l in L[p:]:
            if l in STOP or l.startswith('Quiz') or l.startswith('Lesson ') and ':' in l and len(l)<60: break
            body.append(l)
    out.append(dict(url='https://learningenglish.voanews.com'+u,title=title,body=body))
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
for o in out: print(len(o['body']), sum(len(x.split()) for x in o['body']), o['title'][:70], '|', (o['body'][:1] or [''])[0][:60])
