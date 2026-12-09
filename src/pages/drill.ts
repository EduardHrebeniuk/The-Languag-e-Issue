// Сесія вправ «Каркаса речення» (≈7 хв): крок за кроком, з підсумком у кінці.
import { topicByWeek, type Swap, type Topic, type TopicSentence } from '../data/grammar.ts';
import { addAttempt, allErrors, getMeta, newId, putError, setMeta } from '../db.ts';
import {
  FIX_TARGET,
  KIND_NAMES,
  TAGS,
  TAG_NAMES,
  detectTag,
  errorsToRepeat,
  isCorrect,
  parseTiles,
  plainTiles,
  sentenceKind,
  sentenceText,
  shuffle,
  shuffleTiles,
  tilesInOrder,
  type ParsedSentence,
  type SentenceKind,
  type Tile,
} from '../logic/grammar.ts';
import { dateKey } from '../logic/day.ts';
import type { ErrorEntry, ErrorTag, ExerciseKind } from '../types.ts';
import { fill, h } from '../ui.ts';
import { icon } from '../icons.ts';
import { colored, formulaLegend, speakButton, tile } from './grammar-ui.ts';

export type SessionNo = 1 | 2 | 3;

export const SESSION_NAMES: Record<SessionNo, string> = {
  1: 'Правило і розуміння',
  2: 'Збирання і заміна слота',
  3: 'Переклад і повтор помилок',
};

export const SESSION_HINTS: Record<SessionNo, string> = {
  1: 'Правило за 1 хв і 8 речень: обери правильний сенс.',
  2: '5 речень із плиток і 5 замін одного слота.',
  3: '5 речень з української і кілька твоїх старих помилок.',
};

type Step =
  | { kind: 'rule'; topic: Topic }
  | { kind: 'understand'; s: TopicSentence; options: string[]; answer: string; ask: 'meaning' | 'kind' }
  | { kind: 'build'; p: ParsedSentence; uk: string; src: string }
  | { kind: 'swap'; swap: Swap }
  | { kind: 'translate'; s: TopicSentence }
  | { kind: 'repeat'; e: ErrorEntry };

interface RunState {
  week: number; // 0 — повтор помилок без теми
  topic?: Topic;
  steps: Step[];
  i: number;
  ok: number;
  total: number;
  newErrors: number;
  session?: SessionNo;
  /** Сесія всередині уроку: замість свого підсумку — передати результат уроку. */
  onDone?: (r: { ok: number; total: number }) => void;
}

/** Будує список кроків для сесії. */
export async function buildSteps(topic: Topic, n: SessionNo): Promise<Step[]> {
  const sents = shuffle(topic.sentences);
  if (n === 1) {
    const kinds = new Set(topic.sentences.map((s) => sentenceKind(sentenceText(parseTiles(s.en)))));
    const mixed = kinds.size > 1;
    return [
      { kind: 'rule', topic },
      ...sents.slice(0, 8).map((s, i): Step => {
        if (mixed && i % 2 === 1) {
          const k = sentenceKind(sentenceText(parseTiles(s.en)));
          return { kind: 'understand', s, ask: 'kind', answer: KIND_NAMES[k], options: (['statement', 'question', 'negative'] as SentenceKind[]).map((x) => KIND_NAMES[x]) };
        }
        const others = shuffle(topic.sentences.filter((x) => x !== s)).slice(0, 2).map((x) => x.uk);
        return { kind: 'understand', s, ask: 'meaning', answer: s.uk, options: shuffle([s.uk, ...others]) };
      }),
    ];
  }
  if (n === 2) {
    const builds = sents.slice(0, 5).map((s): Step => ({ kind: 'build', p: parseTiles(s.en), uk: s.uk, src: s.en }));
    const swaps = shuffle(topic.swaps).slice(0, 5).map((swap): Step => ({ kind: 'swap', swap }));
    return [...builds, ...swaps];
  }
  const translations = sents.slice(0, 5).map((s): Step => ({ kind: 'translate', s }));
  const repeats = errorsToRepeat(await allErrors(), 3).map((e): Step => ({ kind: 'repeat', e }));
  return [...translations, ...repeats];
}

export async function startTopicSession(root: HTMLElement, week: number, n: SessionNo, onDone?: RunState['onDone']): Promise<void> {
  const topic = topicByWeek(week);
  if (!topic) {
    if (onDone) onDone({ ok: 0, total: 0 });
    else location.hash = '#/grammar';
    return;
  }
  run(root, { week, topic, steps: await buildSteps(topic, n), i: 0, ok: 0, total: 0, newErrors: 0, session: n, onDone });
}

