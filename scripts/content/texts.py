"""Готові тексти для Читалки й Бібліотеки → public/data/texts/ready.json.

Джерела (див. README.md поруч):
  /tmp/dl/pb/pb-source/en/*.md   — git clone https://github.com/global-asp/pb-source (StoryWeaver, CC BY 4.0)
  /tmp/dl/voa/lle.json           — уроки VOA Let's Learn English, рівень 1 (voa_lle.py)
  /tmp/raw/ngsl/*.csv            — NGSL 1.2 (lemmatized_for_teaching, stats, SUP)

Рівень тексту рахуємо за NGSL: яка частка слів входить у перші 1000 найчастіших слів
(імена людей і міст не рахуємо). Запуск: python3 -I scripts/content/texts.py <вихідний файл>
"""
import glob, json, os, re, sys

NGSL = '/tmp/raw/ngsl'
rank, form2lem = {}, {}
for i, l in enumerate(open(f'{NGSL}/NGSL_12_stats.csv', encoding='utf-8-sig')):
    if i:
        rank.setdefault(l.split(',')[0].strip().lower(), i)
for name in ('NGSL_12_lemmatized_for_teaching.csv', 'SUP_lemmatized.csv'):
    sup = name.startswith('SUP')
    for l in open(f'{NGSL}/{name}', encoding='utf-8-sig'):
        if l.startswith('##') or not l.strip() or l.startswith('Lemma'):
            continue
        fs = [x.strip().lower() for x in l.strip().split(',') if x.strip()]
        for f in fs:
            form2lem.setdefault(f, fs[0])
        if sup:
            rank.setdefault(fs[0], 1)  # числа, дні, місяці — вважаємо базовими

# Вигуки й звуки: їх не вчать як слова, тож вважаємо знайомими.
EASY = {'oh', 'hey', 'hi', 'bye', 'goodbye', 'okay', 'ok', 'um', 'uh', 'ah', 'ahh', 'hmm', 'hmmm', 'wow', 'yay', 'ooh', 'oops',
        'woo', 'hoo', 'ha', 'mwa', 'yeah', 'mr', 'mrs', 'ms', 'dr', 'pm', 'am'}
CONTR = {"n't": 'not', "'m": 'be', "'re": 'be', "'ve": 'have', "'ll": 'will', "'d": 'would', "'s": None}
WORD = re.compile(r"[A-Za-z]+(?:['’][A-Za-z]+)*")


def lemma(w):
    w = w.lower()
    if w in form2lem:
        return form2lem[w]
    for suf, rep in (('ies', 'y'), ('es', ''), ('s', ''), ('ied', 'y'), ('ed', ''), ('ed', 'e'), ('ing', ''), ('ing', 'e'), ('er', ''), ('est', ''), ('ly', '')):
        if w.endswith(suf) and w[: -len(suf)] + rep in form2lem:
            return form2lem[w[: -len(suf)] + rep]
    return w


def analyse(text, extra_names=()):
    """Частка слів у NGSL-1000 і NGSL-2800, кількість слів, середня довжина речення, складні слова."""
    names = {n.lower() for n in extra_names}
    total = in1k = in3k = 0
    hard = {}
    sentences = [s for s in re.split(r'(?<=[.!?])\s+|\n+', text) if WORD.search(s)]
    for s in sentences:
        for j, m in enumerate(WORD.finditer(s)):
            raw = m.group(0).replace('’', "'")
            low = raw.lower()
            if low in names:
                continue
            parts = []
            if low in ("can't", 'cannot'):
                parts = ['can', 'not']
            elif low == "won't":
                parts = ['will', 'not']
            else:
                mm = re.match(r"^([a-z]+?)(n't|'m|'re|'s|'ve|'ll|'d)$", low)
                parts = [mm.group(1)] + ([CONTR[mm.group(2)]] if CONTR[mm.group(2)] else []) if mm else [low]
            lem = lemma(parts[0])
            # Імʼя: з великої літери не на початку речення і не з NGSL.
            if raw[0].isupper() and j > 0 and lem not in rank:
                continue
            for p in parts:
                lp = lemma(p)
                total += 1
                if lp in EASY:
                    in1k += 1
                    in3k += 1
                    continue
                r = rank.get(lp)
                if r and r <= 1000:
                    in1k += 1
                if r:
                    in3k += 1
                else:
                    hard[lp] = hard.get(lp, 0) + 1
    words = total
    return dict(
        words=words,
        ngsl1k=round(100 * in1k / max(words, 1), 1),
        ngsl=round(100 * in3k / max(words, 1), 1),
        avgSentence=round(words / max(len(sentences), 1), 1),
        hard=sorted(hard, key=lambda k: -hard[k])[:8],
    )


def level(a):
    if a['ngsl1k'] >= 93 and a['avgSentence'] <= 10 and a['words'] <= 450:
        return 'A1'
    if a['ngsl1k'] >= 87:
        return 'A2'
    return 'B1'


