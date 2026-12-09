// Готові тексти для Читалки й Бібліотеки (чиста логіка, без бази й мережі).
// Дані — public/data/texts/ready.json; зібрано скриптом scripts/content/texts.py
// з уроків VOA Let's Learn English (суспільне надбання) та історій StoryWeaver (CC BY 4.0).
import type { Level, LibraryItem, LibraryTopic, ReaderText } from '../types.ts';

export interface ReadyText {
  id: string;
  title: string;
  body: string;
  source: string;
  sourceUrl: string;
  license: string;
  author: string;
  level: Level;
  topic: LibraryTopic;
  /** Кількість слів (без імен). */
  words: number;
  /** % слів тексту з перших 1000 найчастіших слів NGSL. */
  ngsl1k: number;
  /** % слів з усього NGSL (≈ 2800 слів). */
  ngsl: number;
  /** Найчастіші слова поза NGSL — підказка, що може бути новим. */
  hard: string[];
  /** Номер уроку VOA Let's Learn English. */
  lesson?: number;
}

export interface ReadyData {
  version: number;
  texts: ReadyText[];
}

/** Id тексту в Читалці. За ним видно, що текст готовий, і його не дублюємо. */
export function readyReaderId(r: Pick<ReadyText, 'id'>): string {
  return `ready-${r.id}`;
}

export function isReadyId(id: string): boolean {
  return id.startsWith('ready-');
}

export function readyToReaderText(r: ReadyText, createdAt: string): ReaderText {
  return {
    id: readyReaderId(r),
    title: r.title,
    body: r.body,
    source: r.source,
    sourceUrl: r.sourceUrl,
    license: r.license,
    author: r.author,
    createdAt,
  };
}

/** Запис Бібліотеки для готового тексту (поки його не змінили, він живе лише у файлі). */
export function readyToLibraryItem(r: ReadyText): LibraryItem {
  return {
    id: readyReaderId(r),
    title: r.title,
    url: r.sourceUrl,
    level: r.level,
    topic: r.topic,
    kind: 'text',
    note: `${shortSource(r)} · ${r.words} слів · ${r.license}`,
    textId: readyReaderId(r),
  };
}

export function shortSource(r: Pick<ReadyText, 'source'>): string {
  return r.source.startsWith('VOA') ? 'VOA' : 'StoryWeaver';
}

/**
 * Записи Бібліотеки: власні + готові, яких ще немає серед власних (збережений готовий запис
 * має той самий id — тоді показуємо збережений, з позначкою «цікаво / ні»).
 */
export function mergeLibrary(own: LibraryItem[], ready: ReadyText[]): LibraryItem[] {
  const ids = new Set(own.map((i) => i.id));
  return [...own, ...ready.map(readyToLibraryItem).filter((i) => !ids.has(i.id))];
}

const LEVEL_ORDER: Record<Level, number> = { A1: 0, A2: 1, B1: 2, B2: 3 };

/** Від легшого до складнішого: рівень, потім більше знайомих слів, потім коротші. */
export function sortReady(list: ReadyText[]): ReadyText[] {
  return [...list].sort(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.ngsl1k - a.ngsl1k || a.words - b.words,
  );
}

/** Скільки хвилин читати: ≈ 60 слів на хвилину для початківця, щонайменше 1. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 60));
}
