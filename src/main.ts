// Вхідна точка: перемикання сторінок, таймер, офлайн-режим.
import './style.css';
import { askPersistentStorage } from './db.ts';
import { renderData } from './pages/data.ts';
import { renderGrammar } from './pages/grammar.ts';
import { renderResources } from './pages/resources.ts';
import { renderToday, tickToday } from './pages/today.ts';
import { checkTimer, loadTimer, timerState } from './timer.ts';
import { toast } from './ui.ts';

const root = document.getElementById('app')!;
const routes = ['today', 'grammar', 'resources', 'data'] as const;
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
    const on = a.dataset.route === route;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (route === 'today') await renderToday(root);
  else if (route === 'grammar') await renderGrammar(root, hashParts().slice(1));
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

async function start(): Promise<void> {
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
}

void start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* без офлайну теж працює */
    });
  });
}
