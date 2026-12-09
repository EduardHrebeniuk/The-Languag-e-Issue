import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { deckCardId, deckProgress, itemToCard, planTopUp, type DeckData, type SentenceItem, type WordItem } from '../src/logic/decks.ts';

const w = (word: string): WordItem => ({ w: word, t: 'x', s: `I ${word}.`, st: 'y', a: [[1, 'CK'], [2, 'deniko']] });
const s = (id: number): SentenceItem => ({ s: `Sentence ${id}.`, st: 'Речення.', a: [[id, 'CK'], [id + 1000, 'deniko']] });
const data: DeckData = { words: ['go', 'see', 'play', 'win'].map(w), sentences: [s(10), s(11)] };

test('колоди: 2 слова, потім 1 речення, не більше ніж нових на день', () => {
  const picks = planTopUp(data, new Set(), 0, 5, { words: true, sentences: true });
  assert.deepEqual(picks.map((p) => p.deck), ['words', 'words', 'sentences', 'words', 'words']);
});

test('колоди: нових в очікуванні вистачає — нічого не додаємо (без боргу)', () => {
  assert.equal(planTopUp(data, new Set(), 10, 10, { words: true, sentences: true }).length, 0);
  assert.equal(planTopUp(data, new Set(), 7, 10, { words: true, sentences: true }).length, 3);
});

test('колоди: уже додані пропускаються, вимкнена колода не бере нових', () => {
  const have = new Set([deckCardId('words', data.words[0]), deckCardId('words', data.words[1])]);
  const picks = planTopUp(data, have, 0, 10, { words: true, sentences: false });
  assert.deepEqual(picks.map((p) => (p.item as WordItem).w), ['play', 'win']);
});

test('колоди: коли одна закінчилась, решту добирає інша', () => {
  const picks = planTopUp(data, new Set(), 0, 10, { words: true, sentences: true });
  assert.equal(picks.length, 6);
});

test('картка з колоди: речення, атрибуція Tatoeba, іконка OpenMoji', () => {
  const c = itemToCard('words', { ...w('play'), o: ['гра'], d: 'to do things for fun', ds: 'NGSL', i: '1F3AE' }, {}, '2026-12-09T00:00:00Z', '2026-12-09T00:00:00Z');
  assert.equal(c.id, 'deck-w-play');
  assert.equal(c.kind, 'word');
  assert.equal(c.sentence, 'I play.');
  assert.equal(c.author, 'CK & deniko');
  assert.equal(c.license, 'CC BY 2.0 FR');
  assert.equal(c.sourceUrl, 'https://tatoeba.org/sentences/show/1');
  assert.equal(c.imageUrl, './data/openmoji/1F3AE.svg');
  assert.ok(c.credits?.some((t) => t.includes('OpenMoji')));
  assert.ok(c.credits?.some((t) => t.includes('Вікісловник')));
  const sc = itemToCard('sentences', s(10), {}, '', '');
  assert.equal(sc.kind, 'sentence');
  assert.equal(sc.id, 'deck-s-10');
  assert.equal(deckProgress([c, sc], 'words'), 1);
});

test('файли колод: кожна картка має речення, переклад і авторів; іконки існують', () => {
  const words = JSON.parse(readFileSync('public/data/decks/words.json', 'utf8')) as WordItem[];
  const sents = JSON.parse(readFileSync('public/data/decks/sentences.json', 'utf8')) as SentenceItem[];
  assert.ok(words.length > 900 && sents.length > 1000);
  for (const it of [...words, ...sents]) {
    assert.ok(it.s && it.st && it.a.length === 2, JSON.stringify(it));
    if (it.i) assert.ok(existsSync(`public/data/openmoji/${it.i}.svg`), it.i);
  }
  for (const it of words) assert.ok(it.t, it.w);
  assert.equal(new Set(words.map((x) => x.w)).size, words.length, 'слова не повторюються');
  assert.equal(new Set(sents.map((x) => x.a[0][0])).size, sents.length, 'речення не повторюються');
});
