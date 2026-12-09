// Активні вправи для карток: обрати, зібрати з плиток, вписати.
// Чиста логіка без браузера — її перевіряють тести.
//
// Ідея (retrieval practice): згадувати самому корисніше, ніж дивитися відповідь.
// Нове слово спершу впізнаємо (вибір із варіантів), а коли воно вже трохи знайоме —
// відтворюємо (вписуємо сами). Так завдання ускладнюється разом зі знанням.
import type { Card } from '../types.ts';
import type { Grade } from './srs.ts';
import { normalize, shuffle } from './grammar.ts';

/**
 * pick-meaning — обрати переклад (слово / речення) з кількох варіантів;
 * type-word    — речення з пропуском + українська підказка → вписати слово;
 * build        — зібрати англійське речення з плиток за українським перекладом;
 * type-gap     — у реченні сховане одне слово → вписати його;
 * type-phrase  — бачиш українською → пишеш фразу англійською (chunk, grammar).
 */
export type Mode = 'pick-meaning' | 'type-word' | 'build' | 'type-gap' | 'type-phrase';

export const MODE_NAMES: Record<Mode, string> = {
  'pick-meaning': 'Обери значення',
  'type-word': 'Впиши слово',
  build: 'Збери речення',
  'type-gap': 'Впиши пропущене слово',
  'type-phrase': 'Напиши англійською',
};

interface FsrsLike {
  reps?: number;
  stability?: number;
  state?: number;
}

/** Межі «знайомості» в днях стабільності FSRS (скільки днів картка тримається в памʼяті). */
export const WORD_TYPE_FROM = 4;
export const SENTENCE_BUILD_FROM = 4;
export const SENTENCE_GAP_FROM = 15;

/** Яку вправу дати для картки зараз — залежить від того, наскільки картку вже знаєш. */
export function chooseMode(card: Card): Mode {
  const f = (card.fsrs ?? {}) as FsrsLike;
  const stab = f.stability ?? 0;
  // Щойно забув (стан «вчу» або «перевчаю») — повертаємось до легшого завдання.
  const shaky = (f.reps ?? 0) === 0 || f.state === 1 || f.state === 3;
  switch (card.kind) {
    case 'word':
      if (shaky || stab < WORD_TYPE_FROM) return 'pick-meaning';
      return gapAvailable(card.sentence, card.front) ? 'type-word' : 'pick-meaning';
    case 'sentence':
      if (shaky || stab < SENTENCE_BUILD_FROM) return 'pick-meaning';
      if (stab < SENTENCE_GAP_FROM || !gapWord(card.sentence)) return sentenceTokens(card.sentence).length >= 2 ? 'build' : 'pick-meaning';
      return 'type-gap';
    case 'cloze':
      return 'type-word';
    default:
      return 'type-phrase';
  }
}

/** Яка вправа «інша» для міні-тесту — щоб закріпити в новому форматі. */
export function quizMode(card: Card, used?: Mode): Mode {
  if (card.kind === 'word') {
    if (used === 'type-word' || !gapAvailable(card.sentence, card.front)) return 'pick-meaning';
    return 'type-word';
  }
  if (card.kind === 'sentence') {
    if (used !== 'build' && sentenceTokens(card.sentence).length >= 2) return 'build';
    return gapWord(card.sentence) ? 'type-gap' : 'pick-meaning';
  }
  return chooseMode(card);
}

function gapAvailable(sentence: string, word: string): boolean {
  return sentence.toLowerCase().includes(word.toLowerCase()) && sentence.trim().toLowerCase() !== word.trim().toLowerCase();
}

// ---- Варіанти відповіді ----

/**
 * Підбирає «схожі» неправильні варіанти: різні, не збігаються з правильним,
 * за довжиною ближчі до правильного (щоб не вгадувати за довжиною).
 */
