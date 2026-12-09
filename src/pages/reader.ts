// «Читалка»: вставив текст або субтитри → слова підсвічені за статусом, клік — дії зі словом.
import { allCards, allTexts, allWordStatuses, deleteText, getText, newId, putText, putWordStatus, putWordStatuses } from '../db.ts';
import { coverage, sentenceOf, statusOf, stripSubtitles, tokenize, wordKey, type Token } from '../logic/reader.ts';
import { cardStatus } from '../logic/srs.ts';
import { isReadyId, readingMinutes, readyReaderId, readyToReaderText, shortSource, sortReady, type ReadyData, type ReadyText } from '../logic/ready-texts.ts';
import type { Level } from '../types.ts';
import { speak, canSpeak } from '../speech.ts';
import type { ReaderText, WordState } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { icon } from '../icons.ts';

const STATE_NAMES: Record<WordState, string> = { new: 'Нове', learning: 'Вчу', known: 'Знаю' };

/** Чернетка картки для форми «Словника» (передаємо через sessionStorage). */
export interface CardDraft {
  front: string;
  sentence: string;
  source?: string;
  sourceUrl?: string;
  license?: string;
  author?: string;
  returnTo?: string;
}

export function setCardDraft(d: CardDraft): void {
  sessionStorage.setItem('cardDraft', JSON.stringify(d));
}

export function takeCardDraft(): CardDraft | undefined {
  const raw = sessionStorage.getItem('cardDraft');
  if (!raw) return undefined;
  sessionStorage.removeItem('cardDraft');
  try {
    return JSON.parse(raw) as CardDraft;
  } catch {
    return undefined;
  }
}

/** Статуси всіх слів: позначені вручну + слова з карток «Словника». */
export async function loadStatuses(): Promise<Map<string, WordState>> {
  const map = new Map<string, WordState>();
  for (const c of await allCards()) {
    const key = wordKey(c.front.trim());
    if (!/^[a-z']+$/.test(key)) continue; // лише окремі слова
    map.set(key, cardStatus(c) === 'known' ? 'known' : 'learning');
  }
  for (const w of await allWordStatuses()) map.set(w.lemma, w.status);
  return map;
}

let readyData: Promise<ReadyData> | null = null;

/** Готові тексти: файл завантажуємо один раз, далі він лежить у кеші service worker (працює офлайн). */
export function loadReady(): Promise<ReadyData> {
  readyData ??= (async () => {
    const res = await fetch('./data/texts/ready.json');
    if (!res.ok) throw new Error(`Готові тексти: ${res.status}`);
    return (await res.json()) as ReadyData;
  })();
  readyData.catch(() => (readyData = null));
  return readyData;
}

/** Маршрути: #/reader, #/reader/new, #/reader/<id>. Id «ready-…» — готовий текст: при першому відкритті кладемо його в Читалку. */
export async function renderReader(root: HTMLElement, parts: string[]): Promise<void> {
  const [a] = parts;
  if (a === 'new') return renderNew(root);
  if (a) {
    let t = await getText(a);
    if (!t && isReadyId(a)) {
      const r = (await loadReady().catch(() => null))?.texts.find((x) => readyReaderId(x) === a);
      if (r) {
        t = readyToReaderText(r, new Date().toISOString());
        await putText(t);
      }
    }
    if (t) return renderText(root, t);
  }
  return renderList(root);
}

let readyLevel: Level | 'all' = 'all';
let readySource: 'all' | 'VOA' | 'StoryWeaver' = 'all';
let readyShown = 8;

/** Блок «Готові тексти» під списком своїх текстів. */
function readySection(data: ReadyData | null, opened: Map<string, ReaderText>, rerender: () => void): HTMLElement {
  if (!data) return h('p', { class: 'muted small' }, 'Готові тексти не завантажилися. Перевір інтернет і відкрий сторінку ще раз.');
  const chip = (label: string, on: boolean, onclick: () => void) =>
    h('button', { class: `chip ${on ? 'on' : ''}`, 'aria-pressed': on, onclick }, label);
  // Уроки VOA йдуть один за одним — їх показуємо за номером уроку.
  const sorted = readySource === 'VOA' ? [...data.texts].sort((a, b) => (a.lesson ?? 0) - (b.lesson ?? 0)) : sortReady(data.texts);
  const list = sorted.filter(
    (r) => (readyLevel === 'all' || r.level === readyLevel) && (readySource === 'all' || shortSource(r) === readySource),
  );
  const item = (r: ReadyText) => {
    const mine = opened.get(readyReaderId(r));
    const status = mine?.readAt ? `Прочитано · знайомо ${mine.coverage ?? '?'}%` : mine?.coverage !== undefined ? `Відкривав · знайомо ${mine.coverage}%` : '';
    return h('li', {},
      h('a', { class: 'word-item', href: `#/reader/${readyReaderId(r)}` },
        h('span', { class: 'resource-head' }, h('strong', {}, r.title), h('span', { class: 'tag' }, r.level)),
        h('span', { class: 'muted small' }, r.body.slice(0, 80).replace(/\s+/g, ' '), '…'),
        h('span', { class: 'muted tiny' },
          `${shortSource(r)} · ${readingMinutes(r.words)} хв · частих слів ${Math.round(r.ngsl1k)}%`,
          status ? ` · ${status}` : '',
        ),
      ),
    );
  };
  return h('section', { class: 'ready-texts' },
    h('h2', {}, 'Готові тексти'),
    h('p', { class: 'muted small' },
      'Уроки VOA Let’s Learn English і дитячі історії StoryWeaver. Рівень — приблизний: скільки слів із 1000 найчастіших. Для тебе зараз — A1 і A2.',
    ),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Рівень' },
      chip('Усі рівні', readyLevel === 'all', () => { readyLevel = 'all'; rerender(); }),
      ...(['A1', 'A2', 'B1'] as Level[]).map((l) => chip(l, readyLevel === l, () => { readyLevel = l; readyShown = 8; rerender(); })),
    ),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Джерело' },
      chip('Усі джерела', readySource === 'all', () => { readySource = 'all'; rerender(); }),
      chip('Розмови VOA', readySource === 'VOA', () => { readySource = 'VOA'; readyShown = 8; rerender(); }),
      chip('Історії StoryWeaver', readySource === 'StoryWeaver', () => { readySource = 'StoryWeaver'; readyShown = 8; rerender(); }),
    ),
    h('ul', { class: 'word-list' }, ...list.slice(0, readyShown).map(item)),
    list.length > readyShown
      ? h('button', { class: 'btn wide', onclick: () => { readyShown += 12; rerender(); } }, `Показати ще (${list.length - readyShown})`)
      : null,
  );
}

