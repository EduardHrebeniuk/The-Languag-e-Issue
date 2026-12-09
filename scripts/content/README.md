# Як зібрано колоди

Скрипти, якими зроблено `public/data/decks/*.json`. Запускаються вручну на комп'ютері розробника,
сирі файли (≈ 4 ГБ) у репозиторій не кладемо.

1. Завантажити в `/tmp/raw/`: Tatoeba (`per_language/eng|ukr/*_sentences_detailed.tsv`, `ukr-eng_links.tsv`,
   `user_languages.csv`, `sentences_with_audio.csv`), NGSL 1.2 і NGSL-Spoken (stats, lemmatized, with definitions),
   VOA Word Book (PDF → `pdftotext -layout`), npm-пакет `openmoji` (лише дані й SVG).
2. `pairs.py` — пари, де обидва автори носії мови → `score.py` — прості речення (усі слова з NGSL).
3. `kaikki_filter2.py` — українські переклади для слів NGSL з дампу kaikki.org (читає потік).
4. `voa_parse.py` — визначення з VOA Word Book.
5. `build.py` (+ `overrides.py`, ручні правки перекладів) → `sentences.py` → `export_app.py`
   (+ `emoji_curated.py`, ручний вибір іконок) → `public/data/`.
