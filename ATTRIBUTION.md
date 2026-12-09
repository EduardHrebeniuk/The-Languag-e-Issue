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

## Готові тексти Читалки й Бібліотеки (з версії 0.7.0)

Файл `public/data/texts/ready.json`, зібрано скриптом `scripts/content/texts.py`. У кожного тексту
є поля `source`, `sourceUrl`, `license`, `author` — Читалка показує їх під текстом.

- **52 розмови VOA Let's Learn English, рівень 1** — лише текст розмов зі сторінок
  [learningenglish.voanews.com](https://learningenglish.voanews.com/p/5644.html). Матеріали, створені VOA, —
  суспільне надбання. Фото, відео й аудіо не копіюємо: кнопка «Слухати» веде на сайт VOA.
- **44 історій StoryWeaver** (Pratham Books) — текст англійською з
  [global-asp/pb-source](https://github.com/global-asp/pb-source), ліцензія
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Ілюстрації не беремо. Тексти не змінювали,
  лише прибрали розмітку сторінок.

| Історія | Автор тексту / перекладач | Ліцензія | Джерело |
| --- | --- | --- | --- |
| I Can Help! | Text: Mini Shrinivasan | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0115_i-can-help.md) |
| Going to Buy a Book | Text: Rukmini Banerji | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0094_going-to-buy-a-book.md) |
| My Friends | Text: Rukmini Banerji; Translation: Manisha Chaudhry | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0064_my-friends.md) |
| My Best Friend | Text: Anupa Lal | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0125_my-best-friend.md) |
| I Can Make Things! | Text: Mini Shrinivasan | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0103_i-can-make-things.md) |
| Didi's knowledge | Text: Rachita Uday Kumar | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0230_didi-s-knowledge.md) |
| Rani's First Day at School | Text: Cheryl Rao | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0020_rani-s-first-day-at-school.md) |
| We Don't Pick Up Dog Family | Text: Oviee Sarwate | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0392_we-don-t-pick-up-dog-family.md) |
| The Man likes to Sing | Text: Ajay Puttam | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0209_the-man-likes-to-sing.md) |
| Timmi's dream | Text: Rachita Uday Kumar | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0193_timmi-s-dream.md) |
| Long Water | Text: Madhuri Pai | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0178_long-water.md) |
| Follow Your Dreams | Text: Subhashree Beeman | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0233_follow-your-dreams.md) |
| A Kind Boy. | Text: Arushi Raj | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0309_a-kind-boy.md) |
| Mischievous Monkey | Text: Avinash Kumar | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0223_mischievous-monkey.md) |
| Be greater than others | Text: Sreedhar Vankadara | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0219_be-greater-than-others.md) |
| I Am Not Afraid! | Text: Mini Shrinivasan | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0114_i-am-not-afraid.md) |
| Best Friends Forever | Text: Lakshmi Stitha | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0271_best-friends-forever.md) |
| Rumniya | Text: Rukmini Banerji | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0102_rumniya.md) |
| Food Thieves | Text: Pahi Shrivastava | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0427_food-thieves.md) |
| Our easy escape | Text: Aryan NK | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0306_our-easy-escape.md) |
| Didi and the Colourful Treasure | Text: Rukmini Banerji; Translation: Rukmini Banerji | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0167_didi-and-the-colourful-treasure.md) |
| Phani's Funny Chappals | Text: Sridala Swami | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0112_phani-s-funny-chappals.md) |
| Jack and Anny go to space | Text: Kalyani Radhakrishnan | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0337_jack-and-anny-go-to-space.md) |
| Naughty or Not (Tell me now series) | Text: Madhav Chavan | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0074_naughty-or-not-tell-me-now-series.md) |
| Clean Surroundings and Keep Bright | Text: Sreedhar Vankadara | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0212_clean-surroundings-and-keep-bright.md) |
| Adventures of Anna | Text: Jyothi Tanu | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0288_adventures-of-anna.md) |
| Not Now, Not Now! | Text: Rohini Nilekani | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0005_not-now-not-now.md) |
| The love of art | Text: Rachita Uday Kumar | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0255_the-love-of-art.md) |
| The King and his music | Text: Anusha Ravilla | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0217_the-king-and-his-music.md) |
| The little girl and Teddy | Text: Nehasvita v | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0267_the-little-girl-and-teddy.md) |
| My brother | Text: Jyothi Tanu | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0303_my-brother.md) |
| Naughty Dog | Text: Kanchan Bannerjee | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0129_naughty-dog.md) |
| The wait | Text: Reshma Krishnamurthy Sharma | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0409_the-wait.md) |
| Where is my Home? | Text: Vedic Kashyap | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0243_where-is-my-home.md) |
| Croaky the Frog | Text: Aahan Sarin | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0279_croaky-the-frog.md) |
| Going to a Wedding | Text: Rukmini Banerji | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0028_going-to-a-wedding.md) |
| My Car | Text: Phidi Pulu | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0066_my-car.md) |
| The Brave Girl | Text: Dhriti Nut | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0201_the-brave-girl.md) |
| Climb and Hop | Text: Baani Pahwa | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0162_climb-and-hop.md) |
| The Carpenter's last job | Text: Rupa Prakash | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0322_the-carpenter-s-last-job.md) |
| Ammu's Puppy | Text: Sowmya Rajendran | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0151_ammu-s-puppy.md) |
| Look At Me | Text: Pankaj Chaturvedi; Translation: Manisha Chaudhry | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0041_look-at-me.md) |
| Nina Plays With the Butterflies | Text: Adhvika Deepak | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0257_nina-plays-with-the-butterflies.md) |
| My Balwadi | Text: Rukmini Banerji; Translation: Madhav Chavan | CC BY 4.0 | [pb-source](https://github.com/global-asp/pb-source/blob/master/en/0038_my-balwadi.md) |

Рівень (A1 / A2 / B1) — наша приблизна оцінка за списком NGSL (частка слів із 1000 найчастіших).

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
