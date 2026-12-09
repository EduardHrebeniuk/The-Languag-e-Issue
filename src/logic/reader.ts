// Логіка Читалки: очистити субтитри, розбити текст на слова, знайти статус слова, порахувати покриття.
import type { WordState } from '../types.ts';

/** Прибирає з субтитрів (SRT / VTT) номери, таймкоди й теги, лишає лише репліки. */
export function stripSubtitles(text: string): string {
  const isSubs = /\d{2}:\d{2}(:\d{2})?[.,]\d{3}\s*-->/.test(text);
  if (!isSubs) return text.replace(/\r\n/g, '\n').trim();
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && l !== 'WEBVTT' && !/^\d+$/.test(l) && !/-->/.test(l) && !/^(NOTE|STYLE|Kind:|Language:)/.test(l))
    .map((l) => l.replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').replace(/^[-–]\s*/, '').trim())
    .filter(Boolean);
  // Прибираємо однакові рядки поспіль (буває в автосубтитрах YouTube).
  const out: string[] = [];
  for (const l of lines) if (out[out.length - 1] !== l) out.push(l);
  return out.join('\n');
}

export interface Token {
  text: string;
  /** Слово (true) чи розділові знаки / пробіли (false). */
  word: boolean;
  /** Ключ слова: мала літера, без «'s». */
  key?: string;
  /** Номер речення, у якому стоїть токен. */
  sentence: number;
}

const WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

/** Ділить текст на слова й проміжки між ними. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  let sentence = 0;
  const pushGap = (gap: string) => {
    if (!gap) return;
    out.push({ text: gap, word: false, sentence });
    if (/[.!?]|\n/.test(gap)) sentence++;
  };
  for (const m of text.matchAll(WORD_RE)) {
    pushGap(text.slice(last, m.index));
    out.push({ text: m[0], word: true, key: wordKey(m[0]), sentence });
    last = m.index! + m[0].length;
  }
  pushGap(text.slice(last));
  return out;
}

export function wordKey(w: string): string {
  return w.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
}

/** Речення, у якому стоїть слово (для картки). */
export function sentenceOf(tokens: Token[], n: number): string {
  return tokens
    .filter((t) => t.sentence === n)
    .map((t) => t.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[^A-Za-z"'“‘(]+/, '');
}

/** Можливі початкові форми слова: plays → play, watched → watch, tries → try, making → make. */
export function lemmaCandidates(key: string): string[] {
  const out = [key];
  const add = (s: string) => {
    if (s.length >= 2 && !out.includes(s)) out.push(s);
  };
  if (key.endsWith('ies')) add(key.slice(0, -3) + 'y');
  if (key.endsWith('es')) add(key.slice(0, -2));
  if (key.endsWith('s') && !key.endsWith('ss')) add(key.slice(0, -1));
  if (key.endsWith('ied')) add(key.slice(0, -3) + 'y');
  if (key.endsWith('ed')) {
    add(key.slice(0, -2));
    add(key.slice(0, -1));
    if (/(.)\1ed$/.test(key)) add(key.slice(0, -3));
  }
  if (key.endsWith('ing')) {
    add(key.slice(0, -3));
    add(key.slice(0, -3) + 'e');
    if (/(.)\1ing$/.test(key)) add(key.slice(0, -4));
  }
  if (key.endsWith("n't")) add(key.slice(0, -3));
  return out;
}

/** Статус слова: перша форма, яку знайдено у статусах. Інакше — нове. */
export function statusOf(key: string, statuses: Map<string, WordState>): WordState {
  for (const c of lemmaCandidates(key)) {
    const s = statuses.get(c);
    if (s) return s;
  }
  return 'new';
}

export interface Coverage {
  total: number;
  known: number;
  learning: number;
  unique: number;
  newUnique: number;
  /** % слів тексту, які знайомі (знаю + вчу). Орієнтир — 95%. */
  percent: number;
}

export function coverage(tokens: Token[], statuses: Map<string, WordState>): Coverage {
  let known = 0;
  let learning = 0;
  let total = 0;
  const unique = new Set<string>();
  const newUnique = new Set<string>();
  for (const t of tokens) {
    if (!t.word || !t.key) continue;
    total++;
    unique.add(t.key);
    const s = statusOf(t.key, statuses);
    if (s === 'known') known++;
    else if (s === 'learning') learning++;
    else newUnique.add(t.key);
  }
  return {
    total,
    known,
    learning,
    unique: unique.size,
    newUnique: newUnique.size,
    percent: total ? Math.round(((known + learning) / total) * 100) : 0,
  };
}
