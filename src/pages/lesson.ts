// Урок блоку: після «Старт» на «Сьогодні» застосунок сам веде крок за кроком.
// Блок 1: картки → Каркас речення тижня → міні-тест.
// Блок 2: відео або текст → міні-тест на слова дня.
// Бонус: картки → міні-тест.
// Крок уроку зберігається, тому можна піти в Читалку чи закрити застосунок і повернутися.
import { allCards, allErrors, allLibrary, allReviews, allTexts, getMeta, setMeta } from '../db.ts';
import { topicByWeek } from '../data/grammar.ts';
import { BLOCK_MINUTES, dateKey, formatClock } from '../logic/day.ts';
import { errorsToRepeat } from '../logic/grammar.ts';
import { PLAN } from '../logic/plan.ts';
import { buildQueue } from '../logic/srs.ts';
import {
  elapsedMs,
  finishTimer,
  getPendingSource,
  isRunning,
  pauseTimer,
  remainingMs,
  resumeTimer,
  setPendingSource,
  timerState,
} from '../timer.ts';
import type { Block, Card, Stage } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { icon } from '../icons.ts';
import { makePools, quizItems, runCards, runQuiz, type SeenItem } from './active-card.ts';
import { startRepeat, startTopicSession, type SessionNo } from './drill.ts';
import { ensureDeckCards, getLimits, loadDecks } from './words.ts';
import { quizMode } from '../logic/exercise.ts';
import { levelForm } from './level-ui.ts';
import { lessonSteps, type StepId } from '../logic/lesson-plan.ts';
import { readyReaderId } from '../logic/ready-texts.ts';
import { loadReady } from './reader.ts';

export interface LessonState {
  date: string;
  block: Block;
  steps: StepId[];
  step: StepId;
  seen: SeenItem[];
  cards?: { done: number; left: number };
  grammar?: { ok: number; total: number; title: string };
  quiz?: { ok: number; total: number };
}

const KEY = 'lesson';

const STEP_NAMES: Record<StepId, string> = {
  cards: 'Картки',
  grammar: 'Каркас',
  input: 'Слухання / читання',
  quiz: 'Міні-тест',
  done: 'Підсумок',
};

/** Скільки хвилин віддати карткам, якщо після них іде Каркас (≈7 хв). */
export const CARDS_MINUTES_WITH_GRAMMAR = 7;
/** Скільки хвилин на картки, якщо інших кроків немає (лишаємо час на міні-тест). */
export const CARDS_MINUTES_ALONE = 12;

export async function getLesson(): Promise<LessonState | undefined> {
  const l = await getMeta<LessonState>(KEY);
  return l && l.date === dateKey() ? l : undefined;
}

/** Чи є сьогодні незакінчений урок (для кнопки «Продовжити урок»). */
export async function lessonInProgress(): Promise<boolean> {
  const l = await getLesson();
  return !!l && l.step !== 'done';
}

/** Новий урок для блоку — викликається з «Старт». */
export async function newLesson(block: Block): Promise<void> {
  const [stage, week] = await Promise.all([getMeta<Stage>('stage'), getMeta<number>('grammarWeek')]);
  const steps = lessonSteps(block, stage ?? 0, !!topicByWeek(week ?? 1));
  await setMeta(KEY, { date: dateKey(), block, steps, step: steps[0], seen: [] } satisfies LessonState);
}

async function save(l: LessonState): Promise<void> {
  await setMeta(KEY, l);
}

function blockName(b: Block): string {
  return b === 'bonus' ? 'Бонусний блок' : `Блок ${b}`;
}

