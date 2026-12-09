// Вхідна точка: перемикання сторінок, таймер, офлайн-режим.
import './style.css';
import { askPersistentStorage, setOnBlocked, setOnDataChanged, setOnSessionsChanged } from './db.ts';
import { markDirty, scheduleSync, setOnRemoteApplied, syncNow } from './lrpg-sync.ts';
import { renderData } from './pages/data.ts';
import { renderGrammar } from './pages/grammar.ts';
import { renderWords } from './pages/words.ts';
import { renderReader } from './pages/reader.ts';
import { renderLibrary } from './pages/library.ts';
import { renderStats } from './pages/stats.ts';
import { renderMore } from './pages/more.ts';
import { scheduler } from './logic/srs.ts';
import { renderResources } from './pages/resources.ts';
import { renderToday, tickToday } from './pages/today.ts';
import { renderLesson, tickLesson } from './pages/lesson.ts';
import { renderLevel } from './pages/level-ui.ts';
import { checkTimer, loadTimer, timerState } from './timer.ts';
import { icon, isIconName } from './icons.ts';
import { h, toast } from './ui.ts';

const root = document.getElementById('app')!;
const routes = ['today', 'lesson', 'grammar', 'words', 'reader', 'more', 'library', 'stats', 'resources', 'data', 'level'] as const;
/** Розділи без власної кнопки в меню підсвічують кнопку «Ще». */
const UNDER_MORE: Route[] = ['library', 'stats', 'resources', 'data', 'level'];
type Route = (typeof routes)[number];
const REFRESH_ON_SYNC: Route[] = ['today', 'more', 'stats', 'data', 'library'];

/** Частини адреси після #/: '#/grammar/4/1' → ['grammar', '4', '1']. */
function hashParts(): string[] {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

function currentRoute(): Route {
  const r = hashParts()[0] as Route;
  return routes.includes(r) ? r : 'today';
}

async function render(): Promise<void> {
  const route = currentRoute();
  document.querySelectorAll<HTMLAnchorElement>('.nav a').forEach((a) => {
    const on = a.dataset.route === route || (a.dataset.route === 'more' && UNDER_MORE.includes(route)) || (a.dataset.route === 'today' && route === 'lesson');
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (route === 'today') await renderToday(root);
  else if (route === 'lesson') await renderLesson(root);
  else if (route === 'grammar') await renderGrammar(root, hashParts().slice(1));
  else if (route === 'words') await renderWords(root, hashParts().slice(1));
  else if (route === 'reader') await renderReader(root, hashParts().slice(1));
  else if (route === 'more') renderMore(root);
  else if (route === 'library') await renderLibrary(root, hashParts().slice(1));
  else if (route === 'stats') await renderStats(root);
  else if (route === 'level') await renderLevel(root);
  else if (route === 'resources') renderResources(root);
  else await renderData(root);
}

async function tick(): Promise<void> {
  if (!timerState()) return;
  const done = await checkTimer();
  if (done) {
    toast(currentRoute() === 'lesson' ? '15 хвилин! Блок записано. Урок можна спокійно закінчити.' : '15 хвилин! Блок записано.');
    if (currentRoute() === 'today') await render();
    else if (currentRoute() === 'lesson') tickLesson(root);
  } else if (currentRoute() === 'today') {
    tickToday(root);
  } else if (currentRoute() === 'lesson') {
    tickLesson(root);
  }
}

/** Малює іконки в нижній панелі: <span data-icon="today"> → SVG. */
function drawNavIcons(): void {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const name = el.dataset.icon ?? '';
    if (isIconName(name) && !el.firstChild) el.append(icon(name));
  });
}

/** Замість порожнього екрана — зрозуміле повідомлення і кнопка «Перезавантажити». */
function showProblem(text: string): void {
  root.replaceChildren(
    h('section', { class: 'card' },
      h('h2', {}, 'Застосунок оновлюється'),
      h('p', {}, text),
      h('button', { class: 'btn primary wide', onclick: () => location.reload() }, 'Перезавантажити'),
    ),
  );
}

async function start(): Promise<void> {
  drawNavIcons();
  setOnBlocked(() =>
    showProblem('Відкрита ще одна вкладка зі старою версією English Path. Закрий її (або онови) — і натисни «Перезавантажити». Дані на місці.'),
  );
  try {
    await loadTimer();
    await render();
  } catch (err) {
    showProblem(`Щось пішло не так під час запуску. ${err instanceof Error ? err.message : ''}`);
    return;
  }
  window.addEventListener('hashchange', () => void render());
  setInterval(() => void tick(), 1000);
  // Повернулися до вкладки (або нова доба) — оновити екран.
  document.addEventListener('visibilitychange', () => {
    // Лише «Сьогодні»: інакше вправа, яку робиш, почалася б спочатку.
    if (document.visibilityState === 'visible') void tick().then(() => (currentRoute() === 'today' ? render() : undefined));
    // І повернулись, і згорнули — синхронізувати з іншим пристроєм.
    syncNow();
  });
  void askPersistentStorage();
  setOnSessionsChanged(() => void markDirty());
  setOnDataChanged(scheduleSync);
  // Прийшли дані з іншого пристрою — перемалювати екрани, де немає вправи в процесі.
  setOnRemoteApplied(() => {
    if (REFRESH_ON_SYNC.includes(currentRoute())) void render();
  });
  syncNow();
  window.addEventListener('online', syncNow);
  // Вкладка довго відкрита на ПК — раз на 5 хвилин забирати зміни з телефона.
  setInterval(() => document.visibilityState === 'visible' && syncNow(), 5 * 60_000);
  // Завантажити модуль повторів заздалегідь, щоб він потрапив у кеш для офлайну.
  setTimeout(() => void scheduler(), 3000);
}

void start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // updateViaCache: 'none' — браузер завжди перевіряє свіжий sw.js, а не з кешу.
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {
      /* без офлайну теж працює */
    });
    // Нова версія застосунку стала активною — один раз перезавантажуємо сторінку,
    // щоб не змішувати старий і новий код.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
  });
}
