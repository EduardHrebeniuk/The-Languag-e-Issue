// «Аналітика»: накопичене, тиждень, слова, повтори, граматика, рівень і підсумок для Obsidian.
import { TOPICS } from '../data/grammar.ts';
import {
  allAttempts,
  allCards,
  allDays,
  allErrors,
  allLevels,
  allReviews,
  allSessions,
  allTexts,
  allWordStatuses,
  deleteLevel,
  putLevel,
} from '../db.ts';
import { dateKey, formatMinutes, totals, weekSummary } from '../logic/day.ts';
import { TAG_NAMES, accuracyByTopic, percent, topTags } from '../logic/grammar.ts';
import { cardStatus, recallRate } from '../logic/srs.ts';
import { FOCUS, addDays, reportMarkdown, twoDaysMissed, weekReport } from '../logic/stats.ts';
import type { DayKind } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { icon } from '../icons.ts';

let weekOffset = 0; // 0 — цей тиждень, -1 — минулий

export async function renderStats(root: HTMLElement): Promise<void> {
  const [sessions, days, cards, reviews, errors, attempts, texts, words, levels] = await Promise.all([
    allSessions(),
    allDays(),
    allCards(),
    allReviews(),
    allErrors(),
    allAttempts(),
    allTexts(),
    allWordStatuses(),
    allLevels(),
  ]);
  const today = dateKey();
  const kinds = new Map(days.map((d) => [d.date, d.kind]));
  const kindOf = (d: string): DayKind => kinds.get(d) ?? 'normal';
  const all = totals(sessions);
  const week = weekSummary(sessions, today, kindOf);
  const reportDate = addDays(today, weekOffset * 7);
  const report = weekReport({ sessions, kindOf, cards, reviews, errors }, reportDate);
  const md = reportMarkdown(report);

  const cardCounts = { new: 0, learning: 0, known: 0 };
  cards.forEach((c) => cardCounts[cardStatus(c)]++);
  const readerKnown = words.filter((w) => w.status === 'known').length;
  const rate = recallRate(reviews, addDays(today, -6));
  const ratePct = rate.total ? percent(rate.ok, rate.total) : null;
  const read = texts.filter((t) => t.coverage !== undefined).sort((a, b) => ((a.readAt ?? a.createdAt) < (b.readAt ?? b.createdAt) ? 1 : -1));
  const acc = accuracyByTopic(attempts);
  const top = topTags(errors, 3, addDays(today, -6));
  const sortedLevels = [...levels].sort((a, b) => (a.date < b.date ? 1 : -1));
  const lastCheck = sortedLevels[0]?.date;
  const checkDue = !lastCheck || lastCheck <= addDays(today, -30);

  const stat = (label: string, value: string) => {
    const f = document.createDocumentFragment();
    f.append(h('dt', {}, label), h('dd', {}, value));
    return f;
  };

  // --- EF SET ---
  const lvDate = h('input', { class: 'input', type: 'date', id: 'lv-date', value: today }) as HTMLInputElement;
  const lvScore = h('input', { class: 'input', type: 'number', id: 'lv-score', min: 0, max: 100, inputmode: 'numeric', placeholder: 'напр. 42' }) as HTMLInputElement;
  const lvNote = h('input', { class: 'input', type: 'text', id: 'lv-note', placeholder: 'як пройшло голосове на 1 хв' }) as HTMLInputElement;

  const saveMd = () => {
    const name = `english-${report.week}.md`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Аналітика'),
      h('div', { class: 'muted' }, 'Усе тут лише накопичується. Нічого не згорає.'),
    ),

    h('section', { class: 'card' },
      h('h2', {}, 'Підсумок тижня для Obsidian'),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Тиждень' },
        h('button', { class: weekOffset === 0 ? 'on' : '', 'aria-pressed': weekOffset === 0, onclick: () => { weekOffset = 0; void renderStats(root); } }, 'Цей тиждень'),
        h('button', { class: weekOffset === -1 ? 'on' : '', 'aria-pressed': weekOffset === -1, onclick: () => { weekOffset = -1; void renderStats(root); } }, 'Минулий'),
      ),
      h('pre', { class: 'md-preview' }, md),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: saveMd }, 'Зберегти .md'),
        h('button', {
          class: 'btn',
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(md);
              toast('Скопійовано');
            } catch {
              toast('Не вдалося скопіювати — збережи файлом');
            }
          },
        }, 'Копіювати'),
      ),
    ),

    h('section', { class: 'card' },
      h('h2', {}, 'Час'),
      h('dl', { class: 'stats' },
        stat('Слухання й читання', formatMinutes(all.inputMinutes)),
        stat('Бонусні блоки', formatMinutes(all.bonusMinutes)),
        stat('Усього', formatMinutes(all.totalMinutes)),
        stat('Цей тиждень', formatMinutes(week.minutes)),
        stat('Дні цього тижня', `${week.normalDays} звичайних, ${week.minimalDays} мінімальних`),
      ),
      twoDaysMissed(sessions, today)
        ? h('p', { class: 'small' }, 'Два дні поспіль без блоків. Можливо, варто знизити норму: мінімальний день теж зараховується.')
        : null,
    ),

    h('section', { class: 'card' },
      h('h2', {}, 'Слова'),
      h('dl', { class: 'stats' },
        stat('Картки: нові', String(cardCounts.new)),
        stat('Картки: вчу', String(cardCounts.learning)),
        stat('Картки: знаю', String(cardCounts.known)),
        stat('Знайомі слова в Читалці', String(readerKnown)),
        stat('Згадано в повторах (7 днів)', ratePct === null ? '—' : `${ratePct}%`),
      ),
      ratePct !== null && ratePct < 80 ? h('p', { class: 'small' }, 'Менше 80% — варто брати менше нових слів на день.') : null,
    ),

    h('section', { class: 'card' },
      h('h2', {}, 'Читалка'),
      read.length
        ? h('dl', { class: 'stats' },
            ...read.slice(0, 5).map((t) => stat(t.title.slice(0, 30), `${t.coverage}%`)),
          )
        : h('p', { class: 'muted' }, 'Ще немає прочитаних текстів.'),
      h('p', { class: 'muted small' }, 'Орієнтир — 95% знайомих слів: тоді текст читається без словника.'),
    ),

    h('section', { class: 'card' },
      h('h2', {}, 'Граматика'),
      acc.size
        ? h('dl', { class: 'stats' },
            ...TOPICS.filter((t) => acc.get(t.week)).map((t) => {
              const a = acc.get(t.week)!;
              return stat(`${t.weeks}. ${t.title.slice(0, 28)}`, `${percent(a.ok, a.total)}%`);
            }),
          )
        : h('p', { class: 'muted' }, 'Ще немає відповідей у «Каркасі речення».'),
      top.length
        ? h('p', { class: 'small' }, 'Топ помилок за 7 днів: ', top.map((t) => `${TAG_NAMES[t.tag]} (${t.count})`).join(', '), '. Фокус: ', FOCUS[top[0].tag], '.')
        : null,
    ),

    h('section', { class: 'card' },
      h('h2', {}, 'Рівень (EF SET раз на місяць)'),
      checkDue ? h('p', { class: 'small' }, lastCheck ? 'Минуло понад місяць — можна пройти EF SET знову.' : 'Перевірок ще не було.') : null,
      sortedLevels.length
        ? h('ul', { class: 'entries' },
            ...sortedLevels.map((l) =>
              h('li', {},
                h('span', {}, l.date, l.efsetScore !== undefined ? ` · EF SET ${l.efsetScore}` : '', l.voiceNoteNote ? h('span', { class: 'muted' }, ` · ${l.voiceNoteNote}`) : null),
                h('button', {
                  class: 'icon-btn',
                  'aria-label': 'Видалити',
                  onclick: async () => {
                    if (!confirm('Видалити запис?')) return;
                    await deleteLevel(l.date);
                    void renderStats(root);
                  },
                }, icon('close')),
              ),
            ),
          )
        : null,
      h('form', {
        class: 'form level-form',
        onsubmit: async (e: Event) => {
          e.preventDefault();
          const score = lvScore.value.trim() ? Number(lvScore.value) : undefined;
          if (!lvDate.value) return;
          await putLevel({ date: lvDate.value, efsetScore: score, voiceNoteNote: lvNote.value.trim() || undefined });
          toast('Записано');
          void renderStats(root);
        },
      },
        h('div', { class: 'field' }, h('label', { for: 'lv-date' }, 'Дата'), lvDate),
        h('div', { class: 'field' }, h('label', { for: 'lv-score' }, 'Бал EF SET'), lvScore),
        h('div', { class: 'field' }, h('label', { for: 'lv-note' }, 'Нотатка'), lvNote),
        h('button', { class: 'btn', type: 'submit' }, 'Записати'),
      ),
    ),
  );
}
