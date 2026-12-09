// «Бібліотека»: добірка текстів, відео й посилань з рівнем, темою і позначкою «цікаво / ні».
import { allLibrary, allTexts, deleteLibraryItem, newId, putLibraryItem } from '../db.ts';
import type { Level, LibraryItem, LibraryTopic } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { isReadyId, mergeLibrary, sortReady } from '../logic/ready-texts.ts';
import { loadReady } from './reader.ts';

/** Власні записи + готові тексти (готовий запис зберігається в базі, щойно його змінили чи позначили). */
async function libraryItems(): Promise<LibraryItem[]> {
  const ready = await loadReady().catch(() => null);
  return mergeLibrary(await allLibrary(), ready ? sortReady(ready.texts) : []);
}

export const TOPIC_NAMES: Record<LibraryTopic, string> = {
  games: 'Ігри',
  'anime-series': 'Аніме й серіали',
  music: 'Музика',
  it: 'IT і робота',
  other: 'Інше',
};

const KIND_NAMES: Record<NonNullable<LibraryItem['kind']>, string> = {
  text: 'Текст',
  video: 'Відео',
  audio: 'Аудіо',
  link: 'Посилання',
};

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2'];

let topicFilter: LibraryTopic | 'all' = 'all';
let levelFilter: Level | 'all' = 'all';
let likedFilter: 'all' | 'liked' | 'unsure' = 'all';
let originFilter: 'all' | 'mine' | 'ready' = 'all';

/** Маршрути: #/library, #/library/new, #/library/edit/<id> */
export async function renderLibrary(root: HTMLElement, parts: string[]): Promise<void> {
  const [a, b] = parts;
  if (a === 'new') return renderForm(root);
  if (a === 'edit' && b) {
    const item = (await libraryItems()).find((i) => i.id === b);
    if (item) return renderForm(root, item);
  }
  return renderList(root);
}

async function renderList(root: HTMLElement): Promise<void> {
  // Спершу власні (новіші вгорі), далі готові тексти від легших до складніших.
  const merged = await libraryItems();
  const own = merged.filter((i) => !isReadyId(i.id)).sort((x, y) => ((x.createdAt ?? '') < (y.createdAt ?? '') ? 1 : -1));
  const items = [...own, ...merged.filter((i) => isReadyId(i.id))];
  const rerender = () => void renderList(root);
  const chip = (label: string, on: boolean, onclick: () => void) =>
    h('button', { class: `chip ${on ? 'on' : ''}`, 'aria-pressed': on, onclick }, label);

  const visible = items.filter(
    (i) =>
      (topicFilter === 'all' || i.topic === topicFilter) &&
      (levelFilter === 'all' || i.level === levelFilter) &&
      (likedFilter === 'all' || (likedFilter === 'liked' ? i.liked === true : i.liked === undefined)) &&
      (originFilter === 'all' || (originFilter === 'ready') === isReadyId(i.id)),
  );

  const setLiked = async (i: LibraryItem, v: boolean | undefined) => {
    await putLibraryItem({ ...i, liked: v });
    rerender();
  };

  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Бібліотека'),
      h('div', { class: 'muted' }, 'Що дивитися й читати: рівень, тема, цікаво чи ні.'),
    ),
    h('a', { class: 'btn primary wide', href: '#/library/new' }, 'Додати'),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Тема' },
      chip('Усі теми', topicFilter === 'all', () => { topicFilter = 'all'; rerender(); }),
      ...(Object.keys(TOPIC_NAMES) as LibraryTopic[]).map((t) => chip(TOPIC_NAMES[t], topicFilter === t, () => { topicFilter = t; rerender(); })),
    ),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Рівень і позначка' },
      chip('Усі рівні', levelFilter === 'all', () => { levelFilter = 'all'; rerender(); }),
      ...LEVELS.map((l) => chip(l, levelFilter === l, () => { levelFilter = l; rerender(); })),
      chip('Цікаво', likedFilter === 'liked', () => { likedFilter = likedFilter === 'liked' ? 'all' : 'liked'; rerender(); }),
      chip('Ще не вирішив', likedFilter === 'unsure', () => { likedFilter = likedFilter === 'unsure' ? 'all' : 'unsure'; rerender(); }),
    ),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Чиї записи' },
      chip('Усе', originFilter === 'all', () => { originFilter = 'all'; rerender(); }),
      chip('Мої', originFilter === 'mine', () => { originFilter = 'mine'; rerender(); }),
      chip('Готові тексти', originFilter === 'ready', () => { originFilter = 'ready'; rerender(); }),
    ),
    visible.length
      ? h('ul', { class: 'word-list' },
          ...visible.map((i) =>
            h('li', { class: 'card panel lib-item' },
              h('div', { class: 'resource-head' },
                h('strong', {}, i.title),
                h('span', { class: 'tag' }, i.level),
              ),
              h('p', { class: 'muted small' }, TOPIC_NAMES[i.topic], i.kind ? ` · ${KIND_NAMES[i.kind]}` : ''),
              i.note ? h('p', { class: 'small' }, i.note) : null,
              h('div', { class: 'row lib-actions' },
                i.textId ? h('a', { class: 'btn primary', href: `#/reader/${i.textId}` }, 'Читати') : null,
                i.url ? h('a', { class: 'btn', href: i.url, target: '_blank', rel: 'noopener' }, isReadyId(i.id) ? 'Джерело' : 'Відкрити') : null,
                h('a', { class: 'btn', href: `#/library/edit/${i.id}` }, 'Змінити'),
              ),
              h('div', { class: 'chips', role: 'group', 'aria-label': 'Цікаво чи ні' },
                chip('Цікаво', i.liked === true, () => void setLiked(i, i.liked === true ? undefined : true)),
                chip('Ні', i.liked === false, () => void setLiked(i, i.liked === false ? undefined : false)),
              ),
            ),
          ),
        )
      : h('p', { class: 'muted' }, items.length ? 'За цим фільтром нічого немає.' : 'Поки порожньо. Ідеї — на сторінці «Ресурси»: VOA, StoryWeaver, LibriVox.'),
    h('p', { class: 'muted tiny' }, 'Готові тексти: уроки VOA Let’s Learn English (суспільне надбання) та історії StoryWeaver (CC BY 4.0, автори — на сторінці тексту).'),
    h('p', { class: 'muted tiny' }, 'YouTube та інші закриті матеріали — лише посилання для себе; вони живуть тільки в цьому браузері.'),
  );
}

