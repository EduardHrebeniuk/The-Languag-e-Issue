// Злиття даних двох пристроїв (чиста логіка, без мережі й бази).
//
// Як це працює простими словами:
// після кожної синхронізації пристрій запам'ятовує «відбиток» кожного запису (base).
// Наступного разу для кожного запису є три версії: як було (base), як тут (local), як у GitHub (remote).
// Змінився лише один бік — беремо його. Змінились обидва — правило нижче (resolve).
// Видалення переходить на інший пристрій лише тоді, коли там запис не чіпали.

export const SYNC_STORES = ['sessions', 'days', 'errors', 'attempts', 'cards', 'reviews', 'words', 'texts', 'library', 'levels'] as const;
export type SyncStore = (typeof SYNC_STORES)[number];

/** Налаштування, що спільні для обох пристроїв (таймер, токен, дата копії — ні). */
export const SYNC_META = ['stage', 'grammarWeek', 'grammarDone', 'deckSettings', 'srsLimits'] as const;

/** За яким полем запис упізнається. */
export const KEY_FIELD: Record<SyncStore, string> = {
  sessions: 'id',
  days: 'date',
  errors: 'id',
  attempts: 'id',
  cards: 'id',
  reviews: 'id',
  words: 'lemma',
  texts: 'id',
  library: 'id',
  levels: 'date',
};

/** Усі дані: розділ → (ключ запису → запис). Налаштування — у розділі 'meta'. */
export type SyncData = Record<SyncStore | 'meta', Record<string, unknown>>;
/** Відбитки після минулої синхронізації: розділ → (ключ → відбиток). */
export type SyncBase = Record<string, Record<string, string>>;

export interface SyncFile {
  app: 'english-path-sync';
  v: 1;
  updatedAt: string;
  data: SyncData;
}

export function emptyData(): SyncData {
  const d = { meta: {} } as SyncData;
  for (const s of SYNC_STORES) d[s] = {};
  return d;
}

/** Списки записів → словники за ключем. */
export function toData(lists: Partial<Record<SyncStore, unknown[]>>, meta: Record<string, unknown>): SyncData {
  const d = emptyData();
  for (const s of SYNC_STORES) {
    for (const item of lists[s] ?? []) {
      const key = (item as Record<string, unknown>)[KEY_FIELD[s]];
      if (typeof key === 'string') d[s][key] = item;
    }
  }
  for (const k of SYNC_META) if (meta[k] !== undefined) d.meta[k] = meta[k];
  return d;
}

/** Однаковий текст для однакових даних, незалежно від порядку полів. Поля undefined пропускаються (як у JSON). */
export function canonical(v: unknown): string {
  return JSON.stringify(v, (_k, val: unknown) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const o = val as Record<string, unknown>;
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
    }
    return val;
  });
}

/** Короткий відбиток запису (cyrb53): щоб не зберігати всі дані вдруге. */
export function fingerprint(v: unknown): string {
  const str = canonical(v);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function baseOf(d: SyncData): SyncBase {
  const b: SyncBase = {};
  for (const [part, recs] of Object.entries(d)) {
    b[part] = {};
    for (const [k, v] of Object.entries(recs)) b[part][k] = fingerprint(v);
  }
  return b;
}

const WORD_RANK: Record<string, number> = { new: 0, learning: 1, known: 2 };

function lastReview(card: unknown): string {
  const f = (card as { fsrs?: { last_review?: unknown } }).fsrs;
  const lr = f?.last_review;
  return typeof lr === 'string' ? lr : lr instanceof Date ? lr.toISOString() : '';
}

function reps(card: unknown): number {
  return Number((card as { fsrs?: { reps?: unknown } }).fsrs?.reps ?? 0) || 0;
}

/** Обидва пристрої змінили той самий запис: що лишаємо. */
export function resolve(part: SyncStore | 'meta', key: string, local: unknown, remote: unknown): unknown {
  if (part === 'cards') {
    // Свіжіший повтор перемагає; якщо дат немає — той, де більше повторів.
    const a = lastReview(local);
    const b = lastReview(remote);
    if (a !== b) return a > b ? local : remote;
    return reps(remote) > reps(local) ? remote : local;
  }
  if (part === 'words') {
    const a = WORD_RANK[(local as { status: string }).status] ?? 0;
    const b = WORD_RANK[(remote as { status: string }).status] ?? 0;
    return b > a ? remote : local;
  }
  if (part === 'errors') {
    const a = (local as { fixedCount?: number }).fixedCount ?? 0;
    const b = (remote as { fixedCount?: number }).fixedCount ?? 0;
    return b > a ? remote : local;
  }
  if (part === 'meta') {
    if ((key === 'stage' || key === 'grammarWeek') && typeof local === 'number' && typeof remote === 'number') {
      return Math.max(local, remote);
    }
    if (key === 'grammarDone') return mergeMaxDeep(local, remote);
  }
  return local;
}

/** { тиждень: { вправа: скільки } } — беремо більше з обох. */
function mergeMaxDeep(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const out: Record<string, unknown> = { ...(a as Record<string, unknown>) };
    for (const [k, v] of Object.entries(b as Record<string, unknown>)) out[k] = k in out ? mergeMaxDeep(out[k], v) : v;
    return out;
  }
  return a ?? b;
}

/** Що змінити в базі цього пристрою: value undefined — видалити. */
export interface LocalOp {
  part: SyncStore | 'meta';
  key: string;
  value: unknown;
  /** Яким запис був тут, коли рахували злиття (щоб не затерти свіжу зміну). */
  was: unknown;
}

export interface MergeResult {
  merged: SyncData;
  localOps: LocalOp[];
  /** Чи відрізняється результат від файлу в GitHub (тоді треба записати). */
  remoteChanged: boolean;
}

export function merge3(base: SyncBase, local: SyncData, remote: SyncData): MergeResult {
  const merged = emptyData();
  const localOps: LocalOp[] = [];
  let remoteChanged = false;
  for (const part of [...SYNC_STORES, 'meta'] as const) {
    const b = base[part] ?? {};
    const l = local[part] ?? {};
    const r = remote[part] ?? {};
    for (const key of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const lv = l[key];
      const rv = r[key];
      const lf = lv === undefined ? undefined : fingerprint(lv);
      const rf = rv === undefined ? undefined : fingerprint(rv);
      const bf = b[key];
      let m: unknown;
      if (lf === rf) m = lv;
      else if (lf === bf) m = rv; // тут не змінювали — беремо з GitHub (зокрема видалення)
      else if (rf === bf) m = lv; // там не змінювали — беремо своє
      else if (lv === undefined) m = rv; // тут видалили, там змінили — лишаємо зміну
      else if (rv === undefined) m = lv;
      else m = resolve(part, key, lv, rv);
      if (m !== undefined) merged[part][key] = m;
      const mf = m === undefined ? undefined : fingerprint(m);
      if (mf !== lf) localOps.push({ part, key, value: m, was: lv });
      if (mf !== rf) remoteChanged = true;
    }
  }
  return { merged, localOps, remoteChanged };
}