async function renderList(root: HTMLElement): Promise<void> {
  const all = await allTexts();
  const opened = new Map(all.map((t) => [t.id, t]));
  // «Мої тексти» — власні й ті готові, які вже відкривав.
  const texts = all.sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1));
  const ready = await loadReady().catch(() => null);
  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Читалка'),
      h('div', { class: 'muted' }, 'Встав текст або субтитри — побачиш, скільки слів уже знайомі.'),
    ),
    h('a', { class: 'btn primary wide', href: '#/reader/new' }, 'Новий текст'),
    texts.length
      ? h('ul', { class: 'word-list' },
          ...texts.map((t) =>
            h('li', {},
              h('a', { class: 'word-item', href: `#/reader/${t.id}` },
                h('strong', {}, t.title),
                h('span', { class: 'muted small' }, t.body.slice(0, 90).replace(/\s+/g, ' '), t.body.length > 90 ? '…' : ''),
                h('span', { class: 'muted tiny' }, t.coverage !== undefined ? `Знайомо: ${t.coverage}%` : 'Ще не читав', t.source ? ` · ${t.source}` : ''),
              ),
            ),
          ),
        )
      : h('p', { class: 'muted' }, 'Своїх текстів поки немає. Почни з готового нижче або встав свій.'),
    readySection(ready, opened, () => void renderList(root)),
  );
}

