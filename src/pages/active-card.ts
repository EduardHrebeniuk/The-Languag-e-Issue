// Активна картка: користувач не просто дивиться відповідь, а обирає, збирає з плиток або вписує.
// Тут же — черга карток (повтор у Словнику й в уроці) та міні-тест після уроку.
import { getCard, saveReview } from '../db.ts';
import {
  MODE_NAMES,
  checkAnswer,
  chooseMode,
  gapWord,
  gradeFor,
  options,
  quizMode,
  sentenceEnd,
  sentenceTokens,
  tokensMatch,
  type Check,
  type Mode,
} from '../logic/exercise.ts';
import { shuffle } from '../logic/grammar.ts';
import { GRADE_NAMES, applyGrade, clozeText, previewIntervals, type Grade } from '../logic/srs.ts';
import type { Card } from '../types.ts';
import type { DeckData } from '../logic/decks.ts';
import { fill, h } from '../ui.ts';
import { cardBack, highlighted } from './card-ui.ts';
import { speakButton } from './grammar-ui.ts';

export type Outcome = Check | 'unknown';

/** Що сталося з карткою в цій сесії — для міні-тесту. */
export interface SeenItem {
  id: string;
  mode: Mode;
  ok: boolean;
  wasNew: boolean;
}

/** Пули неправильних варіантів: переклади слів і переклади речень. */
export interface Pools {
  word: string[];
  sentence: string[];
}

/** Неправильні варіанти беремо з усіх карток і з готових колод (там ≈ 1000 слів і 1500 речень). */
export function makePools(cards: Card[], decks?: DeckData | null): Pools {
  return {
    word: [...cards.filter((c) => c.kind === 'word' && c.translation).map((c) => c.translation), ...(decks?.words.map((w) => w.t) ?? [])],
    sentence: [...cards.filter((c) => c.kind === 'sentence' && c.translation).map((c) => c.translation), ...(decks?.sentences.map((x) => x.st) ?? [])],
  };
}

/**
 * Малює одне завдання в box. Коли користувач відповів — показує, що правильно,
 * і викликає onAnswer. Неправильну відповідь показуємо спокійно, без червоного.
 */
