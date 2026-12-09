// Які кроки має урок блоку (чиста логіка — перевіряється тестами).
import type { Block, Stage } from '../types.ts';

export type StepId = 'cards' | 'grammar' | 'input' | 'quiz' | 'done';

/**
 * Блок 1: картки → Каркас речення тижня → міні-тест.
 * Блок 2: слухання або читання → міні-тест.
 * Бонус: картки → міні-тест. Етап 0 (діагностика): лише завдання етапу.
 */
export function lessonSteps(block: Block, stage: Stage, hasTopic: boolean): StepId[] {
  if (stage === 0 && block !== 'bonus') return ['input', 'done'];
  if (block === 1) return hasTopic ? ['cards', 'grammar', 'quiz', 'done'] : ['cards', 'quiz', 'done'];
  if (block === 2) return ['input', 'quiz', 'done'];
  return ['cards', 'quiz', 'done'];
}
