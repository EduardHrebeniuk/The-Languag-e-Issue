import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, chooseMode, distractors, gapWord, gradeFor, levenshtein, options, quizMode, sentenceTokens, tokensMatch } from '../src/logic/exercise.ts';
import type { Card } from '../src/types.ts';

function card(kind: Card['kind'], fsrs: Record<string, unknown>, extra: Partial<Card> = {}): Card {
  return { id: 'x', kind, front: 'play', sentence: 'I play Dota every evening.', translation: 'грати', tags: [], fsrs, due: '', createdAt: '', ...extra };
}

test('нове слово — вибір значення, знайоме — вписати', () => {
  assert.equal(chooseMode(card('word', { reps: 0 })), 'pick-meaning');
  assert.equal(chooseMode(card('word', { reps: 3, stability: 2, state: 2 })), 'pick-meaning');
  assert.equal(chooseMode(card('word', { reps: 3, stability: 10, state: 2 })), 'type-word');
  // Щойно забув (перевчаю) — знову легше завдання.
  assert.equal(chooseMode(card('word', { reps: 5, stability: 10, state: 3 })), 'pick-meaning');
});

test('речення: значення → плитки → пропуск', () => {
  const s = (st: number) => card('sentence', { reps: 2, stability: st, state: 2 }, { front: 'I play Dota every evening.' });
  assert.equal(chooseMode(card('sentence', { reps: 0 })), 'pick-meaning');
  assert.equal(chooseMode(s(5)), 'build');
  assert.equal(chooseMode(s(30)), 'type-gap');
  assert.equal(chooseMode(card('chunk', {})), 'type-phrase');
  assert.equal(chooseMode(card('cloze', {})), 'type-word');
});

test('міні-тест дає інший формат, ніж був', () => {
  const w = card('word', { reps: 1 });
  assert.equal(quizMode(w, 'pick-meaning'), 'type-word');
  assert.equal(quizMode(w, 'type-word'), 'pick-meaning');
  const s = card('sentence', { reps: 1 });
  assert.equal(quizMode(s, 'pick-meaning'), 'build');
  assert.equal(quizMode(s, 'build'), 'type-gap');
});

test('перевірка відповіді: регістр, скорочення, описки', () => {
  assert.equal(checkAnswer('Play', ['play']), 'right');
  assert.equal(checkAnswer("I don't know", ['I do not know.']), 'right');
  assert.equal(checkAnswer('evning', ['evening']), 'typo');
  assert.equal(checkAnswer('pley', ['play']), 'wrong'); // коротке слово — без поблажок
  assert.equal(checkAnswer('', ['play']), 'wrong');
  assert.equal(checkAnswer('morning', ['evening']), 'wrong');
  assert.equal(levenshtein('kitten', 'sitting'), 3);
});

test('оцінка з результату', () => {
  assert.equal(gradeFor('wrong'), 1);
  assert.equal(gradeFor('unknown'), 1);
  assert.equal(gradeFor('right'), 3);
  assert.equal(gradeFor('typo'), 3);
  assert.equal(gradeFor('right', true), 4);
});

test('варіанти: без повторів і без правильного серед неправильних', () => {
  const pool = ['грати', 'їсти', 'спати', 'спати', 'бігати', 'читати', 'дуже довге слово для перекладу'];
  const d = distractors('грати', pool, 3, () => 0.5);
  assert.equal(d.length, 3);
  assert.ok(!d.includes('грати'));
  assert.equal(new Set(d).size, 3);
  const o = options('грати', pool, 4);
  assert.equal(o.length, 4);
  assert.ok(o.includes('грати'));
});

test('плитки й пропуск у реченні', () => {
  assert.deepEqual(sentenceTokens('Tom is in Boston, isn\'t he?'), ['Tom', 'is', 'in', 'Boston,', "isn't", 'he']);
  assert.ok(tokensMatch(['I', 'play', 'Dota'], 'I play Dota.'));
  assert.ok(!tokensMatch(['play', 'I', 'Dota'], 'I play Dota.'));
  assert.equal(gapWord('I play Dota every evening.'), 'evening');
  assert.equal(gapWord('Tom and Mary are in Boston.'), null);
});

test('кроки уроку залежать від блоку й етапу', async () => {
  const { lessonSteps } = await import('../src/logic/lesson-plan.ts');
  assert.deepEqual(lessonSteps(1, 1, true), ['cards', 'grammar', 'quiz', 'done']);
  assert.deepEqual(lessonSteps(1, 1, false), ['cards', 'quiz', 'done']);
  assert.deepEqual(lessonSteps(2, 2, true), ['input', 'quiz', 'done']);
  assert.deepEqual(lessonSteps('bonus', 1, true), ['cards', 'quiz', 'done']);
  assert.deepEqual(lessonSteps(1, 0, true), ['input', 'done']);
});

test('бал EF SET: перевірка і рядок історії', async () => {
  const { parseScore, levelLine } = await import('../src/logic/level.ts');
  assert.equal(parseScore('35'), 35);
  assert.equal(parseScore(''), undefined);
  assert.equal(parseScore('101'), null);
  assert.equal(parseScore('3.5'), null);
  assert.equal(levelLine({ date: '2026-12-09', efsetScore: 35, readingScore: 30, listeningScore: 40 }), '2026-12-09 · EF SET 35 (читання 30, слухання 40)');
  assert.equal(levelLine({ date: '2026-12-09' }), '2026-12-09');
});
