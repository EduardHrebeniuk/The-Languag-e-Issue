// Запис перевірки рівня (EF SET) — одна форма для уроку діагностики, «Аналітики» й «Даних».
import { allLevels, getMeta, putLevel, setMeta } from '../db.ts';
import { dateKey } from '../logic/day.ts';
import type { LevelCheck, Stage } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { levelLine, parseScore } from '../logic/level.ts';

/**
 * Форма «Записати результат EF SET». Після збереження, якщо ще етап 0,
 * пропонує перейти на етап 1 (сам етап не змінюється без дотику).
 */
export function levelForm(onSaved: () => void): HTMLElement {
  const id = (s: string) => `lv-${s}`;
  const input = (key: string, attrs: Record<string, unknown>) => h('input', { class: 'input', id: id(key), ...attrs }) as HTMLInputElement;
  const date = input('date', { type: 'date', value: dateKey() });
  const score = input('score', { type: 'number', min: 0, max: 100, step: 1, inputmode: 'numeric', placeholder: 'напр. 42' });
  const reading = input('reading', { type: 'number', min: 0, max: 100, step: 1, inputmode: 'numeric', placeholder: 'необовʼязково' });
  const listening = input('listening', { type: 'number', min: 0, max: 100, step: 1, inputmode: 'numeric', placeholder: 'необовʼязково' });
  const url = input('url', { type: 'url', inputmode: 'url', placeholder: 'https://cert.efset.org/…' });
  const note = input('note', { type: 'text', placeholder: 'як пройшло голосове на 1 хв' });
  const after = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const field = (key: string, label: string, el: HTMLElement) => h('div', { class: 'field' }, h('label', { for: id(key) }, label), el);

  const form = h('form', {
    class: 'form level-form',
    onsubmit: async (e: Event) => {
      e.preventDefault();
      const s = parseScore(score.value);
      const r = parseScore(reading.value);
      const l = parseScore(listening.value);
      if (s === null || r === null || l === null) return toast('Бал — ціле число від 0 до 100');
      if (!date.value) return toast('Вкажи дату');
      const link = url.value.trim();
      if (link && !/^https?:\/\//i.test(link)) return toast('Посилання має починатися з https://');
      // Той самий день — доповнюємо запис (наприклад, бал і нотатка про голосове окремо).
      const prev = (await allLevels()).find((x) => x.date === date.value);
      const entry: LevelCheck = { ...prev, date: date.value };
      if (s !== undefined) entry.efsetScore = s;
      if (r !== undefined) entry.readingScore = r;
      if (l !== undefined) entry.listeningScore = l;
      if (link) entry.certificateUrl = link;
      if (note.value.trim()) entry.voiceNoteNote = note.value.trim();
      await putLevel(entry);
      toast('Результат записано');
      const stage = (await getMeta<Stage>('stage')) ?? 0;
      if (stage !== 0) return onSaved();
      fill(after,
        h('div', { class: 'level-offer' },
          h('p', {}, `Записано: ${levelLine(entry)}.`),
          h('p', { class: 'small' }, 'Тест рівня пройдено. Для етапу 1 ще потрібне голосове на 1 хв (блок 2). Перейти на етап 1 зараз чи спершу записати голосове?'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', type: 'button', onclick: async () => { await setMeta('stage', 1); toast('Етап 1 · Фундамент'); onSaved(); } }, 'Перейти на етап 1'),
            h('button', { class: 'btn', type: 'button', onclick: onSaved }, 'Пізніше'),
          ),
        ),
      );
      form.querySelector('button[type=submit]')?.remove();
    },
  },
    field('date', 'Дата', date),
    field('score', 'Загальний бал EF SET (0–100)', score),
    h('div', { class: 'level-sub' }, field('reading', 'Читання', reading), field('listening', 'Слухання', listening)),
    field('url', 'Посилання на сертифікат (необовʼязково)', url),
    field('note', 'Нотатка (необовʼязково)', note),
    h('button', { class: 'btn primary wide', type: 'submit' }, 'Записати результат'),
    after,
  );
  return form;
}

/** Сторінка #/level: форма й коротка історія. */
export async function renderLevel(root: HTMLElement): Promise<void> {
  const levels = (await allLevels()).sort((a, b) => (a.date < b.date ? 1 : -1));
  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Рівень · EF SET'),
      h('div', { class: 'muted' }, 'Раз на місяць — щоб бачити прогрес. Не для оцінки.'),
    ),
    h('section', { class: 'card' }, levelForm(() => { location.hash = '#/stats'; })),
    levels.length
      ? h('section', { class: 'card' },
          h('h2', {}, 'Попередні'),
          h('ul', { class: 'entries' }, ...levels.map((l) => h('li', {}, levelLine(l)))),
          h('a', { class: 'link-btn', href: '#/stats' }, 'Уся історія в «Аналітиці»'),
        )
      : null,
  );
}
