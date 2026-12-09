// Вхідна точка: перемикання сторінок, таймер, офлайн-режим.
import './style.css';
import { askPersistentStorage } from './db.ts';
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
import { checkTimer, loadTimer, timerState } from './timer.ts';
import { icon, isIconName } from './icons.ts';
import { toast } from './ui.ts';

const root = document.getElementById('app')!;
const routes = ['today', 'grammar', 'words', 'reader', 'more', 'library', 'stats', 'resources', 'data'] as const;
/** Розділи без власної кнопки в меню підсвічують кнопку «Ще». */
const UNDER_MORE: Route[] = ['library', 'stats', 'resources', 'data'];
type Route = (typeof routes)[number];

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
    const on = a.dataset.route === route || (a.dataset.route === 'more' && UNDER_MORE.includes(route));
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (route === 'today') await renderToday(root);
  else if (route === 'grammar') await renderGrammar(root, hashParts().slice(1));
  else if (route === 'words') await renderWords(root, hashParts().slice(1));
  else if (route === 'reader') await renderReader(root, hashParts().slice(1));
  else if (route === 'more') renderMore(root);
  else if (route === 'library') await renderLibrary(root, hashParts().slice(1));
  else if (route === 'stats') await renderStats(root);
  else if (route === 'resources') renderResources(root);
  else await renderData(root);
}

async function tick(): Promise<void> {
  if (!timerState()) return;
  const done = await checkTimer();
  if (done) {
    toast('15 хвилин! Блок записано.');
    if (currentRoute() === 'today') await render();
  } else if (currentRoute() === 'today') {
    tickToday(root);
  }
}

/** Малює іконки в нижній панелі: <span data-icon="today"> → SVG. */
function drawNavIcons(): void {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const name = el.dataset.icon ?? '';
    if (isIconName(name) && !el.firstChild) el.append(icon(name));
  });
}

async function start(): Promise<void> {
  drawNavIcons();
  await loadTimer();
  await render();
  window.addEventListener('hashchange', () => void render());
  setInterval(() => void tick(), 1000);
  // Повернулися до вкладки (або нова доба) — оновити екран.
  document.addEventListener('visibilitychange', () => {
    // Лише «Сьогодні»: інакше вправа, яку робиш, почалася б спочатку.
    if (document.visibilityState === 'visible') void tick().then(() => (currentRoute() === 'today' ? render() : undefined));
  });
  void askPersistentStorage();
  // Завантажити модуль повторів заздалегідь, щоб він потрапив у кеш для офлайну.
  setTimeout(() => void scheduler(), 3000);
}

void start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* без офлайну теж працює */
    });
  });
}