async function renderForm(root: HTMLElement, existing?: LibraryItem): Promise<void> {
  const texts = (await allTexts()).sort((x, y) => (x.title < y.title ? -1 : 1));
  const title = h('input', { class: 'input', id: 'l-title', type: 'text', value: existing?.title ?? '' }) as HTMLInputElement;
  const url = h('input', { class: 'input', id: 'l-url', type: 'url', inputmode: 'url', value: existing?.url ?? '' }) as HTMLInputElement;
  const note = h('textarea', { class: 'input', id: 'l-note', rows: 2 }, existing?.note ?? '') as HTMLTextAreaElement;
  const sel = <T extends string>(id: string, values: T[], names: Record<T, string>, cur: T) =>
    h('select', { class: 'input', id }, ...values.map((v) => h('option', { value: v, selected: v === cur }, names[v]))) as HTMLSelectElement;
  const level = sel('l-level', LEVELS, { A1: 'A1', A2: 'A2', B1: 'B1', B2: 'B2' }, existing?.level ?? 'A2');
  const topic = sel('l-topic', Object.keys(TOPIC_NAMES) as LibraryTopic[], TOPIC_NAMES, existing?.topic ?? 'games');
  const kind = sel('l-kind', Object.keys(KIND_NAMES) as Array<keyof typeof KIND_NAMES>, KIND_NAMES, existing?.kind ?? 'video');
  const textSel = h('select', { class: 'input', id: 'l-text' },
    h('option', { value: '' }, '— немає —'),
    ...texts.map((t) => h('option', { value: t.id, selected: t.id === existing?.textId }, t.title)),
  ) as HTMLSelectElement;
  const field = (id: string, label: string, el: HTMLElement) => h('div', { class: 'field' }, h('label', { for: id }, label), el);

  const save = async (e: Event) => {
    e.preventDefault();
    if (!title.value.trim()) return toast('Впиши назву');
    await putLibraryItem({
      ...(existing ?? { id: newId(), createdAt: new Date().toISOString() }),
      title: title.value.trim(),
      url: url.value.trim() || undefined,
      level: level.value as Level,
      topic: topic.value as LibraryTopic,
      kind: kind.value as LibraryItem['kind'],
      note: note.value.trim() || undefined,
      textId: textSel.value || (existing && isReadyId(existing.id) ? existing.textId : undefined),
    });
    location.hash = '#/library';
  };

  fill(root,
    h('a', { class: 'muted small', href: '#/library' }, '← Бібліотека'),
    h('header', { class: 'page-head' }, h('h1', {}, existing ? 'Змінити запис' : 'Додати в Бібліотеку')),
    h('form', { class: 'card form', onsubmit: save },
      field('l-title', 'Назва', title),
      field('l-url', 'Посилання (необов’язково)', url),
      field('l-kind', 'Що це', kind),
      field('l-level', 'Рівень', level),
      field('l-topic', 'Тема', topic),
      texts.length ? field('l-text', 'Текст у Читалці', textSel) : null,
      field('l-note', 'Нотатка', note),
      h('button', { class: 'btn primary wide', type: 'submit' }, 'Зберегти'),
    ),
    existing
      ? h('button', {
          class: 'btn ghost',
          onclick: async () => {
            if (!confirm(isReadyId(existing.id) ? 'Повернути готовий запис як був?' : 'Видалити запис?')) return;
            await deleteLibraryItem(existing.id);
            location.hash = '#/library';
          },
        }, isReadyId(existing.id) ? 'Скинути зміни' : 'Видалити')
      : null,
  );
}