async function renderNew(root: HTMLElement, existing?: ReaderText): Promise<void> {
  const title = h('input', { class: 'input', id: 'r-title', type: 'text', value: existing?.title ?? '' }) as HTMLInputElement;
  const body = h('textarea', { class: 'input', id: 'r-body', rows: 10, lang: 'en' }, existing?.body ?? '') as HTMLTextAreaElement;
  const source = h('input', { class: 'input', id: 'r-src', type: 'text', value: existing?.source ?? '', placeholder: 'VOA, StoryWeaver, власне…' }) as HTMLInputElement;
  const url = h('input', { class: 'input', id: 'r-url', type: 'url', value: existing?.sourceUrl ?? '' }) as HTMLInputElement;
  const license = h('input', { class: 'input', id: 'r-lic', type: 'text', value: existing?.license ?? '', placeholder: 'Public domain, CC BY 4.0…' }) as HTMLInputElement;
  const author = h('input', { class: 'input', id: 'r-author', type: 'text', value: existing?.author ?? '' }) as HTMLInputElement;
  const file = h('input', {
    type: 'file',
    class: 'input',
    accept: '.srt,.vtt,.txt,text/plain,text/vtt',
    onchange: async (e: Event) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      body.value = stripSubtitles(await f.text());
      if (!title.value) title.value = f.name.replace(/\.[^.]+$/, '');
    },
  });
  const field = (id: string, label: string, el: HTMLElement) => h('div', { class: 'field' }, h('label', { for: id }, label), el);

  const save = async (e: Event) => {
    e.preventDefault();
    const text = stripSubtitles(body.value);
    if (!text) return toast('Встав текст');
    const t: ReaderText = {
      ...(existing ?? { id: newId(), createdAt: new Date().toISOString() }),
      title: title.value.trim() || text.split(/\s+/).slice(0, 5).join(' '),
      body: text,
      source: source.value.trim() || undefined,
      sourceUrl: url.value.trim() || undefined,
      license: license.value.trim() || undefined,
      author: author.value.trim() || undefined,
    };
    await putText(t);
    location.hash = `#/reader/${t.id}`;
  };

  fill(root,
    h('a', { class: 'muted small', href: '#/reader' }, '← Читалка'),
    h('header', { class: 'page-head' }, h('h1', {}, existing ? 'Редагувати текст' : 'Новий текст')),
    h('form', { class: 'card form', onsubmit: save },
      field('r-title', 'Назва', title),
      field('r-body', 'Текст або субтитри (таймкоди приберуться самі)', body),
      h('div', { class: 'field' }, h('span', { class: 'muted small' }, 'Або файл .srt / .vtt / .txt:'), file),
      h('details', {},
        h('summary', {}, 'Джерело й ліцензія'),
        field('r-src', 'Джерело', source),
        field('r-url', 'Посилання', url),
        field('r-author', 'Автор', author),
        field('r-lic', 'Ліцензія', license),
        h('p', { class: 'muted tiny' }, 'Тексти лежать лише в цьому браузері. Субтитри з YouTube — тільки для себе.'),
      ),
      h('button', { class: 'btn primary wide', type: 'submit' }, 'Зберегти й читати'),
    ),
  );
}

