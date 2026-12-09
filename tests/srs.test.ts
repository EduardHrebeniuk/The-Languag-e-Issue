import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGrade,
  buildQueue,
  cardStatus,
  clozeText,
  containsWord,
  formatInterval,
  isNew,
  newFsrsState,
  previewIntervals,
  recallRate,
  splitAround,
} from '../src/logic/srs.ts';
import { cleanField, clozeAnswer, parseDelimited } from '../src/logic/anki.ts';
import type { Card, Review } from '../src/types.ts';

async function card(front: string, createdAt = '2026-12-01T10:00:00.000Z', now = new Date(createdAt)): Promise<Card> {
  const st = await newFsrsState(now);
  return { id: front, kind: 'word', front, sentence: `I like ${front}.`, translation: 'x', tags: [], createdAt, ...st };
}

test('нова картка → відповідь «Добре» → стан збережено як JSON і переживає експорт', async () => {
  const now = new Date('2026-12-09T10:00:00Z');
  const c = await card('dota', now.toISOString(), now);
  assert.ok(isNew(c));
  const r1 = await applyGrade(c, 3, now);
  assert.equal(r1.review.wasNew, true);
  assert.ok(!isNew(r1.card));
  assert.ok(r1.card.due > now.toISOString());
  // Як після експорту/імпорту JSON:
  const restored = JSON.parse(JSON.stringify(r1.card)) as Card;
  const later = new Date(r1.card.due);
  const r2 = await applyGrade(restored, 1, later);
  assert.equal(r2.review.wasNew, false);
  assert.equal(r2.review.rating, 1);
  const prev = await previewIntervals(r2.card, later);
  assert.deepEqual(Object.keys(prev), ['1', '2', '3', '4']);
});

test('buildQueue: ліміти нових і повторів, найстаріші — першими', async () => {
  const now = new Date('2026-12-09T10:00:00Z');
  const fresh = await Promise.all([1, 2, 3].map((i) => card(`n${i}`, `2026-12-0${i}T10:00:00.000Z`)));
  const old: Card[] = [];
  for (const [i, due] of ['2026-12-08T10:00:00.000Z', '2026-12-05T10:00:00.000Z', '2026-12-20T10:00:00.000Z'].entries()) {
    const c = await card(`o${i}`);
    old.push({ ...c, fsrs: { ...(c.fsrs as object), reps: 3 }, due });
  }
  const reviews: Review[] = [{ id: 'r', cardId: 'n9', date: '2026-12-09', at: '', rating: 3, wasNew: true }];
  const q = buildQueue([...fresh, ...old], reviews, now, { newPerDay: 2, reviewsPerDay: 1 });
  assert.deepEqual(q.fresh.map((c) => c.id), ['n1']); // 2 на день, 1 уже був
  assert.deepEqual(q.due.map((c) => c.id), ['o1']); // найдовше чекає
  assert.equal(q.waiting, 1);
});

test('cardStatus і recallRate', async () => {
  const c = await card('a');
  assert.equal(cardStatus(c), 'new');
  assert.equal(cardStatus({ ...c, fsrs: { reps: 2, state: 2, scheduledDays: 30 } }), 'known');
  assert.equal(cardStatus({ ...c, fsrs: { reps: 2, state: 1, scheduledDays: 0 } }), 'learning');
  const r = (rating: Review['rating'], wasNew = false): Review => ({ id: String(Math.random()), cardId: 'a', date: '2026-12-09', at: '', rating, wasNew });
  assert.deepEqual(recallRate([r(3), r(1), r(4), r(1, true)]), { ok: 2, total: 3 });
});

test('cloze і підсвітка слова', () => {
  assert.deepEqual(splitAround('I play Dota every day.', 'play'), ['I ', 'play', ' Dota every day.']);
  assert.deepEqual(splitAround('Players play.', 'play'), ['Players ', 'play', '.']);
  assert.equal(clozeText('She plays the guitar.', 'plays'), 'She _____ the guitar.');
  assert.ok(containsWord('What a Great game!', 'great'));
  assert.ok(!containsWord('Greatness', 'great'));
  assert.equal(clozeText('Nothing here.', 'zzz'), 'Nothing here.');
});

test('formatInterval', () => {
  assert.equal(formatInterval(60000), '1 хв');
  assert.equal(formatInterval(3 * 3600000), '3 год');
  assert.equal(formatInterval(4 * 86400000), '4 дн');
  assert.equal(formatInterval(90 * 86400000), '3 міс');
});

test('parseDelimited: файл Anki з табуляцією і службовими рядками', () => {
  const t = parseDelimited('#separator:tab\n#html:true\n#columns:Front\tBack\nplay\t"грати<br>""гра"""\nsee\tбачити\n');
  assert.equal(t.separator, '\t');
  assert.deepEqual(t.columns, ['Front', 'Back']);
  assert.deepEqual(t.rows, [['play', 'грати<br>"гра"'], ['see', 'бачити']]);
});

test('parseDelimited: CSV з комами й лапками, переноси в лапках', () => {
  const t = parseDelimited('word,sentence\n"go","I go home,\nnow."\n');
  assert.equal(t.separator, ',');
  assert.deepEqual(t.rows[1], ['go', 'I go home,\nnow.']);
});

test('cleanField і clozeAnswer', () => {
  assert.equal(cleanField('<b>play</b>&nbsp;[sound:play.mp3] <br/>game'), 'play game');
  assert.equal(cleanField('I {{c1::play::дія}} Dota'), 'I play Dota');
  assert.equal(clozeAnswer('I {{c1::play}} Dota'), 'play');
});
