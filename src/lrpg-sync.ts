// Зв'язок із приватним репозиторієм GitHub (life-rpg-data). Дві речі:
// 1) english-path/sync.json — УСІ дані застосунку, спільні для телефона й ПК (синхронізація);
// 2) english/{пристрій}.json — блоки цього пристрою для Life RPG (Obsidian), формат не змінено.
// Токен зберігається лише в цьому браузері (meta 'lrpg'), у резервну копію не потрапляє.
import { allSessions, applySyncOps, getMeta, readSyncData, setDeviceTag, setMeta, tagOwnSessions } from './db.ts';
import { buildFile, fromBase64, toBase64, type Device } from './logic/lrpg.ts';
import { baseOf, emptyData, merge3, SYNC_STORES, type SyncBase, type SyncData, type SyncFile } from './logic/sync-merge.ts';

export interface LrpgSettings {
  token: string;
  owner: string;
  repo: string;
  device: Device;
}

export interface LrpgStatus {
  at: string;
  ok: boolean;
  text: string;
}

const SYNC_PATH = 'english-path/sync.json';

export const getLrpg = () => getMeta<LrpgSettings>('lrpg');

export async function saveLrpg(s: LrpgSettings): Promise<void> {
  const old = await getLrpg();
  // Інший файл або репозиторій — попередня версія (sha) вже не підходить.
  if (old?.device !== s.device || old?.owner !== s.owner || old?.repo !== s.repo) await setMeta('lrpgSha', undefined);
  // Інший репозиторій — почати злиття з нуля (лише додавати, нічого не видаляти).
  if (old?.owner !== s.owner || old?.repo !== s.repo) await setMeta('lrpgSyncBase', undefined);
  await setMeta('lrpg', s);
  await setMeta('lrpgDirty', true);
  setDeviceTag(s.device);
}

/** Блоки змінились: позначити й спробувати передати. */
export async function markDirty(): Promise<void> {
  await setMeta('lrpgDirty', true);
  await syncLrpg();
}

let running: Promise<void> | null = null;
let again = false;
let onApplied: (() => void) | undefined;

/** Що зробити, коли з іншого пристрою прийшли зміни (перемалювати екран). */
export function setOnRemoteApplied(fn: () => void): void {
  onApplied = fn;
}

/** Синхронізує все. Паралельні виклики зливаються в один (+ ще один прохід, якщо щось змінилось під час передачі). */
export function syncLrpg(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        if (await syncOnce()) onApplied?.();
        await pushOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

// ---- Коли синхронізувати ----

let timer: ReturnType<typeof setTimeout> | undefined;

/** Дані змінились: передати за хвилину (щоб не робити окремий запис на кожну картку). */
export function scheduleSync(): void {
  if (timer) return;
  timer = setTimeout(() => {
    timer = undefined;
    void syncLrpg();
  }, 60_000);
}

/** Зараз (згорнули застосунок, повернулись у нього, з'явився інтернет). */
export function syncNow(): void {
  if (timer) clearTimeout(timer);
  timer = undefined;
  void syncLrpg();
}

// ---- GitHub ----

class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

function api(cfg: LrpgSettings, path: string): { url: string; headers: Record<string, string> } {
  return {
    url: `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/${path}`,
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  };
}

async function setStatus(key: 'lrpgStatus' | 'lrpgSyncStatus', ok: boolean, text: string): Promise<void> {
  await setMeta(key, { at: new Date().toISOString(), ok, text } satisfies LrpgStatus);
}

function errorText(err: unknown): string {
  if (err instanceof HttpError) {
    if (err.status === 401 || err.status === 403) return 'Токен не підходить — встав новий.';
    if (err.status === 404) return 'Репозиторій не знайдено — перевір назву і доступ токена.';
    return `GitHub відповів ${err.status}. Спробую ще раз пізніше.`;
  }
  return 'Немає зв’язку. Зміни збережені тут і поїдуть, коли з’явиться інтернет.';
}

/** Читає english-path/sync.json. Файлу ще немає — порожні дані. */
async function readRemote(cfg: LrpgSettings): Promise<{ data: SyncData; sha?: string }> {
  const { url, headers } = api(cfg, `contents/${SYNC_PATH}`);
  const res = await fetch(url, { headers, cache: 'no-store' });
  if (res.status === 404) {
    // 404 буває і коли немає файлу, і коли немає репозиторію — перевіряємо репозиторій.
    const repo = await fetch(api(cfg, '').url.replace(/\/$/, ''), { headers, cache: 'no-store' });
    if (!repo.ok) throw new HttpError(repo.status);
    return { data: emptyData() };
  }
  if (!res.ok) throw new HttpError(res.status);
  const j = (await res.json()) as { sha: string; content?: string; size?: number };
  let content = j.content ?? '';
  // Файли понад 1 МБ GitHub віддає без вмісту — тоді беремо його окремо.
  if (!content && (j.size ?? 0) > 0) {
    const blob = api(cfg, `git/blobs/${j.sha}`);
    const b = await fetch(blob.url, { headers: blob.headers, cache: 'no-store' });
    if (!b.ok) throw new HttpError(b.status);
    content = ((await b.json()) as { content: string }).content;
  }
  const file = JSON.parse(fromBase64(content)) as Partial<SyncFile>;
  if (file.app !== 'english-path-sync' || file.v !== 1 || !file.data) throw new Error('Невідомий формат sync.json');
  const data = emptyData();
  for (const part of [...SYNC_STORES, 'meta'] as const) Object.assign(data[part], file.data[part] ?? {});
  return { data, sha: j.sha };
}

async function writeRemote(cfg: LrpgSettings, data: SyncData, sha: string | undefined): Promise<Response> {
  const { url, headers } = api(cfg, `contents/${SYNC_PATH}`);
  const file: SyncFile = { app: 'english-path-sync', v: 1, updatedAt: new Date().toISOString(), data };
  const cards = Object.keys(data.cards).length;
  const blocks = Object.keys(data.sessions).length;
  return fetch(url, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: `English Path (${cfg.device}): синхронізація — ${blocks} блоків, ${cards} карток`,
      content: toBase64(JSON.stringify(file)),
      ...(sha ? { sha } : {}),
    }),
  });
}

