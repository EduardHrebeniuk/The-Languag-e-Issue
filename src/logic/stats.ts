// Аналітика й тижневий підсумок для Obsidian. Чиста логіка — легко перевіряти тестами.
import type { Card, DayKind, ErrorEntry, ErrorTag, Review, Session } from '../types.ts';
import { XP_PER_BLOCK, dateKey, dayStatus, sumMinutes, weekStart } from './day.ts';
import { TAG_NAMES, topTags } from './grammar.ts';
import { cardStatus, recallRate } from './srs.ts';

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: string, n: number): string {
  const d = parse(date);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** Тиждень за ISO 8601: '2026-W50'. */
export function isoWeek(date: string): string {
  const d = parse(date);
  const day = (d.getDay() + 6) % 7; // пн = 0
  d.setDate(d.getDate() - day + 3); // четвер цього тижня
  const year = d.getFullYear();
  const jan4 = new Date(year, 0, 4);
  const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Що порадити на наступний тиждень за найчастішою міткою помилки. */
export const FOCUS: Record<ErrorTag, string> = {
  'word-order': 'порядок слів — «Каркас речення», теми 1 і 6',
  '-s': '-s у he / she — тема 4–5',
  article: 'a / the — теми 3 і 11',
  'do-does': 'питання й заперечення з do / does — тема 4–5',
  tense: 'часи — теми 8, 9–10, 12',
  other: 'повтор журналу помилок',
};

export interface WeekReport {
  week: string;
  start: string;
  end: string;
  minutes: number;
  bonusMinutes: number;
  inputMinutes: number;
  normalDays: number;
  minimalDays: number;
  xp: number;
  /** Розмова (speaking) цього тижня — «бос». */
  boss: boolean;
  newWords: number;
  knownWords: number;
  recall: { ok: number; total: number };
  topTags: ErrorTag[];
  focus: string;
}

export interface ReportInput {
  sessions: Session[];
  kindOf: (date: string) => DayKind;
  cards: Card[];
  reviews: Review[];
  errors: ErrorEntry[];
}

/** Підсумок тижня, у якому лежить дата (пн–нд). */
export function weekReport(input: ReportInput, date: string): WeekReport {
  const start = weekStart(date);
  const end = addDays(start, 6);
  const inWeek = input.sessions.filter((s) => s.date >= start && s.date <= end);
  const byDate = new Map<string, Session[]>();
  for (const s of inWeek) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
  let normalDays = 0;
  let minimalDays = 0;
  for (const [d, list] of byDate) {
    const kind = input.kindOf(d);
    if (kind === 'normal' && dayStatus(list, kind).planDone) normalDays++;
    else minimalDays++;
  }
  const errorsInWeek = input.errors.filter((e) => e.date >= start && e.date <= end);
  const tags = topTags(errorsInWeek, 3).map((t) => t.tag);
  return {
    week: isoWeek(start),
    start,
    end,
    minutes: sumMinutes(inWeek),
    bonusMinutes: sumMinutes(inWeek.filter((s) => s.block === 'bonus')),
    inputMinutes: sumMinutes(inWeek.filter((s) => s.type === 'listening' || s.type === 'reading')),
    normalDays,
    minimalDays,
    xp: inWeek.length * XP_PER_BLOCK,
    boss: inWeek.some((s) => s.type === 'speaking'),
    newWords: input.cards.filter((c) => c.createdAt.slice(0, 10) >= start && c.createdAt.slice(0, 10) <= end).length,
    knownWords: input.cards.filter((c) => cardStatus(c) === 'known').length,
    recall: recallRate(input.reviews.filter((r) => r.date >= start && r.date <= end)),
    topTags: tags,
    focus: tags.length ? FOCUS[tags[0]] : 'та сама тема «Каркаса речення» або наступна',
  };
}

function hours(min: number): string {
  return String(Math.round((min / 60) * 10) / 10).replace('.', ',');
}

/** Markdown для RPG-трекера в Obsidian (формат — з CLAUDE.md). */
export function reportMarkdown(r: WeekReport): string {
  return [
    `## English — тиждень ${r.week}`,
    `- Години: ${hours(r.minutes)} (бонус: ${hours(r.bonusMinutes)})`,
    `- Дні: ${r.normalDays} звичайних, ${r.minimalDays} мінімальних`,
    `- XP English: +${r.xp}`,
    `- Бос тижня (розмова): ${r.boss ? 'так' : 'ні'}`,
    `- Слова: +${r.newWords} нових, ${r.knownWords} знаю`,
    `- Топ помилки: ${r.topTags.length ? r.topTags.join(', ') : '—'}`,
    `- Фокус наступного тижня: ${r.focus}`,
    '',
  ].join('\n');
}

/** Два дні поспіль без жодного блоку (вчора й позавчора) — привід м'яко знизити норму. */
export function twoDaysMissed(sessions: Session[], today: string): boolean {
  if (!sessions.length) return false;
  const first = sessions.reduce((m, s) => (s.date < m ? s.date : m), sessions[0].date);
  const y1 = addDays(today, -1);
  const y2 = addDays(today, -2);
  if (first > y2) return false; // ще не було двох днів з початку
  const dates = new Set(sessions.map((s) => s.date));
  return !dates.has(y1) && !dates.has(y2);
}

export { TAG_NAMES };
