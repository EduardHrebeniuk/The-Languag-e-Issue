// Сторінка «Ресурси»: усі джерела матеріалів в одному місці.
import data from '../data/resources.json';
import { STAGE_NAMES } from '../logic/plan.ts';
import type { Resource, Stage } from '../types.ts';
import { fill, h } from '../ui.ts';

const resources = data as Resource[];

const KIND_NAMES: Record<Resource['kind'], string> = {
  text: 'Текст',
  audio: 'Аудіо',
  video: 'Відео',
  images: 'Ілюстрації',
  data: 'Дані',
};

// Фільтри живуть, поки відкрита вкладка.
let stageFilter: Stage | 'all' = 'all';
let kindFilter: Resource['kind'] | 'all' = 'all';

export function renderResources(root: HTMLElement): void {
  const rerender = () => renderResources(root);

  const stageChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Етап' },
    chip('Усі етапи', stageFilter === 'all', () => { stageFilter = 'all'; rerender(); }),
    ...([0, 1, 2, 3, 4] as Stage[]).map((s) =>
      chip(`${s}. ${STAGE_NAMES[s]}`, stageFilter === s, () => { stageFilter = s; rerender(); }),
    ),
  );
  const kinds = Object.keys(KIND_NAMES) as Resource['kind'][];
  const kindChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Тип' },
    chip('Усі типи', kindFilter === 'all', () => { kindFilter = 'all'; rerender(); }),
    ...kinds.map((k) => chip(KIND_NAMES[k], kindFilter === k, () => { kindFilter = k; rerender(); })),
  );

  const visible = resources.filter(
    (r) => (stageFilter === 'all' || r.stages.includes(stageFilter)) && (kindFilter === 'all' || r.kind === kindFilter),
  );
  const open = visible.filter((r) => !r.personalOnly);
  const personal = visible.filter((r) => r.personalOnly);

  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Ресурси'),
      h('div', { class: 'muted' }, 'Усі джерела матеріалів в одному місці.'),
    ),
    stageChips,
    kindChips,
    open.length ? h('ul', { class: 'resources' }, ...open.map(card)) : null,
    personal.length
      ? h('section', {},
          h('h2', { class: 'section-title' }, 'Лише для особистого перегляду'),
          h('p', { class: 'muted small' }, 'Користуватися можна, але в застосунок і репозиторій не імпортуємо.'),
          h('ul', { class: 'resources' }, ...personal.map(card)),
        )
      : null,
    !visible.length ? h('p', { class: 'card soft' }, 'Для цього поєднання фільтрів нічого немає.') : null,
    attributions(),
  );
}

function chip(label: string, on: boolean, onclick: () => void): HTMLButtonElement {
  return h('button', { class: `chip ${on ? 'on' : ''}`, 'aria-pressed': on, onclick }, label);
}

function card(r: Resource): HTMLLIElement {
  return h('li', { class: 'card resource' },
    h('div', { class: 'resource-head' },
      h('h3', {}, r.title),
      h('span', { class: 'tag' }, KIND_NAMES[r.kind]),
    ),
    h('p', {}, r.description),
    h('div', { class: 'muted small' },
      'Етап: ', r.stages.join(', '), ' · ',
      r.licenseUrl ? h('a', { href: r.licenseUrl, target: '_blank', rel: 'noopener' }, r.license) : r.license,
    ),
    h('a', { class: 'btn primary open', href: r.url, target: '_blank', rel: 'noopener' }, 'Відкрити'),
  );
}

function attributions(): HTMLElement {
  return h('section', { class: 'attrib' },
    h('h2', { class: 'section-title' }, 'Атрибуції й ліцензії'),
    h('ul', {},
      ...resources
        .filter((r) => !r.personalOnly)
        .map((r) =>
          h('li', {},
            h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.title),
            ' — ',
            r.licenseUrl ? h('a', { href: r.licenseUrl, target: '_blank', rel: 'noopener' }, r.license) : r.license,
          ),
        ),
    ),
    h('p', { class: 'muted small' },
      'Код застосунку — MIT. Повний список — у файлі ',
      h('a', { href: 'https://github.com/EduardHrebeniuk/The-Languag-e-Issue/blob/main/ATTRIBUTION.md', target: '_blank', rel: 'noopener' }, 'ATTRIBUTION.md'),
      '.',
    ),
  );
}
