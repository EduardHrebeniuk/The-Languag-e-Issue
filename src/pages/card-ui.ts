// Як виглядає картка «Словника» (лицьовий і зворотний бік) і пошук картинки.
import { clozeText, splitAround } from '../logic/srs.ts';
import type { Card } from '../types.ts';
import { h } from '../ui.ts';
import { speakButton } from './grammar-ui.ts';

/** Речення з виділеним словом. */
export function highlighted(sentence: string, word: string): HTMLElement {
  const [a, w, b] = splitAround(sentence, word);
  return h('span', {}, a, w ? h('mark', {}, w) : null, b);
}

export function cardFront(c: Card): HTMLElement {
  if (c.kind === 'word') {
    return h('div', { class: 'card-face' },
      h('div', { class: 'muted small' }, `Що означає «${c.front}» у цьому реченні?`),
      h('div', { class: 'big-sentence' }, highlighted(c.sentence, c.front), speakButton(c.sentence)),
    );
  }
  if (c.kind === 'sentence') {
    return h('div', { class: 'card-face' },
      h('div', { class: 'muted small' }, 'Про що це речення?'),
      h('div', { class: 'big-sentence' }, c.sentence, speakButton(c.sentence)),
    );
  }
  if (c.kind === 'cloze') {
    return h('div', { class: 'card-face' },
      h('div', { class: 'muted small' }, 'Яке слово пропущене?'),
      h('div', { class: 'big-sentence' }, clozeText(c.sentence, c.front)),
      c.translation ? h('p', { class: 'muted' }, 'Підказка: ', c.translation) : null,
    );
  }
  return h('div', { class: 'card-face' },
    h('div', { class: 'muted small' }, c.kind === 'chunk' ? 'Як сказати англійською (готова фраза)?' : 'Скажи англійською правильно'),
    h('div', { class: 'big-sentence' }, c.translation),
  );
}

export function cardBack(c: Card): HTMLElement {
  const parts: Array<Node | null> = [];
  if (c.kind === 'word') {
    parts.push(h('div', { class: 'answer-big' }, c.translation));
    if (c.sentenceTranslation) parts.push(h('p', { class: 'muted' }, c.sentenceTranslation));
    if (c.otherMeanings?.length) parts.push(h('p', { class: 'small' }, h('span', { class: 'muted' }, 'Інші значення: '), c.otherMeanings.join(', ')));
    if (c.definition) parts.push(h('p', { class: 'small', lang: 'en' }, h('span', { class: 'muted', lang: 'uk' }, 'Простою англійською: '), h('em', {}, c.definition)));
  } else if (c.kind === 'sentence') {
    parts.push(h('div', { class: 'answer-big' }, c.translation));
  } else if (c.kind === 'cloze') {
    parts.push(h('div', { class: 'big-sentence' }, highlighted(c.sentence, c.front), speakButton(c.sentence)));
    if (c.sentenceTranslation) parts.push(h('p', { class: 'muted' }, c.sentenceTranslation));
  } else {
    parts.push(h('div', { class: 'big-sentence' }, h('strong', {}, c.front), speakButton(c.front)));
    if (c.sentence && c.sentence !== c.front) {
      parts.push(h('div', { class: 'example' }, highlighted(c.sentence, c.front), speakButton(c.sentence)));
    }
  }
  if (c.imageUrl) {
    parts.push(h('figure', { class: `card-img ${c.imageUrl.includes('/openmoji/') ? 'icon' : ''}` },
      h('img', { src: c.imageUrl, alt: c.front, loading: 'lazy', referrerpolicy: 'no-referrer' }),
      c.imageAttribution ? h('figcaption', { class: 'muted tiny' }, c.imageAttribution) : null,
    ));
  }
  const credit = sourceLine(c);
  if (credit) parts.push(credit);
  return h('div', { class: 'card-face back' }, ...parts);
}

/** Дрібний рядок атрибуції: джерело, автор, ліцензія. */
export function sourceLine(c: Card): HTMLElement | null {
  if (!c.source || c.source === 'own') return null;
  const bits = [c.source, c.author, c.license].filter(Boolean).join(' · ');
  return h('div', { class: 'credits' },
    h('p', { class: 'muted tiny' },
      c.deck ? 'Речення: ' : '',
      c.sourceUrl ? h('a', { href: c.sourceUrl, target: '_blank', rel: 'noopener' }, bits) : bits,
    ),
    ...(c.credits ?? []).map((t) => h('p', { class: 'muted tiny' }, t)),
  );
}

// ---- Пошук картинки в Openverse (лише відкриті ліцензії, без NC) ----

export interface FoundImage {
  thumb: string;
  attribution: string;
}

interface OpenverseResult {
  id: string;
  title?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  thumbnail?: string;
  foreign_landing_url?: string;
  source?: string;
}

/** Шукає картинки. license_type=commercial прибирає ліцензії NC («некомерційне»). */
export async function searchImages(query: string): Promise<FoundImage[]> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license_type=commercial&page_size=12&mature=false`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Openverse: ${res.status}`);
  const data = (await res.json()) as { results?: OpenverseResult[] };
  return (data.results ?? [])
    .filter((r) => r.thumbnail && r.license && !/nc/i.test(r.license))
    .map((r) => ({
      thumb: r.thumbnail!,
      attribution: [
        r.title ? `«${r.title}»` : null,
        r.creator ? `автор: ${r.creator}` : null,
        `${licenseName(r.license!, r.license_version)}`,
        r.source ? `джерело: ${r.source}` : null,
        r.foreign_landing_url ?? null,
      ].filter(Boolean).join(', '),
    }));
}

function licenseName(code: string, version?: string): string {
  const c = code.toLowerCase();
  if (c === 'cc0') return 'CC0';
  if (c === 'pdm') return 'Суспільне надбання';
  return `CC ${c.toUpperCase()}${version ? ` ${version}` : ''}`;
}
