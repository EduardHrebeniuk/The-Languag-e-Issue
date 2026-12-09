// «Словник»: огляд, повтори (FSRS), додавання й редагування карток, імпорт з Anki.
import { allCards, allReviews, deleteCard, getCard, getMeta, newId, putCard, putCards, saveReview, setMeta } from '../db.ts';
import { cleanField, clozeAnswer, parseDelimited, type ParsedTable } from '../logic/anki.ts';
import { dateKey } from '../logic/day.ts';
import {
  DEFAULT_LIMITS,
  GRADE_NAMES,
  KIND_NAMES,
  applyGrade,
  buildQueue,
  cardStatus,
  containsWord,
  isNew,
  newFsrsState,
  previewIntervals,
  recallRate,
  type Grade,
  type Limits,
} from '../logic/srs.ts';
import type { Card, CardKind, DeckId, Review } from '../types.ts';
import { DECK_NAMES, DEFAULT_DECK_SETTINGS, deckProgress, itemToCard, planTopUp, type DeckData, type DeckSettings } from '../logic/decks.ts';
import { fill, h, toast } from '../ui.ts';
import { icon } from '../icons.ts';
import { cardBack, cardFront, highlighted, searchImages, sourceLine } from './card-ui.ts';
import { takeCardDraft } from './reader.ts';

export async function getLimits(): Promise<Limits> {
  return { ...DEFAULT_LIMITS, ...((await getMeta<Partial<Limits>>('srsLimits')) ?? {}) };
}

// ---- Готові колоди ----

let deckData: Promise<DeckData> | null = null;

/** Завантажує колоди один раз (файли потім лежать у кеші service worker — працюють без інтернету). */
function loadDecks(): Promise<DeckData> {
  deckData ??= (async () => {
    const get = async (name: string) => {
      const res = await fetch(`./data/decks/${name}.json`);
      if (!res.ok) throw new Error(`Колода ${name}: ${res.status}`);
      return res.json();
    };
    const [words, sentences] = await Promise.all([get('words'), get('sentences')]);
    return { words, sentences } as DeckData;
  })();
  deckData.catch(() => (deckData = null));
  return deckData;
}

export async function getDeckSettings(): Promise<DeckSettings> {
  return { ...DEFAULT_DECK_SETTINGS, ...((await getMeta<Partial<DeckSettings>>('deckSettings')) ?? {}) };
}

/**
 * Додає в Словник кілька наступних карток із колод — рівно стільки, щоб нових «в очікуванні»
 * було не більше, ніж нових на день. Решта колоди чекає у файлі й ніде не рахується як борг.
 */
export async function ensureDeckCards(): Promise<void> {
  const [cards, limits, settings] = await Promise.all([allCards(), getLimits(), getDeckSettings()]);
  const pending = cards.filter((c) => c.deck && settings[c.deck] && isNew(c)).length;
  if (pending >= limits.newPerDay) return;
  let data: DeckData;
  try {
    data = await loadDecks();
  } catch {
    return; // немає інтернету при першому запуску — спробуємо наступного разу
  }
  const picks = planTopUp(data, new Set(cards.map((c) => c.id)), pending, limits.newPerDay, settings);
  if (!picks.length) return;
  const now = Date.now();
  const st = await newFsrsState(new Date(now));
  await putCards(picks.map((p, i) => itemToCard(p.deck, p.item, st.fsrs, st.due, new Date(now + i).toISOString())));
}

export type ReviewFilter = DeckId | 'own';

const FILTER_NAMES: Record<ReviewFilter, string> = { ...DECK_NAMES, own: 'Мої картки' };

function matchesFilter(c: Card, f?: ReviewFilter): boolean {
  if (!f) return true;
  return f === 'own' ? !c.deck : c.deck === f;
}