export function renderExercise(box: HTMLElement, card: Card, mode: Mode, pools: Pools, onAnswer: (o: Outcome, typed?: string) => void): void {
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const tag = h('div', { class: 'tag' }, MODE_NAMES[mode]);
  let answered = false;
  const answer = (o: Outcome, typed?: string, rightText?: string) => {
    if (answered) return;
    answered = true;
    const right = rightText ?? expected(card, mode);
    fill(feedback,
      o === 'right'
        ? h('p', { class: 'ok-line' }, 'Так! ✓')
        : o === 'typo'
          ? h('p', {}, 'Майже — є описка. Правильно: ', h('strong', { lang: 'en' }, right), '. Зараховано.')
          : o === 'unknown'
            ? h('p', {}, 'Нічого страшного. Відповідь: ', h('strong', {}, right))
            : h('p', {}, 'Правильно так: ', h('strong', {}, right), typed ? h('span', { class: 'muted small' }, ` · твій варіант: ${typed}`) : null),
    );
    onAnswer(o, typed);
  };
  const dontKnow = () => h('button', { class: 'btn ghost', type: 'button', onclick: () => answer('unknown') }, 'Не знаю');

  if (mode === 'pick-meaning') {
    const isWord = card.kind === 'word';
    const right = card.translation;
    const pool = isWord ? pools.word : pools.sentence;
    const opts = options(right, pool, isWord ? 4 : 3);
    const unknownBtn = dontKnow();
    const buttons = opts.map((opt) =>
      h('button', {
        class: 'option',
        type: 'button',
        onclick: () => {
          const ok = opt === right;
          buttons.forEach((b) => {
            b.disabled = true;
            if (b.dataset.v === right) b.classList.add('right');
          });
          if (!ok) btnOf(opt)?.classList.add('picked');
          unknownBtn.remove();
          answer(ok ? 'right' : 'wrong', ok ? undefined : opt);
        },
        'data-v': opt,
      }, opt) as HTMLButtonElement,
    );
    const btnOf = (v: string) => buttons.find((b) => b.dataset.v === v);
    const showAll = () => {
      buttons.forEach((b) => {
        b.disabled = true;
        if (b.dataset.v === right) b.classList.add('right');
      });
    };
    unknownBtn.addEventListener('click', () => {
      showAll();
      unknownBtn.remove();
    });
    fill(box,
      h('section', { class: 'card' },
        tag,
        h('div', { class: 'card-face' },
          h('div', { class: 'muted small' }, isWord ? `Що означає «${card.front}» у цьому реченні?` : 'Що означає речення?'),
          h('div', { class: 'big-sentence', lang: 'en' }, isWord ? highlighted(card.sentence, card.front) : card.sentence, speakButton(card.sentence)),
        ),
      ),
      h('div', { class: 'options' }, ...buttons),
      h('div', { class: 'row' }, unknownBtn),
      feedback,
    );
    return;
  }

  if (mode === 'build') {
    const words = sentenceTokens(card.sentence);
    const end = sentenceEnd(card.sentence);
    const pool: Array<string | null> = shuffleNotSame(words);
    const chosen: Array<{ w: string; from: number }> = [];
    const line = h('div', { class: 'answer-line', 'aria-label': 'Твоє речення' });
    const poolEl = h('div', { class: 'pool', 'aria-label': 'Плитки' });
    const check = h('button', { class: 'btn primary', type: 'button', disabled: true }, 'Перевірити') as HTMLButtonElement;
    const unknownBtn = dontKnow();
    let done = false;
    const draw = () => {
      fill(line,
        ...chosen.map((c, i) =>
          h('button', { class: 'tile s-x', type: 'button', lang: 'en', disabled: done, onclick: () => { pool[c.from] = c.w; chosen.splice(i, 1); draw(); } }, c.w),
        ),
        chosen.length ? h('span', { class: 'end' }, end) : h('span', { class: 'muted small' }, 'Торкайся слів по черзі'),
      );
      fill(poolEl,
        ...pool.map((w, i) =>
          w !== null
            ? h('button', { class: 'tile s-x', type: 'button', lang: 'en', disabled: done, onclick: () => { chosen.push({ w, from: i }); pool[i] = null; draw(); } }, w)
            : h('span', { class: 'tile ghost', 'aria-hidden': 'true' }),
        ),
      );
      check.disabled = done || pool.some((w) => w !== null);
    };
    check.onclick = () => {
      done = true;
      draw();
      check.remove();
      unknownBtn.remove();
      const ws = chosen.map((c) => c.w);
      answer(tokensMatch(ws, card.sentence) ? 'right' : 'wrong', ws.join(' ') + end, card.sentence);
    };
    unknownBtn.addEventListener('click', () => {
      done = true;
      draw();
      check.remove();
    });
    draw();
    fill(box,
      h('section', { class: 'card' },
        tag,
        h('div', { class: 'card-face' },
          h('div', { class: 'muted small' }, 'Збери це речення англійською'),
          h('div', { class: 'big-sentence' }, card.translation),
        ),
      ),
      line,
      poolEl,
      h('div', { class: 'row' }, check, unknownBtn),
      feedback,
    );
    return;
  }

  // Вписати: слово в пропуск або фразу цілком.
  const right = expected(card, mode);
  const long = mode === 'type-phrase';
  const input = long
    ? (h('textarea', { class: 'input answer', rows: 2, lang: 'en', autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false', placeholder: 'Напиши англійською…', 'aria-label': 'Твоя відповідь' }) as HTMLTextAreaElement)
    : (h('input', { class: 'input answer', type: 'text', lang: 'en', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Впиши слово', 'aria-label': 'Пропущене слово', enterkeyhint: 'done' }) as HTMLInputElement);
  const actions = h('div', { class: 'row' });
  const submit = (typed: string) => {
    input.disabled = true;
    actions.remove();
    if (!typed) return answer('unknown');
    answer(checkAnswer(typed, [right]), typed);
  };
  actions.append(
    h('button', { class: 'btn primary', type: 'button', onclick: () => submit(input.value.trim()) }, 'Перевірити'),
    h('button', { class: 'btn ghost', type: 'button', onclick: () => submit('') }, 'Не знаю'),
  );
  input.addEventListener('keydown', (e) => {
    const ke = e as KeyboardEvent;
    if (ke.key === 'Enter' && !ke.shiftKey && !input.disabled) {
      e.preventDefault();
      submit(input.value.trim());
    }
  });

  let prompt: HTMLElement;
  if (mode === 'type-phrase') {
    prompt = h('div', { class: 'card-face' },
      h('div', { class: 'muted small' }, card.kind === 'chunk' ? 'Як сказати англійською (готова фраза)?' : 'Напиши англійською'),
      h('div', { class: 'big-sentence' }, card.translation),
    );
  } else {
    const hint = mode === 'type-gap' ? card.translation : card.translation || card.sentenceTranslation;
    prompt = h('div', { class: 'card-face' },
      h('div', { class: 'muted small' }, 'Яке слово пропущене?'),
      h('div', { class: 'big-sentence', lang: 'en' }, clozeText(card.sentence, right)),
      hint ? h('p', { class: 'muted' }, 'Підказка: ', hint) : null,
      mode === 'type-word' && card.kind === 'word' && card.sentenceTranslation ? h('p', { class: 'muted small' }, card.sentenceTranslation) : null,
    );
  }
  fill(box, h('section', { class: 'card' }, tag, prompt), input, actions, feedback);
  setTimeout(() => input.focus({ preventScroll: true }), 50);
}

/** Правильна відповідь для показу й перевірки. */
function expected(card: Card, mode: Mode): string {
  if (mode === 'pick-meaning') return card.translation;
  if (mode === 'build') return card.sentence;
  if (mode === 'type-gap') return (card.kind === 'sentence' ? gapWord(card.sentence) : null) ?? card.front;
  return card.front;
}

function shuffleNotSame(words: string[]): string[] {
  const key = words.join(' ');
  for (let i = 0; i < 20; i++) {
    const s = shuffle(words);
    if (s.join(' ') !== key || new Set(words).size < 2) return s;
  }
  return [...words].reverse();
}

// ---- Черга карток з автоматичною оцінкою ----

export interface CardRunOptions {
  queue: Card[];
  pools: Pools;
  /** Верх екрана (назад, лічильник). */
  header?: (done: number, left: number) => Node | null;
  /** Перевіряється після кожної картки: true — зупинитися (наприклад, час іти далі). */
  shouldStop?: () => boolean;
  /** Внизу — посилання «Досить на сьогодні». */
  stopLabel?: string;
  onFinish: (r: { done: number; again: number; seen: SeenItem[]; left: number }) => void;
}

/** Показує картки по одній. Оцінку FSRS ставить сама програма з відповіді. */
export function runCards(root: HTMLElement, opts: CardRunOptions): void {
  const queue = [...opts.queue];
  const seen = new Map<string, SeenItem>();
  let done = 0;
  let again = 0;
  const finish = () => opts.onFinish({ done, again, seen: [...seen.values()], left: queue.length });

  const show = async () => {
    if (opts.shouldStop?.() && done > 0) return finish();
    const card = queue.shift();
    if (!card) return finish();
    const mode = chooseMode(card);
    const wasNew = ((card.fsrs as { reps?: number } | null)?.reps ?? 0) === 0;
    const intervals = await previewIntervals(card);
    const exBox = h('div', { class: 'exercise' });
    const after = h('div', { class: 'feedback' });

    const grade = async (g: Grade) => {
      const res = await applyGrade(card, g);
      await saveReview(res.card, res.review);
      done++;
      if (g === 1) again++;
      const prev = seen.get(card.id);
      seen.set(card.id, { id: card.id, mode, ok: g > 1 && (prev?.ok ?? true), wasNew: prev?.wasNew ?? wasNew });
      // Якщо картку треба показати ще раз за кілька хвилин — у кінець черги.
      if (new Date(res.card.due).getTime() - Date.now() < 20 * 60000) queue.push(res.card);
      window.scrollTo(0, 0);
      void show();
    };

    renderExercise(exBox, card, mode, opts.pools, (o, typed) => {
      const ok = o === 'right' || o === 'typo';
      const next = h('button', { class: 'btn primary', type: 'button', onclick: () => void grade(gradeFor(o)) },
        'Далі', h('span', { class: 'muted tiny' }, ` · ${ok ? intervals[3] : intervals[1]}`));
      fill(after,
        h('section', { class: 'card' }, cardBack(card)),
        h('div', { class: 'row' },
          next,
          ok ? h('button', { class: 'btn', type: 'button', onclick: () => void grade(4) }, GRADE_NAMES[4], h('span', { class: 'muted tiny' }, ` · ${intervals[4]}`)) : null,
        ),
        // Вписав правильно, а програма не впізнала (інший варіант перекладу, синонім) — зарахувати.
        o === 'wrong' && typed && mode !== 'pick-meaning'
          ? h('button', { class: 'link-btn', type: 'button', onclick: () => void grade(3) }, 'Я мав на увазі це — зарахувати')
          : null,
      );
      setTimeout(() => next.focus({ preventScroll: true }), 30);
    });

    fill(root,
      opts.header?.(done, queue.length + 1) ?? null,
      exBox,
      after,
      h('button', { class: 'link-btn', type: 'button', onclick: finish }, opts.stopLabel ?? 'Досить на сьогодні'),
    );
  };
  void show();
}

// ---- Міні-тест (не змінює розклад повторів) ----

export interface QuizItem {
  card: Card;
  mode: Mode;
}

/** Обирає до n карток для тесту: спершу ті, де була помилка, потім нові, потім решта. */
export async function quizItems(seen: SeenItem[], n = 5): Promise<QuizItem[]> {
  const order = [...seen].sort((a, b) => Number(a.ok) - Number(b.ok) || Number(b.wasNew) - Number(a.wasNew));
  const out: QuizItem[] = [];
  for (const s of order) {
    if (out.length >= n) break;
    const card = await getCard(s.id);
    if (card) out.push({ card, mode: quizMode(card, s.mode) });
  }
  return shuffle(out);
}

export function runQuiz(root: HTMLElement, items: QuizItem[], pools: Pools, header: (i: number, total: number) => Node | null, onFinish: (ok: number, total: number) => void): void {
  let i = 0;
  let ok = 0;
  const show = () => {
    if (i >= items.length) return onFinish(ok, items.length);
    const { card, mode } = items[i];
    const exBox = h('div', { class: 'exercise' });
    const after = h('div', { class: 'feedback' });
    renderExercise(exBox, card, mode, pools, (o) => {
      if (o === 'right' || o === 'typo') ok++;
      const next = h('button', { class: 'btn primary wide', type: 'button', onclick: () => { i++; window.scrollTo(0, 0); show(); } }, i + 1 < items.length ? 'Далі' : 'Підсумок');
      fill(after, next);
      setTimeout(() => next.focus({ preventScroll: true }), 30);
    });
    fill(root, header(i, items.length), exBox, after);
  };
  show();
}
