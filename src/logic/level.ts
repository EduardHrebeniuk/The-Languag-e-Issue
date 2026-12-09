// Перевірка рівня (EF SET): чиста логіка для форми й історії.
import type { LevelCheck } from '../types.ts';

/** Перевіряє бал: ціле число від 0 до 100, порожнє — «не вказано». */
export function parseScore(raw: string): number | undefined | null {
  const t = raw.trim();
  if (!t) return undefined;
  const n = Number(t);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
}

/** Один рядок історії: «2026-12-09 · EF SET 35 (читання 30, слухання 40)». */
export function levelLine(l: LevelCheck): string {
  const parts: string[] = [];
  if (l.efsetScore !== undefined) parts.push(`EF SET ${l.efsetScore}`);
  const sub = [
    l.readingScore !== undefined ? `читання ${l.readingScore}` : null,
    l.listeningScore !== undefined ? `слухання ${l.listeningScore}` : null,
  ].filter(Boolean);
  if (sub.length) parts.push(`(${sub.join(', ')})`);
  return [l.date, parts.join(' ')].filter(Boolean).join(' · ');
}
