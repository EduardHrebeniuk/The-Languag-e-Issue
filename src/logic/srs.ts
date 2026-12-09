// Інтервальні повтори через бібліотеку ts-fsrs (алгоритм FSRS, як у сучасному Anki).
// Тут — лише «обгортка»: створити стан картки, записати відповідь, зібрати чергу на сьогодні.
import { DefaultScheduler, Rating } from 'ts-fsrs';
import type { Card, CardKind, Review } from '../types.ts';
import { dateKey } from './day.ts';

export type Grade = 1 | 2 | 3 | 4;

export const GRADE_NAMES: Record<Grade, string> = { 1: 'Знову', 2: 'Важко', 3: 'Добре', 4: 'Легко' };

export const KIND_NAMES: Record<CardKind, string> = {
  word: 'Слово в реченні',
  cloze: 'Заповни пропуск',
  chunk: 'Готова фраза',
  grammar: 'Граматика',
  sentence: 'Речення',
};

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler>>;

let schedulerPromise: Promise<Scheduler> | null = null;

/** Налаштування: мета — пам'ятати 90% карток; короткі кроки 1 і 10 хв для нових. */
export function scheduler(): Promise<Scheduler> {
  schedulerPromise ??= DefaultScheduler({
    desiredRetention: 0.9,
    enableShortTerm: true,
    learningSteps: ['1m', '10m'],
    relearningSteps: ['10m'],
    enableFuzz: true,
    maximumInterval: 365,
  });
  return schedulerPromise;
}

/** Стан FSRS зберігаємо як звичайний обʼєкт (дати — рядками), щоб він переживав експорт у JSON. */
function toPlain(c: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(c)) as Record<string, unknown>;
}

/** Повертає дати назад у вигляд Date, як того чекає ts-fsrs. (Тип never — бо типи бібліотеки дуже складні.) */
function revive(plain: unknown): never {
  const c = { ...(plain as Record<string, unknown>) };
  for (const k of ['dueAt', 'lastReviewAt']) {
    if (typeof c[k] === 'string') c[k] = new Date(c[k] as string);
  }
  return c as never;
}

export async function newFsrsState(now = new Date()): Promise<{ fsrs: unknown; due: string }> {
  const c = (await scheduler()).newCard({ now });
  return { fsrs: toPlain(c), due: now.toISOString() };
}

/** Чи картку ще жодного разу не повторювали. */
export function isNew(card: Card): boolean {
  return ((card.fsrs as { reps?: number } | null)?.reps ?? 0) === 0;
}

/** Записує відповідь: повертає оновлену картку й запис у журнал повторів. */
export async function applyGrade(card: Card, grade: Grade, now = new Date()): Promise<{ card: Card; review: Review }> {
  const s = await scheduler();
  const res = s.review({ card: revive(card.fsrs), grade: grade as unknown as typeof Rating.Good, now });
  const next = toPlain(res.card);
  return {
    card: { ...card, fsrs: next, due: String(next.dueAt) },
    review: {
      id: `${card.id}-${now.getTime()}`,
      cardId: card.id,
      date: dateKey(now),
      at: now.toISOString(),
      rating: grade,
      wasNew: isNew(card),
    },
  };
}

/** Через скільки покажемо картку при кожній відповіді: { 1: '1 хв', 3: '4 дн', … }. */
export async function previewIntervals(card: Card, now = new Date()): Promise<Record<Grade, string>> {
  const s = await scheduler();
  const out = {} as Record<Grade, string>;
  for (const item of s.preview({ card: revive(card.fsrs), now })) {
    const due = new Date((item.card as { dueAt: Date }).dueAt);
    out[item.grade as Grade] = formatInterval(due.getTime() - now.getTime());
  }
  return out;
}

export function formatInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} хв`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} год`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} дн`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} міс`;
  return `${Math.round((days / 365) * 10) / 10} р`;
}

// ---- Черга на сьогодні (чиста логіка) ----

export interface Limits {
  /** Скільки нових карток на день. */
  newPerDay: number;
  /** Скільки повторів максимум за день — щоб не було «боргу» (принцип 1). */
  reviewsPerDay: number;
}

export const DEFAULT_LIMITS: Limits = { newPerDay: 10, reviewsPerDay: 80 };

export interface Queue {
  due: Card[];
  fresh: Card[];
  /** Скільки прострочених карток не влізло в ліміт — вони просто почекають. */
  waiting: number;
}

/** Збирає чергу: спершу ті, що «чекають» найдовше, потім нові (у порядку додавання). */
export function buildQueue(cards: Card[], reviews: Review[], now: Date, limits: Limits): Queue {
  const today = dateKey(now);
  const todays = reviews.filter((r) => r.date === today);
  const newDone = new Set(todays.filter((r) => r.wasNew).map((r) => r.cardId)).size;
  const reviewDone = new Set(todays.filter((r) => !r.wasNew).map((r) => r.cardId)).size;
  const nowIso = now.toISOString();
  const dueAll = cards
    .filter((c) => !isNew(c) && c.due <= nowIso)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const dueRoom = Math.max(0, limits.reviewsPerDay - reviewDone);
  const due = dueAll.slice(0, dueRoom);
  const fresh = cards
    .filter(isNew)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
    .slice(0, Math.max(0, limits.newPerDay - newDone));
  return { due, fresh, waiting: dueAll.length - due.length };
}

export type CardStatus = 'new' | 'learning' | 'known';

/** «Знаю» — коли наступний повтор не раніше, ніж через 3 тижні. */
export function cardStatus(card: Card): CardStatus {
  if (isNew(card)) return 'new';
  const f = card.fsrs as { scheduledDays?: number; state?: number };
  return f.state === 2 && (f.scheduledDays ?? 0) >= 21 ? 'known' : 'learning';
}

/** Частка «згаданих» відповідей (не «Знову») серед повторів старих карток. */
export function recallRate(reviews: Review[], since?: string): { ok: number; total: number } {
  const list = reviews.filter((r) => !r.wasNew && (!since || r.date >= since));
  return { ok: list.filter((r) => r.rating > 1).length, total: list.length };
}

// ---- Текст картки ----

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Ділить речення на шматки: [до, слово, після]. Якщо слова немає — [речення, '', '']. */
export function splitAround(sentence: string, word: string): [string, string, string] {
  const w = word.trim();
  if (!w) return [sentence, '', ''];
  const re = new RegExp(`(^|[^\\p{L}'])(${escapeRe(w)})(?=$|[^\\p{L}'])`, 'iu');
  const m = re.exec(sentence);
  if (!m) return [sentence, '', ''];
  const start = m.index + m[1].length;
  return [sentence.slice(0, start), sentence.slice(start, start + m[2].length), sentence.slice(start + m[2].length)];
}

export function containsWord(sentence: string, word: string): boolean {
  return splitAround(sentence, word)[1] !== '';
}

/** Речення з пропуском: 'I ____ Dota every day.' */
export function clozeText(sentence: string, word: string): string {
  const [a, w, b] = splitAround(sentence, word);
  return w ? `${a}${'_'.repeat(Math.max(4, Math.min(w.length, 10)))}${b}` : sentence;
}