/** Маршрути: #/words, #/words/review, #/words/review/<words|sentences|own>, #/words/new, #/words/edit/<id>, #/words/import, #/words/list */
export async function renderWords(root: HTMLElement, parts: string[]): Promise<void> {
  const [a, b] = parts;
  if (a === 'review') return renderReview(root, b && b in FILTER_NAMES ? (b as ReviewFilter) : undefined);
  if (a === 'new') return renderForm(root);
  if (a === 'edit' && b) return renderForm(root, await getCard(b));
  if (a === 'import') return renderImport(root);
  if (a === 'list') return renderList(root);
  return renderHome(root);
}

/** Скільки карток чекає сьогодні (для екрана «Сьогодні»). */
export async function todayCount(): Promise<number> {
  await ensureDeckCards();
  const q = buildQueue(await allCards(), await allReviews(), new Date(), await getLimits());
  return q.due.length + q.fresh.length;
}

// ---- Огляд ----

async function renderHome(root: HTMLElement): Promise<void> {
  await ensureDeckCards();
  const [cards, reviews, limits, deckSettings] = await Promise.all([allCards(), allReviews(), getLimits(), getDeckSettings()]);
  const decks = await loadDecks().catch(() => null);
  const q = buildQueue(cards, reviews, new Date(), limits);
  const counts = { new: 0, learning: 0, known: 0 };
  cards.forEach((c) => counts[cardStatus(c)]++);
  const weekAgo = dateKey(new Date(Date.now() - 6 * 86400000));
  const rate = recallRate(reviews, weekAgo);
  const pct = rate.total ? Math.round((rate.ok / rate.total) * 100) : null;
  const todayN = q.due.length + q.fresh.length;

  const newSelect = h('select', {
    class: 'input',
    id: 'new-per-day',
    onchange: async (e: Event) => {
      const v = Number((e.target as HTMLSelectElement).value);
      await setMeta('srsLimits', { ...limits, newPerDay: v });
      toast(`Нових на день: ${v}`);
      void renderHome(root);
    },
  }, ...[0, 3, 5, 10, 15, 20].map((n) => h('option', { value: n, selected: n === limits.newPerDay }, String(n))));

  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Словник'),
      h('div', { class: 'muted' }, 'Картки з реченнями. Програма сама вирішує, коли їх повторити.'),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Сьогодні'),
      todayN
        ? h('p', {}, `Повторити: ${q.due.length}. Нових: ${q.fresh.length}.`)
        : h('p', { class: 'muted' }, cards.length ? 'На сьогодні все. Нові повтори з’являться самі.' : 'Карток поки немає — додай першу або імпортуй з Anki.'),
      q.waiting ? h('p', { class: 'muted small' }, `Ще ${q.waiting} почекають до завтра — це нормально, боргу немає.`) : null,
      todayN ? h('a', { class: 'btn primary wide', href: '#/words/review' }, 'Почати повтор') : null,
    ),
    pct !== null && pct < 80
      ? h('div', { class: 'card soft small' }, `За тиждень ти згадав ${pct}% карток. Можна брати менше нових слів на день — тоді повтори йтимуть легше.`)
      : null,
    deckSection(root, cards, reviews, limits, deckSettings, decks),
    h('section', { class: 'card' },
      h('h2', {}, 'Накопичено'),
      h('dl', { class: 'stats' },
        h('dt', {}, 'Нові'), h('dd', {}, String(counts.new)),
        h('dt', {}, 'Вчу'), h('dd', {}, String(counts.learning)),
        h('dt', {}, 'Знаю'), h('dd', {}, String(counts.known)),
        h('dt', {}, 'Згадано за 7 днів'), h('dd', {}, pct === null ? '—' : `${pct}%`),
      ),
      h('p', { class: 'muted small' }, '«Знаю» — наступний повтор не раніше ніж через 3 тижні.'),
    ),
    h('div', { class: 'row' },
      h('a', { class: 'btn', href: '#/words/new' }, 'Додати картку'),
      h('a', { class: 'btn', href: '#/words/list' }, `Усі картки (${cards.length})`),
    ),
    h('section', { class: 'card' },
      h('h2', {}, h('label', { for: 'new-per-day' }, 'Нових карток на день')),
      newSelect,
      h('p', { class: 'muted small' }, 'Пропущене не накопичується: повторів на день не більше ', String(limits.reviewsPerDay), '.'),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Імпорт з Anki'),
      h('p', { class: 'small' }, 'Файл .txt / .csv / .tsv з Anki: File → Export → «Notes in Plain Text».'),
      h('a', { class: 'btn wide', href: '#/words/import' }, 'Імпортувати'),
    ),
  );
}

