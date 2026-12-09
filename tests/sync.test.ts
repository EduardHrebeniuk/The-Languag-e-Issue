import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseOf, emptyData, fingerprint, merge3, toData, type SyncData } from '../src/logic/sync-merge.ts';
import { buildFile, fromBase64, toBase64 } from '../src/logic/lrpg.ts';

const s = (id: string, extra: object = {}) => ({ id, date: '2026-12-09', block: 1, type: 'srs', minutes: 15, ...extra });
const card = (id: string, lastReview: string | null, reps: number) => ({ id, front: id, due: '2026-12-10', fsrs: { last_review: lastReview, reps } });

function data(parts: Partial<Record<keyof SyncData, unknown[]>>, meta: Record<string, unknown> = {}): SyncData {
  return toData(parts as never, meta);
}

test('відбиток не залежить від порядку полів і пропускає undefined', () => {
  assert.equal(fingerprint({ a: 1, b: { c: 2, d: 3 } }), fingerprint({ b: { d: 3, c: 2 }, a: 1, e: undefined }));
  assert.notEqual(fingerprint({ a: 1 }), fingerprint({ a: 2 }));
});

test('перша синхронізація: блоки з обох пристроїв додаються', () => {
  const local = data({ sessions: [s('pc1'), s('pc2')] });
  const remote = data({ sessions: [s('ph1')] });
  const r = merge3({}, local, remote);
  assert.deepEqual(Object.keys(r.merged.sessions).sort(), ['pc1', 'pc2', 'ph1']);
  assert.deepEqual(r.localOps.map((o) => o.key), ['ph1']);
  assert.equal(r.remoteChanged, true);
});

test('нічого нового — у GitHub не пишемо', () => {
  const d = data({ sessions: [s('a')] }, { stage: 1 });
  const r = merge3(baseOf(d), d, structuredClone(d));
  assert.equal(r.remoteChanged, false);
  assert.equal(r.localOps.length, 0);
});

test('видалення переходить, лише якщо інший бік не змінював запис', () => {
  const was = data({ sessions: [s('a'), s('b')] });
  const base = baseOf(was);
  // Тут видалили 'a', там не чіпали → видаляємо й там.
  const r1 = merge3(base, data({ sessions: [s('b')] }), was);
  assert.deepEqual(Object.keys(r1.merged.sessions), ['b']);
  // Там видалили 'b', тут не чіпали → видаляємо й тут.
  const r2 = merge3(base, was, data({ sessions: [s('a')] }));
  assert.deepEqual(r2.localOps, [{ part: 'sessions', key: 'b', value: undefined, was: s('b') }]);
  // Тут видалили 'a', а там змінили → лишаємо зміну.
  const r3 = merge3(base, data({ sessions: [s('b')] }), data({ sessions: [s('a', { minutes: 20 }), s('b')] }));
  assert.equal((r3.merged.sessions.a as { minutes: number }).minutes, 20);
});

test('картку повторили на обох пристроях — перемагає свіжіший повтор', () => {
  const base = baseOf(data({ cards: [card('c', '2026-12-08T10:00:00Z', 1)] }));
  const local = data({ cards: [card('c', '2026-12-09T08:00:00Z', 2)] });
  const remote = data({ cards: [card('c', '2026-12-09T18:00:00Z', 2)] });
  const r = merge3(base, local, remote);
  assert.equal((r.merged.cards.c as ReturnType<typeof card>).fsrs.last_review, '2026-12-09T18:00:00Z');
  assert.equal(r.remoteChanged, false);
  // Змінилась лише тут — беремо своє, навіть якщо дата старша.
  const r2 = merge3(baseOf(remote), local, remote);
  assert.equal((r2.merged.cards.c as ReturnType<typeof card>).fsrs.last_review, '2026-12-09T08:00:00Z');
});

test('налаштування: етап — більший, пройдені вправи граматики — разом', () => {
  const local = data({}, { stage: 1, grammarDone: { '1': { build: 2 } } });
  const remote = data({}, { stage: 2, grammarDone: { '1': { build: 1, swap: 1 }, '2': { build: 1 } } });
  const r = merge3({}, local, remote);
  assert.equal(r.merged.meta.stage, 2);
  assert.deepEqual(r.merged.meta.grammarDone, { '1': { build: 2, swap: 1 }, '2': { build: 1 } });
});

test('слово: «знаю» сильніше за «вчу», коли змінили на обох', () => {
  const r = merge3({}, data({ words: [{ lemma: 'cat', status: 'learning' }] }), data({ words: [{ lemma: 'cat', status: 'known' }] }));
  assert.deepEqual(r.merged.words.cat, { lemma: 'cat', status: 'known' });
});

test('таймер і токен не синхронізуються', () => {
  const d = toData({}, { stage: 1, timer: { x: 1 }, lrpg: { token: 't' } });
  assert.deepEqual(Object.keys(d.meta), ['stage']);
  assert.equal(Object.keys(emptyData().cards).length, 0);
});

test('Life RPG: у файл пристрою йдуть лише його блоки', () => {
  const f = buildFile([s('a', { device: 'pc' }), s('b', { device: 'phone' }), s('c')] as never, 'phone');
  assert.deepEqual(f.blocks.map((b) => b.id).sort(), ['b', 'c']);
});

test('base64 туди й назад, з переносами рядків як у GitHub', () => {
  const b = toBase64('Синхронізація ✓ '.repeat(10));
  assert.equal(fromBase64(b.replace(/(.{60})/g, '$1\n')), 'Синхронізація ✓ '.repeat(10));
});