export function distractors(answer: string, pool: string[], n: number, rand: () => number = Math.random): string[] {
  const key = (s: string) => s.trim().toLowerCase();
  const seen = new Set([key(answer)]);
  const uniq: string[] = [];
  for (const p of shuffle(pool, rand)) {
    const k = key(p);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    uniq.push(p);
  }
  const len = answer.length;
  // Беремо найближчі за довжиною з невеликим запасом, а потім перемішуємо — щоб було не завжди одне й те саме.
  const close = uniq
    .map((p) => ({ p, d: Math.abs(p.length - len) + rand() * Math.max(2, len * 0.3) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((x) => x.p);
  return close;
}

/** Правильний варіант + неправильні, у випадковому порядку. */
export function options(answer: string, pool: string[], n: number, rand: () => number = Math.random): string[] {
  return shuffle([answer, ...distractors(answer, pool, n - 1, rand)], rand);
}

// ---- Перевірка вписаного ----

export type Check = 'right' | 'typo' | 'wrong';

/** Відстань Левенштейна: скільки літер треба змінити, щоб одне слово стало іншим. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Перевіряє відповідь. Велика/мала літера, розділові знаки й скорочення (don't = do not) не важать.
 * Одна описка в слові з 5+ літер (або дві в довгій фразі) — «майже», зараховується.
 */
export function checkAnswer(answer: string, accepted: string[]): Check {
  const a = normalize(answer);
  if (!a) return 'wrong';
  let typo = false;
  for (const r of accepted) {
    const n = normalize(r);
    if (n === a) return 'right';
    const allowed = n.length >= 14 ? 2 : n.length >= 5 ? 1 : 0;
    if (levenshtein(a, n) <= allowed) typo = true;
  }
  return typo ? 'typo' : 'wrong';
}

/** Оцінка для FSRS із результату: помилка — «Знову», правильно — «Добре» (або «Легко», якщо сам так позначив). */
export function gradeFor(result: Check | 'unknown', easy = false): Grade {
  if (result === 'wrong' || result === 'unknown') return 1;
  return easy ? 4 : 3;
}

// ---- Речення: плитки й пропуск ----

/** Ділить речення на слова-плитки; розділовий знак у кінці — окремо. */
export function sentenceTokens(sentence: string): string[] {
  const s = sentence.trim().replace(/[.!?…]+$/u, '').trim();
  return s.split(/\s+/).filter(Boolean);
}

export function sentenceEnd(sentence: string): string {
  return /[.!?…]+$/u.exec(sentence.trim())?.[0] ?? '';
}

/** Чи зібране речення правильне (той самий порядок слів; великі літери й коми не важать). */
export function tokensMatch(chosen: string[], sentence: string): boolean {
  return normalize(chosen.join(' ')) === normalize(sentenceTokens(sentence).join(' '));
}

const STOP = new Set(
  ('a an the and or but if so to of in on at by for from with as is am are was were be been do does did ' +
    'i you he she it we they me him her us them my your his its our their this that these those not no ' +
    "there here what who how when where why can will would could should have has had don't doesn't didn't " +
    "isn't aren't wasn't weren't can't won't i'm it's that's let's").split(' '),
);

/** Яке слово сховати в реченні: найдовше «змістовне» слово, не імʼя (Tom, Boston). */
export function gapWord(sentence: string): string | null {
  const words = sentenceTokens(sentence)
    .map((t, i) => ({ t: t.replace(/^[^\p{L}']+|[^\p{L}']+$/gu, ''), i }))
    .filter(({ t, i }) => t.length >= 3 && !STOP.has(t.toLowerCase()) && /^[\p{L}']+$/u.test(t) && !(i > 0 && /^\p{Lu}/u.test(t)) && !/^(Tom|Mary|John)$/.test(t));
  if (!words.length) return null;
  return words.sort((a, b) => b.t.length - a.t.length || a.i - b.i)[0].t;
}

/** Українські переклади інших карток того ж типу — з них беремо неправильні варіанти. */
export function meaningPool(card: Card, all: Card[]): string[] {
  return all.filter((c) => c.id !== card.id && c.kind === card.kind && c.translation).map((c) => c.translation);
}
