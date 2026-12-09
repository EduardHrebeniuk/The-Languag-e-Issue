// «Ще»: розділи, яким не вистачило місця в нижньому меню.
import { fill, h } from '../ui.ts';

const ITEMS: Array<[string, string, string, string]> = [
  ['#/library', '🎬', 'Бібліотека', 'Тексти, відео й посилання: рівень, тема, цікаво чи ні.'],
  ['#/stats', '📈', 'Аналітика', 'Години, слова, граматика, рівень і підсумок тижня для Obsidian.'],
  ['#/resources', '📚', 'Ресурси', 'Усі джерела матеріалів з ліцензіями.'],
  ['#/data', '💾', 'Дані', 'Етап навчання, резервна копія у файл.'],
];

export function renderMore(root: HTMLElement): void {
  fill(root,
    h('header', { class: 'page-head' }, h('h1', {}, 'Ще')),
    h('ul', { class: 'word-list' },
      ...ITEMS.map(([href, icon, title, text]) =>
        h('li', {},
          h('a', { class: 'card link-card', href },
            h('span', { 'aria-hidden': 'true' }, icon),
            h('span', {}, h('strong', {}, title), h('br'), h('span', { class: 'muted small' }, text)),
          ),
        ),
      ),
    ),
  );
}
