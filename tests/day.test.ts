import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dateKey,
  dayStatus,
  nextBlock,
  totals,
  weekStart,
  weekSummary,
  formatMinutes,
  formatClock,
} from '../src/logic/day.ts';
import type { Session } from '../src/types.ts';

const s = (date: string, block: Session['block'], type: Session['type'] = 'srs', minutes = 15): Session => ({
  id: `${date}-${block}-${Math.random()}`,
  date,
  block,
  type,
  minutes,
});

test('dateKey бере місцеву дату', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('порожній день: нічого не зараховано, наступний — блок 1', () => {
  const st = dayStatus([], 'normal');
  assert.equal(st.dayCounted, false);
  assert.equal(st.ticket, false);
  assert.equal(nextBlock([], 'normal'), 1);
});

test('один блок = день зараховано і квиток отримано', () => {
  const list = [s('2026-12-09', 1)];
  const st = dayStatus(list, 'normal');
  assert.equal(st.dayCounted, true);
  assert.equal(st.ticket, true);
  assert.equal(st.planDone, false);
  assert.equal(st.xp, 10);
  assert.equal(nextBlock(list, 'normal'), 2);
});

test('мінімальний день: один блок закриває план, далі бонус', () => {
  const list = [s('2026-12-09', 1)];
  assert.equal(dayStatus(list, 'minimal').planDone, true);
  assert.equal(nextBlock(list, 'minimal'), 'bonus');
});

test('звичайний день: два блоки закривають план, далі бонус', () => {
  const list = [s('2026-12-09', 1), s('2026-12-09', 2, 'listening')];
  const st = dayStatus(list, 'normal');
  assert.equal(st.planDone, true);
  assert.equal(st.minutes, 30);
  assert.equal(nextBlock(list, 'normal'), 'bonus');
});

test('підсумки лише накопичуються: години слухання/читання й бонус окремо', () => {
  const all = [
    s('2026-12-01', 1, 'srs'),
    s('2026-12-01', 2, 'listening'),
    s('2026-12-03', 2, 'reading', 20),
    s('2026-12-03', 'bonus', 'listening', 30),
  ];
  const t = totals(all);
  assert.equal(t.totalMinutes, 80);
  assert.equal(t.inputMinutes, 65);
  assert.equal(t.bonusMinutes, 30);
  assert.equal(t.totalXp, 40);
  assert.equal(t.daysCounted, 2);
});

test('тиждень починається з понеділка', () => {
  assert.equal(weekStart('2026-12-09'), '2026-12-07'); // середа → понеділок
  assert.equal(weekStart('2026-12-13'), '2026-12-07'); // неділя
  assert.equal(weekStart('2026-12-07'), '2026-12-07');
});

test('тижневий підсумок рахує звичайні й мінімальні дні', () => {
  const all = [
    s('2026-12-06', 1), // минулий тиждень — не рахується
    s('2026-12-07', 1),
    s('2026-12-07', 2),
    s('2026-12-08', 1), // звичайний день, але один блок → мінімальний
    s('2026-12-09', 1),
  ];
  const kinds: Record<string, 'normal' | 'minimal'> = { '2026-12-09': 'minimal' };
  const w = weekSummary(all, '2026-12-09', (d) => kinds[d] ?? 'normal');
  assert.deepEqual(w, { normalDays: 1, minimalDays: 2, minutes: 60 });
});

test('форматування часу', () => {
  assert.equal(formatMinutes(40), '40 хв');
  assert.equal(formatMinutes(120), '2 год');
  assert.equal(formatMinutes(135), '2 год 15 хв');
  assert.equal(formatClock(15 * 60 * 1000), '15:00');
  assert.equal(formatClock(61_500), '01:02');
  assert.equal(formatClock(-5), '00:00');
});
