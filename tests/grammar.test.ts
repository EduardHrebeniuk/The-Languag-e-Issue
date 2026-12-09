import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  accuracyByTopic,
  detectTag,
  errorsToRepeat,
  isCorrect,
  normalize,
  parseTiles,
  plainTiles,
  sentenceKind,
  sentenceText,
  shuffleTiles,
  tilesInOrder,
  topTags,
  weakTopics,
  SLOT_NAMES,
} from '../src/logic/grammar.ts';
import { TOPICS } from '../src/data/grammar.ts';
import type { ErrorEntry } from '../src/types.ts';

test('parseTiles розбирає слоти й розділовий знак', () => {
  const p = parseTiles('a:Do|w:you|v:play|o:the guitar?');
  assert.equal(p.end, '?');
  assert.deepEqual(p.tiles.map((t) => t.slot), ['a', 'w', 'v', 'o']);
  assert.equal(sentenceText(p), 'Do you play the guitar?');
  assert.equal(parseTiles('w:I|v:am').end, '.');
});

test('plainTiles ділить звичайне речення на слова', () => {
  const p = plainTiles('She plays Dota.');
  assert.deepEqual(p.tiles.map((t) => t.text), ['She', 'plays', 'Dota']);
  assert.equal(p.end, '.');
});

test('normalize розгортає скорочення і прибирає знаки', () => {
  assert.equal(normalize("I'm  NOT tired!"), 'i am not tired');
  assert.equal(normalize('She doesn’t play.'), 'she does not play');
  assert.equal(normalize("I can't swim"), normalize('I cannot swim.'));
  assert.equal(normalize("He's here"), 'he is here');
});

test('isCorrect приймає скорочену й повну форму', () => {
  assert.ok(isCorrect("I'm not tired", ['I am not tired.']));
  assert.ok(isCorrect('he doesnt speak english', ["He doesn't speak English."]));
  assert.ok(isCorrect('He does not speak English', ["He doesn't speak English."]));
  assert.ok(!isCorrect('', ['I am.']));
});

test('sentenceKind: твердження, питання, заперечення', () => {
  assert.equal(sentenceKind('Are you tired?'), 'question');
  assert.equal(sentenceKind("She doesn't watch anime."), 'negative');
  assert.equal(sentenceKind('We never watch TV.'), 'statement');
});

test('detectTag підбирає мітку', () => {
  assert.equal(detectTag('I play at home Dota.', 'I play Dota at home.'), 'word-order');
  assert.equal(detectTag('I have new guitar.', 'I have a new guitar.'), 'article');
  assert.equal(detectTag('He play Dota.', 'He plays Dota.'), '-s');
  assert.equal(detectTag('Does he plays?', 'Does he play?'), '-s');
  assert.equal(detectTag("He don't play.", "He doesn't play."), 'do-does');
  assert.equal(detectTag('You like it?', 'Do you like it?'), 'do-does');
  assert.equal(detectTag('I go yesterday.', 'I went yesterday.', 'tense'), 'tense');
});

test('shuffleTiles ніколи не повертає правильний порядок', () => {
  const p = parseTiles('w:I|v:am|o:a gamer.');
  let seed = 0;
  const rand = () => [0.99, 0.99, 0.99][seed++ % 3]; // такий rand лишає порядок як був
  const s = shuffleTiles(p.tiles, rand);
  assert.ok(!tilesInOrder(s, p.tiles));
  assert.equal(s.length, 3);
});

test('tilesInOrder порівнює текст, а не обʼєкти', () => {
  const p = parseTiles('w:I|v:am|o:a gamer.');
  assert.ok(tilesInOrder(p.tiles.map((t) => ({ ...t })), p.tiles));
  assert.ok(!tilesInOrder([p.tiles[1], p.tiles[0], p.tiles[2]], p.tiles));
});

const err = (date: string, tag: ErrorEntry['tag'], week?: number, fixedCount = 0): ErrorEntry => ({
  id: `${date}-${tag}-${Math.random()}`,
  date,
  sentenceWrong: 'x',
  sentenceRight: 'y',
  tag,
  grammarTopicWeek: week,
  fixedCount,
});

test('topTags, weakTopics, errorsToRepeat', () => {
  const list = [err('2026-12-01', '-s', 4), err('2026-12-02', '-s', 4), err('2026-12-03', 'article', 3), err('2026-12-08', 'tense', 9, 2)];
  assert.deepEqual(topTags(list).map((t) => t.tag), ['-s', 'article', 'tense']);
  assert.deepEqual(topTags(list, 3, '2026-12-03').map((t) => t.tag), ['article', 'tense']);
  assert.deepEqual(weakTopics(list), [4, 3, 9]);
  const rep = errorsToRepeat(list, 10);
  assert.equal(rep.length, 3); // засвоєна (fixedCount 2) не повторюється
  assert.equal(rep[0].date, '2026-12-01');
});

test('accuracyByTopic', () => {
  const acc = accuracyByTopic([
    { id: '1', date: 'd', week: 1, kind: 'build', ok: true },
    { id: '2', date: 'd', week: 1, kind: 'build', ok: false },
    { id: '3', date: 'd', week: 4, kind: 'swap', ok: true },
  ]);
  assert.deepEqual(acc.get(1), { ok: 1, total: 2 });
  assert.deepEqual(acc.get(4), { ok: 1, total: 1 });
});

test('дані тем: 10 тем на 12 тижнів, усе розмічено', () => {
  assert.equal(TOPICS.length, 10);
  for (const t of TOPICS) {
    assert.ok(t.rule.length >= 2, `правило ${t.week}`);
    assert.equal(t.examples.length, 3, `приклади ${t.week}`);
    assert.ok(t.sentences.length >= 10, `речення ${t.week}`);
    assert.ok(t.swaps.length >= 5, `заміни ${t.week}`);
    assert.ok(t.chunks.length >= 3, `фрази ${t.week}`);
    for (const s of [...t.sentences.map((x) => x.en), ...t.examples]) {
      const p = parseTiles(s);
      assert.ok(p.tiles.length >= 2, s);
      for (const tile of p.tiles) {
        assert.ok(tile.slot !== 'x' && tile.slot in SLOT_NAMES, `слот у «${s}»`);
        assert.ok(tile.text.length > 0, `порожня плитка у «${s}»`);
      }
    }
    for (const s of t.sentences) assert.ok(/[.?!]$/.test(s.uk), `переклад «${s.uk}»`);
    // Ніякої кирилиці в англійських реченнях і латиниці-сміття в перекладах.
    for (const s of t.sentences) assert.ok(!/[а-яіїєґ]/i.test(s.en), s.en);
  }
});