/** Блок «Готові колоди»: що вже додано, вмикання колод і повтор лише однієї колоди. */
function deckSection(root: HTMLElement, cards: Card[], reviews: Review[], limits: Limits, settings: DeckSettings, decks: DeckData | null): HTMLElement {
  const now = new Date();
  const totals: Record<DeckId, number | null> = { words: decks?.words.length ?? null, sentences: decks?.sentences.length ?? null };
  const toggle = async (deck: DeckId, on: boolean) => {
    await setMeta('deckSettings', { ...settings, [deck]: on });
    if (!on) {
      // Ще не бачені картки вимкненої колоди прибираємо — їх легко додати знову.
      for (const c of cards) if (c.deck === deck && isNew(c)) await deleteCard(c.id);
    }
    toast(on ? `Колода «${DECK_NAMES[deck]}» увімкнена` : `Колода «${DECK_NAMES[deck]}» на паузі`);
    void renderHome(root);
  };
  const row = (f: ReviewFilter) => {
    const own = f === 'own';
    const list = cards.filter((c) => matchesFilter(c, f));
    const q = buildQueue(list, reviews, now, limits);
    const n = q.due.length + q.fresh.length;
    const added = own ? list.length : deckProgress(cards, f as DeckId);
    const total = own ? null : totals[f as DeckId];
    return h('div', { class: 'deck-row' },
      h('div', {},
        h('strong', {}, FILTER_NAMES[f]),
        h('div', { class: 'muted tiny' }, own ? `${added} карток` : `у вивченні: ${added}${total ? ` з ${total}` : ''}`),
      ),
      own ? h('span') : h('label', { class: 'switch small' },
        h('input', { type: 'checkbox', checked: settings[f as DeckId], onchange: (e: Event) => void toggle(f as DeckId, (e.target as HTMLInputElement).checked) }),
        ' нові',
      ),
      n ? h('a', { class: 'btn small', href: `#/words/review/${f}` }, `Повтор (${n})`) : h('span', { class: 'muted tiny' }, 'на сьогодні все'),
    );
  };
  return h('section', { class: 'card' },
    h('h2', {}, 'Колоди'),
    h('p', { class: 'muted small' }, 'На «Сьогодні» всі колоди йдуть однією чергою. Тут можна повторити лише одну.'),
    row('words'),
    row('sentences'),
    row('own'),
    h('p', { class: 'muted tiny' }, 'Нові з колод: 2 слова, потім 1 речення. Поставиш колоду на паузу — нові з неї не додаються.'),
  );
}

// ---- Повтор ----