export async function startRepeat(root: HTMLElement, onDone?: RunState['onDone'], limit = 10): Promise<void> {
  const steps = errorsToRepeat(await allErrors(), limit).map((e): Step => ({ kind: 'repeat', e }));
  run(root, { week: 0, steps, i: 0, ok: 0, total: 0, newErrors: 0, onDone });
}

// ---- Виконання ----

function run(root: HTMLElement, st: RunState): void {
  if (st.i >= st.steps.length) {
    void finish(root, st);
    return;
  }
  const step = st.steps[st.i];
  const body = h('div', { class: 'drill-body' });
  const next = () => {
    st.i++;
    run(root, st);
    window.scrollTo(0, 0);
  };
  const back = st.topic ? `#/grammar/${st.week}` : '#/grammar/errors';
  const pct = Math.round((st.i / st.steps.length) * 100);

  fill(root,
    h('header', { class: 'drill-head' },
      st.onDone
        ? h('div', { class: 'muted small' }, 'Каркас речення · ', st.topic ? st.topic.title : 'повтор помилок')
        : h('a', { class: 'muted small', href: back }, '← ', st.topic ? `Тема: ${st.topic.title}` : 'Журнал помилок'),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': st.steps.length, 'aria-valuenow': st.i },
        h('span', { style: `width:${pct}%` }),
      ),
      h('div', { class: 'muted small' }, `${st.i + 1} з ${st.steps.length}`),
    ),
    body,
    h('button', { class: 'link-btn', onclick: () => void finish(root, st) }, st.onDone ? 'Завершити Каркас і йти далі' : 'Досить на сьогодні — завершити'),
  );

  if (step.kind === 'rule') renderRule(body, step.topic, next);
  else if (step.kind === 'understand') renderUnderstand(body, st, step, next);
  else if (step.kind === 'build') renderBuild(body, st, step.p, step.uk, step.src, 'build', next);
  else if (step.kind === 'swap') renderTyped(body, st, 'swap', step.swap, next);
  else if (step.kind === 'translate') renderTyped(body, st, 'translate', step.s, next);
  else renderRepeat(body, st, step.e, next);
}

async function record(st: RunState, kind: ExerciseKind, ok: boolean, week = st.week): Promise<void> {
  st.total++;
  if (ok) st.ok++;
  await addAttempt({ id: newId(), date: dateKey(), week, kind, ok });
}

async function saveError(st: RunState, e: Omit<ErrorEntry, 'id' | 'date'>): Promise<void> {
  st.newErrors++;
  await putError({ id: newId(), date: dateKey(), fixedCount: 0, ...e, grammarTopicWeek: e.grammarTopicWeek || undefined });
}

function renderRule(body: HTMLElement, topic: Topic, next: () => void): void {
  fill(body,
    h('section', { class: 'card' },
      h('div', { class: 'muted small' }, `Тиждень ${topic.weeks} · правило за 1 хвилину`),
      h('h1', { class: 'drill-title' }, topic.title),
      ...topic.rule.map((p) => h('p', {}, p)),
      h('p', { class: 'formula-text' }, h('strong', {}, 'Формула: '), topic.formula),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Приклади'),
      ...topic.examples.map((ex) => h('div', { class: 'example' }, colored(ex), speakButton(parseTiles(ex)))),
      formulaLegend(),
    ),
    h('button', { class: 'btn primary wide', onclick: next }, 'Зрозуміло, далі'),
  );
}

function renderUnderstand(body: HTMLElement, st: RunState, step: Extract<Step, { kind: 'understand' }>, next: () => void): void {
  const text = sentenceText(parseTiles(step.s.en));
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const buttons = step.options.map((opt) =>
    h('button', {
      class: 'option',
      onclick: async () => {
        const ok = opt === step.answer;
        buttons.forEach((b) => {
          b.disabled = true;
          if (b.textContent === step.answer) b.classList.add('right');
          if (!ok && b.textContent === opt) b.classList.add('picked');
        });
        await record(st, 'understand', ok);
        fill(feedback,
          h('p', {}, ok ? 'Так! ' : 'Правильна відповідь позначена. ', step.ask === 'kind' ? h('span', { class: 'muted' }, step.s.uk) : null),
          h('button', { class: 'btn primary wide', onclick: next }, 'Далі'),
        );
      },
    }, opt) as HTMLButtonElement,
  );
  fill(body,
    h('section', { class: 'card' },
      h('div', { class: 'muted small' }, step.ask === 'kind' ? 'Що це за речення?' : 'Що означає речення?'),
      h('div', { class: 'big-sentence' }, h('span', {}, text), speakButton(text)),
    ),
    h('div', { class: 'options' }, ...buttons),
    feedback,
  );
}

