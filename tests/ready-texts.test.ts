import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isReadyId, mergeLibrary, readingMinutes, readyReaderId, readyToLibraryItem, readyToReaderText, sortReady, type ReadyData, type ReadyText } from '../src/logic/ready-texts.ts';
import type { LibraryItem } from '../src/types.ts';

const data = JSON.parse(readFileSync(new URL('../public/data/texts/ready.json', import.meta.url), 'utf8')) as ReadyData;

test('ready.json: у кожного тексту є джерело, посилання, автор і відкрита ліцензія', () => {
  assert.ok(data.texts.length >= 50);
  const ids = new Set<string>();
  for (const t of data.texts) {
    assert.ok(!ids.has(t.id), `id повторюється: ${t.id}`);
    ids.add(t.id);
    assert.ok(t.title && t.body.length > 100, t.id);
    assert.ok(t.source && t.author, t.id);
    assert.match(t.sourceUrl, /^https:\/\/(learningenglish\.voanews\.com|github\.com\/global-asp\/pb-source)\//);
    assert.ok(['Public domain', 'CC BY 4.0'].includes(t.license), `${t.id}: ${t.license}`);
    assert.ok(['A1', 'A2', 'B1'].includes(t.level), t.id);
    assert.ok(t.ngsl1k > 50 && t.ngsl1k <= 100, t.id);
  }
  // Усі 52 уроки VOA Let's Learn English 1 по порядку.
  const lessons = data.texts.filter((t) => t.lesson).map((t) => t.lesson);
  assert.deepEqual(lessons, Array.from({ length: 52 }, (_, i) => i + 1));
});

const sample = (o: Partial<ReadyText>): ReadyText => ({
  id: 'x', title: 'T', body: 'Hello.', source: 'StoryWeaver (Pratham Books)', sourceUrl: 'https://github.com/global-asp/pb-source/blob/master/en/x.md',
  license: 'CC BY 4.0', author: 'Text: A', level: 'A2', topic: 'other', words: 120, ngsl1k: 90, ngsl: 95, hard: [], ...o,
});

test('готовий текст → Читалка й Бібліотека', () => {
  const r = sample({ id: 'sw-0001' });
  assert.equal(readyReaderId(r), 'ready-sw-0001');
  assert.ok(isReadyId('ready-sw-0001'));
  assert.ok(!isReadyId('abc'));
  const t = readyToReaderText(r, '2026-12-09T00:00:00Z');
  assert.equal(t.id, 'ready-sw-0001');
  assert.equal(t.license, 'CC BY 4.0');
  assert.equal(t.author, 'Text: A');
  const li = readyToLibraryItem(r);
  assert.equal(li.textId, 'ready-sw-0001');
  assert.equal(li.kind, 'text');
  assert.match(li.note!, /StoryWeaver · 120 слів/);
});

test('mergeLibrary: збережений готовий запис не дублюється', () => {
  const a = sample({ id: 'a' });
  const b = sample({ id: 'b' });
  const own: LibraryItem[] = [{ ...readyToLibraryItem(a), liked: true }, { id: 'mine', title: 'Моє', level: 'A2', topic: 'games' }];
  const merged = mergeLibrary(own, [a, b]);
  assert.deepEqual(merged.map((i) => i.id), ['ready-a', 'mine', 'ready-b']);
  assert.equal(merged[0].liked, true);
});

test('sortReady і readingMinutes', () => {
  const list = sortReady([sample({ id: '1', level: 'B1' }), sample({ id: '2', level: 'A2', ngsl1k: 88 }), sample({ id: '3', level: 'A2', ngsl1k: 92 }), sample({ id: '4', level: 'A1' })]);
  assert.deepEqual(list.map((r) => r.id), ['4', '3', '2', '1']);
  assert.equal(readingMinutes(20), 1);
  assert.equal(readingMinutes(300), 5);
});