async function renderReview(root: HTMLElement, filter?: ReviewFilter): Promise<void> {
  await ensureDeckCards();
  const [allList, reviews, limits] = await Promise.all([allCards(), allReviews(), getLimits()]);
  const cards = allList.filter((c) => matchesFilter(c, filter));
  const q = buildQueue(cards, reviews, new Date(), limits);
  // Нові вкраплюємо між старими: після кожних 3 повторів — одна нова.
  const queue: Card[] = [];
  const due = [...q.due];
  const fresh = [...q.fresh];
  while (due.length || fresh.length) {
    queue.push(...due.splice(0, 3));
    if (fresh.length) queue.push(fresh.shift()!);
  }
  let done = 0;
  let again = 0;

  const show = async () => {
    const card = queue.shift();
    if (!card) return finish();
    const intervals = await previewIntervals(card);
    const answerArea = h('div', { class: 'feedback' });
    const typed = card.kind === 'cloze'
      ? (h('input', { class: 'input', type: 'text', lang: 'en', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Впиши слово (необов’язково)', 'aria-label': 'Пропущене слово' }) as HTMLInputElement)
      : null;
    const reveal = h('button', { class: 'btn primary wide' }, 'Показати відповідь') as HTMLButtonElement;

    const grade = async (g: Grade) => {
      const res = await applyGrade(card, g);
      await saveReview(res.card, res.review);
      done++;
      if (g === 1) again++;
      // Якщо картку треба показати ще раз за кілька хвилин — ставимо в кінець черги.
      if (new Date(res.card.due).getTime() - Date.now() < 20 * 60000) queue.push(res.card);
      void show();
      window.scrollTo(0, 0);
    };

    reveal.onclick = () => {
      reveal.remove();
      if (typed) typed.disabled = true;
      const guess = typed?.value.trim().toLowerCase();
      fill(answerArea,
        guess ? h('p', { class: 'small' }, guess === card.front.toLowerCase() ? 'Вписано правильно ✓' : `Ти вписав: ${typed!.value.trim()}`) : null,
        h('section', { class: 'card' }, cardBack(card)),
        h('div', { class: 'grades', role: 'group', 'aria-label': 'Наскільки легко згадав' },
          ...([1, 2, 3, 4] as Grade[]).map((g) =>
            h('button', { class: `btn grade g${g} ${g === 3 ? 'primary' : ''}`, onclick: () => void grade(g) },
              h('span', {}, GRADE_NAMES[g]),
              h('span', { class: 'muted tiny' }, intervals[g]),
            ),
          ),
        ),
      );
    };
    typed?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') reveal.click();
    });

    fill(root,
      h('header', { class: 'drill-head' },
        h('a', { class: 'muted small', href: '#/words' }, '← Словник'),
        h('div', { class: 'muted small' }, filter ? `${FILTER_NAMES[filter]} · ` : '', `Зроблено: ${done} · у черзі: ${queue.length + 1}`),
      ),
      h('section', { class: 'card' }, h('div', { class: 'tag' }, KIND_NAMES[card.kind]), cardFront(card)),
      typed,
      reveal,
      answerArea,
      h('a', { class: 'link-btn', href: '#/words' }, 'Досить на сьогодні'),
    );
  };

  const finish = () => {
    fill(root,
      h('section', { class: 'card done-card' },
        h('div', { class: 'done-icon' }, icon(done ? 'check' : 'sprout')),
        h('h1', {}, done ? 'Повтор завершено' : 'На сьогодні карток немає'),
        done ? h('p', {}, `Відповідей: ${done}. «Знову»: ${again}.`) : null,
        q.waiting ? h('p', { class: 'muted small' }, `${q.waiting} карток почекають до завтра.`) : null,
      ),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary', href: '#/words' }, 'До словника'),
        h('a', { class: 'btn', href: '#/today' }, 'Сьогодні'),
      ),
    );
  };

  await show();
}

// ---- Додавання й редагування ----

const KIND_HELP: Record<CardKind, string> = {
  word: 'Слово виділяється в реченні — треба згадати переклад.',
  cloze: 'Слово ховається в реченні — треба згадати, яке воно.',
  chunk: 'Готова фраза: бачиш переклад — згадуєш фразу англійською.',
  grammar: 'Правильне речення: бачиш українською — кажеш англійською.',
  sentence: 'Ціле речення: читаєш англійською — згадуєш, про що воно.',
};

