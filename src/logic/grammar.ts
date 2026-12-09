// Логіка «Каркаса речення»: слоти, плитки, перевірка відповідей, мітки помилок.
// Чиста (без браузера й бази), тому перевіряється тестами.
import type { Attempt, ErrorEntry, ErrorTag } from '../types.ts';

/**
 * Слоти формули «Хто → (частота) → Дія → Що / кого → Де → Коли».
 * a — допоміжне слово (do, does, not, can, am…), воно стає попереду в питаннях.
 */
export type Slot = 'a' | 'w' | 'f' | 'v' | 'o' | 'p' | 't' | 'x';

export const SLOT_NAMES: Record<Slot, string> = {
  w: 'Хто',
  f: 'Як часто',
  v: 'Дія',
  o: 'Що / кого / який',
  p: 'Де',
  t: 'Коли',
  a: 'Допоміжне',
  x: 'Слово',
};

/** Порядок слотів у формулі (для легенди). */
export const FORMULA: Slot[] = ['w', 'f', 'v', 'o', 'p', 't'];

export interface Tile {
  slot: Slot;
  text: string;
}

export interface ParsedSentence {
  tiles: Tile[];
  /** Розділовий знак у кінці: '.', '?' або '!'. */
  end: string;
}

/** Розбирає запис виду 'w:I|v:am|o:a gamer.' на плитки. */
export function parseTiles(src: string): ParsedSentence {
  const m = src.trim().match(/^(.*?)([.?!])?$/s)!;
  const body = m[1];
  const end = m[2] ?? '.';
  const tiles = body.split('|').map((part) => {
    const i = part.indexOf(':');
    const slot = (i === 1 ? part[0] : 'x') as Slot;
    const text = (i === 1 ? part.slice(2) : part).trim();
    return { slot: slot in SLOT_NAMES ? slot : 'x', text } as Tile;
  });
  return { tiles, end };
}

/** Звичайне речення з плиток: 'I am a gamer.' */
export function sentenceText(p: ParsedSentence): string {
  return p.tiles.map((t) => t.text).join(' ') + p.end;
}

/** Плитки зі звичайного речення без розмітки (кожне слово — окрема плитка). */
export function plainTiles(sentence: string): ParsedSentence {
  const m = sentence.trim().match(/^(.*?)([.?!])?$/s)!;
  return { tiles: m[1].split(/\s+/).filter(Boolean).map((text) => ({ slot: 'x', text })), end: m[2] ?? '.' };
}

export type SentenceKind = 'statement' | 'question' | 'negative';

export function sentenceKind(text: string): SentenceKind {
  if (text.trim().endsWith('?')) return 'question';
  const n = normalize(text);
  return /\bnot\b/.test(n) ? 'negative' : 'statement';
}

export const KIND_NAMES: Record<SentenceKind, string> = {
  statement: 'Твердження',
  question: 'Питання',
  negative: 'Заперечення',
};

