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

/** Формат файлу експорту. Версія 1 — лише V1 (без помилок і відповідей). */
export interface ExportFile {
  app: 'english-path';
  version: 1 | 2;
  exportedAt: string;
  sessions: Session[];
  days: DayPlan[];
  errors?: ErrorEntry[];
  attempts?: Attempt[];
  meta: Record<string, unknown>;
}