async function renderForm(root: HTMLElement, existing?: Card): Promise<void> {
  // Чернетка з Читалки: слово + речення + джерело.
  const draft = existing ? undefined : takeCardDraft();
  let kind: CardKind = existing?.kind ?? 'word';
  let imageUrl = existing?.imageUrl;
  let imageAttribution = existing?.imageAttribution;

  const field = (id: string, label: string, value = '', attrs: Record<string, unknown> = {}, area = false) => {
    const input = area
      ? (h('textarea', { class: 'input', id, rows: 2, ...attrs }, value) as HTMLTextAreaElement)
      : (h('input', { class: 'input', id, type: 'text', value, ...attrs }) as HTMLInputElement);
    return { input, el: h('div', { class: 'field' }, h('label', { for: id }, label), input) };
  };

  const front = field('f-front', 'Слово або фраза (англійською)', existing?.front ?? draft?.front, { lang: 'en', autocapitalize: 'none' });
  const sentence = field('f-sentence', 'Речення з контексту', existing?.sentence ?? draft?.sentence, { lang: 'en' }, true);
  const translation = field('f-tr', 'Переклад слова / фрази', existing?.translation);
  const sentenceTr = field('f-str', 'Переклад речення (необов’язково)', existing?.sentenceTranslation);
  const tags = field('f-tags', 'Мітки через кому (необов’язково)', existing?.tags.join(', '));
  const source = field('f-source', 'Звідки (відео, текст, пісня)', existing?.source && existing.source !== 'own' ? existing.source : draft?.source);
  const sourceUrl = field('f-url', 'Посилання на джерело (необов’язково)', existing?.sourceUrl ?? draft?.sourceUrl, { type: 'url', inputmode: 'url' });
  const license = field('f-lic', 'Ліцензія джерела (якщо стороннє: CC BY, суспільне надбання…)', existing?.license ?? draft?.license);
  const author = field('f-author', 'Автор (для атрибуції)', existing?.author ?? draft?.author);
  const help = h('p', { class: 'muted small' }, KIND_HELP[kind]);
  const imgBox = h('div', { class: 'img-box' });

  const kindChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Тип картки' });
  const drawKinds = () =>
    fill(kindChips, ...(Object.keys(KIND_NAMES) as CardKind[]).map((k) =>
      h('button', { type: 'button', class: `chip ${k === kind ? 'on' : ''}`, 'aria-pressed': k === kind, onclick: () => { kind = k; help.textContent = KIND_HELP[k]; drawKinds(); } }, KIND_NAMES[k]),
    ));
  drawKinds();

  const drawImage = () => {
    fill(imgBox,
      imageUrl
        ? h('figure', { class: 'card-img' },
            h('img', { src: imageUrl, alt: '', referrerpolicy: 'no-referrer' }),
            h('figcaption', { class: 'muted tiny' }, imageAttribution ?? ''),
            h('button', { type: 'button', class: 'link-btn', onclick: () => { imageUrl = undefined; imageAttribution = undefined; drawImage(); } }, 'Прибрати картинку'),
          )
        : h('button', { type: 'button', class: 'btn', onclick: () => void pickImage() }, 'Знайти картинку (Openverse)'),
    );
  };

  const pickImage = async () => {
    const q = front.input.value.trim();
    if (!q) {
      toast('Спершу впиши слово');
      return;
    }
    fill(imgBox, h('p', { class: 'muted small' }, 'Шукаю…'));
    try {
      const found = await searchImages(q);
      if (!found.length) {
        fill(imgBox, h('p', { class: 'muted small' }, 'Нічого не знайшлося.'), h('button', { type: 'button', class: 'link-btn', onclick: drawImage }, 'Назад'));
        return;
      }
      fill(imgBox,
        h('p', { class: 'muted small' }, 'Обери картинку (лише відкриті ліцензії):'),
        h('div', { class: 'img-grid' },
          ...found.map((f) =>
            h('button', { type: 'button', class: 'img-pick', title: f.attribution, onclick: () => { imageUrl = f.thumb; imageAttribution = f.attribution; drawImage(); } },
              h('img', { src: f.thumb, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }),
            ),
          ),
        ),
        h('button', { type: 'button', class: 'link-btn', onclick: drawImage }, 'Скасувати'),
      );
    } catch {
      fill(imgBox, h('p', { class: 'muted small' }, 'Пошук не вдався — можливо, немає інтернету.'), h('button', { type: 'button', class: 'link-btn', onclick: drawImage }, 'Назад'));
    }
  };
  drawImage();

  const save = async (e: Event) => {
    e.preventDefault();
    const f = front.input.value.trim();
    let s = sentence.input.value.trim();
    const tr = translation.input.value.trim();
    if (!f) return toast('Впиши слово або фразу');
    if (!tr) return toast('Впиши переклад');
    if (kind === 'word' || kind === 'cloze') {
      if (!s) return toast('Потрібне речення з контексту');
      if (!containsWord(s, f)) return toast('Слово має бути в реченні точно в такій формі');
    }
    if (!s) s = f;
    const src = source.input.value.trim();
    const base = existing ?? { id: newId(), createdAt: new Date().toISOString(), ...(await newFsrsState()) };
    const card: Card = {
      ...base,
      kind,
      front: f,
      sentence: s,
      translation: tr,
      sentenceTranslation: sentenceTr.input.value.trim() || undefined,
      tags: tags.input.value.split(',').map((t) => t.trim()).filter(Boolean),
      source: src || existing?.source || 'own',
      sourceUrl: sourceUrl.input.value.trim() || undefined,
      license: license.input.value.trim() || undefined,
      author: author.input.value.trim() || undefined,
      imageUrl,
      imageAttribution,
    } as Card;
    await putCard(card);
    toast(existing ? 'Картку збережено' : 'Картку додано');
    if (existing) location.hash = '#/words/list';
    else if (draft?.returnTo) location.hash = draft.returnTo;
    else void renderForm(root);
  };

  fill(root,
    h('a', { class: 'muted small', href: draft?.returnTo ?? '#/words' }, draft?.returnTo ? '← Назад до тексту' : '← Словник'),
    h('header', { class: 'page-head' }, h('h1', {}, existing ? 'Редагувати картку' : 'Нова картка')),
    draft ? h('p', { class: 'muted small' }, 'Слово й речення взято з тексту. Допиши переклад.') : null,
    h('form', { class: 'card form', onsubmit: save },
      kindChips,
      help,
      front.el,
      sentence.el,
      translation.el,
      sentenceTr.el,
      h('details', {},
        h('summary', {}, 'Картинка, джерело, мітки'),
        imgBox,
        source.el,
        sourceUrl.el,
        author.el,
        license.el,
        tags.el,
        h('p', { class: 'muted tiny' }, 'Ліцензії NC («некомерційне») і матеріали без ліцензії не додаємо.'),
      ),
      h('button', { class: 'btn primary wide', type: 'submit' }, existing ? 'Зберегти' : 'Додати'),
    ),
    existing
      ? h('button', {
          class: 'btn ghost',
          onclick: async () => {
            if (!confirm('Видалити картку? Історію повторів буде втрачено.')) return;
            await deleteCard(existing.id);
            location.hash = '#/words/list';
          },
        }, 'Видалити картку')
      : null,
  );
}

