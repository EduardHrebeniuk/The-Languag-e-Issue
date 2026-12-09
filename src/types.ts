// Типи даних застосунку (див. «Модель даних» у CLAUDE.md).

export type DayKind = 'normal' | 'minimal';

export type SessionType =
  | 'srs'
  | 'pronunciation'
  | 'grammar'
  | 'listening'
  | 'reading'
  | 'speaking';

export type Block = 1 | 2 | 'bonus';

/** Один виконаний блок навчання. */
export interface Session {
  id: string;
  date: string; // YYYY-MM-DD (місцевий час)
  block: Block;
  type: SessionType;
  minutes: number;
  source?: string; // назва відео / тексту
  /** Коли записано (ISO) — для Life RPG, де доба закінчується о 5:00. */
  at?: string;
  /** На якому пристрої записано (для Life RPG: кожен пристрій передає лише свої блоки). */
  device?: 'phone' | 'pc';
}

/** Вибір «звичайний / мінімальний» на конкретний день. */
export interface DayPlan {
  date: string;
  kind: DayKind;
}

export type Stage = 0 | 1 | 2 | 3 | 4;

/** Стан таймера — зберігається, щоб пережити перезавантаження сторінки. */
export interface TimerState {
  date: string;
  block: Block;
  type: SessionType;
  /** Коли натиснули «Старт» / «Продовжити» (мс), або null, якщо на паузі. */
  startedAt: number | null;
  /** Скільки мс уже набігло до останньої паузи. */
  accumulatedMs: number;
}

export interface Resource {
  id: string;
  title: string;
  url: string;
  description: string;
  kind: 'text' | 'audio' | 'video' | 'images' | 'data';
  stages: Array<Stage>;
  license: string;
  licenseUrl?: string;
  personalOnly?: boolean;
}

// ---- Каркас речення ----

export type ErrorTag = 'word-order' | '-s' | 'article' | 'do-does' | 'tense' | 'other';

/** Запис у журналі помилок. Речення з помилкою йде в повтори. */
export interface ErrorEntry {
  id: string;
  date: string;
  sentenceWrong: string;
  sentenceRight: string;
  tag: ErrorTag;
  grammarTopicWeek?: number;
  /** Переклад українською (якщо був) — підказка під час повтору. */
  uk?: string;
  /** Розмітка плиток правильного речення ('w:I|v:am…'), щоб повторювати з кольорами. */
  tiles?: string;
  /** Скільки разів потім склали правильно. */
  fixedCount?: number;
}

export type ExerciseKind = 'understand' | 'build' | 'swap' | 'translate' | 'repeat';

/** Одна відповідь у вправі — для точності по темах. */
export interface Attempt {
  id: string;
  date: string;
  week: number;
  kind: ExerciseKind;
  ok: boolean;
}

// ---- Словник ----

export type CardKind = 'word' | 'cloze' | 'chunk' | 'grammar' | 'sentence';

/** Готові колоди, що йдуть разом із застосунком. */
export type DeckId = 'words' | 'sentences';

/** Картка «Словника». Завжди з реченням із контексту (принцип 6). */
export interface Card {
  id: string;
  kind: CardKind;
  /** Слово / фраза (для cloze — те, що ховаємо в реченні; для grammar — правильне речення). */
  front: string;
  /** Речення з контексту. */
  sentence: string;
  /** Переклад слова / фрази українською. */
  translation: string;
  /** Переклад усього речення (необов'язково). */
  sentenceTranslation?: string;
  imageUrl?: string;
  /** Автор + ліцензія картинки (Openverse, OpenMoji, Commons). */
  imageAttribution?: string;
  /** Лише CC BY / CC BY-SA / суспільне надбання. */
  audioUrl?: string;
  source?: string; // 'own' | 'anki' | 'grammar' | 'tatoeba' | …
  sourceUrl?: string;
  license?: string;
  author?: string;
  tags: string[];
  /** З якої готової колоди картка (немає — власна або з Anki). */
  deck?: DeckId;
  /** Інші значення слова (дрібно на звороті). */
  otherMeanings?: string[];
  /** Пояснення простою англійською. */
  definition?: string;
  /** Додаткові рядки атрибуції (напр. звідки переклад слова). */
  credits?: string[];
  /** Стан картки ts-fsrs (дати — рядками ISO). */
  fsrs: unknown;
  /** Коли показати наступного разу (ISO) — копія з fsrs для сортування. */
  due: string;
  createdAt: string;
}

/** Одна відповідь у повторах: 1 — знову, 2 — важко, 3 — добре, 4 — легко. */
export interface Review {
  id: string;
  cardId: string;
  date: string; // YYYY-MM-DD
  at: string; // ISO
  rating: 1 | 2 | 3 | 4;
  /** Картку показали вперше. */
  wasNew: boolean;
}

// ---- Читалка, Бібліотека, Аналітика ----

export type WordState = 'new' | 'learning' | 'known';

/** Статус слова для Читалки (позначений вручну). */
export interface WordStatus {
  lemma: string;
  status: WordState;
}

/** Текст у Читалці. */
export interface ReaderText {
  id: string;
  title: string;
  body: string;
  source?: string;
  sourceUrl?: string;
  license?: string;
  author?: string;
  createdAt: string;
  /** Останнє покриття знайомими словами, % (для Аналітики). */
  coverage?: number;
  readAt?: string;
}

export type LibraryTopic = 'games' | 'anime-series' | 'music' | 'it' | 'other';
export type Level = 'A1' | 'A2' | 'B1' | 'B2';

export interface LibraryItem {
  id: string;
  title: string;
  url?: string;
  level: Level;
  topic: LibraryTopic;
  /** true — цікаво, false — ні, немає — ще не вирішив. */
  liked?: boolean;
  kind?: 'text' | 'video' | 'audio' | 'link';
  note?: string;
  /** Текст, збережений у Читалці. */
  textId?: string;
  createdAt?: string;
}

export interface LevelCheck {
  date: string;
  /** Загальний бал EF SET (0–100). */
  efsetScore?: number;
  readingScore?: number;
  listeningScore?: number;
  /** Посилання на сертифікат / сторінку результату. */
  certificateUrl?: string;
  voiceNoteNote?: string; // нотатка про голосове на 1 хв
}

/** Формат файлу експорту. 1 — V1, 2 — з помилками, 3 — зі словником, 4 — з читалкою й бібліотекою. */
export interface ExportFile {
  app: 'english-path';
  version: 1 | 2 | 3 | 4;
  exportedAt: string;
  sessions: Session[];
  days: DayPlan[];
  errors?: ErrorEntry[];
  attempts?: Attempt[];
  cards?: Card[];
  reviews?: Review[];
  words?: WordStatus[];
  texts?: ReaderText[];
  library?: LibraryItem[];
  levels?: LevelCheck[];
  meta: Record<string, unknown>;
}
