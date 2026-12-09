// «Каркас речення»: список тем, сторінка теми, журнал помилок.
import { TOPICS, topicByWeek, type Topic } from '../data/grammar.ts';
import { allAttempts, allErrors, deleteError, getMeta, setMeta } from '../db.ts';
import { dateKey, weekStart } from '../logic/day.ts';
import {
  FIX_TARGET,
  TAGS,
  TAG_NAMES,
  accuracyByTopic,
  errorsToRepeat,
  parseTiles,
  percent,
  topTags,
  weakTopics,
} from '../logic/grammar.ts';
import type { ErrorTag } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { icon } from '../icons.ts';
import { SESSION_HINTS, SESSION_NAMES, startRepeat, startTopicSession, type SessionNo } from './drill.ts';
import { colored, formulaLegend, speakButton } from './grammar-ui.ts';
import { addCardsIfNew } from './words.ts';

type Done = Record<string, Record<string, number>>;

/** Маршрути: #/grammar, #/grammar/4, #/grammar/4/2, #/grammar/errors, #/grammar/repeat */
export async function renderGrammar(root: HTMLElement, parts: string[]): Promise<void> {
  const [a, b] = parts;
  if (a === 'errors') return renderErrors(root);
  if (a === 'repeat') return startRepeat(root);
  const week = Number(a);
  if (a && topicByWeek(week)) {
    const n = Number(b);
    if (n === 1 || n === 2 || n === 3) return startTopicSession(root, week, n);
    return renderTopic(root, topicByWeek(week)!);
  }
  return renderList(root);
}

export async function currentWeek(): Promise<number> {
  return (await getMeta<number>('grammarWeek')) ?? 1;
}

function doneCount(done: Done, week: number): number {
  const w = done[week] ?? {};
  return [1, 2, 3].filter((n) => (w[n] ?? 0) > 0).length;
}

async function renderList(root: HTMLElement): Promise<void> {
  const [cur, done, attempts, errors] = await Promise.all([
    currentWeek(),
    getMeta<Done>('grammarDone').then((d) => d ?? {}),
    allAttempts(),
    allErrors(),
  ]);
  const acc = accuracyByTopic(attempts);
  const topic = topicByWeek(cur) ?? TOPICS[0];
  const toRepeat = errorsToRepeat(errors, 1000).length;
  const week7 = dateKey(new Date(Date.now() - 6 * 86400000));
  const top = topTags(errors, 3, week7);
  const weak = weakTopics(errors).map((w) => topicByWeek(w)).filter((t): t is Topic => !!t);

  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Каркас речення'),
      h('div', { class: 'muted' }, 'Граматика як конструктор: кожен слот має своє місце й колір.'),
    ),
    h('section', { class: 'card current-topic' },
      h('div', { class: 'muted small' }, `Тема тижня · тиждень ${topic.weeks}`),
      h('h2', {}, topic.title),
      h('p', { class: 'muted small' }, `Сесій зроблено: ${doneCount(done, topic.week)} з 3 (по ≈7 хв).`),
      h('a', { class: 'btn primary wide', href: `#/grammar/${topic.week}` }, 'Відкрити тему'),
    ),
    h('section', { class: 'card' }, h('h2', {}, 'Формула'), formulaLegend()),
    h('section', { class: 'card' },
      h('h2', {}, 'Помилки'),
      errors.length
        ? h('p', {}, `У журналі ${errors.length}. Чекають повтору: ${toRepeat}.`)
        : h('p', { class: 'muted' }, 'Поки порожньо. Помилки з вправ потрапляють сюди і повертаються в повтори.'),
      top.length
        ? h('p', { class: 'small' }, 'Найчастіше за 7 днів: ', top.map((t) => `${TAG_NAMES[t.tag]} (${t.count})`).join(', '), '. Варто звернути увагу наступного тижня.')
        : null,
      weak.length && errors.length >= 5
        ? h('p', { class: 'small muted' }, 'Найбільше помилок у темах: ', weak.map((t) => t.title).join('; '), '.')
        : null,
      h('div', { class: 'row' },
        toRepeat ? h('a', { class: 'btn primary', href: '#/grammar/repeat' }, 'Повторити') : null,
        h('a', { class: 'btn', href: '#/grammar/errors' }, 'Журнал'),
      ),
    ),
    h('h2', { class: 'section-title' }, 'Усі теми'),
    h('ul', { class: 'topics' },
      ...TOPICS.map((t) => {
        const a = acc.get(t.week);
        return h('li', {},
          h('a', { class: `topic ${t.week === topic.week ? 'on' : ''}`, href: `#/grammar/${t.week}` },
            h('span', { class: 'week' }, t.weeks),
            h('span', { class: 'topic-title' }, t.title),
            h('span', { class: 'muted small topic-meta' },
              a ? `${percent(a.ok, a.total)}% · ` : '',
              `${doneCount(done, t.week)}/3`,
            ),
          ),
        );
      }),
    ),
    h('p', { class: 'muted small' }, 'Після 12 тижнів — повтор тем, у яких найбільше помилок.'),
  );
}

