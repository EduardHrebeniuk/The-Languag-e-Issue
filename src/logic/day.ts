// Чиста логіка дня: без браузера й бази, тому її легко перевіряти тестами.
import type { Block, DayKind, Session, SessionType } from '../types.ts';

export const BLOCK_MINUTES = 15;
export const XP_PER_BLOCK = 10;

/** Дата у форматі YYYY-MM-DD за місцевим часом (не UTC). */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Скільки блоків у плані дня. Мінімальний день = 1 блок. */
export function blocksInPlan(kind: DayKind): number {
  return kind === 'minimal' ? 1 : 2;
}

export interface DayStatus {
  block1Done: boolean;
  block2Done: boolean;
  /** Скільки блоків з плану виконано (бонусні не рахуються). */
  planBlocksDone: number;
  planDone: boolean;
  /** День зараховано, щойно є хоч один блок (принцип 4). */
  dayCounted: boolean;
  /** Квиток на гру — після першого блоку дня. */
  ticket: boolean;
  minutes: number;
  xp: number;
}

export function dayStatus(sessions: Session[], kind: DayKind): DayStatus {
  const block1Done = sessions.some((s) => s.block === 1);
  const block2Done = sessions.some((s) => s.block === 2);
  const planBlocksDone = (block1Done ? 1 : 0) + (kind === 'normal' && block2Done ? 1 : 0);
  const planDone = planBlocksDone >= blocksInPlan(kind);
  const dayCounted = sessions.length > 0;
  return {
    block1Done,
    block2Done,
    planBlocksDone,
    planDone,
    dayCounted,
    ticket: dayCounted,
    minutes: sumMinutes(sessions),
    xp: sessions.length * XP_PER_BLOCK,
  };
}

/** Який блок пропонувати наступним. Після плану — бонус. */
export function nextBlock(sessions: Session[], kind: DayKind): Block {
  const st = dayStatus(sessions, kind);
  if (!st.block1Done) return 1;
  if (kind === 'normal' && !st.block2Done) return 2;
  return 'bonus';
}

export function sumMinutes(sessions: Session[]): number {
  return sessions.reduce((acc, s) => acc + s.minutes, 0);
}

const INPUT_TYPES: SessionType[] = ['listening', 'reading'];

export interface Totals {
  totalMinutes: number;
  /** Слухання й читання — головний показник накопичення. */
  inputMinutes: number;
  bonusMinutes: number;
  totalXp: number;
  daysCounted: number;
}

/** Накопичені підсумки за весь час. Вони лише ростуть. */
export function totals(all: Session[]): Totals {
  const days = new Set(all.map((s) => s.date));
  return {
    totalMinutes: sumMinutes(all),
    inputMinutes: sumMinutes(all.filter((s) => INPUT_TYPES.includes(s.type))),
    bonusMinutes: sumMinutes(all.filter((s) => s.block === 'bonus')),
    totalXp: all.length * XP_PER_BLOCK,
    daysCounted: days.size,
  };
}

/** Понеділок тижня, у якому лежить дата (YYYY-MM-DD). */
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const shift = (dt.getDay() + 6) % 7; // пн = 0
  dt.setDate(dt.getDate() - shift);
  return dateKey(dt);
}

export interface WeekSummary {
  normalDays: number;
  minimalDays: number;
  minutes: number;
}

/**
 * Дні з виконаною нормою за тиждень (пн–нд), окремо звичайні й мінімальні.
 * kindOf — який тип дня був обраний (за замовчуванням звичайний).
 */
export function weekSummary(
  all: Session[],
  today: string,
  kindOf: (date: string) => DayKind,
): WeekSummary {
  const start = weekStart(today);
  const inWeek = all.filter((s) => s.date >= start && s.date <= today && weekStart(s.date) === start);
  const byDate = new Map<string, Session[]>();
  for (const s of inWeek) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
  let normalDays = 0;
  let minimalDays = 0;
  for (const [date, list] of byDate) {
    const kind = kindOf(date);
    const st = dayStatus(list, kind);
    if (!st.dayCounted) continue;
    // Звичайний день із двома блоками — «звичайний»; усе інше — «мінімальний».
    if (kind === 'normal' && st.planDone) normalDays++;
    else minimalDays++;
  }
  return { normalDays, minimalDays, minutes: sumMinutes(inWeek) };
}

/** 135 → «2 год 15 хв», 40 → «40 хв». */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m} хв`;
  if (m === 0) return `${h} год`;
  return `${h} год ${m} хв`;
}

/** Мілісекунди → «мм:сс». */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
