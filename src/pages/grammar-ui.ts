// Спільні шматки інтерфейсу «Каркаса речення»: кольорові плитки, формула, кнопка озвучки.
import { FORMULA, SLOT_NAMES, parseTiles, sentenceText, type ParsedSentence, type Slot } from '../logic/grammar.ts';
import { canSpeak, speak } from '../speech.ts';
import { h } from '../ui.ts';
import { icon } from '../icons.ts';

export function tile(slot: Slot, text: string, tag: 'span' | 'button' = 'span', attrs: Record<string, unknown> = {}): HTMLElement {
  return h(tag, { class: `tile s-${slot}`, title: SLOT_NAMES[slot], ...attrs }, text);
}

/** Речення кольоровими плитками. */
export function colored(p: ParsedSentence | string): HTMLElement {
  const s = typeof p === 'string' ? parseTiles(p) : p;
  return h('div', { class: 'tiles' }, ...s.tiles.map((t) => tile(t.slot, t.text)), h('span', { class: 'end' }, s.end));
}

/** Легенда формули: Хто → (частота) → Дія → Що → Де → Коли. */
export function formulaLegend(withAux = true): HTMLElement {
  const parts: Node[] = [];
  FORMULA.forEach((slot, i) => {
    if (i) parts.push(h('span', { class: 'arrow', 'aria-hidden': 'true' }, '→'));
    parts.push(tile(slot, slot === 'f' ? `(${SLOT_NAMES[slot]})` : SLOT_NAMES[slot]));
  });
  return h('div', { class: 'formula' },
    h('div', { class: 'tiles' }, ...parts),
    withAux ? h('p', { class: 'muted small' }, tile('a', SLOT_NAMES.a), ' — do, does, not, can, am… У питаннях стоїть попереду.') : null,
  );
}

export function speakButton(text: string | ParsedSentence): HTMLElement | null {
  if (!canSpeak()) return null;
  const t = typeof text === 'string' ? text : sentenceText(text);
  return h('button', { class: 'icon-btn speak', type: 'button', 'aria-label': 'Послухати', title: 'Послухати', onclick: () => speak(t) }, icon('speak'));
}
