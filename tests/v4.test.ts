import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverage, lemmaCandidates, sentenceOf, statusOf, stripSubtitles, tokenize } from '../src/logic/reader.ts';
import { addDays, isoWeek, reportMarkdown, twoDaysMissed, weekReport } from '../src/logic/stats.ts';
import type { Card, ErrorEntry, Session, WordState } from '../src/types.ts';

test('stripSubtitles: SRT і VTT', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,500\n<i>Hello there.</i>\n\n2\n00:00:03,000 --> 00:00:04,000\n- How are you?\n';
  assert.equal(stripSubtitles(srt), 'Hello there.\nHow are you?');
  const vtt = 'WEBVTT\n\n00:01.000 --> 00:02.000\nI play Dota.\n\n00:02.000 --> 00:03.000\nI play Dota.\n';
  assert.equal(stripSubtitles(vtt), 'I play Dota.');
  assert.equal(stripSubtitles('Just text.'), 'Just text.');
});

test('tokenize і sentenceOf', () => {
  const t = tokenize("She doesn't play. I play Dota's mode!");
  const words = t.filter((x) => x.word).map((x) => x.key);
  assert.deepEqual(words, ['she', "doesn't", 'play', 'i', 'play', 'dota', 'mode']);
  const dota = t.find((x) => x.key === 'dota')!;
  assert.equal(sentenceOf(t, dota.sentence), "I play Dota's mode!");
  assert.equal(sentenceOf(t, 0), "She doesn't play.");
});

test('lemmaCandidates і statusOf', () => {
  assert.ok(lemmaCandidates('plays').includes('play'));
  assert.ok(lemmaCandidates('tries').includes('try'));
  assert.ok(lemmaCandidates('making').includes('make'));
  assert.ok(lemmaCandidates('stopped').includes('stop'));
  assert.ok(lemmaCandidates('watched').includes('watch'));
  const st = new Map<string, WordState>([['play', 'known'], ['make', 'learning']]);
  assert.equal(statusOf('played', st), 'known');
  assert.equal(statusOf('making', st), 'learning');
  assert.equal(statusOf('zombie', st), 'new');
});

test('coverage рахує % знайомих слів', () => {
  const st = new Map<string, WordState>([['i', 'known'], ['play', 'known'], ['dota', 'learning']]);
  const c = coverage(tokenize('I play Dota every day.'), st);
  assert.equal(c.total, 5);
  assert.equal(c.percent, 60);
  assert.equal(c.newUnique, 2);
});

test('isoWeek і addDays', () => {
  assert.equal(isoWeek('2026-12-09'), '2026-W50');
  assert.equal(isoWeek('2027-01-01'), '2026-W53');
  assert.equal(isoWeek('2026-01-01'), '2026-W01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

const s = (date: string, block: Session['block'], type: Session['type'] = 'srs'): Session => ({ id: date + block + type, date, block, type, minutes: 15 });

test('weekReport і markdown для Obsidian', () => {
  const sessions = [
    s('2026-12-07', 1), s('2026-12-07', 2, 'listening'),
    s('2026-12-08', 1),
    s('2026-12-09', 1), s('2026-12-09', 2, 'speaking'), s('2026-12-09', 'bonus', 'reading'),
    s('2026-12-01', 1), // минулий тиждень
  ];
  const card = (createdAt: string, scheduledDays: number): Card => ({
    id: createdAt + scheduledDays, kind: 'word', front: 'x', sentence: 'x', translation: 'x', tags: [], createdAt, due: createdAt,
    fsrs: { reps: 3, state: 2, scheduledDays },
  });
  const err = (date: string, tag: ErrorEntry['tag']): ErrorEntry => ({ id: date + tag + Math.random(), date, tag, sentenceWrong: 'a', sentenceRight: 'b' });
  const r = weekReport({
    sessions,
    kindOf: (d) => (d === '2026-12-08' ? 'minimal' : 'normal'),
    cards: [card('2026-12-08T10:00:00Z', 30), card('2026-11-01T10:00:00Z', 2)],
    reviews: [],
    errors: [err('2026-12-08', '-s'), err('2026-12-09', '-s'), err('2026-12-09', 'article'), err('2026-11-01', 'tense')],
  }, '2026-12-09');
  assert.equal(r.week, '2026-W50');
  assert.equal(r.normalDays, 2);
  assert.equal(r.minimalDays, 1);
  assert.equal(r.minutes, 90);
  assert.equal(r.bonusMinutes, 15);
  assert.equal(r.xp, 60);
  assert.equal(r.boss, true);
  assert.equal(r.newWords, 1);
  assert.equal(r.knownWords, 1);
  assert.deepEqual(r.topTags, ['-s', 'article']);
  const md = reportMarkdown(r);
  assert.match(md, /^## English — тиждень 2026-W50\n- Години: 1,5 \(бонус: 0,3\)\n- Дні: 2 звичайних, 1 мінімальних\n- XP English: \+60\n- Бос тижня \(розмова\): так\n/);
  assert.match(md, /- Топ помилки: -s, article\n- Фокус наступного тижня: -s у he \/ she/);
});

test('twoDaysMissed — лише коли два дні поспіль без блоків', () => {
  assert.equal(twoDaysMissed([], '2026-12-09'), false);
  assert.equal(twoDaysMissed([s('2026-12-06', 1)], '2026-12-09'), true);
  assert.equal(twoDaysMissed([s('2026-12-06', 1), s('2026-12-08', 1)], '2026-12-09'), false);
  assert.equal(twoDaysMissed([s('2026-12-08', 1)], '2026-12-09'), false);
});
