// «Ще»: розділи, яким не вистачило місця в нижньому меню.
import { icon, type IconName } from '../icons.ts';
import { fill, h } from '../ui.ts';

const ITEMS: Array<[string, IconName, string, string]> = [
  ['#/library', 'library', 'Бібліотека', 'Тексти, відео й посилання: рівень, тема, цікаво чи ні.'],
  ['#/stats', 'stats', 'Аналітика', 'Години, слова, граматика, рівень і підсумок тижня для Obsidian.'],
  ['#/level', 'check', 'Рівень · EF SET', 'Записати результат тесту: бал, читання, слухання.'],
  ['#/resources', 'resources', 'Ресурси', 'Усі джерела матеріалів з ліцензіями.'],
  ['#/data', 'data', 'Дані', 'Етап навчання, резервна копія у файл.'],
];

export function renderMore(root: HTMLElement): void {
  fill(root,
    h('header', { class: 'page-head' }, h('h1', {}, 'Ще')),
    h('ul', { class: 'word-list' },
      ...ITEMS.map(([href, ico, title, text]) =>
        h('li', {},
          h('a', { class: 'card link-card', href },
            h('span', { class: 'link-ico' }, icon(ico)),
            h('span', {}, h('strong', {}, title), h('br'), h('span', { class: 'muted small' }, text)),
          ),
        ),
      ),
    ),
  );
}