async function renderText(root: HTMLElement, t: ReaderText): Promise<void> {
  const statuses = await loadStatuses();
  const tokens = tokenize(t.body);
  const spans = new Map<string, HTMLElement[]>();
  const covEl = h('div', { class: 'coverage card' });
  const sheet = h('div', { class: 'card sheet', hidden: true, role: 'dialog', 'aria-label': 'Слово' });

  const drawCoverage = () => {
    const c = coverage(tokens, statuses);
    fill(covEl,
      h('div', { class: 'cov-row' },
        h('strong', {}, `Знайомо ${c.percent}%`),
        h('span', { class: 'muted small' }, `орієнтир — 95% · нових слів: ${c.newUnique}`),
      ),
      h('div', { class: 'progress' }, h('span', { style: `width:${c.percent}%` })),
      h('div', { class: 'legend tiny' },
        h('span', { class: 'w new' }, 'нове'), ' ', h('span', { class: 'w learning' }, 'вчу'), ' ', h('span', { class: 'w known' }, 'знаю'),
      ),
    );
    return c;
  };

  const setStatus = async (key: string, s: WordState) => {
    statuses.set(key, s);
    await putWordStatus({ lemma: key, status: s });
    // Перефарбовуємо всі появи слова (і його форм) без перемальовування сторінки.
    for (const [k, list] of spans) {
      const st = statusOf(k, statuses);
      list.forEach((el) => (el.className = `w ${st}`));
    }
    drawCoverage();
  };

  const openSheet = (tok: Token) => {
    const key = tok.key!;
    const sentence = sentenceOf(tokens, tok.sentence);
    const cur = statusOf(key, statuses);
    const buttons = (['new', 'learning', 'known'] as WordState[]).map((s) =>
      h('button', {
        class: `chip ${s === cur ? 'on' : ''}`,
        'aria-pressed': s === cur,
        onclick: async () => {
          await setStatus(key, s);
          openSheet(tok);
        },
      }, STATE_NAMES[s]),
    );
    fill(sheet,
      h('div', { class: 'sheet-head' },
        h('strong', { class: 'answer-big' }, tok.text),
        canSpeak() ? h('button', { class: 'icon-btn', 'aria-label': 'Послухати слово', onclick: () => speak(tok.text, 0.8) }, icon('speak')) : null,
        h('button', { class: 'icon-btn', 'aria-label': 'Закрити', onclick: () => (sheet.hidden = true) }, icon('close')),
      ),
      h('p', { class: 'small' }, sentence, ' ', canSpeak() ? h('button', { class: 'icon-btn', 'aria-label': 'Послухати речення', onclick: () => speak(sentence) }, icon('speak')) : null),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Статус слова' }, ...buttons),
      h('div', { class: 'row' },
        h('button', {
          class: 'btn primary',
          onclick: async () => {
            await setStatus(key, 'learning');
            setCardDraft({
              front: tok.text.replace(/’/g, "'"),
              sentence,
              source: t.source,
              sourceUrl: t.sourceUrl,
              license: t.license,
              author: t.author,
              returnTo: `#/reader/${t.id}`,
            });
            location.hash = '#/words/new';
          },
        }, 'У словник'),
        h('a', { class: 'btn', href: `https://en.wiktionary.org/wiki/${encodeURIComponent(key)}#English`, target: '_blank', rel: 'noopener' }, 'Вікісловник'),
      ),
    );
    sheet.hidden = false;
  };

  const textEl = h('div', { class: 'reader-text', lang: 'en' });
  for (const tok of tokens) {
    if (!tok.word) {
      textEl.append(tok.text);
      continue;
    }
    const el = h('span', { class: `w ${statusOf(tok.key!, statuses)}`, role: 'button', tabindex: 0 }, tok.text);
    el.addEventListener('click', () => openSheet(tok));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') openSheet(tok);
    });
    spans.set(tok.key!, [...(spans.get(tok.key!) ?? []), el]);
    textEl.append(el);
  }

  const c = drawCoverage();
  fill(root,
    h('a', { class: 'muted small', href: '#/reader' }, '← Читалка'),
    h('header', { class: 'page-head' }, h('h1', {}, t.title)),
    covEl,
    h('section', { class: 'card' }, textEl),
    t.source || t.license
      ? h('p', { class: 'muted tiny' }, [t.source, t.author, t.license].filter(Boolean).join(' · '), ' ', t.sourceUrl ? h('a', { href: t.sourceUrl, target: '_blank', rel: 'noopener' }, 'джерело') : null)
      : null,
    h('div', { class: 'row' },
      h('button', {
        class: 'btn primary',
        onclick: async () => {
          const fresh = [...new Set(tokens.filter((x) => x.word && statusOf(x.key!, statuses) === 'new').map((x) => x.key!))];
          if (fresh.length && confirm(`Позначити решту нових слів (${fresh.length}) як «знаю»? Можна буде змінити.`)) {
            fresh.forEach((k) => statuses.set(k, 'known'));
            await putWordStatuses(fresh.map((k) => ({ lemma: k, status: 'known' })));
          }
          const cov = coverage(tokens, statuses);
          await putText({ ...t, coverage: cov.percent, readAt: new Date().toISOString() });
          toast(`Прочитано. Знайомо ${cov.percent}%`);
          void renderText(root, (await getText(t.id))!);
        },
      }, 'Прочитав'),
      h('button', { class: 'btn', onclick: () => void renderNew(root, t) }, 'Редагувати'),
    ),
    h('p', { class: 'muted tiny' }, '«Прочитав» позначає всі ще нові слова як знайомі — так позначати слова швидше.'),
    h('button', {
      class: 'btn ghost',
      onclick: async () => {
        if (!confirm('Видалити цей текст?')) return;
        await deleteText(t.id);
        location.hash = '#/reader';
      },
    }, 'Видалити текст'),
    sheet,
  );
  if (t.coverage === undefined) await putText({ ...t, coverage: c.percent });
}
