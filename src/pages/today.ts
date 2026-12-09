// Екран «Сьогодні»: план 2 × 15, таймер, тип дня, квиток на гру, XP, години.
import { allDays, allSessions, deleteSession, getMeta, newId, addSession, setDay } from '../db.ts';
import {
  BLOCK_MINUTES,
  XP_PER_BLOCK,
  dateKey,
  dayStatus,
  formatClock,
  formatMinutes,
  nextBlock,
  totals,
  weekSummary,
} from '../logic/day.ts';
import { BLOCK_TYPES, PLAN, STAGE_NAMES, TYPE_NAMES } from '../logic/plan.ts';
import {
  cancelTimer,
  finishTimer,
  isRunning,
  pauseTimer,
  remainingMs,
  resumeTimer,
  getPendingSource,
  setPendingSource,
  setTimerType,
  startTimer,
  timerState,
} from '../timer.ts';
import type { Block, DayKind, Session, SessionType, Stage } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { icon } from '../icons.ts';
import { topicByWeek } from '../data/grammar.ts';
import { todayCount } from './words.ts';
import { twoDaysMissed } from '../logic/stats.ts';
import { lessonInProgress, newLesson } from './lesson.ts';

const WEEKDAY = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' });

function blockLabel(b: Block): string {
  return b === 'bonus' ? 'Бонусний блок' : `Блок ${b}`;
}