async function renderTopic(root: HTMLElement, topic: Topic): Promise<void> {
  const [cur, done, attempts] = await Promise.all([
    currentWeek(),
    getMeta<Done>('grammarDone').then((d) => d ?? {}),
    allAttempts(),
  ]);
  const a = accuracyByTopic(attempts).get(topic.week);
  const w = done[topic.week] ?? {};
  const isCurrent = cur === topic.week;
  const idx = TOPICS.indexOf(topic);
  const nextTopic = TOPICS[idx + 1];

  fill(root,
    h('a', { class: 'muted small', href: '#/grammar' }, '← Усі теми'),
    h('header', { class: 'page-head' },
      h('div', { class: 'muted small' }, `Тиждень ${topic.weeks} · ${topic.unit}`),
      h('h1', {}, topic.title),
    ),
    isCurrent
      ? h('div', { class: 'card soft small' }, 'Це тема тижня. ', a ? `Точність: ${percent(a.ok, a.total)}%.` : '')
      : h('button', {
          class: 'btn',
          onclick: async () => {
            await setMeta('grammarWeek', topic.week);
            toast('Тему тижня змінено');
            void renderTopic(root, topic);
          },
        }, 'Зробити темою тижня'),
    h('h2', { class: 'section-title' }, '3 сесії по ≈7 хвилин'),
    h('ol', { class: 'sessions' },
      ...([1, 2, 3] as SessionNo[]).map((n) =>
        h('li', {},
          h('a', { class: `session ${(w[n] ?? 0) > 0 ? 'done' : ''}`, href: `#/grammar/${topic.week}/${n}` },
            h('span', { class: 'check', 'aria-hidden': 'true' }, (w[n] ?? 0) > 0 ? icon('check') : String(n)),
            h('span', {},
              h('span', { class: 'block-title' }, SESSION_NAMES[n]),
              h('span', { class: 'muted small' }, SESSION_HINTS[n], (w[n] ?? 0) > 0 ? ` Зроблено: ${w[n]}.` : ''),
            ),
          ),
        ),
      ),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Правило'),
      ...topic.rule.map((p) => h('p', {}, p)),
      h('p', {}, h('strong', {}, 'Формула: '), topic.formula),
      ...topic.examples.map((ex) => h('div', { class: 'example' }, colored(ex), speakButton(parseTiles(ex)))),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Готові фрази'),
      h('p', { class: 'muted small' }, 'Вчи цілими шматками, не розбираючи граматику.'),
      h('ul', { class: 'chunks' },
        ...topic.chunks.map(([en, uk]) => h('li', {}, h('span', {}, h('strong', {}, en), h('br'), h('span', { class: 'muted' }, uk)), speakButton(en))),
      ),
      h('button', {
        class: 'btn wide',
        onclick: async () => {
          const n = await addCardsIfNew(topic.chunks.map(([en, uk]) => ({
            kind: 'chunk' as const,
            front: en,
            sentence: en,
            translation: uk,
            tags: ['chunk', `grammar-${topic.week}`],
          })));
          toast(n ? `Додано в Словник: ${n}` : 'Ці фрази вже є в Словнику');
        },
      }, 'Додати фрази в Словник'),
    ),
    isCurrent && nextTopic
      ? h('button', {
          class: 'btn ghost',
          onclick: async () => {
            await setMeta('grammarWeek', nextTopic.week);
            location.hash = `#/grammar/${nextTopic.week}`;
          },
        }, `Перейти до наступної теми → ${nextTopic.title}`)
      : null,
  );
}

