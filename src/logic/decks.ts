// Готові колоди «Слова» і «Речення» (чиста логіка, без бази й мережі).
// Дані лежать у public/data/decks/*.json; їх зібрано скриптом із Tatoeba, NGSL, Вікісловника,
// VOA Word Book і OpenMoji (див. ATTRIBUTION.md і public/data/LICENSE-DATA.md).
import type { Card, DeckId } from '../types.ts';

/** Автори пари речень у Tatoeba: [[id англійського, нік], [id українського, нік]]. */
export type TatoebaAuthors = Array<[number, string]>;

/** Картка колоди «Слова» (короткі назви полів — щоб файл був меншим). */
export interface WordItem {
  w: string; // слово
  t: string; // переклад у цьому реченні
  o?: string[]; // інші значення
  d?: string; // пояснення простою англійською
  ds?: 'NGSL' | 'VOA'; // звідки пояснення
  s: string; // речення
  st: string; // переклад речення
  a: TatoebaAuthors;
  i?: string; // іконка OpenMoji (hexcode)
}

/** Картка колоди «Речення». */
export interface SentenceItem {
  s: string;
  st: string;
  a: TatoebaAuthors;
  g?: string[]; // теми: games, music, anime-series, it
  i?: string;
}

export interface DeckData {
  words: WordItem[];
  sentences: SentenceItem[];
}

export interface DeckSettings {
  words: boolean;
  sentences: boolean;
}

export const DEFAULT_DECK_SETTINGS: DeckSettings = { words: true, sentences: true };

export const DECK_NAMES: Record<DeckId, string> = { words: 'Слова', sentences: 'Речення' };

/** Стала частина id: за нею бачимо, яку картку колоди вже додано. */
export function deckCardId(deck: DeckId, item: WordItem | SentenceItem): string {
  return deck === 'words' ? `deck-w-${(item as WordItem).w}` : `deck-s-${item.a[0]?.[0] ?? item.s}`;
}

export function iconUrl(hex: string): string {
  return `./data/openmoji/${hex}.svg`;
}

const OPENMOJI_CREDIT = 'Іконка: OpenMoji, CC BY-SA 4.0';

function tatoebaFields(a: TatoebaAuthors): Pick<Card, 'source' | 'sourceUrl' | 'author' | 'license'> {
  return {
    source: 'Tatoeba',
    sourceUrl: a[0] ? `https://tatoeba.org/sentences/show/${a[0][0]}` : 'https://tatoeba.org',
    author: a.map(([, user]) => user).join(' & '),
    license: 'CC BY 2.0 FR',
  };
}

/** Перетворює елемент колоди на картку Словника (без стану FSRS — його додає виклик). */
export function itemToCard(deck: DeckId, item: WordItem | SentenceItem, fsrs: unknown, due: string, createdAt: string): Card {
  const base = {
    id: deckCardId(deck, item),
    deck,
    sentence: item.s,
    sentenceTranslation: item.st,
    fsrs,
    due,
    createdAt,
    ...tatoebaFields(item.a),
    ...(item.i ? { imageUrl: iconUrl(item.i), imageAttribution: OPENMOJI_CREDIT } : {}),
  };
  if (deck === 'words') {
    const w = item as WordItem;
    const credits = ['Переклад слова: Вікісловник (kaikki.org), CC BY-SA 4.0'];
    if (w.d) credits.push(w.ds === 'VOA' ? 'Пояснення: VOA Learning English Word Book, суспільне надбання' : 'Пояснення: NGSL, CC BY-SA 4.0');
    if (w.i) credits.push(OPENMOJI_CREDIT);
    return {
      ...base,
      kind: 'word',
      front: w.w,
      translation: w.t,
      ...(w.o?.length ? { otherMeanings: w.o } : {}),
      ...(w.d ? { definition: w.d } : {}),
      credits,
      tags: ['колода:слова'],
    };
  }
  const s = item as SentenceItem;
  return {
    ...base,
    kind: 'sentence',
    front: s.s,
    translation: s.st,
    ...(s.i ? { credits: [OPENMOJI_CREDIT] } : {}),
    tags: ['колода:речення', ...(s.g ?? [])],
  };
}

export interface TopUpPick {
  deck: DeckId;
  item: WordItem | SentenceItem;
}

/**
 * Скільки й яких карток узяти з колод зараз.
 * Нових карток з колод «в очікуванні» ніколи не більше, ніж нових на день, — тож ніщо не накопичується (принцип 1).
 * Порядок: 2 слова, потім 1 речення (якщо обидві колоди ввімкнені).
 */
export function planTopUp(
  data: DeckData,
  existingIds: Set<string>,
  pendingNewFromDecks: number,
  newPerDay: number,
  settings: DeckSettings,
): TopUpPick[] {
  let need = Math.max(0, newPerDay - pendingNewFromDecks);
  if (!need) return [];
  const next = (deck: DeckId, list: Array<WordItem | SentenceItem>) => {
    let i = 0;
    return (): TopUpPick | null => {
      while (i < list.length) {
        const item = list[i++];
        if (!existingIds.has(deckCardId(deck, item))) return { deck, item };
      }
      return null;
    };
  };
  const nextWord = settings.words ? next('words', data.words) : () => null;
  const nextSentence = settings.sentences ? next('sentences', data.sentences) : () => null;
  const pattern: Array<() => TopUpPick | null> = [nextWord, nextWord, nextSentence];
  const out: TopUpPick[] = [];
  let idle = 0;
  for (let k = 0; need > 0 && idle < pattern.length; k++) {
    const pick = pattern[k % pattern.length]();
    if (pick) {
      out.push(pick);
      need--;
      idle = 0;
    } else idle++;
  }
  return out;
}

/** Скільки карток колоди вже у вивченні (тобто додано в Словник). */
export function deckProgress(cards: Card[], deck: DeckId): number {
  return cards.filter((c) => c.deck === deck).length;
}