export async function renderLesson(root: HTMLElement): Promise<void> {
  const t = timerState();
  let lesson = await getLesson();
  if (t && (!lesson || lesson.block !== t.block)) {
    await newLesson(t.block);
    lesson = await getLesson();
  }
  if (!lesson) {
    fill(root,
      h('section', { class: 'card done-card' },
        h('div', { class: 'done-icon' }, icon('sprout')),
        h('h1', {}, 'Урок починається з таймера'),
        h('p', {}, 'Натисни «Старт» на екрані «Сьогодні» — і урок відкриється сам.'),
      ),
      h('a', { class: 'btn primary wide', href: '#/today' }, 'Сьогодні'),
    );
    return;
  }
  const stage = (await getMeta<Stage>('stage')) ?? 0;
  const body = h('div', { class: 'lesson-body' });
  fill(root, lessonHead(lesson), body);
  await renderStep(root, body, lesson, stage);
}

function lessonHead(l: LessonState): HTMLElement {
  const t = timerState();
  const visible = l.steps.filter((s) => s !== 'done');
  const cur = l.steps.indexOf(l.step);
  const pauseBtn = t
    ? h('button', {
        class: 'btn small',
        type: 'button',
        onclick: async () => {
          if (isRunning()) await pauseTimer();
          else await resumeTimer();
          pauseBtn!.textContent = isRunning() ? 'Пауза' : 'Продовжити';
        },
      }, isRunning() ? 'Пауза' : 'Продовжити')
    : null;
  return h('header', { class: 'lesson-head card' },
    h('div', { class: 'lesson-top' },
      h('div', {},
        h('div', { class: 'muted small' }, `${blockName(l.block)} · урок`),
        h('div', { class: 'lesson-clock', 'aria-live': 'off' }, clockText()),
      ),
      pauseBtn,
    ),
    h('ol', { class: 'lesson-steps' },
      ...visible.map((s) => {
        const i = l.steps.indexOf(s);
        return h('li', { class: i < cur ? 'done' : i === cur ? 'on' : '' }, i < cur ? '✓ ' : '', STEP_NAMES[s]);
      }),
    ),
  );
}

function clockText(): string {
  const t = timerState();
  if (!t) return 'Блок записано ✓';
  return formatClock(remainingMs());
}

/** Щосекунди оновлює годинник уроку. */
export function tickLesson(root: HTMLElement): void {
  const el = root.querySelector<HTMLElement>('.lesson-clock');
  if (el) el.textContent = clockText();
}

async function next(root: HTMLElement, l: LessonState, patch: Partial<LessonState> = {}): Promise<void> {
  const i = l.steps.indexOf(l.step);
  const updated: LessonState = { ...l, ...patch, step: l.steps[Math.min(i + 1, l.steps.length - 1)] };
  await save(updated);
  window.scrollTo(0, 0);
  await renderLesson(root);
}

async function renderStep(root: HTMLElement, body: HTMLElement, l: LessonState, stage: Stage): Promise<void> {
  if (l.step === 'cards') return stepCards(root, body, l);
  if (l.step === 'grammar') return stepGrammar(root, body, l);
  if (l.step === 'input') return stepInput(root, body, l, stage);
  if (l.step === 'quiz') return stepQuiz(root, body, l);
  return stepDone(body, l);
}

// ---- Крок «Картки» ----

