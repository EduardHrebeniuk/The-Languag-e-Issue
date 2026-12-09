// Що робити в кожному блоці — залежить від етапу навчання (див. CLAUDE.md).
import type { SessionType, Stage } from '../types.ts';

export const STAGE_NAMES: Record<Stage, string> = {
  0: 'Діагностика',
  1: 'Фундамент',
  2: 'Розуміння',
  3: 'Мовлення',
  4: 'Розширення',
};

export const TYPE_NAMES: Record<SessionType, string> = {
  srs: 'Слова',
  pronunciation: 'Вимова',
  grammar: 'Граматика',
  listening: 'Слухання',
  reading: 'Читання',
  speaking: 'Розмова',
};

/** Які типи пропонувати для блоку. Блок 1 — «вхід у слова», блок 2 — «потік мови». */
export const BLOCK_TYPES: Record<1 | 2 | 'bonus', SessionType[]> = {
  1: ['srs', 'pronunciation', 'grammar'],
  2: ['listening', 'reading', 'speaking'],
  bonus: ['listening', 'reading', 'speaking', 'srs', 'pronunciation', 'grammar'],
};

interface BlockHint {
  title: string;
  hint: string;
  defaultType: SessionType;
}

export const PLAN: Record<Stage, { 1: BlockHint; 2: BlockHint }> = {
  0: {
    1: { title: 'Тест рівня', hint: 'EF SET Quick Check — 15 хвилин, без підготовки.', defaultType: 'grammar' },
    2: { title: 'Голосове на 1 хв', hint: 'Розкажи англійською про себе. Не для оцінки — щоб потім порівняти.', defaultType: 'speaking' },
  },
  1: {
    1: { title: 'Слова й граматика', hint: 'Урок: картки (≈7 хв), Каркас речення тижня (≈7 хв), міні-тест.', defaultType: 'srs' },
    2: { title: 'Слухання', hint: "VOA Let's Learn English або Practical English з English File.", defaultType: 'listening' },
  },
  2: {
    1: { title: 'Слова й граматика', hint: 'Урок: картки, Каркас речення тижня, міні-тест.', defaultType: 'srs' },
    2: { title: 'Знайомий жанр', hint: 'Серія чи відео про гру через Language Reactor, речення — в картки.', defaultType: 'listening' },
  },
  3: {
    1: { title: 'Слова й фрази', hint: 'Повтори карток, готові фрази для розмови.', defaultType: 'srs' },
    2: { title: 'Розмова', hint: '15 хвилин розмови без переходу на українську.', defaultType: 'speaking' },
  },
  4: {
    1: { title: 'Робоча лексика', hint: 'Картки з робочими фразами PM.', defaultType: 'srs' },
    2: { title: 'Робочі тексти', hint: 'Статті, відео й зустрічі англійською.', defaultType: 'reading' },
  },
};