// ---- Список ----

let search = '';

async function renderList(root: HTMLElement): Promise<void> {
  const cards = (await allCards()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const list = h('ul', { class: 'word-list' });
  const draw = () => {
    const q = search.trim().toLowerCase();
    const visible = cards.filter((c) => !q || `${c.front} ${c.sentence} ${c.translation} ${c.tags.join(' ')}`.toLowerCase().includes(q));
    fill(list,
      ...visible.slice(0, 200).map((c) =>
        h('li', {},
          h('a', { class: 'word-item', href: `#/words/edit/${c.id}` },
            h('span', {}, h('strong', {}, c.front), ' — ', c.translation),
            h('span', { class: 'muted small' }, highlighted(c.sentence, c.front)),
            h('span', { class: 'muted tiny' }, KIND_NAMES[c.kind], ' · ', { new: 'нова', learning: 'вчу', known: 'знаю' }[cardStatus(c)]),
            sourceLine(c),
          ),
        ),
      ),
      visible.length > 200 ? h('li', { class: 'muted small' }, `…і ще ${visible.length - 200}. Уточни пошук.`) : null,
      visible.length ? null : h('li', { class: 'muted' }, 'Нічого не знайдено.'),
    );
  };
  const input = h('input', {
    class: 'input',
    type: 'search',
    placeholder: 'Пошук слова, перекладу, мітки…',
    'aria-label': 'Пошук',
    value: search,
    oninput: (e: Event) => { search = (e.target as HTMLInputElement).value; draw(); },
  });
  draw();
  fill(root,
    h('a', { class: 'muted small', href: '#/words' }, '← Словник'),
    h('header', { class: 'page-head' }, h('h1', {}, `Усі картки (${cards.length})`)),
    input,
    list,
  );
}

// ---- Імпорт з Anki ----

async function renderImport(root: HTMLElement): Promise<void> {
  const area = h('div', { class: 'import-area' });
  const fileInput = h('input', {
    type: 'file',
    accept: '.txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values',
    class: 'input',
    onchange: async (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const table = parseDelimited(await file.text());
      if (!table.rows.length) {
        fill(area, h('p', {}, 'У файлі не знайшлося рядків.'));
        return;
      }
      showMapping(area, table, file.name);
    },
  });
  fill(root,
    h('a', { class: 'muted small', href: '#/words' }, '← Словник'),
    h('header', { class: 'page-head' }, h('h1', {}, 'Імпорт з Anki')),
    h('section', { class: 'card small' },
      h('p', {}, 'У програмі Anki на комп’ютері: File → Export → формат «Notes in Plain Text (.txt)». Також підійде будь-який CSV / TSV.'),
      h('p', { class: 'muted' }, 'Картинки й звуки з Anki не переносяться — лише текст.'),
    ),
    fileInput,
    area,
  );
}

function showMapping(area: HTMLElement, table: ParsedTable, fileName: string): void {
  const width = Math.max(...table.rows.map((r) => r.length));
  const names = Array.from({ length: width }, (_, i) => table.columns?.[i] ?? `Колонка ${i + 1}`);
  const sample = table.rows[0];
  const guess = (re: RegExp, fallback: number) => {
    const i = names.findIndex((n) => re.test(n));
    return i >= 0 ? i : fallback;
  };
  const opts = (sel: number, allowNone: boolean) => [
    ...(allowNone ? [h('option', { value: -1, selected: sel === -1 }, '— немає —')] : []),
    ...names.map((n, i) => h('option', { value: i, selected: i === sel }, `${n}: ${cleanField(sample[i] ?? '').slice(0, 30)}`)),
  ];
  const select = (id: string, label: string, sel: number, allowNone: boolean) => {
    const s = h('select', { class: 'input', id }, ...opts(sel, allowNone)) as HTMLSelectElement;
    return { s, el: h('div', { class: 'field' }, h('label', { for: id }, label), s) };
  };
  const fFront = select('m-front', 'Слово / фраза (англійською)', guess(/front|word|слово|text/i, 0), false);
  const fBack = select('m-back', 'Переклад', guess(/back|transl|переклад/i, Math.min(1, width - 1)), false);
  const fSentence = select('m-sent', 'Речення з контексту', guess(/sentence|example|context|речення/i, width > 2 ? 2 : -1), true);
  const fSentTr = select('m-str', 'Переклад речення', -1, true);
  let kind: CardKind = 'word';
  const kindSel = h('select', { class: 'input', id: 'm-kind', onchange: (e: Event) => (kind = (e.target as HTMLSelectElement).value as CardKind) },
    ...(Object.keys(KIND_NAMES) as CardKind[]).map((k) => h('option', { value: k, selected: k === kind }, KIND_NAMES[k])),
  );
  const result = h('div', { class: 'feedback' });

  const run = async () => {
    const existing = await allCards();
    const seen = new Set(existing.map((c) => `${c.front.toLowerCase()}|${c.sentence.toLowerCase()}`));
    const now = new Date();
    const out: Card[] = [];
    let skipped = 0;
    let noSentence = 0;
    for (const [i, row] of table.rows.entries()) {
      const rawFront = row[Number(fFront.s.value)] ?? '';
      let front = cleanField(rawFront);
      const translation = cleanField(row[Number(fBack.s.value)] ?? '');
      const si = Number(fSentence.s.value);
      let sentence = si >= 0 ? cleanField(row[si] ?? '') : '';
      // Cloze з Anki: {{c1::слово}} у реченні.
      const hidden = clozeAnswer(rawFront) ?? (si >= 0 ? clozeAnswer(row[si] ?? '') : undefined);
      let k = kind;
      if (hidden) {
        sentence = sentence || front;
        front = hidden;
        k = 'cloze';
      }
      if (!front || !translation) {
        skipped++;
        continue;
      }
      if (!sentence) {
        sentence = front;
        noSentence++;
      }
      if ((k === 'word' || k === 'cloze') && !containsWord(sentence, front)) k = 'chunk';
      const key = `${front.toLowerCase()}|${sentence.toLowerCase()}`;
      if (seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      const sti = Number(fSentTr.s.value);
      // createdAt з кроком у 1 мс — щоб нові картки йшли в порядку файла.
      const createdAt = new Date(now.getTime() + i).toISOString();
      out.push({
        id: newId(),
        kind: k,
        front,
        sentence,
        translation,
        sentenceTranslation: sti >= 0 ? cleanField(row[sti] ?? '') || undefined : undefined,
        tags: ['anki'],
        source: 'anki',
        createdAt,
        ...(await newFsrsState(now)),
      });
    }
    await putCards(out);
    fill(result,
      h('div', { class: 'card soft' },
        h('p', {}, `Додано карток: ${out.length}.`),
        skipped ? h('p', { class: 'small' }, `Пропущено: ${skipped} (порожні або вже є).`) : null,
        noSentence ? h('p', { class: 'small' }, `Без речення: ${noSentence}. Їх варто доповнити реченням — так слова запам’ятовуються краще.`) : null,
      ),
      h('a', { class: 'btn primary wide', href: '#/words' }, 'До словника'),
    );
  };

  fill(area,
    h('section', { class: 'card form' },
      h('h2', {}, fileName),
      h('p', { class: 'muted small' }, `Рядків: ${table.rows.length}. Обери, що в якій колонці.`),
      fFront.el,
      fBack.el,
      fSentence.el,
      fSentTr.el,
      h('div', { class: 'field' }, h('label', { for: 'm-kind' }, 'Тип карток'), kindSel),
      h('p', { class: 'muted tiny' }, 'Якщо слова немає в реченні, картка стане «готовою фразою». Cloze з Anki ({{c1::…}}) розпізнаються самі.'),
      h('button', { class: 'btn primary wide', onclick: () => void run() }, 'Імпортувати'),
    ),
    result,
  );
}

// ---- Картки з інших розділів ----

type NewCard = Pick<Card, 'kind' | 'front' | 'sentence' | 'translation' | 'tags'> & Partial<Card>;

/** Додає картки, яких ще немає (за словом і реченням). Повертає, скільки додано. */
export async function addCardsIfNew(items: NewCard[]): Promise<number> {
  const existing = await allCards();
  const seen = new Set(existing.map((c) => `${c.front.toLowerCase()}|${c.sentence.toLowerCase()}`));
  const now = new Date();
  const out: Card[] = [];
  for (const [i, it] of items.entries()) {
    const key = `${it.front.toLowerCase()}|${it.sentence.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: newId(), source: 'own', createdAt: new Date(now.getTime() + i).toISOString(), ...(await newFsrsState(now)), ...it });
  }
  if (out.length) await putCards(out);
  return out.length;
}