async function stepCards(root: HTMLElement, body: HTMLElement, l: LessonState): Promise<void> {
  await ensureDeckCards();
  const [cards, reviews, limits] = await Promise.all([allCards(), allReviews(), getLimits()]);
  const q = buildQueue(cards, reviews, new Date(), limits);
  const queue: Card[] = [];
  const due = [...q.due];
  const fresh = [...q.fresh];
  while (due.length || fresh.length) {
    queue.push(...due.splice(0, 3));
    if (fresh.length) queue.push(fresh.shift()!);
  }
  const hasMore = l.steps.includes('grammar');
  if (!queue.length) {
    fill(body,
      h('section', { class: 'card soft' }, 'Карток на сьогодні немає — усе повторено. ', hasMore ? 'Переходимо до Каркаса.' : ''),
      h('button', { class: 'btn primary wide', onclick: () => void next(root, l, { cards: { done: 0, left: 0 } }) }, 'Далі'),
    );
    return;
  }
  const limitMs = (hasMore ? CARDS_MINUTES_WITH_GRAMMAR : CARDS_MINUTES_ALONE) * 60000;
  const startElapsed = elapsedMs();
  // Якщо урок продовжили посеред блоку — рахуємо від поточного моменту, але не більше ніж до межі.
  const budget = Math.max(3 * 60000, limitMs - startElapsed);
  const pools = makePools(cards, await loadDecks().catch(() => null));

  runCards(body, {
    queue,
    pools,
    header: (done, left) => h('div', { class: 'muted small' }, `Картки · зроблено ${done} · у черзі ${left}`),
    shouldStop: () => !!timerState() && elapsedMs() - startElapsed >= budget,
    stopLabel: hasMore ? 'Досить карток — до Каркаса' : 'Досить карток — до міні-тесту',
    onFinish: (r) => {
      const seen = mergeSeen(l.seen, r.seen);
      const after = { cards: { done: (l.cards?.done ?? 0) + r.done, left: r.left }, seen };
      fill(body,
        h('section', { class: 'card' },
          h('h2', {}, 'Картки — готово'),
          h('p', {}, `Відповідей: ${r.done}.`),
          r.left ? h('p', { class: 'muted small' }, `Ще ${r.left} почекають — їх можна зробити в Словнику будь-коли. Боргу немає.`) : null,
          h('p', { class: 'muted small' }, hasMore ? 'Далі — Каркас речення (≈7 хв).' : 'Далі — міні-тест на те, що щойно було.'),
        ),
        h('button', { class: 'btn primary wide', onclick: () => void next(root, l, after) }, 'Далі'),
      );
    },
  });
}

function mergeSeen(a: SeenItem[], b: SeenItem[]): SeenItem[] {
  const m = new Map(a.map((s) => [s.id, s]));
  for (const s of b) {
    const prev = m.get(s.id);
    m.set(s.id, prev ? { ...s, ok: prev.ok && s.ok, wasNew: prev.wasNew || s.wasNew } : s);
  }
  return [...m.values()];
}

// ---- Крок «Каркас речення» ----

async function stepGrammar(root: HTMLElement, body: HTMLElement, l: LessonState): Promise<void> {
  const week = (await getMeta<number>('grammarWeek')) ?? 1;
  const topic = topicByWeek(week);
  const done = (await getMeta<Record<string, Record<string, number>>>('grammarDone')) ?? {};
  const w = done[week] ?? {};
  const n = ([1, 2, 3] as SessionNo[]).find((x) => !(w[x] ?? 0));
  const onDone = (r: { ok: number; total: number }) => {
    fill(body,
      h('section', { class: 'card' },
        h('h2', {}, 'Каркас — готово'),
        r.total ? h('p', {}, `Правильно ${r.ok} з ${r.total}.`) : h('p', {}, 'Правило прочитано.'),
        h('p', { class: 'muted small' }, 'Далі — міні-тест: кілька питань про те, що щойно вчив.'),
      ),
      h('button', { class: 'btn primary wide', onclick: () => void next(root, l, { grammar: { ...r, title: topic?.title ?? '' } }) }, 'До міні-тесту'),
    );
  };
  if (topic && n) return startTopicSession(body, week, n, onDone);
  // Усі три сесії теми вже були: повтор помилок, а якщо їх немає — ще раз збирання й заміна слота.
  if (errorsToRepeat(await allErrors(), 1).length) return startRepeat(body, onDone, 6);
  if (topic) return startTopicSession(body, week, 2, onDone);
  return next(root, l);
}

// ---- Крок «Слухання / читання» (блок 2) і етап діагностики ----