TOPIC_WORDS = {
    'games': r'\b(game|games|play(?:ed|ing|s)?|player|win|won|points|ball|cricket|football|baseball|chess|puzzle|team)\b',
    'music': r'\b(music|song|songs|sing|sang|singing|drum|drums|guitar|ukulele|dance|danced|dancing|band|concert|flute)\b',
}


def topic(text, title):
    best, score = 'other', 0
    for t, rx in TOPIC_WORDS.items():
        n = len(re.findall(rx, (title + ' ') * 3 + text, re.I))
        if n > score:
            best, score = t, n
    return best if score >= 4 else 'other'


def stories():
    out = []
    for path in sorted(glob.glob('/tmp/dl/pb/pb-source/en/*.md')):
        raw = open(path, encoding='utf-8').read()
        meta = dict(re.findall(r'^\* (\w+): (.+)$', raw, re.M))
        lic = meta.get('License', '')
        if lic not in ('[CC-BY]', '[Public Domain]'):
            continue
        title = re.search(r'^# (.+)$', raw, re.M).group(1).strip()
        body = raw.split('\n', 1)[1]
        body = re.sub(r'^\* .*$', '', body, flags=re.M)
        pages = [re.sub(r'\s+', ' ', p).strip() for p in body.split('##')]
        pages = [p for p in pages if p]
        text = '\n'.join(pages).replace('“', '"').replace('”', '"')
        if not text:
            continue
        a = analyse(text)
        if not 60 <= a['words'] <= 900:
            continue
        fname = os.path.basename(path)
        credits = [f"Text: {meta['Text']}"] if meta.get('Text') else []
        if meta.get('Translation'):
            credits.append(f"Translation: {meta['Translation']}")
        out.append(dict(
            id='sw-' + fname.split('_')[0],
            title=title,
            body=text,
            source='StoryWeaver (Pratham Books)',
            sourceUrl=f'https://github.com/global-asp/pb-source/blob/master/en/{fname}',
            license='CC BY 4.0' if lic == '[CC-BY]' else 'Public domain',
            author='; '.join(credits) or 'Pratham Books',
            topic=topic(text, title),
            **a,
        ))
    return out


STOP_PREFIX = ('Start the Quiz', 'Listening Quiz', 'Learn the alphabet', '*', 'Note:', 'Special thanks', 'Thanks to', '__', '(The story continues')


def voa():
    out = []
    for o in json.load(open('/tmp/dl/voa/lle.json', encoding='utf-8')):
        lines = []
        for l in o['body']:
            if l.startswith(STOP_PREFIX):
                break
            l = re.sub(r'\s+', ' ', l).strip()
            # Урок 45: рядки пісні This Land Is Your Land (авторське право Woody Guthrie) не беремо.
            if 'This land is your land' in l:
                l = l.split('(sings)')[0] + '(sings a famous song)'
            elif re.match(r'^(Marsha: \(sings\)|BOTH:) ["“]', l):
                continue
            lines.append(l)
        text = '\n'.join(lines).replace('“', '"').replace('”', '"')
        speakers = set(re.findall(r'^([A-Z][\w.\' ]{0,20}?)(?: \([^)]*\))?:', text, re.M))
        speakers |= {w for s in speakers for w in s.split()}
        a = analyse(text, speakers | {'Anna', 'Pete', 'Marsha', 'Caty', 'Ashley', 'Dan', 'Jonathan', 'Kelly', 'Mindy', 'Weaver', 'Irving', 'Amelia', 'Genie', 'Bennett', 'Lincoln', 'Roosevelt', 'Washington', 'D.C', 'DC'})
        n = int(re.search(r'Lesson (\d+)', o['title']).group(1))
        title = re.sub(r'\s+', ' ', o['title']).split(': ', 1)[-1]
        out.append(dict(
            id=f'voa-lle1-{n:02d}',
            title=f"Let's Learn English {n}: {title}",
            body=text,
            source="VOA Learning English — Let's Learn English, Level 1",
            sourceUrl=o['url'],
            license='Public domain',
            author='VOA Learning English',
            topic=topic(text, o['title']),
            lesson=n,
            **a,
        ))
    return sorted(out, key=lambda x: x['lesson'])


def main(dst):
    sw = stories()
    for s in sw:
        s['level'] = level(s)
    # Беремо найлегші історії + ті, що про ігри чи музику (інтереси Едуарда).
    sw.sort(key=lambda s: (-s['ngsl1k'], s['words']))
    picked = [s for s in sw if s['level'] in ('A1', 'A2')][:40]
    picked += [s for s in sw if s['topic'] != 'other' and s not in picked and s['level'] != 'B1']
    lessons = voa()
    for v in lessons:
        v['level'] = level(v)
    items = lessons + sorted(picked, key=lambda s: (s['level'], -s['ngsl1k']))
    for it in items:
        it.pop('avgSentence', None)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    json.dump({'version': 1, 'texts': items}, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    from collections import Counter
    print(len(items), 'texts;', Counter((i['source'][:3], i['level']) for i in items), Counter(i['topic'] for i in items))


if __name__ == '__main__':
    main(sys.argv[1])