/** Збирання речення з плиток (і повтор помилки — так само). */
function renderBuild(
  body: HTMLElement,
  st: RunState,
  right: ParsedSentence,
  uk: string | undefined,
  src: string | undefined,
  kind: 'build' | 'repeat',
  next: () => void,
  onResult?: (ok: boolean, answer: string) => Promise<void>,
): void {
  const pool: Array<Tile | null> = shuffleTiles(right.tiles);
  const chosen: Array<{ t: Tile; from: number }> = [];
  const line = h('div', { class: 'answer-line', 'aria-label': 'Твоє речення' });
  const poolEl = h('div', { class: 'pool', 'aria-label': 'Плитки' });
  const check = h('button', { class: 'btn primary wide', disabled: true }, 'Перевірити') as HTMLButtonElement;
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  let done = false;

  const draw = () => {
    fill(line,
      ...chosen.map((c, i) =>
        tile(c.t.slot, c.t.text, 'button', {
          disabled: done,
          onclick: () => {
            pool[c.from] = c.t;
            chosen.splice(i, 1);
            draw();
          },
        }),
      ),
      chosen.length ? h('span', { class: 'end' }, right.end) : h('span', { class: 'muted small' }, 'Торкайся плиток по черзі'),
    );
    fill(poolEl,
      ...pool.map((t, i) =>
        t
          ? tile(t.slot, t.text, 'button', {
              disabled: done,
              onclick: () => {
                chosen.push({ t, from: i });
                pool[i] = null;
                draw();
              },
            })
          : h('span', { class: 'tile ghost', 'aria-hidden': 'true' }),
      ),
    );
    check.disabled = done || pool.some(Boolean);
  };

  check.onclick = async () => {
    done = true;
    draw();
    const tiles = chosen.map((c) => c.t);
    const ok = tilesInOrder(tiles, right.tiles);
    const answer = tiles.map((t) => t.text).join(' ') + right.end;
    if (!onResult) await record(st, kind, ok);
    if (onResult) await onResult(ok, answer);
    else if (!ok) {
      await saveError(st, {
        sentenceWrong: answer,
        sentenceRight: sentenceText(right),
        tag: detectTag(answer, sentenceText(right), 'word-order'),
        grammarTopicWeek: st.week,
        uk,
        tiles: src,
      });
    }
    fill(feedback,
      ok
        ? h('p', {}, 'Так! ', speakButton(right))
        : h('div', { class: 'card soft' },
            h('p', {}, 'Правильно так:'),
            h('div', { class: 'example' }, colored(right), speakButton(right)),
            kind === 'build' ? h('p', { class: 'muted small' }, 'Речення пішло в повтори.') : null,
          ),
      h('button', { class: 'btn primary wide', onclick: next }, 'Далі'),
    );
    check.remove();
  };

  draw();
  fill(body,
    h('section', { class: 'card' },
      h('div', { class: 'muted small' }, kind === 'repeat' ? 'Повтор помилки · склади речення' : 'Склади речення з плиток'),
      uk ? h('div', { class: 'big-sentence' }, uk) : null,
    ),
    line,
    poolEl,
    check,
    feedback,
  );
}