async function stepInput(root: HTMLElement, body: HTMLElement, l: LessonState, stage: Stage): Promise<void> {
  const done = h('button', { class: 'btn primary wide', onclick: () => void next(root, l) }, 'Готово, далі');
  // Діагностику вже пройдено — один дотик, і урок стане звичайним (картки, Каркас, тест).
  const skipStage0 = () =>
    h('button', {
      class: 'link-btn',
      onclick: async () => {
        await setMeta('stage', 1);
        await newLesson(l.block);
        toast('Етап 1 · Фундамент');
        await renderLesson(root);
      },
    }, 'Тест і голосове вже є — перейти на етап 1');
  if (stage === 0 && l.block === 1) {
    fill(body,
      h('section', { class: 'card' },
        h('h2', {}, PLAN[0][1].title),
        h('p', {}, PLAN[0][1].hint),
        h('a', { class: 'btn wide', href: 'https://www.efset.org/quick-check/', target: '_blank', rel: 'noopener' }, 'Відкрити EF SET Quick Check'),
      ),
      h('section', { class: 'card' },
        h('h2', {}, 'Записати результат'),
        h('p', { class: 'muted small' }, 'Після тесту впиши бал сюди. Історія — в «Аналітиці».'),
        levelForm(async () => {
          if (((await getMeta<Stage>('stage')) ?? 0) >= 1) {
            await newLesson(l.block);
            await renderLesson(root);
          } else await next(root, l);
        }),
      ),
      done,
      skipStage0(),
    );
    return;
  }
  if (stage === 0) {
    fill(body,
      h('section', { class: 'card' },
        h('h2', {}, PLAN[0][2].title),
        h('p', {}, PLAN[0][2].hint),
        h('p', { class: 'small' }, 'Відкрий диктофон на телефоні. Підказки: як тебе звати, звідки ти, чим займаєшся, у що граєш, що дивишся.'),
      ),
      done,
      skipStage0(),
    );
    return;
  }
  const plan = PLAN[stage][2];
  // Наступний урок VOA, який ще не позначено «Прочитав»: текст у Читалці + аудіо на сайті VOA.
  const [ready, texts] = await Promise.all([loadReady().catch(() => null), allTexts()]);
  const readIds = new Set(texts.filter((t) => t.readAt).map((t) => t.id));
  const nextVoa = stage <= 2 ? ready?.texts.find((r) => r.lesson && !readIds.has(readyReaderId(r))) : undefined;
  const items = (await allLibrary())
    .filter((i) => i.url && i.liked !== false)
    .sort((a, b) => Number(b.liked === true) - Number(a.liked === true) || ((a.createdAt ?? '') < (b.createdAt ?? '') ? 1 : -1))
    .slice(0, 3);
  const source = h('input', {
    class: 'input',
    type: 'text',
    placeholder: 'Що саме дивишся / читаєш (необов’язково)',
    'aria-label': 'Що саме',
    value: getPendingSource(),
    oninput: (e: Event) => setPendingSource((e.target as HTMLInputElement).value),
  });
  fill(body,
    h('section', { class: 'card' },
      h('h2', {}, plan.title),
      h('p', {}, plan.hint),
      nextVoa
        ? h('div', { class: 'card soft' },
            h('strong', {}, nextVoa.title),
            h('p', { class: 'muted small' }, 'Спершу послухай розмову на сайті VOA, потім прочитай її в Читалці й познач нові слова.'),
            h('div', { class: 'row' },
              h('a', { class: 'btn', href: nextVoa.sourceUrl, target: '_blank', rel: 'noopener', onclick: () => setPendingSource(nextVoa.title) }, 'Слухати (VOA)'),
              h('a', { class: 'btn primary', href: `#/reader/${readyReaderId(nextVoa)}`, onclick: () => setPendingSource(nextVoa.title) }, 'Читати'),
            ),
          )
        : stage <= 2
          ? h('a', { class: 'btn wide', href: 'https://learningenglish.voanews.com/p/5644.html', target: '_blank', rel: 'noopener' }, "VOA: Let's Learn English")
          : null,
      ...items.map((i) => h('a', { class: 'btn wide', href: i.url!, target: '_blank', rel: 'noopener' }, i.title)),
      h('div', { class: 'row' },
        h('a', { class: 'btn small', href: '#/reader' }, 'Читалка'),
        h('a', { class: 'btn small', href: '#/library' }, 'Бібліотека'),
      ),
      source,
      h('p', { class: 'muted small' }, 'Зустрів корисне речення — додай у словник через Читалку. Воно потрапить у міні-тест. Потім просто повернись сюди: урок чекає на тому ж кроці.'),
    ),
    h('button', { class: 'btn primary wide', onclick: () => void next(root, l) }, 'Я закінчив — до міні-тесту'),
  );
}