let tagFilter: ErrorTag | 'all' = 'all';

async function renderErrors(root: HTMLElement): Promise<void> {
  const errors = (await allErrors()).sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  const counts = new Map<ErrorTag, number>();
  errors.forEach((e) => counts.set(e.tag, (counts.get(e.tag) ?? 0) + 1));
  const visible = errors.filter((e) => tagFilter === 'all' || e.tag === tagFilter);
  const toRepeat = errorsToRepeat(errors, 1000).length;
  const thisWeek = topTags(errors, 3, weekStart(dateKey()));

  const chip = (label: string, on: boolean, onclick: () => void) =>
    h('button', { class: `chip ${on ? 'on' : ''}`, 'aria-pressed': on, onclick }, label);

  fill(root,
    h('a', { class: 'muted small', href: '#/grammar' }, '← Каркас речення'),
    h('header', { class: 'page-head' }, h('h1', {}, 'Журнал помилок')),
    h('p', { class: 'muted small' }, `Помилка — це просто речення для повтору. Коли складеш його правильно ${FIX_TARGET} рази, воно позначиться як засвоєне.`),
    thisWeek.length
      ? h('div', { class: 'card soft small' }, 'Топ цього тижня: ', thisWeek.map((t) => TAG_NAMES[t.tag]).join(', '), '.')
      : null,
    toRepeat ? h('a', { class: 'btn primary wide', href: '#/grammar/repeat' }, `Повторити (${toRepeat})`) : null,
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Мітка' },
      chip(`Усі (${errors.length})`, tagFilter === 'all', () => { tagFilter = 'all'; void renderErrors(root); }),
      ...TAGS.filter((t) => counts.has(t)).map((t) =>
        chip(`${TAG_NAMES[t]} (${counts.get(t)})`, tagFilter === t, () => { tagFilter = t; void renderErrors(root); }),
      ),
    ),
    visible.length
      ? h('ul', { class: 'errors' },
          ...visible.map((e) =>
            h('li', { class: 'card' },
              h('div', { class: 'error-head' },
                h('span', { class: 'tag' }, TAG_NAMES[e.tag]),
                h('span', { class: 'muted small' }, e.date, (e.fixedCount ?? 0) >= FIX_TARGET ? ' · засвоєно ✓' : ''),
                h('button', {
                  class: 'icon-btn',
                  'aria-label': 'Видалити',
                  title: 'Видалити',
                  onclick: async () => {
                    if (!confirm('Видалити цей запис із журналу?')) return;
                    await deleteError(e.id);
                    void renderErrors(root);
                  },
                }, icon('close')),
              ),
              e.uk ? h('p', { class: 'muted small' }, e.uk) : null,
              h('p', { class: 'small' }, h('span', { class: 'muted' }, 'Було: '), e.sentenceWrong),
              h('p', {}, h('span', { class: 'muted small' }, 'Правильно: '), h('strong', {}, e.sentenceRight), speakButton(e.sentenceRight)),
              h('button', {
                class: 'link-btn',
                onclick: async () => {
                  const n = await addCardsIfNew([{
                    kind: 'grammar',
                    front: e.sentenceRight,
                    sentence: e.sentenceRight,
                    translation: e.uk ?? e.sentenceRight,
                    tags: ['grammar', e.tag],
                    source: 'grammar',
                  }]);
                  toast(n ? 'Додано в Словник' : 'Уже є в Словнику');
                },
              }, 'У Словник (картка)'),
            ),
          ),
        )
      : h('p', { class: 'muted' }, 'Тут поки нічого немає.'),
  );
}