export async function renderToday(root: HTMLElement): Promise<void> {
  const today = dateKey();
  const [sessions, days, stageMeta, grammarWeek, cardsToday, openLesson] = await Promise.all([
    allSessions(),
    allDays(),
    getMeta<Stage>('stage'),
    getMeta<number>('grammarWeek'),
    todayCount(),
    lessonInProgress(),
  ]);
  const topic = topicByWeek(grammarWeek ?? 1);
  const stage: Stage = stageMeta ?? 0;
  const kinds = new Map(days.map((d) => [d.date, d.kind]));
  const kind: DayKind = kinds.get(today) ?? 'normal';
  const todays = sessions.filter((s) => s.date === today);
  const st = dayStatus(todays, kind);
  const all = totals(sessions);
  const week = weekSummary(sessions, today, (d) => kinds.get(d) ?? 'normal');
  const plan = PLAN[stage];
  const rerender = () => void renderToday(root);

  // --- Тип дня ---
  const setKind = async (k: DayKind) => {
    await setDay({ date: today, kind: k });
    rerender();
  };
  const kindSwitch = h(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': 'Тип дня' },
    h('button', { class: kind === 'normal' ? 'on' : '', 'aria-pressed': kind === 'normal', onclick: () => setKind('normal') }, 'Звичайний · 2 × 15'),
    h('button', { class: kind === 'minimal' ? 'on' : '', 'aria-pressed': kind === 'minimal', onclick: () => setKind('minimal') }, 'Мінімальний · 1 × 15'),
  );

  // --- Квиток / стан дня ---
  const ticket = st.ticket
    ? h('div', { class: 'card ticket' },
        h('div', { class: 'ticket-icon' }, icon('ticket')),
        h('div', {},
          h('strong', {}, 'Квиток на гру отримано'),
          h('div', { class: 'muted' }, st.planDone ? 'План дня виконано. Далі — тільки за бажанням.' : 'День уже зараховано.'),
        ),
      )
    : h('div', { class: 'card soft' }, 'Один блок — і день зараховано, а квиток на гру твій.');

  // --- Блоки плану ---
  const blockRow = (b: 1 | 2, done: boolean) =>
    h('li', { class: `block ${done ? 'done' : ''}` },
      h('span', { class: 'check', 'aria-hidden': 'true' }, done ? icon('check') : String(b)),
      h('div', {},
        h('div', { class: 'block-title' }, `${blockLabel(b)}: ${plan[b].title}`),
        h('div', { class: 'muted' }, plan[b].hint),
      ),
    );
  const blocks = h('ul', { class: 'blocks' },
    blockRow(1, st.block1Done),
    kind === 'normal' ? blockRow(2, st.block2Done) : null,
  );

  // --- Таймер ---
  const timer = renderTimer(today, todays, kind, stage, rerender);

  // --- Записи сьогодні ---
  const list = todays.length
    ? h('ul', { class: 'entries' },
        ...todays.map((s) =>
          h('li', {},
            h('span', {}, `${blockLabel(s.block)} · ${TYPE_NAMES[s.type]} · ${s.minutes} хв`, s.source ? h('span', { class: 'muted' }, ` · ${s.source}`) : null),
            h('button', {
              class: 'icon-btn',
              'aria-label': 'Видалити запис',
              title: 'Видалити запис',
              onclick: async () => {
                if (!confirm('Видалити цей запис? (Наприклад, якщо таймер запустили випадково.)')) return;
                await deleteSession(s.id);
                rerender();
              },
            }, icon('close')),
          ),
        ),
      )
    : null;

  // --- Накопичене ---
  const stats = h('section', { class: 'card panel' },
    h('h2', {}, 'Накопичено'),
    h('dl', { class: 'stats' },
      stat('Усього часу', formatMinutes(all.totalMinutes)),
      stat('Слухання й читання', formatMinutes(all.inputMinutes)),
      stat('З них бонус', formatMinutes(all.bonusMinutes)),
      stat('XP English', String(all.totalXp)),
      stat('Днів зараховано', String(all.daysCounted)),
      stat('Сьогодні', `${formatMinutes(st.minutes)} · +${st.xp} XP`),
    ),
    h('p', { class: 'muted small' },
      `Цей тиждень: ${week.normalDays} звичайних, ${week.minimalDays} мінімальних днів. `,
      `Кожен блок = ${XP_PER_BLOCK} XP.`,
    ),
  );

  fill(root,
    h('header', { class: 'page-head' },
      h('h1', {}, 'Сьогодні'),
      h('div', { class: 'muted' }, capitalize(WEEKDAY.format(new Date())), ' · етап ', h('a', { href: '#/data' }, `${stage}. ${STAGE_NAMES[stage]}`)),
    ),
    kindSwitch,
    kind === 'normal' && !st.dayCounted && twoDaysMissed(sessions, today)
      ? h('div', { class: 'card soft small' }, 'Кілька днів була пауза — це нормально. Можна почати з мінімального дня: один блок теж зараховується.')
      : null,
    ticket,
    blocks,
    cardsToday
      ? h('a', { class: 'card link-card', href: '#/words/review' },
          h('span', { class: 'link-ico' }, icon('words')),
          h('span', {}, h('span', { class: 'muted small' }, 'Словник'), h('br'), `Картки на сьогодні: ${cardsToday}`),
        )
      : null,
    stage === 0
      ? h('a', { class: 'card link-card', href: '#/level' },
          h('span', { class: 'link-ico' }, icon('check')),
          h('span', {}, h('span', { class: 'muted small' }, 'Етап 0 · діагностика'), h('br'), 'Пройшов EF SET? Записати результат'),
        )
      : null,
    stage >= 1 && topic
      ? h('a', { class: 'card link-card', href: `#/grammar/${topic.week}` },
          h('span', { class: 'link-ico' }, icon('grammar')),
          h('span', {}, h('span', { class: 'muted small' }, 'Граматика тижня (сесія ≈7 хв)'), h('br'), topic.title),
        )
      : null,
    timer,
    openLesson && !timerState()
      ? h('a', { class: 'card link-card', href: '#/lesson' },
          h('span', { class: 'link-ico' }, icon('check')),
          h('span', {}, h('span', { class: 'muted small' }, 'Блок записано, урок не закінчено'), h('br'), 'Продовжити урок (міні-тест)'),
        )
      : null,
    list,
    stats,
  );
}