// ---- Крок «Міні-тест» ----

async function stepQuiz(root: HTMLElement, body: HTMLElement, l: LessonState): Promise<void> {
  const seen = [...l.seen];
  if (seen.length < 5) {
    // Додаємо картки, які сьогодні створив (з Читалки) або вже повторював.
    const today = dateKey();
    const [cards, reviews] = await Promise.all([allCards(), allReviews()]);
    const have = new Set(seen.map((s) => s.id));
    const ownToday = cards.filter((c) => !c.deck && c.createdAt.slice(0, 10) === today);
    const reviewed = reviews.filter((r) => r.date === today).map((r) => r.cardId);
    for (const id of [...ownToday.map((c) => c.id), ...reviewed.reverse()]) {
      if (seen.length >= 5) break;
      if (have.has(id)) continue;
      const card = cards.find((c) => c.id === id);
      if (!card) continue;
      have.add(id);
      seen.push({ id, mode: quizMode(card), ok: true, wasNew: false });
    }
  }
  const items = await quizItems(seen, 5);
  if (!items.length) {
    fill(body,
      h('section', { class: 'card soft' }, 'Для міні-тесту сьогодні ще немає карток. Наступного разу тут будуть слова й речення з уроку.'),
      h('button', { class: 'btn primary wide', onclick: () => void next(root, l, { quiz: { ok: 0, total: 0 } }) }, 'До підсумку'),
    );
    return;
  }
  const pools = makePools(await allCards(), await loadDecks().catch(() => null));
  runQuiz(body, items, pools,
    (i, total) => h('div', { class: 'muted small' }, `Міні-тест · ${i + 1} з ${total} · закріплення в новому форматі`),
    (ok, total) => void next(root, l, { quiz: { ok, total } }),
  );
}

// ---- Підсумок ----

function stepDone(body: HTMLElement, l: LessonState): void {
  const t = timerState();
  const lines = [
    l.cards ? `Картки: ${l.cards.done} відповідей` : null,
    l.grammar && l.grammar.total ? `Каркас: ${l.grammar.ok} з ${l.grammar.total}` : null,
    l.quiz && l.quiz.total ? `Міні-тест: ${l.quiz.ok} з ${l.quiz.total}` : null,
  ].filter((x): x is string => !!x);
  const minutes = Math.min(BLOCK_MINUTES, Math.max(1, Math.round(elapsedMs() / 60000)));
  fill(body,
    h('section', { class: 'card done-card' },
      h('div', { class: 'done-icon' }, icon('check')),
      h('h1', {}, 'Урок завершено'),
      ...lines.map((x) => h('p', {}, x)),
      t
        ? h('p', { class: 'muted small' }, `Минуло ${minutes} хв. Можна записати блок зараз — або позайматися ще до кінця 15 хвилин.`)
        : h('p', { class: 'muted small' }, 'Блок уже записано.'),
    ),
    t
      ? h('button', {
          class: 'btn primary wide',
          onclick: async () => {
            const s = await finishTimer();
            if (s) toast(`${blockName(s.block)} записано: ${s.minutes} хв`);
            location.hash = '#/today';
          },
        }, 'Записати блок')
      : h('a', { class: 'btn primary wide', href: '#/today' }, 'Сьогодні'),
    t
      ? h('div', { class: 'row' },
          h('a', { class: 'btn', href: '#/words/review' }, 'Ще картки'),
          h('a', { class: 'btn', href: '#/reader' }, 'Почитати'),
        )
      : null,
  );
}
