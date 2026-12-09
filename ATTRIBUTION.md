# Атрибуції й ліцензії

Код застосунку — [MIT](LICENSE). Нижче — сторонні джерела, на які посилається застосунок,
і умови їх використання. Правила — у розділі «Матеріали і ліцензії» файлу [CLAUDE.md](CLAUDE.md).

Речення, переклади, правила й готові фрази «Каркаса речення» (`src/data/grammar.ts`) —
**власні**, написані для цього застосунку; ліцензія така сама, як у коду (MIT).

## Готові колоди «Слова» і «Речення» (з версії 0.5.0)

Дані лежать у `public/data/` з окремою ліцензією — див. [public/data/LICENSE-DATA.md](public/data/LICENSE-DATA.md).
Коротко: речення — Tatoeba (CC BY 2.0 FR, автори кожного речення збережені в полі `a`
і показуються на картці), список слів і пояснення — NGSL (CC BY-SA 4.0) та VOA Word Book
(суспільне надбання), переклади слів — Вікісловник через kaikki.org (CC BY-SA 4.0),
іконки — OpenMoji (CC BY-SA 4.0). Живої озвучки Tatoeba немає: більшість записів мають
ліцензію NC, тому картки озвучує браузер.

## Бібліотеки в коді

| Бібліотека | Ліцензія | Навіщо |
| --- | --- | --- |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | MIT | Розклад інтервальних повторів (FSRS) |
| [@open-spaced-repetition/srs-kit](https://github.com/open-spaced-repetition) | BSD-3-Clause | Допоміжна частина ts-fsrs |

## Відкриті джерела

| Джерело | Посилання | Ліцензія | Автор / правовласник | Примітка |
| --- | --- | --- | --- | --- |
| VOA Learning English | https://learningenglish.voanews.com | Суспільне надбання | Voice of America | Фото й відео агентств AP, Reuters тощо не беремо |
| StoryWeaver | https://storyweaver.org.in | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (кілька — суспільне надбання) | Pratham Books та автори історій | Автора й ілюстратора вказувати для кожної історії |
| global-asp/pb-source | https://github.com/global-asp/pb-source | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | African Storybook / Global Storybooks та автори | Тексти історій у Markdown |
| Tatoeba | https://tatoeba.org/downloads | Тексти: [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) (частина — CC0). Аудіо: ліцензію обирає диктор | Учасники Tatoeba | Аудіо — лише CC BY / CC BY-SA, з ім'ям диктора |
| NGSL | https://www.newgeneralservicelist.com | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Browne, C., Culligan, B., Phillips, J. | Дані — окремо з `LICENSE-DATA.md` |
| kaikki.org (Wiktionary) | https://kaikki.org/dictionary/rawdata.html | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (як Wiktionary) | Учасники Wiktionary; обробка — Tatu Ylonen | Дані — окремо з `LICENSE-DATA.md` |
| Lingua Libre | https://lingualibre.org | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Диктори Lingua Libre | Ім'я диктора — для кожного файла |
| Wikimedia Commons | https://commons.wikimedia.org | Ліцензія кожного файла окремо | Автори файлів | Зберігати автора й ліцензію файла |
| OpenMoji | https://openmoji.org | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | OpenMoji | «All emojis designed by OpenMoji – the open-source emoji and icon project. License: CC BY-SA 4.0» |
| Openverse | https://openverse.org | Ліцензія кожного зображення окремо (з відповіді API) | Автори зображень | Зберігаємо URL + автора + ліцензію, файл не копіюємо. Пошук — лише `license_type=commercial` (без NC) |
| LibriVox | https://librivox.org | Суспільне надбання | Волонтери LibriVox | Лише посилання |
| Standard Ebooks | https://standardebooks.org | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Standard Ebooks | Тексти — суспільне надбання в США |

## Оформлення (іконки й шрифт)

| Що | Звідки | Ліцензія | Автор | Де в проєкті |
| --- | --- | --- | --- | --- |
| Іконки «від руки» (13 шт.: calendar-date, plugin-jigsaw-puzzle, notes-book, book-flip-page, menu-navigation-horizontal, bookmarks-document, book-library-shelf-1, analytics-graph-bar-horizontal, floppy-disk, volume-control-up-1, video-game-controller, time-stopwatch, saving-money-seedling) | [Streamline Freehand](https://www.streamlinehq.com/icons/streamline-freehand) (безкоштовна частина; знайдено через список [luizov/icon-libraries](https://github.com/luizov/icon-libraries)) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Streamline (Webalys) | `src/icons.ts`; вбудовані як SVG, без змін. book-flip-page також на іконці застосунку (`public/icons/`) |
| Іконки «галочка» й «хрестик» | власні | MIT | — | `src/icons.ts` |
| Шрифт заголовків Caveat | [Google Fonts](https://fonts.google.com/specimen/Caveat) | [SIL Open Font License 1.1](https://openfontlicense.org) | Impallari Type | `public/fonts/` (лише кирилиця й латиниця) |

## Лише для особистого перегляду (не імпортуються)

EF SET, Language Reactor, English File (© Oxford University Press), Anki, YouTube —
у застосунку тільки посилання. Матеріали цих сервісів у репозиторій не потрапляють.

## Не імпортуємо

Матеріали з ліцензіями NC («некомерційне») і матеріали без ліцензії.