/** Заміна слота або переклад: користувач пише речення сам. */
function renderTyped(body: HTMLElement, st: RunState, kind: 'swap' | 'translate', item: Swap | TopicSentence, next: () => void): void {
  const isSwap = kind === 'swap';
  const accepted = isSwap ? (item as Swap).to : [sentenceText(parseTiles((item as TopicSentence).en))];
  const right = accepted[0];
  const fallbackTag: ErrorTag = (isSwap ? (item as Swap).tag : undefined) ?? st.topic?.tag ?? 'other';
  const input = h('textarea', {
    class: 'input answer',
    rows: 2,
    autocapitalize: 'sentences',
    autocomplete: 'off',
    spellcheck: 'false',
    lang: 'en',
    placeholder: 'Напиши англійською…',
    'aria-label': 'Твоя відповідь',
  }) as HTMLTextAreaElement;
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const actions = h('div', { class: 'row' });

  const showResult = async (answer: string) => {
    input.disabled = true;
    actions.remove();
    const ok = isCorrect(answer, accepted);
    if (ok) {
      await record(st, kind, true);
      fill(feedback,
        h('p', {}, 'Так! ', h('strong', {}, right), ' ', speakButton(right)),
        h('button', { class: 'btn primary wide', onclick: next }, 'Далі'),
      );
      return;
    }
    // Відповідь відрізняється. Можливо, вона теж правильна — вирішує користувач.
    let tag: ErrorTag = answer ? detectTag(answer, right, fallbackTag) : fallbackTag;
    const tagChips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Мітка помилки' });
    const drawTags = () =>
      fill(tagChips, ...TAGS.map((t) =>
        h('button', { class: `chip ${t === tag ? 'on' : ''}`, 'aria-pressed': t === tag, onclick: () => { tag = t; drawTags(); } }, TAG_NAMES[t]),
      ));
    drawTags();
    const uk = isSwap ? undefined : (item as TopicSentence).uk;
    const src = isSwap ? undefined : (item as TopicSentence).en;
    fill(feedback,
      h('div', { class: 'card soft' },
        h('p', {}, 'Правильно так:'),
        h('div', { class: 'example' }, src ? colored(src) : h('strong', {}, right), speakButton(right)),
        answer ? h('p', { class: 'muted small' }, 'Твій варіант: ', answer) : null,
      ),
      answer
        ? h('div', {},
            h('p', { class: 'small' }, 'Мітка помилки (можна змінити):'),
            tagChips,
          )
        : null,
      h('div', { class: 'row' },
        h('button', {
          class: 'btn primary',
          onclick: async () => {
            await record(st, kind, false);
            await saveError(st, {
              sentenceWrong: answer || '(не знав)',
              sentenceRight: right,
              tag,
              grammarTopicWeek: st.week,
              uk: uk ?? (item as Swap).cue + ': ' + (item as Swap).from,
              tiles: src,
            });
            next();
          },
        }, 'У повтори й далі'),
        answer
          ? h('button', {
              class: 'btn',
              onclick: async () => {
                await record(st, kind, true);
                next();
              },
            }, 'Я написав так само')
          : null,
      ),
    );
  };

  actions.append(
    h('button', { class: 'btn primary', onclick: () => void showResult(input.value.trim()) }, 'Перевірити'),
    h('button', { class: 'btn ghost', onclick: () => void showResult('') }, 'Не знаю'),
  );
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!input.disabled) void showResult(input.value.trim());
    }
  });

  const prompt = isSwap
    ? h('section', { class: 'card' },
        h('div', { class: 'muted small' }, 'Заміни один слот'),
        h('div', { class: 'big-sentence' }, h('span', {}, (item as Swap).from), speakButton((item as Swap).from)),
        h('p', { class: 'cue' }, (item as Swap).cue),
      )
    : h('section', { class: 'card' },
        h('div', { class: 'muted small' }, 'Переклади англійською'),
        h('div', { class: 'big-sentence' }, (item as TopicSentence).uk),
      );

  fill(body, prompt, input, actions, feedback);
  setTimeout(() => input.focus(), 50);
}

function renderRepeat(body: HTMLElement, st: RunState, e: ErrorEntry, next: () => void): void {
  const p = e.tiles ? parseTiles(e.tiles) : plainTiles(e.sentenceRight);
  renderBuild(body, st, p, e.uk, e.tiles, 'repeat', next, async (ok) => {
    await record(st, 'repeat', ok, e.grammarTopicWeek ?? 0);
    if (ok) await putError({ ...e, fixedCount: (e.fixedCount ?? 0) + 1 });
  });
}

async function finish(root: HTMLElement, st: RunState): Promise<void> {
  if (st.session && st.total > 0) {
    const done = (await getMeta<Record<string, Record<string, number>>>('grammarDone')) ?? {};
    const w = (done[st.week] ??= {});
    w[st.session] = (w[st.session] ?? 0) + 1;
    await setMeta('grammarDone', done);
  }
  if (st.onDone) {
    st.onDone({ ok: st.ok, total: st.total });
    return;
  }
  const back = st.topic ? `#/grammar/${st.week}` : '#/grammar/errors';
  const empty = st.steps.length === 0;
  fill(root,
    h('section', { class: 'card done-card' },
      h('div', { class: 'done-icon' }, icon(empty ? 'sprout' : 'check')),
      h('h1', {}, empty ? 'Немає чого повторювати' : 'Сесію завершено'),
      empty
        ? h('p', {}, `Усі помилки вже складено правильно ${FIX_TARGET} рази.`)
        : h('p', {}, st.total ? `Правильно ${st.ok} з ${st.total}.` : 'Правило прочитано.'),
      st.newErrors ? h('p', { class: 'muted' }, `${st.newErrors} речень пішло в повтори — вони повернуться в сесії 3.`) : null,
      h('p', { class: 'muted small' }, 'Зараховується будь-яка кількість. Блок дня записуй на екрані «Сьогодні».'),
    ),
    h('div', { class: 'row' },
      h('a', { class: 'btn primary', href: back }, st.topic ? 'До теми' : 'До журналу'),
      h('a', { class: 'btn', href: '#/today' }, 'Сьогодні'),
    ),
  );
}