// ---- Порівняння відповідей ----

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\b(\w+)n't\b/g, '$1 not'],
  [/\bi'm\b/g, 'i am'],
  // На телефоні апостроф часто пропускають: dont, doesnt, cant, im.
  [/\bcant\b/g, 'can not'],
  [/\b(do|does|did|is|are|was|were|have|has)nt\b/g, '$1 not'],
  [/\bim\b/g, 'i am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
  [/'d\b/g, ' would'],
  [/\b(he|she|it|there|that|what|who|where|here)'s\b/g, '$1 is'],
];

/** Спрощує речення для порівняння: малі літери, без розділових знаків, скорочення розгорнуті. */
export function normalize(text: string): string {
  let s = text.toLowerCase().replace(/[’‘`´]/g, "'");
  for (const [re, to] of CONTRACTIONS) s = s.replace(re, to);
  return s
    .replace(/[.,!?;:"«»()—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Чи збігається відповідь з одним із правильних варіантів. */
export function isCorrect(answer: string, accepted: string[]): boolean {
  const a = normalize(answer);
  return a.length > 0 && accepted.some((r) => normalize(r) === a);
}

const ARTICLES = new Set(['a', 'an', 'the']);
const DO_WORDS = new Set(['do', 'does', 'did']);

/** Підбирає мітку помилки, порівнюючи неправильне речення з правильним. */
export function detectTag(wrong: string, right: string, fallback: ErrorTag = 'other'): ErrorTag {
  const a = normalize(wrong).split(' ').filter(Boolean);
  const b = normalize(right).split(' ').filter(Boolean);
  const same = (x: string[], y: string[]) => x.length === y.length && x.every((w, i) => w === y[i]);
  if (same(a, b)) return fallback;
  if (same([...a].sort(), [...b].sort())) return 'word-order';
  const noArt = (x: string[]) => x.filter((w) => !ARTICLES.has(w));
  if (same(noArt(a), noArt(b))) return 'article';
  const diff = [...a.filter((w) => !b.includes(w)), ...b.filter((w) => !a.includes(w))];
  if (diff.length > 0 && diff.every((w) => DO_WORDS.has(w))) return 'do-does';
  const stem = (x: string[]) => x.map((w) => (w.length > 3 ? w.replace(/(?:es|s)$/, '') : w));
  if (same(stem(a), stem(b))) return '-s';
  if (diff.some((w) => DO_WORDS.has(w))) return 'do-does';
  return fallback;
}

export const TAG_NAMES: Record<ErrorTag, string> = {
  'word-order': 'порядок слів',
  '-s': '-s',
  article: 'a / the',
  'do-does': 'do / does',
  tense: 'час',
  other: 'інше',
};

export const TAGS = Object.keys(TAG_NAMES) as ErrorTag[];

// ---- Плитки ----

/** Перемішує масив (Фішер — Єйтс). rand — для тестів. */
export function shuffle<T>(list: T[], rand: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Перемішує плитки так, щоб вони точно не стояли в правильному порядку. */
export function shuffleTiles(tiles: Tile[], rand: () => number = Math.random): Tile[] {
  const key = tiles.map((t) => t.text).join(' ');
  const distinct = new Set(tiles.map((t) => t.text)).size > 1;
  for (let i = 0; i < 20; i++) {
    const s = shuffle(tiles, rand);
    if (!distinct || s.map((t) => t.text).join(' ') !== key) return s;
  }
  return [...tiles].reverse();
}

/** Чи складено плитки в правильному порядку (однакові слова взаємозамінні). */
export function tilesInOrder(chosen: Tile[], right: Tile[]): boolean {
  return chosen.length === right.length && chosen.every((t, i) => t.text === right[i].text);
}

// ---- Підсумки ----

/** Точність по кожній темі: { тиждень: { ok, total } }. */
export function accuracyByTopic(attempts: Attempt[]): Map<number, { ok: number; total: number }> {
  const out = new Map<number, { ok: number; total: number }>();
  for (const a of attempts) {
    const r = out.get(a.week) ?? { ok: 0, total: 0 };
    r.total++;
    if (a.ok) r.ok++;
    out.set(a.week, r);
  }
  return out;
}

export function percent(ok: number, total: number): number {
  return total ? Math.round((ok / total) * 100) : 0;
}

/** Найчастіші мітки помилок (за потреби — лише з певної дати). */
export function topTags(errors: ErrorEntry[], limit = 3, since?: string): Array<{ tag: ErrorTag; count: number }> {
  const counts = new Map<ErrorTag, number>();
  for (const e of errors) {
    if (since && e.date < since) continue;
    counts.set(e.tag, (counts.get(e.tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((x, y) => y.count - x.count || TAGS.indexOf(x.tag) - TAGS.indexOf(y.tag))
    .slice(0, limit);
}

/** Скільки разів треба правильно скласти речення з помилкою, щоб воно пішло з повторів. */
export const FIX_TARGET = 2;

/** Помилки, які ще треба повторити: спершу найстаріші. */
export function errorsToRepeat(errors: ErrorEntry[], limit: number): ErrorEntry[] {
  return errors
    .filter((e) => (e.fixedCount ?? 0) < FIX_TARGET)
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))
    .slice(0, limit);
}

/** Теми, у яких найбільше помилок — для повтору після 12 тижнів. */
export function weakTopics(errors: ErrorEntry[], limit = 3): number[] {
  const counts = new Map<number, number>();
  for (const e of errors) {
    if (e.grammarTopicWeek) counts.set(e.grammarTopicWeek, (counts.get(e.grammarTopicWeek) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limit).map(([w]) => w);
}