function stat(label: string, value: string): DocumentFragment {
  const f = document.createDocumentFragment();
  f.append(h('dt', {}, label), h('dd', {}, value));
  return f;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function renderTimer(today: string, todays: Session[], kind: DayKind, stage: Stage, rerender: () => void): HTMLElement {
  const t = timerState();
  const block: Block = t?.block ?? nextBlock(todays, kind);
  const defaultType: SessionType = block === 'bonus' ? 'listening' : PLAN[stage][block].defaultType;
  let chosen: SessionType = t?.type ?? defaultType;

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Що робиш' },
    ...BLOCK_TYPES[block].map((type) =>
      h('button', {
        class: `chip ${type === chosen ? 'on' : ''}`,
        'aria-pressed': type === chosen,
        onclick: async (e: Event) => {
          chosen = type;
          chips.querySelectorAll('.chip').forEach((c) => c.classList.remove('on'));
          (e.currentTarget as HTMLElement).classList.add('on');
          if (timerState()) await setTimerType(type);
        },
      }, TYPE_NAMES[type]),
    ),
  );

  const clock = h('div', { class: 'clock', 'aria-live': 'off' }, formatClock(t ? remainingMs() : BLOCK_MINUTES * 60000));
  const source = h('input', {
    class: 'input',
    type: 'text',
    placeholder: 'Що саме (необов’язково): відео, текст…',
    'aria-label': 'Що саме',
    value: getPendingSource(),
    oninput: (e: Event) => setPendingSource((e.target as HTMLInputElement).value),
  });

  const buttons = h('div', { class: 'row' });
  if (!t) {
    buttons.append(
      h('button', {
        class: 'btn primary',
        onclick: async () => {
          await startTimer(today, block, chosen);
          await newLesson(block);
          location.hash = '#/lesson';
        },
      }, 'Старт · 15 хв — почати урок'),
    );
  } else {
    buttons.append(
      h('a', { class: 'btn primary', href: '#/lesson' }, 'Відкрити урок'),
      isRunning()
        ? h('button', { class: 'btn', onclick: async () => { await pauseTimer(); rerender(); } }, 'Пауза')
        : h('button', { class: 'btn', onclick: async () => { await resumeTimer(); rerender(); } }, 'Продовжити'),
      h('button', {
        class: 'btn',
        onclick: async () => {
          const s = await finishTimer(source.value);
          if (s) toast(`Записано: ${s.minutes} хв`);
          rerender();
        },
      }, 'Готово'),
      h('button', {
        class: 'btn ghost',
        onclick: async () => {
          if (!confirm('Скасувати таймер без запису?')) return;
          await cancelTimer();
          rerender();
        },
      }, 'Скасувати'),
    );
  }

  const manual = !t
    ? h('button', {
        class: 'link-btn',
        onclick: async () => {
          await addSession({ id: newId(), date: today, block, type: chosen, minutes: BLOCK_MINUTES, source: source.value.trim() || undefined });
          toast(`${blockLabel(block)} записано: 15 хв`);
          rerender();
        },
      }, 'Вже зробив без таймера — записати 15 хв')
    : null;

  const card = h('section', { class: `card timer ${t ? 'active' : ''}` },
    h('h2', {}, t ? `${blockLabel(block)} іде` : `Далі: ${blockLabel(block)}`),
    !t ? h('p', { class: 'muted small' }, 'Після старту відкриється урок: застосунок сам поведе по кроках, а в кінці буде міні-тест.') : null,
    chips,
    clock,
    source,
    buttons,
    manual,
  );
  card.dataset.timer = '1';
  return card;
}

/** Оновлює цифри таймера щосекунди без перемальовування всього екрана. */
export function tickToday(root: HTMLElement): void {
  const clock = root.querySelector<HTMLElement>('.timer .clock');
  if (clock && timerState()) clock.textContent = formatClock(remainingMs());
}
