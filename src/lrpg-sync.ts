// Передача блоків у Life RPG: файл english/{пристрій}.json у приватному репозиторії GitHub.
// Токен зберігається лише в цьому браузері (meta 'lrpg'), у резервну копію не потрапляє.
import { allSessions, getMeta, setMeta } from './db.ts';
import { buildFile, toBase64, type Device } from './logic/lrpg.ts';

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

export const getLrpg = () => getMeta<LrpgSettings>('lrpg');

export async function saveLrpg(s: LrpgSettings): Promise<void> {
  const old = await getLrpg();
  // Інший файл або репозиторій — попередня версія (sha) вже не підходить.
  if (old?.device !== s.device || old?.owner !== s.owner || old?.repo !== s.repo) await setMeta('lrpgSha', undefined);
  await setMeta('lrpg', s);
  await setMeta('lrpgDirty', true);
}

/** Блоки змінились: позначити й спробувати передати. */
export async function markDirty(): Promise<void> {
  await setMeta('lrpgDirty', true);
  await syncLrpg();
}

let running: Promise<void> | null = null;
let again = false;

/** Передає, якщо є що. Паралельні виклики зливаються в один (+ ще один прохід, якщо щось змінилось під час передачі). */
export function syncLrpg(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await pushOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function status(ok: boolean, text: string): Promise<void> {
  await setMeta('lrpgStatus', { at: new Date().toISOString(), ok, text } satisfies LrpgStatus);
}

async function pushOnce(): Promise<void> {
  const cfg = await getLrpg();
  if (!cfg?.token || !(await getMeta<boolean>('lrpgDirty'))) return;
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/english/${cfg.device}.json`;
  const headers = { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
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
      await status(true, `Передано блоків: ${file.blocks.length}`);
    } else if (res.status === 401 || res.status === 403) {
      await status(false, 'Токен не підходить — встав новий.');
    } else if (res.status === 404) {
      await status(false, 'Репозиторій не знайдено — перевір назву і доступ токена.');
    } else {
      await status(false, `GitHub відповів ${res.status}. Спробую ще раз пізніше.`);
    }
  } catch {
    await status(false, 'Немає зв’язку. Передам, коли з’явиться інтернет.');
  }
}