/** Один прохід синхронізації. Повертає true, якщо тут змінилось щось з іншого пристрою. */
async function syncOnce(): Promise<boolean> {
  const cfg = await getLrpg();
  if (!cfg?.token) return false;
  setDeviceTag(cfg.device);
  const base = await getMeta<SyncBase>('lrpgSyncBase');
  // Перша синхронізація на цьому пристрої: усі наявні блоки — зроблені тут.
  if (!base) await tagOwnSessions(cfg.device);
  try {
    // Якщо інший пристрій записав файл між нашим читанням і записом — пробуємо ще раз.
    for (let attempt = 0; attempt < 3; attempt++) {
      const local = await readSyncData();
      const remote = await readRemote(cfg);
      const { merged, localOps, remoteChanged } = merge3(base ?? {}, local, remote.data);
      const skipped = await applySyncOps(localOps);
      if (skipped) again = true;
      if (remoteChanged) {
        const res = await writeRemote(cfg, merged, remote.sha);
        if (res.status === 409 || res.status === 422) continue;
        if (!res.ok) throw new HttpError(res.status);
      }
      await setMeta('lrpgSyncBase', baseOf(merged));
      const n = Object.keys(merged.cards).length;
      await setStatus('lrpgSyncStatus', true, `Синхронізовано: ${Object.keys(merged.sessions).length} блоків, ${n} карток`);
      return localOps.length > skipped;
    }
    await setStatus('lrpgSyncStatus', false, 'Інший пристрій саме записує дані. Спробую ще раз пізніше.');
  } catch (err) {
    await setStatus('lrpgSyncStatus', false, err instanceof Error && !(err instanceof HttpError) && err.message.startsWith('Невідомий') ? 'Файл синхронізації має невідомий формат — онови застосунок.' : errorText(err));
  }
  return false;
}

/** Файл для Life RPG: english/{пристрій}.json з блоками цього пристрою. */
async function pushOnce(): Promise<void> {
  const cfg = await getLrpg();
  if (!cfg?.token || !(await getMeta<boolean>('lrpgDirty'))) return;
  const { url, headers } = api(cfg, `contents/english/${cfg.device}.json`);
  const file = buildFile(await allSessions(), cfg.device);
  const put = (sha?: string) =>
    fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ message: `English Path (${cfg.device}): ${file.blocks.length} блоків`, content: toBase64(JSON.stringify(file, null, 1)), ...(sha ? { sha } : {}) }),
    });
  try {
    let res = await put(await getMeta<string>('lrpgSha'));
    // 409/422 — у нас стара версія файлу (або її немає): беремо свіжу й повторюємо один раз.
    if (res.status === 409 || res.status === 422) {
      const cur = await fetch(url, { headers, cache: 'no-store' });
      res = await put(cur.ok ? ((await cur.json()) as { sha: string }).sha : undefined);
    }
    if (res.ok) {
      await setMeta('lrpgSha', ((await res.json()) as { content: { sha: string } }).content.sha);
      await setMeta('lrpgDirty', undefined);
      await setStatus('lrpgStatus', true, `Передано блоків: ${file.blocks.length}`);
    } else {
      await setStatus('lrpgStatus', false, errorText(new HttpError(res.status)));
    }
  } catch {
    await setStatus('lrpgStatus', false, 'Немає зв’язку. Передам, коли з’явиться інтернет.');
  }
}
