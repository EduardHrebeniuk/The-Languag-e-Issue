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

/** Формат файлу експорту. */
export interface ExportFile {
  app: 'english-path';
  version: 1;
  exportedAt: string;
  sessions: Session[];
  days: DayPlan[];
  meta: Record<string, unknown>;
}
