# Ліцензія даних у `public/data/`

Код застосунку — MIT. Дані в цій теці — ні: вони зібрані з відкритих джерел і мають свої ліцензії.
Через частини під CC BY-SA уся тека `public/data/` поширюється на умовах
**[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**, а речення Tatoeba
зберігають свою ліцензію **CC BY 2.0 FR**.

| Файл | Що всередині | Джерело | Ліцензія |
| --- | --- | --- | --- |
| `decks/words.json`, поле `s`, `st`, `a` | Речення-приклад і його переклад; `a` — номери речень і ніки авторів | [Tatoeba](https://tatoeba.org) (пари, де обидва автори — носії мови) | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) |
| `decks/words.json`, поле `w` і порядок слів | 958 слів із перших 1000 найчастіших (без службових) | [NGSL 1.2 і NGSL-Spoken](https://www.newgeneralservicelist.com), Browne, Culligan, Phillips | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `decks/words.json`, поле `d` (`ds: "NGSL"`) | Пояснення простою англійською | NGSL 1.2 with English definitions | CC BY-SA 4.0 |
| `decks/words.json`, поле `d` (`ds: "VOA"`) | Пояснення простою англійською | [VOA Learning English Word Book](https://learningenglish.voanews.com) | Суспільне надбання (матеріали, створені VOA) |
| `decks/words.json`, поля `t`, `o` | Переклад слова українською, інші значення | Вікісловник через [kaikki.org](https://kaikki.org) (Tatu Ylonen, wiktextract); частину перекладів уточнено вручну | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `decks/sentences.json` | 1488 речень із перекладом, від легших до складніших | Tatoeba | CC BY 2.0 FR |
| `texts/ready.json`, тексти `voa-…` | 52 розмови Let's Learn English, рівень 1 (лише текст) | [VOA Learning English](https://learningenglish.voanews.com) | Суспільне надбання |
| `texts/ready.json`, тексти `sw-…` | Дитячі історії англійською; автори — у полі `author` і в `ATTRIBUTION.md` | [StoryWeaver](https://storyweaver.org.in) / Pratham Books через [global-asp/pb-source](https://github.com/global-asp/pb-source) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `texts/ready.json`, поля `level`, `ngsl1k`, `ngsl`, `hard` | Оцінка рівня тексту | Пораховано за NGSL 1.2 | CC BY-SA 4.0 |
| `openmoji/*.svg` | 181 кольорова іконка | [OpenMoji](https://openmoji.org) | CC BY-SA 4.0 |

All emojis designed by OpenMoji – the open-source emoji and icon project. License: CC BY-SA 4.0.

Кожна картка в застосунку показує дрібним текстом автора речення (посилання на Tatoeba),
джерело перекладу, пояснення та іконки.
